"use client";

import { useCallback, useEffect, useState } from "react";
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
import { format } from "date-fns";
import { RefreshCw, ScanFace, UserPlus } from "lucide-react";
import { Button, Card, Skeleton, StatusBadge } from "@/components/ui/primitives";

type Stats = {
  overview: {
    enrolled: number;
    presentToday: number;
    attendanceRate: number;
    failedAttemptsToday: number;
    todayBreakdown?: {
      present: number;
      late: number;
      absent: number;
      unmarked: number;
    };
  };
  recentScans: Array<{
    id: string;
    markedAt: string;
    person: {
      name: string;
      rollNumber: string;
      thumbnail: string | null;
      department: string;
    };
  }>;
  trend: Array<{ date: string; count: number }>;
  shortageWatchlist?: Array<{
    id: string;
    name: string;
    rollNumber: string;
    className: string;
    classId: string | null;
    attendedDays: number;
    totalSessions: number;
    attendancePercentage: number;
  }>;
};

type SecurityLogItem = {
  id: string;
  type: string;
  ip: string;
  email: string | null;
  details: string | null;
  createdAt: string;
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [securityLogs, setSecurityLogs] = useState<SecurityLogItem[]>([]);
  const [failedLogins24h, setFailedLogins24h] = useState(0);

  const loadDashboard = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [statsRes, secRes] = await Promise.all([
        fetch("/api/stats"),
        fetch("/api/security/logs"),
      ]);

      if (!statsRes.ok) {
        throw new Error("Could not load attendance overview.");
      }

      const statsData = await statsRes.json();
      setStats(statsData);
      setError(null);

      if (secRes.ok) {
        const secData = await secRes.json();
        setSecurityLogs(secData.logs || []);
        setFailedLogins24h(secData.failedCount24h || 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load overview.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [statsRes, secRes] = await Promise.all([
          fetch("/api/stats"),
          fetch("/api/security/logs"),
        ]);
        if (cancelled) return;
        if (!statsRes.ok) {
          setError("Could not load attendance overview.");
          return;
        }
        const statsData = await statsRes.json();
        if (!cancelled) {
          setStats(statsData);
          setError(null);
        }
        if (secRes.ok) {
          const secData = await secRes.json();
          if (!cancelled) {
            setSecurityLogs(secData.logs || []);
            setFailedLogins24h(secData.failedCount24h || 0);
          }
        }
      } catch {
        if (!cancelled) setError("Could not reach the server.");
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error && !stats) {
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="text-[15px] font-medium text-[var(--absent)]">{error}</p>
        <Button className="mt-4" size="sm" onClick={() => void loadDashboard(true)}>
          <RefreshCw size={14} strokeWidth={1.75} />
          Try Again
        </Button>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-10 w-48" />
        </div>
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const breakdown = stats.overview.todayBreakdown;
  const summaryItems = [
    {
      label: "Today's attendance",
      value: `${stats.overview.attendanceRate}%`,
      note: breakdown
        ? `${breakdown.present} present, ${breakdown.late} late, ${breakdown.absent} absent`
        : `${stats.overview.presentToday} of ${stats.overview.enrolled} enrolled`,
    },
    {
      label: "Enrolled people",
      value: String(stats.overview.enrolled),
      note: breakdown ? `${breakdown.unmarked} unmarked today` : "Active profiles",
    },
    {
      label: "Unmatched scans today",
      value: String(stats.overview.failedAttemptsToday),
      note: "Rejected or unrecognized",
    },
    {
      label: "Failed sign-ins (24h)",
      value: String(failedLogins24h),
      note: failedLogins24h > 0 ? "Review log below" : "No failed attempts",
    },
  ];

  const watchlist = stats.shortageWatchlist || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
            Overview
          </h1>
          <p className="mt-1 text-[15px] text-[var(--muted)]">
            Daily attendance summary for Kips College G-9
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadDashboard(true)}
            loading={refreshing}
          >
            <RefreshCw size={14} strokeWidth={1.75} />
            Refresh
          </Button>
          <Link href="/kiosk">
            <Button variant="secondary" size="sm">
              <ScanFace size={15} strokeWidth={1.75} />
              Open Kiosk
            </Button>
          </Link>
          <Link href="/admin/people/new">
            <Button size="sm">
              <UserPlus size={15} strokeWidth={1.75} />
              Add Student
            </Button>
          </Link>
        </div>
      </div>

      <dl className="grid grid-cols-2 divide-y divide-[var(--border)] border-b border-[var(--border)] pb-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {summaryItems.map((item, idx) => (
          <div
            key={item.label}
            className={`py-3 sm:py-1 ${idx > 0 ? "sm:pl-6" : ""} ${idx < 3 ? "sm:pr-6" : ""}`}
          >
            <dt className="text-[13px] font-medium text-[var(--muted)]">{item.label}</dt>
            <dd className="mt-1.5 font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)] tabular-nums sm:text-[36px] sm:leading-none">
              {item.value}
            </dd>
            <dd className="mt-1.5 text-[13px] text-[var(--muted)]">{item.note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
              7-Day Attendance
            </h2>
            <span className="text-[13px] text-[var(--muted)]">Marked per day</span>
          </div>

          <Card className="mt-3 p-4">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="date"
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

        <section className="lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
              Recent Scans
            </h2>
            <Link
              href="/admin/attendance"
              className="text-[13px] font-medium text-[var(--brand)] underline underline-offset-2"
            >
              View all
            </Link>
          </div>

          <div className="mt-3 divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
            {stats.recentScans.length === 0 ? (
              <p className="p-6 text-center text-[15px] text-[var(--muted)]">
                No scans recorded today.
              </p>
            ) : (
              stats.recentScans.map((scan) => (
                <div key={scan.id} className="flex items-center gap-3 px-4 py-3">
                  {scan.person.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={scan.person.thumbnail}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[13px] font-medium text-[var(--ink)]">
                      {scan.person.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-[var(--ink)]">
                      {scan.person.name}
                    </p>
                    <p className="truncate text-[13px] text-[var(--muted)]">
                      {scan.person.department || scan.person.rollNumber}
                    </p>
                  </div>
                  <span className="text-[13px] text-[var(--muted)] tabular-nums">
                    {format(new Date(scan.markedAt), "HH:mm")}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Attendance Shortage Watchlist (< 75% over 30 days) */}
      <section className="border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
            Attendance Shortage Watchlist (Below 75%)
          </h2>
          <span className="text-[13px] text-[var(--muted)]">
            Last 30 days across active campus sessions
          </span>
        </div>

        {watchlist.length === 0 ? (
          <p className="mt-3 text-[15px] text-[var(--muted)]">
            No students currently below 75% attendance.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[13px] text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Student</th>
                  <th className="px-4 py-2.5 font-medium">Roll Number</th>
                  <th className="px-4 py-2.5 font-medium">Class</th>
                  <th className="px-4 py-2.5 font-medium">Attended</th>
                  <th className="px-4 py-2.5 font-medium">Rate</th>
                  <th className="px-4 py-2.5 text-right font-medium">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {watchlist.map((student) => (
                  <tr key={student.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                      <Link
                        href={`/admin/people/${student.id}`}
                        className="hover:text-[var(--brand)] hover:underline"
                      >
                        {student.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--muted)] tabular-nums">
                      {student.rollNumber}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--muted)]">
                      {student.classId ? (
                        <Link
                          href={`/admin/classes/${student.classId}`}
                          className="text-[var(--brand)] hover:underline"
                        >
                          {student.className}
                        </Link>
                      ) : (
                        student.className || "Unassigned"
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--ink)] tabular-nums">
                      {student.attendedDays} / {student.totalSessions}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] font-semibold text-[var(--absent)] tabular-nums">
                      {student.attendancePercentage}%
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge
                        status={student.attendancePercentage < 50 ? "absent" : "late"}
                      >
                        {student.attendancePercentage < 50
                          ? "Critical Shortage"
                          : "Warning"}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sign-In Audit */}
      <section className="border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
            Sign-In Activity
          </h2>
          <span className="text-[13px] text-[var(--muted)]">
            Recent administrator authentication events
          </span>
        </div>

        {securityLogs.length === 0 ? (
          <p className="mt-3 text-[15px] text-[var(--muted)]">
            No authentication events recorded yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]">
                  <th className="px-4 py-2.5 font-medium">Time</th>
                  <th className="px-4 py-2.5 font-medium">Event</th>
                  <th className="px-4 py-2.5 font-medium">IP Address</th>
                  <th className="px-4 py-2.5 font-medium">Account</th>
                  <th className="px-4 py-2.5 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {securityLogs.slice(0, 10).map((log) => {
                  const label = log.type
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (ch) => ch.toUpperCase());
                  return (
                    <tr key={log.id} className="hover:bg-[var(--surface-hover)]">
                      <td className="px-4 py-2.5 text-[var(--muted)] tabular-nums">
                        {format(new Date(log.createdAt), "MMM d, HH:mm:ss")}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                        {label}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--muted)] tabular-nums">
                        {log.ip}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ink)]">{log.email || "—"}</td>
                      <td className="px-4 py-2.5 text-[var(--muted)]">{log.details || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
