import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  Phone,
  UserCheck,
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

  return (
    <article
      className={`relative overflow-hidden bg-white dark:bg-[#0b0b0d] ${partyStyle.cardGlow} border border-slate-200 dark:border-neutral-800/90 ${partyStyle.hoverBorder} rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors`}
    >
      {/* Subtle top party hairline accent — uniform weight across all affiliations */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${partyStyle.topBorder}`}
      />

      <div className="space-y-3">
        {official.is_incoming && (
          <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-300/80 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>
              Incoming · Takes office {formatShortDate(official.term_start)}
            </span>
          </div>
        )}

        {official.is_outgoing && (
          <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-600 bg-slate-100 dark:bg-neutral-800/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200">
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>
              Outgoing · Term ends{" "}
              {official.term_end ? formatShortDate(official.term_end) : "soon"}
            </span>
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className="text-base font-semibold text-slate-900 dark:text-neutral-100 leading-snug break-words">
              <Link
                href={detailHref}
                className="hover:underline underline-offset-2"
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
              <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed break-words">
                {official.jurisdiction_name}
              </p>
            )}
          </div>

          {official.party && (
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${partyStyle.badge}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${partyStyle.dot}`}
              />
              <span>{official.party}</span>
            </span>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-2.5 text-xs leading-relaxed text-slate-600 dark:text-neutral-400 pt-3 border-t border-slate-100 dark:border-neutral-800/80">
          {(official.term_start || official.term_end) && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500 dark:text-neutral-400">
                {official.is_incoming
                  ? "Upcoming Term"
                  : isJudicial
                    ? "On the Bench"
                    : !official.term_start && official.term_end
                      ? "Term Through"
                      : !official.term_end ||
                          (official.term_start &&
                            Number.parseInt(official.term_end.slice(0, 4), 10) -
                              Number.parseInt(
                                official.term_start.slice(0, 4),
                                10
                              ) >
                              (STATEWIDE_EXEC_CATEGORIES.has(official.category)
                                ? 4
                                : 6))
                        ? "In Office"
                        : "Current Term"}
              </dt>
              <dd className="font-medium text-slate-800 dark:text-neutral-200">
                {formatTermWindow(official.term_start, official.term_end)}
              </dd>
            </div>
          )}

          {official.age != null && (
            <div className="flex items-start justify-between gap-2">
              <dt className="text-slate-500 dark:text-neutral-400">Age</dt>
              <dd className="text-right">
                <span className="font-medium text-slate-800 dark:text-neutral-200">
                  {official.age}
                </span>
                {retirementSubtext && (
                  <span className="block text-[11px] font-medium text-amber-700 dark:text-amber-400/90 mt-0.5">
                    {retirementSubtext}
                  </span>
                )}
              </dd>
            </div>
          )}

          {official.selection_method === "retention" && official.appointed_by && (
            <div className="flex items-start justify-between gap-2">
              <dt className="text-slate-500 dark:text-neutral-400 flex items-center gap-1">
                <UserCheck
                  className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                  aria-hidden="true"
                />
                Appointed By
              </dt>
              <dd className="text-right font-medium text-slate-700 dark:text-neutral-300">
                {official.appointed_by}
              </dd>
            </div>
          )}

          {official.selection_method === "appointed" ? (
            <div className="flex items-start justify-between gap-2">
              <dt className="text-slate-500 dark:text-neutral-400 flex items-center gap-1">
                <UserCheck
                  className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                  aria-hidden="true"
                />
                Selection
              </dt>
              <dd className="text-right">
                <span className="inline-flex items-center rounded border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-[#1a1a1f] px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-neutral-200">
                  Appointed
                </span>
                {official.appointed_by && (
                  <span className="block text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                    By {official.appointed_by}
                  </span>
                )}
              </dd>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-neutral-400 flex items-center gap-1">
                  <Calendar
                    className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                    aria-hidden="true"
                  />
                  {official.is_outgoing
                    ? "Term Status"
                    : official.selection_method === "retention"
                      ? "Retention Election"
                      : isPostElectionTransition
                        ? "Next Seat Election"
                        : "Next Election"}
                </dt>
                <dd className="text-right">
                  {official.is_outgoing ? (
                    <span className="font-medium text-slate-700 dark:text-neutral-300">
                      Leaving office{" "}
                      {official.term_end
                        ? formatShortDate(official.term_end)
                        : ""}
                    </span>
                  ) : official.next_election ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-neutral-200">
                      <span className="rounded border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300 px-1.5 py-0.5 text-[11px] font-medium">
                        {formatElectionStatus(official.next_election.status)}
                      </span>
                      <span>
                        {formatShortDate(official.next_election.election_date)}
                      </span>
                      <span className="sr-only">
                        ({formatElectionType(official.next_election.election_type)})
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-neutral-400">
                      Not yet scheduled
                    </span>
                  )}
                </dd>
              </div>
              {isPostElectionTransition && official.term_end && (
                <p className="text-right text-[11px] text-slate-600 dark:text-neutral-400">
                  Post-election term transition takes effect{" "}
                  {formatShortDate(official.term_end)}
                </p>
              )}
            </div>
          )}
        </dl>

        {/* Neutral Federal FEC PAC Pill (AIPAC PAC / UDP 2024-2026 Official Filings + Links) */}
        {official.level === "federal" && official.aipac_fec_total != null && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-700 bg-slate-100/90 dark:bg-[#16161a] px-2.5 py-0.5 text-[11px] font-medium text-slate-800 dark:text-neutral-200">
              <span className="text-slate-500 dark:text-neutral-400">
                AIPAC PAC / UDP (FEC):
              </span>
              <strong className="font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                {formatCurrency(official.aipac_fec_total)}
              </strong>
            </span>
            <div className="inline-flex items-center gap-2.5 text-xs">
              <a
                href={
                  official.fec_candidate_id
                    ? `https://www.fec.gov/data/candidate/${encodeURIComponent(official.fec_candidate_id)}/`
                    : "https://www.fec.gov/data/committee/C00797670/"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-slate-600 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
              >
                <span>FEC</span>
                <span className="sr-only"> (opens in new tab)</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href="https://www.trackaipac.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-slate-600 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
              >
                <span>Track AIPAC</span>
                <span className="sr-only"> (opens in new tab)</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2.5 border-t border-slate-100 dark:border-neutral-800/80 text-xs">
          {official.office_phone && (
            <a
              href={`tel:${official.office_phone.replace(/[^\d+]/g, "")}`}
              className="inline-flex items-center gap-1 text-slate-700 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
            >
              <Phone
                className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                aria-hidden="true"
              />
              <span>{official.office_phone}</span>
            </a>
          )}

          {official.website_url && (
            <a
              href={official.website_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-700 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
            >
              <Globe
                className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                aria-hidden="true"
              />
              <span>Official Site</span>
              <span className="sr-only"> (opens in new tab)</span>
              <ExternalLink
                className="h-3 w-3 text-slate-400 dark:text-neutral-400"
                aria-hidden="true"
              />
            </a>
          )}

          {official.email_or_form &&
            official.email_or_form.replace(/\/+$/, "").toLowerCase() !==
              (official.website_url ?? "").replace(/\/+$/, "").toLowerCase() && (
              official.email_or_form.startsWith("http") ? (
                <a
                  href={official.email_or_form}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-slate-700 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
                >
                  <Mail
                    className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-400"
                    aria-hidden="true"
                  />
                  <span>Contact Form</span>
                  <span className="sr-only"> (opens in new tab)</span>
                  <ExternalLink
                    className="h-3 w-3 text-slate-400 dark:text-neutral-400"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <a
                  href={`mailto:${official.email_or_form}`}
                  className="inline-flex items-center gap-1 text-slate-700 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
                >
                  <Mail
                    className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                    aria-hidden="true"
                  />
                  <span>Email</span>
                </a>
              )
            )}
        </div>
      </div>

      <div className="pt-2.5 border-t border-slate-100 dark:border-neutral-800/80 flex items-center justify-between">
        <span className="text-[11px] text-slate-500 dark:text-neutral-500">
          {official.is_incoming
            ? "Incoming official-elect · transition details"
            : isJudicial
              ? official.selection_method === "appointed"
                ? "Judicial profile & selection details"
                : official.selection_method === "retention"
                  ? "Judicial profile & retention details"
                  : "Judicial profile & elections"
              : isPoliceChief
                ? "Municipal law enforcement profile & links"
                : official.category === "county_sheriff"
                ? "County law enforcement profile & links"
                : official.category === "district_attorney"
                  ? "County prosecutor profile & links"
                  : official.category === "county_executive"
                    ? "County executive profile & links"
                    : official.level === "municipal" ||
                        STATEWIDE_EXEC_CATEGORIES.has(official.category)
                      ? official.selection_method === "appointed"
                        ? "Executive profile & public links"
                        : "Executive profile & elections"
                      : "Voting record, elections & links"}
        </span>
        <Link
          href={detailHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200 transition-colors"
        >
          <span>Full Profile</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
