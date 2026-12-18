import { NextResponse } from "next/server";
import { subDays, format } from "date-fns";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  DEFAULT_CAMPUS_TIMEZONE,
  formatCampusDateKey,
  getCampusDayBounds,
  isCampusOpenDay,
} from "@/lib/timezone";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = await prisma.settings
    .findUnique({ where: { id: "default" }, select: { timezone: true } })
    .catch(() => null);
  const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;

  const now = new Date();
  const todayBounds = getCampusDayBounds(now, timezone);
  const trendStart = getCampusDayBounds(subDays(now, 6), timezone).start;
  const watchlistStart = getCampusDayBounds(subDays(now, 29), timezone).start;

  const [
    activePeople,
    todayLogs,
    recentScans,
    failedToday,
    trendLogs,
    watchlistLogs,
  ] = await Promise.all([
    prisma.person.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        rollNumber: true,
        department: true,
        className: true,
        classId: true,
      },
    }),
    prisma.attendance.findMany({
      where: { markedAt: { gte: todayBounds.start, lte: todayBounds.end } },
      orderBy: { markedAt: "desc" },
      select: { personId: true, status: true },
    }),
    prisma.attendance.findMany({
      take: 8,
      orderBy: { markedAt: "desc" },
      include: {
        person: {
          select: { name: true, rollNumber: true, thumbnail: true, department: true },
        },
      },
    }),
    prisma.recognitionAttempt.count({
      where: {
        success: false,
        createdAt: { gte: todayBounds.start, lte: todayBounds.end },
      },
    }),
    prisma.attendance.findMany({
      where: {
        markedAt: { gte: trendStart, lte: todayBounds.end },
        status: { in: ["present", "late"] },
      },
      select: { markedAt: true },
    }),
    prisma.attendance.findMany({
      where: { markedAt: { gte: watchlistStart, lte: todayBounds.end } },
      select: { personId: true, status: true, markedAt: true },
    }),
  ]);

  const enrolled = activePeople.length;
  const statusByPerson = new Map<string, string>();
  for (const log of todayLogs) {
    if (!statusByPerson.has(log.personId)) {
      statusByPerson.set(log.personId, log.status);
    }
  }

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  for (const s of statusByPerson.values()) {
    if (s === "present") presentCount += 1;
    else if (s === "late") lateCount += 1;
    else if (s === "absent") absentCount += 1;
  }
  const attendedToday = presentCount + lateCount;
  const unmarkedToday = Math.max(0, enrolled - (presentCount + lateCount + absentCount));
  const rate = enrolled > 0 ? Math.round((attendedToday / enrolled) * 100) : 0;

  // 7-day trend grouped in campus timezone
  const countsByDay = new Map<string, number>();
  for (const log of trendLogs) {
    const key = formatCampusDateKey(log.markedAt, timezone);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  }

  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const day = subDays(now, i);
    const key = formatCampusDateKey(day, timezone);
    trend.push({
      date: format(day, "MMM d"),
      count: countsByDay.get(key) ?? 0,
    });
  }

  // 30-day shortage watchlist (< 75% across active campus days)
  const sessionDates = new Set<string>();
  const attendedDaysByPerson = new Map<string, Set<string>>();
  for (const p of activePeople) attendedDaysByPerson.set(p.id, new Set());

  for (const log of watchlistLogs) {
    const dayKey = formatCampusDateKey(log.markedAt, timezone);
    if (!isCampusOpenDay(dayKey)) continue;
    sessionDates.add(dayKey);
    if (log.status === "present" || log.status === "late") {
      attendedDaysByPerson.get(log.personId)?.add(dayKey);
    }
  }

  const totalSessions30d = sessionDates.size;
  const shortageWatchlist =
    totalSessions30d >= 2
      ? activePeople
          .map((p) => {
            const attended = attendedDaysByPerson.get(p.id)?.size ?? 0;
            const pct = Math.round((attended / totalSessions30d) * 100);
            return {
              id: p.id,
              name: p.name,
              rollNumber: p.rollNumber,
              className: p.className,
              classId: p.classId,
              attendedDays: attended,
              totalSessions: totalSessions30d,
              attendancePercentage: pct,
            };
          })
          .filter((item) => item.attendancePercentage < 75)
          .sort((a, b) => a.attendancePercentage - b.attendancePercentage)
          .slice(0, 12)
      : [];

  return NextResponse.json({
    overview: {
      enrolled,
      presentToday: attendedToday,
      attendanceRate: rate,
      failedAttemptsToday: failedToday,
      todayBreakdown: {
        present: presentCount,
        late: lateCount,
        absent: absentCount,
        unmarked: unmarkedToday,
      },
    },
    recentScans,
    trend,
    shortageWatchlist,
  });
}
