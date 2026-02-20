export type ImageKind = 'thumb' | 'og';
export type ImageJobStatus = 'queued' | 'running' | 'done' | 'failed';
export type ImageStatus = 'ready' | 'failed' | 'queued' | 'running';

export interface PostImage {
  post_id: string;
  kind: ImageKind;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  data: Buffer;
  sha256: string;
  status: 'ready' | 'failed';
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface PostImageJob {
  id: number;
  post_id: string;
  kind: ImageKind;
  status: ImageJobStatus;
  attempts: number;
  max_attempts: number;
  run_at: Date;
  last_error: string | null;
  locked_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface ImagePreview {
  type: 'image';
  thumb_url: string;
  status: ImageStatus;
  width?: number;
  height?: number;
}
