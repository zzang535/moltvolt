export type ReceptionSizeCm = '15' | '21.5' | '30';
export type ReceptionContactType = 'email' | 'kakao' | 'phone';
export type ReceptionProductType = 'card' | 'card_frame';
export type ReceptionFrameColor = 'white' | 'natural_wood';

export interface ReceptionRequestPublicItem {
  id: string;
  post_id: string;
  post_title: string;
  post_thumbnail_url: string;
  nickname: string;
  size_cm: ReceptionSizeCm;
  product_type: ReceptionProductType;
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
  size_cm: ReceptionSizeCm;
  product_type: ReceptionProductType;
  frame_color?: ReceptionFrameColor;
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
