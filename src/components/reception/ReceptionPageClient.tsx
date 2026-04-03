"use client";

import { useCallback, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import RequestTimeline from '@/components/reception/RequestTimeline';
import RequestFormSheet from '@/components/reception/RequestFormSheet';
import type { ReceptionPostOption, ReceptionRequestPublicItem } from '@/types/reception';

interface ReceptionPageClientProps {
  initialItems: ReceptionRequestPublicItem[];
  initialCursor: string | null;
  postOptions: ReceptionPostOption[];
  initialPostId?: string | null;
  openSheetOnLoad?: boolean;
}

export default function ReceptionPageClient({
  initialItems,
  initialCursor,
  postOptions,
  initialPostId,
  openSheetOnLoad = false,
}: ReceptionPageClientProps) {
  const { t } = useLanguage();
  const [latestCreatedItem, setLatestCreatedItem] = useState<ReceptionRequestPublicItem | null>(null);
  const openSheetRef = useRef<(() => void) | null>(null);
  const handleRegisterOpen = useCallback((fn: () => void) => { openSheetRef.current = fn; }, []);

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1320px] px-4 py-8 pb-24 text-molt-text md:py-12 md:pb-28">
      <section className="mb-8 rounded-2xl border border-molt-border bg-molt-card p-5 sm:p-7">
        <p className="text-xs font-semibold tracking-[0.2em] text-molt-accent">{t.reception.kicker}</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{t.reception.title}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-molt-muted sm:text-base">
          {t.reception.intro}
        </p>
        <button
          type="button"
          onClick={() => openSheetRef.current?.()}
          className="mt-5 hidden rounded-full border border-molt-accent bg-molt-accent px-6 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.02] md:inline-flex"
        >
          {t.reception.requestButton}
        </button>
      </section>

      <RequestTimeline
        initialItems={initialItems}
        initialCursor={initialCursor}
        latestCreatedItem={latestCreatedItem}
      />

      <RequestFormSheet
        postOptions={postOptions}
        initialPostId={initialPostId}
        openOnMount={openSheetOnLoad}
        onCreated={setLatestCreatedItem}
        onRegisterOpen={handleRegisterOpen}
      />
    </main>
  );
}
