"use client";

import { cn } from "@/lib/utils";

type Status = "idle" | "scanning" | "success" | "error" | "already";

type FaceBox = { x: number; y: number; width: number; height: number } | null;

export function Viewfinder({
  videoRef,
  status = "idle",
  message,
  className,
  faceBox = null,
  videoSize = null,
  loading = false,
  darkSurround = false,
}: {
  videoRef: (el: HTMLVideoElement | null) => void;
  status?: Status;
  message?: string;
  className?: string;
  faceBox?: FaceBox;
  videoSize?: { width: number; height: number } | null;
  loading?: boolean;
  darkSurround?: boolean;
}) {
  let overlayStyle: React.CSSProperties | undefined;
  if (faceBox && videoSize && videoSize.width > 0 && videoSize.height > 0) {
    const vw = videoSize.width;
    const vh = videoSize.height;
    const cropSize = Math.min(vw, vh);
    const cropX = (vw - cropSize) / 2;
    const cropY = (vh - cropSize) / 2;

    const mirroredX = vw - faceBox.x - faceBox.width;

    const leftPercent = Math.max(0, Math.min(100, ((mirroredX - cropX) / cropSize) * 100));
    const topPercent = Math.max(0, Math.min(100, ((faceBox.y - cropY) / cropSize) * 100));
    const widthPercent = Math.min(100, (faceBox.width / cropSize) * 100);
    const heightPercent = Math.min(100, (faceBox.height / cropSize) * 100);

    overlayStyle = {
      left: `${leftPercent}%`,
      top: `${topPercent}%`,
      width: `${widthPercent}%`,
      height: `${heightPercent}%`,
    };
  }

  const borderColor =
    status === "success"
      ? "border-[var(--present)]"
      : status === "already"
      ? "border-[var(--late)]"
      : status === "error"
      ? "border-[var(--absent)]"
      : darkSurround
      ? "border-white/20"
      : "border-[var(--border-strong)]";

  return (
    <div className={cn("relative mx-auto w-full max-w-[400px]", className)}>
      <div
        className={cn(
          "relative aspect-square overflow-hidden rounded-[12px] border-2 bg-[#080f1c] transition-colors duration-200",
          borderColor
        )}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="h-full w-full object-cover scale-x-[-1]"
        />

        {/* Quiet tracked face frame without mesh or laser */}
        {overlayStyle ? (
          <div
            className="pointer-events-none absolute rounded-[8px] border border-white/75 transition-all duration-150"
            style={overlayStyle}
          />
        ) : null}

        {/* Thin corner alignment brackets */}
        <div className="pointer-events-none absolute inset-[11%]">
          <span className="absolute left-0 top-0 h-6 w-6 rounded-tl-[8px] border-l-2 border-t-2 border-white/70" />
          <span className="absolute right-0 top-0 h-6 w-6 rounded-tr-[8px] border-r-2 border-t-2 border-white/70" />
          <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-[8px] border-b-2 border-l-2 border-white/70" />
          <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-[8px] border-b-2 border-r-2 border-white/70" />
        </div>

        {loading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0b1424]/85 text-white">
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-white/75 border-r-transparent" />
            <p className="text-[15px] text-white/85">Starting camera…</p>
          </div>
        ) : null}
      </div>

      {message ? (
        <p
          aria-live="polite"
          className={cn(
            "mt-3.5 text-center text-[15px] font-medium transition-colors duration-150",
            status === "success"
              ? darkSurround
                ? "text-[#58b98f]"
                : "text-[var(--present)]"
              : status === "already"
              ? darkSurround
                ? "text-[#e5a84b]"
                : "text-[var(--late)]"
              : status === "error"
              ? darkSurround
                ? "text-[#e57373]"
                : "text-[var(--absent)]"
              : darkSurround
              ? "text-white/80"
              : "text-[var(--muted)]"
          )}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
