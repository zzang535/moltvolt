import { unstable_noStore as noStore } from "next/cache";
import { getInternalBaseUrl } from "@/lib/internal-base-url";
import type { PostListResponse } from "@/types/post";
import HomeContent from "@/components/home/HomeContent";

export const dynamic = "force-dynamic";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function getPreviewPosts() {
  noStore();
  try {
    const origin = getInternalBaseUrl();
    const res = await fetch(`${origin}/api/posts?limit=24`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as PostListResponse;
    const items = Array.isArray(data.items) ? data.items : [];
    return shuffle(items).slice(0, 6);
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const items = await getPreviewPosts();
  return <HomeContent items={items} />;
}
