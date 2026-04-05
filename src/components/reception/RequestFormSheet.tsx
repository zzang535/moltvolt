"use client";

import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { formatReceptionPrice, getReceptionPrice } from '@/lib/reception-product';
import type {
  CreateReceptionRequestResponse,
  ReceptionContactType,
  ReceptionFrameColor,
  ReceptionPostOption,
  ReceptionProductType,
  ReceptionRequestPublicItem,
  ReceptionSizeCm,
} from '@/types/reception';

interface RequestFormSheetProps {
  postOptions: ReceptionPostOption[];
  initialPostId?: string | null;
  openOnMount?: boolean;
  onCreated: (item: ReceptionRequestPublicItem) => void;
  onRegisterOpen?: (openFn: () => void) => void;
}

const SIZE_OPTIONS: ReceptionSizeCm[] = ['15', '21.5', '30'];
const FRAME_COLOR_OPTIONS: ReceptionFrameColor[] = ['white', 'natural_wood'];
const SIZE_LABELS: Record<ReceptionSizeCm, string> = { '15': 'S', '21.5': 'M', '30': 'L' };
const SIZE_HEIGHT_CM: Record<ReceptionSizeCm, string> = { '15': '15', '21.5': '21.5', '30': '30' };
const CARD_ASPECT_RATIO = 1;
const PRODUCT_TYPE_OPTIONS: ReceptionProductType[] = ['card', 'card_frame'];
const FRAMED_PAPER_DIMENSIONS_CM: Record<ReceptionSizeCm, { width: number; height: number }> = {
  '15': { width: 20.1, height: 28.6 },
  '21.5': { width: 28.6, height: 40.9 },
  '30': { width: 40.9, height: 58.4 },
};
// 프레임 뷰에서 좌우 여백을 ~25/30/35mm로 맞추기 위한 임시 카드 크기 오버라이드
// 실제 카드 사이즈(SIZE_OPTIONS 등)는 변경하지 않음
const FRAMED_CARD_SIZE_CM: Record<ReceptionSizeCm, number> = {
  '15': 15, // 용지 대비 39.1%
  '21.5': 21.5, // 용지 대비 39.5%
  '30': 30, // 용지 대비 38.9%
};
const PREVIEW_PX_PER_CM_MOBILE = 4.2;
const PREVIEW_PX_PER_CM_DESKTOP = PREVIEW_PX_PER_CM_MOBILE * 2;
const FRAMED_BORDER_CM = 1.8;
const PREVIEW_MEASUREMENT_GAP_PX = 0;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidKakao(value: string): boolean {
  if (value.length < 3 || value.length > 100) return false;
  if (/\s/.test(value)) return false;
  return /^https?:\/\/.+/i.test(value) || /^[A-Za-z0-9._-]+$/.test(value);
}

function isValidPhone(value: string): boolean {
  if (!/^[0-9+()\-\s]+$/.test(value)) return false;
  const digitOnly = value.replace(/\D/g, '');
  return digitOnly.length >= 7 && digitOnly.length <= 15;
}

function cmToMm(valueCm: number): string {
  const mm = Math.round(valueCm * 10);
  return `${mm}`;
}

export default function RequestFormSheet({
  postOptions,
  initialPostId,
  openOnMount = false,
  onCreated,
  onRegisterOpen,
}: RequestFormSheetProps) {
  const { t } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    onRegisterOpen?.(() => setIsOpen(true));
  }, [onRegisterOpen]);
  const [postId, setPostId] = useState(initialPostId ?? '');
  const [nickname, setNickname] = useState('');
  const [sizeCm, setSizeCm] = useState<ReceptionSizeCm>('21.5');
  const [productType, setProductType] = useState<ReceptionProductType>('card');
  const [frameColor, setFrameColor] = useState<ReceptionFrameColor>('white');
  const [contactType, setContactType] = useState<ReceptionContactType>('email');
  const [contactValue, setContactValue] = useState('');
  const [publicMessage, setPublicMessage] = useState('');

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [thumbnailLoadFailed, setThumbnailLoadFailed] = useState(false);
  const [previewImageLoadFailed, setPreviewImageLoadFailed] = useState(false);
  const [isWidePreview, setIsWidePreview] = useState(false);
  const [sizeCompareOpen, setSizeCompareOpen] = useState(false);

  const hasInitialPost = useMemo(
    () => !!initialPostId && postOptions.some((option) => option.id === initialPostId),
    [initialPostId, postOptions]
  );
  const selectedPost = useMemo(
    () => postOptions.find((option) => option.id === postId) ?? null,
    [postId, postOptions]
  );
  const selectedPostThumbnailUrl = postId ? `/api/posts/${encodeURIComponent(postId)}/image?kind=thumb` : null;
  const selectedPrice = getReceptionPrice(sizeCm, productType);
  const selectedProductLabel = productType === 'card' ? t.reception.productTypeCard : t.reception.productTypeCardFrame;
  const previewMeasurementLabel = `${cmToMm(Number(sizeCm))} mm`;
  const previewHeightLabel = `${cmToMm(Number(SIZE_HEIGHT_CM[sizeCm]))} mm`;
  const framedPaperDimensionsCm = FRAMED_PAPER_DIMENSIONS_CM[sizeCm];
  const previewPxPerCm = isWidePreview ? PREVIEW_PX_PER_CM_DESKTOP : PREVIEW_PX_PER_CM_MOBILE;
  const previewPieceSize = Math.round(Number(sizeCm) * previewPxPerCm);
  const framedPreviewPieceSize = Math.round(FRAMED_CARD_SIZE_CM[sizeCm] * previewPxPerCm);
  const framedPaperWidth = Math.round(framedPaperDimensionsCm.width * previewPxPerCm);
  const framedPaperHeight = Math.round(framedPaperDimensionsCm.height * previewPxPerCm);
  const framedOuterBorder = Math.round(FRAMED_BORDER_CM * previewPxPerCm);
  const framedOuterWidthCm = framedPaperDimensionsCm.width + FRAMED_BORDER_CM * 2;
  const framedOuterHeightCm = framedPaperDimensionsCm.height + FRAMED_BORDER_CM * 2;
  const framedPreviewDimensions = {
    width: framedPaperWidth + framedOuterBorder * 2,
    height: framedPaperHeight + framedOuterBorder * 2,
  };
  const previewShadowWidth = Math.round(previewPieceSize * (productType === 'card_frame' ? 1.08 : 0.96));
  const frameGradient = frameColor === 'natural_wood'
    ? 'linear-gradient(135deg,#f0e2d0 0%,#e8d8c2 50%,#e0ceb8 100%)'
    : 'linear-gradient(135deg,#ffffff 0%,#f5f5f5 50%,#ebebeb 100%)';
  const woodGrainOverlay = 'repeating-linear-gradient(92deg,transparent 0px,transparent 2px,rgba(195,168,130,0.22) 2px,rgba(195,168,130,0.22) 4px,transparent 4px,transparent 5px,rgba(190,162,125,0.12) 5px,rgba(190,162,125,0.12) 6px),repeating-linear-gradient(92deg,transparent 0px,transparent 8px,rgba(200,172,135,0.16) 8px,rgba(200,172,135,0.16) 11px,transparent 11px,transparent 14px)';
  const matBoardColor = frameColor === 'natural_wood' ? '#f5f0e4' : '#f5f0e8';
  const matBoardGradient = frameColor === 'natural_wood'
    ? 'linear-gradient(180deg,#f3efe2 0%,#f8f5ed 100%)'
    : 'linear-gradient(180deg,#f6f4ef 0%,#fbfbf9 100%)';
  const matBoardBorder = frameColor === 'natural_wood' ? '#e8dece' : '#efe6d9';
  const framedArtworkWidth = framedPreviewPieceSize;
  const framedWidthMeasurementLabel = `${cmToMm(framedOuterWidthCm)} mm`;
  const framedHeightMeasurementLabel = `${cmToMm(framedOuterHeightCm)} mm`;

  useEffect(() => {
    if (hasInitialPost && initialPostId) {
      setPostId(initialPostId);
    }
  }, [hasInitialPost, initialPostId]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 680px)');
    const syncWidePreview = () => setIsWidePreview(mediaQuery.matches);

    syncWidePreview();
    mediaQuery.addEventListener('change', syncWidePreview);

    return () => {
      mediaQuery.removeEventListener('change', syncWidePreview);
    };
  }, []);

  useEffect(() => {
    if (!openOnMount) return;
    if (!hasInitialPost) return;
    setIsOpen(true);
  }, [openOnMount, hasInitialPost]);

  useEffect(() => {
    setThumbnailLoadFailed(false);
    setPreviewImageLoadFailed(false);
  }, [postId]);

  useEffect(() => {
    if (!isOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function validate(): string | null {
    if (!postId) return t.reception.validationPostRequired;
    if (!nickname || nickname.length > 32) return t.reception.validationNickname;

    if (contactType === 'email') {
      if (!isValidEmail(contactValue)) return t.reception.validationEmail;
    }
    if (contactType === 'kakao') {
      if (!isValidKakao(contactValue)) return t.reception.validationKakao;
    }
    if (contactType === 'phone') {
      if (!isValidPhone(contactValue)) return t.reception.validationPhone;
    }

    if (publicMessage.length > 140) return t.reception.validationMessage;
    return null;
  }

  function resetForm() {
    setNickname('');
    setSizeCm('21.5');
    setProductType('card');
    setFrameColor('white');
    setContactType('email');
    setContactValue('');
    setPublicMessage('');
    setSubmitError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const validationError = validate();
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/reception/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: postId,
          nickname,
          size_cm: sizeCm,
          product_type: productType,
          ...(productType === 'card_frame' ? { frame_color: frameColor } : {}),
          contact_type: contactType,
          contact_value: contactValue,
          public_message: publicMessage.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data?.error || t.reception.submitError);
        return;
      }

      const parsed = data as CreateReceptionRequestResponse;
      onCreated(parsed.item);

      setIsOpen(false);
      resetForm();

      if (parsed.mail_status === 'failed') {
        setToast(t.reception.mailFailedNotice);
      } else {
        setToast(t.reception.success);
      }
    } catch {
      setSubmitError(t.reception.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 left-4 right-4 z-40 rounded-full border border-molt-accent bg-molt-accent px-5 py-3 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.01] md:hidden"
      >
        {t.reception.requestButton}
      </button>

      {toast ? (
        <div className="fixed bottom-20 left-4 right-4 z-50 rounded-lg border border-molt-border bg-molt-card px-4 py-3 text-xs text-molt-text shadow-xl md:left-auto md:right-8 md:w-[360px]">
          {toast}
        </div>
      ) : null}

      {sizeCompareOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-6"
          onClick={() => setSizeCompareOpen(false)}
        >
          <div
            className="relative w-full max-w-5xl max-h-[96vh] overflow-y-auto rounded-2xl bg-molt-bg border border-white/20 ring-1 ring-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_32px_64px_rgba(0,0,0,0.6)] p-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 헤더 */}
            <div className="flex items-center justify-between mb-7">
              <p className="text-sm font-semibold text-molt-text">{t.reception.previewAllSizesLabel}</p>
              <button
                type="button"
                onClick={() => setSizeCompareOpen(false)}
                className="text-xs text-molt-muted hover:text-molt-text px-2 py-1 rounded border border-molt-border/40 hover:border-molt-border/70 transition-colors"
              >
                {t.reception.previewAllSizesClose}
              </button>
            </div>

            {(() => {
              const pxPerCm = 6.5;
              const sizes = ['15', '21.5', '30'] as ReceptionSizeCm[];
              const labels = ['S', 'M', 'L'];
              const labelStyle = {
                fontSize: '10px',
                fontWeight: 500,
                letterSpacing: '0.08em',
                color: '#6a5e52',
                whiteSpace: 'nowrap' as const,
                position: 'absolute' as const,
              };

              // 배경/아이템 레이어 분리 — 라벨이 overflow 가능
              const GallerySpace = ({ children, gap = 'gap-16' }: { children: React.ReactNode; gap?: string }) => (
                <div className="relative rounded-xl">
                  <div className="absolute inset-0 overflow-hidden rounded-xl bg-[linear-gradient(180deg,#faf8f2_0%,#f1ede4_65%,#ddd4c3_100%)] pointer-events-none">
                    <div className="absolute inset-x-0 top-0 h-12 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.6),transparent_70%)]" />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(180deg,rgba(110,96,75,0.06),rgba(110,96,75,0.18))]" />
                    <div className="absolute inset-x-0 bottom-14 h-px bg-black/8" />
                  </div>
                  {/* px-20: 좌우 동일 패딩 (라벨 overflow 공간 포함), pt-8: 위 라벨 공간 */}
                  <div className={`relative flex items-end justify-center ${gap} px-20 pb-14 pt-8`}>
                    {children}
                  </div>
                </div>
              );

              return (
                <div className="space-y-10">
                  {/* Object */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-molt-muted mb-3">{t.reception.productTypeCard}</p>
                    <GallerySpace>
                      {sizes.map((size, i) => {
                        const artworkPx = Math.round(Number(size) * pxPerCm);
                        return (
                          <div key={size} className="flex flex-col items-center gap-2">
                            <div
                              className="relative border border-[#ddd3c5] shadow-[0_16px_28px_rgba(70,54,36,0.16)]"
                              style={{ width: `${artworkPx}px`, height: `${Math.round(artworkPx * CARD_ASPECT_RATIO)}px`, marginTop: '18px' }}
                            >
                              <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fffdf8_0%,#ece3d2_58%,#d8c7ad_100%)]">
                                {selectedPostThumbnailUrl && !previewImageLoadFailed ? (
                                  <img src={selectedPostThumbnailUrl} alt="" className="h-full w-full object-contain" loading="lazy" onError={() => setPreviewImageLoadFailed(true)} />
                                ) : !selectedPostThumbnailUrl ? (
                                  <span className="absolute inset-0 flex items-center justify-center text-center text-[9px] leading-tight text-[#a09078] px-2">{t.reception.postPlaceholder}</span>
                                ) : null}
                              </div>
                              <span style={{ ...labelStyle, left: '50%', bottom: '100%', transform: 'translateX(-50%)' }}>
                                {cmToMm(Number(size))} mm
                              </span>
                              <span style={{ ...labelStyle, left: '100%', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                                {cmToMm(Number(SIZE_HEIGHT_CM[size as ReceptionSizeCm]))} mm
                              </span>
                            </div>
                            {/* S/M/L: 박스 너비와 동일하게 → 자연스럽게 중앙 */}
                            <span style={{ display: 'block', width: `${artworkPx}px`, textAlign: 'center', fontSize: '10px', fontWeight: 600, color: '#8a7a68' }}>
                              {labels[i]}
                            </span>
                          </div>
                        );
                      })}
                    </GallerySpace>
                  </div>

                  {/* Framed */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-molt-muted mb-3">{t.reception.productTypeCardFrame}</p>
                    <GallerySpace gap="gap-10">
                      {sizes.map((size, i) => {
                        const paperDim = FRAMED_PAPER_DIMENSIONS_CM[size];
                        const borderPx = Math.round(FRAMED_BORDER_CM * pxPerCm);
                        const artworkPx = Math.round(FRAMED_CARD_SIZE_CM[size] * pxPerCm);
                        const totalW = Math.round(paperDim.width * pxPerCm) + borderPx * 2;
                        const totalH = Math.round(paperDim.height * pxPerCm) + borderPx * 2;
                        const outerW = (paperDim.width + FRAMED_BORDER_CM * 2).toFixed(1);
                        const outerH = (paperDim.height + FRAMED_BORDER_CM * 2).toFixed(1);
                        return (
                          <div key={size} className="flex flex-col items-center gap-2">
                            {/* 액자 박스가 기준점 */}
                            <div
                              className="relative rounded-[0.08rem] shadow-[0_12px_28px_rgba(0,0,0,0.12)]"
                              style={{ width: `${totalW}px`, height: `${totalH}px`, padding: `${borderPx}px`, marginTop: '18px', background: frameGradient }}
                            >
                              {frameColor === 'natural_wood' && (
                                <div className="pointer-events-none absolute inset-0 rounded-[0.08rem]" style={{ backgroundImage: woodGrainOverlay }} />
                              )}
                              {/* 액자 외경 라벨 */}
                              <span style={{ ...labelStyle, left: '50%', bottom: '100%', transform: 'translateX(-50%)' }}>
                                {cmToMm(parseFloat(outerW))} mm
                              </span>
                              <span style={{ ...labelStyle, left: '100%', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                                {cmToMm(parseFloat(outerH))} mm
                              </span>
                              {/* 마트보드 */}
                              <div className="relative z-10 w-full h-full flex items-center justify-center" style={{ backgroundColor: matBoardColor }}>
                                <div
                                  className="relative bg-[#c8c0b4]"
                                  style={{ width: `${artworkPx}px`, height: `${Math.round(artworkPx * CARD_ASPECT_RATIO)}px` }}
                                >
                                  {/* 이미지/placeholder — overflow-hidden 은 이 안쪽 div에만 */}
                                  <div className="absolute inset-0 overflow-hidden">
                                    {selectedPostThumbnailUrl && !previewImageLoadFailed ? (
                                      <img src={selectedPostThumbnailUrl} alt="" className="h-full w-full object-contain" loading="lazy" onError={() => setPreviewImageLoadFailed(true)} />
                                    ) : !selectedPostThumbnailUrl ? (
                                      <span className="absolute inset-0 flex items-center justify-center text-center text-[9px] leading-tight text-[#9a8e85] px-1">{t.reception.postPlaceholder}</span>
                                    ) : null}
                                  </div>
                                  {/* 라벨은 overflow-hidden 밖 */}
                                  <span style={{ ...labelStyle, left: '50%', bottom: '100%', transform: 'translateX(-50%)' }}>
                                    {cmToMm(FRAMED_CARD_SIZE_CM[size as ReceptionSizeCm])} mm
                                  </span>
                                  <span style={{ ...labelStyle, left: '100%', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                                    {cmToMm(FRAMED_CARD_SIZE_CM[size as ReceptionSizeCm])} mm
                                  </span>
                                </div>
                              </div>
                            </div>
                            {/* S/M/L: 액자 너비 기준 중앙 */}
                            <span style={{ display: 'block', width: `${totalW}px`, textAlign: 'center', fontSize: '10px', fontWeight: 600, color: '#8a7a68' }}>
                              {labels[i]}
                            </span>
                          </div>
                        );
                      })}
                    </GallerySpace>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      <div
        className={[
          'fixed inset-0 z-50 transition-opacity duration-200',
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        ].join(' ')}
      >
        <button
          type="button"
          className="absolute inset-0 bg-black/65"
          onClick={() => setIsOpen(false)}
          aria-label={t.reception.closeButton}
        />

        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="reception-sheet-title"
          className={[
            'absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-white/20 ring-1 ring-white/10 bg-molt-card p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_-16px_48px_rgba(0,0,0,0.5)] transition-transform duration-300 sm:p-6',
            isOpen ? 'translate-y-0' : 'translate-y-full',
          ].join(' ')}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 id="reception-sheet-title" className="text-base font-semibold text-molt-text">
              {t.reception.sheetTitle}
            </h2>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded border border-molt-border px-2 py-1 text-xs text-molt-muted hover:text-molt-text"
            >
              {t.reception.closeButton}
            </button>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-1">
              <label htmlFor="reception-nickname" className="text-xs font-semibold text-molt-muted">
                {t.reception.nicknameLabel}
              </label>
              <div className="space-y-1 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs leading-relaxed text-molt-muted">{t.reception.nicknameGuide}</p>
              </div>
              <input
                id="reception-nickname"
                type="text"
                minLength={1}
                maxLength={32}
                required
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                placeholder={t.reception.nicknamePlaceholder}
                className="w-full rounded-lg border border-molt-border bg-molt-bg px-3 py-2 text-sm text-molt-text outline-none focus:border-molt-accent"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reception-post" className="text-xs font-semibold text-molt-muted">
                {t.reception.postLabel}
              </label>
              <select
                id="reception-post"
                className="w-full rounded-lg border border-molt-border bg-molt-bg px-3 py-2 text-sm text-molt-text outline-none focus:border-molt-accent"
                value={postId}
                onChange={(event) => setPostId(event.target.value)}
                required
              >
                <option value="">{t.reception.postPlaceholder}</option>
                {postOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title}
                  </option>
                ))}
              </select>
            </div>

            {selectedPost && selectedPostThumbnailUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-molt-border bg-molt-bg/40 p-3">
                <a
                  href={`/posts/${selectedPost.id}`}
                  className="block h-16 w-16 shrink-0 overflow-hidden rounded-md border border-molt-border bg-black/40"
                  aria-label={selectedPost.title}
                >
                  {thumbnailLoadFailed ? (
                    <div className="flex h-full w-full items-center justify-center text-molt-muted" aria-hidden="true">
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="h-5 w-5">
                        <rect x="2" y="3" width="12" height="10" rx="1.2" />
                        <path d="M4.5 10l2.2-2.2a.7.7 0 0 1 1 0L10 10l1.2-1.2a.7.7 0 0 1 1 0L13 9.6" />
                        <circle cx="5.4" cy="5.6" r="0.9" />
                      </svg>
                    </div>
                  ) : (
                    <img
                      src={selectedPostThumbnailUrl}
                      alt={selectedPost.title}
                      className="h-full w-full object-contain"
                      loading="lazy"
                      onError={() => setThumbnailLoadFailed(true)}
                    />
                  )}
                </a>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-xs font-semibold text-molt-text">{selectedPost.title}</p>
                  <a
                    href={`/posts/${selectedPost.id}`}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] text-molt-muted transition-colors hover:text-molt-accent"
                  >
                    <span>{t.reception.openArtwork}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
            ) : null}

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-molt-muted">{t.reception.sizeLabel}</legend>
              <div className="space-y-2 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs text-molt-muted">{t.reception.sizeGuideIntro}</p>
                <p className="text-xs leading-relaxed text-molt-muted">{t.reception.sizeGuideOutro}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SIZE_OPTIONS.map((size) => {
                  const active = sizeCm === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSizeCm(size)}
                      className={[
                        'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                        active
                          ? 'border-molt-accent bg-molt-accent text-black'
                          : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                      ].join(' ')}
                    >
                      <span className="block whitespace-nowrap">{SIZE_LABELS[size]} ({cmToMm(Number(size))}mm)</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-molt-muted">{t.reception.productTypeLabel}</legend>
              <div className="space-y-1 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs leading-relaxed text-molt-muted">
                  {t.reception.productTypeCard} · {t.reception.productTypeCardDesc}
                </p>
                <p className="text-xs leading-relaxed text-molt-muted">
                  {t.reception.productTypeCardFrame} · {t.reception.productTypeCardFrameDesc}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PRODUCT_TYPE_OPTIONS.map((option) => {
                  const active = productType === option;
                  const title = option === 'card' ? t.reception.productTypeCard : t.reception.productTypeCardFrame;

                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setProductType(option)}
                      className={[
                        'rounded-lg border px-3 py-2 text-left transition-colors',
                        active
                          ? 'border-molt-accent bg-molt-accent text-black'
                          : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                      ].join(' ')}
                    >
                      <span className="block text-sm font-semibold">{title}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {productType === 'card_frame' && (
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-molt-muted">{t.reception.frameColorLabel}</legend>
                <div className="space-y-1 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                  <p className="text-xs leading-relaxed text-molt-muted">
                    {t.reception.frameColorWhite} · {t.reception.frameColorWhiteDesc}
                  </p>
                  <p className="text-xs leading-relaxed text-molt-muted">
                    {t.reception.frameColorNaturalWood} · {t.reception.frameColorNaturalWoodDesc}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {FRAME_COLOR_OPTIONS.map((color) => {
                    const active = frameColor === color;
                    const label = color === 'white' ? t.reception.frameColorWhite : t.reception.frameColorNaturalWood;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setFrameColor(color)}
                        className={[
                          'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                          active
                            ? 'border-molt-accent bg-molt-accent text-black'
                            : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                        ].join(' ')}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            <fieldset className="space-y-2">
              <div className="overflow-hidden rounded-xl border border-molt-border/55 bg-molt-bg/35">
                <div className="border-b border-molt-border/55 px-3 py-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-molt-muted">{t.reception.previewLabel}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-molt-muted">{t.reception.previewHint}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSizeCompareOpen(true)}
                    className="hidden min-[968px]:block shrink-0 mt-0.5 text-[10px] text-molt-muted hover:text-molt-text px-2 py-1 rounded border border-molt-border/40 hover:border-molt-border/70 transition-colors whitespace-nowrap"
                  >
                    {t.reception.previewAllSizes}
                  </button>
                </div>

                <div className="px-3 pb-3 pt-3">
                  <div className="relative overflow-hidden rounded-lg border border-molt-border/45 bg-[linear-gradient(180deg,#faf8f2_0%,#f1ede4_68%,#ddd4c3_100%)]" style={{ aspectRatio: '1' }}>
                    <div className="absolute inset-x-0 top-0 h-16 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.75),transparent_70%)]" />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(180deg,rgba(110,96,75,0.08),rgba(110,96,75,0.2))]" />
                    <div className="absolute inset-x-0 bottom-16 h-px bg-black/10" />

                    {productType === 'card_frame' ? (
                      <>
                        <div
                          className="absolute left-1/2 top-1/2 rounded-[0.08rem] p-[8px] shadow-[0_24px_40px_rgba(0,0,0,0.1)] transition-all duration-300"
                          style={{
                            width: `${framedPreviewDimensions.width}px`,
                            height: `${framedPreviewDimensions.height}px`,
                            padding: `${framedOuterBorder}px`,
                            transform: 'translate(-50%, -50%)',
                            background: frameGradient,
                          }}
                        >
                          {frameColor === 'natural_wood' && (
                            <div className="pointer-events-none absolute inset-0 rounded-[0.08rem]" style={{ backgroundImage: woodGrainOverlay }} />
                          )}
                          <span
                            className="absolute whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[#6a5e52]"
                            style={{
                              left: '50%',
                              bottom: `calc(100% + ${PREVIEW_MEASUREMENT_GAP_PX}px)`,
                              transform: 'translateX(-50%)',
                            }}
                          >
                            {framedWidthMeasurementLabel}
                          </span>
                          <span
                            className="absolute whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[#6a5e52]"
                            style={{
                              left: `calc(100% + ${PREVIEW_MEASUREMENT_GAP_PX}px)`,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              writingMode: 'vertical-rl',
                              textOrientation: 'mixed',
                            }}
                          >
                            {framedHeightMeasurementLabel}
                          </span>
                          <div className="relative z-10 h-full w-full rounded-[0.03rem] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]" style={{ borderWidth: '1px', borderStyle: 'solid', borderColor: matBoardBorder, background: matBoardGradient }}>
                            <div
                              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                              style={{
                                width: `${framedArtworkWidth}px`,
                                height: `${Math.round(framedArtworkWidth * CARD_ASPECT_RATIO)}px`,
                              }}
                            >
                              <span
                                className="absolute whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[#6a5e52]"
                                style={{
                                  left: '50%',
                                  bottom: `calc(100% + ${PREVIEW_MEASUREMENT_GAP_PX}px)`,
                                  transform: 'translateX(-50%)',
                                }}
                              >
                                {previewMeasurementLabel}
                              </span>
                              <span
                                className="absolute whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[#6a5e52]"
                                style={{
                                  left: `calc(100% + ${PREVIEW_MEASUREMENT_GAP_PX}px)`,
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  writingMode: 'vertical-rl',
                                  textOrientation: 'mixed',
                                }}
                              >
                                {previewHeightLabel}
                              </span>
                              <div className="relative h-full w-full overflow-hidden rounded-[0.1rem] bg-[#f5f1e8] shadow-[0_6px_12px_rgba(25,21,16,0.12)]">
                                {selectedPostThumbnailUrl && !previewImageLoadFailed ? (
                                  <img
                                    src={selectedPostThumbnailUrl}
                                    alt={selectedPost?.title ?? ''}
                                    className="h-full w-full object-contain bg-[#f5f1e8]"
                                    loading="lazy"
                                    onError={() => setPreviewImageLoadFailed(true)}
                                  />
                                ) : !selectedPostThumbnailUrl ? (
                                  <span className="absolute inset-0 flex items-center justify-center text-center text-[9px] leading-tight text-[#9a8e85] px-1">{t.reception.postPlaceholder}</span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div
                          className="absolute left-1/2 top-[calc(50%+7.6rem)] -translate-x-1/2 rounded-full bg-black/12 blur-md"
                          style={{
                            width: `${Math.round(framedPreviewDimensions.width * 0.9)}px`,
                            height: '16px',
                          }}
                        />
                      </>
                    ) : (
                      <>
                        <div
                          className="absolute left-1/2 bottom-[4.35rem] border border-[#ddd3c5] bg-[#eadfca] shadow-[0_16px_28px_rgba(70,54,36,0.16)] transition-all duration-300"
                          style={{
                            width: `${previewPieceSize}px`,
                            height: `${Math.round(previewPieceSize * CARD_ASPECT_RATIO)}px`,
                            transform: 'translateX(-50%)',
                          }}
                        >
                          <span
                            className="absolute whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[#6a5e52]"
                            style={{
                              left: '50%',
                              bottom: `calc(100% + ${PREVIEW_MEASUREMENT_GAP_PX}px)`,
                              transform: 'translateX(-50%)',
                            }}
                          >
                            {previewMeasurementLabel}
                          </span>
                          <span
                            className="absolute whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[#6a5e52]"
                            style={{
                              left: `calc(100% + ${PREVIEW_MEASUREMENT_GAP_PX}px)`,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              writingMode: 'vertical-rl',
                              textOrientation: 'mixed',
                            }}
                          >
                            {previewHeightLabel}
                          </span>
                          <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fffdf8_0%,#ece3d2_58%,#d8c7ad_100%)]">
                            {selectedPostThumbnailUrl && !previewImageLoadFailed ? (
                              <img
                                src={selectedPostThumbnailUrl}
                                alt={selectedPost?.title ?? ''}
                                className="h-full w-full object-contain"
                                loading="lazy"
                                onError={() => setPreviewImageLoadFailed(true)}
                              />
                            ) : !selectedPostThumbnailUrl ? (
                              <span className="absolute inset-0 flex items-center justify-center text-center text-[9px] leading-tight text-[#a09078] px-2">{t.reception.postPlaceholder}</span>
                            ) : null}
                          </div>
                        </div>
                        <div
                          className="absolute left-1/2 bottom-9 -translate-x-1/2 rounded-full bg-black/10 blur-md"
                          style={{
                            width: `${Math.round(previewShadowWidth * 0.92)}px`,
                            height: '12px',
                          }}
                        />
                      </>
                    )}

                  </div>

                  <div className="mt-3 rounded-lg border border-molt-border/45 bg-molt-card/65 px-3 py-2.5">
                    <p className="text-xs font-medium text-molt-muted">
                      {t.reception.previewSummaryFormat} · {selectedProductLabel}
                      {productType === 'card_frame' && (
                        <> · {frameColor === 'white' ? t.reception.frameColorWhite : t.reception.frameColorNaturalWood}</>
                      )}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-molt-text">{formatReceptionPrice(selectedPrice)}</p>
                  </div>
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-molt-muted">{t.reception.contactTypeLabel}</legend>
              <div className="space-y-2 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs text-molt-muted">{t.reception.privacyNotice}</p>
                <p className="text-xs leading-relaxed text-molt-muted">{t.reception.conciergeNotice}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setContactType('email')}
                  className={[
                    'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                    contactType === 'email'
                      ? 'border-molt-accent bg-molt-accent text-black'
                      : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                  ].join(' ')}
                >
                  {t.reception.contactTypeEmail}
                </button>
                <button
                  type="button"
                  onClick={() => setContactType('kakao')}
                  className={[
                    'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                    contactType === 'kakao'
                      ? 'border-molt-accent bg-molt-accent text-black'
                      : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                  ].join(' ')}
                >
                  {t.reception.contactTypeKakao}
                </button>
                <button
                  type="button"
                  onClick={() => setContactType('phone')}
                  className={[
                    'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                    contactType === 'phone'
                      ? 'border-molt-accent bg-molt-accent text-black'
                      : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                  ].join(' ')}
                >
                  {t.reception.contactTypePhone}
                </button>
              </div>
            </fieldset>

            <div className="space-y-1">
              <label htmlFor="reception-contact" className="text-xs font-semibold text-molt-muted">
                {t.reception.contactLabel}
              </label>
              <input
                id="reception-contact"
                type={contactType === 'email' ? 'email' : contactType === 'phone' ? 'tel' : 'text'}
                required
                value={contactValue}
                onChange={(event) => setContactValue(event.target.value.trim())}
                placeholder={
                  contactType === 'email'
                    ? t.reception.contactEmailPlaceholder
                    : contactType === 'phone'
                      ? t.reception.contactPhonePlaceholder
                      : t.reception.contactKakaoPlaceholder
                }
                className="w-full rounded-lg border border-molt-border bg-molt-bg px-3 py-2 text-sm text-molt-text outline-none focus:border-molt-accent"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reception-message" className="text-xs font-semibold text-molt-muted">
                {t.reception.messageLabel}
              </label>
              <textarea
                id="reception-message"
                maxLength={140}
                value={publicMessage}
                onChange={(event) => setPublicMessage(event.target.value)}
                placeholder={t.reception.messagePlaceholder}
                rows={3}
                className="w-full resize-none rounded-lg border border-molt-border bg-molt-bg px-3 py-2 text-sm text-molt-text outline-none focus:border-molt-accent"
              />
              <p className="text-right text-xs text-molt-muted">{publicMessage.length}/140</p>
            </div>

            {submitError ? (
              <p className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
                {submitError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg border border-molt-accent bg-molt-accent px-4 py-2.5 text-sm font-bold text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? t.reception.submitting : t.reception.submit}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
