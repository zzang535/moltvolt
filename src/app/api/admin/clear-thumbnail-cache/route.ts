import { executeQuery } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader } from 'mysql2';

/**
 * ADMIN ONLY - Clear thumbnail cache for specific posts
 *
 * This forces thumbnail regeneration on next access.
 *
 * POST /api/admin/clear-thumbnail-cache
 * Body: { postIds: string[] }
 */

export async function POST(request: NextRequest) {
  try {
    // Security check
    const authHeader = request.headers.get('authorization');
    const expectedToken = process.env.ADMIN_TOKEN || 'CHANGEME';

    if (!authHeader || authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const postIds = body.postIds as string[] | undefined;

    if (!postIds || !Array.isArray(postIds) || postIds.length === 0) {
      return NextResponse.json(
        { error: 'postIds array is required' },
        { status: 400 }
      );
    }

    // Delete thumbnail cache for specified posts
    const placeholders = postIds.map(() => '?').join(',');
    const query = `DELETE FROM post_image WHERE post_id IN (${placeholders}) AND kind = 'thumb'`;

    const result = await executeQuery(query, postIds) as ResultSetHeader;

    return NextResponse.json({
      message: 'Thumbnail cache cleared successfully',
      postIds,
      deletedCount: result.affectedRows,
      note: 'Thumbnails will regenerate on next access',
    });
  } catch (error: any) {
    console.error('[admin/clear-thumbnail-cache] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}
