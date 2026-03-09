"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import RequestCard from '@/components/reception/RequestCard';
import type { ReceptionRequestListResponse, ReceptionRequestPublicItem } from '@/types/reception';

const PAGE_SIZE = 12;

interface RequestTimelineProps {
  initialItems: ReceptionRequestPublicItem[];
  initialCursor: string | null;
  latestCreatedItem: ReceptionRequestPublicItem | null;
}

function buildUrl(cursor?: string | null): string {
  const params = new URLSearchParams();
  params.set('limit', String(PAGE_SIZE));
  if (cursor) params.set('cursor', cursor);
  return `/api/reception/requests?${params.toString()}`;
}

function prependDedup(
  items: ReceptionRequestPublicItem[],
  incoming: ReceptionRequestPublicItem
): ReceptionRequestPublicItem[] {
  const filtered = items.filter((item) => item.id !== incoming.id);
  return [incoming, ...filtered];
}

export default function RequestTimeline({
  initialItems,
  initialCursor,
  latestCreatedItem,
}: RequestTimelineProps) {
  const { t } = useLanguage();
  const [items, setItems] = useState<ReceptionRequestPublicItem[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(initialCursor);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!latestCreatedItem) return;
    setItems((prev) => prependDedup(prev, latestCreatedItem));
  }, [latestCreatedItem]);

  const loadMore = useCallback(async () => {
    if (isLoading || !nextCursor) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(buildUrl(nextCursor));
      if (!res.ok) {
        setError(t.reception.loadMoreFailed);
        setNextCursor(null);
        return;
      }

      const data = (await res.json()) as ReceptionRequestListResponse;
      const incoming = Array.isArray(data.items) ? data.items : [];

      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const item of incoming) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
        }
        return merged;
      });

      setNextCursor(data.nextCursor ?? null);
    } catch {
      setError(t.reception.loadMoreFailed);
      setNextCursor(null);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, nextCursor, t.reception.loadMoreFailed]);

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !nextCursor) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: '500px 0px' }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loadMore, nextCursor]);

  return (
    <section className="space-y-3">
      {items.length === 0 ? (
        <div className="rounded-xl border border-molt-border bg-molt-card px-4 py-6 text-sm text-molt-muted">
          {t.reception.emptyState}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <RequestCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="h-10" />

      <div className="flex min-h-5 items-center justify-center text-xs text-molt-muted">
        {isLoading ? <span>{t.reception.loading}</span> : null}
        {!isLoading && error ? <span>{error}</span> : null}
        {!isLoading && !error && !nextCursor && items.length > 0 ? <span>{t.reception.allLoaded}</span> : null}
      </div>
    </section>
  );
}
