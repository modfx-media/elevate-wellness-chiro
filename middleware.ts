import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const DRAFT_BYPASS_COOKIE = "__prerender_bypass";

function shouldSkip(pathname: string): boolean {
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/media") ||
    pathname.startsWith("/.well-known")
  ) {
    return true;
  }
  return pathname.includes(".");
}

/**
 * Draft preview is served by the dynamic `/next/draft` route so public pages
 * stay static. `cms_draft=off` is the fallback after that route finds no draft.
 */
function shouldServeDraft(request: NextRequest): boolean {
  if (request.nextUrl.pathname.startsWith("/next/")) return false;
  if (!request.cookies.has(DRAFT_BYPASS_COOKIE)) return false;
  return request.nextUrl.searchParams.get("cms_draft") !== "off";
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (shouldSkip(pathname)) return NextResponse.next();

  if (pathname.endsWith("/")) {
    if (shouldServeDraft(request)) {
      const draftUrl = new URL(request.url);
      draftUrl.pathname = `/next/draft${pathname}`;
      return NextResponse.rewrite(draftUrl);
    }
    return NextResponse.next();
  }

  // NextURL remembers that this request had no trailing slash and strips it
  // again when the redirect is serialized, so Location would equal the
  // request path and the browser loops. A standard URL keeps the slash.
  // Canonical public URLs stay slash-terminated (`trailingSlash: true`).
  const destination = new URL(request.url);
  destination.pathname = `${pathname}/`;
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
