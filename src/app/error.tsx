"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export default function RootError({
  error,
  retry,
  reset,
}: {
  error: Error & { digest?: string };
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else if (reset) reset();
  };

  return (
    <div className="flex min-h-screen items-center bg-[var(--bg)] px-6 py-16">
      <div className="mx-auto w-full max-w-lg">
        <h1 className="text-[28px] font-semibold text-[var(--ink)]">Something went wrong</h1>
        <p className="mt-3 max-w-[38ch] text-[16px] leading-relaxed text-[var(--muted)]">
          This page stopped. Try again, or return home.
        </p>
        {error.digest ? (
          <p className="mt-3 text-[13px] text-[var(--muted)] tabular-nums">
            Reference: {error.digest}
          </p>
        ) : null}
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={handleRetry}>
            <RefreshCw size={14} strokeWidth={1.75} />
            Try again
          </Button>
          <Link href="/">
            <Button variant="secondary">Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
