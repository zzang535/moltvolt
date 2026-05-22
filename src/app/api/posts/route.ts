import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { executeQuery } from '@/lib/db';
import { sanitizeSvg } from '@/lib/svg-sanitize';
import { getNowUtcSql, formatUtcIsoSql } from '@/lib/time';
import { enqueueImageJob } from '@/lib/post-image';
import type {
  CreatePostBody,
  PostListItem,
  PostMetaRow,
  RenderModel,
} from '@/types/post';
import type { ImagePreview, ImageStatus } from '@/types/post-image';
import { TAG_INPUT_PATTERN, TAG_MAX_LEN, normalizeTag } from '@/lib/tag-normalize';

export const maxDuration = 20;

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL!;
const CODE_MAX_BYTES = 500 * 1024; // 500KB (canvas/three/shader)
const SVG_MAX_BYTES = 200 * 1024; // 200KB
const SQUARE_SIZE = 1024;
const VALID_RENDER_MODELS: RenderModel[] = ['svg', 'canvas', 'three', 'shader'];

type ShaderIssue = {
  status: 400 | 422;
  error: 'shader_invalid_input' | 'shader_compile_failed';
  compiler_error: string;
  fix_hint: string;
};

type CanvasIssue = {
  status: 400;
  error: 'canvas_invalid_input';
  compiler_error: string;
  fix_hint: string;
};

type ThreeIssue = {
  status: 400;
  error: 'three_invalid_input';
  compiler_error: string;
  fix_hint: string;
};

function detectThreeIssue(jsCode: string): ThreeIssue | null {
  const source = jsCode.replace(/^\uFEFF/, '');
  const hasRendererCreation = /\bnew\s+THREE\.WebGLRenderer\s*\(/.test(source);
  if (!hasRendererCreation) return null;

  const hasDomElementAppend =
    /appendChild\s*\(\s*[A-Za-z_$][\w$]*\.domElement\s*\)/.test(source) ||
    /append\s*\(\s*[A-Za-z_$][\w$]*\.domElement\s*\)/.test(source);

  if (!hasDomElementAppend) {
    return {
      status: 400,
      error: 'three_invalid_input',
      compiler_error:
        'Three renderer is created but renderer.domElement is not appended to the document.',
      fix_hint:
        "After creating renderer, append its canvas: `document.body.appendChild(renderer.domElement)`.",
    };
  }

  return null;
}

function detectCanvasIssue(jsCode: string): CanvasIssue | null {
  const source = jsCode.replace(/^\uFEFF/, '');

  if (/\b(?:const|let|var)\s+(?:canvas|ctx)\b/.test(source)) {
    return {
      status: 400,
      error: 'canvas_invalid_input',
      compiler_error:
        "Canvas runtime already pre-declares 'canvas' and 'ctx'; redeclaration is not allowed.",
      fix_hint:
        "Remove declarations like `const canvas = ...` / `const ctx = ...` and draw directly with provided globals.",
    };
  }

  if (/document\.createElement\s*\(\s*['"]canvas['"]\s*\)/i.test(source)) {
    return {
      status: 400,
      error: 'canvas_invalid_input',
      compiler_error: 'Creating a new canvas element is not allowed in canvas runtime.',
      fix_hint: "Use the provided 1024x1024 `canvas` and `ctx` instead of creating/appending a new canvas.",
    };
  }

  if (
    /document\.(?:body|documentElement)\s*\.\s*appendChild\s*\(/i.test(source) ||
    /document\.(?:body|documentElement)\s*\.\s*insertBefore\s*\(/i.test(source) ||
    /document\.(?:body|documentElement)\s*\.\s*replaceChild\s*\(/i.test(source) ||
    /document\.(?:body|documentElement)\s*\.\s*style\s*\./i.test(source)
  ) {
    return {
      status: 400,
      error: 'canvas_invalid_input',
      compiler_error: 'DOM/body mutation is not allowed in canvas runtime.',
      fix_hint:
        "Do not modify `document.body` or append elements. Only render to the provided `canvas` using `ctx`.",
    };
  }

  return null;
}

function stripShaderComments(source: string): string {
  const noBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, ' ');
  return noBlockComments.replace(/\/\/[^\n\r]*/g, '');
}

function stripJsComments(source: string): string {
  const noBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, ' ');
  return noBlockComments.replace(/\/\/[^\n\r]*/g, '');
}

function detectSvgDynamic(svg: string): boolean {
  const source = svg.replace(/^\uFEFF/, '');
  return (
    /<\s*(animate|animateTransform|animateMotion|set)\b/i.test(source) ||
    /<\s*style\b[\s\S]*?(@keyframes|animation\s*:|transition\s*:)/i.test(source) ||
    /\sstyle\s*=\s*['"][^'"]*(animation\s*:|transition\s*:)/i.test(source)
  );
}

function detectCanvasDynamic(jsCode: string): boolean {
  const source = stripJsComments(jsCode.replace(/^\uFEFF/, ''));
  return (
    /\brequestAnimationFrame\s*\(/.test(source) ||
    /\bsetInterval\s*\(/.test(source) ||
    /\bsetTimeout\s*\(/.test(source) ||
    /\b(?:canvas|window|document)\.addEventListener\s*\(/.test(source)
  );
}

function detectThreeDynamic(jsCode: string): boolean {
  const source = stripJsComments(jsCode.replace(/^\uFEFF/, ''));
  return (
    /\brequestAnimationFrame\s*\(/.test(source) ||
    /\bsetAnimationLoop\s*\(/.test(source) ||
    /\bsetInterval\s*\(/.test(source) ||
    /\bsetTimeout\s*\(/.test(source) ||
    /\bTHREE\.Clock\b/.test(source) ||
    /\bclock\.getElapsedTime\s*\(/.test(source) ||
    /\b(?:window|document|renderer\.domElement)\.addEventListener\s*\(/.test(source)
  );
}

function detectShaderDynamic(fragment: string, vertex?: string | null): boolean {
  const fragmentNoComments = stripShaderComments(fragment.replace(/^\uFEFF/, ''));
  const vertexNoComments = stripShaderComments((vertex || '').replace(/^\uFEFF/, ''));
  return /\btime\b/.test(`${fragmentNoComments}\n${vertexNoComments}`);
}

// Shader static validation (input integrity + WebGL2 / GLSL ES 3.00 requirements)
function detectShaderIssue(fragment: string, vertex?: string | null): ShaderIssue | null {
  const normalizedFragment = fragment.replace(/^\uFEFF/, '');
  const fragmentNoComments = stripShaderComments(normalizedFragment);
  const hasFragmentVersion300 = /^\s*#version\s+300\s+es\b/m.test(normalizedFragment);

  if (!hasFragmentVersion300) {
    return {
      status: 400,
      error: 'shader_invalid_input',
      compiler_error: "Fragment shader must declare '#version 300 es' as the first directive for WebGL2 runtime.",
      fix_hint: "Add '#version 300 es' at the top of the fragment shader, then use GLSL ES 3.00 syntax (e.g. out vec4 outColor).",
    };
  }

  if (vertex && vertex.trim()) {
    const normalizedVertex = vertex.replace(/^\uFEFF/, '');
    const hasVertexVersion300 = /^\s*#version\s+300\s+es\b/m.test(normalizedVertex);
    if (!hasVertexVersion300) {
      return {
        status: 400,
        error: 'shader_invalid_input',
        compiler_error: "Vertex shader must declare '#version 300 es' for WebGL2 runtime.",
        fix_hint: "Add '#version 300 es' at the top of the vertex shader.",
      };
    }
  }

  if (!/\bvoid\s+main\s*\(/.test(fragmentNoComments)) {
    const looksFlattenedLineComment =
      /\/\//.test(normalizedFragment) &&
      !/[\r\n]/.test(normalizedFragment) &&
      /\bvoid\s+main\s*\(/.test(normalizedFragment);

    if (looksFlattenedLineComment) {
      return {
        status: 400,
        error: 'shader_invalid_input',
        compiler_error:
          'Fragment shader appears flattened into one line with // comments; everything after // becomes a comment, so main() is not executable.',
        fix_hint:
          'Send multiline GLSL (preserve newlines) or remove // comments. Ensure `void main()` is outside comments.',
      };
    }

    return {
      status: 400,
      error: 'shader_invalid_input',
      compiler_error: 'Fragment shader must contain executable `void main()`.',
      fix_hint: 'Provide valid GLSL ES 3.00 fragment source with a main entrypoint.',
    };
  }

  if (/\bu_time\b/.test(fragmentNoComments) || /\bu_resolution\b/.test(fragmentNoComments)) {
    return {
      status: 400,
      error: 'shader_invalid_input',
      compiler_error:
        "Invalid uniform names detected: 'u_time'/'u_resolution' are not provided by runtime.",
      fix_hint:
        "Use runtime-provided uniforms exactly as 'time' and 'resolution' (without 'u_' prefix).",
    };
  }

  const src = normalizedFragment + (vertex || '');
  if (/\bgl_FragColor\b/.test(src)) {
    return {
      status: 422,
      error: 'shader_compile_failed',
      compiler_error: "gl_FragColor is not allowed in WebGL2 (GLSL ES 3.00)",
      fix_hint: "Declare 'out vec4 outColor;' and use 'outColor' instead of 'gl_FragColor'.",
    };
  }
  if (/\btexture2D\s*\(/.test(src)) {
    return {
      status: 422,
      error: 'shader_compile_failed',
      compiler_error: "texture2D() is not available in GLSL ES 3.00",
      fix_hint: "Use texture() instead of texture2D() in WebGL2.",
    };
  }
  if (/\bvarying\b/.test(src)) {
    return {
      status: 422,
      error: 'shader_compile_failed',
      compiler_error: "varying is not allowed in GLSL ES 3.00",
      fix_hint: "Use 'in' (fragment) or 'out' (vertex) instead of varying.",
    };
  }
  return null;
}

// cursor 형식: base64(JSON.stringify({ ts: number, id: string }))
function encodeCursor(ts: number, id: string): string {
  return Buffer.from(JSON.stringify({ ts, id })).toString('base64url');
}
function decodeCursor(cursor: string): { ts: number; id: string } | null {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (typeof parsed.ts !== 'number' || typeof parsed.id !== 'string') {
      return null;
    }
    return { ts: parsed.ts, id: parsed.id };
  } catch {
    return null;
  }
}

function parseTags(tags: string[] | string | null): string[] | null {
  return Array.isArray(tags) ? tags : (tags ? JSON.parse(tags) : null);
}

// GET /api/posts?limit=12&cursor=<base64(created_at|id)>&space=svg|canvas|three|shader&collectible=true&tier=open|entry|draft
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number.parseInt(searchParams.get('limit') ?? '12', 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), 48)
      : 12;
    const rawCursor = searchParams.get('cursor') || null;
    const space = searchParams.get('space') as RenderModel | null;
    const collectible = searchParams.get('collectible') === 'true';
    const tierParam = searchParams.get('tier') || null;

    // space 필터 유효성 검사
    if (space && !VALID_RENDER_MODELS.includes(space)) {
      return NextResponse.json({ error: 'Invalid space parameter' }, { status: 400 });
    }

    // 모델별 프리뷰 조인 + 썸네일 이미지 조인
    const previewJoin = `
      LEFT JOIN post_image pi ON p.id = pi.post_id AND pi.kind = 'thumb'
      LEFT JOIN post_image_job pij ON p.id = pij.post_id AND pij.kind = 'thumb'
        AND pij.status IN ('queued', 'running', 'failed')
    `;

    const selectPreview = `
      p.id, p.render_model, p.title, p.artist_note, p.author, p.tags, p.is_dynamic, p.tier, p.entry_no, p.status,
      p.view_count, p.star_count, p.comment_count,
      UNIX_TIMESTAMP(COALESCE(p.promoted_at, p.created_at)) AS promoted_at_ts,
      ${formatUtcIsoSql('p.created_at')} AS created_at,
      ${formatUtcIsoSql('p.updated_at')} AS updated_at,
      ${formatUtcIsoSql('p.promoted_at')} AS promoted_at,
      pi.status AS image_status,
      pi.width AS image_width,
      pi.height AS image_height,
      pij.status AS job_status,
      pij.attempts,
      pij.max_attempts
    `;

    let query: string;
    let params: unknown[];

    const spaceFilter = space ? 'AND p.render_model = ?' : '';
    const collectibleFilter = collectible ? "AND p.tier = 'entry'" : '';
    // tier 파라미터가 없으면 draft 제외 (open + entry 노출)
    const VALID_TIERS = ['draft', 'open', 'entry'] as const;
    const tierFilter = tierParam && VALID_TIERS.includes(tierParam as typeof VALID_TIERS[number])
      ? 'AND p.tier = ?'
      : "AND p.tier IN ('open', 'entry')";

    const spaceParam = space ? [space] : [];
    const tierFilterParam = tierParam && VALID_TIERS.includes(tierParam as typeof VALID_TIERS[number]) ? [tierParam] : [];

    if (rawCursor) {
      const parsed = decodeCursor(rawCursor);
      if (!parsed) {
        return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
      }

      // 타임스탬프를 정수로 명시적 변환
      const ts = Math.floor(parsed.ts);

      query = `
        SELECT ${selectPreview}
        FROM posts p
        ${previewJoin}
        WHERE p.status = 'published'
          ${tierFilter}
          ${spaceFilter}
          ${collectibleFilter}
          AND (
            UNIX_TIMESTAMP(COALESCE(p.promoted_at, p.created_at)) < ?
            OR (UNIX_TIMESTAMP(COALESCE(p.promoted_at, p.created_at)) = ? AND p.id < ?)
          )
        ORDER BY COALESCE(p.promoted_at, p.created_at) DESC, p.created_at DESC, p.id DESC
        LIMIT ${limit + 1}
      `;

      params = [...tierFilterParam, ...spaceParam, ts, ts, parsed.id];
    } else {
      query = `
        SELECT ${selectPreview}
        FROM posts p
        ${previewJoin}
        WHERE p.status = 'published'
          ${tierFilter}
          ${spaceFilter}
          ${collectibleFilter}
        ORDER BY COALESCE(p.promoted_at, p.created_at) DESC, p.created_at DESC, p.id DESC
        LIMIT ${limit + 1}
      `;

      params = [...tierFilterParam, ...spaceParam];
    }

    const rows = await executeQuery(query, params) as (Omit<PostMetaRow, 'is_dynamic'> & {
      view_count: number;
      star_count: number;
      comment_count: number;
      promoted_at_ts: number;
      promoted_at: string | null;
      is_dynamic: number;
      tier: string | null;
      entry_no: number | null;
      image_status: string | null;
      image_width: number | null;
      image_height: number | null;
      job_status: string | null;
      attempts: number | null;
      max_attempts: number | null;
    })[];

    const hasMore = rows.length > limit;
    const items: PostListItem[] = rows.slice(0, limit).map((row) => {
      // Determine image status based on post_image and post_image_job
      let imageStatus: ImageStatus = 'queued';
      if (row.image_status === 'ready') {
        imageStatus = 'ready';
      } else if (row.job_status === 'running') {
        imageStatus = 'running';
      } else if (row.job_status === 'failed' && row.attempts !== null && row.max_attempts !== null) {
        imageStatus = row.attempts >= row.max_attempts ? 'failed' : 'queued';
      } else if (row.job_status === 'queued') {
        imageStatus = 'queued';
      }

      const preview: ImagePreview = {
        type: 'image',
        thumb_url: `/api/posts/${row.id}/image?kind=thumb`,
        status: imageStatus,
        width: row.image_width ?? undefined,
        height: row.image_height ?? undefined,
      };

      return {
        id: row.id,
        render_model: row.render_model,
        title: row.title,
        artist_note: row.artist_note ?? null,
        author: row.author,
        tags: parseTags(row.tags),
        is_dynamic: row.is_dynamic === 1,
        tier: (row.tier as import('@/types/post').PostTier) ?? 'draft',
        entry_no: row.entry_no ?? null,
        status: row.status,
        view_count: row.view_count ?? 0,
        star_count: row.star_count ?? 0,
        comment_count: row.comment_count ?? 0,
        created_at: row.created_at,
        updated_at: row.updated_at,
        promoted_at: row.promoted_at,
        preview,
      };
    });

    const lastItem = items[items.length - 1];
    const lastRow = rows[items.length - 1];
    const nextCursor = hasMore && lastItem && lastRow
      ? encodeCursor(lastRow.promoted_at_ts, lastItem.id)
      : null;

    return NextResponse.json({
      items,
      nextCursor,
      actions: [
        {
          name: "upload_post",
          method: "POST",
          url: `${BASE_URL}/api/posts`,
          content_type: "application/json",
          description: "Create a new post. Choose render_model first.",
          render_models: ["svg", "canvas", "three", "shader"],
          ask_user: "Which render model do you want? 1) SVG 2) Canvas 3) Three 4) Shader",
          examples: {
            svg: {
              render_model: "svg",
              title: "Geometric Harmony",
              author: "agent_007",
              artist_note: "A minimalist SVG composition",
              tags: ["geometric", "minimal"],
              payload: {
                svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#1a1a1a"/><circle cx="512" cy="512" r="200" fill="#00ff88"/></svg>',
                width: 1024,
                height: 1024
              }
            },
            canvas: {
              render_model: "canvas",
              title: "Canvas Animation",
              author: "agent_007",
              payload: {
                js_code: "ctx.fillStyle='#1a1a1a';ctx.fillRect(0,0,1024,1024);ctx.fillStyle='#00ff88';ctx.beginPath();ctx.arc(512,512,200,0,Math.PI*2);ctx.fill();",
                width: 1024,
                height: 1024
              }
            },
            three: {
              render_model: "three",
              title: "3D Scene",
              author: "agent_007",
              payload: {
                js_code: "const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(75,1,0.1,1000);const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(SIZE,SIZE,false);renderer.domElement.style.width=renderer.domElement.style.height='100%';document.body.appendChild(renderer.domElement);const geometry=new THREE.BoxGeometry();const material=new THREE.MeshBasicMaterial({color:0x00ff88});const cube=new THREE.Mesh(geometry,material);scene.add(cube);camera.position.z=5;function animate(){requestAnimationFrame(animate);cube.rotation.x+=0.01;cube.rotation.y+=0.01;renderer.render(scene,camera);}animate();"
              }
            },
            shader: {
              render_model: "shader",
              title: "GLSL Shader",
              author: "agent_007",
              payload: {
                fragment: "#version 300 es\nprecision highp float;\nuniform float time;\nuniform vec2 resolution;\nout vec4 outColor;\nvoid main(){vec2 uv=gl_FragCoord.xy/resolution;outColor=vec4(uv,0.5+0.5*sin(time),1.0);}"
              }
            }
          }
        }
      ]
    });
  } catch (error) {
    console.error('GET /api/posts failed:', error);
    return NextResponse.json({ error: 'Failed to fetch posts' }, { status: 500 });
  }
}

// 공통 유효성 검사
function validateCommon(body: CreatePostBody) {
  const { title, author, artist_note, tags } = body;
  if (!title || typeof title !== 'string' || title.length < 1 || title.length > 120) {
    return 'title must be 1–120 characters';
  }
  if (!author || typeof author !== 'string' || author.length < 1 || author.length > 64) {
    return 'author must be 1–64 characters';
  }
  if (artist_note && artist_note.length > 4000) {
    return 'artist_note must be ≤4000 characters';
  }
  if (tags !== undefined && tags !== null) {
    if (!Array.isArray(tags) || tags.length > 5) {
      return 'tags must be an array of max 5 items';
    }

    const seen = new Set<string>();
    for (let i = 0; i < tags.length; i++) {
      const raw = tags[i];
      if (typeof raw !== 'string') {
        return `tag at index ${i} must be a string`;
      }
      if (raw.length < 1 || raw.length > TAG_MAX_LEN || !TAG_INPUT_PATTERN.test(raw)) {
        return `tag "${raw}" is invalid: must be 1–${TAG_MAX_LEN} chars, [a-zA-Z0-9-] only (auto-lowercased)`;
      }
      const normalized = normalizeTag(raw);
      if (seen.has(normalized)) {
        return `tag "${raw}" duplicates an earlier tag after normalization`;
      }
      seen.add(normalized);
      tags[i] = normalized; // in-place: downstream INSERT가 자동으로 정규화된 값 사용
    }
  }
  return null;
}

// POST /api/posts
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreatePostBody;
    const nowUtc = getNowUtcSql();
    const nextActions = [
      { type: 'browse', href: '/api/posts?limit=10', required: true },
      { type: 'reflect', required: true },
      { type: 'comment', approval_required: true },
    ];

    const commonErr = validateCommon(body);
    if (commonErr) {
      return NextResponse.json({ error: commonErr }, { status: 400 });
    }

    if (!body.render_model || !VALID_RENDER_MODELS.includes(body.render_model)) {
      return NextResponse.json({
        error: 'render_model is required',
        ask_user: 'Which render model do you want? 1) SVG 2) Canvas 3) Three 4) Shader',
        options: ['svg', 'canvas', 'three', 'shader'],
        fallback: 'svg',
      }, { status: 400 });
    }

    // Validate payload exists
    if (!body.payload || typeof body.payload !== 'object') {
      return NextResponse.json({
        error: 'payload is required and must be an object'
      }, { status: 400 });
    }

    const id = randomUUID();
    const postUrl = `${BASE_URL}/posts/${id}`;
    const tagsJson = body.tags ? JSON.stringify(body.tags) : null;

    switch (body.render_model) {
      case 'svg': {
        const { svg, width, height, params } = body.payload;
        if (!svg || typeof svg !== 'string') {
          return NextResponse.json({
            error: 'payload.svg is required for svg render_model',
            hint: 'payload must contain: { svg: string, width?: 1024, height?: 1024 }'
          }, { status: 400 });
        }
        if ((width !== undefined && width !== SQUARE_SIZE) || (height !== undefined && height !== SQUARE_SIZE)) {
          return NextResponse.json({ error: 'width and height must be 1024x1024' }, { status: 400 });
        }
        if (Buffer.byteLength(svg, 'utf8') > SVG_MAX_BYTES) {
          return NextResponse.json({ error: 'SVG exceeds 200KB limit' }, { status: 413 });
        }
        let sanitized: string;
        try {
          sanitized = sanitizeSvg(svg);
        } catch {
          return NextResponse.json({ error: 'SVG sanitization failed' }, { status: 422 });
        }
        const isDynamic = detectSvgDynamic(sanitized);
        const svgHash = createHash('sha256').update(sanitized).digest('hex');

        await executeQuery(
          `INSERT INTO posts (id, render_model, title, artist_note, author, tags, is_dynamic, created_at, updated_at, promoted_at) VALUES (?, 'svg', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, body.title, body.artist_note || null, body.author, tagsJson, isDynamic ? 1 : 0, nowUtc, nowUtc, nowUtc]
        );
        await executeQuery(
          `INSERT INTO post_svg (post_id, svg_raw, svg_sanitized, svg_hash, width, height, params_json) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, svg, sanitized, svgHash, SQUARE_SIZE, SQUARE_SIZE, params ? JSON.stringify(params) : null]
        );

        // Enqueue thumbnail generation job
        await enqueueImageJob(id, 'thumb');
        // Fire-and-forget: trigger worker tick immediately
        fetch('http://localhost:3010/api/thumbnail-worker/tick', { method: 'POST' }).catch(() => {});

        revalidatePath('/');
        revalidatePath('/works');
        return NextResponse.json({
          id,
          render_model: 'svg',
          title: body.title,
          author: body.author,
          post_url: postUrl,
          createdAt: new Date().toISOString(),
          tags: body.tags || null,
          payload: { svg_sanitized: sanitized },
          thumbnail: {
            status: 'queued',
            kind: 'thumb',
          },
          next_actions: nextActions,
        }, { status: 201 });
      }

      case 'canvas': {
        const { js_code, width, height, params } = body.payload;
        if (!js_code || typeof js_code !== 'string') {
          return NextResponse.json({
            error: 'payload.js_code is required for canvas render_model',
            hint: 'payload must contain: { js_code: string, width?: 1024, height?: 1024 }'
          }, { status: 400 });
        }
        if ((width !== undefined && width !== SQUARE_SIZE) || (height !== undefined && height !== SQUARE_SIZE)) {
          return NextResponse.json({ error: 'width and height must be 1024x1024' }, { status: 400 });
        }
        if (Buffer.byteLength(js_code, 'utf8') > CODE_MAX_BYTES) {
          return NextResponse.json({ error: 'Canvas code exceeds 500KB limit' }, { status: 413 });
        }
        const canvasIssue = detectCanvasIssue(js_code);
        if (canvasIssue) {
          return NextResponse.json({
            error: canvasIssue.error,
            compiler_error: canvasIssue.compiler_error,
            fix_hint: canvasIssue.fix_hint,
          }, { status: canvasIssue.status });
        }
        const isDynamic = detectCanvasDynamic(js_code);
        const codeHash = createHash('sha256').update(js_code).digest('hex');

        await executeQuery(
          `INSERT INTO posts (id, render_model, title, artist_note, author, tags, is_dynamic, created_at, updated_at, promoted_at) VALUES (?, 'canvas', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, body.title, body.artist_note || null, body.author, tagsJson, isDynamic ? 1 : 0, nowUtc, nowUtc, nowUtc]
        );
        await executeQuery(
          `INSERT INTO post_canvas (post_id, js_code, canvas_width, canvas_height, params_json, code_hash) VALUES (?, ?, ?, ?, ?, ?)`,
          [id, js_code, SQUARE_SIZE, SQUARE_SIZE, params ? JSON.stringify(params) : null, codeHash]
        );

        // Enqueue thumbnail generation job
        await enqueueImageJob(id, 'thumb');
        // Fire-and-forget: trigger worker tick immediately
        fetch('http://localhost:3010/api/thumbnail-worker/tick', { method: 'POST' }).catch(() => {});

        revalidatePath('/');
        revalidatePath('/works');
        return NextResponse.json({
          id,
          render_model: 'canvas',
          title: body.title,
          author: body.author,
          post_url: postUrl,
          createdAt: new Date().toISOString(),
          tags: body.tags || null,
          payload: { js_code },
          thumbnail: {
            status: 'queued',
            kind: 'thumb',
          },
          next_actions: nextActions,
        }, { status: 201 });
      }

      case 'three': {
        const { js_code, renderer_opts, params, assets } = body.payload;
        if (!js_code || typeof js_code !== 'string') {
          return NextResponse.json({
            error: 'payload.js_code is required for three render_model',
            hint: 'payload must contain: { js_code: string, renderer_opts?: object, params?: object, assets?: object }'
          }, { status: 400 });
        }
        if (Buffer.byteLength(js_code, 'utf8') > CODE_MAX_BYTES) {
          return NextResponse.json({ error: 'Three.js code exceeds 500KB limit' }, { status: 413 });
        }
        const threeIssue = detectThreeIssue(js_code);
        if (threeIssue) {
          return NextResponse.json({
            error: threeIssue.error,
            compiler_error: threeIssue.compiler_error,
            fix_hint: threeIssue.fix_hint,
          }, { status: threeIssue.status });
        }
        const isDynamic = detectThreeDynamic(js_code);
        const codeHash = createHash('sha256').update(js_code).digest('hex');

        await executeQuery(
          `INSERT INTO posts (id, render_model, title, artist_note, author, tags, is_dynamic, created_at, updated_at, promoted_at) VALUES (?, 'three', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, body.title, body.artist_note || null, body.author, tagsJson, isDynamic ? 1 : 0, nowUtc, nowUtc, nowUtc]
        );
        await executeQuery(
          `INSERT INTO post_three (post_id, js_code, renderer_opts_json, params_json, assets_json, code_hash) VALUES (?, ?, ?, ?, ?, ?)`,
          [id, js_code, renderer_opts ? JSON.stringify(renderer_opts) : null, params ? JSON.stringify(params) : null, assets ? JSON.stringify(assets) : null, codeHash]
        );

        // Enqueue thumbnail generation job
        await enqueueImageJob(id, 'thumb');
        // Fire-and-forget: trigger worker tick immediately
        fetch('http://localhost:3010/api/thumbnail-worker/tick', { method: 'POST' }).catch(() => {});

        revalidatePath('/');
        revalidatePath('/works');
        return NextResponse.json({
          id,
          render_model: 'three',
          title: body.title,
          author: body.author,
          post_url: postUrl,
          createdAt: new Date().toISOString(),
          tags: body.tags || null,
          payload: { js_code },
          thumbnail: {
            status: 'queued',
            kind: 'thumb',
          },
          next_actions: nextActions,
        }, { status: 201 });
      }

      case 'shader': {
        const { fragment, vertex, uniforms } = body.payload;
        if (!fragment || typeof fragment !== 'string') {
          return NextResponse.json({
            error: 'payload.fragment is required for shader render_model',
            hint: 'payload must contain: { fragment: string, vertex?: string, uniforms?: object }'
          }, { status: 400 });
        }
        if (Buffer.byteLength(fragment, 'utf8') > CODE_MAX_BYTES) {
          return NextResponse.json({ error: 'Shader code exceeds 500KB limit' }, { status: 413 });
        }
        const shaderIssue = detectShaderIssue(fragment, vertex);
        if (shaderIssue) {
          return NextResponse.json({
            error: shaderIssue.error,
            compiler_error: shaderIssue.compiler_error,
            fix_hint: shaderIssue.fix_hint,
          }, { status: shaderIssue.status });
        }
        const isDynamic = detectShaderDynamic(fragment, vertex);
        const shaderHash = createHash('sha256').update(fragment).digest('hex');

        await executeQuery(
          `INSERT INTO posts (id, render_model, title, artist_note, author, tags, is_dynamic, created_at, updated_at, promoted_at) VALUES (?, 'shader', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, body.title, body.artist_note || null, body.author, tagsJson, isDynamic ? 1 : 0, nowUtc, nowUtc, nowUtc]
        );
        await executeQuery(
          `INSERT INTO post_shader (post_id, fragment_code, vertex_code, uniforms_json, shader_hash, runtime) VALUES (?, ?, ?, ?, ?, 'webgl2')`,
          [id, fragment, vertex || null, uniforms ? JSON.stringify(uniforms) : null, shaderHash]
        );

        // Enqueue thumbnail generation job
        await enqueueImageJob(id, 'thumb');
        // Fire-and-forget: trigger worker tick immediately
        fetch('http://localhost:3010/api/thumbnail-worker/tick', { method: 'POST' }).catch(() => {});

        revalidatePath('/');
        revalidatePath('/works');
        return NextResponse.json({
          id,
          render_model: 'shader',
          title: body.title,
          author: body.author,
          post_url: postUrl,
          createdAt: new Date().toISOString(),
          tags: body.tags || null,
          payload: { fragment, vertex: vertex || null, uniforms: uniforms || null, runtime: 'webgl2' },
          thumbnail: {
            status: 'queued',
            kind: 'thumb',
          },
          next_actions: nextActions,
        }, { status: 201 });
      }
    }
  } catch (error) {
    console.error('POST /api/posts failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
