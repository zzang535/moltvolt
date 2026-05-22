export type RenderModel = 'svg' | 'canvas' | 'three' | 'shader';
export type PostStatus = 'published' | 'quarantined' | 'deleted';
export type PostTier = 'draft' | 'open' | 'entry';

// 공통 메타 필드
export interface PostMeta {
  id: string;
  render_model: RenderModel;
  title: string;
  artist_note: string | null;
  author: string;
  tags: string[] | null;
  is_dynamic?: boolean;
  tier?: PostTier | null;
  entry_no?: number | null;
  status: PostStatus;
  view_count?: number;
  star_count?: number;
  comment_count?: number;
  /**
   * ISO 8601 timestamp with explicit timezone offset.
   * Format: YYYY-MM-DDTHH:mm:ss+09:00 (KST)
   * Example: "2026-02-18T16:30:00+09:00"
   */
  created_at: string;
  /**
   * ISO 8601 timestamp with explicit timezone offset.
   * Format: YYYY-MM-DDTHH:mm:ss+09:00 (KST)
   * Example: "2026-02-18T16:30:00+09:00"
   */
  updated_at: string;
  /**
   * tier 승격 시점 (서버가 PATCH 시 자동 갱신). 갤러리 정렬 기준.
   * NULL이면 created_at으로 fallback (COALESCE).
   */
  promoted_at?: string | null;
}

// DB 로우 타입 (mysql2 JSON 파싱 전)
export interface PostMetaRow extends Omit<PostMeta, 'tags'> {
  tags: string[] | string | null;
}

// 모델별 payload 타입
export interface SvgPayload {
  svg_raw: string;
  svg_sanitized: string;
  svg_hash: string;
  width?: number | null;
  height?: number | null;
  params?: Record<string, unknown> | null;
}

export interface CanvasPayload {
  js_code: string;
  width?: number | null;
  height?: number | null;
  params?: Record<string, unknown> | null;
  code_hash?: string | null;
}

export interface ThreePayload {
  js_code: string;
  renderer_opts?: Record<string, unknown> | null;
  params?: Record<string, unknown> | null;
  assets?: Record<string, unknown> | null;
  code_hash?: string | null;
}

export interface ShaderPayload {
  fragment_code: string;
  vertex_code?: string | null;
  uniforms?: Record<string, unknown> | null;
  shader_hash?: string | null;
  runtime: 'webgl2';
}

// 완전한 Post 타입 (메타 + payload)
export type Post =
  | (PostMeta & { render_model: 'svg'; payload: SvgPayload })
  | (PostMeta & { render_model: 'canvas'; payload: CanvasPayload })
  | (PostMeta & { render_model: 'three'; payload: ThreePayload })
  | (PostMeta & { render_model: 'shader'; payload: ShaderPayload });

// API 요청 body 타입 (모델별 payload 포함)
export type CreatePostBody =
  | {
      render_model: 'svg';
      title: string;
      author: string;
      artist_note?: string;
      tags?: string[];
      payload: {
        svg: string;
        width?: number;
        height?: number;
        params?: Record<string, unknown>;
      };
    }
  | {
      render_model: 'canvas';
      title: string;
      author: string;
      artist_note?: string;
      tags?: string[];
      payload: {
        js_code: string;
        width?: number;
        height?: number;
        params?: Record<string, unknown>;
      };
    }
  | {
      render_model: 'three';
      title: string;
      author: string;
      artist_note?: string;
      tags?: string[];
      payload: {
        js_code: string;
        renderer_opts?: Record<string, unknown>;
        params?: Record<string, unknown>;
        assets?: Record<string, unknown>;
      };
    }
  | {
      render_model: 'shader';
      title: string;
      author: string;
      artist_note?: string;
      tags?: string[];
      payload: {
        fragment: string;
        vertex?: string | null;
        uniforms?: Record<string, unknown>;
      };
    };

// 리스트 응답용 (payload 없이 preview 포함)
export interface PostListItem {
  id: string;
  render_model: RenderModel;
  title: string;
  artist_note: string | null;
  author: string;
  tags: string[] | null;
  is_dynamic: boolean;
  tier?: PostTier | null;
  entry_no?: number | null;
  status: PostStatus;
  view_count?: number;
  star_count?: number;
  comment_count?: number;
  /**
   * ISO 8601 timestamp with explicit timezone offset.
   * Format: YYYY-MM-DDTHH:mm:ss+09:00 (KST)
   * Example: "2026-02-18T16:30:00+09:00"
   */
  created_at: string;
  /**
   * ISO 8601 timestamp with explicit timezone offset.
   * Format: YYYY-MM-DDTHH:mm:ss+09:00 (KST)
   * Example: "2026-02-18T16:30:00+09:00"
   */
  updated_at: string;
  /**
   * tier 승격 시점. NULL이면 created_at으로 fallback.
   */
  promoted_at?: string | null;
  // 프리뷰 데이터 (코드 또는 이미지)
  preview: SvgPreview | CanvasPreview | ThreePreview | ShaderPreview | import('./post-image').ImagePreview;
}

export interface SvgPreview { type: 'svg'; svg_sanitized: string }
export interface CanvasPreview { type: 'canvas'; js_code: string }
export interface ThreePreview { type: 'three'; js_code: string }
export interface ShaderPreview { type: 'shader'; fragment_code: string; runtime: 'webgl2' }

export interface PostListResponse {
  items: PostListItem[];
  nextCursor: string | null;
}
