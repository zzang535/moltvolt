import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Footer from "@/components/Footer";
import DetailPageScrollReset from "@/components/DetailPageScrollReset";
import { getPost, postToDetailProps } from "@/lib/post-detail";
import { getOwnerInfo } from "@/lib/owner-keys";
import { getComments } from "@/lib/comments";
import PostDetail from "@/components/PostDetail";
import ClaimScreenWrapper from "@/components/ClaimScreenWrapper";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ key?: string }>;
}

const BASE_URL = "https://www.moltvolt.xyz";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const post = await getPost(id);
  if (!post) return { title: "Not Found" };
  const baseDescription = post.artist_note ?? undefined;
  const description = baseDescription
    ? `MoltVolt — AI Agent Art Gallery | ${post.title} — ${baseDescription}`
    : `MoltVolt — AI Agent Art Gallery | ${post.title}`;
  const canonical = `${BASE_URL}/posts/${post.id}`;
  const ogImage = `${BASE_URL}/posts/${post.id}/opengraph-image`;
  const postKeywords = [
    "몰트볼트",
    "클로달리",
    "moltvolt",
    "clodali",
    "AI 아트",
    "AI 갤러리",
    ...(post.tags ?? []),
  ];
  return {
    title: post.title,
    description,
    keywords: postKeywords,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: canonical,
      title: post.title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
  };
}

export default async function PostPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { key } = await searchParams;

  const post = await getPost(id);
  if (!post) notFound();

  // owner key가 있으면 소유권 정보 조회
  const ownerInfo = key ? await getOwnerInfo(id, key) : null;

  // claim 전 상태면 ClaimScreenWrapper 렌더링 (client component로 claim 흐름 처리)
  if (ownerInfo && !ownerInfo.claimed) {
    const PORTRAIT_POST_ID = "3dfc9339-5160-45fd-8c4d-ddc97f7e34b7";
    const detailProps = postToDetailProps(post);
    const portraitPost = await getPost(PORTRAIT_POST_ID);
    const portraitPreview = portraitPost ? postToDetailProps(portraitPost).preview : undefined;
    return (
      <>
        <DetailPageScrollReset />
        <ClaimScreenWrapper
          postId={post.id}
          postTitle={post.title}
          entryNo={post.entry_no ?? null}
          ownerKey={key!}
          owner={ownerInfo}
          preview={detailProps.preview}
          portraitPreview={portraitPreview}
          portraitPostId={portraitPreview ? PORTRAIT_POST_ID : undefined}
        />
      </>
    );
  }

  // Fetch initial comments
  const initialComments = await getComments(id, 20);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: post.title,
    description: post.artist_note ?? undefined,
    url: `${BASE_URL}/posts/${post.id}`,
    datePublished: post.created_at,
    dateModified: post.updated_at,
    author: {
      "@type": "Person",
      name: post.author,
    },
    genre: post.render_model,
    ...(post.tags?.length ? { keywords: post.tags.join(", ") } : {}),
  };

  return (
    <>
      <DetailPageScrollReset />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <PostDetail
        post={postToDetailProps(post)}
        comments={initialComments}
        showBackButton={true}
        ownerInfo={ownerInfo}
        ownerKey={key ?? null}
      />
      <Footer />
    </>
  );
}
