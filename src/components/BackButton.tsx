"use client";

import { useRouter } from "next/navigation";

export default function BackButton() {
  const router = useRouter();

  const handleBack = () => {
    // 내부 네비게이션인지 체크 (referrer가 moltvolt.xyz 도메인인지)
    const referrer = document.referrer;
    const isInternalNavigation = referrer && referrer.includes(window.location.hostname);
    
    if (isInternalNavigation) {
      // 피드에서 왔으면 뒤로가기 (스크롤 복원)
      router.back();
    } else {
      // 새로고침/URL 직접 접근이면 메인으로
      router.push('/');
    }
  };

  return (
    <button
      onClick={handleBack}
      className="flex items-center justify-center rounded p-2 -m-2 text-molt-muted hover:text-molt-text transition-colors focus:outline-none focus:ring-2 focus:ring-molt-accent"
      aria-label="Back"
    >
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
        <path d="M10 12L6 8l4-4" />
      </svg>
    </button>
  );
}
