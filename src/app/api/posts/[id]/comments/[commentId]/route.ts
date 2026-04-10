/**
 * 댓글 삭제 API 엔드포인트
 * DELETE /api/posts/[id]/comments/[commentId] - 소유자 댓글 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import { createConnection } from 'mysql2/promise';

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
};

/**
 * DELETE /api/posts/[id]/comments/[commentId]
 * 소유자 댓글 soft delete
 * Body: { "owner_key": "xxx" }
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const conn = await createConnection(DB_CONFIG);

  try {
    const { id: postId, commentId } = await context.params;
    const body = await request.json();
    const ownerKey = (body.owner_key || '').trim();

    if (!ownerKey) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 403 });
    }

    // 댓글 존재 확인
    const [commentRows] = await conn.execute<any[]>(
      'SELECT id, post_id, author_badge, status FROM post_comments WHERE id = ?',
      [commentId]
    );

    if (commentRows.length === 0) {
      return NextResponse.json({ error: 'comment_not_found' }, { status: 404 });
    }

    const comment = commentRows[0];

    if (comment.post_id !== postId) {
      return NextResponse.json({ error: 'comment_not_found' }, { status: 404 });
    }

    if (comment.status !== 'published') {
      return NextResponse.json({ error: 'comment_not_found' }, { status: 404 });
    }

    // author_badge가 OWNER인지 확인
    if (comment.author_badge !== 'OWNER') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 403 });
    }

    // owner_key + post_id 매칭 + claimed_at IS NOT NULL 확인
    const [ownerRows] = await conn.execute<any[]>(
      'SELECT id FROM owner_keys WHERE owner_key = ? AND post_id = ? AND claimed_at IS NOT NULL',
      [ownerKey, postId]
    );

    if (ownerRows.length === 0) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 403 });
    }

    // Soft delete
    await conn.execute(
      "UPDATE post_comments SET status = 'deleted' WHERE id = ?",
      [commentId]
    );

    // comment_count 재계산
    const [countResult] = await conn.execute<any[]>(
      "SELECT COUNT(*) as cnt FROM post_comments WHERE post_id = ? AND status = 'published'",
      [postId]
    );

    await conn.execute(
      'UPDATE posts SET comment_count = ? WHERE id = ?',
      [countResult[0].cnt, postId]
    );

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/posts/[id]/comments/[commentId] error:', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await conn.end();
  }
}
