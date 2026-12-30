import type { MetadataRoute } from "next";
import { unstable_rethrow } from "next/navigation";
import { SITE_URL } from "@/lib/constants";
import { getAllPages, type SiteInventoryPage } from "@/lib/site-content";
import { isPseoMatrixPath, pseoPages, PSEO_MATRIX_NOINDEX } from "@/lib/pseo-pages";
import { isNoindexPath } from "@/lib/seo";
import { isNextProductionBuild } from "@/lib/cms/safe";
import { queryPublishedSitemapDocs } from "@/lib/cms/query";
import { toCmsPath, toPublicPath } from "@/lib/cms/paths";
import { isScheduledInFuture } from "@/lib/cms/publish-date";
import type { CmsDoc } from "@/lib/cms/types";


export const revalidate = 3600;
function priorityFor(page: SiteInventoryPage): number {
  if (page.pageType === "homepage") return 1;
  if (page.pageType === "service" || page.pageType === "service-location/geo page") return 0.8;
  if (page.pageType === "injury-condition" || page.pageType === "provider bio") return 0.7;
  if (page.pageType === "blog post") return 0.6;
  if (page.pageType === "legal page") return 0.3;
  return 0.5;
}

function changeFrequencyFor(page: SiteInventoryPage): MetadataRoute.Sitemap[number]["changeFrequency"] {
  if (page.pageType === "blog post" || page.pageType === "category archive") return "weekly";
  if (page.pageType === "legal page") return "yearly";
  return "monthly";
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  for (const page of getAllPages()) {
    if (isNoindexPath(page.path)) continue;
    const url = page.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${page.path}`;
    entries.set(url, {
      url,
      ...(page.lastModified ? { lastModified: page.lastModified } : {}),
      changeFrequency: changeFrequencyFor(page),
      priority: priorityFor(page),
    });
  }

  for (const page of pseoPages) {
    const url = `${SITE_URL}/${page.slug}/`;
    // noindex pages don't belong in the sitemap.
    if (PSEO_MATRIX_NOINDEX) continue;
    if (!entries.has(url)) {
      entries.set(url, {
        url,
        changeFrequency: "monthly",
        priority: 0.5,
      });
    }
  }

  if (!entries.has(`${SITE_URL}/areas-we-serve/`)) entries.set(`${SITE_URL}/areas-we-serve/`, {
    url: `${SITE_URL}/areas-we-serve/`,
    changeFrequency: "weekly",
    priority: 0.7,
  });

  if (!entries.has(`${SITE_URL}/sitemap/`)) entries.set(`${SITE_URL}/sitemap/`, {
    url: `${SITE_URL}/sitemap/`,
    changeFrequency: "weekly",
    priority: 0.4,
  });

  const cmsDocs = await readSitemapCmsDocs();
  for (const doc of cmsDocs) {
    if (!doc.path) continue;
    if (doc.pageType === "blog post" && isScheduledInFuture(doc.publishedAt)) continue;
    const url = `${SITE_URL}${toPublicPath(toCmsPath(doc.path))}`;
    if (doc.noIndex || doc.excludeFromSitemap) {
      entries.delete(url);
      continue;
    }
    // The generated service×city pages are noindex: never list them, even if the CMS knows them.
    if (PSEO_MATRIX_NOINDEX && isPseoMatrixPath(url.slice(SITE_URL.length)) && !entries.has(url)) {
      continue;
    }
    const existing = entries.get(url);
    // Real content dates only (sourceUpdatedAt, else the published date). Never the CMS row's
    // updatedAt, which is a bulk-import timestamp, and never "now".
    const lastModified = doc.sourceUpdatedAt || doc.publishedAt || undefined;
    if (existing) {
      if (lastModified) {
        entries.set(url, { ...existing, lastModified });
      }
      continue;
    }
    // Published CMS-only paths (not in the static inventory) still belong in the sitemap.
    entries.set(url, {
      url,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }

  return Array.from(entries.values());
}

/**
 * Strict CMS read: a runtime failure throws so Next keeps the previous
 * sitemap instead of caching one that dropped CMS URLs or exclusion rules.
 * Build-time failure may fall back to the designed/static URL list.
 */
async function readSitemapCmsDocs(): Promise<CmsDoc[]> {
  try {
    return await queryPublishedSitemapDocs();
  } catch (error) {
    unstable_rethrow(error);
    console.error("[cms]", error);
    if (isNextProductionBuild()) return [];
    throw error;
  }
}
