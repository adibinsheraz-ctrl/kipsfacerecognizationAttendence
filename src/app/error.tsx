"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";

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
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-6 py-12">
      <Card className="w-full max-w-md p-8 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)]">
          Something went wrong
        </h1>
        <p className="mt-2 text-[15px] text-[var(--muted)]">
          An unexpected error interrupted this page. Try again or return home.
        </p>
        {error.digest ? (
          <p className="mt-3 text-[13px] text-[var(--muted)] tabular-nums">
            Reference: {error.digest}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Button onClick={handleRetry}>
            <RefreshCw size={14} strokeWidth={1.75} />
            Try Again
          </Button>
          <Link href="/">
            <Button variant="secondary">Home</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
