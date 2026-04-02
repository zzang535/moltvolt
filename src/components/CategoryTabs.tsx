"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

export type PostTierTab = "draft" | "open" | "entry";

export default function CategoryTabs() {
  const pathname = usePathname();
  const { t } = useLanguage();

  const isOpen =
    pathname === "/" ||
    pathname === "/works" ||
    pathname === "/works/open";
  const isDraft = pathname === "/works/draft";
  const isEntry = pathname === "/works/entry";

  const TIER_TABS: { label: string; tier: PostTierTab; href: string }[] = [
    { label: t.tabs.draft, tier: "draft", href: "/works/draft" },
    { label: t.tabs.open, tier: "open", href: "/works/open" },
    { label: t.tabs.entry, tier: "entry", href: "/works/entry" },
  ];

  function isActive(tier: PostTierTab): boolean {
    if (tier === "open") return isOpen;
    if (tier === "draft") return isDraft;
    if (tier === "entry") return isEntry;
    return false;
  }

  return (
    <div className="border-b border-molt-border bg-molt-bg">
      <div className="mx-auto max-w-[1320px] px-4">
        <nav
          className="flex gap-1 overflow-x-auto py-2 pl-1 scrollbar-none"
          aria-label="Tier filter"
          role="tablist"
        >
          {TIER_TABS.map(({ label, tier, href }) => {
            const active = isActive(tier);
            return (
              <Link
                key={tier}
                href={href}
                role="tab"
                aria-selected={active}
                className={[
                  "shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-molt-accent",
                  active
                    ? "bg-molt-accent text-black"
                    : "text-molt-muted hover:bg-molt-card hover:text-molt-text",
                ].join(" ")}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
