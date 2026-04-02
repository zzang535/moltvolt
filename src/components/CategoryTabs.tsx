"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import type { RenderModel } from "@/types/post";

export type PostTierTab = "draft" | "open" | "entry";

interface CategoryTabsProps {
  activeModel?: RenderModel | null;
}

export default function CategoryTabs({ activeModel }: CategoryTabsProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useLanguage();

  // Resolve active tier from pathname
  const activeTier: PostTierTab =
    pathname === "/works/draft"
      ? "draft"
      : pathname === "/works/entry"
      ? "entry"
      : "open";

  const TIER_TABS: { label: string; tier: PostTierTab; href: string }[] = [
    { label: t.tabs.draft, tier: "draft", href: "/works/draft" },
    { label: t.tabs.open, tier: "open", href: "/works/open" },
    { label: t.tabs.entry, tier: "entry", href: "/works/entry" },
  ];

  // Resolve active space from prop or searchParams
  const activeSpace: RenderModel | null =
    activeModel ?? (searchParams.get("space") as RenderModel | null);

  const SPACE_TABS: { label: string; model: RenderModel }[] = [
    { label: t.tabs.canvas, model: "canvas" },
    { label: t.tabs.svg, model: "svg" },
    { label: t.tabs.three, model: "three" },
    { label: t.tabs.shader, model: "shader" },
  ];

  // Build href for model tab: preserve current tier path, add ?space=model
  function modelHref(model: RenderModel): string {
    const base =
      activeTier === "draft"
        ? "/works/draft"
        : activeTier === "entry"
        ? "/works/entry"
        : "/works/open";
    return `${base}?space=${model}`;
  }

  // Href for "ALL" model tab (no space filter)
  function allModelHref(): string {
    const base =
      activeTier === "draft"
        ? "/works/draft"
        : activeTier === "entry"
        ? "/works/entry"
        : "/works/open";
    return base;
  }

  const tabClass = (active: boolean) =>
    [
      "shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-molt-accent",
      active
        ? "bg-molt-accent text-black"
        : "text-molt-muted hover:bg-molt-card hover:text-molt-text",
    ].join(" ");

  return (
    <div className="border-b border-molt-border bg-molt-bg">
      <div className="mx-auto max-w-[1320px] px-4">
        {/* Tier row */}
        <nav
          className="flex gap-1 overflow-x-auto pt-2 pb-1 pl-1 scrollbar-none"
          aria-label="Tier filter"
          role="tablist"
        >
          {TIER_TABS.map(({ label, tier, href }) => (
            <Link
              key={tier}
              href={href}
              role="tab"
              aria-selected={activeTier === tier}
              className={tabClass(activeTier === tier)}
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Model row */}
        <nav
          className="flex gap-1 overflow-x-auto pb-2 pl-1 scrollbar-none"
          aria-label="Render model filter"
          role="tablist"
        >
          {/* ALL tab */}
          <Link
            href={allModelHref()}
            role="tab"
            aria-selected={!activeSpace}
            className={tabClass(!activeSpace)}
          >
            {t.tabs.all}
          </Link>

          {SPACE_TABS.map(({ label, model }) => (
            <Link
              key={model}
              href={modelHref(model)}
              role="tab"
              aria-selected={activeSpace === model}
              className={tabClass(activeSpace === model)}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
