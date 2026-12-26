"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  ExternalLink,
  GitCompareArrows,
  Search,
  Users,
} from "lucide-react";
import {
  buildOfficialIdsParam,
  formatShortDate,
  formatSyncTimestamp,
  formatVotePosition,
  parseJurisdictionParam,
} from "@/lib/format";
import { getPartyStyle, getVotePositionBadgeStyle } from "@/lib/party-styles";
import type { BillDetailResponse, BillMemberVote, VotePosition } from "@/lib/types";

const SESSION_STORAGE_KEY = "civic_portal_public_jurisdictions";

interface BillRollCallViewProps {
  bill: BillDetailResponse;
  fromParam: string;
}

export function BillRollCallView({ bill, fromParam }: BillRollCallViewProps) {
  const [selectedChamber, setSelectedChamber] = useState<string>("all");
  const [selectedState, setSelectedState] = useState<string>("all");
  const [selectedParty, setSelectedParty] = useState<string>("all");
  const [selectedPosition, setSelectedPosition] = useState<string>("all");
  const [onlyCrossovers, setOnlyCrossovers] = useState<boolean>(false);
  const [searchText, setSearchText] = useState<string>("");
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [delegationJurisdictionIds, setDelegationJurisdictionIds] = useState<
    number[]
  >(() => parseJurisdictionParam(fromParam));

  // Read optional public jurisdiction IDs from sessionStorage (zero personal data)
  useEffect(() => {
    if (fromParam) {
      setDelegationJurisdictionIds(parseJurisdictionParam(fromParam));
      return;
    }
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { jurisdictionIds?: number[] };
      if (Array.isArray(parsed.jurisdictionIds)) {
        setDelegationJurisdictionIds(
          parsed.jurisdictionIds.filter((n) => Number.isInteger(n) && n > 0)
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, [fromParam]);

  const allVotes = useMemo<BillMemberVote[]>(() => {
    return bill.chambers.flatMap((c) => c.votes);
  }, [bill.chambers]);

  // Compute each chamber's party majority position (Democratic / Republican) for purely mathematical crossover detection
  const crossoverKeySet = useMemo(() => {
    const keys = new Set<string>();
    for (const chamber of bill.chambers) {
      const majByParty = new Map<string, "yea" | "nay">();
      for (const pb of chamber.party_breakdown) {
        if (pb.party !== "Democratic" && pb.party !== "Republican") continue;
        if (pb.yea > pb.nay) majByParty.set(pb.party, "yea");
        else if (pb.nay > pb.yea) majByParty.set(pb.party, "nay");
      }
      for (const mv of chamber.votes) {
        if (mv.position !== "yea" && mv.position !== "nay") continue;
        const maj = mv.party ? majByParty.get(mv.party) : undefined;
        if (maj && mv.position !== maj) {
          keys.add(`${mv.chamber}|${mv.official_id}`);
        }
      }
    }
    return keys;
  }, [bill.chambers]);

  const stateOptions = useMemo(() => {
    return Array.from(new Set(allVotes.map((v) => v.state_code))).sort();
  }, [allVotes]);

  const partyOptions = useMemo(() => {
    const parties = new Set<string>();
    for (const v of allVotes) {
      if (v.party) parties.add(v.party);
    }
    return Array.from(parties).sort();
  }, [allVotes]);

  const delegationVotes = useMemo(() => {
    if (delegationJurisdictionIds.length === 0) return [];
    const jSet = new Set(delegationJurisdictionIds);
    return allVotes.filter((v) => jSet.has(v.jurisdiction_id));
  }, [allVotes, delegationJurisdictionIds]);

  const filteredVotes = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allVotes.filter((v) => {
      if (selectedChamber !== "all" && v.chamber !== selectedChamber) {
        return false;
      }
      if (selectedState !== "all" && v.state_code !== selectedState) {
        return false;
      }
      if (selectedParty !== "all" && (v.party ?? "") !== selectedParty) {
        return false;
      }
      if (selectedPosition !== "all" && v.position !== selectedPosition) {
        return false;
      }
      if (onlyCrossovers && !crossoverKeySet.has(`${v.chamber}|${v.official_id}`)) {
        return false;
      }
      if (q) {
        const hay =
          `${v.full_name} ${v.jurisdiction_name} ${v.state_code} ${v.role_title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allVotes,
    selectedChamber,
    selectedState,
    selectedParty,
    selectedPosition,
    onlyCrossovers,
    crossoverKeySet,
    searchText,
  ]);

  function toggleCompare(officialId: number) {
    setCompareIds((prev) => {
      if (prev.includes(officialId)) {
        return prev.filter((id) => id !== officialId);
      }
      if (prev.length >= 6) return prev;
      return [...prev, officialId];
    });
  }

  const compareHref =
    compareIds.length > 0
      ? `/votes?o=${encodeURIComponent(buildOfficialIdsParam(compareIds))}`
      : "/votes";

  const delegationCompareIds = useMemo(() => {
    return Array.from(new Set(delegationVotes.map((v) => v.official_id))).slice(
      0,
      6
    );
  }, [delegationVotes]);

  const stateCompareIds = useMemo(() => {
    if (selectedState === "all") return [];
    return Array.from(
      new Set(
        filteredVotes
          .filter((v) => v.state_code === selectedState)
          .map((v) => v.official_id)
      )
    ).slice(0, 6);
  }, [filteredVotes, selectedState]);

  const officialDetailSuffix = fromParam
    ? `?from=${encodeURIComponent(fromParam)}`
    : "";

  return (
    <div className="space-y-8">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/votes"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Votes, Bills &amp; Checks</span>
          </Link>
          {fromParam && (
            <Link
              href={`/?j=${encodeURIComponent(fromParam)}`}
              className="text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100 underline underline-offset-4"
            >
              Return to ZIP lookup results
            </Link>
          )}
        </div>

        <Link
          href={compareHref}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-[#0f5257] dark:text-amber-300 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 transition-colors"
        >
          <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {compareIds.length > 0
              ? `Compare ${compareIds.length} Selected`
              : "Open Side-by-Side Comparator"}
          </span>
        </Link>
      </div>

      {/* Bill Header */}
      <section className="relative overflow-hidden bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 shadow-sm space-y-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#0f5257] dark:bg-amber-500/80"
        />

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-[#141416] px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-neutral-100">
                {bill.bill_number}
              </span>
              {bill.is_cross_chamber ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-[#0f5257] dark:text-amber-300">
                  <Building2 className="h-3 w-3" aria-hidden="true" />
                  <span>Voted in Both Chambers</span>
                </span>
              ) : (
                bill.chambers.map((c) => (
                  <span
                    key={c.roll_call_id}
                    className="inline-flex items-center rounded-full border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-neutral-300"
                  >
                    {c.chamber}
                  </span>
                ))
              )}
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee] leading-snug">
              {bill.title}
            </h1>

            {bill.summary && (
              <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                {bill.summary}
              </p>
            )}

            {bill.crs_summary && (
              <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] p-4 space-y-1.5 mt-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6f6a60] dark:text-[#9c968b]">
                  Official CRS Bill Summary (Library of Congress)
                </p>
                <p className="text-xs sm:text-sm text-[#1a1916] dark:text-[#e7e4dc] leading-relaxed whitespace-pre-line">
                  {bill.crs_summary}
                </p>
              </div>
            )}

            {(bill.policy_area || (bill.subjects && bill.subjects.length > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {bill.policy_area && (
                  <span className="rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7] dark:bg-[#1c1b18] px-2 py-0.5 text-[11px] font-semibold text-[#4c4942] dark:text-[#b8b3a8]">
                    {bill.policy_area}
                  </span>
                )}
                {(bill.subjects ?? []).map((subj) => (
                  <span
                    key={subj}
                    className="rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] px-2 py-0.5 text-[11px] text-[#6f6a60] dark:text-[#9c968b]"
                  >
                    {subj}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
            <div className="flex flex-wrap gap-2">
              {bill.chambers.map(
                (c) =>
                  c.source_url && (
                    <a
                      key={c.roll_call_id}
                      href={c.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c20] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
                    >
                      <span>{c.chamber} Official Record</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )
              )}
            </div>
            {bill.last_synced_at && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Last synced: {formatSyncTimestamp(bill.last_synced_at)}
                </span>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Looked-Up Delegation Spotlight (Public Jurisdiction IDs Only) */}
      {delegationVotes.length > 0 && (
        <section className="bg-white dark:bg-[#141412] border border-[#b6d8da] dark:border-amber-500/30 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users
                className="h-4 w-4 text-[#0f5257] dark:text-amber-400"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                How Your Looked-Up Delegation Voted
              </h2>
            </div>
            {delegationCompareIds.length >= 2 && (
              <Link
                href={`/votes?o=${encodeURIComponent(
                  buildOfficialIdsParam(delegationCompareIds)
                )}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5257] dark:text-amber-300 hover:underline"
              >
                <span>Compare their full voting records</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {delegationVotes.map((mv) => {
              const pStyle = getPartyStyle(mv.party);
              return (
                <Link
                  key={`${mv.chamber}-${mv.official_id}`}
                  href={`/officials/${mv.official_id}${officialDetailSuffix}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#141416] p-3 hover:border-slate-400 dark:hover:border-neutral-600 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 truncate">
                      {mv.full_name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-neutral-400 truncate">
                      {mv.chamber} ·{" "}
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`inline-block h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                        />
                        {mv.party ?? "Unaffiliated"}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${getVotePositionBadgeStyle(
                      mv.position
                    )}`}
                  >
                    {formatVotePosition(mv.position)}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Chamber Breakdown Cards (Side-by-Side when Both Chambers Voted) */}
      <section
        className={`grid grid-cols-1 ${
          bill.chambers.length >= 2 ? "lg:grid-cols-2" : ""
        } gap-6`}
      >
        {bill.chambers.map((chamber) => {
          const decidedTotal = chamber.yea_count + chamber.nay_count;
          const yeaPct =
            decidedTotal > 0 ? (chamber.yea_count / decidedTotal) * 100 : 0;
          const nayPct =
            decidedTotal > 0 ? (chamber.nay_count / decidedTotal) * 100 : 0;

          return (
            <div
              key={chamber.roll_call_id}
              className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-neutral-800 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
                    {chamber.chamber}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Vote Date: {formatShortDate(chamber.vote_date)} ·{" "}
                    {chamber.total_votes} recorded members
                  </p>
                </div>
                <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-[#141416] px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-neutral-200">
                  {chamber.result ?? "Recorded"}
                </span>
              </div>

              {/* Overall Tally & Ratio Bar */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/10 py-2 px-1">
                    <span className="block text-lg font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
                      {chamber.yea_count}
                    </span>
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Yea
                    </span>
                  </div>
                  <div className="rounded-lg border border-rose-200/80 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 py-2 px-1">
                    <span className="block text-lg font-semibold tabular-nums text-rose-800 dark:text-rose-300">
                      {chamber.nay_count}
                    </span>
                    <span className="text-[11px] font-medium text-rose-700 dark:text-rose-400">
                      Nay
                    </span>
                  </div>
                  <div className="rounded-lg border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/70 dark:bg-amber-500/10 py-2 px-1">
                    <span className="block text-lg font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                      {chamber.present_count + chamber.abstain_count}
                    </span>
                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      Present
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] py-2 px-1">
                    <span className="block text-lg font-semibold tabular-nums text-slate-700 dark:text-neutral-300">
                      {chamber.not_voting_count}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                      Not Voting
                    </span>
                  </div>
                </div>

                {decidedTotal > 0 && (
                  <div
                    className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-neutral-800"
                    aria-label={`Yea ${chamber.yea_count}, Nay ${chamber.nay_count}`}
                  >
                    <div
                      className="h-full bg-emerald-500 dark:bg-emerald-400"
                      style={{ width: `${yeaPct}%` }}
                    />
                    <div
                      className="h-full bg-rose-500 dark:bg-rose-400"
                      style={{ width: `${nayPct}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Party Breakdown Table */}
              {chamber.party_breakdown.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Breakdown by Party
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-neutral-800 text-slate-500 dark:text-neutral-400">
                          <th className="py-1.5 pr-3 font-medium">Party</th>
                          <th className="py-1.5 px-2 font-medium text-right">
                            Yea
                          </th>
                          <th className="py-1.5 px-2 font-medium text-right">
                            Nay
                          </th>
                          <th className="py-1.5 px-2 font-medium text-right">
                            NV / Pres.
                          </th>
                          <th className="py-1.5 pl-3 font-medium w-28">Split</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                        {chamber.party_breakdown.map((pb) => {
                          const pStyle = getPartyStyle(pb.party);
                          const pDecided = pb.yea + pb.nay;
                          const pYeaPct =
                            pDecided > 0 ? (pb.yea / pDecided) * 100 : 0;
                          const pNayPct =
                            pDecided > 0 ? (pb.nay / pDecided) * 100 : 0;

                          return (
                            <tr key={pb.party}>
                              <td className="py-2 pr-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${pStyle.badge}`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                                  />
                                  {pb.party}
                                </span>
                              </td>
                              <td className="py-2 px-2 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                                {pb.yea}
                              </td>
                              <td className="py-2 px-2 text-right font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                                {pb.nay}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums text-slate-500 dark:text-neutral-400">
                                {pb.not_voting + pb.present + pb.abstain}
                              </td>
                              <td className="py-2 pl-3">
                                {pDecided > 0 ? (
                                  <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-neutral-800">
                                    <div
                                      className="h-full bg-emerald-500 dark:bg-emerald-400"
                                      style={{ width: `${pYeaPct}%` }}
                                    />
                                    <div
                                      className="h-full bg-rose-500 dark:bg-rose-400"
                                      style={{ width: `${pNayPct}%` }}
                                    />
                                  </div>
                                ) : (
                                  <span className="text-slate-400 dark:text-neutral-600">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {chamber.title !== bill.title && (
                <p className="text-xs text-slate-500 dark:text-neutral-400 pt-2 border-t border-slate-100 dark:border-neutral-800">
                  Recorded question: {chamber.title}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {/* Filterable Full Member Roll Call */}
      <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-neutral-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-100">
              Individual Member Roll Call
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Showing {filteredVotes.length} of {allVotes.length} recorded
              members. Select up to 6 members to compare their broader voting
              records side-by-side.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stateCompareIds.length >= 2 && (
              <Link
                href={`/votes?o=${encodeURIComponent(
                  buildOfficialIdsParam(stateCompareIds)
                )}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
              >
                <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Compare {selectedState} members</span>
              </Link>
            )}

            {compareIds.length > 0 && (
              <div className="inline-flex items-center gap-2">
                <Link
                  href={compareHref}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#0c0c0b] transition-colors shadow-sm"
                >
                  <span>Compare {compareIds.length} Selected</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-neutral-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter by member name or district…"
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
            />
          </div>

          {bill.chambers.length >= 2 && (
            <select
              aria-label="Filter by chamber"
              value={selectedChamber}
              onChange={(e) => setSelectedChamber(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-2 text-xs text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
            >
              <option value="all">Both Chambers</option>
              {bill.chambers.map((c) => (
                <option key={c.chamber} value={c.chamber}>
                  {c.chamber}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by state"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-2 text-xs text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
          >
            <option value="all">All States ({stateOptions.length})</option>
            {stateOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by party"
            value={selectedParty}
            onChange={(e) => setSelectedParty(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-2 text-xs text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
          >
            <option value="all">All Parties</option>
            {partyOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {/* Position Quick Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: "all", label: "All Positions" },
              { value: "yea", label: "Yea" },
              { value: "nay", label: "Nay" },
              { value: "present", label: "Present" },
              { value: "not_voting", label: "Not Voting" },
            ] as Array<{ value: "all" | VotePosition; label: string }>
          ).map((opt) => {
            const active = selectedPosition === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelectedPosition(opt.value)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white dark:border-neutral-200 dark:bg-neutral-100 dark:text-neutral-950"
                    : "border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#1c1c20]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          {crossoverKeySet.size > 0 && (
            <button
              type="button"
              aria-pressed={onlyCrossovers}
              onClick={() => setOnlyCrossovers((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                onlyCrossovers
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-200"
                  : "border-amber-300/70 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 text-amber-900 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-amber-500/20"
              }`}
            >
              <span>Party Crossovers Only ({crossoverKeySet.size})</span>
            </button>
          )}
        </div>

        {/* Member Table */}
        {filteredVotes.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-neutral-800 text-slate-500 dark:text-neutral-400">
                  <th className="py-2.5 pr-3 font-medium">Official</th>
                  <th className="py-2.5 px-3 font-medium">Chamber</th>
                  <th className="py-2.5 px-3 font-medium">State / Seat</th>
                  <th className="py-2.5 px-3 font-medium">Party</th>
                  <th className="py-2.5 px-3 font-medium">Vote</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Compare</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                {filteredVotes.map((mv) => {
                  const pStyle = getPartyStyle(mv.party);
                  const isSelected = compareIds.includes(mv.official_id);
                  const maxReached = !isSelected && compareIds.length >= 6;
                  return (
                    <tr
                      key={`${mv.chamber}-${mv.official_id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#141416]/70 transition-colors"
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/officials/${mv.official_id}${officialDetailSuffix}`}
                            className="font-semibold text-slate-900 dark:text-neutral-100 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
                          >
                            {mv.full_name}
                          </Link>
                          {crossoverKeySet.has(`${mv.chamber}|${mv.official_id}`) && (
                            <span
                              title="Voted opposite their party's chamber majority on this roll call"
                              className="rounded border border-amber-300/70 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                            >
                              Cross-Party
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-neutral-400">
                        {mv.chamber}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-neutral-300">
                        <span className="font-mono font-semibold text-slate-900 dark:text-neutral-100 mr-1.5">
                          {mv.state_code}
                        </span>
                        <span className="text-slate-500 dark:text-neutral-400">
                          {mv.jurisdiction_name}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${pStyle.badge}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                          />
                          {mv.party ?? "Unaffiliated"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getVotePositionBadgeStyle(
                            mv.position
                          )}`}
                        >
                          {formatVotePosition(mv.position)}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={maxReached}
                          onClick={() => toggleCompare(mv.official_id)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                            isSelected
                              ? "border-[#0f5257] bg-[#edf6f6] dark:border-amber-500/50 dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-300"
                              : maxReached
                                ? "border-slate-200 dark:border-neutral-800 text-slate-400 dark:text-neutral-600 cursor-not-allowed"
                                : "border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300 hover:border-slate-400 dark:hover:border-neutral-500"
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Selected</span>
                            </>
                          ) : (
                            <span>+ Compare</span>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-neutral-400 py-6 text-center">
            No member votes match the current filters.
          </p>
        )}
      </section>
    </div>
  );
}
