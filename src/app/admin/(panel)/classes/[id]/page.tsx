"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Search,
  UserPlus,
  FileSpreadsheet,
  FileText,
  ArrowRightLeft,
  Printer,
  X,
} from "lucide-react";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { TransferClassModal } from "@/components/ui/TransferClassModal";
import { TransferIntoClassModal } from "@/components/ui/TransferIntoClassModal";

type Student = {
  id: string;
  name: string;
  rollNumber: string;
  role: string;
  thumbnail: string | null;
  active: boolean;
  attendedDays: number;
  totalSessions: number;
  attendancePercentage: number;
};

type ClassDetail = {
  id: string;
  name: string;
  course: { id: string; name: string };
  department: { id: string; name: string };
  enrolledCount: number;
  totalSessions: number;
  averageAttendanceRate: number;
  timeframe: "weekly" | "monthly" | "yearly";
  trend: Array<{ label: string; count: number; date: string }>;
  students: Student[];
};

function triggerDownload(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function HighlightMatch({ text, tokens }: { text: string; tokens: string[] }) {
  if (tokens.length === 0 || !text) return <>{text}</>;
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const splitRe = new RegExp(`(${escaped.join("|")})`, "gi");
  const testRe = new RegExp(`^(${escaped.join("|")})$`, "i");

  return (
    <>
      {text.split(splitRe).map((part, i) =>
        testRe.test(part) ? (
          <mark
            key={i}
            className="rounded bg-[var(--brand-soft)] px-0.5 font-semibold text-[var(--brand)]"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export default function ClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<ClassDetail | null>(null);
  const [timeframe, setTimeframe] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [transferStudent, setTransferStudent] = useState<{
    id: string;
    name: string;
    className: string;
    department: string;
    classId?: string | null;
  } | null>(null);
  const [transferIntoModalOpen, setTransferIntoModalOpen] = useState(false);

  async function reloadClassData(tf = timeframe) {
    try {
      setLoading(true);
      const res = await fetch(`/api/academics/classes/${id}?timeframe=${tf}`);
      const json = await res.json();
      if (res.ok) {
        setData(json.class);
        setError(null);
      } else {
        setError(json.error || "Failed to load class");
      }
    } catch {
      setError("Network error while loading class details");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/academics/classes/${id}?timeframe=${timeframe}`)
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (res.ok) {
          setData(json.class);
          setError(null);
        } else {
          setError(json.error || "Failed to load class");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Network error while loading class details");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, timeframe]);

  function handleExport(formatType: "csv" | "xlsx") {
    triggerDownload(
      `/api/academics/classes/${id}/export?format=${formatType}&timeframe=${timeframe}`
    );
  }

  const searchTokens = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filteredStudents = data?.students.filter((s) => {
    if (searchTokens.length === 0) return true;
    const nameLower = s.name.toLowerCase();
    const rollLower = s.rollNumber.toLowerCase();
    const roleLower = s.role.toLowerCase();
    return searchTokens.every(
      (token) =>
        nameLower.includes(token) ||
        rollLower.includes(token) ||
        roleLower.includes(token)
    );
  });

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/classes"
          className="text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
        >
          Classes &amp; Depts
        </Link>
        <Card className="p-8 text-center text-[15px] text-[var(--absent)]">{error}</Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Header */}
      <div className="border-b border-[var(--border)] pb-5">
        <nav aria-label="Breadcrumb" className="text-[13px] text-[var(--muted)]">
          <Link href="/admin/classes" className="hover:text-[var(--ink)] hover:underline">
            Classes &amp; Depts
          </Link>
          {data ? (
            <>
              <span className="mx-1.5">/</span>
              <span>{data.department.name}</span>
              <span className="mx-1.5">/</span>
              <span>{data.course.name}</span>
              <span className="mx-1.5">/</span>
              <span className="font-medium text-[var(--ink)]">{data.name}</span>
            </>
          ) : null}
        </nav>

        <div className="mt-2.5 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
            {data ? data.name : "Loading class…"}
          </h1>

          <div className="no-print flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer size={14} strokeWidth={1.75} />
              Print Register
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport("csv")}>
              <FileText size={14} strokeWidth={1.75} />
              Export Class (CSV)
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport("xlsx")}>
              <FileSpreadsheet size={14} strokeWidth={1.75} />
              Export Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setTransferIntoModalOpen(true)}
            >
              <ArrowRightLeft size={14} strokeWidth={1.75} />
              Transfer In
            </Button>
            <Link href="/admin/people/new">
              <Button size="sm">
                <UserPlus size={14} strokeWidth={1.75} />
                Add Student
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Timeframe Segmented Control & Summary Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Attendance time range"
          className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface-muted)] p-0.5"
        >
          {(["weekly", "monthly", "yearly"] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                if (tf !== timeframe) {
                  setLoading(true);
                  setTimeframe(tf);
                }
              }}
              className={`rounded-[6px] px-3 py-1.5 text-[13px] font-medium capitalize transition-colors duration-150 cursor-pointer ${
                timeframe === tf
                  ? "bg-[var(--brand)] text-white"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <p className="text-[13px] text-[var(--muted)]">
          {timeframe === "weekly" && "Showing the last 7 days"}
          {timeframe === "monthly" && "Showing the last 30 days"}
          {timeframe === "yearly" && "Showing the last 12 months"}
        </p>
      </div>

      {loading && !data ? (
        <Skeleton className="h-24" />
      ) : data ? (
        <dl className="grid grid-cols-3 divide-x divide-[var(--border)] border-y border-[var(--border)] py-4">
          <div className="pr-4">
            <dt className="text-[13px] text-[var(--muted)]">Class average</dt>
            <dd className="mt-1 font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)] tabular-nums">
              {data.averageAttendanceRate}%
            </dd>
          </div>
          <div className="px-4">
            <dt className="text-[13px] text-[var(--muted)]">Enrolled students</dt>
            <dd className="mt-1 font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)] tabular-nums">
              {data.enrolledCount}
            </dd>
          </div>
          <div className="pl-4">
            <dt className="text-[13px] text-[var(--muted)]">Sessions held</dt>
            <dd className="mt-1 font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)] tabular-nums">
              {data.totalSessions}
            </dd>
          </div>
        </dl>
      ) : null}

      {/* Attendance Chart */}
      {data && data.trend.length > 0 ? (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
            Attendance Trend
          </h2>
          <Card className="mt-3 p-4">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#5B6776", fontSize: 13 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#5B6776", fontSize: 13 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #E1E6EB",
                      background: "#FFFFFF",
                      color: "#0F1B2D",
                      fontSize: 13,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#1B2A4A"
                    fill="#1B2A4A"
                    fillOpacity={0.08}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </section>
      ) : null}

      {/* Student Roster */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
            Students
          </h2>

          <div className="relative w-full max-w-xs">
            <Search
              size={15}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              type="text"
              placeholder="Search name or roll number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9.5 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pl-9 pr-8 text-[13px] text-[var(--ink)] placeholder:text-[var(--muted)] transition-colors focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            ) : null}
          </div>
        </div>

        {loading && !data ? (
          <Skeleton className="h-64" />
        ) : !data || data.students.length === 0 ? (
          <Card>
            <EmptyState
              title={`No students in ${data?.name || "this class"} yet`}
              description="Add the first student or transfer an existing student into this class."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setTransferIntoModalOpen(true)}
                  >
                    <ArrowRightLeft size={14} strokeWidth={1.75} />
                    Transfer In
                  </Button>
                  <Link href="/admin/people/new">
                    <Button size="sm">Add Student</Button>
                  </Link>
                </div>
              }
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[15px]">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[13px] text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Student</th>
                    <th className="px-4 py-3 font-medium">Roll Number</th>
                    <th className="px-4 py-3 text-center font-medium">Sessions</th>
                    <th className="px-4 py-3 font-medium">Attendance</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredStudents && filteredStudents.length > 0 ? (
                    filteredStudents.map((student) => {
                      const barColor =
                        student.attendancePercentage >= 75
                          ? "bg-[var(--present)]"
                          : student.attendancePercentage >= 50
                          ? "bg-[var(--late)]"
                          : "bg-[var(--absent)]";
                      const textColor =
                        student.attendancePercentage >= 75
                          ? "text-[var(--present)]"
                          : student.attendancePercentage >= 50
                          ? "text-[var(--late)]"
                          : "text-[var(--absent)]";

                      return (
                        <tr key={student.id} className="hover:bg-[var(--surface-hover)]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {student.thumbnail ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={student.thumbnail}
                                  alt={student.name}
                                  className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[13px] font-medium text-[var(--ink)]">
                                  {student.name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <span className="font-medium text-[var(--ink)]">
                                <HighlightMatch text={student.name} tokens={searchTokens} />
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-[13px] text-[var(--muted)] tabular-nums">
                            <HighlightMatch text={student.rollNumber} tokens={searchTokens} />
                          </td>

                          <td className="px-4 py-3 text-center text-[13px] text-[var(--ink)] tabular-nums">
                            {student.attendedDays} / {student.totalSessions}
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-1.5 w-20 overflow-hidden rounded-[4px] bg-[var(--surface-muted)]">
                                <div
                                  className={`h-full ${barColor}`}
                                  style={{ width: `${student.attendancePercentage}%` }}
                                />
                              </div>
                              <span className={`text-[13px] font-semibold tabular-nums ${textColor}`}>
                                {student.attendancePercentage}%
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setTransferStudent({
                                    id: student.id,
                                    name: student.name,
                                    className: data.name,
                                    department: data.department.name,
                                    classId: data.id,
                                  })
                                }
                              >
                                Transfer
                              </Button>
                              <Link href={`/admin/people/${student.id}`}>
                                <Button size="sm" variant="secondary">
                                  Edit
                                </Button>
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[13px] text-[var(--muted)]">
                        No students matching &ldquo;{search}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      <TransferClassModal
        open={transferStudent !== null}
        person={transferStudent}
        onSuccess={() => {
          setTransferStudent(null);
          void reloadClassData();
        }}
        onCancel={() => setTransferStudent(null)}
      />

      <TransferIntoClassModal
        open={transferIntoModalOpen}
        targetClass={
          data
            ? {
                id: data.id,
                name: data.name,
                courseName: data.course.name,
                deptName: data.department.name,
              }
            : null
        }
        onSuccess={() => {
          setTransferIntoModalOpen(false);
          void reloadClassData();
        }}
        onCancel={() => setTransferIntoModalOpen(false)}
      />
    </div>
  );
}
