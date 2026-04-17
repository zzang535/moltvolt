"use client";

import React, { useState } from "react";
import RenderPreview from "@/components/renderers/RenderPreview";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

const shimmerStyles = `
@keyframes claimShimmer {
  0%   { box-shadow: 0 0 6px 1px rgba(16,185,129,0.1); border-color: rgba(16,185,129,0.2); }
  50%  { box-shadow: 0 0 18px 4px rgba(16,185,129,0.45); border-color: rgba(16,185,129,0.7); }
  100% { box-shadow: 0 0 6px 1px rgba(16,185,129,0.1); border-color: rgba(16,185,129,0.2); }
}
.claim-shimmer-ring {
  animation: claimShimmer 1.6s ease-in-out infinite;
  border: 1px solid rgba(16,185,129,0.3);
}
`;

interface ClaimFormProps {
  postId: string;
  postTitle: string;
  entryNo: number | null;
  ownerKey: string;
  owner: OwnerInfo;
  preview: PostListItem["preview"];
  onClaimed: (result: { nickname: string; edition_no: number; edition_total: number | null; claimed_at: string }) => void;
  devMode?: {
    edition_no: number;
    edition_total: number | null;
  };
  animation?: boolean;
}

export default function ClaimForm({
  postId,
  postTitle,
  entryNo,
  ownerKey,
  owner,
  preview,
  onClaimed,
  devMode,
  animation,
}: ClaimFormProps) {
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const postItem: PostListItem = {
    id: postId,
    render_model: preview.type === "svg" ? "svg"
      : preview.type === "canvas" ? "canvas"
      : preview.type === "three" ? "three"
      : "shader",
    title: postTitle,
    artist_note: null,
    author: "clodali",
    tags: null,
    is_dynamic: false,
    tier: "entry",
    status: "published",
    view_count: 0,
    created_at: "",
    updated_at: "",
    preview,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setError(null);

    if (devMode) {
      await new Promise((r) => setTimeout(r, 400));
      if (animation) {
        setChecked(true);
        await new Promise((r) => setTimeout(r, 700));
      }
      onClaimed({
        nickname: trimmed,
        edition_no: devMode.edition_no,
        edition_total: devMode.edition_total,
        claimed_at: new Date().toISOString(),
      });
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`/api/posts/${postId}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: ownerKey, nickname: trimmed }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error === "already_claimed") {
          setError("이미 소유자가 등록되어 있습니다.");
        } else if (data.error === "invalid_key") {
          setError("유효하지 않은 키입니다.");
        } else {
          setError(data.error || "등록에 실패했습니다. 다시 시도해주세요.");
        }
        return;
      }

      const result = {
        nickname: trimmed,
        edition_no: data.edition_no,
        edition_total: data.edition_total,
        claimed_at: data.claimed_at,
      };

      if (animation) {
        setChecked(true);
        await new Promise((r) => setTimeout(r, 700));
      }
      onClaimed(result);
    } catch {
      setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  const editionLabel = owner.edition_total
    ? `Edition ${owner.edition_no} / ${owner.edition_total}`
    : `Edition #${owner.edition_no}`;

  const titleLabel = entryNo ? `Entry #${entryNo}` : postTitle;

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text flex flex-col">
      {animation && (
        <style dangerouslySetInnerHTML={{ __html: shimmerStyles }} />
      )}
      <div
        className={[
          "relative w-full aspect-square overflow-hidden border-b border-molt-border",
          animation ? "claim-shimmer-ring" : "",
        ].join(" ")}
      >
        <RenderPreview item={postItem} className="h-full w-full" />
      </div>

      <div className="flex flex-col items-center px-6 py-8 text-center space-y-5">
        <div className="space-y-1">
          <p className="font-mono text-sm text-molt-muted">{titleLabel}</p>
          <p className="font-mono text-base font-semibold text-molt-text">{postTitle}</p>
          <p className="font-mono text-xs text-molt-muted/60">{editionLabel}</p>
        </div>

        <p className="text-sm text-molt-text/70">이 작품의 소유자가 되어주세요</p>

        <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-3">
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="닉네임 입력"
            maxLength={32}
            required
            className="w-full rounded-lg border border-molt-border bg-molt-bg px-4 py-2.5 text-sm text-molt-text text-center outline-none focus:border-molt-accent"
          />
          {error && (
            <p className="text-xs text-red-400">{error}</p>
          )}
          <button
            type="submit"
            disabled={submitting || !nickname.trim()}
            className="w-full rounded-lg border border-molt-accent bg-molt-accent px-4 py-2.5 text-sm font-bold text-black transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {animation && checked ? (
              <span className="inline-block transition-transform duration-300 scale-110">✓</span>
            ) : submitting ? "등록 중..." : "등록"}
          </button>
        </form>
      </div>
    </div>
  );
}
