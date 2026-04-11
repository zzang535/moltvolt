"use client";

import { useState, useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";

interface LocalTimeProps {
  iso: string;
  mode?: "relative" | "absolute";
  dateOnly?: boolean;
}

/**
 * Normalize timestamp string to ISO 8601 with explicit offset.
 * All timestamps from API should include Z (UTC). Logs a warning if not.
 */
function normalizeTimestamp(iso: string): string {
  if (iso.includes('+') || iso.includes('Z')) {
    return iso;
  }
  if (process.env.NODE_ENV === 'development') {
    console.warn('[LocalTime] offset 없는 timestamp 수신:', iso);
  }
  return iso;
}

function getRelativeTime(iso: string, lang: string): string {
  const normalized = normalizeTimestamp(iso);
  const diffMs = new Date(normalized).getTime() - Date.now();
  const diffSec = Math.round(diffMs / 1000);
  const absSec = Math.abs(diffSec);

  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });

  if (absSec < 45) return rtf.format(Math.sign(diffSec) * Math.round(absSec), "second");
  if (absSec < 3600) return rtf.format(Math.sign(diffSec) * Math.round(absSec / 60), "minute");
  if (absSec < 86400) return rtf.format(Math.sign(diffSec) * Math.round(absSec / 3600), "hour");
  if (absSec < 604800) return rtf.format(Math.sign(diffSec) * Math.round(absSec / 86400), "day");
  if (absSec < 2592000) return rtf.format(Math.sign(diffSec) * Math.round(absSec / 604800), "week");
  if (absSec < 31536000) return rtf.format(Math.sign(diffSec) * Math.round(absSec / 2592000), "month");
  return rtf.format(Math.sign(diffSec) * Math.round(absSec / 31536000), "year");
}

function getAbsoluteTime(iso: string, lang: string, timeZone: string, dateOnly = false): string {
  const normalized = normalizeTimestamp(iso);
  const d = new Date(normalized);
  if (dateOnly) {
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    return fmt.format(d).replace(/-/g, ".");
  }
  const datePart = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(d).replace(/-/g, ".");
  const timePart = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hour12: true })
    .format(d);
  return `${datePart} ${timePart}`;
}

export default function LocalTime({ iso, mode: initialMode = "relative", dateOnly = false }: LocalTimeProps) {
  const { lang, timeZone } = useLanguage();
  const [mode, setMode] = useState<"relative" | "absolute">(initialMode);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // SSR 렌더링 시에는 절대 날짜를 표시하고, 클라이언트 mount 후 실제 mode에 따른 값을 표시.
  // suppressHydrationWarning 없이도 hydration mismatch를 방지한다.
  const display = !mounted
    ? getAbsoluteTime(iso, lang, timeZone, dateOnly)
    : mode === "relative"
      ? getRelativeTime(iso, lang)
      : getAbsoluteTime(iso, lang, timeZone, dateOnly);

  if (dateOnly) {
    return <span className="font-mono">{display}</span>;
  }

  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMode((m) => (m === "relative" ? "absolute" : "relative")); }}
      className="cursor-pointer underline underline-offset-2 hover:opacity-70 focus:outline-none"
      aria-pressed={mode === "absolute"}
    >
      {display}
    </button>
  );
}
