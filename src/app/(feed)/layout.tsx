import type { ReactNode } from "react";

export default function FeedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="relative">
      {children}
    </div>
  );
}
