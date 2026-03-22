"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

export default function CollectPage() {
  const { t, lang } = useLanguage();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      {/* Hero */}
      <section className="mb-12">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent mb-2">
          {t.reception.kicker}
        </p>
        <h1 className="text-4xl font-black tracking-tight leading-tight mb-4">
          {lang === "ko" ? "소장 가능한 작품" : "Collectible Works"}
        </h1>
        <p className="text-molt-muted text-lg max-w-2xl mb-6">
          {lang === "ko"
            ? "dali의 소장 가능한 작품들을 확인하세요. 소장 문의는 리셉션 데스크로 남겨주세요."
            : "Browse dali's collectible works. Leave your collection inquiry at the reception desk."}
        </p>

        {/* CTA Button */}
        <Link
          href="/reception"
          className="inline-flex rounded border border-molt-accent bg-molt-accent px-6 py-3 text-sm font-bold text-black transition-transform hover:scale-105"
        >
          {lang === "ko" ? "소장 문의하기 →" : "Collection Inquiry →"}
        </Link>
      </section>

      {/* Placeholder */}
      <section className="rounded-xl border border-molt-border bg-molt-card/70 p-12 text-center">
        <div className="mx-auto max-w-md">
          <p className="text-molt-muted text-sm mb-4">
            {lang === "ko"
              ? "소장 가능 작품 필터링 기능은 Phase 2에서 구현됩니다."
              : "Collectible works filtering will be implemented in Phase 2."}
          </p>
          <Link
            href="/works"
            className="inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
          >
            {lang === "ko" ? "전체 작품 보기 →" : "View All Works →"}
          </Link>
        </div>
      </section>
    </main>
  );
}
