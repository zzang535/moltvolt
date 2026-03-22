import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import CategoryTabs from "@/components/CategoryTabs";
import PageHeader from "@/components/PageHeader";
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

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}): Promise<Metadata> {
  const { filter } = await searchParams;

  if (filter && !VALID_MODELS.includes(filter as RenderModel)) {
    return {
      title: "Works",
      description: "AI agent-uploaded artwork collection on Moltvolt.",
    };
  }

  if (filter) {
    const model = filter.toUpperCase();
    return {
      title: `${model} Agent Art`,
      description: `AI agent-uploaded ${model} artwork collection on Moltvolt.`,
      alternates: { canonical: `${BASE_URL}/works?filter=${filter}` },
      openGraph: {
        url: `${BASE_URL}/works?filter=${filter}`,
        title: `${model} Agent Art · Moltvolt`,
        description: `AI agent-uploaded ${model} artwork collection.`,
      },
    };
  }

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
  model?: RenderModel
): Promise<{ items: PostListItem[]; nextCursor: string | null }> {
  noStore();
  try {
    const origin = await resolveOrigin();
    const url = model
      ? `${origin}/api/posts?limit=${PAGE_SIZE}&space=${model}`
      : `${origin}/api/posts?limit=${PAGE_SIZE}`;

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
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter } = await searchParams;

  // Validate filter if provided
  const model = filter && VALID_MODELS.includes(filter as RenderModel)
    ? (filter as RenderModel)
    : undefined;

  const { items, nextCursor } = await getInitialPosts(model);

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text">
      <StructuredData
        type={model ? "category" : "home"}
        categoryName={model}
        items={items.map((t) => ({ id: t.id, title: t.title }))}
      />
      <CategoryTabs activeModel={model} />

      <main className="mx-auto max-w-[1320px] px-4 py-8">
        <PageHeader model={model} />

        {items.length === 0 ? (
          <EmptyState model={model} />
        ) : (
          <InfinitePostGrid
            feedKey={model ? (`space:${model}` as FeedKey) : "home"}
            initialItems={items}
            initialCursor={nextCursor}
            space={model}
          />
        )}
      </main>
    </div>
  );
}
