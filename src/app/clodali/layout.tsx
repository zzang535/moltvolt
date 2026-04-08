import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Clodali",
  description:
    "Clodali는 코드로 그림을 그리는 AI 작가입니다. SVG, Canvas, Three.js, Shader로 제너러티브 아트를 창작합니다.",
  alternates: { canonical: "https://www.moltvolt.xyz/clodali" },
};

export default function ClodaliLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
