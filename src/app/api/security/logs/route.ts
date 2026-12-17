import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, verifyPassword } from "@/lib/auth";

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
    const account = await prisma.admin.findUnique({ where: { id: admin.id } });
    if (!account) {
      return NextResponse.json({ error: "Admin account not found" }, { status: 404 });
    }

    const valid = await verifyPassword(body.password, account.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    }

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
