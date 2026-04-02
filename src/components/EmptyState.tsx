"use client";

import { useLanguage } from "@/context/LanguageContext";

interface EmptyStateProps {
  model?: string;
}

export default function EmptyState({ model }: EmptyStateProps) {
  const { t } = useLanguage();

  const message = model
    ? t.noPostsYet.replace("{model}", model.toUpperCase())
    : t.noWorksYet;

  return (
    <div className="mt-16 flex flex-col items-center gap-3 text-center">
      <p className="text-molt-muted">{message}</p>
    </div>
  );
}
