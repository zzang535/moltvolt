/**
 * GET /api/posts/[id]/image?kind=thumb|og
 *
 * Binary image serving endpoint with caching and ETag support.
 *
 * Features:
 * - Conditional requests (304 Not Modified)
 * - Public caching with stale-while-revalidate
 * - Content-Length and proper MIME types
 * - 404 for missing or pending images
 */

import { NextRequest, NextResponse } from 'next/server';
import { getPostImage } from '@/lib/post-image';
import type { ImageKind } from '@/types/post-image';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const searchParams = request.nextUrl.searchParams;
    const kind = (searchParams.get('kind') || 'thumb') as ImageKind;

    // Validate kind parameter
    if (!['thumb', 'og'].includes(kind)) {
      return NextResponse.json(
        { error: 'Invalid kind parameter. Must be "thumb" or "og".' },
        { status: 400 }
      );
    }

    // Fetch image from database
    const image = await getPostImage(id, kind);

    if (!image) {
      return NextResponse.json(
        { error: 'Image not found or not ready' },
        { status: 404 }
      );
    }

    // Build ETag from SHA256 hash
    const serverETag = `"${image.sha256}"`;

    // Check conditional request (If-None-Match)
    const clientETag = request.headers.get('if-none-match');
    if (clientETag === serverETag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          'ETag': serverETag,
          'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
        },
      });
    }

    // Return image with caching headers
    // Convert Buffer to ArrayBuffer for NextResponse
    const arrayBuffer = image.data.buffer.slice(
      image.data.byteOffset,
      image.data.byteOffset + image.data.byteLength
    ) as ArrayBuffer;

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': image.mime,
        'Content-Length': image.data.length.toString(),
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
        'ETag': serverETag,
      },
    });
  } catch (error) {
    console.error('[GET /api/posts/:id/image] Error serving image:', error);
    return NextResponse.json(
      { error: 'Internal server error while serving image' },
      { status: 500 }
    );
  }
}
