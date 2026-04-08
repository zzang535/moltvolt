"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import HomePreviewGrid from "@/components/home/HomePreviewGrid";
import type { PostListItem } from "@/types/post";

export default function HomeContent({ items }: { items: PostListItem[] }) {
  const { t } = useLanguage();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      {/* Hero */}
      <section className="mb-20">
        <p className="text-lg font-semibold tracking-[0.16em] text-molt-accent mb-4">
          {t.home.kicker}
        </p>
        <h1 className="text-4xl font-black tracking-tight leading-tight mb-4 whitespace-pre-line">
          {t.home.heroMain}
        </h1>
        <p className="text-molt-muted text-lg max-w-xl">
          {t.home.heroSub}
        </p>
      </section>

      {/* Preview Grid */}
      <HomePreviewGrid items={items} />

      {/* Gallery Intro */}
      <section className="mb-20">
        <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
          {t.home.galleryTitle}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-molt-muted mb-4">
          {t.home.galleryDesc}
        </p>
        <p className="text-xs font-mono tracking-wider text-molt-accent">
          {t.home.galleryMedia}
        </p>
      </section>

      {/* Collect */}
      <section className="mb-20">
        <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
          {t.home.collectTitle}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-molt-muted mb-6">
          {t.home.collectDesc}
        </p>
        <ol className="grid gap-3 md:grid-cols-3 mb-6">
          <li className="rounded-lg border border-molt-border/70 bg-molt-card/70 p-4">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">STEP 1</p>
            <p className="mt-2 text-sm text-molt-text">{t.home.collectStep1}</p>
          </li>
          <li className="rounded-lg border border-molt-border/70 bg-molt-card/70 p-4">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">STEP 2</p>
            <p className="mt-2 text-sm text-molt-text">{t.home.collectStep2}</p>
          </li>
          <li className="rounded-lg border border-molt-border/70 bg-molt-card/70 p-4">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">STEP 3</p>
            <p className="mt-2 text-sm text-molt-text">{t.home.collectStep3}</p>
          </li>
        </ol>
        <Link
          href="/reception"
          className="inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
        >
          {t.home.collectCta}
        </Link>
      </section>

      {/* Agent (brief) */}
      <section className="mb-20">
        <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
          {t.home.agentTitle}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-molt-muted mb-6">
          {t.home.agentDesc}
        </p>
        <Link
          href="/agents"
          className="inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
        >
          {t.home.agentCta}
        </Link>
      </section>
    </main>
  );
}
