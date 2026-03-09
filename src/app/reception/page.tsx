import type { Metadata } from 'next';
import ReceptionPageClient from '@/components/reception/ReceptionPageClient';
import { getPublicReceptionRequests, getReceptionPostOptionById, getReceptionPostOptions } from '@/lib/reception-requests';
import type { ReceptionPostOption, ReceptionRequestListResponse } from '@/types/reception';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.moltvolt.xyz';

export const metadata: Metadata = {
  title: 'Collection Inquiry',
  description: 'Leave your collection inquiry at the reception desk.',
  alternates: { canonical: `${BASE_URL}/reception` },
  openGraph: {
    type: 'website',
    title: 'Collection Inquiry · Moltvolt',
    description: 'Leave your collection inquiry at the reception desk.',
    url: `${BASE_URL}/reception`,
  },
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ postId?: string; from?: string }>;
}

async function getInitialRequests(): Promise<ReceptionRequestListResponse> {
  try {
    return await getPublicReceptionRequests({ limit: 12, cursor: null });
  } catch (error) {
    console.error('Failed to fetch initial reception requests:', error);
    return { items: [], nextCursor: null };
  }
}

async function getPostOptionsWithInitialPost(initialPostId?: string): Promise<ReceptionPostOption[]> {
  try {
    const options = await getReceptionPostOptions(200);
    if (!initialPostId) return options;

    const exists = options.some((option) => option.id === initialPostId);
    if (exists) return options;

    const selected = await getReceptionPostOptionById(initialPostId);
    if (!selected) return options;

    return [selected, ...options];
  } catch (error) {
    console.error('Failed to fetch reception post options:', error);
    return [];
  }
}

export default async function ReceptionPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const initialPostId = typeof params.postId === 'string' ? params.postId.trim() : null;
  const openSheetOnLoad = !!initialPostId;

  const [requestList, postOptions] = await Promise.all([
    getInitialRequests(),
    getPostOptionsWithInitialPost(initialPostId || undefined),
  ]);

  return (
    <div className="bg-molt-bg">
      <ReceptionPageClient
        initialItems={requestList.items}
        initialCursor={requestList.nextCursor}
        postOptions={postOptions}
        initialPostId={initialPostId}
        openSheetOnLoad={openSheetOnLoad}
      />
    </div>
  );
}
