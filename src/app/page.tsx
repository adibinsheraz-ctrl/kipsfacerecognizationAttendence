import Link from "next/link";
import { Button } from "@/components/ui/primitives";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <SiteHeader>
        <div className="flex items-center gap-4 sm:gap-5">
          <Link
            href="/portal"
            className="text-[14px] font-medium text-[var(--brand)] hover:text-[var(--orange)]"
          >
            Student check
          </Link>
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
          Mark attendance at the campus kiosk, or look up a roll number.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/kiosk">
            <Button size="lg">Open kiosk</Button>
          </Link>
          <Link href="/portal">
            <Button size="lg" variant="secondary">
              Check attendance
            </Button>
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
