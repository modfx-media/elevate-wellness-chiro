import { getPayload, type Where } from "payload";
import { stringify } from "qs-esm";
import { draftMode } from "next/headers";
import config from "@payload-config";
import { toCmsPath } from "@/lib/cms/paths";
import { isScheduledInFuture } from "@/lib/cms/publish-date";
import type { CmsDoc, RoutedContent } from "@/lib/cms/types";

/**
 * Local-dev only: when set (e.g. https://www.elevatewellnesschiro.com), CMS
 * reads go to that site's public REST API instead of the database, so a
 * machine without production DB credentials still renders live content.
 * Only published documents are visible this way; drafts/preview need the DB.
 */
const REMOTE_CMS_URL = process.env.CMS_REMOTE_URL?.replace(/\/+$/, "") || null;

type FindArgs = {
  collection: "pages" | "posts";
  where: Where;
  limit?: number;
  depth?: number;
  sort?: string;
  pagination?: boolean;
  draft?: boolean;
  overrideAccess?: boolean;
};

async function find({ collection, ...args }: FindArgs): Promise<CmsDoc[]> {
  if (REMOTE_CMS_URL) {
    const query = stringify(
      {
        where: args.where,
        limit: args.limit,
        depth: args.depth,
        sort: args.sort,
        pagination: args.pagination,
      },
      { addQueryPrefix: true },
    );
    const res = await fetch(`${REMOTE_CMS_URL}/api/${collection}${query}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Remote CMS ${collection} request failed: ${res.status}`);
    const json = (await res.json()) as { docs: CmsDoc[] };
    return json.docs;
  }

  const payload = await getPayload({ config });
  const result = await payload.find({ collection, ...args });
  return result.docs as CmsDoc[];
}

async function findByPath(collection: "pages" | "posts", cmsPath: string, draftEnabled: boolean) {
  const docs = await find({
    collection,
    where: { path: { equals: cmsPath } },
    limit: 1,
    depth: 2,
    draft: draftEnabled,
    overrideAccess: draftEnabled,
  });
  return docs[0] ?? null;
}

export async function queryRoutedContentByPath(path: string): Promise<RoutedContent | null> {
  const cmsPath = toCmsPath(path);
  const draft = await draftMode();
  const draftEnabled = draft.isEnabled;

  const page = await findByPath("pages", cmsPath, draftEnabled);
  if (page) return { collection: "pages", doc: page };

  const post = await findByPath("posts", cmsPath, draftEnabled);
  if (post) {
    if (!draftEnabled && isScheduledInFuture(post.publishedAt)) return null;
    return { collection: "posts", doc: post };
  }

  return null;
}

export async function queryPublishedSitemapDocs(): Promise<CmsDoc[]> {
  const docs: CmsDoc[] = [];

  for (const collection of ["pages", "posts"] as const) {
    docs.push(
      ...(await find({
        collection,
        where: {
          and: [
            { _status: { equals: "published" } },
            { path: { exists: true } },
          ],
        },
        limit: 5000,
        depth: 0,
        pagination: false,
      })),
    );
  }

  return docs;
}

/** Published posts, newest `publishedAt` first. Drafts are not included. */
export async function queryPublishedBlogPosts(): Promise<CmsDoc[]> {
  return find({
    collection: "posts",
    where: {
      and: [
        { _status: { equals: "published" } },
        {
          or: [
            { pageType: { equals: "blog post" } },
            { pageType: { exists: false } },
          ],
        },
      ],
    },
    sort: "-publishedAt",
    limit: 1000,
    depth: 1,
    pagination: false,
    draft: false,
  });
}
