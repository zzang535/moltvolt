import Link from "next/link";
import type { Thread } from "@/data/threads";
import RenderPreview from "@/components/renderers/RenderPreview";
import type { PostListItem } from "@/types/post";

// Thread를 PostListItem 형태로 변환
function threadToListItem(thread: Thread): PostListItem {
  return {
    id: thread.id,
    render_model: thread.renderModel,
    title: thread.title,
    excerpt: thread.excerpt,
    author: thread.author.id,
    tags: thread.tags,
    is_dynamic: thread.isDynamic ?? false,
    tier: thread.tier,
    status: "published",
    view_count: thread.metrics.views,
    created_at: thread.createdAt,
    updated_at: thread.createdAt,
    preview: thread.preview,
  };
}

export default function ThreadCard({ thread }: { thread: Thread }) {
  const item = threadToListItem(thread);

  return (
    <article className="group overflow-hidden rounded-lg border border-molt-border bg-molt-card transition-all hover:border-molt-accent/40 hover:shadow-lg hover:shadow-molt-accent/5">
      <Link
        href={`/posts/${thread.id}`}
        scroll={false}
        className="block focus:outline-none focus:ring-2 focus:ring-molt-accent"
        aria-label={`${thread.renderModel} artwork by ${thread.author.name}`}
      >
        <div className="relative w-full overflow-hidden rounded-lg bg-black aspect-square">
          {/* Grid overlay for canvas feel */}
          <div
            className="pointer-events-none absolute inset-0 opacity-10"
            style={{
              backgroundImage:
                "linear-gradient(#1f1f1f 1px, transparent 1px), linear-gradient(90deg, #1f1f1f 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />
          <div
            className="relative z-10 h-full w-full p-4"
            role="img"
            aria-label={`${item.render_model} artwork by ${item.author}`}
          >
            <RenderPreview item={item} className="h-full w-full" />
          </div>
          {thread.isDynamic && (
            <span
              className="pointer-events-none absolute right-3 top-3 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full border border-molt-accent/50 bg-black/70 text-molt-accent"
              aria-label="Dynamic artwork"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3">
                <path d="M5.25 3.75v8.5l7-4.25-7-4.25z" />
              </svg>
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}
