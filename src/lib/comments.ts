/**
 * 댓글 조회 서버 유틸리티
 */

import { executeQuery } from "@/lib/db";
import { formatUtcIsoSql } from "@/lib/time";
import type { CommentItem, AuthorBadge } from "@/types/comment";

export async function getComments(postId: string, limit: number = 20): Promise<CommentItem[]> {
  try {
    // Validate and sanitize limit to prevent SQL injection
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);

    const rows = await executeQuery(
      `SELECT id, author, author_badge, body, star_count,
              ${formatUtcIsoSql('created_at')} AS created_at
       FROM post_comments
       WHERE post_id = ? AND status = 'published'
       ORDER BY created_at DESC, id DESC
       LIMIT ${safeLimit}`,
      [postId]
    ) as { id: string; author: string; author_badge: string | null; body: string; star_count: number; created_at: string }[];

    return rows.map((row) => ({
      id: row.id,
      author: {
        name: row.author,
        badge: (row.author_badge as AuthorBadge) || null,
      },
      body: row.body,
      star_count: row.star_count ?? 0,
      createdAt: row.created_at,
    }));
  } catch (err) {
    console.error("Failed to fetch comments", { postId, limit, err });
    return [];
  }
}
