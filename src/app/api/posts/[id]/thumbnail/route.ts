/**
 * GET /api/posts/[id]/thumbnail
 *
 * Returns a rendered PNG thumbnail of a post's artwork.
 * - Serves from DB cache if available (fast path)
 * - On cache miss: generates on-the-fly via Playwright/SVG renderer
 * - Sets Cache-Control + ETag headers for browser/CDN caching
 * - Accepts ?size=<px> to override default 1024px (max 2048)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getPostImage, enqueueImageJob, completeImageJob, lockImageJob } from '@/lib/post-image';
import { captureThumbForPost } from '@/lib/capture';
import { getDimensions } from '@/lib/artwork-dimensions';
import { executeQuery } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';
import type { SvgPayload, CanvasPayload, ThreePayload, ShaderPayload } from '@/types/post';

export const maxDuration = 30;

type PostRow = RowDataPacket & {
  tier: string | null;
  render_model: 'svg' | 'canvas' | 'three' | 'shader';
  svg_sanitized: string | null;
  canvas_js_code: string | null;
  canvas_width: number | null;
  canvas_height: number | null;
  three_js_code: string | null;
  three_renderer_opts: string | null;
  fragment_code: string | null;
  vertex_code: string | null;
  uniforms_json: string | null;
};

function parseJsonSafe<T>(value: unknown): T | undefined {
  if (value == null) return undefined;
  if (typeof value === 'object') return value as T;
  if (typeof value === 'string') {
    try { return JSON.parse(value) as T; } catch { return undefined; }
  }
  return undefined;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const sizeParam = request.nextUrl.searchParams.get('size');
  const size = Math.min(Math.max(parseInt(sizeParam || '1024', 10) || 1024, 64), 2048);

  try {
    // 1. Try cache first
    const cached = await getPostImage(id, 'thumb');
    if (cached) {
      const etag = `"${cached.sha256}"`;
      const clientEtag = request.headers.get('if-none-match');
      if (clientEtag === etag) {
        return new NextResponse(null, {
          status: 304,
          headers: {
            ETag: etag,
            'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          },
        });
      }

      const body = new Uint8Array(cached.data);

      return new NextResponse(body, {
        status: 200,
        headers: {
          'Content-Type': cached.mime,
          'Content-Length': cached.data.length.toString(),
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          ETag: etag,
          'X-Thumbnail-Source': 'cache',
        },
      });
    }

    // 2. Cache miss — fetch post and render
    const rows = await executeQuery(
      `SELECT p.render_model, p.tier,
              ps.svg_sanitized,
              pc.js_code as canvas_js_code,
              pc.canvas_width,
              pc.canvas_height,
              pt.js_code as three_js_code,
              pt.renderer_opts_json as three_renderer_opts,
              psh.fragment_code,
              psh.vertex_code,
              psh.uniforms_json
       FROM posts p
       LEFT JOIN post_svg ps ON p.id = ps.post_id
       LEFT JOIN post_canvas pc ON p.id = pc.post_id
       LEFT JOIN post_three pt ON p.id = pt.post_id
       LEFT JOIN post_shader psh ON p.id = psh.post_id
       WHERE p.id = ? AND p.status != 'deleted'
       LIMIT 1`,
      [id]
    ) as PostRow[];

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const post = rows[0];

    let payload: Record<string, unknown>;
    switch (post.render_model) {
      case 'svg':
        payload = { svg_sanitized: post.svg_sanitized };
        break;
      case 'canvas':
        payload = {
          js_code: post.canvas_js_code,
          width: post.canvas_width,
          height: post.canvas_height,
        };
        break;
      case 'three':
        payload = {
          js_code: post.three_js_code,
          renderer_opts: parseJsonSafe<Record<string, unknown>>(post.three_renderer_opts),
        };
        break;
      case 'shader':
        payload = {
          fragment_code: post.fragment_code,
          vertex_code: post.vertex_code,
          uniforms: parseJsonSafe<Record<string, unknown>>(post.uniforms_json),
          runtime: 'webgl2',
        };
        break;
      default:
        return NextResponse.json({ error: 'Unknown render model' }, { status: 400 });
    }

    // 3. Render thumbnail
    const dim = getDimensions(post.tier);
    const scale = size / dim.width;
    const thumbWidth = size;
    const thumbHeight = Math.round(dim.height * scale);

    const result = await captureThumbForPost(
      id,
      post.render_model,
      payload,
      { width: thumbWidth, height: thumbHeight, viewportWidth: dim.width, viewportHeight: dim.height, quality: 85, timeout: 20000 }
    );

    // 4. Persist to cache in background
    setImmediate(async () => {
      try {
        const enqResult = await enqueueImageJob(id, 'thumb');
        if (enqResult.enqueued && enqResult.jobId) {
          const locked = await lockImageJob(enqResult.jobId);
          if (locked) {
            await completeImageJob(enqResult.jobId, result);
          }
        }
      } catch (err) {
        console.error('[thumbnail] Background cache save failed:', err);
      }
    });

    // 5. Return image
    const etag = `"${result.sha256}"`;
    const body = new Uint8Array(result.data);

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': result.mime,
        'Content-Length': result.data.length.toString(),
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        ETag: etag,
        'X-Thumbnail-Source': 'rendered',
        'X-Render-Model': post.render_model,
      },
    });
  } catch (error) {
    console.error(`[GET /api/posts/${id}/thumbnail] Error:`, error);
    return NextResponse.json(
      { error: 'Failed to generate thumbnail', detail: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
