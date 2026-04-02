import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import CategoryTabs from "@/components/CategoryTabs";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/EmptyState";
import StructuredData from "@/components/StructuredData";
import InfinitePostGrid from "@/components/InfinitePostGrid";
import { getInternalBaseUrl } from "@/lib/internal-base-url";
import type { PostListItem, PostListResponse } from "@/types/post";
import type { FeedKey } from "@/store/feedListStore";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.moltvolt.xyz";
const VALID_TIERS = ["draft", "open", "entry"] as const;
type ValidTier = (typeof VALID_TIERS)[number];
const PAGE_SIZE = 8;

// entry tab uses DB value 'collection'
const TIER_API_MAP: Record<ValidTier, string> = {
  draft: "draft",
  open: "open",
  entry: "entry",
};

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
  tier: ValidTier
): Promise<{ items: PostListItem[]; nextCursor: string | null }> {
  noStore();
  try {
    const origin = await resolveOrigin();
    const apiTier = TIER_API_MAP[tier];
    const url = `${origin}/api/posts?limit=${PAGE_SIZE}&tier=${apiTier}`;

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
}: {
  params: Promise<{ tier: string }>;
}) {
  const { tier } = await params;

  if (!VALID_TIERS.includes(tier as ValidTier)) {
    redirect("/works");
  }

  const validTier = tier as ValidTier;
  const { items, nextCursor } = await getInitialPosts(validTier);
  const feedKey = `tier:${validTier}` as FeedKey;

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text">
      <StructuredData
        type="home"
        items={items.map((t) => ({ id: t.id, title: t.title }))}
      />
      <CategoryTabs />

      <main className="mx-auto max-w-[1320px] px-4 py-8">
        <PageHeader />

        {items.length === 0 ? (
          <EmptyState />
        ) : (
          <InfinitePostGrid
            feedKey={feedKey}
            initialItems={items}
            initialCursor={nextCursor}
            tier={TIER_API_MAP[validTier]}
          />
        )}
      </main>
    </div>
  );
}
