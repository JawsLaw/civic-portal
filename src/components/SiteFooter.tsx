import Link from "next/link";

interface SiteFooterProps {
  dbMode: "postgres" | "pglite-dry-run";
  prealphaLoggingEnabled?: boolean;
}

export function SiteFooter({
  dbMode,
  prealphaLoggingEnabled = false,
}: SiteFooterProps) {
  return (
    <footer className="border-t border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] mt-10 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 text-xs text-[#4c4942] dark:text-[#b8b3a8] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
            Civic Lookup Portal —{" "}
            {prealphaLoggingEnabled ? "Alpha Release" : "Local Development"}
          </p>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-4 text-xs font-medium"
          >
            <Link
              href="/privacy"
              className="text-[#0f5257] dark:text-amber-400 hover:underline"
            >
              Privacy &amp; Data Sources
            </Link>
            <Link
              href="/updates"
              className="text-[#4c4942] dark:text-[#b8b3a8] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:underline"
            >
              Updates &amp; Changelog
            </Link>
            <Link
              href="/votes"
              className="text-[#4c4942] dark:text-[#b8b3a8] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:underline"
            >
              Votes &amp; Checks
            </Link>
            {dbMode === "pglite-dry-run" && (
              <span className="inline-flex items-center rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7] dark:bg-[#1c1b18] px-2 py-0.5 text-xs text-[#4c4942] dark:text-[#b8b3a8]">
                Local PGlite Mode
              </span>
            )}
          </nav>
        </div>
        <p className="leading-relaxed">
          Zero user data retained or sold. Search inputs, street addresses, and IP
          addresses are never stored in any database or URL, and zero third-party
          analytics scripts or tracking cookies are loaded. Coverage includes
          Federal (Congress, Executive, Supreme Court, and all 13 U.S. Courts of
          Appeals), State (Executives, Legislatures, Supreme Courts), County
          Leadership, and Major City Mayors &amp; Police Chiefs.
        </p>
        <p className="text-[#6f6a60] dark:text-[#9c968b] leading-relaxed">
          Public records are displayed uniformly across all offices and
          affiliations. Always consult official government election portals for
          certified ballots and legislative transcripts.
        </p>
      </div>
    </footer>
  );
}
