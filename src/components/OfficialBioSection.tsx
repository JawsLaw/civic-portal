import { BookOpen, Briefcase, ExternalLink, GraduationCap } from "lucide-react";
import type { OfficialBioSummary } from "@/lib/types";

interface OfficialBioSectionProps {
  bio: OfficialBioSummary;
}

export function OfficialBioSection({ bio }: OfficialBioSectionProps) {
  const hasBio = Boolean(bio.bio_summary);
  const hasEdu = bio.education.length > 0;
  const hasPrior = bio.prior_offices.length > 0;

  if (!hasBio && !hasEdu && !hasPrior) {
    return null;
  }

  return (
    <div className="pt-5 border-t border-slate-200 dark:border-neutral-800 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Background &amp; Public Service</span>
        </h2>
        {bio.bio_source_url && (
          <a
            href={bio.bio_source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-neutral-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
          >
            <span>Source: Wikipedia / Wikidata</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            <span className="sr-only"> (opens in new tab)</span>
          </a>
        )}
      </div>

      {hasBio && (
        <p className="text-sm text-slate-700 dark:text-neutral-300 leading-relaxed">
          {bio.bio_summary}
        </p>
      )}

      {(hasEdu || hasPrior) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
          {hasEdu && (
            <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Education</span>
              </span>
              <ul className="flex flex-wrap gap-1.5">
                {bio.education.map((school) => (
                  <li
                    key={school}
                    className="rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-neutral-200"
                  >
                    {school}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasPrior && (
            <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Public Offices &amp; Roles</span>
              </span>
              <ul className="flex flex-wrap gap-1.5">
                {bio.prior_offices.map((office) => (
                  <li
                    key={office}
                    className="rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-neutral-200"
                  >
                    {office}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
