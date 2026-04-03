import type { ReceptionRequestPublicItem } from '@/types/reception';

interface RequestCardProps {
  item: ReceptionRequestPublicItem;
}

function formatReceptionDate(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(iso)) {
    return iso.slice(0, 10).replace(/-/g, '.');
  }

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

export default function RequestCard({ item }: RequestCardProps) {
  return (
    <article className="rounded-xl border border-molt-border bg-molt-card p-3 sm:p-4">
      <div className="flex gap-3">
        <a
          href={`/posts/${item.post_id}`}
          className="block h-20 w-20 shrink-0 overflow-hidden rounded-md border border-molt-border bg-black/40 sm:h-24 sm:w-24"
          aria-label={item.post_title}
        >
          <img
            src={item.post_thumbnail_url}
            alt={item.post_title}
            className="h-full w-full object-contain"
            loading="lazy"
          />
        </a>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-molt-text">{item.nickname}</p>
              <a
                href={`/posts/${item.post_id}`}
                className="mt-0.5 line-clamp-2 text-xs text-molt-muted hover:text-molt-accent"
              >
                {item.post_title}
              </a>
            </div>
            <span className="shrink-0 rounded-full border border-molt-accent/40 px-2 py-0.5 text-xs font-semibold text-molt-accent">
              {item.size_cm} x {item.size_cm} cm
            </span>
          </div>

          {item.public_message ? (
            <p className="mt-2 line-clamp-2 text-sm text-molt-text">{item.public_message}</p>
          ) : null}

          <p className="mt-2 text-xs text-molt-muted">{formatReceptionDate(item.created_at)}</p>
        </div>
      </div>
    </article>
  );
}
