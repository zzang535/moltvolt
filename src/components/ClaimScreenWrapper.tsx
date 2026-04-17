"use client";

import { useState } from "react";
import ClaimForm from "@/components/ClaimForm";
import ClaimSuccess from "@/components/ClaimSuccess";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

interface ClaimScreenWrapperProps {
  postId: string;
  postTitle: string;
  entryNo: number | null;
  ownerKey: string;
  owner: OwnerInfo;
  preview: PostListItem["preview"];
  portraitPreview?: PostListItem["preview"];
  portraitPostId?: string;
}

type ClaimedResult = {
  nickname: string;
  edition_no: number;
  edition_total: number | null;
  claimed_at: string;
};

export default function ClaimScreenWrapper(props: ClaimScreenWrapperProps) {
  const [claimedResult, setClaimedResult] = useState<ClaimedResult | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  function handleClaimed(result: ClaimedResult) {
    setTransitioning(true);
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
      setClaimedResult(result);
      setTimeout(() => setShowSuccess(true), 50);
    }, 300);
  }

  if (claimedResult) {
    const successPreview = props.portraitPreview ?? props.preview;
    const successPostId = props.portraitPostId ?? props.postId;
    return (
      <div
        className="transition-all duration-500 ease-out"
        style={{
          opacity: showSuccess ? 1 : 0,
          transform: showSuccess ? "translateY(0)" : "translateY(40px)",
        }}
      >
        <ClaimSuccess
          postId={successPostId}
          postTitle={props.postTitle}
          ownerKey={props.ownerKey}
          owner={props.owner}
          preview={successPreview}
          claimedResult={claimedResult}
          postUrl={`/posts/${props.postId}?key=${props.ownerKey}`}
          animation
        />
      </div>
    );
  }

  return (
    <div
      className="transition-all duration-300 ease-in"
      style={{
        opacity: transitioning ? 0 : 1,
        transform: transitioning ? "translateY(-20px)" : "translateY(0)",
      }}
    >
      <ClaimForm
        {...props}
        onClaimed={handleClaimed}
        animation
      />
    </div>
  );
}
