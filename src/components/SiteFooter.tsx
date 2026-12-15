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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 text-xs text-slate-600 dark:text-neutral-400 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium text-slate-800 dark:text-neutral-200">
            Civic Lookup Portal —{" "}
            {prealphaLoggingEnabled ? "Pre-Alpha Test Build" : "Local Dry-Run Prototype"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {prealphaLoggingEnabled && (
              <span className="inline-flex items-center rounded border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-neutral-300">
                Anonymous Technical Error Logging: Active
              </span>
            )}
            <span className="inline-flex items-center rounded border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-neutral-300">
              Database:{" "}
              {dbMode === "postgres"
                ? "PostgreSQL (DATABASE_URL)"
                : "Embedded PostgreSQL (PGlite Dry Run)"}
            </span>
          </div>
        </div>
        <p>
          Zero user data retained or sold. Search inputs, street addresses, and IP
          addresses are never stored in any database or URL. Coverage in v1 is
          limited to Federal, State, and top-level Municipal (Mayor) offices.
          {prealphaLoggingEnabled &&
            " During pre-alpha testing, scrubbed client crash and hydration stacks (without IPs, locations, or search inputs) are logged to help fix display bugs."}
        </p>
        <p className="text-slate-500 dark:text-neutral-500">
          Sample dry-run public records are displayed uniformly across offices and
          affiliations for local verification. Always consult official government
          portals for certified ballots and legislative transcripts.
        </p>
      </div>
    </footer>
  );
}
