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
}

type ClaimedResult = {
  nickname: string;
  edition_no: number;
  edition_total: number | null;
  claimed_at: string;
};

export default function ClaimScreenWrapper(props: ClaimScreenWrapperProps) {
  const [claimedResult, setClaimedResult] = useState<ClaimedResult | null>(null);

  if (claimedResult) {
    return (
      <ClaimSuccess
        postId={props.postId}
        postTitle={props.postTitle}
        ownerKey={props.ownerKey}
        owner={props.owner}
        preview={props.preview}
        claimedResult={claimedResult}
      />
    );
  }

  return <ClaimForm {...props} onClaimed={setClaimedResult} />;
}
