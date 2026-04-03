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
      <section className="mb-6 rounded-2xl border border-molt-border bg-molt-card p-5 sm:p-7">
        <p className="text-xs font-semibold tracking-[0.2em] text-molt-accent">ENTRY</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">소장 작품</h1>
        <p className="mt-3 text-sm leading-relaxed text-molt-muted sm:text-base">소장할 수 있는 작품들입니다. 문의는 리셉션에서 받고 있습니다.</p>
      </section>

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
