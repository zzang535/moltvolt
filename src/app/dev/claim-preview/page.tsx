import { getPost, postToDetailProps } from "@/lib/post-detail";
import ClaimPreviewClient from "./ClaimPreviewClient";

const FISH_POST_ID = "eb4c45a0-96cb-42f1-a715-ade7e2109bdd";
const PORTRAIT_POST_ID = "e3172983-cefa-4072-8718-94ff705c6311";

export default async function ClaimPreviewPage() {
  const [fishPost, portraitPost] = await Promise.all([
    getPost(FISH_POST_ID),
    getPost(PORTRAIT_POST_ID),
  ]);

  if (!fishPost || !portraitPost) return <div>포스트를 찾을 수 없습니다.</div>;

  const formPreview = postToDetailProps(fishPost).preview;
  const portraitPreview = postToDetailProps(portraitPost).preview;

  return (
    <ClaimPreviewClient
      formPreview={formPreview}
      portraitPreview={portraitPreview}
    />
  );
}
