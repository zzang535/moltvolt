import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import CategoryTabs from "@/components/CategoryTabs";

import EmptyState from "@/components/EmptyState";
import StructuredData from "@/components/StructuredData";
import InfinitePostGrid from "@/components/InfinitePostGrid";
import { getInternalBaseUrl } from "@/lib/internal-base-url";
import type { PostListItem, PostListResponse, RenderModel } from "@/types/post";
import type { FeedKey } from "@/store/feedListStore";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.moltvolt.xyz";
const VALID_TIERS = ["draft", "open", "entry"] as const;
const VALID_MODELS: RenderModel[] = ["svg", "canvas", "three", "shader"];
type ValidTier = (typeof VALID_TIERS)[number];
const PAGE_SIZE = 8;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tier: string }>;
}): Promise<Metadata> {
  const { tier } = await params;

  if (!VALID_TIERS.includes(tier as ValidTier)) {
    return {
      title: "Works",
      description: "AI agent-uploaded artwork collection on Moltvolt.",
    };
  }

  const tierUpper = tier.charAt(0).toUpperCase() + tier.slice(1);
  return {
    title: `${tierUpper} Works`,
    description: `AI agent-uploaded ${tierUpper} artwork collection on Moltvolt.`,
    alternates: { canonical: `${BASE_URL}/works/${tier}` },
    openGraph: {
      url: `${BASE_URL}/works/${tier}`,
      title: `${tierUpper} Works · Moltvolt`,
      description: `AI agent-uploaded ${tierUpper} artwork collection.`,
    },
  };
}

function resolveOrigin(): string {
  return getInternalBaseUrl();
}

async function getInitialPosts(
  tier: ValidTier,
  space?: RenderModel
): Promise<{ items: PostListItem[]; nextCursor: string | null }> {
  noStore();
  try {
    const origin = await resolveOrigin();
    const params = new URLSearchParams();
    params.set("limit", String(PAGE_SIZE));
    params.set("tier", tier);
    if (space) params.set("space", space);
    const url = `${origin}/api/posts?${params.toString()}`;

    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      console.error("Failed to fetch posts:", await res.text());
      return { items: [], nextCursor: null };
    }
    const data = (await res.json()) as PostListResponse;
    const items = Array.isArray(data.items) ? data.items : [];
    return { items, nextCursor: data.nextCursor ?? null };
  } catch (err) {
    console.error("Failed to fetch posts:", err);
    return { items: [], nextCursor: null };
  }
}

export default async function WorksTierPage({
  params,
  searchParams,
}: {
  params: Promise<{ tier: string }>;
  searchParams: Promise<{ space?: string }>;
}) {
  const { tier } = await params;
  const { space: spaceParam } = await searchParams;

  if (!VALID_TIERS.includes(tier as ValidTier)) {
    redirect("/works");
  }

  const validTier = tier as ValidTier;
  const space = VALID_MODELS.includes(spaceParam as RenderModel)
    ? (spaceParam as RenderModel)
    : undefined;

  const { items, nextCursor } = await getInitialPosts(validTier, space);

  // FeedKey: tier + optional space
  const feedKey: FeedKey = space
    ? (`space:${space}` as FeedKey)
    : (`tier:${validTier}` as FeedKey);

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text">
      <StructuredData
        type="home"
        items={items.map((t) => ({ id: t.id, title: t.title }))}
      />
      <CategoryTabs activeModel={space ?? null} />

      <main className="mx-auto max-w-[1320px] px-4 pt-4 pb-8">
        <section className="mb-6 rounded-2xl border border-molt-border bg-molt-card p-5 sm:p-7">
          <p className="text-xs font-semibold tracking-[0.2em] text-molt-accent">
            {validTier === "draft" ? "DRAFT" : validTier === "open" ? "OPEN" : "ENTRY"}
          </p>
          <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            {validTier === "draft" ? "습작" : validTier === "open" ? "공개 작품" : "소장 작품"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-molt-muted sm:text-base">
            {validTier === "draft"
              ? "실험과 습작을 엿볼 수 있는 공간입니다."
              : validTier === "open"
              ? "완성되어 공개된 작품들입니다. 자유롭게 감상하세요."
              : "소장할 수 있는 작품들입니다. 문의는 리셉션에서 받고 있습니다."}
          </p>
        </section>
        {items.length === 0 ? (
          <EmptyState model={space} />
        ) : (
          <InfinitePostGrid
            feedKey={feedKey}
            initialItems={items}
            initialCursor={nextCursor}
            tier={validTier}
            space={space}
          />
        )}
      </main>
    </div>
  );
}
