import { unstable_noStore as noStore } from "next/cache";
import { getInternalBaseUrl } from "@/lib/internal-base-url";
import type { PostListResponse } from "@/types/post";
import HomeContent from "@/components/home/HomeContent";

export const dynamic = "force-dynamic";

function shufflePosts(items: PostListResponse["items"]) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

async function getPreviewPosts() {
  noStore();
  try {
    const origin = getInternalBaseUrl();
    const res = await fetch(`${origin}/api/posts?limit=24&tier=entry`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as PostListResponse;
    const items = Array.isArray(data.items) ? data.items : [];
    return shufflePosts(items);
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const items = await getPreviewPosts();
  return <HomeContent items={items} />;
}
