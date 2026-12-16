import { prisma } from "./db";

type AttemptRecord = {
  failures: number;
  lockedUntil: number | null;
  firstFailureTime: number;
};

const loginAttempts = new Map<string, AttemptRecord>();

const MAX_FAILURES = 5;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000;
const WINDOW_DURATION_MS = 5 * 60 * 1000;

/**
 * Checks brute-force lockout using fast in-memory state backed by PostgreSQL SecurityLog
 * so lockouts remain enforced across serverless cold starts and multiple instances.
 */
export async function checkLoginLockout(ip: string): Promise<{
  isLocked: boolean;
  remainingSeconds: number;
  remainingAttempts: number;
}> {
  const now = Date.now();
  const record = loginAttempts.get(ip);

  if (record) {
    if (record.lockedUntil) {
      if (now < record.lockedUntil) {
        return {
          isLocked: true,
          remainingSeconds: Math.ceil((record.lockedUntil - now) / 1000),
          remainingAttempts: 0,
        };
      }
      loginAttempts.delete(ip);
    } else if (now - record.firstFailureTime <= WINDOW_DURATION_MS) {
      return {
        isLocked: false,
        remainingSeconds: 0,
        remainingAttempts: Math.max(0, MAX_FAILURES - record.failures),
      };
    } else {
      loginAttempts.delete(ip);
    }
  }

  try {
    const windowStart = new Date(now - WINDOW_DURATION_MS);
    const recentLogs = await prisma.securityLog.findMany({
      where: {
        ip,
        createdAt: { gte: windowStart },
        type: { in: ["login_success", "login_failed", "account_locked"] },
      },
      orderBy: { createdAt: "desc" },
      take: MAX_FAILURES + 1,
      select: { type: true, createdAt: true },
    });

    let failuresSinceSuccess = 0;
    let lockedAt: number | null = null;
    let earliestFailureAt = now;

    for (const entry of recentLogs) {
      if (entry.type === "login_success") break;
      const ts = entry.createdAt.getTime();
      if (entry.type === "account_locked" && lockedAt === null) {
        lockedAt = ts;
      }
      if (entry.type === "login_failed" || entry.type === "account_locked") {
        failuresSinceSuccess += 1;
        if (ts < earliestFailureAt) earliestFailureAt = ts;
      }
    }

    if (lockedAt !== null && now < lockedAt + LOCKOUT_DURATION_MS) {
      const lockedUntil = lockedAt + LOCKOUT_DURATION_MS;
      loginAttempts.set(ip, {
        failures: MAX_FAILURES,
        lockedUntil,
        firstFailureTime: earliestFailureAt,
      });
      return {
        isLocked: true,
        remainingSeconds: Math.ceil((lockedUntil - now) / 1000),
        remainingAttempts: 0,
      };
    }

    if (failuresSinceSuccess > 0) {
      loginAttempts.set(ip, {
        failures: failuresSinceSuccess,
        lockedUntil: null,
        firstFailureTime: earliestFailureAt,
      });
    }

    return {
      isLocked: false,
      remainingSeconds: 0,
      remainingAttempts: Math.max(0, MAX_FAILURES - failuresSinceSuccess),
    };
  } catch (err) {
    console.error("Lockout check fallback:", err);
    return { isLocked: false, remainingSeconds: 0, remainingAttempts: MAX_FAILURES };
  }
}

export async function recordLoginFailure(ip: string, email: string) {
  const now = Date.now();
  let record = loginAttempts.get(ip);

  // Hydrate failure count from DB if this serverless instance has no local state
  if (!record) {
    const status = await checkLoginLockout(ip);
    record = loginAttempts.get(ip);
    if (!record && status.remainingAttempts < MAX_FAILURES) {
      record = {
        failures: MAX_FAILURES - status.remainingAttempts,
        lockedUntil: null,
        firstFailureTime: now,
      };
    }
  }

  if (!record) {
    record = {
      failures: 1,
      lockedUntil: null,
      firstFailureTime: now,
    };
    loginAttempts.set(ip, record);
  } else if (now - record.firstFailureTime > WINDOW_DURATION_MS) {
    record.failures = 1;
    record.firstFailureTime = now;
    record.lockedUntil = null;
  } else {
    record.failures += 1;
    if (record.failures >= MAX_FAILURES) {
      record.lockedUntil = now + LOCKOUT_DURATION_MS;
    }
  }

  const isLocked = Boolean(record.lockedUntil);
  const remainingSeconds = record.lockedUntil
    ? Math.ceil((record.lockedUntil - now) / 1000)
    : 0;
  const remainingAttempts = Math.max(0, MAX_FAILURES - record.failures);

  try {
    await prisma.securityLog.create({
      data: {
        type: isLocked ? "account_locked" : "login_failed",
        ip,
        email: email.trim().toLowerCase(),
        details: isLocked
          ? `Account locked for 5 minutes after ${MAX_FAILURES} failed attempts`
          : `Failed login attempt (${record.failures}/${MAX_FAILURES})`,
      },
    });
  } catch (err) {
    console.error("Failed to write security log:", err);
  }

  return { isLocked, remainingSeconds, remainingAttempts };
}

export async function recordLoginSuccess(ip: string, email: string) {
  loginAttempts.delete(ip);

  try {
    await prisma.securityLog.create({
      data: {
        type: "login_success",
        ip,
        email: email.trim().toLowerCase(),
        details: "Successful admin authentication",
      },
    });
  } catch (err) {
    console.error("Failed to write security log:", err);
  }
}
