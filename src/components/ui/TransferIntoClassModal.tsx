"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Search, X } from "lucide-react";
import { Button } from "@/components/ui/primitives";

type PersonResult = {
  id: string;
  name: string;
  rollNumber: string;
  department: string;
  className: string;
  classId?: string | null;
  role: string;
  thumbnail: string | null;
};

type TargetClass = {
  id: string;
  name: string;
  courseName?: string;
  deptName?: string;
};

type Props = {
  open: boolean;
  targetClass: TargetClass | null;
  onSuccess: () => void;
  onCancel: () => void;
};

function TransferIntoClassDialog({
  targetClass,
  onSuccess,
  onCancel,
}: {
  targetClass: TargetClass;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PersonResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [transferringId, setTransferringId] = useState<string | null>(null);
  const [transferredName, setTransferredName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !transferringId) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [transferringId, onCancel]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        const res = await fetch(`/api/people?${params}`);
        const data = await res.json();
        if (!cancelled) {
          setResults(data.people || []);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    }, query ? 180 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function handleTransfer(person: PersonResult) {
    setTransferringId(person.id);
    setError(null);

    try {
      const res = await fetch(`/api/people/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: targetClass.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to transfer student");

      setTransferredName(person.name);
      setTransferringId(null);
      setTimeout(() => {
        onSuccess();
      }, 750);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
      setTransferringId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-into-class-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-[#0f1b2d]/45"
        onClick={() => {
          if (!transferringId) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-lg)]">
        <div className="border-b border-[var(--border)] p-6 pb-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={Boolean(transferringId)}
            aria-label="Close modal"
            className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
          >
            <X size={18} strokeWidth={1.75} />
          </button>

          <h2
            id="transfer-into-class-title"
            className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]"
          >
            Transfer Into {targetClass.name}
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            {[targetClass.deptName, targetClass.courseName].filter(Boolean).join(" / ")}
          </p>

          {transferredName ? (
            <p className="mt-3 rounded-[8px] border border-[var(--present)]/25 bg-[var(--present-soft)] px-3 py-2 text-[13px] font-medium text-[var(--present)]">
              {transferredName} moved to {targetClass.name}.
            </p>
          ) : null}

          {error ? (
            <p className="mt-3 rounded-[8px] border border-[var(--absent)]/25 bg-[var(--absent-soft)] px-3 py-2 text-[13px] text-[var(--absent)]">
              {error}
            </p>
          ) : null}

          <div className="relative mt-4">
            <Search
              size={15}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              type="text"
              placeholder="Search student by name or roll number"
              value={query}
              onChange={(e) => {
                setLoading(true);
                setQuery(e.target.value);
              }}
              autoFocus
              className="h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted)] transition-colors focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setQuery("");
                }}
                aria-label="Clear search"
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-3">
          {loading && results.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[var(--muted)]">
              Loading roster…
            </p>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[var(--muted)]">
              {query ? `No students matching "${query}"` : "No enrolled students found."}
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {results.map((person) => {
                const isAlreadyIn = person.classId === targetClass.id;
                const isTransferring = transferringId === person.id;

                return (
                  <div
                    key={person.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {person.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={person.thumbnail}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded-full border border-[var(--border)] object-cover"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[13px] font-medium text-[var(--ink)]">
                          {person.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-medium text-[var(--ink)]">
                          {person.name}
                        </p>
                        <p className="truncate text-[13px] text-[var(--muted)] tabular-nums">
                          {person.rollNumber} —{" "}
                          {isAlreadyIn ? "Already enrolled" : person.className || "Unassigned"}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isAlreadyIn ? (
                        <span className="text-[13px] text-[var(--muted)]">Enrolled</span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => handleTransfer(person)}
                          loading={isTransferring}
                        >
                          <ArrowRightLeft size={13} strokeWidth={1.75} />
                          {isTransferring ? "Moving…" : "Transfer"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-[var(--border)] px-6 py-3">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export function TransferIntoClassModal({ open, targetClass, onSuccess, onCancel }: Props) {
  if (!open || !targetClass) return null;
  return (
    <TransferIntoClassDialog
      key={targetClass.id}
      targetClass={targetClass}
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
}
