import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { getReceptionPrice } from '@/lib/reception-product';
import { getPublicReceptionRequests } from '@/lib/reception-requests';
import { sendReceptionRequestMail } from '@/lib/reception-mail';
import { getNowKstSql } from '@/lib/time';
import type {
  CreateReceptionRequestBody,
  CreateReceptionRequestResponse,
  ReceptionContactType,
  ReceptionFrameColor,
  ReceptionProductType,
  ReceptionRequestPublicItem,
  ReceptionSizeCm,
} from '@/types/reception';

const VALID_SIZES: ReceptionSizeCm[] = ['15', '21.5', '30'];
const VALID_PRODUCT_TYPES: ReceptionProductType[] = ['card', 'card_frame'];
const VALID_CONTACT_TYPES: ReceptionContactType[] = ['email', 'kakao', 'phone'];
const VALID_FRAME_COLORS: ReceptionFrameColor[] = ['white', 'natural_wood'];
const DEFAULT_LIMIT = 12;

export const runtime = 'nodejs';
export const maxDuration = 20;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidKakaoContact(value: string): boolean {
  if (value.length < 3 || value.length > 100) return false;
  if (/\s/.test(value)) return false;

  const looksLikeUrl = /^https?:\/\/.+/i.test(value);
  const looksLikeId = /^[A-Za-z0-9._-]+$/.test(value);
  return looksLikeUrl || looksLikeId;
}

function isValidPhoneContact(value: string): boolean {
  if (!/^[0-9+()\-\s]+$/.test(value)) return false;
  const digitOnly = value.replace(/\D/g, '');
  return digitOnly.length >= 7 && digitOnly.length <= 15;
}

function normalizeBody(body: Partial<CreateReceptionRequestBody>): CreateReceptionRequestBody {
  return {
    post_id: String(body.post_id ?? '').trim(),
    nickname: String(body.nickname ?? '').trim(),
    size_cm: String(body.size_cm ?? '').trim() as ReceptionSizeCm,
    product_type: String(body.product_type ?? '').trim() as ReceptionProductType,
    frame_color: body.frame_color ? (String(body.frame_color).trim() as ReceptionFrameColor) : undefined,
    contact_type: String(body.contact_type ?? '').trim() as ReceptionContactType,
    contact_value: String(body.contact_value ?? '').trim(),
    public_message: String(body.public_message ?? '').trim(),
  };
}

function validateBody(body: CreateReceptionRequestBody): string | null {
  if (!body.post_id) {
    return 'post_id is required';
  }

  if (!body.nickname || body.nickname.length < 1 || body.nickname.length > 32) {
    return 'nickname must be 1-32 characters';
  }

  if (!VALID_SIZES.includes(body.size_cm)) {
    return 'size_cm must be one of 15, 21.5, 30';
  }

  if (!VALID_PRODUCT_TYPES.includes(body.product_type)) {
    return 'product_type must be one of card, card_frame';
  }

  if (body.product_type === 'card_frame') {
    if (!body.frame_color || !VALID_FRAME_COLORS.includes(body.frame_color)) {
      return 'frame_color must be one of white, natural_wood when product_type is card_frame';
    }
  }

  if (!VALID_CONTACT_TYPES.includes(body.contact_type)) {
    return 'contact_type must be one of email, kakao, phone';
  }

  if (body.contact_type === 'email' && !isValidEmail(body.contact_value)) {
    return 'contact_value must be a valid email address';
  }

  if (body.contact_type === 'kakao' && !isValidKakaoContact(body.contact_value)) {
    return 'contact_value must be a valid Kakao ID or link (3-100 chars)';
  }

  if (body.contact_type === 'phone' && !isValidPhoneContact(body.contact_value)) {
    return 'contact_value must be a valid phone number';
  }

  if (body.public_message && body.public_message.length > 140) {
    return 'public_message must be 140 characters or fewer';
  }

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number.parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10);
    const cursor = searchParams.get('cursor');

    const list = await getPublicReceptionRequests({
      limit: Number.isFinite(rawLimit) ? rawLimit : DEFAULT_LIMIT,
      cursor,
    });

    return NextResponse.json(list);
  } catch (error) {
    if (error instanceof Error && error.name === 'INVALID_CURSOR') {
      return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
    }

    console.error('GET /api/reception/requests failed:', error);
    return NextResponse.json({ error: 'Failed to fetch reception requests' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = (await request.json()) as Partial<CreateReceptionRequestBody>;
    const body = normalizeBody(rawBody);
    const validationError = validateBody(body);

    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const postRows = await executeQuery(
      `SELECT id, title
       FROM posts
       WHERE id = ? AND status = 'published' AND is_dynamic = 0
       LIMIT 1`,
      [body.post_id]
    ) as { id: string; title: string }[];

    if (!postRows || postRows.length === 0) {
      return NextResponse.json(
        { error: 'post_id is invalid, not published, or not collectible' },
        { status: 400 }
      );
    }

    const post = postRows[0];
    const requestId = randomUUID();
    const nowKst = getNowKstSql();
    const createdAtIso = `${nowKst.replace(' ', 'T')}+09:00`;
    const priceKrw = getReceptionPrice(body.size_cm, body.product_type);

    await executeQuery(
      `INSERT INTO reception_requests (
        id,
        post_id,
        nickname,
        size_cm,
        product_type,
        frame_color,
        contact_type,
        contact_value,
        public_message,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        requestId,
        body.post_id,
        body.nickname,
        body.size_cm,
        body.product_type,
        body.frame_color || null,
        body.contact_type,
        body.contact_value,
        body.public_message || null,
        nowKst,
        nowKst,
      ]
    );

    const item: ReceptionRequestPublicItem = {
      id: requestId,
      post_id: body.post_id,
      post_title: post.title,
      post_thumbnail_url: `/api/posts/${body.post_id}/image?kind=thumb`,
      nickname: body.nickname,
      size_cm: body.size_cm,
      product_type: body.product_type,
      public_message: body.public_message || null,
      created_at: createdAtIso,
    };

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const mailResult = await sendReceptionRequestMail({
      postId: body.post_id,
      postTitle: post.title,
      nickname: body.nickname,
      sizeCm: body.size_cm,
      productType: body.product_type,
      frameColor: body.frame_color,
      priceKrw,
      contactType: body.contact_type,
      contactValue: body.contact_value,
      publicMessage: body.public_message || null,
      createdAtIso,
      siteUrl: baseUrl,
    });

    if (!mailResult.ok) {
      console.error('POST /api/reception/requests mail failed:', {
        requestId,
        postId: body.post_id,
        reason: mailResult.error,
      });

      const response: CreateReceptionRequestResponse = {
        item,
        mail_status: 'failed',
      };
      return NextResponse.json(response, { status: 201 });
    }

    const response: CreateReceptionRequestResponse = {
      item,
      mail_status: 'sent',
    };
    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('POST /api/reception/requests failed:', error);
    return NextResponse.json({ error: 'Failed to create reception request' }, { status: 500 });
  }
}
