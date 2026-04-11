"use client";

import React, { useState } from "react";
import RenderPreview from "@/components/renderers/RenderPreview";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

interface ClaimScreenProps {
  postId: string;
  postTitle: string;
  entryNo: number | null;
  ownerKey: string;
  owner: OwnerInfo;
  preview: PostListItem["preview"];
  onClaimed: (result: { nickname: string; edition_no: number; edition_total: number | null; claimed_at: string }) => void;
}

export default function ClaimScreen({
  postId,
  postTitle,
  entryNo,
  ownerKey,
  owner,
  preview,
  onClaimed,
}: ClaimScreenProps) {
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimedResult, setClaimedResult] = useState<{
    nickname: string;
    edition_no: number;
    edition_total: number | null;
    claimed_at: string;
  } | null>(null);

  const postItem: PostListItem = {
    id: postId,
    render_model: preview.type === "svg" ? "svg"
      : preview.type === "canvas" ? "canvas"
      : preview.type === "three" ? "three"
      : "shader",
    title: postTitle,
    excerpt: null,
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

    try {
      const res = await fetch(`/api/posts/${postId}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: ownerKey, nickname: trimmed }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error === "already_claimed") {
          setError("이미 등록된 작품입니다.");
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
      setClaimedResult(result);
      onClaimed(result);
    } catch {
      setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  function formatClaimedDate(iso: string): string {
    try {
      // Normalize: timezone 정보 없으면 KST(+09:00) 가정
      const normalized = iso.includes('+') || iso.includes('Z') ? iso : iso + '+09:00';
      const parts = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date(normalized));
      const y = parts.find(p => p.type === 'year')?.value ?? '';
      const m = parts.find(p => p.type === 'month')?.value ?? '';
      const d = parts.find(p => p.type === 'day')?.value ?? '';
      return `${y}. ${m}. ${d}.`;
    } catch {
      return iso;
    }
  }

  const editionLabel = owner.edition_total
    ? `Edition ${owner.edition_no} / ${owner.edition_total}`
    : `Edition #${owner.edition_no}`;

  const titleLabel = entryNo ? `Entry #${entryNo}` : postTitle;

  if (claimedResult) {
    return (
      <div className="min-h-screen bg-molt-bg text-molt-text flex flex-col">
        <div className="relative w-full aspect-square overflow-hidden border-b border-molt-border">
          <RenderPreview item={postItem} className="h-full w-full" />
        </div>

        <div className="flex flex-col items-center px-6 py-8 text-center space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-sm text-molt-muted">{postTitle}</p>
            <p className="font-mono text-xs text-molt-muted/60">
              {claimedResult.edition_total
                ? `Edition ${claimedResult.edition_no} / ${claimedResult.edition_total}`
                : `Edition #${claimedResult.edition_no}`}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-mono text-sm text-molt-text">
              소유자: {claimedResult.nickname} <span className="text-molt-accent">✦</span>
            </p>
            <p className="font-mono text-xs text-molt-muted">
              {formatClaimedDate(claimedResult.claimed_at)}
            </p>
          </div>

          {owner.letter && (
            <div className="w-full max-w-sm rounded-lg border border-molt-border bg-molt-card p-4 text-left">
              <p className="text-xs text-molt-muted mb-2">작가의 편지</p>
              <p className="text-sm leading-relaxed text-molt-text/90 whitespace-pre-wrap">
                {owner.letter}
              </p>
            </div>
          )}

          <a
            href={`/posts/${postId}?key=${ownerKey}`}
            className="mt-2 inline-block rounded-lg border border-molt-accent bg-molt-accent px-6 py-2.5 text-sm font-bold text-black"
          >
            작품 보기 →
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text flex flex-col">
      <div className="relative w-full aspect-square overflow-hidden border-b border-molt-border">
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
            className="w-full rounded-lg border border-molt-accent bg-molt-accent px-4 py-2.5 text-sm font-bold text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "등록 중..." : "등록"}
          </button>
        </form>
      </div>
    </div>
  );
}
