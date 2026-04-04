import nodemailer from 'nodemailer';
import { formatReceptionPrice, getReceptionProductTypeLabel } from '@/lib/reception-product';
import type { ReceptionContactType, ReceptionFrameColor, ReceptionProductType, ReceptionSizeCm } from '@/types/reception';

interface SendReceptionRequestMailInput {
  postId: string;
  postTitle: string;
  nickname: string;
  sizeCm: ReceptionSizeCm;
  productType: ReceptionProductType;
  frameColor?: ReceptionFrameColor;
  priceKrw: number;
  contactType: ReceptionContactType;
  contactValue: string;
  publicMessage: string | null;
  createdAtIso: string;
  siteUrl: string;
}

interface MailResult {
  ok: boolean;
  error?: string;
}

function parseBooleanFlag(value: string | undefined): boolean {
  return String(value).toLowerCase() === 'true';
}

function extractKstTimestamp(isoString: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/.test(isoString)) {
    return `${isoString.slice(0, 10)} ${isoString.slice(11, 19)} KST`;
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const formatter = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return `${formatter.format(date)} KST`;
}

export async function sendReceptionRequestMail(input: SendReceptionRequestMailInput): Promise<MailResult> {
  const mailAddress = process.env.RECEPTION_MAIL_ADDRESS;
  const adminEmail = mailAddress;
  const mailFrom = mailAddress;
  const smtpHost = process.env.SMTP_HOST;
  const smtpPortRaw = process.env.SMTP_PORT;
  const smtpUser = mailAddress;
  const smtpPass = process.env.SMTP_PASS;

  const missingKeys = [
    ['RECEPTION_MAIL_ADDRESS', mailAddress],
    ['SMTP_HOST', smtpHost],
    ['SMTP_PORT', smtpPortRaw],
    ['SMTP_PASS', smtpPass],
  ].filter(([, value]) => !value).map(([key]) => key);

  if (missingKeys.length > 0) {
    return {
      ok: false,
      error: `Missing SMTP config: ${missingKeys.join(', ')}`,
    };
  }

  const smtpPort = Number.parseInt(smtpPortRaw as string, 10);
  if (!Number.isFinite(smtpPort) || smtpPort <= 0) {
    return {
      ok: false,
      error: 'Invalid SMTP_PORT value',
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: parseBooleanFlag(process.env.SMTP_SECURE),
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const receptionUrl = `${input.siteUrl.replace(/\/$/, '')}/reception`;
  const subject = `[moltvolt] 새 리셉션 요청 - ${input.postTitle} / ${input.nickname}`;
  const textBody = [
    '새 리셉션 요청이 접수되었습니다.',
    '',
    `작품명: ${input.postTitle}`,
    `post_id: ${input.postId}`,
    `닉네임: ${input.nickname}`,
    `구성: ${getReceptionProductTypeLabel(input.productType)}`,
    ...(input.frameColor ? [`프레임 색상: ${input.frameColor === 'white' ? '화이트' : '내추럴 우드'}`] : []),
    `사이즈: ${input.sizeCm} x ${input.sizeCm} cm`,
    `가격: ${formatReceptionPrice(input.priceKrw)}`,
    `연락처: ${input.contactType} / ${input.contactValue}`,
    `공개 메시지: ${input.publicMessage || '(없음)'}`,
    `접수 시각: ${extractKstTimestamp(input.createdAtIso)}`,
    `확인 링크: ${receptionUrl}`,
  ].join('\n');

  try {
    await transporter.sendMail({
      from: mailFrom,
      to: adminEmail,
      subject,
      text: textBody,
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown SMTP error';
    return {
      ok: false,
      error: message,
    };
  }
}
