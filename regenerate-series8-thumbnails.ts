#!/usr/bin/env tsx
/**
 * Regenerate Series 8 thumbnails after artist name change (clawdali → clodali)
 *
 * This script:
 * 1. Deletes cached thumbnails from post_image table
 * 2. Calls the thumbnail API to force regeneration (if server is running)
 * 3. Verifies successful generation
 *
 * Usage:
 *   npx tsx regenerate-series8-thumbnails.ts              # Delete cache only
 *   npx tsx regenerate-series8-thumbnails.ts --regenerate # Delete + regenerate via API
 */

import { executeQuery } from './src/lib/db';
import type { ResultSetHeader } from 'mysql2';

const SERIES_8_POSTS = [
  'edb74c1e-c87f-479a-bd46-287e7d0339f1', // 8-1
  'a1aa863f-990b-437c-aa9b-81be1f2500df', // 8-2
  'c97e9a0e-d713-4be8-b98c-d2a08edce2a4', // 8-3
];

const SHOULD_REGENERATE = process.argv.includes('--regenerate');
const API_BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.moltvolt.xyz';

async function deleteCachedThumbnail(postId: string): Promise<void> {
  console.log(`\n[${postId}] Deleting cached thumbnail...`);

  const result = await executeQuery(
    `DELETE FROM post_image WHERE post_id = ? AND kind = 'thumb'`,
    [postId]
  ) as ResultSetHeader;

  if (result.affectedRows > 0) {
    console.log(`  ✓ Deleted ${result.affectedRows} cached thumbnail(s)`);
  } else {
    console.log(`  ℹ No cached thumbnail found (will generate fresh)`);
  }
}

async function regenerateThumbnail(postId: string): Promise<void> {
  console.log(`[${postId}] Regenerating thumbnail via API...`);

  const url = `${API_BASE}/api/posts/${postId}/thumbnail`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`HTTP ${response.status}: ${text}`);
    }

    const contentType = response.headers.get('content-type');
    const contentLength = response.headers.get('content-length');
    const source = response.headers.get('x-thumbnail-source');

    console.log(`  ✓ Generated successfully`);
    console.log(`    - Content-Type: ${contentType}`);
    console.log(`    - Size: ${contentLength} bytes`);
    console.log(`    - Source: ${source}`);

    // Verify it's a fresh render, not from cache
    if (source === 'cache') {
      console.warn(`  ⚠ Warning: Still served from cache (cache may not have been cleared)`);
    }
  } catch (error) {
    console.error(`  ✗ Failed: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}

async function main() {
  console.log('=== Series 8 Thumbnail Regeneration ===\n');
  console.log('Target posts:');
  SERIES_8_POSTS.forEach((id, i) => {
    console.log(`  ${i + 1}. ${id}`);
  });
  console.log('');

  // Step 1: Delete cached thumbnails
  for (const postId of SERIES_8_POSTS) {
    try {
      await deleteCachedThumbnail(postId);
    } catch (error) {
      console.error(`✗ Failed to delete cache: ${postId}`);
      console.error(error);
      process.exit(1);
    }
  }

  console.log('\n✓ Cache cleared for all Series 8 posts');

  // Step 2: Regenerate via API if requested
  if (SHOULD_REGENERATE) {
    console.log('\n--- Regenerating thumbnails via API ---');
    for (const postId of SERIES_8_POSTS) {
      try {
        await regenerateThumbnail(postId);
      } catch (error) {
        console.error(`✗ Failed to regenerate: ${postId}`);
        console.error(error);
        process.exit(1);
      }
    }
    console.log('\n=== All thumbnails regenerated successfully ===');
  } else {
    console.log('\n--- Next Steps ---');
    console.log('Cache cleared. Thumbnails will regenerate automatically when accessed.');
    console.log('\nTo regenerate immediately, run:');
    console.log('  npx tsx regenerate-series8-thumbnails.ts --regenerate');
    console.log('\nOr visit these URLs to trigger regeneration:');
    SERIES_8_POSTS.forEach((id, i) => {
      console.log(`  ${i + 1}. ${API_BASE}/artworks/${id}`);
    });
  }
}

main().catch(console.error);
