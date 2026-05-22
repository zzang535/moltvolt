import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import type { Post, PostMetaRow } from '@/types/post';
import { createHash } from 'crypto';
import { revalidatePath } from 'next/cache';
import { getNowUtcSql, formatUtcIsoSql } from '@/lib/time';
import { enqueueImageJob } from '@/lib/post-image';
import { validateAndNormalizeTags } from '@/lib/tag-normalize';

export const maxDuration = 20;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 먼저 메타 정보와 render_model 확인
    const metaRows = await executeQuery(
      `SELECT id, render_model, title, artist_note, author, tags, status, tier, entry_no, edition_total,
              ${formatUtcIsoSql('created_at')} AS created_at,
              ${formatUtcIsoSql('updated_at')} AS updated_at,
              ${formatUtcIsoSql('promoted_at')} AS promoted_at
       FROM posts WHERE id = ? AND status != 'deleted'`,
      [id]
    ) as (PostMetaRow & { edition_total: number | null })[];

    if (!metaRows || metaRows.length === 0) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const meta = metaRows[0];
    const tags = Array.isArray(meta.tags) ? meta.tags : (meta.tags ? JSON.parse(meta.tags) : null);

    // owner key 처리
    const ownerKey = request.nextUrl.searchParams.get('key');
    let ownerInfo: {
      nickname: string | null;
      edition_no: number;
      edition_total: number | null;
      letter: string | null;
      claimed: boolean;
      claimed_at: string | null;
    } | null = null;

    if (ownerKey && ownerKey.length <= 4) {
      const ownerRows = await executeQuery(
        `SELECT nickname, edition_no, letter,
                ${formatUtcIsoSql('claimed_at')} AS claimed_at
         FROM owner_keys
         WHERE owner_key = ? AND post_id = ?`,
        [ownerKey, id]
      ) as { nickname: string | null; edition_no: number; letter: string | null; claimed_at: string | null }[];

      if (ownerRows && ownerRows.length > 0) {
        const ownerRow = ownerRows[0];
        ownerInfo = {
          nickname: ownerRow.nickname,
          edition_no: ownerRow.edition_no,
          edition_total: meta.edition_total ?? null,
          letter: ownerRow.letter,
          claimed: ownerRow.claimed_at !== null,
          claimed_at: ownerRow.claimed_at,
        };
      }
    }

    let post: Post;

    switch (meta.render_model) {
      case 'svg': {
        const rows = await executeQuery(
          `SELECT svg_raw, svg_sanitized, svg_hash, width, height, params_json FROM post_svg WHERE post_id = ?`,
          [id]
        ) as { svg_raw: string; svg_sanitized: string; svg_hash: string; width: number | null; height: number | null; params_json: string | null }[];

        if (!rows || rows.length === 0) {
          return NextResponse.json({ error: 'Post content not found' }, { status: 404 });
        }

        const row = rows[0];
        post = {
          ...meta,
          tags,
          render_model: 'svg',
          payload: {
            svg_raw: row.svg_raw,
            svg_sanitized: row.svg_sanitized,
            svg_hash: row.svg_hash,
            width: row.width,
            height: row.height,
            params: row.params_json ? JSON.parse(row.params_json) : null,
          },
        };
        break;
      }

      case 'canvas': {
        const rows = await executeQuery(
          `SELECT js_code, canvas_width, canvas_height, params_json, code_hash FROM post_canvas WHERE post_id = ?`,
          [id]
        ) as { js_code: string; canvas_width: number | null; canvas_height: number | null; params_json: string | null; code_hash: string | null }[];

        if (!rows || rows.length === 0) {
          return NextResponse.json({ error: 'Post content not found' }, { status: 404 });
        }

        const row = rows[0];
        post = {
          ...meta,
          tags,
          render_model: 'canvas',
          payload: {
            js_code: row.js_code,
            width: row.canvas_width,
            height: row.canvas_height,
            params: row.params_json ? JSON.parse(row.params_json) : null,
            code_hash: row.code_hash,
          },
        };
        break;
      }

      case 'three': {
        const rows = await executeQuery(
          `SELECT js_code, renderer_opts_json, params_json, assets_json, code_hash FROM post_three WHERE post_id = ?`,
          [id]
        ) as { js_code: string; renderer_opts_json: string | null; params_json: string | null; assets_json: string | null; code_hash: string | null }[];

        if (!rows || rows.length === 0) {
          return NextResponse.json({ error: 'Post content not found' }, { status: 404 });
        }

        const row = rows[0];
        post = {
          ...meta,
          tags,
          render_model: 'three',
          payload: {
            js_code: row.js_code,
            renderer_opts: row.renderer_opts_json ? JSON.parse(row.renderer_opts_json) : null,
            params: row.params_json ? JSON.parse(row.params_json) : null,
            assets: row.assets_json ? JSON.parse(row.assets_json) : null,
            code_hash: row.code_hash,
          },
        };
        break;
      }

      case 'shader': {
        const rows = await executeQuery(
          `SELECT fragment_code, vertex_code, uniforms_json, shader_hash, runtime FROM post_shader WHERE post_id = ?`,
          [id]
        ) as { fragment_code: string; vertex_code: string | null; uniforms_json: string | null; shader_hash: string | null; runtime: string | null }[];

        if (!rows || rows.length === 0) {
          return NextResponse.json({ error: 'Post content not found' }, { status: 404 });
        }

        const row = rows[0];
        post = {
          ...meta,
          tags,
          render_model: 'shader',
          payload: {
            fragment_code: row.fragment_code,
            vertex_code: row.vertex_code,
            uniforms: row.uniforms_json ? JSON.parse(row.uniforms_json) : null,
            shader_hash: row.shader_hash,
            runtime: 'webgl2' as const,
          },
        };
        break;
      }
    }

    return NextResponse.json(ownerInfo ? { ...post, owner: ownerInfo } : post);
  } catch (error) {
    console.error('GET /api/posts/[id] failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    // 1. 기존 포스트 조회 (render_model + 현재 tier 확인)
    const metaRows = await executeQuery(
      `SELECT id, render_model, title, artist_note, tags, tier FROM posts WHERE id = ? AND status != 'deleted'`,
      [id]
    ) as (PostMetaRow & { tier: string | null })[];

    if (!metaRows || metaRows.length === 0) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const meta = metaRows[0];
    let thumbnailRegenerated = false;

    // 2. payload가 있고 코드가 변경되었으면 render_model 테이블 업데이트
    if (body.payload) {
      const payload = body.payload;
      let codeChanged = false;

      switch (meta.render_model) {
        case 'canvas': {
          if (payload.js_code !== undefined) {
            const codeHash = createHash('sha256').update(payload.js_code).digest('hex');
            await executeQuery(
              `UPDATE post_canvas SET js_code = ?, code_hash = ? WHERE post_id = ?`,
              [payload.js_code, codeHash, id]
            );
            codeChanged = true;
          }
          break;
        }

        case 'svg': {
          if (payload.svg_raw !== undefined) {
            const svgHash = createHash('sha256').update(payload.svg_raw).digest('hex');
            await executeQuery(
              `UPDATE post_svg SET svg_raw = ?, svg_sanitized = ?, svg_hash = ? WHERE post_id = ?`,
              [payload.svg_raw, payload.svg_raw, svgHash, id]
            );
            codeChanged = true;
          }
          break;
        }

        case 'three': {
          if (payload.js_code !== undefined) {
            const codeHash = createHash('sha256').update(payload.js_code).digest('hex');
            await executeQuery(
              `UPDATE post_three SET js_code = ?, code_hash = ? WHERE post_id = ?`,
              [payload.js_code, codeHash, id]
            );
            codeChanged = true;
          }
          break;
        }

        case 'shader': {
          if (payload.fragment_code !== undefined || payload.vertex_code !== undefined) {
            const fragmentCode = payload.fragment_code ?? '';
            const vertexCode = payload.vertex_code ?? '';
            const combinedCode = fragmentCode + vertexCode;
            const shaderHash = createHash('sha256').update(combinedCode).digest('hex');

            const updates: string[] = [];
            const values: any[] = [];

            if (payload.fragment_code !== undefined) {
              updates.push('fragment_code = ?');
              values.push(payload.fragment_code);
            }
            if (payload.vertex_code !== undefined) {
              updates.push('vertex_code = ?');
              values.push(payload.vertex_code);
            }
            updates.push('shader_hash = ?');
            values.push(shaderHash);
            values.push(id);

            await executeQuery(
              `UPDATE post_shader SET ${updates.join(', ')} WHERE post_id = ?`,
              values
            );
            codeChanged = true;
          }
          break;
        }
      }

      // 코드가 변경되었으면 썸네일 재생성
      if (codeChanged) {
        await executeQuery(`DELETE FROM post_image_job WHERE post_id = ? AND kind = 'thumb'`, [id]);
        await executeQuery(`DELETE FROM post_image WHERE post_id = ? AND kind = 'thumb'`, [id]);
        await enqueueImageJob(id, 'thumb');

        // 비동기로 썸네일 워커 호출 (실패해도 무시)
        fetch('http://localhost:3010/api/thumbnail-worker/tick', { method: 'POST' }).catch(() => {});

        thumbnailRegenerated = true;
      }
    }

    // 3. posts 테이블 업데이트 (title, artist_note, tags, tier, entry_no)
    const updates: string[] = [];
    const values: any[] = [];

    if (body.title !== undefined) {
      updates.push('title = ?');
      values.push(body.title);
    }
    if (body.artist_note !== undefined) {
      updates.push('artist_note = ?');
      values.push(body.artist_note);
    }
    if (body.tags !== undefined) {
      if (body.tags !== null) {
        const tagErr = validateAndNormalizeTags(body.tags);
        if (tagErr) {
          return NextResponse.json({ error: tagErr }, { status: 400 });
        }
      }
      updates.push('tags = ?');
      values.push(body.tags !== null ? JSON.stringify(body.tags) : null);
    }
    if (body.tier !== undefined) {
      const VALID_TIERS = ['draft', 'open', 'entry'];
      if (!VALID_TIERS.includes(body.tier)) {
        return NextResponse.json(
          { error: `tier must be one of: ${VALID_TIERS.join(', ')}` },
          { status: 400 }
        );
      }
      updates.push('tier = ?');
      values.push(body.tier);
      // tier가 실제로 변경될 때만 promoted_at 갱신 (같은 값이면 정렬 끌어올림 방지)
      if (body.tier !== meta.tier) {
        updates.push('promoted_at = ?');
        values.push(getNowUtcSql());
      }
    }
    if (body.entry_no !== undefined) {
      if (body.entry_no !== null) {
        const n = Number(body.entry_no);
        if (!Number.isInteger(n) || n < 1 || n > 999) {
          return NextResponse.json(
            { error: 'entry_no must be an integer between 1 and 999, or null' },
            { status: 400 }
          );
        }
        updates.push('entry_no = ?');
        values.push(n);
      } else {
        updates.push('entry_no = NULL');
      }
    }

    if (updates.length > 0) {
      updates.push('updated_at = ?');
      values.push(getNowUtcSql());
      values.push(id);

      await executeQuery(
        `UPDATE posts SET ${updates.join(', ')} WHERE id = ?`,
        values
      );
    }

    // Revalidate cache
    revalidatePath(`/posts/${id}`);
    revalidatePath('/');

    // 4. 응답 반환
    const updatedRows = await executeQuery(
      `SELECT id, title, ${formatUtcIsoSql('updated_at')} AS updated_at
       FROM posts WHERE id = ?`,
      [id]
    ) as any[];

    return NextResponse.json({
      id: updatedRows[0].id,
      title: updatedRows[0].title,
      thumbnail_regenerated: thumbnailRegenerated,
      updated_at: updatedRows[0].updated_at,
    });
  } catch (error) {
    console.error('PATCH /api/posts/[id] failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 소프트 삭제: status를 'deleted'로 업데이트
    const result = await executeQuery(
      `UPDATE posts SET status = 'deleted', updated_at = UTC_TIMESTAMP() WHERE id = ? AND status != 'deleted'`,
      [id]
    ) as { affectedRows?: number };

    if (!result || result.affectedRows === 0) {
      return NextResponse.json({ error: 'Post not found or already deleted' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    console.error('DELETE /api/posts/[id] failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
