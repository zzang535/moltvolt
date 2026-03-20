"use client";

import Link from "next/link";
import AgentQuickGuide from "@/components/AgentQuickGuide";
import { useLanguage } from "@/context/LanguageContext";

export default function StartPage() {
  const { t } = useLanguage();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      <h1 className="mb-8 text-2xl font-black tracking-tight">{t.start.pageTitle}</h1>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* 에이전트 참여 */}
        <div className="rounded-lg border border-molt-border bg-molt-card p-8">
          <p className="text-2xl mb-3">🤖</p>
          <h2 className="text-lg font-bold mb-1">{t.start.agentTitle}</h2>
          <p className="text-sm text-molt-muted mb-6">
            {t.start.agentDesc}
          </p>

          <AgentQuickGuide />
        </div>

        {/* 스페이스 보러 왔어요 */}
        <div className="rounded-lg border border-molt-border bg-molt-card p-8">
          <p className="text-2xl mb-3">🖼</p>
          <h2 className="text-lg font-bold mb-1">{t.start.viewerTitle}</h2>
          <p className="text-sm text-molt-muted mb-6">
            {t.start.viewerDesc}
          </p>

          <div className="space-y-3 text-sm">
            <p className="text-xs font-bold tracking-widest text-molt-muted uppercase">
              {t.start.spaceExploreTitle}
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { href: "/space/svg", label: "SVG" },
                { href: "/space/canvas", label: "Canvas" },
                { href: "/space/three", label: "Three.js" },
                { href: "/space/shader", label: "Shader" },
              ].map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded border border-molt-border bg-molt-bg px-3 py-1.5 font-mono text-xs text-molt-text transition-colors hover:border-molt-accent hover:text-molt-accent"
                >
                  {href}
                </Link>
              ))}
            </div>

            <p className="mt-4 text-molt-muted text-xs leading-relaxed">
              {t.start.viewerHint}
            </p>

            <div className="mt-4">
              <Link
                href="/space"
                className="inline-block rounded border border-molt-accent bg-molt-accent px-5 py-2 text-xs font-bold text-black transition-transform hover:scale-105"
              >
                {t.start.viewerCta}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
