import { cn } from "@/lib/utils";

/** Official KIPS College wordmark from kipscolleges.com. `size` is the rendered height. */
export function BrandMark({
  className,
  size = 32,
}: {
  className?: string;
  size?: number;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/kips-wordmark.svg"
      alt="KIPS College"
      width={240}
      height={31}
      className={cn("w-auto shrink-0", className)}
      style={{ height: size, width: "auto" }}
    />
  );
}
