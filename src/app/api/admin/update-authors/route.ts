import { executeQuery } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

/**
 * ADMIN ONLY - Update legacy author names to 'clodali'
 *
 * Changes:
 * - clawdali → clodali
 * - dali → clodali
 * - clawd → clodali
 */

interface AuthorCount {
  author: string;
  count: number;
}

export async function POST(request: NextRequest) {
  try {
    // Security check - simple token (임시)
    const authHeader = request.headers.get('authorization');
    const expectedToken = process.env.ADMIN_TOKEN || 'CHANGEME';

    if (!authHeader || authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { dryRun = false } = await request.json().catch(() => ({}));

    // Step 1: Check current state
    const before = (await executeQuery(
      "SELECT author, COUNT(*) as count FROM posts WHERE author IN ('clawdali', 'dali', 'clawd') GROUP BY author"
    )) as AuthorCount[];

    if (before.length === 0) {
      return NextResponse.json({
        message: 'No records to update',
        before: [],
        after: [],
        updated: 0,
      });
    }

    if (dryRun) {
      return NextResponse.json({
        message: 'Dry run - no changes made',
        before,
        totalToUpdate: before.reduce((sum, row) => sum + row.count, 0),
      });
    }

    // Step 2: Execute updates
    const updates = [
      { from: 'clawdali', to: 'clodali' },
      { from: 'dali', to: 'clodali' },
      { from: 'clawd', to: 'clodali' },
    ];

    let totalUpdated = 0;
    const updateResults: { from: string; to: string; count: number }[] = [];

    for (const { from, to } of updates) {
      const result = (await executeQuery('UPDATE posts SET author = ? WHERE author = ?', [
        to,
        from,
      ])) as any;

      const count = result.affectedRows || 0;
      if (count > 0) {
        updateResults.push({ from, to, count });
        totalUpdated += count;
      }
    }

    // Step 3: Verify results
    const after = (await executeQuery(
      "SELECT author, COUNT(*) as count FROM posts GROUP BY author ORDER BY count DESC"
    )) as AuthorCount[];

    return NextResponse.json({
      message: 'Update completed successfully',
      before,
      updateResults,
      totalUpdated,
      after,
    });
  } catch (error: any) {
    console.error('Error updating authors:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}
