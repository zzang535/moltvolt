import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { PostListItem } from '@/types/post';

export type FeedKey = 'home' | 'collect' | `space:${'svg' | 'canvas' | 'three' | 'shader'}` | `tier:${'draft' | 'open' | 'entry'}`;

export interface FeedState {
  items: PostListItem[];
  nextCursor: string | null;
  scrollY: number;
  updatedAt: number; // timestamp
}

export interface FeedListState {
  feeds: Partial<Record<FeedKey, FeedState>>;

  // Actions
  hydrate: (feedKey: FeedKey, initialItems: PostListItem[], initialCursor: string | null) => void;
  setItems: (feedKey: FeedKey, items: PostListItem[]) => void;
  appendItems: (feedKey: FeedKey, newItems: PostListItem[]) => void;
  setNextCursor: (feedKey: FeedKey, cursor: string | null) => void;
  setScrollY: (feedKey: FeedKey, y: number) => void;
  clear: (feedKey: FeedKey) => void;
  clearAll: () => void;
}

const MAX_ITEMS_PER_FEED = 200;

export const useFeedListStore = create<FeedListState>()(
  devtools(
    (set) => ({
      feeds: {},

      hydrate: (feedKey, initialItems, initialCursor) =>
        set((state) => {
          // Only hydrate if feed doesn't exist
          if (state.feeds[feedKey]) {
            return state;
          }
          return {
            feeds: {
              ...state.feeds,
              [feedKey]: {
                items: initialItems,
                nextCursor: initialCursor,
                scrollY: 0,
                updatedAt: Date.now(),
              },
            },
          };
        }),

      setItems: (feedKey, items) =>
        set((state) => ({
          feeds: {
            ...state.feeds,
            [feedKey]: {
              ...state.feeds[feedKey],
              items,
              scrollY: 0,
              nextCursor: state.feeds[feedKey]?.nextCursor ?? null,
              updatedAt: Date.now(),
            },
          },
        })),

      appendItems: (feedKey, newItems) =>
        set((state) => {
          const existingFeed = state.feeds[feedKey];
          const existingItems = existingFeed?.items ?? [];

          // Prevent duplicates by ID
          const existingIds = new Set(existingItems.map((item) => item.id));
          const uniqueNewItems = newItems.filter((item) => !existingIds.has(item.id));

          // Append and respect max limit (no pruning in MVP, just limit total)
          const mergedItems = [...existingItems, ...uniqueNewItems].slice(0, MAX_ITEMS_PER_FEED);

          return {
            feeds: {
              ...state.feeds,
              [feedKey]: {
                ...existingFeed,
                items: mergedItems,
                scrollY: existingFeed?.scrollY ?? 0,
                nextCursor: existingFeed?.nextCursor ?? null,
                updatedAt: Date.now(),
              },
            },
          };
        }),

      setNextCursor: (feedKey, cursor) =>
        set((state) => ({
          feeds: {
            ...state.feeds,
            [feedKey]: {
              ...state.feeds[feedKey],
              items: state.feeds[feedKey]?.items ?? [],
              scrollY: state.feeds[feedKey]?.scrollY ?? 0,
              nextCursor: cursor,
              updatedAt: Date.now(),
            },
          },
        })),

      setScrollY: (feedKey, y) =>
        set((state) => ({
          feeds: {
            ...state.feeds,
            [feedKey]: {
              ...state.feeds[feedKey],
              items: state.feeds[feedKey]?.items ?? [],
              nextCursor: state.feeds[feedKey]?.nextCursor ?? null,
              scrollY: y,
              updatedAt: Date.now(),
            },
          },
        })),

      clear: (feedKey) =>
        set((state) => {
          const newFeeds = { ...state.feeds };
          delete newFeeds[feedKey];
          return { feeds: newFeeds };
        }),

      clearAll: () => set({ feeds: {} }),
    }),
    { name: 'feedListStore' }
  )
);

// Stable empty object to avoid SSR infinite loop
const EMPTY_FEED: FeedState = {
  items: [],
  nextCursor: null,
  scrollY: 0,
  updatedAt: 0,
};

// Selector hook for convenience
export function useFeedState(feedKey: FeedKey): FeedState {
  return useFeedListStore((state) => state.feeds[feedKey] ?? EMPTY_FEED);
}
