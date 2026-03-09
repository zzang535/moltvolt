"use client";

import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type {
  CreateReceptionRequestResponse,
  ReceptionContactType,
  ReceptionPostOption,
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
  const [contactType, setContactType] = useState<ReceptionContactType>('email');
  const [contactValue, setContactValue] = useState('');
  const [publicMessage, setPublicMessage] = useState('');

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [thumbnailLoadFailed, setThumbnailLoadFailed] = useState(false);

  const hasInitialPost = useMemo(
    () => !!initialPostId && postOptions.some((option) => option.id === initialPostId),
    [initialPostId, postOptions]
  );
  const selectedPost = useMemo(
    () => postOptions.find((option) => option.id === postId) ?? null,
    [postId, postOptions]
  );
  const selectedPostThumbnailUrl = postId ? `/api/posts/${encodeURIComponent(postId)}/image?kind=thumb` : null;

  useEffect(() => {
    if (hasInitialPost && initialPostId) {
      setPostId(initialPostId);
    }
  }, [hasInitialPost, initialPostId]);

  useEffect(() => {
    if (!openOnMount) return;
    if (!hasInitialPost) return;
    setIsOpen(true);
  }, [openOnMount, hasInitialPost]);

  useEffect(() => {
    setThumbnailLoadFailed(false);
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
                <ul className="space-y-0.5 text-xs text-molt-muted">
                  <li>{t.reception.sizeGuideLine15}</li>
                  <li>{t.reception.sizeGuideLine20}</li>
                  <li>{t.reception.sizeGuideLine30}</li>
                </ul>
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
                      {size} x {size} cm
                    </button>
                  );
                })}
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
