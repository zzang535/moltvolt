import { NextRequest, NextResponse } from 'next/server';
import {
  pickNextImageJob,
  lockImageJob,
  completeImageJob,
  failImageJob,
} from '@/lib/post-image';
import { captureThumbForPost } from '@/lib/capture';
import { getDimensions } from '@/lib/artwork-dimensions';
import { executeQuery } from '@/lib/db';

type WorkerPostRow = {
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
    try {
      return JSON.parse(value) as T;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Pick next job
    const job = await pickNextImageJob();

    if (!job) {
      return NextResponse.json({
        success: true,
        message: 'No jobs available'
      });
    }

    // 2. Lock job
    const locked = await lockImageJob(job.id);
    if (!locked) {
      return NextResponse.json({
        success: false,
        message: `Failed to lock job ${job.id}`
      }, { status: 409 });
    }

    console.log(`🔄 Processing job ${job.id} for post ${job.post_id}`);

    // 3. Fetch post data with payload
    const rows = await executeQuery(
      `SELECT p.*,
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
       WHERE p.id = ?`,
      [job.post_id]
    ) as WorkerPostRow[];

    if (!rows || rows.length === 0) {
      await failImageJob(job.id, `Post ${job.post_id} not found`);
      return NextResponse.json({
        success: false,
        message: `Post not found: ${job.post_id}`
      }, { status: 404 });
    }

    const post = rows[0];

    // 4. Build payload based on render_model
    let payload: Record<string, unknown>;
    switch (post.render_model) {
      case 'svg':
        payload = { svg_sanitized: post.svg_sanitized };
        break;
      case 'canvas':
        payload = {
          js_code: post.canvas_js_code,
          width: post.canvas_width,
          height: post.canvas_height
        };
        break;
      case 'three':
        payload = {
          js_code: post.three_js_code,
          renderer_opts: parseJsonSafe<Record<string, unknown>>(post.three_renderer_opts)
        };
        break;
      case 'shader':
        payload = {
          fragment_code: post.fragment_code,
          vertex_code: post.vertex_code,
          uniforms: parseJsonSafe<Record<string, unknown>>(post.uniforms_json)
        };
        break;
      default:
        await failImageJob(job.id, `Unknown render_model: ${post.render_model}`);
        return NextResponse.json({
          success: false,
          message: `Unknown render_model: ${post.render_model}`
        }, { status: 400 });
    }

    // 5. Capture thumbnail
    console.log(`📸 Capturing ${job.kind} for ${post.render_model} post ${job.post_id}`);

    const dim = getDimensions(post.tier);
    const scale = 768 / dim.width;
    const thumbWidth = 768;
    const thumbHeight = Math.round(dim.height * scale);

    const result = await captureThumbForPost(
      job.post_id,
      post.render_model,
      payload,
      { width: thumbWidth, height: thumbHeight, viewportWidth: dim.width, viewportHeight: dim.height, quality: 80, timeout: 15000 }
    );

    // 6. Complete job
    await completeImageJob(job.id, result);

    console.log(`✅ Job ${job.id} completed successfully`);

    return NextResponse.json({
      success: true,
      jobId: job.id,
      postId: job.post_id,
      renderModel: post.render_model,
      imageSize: result.data.length,
      sha256: result.sha256
    });

  } catch (error) {
    console.error('❌ Worker tick error:', error);

    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// GET으로 상태 확인
export async function GET() {
  return NextResponse.json({
    status: 'Thumbnail worker endpoint ready',
    usage: 'POST to process one thumbnail job'
  });
}
