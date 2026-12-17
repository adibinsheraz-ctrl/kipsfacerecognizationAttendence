import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, verifyPassword } from "@/lib/auth";
import { evaluateUnlockFailures, UNLOCK_WINDOW_MS } from "@/lib/rate-limit";

function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const failedCount24h = await prisma.securityLog.count({
      where: {
        type: { in: ["login_failed", "account_locked"] },
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    return NextResponse.json({ failedCount24h });
  } catch (err) {
    console.error("Failed to fetch security log summary:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

const schema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request format" }, { status: 400 });
  }

  try {
    const now = Date.now();
    const recentFailures = await prisma.securityLog.findMany({
      where: {
        type: "logs_unlock_failed",
        email: admin.email,
        createdAt: { gte: new Date(now - UNLOCK_WINDOW_MS * 2) },
      },
      select: { createdAt: true },
    });

    const limit = evaluateUnlockFailures(
      recentFailures.map((entry) => entry.createdAt.getTime()),
      now
    );
    if (limit.locked) {
      return NextResponse.json(
        {
          error: `Too many wrong password attempts. Try again in ${limit.remainingSeconds} seconds.`,
          locked: true,
          remainingSeconds: limit.remainingSeconds,
        },
        { status: 429, headers: { "Retry-After": String(limit.remainingSeconds) } }
      );
    }

    const account = await prisma.admin.findUnique({ where: { id: admin.id } });
    if (!account) {
      return NextResponse.json({ error: "Admin account not found" }, { status: 404 });
    }

    const valid = await verifyPassword(body.password, account.passwordHash);
    if (!valid) {
      await prisma.securityLog.create({
        data: {
          type: "logs_unlock_failed",
          ip: clientIp(req),
          email: admin.email,
          details: `Wrong password for sign-in activity (${limit.remainingAttempts - 1} attempts left)`,
        },
      });
      const remaining = Math.max(0, limit.remainingAttempts - 1);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect password. ${remaining} attempt(s) remaining.`
              : "Incorrect password. Sign-in activity is locked for 5 minutes.",
        },
        { status: 401 }
      );
    }

    await prisma.securityLog.create({
      data: {
        type: "logs_unlock_success",
        ip: clientIp(req),
        email: admin.email,
        details: "Sign-in activity unlocked",
      },
    });

    const logs = await prisma.securityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        type: true,
        ip: true,
        email: true,
        details: true,
        createdAt: true,
      },
    });

    const failedCount24h = await prisma.securityLog.count({
      where: {
        type: { in: ["login_failed", "account_locked"] },
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    return NextResponse.json({ logs, failedCount24h });
  } catch (err) {
    console.error("Failed to fetch security logs:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
