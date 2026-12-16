import Link from "next/link";
import { Button } from "@/components/ui/primitives";
import { BrandMark } from "@/components/BrandMark";
import { DeveloperCredits } from "@/components/DeveloperCredits";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 sm:px-10">
        <header className="flex items-center justify-between border-b border-[var(--border)] pb-5">
          <Link href="/" className="flex items-center gap-3">
            <BrandMark size={34} />
            <span className="text-[15px] font-medium text-[var(--ink)]">
              Attendance System
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/portal"
              className="text-[13px] font-medium text-[var(--muted)] transition-colors duration-150 hover:text-[var(--ink)]"
            >
              Student Check
            </Link>
            <Link href="/admin/login">
              <Button variant="secondary" size="sm">
                Sign In
              </Button>
            </Link>
          </div>
        </header>

        <main className="flex flex-1 flex-col justify-center py-16 sm:py-24">
          <div className="max-w-2xl">
            <div className="mb-5 h-0.5 w-10 bg-[var(--brass)]" aria-hidden="true" />

            <h1 className="font-[family-name:var(--font-display)] text-[44px] font-semibold leading-[1.06] tracking-tight text-[var(--ink)] sm:text-[56px]">
              <span>Kips College</span>
              <br className="sm:hidden" />
              <span className="block sm:inline mt-1 sm:mt-0"> G-9</span>
            </h1>

            <p className="mt-5 max-w-lg text-[18px] leading-relaxed text-[var(--muted)]">
              Face recognition attendance for campus classes and staff. Look at the
              kiosk camera to verify and record daily presence.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/kiosk">
                <Button size="lg">Open Kiosk</Button>
              </Link>
              <Link href="/portal">
                <Button size="lg" variant="secondary">
                  Check Attendance
                </Button>
              </Link>
              <Link href="/admin/login">
                <Button size="lg" variant="ghost">
                  Admin Sign In
                </Button>
              </Link>
            </div>

            <div className="mt-14 grid gap-6 border-t border-[var(--border)] pt-8 sm:grid-cols-3">
              <div>
                <p className="text-[15px] font-semibold text-[var(--ink)]">
                  Live Blink Check
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
                  Verifies live presence at the kiosk rather than static photos.
                </p>
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[var(--ink)]">
                  Class Rosters
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
                  Organized by department, course, and class for daily tracking.
                </p>
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[var(--ink)]">
                  Attendance Reports
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
                  Export class and campus attendance records to CSV or Excel.
                </p>
              </div>
            </div>
          </div>
        </main>

        <footer className="border-t border-[var(--border)] pt-6">
          <DeveloperCredits />
        </footer>
      </div>
    </div>
  );
}
