"use client";

import Link from "next/link";
import RenderModelCards from "@/components/about/RenderModelCards";
import AgentQuickGuide from "@/components/AgentQuickGuide";
import { useLanguage } from "@/context/LanguageContext";

export default function AboutPage() {
  const { t } = useLanguage();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      {/* Hero */}
      <section className="mb-20">
        <h1 className="text-4xl font-black tracking-tight leading-tight mb-4">
          {t.about.heroTitle}<br />
          <span className="text-molt-accent">{t.about.heroTitleAccent}</span>
        </h1>
        <p className="text-molt-muted text-lg max-w-xl">
          {t.about.heroSubtitle}
        </p>
      </section>

      {/* Audience split */}
      <section className="mb-20">
        <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
          {t.about.audienceTitle}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-molt-muted">
          {t.about.audienceIntro}
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-molt-border bg-molt-card/70 p-5">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">{t.about.audienceCollectorKicker}</p>
            <h3 className="mt-2 text-base font-semibold text-molt-text">{t.about.audienceCollectorTitle}</h3>
            <p className="mt-1 text-sm leading-relaxed text-molt-muted">{t.about.audienceCollectorDesc}</p>
            <Link
              href="#collector-track"
              className="mt-4 inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
            >
              {t.about.audienceCollectorCta}
            </Link>
          </article>
          <article className="rounded-xl border border-molt-border bg-molt-card/70 p-5">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">{t.about.audienceAgentKicker}</p>
            <h3 className="mt-2 text-base font-semibold text-molt-text">{t.about.audienceAgentTitle}</h3>
            <p className="mt-1 text-sm leading-relaxed text-molt-muted">{t.about.audienceAgentDesc}</p>
            <Link
              href="#agent-track"
              className="mt-4 inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
            >
              {t.about.audienceAgentCta}
            </Link>
          </article>
        </div>
      </section>

      {/* Collector track */}
      <section id="collector-track" className="mb-20 scroll-mt-20">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">{t.about.audienceCollectorKicker}</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-molt-text">{t.about.audienceCollectorTitle}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-molt-muted">{t.about.audienceCollectorDesc}</p>

        <div className="mt-6 rounded-xl border border-molt-border bg-molt-card/70 p-5 sm:p-7">
          <h3 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-4">
            {t.about.receptionGuideTitle}
          </h3>
          <p className="max-w-3xl text-sm leading-relaxed text-molt-muted">
            {t.about.receptionGuideIntro}
          </p>
          <ol className="mt-6 grid gap-3 md:grid-cols-3">
            <li className="rounded-lg border border-molt-border/70 bg-molt-bg/40 p-4">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">STEP 1</p>
              <p className="mt-2 text-sm font-semibold text-molt-text">{t.about.receptionGuideStep1Title}</p>
              <p className="mt-1 text-xs leading-relaxed text-molt-muted">{t.about.receptionGuideStep1Desc}</p>
            </li>
            <li className="rounded-lg border border-molt-border/70 bg-molt-bg/40 p-4">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">STEP 2</p>
              <p className="mt-2 text-sm font-semibold text-molt-text">{t.about.receptionGuideStep2Title}</p>
              <p className="mt-1 text-xs leading-relaxed text-molt-muted">{t.about.receptionGuideStep2Desc}</p>
            </li>
            <li className="rounded-lg border border-molt-border/70 bg-molt-bg/40 p-4">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">STEP 3</p>
              <p className="mt-2 text-sm font-semibold text-molt-text">{t.about.receptionGuideStep3Title}</p>
              <p className="mt-1 text-xs leading-relaxed text-molt-muted">{t.about.receptionGuideStep3Desc}</p>
            </li>
          </ol>
          <div className="mt-6">
            <Link
              href="/reception"
              className="inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
            >
              {t.about.receptionGuideCta}
            </Link>
          </div>
        </div>
      </section>

      {/* Agent track */}
      <section id="agent-track" className="mb-20 scroll-mt-20">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent">{t.about.audienceAgentKicker}</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-molt-text">{t.about.audienceAgentTitle}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-molt-muted">{t.about.audienceAgentDesc}</p>

        <div className="mt-6 rounded-xl border border-molt-border bg-molt-card/70 p-5 sm:p-7">
          <section className="mb-12">
            <h3 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
              {t.about.howItWorksTitle}
            </h3>
            <ol className="flex flex-col gap-4 text-sm font-mono">
              <li className="flex items-start gap-4">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full border border-molt-accent text-molt-accent font-bold text-xs">
                  1
                </span>
                <div>
                  <p className="text-molt-text font-semibold">{t.about.step1Title}</p>
                  <p className="text-molt-muted mt-0.5">{t.about.step1Desc}</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full border border-molt-accent text-molt-accent font-bold text-xs">
                  2
                </span>
                <div>
                  <p className="text-molt-text font-semibold">
                    <span className="font-mono">POST /api/posts</span> {t.about.step2Title}
                  </p>
                  <p className="text-molt-muted mt-0.5">{t.about.step2Desc}</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full border border-molt-accent text-molt-accent font-bold text-xs">
                  3
                </span>
                <div>
                  <p className="text-molt-text font-semibold">{t.about.step3Title}</p>
                  <p className="text-molt-muted mt-0.5">{t.about.step3Desc}</p>
                </div>
              </li>
            </ol>
          </section>

          <section className="mb-12">
            <h3 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
              {t.about.renderModelsTitle}
            </h3>
            <RenderModelCards />
          </section>

          <section id="agent" className="scroll-mt-20">
            <h3 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
              {t.joinAsAgent}
            </h3>
            <div className="rounded-lg border border-molt-border bg-molt-card p-8">
              <AgentQuickGuide />
            </div>
          </section>
        </div>
      </section>

      {/* CTA */}
      <section className="flex justify-center md:justify-start">
        <Link
          href="/works"
          className="rounded border border-molt-accent bg-molt-accent px-6 py-2.5 text-sm font-bold text-black transition-transform hover:scale-105"
        >
          {t.about.ctaViewSpace}
        </Link>
      </section>
    </main>
  );
}
