import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  DEFAULT_CAMPUS_TIMEZONE,
  formatCampusDateKey,
  getCampusDayBounds,
  getCampusDayBoundsForDateKey,
} from "@/lib/timezone";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const classId = searchParams.get("classId") || undefined;
  const dateParam = searchParams.get("date");

  const settings = await prisma.settings
    .findUnique({ where: { id: "default" }, select: { timezone: true } })
    .catch(() => null);
  const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;

  const dateKey =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : formatCampusDateKey(new Date(), timezone);
  const bounds = getCampusDayBoundsForDateKey(dateKey, timezone);

  const people = await prisma.person.findMany({
    where: {
      active: true,
      ...(classId ? { classId } : {}),
    },
    orderBy: { rollNumber: "asc" },
    select: {
      id: true,
      name: true,
      rollNumber: true,
      department: true,
      className: true,
      role: true,
      thumbnail: true,
    },
  });

  const logs = await prisma.attendance.findMany({
    where: {
      personId: { in: people.map((p) => p.id) },
      markedAt: { gte: bounds.start, lte: bounds.end },
    },
    orderBy: { markedAt: "desc" },
    select: {
      id: true,
      personId: true,
      status: true,
      method: true,
      markedAt: true,
      note: true,
    },
  });

  const logByPerson = new Map<string, (typeof logs)[number]>();
  for (const log of logs) {
    if (!logByPerson.has(log.personId)) {
      logByPerson.set(log.personId, log);
    }
  }

  const roster = people.map((p) => {
    const entry = logByPerson.get(p.id);
    return {
      ...p,
      attendanceId: entry?.id ?? null,
      status: entry?.status ?? "unmarked",
      method: entry?.method ?? null,
      markedAt: entry?.markedAt ?? null,
    };
  });

  return NextResponse.json({
    date: dateKey,
    timezone,
    roster,
    counts: {
      total: roster.length,
      present: roster.filter((r) => r.status === "present").length,
      late: roster.filter((r) => r.status === "late").length,
      absent: roster.filter((r) => r.status === "absent").length,
      unmarked: roster.filter((r) => r.status === "unmarked").length,
    },
  });
}

const markRemainingSchema = z.object({
  classId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(["absent", "late", "present"]).default("absent"),
  personIds: z.array(z.string().min(1)).optional(),
});

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = markRemainingSchema.parse(await req.json());
    const settings = await prisma.settings
      .findUnique({ where: { id: "default" }, select: { timezone: true } })
      .catch(() => null);
    const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;

    const todayBounds = getCampusDayBounds(new Date(), timezone);
    const dateKey = body.date || todayBounds.dateKey;
    const bounds = getCampusDayBoundsForDateKey(dateKey, timezone);

    const activePeople = await prisma.person.findMany({
      where: {
        active: true,
        ...(body.classId ? { classId: body.classId } : {}),
        ...(body.personIds && body.personIds.length > 0
          ? { id: { in: body.personIds } }
          : {}),
      },
      select: { id: true },
    });

    if (activePeople.length === 0) {
      return NextResponse.json({ created: 0 });
    }

    const existingLogs = await prisma.attendance.findMany({
      where: {
        personId: { in: activePeople.map((p) => p.id) },
        markedAt: { gte: bounds.start, lte: bounds.end },
      },
      select: { personId: true },
    });

    const alreadySet = new Set(existingLogs.map((l) => l.personId));
    const toCreate = activePeople.filter((p) => !alreadySet.has(p.id));

    if (toCreate.length === 0) {
      return NextResponse.json({ created: 0 });
    }

    // Stamp inside the target campus date (if backdated, use noon of that date; if today, use now)
    const isToday = dateKey === todayBounds.dateKey;
    const stamp = isToday
      ? new Date()
      : new Date(Math.floor((bounds.start.getTime() + bounds.end.getTime()) / 2));

    await prisma.attendance.createMany({
      data: toCreate.map((p) => ({
        personId: p.id,
        status: body.status,
        method: "manual",
        livenessPassed: true,
        markedAt: stamp,
        note: `Roll call marked ${body.status} by ${admin.name}`,
      })),
    });

    return NextResponse.json({ created: toCreate.length });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid roll call request" }, { status: 400 });
    }
    console.error("Roll call error:", e);
    return NextResponse.json({ error: "Failed to record roll call" }, { status: 500 });
  }
}
