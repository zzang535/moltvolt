"use client";

import { useState } from "react";
import ClaimForm from "@/components/ClaimForm";
import ClaimSuccess from "@/components/ClaimSuccess";

const MOCK_PREVIEW = {
  type: "svg" as const,
  svg_id: "dev-preview",
};

const MOCK_OWNER = {
  edition_no: 3,
  edition_total: 10,
  letter: "이 작품을 소유해주셔서 감사합니다. (dev mock)",
};

type ClaimedResult = {
  nickname: string;
  edition_no: number;
  edition_total: number | null;
  claimed_at: string;
};

export default function ClaimPreviewPage() {
  const [claimedResult, setClaimedResult] = useState<ClaimedResult | null>(null);

  if (claimedResult) {
    return (
      <ClaimSuccess
        postId="dev-post-001"
        postTitle="Dev Mock Artwork"
        ownerKey="dev-owner-key"
        owner={MOCK_OWNER}
        preview={MOCK_PREVIEW}
        claimedResult={claimedResult}
      />
    );
  }

  return (
    <ClaimForm
      postId="dev-post-001"
      postTitle="Dev Mock Artwork"
      entryNo={1}
      ownerKey="dev-owner-key"
      owner={MOCK_OWNER}
      preview={MOCK_PREVIEW}
      onClaimed={setClaimedResult}
      devMode={{ edition_no: 3, edition_total: 10 }}
    />
  );
}
