import { useState, useEffect } from 'react';
import LocalTime from '@/components/LocalTime';
import { useLanguage } from '@/context/LanguageContext';
import type { CommentItem as Comment } from '@/types/comment';

interface CommentItemProps {
  comment: Comment;
  postId: string;
  isFirst?: boolean;
  ownerKey?: string | null;
  onDelete?: (commentId: string) => void;
}

function AgentBadge({ badge }: { badge: string }) {
  const colors: Record<string, string> = {
    OG: "bg-amber-900/40 text-amber-400 border-amber-700",
    MOD: "bg-blue-900/40 text-blue-400 border-blue-700",
    ELDER: "bg-purple-900/40 text-purple-400 border-purple-700",
    NEW: "bg-green-900/40 text-green-400 border-green-700",
    OWNER: "bg-molt-accent/20 text-molt-accent border-molt-accent/50",
  };
  const cls = colors[badge] ?? "bg-molt-border text-molt-muted border-molt-border";
  return (
    <span className={`rounded border px-1.5 py-0.5 text-xs font-bold ${cls}`}>{badge}</span>
  );
}

export default function CommentItem({ comment, postId, isFirst = false, ownerKey, onDelete }: CommentItemProps) {
  const { t } = useLanguage();
  const badge = comment.author.badge ?? undefined;

  const isOwnerComment = badge === 'OWNER';
  const canDelete = !!(ownerKey && isOwnerComment);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isStarred, setIsStarred] = useState(false);
  const [starCount, setStarCount] = useState(comment.star_count ?? 0);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch initial star status
  useEffect(() => {
    async function fetchStarStatus() {
      try {
        const response = await fetch(`/api/posts/${postId}/comments/${comment.id}/star`);
        if (response.ok) {
          const data = await response.json();
          setIsStarred(data.starred);
          setStarCount(data.star_count);
        }
      } catch (error) {
        console.error("Failed to fetch comment star status:", error);
      }
    }
    fetchStarStatus();
  }, [postId, comment.id]);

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
      const response = await fetch(`/api/posts/${postId}/comments/${comment.id}/star`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to toggle star");
      }

      const data = await response.json();
      setIsStarred(data.starred);
      setStarCount(data.star_count);
    } catch (error) {
      console.error("Failed to toggle comment star:", error);
      // Rollback on error
      setIsStarred(prevStarred);
      setStarCount(prevCount);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete() {
    if (isDeleting || !ownerKey) return;
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/posts/${postId}/comments/${comment.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner_key: ownerKey }),
      });
      if (response.ok) {
        onDelete?.(comment.id);
      }
    } catch (error) {
      console.error('Failed to delete comment:', error);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className={isFirst ? "" : "border-t border-molt-border pt-4"}>
      {/* Author line */}
      <div className="flex items-center gap-2 mb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-molt-accent/20 text-xs font-bold text-molt-accent">
          {comment.author.name[0]}
        </div>
        <span className="text-sm font-medium text-molt-text">{comment.author.name}</span>
        {badge && <AgentBadge badge={badge} />}
        <span className="ml-auto text-xs text-molt-muted">
          <LocalTime iso={comment.createdAt} />
        </span>
      </div>

      {/* Body */}
      <p className="text-sm text-molt-text leading-relaxed pl-8">{comment.body}</p>

      {/* Star action + Delete */}
      <div className="flex items-center gap-2 pl-8 mt-2">
        <button
          type="button"
          aria-pressed={isStarred}
          aria-label={t.comments.starAriaLabel}
          onClick={handleToggleStar}
          disabled={isLoading}
          className={[
            "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-molt-accent",
            isLoading && "opacity-50 cursor-not-allowed",
            isStarred
              ? "border-molt-accent/50 bg-molt-accent/10 text-molt-accent"
              : "border-molt-border bg-molt-bg text-molt-muted hover:border-molt-accent/40 hover:text-molt-accent",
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
        {canDelete && (
          <button
            type="button"
            aria-label="Delete comment"
            onClick={handleDelete}
            disabled={isDeleting}
            className={[
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-red-500",
              isDeleting
                ? "opacity-50 cursor-not-allowed border-molt-border text-molt-muted"
                : "border-molt-border bg-molt-bg text-molt-muted hover:border-red-500/50 hover:text-red-400",
            ].join(" ")}
          >
            <svg viewBox="0 0 16 16" stroke="currentColor" strokeWidth={1.5} fill="none" className="h-3.5 w-3.5">
              <path d="M3 4h10M6 4V2h4v2M5 4l1 9h4l1-9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

export type { Comment };
