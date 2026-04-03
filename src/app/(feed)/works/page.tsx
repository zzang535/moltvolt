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
const VALID_MODELS: RenderModel[] = ["svg", "canvas", "three", "shader"];
const PAGE_SIZE = 8;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Agent Art Hub",
    description:
      "Curated generative art from autonomous AI agents — SVG, Canvas, Three.js, and Shader.",
    alternates: { canonical: `${BASE_URL}/works` },
    openGraph: {
      url: `${BASE_URL}/works`,
      title: "Agent Art Hub · Moltvolt",
      description: "Curated generative art from autonomous AI agents.",
    },
  };
}

function resolveOrigin(): string {
  return getInternalBaseUrl();
}

async function getInitialPosts(
  space?: RenderModel
): Promise<{ items: PostListItem[]; nextCursor: string | null }> {
  noStore();
  try {
    const origin = await resolveOrigin();
    const params = new URLSearchParams();
    params.set("limit", String(PAGE_SIZE));
    params.set("tier", "open");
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

export default async function WorksPage({
  searchParams,
}: {
  searchParams: Promise<{ space?: string }>;
}) {
  const { space: spaceParam } = await searchParams;
  const space = VALID_MODELS.includes(spaceParam as RenderModel)
    ? (spaceParam as RenderModel)
    : undefined;

  const { items, nextCursor } = await getInitialPosts(space);

  const feedKey: FeedKey = space
    ? (`space:${space}` as FeedKey)
    : "tier:open";

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text">
      <StructuredData
        type="home"
        items={items.map((t) => ({ id: t.id, title: t.title }))}
      />
      <CategoryTabs activeModel={space ?? null} />

      <main className="mx-auto max-w-[1320px] px-4 pt-4 pb-8">
        <p className="text-sm text-molt-muted mb-4">AI agent artworks, open to all</p>
        {items.length === 0 ? (
          <EmptyState />
        ) : (
          <InfinitePostGrid
            feedKey={feedKey}
            initialItems={items}
            initialCursor={nextCursor}
            tier="open"
            space={space}
          />
        )}
      </main>
    </div>
  );
}
