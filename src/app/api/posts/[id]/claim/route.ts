import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { formatUtcIsoSql } from '@/lib/time';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json() as { key?: unknown; nickname?: unknown };

    const key = body.key;
    const rawNickname = body.nickname;

    if (!key || typeof key !== 'string') {
      return NextResponse.json({ error: 'key is required' }, { status: 400 });
    }

    if (!rawNickname || typeof rawNickname !== 'string') {
      return NextResponse.json({ error: 'nickname is required' }, { status: 400 });
    }

    const nickname = rawNickname.trim();
    if (nickname.length < 1 || nickname.length > 32) {
      return NextResponse.json({ error: 'nickname must be 1–32 characters' }, { status: 400 });
    }

    // 키 존재 여부 먼저 확인 (post_id 매칭 포함)
    const existing = await executeQuery(
      `SELECT nickname, edition_no FROM owner_keys WHERE owner_key = ? AND post_id = ?`,
      [key, id]
    ) as { nickname: string | null; edition_no: number }[];

    if (!existing || existing.length === 0) {
      return NextResponse.json({ error: 'invalid_key' }, { status: 404 });
    }

    // Atomic UPDATE — claimed_at IS NULL인 경우만 업데이트 (동시 요청 방어)
    const result = await executeQuery(
      `UPDATE owner_keys
       SET nickname = ?, claimed_at = UTC_TIMESTAMP()
       WHERE owner_key = ? AND post_id = ? AND claimed_at IS NULL`,
      [nickname, key, id]
    ) as { affectedRows?: number };

    if (!result || result.affectedRows === 0) {
      // 키는 있지만 이미 claimed
      return NextResponse.json({ error: 'already_claimed' }, { status: 409 });
    }

    // 업데이트된 레코드 조회
    const claimedRows = await executeQuery(
      `SELECT ok.edition_no, p.edition_total,
              ${formatUtcIsoSql('ok.claimed_at')} AS claimed_at
       FROM owner_keys ok
       JOIN posts p ON p.id = ok.post_id
       WHERE ok.owner_key = ? AND ok.post_id = ?`,
      [key, id]
    ) as { edition_no: number; edition_total: number | null; claimed_at: string }[];

    const claimed = claimedRows[0];

    return NextResponse.json({
      edition_no: claimed.edition_no,
      edition_total: claimed.edition_total,
      claimed_at: claimed.claimed_at,
    });
  } catch (error) {
    console.error('POST /api/posts/[id]/claim failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
