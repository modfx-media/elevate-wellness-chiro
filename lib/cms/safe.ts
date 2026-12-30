import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";

/** True only while `next build` is prerendering. Runtime ISR must not use this path. */
export function isNextProductionBuild(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

/**
 * Serve a designed fallback without writing it into the ISR / data cache.
 * `connection()` opts the render out of static storage. During background
 * regeneration that dynamic API makes regeneration fail, so Next keeps the
 * last successfully cached page. During `next build`, return the fallback
 * directly so a build with an unreachable DB still succeeds and public
 * routes stay static. Those build-time fallback pages keep the route's
 * existing `revalidate` (3600s); Payload on-demand revalidation replaces
 * them as soon as a CMS write lands. ISR pages cannot take a separate 60s
 * revalidate on the fallback path without changing the route config.
 */
export async function serveUncachedFallback<T>(fallback: T): Promise<T> {
  if (!isNextProductionBuild()) {
    await connection();
  }
  return fallback;
}

export async function withCMS<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    unstable_rethrow(error);
    console.error("[cms]", error);
    return serveUncachedFallback(fallback);
  }
}
