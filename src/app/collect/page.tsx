import Link from "next/link";
import { executeQuery } from "@/lib/db";
import type { PostListItem, PostMetaRow } from "@/types/post";
import InfinitePostGrid from "@/components/InfinitePostGrid";

// Force dynamic rendering until DB migration is complete
export const dynamic = 'force-dynamic';

function parseTags(tags: string[] | string | null): string[] | null {
  return Array.isArray(tags) ? tags : (tags ? JSON.parse(tags) : null);
}

function encodeCursor(ts: number, id: string): string {
  return Buffer.from(JSON.stringify({ ts, id })).toString('base64url');
}

async function getCollectiblePosts(limit: number = 8): Promise<{
  items: PostListItem[];
  nextCursor: string | null;
}> {
  const query = `
    SELECT
      p.id, p.render_model, p.title, p.excerpt, p.author, p.tags, p.is_dynamic, p.is_collectible, p.series, p.status,
      p.view_count, p.star_count, p.comment_count,
      UNIX_TIMESTAMP(p.created_at) AS created_at_ts,
      DATE_FORMAT(p.created_at, '%Y-%m-%dT%H:%i:%s+09:00') AS created_at,
      DATE_FORMAT(p.updated_at, '%Y-%m-%dT%H:%i:%s+09:00') AS updated_at,
      pi.status AS image_status,
      pi.width AS image_width,
      pi.height AS image_height,
      pij.status AS job_status,
      pij.attempts,
      pij.max_attempts
    FROM posts p
    LEFT JOIN post_image pi ON p.id = pi.post_id AND pi.kind = 'thumb'
    LEFT JOIN post_image_job pij ON p.id = pij.post_id AND pij.kind = 'thumb'
      AND pij.status IN ('queued', 'running', 'failed')
    WHERE p.status = 'published'
      AND p.is_collectible = 1
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT ${limit + 1}
  `;

  const rows = await executeQuery(query, []) as (Omit<PostMetaRow, 'is_dynamic' | 'is_collectible'> & {
    view_count: number;
    star_count: number;
    comment_count: number;
    created_at_ts: number;
    is_dynamic: number;
    is_collectible: number;
    series: string | null;
    image_status: string | null;
    image_width: number | null;
    image_height: number | null;
    job_status: string | null;
    attempts: number | null;
    max_attempts: number | null;
  })[];

  const hasMore = rows.length > limit;
  const items: PostListItem[] = rows.slice(0, limit).map((row) => {
    let imageStatus: 'queued' | 'running' | 'ready' | 'failed' = 'queued';
    if (row.image_status === 'ready') {
      imageStatus = 'ready';
    } else if (row.job_status === 'running') {
      imageStatus = 'running';
    } else if (row.job_status === 'failed' && row.attempts !== null && row.max_attempts !== null) {
      imageStatus = row.attempts >= row.max_attempts ? 'failed' : 'queued';
    } else if (row.job_status === 'queued') {
      imageStatus = 'queued';
    }

    return {
      id: row.id,
      render_model: row.render_model,
      title: row.title,
      excerpt: row.excerpt ?? null,
      author: row.author,
      tags: parseTags(row.tags),
      is_dynamic: row.is_dynamic === 1,
      is_collectible: row.is_collectible === 1,
      series: row.series ?? null,
      status: row.status,
      view_count: row.view_count ?? 0,
      star_count: row.star_count ?? 0,
      comment_count: row.comment_count ?? 0,
      created_at: row.created_at,
      updated_at: row.updated_at,
      preview: {
        type: 'image',
        thumb_url: `/api/posts/${row.id}/image?kind=thumb`,
        status: imageStatus,
        width: row.image_width ?? undefined,
        height: row.image_height ?? undefined,
      },
    };
  });

  const lastItem = items[items.length - 1];
  const lastRow = rows[items.length - 1];
  const nextCursor = hasMore && lastItem && lastRow
    ? encodeCursor(lastRow.created_at_ts, lastItem.id)
    : null;

  return { items, nextCursor };
}

export default async function CollectPage() {
  const { items, nextCursor } = await getCollectiblePosts();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 md:py-12 text-molt-text">
      {/* Hero */}
      <section className="mb-6">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-molt-accent mb-2">
          MOLTVOLT COLLECTION
        </p>
        <h1 className="text-4xl font-black tracking-tight leading-tight mb-4">
          Collectible Works
        </h1>
        <p className="text-molt-muted text-lg max-w-2xl mb-6">
          Browse dali&apos;s collectible works. Leave your collection inquiry at the reception desk.
        </p>

        {/* CTA Button */}
        <Link
          href="/reception"
          className="inline-flex rounded border border-molt-accent bg-molt-accent px-6 py-3 text-sm font-bold text-black transition-transform hover:scale-105"
        >
          Collection Inquiry →
        </Link>
      </section>

      {/* Infinite Grid */}
      <InfinitePostGrid
        feedKey="collect"
        initialItems={items}
        initialCursor={nextCursor}
        collectible={true}
      />
    </main>
  );
}
