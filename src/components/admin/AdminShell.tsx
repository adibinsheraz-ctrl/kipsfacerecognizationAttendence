"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ClipboardList,
  BarChart3,
  Settings,
  LogOut,
  ScanFace,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/BrandMark";
import { DeveloperCredits } from "@/components/DeveloperCredits";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/classes", label: "Classes & Depts", icon: GraduationCap },
  { href: "/admin/people", label: "People", icon: Users },
  { href: "/admin/attendance", label: "Attendance", icon: ClipboardList },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  children,
  adminName,
  collegeName = "Kips College G-9",
}: {
  children: React.ReactNode;
  adminName: string;
  collegeName?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  function isActive(href: string) {
    return pathname === href || (href !== "/admin" && pathname.startsWith(href));
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] px-4 py-6 md:flex">
          <Link href="/" className="block px-2">
            <BrandMark size={26} />
            <p className="mt-2 text-[12px] text-[var(--muted)]">G-9 attendance office</p>
          </Link>

          <nav aria-label="Admin navigation" className="mt-8 flex flex-1 flex-col gap-0.5">
            {links.map((link) => {
              const active = isActive(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[15px] transition-colors duration-150",
                    active
                      ? "bg-[var(--brand-soft)] font-medium text-[var(--brand)]"
                      : "text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                  )}
                >
                  <Icon size={17} strokeWidth={1.75} />
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto space-y-1.5 border-t border-[var(--border)] pt-4">
            <Link
              href="/kiosk"
              className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[15px] text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
            >
              <ScanFace size={17} strokeWidth={1.75} />
              Open Kiosk
            </Link>

            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[15px] text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] cursor-pointer"
            >
              <LogOut size={17} strokeWidth={1.75} />
              Sign Out
            </button>

            <div className="mt-2 border-t border-[var(--border)] px-3 pt-3">
              <p className="truncate text-[13px] font-medium text-[var(--ink)]">
                {adminName}
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--muted)]">Staff</p>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Header */}
          <header className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 md:hidden">
            <Link href="/admin" className="min-w-0">
              <BrandMark size={22} />
            </Link>
            <div className="flex items-center gap-3">
              <Link
                href="/kiosk"
                className="text-[13px] font-medium text-[var(--brand)]"
              >
                Kiosk
              </Link>
              <button
                type="button"
                onClick={logout}
                className="text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
              >
                Sign Out
              </button>
            </div>
          </header>

          {/* Mobile Navigation */}
          <nav
            aria-label="Mobile admin navigation"
            className="flex gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 md:hidden"
          >
            {links.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
                    active
                      ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>

          <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 sm:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[13px] text-[var(--muted)]">{collegeName}</p>
              <DeveloperCredits />
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
