"use client";

import React, { useEffect, useRef, useState } from "react";
import RenderPreview from "@/components/renderers/RenderPreview";
import LocalTime from "@/components/LocalTime";
import { useLanguage } from "@/context/LanguageContext";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

const successAnimStyles = `
@keyframes claimGlowPulse {
  0%   { box-shadow: 0 0 0px 0px rgba(16,185,129,0); border-color: rgba(16,185,129,0.3); }
  50%  { box-shadow: 0 0 32px 10px rgba(16,185,129,0.55); border-color: rgba(16,185,129,0.9); }
  100% { box-shadow: 0 0 0px 0px rgba(16,185,129,0); border-color: rgba(16,185,129,0.3); }
}
.claim-success-glow {
  animation: claimGlowPulse 0.5s ease-in-out forwards;
  border: 1.5px solid rgba(16,185,129,0.3);
}
@keyframes diamondLand {
  0%   { transform: translate(-50%, -50%) scale(1); }
  50%  { transform: translate(-50%, -50%) scale(1.5); text-shadow: 0 0 16px rgba(16,185,129,0.9); }
  100% { transform: translate(-50%, -50%) scale(1); text-shadow: 0 0 6px rgba(16,185,129,0.4); }
}
`;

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
  animation?: boolean;
}

export default function ClaimSuccess({
  postId,
  postTitle,
  ownerKey,
  owner,
  preview,
  claimedResult,
  postUrl,
  animation,
}: ClaimSuccessProps) {
  const { t } = useLanguage();
  const artworkUrl = postUrl ?? `/posts/${postId}?key=${ownerKey}`;
  const viewArtworkUrl = `${artworkUrl}${artworkUrl.includes("?") ? "&" : "?"}focus=artwork`;
  const ownerCommentUrl = `${artworkUrl}${artworkUrl.includes("?") ? "&" : "?"}focus=owner-comment#owner-comment`;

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

  type Phase = "idle" | "glow" | "appear" | "flying" | "landing" | "done";
  const [phase, setPhase] = useState<Phase>(animation ? "idle" : "done");

  const imageRef = useRef<HTMLDivElement>(null);
  const inlineDiamondRef = useRef<HTMLSpanElement>(null);
  const flyRef = useRef<HTMLSpanElement>(null);

  // Phase sequencer
  useEffect(() => {
    if (!animation) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setPhase("glow"), 1100));
    timers.push(setTimeout(() => setPhase("appear"), 1600));
    timers.push(setTimeout(() => setPhase("flying"), 1700));
    timers.push(setTimeout(() => setPhase("landing"), 3100));
    timers.push(setTimeout(() => setPhase("done"), 3600));
    return () => timers.forEach(clearTimeout);
  }, [animation]);

  // Position flying diamond at image center when "appear"
  useEffect(() => {
    if (phase === "appear" && flyRef.current && imageRef.current) {
      const imgRect = imageRef.current.getBoundingClientRect();
      const fly = flyRef.current;
      fly.style.transition = "none";
      fly.style.top = `${imgRect.top + imgRect.height / 2}px`;
      fly.style.left = `${imgRect.left + imgRect.width / 2}px`;
      fly.style.fontSize = "3rem";
      fly.style.opacity = "1";
    }
  }, [phase]);

  // Start flight transition when "flying"
  useEffect(() => {
    if (phase === "flying" && flyRef.current && inlineDiamondRef.current) {
      const targetRect = inlineDiamondRef.current.getBoundingClientRect();
      const fly = flyRef.current;
      requestAnimationFrame(() => {
        fly.style.transition = "top 1.4s cubic-bezier(0.22, 0.61, 0.36, 1), left 1.4s cubic-bezier(0.22, 0.61, 0.36, 1), font-size 1.4s ease-out";
        fly.style.top = `${targetRect.top + targetRect.height / 2}px`;
        fly.style.left = `${targetRect.left + targetRect.width / 2}px`;
        fly.style.fontSize = "0.875rem";
      });
    }
  }, [phase]);

  // Landing bounce
  useEffect(() => {
    if (phase === "landing" && flyRef.current) {
      flyRef.current.style.transition = "none";
      flyRef.current.style.animation = "diamondLand 0.4s ease-out forwards";
    }
  }, [phase]);

  const showFlyingDiamond = animation && phase !== "idle" && phase !== "glow" && phase !== "done";
  const showInlineDiamond = phase === "done";
  const ownerBadge = (
    <span className="inline-flex shrink-0 items-center gap-1 rounded border border-molt-text/20 bg-molt-text/10 px-1.5 py-0.5 text-xs font-bold leading-none text-molt-text">
      OWNER <span className="text-molt-accent">✦</span>
    </span>
  );

  function navigateAfterClaim(url: string) {
    window.location.assign(url);
  }

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text flex flex-col">
      {animation && (
        <style dangerouslySetInnerHTML={{ __html: successAnimStyles }} />
      )}

      {/* Flying diamond — always in DOM when animating, visibility controlled */}
      <span
        ref={flyRef}
        style={{
          position: "fixed",
          color: "#10b981",
          pointerEvents: "none",
          zIndex: 9999,
          transform: "translate(-50%, -50%)",
          textShadow: "0 0 20px rgba(16,185,129,0.8), 0 0 40px rgba(16,185,129,0.4)",
          opacity: 0,
          display: showFlyingDiamond ? "block" : "none",
        }}
      >
        ✦
      </span>

      <div
        ref={imageRef}
        className={[
          "relative w-full aspect-square overflow-hidden border-b border-molt-border",
          animation && (phase === "glow" || phase === "appear" || phase === "flying") ? "claim-success-glow" : "",
        ].join(" ")}
      >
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
            Owner: {claimedResult.nickname}
            <span
              ref={inlineDiamondRef}
              className="text-molt-accent ml-1 inline-block transition-opacity duration-300"
              style={{ opacity: showInlineDiamond ? 1 : 0 }}
            >
              ✦
            </span>
          </p>
          <p className="font-mono text-xs text-molt-muted">
            Owned on <LocalTime iso={claimedResult.claimed_at} mode="absolute" dateOnly />
          </p>
        </div>

        <div
          className="w-full flex flex-col items-center space-y-5 transition-all duration-700 ease-out"
          style={{
            opacity: showInlineDiamond ? 1 : 0,
            transform: showInlineDiamond ? "translateY(0)" : "translateY(20px)",
          }}
        >
          {owner.letter && (
            <div className="w-full max-w-sm rounded-lg border border-molt-border bg-molt-card p-4 text-left">
              <p className="text-xs text-molt-muted mb-2">작가의 편지</p>
              <p className="text-sm leading-relaxed text-molt-text/90 whitespace-pre-wrap">
                {owner.letter}
              </p>
            </div>
          )}

          <div className="w-full max-w-sm space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-xs leading-relaxed text-molt-muted">
              {t.comments.ownerCommentPromptBefore && (
                <span>{t.comments.ownerCommentPromptBefore}</span>
              )}
              {ownerBadge}
              <span>{t.comments.ownerCommentPromptAfter}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => navigateAfterClaim(ownerCommentUrl)}
                className="inline-flex items-center justify-center rounded-lg border border-molt-accent bg-molt-accent px-4 py-2.5 text-sm font-bold text-black"
              >
                {t.comments.ownerLeaveButton}
              </button>
              <button
                type="button"
                onClick={() => navigateAfterClaim(viewArtworkUrl)}
                className="inline-flex items-center justify-center rounded-lg border border-molt-border bg-molt-bg px-4 py-2.5 text-sm font-semibold text-molt-text"
              >
                {t.comments.ownerViewButton}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
