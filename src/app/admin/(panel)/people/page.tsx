"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Trash2, Search, X, ArrowRightLeft, UserPlus } from "lucide-react";
import { Button, Card, EmptyState, Select, Skeleton } from "@/components/ui/primitives";
import { ConfirmDeleteModal } from "@/components/ui/ConfirmDeleteModal";
import { TransferClassModal } from "@/components/ui/TransferClassModal";

type Person = {
  id: string;
  name: string;
  rollNumber: string;
  department: string;
  className: string;
  classId?: string | null;
  role: string;
  thumbnail: string | null;
  active: boolean;
};

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim() || !text) return <>{text}</>;
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (tokens.length === 0) return <>{text}</>;

  const splitRegex = new RegExp(`(${tokens.join("|")})`, "gi");
  const testRegex = new RegExp(`^(${tokens.join("|")})$`, "i");
  const parts = text.split(splitRegex);

  return (
    <>
      {parts.map((part, i) =>
        testRegex.test(part) ? (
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

export default function PeoplePage() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [classes, setClasses] = useState<Array<{ id: string; name: string; courseName?: string }>>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [q, setQ] = useState("");
  const [, startTransition] = useTransition();

  const [deleteTarget, setDeleteTarget] = useState<Person | null>(null);
  const [transferTarget, setTransferTarget] = useState<Person | null>(null);

  async function reload(query = q, classId = selectedClassId) {
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (classId) params.set("classId", classId);
      const res = await fetch(`/api/people?${params}`);
      const data = await res.json();
      startTransition(() => {
        setPeople(data.people || []);
      });
    } catch {
      // ignore transient error
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/academics/hierarchy")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const clsList: Array<{ id: string; name: string; courseName?: string }> = [];
        (d.departments || []).forEach(
          (dept: {
            courses?: Array<{
              name: string;
              classes?: Array<{ id: string; name: string }>;
            }>;
          }) => {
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
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (selectedClassId) params.set("classId", selectedClassId);
        const res = await fetch(`/api/people?${params}`);
        const data = await res.json();
        if (cancelled) return;
        startTransition(() => {
          setPeople(data.people || []);
        });
      } catch {
        // ignore
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, selectedClassId]);

  async function toggleActive(person: Person) {
    await fetch(`/api/people/${person.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !person.active }),
    });
    void reload();
  }

  async function permanentlyDelete(person: Person) {
    const res = await fetch(`/api/people/${person.id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      throw new Error(d.error || "Failed to delete");
    }
    setDeleteTarget(null);
    void reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
            People
          </h1>
          <p className="mt-1 text-[15px] text-[var(--muted)]">
            Enrolled students and staff
          </p>
        </div>
        <Link href="/admin/people/new">
          <Button>
            <UserPlus size={16} strokeWidth={1.75} />
            Add Student
          </Button>
        </Link>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[260px] flex-1 max-w-md">
          <Search
            size={15}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            type="text"
            placeholder="Search name, roll number, or class"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-10.5 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pl-10 pr-9 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted)] transition-colors focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X size={15} strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        <Select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="w-auto min-w-[180px]"
          aria-label="Filter by class"
        >
          <option value="">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.courseName ? `${c.courseName} - ${c.name}` : c.name}
            </option>
          ))}
        </Select>

        {q || selectedClassId ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              setSelectedClassId("");
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>

      {q && people ? (
        <p className="text-[13px] text-[var(--muted)] tabular-nums">
          {people.length} matching {people.length === 1 ? "record" : "records"} for &ldquo;{q}&rdquo;
        </p>
      ) : null}

      {!people ? (
        <div className="space-y-2.5">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : people.length === 0 ? (
        <Card>
          {q || selectedClassId ? (
            <EmptyState
              title="No matching records"
              description="Try another name, roll number, or clear the class filter."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQ("");
                    setSelectedClassId("");
                  }}
                >
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No students enrolled yet"
              description="Add the first student or staff member and capture 3 to 5 face angles."
              action={
                <Link href="/admin/people/new">
                  <Button>Add Student</Button>
                </Link>
              }
            />
          )}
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
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {people.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.thumbnail}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[13px] font-medium text-[var(--ink)]">
                            {p.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-[var(--ink)]">
                            <Highlight text={p.name} query={q} />
                          </p>
                          <p className="text-[13px] capitalize text-[var(--muted)]">
                            {p.role}
                            {p.department ? (
                              <>
                                {" / "}
                                <Highlight text={p.department} query={q} />
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-[13px] text-[var(--muted)] tabular-nums">
                      <Highlight text={p.rollNumber} query={q} />
                    </td>

                    <td className="px-4 py-3 text-[13px] text-[var(--muted)]">
                      {p.classId ? (
                        <Link
                          href={`/admin/classes/${p.classId}`}
                          className="font-medium text-[var(--brand)] hover:underline"
                        >
                          <Highlight text={p.className} query={q} />
                        </Link>
                      ) : (
                        <Highlight text={p.className || "Unassigned"} query={q} />
                      )}
                    </td>

                    <td className="px-4 py-3 text-[13px]">
                      <span className={p.active ? "font-medium text-[var(--ink)]" : "text-[var(--muted)]"}>
                        {p.active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/admin/people/${p.id}`}>
                          <Button size="sm" variant="secondary">
                            Edit
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setTransferTarget(p)}
                        >
                          <ArrowRightLeft size={13} strokeWidth={1.75} />
                          Transfer
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void toggleActive(p)}
                        >
                          {p.active ? "Deactivate" : "Activate"}
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="Delete permanently"
                          aria-label={`Delete ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--muted)] transition-colors hover:bg-[var(--absent-soft)] hover:text-[var(--absent)] cursor-pointer"
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={`Delete ${deleteTarget?.role === "staff" ? "Staff Member" : "Student"}`}
        itemName={deleteTarget?.name ?? ""}
        consequence={`All attendance records for ${deleteTarget?.name} (roll: ${deleteTarget?.rollNumber}) will be permanently deleted.`}
        onConfirm={() => permanentlyDelete(deleteTarget!)}
        onCancel={() => setDeleteTarget(null)}
      />

      <TransferClassModal
        open={transferTarget !== null}
        person={transferTarget}
        onSuccess={() => {
          setTransferTarget(null);
          void reload();
        }}
        onCancel={() => setTransferTarget(null)}
      />
    </div>
  );
}
