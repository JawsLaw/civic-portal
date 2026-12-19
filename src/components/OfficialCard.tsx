import Link from "next/link";
import {
  ArrowRight,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  Phone,
} from "lucide-react";
import type { OfficialCardItem } from "@/lib/types";
import {
  formatCurrency,
  formatElectionStatus,
  formatElectionType,
  formatRetirementSubtext,
  formatShortDate,
  formatTermWindow,
} from "@/lib/format";
import { getPartyStyle } from "@/lib/party-styles";
import { RoleDefinitionPopover } from "./RoleDefinitionPopover";

const STATEWIDE_EXEC_CATEGORIES = new Set([
  "us_president",
  "us_vice_president",
  "governor",
  "lieutenant_governor",
  "attorney_general",
  "secretary_of_state",
  "state_treasurer",
  "state_auditor",
]);

const COUNTY_CATEGORIES = new Set([
  "county_executive",
  "county_sheriff",
  "district_attorney",
]);

interface OfficialCardProps {
  official: OfficialCardItem;
  fromParam: string;
}

export function OfficialCard({ official, fromParam }: OfficialCardProps) {
  const detailHref = fromParam
    ? `/officials/${official.id}?from=${encodeURIComponent(fromParam)}`
    : `/officials/${official.id}`;

  const partyStyle = getPartyStyle(official.party);
  const retirementSubtext = formatRetirementSubtext(official.age);
  const isJudicial =
    official.category === "state_supreme_court" ||
    official.category === "us_supreme_court" ||
    official.category === "us_circuit_court";
  const isCounty = COUNTY_CATEGORIES.has(official.category);
  const isPoliceChief = official.category === "police_chief";
  const isPostElectionTransition =
    !official.is_incoming &&
    !official.is_outgoing &&
    Boolean(official.term_end) &&
    Boolean(official.next_election?.election_date) &&
    new Date(official.next_election!.election_date).getTime() -
      new Date(official.term_end!).getTime() >
      180 * 86_400_000;

  const termLabel = official.is_incoming
    ? "Upcoming Term"
    : isJudicial
      ? "On the Bench"
      : !official.term_start && official.term_end
        ? "Term Through"
        : !official.term_end ||
            (official.term_start &&
              Number.parseInt(official.term_end.slice(0, 4), 10) -
                Number.parseInt(official.term_start.slice(0, 4), 10) >
                (STATEWIDE_EXEC_CATEGORIES.has(official.category) ? 4 : 6))
          ? "In Office"
          : "Current Term";

  const hasDistinctContact =
    Boolean(official.email_or_form) &&
    official.email_or_form!.replace(/\/+$/, "").toLowerCase() !==
      (official.website_url ?? "").replace(/\/+$/, "").toLowerCase();

  return (
    <article
      className={`relative overflow-hidden bg-white dark:bg-[#141412] ${partyStyle.cardGlow} border border-[#ddd6c8] dark:border-[#2b2924] ${partyStyle.hoverBorder} rounded-lg p-4 flex flex-col justify-between gap-3 shadow-sm transition-colors`}
    >
      {/* Subtle 2px top party hairline accent — uniform weight across all affiliations */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${partyStyle.topBorder}`}
      />

      <div className="space-y-2.5">
        {(official.is_incoming || official.is_outgoing) && (
          <div className="flex flex-wrap gap-1.5">
            {official.is_incoming && (
              <div className="inline-flex items-center gap-1 rounded border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Incoming · Takes office {formatShortDate(official.term_start)}
                </span>
              </div>
            )}

            {official.is_outgoing && (
              <div className="inline-flex items-center gap-1 rounded border border-[#ddd6c8] dark:border-[#3a362e] bg-[#f3efe7] dark:bg-[#1c1b18] px-2 py-0.5 text-[11px] font-semibold text-[#4c4942] dark:text-[#b8b3a8]">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Outgoing · Ends{" "}
                  {official.term_end
                    ? formatShortDate(official.term_end)
                    : "soon"}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Header: Name + Role Glossary + Party Pill */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-serif text-[18px] font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee] leading-snug break-words">
              <Link
                href={detailHref}
                className="hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline underline-offset-2 transition-colors"
              >
                {official.full_name}
              </Link>
            </h3>
            <RoleDefinitionPopover
              category={official.category}
              roleTitle={official.role_title}
              stateCode={official.state_code}
              governanceNote={official.governance_note}
              size="card"
            />
            {!(
              isJudicial ||
              isCounty ||
              isPoliceChief ||
              (STATEWIDE_EXEC_CATEGORIES.has(official.category) &&
                /\bof\b/i.test(official.role_title))
            ) && (
              <p className="text-[11.5px] text-[#6f6a60] dark:text-[#9c968b] leading-snug break-words">
                {official.jurisdiction_name}
              </p>
            )}
          </div>

          {official.party && (
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${partyStyle.badge}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${partyStyle.dot}`}
              />
              <span>{official.party}</span>
            </span>
          )}
        </div>

        {/* Single Compact Editorial Metric Tray (replaces stacked internal borders) */}
        <dl className="rounded-md bg-[#f3efe7]/85 dark:bg-[#1c1b18] border border-[#eae4d9] dark:border-[#24221d] px-3 py-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px]">
          {(official.term_start || official.term_end) && (
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b]">
                {termLabel}
              </dt>
              <dd className="font-semibold tabular-nums text-[#1a1916] dark:text-[#f5f3ee]">
                {formatTermWindow(official.term_start, official.term_end)}
              </dd>
            </div>
          )}

          {official.selection_method === "appointed" ? (
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b]">
                Selection
              </dt>
              <dd className="font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
                Appointed
                {official.appointed_by ? (
                  <span className="font-normal text-[#4c4942] dark:text-[#b8b3a8]">
                    {" "}
                    ({official.appointed_by.replace(/^President\s+/i, "")})
                  </span>
                ) : null}
              </dd>
            </div>
          ) : (
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b]">
                {official.is_outgoing
                  ? "Term Status"
                  : official.selection_method === "retention"
                    ? "Retention"
                    : isPostElectionTransition
                      ? "Next Seat Election"
                      : "Next Election"}
              </dt>
              <dd className="font-semibold tabular-nums text-[#1a1916] dark:text-[#f5f3ee]">
                {official.is_outgoing ? (
                  <span>
                    Leaving{" "}
                    {official.term_end
                      ? formatShortDate(official.term_end)
                      : "soon"}
                  </span>
                ) : official.next_election ? (
                  <span className="inline-flex items-center gap-1">
                    <span>
                      {formatShortDate(official.next_election.election_date)}
                    </span>
                    <span className="rounded bg-[#eae4d9] dark:bg-[#2b2924] px-1 py-0.2 text-[10px] font-medium text-[#4c4942] dark:text-[#b8b3a8]">
                      {formatElectionStatus(official.next_election.status)}
                    </span>
                    <span className="sr-only">
                      ({formatElectionType(official.next_election.election_type)})
                    </span>
                  </span>
                ) : (
                  <span className="font-normal text-[#6f6a60] dark:text-[#9c968b]">
                    Not scheduled
                  </span>
                )}
              </dd>
            </div>
          )}

          {official.age != null && (
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b]">
                Age
              </dt>
              <dd className="font-semibold tabular-nums text-[#1a1916] dark:text-[#f5f3ee]">
                {official.age}
                {retirementSubtext && (
                  <span className="ml-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                    · {retirementSubtext}
                  </span>
                )}
              </dd>
            </div>
          )}

          {official.selection_method === "retention" && official.appointed_by && (
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b]">
                Appointed By
              </dt>
              <dd className="font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
                {official.appointed_by}
              </dd>
            </div>
          )}

          {official.level === "federal" && official.aipac_fec_total != null && (
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b]">
                AIPAC (FEC)
              </dt>
              <dd className="font-semibold tabular-nums text-[#1a1916] dark:text-[#f5f3ee] inline-flex items-center gap-1.5">
                <span>{formatCurrency(official.aipac_fec_total)}</span>
                <a
                  href={
                    official.fec_candidate_id
                      ? `https://www.fec.gov/data/candidate/${encodeURIComponent(official.fec_candidate_id)}/`
                      : "https://www.fec.gov/data/committee/C00797670/"
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-medium text-[#0f5257] dark:text-amber-400 hover:underline"
                >
                  FEC
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
                <a
                  href="https://www.trackaipac.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-medium text-[#6f6a60] dark:text-[#9c968b] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:underline"
                >
                  Track
                  <span className="sr-only"> AIPAC (opens in new tab)</span>
                </a>
              </dd>
            </div>
          )}
        </dl>

        {isPostElectionTransition && official.term_end && (
          <p className="text-[11px] text-[#6f6a60] dark:text-[#9c968b]">
            Post-election term transition takes effect{" "}
            {formatShortDate(official.term_end)}
          </p>
        )}
      </div>

      {/* Single Clean Footer Row: Quick Contact Links + Full Profile CTA */}
      <div className="pt-2 border-t border-[#eae4d9] dark:border-[#22201c] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#4c4942] dark:text-[#b8b3a8]">
          {official.office_phone && (
            <a
              href={`tel:${official.office_phone.replace(/[^\d+]/g, "")}`}
              className="inline-flex items-center gap-1 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
            >
              <Phone
                className="h-3 w-3 text-[#6f6a60] dark:text-[#9c968b]"
                aria-hidden="true"
              />
              <span className="tabular-nums">{official.office_phone}</span>
            </a>
          )}

          {official.website_url && (
            <a
              href={official.website_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
            >
              <Globe
                className="h-3 w-3 text-[#6f6a60] dark:text-[#9c968b]"
                aria-hidden="true"
              />
              <span>Site</span>
              <span className="sr-only"> (opens in new tab)</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
            </a>
          )}

          {hasDistinctContact &&
            official.email_or_form &&
            (official.email_or_form.startsWith("http") ? (
              <a
                href={official.email_or_form}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
              >
                <Mail
                  className="h-3 w-3 text-[#6f6a60] dark:text-[#9c968b]"
                  aria-hidden="true"
                />
                <span>Contact</span>
                <span className="sr-only"> form (opens in new tab)</span>
              </a>
            ) : (
              <a
                href={`mailto:${official.email_or_form}`}
                className="inline-flex items-center gap-1 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
              >
                <Mail
                  className="h-3 w-3 text-[#6f6a60] dark:text-[#9c968b]"
                  aria-hidden="true"
                />
                <span>Email</span>
              </a>
            ))}
        </div>

        <Link
          href={detailHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5257] dark:text-[#e7e4dc] hover:text-[#0b3f43] dark:hover:text-amber-300 hover:underline underline-offset-2 shrink-0 ml-auto transition-colors"
        >
          <span>Full Profile</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
