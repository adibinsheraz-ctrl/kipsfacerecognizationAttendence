import { subDays } from "date-fns";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  DEFAULT_CAMPUS_TIMEZONE,
  formatCampusDateKey,
  formatCampusTime,
  getCampusDayBounds,
  isCampusOpenDay,
} from "@/lib/timezone";

export type ReportScope = "college" | "department" | "class";
export type ReportTimeframe = "weekly" | "monthly" | "yearly" | "all";

export const REPORT_SCOPES: ReportScope[] = ["college", "department", "class"];
export const REPORT_TIMEFRAMES: ReportTimeframe[] = ["weekly", "monthly", "yearly", "all"];

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Attendance rate as a whole percent. Zero sessions gives 0. */
export function ratePercent(attended: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((attended / total) * 100)));
}

/** Academic standing label for a rate and session count. */
export function standingFor(rate: number, hasSessions: boolean): string {
  if (!hasSessions) return "No Data";
  if (rate >= 85) return "Excellent";
  if (rate >= 75) return "Satisfactory";
  if (rate >= 50) return "Attendance Warning";
  return "Critical Shortage";
}

/** Turns a YYYY-MM-DD key into "17 Dec 2026" without timezone drift. */
export function formatDateKeyLabel(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

export function parseReportScope(value: string | null): ReportScope | null {
  return REPORT_SCOPES.includes(value as ReportScope) ? (value as ReportScope) : null;
}

export function parseReportTimeframe(value: string | null): ReportTimeframe {
  return REPORT_TIMEFRAMES.includes(value as ReportTimeframe)
    ? (value as ReportTimeframe)
    : "monthly";
}

export type ReportStudent = {
  id: string;
  name: string;
  rollNumber: string;
  role: string;
  department: string;
  className: string;
  courseName: string;
  attendedDays: number;
  totalSessions: number;
  percentage: number;
  standing: string;
};

export type ReportGroup = {
  id: string;
  name: string;
  detail: string;
  students: number;
  attendedMarks: number;
  totalPossible: number;
  percentage: number;
  standing: string;
  below75: number;
  departmentId: string | null;
  classId: string | null;
};

export type ReportLog = {
  id: string;
  markedAt: string;
  dateKey: string;
  timeLabel: string;
  status: string;
  method: string;
  confidence: number | null;
  note: string | null;
  name: string;
  rollNumber: string;
  department: string;
  className: string;
};

export type AttendanceReport = {
  scope: ReportScope;
  timeframe: ReportTimeframe;
  collegeName: string;
  scopeName: string;
  scopeLabel: string;
  scopeDetail: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  generatedBy: string;
  timezone: string;
  summary: {
    enrolled: number;
    totalSessions: number;
    attendanceRate: number;
    attendedMarks: number;
    totalPossible: number;
    below75: number;
    presentLogs: number;
    lateLogs: number;
    absentLogs: number;
  };
  breakdown: ReportGroup[];
  students: ReportStudent[];
  logs: ReportLog[];
};

export type ReportResult =
  | { ok: true; report: AttendanceReport }
  | { ok: false; status: number; error: string };

type PersonWithClass = Prisma.PersonGetPayload<{
  include: {
    class: {
      include: {
        course: {
          include: { department: true };
        };
      };
    };
  };
}>;

function deptNameOf(p: PersonWithClass): string {
  return p.class?.course?.department?.name || p.department || "Unassigned";
}

function classNameOf(p: PersonWithClass): string {
  return p.class?.name || p.className || "";
}

function courseNameOf(p: PersonWithClass): string {
  return p.class?.course?.name || "";
}

function buildGroup(
  key: string,
  name: string,
  detail: string,
  members: Array<{ student: ReportStudent; person: PersonWithClass }>,
  totalSessions: number,
  hasSessions: boolean,
  departmentId: string | null,
  classId: string | null
): ReportGroup {
  const attendedMarks = members.reduce((sum, m) => sum + m.student.attendedDays, 0);
  const totalPossible = members.length * totalSessions;
  const percentage = ratePercent(attendedMarks, totalPossible);
  return {
    id: key,
    name,
    detail,
    students: members.length,
    attendedMarks,
    totalPossible,
    percentage,
    standing: standingFor(percentage, hasSessions && members.length > 0),
    below75: hasSessions
      ? members.filter((m) => m.student.percentage < 75).length
      : 0,
    departmentId,
    classId,
  };
}

export async function buildAttendanceReport(params: {
  scope: ReportScope;
  departmentId?: string | null;
  classId?: string | null;
  timeframe: ReportTimeframe;
  generatedBy: string;
}): Promise<ReportResult> {
  const { scope, departmentId, classId, timeframe, generatedBy } = params;

  const settings = await prisma.settings
    .findUnique({
      where: { id: "default" },
      select: { timezone: true, collegeName: true },
    })
    .catch(() => null);
  const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;
  const collegeName = settings?.collegeName || "Kips College G-9";

  let where: Prisma.PersonWhereInput = { active: true };
  let scopeName = "Whole College";
  let scopeLabel = `Whole College — ${collegeName}`;
  let scopeDetail = "All departments";

  if (scope === "department") {
    if (!departmentId) {
      return { ok: false, status: 400, error: "Department is required for this scope." };
    }
    const dept = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!dept) return { ok: false, status: 404, error: "Department not found." };
    where = { active: true, class: { course: { departmentId } } };
    scopeName = dept.name;
    scopeLabel = dept.name;
    scopeDetail = "Department";
  } else if (scope === "class") {
    if (!classId) {
      return { ok: false, status: 400, error: "Class is required for this scope." };
    }
    const cls = await prisma.class.findUnique({
      where: { id: classId },
      include: { course: { include: { department: true } } },
    });
    if (!cls) return { ok: false, status: 404, error: "Class not found." };
    where = { active: true, classId };
    scopeName = cls.name;
    scopeLabel = `${cls.name} — ${cls.course.name}`;
    scopeDetail = `${cls.course.department.name} · ${cls.course.name}`;
  }

  const now = new Date();
  const todayBounds = getCampusDayBounds(now, timezone);
  const endKey = todayBounds.dateKey;
  let range: { gte?: Date; lte?: Date } | undefined;
  let periodLabel = "All Recorded Sessions";
  let startKey = "";

  if (timeframe !== "all") {
    const days = timeframe === "weekly" ? 6 : timeframe === "monthly" ? 29 : 364;
    const startDay = subDays(now, days);
    const startBounds = getCampusDayBounds(startDay, timezone);
    range = { gte: startBounds.start, lte: todayBounds.end };
    startKey = startBounds.dateKey;
    const prefix =
      timeframe === "weekly" ? "Last 7 Days" : timeframe === "monthly" ? "Last 30 Days" : "Academic Year";
    periodLabel = `${prefix} (${formatDateKeyLabel(startKey)} – ${formatDateKeyLabel(endKey)})`;
  }

  const people = await prisma.person.findMany({
    where,
    include: {
      class: {
        include: { course: { include: { department: true } } },
      },
    },
    orderBy: { rollNumber: "asc" },
  });

  const ids = people.map((p) => p.id);
  const logs =
    ids.length === 0
      ? []
      : await prisma.attendance.findMany({
          where: { personId: { in: ids }, ...(range ? { markedAt: range } : {}) },
          orderBy: { markedAt: "desc" },
        });

  const sessionDates = new Set<string>();
  const attendedDaysByPerson = new Map<string, Set<string>>();
  for (const p of people) attendedDaysByPerson.set(p.id, new Set());

  let presentLogs = 0;
  let lateLogs = 0;
  let absentLogs = 0;

  for (const log of logs) {
    const dayKey = formatCampusDateKey(new Date(log.markedAt), timezone);
    if (!isCampusOpenDay(dayKey)) continue;
    sessionDates.add(dayKey);
    if (log.status === "present" || log.status === "late") {
      attendedDaysByPerson.get(log.personId)?.add(dayKey);
    }
    if (log.status === "present") presentLogs += 1;
    else if (log.status === "late") lateLogs += 1;
    else if (log.status === "absent") absentLogs += 1;
  }

  const totalSessions = sessionDates.size;
  const hasSessions = totalSessions > 0;

  const students: ReportStudent[] = people.map((p) => {
    const attended = attendedDaysByPerson.get(p.id)?.size ?? 0;
    const percentage = ratePercent(attended, totalSessions);
    return {
      id: p.id,
      name: p.name,
      rollNumber: p.rollNumber,
      role: p.role,
      department: deptNameOf(p),
      className: classNameOf(p),
      courseName: courseNameOf(p),
      attendedDays: attended,
      totalSessions,
      percentage,
      standing: standingFor(percentage, hasSessions),
    };
  });

  const studentById = new Map(students.map((s) => [s.id, s]));
  const personById = new Map(people.map((p) => [p.id, p]));

  const members = people.map((p) => ({
    person: p,
    student: studentById.get(p.id)!,
  }));

  let breakdown: ReportGroup[] = [];

  if (scope === "college") {
    const groups = new Map<
      string,
      { name: string; detail: string; departmentId: string | null; members: typeof members }
    >();
    for (const m of members) {
      const dept = m.person.class?.course?.department;
      const name = deptNameOf(m.person);
      const key = dept ? `dept:${dept.id}` : `deptname:${name.toLowerCase()}`;
      if (!groups.has(key)) {
        groups.set(key, {
          name,
          detail: "",
          departmentId: dept?.id ?? null,
          members: [],
        });
      }
      groups.get(key)!.members.push(m);
    }
    breakdown = Array.from(groups.entries()).map(([key, g]) => {
      const classNames = new Set(g.members.map((x) => classNameOf(x.person)).filter(Boolean));
      const detail =
        classNames.size > 0
          ? `${classNames.size} ${classNames.size === 1 ? "class" : "classes"}`
          : "No class assigned";
      return buildGroup(
        key,
        g.name,
        detail,
        g.members,
        totalSessions,
        hasSessions,
        g.departmentId,
        null
      );
    });
  } else if (scope === "department") {
    const groups = new Map<
      string,
      { name: string; detail: string; classId: string | null; members: typeof members }
    >();
    for (const m of members) {
      const cls = m.person.class;
      const name = classNameOf(m.person) || "Unassigned";
      const key = cls ? `class:${cls.id}` : `classname:${name.toLowerCase()}`;
      if (!groups.has(key)) {
        groups.set(key, {
          name,
          detail: courseNameOf(m.person) || "No course assigned",
          classId: cls?.id ?? null,
          members: [],
        });
      }
      groups.get(key)!.members.push(m);
    }
    breakdown = Array.from(groups.entries()).map(([key, g]) =>
      buildGroup(key, g.name, g.detail, g.members, totalSessions, hasSessions, null, g.classId)
    );
  }

  breakdown.sort((a, b) => b.percentage - a.percentage || a.name.localeCompare(b.name));

  const attendedMarks = students.reduce((sum, s) => sum + s.attendedDays, 0);
  const totalPossible = people.length * totalSessions;
  const attendanceRate = ratePercent(attendedMarks, totalPossible);
  const below75 = hasSessions ? students.filter((s) => s.percentage < 75).length : 0;

  const logsOut: ReportLog[] = logs.map((l) => {
    const p = personById.get(l.personId);
    const d = new Date(l.markedAt);
    return {
      id: l.id,
      markedAt: d.toISOString(),
      dateKey: formatCampusDateKey(d, timezone),
      timeLabel: formatCampusTime(d, timezone),
      status: l.status || "present",
      method: l.method,
      confidence: l.confidence,
      note: l.note,
      name: p?.name ?? "",
      rollNumber: p?.rollNumber ?? "",
      department: p ? deptNameOf(p) : "",
      className: p ? classNameOf(p) : "",
    };
  });

  const generatedStamp = `${formatDateKeyLabel(endKey)}, ${formatCampusTime(now, timezone)}`;

  return {
    ok: true,
    report: {
      scope,
      timeframe,
      collegeName,
      scopeName,
      scopeLabel,
      scopeDetail,
      periodLabel,
      periodStart: startKey || (logsOut.length > 0 ? [...sessionDates].sort()[0] : ""),
      periodEnd: startKey ? endKey : (logsOut.length > 0 ? [...sessionDates].sort().slice(-1)[0] : endKey),
      generatedAt: generatedStamp,
      generatedBy,
      timezone,
      summary: {
        enrolled: people.length,
        totalSessions,
        attendanceRate,
        attendedMarks,
        totalPossible,
        below75,
        presentLogs,
        lateLogs,
        absentLogs,
      },
      breakdown,
      students,
      logs: logsOut,
    },
  };
}
