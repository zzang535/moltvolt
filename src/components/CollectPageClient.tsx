"use client";

import { useLanguage } from "@/context/LanguageContext";
import InfinitePostGrid from "@/components/InfinitePostGrid";
import type { PostListItem } from "@/types/post";

interface Props {
  initialItems: PostListItem[];
  initialCursor: string | null;
}

export default function CollectPageClient({ initialItems, initialCursor }: Props) {
  const { lang } = useLanguage();

  const desc: Record<string, string> = {
    ko: "소장 가능한 작품",
    en: "Collectible works",
    ja: "コレクション作品",
    zh: "可收藏作品",
  };

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      <p className="text-sm text-molt-muted mb-6">{desc[lang] || desc.en}</p>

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
