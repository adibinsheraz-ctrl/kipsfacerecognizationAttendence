"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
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
import { EyeOff, Lock, RefreshCw, ScanFace, UserPlus } from "lucide-react";
import { Button, Card, Input, Label, Skeleton, StatusBadge } from "@/components/ui/primitives";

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
  const [logsUnlocked, setLogsUnlocked] = useState(false);
  const [logsPassword, setLogsPassword] = useState("");
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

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

  async function unlockSecurityLogs(e: FormEvent) {
    e.preventDefault();
    setLogsError(null);
    setLogsLoading(true);
    try {
      const res = await fetch("/api/security/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: logsPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLogsError(data.error || "Could not unlock sign-in activity.");
        return;
      }
      setSecurityLogs(data.logs || []);
      setFailedLogins24h(data.failedCount24h || 0);
      setLogsUnlocked(true);
      setLogsPassword("");
    } catch {
      setLogsError("Could not reach the server.");
    } finally {
      setLogsLoading(false);
    }
  }

  function hideSecurityLogs() {
    setLogsUnlocked(false);
    setSecurityLogs([]);
    setLogsPassword("");
    setLogsError(null);
  }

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
          <h1 className="text-[22px] font-semibold leading-snug text-[var(--ink)]">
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
            <dd className="mt-1 text-[26px] font-semibold leading-none text-[var(--ink)] tabular-nums">
              {item.value}
            </dd>
            <dd className="mt-1.5 text-[13px] text-[var(--muted)]">{item.note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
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
                      border: "1px solid #E2E6EE",
                      background: "#FFFFFF",
                      color: "#121A2B",
                      fontSize: 13,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#16233d"
                    fill="#16233d"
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
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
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
              stats.recentScans.map((scan, idx) => (
                <div
                  key={scan.id}
                  className={`${idx >= 3 ? "hidden sm:flex" : "flex"} items-center gap-3 px-4 py-3`}
                >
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

      {/* Attendance Shortage Watchlist (< 75% over 30 days) — desktop and tablet only */}
      <section className="hidden border-t border-[var(--border)] pt-6 md:block">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-semibold text-[var(--ink)]">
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
          <h2 className="text-[16px] font-semibold text-[var(--ink)]">
            Sign-In Activity
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-[var(--muted)]">
              Recent administrator authentication events
            </span>
            {logsUnlocked ? (
              <Button variant="secondary" size="sm" onClick={hideSecurityLogs}>
                <EyeOff size={14} strokeWidth={1.75} />
                Hide
              </Button>
            ) : null}
          </div>
        </div>

        {!logsUnlocked ? (
          <Card className="mt-3 p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--brand-soft)] text-[var(--brand)]">
                <Lock size={16} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-[var(--ink)]">
                  Password required
                </p>
                <p className="mt-0.5 text-[13px] text-[var(--muted)]">
                  Enter your admin password to view sign-in activity.
                </p>
              </div>
            </div>
            <form onSubmit={unlockSecurityLogs} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Label htmlFor="logsPassword">Admin password</Label>
                <Input
                  id="logsPassword"
                  type="password"
                  autoComplete="current-password"
                  value={logsPassword}
                  onChange={(e) => setLogsPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" size="md" loading={logsLoading} className="sm:shrink-0">
                View activity
              </Button>
            </form>
            {logsError ? (
              <p className="mt-2 text-[13px] text-[var(--absent)]">{logsError}</p>
            ) : null}
          </Card>
        ) : securityLogs.length === 0 ? (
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
