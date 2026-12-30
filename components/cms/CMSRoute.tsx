import type { ReactNode } from "react";
import { notFound, unstable_rethrow } from "next/navigation";
import { serveUncachedFallback } from "@/lib/cms/safe";
import { queryPublishedRoutedContentByPath } from "@/lib/cms/query";
import { RenderRoutedContent } from "@/components/cms/RenderRoutedContent";

export async function CMSRoute({
  path,
  children,
  cmsOnly = false,
}: {
  path: string;
  children: ReactNode;
  /** True when this path has no designed page and a missing doc is a real 404. */
  cmsOnly?: boolean;
}) {
  let routed;
  try {
    routed = await queryPublishedRoutedContentByPath(path);
  } catch (error) {
    unstable_rethrow(error);
    console.error("[cms]", error);
    // CMS-only routes must throw so a DB blip cannot cache a 404.
    if (cmsOnly) throw error;
    await serveUncachedFallback(null);
    return children;
  }

  if (!routed) {
    if (cmsOnly) notFound();
    return children;
  }

  return <RenderRoutedContent doc={routed.doc} collection={routed.collection} />;
}
