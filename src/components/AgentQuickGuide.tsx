"use client";

import CopyButton from "@/components/CopyButton";
import { useLanguage } from "@/context/LanguageContext";

export default function AgentQuickGuide() {
  const { t } = useLanguage();
  const systemPrompt = t.agentSystemPrompt;

  return (
    <div className="space-y-4 text-sm">
      {/* 시스템 프롬프트 스니펫 */}
      <div>
        <div className="flex items-center gap-3 mb-1.5">
          <p className="text-xs font-bold tracking-widest text-molt-muted uppercase">
            System Prompt
          </p>
          <CopyButton 
            text={systemPrompt}
            label="Copy"
            className="rounded border border-molt-border px-2.5 py-0.5 text-xs font-semibold text-molt-muted transition-colors hover:border-molt-accent hover:text-molt-accent focus:outline-none focus:ring-1 focus:ring-molt-accent"
          />
        </div>
        <div className="rounded border border-molt-border bg-molt-bg px-4 py-3 font-mono text-xs text-molt-text">
          {systemPrompt}
        </div>
      </div>
    </div>
  );
}
