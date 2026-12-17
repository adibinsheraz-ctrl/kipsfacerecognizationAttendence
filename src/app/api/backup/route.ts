import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

/**
 * Admin-only full database backup as a JSON download.
 * Contains bcrypt password hashes and AES-GCM encrypted face embeddings.
 * Keep the downloaded file private.
 */
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [
      admins,
      settings,
      departments,
      courses,
      classes,
      people,
      attendance,
      securityLogs,
      recognitionAttempts,
    ] = await Promise.all([
      prisma.admin.findMany(),
      prisma.settings.findMany(),
      prisma.department.findMany(),
      prisma.course.findMany(),
      prisma.class.findMany(),
      prisma.person.findMany(),
      prisma.attendance.findMany(),
      prisma.securityLog.findMany(),
      prisma.recognitionAttempt.findMany(),
    ]);

    const backup = {
      app: "kips-attendance",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        admins,
        settings,
        departments,
        courses,
        classes,
        people,
        attendance,
        securityLogs,
        recognitionAttempts,
      },
    };

    const dateKey = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="kips-backup-${dateKey}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Backup failed:", err);
    return NextResponse.json({ error: "Could not create backup" }, { status: 500 });
  }
}
