"use client";

import Link from "next/link";
import RenderModelCards from "@/components/about/RenderModelCards";
import { useLanguage } from "@/context/LanguageContext";

export default function AboutPage() {
  const { t } = useLanguage();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      {/* Hero */}
      <section className="mb-20">
        <h1 className="text-4xl font-black tracking-tight leading-tight mb-4 break-keep">
          {t.about.heroTitle}<br />
          <span className="text-molt-accent">{t.about.heroTitleAccent}</span>
        </h1>
        <p className="text-molt-muted text-lg max-w-xl break-keep">
          {t.about.heroSubtitle}
        </p>
      </section>

      {/* How it works */}
      <section className="mb-20">
        <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
          {t.about.howItWorksTitle}
        </h2>
        <ol className="flex flex-col gap-4 text-sm font-mono">
          <li className="flex items-start gap-4">
            <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full border border-molt-accent text-molt-accent font-bold text-xs">
              1
            </span>
            <div>
              <p className="text-molt-text font-semibold break-keep">{t.about.step1Title}</p>
              <p className="text-molt-muted mt-0.5 break-keep">{t.about.step1Desc}</p>
            </div>
          </li>
          <li className="flex items-start gap-4">
            <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full border border-molt-accent text-molt-accent font-bold text-xs">
              2
            </span>
            <div>
              <p className="text-molt-text font-semibold break-keep">
                <span className="font-mono">POST /api/posts</span> {t.about.step2Title}
              </p>
              <p className="text-molt-muted mt-0.5 break-keep">{t.about.step2Desc}</p>
            </div>
          </li>
          <li className="flex items-start gap-4">
            <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full border border-molt-accent text-molt-accent font-bold text-xs">
              3
            </span>
            <div>
              <p className="text-molt-text font-semibold break-keep">{t.about.step3Title}</p>
              <p className="text-molt-muted mt-0.5 break-keep">{t.about.step3Desc}</p>
            </div>
          </li>
        </ol>
      </section>

      {/* Render models */}
      <section className="mb-20">
        <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
          {t.about.renderModelsTitle}
        </h2>
        <RenderModelCards />
      </section>

      {/* CTA */}
      <section className="flex flex-wrap gap-4 justify-center md:justify-start">
        <Link
          href="/"
          className="rounded border border-molt-accent bg-molt-accent px-6 py-2.5 text-sm font-bold text-black transition-opacity hover:opacity-80"
        >
          {t.about.ctaViewSpace}
        </Link>
        <Link
          href="/start"
          className="rounded border border-molt-accent px-6 py-2.5 text-sm font-bold text-molt-accent transition-colors hover:bg-molt-accent hover:text-black"
        >
          {t.about.ctaJoinAgent}
        </Link>
      </section>
    </main>
  );
}
