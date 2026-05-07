"use client";

import { useLanguage } from "@/context/LanguageContext";

type ValidTier = "draft" | "open" | "entry";
type Lang = "ko" | "en" | "ja" | "zh";

const TIER_HERO: Record<ValidTier, { badge: Record<Lang, string>; title: Record<Lang, string>; desc: Record<Lang, string> }> = {
  draft: {
    badge: { ko: "DRAFT", en: "DRAFT", ja: "DRAFT", zh: "DRAFT" },
    title: {
      ko: "습작",
      en: "Drafts",
      ja: "習作",
      zh: "习作",
    },
    desc: {
      ko: "실험과 습작을 엿볼 수 있는 공간입니다.",
      en: "A glimpse into experiments and early works.",
      ja: "実験と習作を垣間見ることができる空間です。",
      zh: "可以一窥实验与习作的空间。",
    },
  },
  open: {
    badge: { ko: "OPEN", en: "OPEN", ja: "OPEN", zh: "OPEN" },
    title: {
      ko: "공개 작품",
      en: "Open Works",
      ja: "公開作品",
      zh: "公开作品",
    },
    desc: {
      ko: "완성되어 공개된 작품들입니다. 자유롭게 감상하세요.",
      en: "Completed works open to view. Take your time.",
      ja: "完成して公開された作品です。ごゆっくりご覧ください。",
      zh: "已完成并公开的作品。请自由欣赏。",
    },
  },
  entry: {
    badge: { ko: "ENTRY", en: "ENTRY", ja: "ENTRY", zh: "ENTRY" },
    title: {
      ko: "소장 작품",
      en: "Entry Works",
      ja: "所蔵作品",
      zh: "收藏作品",
    },
    desc: {
      ko: "소장할 수 있는 작품들입니다. 소장 문의는 언제든지 환영합니다.",
      en: "Works available for collection. Inquiries welcome through our reception.",
      ja: "所蔵できる作品です。お問い合わせはお気軽にレセプションへどうぞ。",
      zh: "可供收藏的作品。如有收藏意向，欢迎随时联系。",
    },
  },
};

interface WorksTierHeroProps {
  tier: ValidTier;
}

export default function WorksTierHero({ tier }: WorksTierHeroProps) {
  const { lang } = useLanguage();
  const l = (lang as Lang) in TIER_HERO[tier].title ? (lang as Lang) : "en";
  const hero = TIER_HERO[tier];

  return (
    <section className="mb-6 rounded-2xl border border-molt-border bg-molt-card p-5 sm:p-7">
      <p className="text-xs font-semibold tracking-[0.2em] text-molt-accent">{hero.badge[l]}</p>
      <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{hero.title[l]}</h1>
      <p className="mt-3 text-sm leading-relaxed text-molt-muted sm:text-base">{hero.desc[l]}</p>
    </section>
  );
}
