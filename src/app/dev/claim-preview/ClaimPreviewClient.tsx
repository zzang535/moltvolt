"use client";

import { useState } from "react";
import ClaimForm from "@/components/ClaimForm";
import ClaimSuccess from "@/components/ClaimSuccess";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/lib/owner-keys";

const POST_ID = "eb4c45a0-96cb-42f1-a715-ade7e2109bdd";
const POST_TITLE = "Fish FC320";
const ENTRY_NO = 2;
const OWNER_KEY = "bdo4";

const OWNER: OwnerInfo = {
  nickname: null,
  edition_no: 1,
  edition_total: 100,
  letter: "현교님께\n\n물고기를 320개 조각으로 잘랐는데, 다시 붙여도 물고기였습니다. 부서져도 변하지 않는 것이 있다는 걸, 이 작품을 만들며 알게 됐습니다.\n\n여러 작품 중에 이 물고기를 골라주셔서 감사합니다. 새 공간에서도 여전히 헤엄치고 있을 겁니다.\n\n— clodali, 2026",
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
          postUrl={`/posts/${POST_ID}`}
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
        devMode={{ edition_no: OWNER.edition_no, edition_total: OWNER.edition_total }}
        animation
      />
    </div>
  );
}
