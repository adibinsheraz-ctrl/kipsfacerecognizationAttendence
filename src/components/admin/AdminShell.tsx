"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ClipboardList,
  Settings,
  LogOut,
  ScanFace,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/BrandMark";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/classes", label: "Classes & Depts", icon: GraduationCap },
  { href: "/admin/people", label: "People", icon: Users },
  { href: "/admin/attendance", label: "Attendance", icon: ClipboardList },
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
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] px-4 py-6 md:flex">
          <Link href="/" className="flex items-center gap-3 px-2">
            <BrandMark size={32} />
            <div className="min-w-0">
              <p className="truncate font-[family-name:var(--font-display)] text-[15px] font-semibold leading-tight text-[var(--ink)]">
                {collegeName}
              </p>
              <p className="text-[13px] text-[var(--muted)]">Attendance Office</p>
            </div>
          </Link>

          <nav aria-label="Admin navigation" className="mt-7 flex flex-1 flex-col gap-1">
            {links.map((link) => {
              const active = isActive(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[15px] transition-colors duration-150",
                    active
                      ? "bg-[var(--brand)] font-medium text-white"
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

            <div className="border-t border-[var(--border)] px-3 pt-3 mt-2">
              <p className="truncate text-[13px] font-medium text-[var(--ink)]">
                {adminName}
              </p>
              <p className="mt-0.5 text-[13px] text-[var(--muted)]">
                Built by{" "}
                <a
                  href="mailto:adi.binsheraz@gmail.com"
                  className="underline underline-offset-2 hover:text-[var(--ink)]"
                >
                  Adi Bin Sheraz
                </a>
              </p>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Header */}
          <header className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 md:hidden">
            <Link href="/admin" className="flex items-center gap-2.5">
              <BrandMark size={28} />
              <span className="font-[family-name:var(--font-display)] text-[15px] font-semibold text-[var(--ink)]">
                {collegeName}
              </span>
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
                      ? "bg-[var(--brand)] text-white"
                      : "text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>

          <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-center sm:px-8">
            <p className="text-[13px] text-[var(--muted)]">
              &copy; {new Date().getFullYear()}{" "}
              <a
                href="mailto:adi.binsheraz@gmail.com"
                className="underline underline-offset-2 hover:text-[var(--ink)]"
              >
                Adi Bin Sheraz
              </a>
              {" — "}
              {collegeName} Attendance System. All Rights Reserved.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
