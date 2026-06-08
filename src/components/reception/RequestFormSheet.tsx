"use client";

import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { formatReceptionPrice, getReceptionPrice } from '@/lib/reception-product';
import type {
  ReceptionPostOption,
  ReceptionSizeMm,
} from '@/types/reception';

interface RequestFormSheetProps {
  postOptions: ReceptionPostOption[];
  initialPostId?: string | null;
  openOnMount?: boolean;
  onRegisterOpen?: (openFn: () => void) => void;
}

const SIZE_OPTIONS: ReceptionSizeMm[] = ['220', '325'];
const SIZE_LABELS: Record<ReceptionSizeMm, string> = { '220': 'S', '325': 'M' };
const SIZE_HEIGHT_MM: Record<ReceptionSizeMm, string> = { '220': '220', '325': '325' };
const CARD_ASPECT_RATIO = 1;
const FRAMED_PAPER_DIMENSIONS_MM: Record<ReceptionSizeMm, { width: number; height: number }> = {
  '220': { width: 286, height: 409 },
  '325': { width: 409, height: 584 },
};
const FRAMED_CARD_SIZE_MM: Record<ReceptionSizeMm, number> = {
  '220': 220,
  '325': 325,
};
const PREVIEW_PX_PER_CM_MOBILE = 4.2;
const PREVIEW_PX_PER_CM_DESKTOP = PREVIEW_PX_PER_CM_MOBILE * 2;
const FRAMED_BORDER_CM = 1.8;
const PREVIEW_MEASUREMENT_GAP_PX = 0;

// QR 매트릭스 — placeholder URL: https://moltvolt.xyz/posts/sample?key=demo
// qrcode npm 패키지로 추출한 29x29 모듈 매트릭스 (errorCorrectionLevel: M)
const QR_MATRIX: number[][] = [[1,1,1,1,1,1,1,0,1,0,0,0,0,1,1,0,1,1,1,1,1,0,1,1,1,1,1,1,1],[1,0,0,0,0,0,1,0,1,0,1,1,1,0,1,0,1,0,1,0,1,0,1,0,0,0,0,0,1],[1,0,1,1,1,0,1,0,0,0,0,0,0,1,1,0,0,0,1,1,0,0,1,0,1,1,1,0,1],[1,0,1,1,1,0,1,0,1,0,1,0,0,1,0,1,0,1,0,0,1,0,1,0,1,1,1,0,1],[1,0,1,1,1,0,1,0,0,1,0,1,1,1,0,1,1,1,1,1,0,0,1,0,1,1,1,0,1],[1,0,0,0,0,0,1,0,0,0,0,1,0,1,1,0,0,1,0,1,1,0,1,0,0,0,0,0,1],[1,1,1,1,1,1,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,1,1,1,1,1,1],[0,0,0,0,0,0,0,0,1,1,0,1,1,0,0,1,0,1,1,1,0,0,0,0,0,0,0,0,0],[1,0,1,1,0,1,1,1,0,0,0,1,0,0,1,1,1,1,1,0,0,0,1,0,0,1,0,1,1],[0,1,0,1,1,1,0,0,1,0,1,0,0,0,0,0,1,0,0,1,0,0,1,1,1,0,0,0,1],[0,1,1,1,0,0,1,0,0,1,1,1,1,0,0,0,1,1,1,0,1,1,0,1,0,0,1,1,0],[1,0,0,1,0,0,0,1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,1,0,0,0,0,1],[1,0,0,1,1,1,1,0,0,1,1,0,0,1,1,0,1,1,0,1,1,0,0,1,0,1,1,0,0],[0,0,1,1,0,0,0,1,1,1,0,1,1,0,1,1,0,1,1,1,0,0,1,0,0,0,1,1,1],[0,0,0,0,1,1,1,1,0,1,1,0,1,1,1,0,0,1,0,1,1,1,0,0,0,0,1,1,1],[0,0,0,0,1,0,0,1,0,0,0,0,0,0,1,1,1,0,0,0,0,0,1,1,0,0,0,1,0],[1,1,1,0,0,1,1,1,0,1,1,1,0,1,0,0,0,0,0,1,0,1,0,1,1,1,0,1,0],[0,0,0,1,1,0,0,1,1,1,1,1,1,0,0,1,0,1,0,0,1,0,0,1,0,1,1,1,0],[1,0,1,0,0,0,1,1,1,0,1,0,1,0,1,1,0,1,0,0,0,0,1,1,0,0,1,0,0],[0,0,1,1,0,0,0,1,0,1,0,0,1,0,0,0,1,1,1,0,1,0,0,0,1,0,1,0,0],[0,1,1,1,0,0,1,0,1,1,1,0,0,0,1,1,1,1,1,0,1,1,1,1,1,1,1,0,0],[0,0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,1,0,0,1,1,0,0,0,1,1,1,1,1],[1,1,1,1,1,1,1,0,1,0,1,1,0,1,0,0,0,0,0,1,1,0,1,0,1,1,0,1,0],[1,0,0,0,0,0,1,0,1,0,0,0,1,1,1,0,1,0,1,0,1,0,0,0,1,1,0,0,0],[1,0,1,1,1,0,1,0,0,1,0,1,1,0,0,1,1,1,0,0,1,1,1,1,1,0,1,1,1],[1,0,1,1,1,0,1,0,1,1,1,1,0,0,1,1,1,1,0,0,0,1,0,1,1,1,0,0,1],[1,0,1,1,1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,0,1,1,0,1,0,0,1,0,1],[1,0,0,0,0,0,1,0,0,1,1,0,0,0,1,1,1,0,0,0,1,0,0,1,1,1,0,1,0],[1,1,1,1,1,1,1,0,1,0,0,1,0,0,0,1,0,0,1,0,1,0,0,0,1,0,0,1,0]];

// QR 박스 규격 (PIECE-TAG.md 기준)
const QR_BOX_MM = 17.6;   // 박스 외부 노출 영역
const QR_INSET_MM = 2;     // 프레임 모서리에서 안쪽 여백
const KAKAO_CHANNEL_CHAT_URL = 'http://pf.kakao.com/_XhGnX/chat';

function QrTagPreview({ pxPerMm }: { pxPerMm: number }) {
  const boxPx = Math.round(QR_BOX_MM * pxPerMm);
  const paddingPx = Math.round(1 * pxPerMm);
  const qrPx = boxPx - paddingPx * 2;
  const n = QR_MATRIX.length; // 29
  const cellPx = qrPx / n;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: `${Math.round(QR_INSET_MM * pxPerMm)}px`,
        left: `${Math.round(QR_INSET_MM * pxPerMm)}px`,
        width: `${boxPx}px`,
        height: `${boxPx}px`,
        background: '#ffffff',
        padding: `${paddingPx}px`,
        boxSizing: 'border-box',
      }}
    >
      <svg
        width={qrPx}
        height={qrPx}
        viewBox={`0 0 ${n} ${n}`}
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="crispEdges"
      >
        {QR_MATRIX.map((row, rowIdx) =>
          row.map((cell, colIdx) =>
            cell === 1 ? (
              <rect
                key={`${rowIdx}-${colIdx}`}
                x={colIdx}
                y={rowIdx}
                width={1}
                height={1}
                fill="#000000"
              />
            ) : null
          )
        )}
      </svg>
    </div>
  );
}

export default function RequestFormSheet({
  postOptions,
  initialPostId,
  openOnMount = false,
  onRegisterOpen,
}: RequestFormSheetProps) {
  const { t } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    onRegisterOpen?.(() => setIsOpen(true));
  }, [onRegisterOpen]);
  const [postId, setPostId] = useState(initialPostId ?? '');
  const [sizeMm, setSizeMm] = useState<ReceptionSizeMm>('220');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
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
  const kakaoRequestMessage = useMemo(() => {
    if (!selectedPost) return '';
    return [
      t.reception.kakaoRequestMessageIntro,
      `${t.reception.kakaoRequestMessageArtwork}: ${selectedPost.title}`,
      `${t.reception.kakaoRequestMessageSize}: ${SIZE_LABELS[sizeMm]} (${sizeMm}mm)`,
      `${t.reception.kakaoRequestMessageFrameColor}: ${t.reception.frameColorWhite}`,
    ].join('\n');
  }, [selectedPost, sizeMm, t.reception.frameColorWhite, t.reception.kakaoRequestMessageArtwork, t.reception.kakaoRequestMessageFrameColor, t.reception.kakaoRequestMessageIntro, t.reception.kakaoRequestMessageSize]);
  const selectedPostThumbnailUrl = postId ? `/api/posts/${encodeURIComponent(postId)}/image?kind=thumb` : null;
  const selectedPrice = getReceptionPrice(sizeMm);
  const previewMeasurementLabel = `${sizeMm} mm`;
  const previewHeightLabel = `${SIZE_HEIGHT_MM[sizeMm]} mm`;
  const framedPaperDimensionsMm = FRAMED_PAPER_DIMENSIONS_MM[sizeMm];
  // preview constants use px/mm (previously px/cm); values scaled by 0.1
  const previewPxPerMm = isWidePreview ? PREVIEW_PX_PER_CM_DESKTOP / 10 : PREVIEW_PX_PER_CM_MOBILE / 10;
  const previewPieceSize = Math.round(Number(sizeMm) * previewPxPerMm);
  const framedPreviewPieceSize = Math.round(FRAMED_CARD_SIZE_MM[sizeMm] * previewPxPerMm);
  const framedPaperWidth = Math.round(framedPaperDimensionsMm.width * previewPxPerMm);
  const framedPaperHeight = Math.round(framedPaperDimensionsMm.height * previewPxPerMm);
  const framedOuterBorder = Math.round(FRAMED_BORDER_CM * 10 * previewPxPerMm);
  const framedOuterWidthMm = framedPaperDimensionsMm.width + FRAMED_BORDER_CM * 10 * 2;
  const framedOuterHeightMm = framedPaperDimensionsMm.height + FRAMED_BORDER_CM * 10 * 2;
  const framedPreviewDimensions = {
    width: framedPaperWidth + framedOuterBorder * 2,
    height: framedPaperHeight + framedOuterBorder * 2,
  };
  const previewShadowWidth = Math.round(previewPieceSize * 1.08);
  const frameGradient = 'linear-gradient(135deg,#ffffff 0%,#f5f5f5 50%,#ebebeb 100%)';
  const matBoardColor = '#f5f0e8';
  const matBoardGradient = 'linear-gradient(180deg,#f6f4ef 0%,#fbfbf9 100%)';
  const matBoardBorder = '#efe6d9';
  const framedArtworkWidth = framedPreviewPieceSize;
  const framedWidthMeasurementLabel = `${Math.round(framedOuterWidthMm)} mm`;
  const framedHeightMeasurementLabel = `${Math.round(framedOuterHeightMm)} mm`;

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
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  async function handleCopyRequestMessage() {
    if (!kakaoRequestMessage) {
      setCopyFeedback(t.reception.validationPostRequired);
      return;
    }

    try {
      await navigator.clipboard.writeText(kakaoRequestMessage);
      setCopyFeedback(t.reception.kakaoCopySuccess);
    } catch {
      setCopyFeedback(t.reception.kakaoCopyFailed);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 left-4 right-4 z-40 rounded-lg border border-molt-accent bg-molt-accent px-5 py-3 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.01] md:hidden"
      >
        {t.reception.requestButton}
      </button>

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
              const pxPerMm = 0.65;
              const sizes = SIZE_OPTIONS;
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
                <div>
                  {/* Framed */}
                  <div>
                    <GallerySpace gap="gap-10">
                      {sizes.map((size) => {
                        const paperDim = FRAMED_PAPER_DIMENSIONS_MM[size];
                        const borderPx = Math.round(FRAMED_BORDER_CM * 10 * pxPerMm);
                        const artworkPx = Math.round(FRAMED_CARD_SIZE_MM[size] * pxPerMm);
                        const totalW = Math.round(paperDim.width * pxPerMm) + borderPx * 2;
                        const totalH = Math.round(paperDim.height * pxPerMm) + borderPx * 2;
                        const outerW = Math.round(paperDim.width + FRAMED_BORDER_CM * 10 * 2);
                        const outerH = Math.round(paperDim.height + FRAMED_BORDER_CM * 10 * 2);
                        return (
                          <div key={size} className="flex flex-col items-center gap-2">
                            {/* 액자 박스가 기준점 */}
                            <div
                              className="relative rounded-[0.08rem] shadow-[0_12px_28px_rgba(0,0,0,0.12)]"
                              style={{ width: `${totalW}px`, height: `${totalH}px`, padding: `${borderPx}px`, marginTop: '18px', background: frameGradient }}
                            >
                              {/* 액자 외경 라벨 */}
                              <span style={{ ...labelStyle, left: '50%', bottom: '100%', transform: 'translateX(-50%)' }}>
                                {outerW} mm
                              </span>
                              <span style={{ ...labelStyle, left: '100%', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                                {outerH} mm
                              </span>
                              {/* 마트보드 */}
                              <div className="relative z-10 w-full h-full flex items-center justify-center" style={{ backgroundColor: matBoardColor }}>
                                <QrTagPreview pxPerMm={pxPerMm} />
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
                                    {FRAMED_CARD_SIZE_MM[size]} mm
                                  </span>
                                  <span style={{ ...labelStyle, left: '100%', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                                    {FRAMED_CARD_SIZE_MM[size]} mm
                                  </span>
                                </div>
                              </div>
                            </div>
                            {/* S/M: 액자 너비 기준 중앙 */}
                            <span style={{ display: 'block', width: `${totalW}px`, textAlign: 'center', fontSize: '10px', fontWeight: 600, color: '#8a7a68' }}>
                              {SIZE_LABELS[size]}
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

          <div className="space-y-6">
            <div className="space-y-1">
              <label htmlFor="reception-post" className="text-xs font-semibold text-molt-muted">
                {t.reception.postLabel}
              </label>
              <select
                id="reception-post"
                className="w-full rounded-lg border border-molt-border bg-molt-bg h-[42px] px-3 text-sm text-molt-text outline-none focus:border-molt-accent"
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
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-molt-muted">{t.reception.sizeLabel}</legend>
              <div className="space-y-2 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs text-molt-muted">{t.reception.sizeGuideIntro}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SIZE_OPTIONS.map((size) => {
                  const active = sizeMm === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSizeMm(size)}
                      className={[
                        'h-[42px] rounded-lg border px-3 text-sm font-semibold transition-colors',
                        active
                          ? 'border-molt-accent bg-molt-accent text-black'
                          : 'border-molt-border bg-molt-bg text-molt-text hover:border-molt-accent/50',
                      ].join(' ')}
                    >
                      <span className="block whitespace-nowrap">{SIZE_LABELS[size]} ({size}mm)</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-1">
              <legend className="text-xs font-semibold text-molt-muted">{t.reception.previewLabel}</legend>
              <div className="flex items-center justify-between gap-2 rounded-md border border-molt-border/45 bg-molt-bg/30 px-3 py-2">
                <p className="text-xs leading-relaxed text-molt-muted">{t.reception.previewHint}</p>
                <button
                  type="button"
                  onClick={() => setSizeCompareOpen(true)}
                  className="hidden min-[968px]:block shrink-0 text-[10px] text-molt-muted hover:text-molt-text px-2 py-1 rounded border border-molt-border/40 hover:border-molt-border/70 transition-colors whitespace-nowrap"
                >
                  {t.reception.previewAllSizes}
                </button>
              </div>
              <div className="overflow-hidden rounded-xl border border-molt-border/55 bg-molt-bg/35">
                <div className="px-3 pb-3 pt-3">
                  <div className="relative overflow-hidden rounded-lg border border-molt-border/45 bg-[linear-gradient(180deg,#faf8f2_0%,#f1ede4_68%,#ddd4c3_100%)]" style={{ aspectRatio: '1' }}>
                    <div className="absolute inset-x-0 top-0 h-16 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.75),transparent_70%)]" />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(180deg,rgba(110,96,75,0.08),rgba(110,96,75,0.2))]" />
                    <div className="absolute inset-x-0 bottom-16 h-px bg-black/10" />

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
                          <QrTagPreview pxPerMm={previewPxPerMm} />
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

                  </div>

                  <div className="mt-3 rounded-lg border border-molt-border/45 bg-molt-card/65 px-3 py-2.5">
                    <p className="text-xs font-medium text-molt-muted">
                      {selectedPost?.title ?? t.reception.postPlaceholder} · {SIZE_LABELS[sizeMm]} · {t.reception.frameColorWhite}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-molt-text">{formatReceptionPrice(selectedPrice)}</p>
                  </div>
                </div>
              </div>
            </fieldset>

            <div className="space-y-1 rounded-lg border border-molt-border bg-molt-bg/35 px-3 py-3">
              <p className="text-[11px] leading-relaxed text-molt-muted">{t.reception.sizeGuideOutro}</p>
              <p className="text-[11px] leading-relaxed text-molt-muted">{t.reception.printColorNote}</p>
            </div>

            <div className="space-y-3 rounded-lg border border-molt-border bg-molt-bg/35 px-3 py-3">
              <p className="text-[11px] leading-relaxed text-molt-muted">{t.reception.kakaoChatGuide}</p>
              <pre className="min-h-[86px] whitespace-pre-wrap rounded-lg border border-molt-border/55 bg-black/25 px-3 py-2 text-xs leading-relaxed text-molt-text">
                {kakaoRequestMessage || t.reception.kakaoRequestMessagePlaceholder}
              </pre>
              <button
                type="button"
                onClick={handleCopyRequestMessage}
                disabled={!kakaoRequestMessage}
                className="relative inline-flex h-[38px] w-full items-center justify-center overflow-hidden rounded-lg border border-molt-border bg-molt-card px-3 text-xs font-bold text-molt-text transition-colors hover:border-molt-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  className={[
                    'inline-flex items-center justify-center gap-1.5 transition-opacity duration-150',
                    copyFeedback ? 'opacity-0' : 'opacity-100',
                  ].join(' ')}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                  >
                    <rect x="5.5" y="4.5" width="7" height="8.5" rx="1.2" />
                    <path d="M3.5 10.5H3a1.2 1.2 0 0 1-1.2-1.2V3A1.2 1.2 0 0 1 3 1.8h5.3A1.2 1.2 0 0 1 9.5 3v.5" />
                  </svg>
                  {t.reception.kakaoCopyCta}
                </span>
                <span
                  aria-live="polite"
                  className={[
                    'pointer-events-none absolute inset-0 inline-flex items-center justify-center px-3 text-center transition-opacity duration-150',
                    copyFeedback ? 'opacity-100' : 'opacity-0',
                  ].join(' ')}
                >
                  {copyFeedback}
                </span>
              </button>
              <a
                href={KAKAO_CHANNEL_CHAT_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-[42px] w-full items-center justify-center rounded-lg border border-[#FEE500] bg-[#FEE500] px-3 text-sm font-bold text-black transition-transform hover:scale-[1.01]"
              >
                {t.reception.kakaoChatCta}
              </a>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
