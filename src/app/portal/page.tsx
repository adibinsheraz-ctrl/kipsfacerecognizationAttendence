"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { format } from "date-fns";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { Button, Card, Input, StatusBadge } from "@/components/ui/primitives";

type PortalResult = {
  collegeName: string;
  student: {
    name: string;
    rollNumber: string;
    department: string;
    className: string;
    role: string;
  };
  summary: {
    attendedDays: number;
    totalSessions: number;
    attendancePercentage: number;
    standing: string;
  };
  recentHistory: Array<{
    id: string;
    date: string;
    time: string;
    status: string;
    method: string;
  }>;
};

export default function StudentPortalPage() {
  const [roll, setRoll] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PortalResult | null>(null);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    if (!roll.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/portal/lookup?roll=${encodeURIComponent(roll.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error || "Record not found.");
        return;
      }
      setResult(data);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <SiteHeader>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--brand)] hover:text-[var(--orange)]"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
          Home
        </Link>
      </SiteHeader>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
          <h1 className="text-[28px] font-semibold text-[var(--ink)]">
            Check attendance
          </h1>
          <p className="mt-2 text-[15px] text-[var(--muted)]">
            Enter a roll number to see the last 30 days.
          </p>

          <form onSubmit={onSearch} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={15}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <Input
                value={roll}
                onChange={(e) => setRoll(e.target.value)}
                placeholder="Enter roll number (e.g. 2026-CS-042)"
                className="pl-10"
                required
              />
            </div>
            <Button type="submit" loading={loading}>
              Look Up
            </Button>
          </form>

          {error ? (
            <div className="mt-5 rounded-[8px] border border-[var(--absent)]/25 bg-[var(--absent-soft)] px-4 py-3 text-[13px] text-[var(--absent)]">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="mt-8 space-y-6">
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
                  <div>
                    <h2 className="text-[22px] font-semibold text-[var(--ink)]">
                      {result.student.name}
                    </h2>
                    <p className="mt-1 text-[13px] text-[var(--muted)] tabular-nums">
                      Roll No: {result.student.rollNumber} —{" "}
                      {[result.student.department, result.student.className]
                        .filter(Boolean)
                        .join(" / ")}
                    </p>
                  </div>
                  <StatusBadge
                    status={
                      result.summary.attendancePercentage >= 75
                        ? "present"
                        : result.summary.attendancePercentage >= 50
                        ? "late"
                        : "absent"
                    }
                  >
                    {result.summary.standing}
                  </StatusBadge>
                </div>

                <dl className="mt-5 grid grid-cols-3 gap-4">
                  <div>
                    <dt className="text-[13px] text-[var(--muted)]">Last 30 days</dt>
                    <dd className="mt-1 text-[24px] font-semibold text-[var(--ink)] tabular-nums">
                      {result.summary.attendancePercentage}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-[var(--muted)]">Attended</dt>
                    <dd className="mt-1 text-[24px] font-semibold text-[var(--ink)] tabular-nums">
                      {result.summary.attendedDays}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-[var(--muted)]">Sessions</dt>
                    <dd className="mt-1 text-[24px] font-semibold text-[var(--ink)] tabular-nums">
                      {result.summary.totalSessions}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5">
                  <div className="h-2 w-full overflow-hidden rounded-[4px] bg-[var(--surface-muted)]">
                    <div
                      className={
                        result.summary.attendancePercentage >= 75
                          ? "h-full bg-[var(--present)]"
                          : result.summary.attendancePercentage >= 50
                          ? "h-full bg-[var(--late)]"
                          : "h-full bg-[var(--absent)]"
                      }
                      style={{ width: `${result.summary.attendancePercentage}%` }}
                    />
                  </div>
                </div>
              </Card>

              <section>
                <h3 className="text-[16px] font-semibold text-[var(--ink)]">
                  Recent Attendance
                </h3>
                <Card className="mt-3 overflow-hidden">
                  {result.recentHistory.length === 0 ? (
                    <p className="p-6 text-center text-[15px] text-[var(--muted)]">
                      No attendance records yet.
                    </p>
                  ) : (
                    <table className="w-full text-left text-[15px]">
                      <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[13px] text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Date</th>
                          <th className="px-4 py-2.5 font-medium">Time</th>
                          <th className="px-4 py-2.5 font-medium">Status</th>
                          <th className="px-4 py-2.5 font-medium">Method</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {result.recentHistory.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-2.5 text-[13px] text-[var(--ink)] tabular-nums">
                              {item.date}
                            </td>
                            <td className="px-4 py-2.5 text-[13px] text-[var(--muted)] tabular-nums">
                              {format(new Date(item.time), "HH:mm")}
                            </td>
                            <td className="px-4 py-2.5 capitalize">
                              <StatusBadge
                                status={
                                  item.status === "late"
                                    ? "late"
                                    : item.status === "absent"
                                    ? "absent"
                                    : "present"
                                }
                              >
                                {item.status}
                              </StatusBadge>
                            </td>
                            <td className="px-4 py-2.5 text-[13px] capitalize text-[var(--muted)]">
                              {item.method}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              </section>
            </div>
          ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
