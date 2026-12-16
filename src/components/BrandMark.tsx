import { cn } from "@/lib/utils";

/**
 * Official Kips College G-9 crest mark.
 */
export function BrandMark({
  className,
  size = 36,
}: {
  className?: string;
  size?: number;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/kips-logo.png"
      alt="Kips College G-9 crest"
      width={size}
      height={size}
      className={cn("shrink-0 rounded-[8px] object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}
