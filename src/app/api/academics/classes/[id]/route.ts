import { NextResponse } from "next/server";
import { z } from "zod";
import { subDays, subMonths, format } from "date-fns";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  DEFAULT_CAMPUS_TIMEZONE,
  formatCampusDateKey,
  getCampusDayBounds,
  isCampusOpenDay,
} from "@/lib/timezone";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  courseId: z.string().min(1).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  const { searchParams } = new URL(req.url);
  const timeframe = (searchParams.get("timeframe") || "weekly") as "weekly" | "monthly" | "yearly";

  const [cls, settings] = await Promise.all([
    prisma.class.findUnique({
      where: { id },
      include: {
        course: { include: { department: true } },
        people: {
          where: { active: true },
          select: {
            id: true,
            name: true,
            rollNumber: true,
            role: true,
            thumbnail: true,
            active: true,
            createdAt: true,
          },
          orderBy: { rollNumber: "asc" },
        },
      },
    }),
    prisma.settings
      .findUnique({ where: { id: "default" }, select: { timezone: true } })
      .catch(() => null),
  ]);

  if (!cls) {
    return NextResponse.json({ error: "Class not found" }, { status: 404 });
  }

  const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;
  const now = new Date();
  const todayBounds = getCampusDayBounds(now, timezone);

  const startDate =
    timeframe === "monthly"
      ? getCampusDayBounds(subDays(now, 29), timezone).start
      : timeframe === "yearly"
      ? getCampusDayBounds(subDays(now, 364), timezone).start
      : getCampusDayBounds(subDays(now, 6), timezone).start;

  const studentIds = cls.people.map((p) => p.id);

  const logs = await prisma.attendance.findMany({
    where: {
      personId: { in: studentIds },
      markedAt: { gte: startDate, lte: todayBounds.end },
    },
    select: {
      id: true,
      personId: true,
      markedAt: true,
      status: true,
    },
    orderBy: { markedAt: "asc" },
  });

  const classSessionDates = new Set<string>();
  const studentDaysMap = new Map<string, Set<string>>();
  studentIds.forEach((sid) => studentDaysMap.set(sid, new Set()));

  for (const log of logs) {
    const dayKey = formatCampusDateKey(new Date(log.markedAt), timezone);
    if (!isCampusOpenDay(dayKey)) continue;
    classSessionDates.add(dayKey);
    if (log.status === "present" || log.status === "late") {
      studentDaysMap.get(log.personId)?.add(dayKey);
    }
  }

  const totalSessions = classSessionDates.size;

  const studentsWithStats = cls.people.map((person) => {
    const attendedDays = studentDaysMap.get(person.id)?.size || 0;
    const percentage =
      totalSessions > 0 ? Math.round((attendedDays / totalSessions) * 100) : 100;

    return {
      ...person,
      attendedDays,
      totalSessions,
      attendancePercentage: percentage,
    };
  });

  const totalPossible = cls.people.length * totalSessions;
  let totalAttendedMarks = 0;
  studentDaysMap.forEach((days) => {
    totalAttendedMarks += days.size;
  });
  const classAverageRate =
    totalPossible > 0 ? Math.round((totalAttendedMarks / totalPossible) * 100) : 100;

  const attendedLogs = logs.filter((l) => l.status === "present" || l.status === "late");
  const trend: Array<{ label: string; count: number; date: string }> = [];

  if (timeframe === "weekly") {
    for (let i = 6; i >= 0; i--) {
      const day = subDays(now, i);
      const dayStr = formatCampusDateKey(day, timezone);
      const count = attendedLogs.filter(
        (l) => formatCampusDateKey(new Date(l.markedAt), timezone) === dayStr
      ).length;
      trend.push({
        label: format(day, "EEE (MMM d)"),
        date: dayStr,
        count,
      });
    }
  } else if (timeframe === "monthly") {
    for (let i = 29; i >= 0; i--) {
      const day = subDays(now, i);
      const dayStr = formatCampusDateKey(day, timezone);
      const count = attendedLogs.filter(
        (l) => formatCampusDateKey(new Date(l.markedAt), timezone) === dayStr
      ).length;
      trend.push({
        label: format(day, "MMM d"),
        date: dayStr,
        count,
      });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const m = subMonths(now, i);
      const monthStr = formatCampusDateKey(m, timezone).slice(0, 7);
      const count = attendedLogs.filter(
        (l) => formatCampusDateKey(new Date(l.markedAt), timezone).slice(0, 7) === monthStr
      ).length;
      trend.push({
        label: format(m, "MMM yyyy"),
        date: monthStr,
        count,
      });
    }
  }

  return NextResponse.json({
    class: {
      id: cls.id,
      name: cls.name,
      course: cls.course,
      department: cls.course.department,
      enrolledCount: cls.people.length,
      totalSessions,
      averageAttendanceRate: classAverageRate,
      timeframe,
      trend,
      students: studentsWithStats,
    },
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  try {
    const body = updateSchema.parse(await req.json());
    const cls = await prisma.class.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.courseId ? { courseId: body.courseId } : {}),
      },
      include: {
        course: { include: { department: true } },
      },
    });

    if (body.name) {
      await prisma.person.updateMany({
        where: { classId: id },
        data: { className: body.name.trim() },
      });
    }

    return NextResponse.json({ class: cls });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid class update data" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Failed to update class" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  try {
    await prisma.person.updateMany({
      where: { classId: id },
      data: { classId: null },
    });

    await prisma.class.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to delete class" }, { status: 500 });
  }
}
