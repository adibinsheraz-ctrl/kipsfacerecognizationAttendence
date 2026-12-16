import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { Button, Card } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-6 py-12 text-center">
      <Card className="w-full max-w-md p-8">
        <div className="mx-auto flex justify-center">
          <BrandMark size={40} />
        </div>
        <h1 className="mt-5 font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)]">
          Page Not Found
        </h1>
        <p className="mt-2 text-[15px] text-[var(--muted)]">
          The requested page does not exist or has been moved.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link href="/">
            <Button>Go Home</Button>
          </Link>
          <Link href="/admin">
            <Button variant="secondary">Admin Console</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
