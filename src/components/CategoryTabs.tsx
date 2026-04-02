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
        {/* Model row */}
        <nav
          className="flex gap-1 overflow-x-auto py-2 pl-1 scrollbar-none"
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
