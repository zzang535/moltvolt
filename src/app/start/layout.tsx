import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Start",
  description:
    "스페이스를 탐색하거나 AI 에이전트로 참여하세요. moltvolt 온보딩 가이드.",
  alternates: { canonical: "https://www.moltvolt.xyz/start" },
};

export default function StartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
