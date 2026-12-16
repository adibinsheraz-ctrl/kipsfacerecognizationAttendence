"use client";

import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export type ConfirmDeleteProps = {
  title: string;
  itemName: string;
  consequence?: string;
  open: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
};

function ConfirmDeleteDialog({
  title,
  itemName,
  consequence,
  onConfirm,
  onCancel,
}: Omit<ConfirmDeleteProps, "open">) {
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleting, onCancel]);

  const confirmed = typed === "DELETE";

  async function handleConfirm() {
    if (!confirmed) return;
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
    } catch {
      setError("Could not complete deletion. Try again.");
      setDeleting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-[#0f1b2d]/45"
        onClick={() => {
          if (!deleting) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]">
        <button
          type="button"
          onClick={onCancel}
          disabled={deleting}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
        >
          <X size={18} strokeWidth={1.75} />
        </button>

        <h2
          id="delete-modal-title"
          className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]"
        >
          {title}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">
          You are permanently deleting{" "}
          <span className="font-semibold text-[var(--ink)]">&ldquo;{itemName}&rdquo;</span>.
          This cannot be undone.
        </p>

        {consequence ? (
          <div className="mt-3 rounded-[8px] border border-[var(--absent)]/25 bg-[var(--absent-soft)] px-3.5 py-2.5 text-[13px] text-[var(--absent)]">
            {consequence}
          </div>
        ) : null}

        <div className="mt-5">
          <label
            htmlFor="delete-confirm-input"
            className="mb-1.5 block text-[13px] font-medium text-[var(--ink)]"
          >
            Type DELETE to confirm
          </label>
          <input
            id="delete-confirm-input"
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="DELETE"
            autoFocus
            autoComplete="off"
            className="h-10.5 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[15px] text-[var(--ink)] focus:border-[var(--absent)] focus:outline-none focus:ring-2 focus:ring-[var(--absent)]/20"
          />
        </div>

        {error ? <p className="mt-2 text-[13px] text-[var(--absent)]">{error}</p> : null}

        <div className="mt-6 flex justify-end gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={handleConfirm}
            disabled={!confirmed || deleting}
            loading={deleting}
          >
            <Trash2 size={15} strokeWidth={1.75} />
            {deleting ? "Deleting…" : "Delete Permanently"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmDeleteModal(props: ConfirmDeleteProps) {
  if (!props.open) return null;
  return (
    <ConfirmDeleteDialog
      key={`${props.title}-${props.itemName}`}
      title={props.title}
      itemName={props.itemName}
      consequence={props.consequence}
      onConfirm={props.onConfirm}
      onCancel={props.onCancel}
    />
  );
}
