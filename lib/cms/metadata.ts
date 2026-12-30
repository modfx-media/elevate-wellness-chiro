import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { serveUncachedFallback } from "@/lib/cms/safe";
import { queryPublishedRoutedContentByPath } from "@/lib/cms/query";
import { cmsDocToInventoryPage } from "@/lib/cms/to-inventory";
import { buildMetadata } from "@/lib/site-metadata";
import { SITE_URL } from "@/lib/constants";
import { socialMetadata } from "@/lib/seo";
import { toPublicPath } from "@/lib/cms/paths";
import type { CmsDoc } from "@/lib/cms/types";

export function cmsDocMetadata(doc: CmsDoc): Metadata {
  const page = cmsDocToInventoryPage(doc);
  const base = buildMetadata(page);
  const canonical = doc.canonicalUrl || `${SITE_URL}${toPublicPath(doc.path || "/")}`;
  const title = doc.meta?.title || doc.title || base.title;
  const description = doc.meta?.description || page.metaDescription;
  const index = !doc.noIndex;
  const follow = !doc.noFollow;

  return {
    ...base,
    title,
    description,
    alternates: { canonical },
    ...socialMetadata({
      title: typeof title === "string" ? title : page.title,
      description: typeof description === "string" ? description : page.metaDescription,
      url: canonical,
      index,
    }),
    robots: { index, follow },
  };
}

export async function cmsMetadata(
  path: string,
  fallback: Metadata,
  options?: { cmsOnly?: boolean },
): Promise<Metadata> {
  try {
    const routed = await queryPublishedRoutedContentByPath(path);
    if (!routed) return fallback;
    return cmsDocMetadata(routed.doc);
  } catch (error) {
    unstable_rethrow(error);
    console.error("[cms]", error);
    // A CMS-only slug must not cache 404 metadata when the lookup itself failed.
    if (options?.cmsOnly) throw error;
    return serveUncachedFallback(fallback);
  }
}
