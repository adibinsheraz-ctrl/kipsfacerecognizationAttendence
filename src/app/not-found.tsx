import Link from "next/link";
import { Button } from "@/components/ui/primitives";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-16">
        <h1 className="text-[28px] font-semibold text-[var(--ink)]">Page not found</h1>
        <p className="mt-2 text-[15px] text-[var(--muted)]">
          That address is not part of the attendance system.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/">
            <Button>Home</Button>
          </Link>
          <Link href="/admin">
            <Button variant="secondary">Attendance office</Button>
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
