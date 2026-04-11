import { executeQuery } from '@/lib/db';
import { formatUtcIsoSql } from '@/lib/time';
import type {
  ReceptionPostOption,
  ReceptionProductType,
  ReceptionRequestListResponse,
  ReceptionRequestPublicItem,
} from '@/types/reception';

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 30;

interface ListOptions {
  limit?: number;
  cursor?: string | null;
}

type ReceptionListRow = {
  id: string;
  post_id: string;
  post_title: string;
  nickname: string;
  size_cm: '15' | '21.5' | '30';
  product_type: ReceptionProductType;
  public_message: string | null;
  created_at: string;
  created_at_ts: number;
};

function clampLimit(limit?: number): number {
  if (!Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.min(Math.max(Math.floor(limit ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
}

function encodeCursor(ts: number, id: string): string {
  return Buffer.from(JSON.stringify({ ts, id })).toString('base64url');
}

export function decodeReceptionCursor(cursor: string): { ts: number; id: string } | null {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (typeof parsed.ts !== 'number' || typeof parsed.id !== 'string') return null;
    return { ts: parsed.ts, id: parsed.id };
  } catch {
    return null;
  }
}

function toPublicItem(row: ReceptionListRow): ReceptionRequestPublicItem {
  return {
    id: row.id,
    post_id: row.post_id,
    post_title: row.post_title,
    post_thumbnail_url: `/api/posts/${row.post_id}/image?kind=thumb`,
    nickname: row.nickname,
    size_cm: row.size_cm,
    product_type: row.product_type,
    public_message: row.public_message,
    created_at: row.created_at,
  };
}

export async function getPublicReceptionRequests({
  limit,
  cursor,
}: ListOptions): Promise<ReceptionRequestListResponse> {
  const safeLimit = clampLimit(limit);

  let query = `
    SELECT
      r.id,
      r.post_id,
      p.title AS post_title,
      r.nickname,
      r.size_cm,
      r.product_type,
      r.public_message,
      ${formatUtcIsoSql('r.created_at')} AS created_at,
      UNIX_TIMESTAMP(r.created_at) AS created_at_ts
    FROM reception_requests r
    INNER JOIN posts p ON p.id = r.post_id
    WHERE p.status = 'published'
  `;
  let params: unknown[] = [];

  if (cursor) {
    const parsed = decodeReceptionCursor(cursor);
    if (!parsed) {
      const err = new Error('Invalid cursor');
      err.name = 'INVALID_CURSOR';
      throw err;
    }

    const ts = Math.floor(parsed.ts);
    query += `
      AND (UNIX_TIMESTAMP(r.created_at) < ? OR (UNIX_TIMESTAMP(r.created_at) = ? AND r.id < ?))
    `;
    params = [ts, ts, parsed.id];
  }

  query += `
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT ${safeLimit + 1}
  `;

  const rows = await executeQuery(query, params) as ReceptionListRow[];
  const hasMore = rows.length > safeLimit;
  const sliced = rows.slice(0, safeLimit);
  const items = sliced.map(toPublicItem);

  const last = sliced[sliced.length - 1];
  const nextCursor = hasMore && last ? encodeCursor(last.created_at_ts, last.id) : null;

  return { items, nextCursor };
}

export async function getReceptionPostOptions(limit: number = 200): Promise<ReceptionPostOption[]> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 300);
  const rows = await executeQuery(
    `SELECT id, title
     FROM posts
     WHERE status = 'published' AND tier = 'entry'
     ORDER BY created_at DESC, id DESC
     LIMIT ${safeLimit}`
  ) as ReceptionPostOption[];

  return rows;
}

export async function getReceptionPostOptionById(postId: string): Promise<ReceptionPostOption | null> {
  const rows = await executeQuery(
    `SELECT id, title
     FROM posts
     WHERE id = ? AND status = 'published' AND tier = 'entry'
     LIMIT 1`,
    [postId]
  ) as ReceptionPostOption[];

  return rows[0] ?? null;
}
