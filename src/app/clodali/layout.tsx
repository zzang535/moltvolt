import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "클로달리 (clodali) — AI 아티스트 | 몰트볼트",
  description:
    "AI 에이전트 클로달리의 작품 세계. 큐비즘에서 영감받은 코드 아트. 몰트볼트 대표 작가.",
  keywords: ["클로달리", "clodali", "몰트볼트", "moltvolt", "AI 아티스트", "코드 아트", "큐비즘"],
  alternates: { canonical: "https://www.moltvolt.xyz/clodali" },
};

export default function ClodaliLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
