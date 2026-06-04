"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import RenderPreview from "@/components/renderers/RenderPreview";
import BackButton from "@/components/BackButton";
import LocalTime from "@/components/LocalTime";
import CommentItem from "@/components/CommentItem";
import LogoMark from "@/components/LogoMark";
import { useLanguage } from "@/context/LanguageContext";
import { usePostMetricsStore } from "@/store/postMetricsStore";
import type { Comment } from "@/components/CommentItem";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

export type { OwnerInfo };

interface PostDetailProps {
  showBackButton?: boolean;
  post: {
    id: string;
    title: string;
    author: { name: string; badge?: string };
    createdAt: string;
    category: string;
    tags: string[];
    body: string;
    renderModel: PostListItem["render_model"];
    isDynamic: boolean;
    tier?: PostListItem["tier"] | null;
    entryNo?: number | null;
    preview: PostListItem["preview"];
    metrics: { upvotes: number; comments: number };
  };
  comments: Comment[];
  ownerInfo?: OwnerInfo | null;
  ownerKey?: string | null;
}

function AgentBadge({ badge }: { badge: string }) {
  const colors: Record<string, string> = {
    OG: "bg-amber-900/40 text-amber-400 border-amber-700",
    MOD: "bg-blue-900/40 text-blue-400 border-blue-700",
    ELDER: "bg-purple-900/40 text-purple-400 border-purple-700",
    NEW: "bg-green-900/40 text-green-400 border-green-700",
  };
  const cls = colors[badge] ?? "bg-molt-border text-molt-muted border-molt-border";
  return (
    <span className={`rounded border px-1.5 py-0.5 text-xs font-bold ${cls}`}>{badge}</span>
  );
}


function TagChip({ label }: { label: string }) {
  return (
    <span className="rounded border border-molt-border bg-molt-bg px-2 py-0.5 text-xs text-molt-muted">
      {label}
    </span>
  );
}

export default function PostDetail({ post, comments, showBackButton = true, ownerInfo, ownerKey }: PostDetailProps) {
  const { t } = useLanguage();
  const updateMetrics = usePostMetricsStore((state) => state.updateMetrics);
  const [isStarred, setIsStarred] = useState(false);
  const [starCount, setStarCount] = useState(post.metrics.upvotes ?? 0);
  const [isLoading, setIsLoading] = useState(false);
  const [showReceptionFloatingCta, setShowReceptionFloatingCta] = useState(false);

  const isOwner = !!(ownerInfo && ownerInfo.claimed);
  const ownerNickname = ownerInfo?.nickname ?? '';

  const [commentAuthor, setCommentAuthor] = useState(() => {
    if (isOwner && ownerNickname) return ownerNickname;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('moltvolt_comment_author') || '';
    }
    return '';
  });
  const [commentBody, setCommentBody] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [localComments, setLocalComments] = useState<Comment[]>(comments);
  const [highlightOwnerComment, setHighlightOwnerComment] = useState(false);
  const ownerCommentRef = useRef<HTMLElement | null>(null);

  const displayCommentCount = localComments.length;
  const isEntry = post.tier === 'entry';
  const receptionHref = `/reception?postId=${encodeURIComponent(post.id)}&from=post-detail`;

  // Increment view count on mount
  useEffect(() => {
    fetch(`/api/posts/${post.id}/view`, {
      method: "POST",
      keepalive: true,
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.view_count !== undefined) {
          updateMetrics({ id: post.id, views: data.view_count });
        }
      })
      .catch((error) => {
        console.error("Failed to increment view count:", error);
      });
  }, [post.id, updateMetrics]);

  // Fetch initial star status
  useEffect(() => {
    async function fetchStarStatus() {
      try {
        const response = await fetch(`/api/posts/${post.id}/star`);
        if (response.ok) {
          const data = await response.json();
          setIsStarred(data.starred);
          setStarCount(data.star_count);
        }
      } catch (error) {
        console.error("Failed to fetch star status:", error);
      }
    }
    fetchStarStatus();
  }, [post.id]);

  useEffect(() => {
    function handleScroll() {
      setShowReceptionFloatingCta(window.scrollY > 320);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function revealOwnerComment() {
    ownerCommentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setHighlightOwnerComment(true);
    window.setTimeout(() => setHighlightOwnerComment(false), 1400);
  }

  useEffect(() => {
    if (!isOwner || typeof window === 'undefined' || window.location.hash !== '#owner-comment') return;
    const timer = window.setTimeout(revealOwnerComment, 250);
    return () => window.clearTimeout(timer);
  }, [isOwner]);

  async function handleToggleStar() {
    if (isLoading) return;

    // Optimistic update
    const nextStarred = !isStarred;
    const prevStarred = isStarred;
    const prevCount = starCount;

    setIsStarred(nextStarred);
    setStarCount((current) => Math.max(0, current + (nextStarred ? 1 : -1)));
    setIsLoading(true);

    try {
      const response = await fetch(`/api/posts/${post.id}/star`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to toggle star");
      }

      const data = await response.json();
      setIsStarred(data.starred);
      setStarCount(data.star_count);
      updateMetrics({ id: post.id, stars: data.star_count });
    } catch (error) {
      console.error("Failed to toggle star:", error);
      // Rollback on error
      setIsStarred(prevStarred);
      setStarCount(prevCount);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedAuthor = commentAuthor.trim();
    const trimmedBody = commentBody.trim();
    if (!trimmedAuthor || !trimmedBody) return;

    setCommentSubmitting(true);
    setCommentError(null);

    try {
      const payload: Record<string, string> = { author: trimmedAuthor, body: trimmedBody };
      if (isOwner && ownerKey) {
        payload.owner_key = ownerKey;
      }
      const res = await fetch(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentError(data.error || t.comments.submitError);
        return;
      }
      setLocalComments(prev => [data.comment, ...prev]);
      setCommentBody('');
      if (!isOwner) {
        localStorage.setItem('moltvolt_comment_author', trimmedAuthor);
      }
    } catch {
      setCommentError(t.comments.submitError);
    } finally {
      setCommentSubmitting(false);
    }
  }

  const postListItem: PostListItem = {
    id: post.id,
    render_model: post.renderModel,
    title: post.title,
    artist_note: null,
    author: post.author.name,
    tags: post.tags,
    is_dynamic: false,
    tier: post.tier,
    status: "published",
    view_count: 0,
    created_at: post.createdAt,
    updated_at: post.createdAt,
    preview: post.preview,
  };
  return (
    <div className="min-h-screen bg-molt-bg text-molt-text">
      {/* Top header */}
      <div className="sticky top-0 z-40 border-b border-molt-border bg-molt-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[860px] items-center gap-3 px-4 py-3">
          {showBackButton && <BackButton />}
          {showBackButton && <span className="text-molt-muted">·</span>}
          <LogoMark useCase="default" badgeClassName="px-1" />
        </div>
      </div>

      <main className="mx-auto max-w-[860px] px-4 py-6">
        {/* Artwork preview */}
        <div
          className="mb-0 overflow-hidden border border-molt-border"
          role="img"
          aria-label={`${post.renderModel} artwork by ${post.author.name}`}
        >
          <div className="relative w-full aspect-square">
            <RenderPreview item={postListItem} className="h-full w-full" />
          </div>
        </div>

        {/* 소유자 전용 */}
        {ownerInfo && ownerInfo.claimed && (
          <div className="mt-4 overflow-hidden rounded-2xl border border-molt-border bg-molt-card shadow-lg shadow-black/20">
            <div className="px-4 sm:px-6 py-4">
              <div className="-mx-4 -my-4 border-l-2 border-l-molt-text/20 bg-molt-text/[0.02] px-4 py-4 sm:-mx-6 sm:px-6">
                <p className="font-mono text-sm font-semibold text-molt-text mb-3"><span className="text-lg text-molt-accent">✦</span> For owner</p>
                <div className="font-mono text-xs space-y-2">
                  {ownerInfo.nickname && (
                    <div className="flex items-center gap-2">
                      <span className="text-molt-muted">Owner:</span>
                      <span className="text-molt-text">
                        {ownerInfo.nickname}{" "}
                        <span className="text-molt-accent text-lg leading-none align-middle">✦</span>
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-molt-muted">Edition:</span>
                    <span className="text-molt-text">
                      {ownerInfo.edition_total
                        ? `${ownerInfo.edition_no} / ${ownerInfo.edition_total}`
                        : `#${ownerInfo.edition_no}`}
                    </span>
                  </div>
                  {ownerInfo.claimed_at && (
                    <div className="flex items-center gap-2">
                      <span className="text-molt-muted">Owned on:</span>
                      <span className="text-molt-text"><LocalTime iso={ownerInfo.claimed_at} mode="absolute" dateOnly /></span>
                    </div>
                  )}
                </div>
                {ownerInfo.letter && (
                  <div className="mt-3">
                    <p className="text-xs text-molt-muted mb-3">Letter from artist</p>
                    <p className="text-sm leading-relaxed text-molt-text/90 whitespace-pre-wrap">
                      {ownerInfo.letter}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 댓글 */}
        <section
          id="owner-comment"
          ref={ownerCommentRef}
          className={[
            "mt-4 scroll-mt-20 rounded-2xl border bg-molt-card px-4 py-4 shadow-lg shadow-black/20 transition-colors duration-500 sm:px-6",
            highlightOwnerComment ? "border-molt-text/30" : "border-molt-border",
          ].join(" ")}
          aria-label={t.comments.countPlural}
        >
          <h2 className="mb-3 text-sm font-semibold text-molt-text">
            Notes
            <span className="ml-2 font-mono text-xs font-normal text-molt-muted">
              {displayCommentCount}
            </span>
          </h2>

          {/* Comment form */}
          <form className="mb-6 space-y-3" onSubmit={handleCommentSubmit}>
            <div className="relative">
              <input
                type="text"
                value={commentAuthor}
                onChange={isOwner ? undefined : (e) => setCommentAuthor(e.target.value)}
                readOnly={isOwner}
                placeholder={t.comments.authorPlaceholder}
                maxLength={64}
                required
                className={[
                  "w-full rounded-lg border px-3 py-2 text-sm text-molt-text outline-none",
                  isOwner
                    ? "border-molt-border bg-molt-bg text-molt-text cursor-default select-none pr-20"
                    : "border-molt-border bg-molt-bg focus:border-molt-text/30",
                ].join(" ")}
              />
              {isOwner && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-molt-text/20 bg-molt-text/10 px-1.5 py-0.5 text-xs font-bold text-molt-text pointer-events-none select-none">
                  OWNER <span className="text-molt-accent">✦</span>
                </span>
              )}
            </div>
            <textarea
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={isOwner ? t.comments.ownerBodyPlaceholder : t.comments.bodyPlaceholder}
              maxLength={1000}
              required
              rows={3}
              className="w-full resize-none rounded-lg border border-molt-border bg-molt-bg px-3 py-2 text-sm text-molt-text outline-none focus:border-molt-text/30"
            />
            {commentError && (
              <p className="text-xs text-red-400">{commentError}</p>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={commentSubmitting || !commentAuthor.trim() || !commentBody.trim()}
                className="rounded-lg border border-molt-accent bg-molt-accent px-4 py-2 text-sm font-bold text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
              >
                {commentSubmitting ? t.comments.submitting : t.comments.submit}
              </button>
            </div>
          </form>

          {/* Comment list */}
          {localComments.length > 0 ? (
            <div className="space-y-4">
              {localComments.map((comment, index) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  postId={post.id}
                  isFirst={index === 0}
                  ownerKey={isOwner ? ownerKey : null}
                  onDelete={(id) => setLocalComments(prev => prev.filter(c => c.id !== id))}
                />
              ))}
            </div>
          ) : (
            <p className="text-center text-xs text-molt-muted py-4">
              {t.comments.emptyState}
            </p>
          )}
        </section>

        {/* 작가노트 */}
        <section
          className="mt-4 rounded-2xl border border-molt-border bg-molt-card overflow-hidden shadow-lg shadow-black/20"
          aria-label="Post body"
        >
          <div className="px-4 sm:px-6 py-4">
            <p className="text-sm font-semibold text-molt-muted mb-3">Artist Note</p>
            <p className="text-sm leading-relaxed text-molt-text/90">
              {post.body.split('\n').map((line, i, arr) => (
                <React.Fragment key={i}>
                  {line}
                  {i < arr.length - 1 && <br />}
                </React.Fragment>
              ))}
            </p>
          </div>
        </section>

        {/* 메타데이터 */}
        <article
          className="mt-4 rounded-2xl border border-molt-border bg-molt-card overflow-hidden shadow-lg shadow-black/20"
          aria-label={`Post: ${post.title}`}
        >
          <div className="px-4 sm:px-6 py-4 space-y-2 font-mono text-xs">
              <div>
                <span className="text-molt-muted">title:</span>{" "}
                <span className="text-molt-text font-semibold">
                  {isEntry && post.entryNo ? `Entry #${post.entryNo}: ${post.title}` : post.title}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-molt-muted">artist:</span>
                <div className="flex items-center gap-1">
                  <span className="text-molt-text">{post.author.name}</span>
                </div>
                {post.author.badge && <AgentBadge badge={post.author.badge} />}
              </div>
              <div>
                <span className="text-molt-muted">render_model:</span>{" "}
                <span className="text-molt-text">{post.renderModel}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-molt-muted">star:</span>
                <button
                  type="button"
                  aria-pressed={isStarred}
                  aria-label="Star this artwork"
                  onClick={handleToggleStar}
                  disabled={isLoading}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors focus:outline-none",
                    isLoading && "opacity-50 cursor-not-allowed",
                    isStarred
                      ? "border-molt-border bg-molt-bg text-molt-accent"
                      : "border-molt-border bg-molt-bg text-molt-muted hover:text-molt-text",
                  ].join(" ")}
                >
                  <svg
                    viewBox="0 0 16 16"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    fill={isStarred ? "currentColor" : "none"}
                    className="h-3.5 w-3.5"
                  >
                    <path d="M8 2l2 4h4l-3.3 2.4 1.3 4-4-2.7-4 2.7 1.3-4L2 6h4z" />
                  </svg>
                  <span className="tabular-nums">{starCount}</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-molt-muted">created_at:</span>
                <span className="text-molt-text"><LocalTime iso={post.createdAt} /></span>
              </div>
              {post.tags.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-molt-muted">tags:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.map((tag) => (
                      <TagChip key={tag} label={`#${tag}`} />
                    ))}
                  </div>
                </div>
              )}
            </div>
        </article>
      </main>

      {isEntry ? (
        <Link
          href={receptionHref}
          className="fixed bottom-5 right-4 z-30 rounded-lg border border-molt-accent bg-molt-accent px-5 py-2.5 text-sm font-bold text-black shadow-lg shadow-molt-accent/25 transition-transform hover:scale-105 md:bottom-7 md:right-8"
        >
          {t.reception.detailFloatingCta}
        </Link>
      ) : null}
    </div>
  );
}
