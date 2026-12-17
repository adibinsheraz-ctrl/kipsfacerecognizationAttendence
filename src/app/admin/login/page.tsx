"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Button, Input, Label } from "@/components/ui/primitives";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { analyticsIdentifyAdmin, analyticsEvent } from "@/lib/firebase";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (lockSeconds > 0) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.locked && typeof data.remainingSeconds === "number") {
          setLockSeconds(data.remainingSeconds);
        }
        setError(data.error || "Sign in failed");
        await analyticsEvent("login_failed", {
          reason: data.error || "unknown",
          user_email: email,
        });
        return;
      }

      if (data.admin) {
        await analyticsIdentifyAdmin({
          id: data.admin.id,
          email: data.admin.email,
          name: data.admin.name,
          role: "admin",
        });
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Unable to reach server. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <SiteHeader>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--brand)] hover:text-[var(--orange)]"
        >
          <ArrowLeft size={15} strokeWidth={1.75} />
          Home
        </Link>
      </SiteHeader>

      <main className="flex flex-1 items-center px-4 py-12">
        <div className="mx-auto w-full max-w-[400px] rounded-[12px] border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-xs)] sm:p-8">
          <h1 className="text-[24px] font-semibold text-[var(--ink)]">Staff sign in</h1>
          <p className="mt-1.5 text-[14px] text-[var(--muted)]">
            Attendance office. Use your staff username and password.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div>
              <Label htmlFor="email">Username or email</Label>
              <Input
                id="email"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  {showPassword ? (
                    <EyeOff size={16} strokeWidth={1.75} />
                  ) : (
                    <Eye size={16} strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-[8px] border border-[var(--absent)]/25 bg-[var(--absent-soft)] px-3.5 py-2.5 text-[13px] text-[var(--absent)]"
              >
                <p>{error}</p>
                {lockSeconds > 0 ? (
                  <p className="mt-1 font-semibold tabular-nums">
                    Try again in {lockSeconds}s
                  </p>
                ) : null}
              </div>
            ) : null}

            <Button
              type="submit"
              className="mt-2 w-full"
              size="lg"
              loading={loading}
              disabled={lockSeconds > 0}
            >
              {lockSeconds > 0 ? `Locked (${lockSeconds}s)` : "Sign in"}
            </Button>
          </form>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
