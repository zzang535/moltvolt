"use client";

import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { formatReceptionPrice, getReceptionPrice } from '@/lib/reception-product';
import type {
  CreateReceptionRequestResponse,
  ReceptionContactType,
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
}

const SIZE_OPTIONS: ReceptionSizeCm[] = ['15', '20', '30'];
const PRODUCT_TYPE_OPTIONS: ReceptionProductType[] = ['object', 'framed'];
const FRAMED_PAPER_DIMENSIONS_CM: Record<ReceptionSizeCm, { width: number; height: number }> = {
  '15': { width: 20.1, height: 28.6 },
  '20': { width: 28.6, height: 40.9 },
  '30': { width: 40.9, height: 58.4 },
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

function formatPreviewCm(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

export default function RequestFormSheet({
  postOptions,
  initialPostId,
  openOnMount = false,
  onCreated,
}: RequestFormSheetProps) {
  const { t } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [postId, setPostId] = useState(initialPostId ?? '');
  const [nickname, setNickname] = useState('');
  const [sizeCm, setSizeCm] = useState<ReceptionSizeCm>('20');
  const [productType, setProductType] = useState<ReceptionProductType>('object');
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
  const selectedProductLabel = productType === 'object' ? t.reception.productTypeObject : t.reception.productTypeFramed;
  const previewMeasurementLabel = `${sizeCm} cm`;
  const framedPaperDimensionsCm = FRAMED_PAPER_DIMENSIONS_CM[sizeCm];
  const previewPxPerCm = isWidePreview ? PREVIEW_PX_PER_CM_DESKTOP : PREVIEW_PX_PER_CM_MOBILE;
  const previewPieceSize = Math.round(Number(sizeCm) * previewPxPerCm);
  const framedPaperWidth = Math.round(framedPaperDimensionsCm.width * previewPxPerCm);
  const framedPaperHeight = Math.round(framedPaperDimensionsCm.height * previewPxPerCm);
  const framedOuterBorder = Math.round(FRAMED_BORDER_CM * previewPxPerCm);
  const framedOuterWidthCm = framedPaperDimensionsCm.width + FRAMED_BORDER_CM * 2;
  const framedOuterHeightCm = framedPaperDimensionsCm.height + FRAMED_BORDER_CM * 2;
  const framedPreviewDimensions = {
    width: framedPaperWidth + framedOuterBorder * 2,
    height: framedPaperHeight + framedOuterBorder * 2,
  };
  const previewShadowWidth = Math.round(previewPieceSize * (productType === 'framed' ? 1.08 : 0.96));
  const framedArtworkWidth = previewPieceSize;
  const framedWidthMeasurementLabel = `${formatPreviewCm(framedOuterWidthCm)} cm`;
  const framedHeightMeasurementLabel = `${formatPreviewCm(framedOuterHeightCm)} cm`;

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
    setSizeCm('20');
    setProductType('object');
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
        className="fixed bottom-4 left-4 right-4 z-40 rounded-full border border-molt-accent bg-molt-accent px-5 py-3 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.01] md:left-auto md:right-8 md:bottom-8 md:w-auto"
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
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setSizeCompareOpen(false)}
        >
          <div
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-molt-bg border border-molt-border/50 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 헤더 */}
            <div className="flex items-center justify-between mb-5">
              <p className="text-sm font-semibold text-molt-text">{t.reception.previewAllSizesLabel}</p>
              <button
                type="button"
                onClick={() => setSizeCompareOpen(false)}
                className="text-xs text-molt-muted hover:text-molt-text px-2 py-1 rounded border border-molt-border/40 hover:border-molt-border/70 transition-colors"
              >
                {t.reception.previewAllSizesClose}
              </button>
            </div>

            {/* 3컬럼 비교 */}
            <div className="grid grid-cols-3 gap-4">
              {(['15', '20', '30'] as ReceptionSizeCm[]).map((size, i) => {
                const label = ['S', 'M', 'L'][i];
                const paperDim = FRAMED_PAPER_DIMENSIONS_CM[size];
                const pxPerCm = 5.5;
                const borderPx = Math.round(FRAMED_BORDER_CM * pxPerCm);
                const artworkPx = Math.round(Number(size) * pxPerCm);
                const totalW = Math.round(paperDim.width * pxPerCm) + borderPx * 2;
                const totalH = Math.round(paperDim.height * pxPerCm) + borderPx * 2;
                const outerW = (paperDim.width + FRAMED_BORDER_CM * 2).toFixed(1);
                const outerH = (paperDim.height + FRAMED_BORDER_CM * 2).toFixed(1);

                return (
                  <div key={size} className="flex flex-col items-center gap-3">
                    {/* 라벨 */}
                    <p className="text-xs font-semibold text-molt-muted">{label} · {size} cm</p>

                    {/* 갤러리 배경 영역 */}
                    <div
                      className="relative flex items-center justify-center rounded-lg bg-[linear-gradient(180deg,#faf8f2_0%,#f1ede4_68%,#ddd4c3_100%)]"
                      style={{ width: '100%', aspectRatio: '1 / 1.4' }}
                    >
                      {/* 액자 */}
                      <div
                        className="rounded-[0.08rem] bg-[linear-gradient(135deg,#dac9ad_0%,#c6af90_22%,#e8dcc6_52%,#b89c79_100%)] shadow-[0_8px_20px_rgba(36,27,20,0.22)]"
                        style={{
                          width: `${totalW}px`,
                          height: `${totalH}px`,
                          padding: `${borderPx}px`,
                        }}
                      >
                        {/* 마트보드 */}
                        <div className="w-full h-full bg-[#f5f0e8] flex items-center justify-center">
                          {/* artwork 영역 */}
                          <div
                            className="bg-[#c8c0b4]"
                            style={{ width: `${artworkPx}px`, height: `${artworkPx}px` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* 수치 */}
                    <div className="w-full text-[10px] text-molt-muted space-y-0.5">
                      <p>artwork <span className="text-molt-text">{size} × {size} cm</span></p>
                      <p>외경 <span className="text-molt-text">{outerW} × {outerH} cm</span></p>
                      <p>paper <span className="text-molt-text">{paperDim.width} × {paperDim.height} cm</span></p>
                    </div>
                  </div>
                );
              })}
            </div>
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
            'absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-molt-border bg-molt-card p-4 shadow-2xl transition-transform duration-300 sm:p-6',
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
                      className="h-full w-full object-cover"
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
                      <span className="block whitespace-nowrap">{size} × {size} cm</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-molt-muted">{t.reception.productTypeLabel}</legend>
              <div className="space-y-1 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs leading-relaxed text-molt-muted">
                  {t.reception.productTypeObject} · {t.reception.productTypeObjectDesc}
                </p>
                <p className="text-xs leading-relaxed text-molt-muted">
                  {t.reception.productTypeFramed} · {t.reception.productTypeFramedDesc}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PRODUCT_TYPE_OPTIONS.map((option) => {
                  const active = productType === option;
                  const title = option === 'object' ? t.reception.productTypeObject : t.reception.productTypeFramed;

                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setProductType(option)}
                      className={[
                        'rounded-lg border px-3 py-3 text-left transition-colors',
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
              <div className="overflow-hidden rounded-xl border border-molt-border/55 bg-molt-bg/35">
                <div className="border-b border-molt-border/55 px-3 py-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-molt-muted">{t.reception.previewLabel}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-molt-muted">{t.reception.previewHint}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSizeCompareOpen(true)}
                    className="shrink-0 mt-0.5 text-[10px] text-molt-muted hover:text-molt-text px-2 py-1 rounded border border-molt-border/40 hover:border-molt-border/70 transition-colors whitespace-nowrap"
                  >
                    {t.reception.previewAllSizes}
                  </button>
                </div>

                <div className="px-3 pb-3 pt-3">
                  <div className="relative aspect-square overflow-hidden rounded-lg border border-molt-border/45 bg-[linear-gradient(180deg,#faf8f2_0%,#f1ede4_68%,#ddd4c3_100%)]">
                    <div className="absolute inset-x-0 top-0 h-16 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.75),transparent_70%)]" />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(180deg,rgba(110,96,75,0.08),rgba(110,96,75,0.2))]" />
                    <div className="absolute inset-x-0 bottom-16 h-px bg-black/10" />

                    {productType === 'framed' ? (
                      <>
                        <div
                          className="absolute left-1/2 top-1/2 rounded-[0.08rem] bg-[linear-gradient(135deg,#dac9ad_0%,#c6af90_22%,#e8dcc6_52%,#b89c79_100%)] p-[8px] shadow-[0_24px_40px_rgba(36,27,20,0.18)] transition-all duration-300"
                          style={{
                            width: `${framedPreviewDimensions.width}px`,
                            height: `${framedPreviewDimensions.height}px`,
                            padding: `${framedOuterBorder}px`,
                            transform: 'translate(-50%, -50%)',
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
                          <div className="relative h-full w-full rounded-[0.03rem] border border-[#efe6d9] bg-[linear-gradient(180deg,#f6f4ef_0%,#fbfbf9_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                            <div
                              className="absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2"
                              style={{
                                width: `${framedArtworkWidth}px`,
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
                                {previewMeasurementLabel}
                              </span>
                              <div className="h-full w-full overflow-hidden rounded-[0.1rem] bg-[#f5f1e8] shadow-[0_6px_12px_rgba(25,21,16,0.12)]">
                                {selectedPostThumbnailUrl && !previewImageLoadFailed ? (
                                  <img
                                    src={selectedPostThumbnailUrl}
                                    alt={selectedPost?.title ?? ''}
                                    className="h-full w-full object-contain bg-[#f5f1e8]"
                                    loading="lazy"
                                    onError={() => setPreviewImageLoadFailed(true)}
                                  />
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
                            height: `${previewPieceSize}px`,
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
                            {previewMeasurementLabel}
                          </span>
                          <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fffdf8_0%,#ece3d2_58%,#d8c7ad_100%)]">
                            {selectedPostThumbnailUrl && !previewImageLoadFailed ? (
                              <img
                                src={selectedPostThumbnailUrl}
                                alt={selectedPost?.title ?? ''}
                                className="h-full w-full object-cover"
                                loading="lazy"
                                onError={() => setPreviewImageLoadFailed(true)}
                              />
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
                      {t.reception.previewSummarySize} · {sizeCm} × {sizeCm} cm
                    </p>
                    <p className="mt-1 text-xs font-medium text-molt-muted">
                      {t.reception.previewSummaryFormat} · {selectedProductLabel}
                    </p>
                    {productType === 'framed' ? (
                      <p className="mt-1 text-xs font-medium text-molt-muted">
                        {t.reception.previewSummaryFrameSize} · {formatPreviewCm(framedOuterWidthCm)} × {formatPreviewCm(framedOuterHeightCm)} cm
                      </p>
                    ) : null}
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
