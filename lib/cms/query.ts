import { getPayload, type Where } from "payload";
import { stringify } from "qs-esm";
import { unstable_cache } from "next/cache";
import config from "@payload-config";
import { cmsPathLookupValues, toCmsPath } from "@/lib/cms/paths";
import { isScheduledInFuture } from "@/lib/cms/publish-date";
import type { CmsDoc, RoutedContent } from "@/lib/cms/types";

/**
 * Local-dev only: when set (e.g. https://www.elevatewellnesschiro.com), CMS
 * reads go to that site's public REST API instead of the database, so a
 * machine without production DB credentials still renders live content.
 * Only published documents are visible this way; drafts/preview need the DB.
 */
const REMOTE_CMS_URL = process.env.CMS_REMOTE_URL?.replace(/\/+$/, "") || null;

/**
 * Public reads are cached in the Next data cache for an hour and dropped
 * on demand by the `cms` tags that the Payload hooks call revalidateTag on.
 */
const PUBLIC_CACHE_SECONDS = 3600;
const CMS_TAGS = ["cms", "cms:pages", "cms:posts"];

type CollectionSlug = "pages" | "posts";

type FindArgs = {
  collection: CollectionSlug;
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
    const res = await fetch(`${REMOTE_CMS_URL}/api/${collection}${query}`);
    if (!res.ok) throw new Error(`Remote CMS ${collection} request failed: ${res.status}`);
    const json = (await res.json()) as { docs?: CmsDoc[] };
    if (!Array.isArray(json.docs)) {
      throw new Error(`Remote CMS ${collection} response did not include docs`);
    }
    return json.docs;
  }

  const payload = await getPayload({ config });
  const result = await payload.find({ collection, ...args });
  if (!Array.isArray(result.docs)) {
    throw new Error(`CMS ${collection} query did not return docs`);
  }
  return result.docs as CmsDoc[];
}

const PUBLISHED: Where = { _status: { equals: "published" } };

function pathLookupWhere(cmsPath: string): Where {
  const values = cmsPathLookupValues(cmsPath);
  if (values.length === 1) return { path: { equals: values[0] } };
  return { or: values.map((value) => ({ path: { equals: value } })) };
}

async function findPublishedByPath(collection: CollectionSlug, cmsPath: string): Promise<CmsDoc | null> {
  const docs = await find({
    collection,
    where: { and: [pathLookupWhere(cmsPath), PUBLISHED] },
    limit: 2,
    depth: 2,
    draft: false,
    overrideAccess: false,
  });
  return pickPathMatch(docs, cmsPath);
}

async function findDraftByPath(collection: CollectionSlug, cmsPath: string): Promise<CmsDoc | null> {
  const docs = await find({
    collection,
    where: pathLookupWhere(cmsPath),
    limit: 2,
    depth: 2,
    draft: true,
    overrideAccess: true,
  });
  return pickPathMatch(docs, cmsPath);
}

function pickPathMatch(docs: CmsDoc[], cmsPath: string): CmsDoc | null {
  const canonical = toCmsPath(cmsPath);
  return docs.find((doc) => toCmsPath(doc.path || "") === canonical) ?? docs[0] ?? null;
}

const getCachedPublishedRoutedContent = unstable_cache(
  async (cmsPath: string): Promise<RoutedContent | null> => {
    const page = await findPublishedByPath("pages", cmsPath);
    if (page) return { collection: "pages", doc: page };

    const post = await findPublishedByPath("posts", cmsPath);
    if (post) return { collection: "posts", doc: post };

    return null;
  },
  ["cms-published-routed-content-v2"],
  { tags: CMS_TAGS, revalidate: PUBLIC_CACHE_SECONDS },
);

/** Published page or post for a public path. Scheduled posts stay hidden until their day. */
export async function queryPublishedRoutedContentByPath(path: string): Promise<RoutedContent | null> {
  const routed = await getCachedPublishedRoutedContent(toCmsPath(path));
  if (routed?.collection === "posts" && isScheduledInFuture(routed.doc.publishedAt)) return null;
  return routed;
}

/** Draft page or post for preview. Only the draft route calls this; public pages never do. */
export async function queryDraftRoutedContentByPath(path: string): Promise<RoutedContent | null> {
  const cmsPath = toCmsPath(path);

  const page = await findDraftByPath("pages", cmsPath);
  if (page) return { collection: "pages", doc: page };

  const post = await findDraftByPath("posts", cmsPath);
  if (post) return { collection: "posts", doc: post };

  return null;
}

const getCachedPublishedSitemapDocs = unstable_cache(
  async (): Promise<CmsDoc[]> => {
    const docs: CmsDoc[] = [];

    for (const collection of ["pages", "posts"] as const) {
      docs.push(
        ...(await find({
          collection,
          where: {
            and: [
              PUBLISHED,
              { path: { exists: true } },
            ],
          },
          limit: 5000,
          depth: 0,
          pagination: false,
          draft: false,
          overrideAccess: false,
        })),
      );
    }

    return docs;
  },
  ["cms-published-sitemap-docs"],
  { tags: CMS_TAGS, revalidate: PUBLIC_CACHE_SECONDS },
);

export async function queryPublishedSitemapDocs(): Promise<CmsDoc[]> {
  return getCachedPublishedSitemapDocs();
}

const getCachedPublishedBlogPosts = unstable_cache(
  async (): Promise<CmsDoc[]> =>
    find({
      collection: "posts",
      where: {
        and: [
          PUBLISHED,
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
      overrideAccess: false,
    }),
  ["cms-published-blog-posts"],
  { tags: CMS_TAGS, revalidate: PUBLIC_CACHE_SECONDS },
);

/** Published posts, newest `publishedAt` first. Drafts are not included. */
export async function queryPublishedBlogPosts(): Promise<CmsDoc[]> {
  return getCachedPublishedBlogPosts();
}
