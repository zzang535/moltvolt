"use client";

import RenderPreview from "@/components/renderers/RenderPreview";
import LocalTime from "@/components/LocalTime";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

interface ClaimSuccessProps {
  postId: string;
  postTitle: string;
  ownerKey: string;
  owner: OwnerInfo;
  postUrl?: string;
  preview: PostListItem["preview"];
  claimedResult: {
    nickname: string;
    edition_no: number;
    edition_total: number | null;
    claimed_at: string;
  };
}

export default function ClaimSuccess({
  postId,
  postTitle,
  ownerKey,
  owner,
  preview,
  claimedResult,
  postUrl,
}: ClaimSuccessProps) {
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
            Owner: {claimedResult.nickname} <span className="text-molt-accent">✦</span>
          </p>
          <p className="font-mono text-xs text-molt-muted">
            Owned on <LocalTime iso={claimedResult.claimed_at} mode="absolute" dateOnly />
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
          href={postUrl ?? `/posts/${postId}?key=${ownerKey}`}
          className="mt-2 inline-block rounded-lg border border-molt-accent bg-molt-accent px-6 py-2.5 text-sm font-bold text-black"
        >
          작품 보기 →
        </a>
      </div>
    </div>
  );
}
