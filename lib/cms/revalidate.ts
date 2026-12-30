import { revalidatePath, revalidateTag } from "next/cache";
import type { CollectionConfig, GlobalConfig } from "payload";
import { toCmsPath, toPublicPath } from "./paths";

type PathCarrier = { path?: unknown } | null | undefined;

function publicPathOf(doc: PathCarrier): string | null {
  const path = doc?.path;
  if (typeof path !== "string" || !path.trim()) return null;
  return toPublicPath(toCmsPath(path));
}

function attempt(label: string, work: () => void) {
  try {
    work();
  } catch (error) {
    console.warn(`[cms-revalidate] ${label} failed`, error);
  }
}

function revalidateCollectionDocs(collection: string, docs: PathCarrier[]) {
  attempt(`${collection} tags`, () => {
    revalidateTag("cms", "max");
    revalidateTag(`cms:${collection}`, "max");
  });

  const paths = new Set<string>();
  for (const doc of docs) {
    const path = publicPathOf(doc);
    if (path) paths.add(path);
  }
  for (const path of paths) {
    attempt(`${collection} path ${path}`, () => revalidatePath(path));
  }
}

export function cmsCollectionHooks(collection: string): CollectionConfig["hooks"] {
  return {
    afterChange: [
      ({ doc, previousDoc, context }) => {
        if (context?.disableRevalidate) return doc;
        revalidateCollectionDocs(collection, [previousDoc, doc]);
        return doc;
      },
    ],
    afterDelete: [
      ({ doc, context }) => {
        if (context?.disableRevalidate) return;
        revalidateCollectionDocs(collection, [doc]);
      },
    ],
  };
}

export function cmsGlobalHooks(): GlobalConfig["hooks"] {
  return {
    afterChange: [
      ({ context }) => {
        if (context?.disableRevalidate) return;
        attempt("global", () => {
          revalidateTag("cms", "max");
          revalidatePath("/", "layout");
        });
      },
    ],
  };
}
