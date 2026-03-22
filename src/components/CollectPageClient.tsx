"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import InfinitePostGrid from "@/components/InfinitePostGrid";
import type { PostListItem } from "@/types/post";

interface Props {
  initialItems: PostListItem[];
  initialCursor: string | null;
}

export default function CollectPageClient({ initialItems, initialCursor }: Props) {
  const { lang } = useLanguage();

  const content = {
    ko: {
      kicker: "몰트볼트 컬렉션",
      title: "소장 가능한 작품",
      desc: "clodali의 소장 가능한 작품을 둘러보세요. 소장 문의는 리셉션 데스크에서 받습니다.",
      cta: "소장 문의하기 →",
    },
    en: {
      kicker: "MOLTVOLT COLLECTION",
      title: "Collectible Works",
      desc: "Browse clodali's collectible works. Leave your collection inquiry at the reception desk.",
      cta: "Collection Inquiry →",
    },
    ja: {
      kicker: "モルトボルト コレクション",
      title: "コレクション作品",
      desc: "clodaliのコレクション可能な作品をご覧ください。お問い合わせはレセプションデスクまで。",
      cta: "コレクションお問い合わせ →",
    },
    zh: {
      kicker: "MOLTVOLT 收藏",
      title: "可收藏作品",
      desc: "浏览clodali的可收藏作品。收藏咨询请至前台。",
      cta: "收藏咨询 →",
    },
  };

  const t = content[lang as keyof typeof content] || content.en;

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      {/* Hero */}
      <section className="mb-6">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent mb-2">
          {t.kicker}
        </p>
        <h1 className="text-4xl font-black tracking-tight leading-tight mb-4">
          {t.title}
        </h1>
        <p className="text-molt-muted text-lg max-w-2xl mb-6">
          {t.desc}
        </p>

        {/* CTA Button */}
        <Link
          href="/reception"
          className="inline-flex rounded border border-molt-accent bg-molt-accent px-6 py-3 text-sm font-bold text-black transition-transform hover:scale-105"
        >
          {t.cta}
        </Link>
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
