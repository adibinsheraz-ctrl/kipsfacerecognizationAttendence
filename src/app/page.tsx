import Link from "next/link";
import { ScanFace } from "lucide-react";
import { CampusClock } from "@/components/CampusClock";
import { Button } from "@/components/ui/primitives";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <SiteHeader>
        <div className="flex items-center gap-4 sm:gap-5">
          <Link href="/admin/login">
            <Button size="sm">Staff sign in</Button>
          </Link>
        </div>
      </SiteHeader>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[14px] font-medium text-[var(--brand)]">KIPS College G-9</p>
        <h1 className="mt-2 text-[32px] font-semibold leading-tight text-[var(--ink)] sm:text-[40px]">
          Attendance
        </h1>
        <p className="mt-3 max-w-md text-[16px] leading-relaxed text-[var(--muted)]">
          Mark attendance at the campus kiosk.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/kiosk">
            <Button size="lg">Open kiosk</Button>
          </Link>
        </div>

        <div className="mt-12 sm:hidden">
          <div className="relative mx-auto flex aspect-square w-full max-w-[248px] items-center justify-center overflow-hidden rounded-[24px] border border-[var(--border)] bg-white">
            <span className="pointer-events-none absolute left-4 top-4 h-6 w-6 rounded-tl-[6px] border-l-2 border-t-2 border-[var(--brand)]" />
            <span className="pointer-events-none absolute right-4 top-4 h-6 w-6 rounded-tr-[6px] border-r-2 border-t-2 border-[var(--brand)]" />
            <span className="pointer-events-none absolute bottom-4 left-4 h-6 w-6 rounded-bl-[6px] border-b-2 border-l-2 border-[var(--brand)]" />
            <span className="pointer-events-none absolute bottom-4 right-4 h-6 w-6 rounded-br-[6px] border-b-2 border-r-2 border-[var(--brand)]" />
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
              <ScanFace size={36} strokeWidth={1.5} />
            </span>
            <span className="scan-line pointer-events-none absolute left-5 right-5 h-[2px] rounded-full bg-[var(--orange)] shadow-[0_0_12px_rgba(250,105,16,0.55)]" />
          </div>
          <div className="mt-5 text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--muted)]">
              Campus clock
            </p>
            <p className="mt-1 text-[28px] font-semibold leading-none text-[var(--ink)] tabular-nums">
              <CampusClock />
            </p>
            <p className="mt-2 text-[13px] text-[var(--muted)]">
              Face scan · Kiosk ready
            </p>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
