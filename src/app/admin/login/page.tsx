"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { BrandMark } from "@/components/BrandMark";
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
    <div className="flex min-h-screen flex-col justify-center bg-[var(--bg)] px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--muted)] transition-colors duration-150 hover:text-[var(--ink)]"
        >
          <ArrowLeft size={15} strokeWidth={1.75} />
          Back to home
        </Link>

        <Card className="mt-4 p-8">
          <div className="flex items-center gap-3">
            <BrandMark size={36} />
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)]">
                Admin Sign In
              </h1>
              <p className="text-[13px] text-[var(--muted)]">
                Kips College G-9 Attendance Office
              </p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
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
              {lockSeconds > 0 ? `Locked (${lockSeconds}s)` : "Sign In"}
            </Button>
          </form>

          <p className="mt-7 border-t border-[var(--border)] pt-4 text-center text-[13px] text-[var(--muted)]">
            &copy; {new Date().getFullYear()} Kips College G-9. Authorized staff only.
          </p>
        </Card>
      </div>
    </div>
  );
}
