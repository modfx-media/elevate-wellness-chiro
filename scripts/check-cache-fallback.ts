/**
 * Demonstrates the last-good-page cache contract:
 * 1. Cached / live reads throw on failure instead of returning a fallback.
 * 2. The fallback path calls connection() at runtime so the render is not stored.
 * 3. During `next build`, the fallback is returned without connection().
 */
import { fetchLiveGoogleReviews } from "../lib/google-reviews";
import {
  isNextProductionBuild,
  serveUncachedFallback,
  withCMS,
} from "../lib/cms/safe";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function expectThrow(work: () => Promise<unknown>, label: string): Promise<void> {
  try {
    await work();
  } catch {
    return;
  }
  throw new Error(`${label} should have thrown`);
}

async function main() {
  const originalFetch = globalThis.fetch;
  const originalPhase = process.env.NEXT_PHASE;
  const originalPlacesKey = process.env.GOOGLE_PLACES_API_KEY;
  const originalGoogleKey = process.env.GOOGLE_API_KEY;

  try {
    delete process.env.GOOGLE_PLACES_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    await expectThrow(() => fetchLiveGoogleReviews(), "missing Places credentials");

    process.env.GOOGLE_PLACES_API_KEY = "test-key";
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { message: "unavailable" } }), {
        status: 503,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
    await expectThrow(() => fetchLiveGoogleReviews(), "non-OK Places response");

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ rating: 5, reviews: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
    await expectThrow(() => fetchLiveGoogleReviews(), "Places response missing review count");

    process.env.NEXT_PHASE = "phase-production-build";
    assert(isNextProductionBuild(), "build phase should be detected");
    const buildFallback = await serveUncachedFallback("designed-fallback");
    assert(buildFallback === "designed-fallback", "build fallback should return directly");
    const cmsBuildFallback = await withCMS(async () => {
      throw new Error("database unreachable");
    }, "cms-fallback");
    assert(cmsBuildFallback === "cms-fallback", "withCMS should return fallback during build");

    delete process.env.NEXT_PHASE;
    assert(!isNextProductionBuild(), "runtime should not look like a production build");

    let connectionCalled = false;
    try {
      await serveUncachedFallback("designed-fallback");
    } catch {
      // connection() throws outside a Next.js request, which proves the fallback path called it.
      connectionCalled = true;
    }
    assert(connectionCalled, "runtime fallback path must call connection()");

    let cmsConnectionCalled = false;
    try {
      await withCMS(async () => {
        throw new Error("database unreachable");
      }, "cms-fallback");
    } catch {
      cmsConnectionCalled = true;
    }
    assert(cmsConnectionCalled, "withCMS runtime fallback must call connection()");

    console.log("check-cache-fallback: cached reads throw; runtime fallback calls connection()");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalPhase === undefined) delete process.env.NEXT_PHASE;
    else process.env.NEXT_PHASE = originalPhase;
    if (originalPlacesKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
    else process.env.GOOGLE_PLACES_API_KEY = originalPlacesKey;
    if (originalGoogleKey === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = originalGoogleKey;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
