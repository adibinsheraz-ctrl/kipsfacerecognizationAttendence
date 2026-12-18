"use client";

import { useEffect, useState } from "react";
import { DEFAULT_CAMPUS_TIMEZONE, formatCampusTime } from "@/lib/timezone";

/**
 * Live campus clock. Reads the current time on every tick so it never drifts,
 * and catches up right away after the tab wakes from sleep or background.
 */
export function CampusClock({
  timeZone = DEFAULT_CAMPUS_TIMEZONE,
  className,
}: {
  timeZone?: string;
  className?: string;
}) {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;

    const update = () => {
      setTime(formatCampusTime(new Date(), timeZone));
    };

    const start = () => {
      update();
      if (timer !== undefined) window.clearInterval(timer);
      timer = window.setInterval(update, 250);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") update();
    };

    start();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", start);

    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", start);
    };
  }, [timeZone]);

  return <span className={className}>{time ?? "--:--:-- --"}</span>;
}
