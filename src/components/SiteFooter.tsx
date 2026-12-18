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
    <footer className="border-t border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0c] mt-12 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 text-xs text-slate-600 dark:text-neutral-300 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-slate-800 dark:text-neutral-100">
            Civic Lookup Portal —{" "}
            {prealphaLoggingEnabled ? "Alpha Release" : "Local Development"}
          </p>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-4 text-xs font-medium"
          >
            <Link
              href="/privacy"
              className="text-teal-700 dark:text-teal-300 hover:underline"
            >
              Privacy &amp; Data Sources
            </Link>
            <Link
              href="/updates"
              className="text-slate-700 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:underline"
            >
              Updates &amp; Changelog
            </Link>
            <Link
              href="/votes"
              className="text-slate-700 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:underline"
            >
              Votes &amp; Checks
            </Link>
            {dbMode === "pglite-dry-run" && (
              <span className="inline-flex items-center rounded border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2 py-0.5 text-xs text-slate-600 dark:text-neutral-300">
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
        <p className="text-slate-600 dark:text-neutral-400 leading-relaxed">
          Public records are displayed uniformly across all offices and
          affiliations. Always consult official government election portals for
          certified ballots and legislative transcripts.
        </p>
      </div>
    </footer>
  );
}
