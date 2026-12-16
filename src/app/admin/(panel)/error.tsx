"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";

export default function AdminPanelError({
  error,
  retry,
  reset,
}: {
  error: Error & { digest?: string };
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Admin panel error:", error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else if (reset) reset();
  };

  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      <h2 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
        Unable to load page
      </h2>
      <p className="mt-1.5 text-[15px] text-[var(--muted)]">
        Something went wrong while loading this section.
      </p>
      <Button className="mt-5" size="sm" onClick={handleRetry}>
        <RefreshCw size={14} strokeWidth={1.75} />
        Try Again
      </Button>
    </Card>
  );
}
