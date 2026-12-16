"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { FileSpreadsheet, FileText, Plus, Trash2, X } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";

type Log = {
  id: string;
  markedAt: string;
  method: string;
  confidence: number | null;
  status: string;
  note: string | null;
  person: {
    name: string;
    rollNumber: string;
    department: string;
    className: string;
    thumbnail: string | null;
  };
};

type RollCallRow = {
  id: string;
  name: string;
  rollNumber: string;
  department: string;
  className: string;
  role: string;
  thumbnail: string | null;
  attendanceId: string | null;
  status: "present" | "late" | "absent" | "unmarked";
  method: string | null;
  markedAt: string | null;
};

type RollCallCounts = {
  total: number;
  present: number;
  late: number;
  absent: number;
  unmarked: number;
};

type PersonLite = {
  id: string;
  name: string;
  rollNumber: string;
  className: string;
};

function triggerDownload(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AttendanceLogsPage() {
  const [tab, setTab] = useState<"logs" | "rollcall">("logs");

  // Logs state
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [department, setDepartment] = useState("");
  const [className, setClassName] = useState("");
  const [classes, setClasses] = useState<Array<{ id: string; name: string; courseName?: string }>>([]);

  // Roll Call state
  const [rollClassId, setRollClassId] = useState("");
  const [rollDate, setRollDate] = useState("");
  const [rollRoster, setRollRoster] = useState<RollCallRow[] | null>(null);
  const [rollCounts, setRollCounts] = useState<RollCallCounts | null>(null);
  const [markingAbsent, setMarkingAbsent] = useState(false);

  // Manual Entry modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [peopleList, setPeopleList] = useState<PersonLite[]>([]);
  const [manualPersonId, setManualPersonId] = useState("");
  const [manualStatus, setManualStatus] = useState<"present" | "late" | "absent">("present");
  const [manualNote, setManualNote] = useState("");
  const [manualSaving, setManualSaving] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSuccess, setManualSuccess] = useState(false);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (q) params.set("q", q);
    if (department) params.set("department", department);
    if (className) params.set("class", className);
    return params.toString();
  }, [from, to, q, department, className]);

  async function loadLogs() {
    const qs = buildQueryString();
    const res = await fetch(`/api/attendance?${qs}`);
    const data = await res.json();
    setLogs(data.logs || []);
  }

  const loadRollCall = useCallback(async (cid = rollClassId, d = rollDate) => {
    const params = new URLSearchParams();
    if (cid) params.set("classId", cid);
    if (d) params.set("date", d);
    const res = await fetch(`/api/attendance/roll-call?${params}`);
    if (res.ok) {
      const data = await res.json();
      setRollRoster(data.roster || []);
      setRollCounts(data.counts || null);
      if (!d && data.date) setRollDate(data.date);
    }
  }, [rollClassId, rollDate]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/attendance")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setLogs(data.logs || []);
      })
      .catch(() => {
        if (!cancelled) setLogs([]);
      });

    fetch("/api/academics/hierarchy")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const clsList: Array<{ id: string; name: string; courseName?: string }> = [];
        (d.departments || []).forEach(
          (dept: { courses?: Array<{ name: string; classes?: Array<{ id: string; name: string }> }> }) => {
            (dept.courses || []).forEach((course) => {
              (course.classes || []).forEach((c) => {
                clsList.push({ id: c.id, name: c.name, courseName: course.name });
              });
            });
          }
        );
        setClasses(clsList);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (tab !== "rollcall") return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (rollClassId) params.set("classId", rollClassId);
    if (rollDate) params.set("date", rollDate);
    fetch(`/api/attendance/roll-call?${params}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setRollRoster(data.roster || []);
        setRollCounts(data.counts || null);
        if (!rollDate && data.date) setRollDate(data.date);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [tab, rollClassId, rollDate]);

  function exportFile(type: "csv" | "xlsx") {
    const params = new URLSearchParams(buildQueryString());
    params.set("format", type);
    triggerDownload(`/api/attendance/export?${params.toString()}`);
  }

  async function updateLogStatus(logId: string, newStatus: "present" | "late" | "absent") {
    await fetch(`/api/attendance/${logId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    await loadLogs();
  }

  async function deleteLogEntry(logId: string) {
    await fetch(`/api/attendance/${logId}`, { method: "DELETE" });
    await loadLogs();
  }

  async function markRemainingAbsent() {
    setMarkingAbsent(true);
    try {
      await fetch("/api/attendance/roll-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: rollClassId || undefined,
          date: rollDate || undefined,
          status: "absent",
        }),
      });
      await loadRollCall();
      await loadLogs();
    } finally {
      setMarkingAbsent(false);
    }
  }

  async function setRollPersonStatus(
    row: RollCallRow,
    nextStatus: "present" | "late" | "absent"
  ) {
    if (row.attendanceId) {
      await fetch(`/api/attendance/${row.attendanceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
    } else {
      await fetch("/api/attendance/roll-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: rollDate || undefined,
          status: nextStatus,
          personIds: [row.id],
        }),
      });
    }
    await loadRollCall();
    await loadLogs();
  }

  async function openManualModal() {
    setManualOpen(true);
    setManualError(null);
    setManualSuccess(false);
    setManualNote("");
    setManualStatus("present");
    if (peopleList.length === 0) {
      try {
        const res = await fetch("/api/people?active=true");
        const data = await res.json();
        const list: PersonLite[] = data.people || [];
        setPeopleList(list);
        if (list.length > 0) setManualPersonId(list[0].id);
      } catch {
        setManualError("Could not load enrolled people.");
      }
    }
  }

  async function submitManual(e: FormEvent) {
    e.preventDefault();
    if (!manualPersonId) return;
    setManualSaving(true);
    setManualError(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId: manualPersonId,
          status: manualStatus,
          note: manualNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setManualError(data.error || "Could not record attendance.");
        return;
      }
      setManualSuccess(true);
      await loadLogs();
      setTimeout(() => {
        setManualOpen(false);
      }, 700);
    } catch {
      setManualError("Server error while recording attendance.");
    } finally {
      setManualSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
            Attendance
          </h1>
          <p className="mt-1 text-[15px] text-[var(--muted)]">
            Kiosk verification logs and daily class roll call
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => exportFile("csv")}>
            <FileText size={14} strokeWidth={1.75} />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => exportFile("xlsx")}>
            <FileSpreadsheet size={14} strokeWidth={1.75} />
            Export Excel
          </Button>
          <Button size="sm" onClick={() => void openManualModal()}>
            <Plus size={14} strokeWidth={1.75} />
            Record Attendance
          </Button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Attendance views"
        className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface-muted)] p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "logs"}
          onClick={() => setTab("logs")}
          className={`rounded-[6px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
            tab === "logs"
              ? "bg-[var(--brand)] text-white"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          Scan Logs
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "rollcall"}
          onClick={() => setTab("rollcall")}
          className={`rounded-[6px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
            tab === "rollcall"
              ? "bg-[var(--brand)] text-white"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          Daily Roll Call
        </button>
      </div>

      {tab === "logs" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              title="From date"
              aria-label="From date"
            />
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              title="To date"
              aria-label="To date"
            />
            <Input
              placeholder="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <Select value={className} onChange={(e) => setClassName(e.target.value)}>
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.courseName ? `${c.courseName} - ${c.name}` : c.name}
                </option>
              ))}
            </Select>
            <Input
              placeholder="Search name or roll"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <Button onClick={() => void loadLogs()}>Apply Filters</Button>
          </div>

          {!logs ? (
            <Skeleton className="h-64" />
          ) : logs.length === 0 ? (
            <Card>
              <EmptyState
                title="No attendance records"
                description="Scans from the kiosk or manual entries will appear here."
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[15px]">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[13px] text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Person</th>
                      <th className="px-4 py-3 font-medium">Roll Number</th>
                      <th className="px-4 py-3 font-medium">Class</th>
                      <th className="px-4 py-3 font-medium">Time</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Method</th>
                      <th className="px-4 py-3 font-medium">Match</th>
                      <th className="px-4 py-3 text-right font-medium">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-[var(--surface-hover)]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {log.person.thumbnail ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={log.person.thumbnail}
                                alt=""
                                className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[13px] font-medium text-[var(--ink)]">
                                {log.person.name.slice(0, 1)}
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-[var(--ink)]">{log.person.name}</p>
                              <p className="text-[13px] text-[var(--muted)]">
                                {log.person.department}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--muted)] tabular-nums">
                          {log.person.rollNumber}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--muted)]">
                          {log.person.className}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--muted)] tabular-nums">
                          {format(new Date(log.markedAt), "MMM d, HH:mm")}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={log.status || "present"}
                            onChange={(e) =>
                              void updateLogStatus(
                                log.id,
                                e.target.value as "present" | "late" | "absent"
                              )
                            }
                            aria-label={`Attendance status for ${log.person.name}`}
                            className={`h-8 rounded-[8px] border px-2 text-[13px] font-medium capitalize cursor-pointer ${
                              log.status === "late"
                                ? "border-[var(--late)]/30 bg-[var(--late-soft)] text-[var(--late)]"
                                : log.status === "absent"
                                ? "border-[var(--absent)]/30 bg-[var(--absent-soft)] text-[var(--absent)]"
                                : "border-[var(--present)]/30 bg-[var(--present-soft)] text-[var(--present)]"
                            }`}
                          >
                            <option value="present">Present</option>
                            <option value="late">Late</option>
                            <option value="absent">Absent</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-[13px] capitalize text-[var(--muted)]">
                          {log.method}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--ink)] tabular-nums">
                          {log.confidence != null ? `${Math.round(log.confidence * 100)}%` : "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void deleteLogEntry(log.id)}
                            title="Delete attendance entry"
                            aria-label={`Delete log for ${log.person.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--muted)] transition-colors hover:bg-[var(--absent-soft)] hover:text-[var(--absent)] cursor-pointer"
                          >
                            <Trash2 size={14} strokeWidth={1.75} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      ) : (
        <div className="space-y-5">
          {/* Roll Call Controls */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="rcDate">Date</Label>
                <Input
                  id="rcDate"
                  type="date"
                  value={rollDate}
                  onChange={(e) => setRollDate(e.target.value)}
                  className="w-44"
                />
              </div>
              <div>
                <Label htmlFor="rcClass">Class</Label>
                <Select
                  id="rcClass"
                  value={rollClassId}
                  onChange={(e) => setRollClassId(e.target.value)}
                  className="w-56"
                >
                  <option value="">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.courseName ? `${c.courseName} - ${c.name}` : c.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {rollCounts && rollCounts.unmarked > 0 ? (
              <Button
                variant="secondary"
                onClick={() => void markRemainingAbsent()}
                loading={markingAbsent}
              >
                Mark {rollCounts.unmarked} Unmarked Absent
              </Button>
            ) : null}
          </div>

          {rollCounts ? (
            <dl className="grid grid-cols-2 divide-y divide-[var(--border)] border-y border-[var(--border)] py-3 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
              <div className="py-1 sm:pr-4">
                <dt className="text-[13px] text-[var(--muted)]">Total</dt>
                <dd className="text-[20px] font-semibold text-[var(--ink)] tabular-nums">
                  {rollCounts.total}
                </dd>
              </div>
              <div className="py-1 sm:px-4">
                <dt className="text-[13px] text-[var(--muted)]">Present</dt>
                <dd className="text-[20px] font-semibold text-[var(--present)] tabular-nums">
                  {rollCounts.present}
                </dd>
              </div>
              <div className="py-1 sm:px-4">
                <dt className="text-[13px] text-[var(--muted)]">Late</dt>
                <dd className="text-[20px] font-semibold text-[var(--late)] tabular-nums">
                  {rollCounts.late}
                </dd>
              </div>
              <div className="py-1 sm:px-4">
                <dt className="text-[13px] text-[var(--muted)]">Absent</dt>
                <dd className="text-[20px] font-semibold text-[var(--absent)] tabular-nums">
                  {rollCounts.absent}
                </dd>
              </div>
              <div className="py-1 sm:pl-4">
                <dt className="text-[13px] text-[var(--muted)]">Unmarked</dt>
                <dd className="text-[20px] font-semibold text-[var(--ink)] tabular-nums">
                  {rollCounts.unmarked}
                </dd>
              </div>
            </dl>
          ) : null}

          {!rollRoster ? (
            <Skeleton className="h-64" />
          ) : rollRoster.length === 0 ? (
            <Card>
              <EmptyState
                title="No enrolled students"
                description="Enroll students or pick another class to take roll call."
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
                      <th className="px-4 py-3 font-medium">Class</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Mark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {rollRoster.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--surface-hover)]">
                        <td className="px-4 py-3 font-medium text-[var(--ink)]">
                          {row.name}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--muted)] tabular-nums">
                          {row.rollNumber}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--muted)]">
                          {row.className}
                        </td>
                        <td className="px-4 py-3 capitalize">
                          <StatusBadge
                            status={
                              row.status === "present"
                                ? "present"
                                : row.status === "late"
                                ? "late"
                                : row.status === "absent"
                                ? "absent"
                                : "neutral"
                            }
                          >
                            {row.status}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant={row.status === "present" ? "primary" : "secondary"}
                              onClick={() => void setRollPersonStatus(row, "present")}
                            >
                              Present
                            </Button>
                            <Button
                              size="sm"
                              variant={row.status === "late" ? "primary" : "secondary"}
                              onClick={() => void setRollPersonStatus(row, "late")}
                            >
                              Late
                            </Button>
                            <Button
                              size="sm"
                              variant={row.status === "absent" ? "danger" : "secondary"}
                              onClick={() => void setRollPersonStatus(row, "absent")}
                            >
                              Absent
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {manualOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-att-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            className="absolute inset-0 bg-[#0f1b2d]/45"
            onClick={() => {
              if (!manualSaving) setManualOpen(false);
            }}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            >
              <X size={18} strokeWidth={1.75} />
            </button>

            <h2
              id="manual-att-title"
              className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]"
            >
              Record Attendance
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              Record an attendance entry manually.
            </p>

            <form onSubmit={submitManual} className="mt-4 space-y-4">
              <div>
                <Label htmlFor="manualPerson">Person</Label>
                <Select
                  id="manualPerson"
                  value={manualPersonId}
                  onChange={(e) => setManualPersonId(e.target.value)}
                  required
                >
                  {peopleList.length === 0 ? (
                    <option value="">No active people found</option>
                  ) : (
                    peopleList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.rollNumber} — {p.className || "Unassigned"})
                      </option>
                    ))
                  )}
                </Select>
              </div>

              <div>
                <Label htmlFor="manualStatus">Status</Label>
                <Select
                  id="manualStatus"
                  value={manualStatus}
                  onChange={(e) =>
                    setManualStatus(e.target.value as "present" | "late" | "absent")
                  }
                >
                  <option value="present">Present</option>
                  <option value="late">Late</option>
                  <option value="absent">Absent</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="manualNote">Note (optional)</Label>
                <Input
                  id="manualNote"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Verified at office"
                  maxLength={200}
                />
              </div>

              {manualError ? (
                <p className="text-[13px] text-[var(--absent)]">{manualError}</p>
              ) : null}

              {manualSuccess ? (
                <p className="text-[13px] font-medium text-[var(--present)]">
                  Attendance recorded.
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setManualOpen(false)}
                  disabled={manualSaving}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={manualSaving} disabled={!manualPersonId}>
                  Save Entry
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
