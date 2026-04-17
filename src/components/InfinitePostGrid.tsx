"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ThreadCard from "@/components/ThreadCard";
import { useLanguage } from "@/context/LanguageContext";
import type { Thread } from "@/data/threads";
import type { PostListItem, PostListResponse, RenderModel } from "@/types/post";
import type { FeedKey } from "@/store/feedListStore";
import { useFeedListStore } from "@/store/feedListStore";

const PAGE_SIZE = 8;
const LOAD_DELAY_MS = 500;
const SCROLL_THROTTLE_MS = 100;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toThread(item: PostListItem): Thread {
  return {
    id: item.id,
    title: item.title,
    excerpt: item.artist_note ?? "",
    author: { id: item.author, name: item.author },
    tags: Array.isArray(item.tags) ? item.tags : [],
    renderModel: item.render_model,
    isDynamic: item.is_dynamic,
    tier: item.tier,
    entryNo: item.entry_no ?? null,
    preview: item.preview,
    metrics: { views: item.view_count ?? 0, stars: item.star_count ?? 0, comments: item.comment_count ?? 0 },
    createdAt: item.created_at,
    category: "",
  };
}

function dedupeItems(items: PostListItem[]): PostListItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function buildUrl({
  cursor,
  space,
  collectible,
  tier,
}: {
  cursor?: string | null;
  space?: RenderModel;
  collectible?: boolean;
  tier?: string;
}): string {
  const params = new URLSearchParams();
  params.set("limit", String(PAGE_SIZE));
  if (cursor) params.set("cursor", cursor);
  if (space) params.set("space", space);
  if (collectible) params.set("collectible", "true");
  if (tier) params.set("tier", tier);
  return `/api/posts?${params.toString()}`;
}

interface Props {
  feedKey: FeedKey;
  initialItems: PostListItem[];
  initialCursor: string | null;
  space?: RenderModel;
  collectible?: boolean;
  tier?: string;
}

export default function InfinitePostGrid({
  feedKey,
  initialItems,
  initialCursor,
  space,
  collectible,
  tier,
}: Props) {
  const { t } = useLanguage();
  const store = useFeedListStore();
  const [mounted, setMounted] = useState(false);

  // Initialize items from store if available, otherwise use server data
  const [items, setItems] = useState<PostListItem[]>(() => {
    // SSR: always use initialItems
    if (typeof window === 'undefined') return initialItems;

    const stored = store.feeds[feedKey];
    if (stored && stored.items.length > 0) {
      return stored.items; // Store-first
    }
    return initialItems; // Server-first
  });

  // Initialize cursor from store if available, otherwise use server data
  const [nextCursor, setNextCursor] = useState<string | null>(() => {
    if (typeof window === 'undefined') return initialCursor;
    const stored = store.feeds[feedKey];
    return stored?.nextCursor ?? initialCursor;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const prevFeedKeyRef = useRef<FeedKey>(feedKey);

  const threads = useMemo(() => items.map(toThread), [items]);

  // Reset items/cursor when feedKey changes (e.g. query param space changes)
  useEffect(() => {
    if (prevFeedKeyRef.current === feedKey) return;
    prevFeedKeyRef.current = feedKey;

    const stored = store.feeds[feedKey];
    if (stored && stored.items.length > 0) {
      setItems(stored.items);
      setNextCursor(stored.nextCursor ?? null);
    } else {
      setItems(initialItems);
      setNextCursor(initialCursor);
    }
    setError(null);
  }, [feedKey, initialItems, initialCursor, store]);

  // Scroll restoration (after mount)
  useEffect(() => {
    setMounted(true);
    const stored = store.feeds[feedKey];
    if (stored && stored.scrollY > 0) {
      window.scrollTo({ top: stored.scrollY, behavior: 'instant' });
    }
  }, [feedKey]);

  // Scroll save with 100ms throttle
  useEffect(() => {
    const scrollYRef = { current: window.scrollY };
    let lastSave = 0;

    const handleScroll = () => {
      scrollYRef.current = window.scrollY;
      const now = Date.now();
      if (now - lastSave >= SCROLL_THROTTLE_MS) {
        lastSave = now;
        store.setScrollY(feedKey, scrollYRef.current);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    // Save final position on unmount
    return () => {
      window.removeEventListener('scroll', handleScroll);
      store.setScrollY(feedKey, scrollYRef.current);
    };
  }, [feedKey]);

  // Update store when items change
  useEffect(() => {
    if (mounted && items.length > 0) {
      store.setItems(feedKey, items);
    }
  }, [items, feedKey, mounted]);

  // Update store when cursor changes
  useEffect(() => {
    if (mounted) {
      store.setNextCursor(feedKey, nextCursor);
    }
  }, [nextCursor, feedKey, mounted]);

  const loadMore = useCallback(async () => {
    if (isLoading || !nextCursor) return;
    setIsLoading(true);
    setError(null);

    try {
      await sleep(LOAD_DELAY_MS);
      const res = await fetch(buildUrl({ cursor: nextCursor, space, collectible, tier }));
      if (!res.ok) {
        console.error("Failed to load more posts:", await res.text());
        setNextCursor(null);
        setError("Failed to load more posts.");
        setIsLoading(false);
        return;
      }

      const data = (await res.json()) as PostListResponse;
      if (!data || !Array.isArray(data.items)) {
        console.error("Invalid posts response", data);
        setNextCursor(null);
        setError("Failed to load more posts.");
        setIsLoading(false);
        return;
      }

      // Update local state
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const item of data.items) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
        }
        return merged;
      });
      setNextCursor(data.nextCursor ?? null);

      // Update store
      store.appendItems(feedKey, data.items);
      store.setNextCursor(feedKey, data.nextCursor ?? null);
    } catch (err) {
      console.error("Failed to load more posts:", err);
      setNextCursor(null);
      setError("Failed to load more posts.");
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, nextCursor, space, collectible, tier, feedKey, store]);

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
      { rootMargin: "600px 0px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loadMore, nextCursor]);

  return (
    <div>
      <div className={`mt-6 grid gap-4 ${{
        entry: "grid-cols-1 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3",
        open: "grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
        draft: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6",
      }[tier ?? ""] ?? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4"}`}>
        {threads.map((thread) => (
          <ThreadCard key={thread.id} thread={thread} />
        ))}
      </div>

      <div ref={sentinelRef} className="h-10" />

      <div className="mt-4 flex items-center justify-center text-xs text-molt-muted">
        {isLoading && (
          <div className="flex items-center gap-2 text-molt-accent">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-molt-accent border-t-transparent"
              aria-hidden="true"
            />
            <span className="text-xs">Loading...</span>
          </div>
        )}
        {!isLoading && error && <span>{error}</span>}
        {!isLoading && !error && !nextCursor && items.length > 0 && (
          <span>{t.allPostsLoaded}</span>
        )}
      </div>
    </div>
  );
}
