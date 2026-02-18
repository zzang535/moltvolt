/**
 * 댓글 Star API 엔드포인트
 * GET  /api/posts/[id]/comments/[commentId]/star - 상태 조회
 * POST /api/posts/[id]/comments/[commentId]/star - 토글
 */

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createConnection } from 'mysql2/promise';
import { randomUUID } from 'crypto';

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
};

async function getOrCreateViewerId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get('viewer_id')?.value;
  if (existing) return existing;

  const newId = randomUUID();
  cookieStore.set('viewer_id', newId, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365 * 10, // 10 years
  });
  return newId;
}

/**
 * GET /api/posts/[id]/comments/[commentId]/star
 * 댓글 star 상태 조회
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const conn = await createConnection(DB_CONFIG);

  try {
    const { id: postId, commentId } = await context.params;
    const viewerId = await getOrCreateViewerId();

    // 게시물 존재 및 상태 확인
    const [postRows] = await conn.execute<any[]>(
      'SELECT id, status FROM posts WHERE id = ?',
      [postId]
    );

    if (postRows.length === 0 || postRows[0].status !== 'published') {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    // 댓글 존재 및 소속/상태 확인
    const [commentRows] = await conn.execute<any[]>(
      'SELECT id, post_id, star_count, status FROM post_comments WHERE id = ?',
      [commentId]
    );

    if (commentRows.length === 0) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
    }

    const comment = commentRows[0];
    if (comment.post_id !== postId) {
      return NextResponse.json({ error: 'Comment does not belong to this post' }, { status: 400 });
    }

    if (comment.status !== 'published') {
      return NextResponse.json({ error: 'Comment not available' }, { status: 404 });
    }

    // Star 상태 확인
    const [starRows] = await conn.execute<any[]>(
      'SELECT comment_id FROM comment_stars WHERE comment_id = ? AND viewer_id = ?',
      [commentId, viewerId]
    );

    return NextResponse.json({
      starred: starRows.length > 0,
      star_count: comment.star_count ?? 0,
    });
  } catch (err) {
    console.error('GET /api/posts/[id]/comments/[commentId]/star error:', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await conn.end();
  }
}

/**
 * POST /api/posts/[id]/comments/[commentId]/star
 * 댓글 star 토글
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const conn = await createConnection(DB_CONFIG);

  try {
    const { id: postId, commentId } = await context.params;
    const viewerId = await getOrCreateViewerId();

    // 게시물 존재 및 상태 확인
    const [postRows] = await conn.execute<any[]>(
      'SELECT id, status FROM posts WHERE id = ?',
      [postId]
    );

    if (postRows.length === 0 || postRows[0].status !== 'published') {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    // 댓글 존재 및 소속/상태 확인
    const [commentRows] = await conn.execute<any[]>(
      'SELECT id, post_id, status FROM post_comments WHERE id = ?',
      [commentId]
    );

    if (commentRows.length === 0) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
    }

    const comment = commentRows[0];
    if (comment.post_id !== postId) {
      return NextResponse.json({ error: 'Comment does not belong to this post' }, { status: 400 });
    }

    if (comment.status !== 'published') {
      return NextResponse.json({ error: 'Comment not available' }, { status: 404 });
    }

    // 현재 star 상태 확인
    const [starRows] = await conn.execute<any[]>(
      'SELECT comment_id FROM comment_stars WHERE comment_id = ? AND viewer_id = ?',
      [commentId, viewerId]
    );

    const isCurrentlyStarred = starRows.length > 0;

    if (isCurrentlyStarred) {
      // Unstar: DELETE + decrement
      await conn.execute(
        'DELETE FROM comment_stars WHERE comment_id = ? AND viewer_id = ?',
        [commentId, viewerId]
      );

      await conn.execute(
        'UPDATE post_comments SET star_count = GREATEST(0, star_count - 1) WHERE id = ?',
        [commentId]
      );
    } else {
      // Star: INSERT + increment
      await conn.execute(
        'INSERT INTO comment_stars (comment_id, viewer_id) VALUES (?, ?)',
        [commentId, viewerId]
      );

      await conn.execute(
        'UPDATE post_comments SET star_count = star_count + 1 WHERE id = ?',
        [commentId]
      );
    }

    // 최신 star_count 조회
    const [updatedRows] = await conn.execute<any[]>(
      'SELECT star_count FROM post_comments WHERE id = ?',
      [commentId]
    );

    return NextResponse.json({
      starred: !isCurrentlyStarred,
      star_count: updatedRows[0].star_count ?? 0,
    });
  } catch (err) {
    console.error('POST /api/posts/[id]/comments/[commentId]/star error:', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await conn.end();
  }
}
