import { NextResponse } from "next/server";
import { subDays } from "date-fns";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/face-match";
import {
  DEFAULT_CAMPUS_TIMEZONE,
  formatCampusDateKey,
  getCampusDayBounds,
} from "@/lib/timezone";

export async function GET(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  if (!checkRateLimit(`portal:${ip}`, 30, 60_000)) {
    return NextResponse.json(
      { error: "Too many lookups. Please wait a minute." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const roll = searchParams.get("roll")?.trim();

  if (!roll || roll.length < 2 || roll.length > 50) {
    return NextResponse.json(
      { error: "Enter a valid roll number." },
      { status: 400 }
    );
  }

  const [person, settings] = await Promise.all([
    prisma.person.findFirst({
      where: {
        rollNumber: { equals: roll, mode: "insensitive" },
        active: true,
      },
      select: {
        id: true,
        name: true,
        rollNumber: true,
        department: true,
        className: true,
        classId: true,
        role: true,
      },
    }),
    prisma.settings
      .findUnique({ where: { id: "default" }, select: { timezone: true, collegeName: true } })
      .catch(() => null),
  ]);

  if (!person) {
    return NextResponse.json(
      { error: "No active student or staff record found for that roll number." },
      { status: 404 }
    );
  }

  const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;
  const now = new Date();
  const todayBounds = getCampusDayBounds(now, timezone);
  const monthStart = getCampusDayBounds(subDays(now, 29), timezone).start;

  // Compute total conducted sessions for the person's class in the last 30 days
  const classStudentIds = person.classId
    ? (
        await prisma.person.findMany({
          where: { classId: person.classId, active: true },
          select: { id: true },
        })
      ).map((p) => p.id)
    : [person.id];

  const [classLogs, personalLogs] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        personId: { in: classStudentIds },
        markedAt: { gte: monthStart, lte: todayBounds.end },
      },
      select: { markedAt: true },
    }),
    prisma.attendance.findMany({
      where: { personId: person.id },
      orderBy: { markedAt: "desc" },
      take: 60,
      select: {
        id: true,
        markedAt: true,
        status: true,
        method: true,
      },
    }),
  ]);

  const classSessionDates = new Set<string>();
  for (const log of classLogs) {
    classSessionDates.add(formatCampusDateKey(log.markedAt, timezone));
  }

  const attendedDays = new Set<string>();
  for (const log of personalLogs) {
    if (log.markedAt >= monthStart && (log.status === "present" || log.status === "late")) {
      attendedDays.add(formatCampusDateKey(log.markedAt, timezone));
    }
  }

  const totalSessions = classSessionDates.size;
  const attendedCount = attendedDays.size;
  const attendancePercentage =
    totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : 100;

  let standing = "Satisfactory";
  if (attendancePercentage >= 85) standing = "Excellent";
  else if (attendancePercentage < 50) standing = "Critical Shortage";
  else if (attendancePercentage < 75) standing = "Attendance Warning";

  return NextResponse.json({
    collegeName: settings?.collegeName || "Kips College G-9",
    student: {
      name: person.name,
      rollNumber: person.rollNumber,
      department: person.department,
      className: person.className,
      role: person.role,
    },
    summary: {
      attendedDays: attendedCount,
      totalSessions,
      attendancePercentage,
      standing,
    },
    recentHistory: personalLogs.slice(0, 10).map((l) => ({
      id: l.id,
      date: formatCampusDateKey(l.markedAt, timezone),
      time: l.markedAt.toISOString(),
      status: l.status,
      method: l.method,
    })),
  });
}
