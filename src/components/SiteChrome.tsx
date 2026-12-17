import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { DeveloperCredits } from "@/components/DeveloperCredits";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-[var(--border)] bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:h-[68px] sm:flex-nowrap sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <BrandMark size={22} className="sm:!h-8" />
          <span className="hidden truncate text-[14px] font-medium text-[var(--muted)] sm:inline">
            G-9 Attendance
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-3 sm:gap-5">{children}</div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="w-full bg-[var(--brand)] text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-left">
        <p className="w-full min-w-0 break-words text-[12px] leading-snug text-white/80 sm:w-auto sm:text-[13px]">
          KIPS College · G-9 Markaz, Islamabad
        </p>
        <DeveloperCredits
          darkSurface
          className="flex w-full min-w-0 flex-col items-center sm:w-auto sm:items-start"
        />
      </div>
    </footer>
  );
}
