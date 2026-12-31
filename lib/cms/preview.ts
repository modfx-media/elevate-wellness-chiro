import { pathHasInvalidSegments, toCmsPath, toPublicPath } from "@/lib/cms/paths";

/** Live preview URL for a stored CMS path. Missing/invalid path → null (never `/null`). */
export function previewFromPath(path: unknown): string | null {
  if (typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  const cmsPath = toCmsPath(trimmed);
  if (pathHasInvalidSegments(cmsPath)) return null;
  if (cmsPath !== "/" && cmsPath.replace(/\/+$/, "") === "") return null;

  const secret = process.env.PREVIEW_SECRET;
  if (!secret) return null;

  const publicPath = toPublicPath(cmsPath);
  const params = new URLSearchParams({
    path: publicPath,
    previewSecret: secret,
  });
  return `/next/preview?${params.toString()}`;
}
