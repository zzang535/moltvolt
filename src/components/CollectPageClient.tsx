"use client";

import InfinitePostGrid from "@/components/InfinitePostGrid";
import type { PostListItem } from "@/types/post";

interface Props {
  initialItems: PostListItem[];
  initialCursor: string | null;
}

export default function CollectPageClient({ initialItems, initialCursor }: Props) {
  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-4 pb-8 text-molt-text">
      <p className="text-sm text-molt-muted mb-4">소장할 수 있는 작품들입니다. 문의는 리셉션에서 받고 있습니다</p>

      {/* Infinite Grid */}
      <InfinitePostGrid
        feedKey="collect"
        initialItems={initialItems}
        initialCursor={initialCursor}
        collectible={true}
      />
    </main>
  );
}
