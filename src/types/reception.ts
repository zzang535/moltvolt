export type ReceptionSizeMm = '150' | '215' | '300';
export type ReceptionContactType = 'email' | 'kakao' | 'phone';
export type ReceptionFrameColor = 'white' | 'natural_wood';

export interface ReceptionRequestPublicItem {
  id: string;
  post_id: string;
  post_title: string;
  post_thumbnail_url: string;
  nickname: string;
  size_mm: ReceptionSizeMm;
  public_message: string | null;
  /**
   * ISO 8601 timestamp with explicit KST offset (+09:00)
   * Example: 2026-03-09T21:00:00+09:00
   */
  created_at: string;
}

export interface ReceptionRequestListResponse {
  items: ReceptionRequestPublicItem[];
  nextCursor: string | null;
}

export interface CreateReceptionRequestBody {
  post_id: string;
  nickname: string;
  size_mm: ReceptionSizeMm;
  frame_color: ReceptionFrameColor;
  contact_type: ReceptionContactType;
  contact_value: string;
  public_message?: string;
}

export interface CreateReceptionRequestResponse {
  item: ReceptionRequestPublicItem;
  mail_status?: 'sent' | 'failed';
}

export interface ReceptionPostOption {
  id: string;
  title: string;
}
