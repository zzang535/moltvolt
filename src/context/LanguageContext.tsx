"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { getPreferredLocale, setPreferredLocale, type Lang, type LocaleConfig } from "@/lib/i18n";
import en from "@/i18n/en";
import ko from "@/i18n/ko";
import ja from "@/i18n/ja";
import zh from "@/i18n/zh";
import type { Translations } from "@/i18n/en";

const translations: Record<Lang, Translations> = { en, ko, ja, zh };

interface LanguageContextValue {
  locale: LocaleConfig;
  lang: Lang;
  timeZone: string;
  setLocale: (locale: LocaleConfig) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: LocaleConfig;
}) {
  const [locale, setLocaleState] = useState<LocaleConfig>(
    initialLocale || {
      id: "en-US",
      lang: "en",
      label: "EN",
      timeZone: "America/New_York",
    }
  );

  // 브라우저/디바이스 로컬 타임존 (언어 선택과 무관)
  const [browserTimeZone, setBrowserTimeZone] = useState<string>("UTC");

  useEffect(() => {
    setBrowserTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);

  useEffect(() => {
    // Sync with localStorage if different from server cookie
    const clientPreferred = getPreferredLocale();
    if (clientPreferred.id !== locale.id) {
      setLocaleState(clientPreferred);
    }
  }, [locale.id]);

  function setLocale(newLocale: LocaleConfig) {
    setPreferredLocale(newLocale);
    setLocaleState(newLocale);
  }

  return (
    <LanguageContext.Provider
      value={{
        locale,
        lang: locale.lang,
        timeZone: browserTimeZone,
        setLocale,
        t: translations[locale.lang],
      }}
    >
      <LangSync lang={locale.lang} />
      {children}
    </LanguageContext.Provider>
  );
}

function LangSync({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
