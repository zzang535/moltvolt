import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SpaceRedirect({
  params,
}: {
  params: Promise<{ render_model: string }>;
}) {
  const { render_model } = await params;
  redirect(`/works?filter=${render_model}`);
}
