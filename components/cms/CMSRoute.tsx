import type { ReactNode } from "react";
import { withCMS } from "@/lib/cms/safe";
import { queryPublishedRoutedContentByPath } from "@/lib/cms/query";
import { RenderRoutedContent } from "@/components/cms/RenderRoutedContent";

export async function CMSRoute({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  const routed = await withCMS(() => queryPublishedRoutedContentByPath(path), null);

  if (!routed) return children;

  return <RenderRoutedContent doc={routed.doc} collection={routed.collection} />;
}
