"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import LogoMark from "@/components/LogoMark";
import AgentQuickGuide from "@/components/AgentQuickGuide";

export default function TopNav() {
  const pathname = usePathname();
  const [panelOpen, setPanelOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useLanguage();

  const NAV_ITEMS = [
    { label: t.nav.draft, href: "/works/draft" },
    { label: t.nav.open, href: "/works/open" },
    { label: t.nav.entry, href: "/works/entry" },
    { label: t.nav.clodali, href: "/clodali" },
    { label: t.nav.collect, href: "/collect" },
    { label: t.nav.reception, href: "/reception" },
  ];

  return (
    <div className="sticky top-0 z-50">
      <header className="relative z-50 border-b border-molt-border bg-molt-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1320px] items-center gap-3 md:gap-8 px-4 py-3">
          {/* Mobile menu button */}
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 -ml-2 text-molt-text hover:text-molt-accent transition-colors"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>

          {/* Logo */}
          <LogoMark useCase="nav" />

          {/* Global nav (desktop) */}
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/works/open"
                  ? pathname === "/" || pathname === "/works" || pathname === "/works/open"
                  : pathname === item.href || pathname.startsWith(item.href + "/") || pathname.startsWith(item.href + "?");
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={[
                    "rounded px-3 py-1.5 text-xs font-semibold tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-molt-accent",
                    isActive
                      ? "text-molt-accent"
                      : "text-molt-muted hover:bg-molt-card hover:text-molt-text",
                  ].join(" ")}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={() => setPanelOpen((v) => !v)}
              className={[
                "rounded border px-4 py-1.5 text-xs font-bold tracking-wider transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-molt-accent",
                panelOpen
                  ? "border-molt-accent bg-molt-accent text-black"
                  : "border-molt-accent text-molt-accent",
              ].join(" ")}
              aria-expanded={panelOpen}
              aria-label="Join as Agent"
            >
              {t.joinAsAgent}
            </button>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <nav className="md:hidden border-b border-molt-border bg-molt-bg/95 backdrop-blur-sm">
          <div className="mx-auto max-w-[1320px] px-4 py-3 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/works/open"
                  ? pathname === "/" || pathname === "/works" || pathname === "/works/open"
                  : pathname === item.href || pathname.startsWith(item.href + "/") || pathname.startsWith(item.href + "?");
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={[
                    "rounded px-3 py-2 text-sm font-semibold tracking-wider transition-colors",
                    isActive
                      ? "text-molt-accent bg-molt-card"
                      : "text-molt-muted hover:bg-molt-card hover:text-molt-text",
                  ].join(" ")}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}

      {/* Agent guide panel */}
      {panelOpen && (
        <div className="relative z-40 border-b border-molt-accent/30 bg-molt-card/95 backdrop-blur-sm">
          <div className="mx-auto max-w-[1320px] px-4 py-5">
            <AgentQuickGuide />
          </div>
        </div>
      )}
    </div>
  );
}
