/** CMS `path` is unique, starts with `/`, and has no trailing slash (except homepage). */

export function toCmsPath(input: string): string {
  const trimmed = (input || "").trim();
  if (!trimmed || trimmed === "/") return "/";
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.replace(/\/+$/, "") || "/";
}

/** Public marketing URLs keep a trailing slash (Next `trailingSlash: true`). */
export function toPublicPath(cmsPath: string): string {
  if (!cmsPath || cmsPath === "/") return "/";
  return `${toCmsPath(cmsPath)}/`;
}

export function pathHasInvalidSegments(path: string): boolean {
  return path.split("/").some((segment) => segment === "null" || segment === "undefined");
}

/** Stored CMS paths should match `/slug`, but older rows may omit the leading slash. */
export function cmsPathLookupValues(cmsPath: string): string[] {
  const canonical = toCmsPath(cmsPath);
  if (canonical === "/") return ["/"];
  return [canonical, canonical.slice(1)];
}

export function isUrlSlug(value: string | null | undefined): boolean {
  return Boolean(value && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value));
}

export function slugFromCmsPath(path: string): string {
  const cms = toCmsPath(path);
  if (cms === "/") return "home";
  return cms.replace(/^\//, "");
}

/** Keep CMS path/slug routable when an editor pastes a title or omits the leading slash. */
export function normalizeRoutingData<T extends { path?: unknown; slug?: unknown }>(data: T): T {
  if (typeof data.path === "string" && data.path.trim()) {
    data.path = toCmsPath(data.path);
  }
  const pathSlug = typeof data.path === "string" ? slugFromCmsPath(data.path) : "";
  if (pathSlug && pathSlug !== "home" && (typeof data.slug !== "string" || !isUrlSlug(data.slug))) {
    data.slug = pathSlug;
  }
  return data;
}
