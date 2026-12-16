import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, requireKioskOrAdmin, verifyPassword } from "@/lib/auth";
import { checkLoginLockout, recordLoginFailure } from "@/lib/security";

const schema = z.object({
  credential: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  const session = await requireKioskOrAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";

  const lockout = await checkLoginLockout(`kiosk-unlock:${ip}`);
  if (lockout.isLocked) {
    return NextResponse.json(
      {
        error: `Too many invalid unlock attempts. Try again in ${lockout.remainingSeconds} seconds.`,
        locked: true,
        remainingSeconds: lockout.remainingSeconds,
      },
      { status: 429 }
    );
  }

  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const [admin, settings] = await Promise.all([
    prisma.admin.findUnique({ where: { id: session.id } }),
    prisma.settings.findUnique({ where: { id: "default" } }),
  ]);

  if (!admin) {
    return NextResponse.json({ error: "Admin account not found" }, { status: 401 });
  }

  let unlocked = false;

  if (settings?.kioskPinHash) {
    unlocked = await verifyPassword(body.credential, settings.kioskPinHash);
  }

  if (!unlocked) {
    unlocked = await verifyPassword(body.credential, admin.passwordHash);
  }

  if (!unlocked) {
    const failure = await recordLoginFailure(`kiosk-unlock:${ip}`, session.email);
    return NextResponse.json(
      {
        error: failure.isLocked
          ? `Too many failed attempts. Locked for ${failure.remainingSeconds}s.`
          : `Invalid PIN or password. ${failure.remainingAttempts} attempt(s) remaining.`,
        remainingAttempts: failure.remainingAttempts,
      },
      { status: failure.isLocked ? 429 : 401 }
    );
  }

  await createSession(
    { id: admin.id, email: admin.email, name: admin.name },
    "admin"
  );

  return NextResponse.json({ ok: true, scope: "admin" });
}
