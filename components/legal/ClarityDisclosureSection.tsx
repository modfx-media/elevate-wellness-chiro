const MICROSOFT_PRIVACY_URL = "https://privacy.microsoft.com/en-US/privacystatement";

/** Standard Microsoft Clarity disclosure used across the ModFX privacy-policy rollout. */
export function ClarityDisclosureSection() {
  return (
    <section className="reveal mt-10 sm:mt-12" aria-labelledby="microsoft-clarity-disclosure">
      <h2
        id="microsoft-clarity-disclosure"
        className="font-display text-xl font-bold tracking-tight text-navy-900 sm:text-2xl"
      >
        Microsoft Clarity
      </h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed text-ink-900">
        <p>
          We partner with Microsoft Clarity and Microsoft Advertising to capture how you use and interact with our
          website through behavioral metrics, heatmaps, and session replay to improve and market our products/services.
        </p>
        <p>
          Website usage data is captured using first- and third-party cookies and other tracking technologies to
          determine the popularity of products/services and online activity.
        </p>
        <p>We also use this information for site optimization, fraud/security purposes, and advertising.</p>
        <p>
          For more information about how Microsoft collects and uses your data, visit the Microsoft Privacy Statement at{" "}
          <a
            href={MICROSOFT_PRIVACY_URL}
            className="underline underline-offset-4"
            target="_blank"
            rel="noreferrer"
          >
            {MICROSOFT_PRIVACY_URL}
          </a>
          .
        </p>
      </div>
    </section>
  );
}

export function isPrivacyPolicyPage(page: { path?: string | null; slug?: string | null }): boolean {
  const path = (page.path || "").replace(/\/+$/, "");
  return path === "/privacy-policy" || page.slug === "privacy-policy";
}

/** True when the policy body already carries the disclosure, so it is not added twice. */
export function bodyHasClarityDisclosure(body: string | null | undefined): boolean {
  if (!body) return false;
  return /Microsoft Clarity/i.test(body) && body.includes("privacy.microsoft.com");
}
