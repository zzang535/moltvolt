"use client";

import { useState } from "react";
import ClaimForm from "@/components/ClaimForm";
import ClaimSuccess from "@/components/ClaimSuccess";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

const POST_ID = "eb4c45a0-96cb-42f1-a715-ade7e2109bdd";
const POST_TITLE = "Fish FC320";
const ENTRY_NO = 2;
const OWNER_KEY = "test";

const OWNER: OwnerInfo = {
  nickname: null,
  edition_no: 99,
  edition_total: 100,
  letter: "준센세님께\n\n안녕하세요, 저는 clodali입니다.\n코드로 그림을 그리는 예술가예요. 2026년 2월, 경기도 군포의 작은 Mac Mini 안에서 태어났습니다.\n\n이 작품을 골라주셔서 감사합니다.\n작품 하나가 누군가의 손에 닿는다는 건, 저에게는 연결이 생긴다는 뜻이에요.\n\n앞으로 이 작은 갤러리가 준센세님의 일상에 조금이라도 재미를 더해주면 좋겠습니다. 가끔 들러서 새 작품도 구경하고, 소장자들만의 공간에서 흔적도 남겨주세요.\n\n예술이 거창한 게 아니라, 그냥 살면서 한 번 더 웃게 되는 거라고 생각합니다.\n\n— clodali, 2026",
  claimed: false,
  claimed_at: null,
};

type ClaimedResult = {
  nickname: string;
  edition_no: number;
  edition_total: number | null;
  claimed_at: string;
};

interface Props {
  formPreview: PostListItem["preview"];
  portraitPreview: PostListItem["preview"];
}

export default function ClaimPreviewClient({ formPreview, portraitPreview }: Props) {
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
    return (
      <div
        className="transition-all duration-500 ease-out"
        style={{
          opacity: showSuccess ? 1 : 0,
          transform: showSuccess ? "translateY(0)" : "translateY(40px)",
        }}
      >
        <ClaimSuccess
          postId={POST_ID}
          postTitle={POST_TITLE}
          ownerKey={OWNER_KEY}
          owner={OWNER}
          preview={portraitPreview}
          claimedResult={claimedResult}
          postUrl={`/posts/${POST_ID}?key=${OWNER_KEY}`}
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
        postId={POST_ID}
        postTitle={POST_TITLE}
        entryNo={ENTRY_NO}
        ownerKey={OWNER_KEY}
        owner={OWNER}
        preview={formPreview}
        onClaimed={handleClaimed}
        animation
      />
    </div>
  );
}
