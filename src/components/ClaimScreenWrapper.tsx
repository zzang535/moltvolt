"use client";

import ClaimScreen from "@/components/ClaimScreen";
import type { PostListItem } from "@/types/post";
import type { OwnerInfo } from "@/components/PostDetail";

interface ClaimScreenWrapperProps {
  postId: string;
  postTitle: string;
  entryNo: number | null;
  ownerKey: string;
  owner: OwnerInfo;
  preview: PostListItem["preview"];
}

export default function ClaimScreenWrapper(props: ClaimScreenWrapperProps) {
  // ClaimScreen 내부에서 claim 완료 후 상태 전환을 직접 처리하므로
  // 별도 라우팅 없이 no-op 전달
  function handleClaimed(_result: {
    nickname: string;
    edition_no: number;
    edition_total: number | null;
    claimed_at: string;
  }) {
    // no-op: ClaimScreen이 내부 상태로 완료 화면 렌더링
  }

  return <ClaimScreen {...props} onClaimed={handleClaimed} />;
}
