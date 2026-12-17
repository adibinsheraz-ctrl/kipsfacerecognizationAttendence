"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, FileSpreadsheet, FileText } from "lucide-react";
import type { AttendanceReport, ReportGroup } from "@/lib/attendance-report";
import {
  Button,
  Card,
  EmptyState,
  Label,
  Select,
  Skeleton,
} from "@/components/ui/primitives";

type Scope = "college" | "department" | "class";
type Timeframe = "weekly" | "monthly" | "yearly" | "all";

type DeptNode = {
  id: string;
  name: string;
  courses: Array<{
    id: string;
    name: string;
    classes: Array<{ id: string; name: string }>;
  }>;
};

const SCOPES: Array<{ value: Scope; label: string }> = [
  { value: "college", label: "Whole College" },
  { value: "department", label: "Department" },
  { value: "class", label: "Class" },
];

const TIMEFRAMES: Array<{ value: Timeframe; label: string }> = [
  { value: "weekly", label: "Last 7 days" },
  { value: "monthly", label: "Last 30 days" },
  { value: "yearly", label: "Academic year" },
  { value: "all", label: "All recorded sessions" },
];

function rateColor(rate: number, hasSessions: boolean): string {
  if (!hasSessions) return "var(--border-strong)";
  if (rate >= 85) return "var(--present)";
  if (rate >= 75) return "var(--brand)";
  if (rate >= 50) return "var(--late)";
  return "var(--absent)";
}

function StandingBadge({ standing }: { standing: string }) {
  const cls =
    standing === "Excellent"
      ? "border-[var(--present)]/25 bg-[var(--present-soft)] text-[var(--present)]"
      : standing === "Satisfactory"
      ? "border-[var(--brand)]/25 bg-[var(--brand-soft)] text-[var(--brand)]"
      : standing === "Attendance Warning"
      ? "border-[var(--late)]/25 bg-[var(--late-soft)] text-[var(--late)]"
      : standing === "Critical Shortage"
      ? "border-[var(--absent)]/25 bg-[var(--absent-soft)] text-[var(--absent)]"
      : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[13px] font-medium ${cls}`}
    >
      {standing}
    </span>
  );
}

function RateBar({ rate, hasSessions }: { rate: number; hasSessions: boolean }) {
  const width = Math.max(0, Math.min(100, rate));
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-[var(--surface-muted)]">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{
            width: hasSessions ? `${width}%` : "0%",
            background: rateColor(rate, hasSessions),
          }}
        />
      </div>
      <span className="w-10 text-right text-[13px] font-semibold text-[var(--ink)] tabular-nums">
        {hasSessions ? `${rate}%` : "—"}
      </span>
    </div>
  );
}

export default function ReportsPage() {
  const [scope, setScope] = useState<Scope>("college");
  const [timeframe, setTimeframe] = useState<Timeframe>("monthly");
  const [departments, setDepartments] = useState<DeptNode[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");

  const [result, setResult] = useState<{
    key: string;
    report: AttendanceReport | null;
    error: string | null;
  }>({ key: "", report: null, error: null });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/academics/hierarchy")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const depts: DeptNode[] = data.departments || [];
        setDepartments(depts);
        const firstDept = depts[0];
        const firstClass = depts
          .flatMap((d) => d.courses.flatMap((c) => c.classes.map((cl) => cl.id)))[0];
        if (firstDept) setDepartmentId((prev) => prev || firstDept.id);
        if (firstClass) setClassId((prev) => prev || firstClass);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const classOptions = useMemo(
    () =>
      departments.flatMap((d) =>
        d.courses.flatMap((c) =>
          c.classes.map((cl) => ({
            id: cl.id,
            label: `${d.name} · ${c.name} · ${cl.name}`,
          }))
        )
      ),
    [departments]
  );

  const missingSelection =
    (scope === "department" && !departmentId) || (scope === "class" && !classId);

  const requestKey = missingSelection
    ? ""
    : `${scope}|${timeframe}|${departmentId}|${classId}`;
  const loading = requestKey !== "" && result.key !== requestKey;
  const report = requestKey !== "" && result.key === requestKey ? result.report : null;
  const error = requestKey !== "" && result.key === requestKey ? result.error : null;

  useEffect(() => {
    if (!requestKey) return;

    let cancelled = false;
    const params = new URLSearchParams({ scope, timeframe });
    if (scope === "department") params.set("departmentId", departmentId);
    if (scope === "class") params.set("classId", classId);

    fetch(`/api/attendance/report?${params.toString()}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Could not load the attendance report.");
        return data as { report: AttendanceReport };
      })
      .then((data) => {
        if (cancelled) return;
        setResult({ key: requestKey, report: data.report, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          report: null,
          error: err instanceof Error ? err.message : "Could not reach the server.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, scope, timeframe, departmentId, classId]);

  function download(formatType: "xlsx" | "csv") {
    if (!report) return;
    const params = new URLSearchParams({ scope, timeframe, format: formatType });
    if (scope === "department") params.set("departmentId", departmentId);
    if (scope === "class") params.set("classId", classId);

    const link = document.createElement("a");
    link.href = `/api/attendance/report/export?${params.toString()}`;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function drillDown(group: ReportGroup) {
    if (scope === "college" && group.departmentId) {
      setDepartmentId(group.departmentId);
      setScope("department");
    } else if (scope === "department" && group.classId) {
      setClassId(group.classId);
      setScope("class");
    } else {
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hasSessions = (report?.summary.totalSessions ?? 0) > 0;

  const summaryItems = report
    ? [
        {
          label: "Attendance rate",
          value: hasSessions ? `${report.summary.attendanceRate}%` : "—",
          note: hasSessions
            ? `${report.summary.attendedMarks} attended of ${report.summary.totalPossible} possible marks`
            : "No sessions in this period",
        },
        {
          label: "Sessions conducted",
          value: String(report.summary.totalSessions),
          note: "Unique campus days with marks",
        },
        {
          label: "Students enrolled",
          value: String(report.summary.enrolled),
          note: report.scope === "class" ? "Active students in this class" : "Active students in this scope",
        },
        {
          label: "Below 75%",
          value: String(report.summary.below75),
          note: hasSessions ? "Students who need follow-up" : "No sessions recorded",
        },
      ]
    : [];

  const breakdownTitle =
    scope === "class"
      ? "Student Attendance"
      : scope === "department"
      ? "Class Breakdown"
      : "Department Breakdown";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-[22px] font-semibold leading-snug text-[var(--ink)]">
            Attendance Reports
          </h1>
          <p className="mt-1 text-[15px] text-[var(--muted)]">
            View attendance rates for the whole college, a department, or a class. Download an official Excel or CSV report.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => download("csv")}
            disabled={!report || loading || missingSelection}
          >
            <FileText size={14} strokeWidth={1.75} />
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => download("xlsx")}
            disabled={!report || loading || missingSelection}
          >
            <FileSpreadsheet size={14} strokeWidth={1.75} />
            Download Excel Report
          </Button>
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-3">
          <div>
            <Label>Show attendance for</Label>
            <div
              role="tablist"
              aria-label="Report scope"
              className="grid grid-cols-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-muted)] p-0.5 sm:inline-flex"
            >
              {SCOPES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="tab"
                  aria-selected={scope === s.value}
                  onClick={() => setScope(s.value)}
                  className={`rounded-[6px] px-2 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer sm:px-3.5 ${
                    scope === s.value
                      ? "bg-[var(--brand)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {scope === "department" ? (
            <div>
              <Label htmlFor="report-dept">Department</Label>
              <Select
                id="report-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                {departments.length === 0 ? (
                  <option value="">No departments yet</option>
                ) : (
                  departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))
                )}
              </Select>
            </div>
          ) : null}

          {scope === "class" ? (
            <div>
              <Label htmlFor="report-class">Class</Label>
              <Select
                id="report-class"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                {classOptions.length === 0 ? (
                  <option value="">No classes yet</option>
                ) : (
                  classOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))
                )}
              </Select>
            </div>
          ) : null}

          <div>
            <Label htmlFor="report-timeframe">Timeframe</Label>
            <Select
              id="report-timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as Timeframe)}
            >
              {TIMEFRAMES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {missingSelection ? (
        <Card>
          <EmptyState
            title={scope === "department" ? "No department selected" : "No class selected"}
            description={
              scope === "department"
                ? "Create a department in Classes & Depts to view its attendance."
                : "Create a class in Classes & Depts to view its attendance."
            }
          />
        </Card>
      ) : loading ? (
        <div className="space-y-6">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      ) : error ? (
        <Card className="p-8 text-center">
          <p className="text-[15px] font-medium text-[var(--absent)]">{error}</p>
        </Card>
      ) : report ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              {report.scopeName}
            </h2>
            <span className="text-[13px] text-[var(--muted)]">
              {report.scopeDetail} · {report.periodLabel}
            </span>
          </div>

          <dl className="grid grid-cols-2 divide-y divide-[var(--border)] border-b border-[var(--border)] pb-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {summaryItems.map((item, idx) => (
              <div
                key={item.label}
                className={`py-3 sm:py-1 ${idx > 0 ? "sm:pl-6" : ""} ${idx < 3 ? "sm:pr-6" : ""}`}
              >
                <dt className="text-[13px] font-medium text-[var(--muted)]">{item.label}</dt>
                <dd className="mt-1 text-[26px] font-semibold leading-none text-[var(--ink)] tabular-nums">
                  {item.value}
                </dd>
                <dd className="mt-1.5 text-[13px] text-[var(--muted)]">{item.note}</dd>
              </div>
            ))}
          </dl>

          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">{breakdownTitle}</h2>
              <span className="text-[13px] text-[var(--muted)]">
                {scope === "class"
                  ? "Present and Late both count as attended"
                  : "Select a row to open the next level"}
              </span>
            </div>

            {scope === "class" ? (
              report.students.length === 0 ? (
                <Card className="mt-3">
                  <EmptyState
                    title="No students in this class"
                    description="Enroll students and assign them to this class to see attendance."
                  />
                </Card>
              ) : (
                <Card className="mt-3 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[15px]">
                      <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[13px] text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-3 font-medium">Roll Number</th>
                          <th className="px-4 py-3 font-medium">Student</th>
                          <th className="px-4 py-3 font-medium">Attended</th>
                          <th className="px-4 py-3 font-medium">Attendance Rate</th>
                          <th className="px-4 py-3 text-right font-medium">Standing</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {report.students.map((s) => (
                          <tr key={s.id} className="hover:bg-[var(--surface-hover)]">
                            <td className="px-4 py-3 text-[13px] text-[var(--muted)] tabular-nums">
                              {s.rollNumber}
                            </td>
                            <td className="px-4 py-3 font-medium text-[var(--ink)]">{s.name}</td>
                            <td className="px-4 py-3 text-[13px] text-[var(--ink)] tabular-nums">
                              {s.attendedDays} / {s.totalSessions}
                            </td>
                            <td className="px-4 py-3">
                              <RateBar rate={s.percentage} hasSessions={hasSessions} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <StandingBadge standing={s.standing} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )
            ) : report.breakdown.length === 0 ? (
              <Card className="mt-3">
                <EmptyState
                  title="No students in this scope"
                  description="Enroll students in Classes & Depts to see attendance rates here."
                />
              </Card>
            ) : (
              <Card className="mt-3 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[15px]">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[13px] text-[var(--muted)]">
                      <tr>
                        <th className="px-4 py-3 font-medium">
                          {scope === "department" ? "Class" : "Department"}
                        </th>
                        <th className="px-4 py-3 font-medium">Detail</th>
                        <th className="px-4 py-3 font-medium">Students</th>
                        <th className="px-4 py-3 font-medium">Sessions</th>
                        <th className="px-4 py-3 font-medium">Attendance Rate</th>
                        <th className="px-4 py-3 text-right font-medium">Standing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {report.breakdown.map((g) => {
                        const drillable =
                          (scope === "college" && !!g.departmentId) ||
                          (scope === "department" && !!g.classId);
                        return (
                          <tr key={g.id} className="hover:bg-[var(--surface-hover)]">
                            <td className="px-4 py-3 font-medium text-[var(--ink)]">
                              {drillable ? (
                                <button
                                  type="button"
                                  onClick={() => drillDown(g)}
                                  className="inline-flex items-center gap-1 text-left font-medium text-[var(--brand)] hover:underline cursor-pointer"
                                >
                                  {g.name}
                                  <ChevronRight size={14} strokeWidth={2} />
                                </button>
                              ) : (
                                g.name
                              )}
                            </td>
                            <td className="px-4 py-3 text-[13px] text-[var(--muted)]">{g.detail}</td>
                            <td className="px-4 py-3 text-[13px] text-[var(--ink)] tabular-nums">
                              {g.students}
                            </td>
                            <td className="px-4 py-3 text-[13px] text-[var(--ink)] tabular-nums">
                              {report.summary.totalSessions}
                            </td>
                            <td className="px-4 py-3">
                              <RateBar rate={g.percentage} hasSessions={hasSessions} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <StandingBadge standing={g.standing} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </section>

          <p className="text-[13px] text-[var(--muted)]">
            Excel report includes an executive summary, student roster, and full attendance logs. Campus timezone: {report.timezone}.
          </p>
        </>
      ) : null}
    </div>
  );
}
