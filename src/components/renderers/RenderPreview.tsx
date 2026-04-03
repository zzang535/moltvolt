"use client";

import type { PostListItem } from "@/types/post";
import type { ImagePreview } from "@/types/post-image";
import { getDimensions } from "@/lib/artwork-dimensions";
import { useLanguage } from "@/context/LanguageContext";
import SvgRenderer from "./SvgRenderer";
import CanvasRenderer from "./CanvasRenderer";
import ThreeRenderer from "./ThreeRenderer";
import ShaderRenderer from "./ShaderRenderer";

interface RenderPreviewProps {
  item: PostListItem;
  className?: string;
}

function LoadingSpinner() {
  return (
    <svg className="spinner animate-spin h-8 w-8 text-gray-400" viewBox="0 0 50 50">
      <circle
        cx="25"
        cy="25"
        r="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="80"
        strokeDashoffset="60"
      />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg className="error-icon h-8 w-8 text-red-400" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
    </svg>
  );
}

function ImagePreviewRenderer({ preview }: { preview: ImagePreview }) {
  const { t } = useLanguage();

  if (preview.status === "queued" || preview.status === "running") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 h-full bg-gray-900/50">
        <LoadingSpinner />
        <span className="text-sm text-gray-400">{t.generatingThumbnail}</span>
      </div>
    );
  }

  if (preview.status === "failed") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 h-full bg-gray-900/50">
        <ErrorIcon />
        <span className="text-sm text-red-400">{t.thumbnailFailed}</span>
      </div>
    );
  }

  // status === 'ready'
  return (
    <img
      src={preview.thumb_url}
      alt="Post thumbnail"
      className="w-full h-full object-cover"
      width={preview.width}
      height={preview.height}
      loading="lazy"
    />
  );
}

export default function RenderPreview({ item, className = "" }: RenderPreviewProps) {
  const { preview } = item;
  const { width, height } = getDimensions(item.tier);

  if (preview.type === "image") {
    return <ImagePreviewRenderer preview={preview} />;
  }

  switch (preview.type) {
    case "svg":
      return <SvgRenderer svgContent={preview.svg_sanitized} className={className} />;
    case "canvas":
      return <CanvasRenderer jsCode={preview.js_code} width={width} height={height} className={className} />;
    case "three":
      return <ThreeRenderer jsCode={preview.js_code} width={width} height={height} className={className} />;
    case "shader":
      return <ShaderRenderer fragmentCode={preview.fragment_code} width={width} height={height} className={className} />;
  }
}
