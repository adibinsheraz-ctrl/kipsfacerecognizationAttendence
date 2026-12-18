"use client";

import { useEffect, useState } from "react";
import { DEFAULT_CAMPUS_TIMEZONE, formatCampusTime } from "@/lib/timezone";

export function CampusClock({
  timeZone = DEFAULT_CAMPUS_TIMEZONE,
  className,
}: {
  timeZone?: string;
  className?: string;
}) {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setTime(formatCampusTime(new Date(), timeZone));
    const first = window.setTimeout(update, 0);
    const id = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [timeZone]);

  return <span className={className}>{time ?? "--:--:-- --"}</span>;
}
