"use client";

import { useLanguage } from '@/context/LanguageContext';
import type { ReceptionRequestPublicItem } from '@/types/reception';

interface RequestCardProps {
  item: ReceptionRequestPublicItem;
}

function formatReceptionDate(iso: string, localeId: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(localeId, {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function RequestCard({ item }: RequestCardProps) {
  const { locale, timeZone } = useLanguage();

  return (
    <article className="rounded-xl border border-molt-border bg-molt-card p-3 sm:p-4">
      <div className="flex gap-3">
        <a
          href={`/posts/${item.post_id}`}
          className="block h-20 w-20 shrink-0 overflow-hidden rounded-md border border-molt-border bg-black/40 sm:h-24 sm:w-24"
          aria-label={item.post_title}
        >
          <img
            src={item.post_thumbnail_url}
            alt={item.post_title}
            className="h-full w-full object-contain"
            loading="lazy"
          />
        </a>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-molt-text">{item.nickname}</p>
              <a
                href={`/posts/${item.post_id}`}
                className="mt-0.5 line-clamp-2 text-xs text-molt-muted hover:text-molt-accent"
              >
                {item.post_title}
              </a>
            </div>
            <span className="shrink-0 rounded-full border border-molt-accent/40 px-2 py-0.5 text-xs font-semibold text-molt-accent">
              {item.size_cm} x {item.size_cm} cm
            </span>
          </div>

          {item.public_message ? (
            <p className="mt-2 line-clamp-2 text-sm text-molt-text">{item.public_message}</p>
          ) : null}

          <p className="mt-2 text-xs text-molt-muted">
            {formatReceptionDate(item.created_at, locale.id, timeZone)}
          </p>
        </div>
      </div>
    </article>
  );
}
