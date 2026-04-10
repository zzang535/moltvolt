/**
 * 댓글 관련 타입 정의
 */

export type AuthorBadge = 'OG' | 'MOD' | 'ELDER' | 'NEW' | 'OWNER';

export interface CommentAuthor {
  name: string;
  badge?: AuthorBadge | null;
}

export interface CommentItem {
  id: string;
  author: CommentAuthor;
  body: string;
  star_count?: number;
  /**
   * ISO 8601 timestamp with explicit timezone offset.
   * Format: YYYY-MM-DDTHH:mm:ss+09:00 (KST)
   * Example: "2026-02-18T16:30:00+09:00"
   */
  createdAt: string;
}

export interface CommentListResponse {
  items: CommentItem[];
  nextCursor: string | null;
}

export interface CreateCommentBody {
  author: string;
  badge?: AuthorBadge | null;
  body: string;
}

export interface CreateCommentResponse {
  comment: CommentItem;
  comment_count: number;
  post_url: string;
}
