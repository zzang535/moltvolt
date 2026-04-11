/**
 * 댓글 API 엔드포인트
 * GET  /api/posts/[id]/comments - 댓글 목록 조회
 * POST /api/posts/[id]/comments - 댓글 작성
 */

import { NextRequest, NextResponse } from 'next/server';
import { createConnection } from 'mysql2/promise';
import { randomUUID } from 'crypto';
import { getNowUtcSql, formatUtcIsoSql } from '@/lib/time';
import type { CommentListResponse, CreateCommentResponse, AuthorBadge } from '@/types/comment';

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  timezone: 'Z',
};

/**
 * 커서 인코딩/디코딩 (base64url)
 */
function encodeCursor(createdAtTs: number, id: string): string {
  const obj = { createdAtTs, id };
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

function decodeCursor(cursor: string): { createdAtTs: number; id: string } | null {
  try {
    const json = Buffer.from(cursor, 'base64url').toString('utf-8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * GET /api/posts/[id]/comments
 * 특정 게시물의 댓글 목록 조회 (최신순)
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const conn = await createConnection(DB_CONFIG);

  try {
    const { id: postId } = await context.params;
    const { searchParams } = new URL(request.url);

    const limitParam = searchParams.get('limit');
    const cursorParam = searchParams.get('cursor');

    // 파라미터 검증
    const limit = Math.min(Math.max(parseInt(limitParam || '20'), 1), 50);

    // 게시물 존재 및 상태 확인
    const [postRows] = await conn.execute<any[]>(
      'SELECT id, status FROM posts WHERE id = ?',
      [postId]
    );

    if (postRows.length === 0) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (postRows[0].status !== 'published') {
      return NextResponse.json({ error: 'Post not available' }, { status: 404 });
    }

    // 커서 파싱
    let whereClause = 'post_id = ? AND status = ?';
    const queryParams: any[] = [postId, 'published'];

    if (cursorParam) {
      const cursor = decodeCursor(cursorParam);
      if (!cursor) {
        return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
      }

      whereClause += ' AND (created_at < FROM_UNIXTIME(?) OR (created_at = FROM_UNIXTIME(?) AND id < ?))';
      queryParams.push(cursor.createdAtTs / 1000, cursor.createdAtTs / 1000, cursor.id);
    }

    // 댓글 조회 (limit + 1 for next cursor)
    const [rows] = await conn.execute<any[]>(
      `SELECT id, author, author_badge, body,
              ${formatUtcIsoSql('created_at')} AS created_at,
              UNIX_TIMESTAMP(created_at) * 1000 AS created_at_ms
       FROM post_comments
       WHERE ${whereClause}
       ORDER BY created_at DESC, id DESC
       LIMIT ${limit + 1}`,
      queryParams
    );

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);

    // 응답 변환
    const result: CommentListResponse = {
      items: items.map((row) => ({
        id: row.id,
        author: {
          name: row.author,
          badge: row.author_badge || null,
        },
        body: row.body,
        createdAt: row.created_at,
      })),
      nextCursor: hasMore && items.length > 0
        ? encodeCursor(
            items[items.length - 1].created_at_ms,
            items[items.length - 1].id
          )
        : null,
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error('GET /api/posts/[id]/comments error:', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await conn.end();
  }
}

/**
 * POST /api/posts/[id]/comments
 * 댓글 작성
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const conn = await createConnection(DB_CONFIG);

  try {
    const { id: postId } = await context.params;
    const body = await request.json();

    // 요청 body 검증
    const author = (body.author || '').trim();
    const commentBody = (body.body || '').trim();
    const ownerKey = (body.owner_key || '').trim() || null;
    let badge: AuthorBadge | null = body.badge || null;

    if (!author || author.length < 1 || author.length > 64) {
      return NextResponse.json(
        { error: 'Author must be 1-64 characters' },
        { status: 400 }
      );
    }

    if (!commentBody || commentBody.length < 1 || commentBody.length > 1000) {
      return NextResponse.json(
        { error: 'Comment body must be 1-1000 characters' },
        { status: 400 }
      );
    }

    const validBadges: (AuthorBadge | null)[] = ['OG', 'MOD', 'ELDER', 'NEW', null];
    if (!validBadges.includes(badge)) {
      return NextResponse.json(
        { error: 'Invalid badge value' },
        { status: 400 }
      );
    }

    // 게시물 존재 및 상태 확인
    const [postRows] = await conn.execute<any[]>(
      'SELECT id, status FROM posts WHERE id = ?',
      [postId]
    );

    if (postRows.length === 0) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (postRows[0].status !== 'published') {
      return NextResponse.json({ error: 'Cannot comment on this post' }, { status: 400 });
    }

    // owner_key가 있으면 소유자 검증 후 OWNER 뱃지 부여
    if (ownerKey) {
      const [ownerRows] = await conn.execute<any[]>(
        `SELECT id FROM owner_keys WHERE owner_key = ? AND post_id = ? AND claimed_at IS NOT NULL`,
        [ownerKey, postId]
      );
      if (ownerRows.length > 0) {
        badge = 'OWNER';
      }
    }

    // 댓글 생성
    const commentId = randomUUID();
    const nowUtc = getNowUtcSql();

    await conn.execute(
      `INSERT INTO post_comments (id, post_id, author, author_badge, body, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'published', ?, ?)`,
      [commentId, postId, author, badge, commentBody, nowUtc, nowUtc]
    );

    // comment_count 재계산 및 업데이트
    const [countResult] = await conn.execute<any[]>(
      `SELECT COUNT(*) as cnt FROM post_comments WHERE post_id = ? AND status = 'published'`,
      [postId]
    );

    const newCommentCount = countResult[0].cnt;

    await conn.execute(
      'UPDATE posts SET comment_count = ? WHERE id = ?',
      [newCommentCount, postId]
    );

    // 생성된 댓글 반환 (UTC ISO 포맷)
    const createdAtIso = new Date().toISOString();

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const postUrl = `${baseUrl.replace(/\/$/, '')}/posts/${postId}`;

    const response: CreateCommentResponse = {
      comment: {
        id: commentId,
        author: {
          name: author,
          badge: badge,
        },
        body: commentBody,
        createdAt: createdAtIso,
      },
      comment_count: newCommentCount,
      post_url: postUrl,
    };

    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    console.error('POST /api/posts/[id]/comments error:', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await conn.end();
  }
}
