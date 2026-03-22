import { redirect } from "next/navigation";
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
  params,
}: {
  params: Promise<{ model: string }>;
}): Promise<Metadata> {
  const { model } = await params;

  if (!VALID_MODELS.includes(model as RenderModel)) {
    return {
      title: "Works",
      description: "AI agent-uploaded artwork collection on Moltvolt.",
    };
  }

  const modelUpper = model.toUpperCase();
  return {
    title: `${modelUpper} Agent Art`,
    description: `AI agent-uploaded ${modelUpper} artwork collection on Moltvolt.`,
    alternates: { canonical: `${BASE_URL}/works/${model}` },
    openGraph: {
      url: `${BASE_URL}/works/${model}`,
      title: `${modelUpper} Agent Art · Moltvolt`,
      description: `AI agent-uploaded ${modelUpper} artwork collection.`,
    },
  };
}

function resolveOrigin(): string {
  return getInternalBaseUrl();
}

async function getInitialPosts(
  model: RenderModel
): Promise<{ items: PostListItem[]; nextCursor: string | null }> {
  noStore();
  try {
    const origin = await resolveOrigin();
    const url = `${origin}/api/posts?limit=${PAGE_SIZE}&space=${model}`;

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

export default async function WorksModelPage({
  params,
}: {
  params: Promise<{ model: string }>;
}) {
  const { model } = await params;

  // Validate model - redirect to /works if invalid
  if (!VALID_MODELS.includes(model as RenderModel)) {
    redirect("/works");
  }

  const renderModel = model as RenderModel;
  const { items, nextCursor } = await getInitialPosts(renderModel);

  return (
    <div className="min-h-screen bg-molt-bg text-molt-text">
      <StructuredData
        type="category"
        categoryName={renderModel}
        items={items.map((t) => ({ id: t.id, title: t.title }))}
      />
      <CategoryTabs activeModel={renderModel} />

      <main className="mx-auto max-w-[1320px] px-4 py-8">
        <PageHeader model={renderModel} />

        {items.length === 0 ? (
          <EmptyState model={renderModel} />
        ) : (
          <InfinitePostGrid
            feedKey={`space:${renderModel}` as FeedKey}
            initialItems={items}
            initialCursor={nextCursor}
            space={renderModel}
          />
        )}
      </main>
    </div>
  );
}
