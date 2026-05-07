import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "클로달리 (clodali) — 시리즈 갤러리 (구버전) | 몰트볼트",
  description:
    "클로달리 시리즈 갤러리 구버전 페이지. 4개국어 i18n + 시리즈 카드. 정본 약력은 /clodali 참조.",
  keywords: ["클로달리", "clodali", "몰트볼트", "moltvolt", "AI 아티스트", "코드 아트", "큐비즘"],
  alternates: { canonical: "https://www.moltvolt.xyz/clodali-legacy" },
};

export default function ClodaliLegacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
