"use client";

import { useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  Search,
  ShieldCheck,
  Vote,
} from "lucide-react";
import type { StateVoterPortal } from "@/lib/state-voter-portals";
import type { VoterInfoResponse, VoterLocationItem } from "@/lib/voter-info";
import { formatShortDate } from "@/lib/format";

interface VoterInfoPanelProps {
  voterPortal: StateVoterPortal;
}

function LocationGroup({
  title,
  items,
}: {
  title: string;
  items: VoterLocationItem[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400">
        {title} ({items.length})
      </h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {items.map((loc, idx) => (
          <div
            key={`${loc.name}-${loc.address}-${idx}`}
            className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0d] p-3 space-y-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
                {loc.name}
              </p>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline shrink-0"
              >
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>Map</span>
              </a>
            </div>
            {loc.address !== loc.name && (
              <p className="text-[11px] text-slate-600 dark:text-neutral-400">
                {loc.address}
              </p>
            )}
            {(loc.startDate || loc.endDate) && (
              <p className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-neutral-400">
                <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {loc.startDate && loc.endDate
                    ? `${formatShortDate(loc.startDate)} – ${formatShortDate(loc.endDate)}`
                    : formatShortDate(loc.startDate || loc.endDate || "")}
                </span>
              </p>
            )}
            {loc.hours && (
              <p className="flex items-start gap-1 text-[11px] text-slate-600 dark:text-neutral-400 whitespace-pre-line">
                <Clock
                  className="h-3 w-3 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{loc.hours}</span>
              </p>
            )}
            {loc.notes && (
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 italic">
                {loc.notes}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function VoterInfoPanel({ voterPortal }: VoterInfoPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [addressInput, setAddressInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [voterData, setVoterData] = useState<VoterInfoResponse | null>(null);
  const [showAllContests, setShowAllContests] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = addressInput.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setVoterData(null);
    setShowAllContests(false);

    try {
      const res = await fetch("/api/voter-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: trimmed }),
      });
      const data = (await res.json()) as VoterInfoResponse;
      setVoterData(data);
    } catch {
      setVoterData({
        status: "error",
        message:
          "Unable to reach the live voter info service. Use your state's official voter portal below.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/65 dark:bg-[#141412] overflow-hidden text-xs max-w-full">
      {/* Compact bar (stacks cleanly on mobile) */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 px-3.5 sm:px-4 py-3 sm:py-2.5">
        <div className="flex items-start sm:items-center gap-2 text-[#4c4942] dark:text-[#b8b3a8] min-w-0">
          <Vote
            className="h-4 w-4 text-[#0f5257] dark:text-[#b8b3a8] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <span className="leading-snug break-words">
            <strong className="font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
              {voterPortal.stateName} Voter Info:
            </strong>{" "}
            Check registration, polling places, early voting, and sample ballots.
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto min-w-0">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#0f5257] dark:border-amber-500/40 bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500/15 dark:hover:bg-amber-500/25 px-3 py-2 sm:py-1 text-xs font-semibold text-white dark:text-amber-200 transition-colors cursor-pointer w-full sm:w-auto"
          >
            <MapPin className="h-3.5 w-3.5 sm:h-3 sm:w-3 shrink-0" aria-hidden="true" />
            <span>Polling Place &amp; Ballot</span>
            {isOpen ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
          <a
            href={voterPortal.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#faf8f4] dark:hover:bg-[#24221e] px-3 py-2 sm:py-1 text-xs font-medium text-[#1a1916] dark:text-[#e7e4dc] transition-colors w-full sm:w-auto text-center break-words"
          >
            <span className="min-w-0 break-words">{voterPortal.agencyName}</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Expandable transient VIP lookup drawer */}
      {isOpen && (
        <div className="border-t border-[#b6d8da]/70 dark:border-[#2b2924] bg-white/90 dark:bg-[#141412] px-3.5 sm:px-4 py-4 space-y-4">
          <div className="space-y-2">
            <form
              onSubmit={handleLookup}
              className="flex flex-col sm:flex-row gap-2"
            >
              <label htmlFor="voter-info-address" className="sr-only">
                Street address for polling place and sample ballot lookup
              </label>
              <div className="relative flex-1 min-w-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 text-slate-400 dark:text-neutral-500"
                  aria-hidden="true"
                />
                <input
                  id="voter-info-address"
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="Street address, city, state & ZIP"
                  autoComplete="off"
                  className="w-full min-w-0 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141418] pl-9 pr-3 py-2.5 sm:py-2 text-base sm:text-xs text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-[#0f5257] dark:focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5257]/30 dark:focus-visible:ring-amber-400/35"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading || addressInput.trim().length < 5}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 disabled:opacity-50 px-4 py-2.5 sm:py-2 text-xs font-semibold text-white dark:text-[#0c0c0b] transition-colors cursor-pointer w-full sm:w-auto shrink-0"
              >
                {isLoading ? "Checking..." : "Check Live Voter Info"}
              </button>
            </form>
            <p className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-neutral-400">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#0f5257] dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Transient lookup: your address is proxied server-side to the
                Voting Information Project feed without your IP or cookies, and
                is discarded immediately — never logged or stored.
              </span>
            </p>
          </div>

          {voterData && voterData.status === "ok" && (
            <div className="space-y-4 pt-2 border-t border-slate-200/80 dark:border-neutral-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    {voterData.election.name}
                  </p>
                  {voterData.election.electionDay && (
                    <p className="text-xs text-slate-600 dark:text-neutral-400">
                      Election Day:{" "}
                      <strong className="font-medium text-slate-800 dark:text-neutral-200">
                        {formatShortDate(voterData.election.electionDay)}
                      </strong>
                      {voterData.mailOnly && " · Vote-by-mail jurisdiction"}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {voterData.adminLinks.votingLocationFinderUrl && (
                    <a
                      href={voterData.adminLinks.votingLocationFinderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#141418] px-2.5 py-1 text-[11px] font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                    >
                      <span>Official Polling Finder</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {voterData.adminLinks.ballotInfoUrl && (
                    <a
                      href={voterData.adminLinks.ballotInfoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#141418] px-2.5 py-1 text-[11px] font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                    >
                      <span>Official Ballot Info</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              <LocationGroup
                title="Election Day Polling Places"
                items={voterData.pollingLocations}
              />
              <LocationGroup
                title="Early Voting Sites"
                items={voterData.earlyVoteSites}
              />
              <LocationGroup
                title="Official Ballot Drop-Off Locations"
                items={voterData.dropOffLocations}
              />

              {voterData.pollingLocations.length === 0 &&
                voterData.earlyVoteSites.length === 0 &&
                voterData.dropOffLocations.length === 0 && (
                  <p className="text-xs text-slate-600 dark:text-neutral-400">
                    {voterData.mailOnly
                      ? "This jurisdiction conducts elections primarily by mail. Check your official state portal below for ballot drop-box locations."
                      : "Polling locations for this election have not yet been published by local election officials."}
                  </p>
                )}

              {voterData.contests.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Sample Ballot Contests ({voterData.contests.length})
                      </span>
                    </h4>
                    {voterData.contests.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowAllContests((prev) => !prev)}
                        className="text-[11px] font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline cursor-pointer"
                      >
                        {showAllContests
                          ? "Show fewer"
                          : `Show all ${voterData.contests.length} contests`}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(showAllContests
                      ? voterData.contests
                      : voterData.contests.slice(0, 4)
                    ).map((contest, idx) => (
                      <div
                        key={`${contest.title}-${idx}`}
                        className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0d] p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                            {contest.title}
                          </p>
                          <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-neutral-400 shrink-0">
                            {contest.type === "referendum"
                              ? "Ballot Measure"
                              : "Office"}
                          </span>
                        </div>
                        {contest.districtName && (
                          <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                            {contest.districtName}
                          </p>
                        )}
                        {contest.subtitle && (
                          <p className="text-[11px] text-slate-600 dark:text-neutral-400">
                            {contest.subtitle}
                          </p>
                        )}
                        {contest.candidates.length > 0 && (
                          <ul className="space-y-1 pt-1">
                            {contest.candidates.map((cand, cIdx) => (
                              <li
                                key={`${cand.name}-${cIdx}`}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="font-medium text-slate-800 dark:text-neutral-200">
                                  {cand.name}
                                </span>
                                {cand.party && (
                                  <span className="text-slate-500 dark:text-neutral-400">
                                    {cand.party}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {voterData && voterData.status !== "ok" && (
            <div className="flex items-start gap-2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141418] p-3 text-xs text-slate-700 dark:text-neutral-300 min-w-0">
              <Info
                className="h-4 w-4 text-slate-500 dark:text-neutral-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-2 min-w-0 flex-1">
                <p className="break-words">{voterData.message}</p>
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                  <a
                    href={voterPortal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center sm:justify-start gap-1 rounded-md border border-[#b6d8da] dark:border-amber-500/35 bg-white dark:bg-[#141412] px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:bg-[#edf6f6] dark:hover:bg-amber-500/15 break-words"
                  >
                    <span>{voterPortal.agencyName}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href="https://www.votinginfotool.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center sm:justify-start gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] px-2.5 py-1.5 sm:py-1 text-[11px] font-medium text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  >
                    <span>Voting Information Tool (VIP)</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href="https://vote.gov/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center sm:justify-start gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] px-2.5 py-1.5 sm:py-1 text-[11px] font-medium text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  >
                    <span>Vote.gov</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
