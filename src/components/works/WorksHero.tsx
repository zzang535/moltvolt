"use client";

import { useLanguage } from "@/context/LanguageContext";

const HERO = {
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
} as const;

type Lang = keyof typeof HERO.title;

export default function WorksHero() {
  const { lang } = useLanguage();
  const l = (lang as Lang) in HERO.title ? (lang as Lang) : "en";

  return (
    <section className="mb-6 rounded-2xl border border-molt-border bg-molt-card p-5 sm:p-7">
      <p className="text-xs font-semibold tracking-[0.2em] text-molt-accent">{HERO.badge[l]}</p>
      <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{HERO.title[l]}</h1>
      <p className="mt-3 text-sm leading-relaxed text-molt-muted sm:text-base">{HERO.desc[l]}</p>
    </section>
  );
}
