import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { recordDailyTrafficMetric } from "@/lib/traffic-stats";
import {
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  GitCompareArrows,
  Globe,
  Info,
  Landmark,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Scale,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getOfficialDetail } from "@/lib/civic-service";
import {
  formatCurrency,
  formatElectionStatus,
  formatElectionType,
  formatNumber,
  formatRetirementSubtext,
  formatShortDate,
  formatSyncTimestamp,
  parseJurisdictionParam,
  buildJurisdictionParam,
} from "@/lib/format";
import { BackToResultsLink } from "@/components/BackToResultsLink";
import { CoverageAreasCard } from "@/components/CoverageAreasCard";
import { ExpandablePacList } from "@/components/ExpandablePacList";
import { ExpandableVoteList } from "@/components/ExpandableVoteList";
import { ExpandableActiveBillsList } from "@/components/ExpandableActiveBillsList";
import { ExpandableGovernorActionsList } from "@/components/ExpandableGovernorActionsList";
import { ExpandableJudicialOpinionsList } from "@/components/ExpandableJudicialOpinionsList";
import { OfficialBioSection } from "@/components/OfficialBioSection";
import { ExpandableExecutiveOrdersList } from "@/components/ExpandableExecutiveOrdersList";
import { ExpandableSponsoredBillsList } from "@/components/ExpandableSponsoredBillsList";
import { ExpandableStockDisclosuresList } from "@/components/ExpandableStockDisclosuresList";
import { PrimarySourcesAccordion } from "@/components/PrimarySourcesAccordion";
import { RoleDefinitionPopover } from "@/components/RoleDefinitionPopover";
import { StickyOfficialBar } from "@/components/StickyOfficialBar";
import { STATE_EXECUTIVE_PORTALS } from "@/lib/state-executive-portals";
import { getPartyStyle } from "@/lib/party-styles";

export const revalidate = 3600;

const getCachedOfficialDetail = unstable_cache(
  async (id: number) => getOfficialDetail(id),
  ["official-detail-v2"],
  { revalidate: 3600 }
);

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
  "county_commission",
  "county_sheriff",
  "district_attorney",
]);

interface OfficialDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}

export default async function OfficialDetailPage({
  params,
  searchParams,
}: OfficialDetailPageProps) {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const rawFrom = Array.isArray(resolvedSearchParams.from)
    ? resolvedSearchParams.from[0]
    : resolvedSearchParams.from;

  const officialId = Number.parseInt(id, 10);
  if (!Number.isInteger(officialId) || officialId <= 0) {
    notFound();
  }

  const detail = await getCachedOfficialDetail(officialId);
  if (!detail) {
    notFound();
  }
  recordDailyTrafficMetric("official_profile");

  const {
    official,
    bio,
    coverageSummary,
    upcomingElections,
    pastElectionRaces,
    votes,
    activeBills,
    sponsoredBills,
    governorActions,
    executiveOrders,
    stockDisclosures,
    judicialOpinions,
    dojMentions,
    campaignFinance,
    topPacContributions,
    aipacFecTotal,
    publicRecordLinks,
    isExecutiveRole,
    communityLinks,
  } = detail;
  const stateExecPortal =
    official.category === "governor"
      ? STATE_EXECUTIVE_PORTALS[official.state_code.trim().toUpperCase()] ?? null
      : null;

  const safeFromParam = buildJurisdictionParam(parseJurisdictionParam(rawFrom));
  const partyStyle = getPartyStyle(official.party);
  const retirementSubtext = formatRetirementSubtext(official.age);
  const isJudicialRole =
    official.category === "state_supreme_court" ||
    official.category === "us_supreme_court" ||
    official.category === "us_circuit_court";
  const isCountyRole = COUNTY_CATEGORIES.has(official.category);
  const shortParty = (() => {
    const p = (official.party ?? "").toLowerCase();
    if (p.includes("republican")) return "R";
    if (p.includes("democrat")) return "D";
    if (p.includes("libertarian")) return "L";
    if (p.includes("green")) return "G";
    if (p.includes("independent")) return "I";
    if (p.includes("nonpartisan")) return "NP";
    return null;
  })();
  const stCode = official.state_code.trim().toUpperCase();
  const attributionTag = [shortParty, stCode && stCode !== "US" ? stCode : "U.S."]
    .filter(Boolean)
    .join("–");
  const attributionLabel = `${official.full_name} · ${attributionTag}`;

  const renderAttributionPill = () => (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] px-2 py-0.5 text-[11px] font-medium text-[#4c4942] dark:text-[#b8b3a8] shrink-0">
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${partyStyle.dot}`}
      />
      <span>{attributionLabel}</span>
    </span>
  );

  return (
    <div className="space-y-8">
      <StickyOfficialBar
        fullName={official.full_name}
        roleTitle={official.role_title}
        attributionTag={attributionTag}
        dotClassName={partyStyle.dot}
      />
      <div>
        <BackToResultsLink fromParam={safeFromParam} />
      </div>

      {/* Header & Freshness */}
      <section
        id="official-hero"
        className={`relative overflow-hidden bg-white dark:bg-[#0b0b0d] ${partyStyle.cardGlow} border border-slate-200 dark:border-neutral-800 rounded-xl p-5 sm:p-8 shadow-sm space-y-6`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] ${partyStyle.topBorder}`}
        />
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5 sm:gap-4">
          <div className="space-y-2.5 sm:space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-[#141416] px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide text-slate-700 dark:text-neutral-200">
                {isCountyRole ? "county" : official.level}
              </span>
              {official.party && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${partyStyle.badge}`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${partyStyle.dot}`}
                  />
                  <span>{official.party}</span>
                </span>
              )}
              {official.selection_method === "appointed" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-600 bg-slate-100 dark:bg-neutral-800/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Appointed Office</span>
                </span>
              )}
              {official.selection_method === "retention" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-600 bg-slate-100 dark:bg-neutral-800/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  <Scale className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Merit Selection · Retention</span>
                </span>
              )}
              {official.is_incoming && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    Incoming · Takes Office {formatShortDate(official.term_start)}
                  </span>
                </span>
              )}
              {official.is_outgoing && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-600 bg-slate-100 dark:bg-neutral-800/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    Outgoing · Term Ends{" "}
                    {official.term_end
                      ? formatShortDate(official.term_end)
                      : "Soon"}
                  </span>
                </span>
              )}
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-[#1a1916] dark:text-[#f5f3ee] break-words">
              {official.full_name}
            </h1>
            <RoleDefinitionPopover
              category={official.category}
              roleTitle={official.role_title}
              stateCode={official.state_code}
              governanceNote={official.governance_note}
              suffixText={
                isJudicialRole ||
                isCountyRole ||
                official.category === "police_chief" ||
                (STATEWIDE_EXEC_CATEGORIES.has(official.category) &&
                  /\bof\b/i.test(official.role_title))
                  ? null
                  : official.jurisdiction_name
              }
              size="profile"
            />
            {(() => {
              if (!official.term_start && !official.term_end) {
                return null;
              }
              const startYr = official.term_start
                ? Number.parseInt(official.term_start.slice(0, 4), 10)
                : null;
              const endYr = official.term_end
                ? Number.parseInt(official.term_end.slice(0, 4), 10)
                : null;
              const isMultiTermSpan =
                !official.is_incoming &&
                startYr != null &&
                endYr != null &&
                endYr - startYr >
                  (STATEWIDE_EXEC_CATEGORIES.has(official.category) ? 4 : 6);
              const isOpenEnded =
                !official.is_incoming &&
                Boolean(official.term_start) &&
                !official.term_end;

              const label = official.is_incoming
                ? "Upcoming Term"
                : isJudicialRole
                  ? "On the Bench"
                  : !official.term_start && official.term_end
                    ? "Term Through"
                    : isMultiTermSpan || isOpenEnded
                      ? "In Office"
                      : "Current Term";

              const value =
                official.term_start && official.term_end
                  ? `${formatShortDate(official.term_start)} – ${formatShortDate(official.term_end)}`
                  : official.term_start
                    ? `Since ${formatShortDate(official.term_start)}`
                    : formatShortDate(official.term_end);

              return (
                <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-400">
                  {label}:{" "}
                  <span className="font-medium text-slate-800 dark:text-neutral-200">
                    {value}
                  </span>
                </p>
              );
            })()}
            {official.age != null && (
              <div className="pt-0.5 space-y-1">
                <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-400">
                  Age:{" "}
                  <span className="font-semibold text-slate-900 dark:text-neutral-100">
                    {official.age}
                  </span>
                  {official.birth_date && (
                    <span className="text-slate-500 dark:text-neutral-400">
                      {" "}
                      (Born {formatShortDate(official.birth_date)})
                    </span>
                  )}
                </p>
                {retirementSubtext && (
                  <p className="text-xs leading-relaxed font-medium text-amber-700 dark:text-amber-400">
                    {retirementSubtext}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <OfficialBioSection
                bio={bio}
                officialName={official.full_name}
                roleTitle={official.role_title}
              />
              {official.website_url && (
                <a
                  href={official.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3.5 py-2 text-xs font-semibold text-[#1a1916] dark:text-[#f5f3ee] transition-colors shadow-sm"
                >
                  <Globe className="h-3.5 w-3.5 text-[#6f6a60] dark:text-[#9c968b]" aria-hidden="true" />
                  <span>Official Website</span>
                  <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                </a>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <Clock
                className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                aria-hidden="true"
              />
              <span>
                Last synced: {formatSyncTimestamp(official.last_synced_at)}
              </span>
            </span>
          </div>
        </div>

        {/* Contact Info */}
        <div className="pt-5 border-t border-slate-200 dark:border-neutral-800">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400 mb-3">
            Public Contact Information
          </h2>
          {(() => {
            const hasDistinctForm =
              Boolean(official.email_or_form) &&
              official.email_or_form!.replace(/\/+$/, "").toLowerCase() !==
                (official.website_url ?? "").replace(/\/+$/, "").toLowerCase();

            const contactCount =
              (official.office_phone ? 1 : 0) +
              (official.website_url ? 1 : 0) +
              (hasDistinctForm ? 1 : 0);

            if (
              contactCount === 0 &&
              !official.office_address &&
              (!official.social_links ||
                Object.keys(official.social_links).length === 0)
            ) {
              return (
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  No direct office contact information is currently listed for
                  this seat.
                </p>
              );
            }

            const gridCols =
              contactCount === 1
                ? "sm:grid-cols-1"
                : contactCount === 2
                  ? "sm:grid-cols-2"
                  : "sm:grid-cols-3";

            return contactCount > 0 ? (
              <div className={`grid grid-cols-1 ${gridCols} gap-3`}>
                {official.office_phone && (
                  <div className="rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/70 dark:bg-[#1c1b18] p-3.5">
                    <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400 mb-1">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      Office Phone
                    </span>
                    <a
                      href={`tel:${official.office_phone.replace(/[^\d+]/g, "")}`}
                      className="text-sm font-medium text-slate-900 dark:text-neutral-100 hover:underline"
                    >
                      {official.office_phone}
                    </a>
                  </div>
                )}

                {official.website_url && (
                  <div className="rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/70 dark:bg-[#1c1b18] p-3.5">
                    <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400 mb-1">
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      Official Website
                    </span>
                    <a
                      href={official.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-slate-900 dark:text-neutral-100 hover:underline break-all"
                    >
                      <span>Visit official site</span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                )}

                {hasDistinctForm && official.email_or_form && (
                  <div className="rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/70 dark:bg-[#1c1b18] p-3.5">
                    <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400 mb-1">
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      Email / Contact Form
                    </span>
                    {official.email_or_form.startsWith("http") ? (
                      <a
                        href={official.email_or_form}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-medium text-slate-900 dark:text-neutral-100 hover:underline"
                      >
                        <span>Open official contact form</span>
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <a
                        href={`mailto:${official.email_or_form}`}
                        className="text-sm font-medium text-slate-900 dark:text-neutral-100 hover:underline break-all"
                      >
                        {official.email_or_form}
                      </a>
                    )}
                  </div>
                )}
              </div>
            ) : null;
          })()}

          {official.office_address && (
            <div className="mt-3 rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/70 dark:bg-[#1c1b18] p-3.5">
              <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400 mb-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Official Office Mailing Address
              </span>
              <p className="text-sm font-medium text-slate-900 dark:text-neutral-100 leading-snug">
                {official.office_address}
              </p>
            </div>
          )}

          {official.social_links &&
            Object.keys(official.social_links).length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-neutral-400 font-medium">
                  Official Channels:
                </span>
                {official.social_links.twitter && (
                  <a
                    href={`https://x.com/${encodeURIComponent(official.social_links.twitter)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
                  >
                    <span>X (@{official.social_links.twitter})</span>
                    <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                  </a>
                )}
                {official.social_links.facebook && (
                  <a
                    href={`https://www.facebook.com/${encodeURIComponent(official.social_links.facebook)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
                  >
                    <span>Facebook</span>
                    <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                  </a>
                )}
                {official.social_links.instagram && (
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(official.social_links.instagram)}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
                  >
                    <span>Instagram</span>
                    <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                  </a>
                )}
                {official.social_links.youtube && (
                  <a
                    href={
                      official.social_links.youtube.startsWith("http")
                        ? official.social_links.youtube
                        : `https://www.youtube.com/${official.social_links.youtube}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
        </div>

        {/* Areas, Map & ZIP Codes Represented */}
        {coverageSummary && (
          <CoverageAreasCard
            jurisdictionId={official.jurisdiction_id}
            jurisdictionName={official.jurisdiction_name}
            stateCode={official.state_code}
            coverage={coverageSummary}
          />
        )}
      </section>

      {/* Quick In-Page Section Jump Bar (makes Campaign Finance & Donors immediately discoverable) */}
      <nav
        aria-label="Official profile sections"
        className="flex flex-wrap items-center gap-2 text-xs"
      >
        <a
          href="#elections"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-3 py-1.5 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
        >
          <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
          <span>
            {official.selection_method === "appointed"
              ? "Selection & Term"
              : official.selection_method === "retention"
                ? "Retention & Term"
                : "Elections"}
          </span>
        </a>
        {(official.selection_method !== "appointed" || campaignFinance.length > 0) && (
          <a
            href="#campaign-finance"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 px-3 py-1.5 font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 transition-colors"
          >
            <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Campaign Finance &amp; Donors</span>
          </a>
        )}
        <a
          href="#voting-record"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-3 py-1.5 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
        >
          {isJudicialRole ? (
            <Scale className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
          ) : (
            <FileText className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
          )}
          <span>
            {isJudicialRole
              ? "Published Opinions"
              : official.category === "us_president" && executiveOrders.length > 0
                ? `Executive Orders (${executiveOrders.length})`
                : isExecutiveRole
                  ? "Executive Role"
                  : "Voting Record"}
          </span>
        </a>
        {(bio.committees.length > 0 || sponsoredBills.length > 0) && (
          <a
            href="#committees-legislation"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-3 py-1.5 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
          >
            <FileText className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
            <span>Committees &amp; Sponsored Bills</span>
          </a>
        )}
        {stockDisclosures.length > 0 && (
          <a
            href="#stock-disclosures"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-3 py-1.5 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
          >
            <FileText className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
            <span>STOCK Act Filings ({stockDisclosures.length})</span>
          </a>
        )}
        {activeBills.length > 0 && (
          <a
            href="#upcoming-legislation"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 px-3 py-1.5 font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 transition-colors"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upcoming Bills ({activeBills.length})</span>
          </a>
        )}
        {publicRecordLinks.length > 0 && (
          <a
            href="#disclosures"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-3 py-1.5 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
            <span>Verify Sources</span>
          </a>
        )}
        <a
          href="#community"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-3 py-1.5 font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
        >
          <MessageSquare className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />
          <span>Community</span>
        </a>
      </nav>

      {/* Elections / Selection Section */}
      {official.selection_method === "appointed" && pastElectionRaces.length === 0 ? (
        <section
          id="elections"
          className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 flex items-start gap-3"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] shrink-0 mt-0.5">
            <UserCheck
              className="h-4 w-4 text-slate-600 dark:text-neutral-300"
              aria-hidden="true"
            />
          </span>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
              Appointed Office
            </h2>
            <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
              {official.category === "us_supreme_court" ||
              official.category === "us_circuit_court"
                ? official.appointed_by
                  ? `Nominated by ${official.appointed_by} to a lifetime Article III federal judicial appointment rather than a direct ballot election.`
                  : "Filled by presidential nomination and Senate confirmation under Article III (lifetime federal judicial appointment)."
                : official.appointed_by
                  ? `Selected by ${official.appointed_by} rather than a direct ballot election.`
                  : "This office is filled by appointment rather than a direct ballot election."}
            </p>
          </div>
        </section>
      ) : (
      <section
        id="elections"
        className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6"
      >
        {/* Next Potential Election / Selection Method */}
        <div className="lg:col-span-5 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-neutral-800 pb-3">
            {official.selection_method === "appointed" ? (
              <UserCheck
                className="h-4 w-4 text-slate-600 dark:text-neutral-400"
                aria-hidden="true"
              />
            ) : (
              <Calendar
                className="h-4 w-4 text-slate-600 dark:text-neutral-400"
                aria-hidden="true"
              />
            )}
            <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
              {official.selection_method === "appointed"
                ? "Selection Method"
                : official.is_outgoing
                  ? "Term End & Next Seat Election"
                  : official.selection_method === "retention"
                    ? "Next Retention Election"
                    : "Next Potential Election"}
            </h2>
          </div>

          {official.selection_method === "appointed" ? (
            <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-4 space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                Appointed Office
              </p>
              <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                {official.category === "us_supreme_court" ||
                official.category === "us_circuit_court"
                  ? official.appointed_by
                    ? `Nominated by ${official.appointed_by} to a lifetime Article III federal judicial appointment rather than a public election.`
                    : "Filled by presidential nomination and Senate confirmation under Article III (lifetime federal judicial appointment)."
                  : official.appointed_by
                    ? `Selected by ${official.appointed_by} rather than a direct ballot election.`
                    : "This office is filled by appointment rather than a direct ballot election."}
              </p>
            </div>
          ) : official.is_outgoing ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] p-4 space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  Outgoing Official — Term Ends{" "}
                  {official.term_end
                    ? formatShortDate(official.term_end)
                    : "Soon"}
                </p>
                <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                  This official is leaving office at the end of the current term
                  and is not up for reelection in the next scheduled cycle for
                  this seat.
                </p>
              </div>
              {upcomingElections.length > 0 && (
                <ul className="space-y-2">
                  {upcomingElections.map((elec) => (
                    <li
                      key={elec.id}
                      className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#101012] p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-800 dark:text-neutral-200">
                          Next Seat Election: {formatShortDate(elec.election_date)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                          {formatElectionType(elec.election_type)} ·{" "}
                          {official.jurisdiction_name}
                        </p>
                      </div>
                      <span className="inline-flex items-center rounded-md border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                        {formatElectionStatus(elec.status)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : upcomingElections.length > 0 ? (
            <div className="space-y-3">
              {official.term_end &&
                !official.is_incoming &&
                new Date(upcomingElections[0].election_date).getTime() -
                  new Date(official.term_end).getTime() >
                  180 * 86_400_000 && (
                  <div className="rounded-lg border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
                    Current term ends{" "}
                    <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                      {formatShortDate(official.term_end)}
                    </strong>
                    . The election below is the next scheduled cycle for this
                    office following the recent election.
                  </div>
                )}
              <ul className="space-y-3">
                {upcomingElections.map((elec) => (
                  <li
                    key={elec.id}
                    className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                        {formatShortDate(elec.election_date)}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-neutral-400 mt-0.5">
                        {formatElectionType(elec.election_type)} ·{" "}
                        {official.jurisdiction_name}
                      </p>
                    </div>
                    <span className="inline-flex items-center rounded-md border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                      {formatElectionStatus(elec.status)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-slate-600 dark:text-neutral-400">
              No upcoming scheduled or projected election date is currently
              listed in the database for this seat.
            </p>
          )}
          {official.selection_method === "retention" && official.appointed_by && (
            <div className="rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/70 dark:bg-[#1c1b18] p-3.5 text-xs text-slate-600 dark:text-neutral-300">
              <span className="font-semibold text-slate-900 dark:text-neutral-100">
                Initial Appointment:
              </span>{" "}
              Appointed by {official.appointed_by}; voters decide whether to
              retain the justice in subsequent retention elections.
            </div>
          )}

          {official.selection_method !== "appointed" && (
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Scheduled dates reflect officially set calendars; projected dates
              reflect standard statutory election cycles and may change if a
              special election is called.
            </p>
          )}
        </div>

        {/* Past Election Performance (Full Race Roster: Opponents, Parties, Incumbent) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-2">
              <FileText
                className="h-4 w-4 text-slate-600 dark:text-neutral-400"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
                Past Election Performance
              </h2>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {renderAttributionPill()}
              {pastElectionRaces.length > 0 && (
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  Most recent certified race{pastElectionRaces.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
          </div>

          {pastElectionRaces.length > 0 ? (
            <div className="space-y-5">
              {pastElectionRaces.map((race, raceIdx) => {
                const incumbentCandidate = race.candidates.find(
                  (c) => c.is_incumbent === true
                );
                const isUncontested = race.candidates.length === 1;
                const hasAnyShare = race.candidates.some(
                  (c) => c.vote_share_pct != null && c.vote_share_pct !== ""
                );
                const hasConcurrentGeneralAndSpecial =
                  (race.election_type === "general" &&
                    pastElectionRaces.some(
                      (other) =>
                        other.election_date === race.election_date &&
                        other.election_type === "special"
                    )) ||
                  (race.election_type === "special" &&
                    pastElectionRaces.some(
                      (other) =>
                        other.election_date === race.election_date &&
                        other.election_type === "general"
                    ));
                const concurrentTermSuffix = hasConcurrentGeneralAndSpecial
                  ? race.election_type === "general"
                    ? " (Full Term)"
                    : " (Unexpired Term)"
                  : "";

                return (
                  <div
                    key={`${race.election_date}-${race.election_type}`}
                    className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/50 dark:bg-[#141416]/60 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                            {formatShortDate(race.election_date)} —{" "}
                            {formatElectionType(race.election_type)}
                            {concurrentTermSuffix}
                          </h3>
                          {raceIdx === 0 && (
                            <span className="rounded border border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#0b0b0c] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700 dark:text-neutral-300">
                              Most Recent
                            </span>
                          )}
                        </div>
                        {hasConcurrentGeneralAndSpecial &&
                          race.election_type === "special" && (
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1 leading-relaxed">
                              Separate ballot contest held on the same day to
                              fill the remainder of the unexpired term,
                              resulting in slightly different vote totals from
                              the full-term general election.
                            </p>
                          )}
                        <p className="text-xs text-slate-600 dark:text-neutral-400 mt-1">
                          {race.total_votes > 0 ? (
                            <span>
                              {formatNumber(race.total_votes)} reported votes
                            </span>
                          ) : hasAnyShare ? (
                            <span>Reported vote shares (certified counts pending)</span>
                          ) : (
                            <span>Election outcome recorded (certified vote totals pending)</span>
                          )}
                          {isUncontested && (
                            <span> · Uncontested general election</span>
                          )}
                          {!isUncontested && race.margin_pct != null && (
                            <span> · Margin: +{race.margin_pct.toFixed(2)}%</span>
                          )}
                          {incumbentCandidate ? (
                            <span>
                              {" "}
                              · Incumbent on ballot:{" "}
                              {incumbentCandidate.linked_official_id != null &&
                              incumbentCandidate.linked_official_id !==
                                official.id ? (
                                <Link
                                  href={`/officials/${incumbentCandidate.linked_official_id}${safeFromParam ? `?from=${encodeURIComponent(safeFromParam)}` : ""}`}
                                  className="font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline underline-offset-2"
                                >
                                  {incumbentCandidate.candidate_name}
                                </Link>
                              ) : (
                                <strong className="font-medium text-slate-800 dark:text-neutral-200">
                                  {incumbentCandidate.candidate_name}
                                </strong>
                              )}
                            </span>
                          ) : race.has_incumbent === false ? (
                            <span> · Open seat (no incumbent on ballot)</span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-neutral-700 text-slate-500 dark:text-neutral-400">
                            <th className="py-2 pr-3 font-medium">Candidate</th>
                            <th className="py-2 pr-3 font-medium">Party</th>
                            {race.total_votes > 0 && (
                              <th className="py-2 pr-3 font-medium text-right">
                                Votes
                              </th>
                            )}
                            {hasAnyShare && (
                              <th className="py-2 font-medium text-right w-28">
                                Share
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70 dark:divide-neutral-700/60 text-slate-800 dark:text-neutral-200">
                          {race.candidates.map((cand) => {
                            const pctNum = cand.vote_share_pct
                              ? Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    Number.parseFloat(cand.vote_share_pct) || 0
                                  )
                                )
                              : 0;
                            const isCurrentOfficial =
                              cand.official_id === official.id;
                            const candPartyStyle = getPartyStyle(
                              cand.candidate_party
                            );

                            return (
                              <tr
                                key={cand.id}
                                className={
                                  isCurrentOfficial
                                    ? "bg-white/80 dark:bg-[#0b0b0d]/90"
                                    : undefined
                                }
                              >
                                <td className="py-2.5 pr-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {cand.linked_official_id != null &&
                                    cand.linked_official_id !== official.id ? (
                                      <Link
                                        href={`/officials/${cand.linked_official_id}${safeFromParam ? `?from=${encodeURIComponent(safeFromParam)}` : ""}`}
                                        className={
                                          cand.won_race
                                            ? "font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline underline-offset-2"
                                            : "font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline underline-offset-2"
                                        }
                                      >
                                        {cand.candidate_name ?? "Candidate"}
                                      </Link>
                                    ) : (
                                      <span
                                        className={
                                          cand.won_race
                                            ? "font-semibold text-slate-900 dark:text-neutral-100"
                                            : "font-medium text-slate-700 dark:text-neutral-300"
                                        }
                                      >
                                        {cand.candidate_name ?? "Candidate"}
                                      </span>
                                    )}
                                    {cand.won_race === true && (
                                      <span className="rounded border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                                        Elected
                                      </span>
                                    )}
                                    {cand.is_incumbent === true && (
                                      <span className="rounded border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                                        Incumbent
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 whitespace-nowrap">
                                  {cand.candidate_party ? (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${candPartyStyle.badge}`}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className={`h-1.5 w-1.5 rounded-full ${candPartyStyle.dot}`}
                                      />
                                      <span>{cand.candidate_party}</span>
                                    </span>
                                  ) : (
                                    <span className="text-slate-500 dark:text-neutral-500">
                                      —
                                    </span>
                                  )}
                                </td>
                                {race.total_votes > 0 && (
                                  <td className="py-2.5 pr-3 text-right tabular-nums whitespace-nowrap">
                                    {formatNumber(cand.vote_count)}
                                  </td>
                                )}
                                {hasAnyShare && (
                                  <td className="py-2.5 text-right tabular-nums">
                                    <div className="space-y-1">
                                      <span className="block font-medium">
                                        {cand.vote_share_pct
                                          ? `${cand.vote_share_pct}%`
                                          : "—"}
                                      </span>
                                      {cand.vote_share_pct && (
                                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-neutral-800 overflow-hidden">
                                          <div
                                            className={`h-full rounded-full ${candPartyStyle.barFill}`}
                                            style={{ width: `${pctNum}%` }}
                                          />
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-600 dark:text-neutral-400">
              {official.selection_method === "appointed"
                ? "This office is filled by appointment rather than a direct ballot election, so no certified candidate race table applies."
                : "No completed certified election records are currently stored for this seat. For municipal or off-cycle state races, consult your official county or state elections board."}
            </p>
          )}
        </div>
      </section>
      )}

      {/* Campaign Finance Summary (Official FEC Filings — Federal Officials) */}
      {official.level === "federal" && campaignFinance.length > 0 && (() => {
        const latestCycle = campaignFinance[0];
        const priorCycle = campaignFinance[1] ?? null;
        const receiptsBase = Math.max(latestCycle.total_receipts, 0);
        const indivPct =
          receiptsBase > 0
            ? Math.min(
                100,
                Math.round((latestCycle.individual_contributions / receiptsBase) * 1000) / 10
              )
            : 0;
        const pacPct =
          receiptsBase > 0
            ? Math.min(
                100,
                Math.round((latestCycle.pac_contributions / receiptsBase) * 1000) / 10
              )
            : 0;
        const itemizedKnown =
          latestCycle.individual_contributions +
          latestCycle.pac_contributions +
          latestCycle.party_contributions +
          latestCycle.candidate_self_funding;
        const otherTransfers = Math.max(
          0,
          Math.round((latestCycle.total_receipts - itemizedKnown) * 100) / 100
        );
        const otherPct =
          receiptsBase > 0
            ? Math.min(
                100,
                Math.round((otherTransfers / receiptsBase) * 1000) / 10
              )
            : 0;

        return (
          <section
            id="campaign-finance"
            className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-double border-[#ddd6c8] dark:border-[#2b2924] pb-4">
              <div className="flex items-center gap-2">
                <Landmark
                  className="h-5 w-5 text-slate-600 dark:text-neutral-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                      Campaign Finance Summary ({latestCycle.cycle} Cycle)
                    </h2>
                    {renderAttributionPill()}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Official Federal Election Commission (FEC) filings · Candidate ID{" "}
                    <span className="font-mono font-medium text-slate-700 dark:text-neutral-300">
                      {latestCycle.fec_candidate_id}
                    </span>
                    {latestCycle.coverage_end_date && (
                      <span>
                        {" "}
                        · Reported through{" "}
                        {formatShortDate(latestCycle.coverage_end_date)}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <a
                href={latestCycle.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3 py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
              >
                <span>View Official FEC Filings</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            {/* Key Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-4">
                <span className="block text-xs text-slate-500 dark:text-neutral-400">
                  Total Raised (Receipts)
                </span>
                <span className="block text-xl font-semibold tabular-nums text-slate-900 dark:text-neutral-100 mt-1">
                  {formatCurrency(latestCycle.total_receipts)}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-4">
                <span className="block text-xs text-slate-500 dark:text-neutral-400">
                  Total Spent (Disbursements)
                </span>
                <span className="block text-xl font-semibold tabular-nums text-slate-900 dark:text-neutral-100 mt-1">
                  {formatCurrency(latestCycle.total_disbursements)}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-4">
                <span className="block text-xs text-slate-500 dark:text-neutral-400">
                  Cash on Hand
                </span>
                <span className="block text-xl font-semibold tabular-nums text-slate-900 dark:text-neutral-100 mt-1">
                  {formatCurrency(latestCycle.cash_on_hand)}
                </span>
              </div>
            </div>

            {/* Uniform Funding Composition Breakdown */}
            <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/50 dark:bg-[#141416]/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                  Source Breakdown (All FEC Committee Types Uniformly)
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Last synced: {formatSyncTimestamp(latestCycle.last_synced_at)}
                </span>
              </div>

              {receiptsBase > 0 && (
                <div
                  className="h-2.5 w-full rounded-full overflow-hidden flex gap-[2px] bg-[#eae4d9] dark:bg-[#22201c]"
                  aria-label="Campaign receipts breakdown by source"
                >
                  {indivPct > 0 && (
                    <div
                      className="h-full bg-sky-600 dark:bg-sky-400"
                      style={{ width: `${indivPct}%` }}
                      title={`Individual Contributions: ${indivPct}%`}
                    />
                  )}
                  {pacPct > 0 && (
                    <div
                      className="h-full bg-amber-500 dark:bg-amber-400"
                      style={{ width: `${pacPct}%` }}
                      title={`PAC & Other Political Committees: ${pacPct}%`}
                    />
                  )}
                  {Math.max(0, 100 - indivPct - pacPct) > 0 && (
                    <div
                      className="h-full bg-stone-400 dark:bg-stone-500"
                      style={{ width: `${Math.max(0, 100 - indivPct - pacPct)}%` }}
                      title="Party Committees, Transfers & Other Receipts"
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 text-xs">
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-neutral-400">
                    <span className="h-2 w-2 rounded-full bg-sky-600 dark:bg-sky-400" />
                    Individual Contributions
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                    {formatCurrency(latestCycle.individual_contributions)}
                    {receiptsBase > 0 && (
                      <span className="ml-1.5 font-normal text-slate-500 dark:text-neutral-400">
                        ({indivPct}%)
                      </span>
                    )}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-neutral-400">
                    <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
                    PAC &amp; Other Committees
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                    {formatCurrency(latestCycle.pac_contributions)}
                    {receiptsBase > 0 && (
                      <span className="ml-1.5 font-normal text-slate-500 dark:text-neutral-400">
                        ({pacPct}%)
                      </span>
                    )}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-neutral-400">
                    <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-neutral-500" />
                    Party Committees
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                    {formatCurrency(latestCycle.party_contributions)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-neutral-400">
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-neutral-600" />
                    {latestCycle.candidate_self_funding > 0
                      ? "Candidate Self-Funding"
                      : "Transfers & Other Receipts"}
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                    {latestCycle.candidate_self_funding > 0
                      ? formatCurrency(latestCycle.candidate_self_funding)
                      : formatCurrency(otherTransfers)}
                    {latestCycle.candidate_self_funding === 0 &&
                      receiptsBase > 0 &&
                      otherPct > 0 && (
                        <span className="ml-1.5 font-normal text-slate-500 dark:text-neutral-400">
                          ({otherPct}%)
                        </span>
                      )}
                  </p>
                </div>
              </div>
            </div>

            {priorCycle && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-neutral-800 bg-white dark:bg-[#101012] px-4 py-2.5 text-xs text-slate-600 dark:text-neutral-400">
                <span>
                  <strong className="font-semibold text-slate-800 dark:text-neutral-200">
                    Prior {priorCycle.cycle} Cycle:
                  </strong>{" "}
                  Raised {formatCurrency(priorCycle.total_receipts)} · Spent{" "}
                  {formatCurrency(priorCycle.total_disbursements)} · Individual{" "}
                  {formatCurrency(priorCycle.individual_contributions)} · PACs{" "}
                  {formatCurrency(priorCycle.pac_contributions)}
                </span>
                <a
                  href={priorCycle.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                >
                  <span>{priorCycle.cycle} FEC record</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            )}

            {/* Top Contributing PACs & Committees (2024-2026 FEC pas2 Filings — Uniform Across All Groups) */}
            {topPacContributions.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/50 dark:bg-[#141416]/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                    Top Contributing PACs &amp; Committees (2024–2026 FEC Filings)
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Direct PAC contributions &amp; supporting independent expenditures
                  </span>
                </div>

                <ExpandablePacList pacs={topPacContributions} initialCount={5} />
              </div>
            )}

            {/* Neutral Selected PAC Filing Pill (AIPAC PAC / UDP 2024-2026 FEC + External Links) */}
            {aipacFecTotal != null && (
              <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#111114] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-600 bg-slate-100 dark:bg-[#1a1a1f] px-3 py-1 text-xs font-medium text-slate-800 dark:text-neutral-200">
                      <span className="text-slate-600 dark:text-neutral-400">
                        AIPAC PAC / UDP (2024–2026 FEC):
                      </span>
                      <strong className="font-semibold tabular-nums text-slate-950 dark:text-white">
                        {aipacFecTotal > 0
                          ? formatCurrency(aipacFecTotal)
                          : "$0 recorded"}
                      </strong>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Reflects direct supporting FEC filings from AIPAC PAC
                    (C00797670) and United Democracy Project (C00799031) in
                    2024–2026 only. Track AIPAC is an independent tracker whose
                    broader totals also include other pro-Israel PACs (such as J
                    Street or DMFI), earmarked individual donations, and earlier
                    career cycles.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={latestCycle.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#18181c] hover:bg-slate-100 dark:hover:bg-[#222228] px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
                  >
                    <span>FEC.gov</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href="https://www.trackaipac.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#18181c] hover:bg-slate-100 dark:hover:bg-[#222228] px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
                  >
                    <span>Track AIPAC</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
              Source: Official Federal Election Commission (FEC) All-Candidates
              Summary filings, displayed uniformly across all federal candidates.
              Use the official FEC link above to inspect itemized donors,
              specific PACs, committees, and independent expenditures.
            </p>
          </section>
        );
      })()}

      {/* State / Municipal / Unmatched Campaign Finance & Donors Pointer (omitted for appointed non-campaign offices) */}
      {official.selection_method !== "appointed" &&
        (official.level !== "federal" || campaignFinance.length === 0) && (() => {
        const financeLinks = publicRecordLinks.filter(
          (l) => l.category === "Campaign Finance"
        );
        return (
          <section
            id="campaign-finance"
            className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <Landmark
                  className="h-5 w-5 text-slate-600 dark:text-neutral-400"
                  aria-hidden="true"
                />
                <h2 className="font-serif text-xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                  Campaign Finance &amp; Donors
                </h2>
              </div>
              {renderAttributionPill()}
            </div>
            <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
              {official.level === "federal"
                ? "Federal campaign finance totals are published by the Federal Election Commission (FEC). No summary filing is currently stored for this official in our local dataset; search official FEC records directly below."
                : official.level === "state"
                  ? "State-level campaign donations and PAC filings are regulated by each state's elections or ethics agency rather than the federal FEC. Search current official filings directly at your state's disclosure portal below, or browse historical records on OpenSecrets."
                  : "Municipal campaign donations are filed with city clerks or county/state election boards rather than the federal FEC. Use the links below or your city's official elections portal to inspect local contributor filings."}
            </p>
            {financeLinks.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {financeLinks.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      item.sourceType === "official"
                        ? "inline-flex items-center gap-1.5 rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3.5 py-2 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
                        : "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
                    }
                  >
                    {item.sourceType === "official" && (
                      <span className="rounded bg-[#eae4d9] dark:bg-[#2b2924] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4c4942] dark:text-[#b8b3a8]">
                        Official
                      </span>
                    )}
                    <span>{item.name}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Upcoming & Active Legislation (Federal & State Legislators) */}
      {activeBills.length > 0 && (
        <section
          id="upcoming-legislation"
          className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-double border-[#ddd6c8] dark:border-[#2b2924] pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <FileText
                  className="h-5 w-5 text-[#4c4942] dark:text-[#b8b3a8]"
                  aria-hidden="true"
                />
                <h2 className="font-serif text-xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                  {official.level === "municipal"
                    ? "Recent Local Ordinances & Resolutions"
                    : "Upcoming & Active Legislation"}
                </h2>
                {renderAttributionPill()}
              </div>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                {official.level === "federal"
                  ? "Pending bills active in Congress (source: Congress.gov). Tap 'Contact About Bill' to copy the bill reference and reach this representative's office directly."
                  : official.level === "municipal"
                    ? `Recent ordinances and resolutions before ${official.jurisdiction_name} (source: official Legistar public portal).`
                    : `Pending bills active in the ${official.state_code} legislature (source: Open States). Tap 'Contact About Bill' to copy the bill reference and reach this legislator's office directly.`}
              </p>
            </div>
            {(official.level !== "municipal" || official.website_url) && (
            <a
              href={
                official.level === "federal"
                  ? official.category === "us_senate"
                    ? "https://www.senate.gov/legislative/active_leg_page.htm"
                    : "https://docs.house.gov/floor/"
                  : official.level === "municipal"
                    ? official.website_url!
                    : `https://openstates.org/${official.state_code.trim().toLowerCase()}/bills/`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c21] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
            >
              <span>
                {official.level === "federal"
                  ? official.category === "us_senate"
                    ? "Official Senate Floor Schedule"
                    : "Official House Floor This Week"
                  : official.level === "municipal"
                    ? "Official Council Portal"
                    : `All ${official.state_code} Bills (Open States)`}
              </span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            )}
          </div>

          <ExpandableActiveBillsList
            bills={activeBills}
            officialName={official.full_name}
            officePhone={official.office_phone}
            emailOrForm={official.email_or_form}
            websiteUrl={official.website_url}
            initialCount={5}
          />
        </section>
      )}

      {/* Voting History (Legislators) vs. Neutral Executive / Mayor Note */}
      <section
        id="voting-record"
        className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-double border-[#ddd6c8] dark:border-[#2b2924] pb-4">
          <div className="flex items-center gap-2">
            {isJudicialRole ? (
              <Scale
                className="h-5 w-5 text-slate-600 dark:text-neutral-400"
                aria-hidden="true"
              />
            ) : isExecutiveRole ? (
              <Building2
                className="h-5 w-5 text-slate-600 dark:text-neutral-400"
                aria-hidden="true"
              />
            ) : (
              <FileText
                className="h-5 w-5 text-slate-600 dark:text-neutral-400"
                aria-hidden="true"
              />
            )}
            <h2 className="font-serif text-xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
              {official.is_incoming
                ? "Incoming Official — Swearing-In Pending"
                : isJudicialRole
                  ? "Judicial Opinions & Court Record"
                  : isExecutiveRole
                    ? official.category === "police_chief"
                      ? "Municipal Law Enforcement Role"
                      : official.category === "county_sheriff"
                      ? "County Law Enforcement Role"
                      : official.category === "district_attorney"
                        ? "County Prosecutor Role"
                        : official.category === "county_executive"
                          ? "County Executive & Governance"
                          : official.level === "municipal"
                            ? "Executive Role & Municipal Governance"
                            : "Executive Role & Official Actions"
                    : "Recent Legislative Roll-Call Votes"}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {renderAttributionPill()}
            {!official.is_incoming &&
              !isExecutiveRole &&
              !isJudicialRole &&
              votes.length > 0 && (
              <>
                <Link
                  href={`/votes?o=${official.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3 py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compare with other officials</span>
                </Link>
                {official.level === "federal" && (
                  <Link
                    href="/votes?tab=bills"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-transparent hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3 py-1.5 text-xs font-medium text-[#4c4942] dark:text-[#b8b3a8] transition-colors"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Find a bill or resolution</span>
                  </Link>
                )}
              </>
            )}
            <span className="text-xs text-slate-500 dark:text-neutral-400">
              Last synced: {formatSyncTimestamp(official.last_synced_at)}
            </span>
          </div>
        </div>

        {official.is_incoming ? (
          <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/[0.07] p-5 space-y-2.5">
            <div className="flex items-start gap-3">
              <Clock
                className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-sm text-slate-800 dark:text-neutral-200 leading-relaxed">
                <p className="font-semibold text-slate-900 dark:text-neutral-100">
                  Elected — scheduled to take office{" "}
                  {formatShortDate(official.term_start)}.
                </p>
                <p className="text-slate-700 dark:text-neutral-300">
                  {official.governance_note ??
                    "This official won election and has not yet been sworn in. Official legislative roll-call voting records and office contact information will be added once the new term begins."}
                </p>
              </div>
            </div>
          </div>
        ) : isJudicialRole ? (
          <div className="space-y-5">
            {judicialOpinions.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Recent Published Opinions
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                    Source: CourtListener (Free Law Project)
                  </span>
                </div>
                <ExpandableJudicialOpinionsList
                  opinions={judicialOpinions}
                  initialCount={5}
                />
              </div>
            )}

            <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#141416] p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Scale
                  className="h-5 w-5 text-slate-600 dark:text-neutral-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-2 text-sm text-slate-700 dark:text-neutral-300 leading-relaxed">
                  <p className="font-medium text-slate-900 dark:text-neutral-100">
                    {judicialOpinions.length > 0
                      ? `About ${official.jurisdiction_name} & Full Opinion Archive`
                      : `Browse published appellate opinions from ${official.jurisdiction_name}.`}
                  </p>
                  <p>
                    {official.governance_note
                      ? official.governance_note.replace(
                          /\s*Justices issue judicial opinions rather than legislative roll-call votes\.?/i,
                          ""
                        )
                      : official.category === "us_supreme_court"
                        ? "Review published opinions, oral arguments, and court dockets through SupremeCourt.gov, Oyez, or CourtListener below."
                        : official.category === "us_circuit_court"
                          ? "Review published federal appellate opinions, oral arguments, and dockets through the official U.S. Court of Appeals portal or CourtListener below."
                          : "Review published opinions, oral arguments, and court dockets through the official state supreme court portal or CourtListener below."}
                  </p>
                </div>
              </div>
              <div className="pt-2 sm:pl-8 flex flex-wrap gap-2.5 sm:gap-3">
                {official.website_url && (
                  <a
                    href={official.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
                  >
                    <span className="rounded bg-[#eae4d9] dark:bg-[#2b2924] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4c4942] dark:text-[#b8b3a8]">
                      Official
                    </span>
                    <span>{official.jurisdiction_name} Opinions &amp; Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                <a
                  href={`https://www.courtlistener.com/?q=${encodeURIComponent(official.full_name)}&type=o`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#0b0b0c] px-3.5 py-2 sm:py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-[#1c1c1f] transition-colors"
                >
                  <span>Search Authored Opinions on CourtListener</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        ) : isExecutiveRole ? (
          <div className="space-y-5">
            <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#141416] p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Info
                  className="h-5 w-5 text-slate-600 dark:text-neutral-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-2 text-sm text-slate-700 dark:text-neutral-300 leading-relaxed">
                  <p className="font-medium text-slate-900 dark:text-neutral-100">
                    {official.category === "us_president"
                      ? "The President of the United States is the federal chief executive rather than a legislative roll-call voter."
                      : official.category === "us_vice_president"
                        ? "The Vice President serves as President of the U.S. Senate (casting tie-breaking votes) rather than a regular floor voter."
                        : official.category === "police_chief"
                          ? "City Police Chiefs and Commissioners are appointed municipal law enforcement leaders rather than legislative roll-call voters."
                          : official.category === "county_sheriff"
                            ? "County Sheriffs are chief local law enforcement officers rather than legislative roll-call voters."
                            : official.category === "district_attorney"
                              ? "District Attorneys and County Prosecutors are chief local criminal prosecutors rather than legislative roll-call voters."
                              : official.category === "county_executive"
                                ? "County Executives and Board Chairs oversee county administration and budgets rather than state legislative roll-call votes."
                                : official.level === "municipal"
                                  ? "Mayors are municipal executives rather than legislative roll-call voters."
                                  : official.category === "attorney_general"
                                    ? "State Attorneys General are chief legal officers rather than legislative roll-call voters."
                                    : official.category === "secretary_of_state"
                                      ? "Secretaries of State are statewide executive officers overseeing elections and public filings rather than legislative roll-call voters."
                                      : official.category === "state_treasurer"
                                        ? "State Treasurers are statewide financial executives overseeing public funds and investments rather than legislative roll-call voters."
                                        : official.category === "state_auditor"
                                          ? "State Auditors and Comptrollers conduct independent oversight of state agencies and public spending rather than casting legislative votes."
                                          : official.category === "lieutenant_governor"
                                            ? "Lieutenant Governors are statewide executive officers (and in many states preside over the State Senate as tie-breakers) rather than regular legislative roll-call voters."
                                            : "Governors are state chief executives rather than legislative roll-call voters."}
                  </p>
                  <p>
                    {official.governance_note ??
                      "This office holds executive rather than legislative roll-call voting responsibilities. Refer to official municipal or state executive portals for office hours, budgets, directives, and public meeting records."}
                  </p>
                </div>
              </div>

              {(official.website_url || stateExecPortal) && (
                <div className="pt-2 sm:pl-8 flex flex-wrap gap-2.5 sm:gap-3">
                  {stateExecPortal && (
                    <a
                      href={stateExecPortal.executiveOrdersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
                    >
                      <span className="rounded bg-[#eae4d9] dark:bg-[#2b2924] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4c4942] dark:text-[#b8b3a8]">
                        Official
                      </span>
                      <span>{stateExecPortal.executiveOrdersLabel}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {official.website_url && (
                    <a
                      href={official.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#0b0b0c] px-3.5 py-2 sm:py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-[#1c1c1f] transition-colors"
                    >
                      <span>
                        {official.level === "municipal"
                          ? `Official ${official.jurisdiction_name} Portal & Office Hours`
                          : `Official ${official.jurisdiction_name} Portal`}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {official.category === "governor" && (
                    <a
                      href={`https://openstates.org/${official.state_code.trim().toLowerCase()}/bills/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#0b0b0c] px-3.5 py-2 sm:py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-[#1c1c1f] transition-colors"
                    >
                      <span>All State Bills (Open States)</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {official.email_or_form &&
                    official.email_or_form.startsWith("http") &&
                    official.email_or_form !== official.website_url && (
                      <a
                        href={official.email_or_form}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#0b0b0c] px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-[#1c1c1f] transition-colors"
                      >
                        <span>Public Contact &amp; Agendas</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                </div>
              )}
            </div>

            {official.category === "us_president" && executiveOrders.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Recent Signed Executive Orders ({executiveOrders.length})
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                    Source: National Archives Federal Register
                  </span>
                </div>
                <ExpandableExecutiveOrdersList
                  orders={executiveOrders}
                  initialCount={6}
                />
              </div>
            )}

            {(official.category === "governor" ||
              official.category === "us_president") &&
              governorActions.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Recent Bills Signed &amp; Vetoed
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                    {official.category === "us_president"
                      ? "Source: U.S. Senate & Congress.gov legislative records"
                      : "Source: Open States legislative action records"}
                  </span>
                </div>
                <ExpandableGovernorActionsList
                  actions={governorActions}
                  initialCount={5}
                />
              </div>
            )}
          </div>
        ) : votes.length > 0 ? (
          <ExpandableVoteList
            votes={votes}
            fromParam={safeFromParam}
            initialCount={5}
          />
        ) : (
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            No recent roll-call votes are currently recorded for this official
            in the local dataset.
          </p>
        )}
      </section>

      {/* On-Site Committee Assignments & Sponsored Legislation */}
      {(bio.committees.length > 0 || sponsoredBills.length > 0) && (
        <ExpandableSponsoredBillsList
          committees={bio.committees}
          sponsoredBills={sponsoredBills}
          initialCount={5}
        />
      )}

      {/* On-Site STOCK Act PTR Filings */}
      {stockDisclosures.length > 0 && (
        <ExpandableStockDisclosuresList
          disclosures={stockDisclosures}
          chamberLabel={official.category === "us_senate" ? "Senate" : "House"}
          initialCount={6}
        />
      )}

      {/* Collapsible Primary Sources & External Trackers Drawer */}
      <PrimarySourcesAccordion
        officialName={official.full_name}
        links={publicRecordLinks}
        dojMentions={dojMentions}
        hasOnSiteStockFilings={stockDisclosures.length > 0}
      />

      {/* Off-Platform Organizing & Community Pointers */}
      <section
        id="community"
        className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-neutral-800 pb-3">
          <MessageSquare
            className="h-5 w-5 text-slate-600 dark:text-neutral-400"
            aria-hidden="true"
          />
          <h2 className="font-serif text-xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
            Off-Platform Community & Organizing Spaces
          </h2>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#141416] px-4 py-3 text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
          <strong className="font-semibold text-slate-900 dark:text-neutral-100">
            Independent External Spaces Notice:
          </strong>{" "}
          The community links below lead to independent, user-run spaces (such
          as Reddit or Discord). This portal does not host internal forums, does
          not moderate or endorse external groups, and does not share visitor
          data with external platforms.
        </div>

        {communityLinks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {communityLinks.map((link) => (
              <a
                key={`${link.platform}-${link.url}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#141416]/60 p-4 hover:border-slate-400 dark:hover:border-neutral-500 hover:bg-slate-50/70 dark:hover:bg-[#1c1c1f] transition-colors flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-neutral-300">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full ${
                          link.platform === "Reddit"
                            ? "bg-orange-500"
                            : link.platform === "Discord"
                              ? "bg-indigo-500 dark:bg-indigo-400"
                              : "bg-[#0f5257] dark:bg-amber-400"
                        }`}
                      />
                      <span>
                        {link.platform} · {link.scopeLabel}
                      </span>
                    </span>
                    <ExternalLink
                      className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    {link.name}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                    {link.description}
                  </p>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            No external community directory links are listed for this
            jurisdiction yet.
          </p>
        )}
      </section>
    </div>
  );
}
