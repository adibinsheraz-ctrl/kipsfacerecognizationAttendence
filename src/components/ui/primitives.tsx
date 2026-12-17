import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium tracking-[-0.011em] transition-colors duration-150 ease-out cursor-pointer",
        "rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]",
        "disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" &&
          "bg-[var(--brand)] text-white hover:bg-[var(--orange)]",
        variant === "secondary" &&
          "border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-hover)]",
        variant === "ghost" &&
          "bg-transparent text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]",
        variant === "danger" &&
          "bg-[var(--absent)] text-white hover:opacity-90",
        size === "sm" && "h-9 px-3.5 text-[13px]",
        size === "md" && "h-11 px-4 text-[15px]",
        size === "lg" && "h-12 px-5 text-[15px]",
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          aria-hidden="true"
        />
      ) : null}
      {children}
    </button>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[15px] text-[var(--ink)] shadow-[var(--shadow-xs)]",
        "placeholder:text-[var(--muted)] transition-colors duration-150",
        "hover:border-[var(--border-strong)]",
        "focus:outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20",
        "disabled:cursor-not-allowed disabled:bg-[var(--surface-muted)] disabled:text-[var(--muted)]",
        className
      )}
      {...props}
    />
  );
}

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-[13px] font-medium text-[var(--ink)]", className)}
      {...props}
    >
      {children}
    </label>
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-11 w-full appearance-none rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 pr-8 text-[15px] text-[var(--ink)] shadow-[var(--shadow-xs)] transition-colors duration-150",
        "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%235B6776' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:16px_16px] bg-[position:right_10px_center] bg-no-repeat",
        "hover:border-[var(--border-strong)]",
        "focus:outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20",
        "disabled:cursor-not-allowed disabled:bg-[var(--surface-muted)] disabled:text-[var(--muted)]",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-xs)]",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * Attendance status badge. Status colors are reserved strictly for attendance states.
 */
export function StatusBadge({
  children,
  status = "neutral",
  className,
}: {
  children: ReactNode;
  status?: "present" | "late" | "absent" | "neutral";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] font-medium",
        status === "present" &&
          "border-[var(--present)]/25 bg-[var(--present-soft)] text-[var(--present)]",
        status === "late" &&
          "border-[var(--late)]/25 bg-[var(--late-soft)] text-[var(--late)]",
        status === "absent" &&
          "border-[var(--absent)]/25 bg-[var(--absent-soft)] text-[var(--absent)]",
        status === "neutral" &&
          "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]",
        className
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)]",
        className
      )}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <h3 className="text-[16px] font-semibold text-[var(--ink)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-[15px] text-[var(--muted)]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
