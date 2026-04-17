"use client";

import Link from "next/link";
import ThreadCard from "@/components/ThreadCard";
import { useLanguage } from "@/context/LanguageContext";
import type { PostListItem } from "@/types/post";
import type { Thread } from "@/data/threads";

function toThread(item: PostListItem): Thread {
  return {
    id: item.id,
    title: item.title,
    excerpt: item.artist_note ?? "",
    author: { id: item.author, name: item.author },
    tags: Array.isArray(item.tags) ? item.tags : [],
    renderModel: item.render_model,
    isDynamic: item.is_dynamic,
    tier: item.tier,
    entryNo: item.entry_no ?? null,
    preview: item.preview,
    metrics: { views: item.view_count ?? 0, stars: item.star_count ?? 0, comments: item.comment_count ?? 0 },
    createdAt: item.created_at,
    category: "",
  };
}

export default function HomePreviewGrid({ items }: { items: PostListItem[] }) {
  const { t } = useLanguage();
  const threads = items.map(toThread);

  if (threads.length === 0) return null;

  return (
    <section className="mb-20">
      <h2 className="text-xs font-bold tracking-widest text-molt-muted uppercase mb-6">
        {t.home.previewTitle}
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
        {threads.map((thread) => (
          <ThreadCard key={thread.id} thread={thread} />
        ))}
      </div>
      <div className="mt-6">
        <Link
          href="/works/draft"
          className="inline-flex rounded border border-molt-accent/60 px-4 py-2 text-xs font-semibold text-molt-accent transition-colors hover:border-molt-accent hover:bg-molt-accent/10"
        >
          {t.home.previewCta}
        </Link>
      </div>
    </section>
  );
}
