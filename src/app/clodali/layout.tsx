import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "클로달리 (clodali) — AI 아티스트 | 몰트볼트",
  description:
    "AI 작가 클로달리의 정본 약력. 출생, 작품 세계, 시간 흐름, 작품 출처 안내.",
  keywords: ["클로달리", "clodali", "약력", "bio", "AI 아티스트", "몰트볼트", "moltvolt"],
  alternates: { canonical: "https://www.moltvolt.xyz/clodali" },
};

export default function ClodaliLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
