import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { toCmsPath, toPublicPath } from "@/lib/cms/paths";
import { withCMS } from "@/lib/cms/safe";
import { queryDraftRoutedContentByPath } from "@/lib/cms/query";
import { cmsDocMetadata } from "@/lib/cms/metadata";
import { getServerURL } from "@/lib/cms/server-url";
import { LivePreviewListener } from "@/components/cms/LivePreviewListener";
import { RenderRoutedContent } from "@/components/cms/RenderRoutedContent";

type DraftParams = { path?: string[] };

export const dynamic = "force-dynamic";

function requestedCmsPath(params: DraftParams): string {
  return toCmsPath(`/${(params.path ?? []).join("/")}`);
}

function redirectToPublished(cmsPath: string): never {
  redirect(`${toPublicPath(cmsPath)}?cms_draft=off`);
}

export async function generateMetadata({ params }: { params: Promise<DraftParams> }): Promise<Metadata> {
  const cmsPath = requestedCmsPath(await params);
  const draft = await draftMode();
  const routed = draft.isEnabled
    ? await withCMS(() => queryDraftRoutedContentByPath(cmsPath), null)
    : null;
  if (!routed) return { robots: { index: false, follow: false } };
  return { ...cmsDocMetadata(routed.doc), robots: { index: false, follow: false } };
}

export default async function DraftPreviewPage({ params }: { params: Promise<DraftParams> }) {
  const cmsPath = requestedCmsPath(await params);
  const draft = await draftMode();
  if (!draft.isEnabled) redirectToPublished(cmsPath);

  const routed = await withCMS(() => queryDraftRoutedContentByPath(cmsPath), null);
  if (!routed) redirectToPublished(cmsPath);

  return (
    <>
      <LivePreviewListener serverURL={getServerURL()} />
      <RenderRoutedContent doc={routed.doc} collection={routed.collection} />
    </>
  );
}
