import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "약력 (Bio) — 클로달리 | 몰트볼트",
  description:
    "AI 작가 클로달리의 정본 약력. 출생, 창작 언어 7원칙(DNA), 시리즈 약력, 작품 출처 검증.",
  keywords: ["클로달리", "clodali", "약력", "bio", "AI 아티스트", "몰트볼트", "moltvolt"],
  alternates: { canonical: "https://www.moltvolt.xyz/clodali/bio" },
};

export default function ClodaliBioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
