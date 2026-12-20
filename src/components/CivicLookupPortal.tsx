"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  GitCompareArrows,
  Info,
  Landmark,
  Layers,
  Map as MapIcon,
  Scale,
  Search,
  Share2,
  ShieldCheck,
} from "lucide-react";
import type { GroupedOfficialsResponse, LookupResponse } from "@/lib/types";
import { STATE_VOTER_PORTALS } from "@/lib/state-voter-portals";
import {
  buildJurisdictionParam,
  buildOfficialIdsParam,
  formatSyncTimestamp,
} from "@/lib/format";
import { OfficialCard } from "./OfficialCard";
import { SplitZipDisambiguator } from "./SplitZipDisambiguator";
import { VoterInfoPanel } from "./VoterInfoPanel";
import { InteractiveUsMap } from "./InteractiveUsMap";

const SESSION_STORAGE_KEY = "civic_portal_public_jurisdictions";
const PENDING_ZIP_STORAGE_KEY = "civic_portal_pending_zip";
const ACTIVE_TAB_STORAGE_KEY = "civic_portal_active_level_tab_v2";
const ALL_BRANCH_STORAGE_KEY = "civic_portal_active_all_branch_tab";
const FEDERAL_SUB_TAB_STORAGE_KEY = "civic_portal_active_federal_subtab";
const STATE_SUB_TAB_STORAGE_KEY = "civic_portal_active_state_subtab";
const LOCAL_SUB_TAB_STORAGE_KEY = "civic_portal_active_local_subtab";

type ResultsLevelTab = "all" | "federal" | "state" | "local";
type AllBranchSubTab = "all" | "executive" | "legislative" | "judicial";
type FederalSubTab = "all" | "congress" | "executive" | "scotus" | "circuit";
type StateSubTab = "all" | "executives" | "legislature" | "court";
type LocalSubTab = "all" | "county" | "city";

const STATEWIDE_EXEC_CATEGORIES = new Set([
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

interface StoredPublicLookup {
  jurisdictionIds: number[];
  areaSummary: string;
}

interface CivicLookupPortalProps {
  initialResults: GroupedOfficialsResponse | null;
  initialJurisdictionParam: string;
}

const SAMPLE_ZIPS = [
  { zip: "97209", label: "97209 · Portland, OR" },
  { zip: "97035", label: "97035 · Split ZIP (OR)" },
  { zip: "60602", label: "60602 · Chicago, IL" },
];

export function CivicLookupPortal({
  initialResults,
  initialJurisdictionParam,
}: CivicLookupPortalProps) {
  const [inputValue, setInputValue] = useState("");
  const [results, setResults] = useState<GroupedOfficialsResponse | null>(
    initialResults
  );
  const [activeParam, setActiveParam] = useState(initialJurisdictionParam);
  const [resolvedViaNote, setResolvedViaNote] = useState<string | null>(null);
  const [ambiguousState, setAmbiguousState] = useState<
    Extract<LookupResponse, { status: "ambiguous" }> | null
  >(null);
  const [notFoundState, setNotFoundState] = useState<
    Extract<LookupResponse, { status: "not_found" }> | null
  >(null);
  const [isLoading, setIsLoading] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultsLevelTab>("all");
  const [allBranchTab, setAllBranchTab] = useState<AllBranchSubTab>("all");
  const [federalSubTab, setFederalSubTab] = useState<FederalSubTab>("all");
  const [stateSubTab, setStateSubTab] = useState<StateSubTab>("all");
  const [localSubTab, setLocalSubTab] = useState<LocalSubTab>("all");
  const [showAllJustices, setShowAllJustices] = useState(false);
  const [showScotus, setShowScotus] = useState(false);
  const [showCircuitCourt, setShowCircuitCourt] = useState(false);
  const [showBrowseMap, setShowBrowseMap] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = activeParam
        ? `${window.location.origin}/?j=${encodeURIComponent(activeParam)}`
        : window.location.href;
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setLiveAnnouncement("Shareable officials link copied to clipboard.");
      setTimeout(() => setShareCopied(false), 2400);
    } catch {
      // Clipboard unavailable; ignore silently
    }
  };

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
      if (
        saved === "federal" ||
        saved === "state" ||
        saved === "local" ||
        saved === "all"
      ) {
        setActiveTab(saved);
      }
      const savedAllBranch = window.sessionStorage.getItem(
        ALL_BRANCH_STORAGE_KEY
      );
      if (
        savedAllBranch === "all" ||
        savedAllBranch === "executive" ||
        savedAllBranch === "legislative" ||
        savedAllBranch === "judicial"
      ) {
        setAllBranchTab(savedAllBranch);
        if (savedAllBranch === "judicial") {
          setShowScotus(true);
          setShowCircuitCourt(true);
          setShowAllJustices(true);
        }
      }
      const savedFedSub = window.sessionStorage.getItem(
        FEDERAL_SUB_TAB_STORAGE_KEY
      );
      if (
        savedFedSub === "all" ||
        savedFedSub === "congress" ||
        savedFedSub === "executive" ||
        savedFedSub === "scotus" ||
        savedFedSub === "circuit"
      ) {
        setFederalSubTab(savedFedSub);
      }
      const savedSub = window.sessionStorage.getItem(STATE_SUB_TAB_STORAGE_KEY);
      if (
        savedSub === "all" ||
        savedSub === "executives" ||
        savedSub === "legislature" ||
        savedSub === "court"
      ) {
        setStateSubTab(savedSub);
      }
      const savedLocalSub = window.sessionStorage.getItem(
        LOCAL_SUB_TAB_STORAGE_KEY
      );
      if (
        savedLocalSub === "all" ||
        savedLocalSub === "county" ||
        savedLocalSub === "city"
      ) {
        setLocalSubTab(savedLocalSub);
      }

      const pendingZip = window.sessionStorage.getItem(PENDING_ZIP_STORAGE_KEY);
      if (pendingZip && /^\d{5}$/.test(pendingZip)) {
        window.sessionStorage.removeItem(PENDING_ZIP_STORAGE_KEY);
        setInputValue(pendingZip);
        void runLookup(pendingZip);
      }
    } catch {
      // Ignore storage restrictions
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTabSelect = (tab: ResultsLevelTab) => {
    setActiveTab(tab);
    if (tab === "all") {
      const expandCourts = allBranchTab === "judicial";
      setShowScotus(expandCourts);
      setShowCircuitCourt(expandCourts);
      setShowAllJustices(expandCourts);
    } else if (tab === "federal") {
      setShowScotus(false);
      setShowCircuitCourt(false);
    }
    try {
      window.sessionStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tab);
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleAllBranchTabSelect = (sub: AllBranchSubTab) => {
    setAllBranchTab(sub);
    const expandCourts = sub === "judicial";
    setShowScotus(expandCourts);
    setShowCircuitCourt(expandCourts);
    setShowAllJustices(expandCourts);
    try {
      window.sessionStorage.setItem(ALL_BRANCH_STORAGE_KEY, sub);
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleFederalSubTabSelect = (sub: FederalSubTab) => {
    setFederalSubTab(sub);
    try {
      window.sessionStorage.setItem(FEDERAL_SUB_TAB_STORAGE_KEY, sub);
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleStateSubTabSelect = (sub: StateSubTab) => {
    setStateSubTab(sub);
    try {
      window.sessionStorage.setItem(STATE_SUB_TAB_STORAGE_KEY, sub);
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleLocalSubTabSelect = (sub: LocalSubTab) => {
    setLocalSubTab(sub);
    try {
      window.sessionStorage.setItem(LOCAL_SUB_TAB_STORAGE_KEY, sub);
    } catch {
      // Ignore storage restrictions
    }
  };

  useEffect(() => {
    setResults(initialResults);
    setActiveParam(initialJurisdictionParam);
    if (initialResults && initialResults.jurisdictionIds.length > 0) {
      setAmbiguousState(null);
      setNotFoundState(null);
      try {
        const payload: StoredPublicLookup = {
          jurisdictionIds: initialResults.jurisdictionIds,
          areaSummary: initialResults.areaSummary,
        };
        window.sessionStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify(payload)
        );
      } catch {
        // Ignore storage restrictions
      }
    }
  }, [initialResults, initialJurisdictionParam]);

  const loadOfficialsForJurisdictions = async (
    jurisdictionIds: number[],
    areaSummary: string,
    viaTransientAddress = false
  ) => {
    const param = buildJurisdictionParam(jurisdictionIds);
    if (!param) return;

    setIsLoading(true);
    setAddressError(null);
    setNotFoundState(null);
    setAmbiguousState(null);

    try {
      const res = await fetch(`/api/officials?j=${encodeURIComponent(param)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Could not load officials.");
      }
      const data = (await res.json()) as GroupedOfficialsResponse;
      const enriched: GroupedOfficialsResponse = {
        ...data,
        areaSummary: areaSummary || data.areaSummary,
      };
      setResults(enriched);
      setActiveParam(param);
      const totalLoaded =
        enriched.groups.federal.length +
        enriched.groups.state.length +
        enriched.groups.municipal.length;
      setLiveAnnouncement(
        `Loaded ${totalLoaded} public officials for ${enriched.areaSummary}.`
      );
      const expandCourts = activeTab === "all" && allBranchTab === "judicial";
      setShowAllJustices(expandCourts);
      setShowScotus(expandCourts);
      setShowCircuitCourt(expandCourts);
      setResolvedViaNote(
        viaTransientAddress
          ? "Matched transiently in memory. Your street address was immediately discarded and is not stored in the URL or database."
          : null
      );

      try {
        const payload: StoredPublicLookup = {
          jurisdictionIds: enriched.jurisdictionIds,
          areaSummary: enriched.areaSummary,
        };
        window.sessionStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify(payload)
        );
      } catch {
        // Ignore storage restrictions
      }

      if (typeof window !== "undefined") {
        window.history.replaceState(
          null,
          "",
          `/?j=${encodeURIComponent(param)}`
        );
      }
    } catch {
      setAddressError("Unable to load officials for the selected area.");
    } finally {
      setIsLoading(false);
    }
  };

  const runLookup = async (rawInput: string, scopedZip?: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setAddressError(null);
    setNotFoundState(null);
    setResolvedViaNote(null);

    const looksLikeAddress = !/^\d{5}(?:-\d{4})?$/.test(trimmed);
    if (looksLikeAddress) {
      setInputValue("");
    }

    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed, scopedZip }),
        cache: "no-store",
      });

      const data = (await res.json()) as LookupResponse | { error: string };
      if (!res.ok || "error" in data) {
        const msg = "error" in data ? data.error : "Lookup failed.";
        if (scopedZip) {
          setAddressError(msg);
        } else {
          setNotFoundState({
            status: "not_found",
            message: msg,
            sampleZips: SAMPLE_ZIPS.map((s) => ({ zip: s.zip, label: s.label })),
          });
        }
        return;
      }

      if (data.status === "resolved") {
        await loadOfficialsForJurisdictions(
          data.jurisdictionIds,
          data.areaSummary,
          data.resolvedVia === "transient_address"
        );
        return;
      }

      if (data.status === "ambiguous") {
        setAmbiguousState(data);
        setResults(null);
        setActiveParam("");
        return;
      }

      if (data.status === "not_found") {
        if (scopedZip) {
          setAddressError(data.message);
        } else {
          setNotFoundState(data);
          setAmbiguousState(null);
          setResults(null);
        }
      }
    } catch {
      setAddressError("Unable to complete lookup right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleMainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLookup(inputValue);
  };

  const totalOfficials = results
    ? results.groups.federal.length +
      results.groups.state.length +
      results.groups.municipal.length
    : 0;

  return (
    <div className="space-y-8">
      {/* Lookup Hero / Single Input Card */}
      <section className="relative overflow-hidden bg-white dark:bg-[#141412] bg-[radial-gradient(ellipse_80%_70%_at_15%_0%,rgba(15,82,87,0.06),transparent_65%)] dark:bg-[radial-gradient(ellipse_80%_70%_at_15%_0%,rgba(217,119,6,0.09),transparent_65%),radial-gradient(ellipse_60%_60%_at_92%_0%,rgba(20,184,166,0.06),transparent_60%)] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-7 shadow-sm space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0f5257] via-teal-500/50 to-transparent dark:from-amber-500/85 dark:via-teal-500/40 dark:to-transparent"
        />
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="font-serif text-2xl sm:text-[30px] font-semibold tracking-tight leading-tight text-[#1a1916] dark:text-[#f5f3ee]">
            Find Your Federal, State, and Municipal Officials
          </h1>
          <p className="text-sm text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
            A nonpartisan public-record lookup built to help voters verify who
            represents them across federal, state, judicial, and local offices —
            inspect district maps, roll-call votes, checks &amp; balances,
            campaign finance, and upcoming elections with zero accounts,
            trackers, or stored searches.
          </p>
        </div>

        <form onSubmit={handleMainSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="civic-lookup-input"
              className="block text-sm font-semibold text-[#1a1916] dark:text-[#f5f3ee]"
            >
              Enter your ZIP code or street address
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6f6a60] dark:text-[#9c968b]"
                  aria-hidden="true"
                />
                <input
                  id="civic-lookup-input"
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="e.g., 97209, 97035, or 380 A Ave, Lake Oswego, OR 97035"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#0c0c0b] pl-10 pr-4 py-2.5 text-base sm:text-sm text-[#1a1916] dark:text-[#f5f3ee] placeholder:text-[#6f6a60] dark:placeholder:text-[#9c968b] focus:border-[#0f5257] dark:focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5257]/30 dark:focus-visible:ring-amber-400/35 transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                className="rounded-md bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0c0c0b] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0 shadow-sm"
              >
                {isLoading ? "Looking up…" : "Look Up Officials"}
              </button>
            </div>
            <p className="text-xs text-[#6f6a60] dark:text-[#9c968b] leading-relaxed">
              ZIP codes can cross district or city lines and may prompt a quick
              selection. Street addresses narrow matches immediately and are
              never saved.
            </p>
          </div>
        </form>

        {/* Privacy Notice */}
        <div className="flex items-start gap-2.5 rounded-md border border-emerald-200/80 dark:border-emerald-500/20 bg-emerald-50/60 dark:bg-emerald-500/[0.06] px-3.5 py-2 text-xs text-emerald-900 dark:text-emerald-200/90">
          <ShieldCheck
            className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p>
            Zero user data retained or sold. No tracking or account cookies; any
            temporary session cookie is optional and non-identifying.
          </p>
        </div>

        {/* Quick Examples */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[#4c4942] dark:text-[#b8b3a8]">
          <span className="font-medium text-[#6f6a60] dark:text-[#9c968b]">
            Try an example:
          </span>
          {SAMPLE_ZIPS.map((sample) => (
            <button
              key={sample.zip}
              type="button"
              onClick={() => {
                setInputValue(sample.zip);
                void runLookup(sample.zip);
              }}
              className="rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] px-2.5 py-1 text-[#1a1916] dark:text-[#f5f3ee] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] transition-colors"
            >
              {sample.label}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={showBrowseMap}
            onClick={() => setShowBrowseMap((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
              showBrowseMap
                ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-300"
                : "border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6]/80 dark:bg-amber-500/10 text-[#0f5257] dark:text-amber-300 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showBrowseMap ? "Hide State & County Map" : "Browse State & County Map"}</span>
          </button>
        </div>
      </section>

      {showBrowseMap && (
        <InteractiveUsMap
          onSelectJurisdictions={(ids, summary) =>
            void loadOfficialsForJurisdictions(ids, summary, false)
          }
          onClose={() => setShowBrowseMap(false)}
        />
      )}

      {/* Screen-reader live status announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Clear Purpose & Capabilities Overview (shown on initial landing state) */}
      {!results && !ambiguousState && !notFoundState && (
        <section
          aria-label="What you can check on Civic Lookup Portal"
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-[#1a1916] dark:text-[#f5f3ee]">
              <Landmark
                className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold">
                Verify Who Represents You
              </h2>
            </div>
            <p className="text-xs text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
              Match your ZIP code, transient street address, or the state &amp;
              county map to your U.S. Senators &amp; Representative, Federal
              Supreme &amp; Circuit Courts, State Executives, Legislators &amp;
              Supreme Court, County Leaders, and City Mayor &amp; Police Chief —
              with interactive district boundary maps.
            </p>
          </div>

          <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-[#1a1916] dark:text-[#f5f3ee]">
              <GitCompareArrows
                className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold">
                Votes &amp; Checks &amp; Balances
              </h2>
            </div>
            <p className="text-xs text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
              <Link
                href="/votes"
                className="font-semibold text-[#0f5257] dark:text-amber-400 hover:underline"
              >
                Compare up to 6 legislators side-by-side
              </Link>{" "}
              across U.S. House and Senate roll calls, or explore{" "}
              <Link
                href="/votes?tab=checks"
                className="font-semibold text-[#0f5257] dark:text-amber-400 hover:underline"
              >
                Checks &amp; Balances
              </Link>{" "}
              for razor-thin votes, party crossovers, executive vetoes, and
              split Supreme Court rulings.
            </p>
          </div>

          <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-[#1a1916] dark:text-[#f5f3ee]">
              <ShieldCheck
                className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold">
                Funding, Disclosures &amp; Records
              </h2>
            </div>
            <p className="text-xs text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
              Inspect past election margins, FEC campaign finance totals &amp;
              top PAC donors, on-site STOCK Act trade filings, Presidential
              Executive Orders, committee assignments, published court opinions,
              and official biographies.
            </p>
          </div>
        </section>
      )}

      {/* Split-ZIP Inline Disambiguator */}
      {ambiguousState && (
        <SplitZipDisambiguator
          zip5={ambiguousState.zip5}
          strippedZipPlus4={ambiguousState.strippedZipPlus4}
          sharedJurisdictions={ambiguousState.sharedJurisdictions}
          areaPresets={ambiguousState.areaPresets}
          ambiguousGroups={ambiguousState.ambiguousGroups}
          onResolveJurisdictions={(ids, summary) =>
            void loadOfficialsForJurisdictions(ids, summary, false)
          }
          onTransientAddressSubmit={async (street, scopedZip) => {
            await runLookup(street, scopedZip);
          }}
          isLoadingAddress={isLoading}
          addressError={addressError}
        />
      )}

      {/* Not Found State */}
      {notFoundState && (
        <section
          role="status"
          className="bg-white dark:bg-[#0b0b0c] border border-slate-200 dark:border-neutral-800 rounded-xl p-6 space-y-3"
        >
          <p className="text-sm font-medium text-slate-900 dark:text-neutral-100">
            {notFoundState.message}
          </p>
          <div className="flex flex-wrap gap-2">
            {notFoundState.sampleZips.map((s) => (
              <button
                key={s.zip}
                type="button"
                onClick={() => {
                  setInputValue(s.zip);
                  void runLookup(s.zip);
                }}
                className="rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-[#1e1e21] transition-colors"
              >
                Try {s.zip} — {s.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Grouped Results Overview */}
      {results && totalOfficials > 0 && (() => {
        const federalCount = results.groups.federal.length;
        const stateCount = results.groups.state.length;
        const localCount = results.groups.municipal.length;

        const FEDERAL_EXEC_CATS = new Set([
          "us_president",
          "us_vice_president",
        ]);
        const fedCongressAll = results.groups.federal.filter(
          (o) =>
            !FEDERAL_EXEC_CATS.has(o.category) &&
            o.category !== "us_supreme_court" &&
            o.category !== "us_circuit_court"
        );
        const fedExecAll = results.groups.federal.filter((o) =>
          FEDERAL_EXEC_CATS.has(o.category)
        );
        const fedJudicialAll = results.groups.federal.filter(
          (o) =>
            o.category === "us_supreme_court" ||
            o.category === "us_circuit_court"
        );

        const stateExecutives = results.groups.state.filter((o) =>
          STATEWIDE_EXEC_CATEGORIES.has(o.category)
        );
        const stateCourt = results.groups.state.filter(
          (o) => o.category === "state_supreme_court"
        );
        const stateLegislature = results.groups.state.filter(
          (o) =>
            !STATEWIDE_EXEC_CATEGORIES.has(o.category) &&
            o.category !== "state_supreme_court"
        );

        const allExecutiveCount =
          fedExecAll.length + stateExecutives.length + localCount;
        const allLegislativeCount =
          fedCongressAll.length + stateLegislature.length;
        const allJudicialCount = fedJudicialAll.length + stateCourt.length;

        const allBranchSubTabs: Array<{
          id: AllBranchSubTab;
          label: string;
          count: number;
        }> = [
          { id: "all", label: "All Branches", count: totalOfficials },
          ...(allExecutiveCount > 0
            ? [
                {
                  id: "executive" as const,
                  label: "Executive",
                  count: allExecutiveCount,
                },
              ]
            : []),
          ...(allLegislativeCount > 0
            ? [
                {
                  id: "legislative" as const,
                  label: "Legislative",
                  count: allLegislativeCount,
                },
              ]
            : []),
          ...(allJudicialCount > 0
            ? [
                {
                  id: "judicial" as const,
                  label: "Judicial",
                  count: allJudicialCount,
                },
              ]
            : []),
        ];

        const tabs: {
          id: ResultsLevelTab;
          label: string;
          count: number;
        }[] = [
          { id: "all", label: "All", count: totalOfficials },
          { id: "federal", label: "Federal", count: federalCount },
          { id: "state", label: "State", count: stateCount },
          { id: "local", label: "Local", count: localCount },
        ];

        const effectiveTab: ResultsLevelTab =
          activeTab === "federal" && federalCount === 0
            ? stateCount > 0
              ? "state"
              : "local"
            : activeTab === "state" && stateCount === 0
              ? federalCount > 0
                ? "federal"
                : "local"
              : activeTab;

        const effectiveAllBranch: AllBranchSubTab =
          effectiveTab !== "all"
            ? "all"
            : allBranchSubTabs.some((t) => t.id === allBranchTab)
              ? allBranchTab
              : "all";

        const federalVisibleCountForBranch =
          effectiveAllBranch === "executive"
            ? fedExecAll.length
            : effectiveAllBranch === "legislative"
              ? fedCongressAll.length
              : effectiveAllBranch === "judicial"
                ? fedJudicialAll.length
                : federalCount;

        const stateVisibleCountForBranch =
          effectiveAllBranch === "executive"
            ? stateExecutives.length
            : effectiveAllBranch === "legislative"
              ? stateLegislature.length
              : effectiveAllBranch === "judicial"
                ? stateCourt.length
                : stateCount;

        const showFederal =
          (effectiveTab === "federal" && federalCount > 0) ||
          (effectiveTab === "all" && federalVisibleCountForBranch > 0);
        const showState =
          (effectiveTab === "state" && stateCount > 0) ||
          (effectiveTab === "all" && stateVisibleCountForBranch > 0);
        const showLocal =
          effectiveTab === "local" ||
          (effectiveTab === "all" &&
            (effectiveAllBranch === "all" ||
              effectiveAllBranch === "executive"));

        const detectedStateCode =
          results.groups.state[0]?.state_code ??
          results.groups.federal.find((o) => o.state_code !== "US")?.state_code ??
          results.groups.municipal[0]?.state_code ??
          null;
        const voterPortal = detectedStateCode
          ? STATE_VOTER_PORTALS[detectedStateCode.trim().toUpperCase()] ?? null
          : null;

        return (
        <section aria-label="Matched public officials" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-double border-[#ddd6c8] dark:border-[#2b2924] pb-3.5">
            <div>
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                Public Officials for {results.areaSummary}
              </h2>
              <p className="text-xs text-[#6f6a60] dark:text-[#9c968b] mt-0.5">
                Showing {totalOfficials} public officials · Tap any role title with{" "}
                <strong className="font-semibold text-[#4c4942] dark:text-[#b8b3a8]">?</strong>{" "}
                for what the office does
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                title="Copy a privacy-safe shareable link for this area (contains no street address or ZIP)"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1a1916] dark:text-[#f5f3ee] bg-white dark:bg-[#141412] hover:bg-[#f3efe7] dark:hover:bg-[#1c1b18] border border-[#ddd6c8] dark:border-[#2b2924] rounded-md px-3 py-1.5 transition-colors cursor-pointer"
              >
                {shareCopied ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>Share Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2
                      className="h-3.5 w-3.5 text-[#6f6a60] dark:text-[#9c968b]"
                      aria-hidden="true"
                    />
                    <span>Share Officials</span>
                  </>
                )}
              </button>
              <div className="inline-flex items-center gap-1.5 text-xs text-[#6f6a60] dark:text-[#9c968b] bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-md px-3 py-1.5">
                <Clock
                  className="h-3.5 w-3.5 opacity-75"
                  aria-hidden="true"
                />
                <span>
                  Synced:{" "}
                  <strong className="font-medium text-[#1a1916] dark:text-[#f5f3ee]">
                    {formatSyncTimestamp(results.lastSyncedAt)}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {voterPortal && (
            <VoterInfoPanel
              key={voterPortal.stateName}
              voterPortal={voterPortal}
            />
          )}

          {resolvedViaNote && (
            <div className="flex items-start gap-2.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] px-4 py-2.5 text-xs text-[#4c4942] dark:text-[#b8b3a8]">
              <ShieldCheck
                className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p>{resolvedViaNote}</p>
            </div>
          )}

          {/* Compact 4-Stat Summary Ribbon (acts as unified Government Level Tab Selector) */}
          <div
            role="tablist"
            aria-label="Filter results by government level"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {tabs.map((tab) => {
              const isSelected = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabSelect(tab.id)}
                  className={`text-left rounded-md border px-3.5 py-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/10 shadow-[inset_0_2px_0_#0f5257] dark:shadow-[inset_0_2px_0_#f59e0b]"
                      : "border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34]"
                  }`}
                >
                  <span
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${
                      isSelected
                        ? "text-[#0f5257] dark:text-amber-300"
                        : "text-[#6f6a60] dark:text-[#9c968b]"
                    }`}
                  >
                    {tab.id === "all" && (
                      <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{tab.id === "all" ? "All Officials" : tab.label}</span>
                  </span>
                  <span className="mt-0.5 block font-mono text-lg font-semibold tabular-nums text-[#1a1916] dark:text-[#f5f3ee]">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* All-Levels Constitutional Branch Submenu (Executive | Legislative | Judicial) */}
          {effectiveTab === "all" && allBranchSubTabs.length > 2 && (
            <div
              role="tablist"
              aria-label="Filter all officials by branch of government"
              className="flex flex-wrap items-center gap-1.5"
            >
              {allBranchSubTabs.map((sub) => {
                const isSubSelected = effectiveAllBranch === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={isSubSelected}
                    onClick={() => handleAllBranchTabSelect(sub.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      isSubSelected
                        ? "border-[#b6d8da] dark:border-amber-500/40 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-200 font-semibold"
                        : "border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] text-[#4c4942] dark:text-[#b8b3a8] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34] hover:text-[#1a1916] dark:hover:text-[#f5f3ee]"
                    }`}
                  >
                    <span>{sub.label}</span>
                    <span
                      className={`tabular-nums text-[11px] ${
                        isSubSelected
                          ? "text-[#0f5257] dark:text-amber-300"
                          : "text-[#6f6a60] dark:text-[#9c968b]"
                      }`}
                    >
                      {sub.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-8">
          {/* Federal Group */}
          {showFederal && (() => {
            const FEDERAL_EXEC_CATEGORIES = new Set([
              "us_president",
              "us_vice_president",
            ]);
            const federalCongress = results.groups.federal.filter(
              (o) =>
                !FEDERAL_EXEC_CATEGORIES.has(o.category) &&
                o.category !== "us_supreme_court" &&
                o.category !== "us_circuit_court"
            );
            const federalExecutive = results.groups.federal.filter((o) =>
              FEDERAL_EXEC_CATEGORIES.has(o.category)
            );
            const federalCourt = results.groups.federal.filter(
              (o) => o.category === "us_supreme_court"
            );
            const federalCircuitCourt = results.groups.federal.filter(
              (o) => o.category === "us_circuit_court"
            );
            const federalSubGroupCount =
              (federalCongress.length > 0 ? 1 : 0) +
              (federalExecutive.length > 0 ? 1 : 0) +
              (federalCourt.length > 0 ? 1 : 0) +
              (federalCircuitCourt.length > 0 ? 1 : 0);

            const federalSubTabs: Array<{
              id: FederalSubTab;
              label: string;
              count: number;
            }> = [
              {
                id: "all",
                label: "All Federal",
                count: results.groups.federal.length,
              },
              ...(federalCongress.length > 0
                ? [
                    {
                      id: "congress" as const,
                      label: "Congress",
                      count: federalCongress.length,
                    },
                  ]
                : []),
              ...(federalExecutive.length > 0
                ? [
                    {
                      id: "executive" as const,
                      label: "Executive",
                      count: federalExecutive.length,
                    },
                  ]
                : []),
              ...(federalCourt.length > 0
                ? [
                    {
                      id: "scotus" as const,
                      label: "Supreme Court",
                      count: federalCourt.length,
                    },
                  ]
                : []),
              ...(federalCircuitCourt.length > 0
                ? [
                    {
                      id: "circuit" as const,
                      label: "Circuit Court",
                      count: federalCircuitCourt.length,
                    },
                  ]
                : []),
            ];

            const effectiveFederalSubTab: FederalSubTab =
              effectiveTab !== "federal"
                ? "all"
                : federalSubTabs.some((t) => t.id === federalSubTab)
                  ? federalSubTab
                  : "all";

            const showFedCongress =
              federalCongress.length > 0 &&
              (effectiveTab === "all"
                ? effectiveAllBranch === "all" ||
                  effectiveAllBranch === "legislative"
                : effectiveFederalSubTab === "all" ||
                  effectiveFederalSubTab === "congress");
            const showFedExec =
              federalExecutive.length > 0 &&
              (effectiveTab === "all"
                ? effectiveAllBranch === "all" ||
                  effectiveAllBranch === "executive"
                : effectiveFederalSubTab === "all" ||
                  effectiveFederalSubTab === "executive");
            const showFedScotus =
              federalCourt.length > 0 &&
              (effectiveTab === "all"
                ? effectiveAllBranch === "all" ||
                  effectiveAllBranch === "judicial"
                : effectiveFederalSubTab === "all" ||
                  effectiveFederalSubTab === "scotus");
            const showFedCircuit =
              federalCircuitCourt.length > 0 &&
              (effectiveTab === "all"
                ? effectiveAllBranch === "all" ||
                  effectiveAllBranch === "judicial"
                : effectiveFederalSubTab === "all" ||
                  effectiveFederalSubTab === "circuit");

            const scotusExpanded =
              effectiveFederalSubTab === "scotus" || showScotus;
            const circuitExpanded =
              effectiveFederalSubTab === "circuit" || showCircuitCourt;
            const sittingFederalIds = federalCongress
              .filter(
                (o) =>
                  !o.is_incoming &&
                  (o.category === "us_senate" || o.category === "us_house")
              )
              .map((o) => o.id);
            const compareFederalParam = buildOfficialIdsParam(sittingFederalIds);
            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#f3efe7] dark:bg-[#1c1b18] border border-[#ddd6c8] dark:border-[#2b2924]">
                      <Landmark
                        className="h-3.5 w-3.5 text-[#4c4942] dark:text-[#b8b3a8]"
                        aria-hidden="true"
                      />
                    </span>
                    <h3 className="font-serif text-lg font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                      Federal ({effectiveTab === "all" ? federalVisibleCountForBranch : results.groups.federal.length})
                    </h3>
                  </div>
                  {sittingFederalIds.length >= 2 && (
                    <Link
                      href={`/votes?o=${encodeURIComponent(compareFederalParam)}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3 py-1 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
                    >
                      <GitCompareArrows
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Compare their votes side-by-side</span>
                    </Link>
                  )}
                </div>

                {federalSubGroupCount > 1 ? (
                  <div className="space-y-6">
                    {effectiveTab === "federal" && (
                      <div
                        role="tablist"
                        aria-label="Filter federal officials by branch"
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        {federalSubTabs.map((sub) => {
                          const isSubSelected =
                            effectiveFederalSubTab === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              role="tab"
                              aria-selected={isSubSelected}
                              onClick={() => handleFederalSubTabSelect(sub.id)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isSubSelected
                                  ? "border-[#b6d8da] dark:border-amber-500/40 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-200 font-semibold"
                                  : "border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] text-[#4c4942] dark:text-[#b8b3a8] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34] hover:text-[#1a1916] dark:hover:text-[#f5f3ee]"
                              }`}
                            >
                              <span>{sub.label}</span>
                              <span
                                className={`tabular-nums text-[11px] ${
                                  isSubSelected
                                    ? "text-[#0f5257] dark:text-amber-300"
                                    : "text-slate-400 dark:text-neutral-500"
                                }`}
                              >
                                {sub.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {showFedCongress && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                          Your U.S. Congressional Delegation ({federalCongress.length})
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {federalCongress.map((official) => (
                            <OfficialCard
                              key={official.id}
                              official={official}
                              fromParam={activeParam}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {showFedExec && (
                      <div
                        className={`space-y-3 ${
                          effectiveFederalSubTab === "all"
                            ? "pt-2 border-t border-slate-200/80 dark:border-neutral-800/80"
                            : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                            National Executive ({federalExecutive.length})
                          </h4>
                          <span className="rounded-full border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2 py-0.5 text-[11px] text-slate-600 dark:text-neutral-400">
                            Nationwide · Applies to all U.S. addresses
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {federalExecutive.map((official) => (
                            <OfficialCard
                              key={official.id}
                              official={official}
                              fromParam={activeParam}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {showFedScotus && (
                      <div
                        className={`space-y-3 ${
                          effectiveFederalSubTab === "all"
                            ? "pt-2 border-t border-slate-200/80 dark:border-neutral-800/80"
                            : ""
                        }`}
                      >
                        <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#141412] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-neutral-200">
                              <Scale
                                className="h-3.5 w-3.5 text-[#4c4942] dark:text-[#b8b3a8]"
                                aria-hidden="true"
                              />
                              <span>
                                U.S. Supreme Court ({federalCourt.length})
                              </span>
                            </h4>
                            <span className="rounded-full border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#18181c] px-2 py-0.5 text-[11px] text-slate-600 dark:text-neutral-400">
                              Nationwide · Lifetime appointment
                            </span>
                          </div>
                          {effectiveFederalSubTab === "all" && (
                            <button
                              type="button"
                              aria-expanded={scotusExpanded}
                              onClick={() => setShowScotus((prev) => !prev)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#faf8f4] dark:hover:bg-[#24221e] px-3 py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors cursor-pointer"
                            >
                              {scotusExpanded ? (
                                <>
                                  <span>Hide justices</span>
                                  <ChevronUp
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </>
                              ) : (
                                <>
                                  <span>
                                    Show all {federalCourt.length} justices
                                  </span>
                                  <ChevronDown
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {scotusExpanded && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {federalCourt.map((official) => (
                              <OfficialCard
                                key={official.id}
                                official={official}
                                fromParam={activeParam}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {showFedCircuit && (
                      <div
                        className={`space-y-3 ${
                          effectiveFederalSubTab === "all"
                            ? "pt-2 border-t border-slate-200/80 dark:border-neutral-800/80"
                            : ""
                        }`}
                      >
                        <div className="rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#141412] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-neutral-200">
                              <Scale
                                className="h-3.5 w-3.5 text-[#4c4942] dark:text-[#b8b3a8]"
                                aria-hidden="true"
                              />
                              <span>
                                {federalCircuitCourt[0]?.jurisdiction_name ??
                                  "U.S. Court of Appeals"}{" "}
                                ({federalCircuitCourt.length})
                              </span>
                            </h4>
                            <span className="rounded-full border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#18181c] px-2 py-0.5 text-[11px] text-slate-600 dark:text-neutral-400">
                              Regional Federal Appeals · Active Judges
                            </span>
                          </div>
                          {effectiveFederalSubTab === "all" && (
                            <button
                              type="button"
                              aria-expanded={circuitExpanded}
                              onClick={() =>
                                setShowCircuitCourt((prev) => !prev)
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#faf8f4] dark:hover:bg-[#24221e] px-3 py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors cursor-pointer"
                            >
                              {circuitExpanded ? (
                                <>
                                  <span>Hide judges</span>
                                  <ChevronUp
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </>
                              ) : (
                                <>
                                  <span>
                                    Show all {federalCircuitCourt.length} judges
                                  </span>
                                  <ChevronDown
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {circuitExpanded && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {federalCircuitCourt.map((official) => (
                              <OfficialCard
                                key={official.id}
                                official={official}
                                fromParam={activeParam}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {results.groups.federal.map((official) => (
                      <OfficialCard
                        key={official.id}
                        official={official}
                        fromParam={activeParam}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* State Group */}
          {showState && (
            <div className="space-y-5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#f3efe7] dark:bg-[#1c1b18] border border-[#ddd6c8] dark:border-[#2b2924]">
                  <Landmark
                    className="h-3.5 w-3.5 text-[#4c4942] dark:text-[#b8b3a8]"
                    aria-hidden="true"
                  />
                </span>
                <h3 className="font-serif text-lg font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                  State ({effectiveTab === "all" ? stateVisibleCountForBranch : results.groups.state.length})
                </h3>
              </div>

              {(() => {
                const subGroupCount =
                  (stateExecutives.length > 0 ? 1 : 0) +
                  (stateLegislature.length > 0 ? 1 : 0) +
                  (stateCourt.length > 0 ? 1 : 0);

                if (subGroupCount <= 1) {
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {results.groups.state.map((official) => (
                        <OfficialCard
                          key={official.id}
                          official={official}
                          fromParam={activeParam}
                        />
                      ))}
                    </div>
                  );
                }

                // Secondary branch tabs when narrowed into the State tab
                const stateSubTabs: Array<{
                  id: StateSubTab;
                  label: string;
                  count: number;
                }> = [
                  { id: "all", label: "All State", count: stateCount },
                  ...(stateExecutives.length > 0
                    ? [
                        {
                          id: "executives" as const,
                          label: "Executives",
                          count: stateExecutives.length,
                        },
                      ]
                    : []),
                  ...(stateLegislature.length > 0
                    ? [
                        {
                          id: "legislature" as const,
                          label: "Legislature",
                          count: stateLegislature.length,
                        },
                      ]
                    : []),
                  ...(stateCourt.length > 0
                    ? [
                        {
                          id: "court" as const,
                          label: "Supreme Court",
                          count: stateCourt.length,
                        },
                      ]
                    : []),
                ];

                const effectiveStateSubTab: StateSubTab =
                  effectiveTab !== "state"
                    ? "all"
                    : stateSubTabs.some((t) => t.id === stateSubTab)
                      ? stateSubTab
                      : "all";

                const showStateExecs =
                  stateExecutives.length > 0 &&
                  (effectiveTab === "all"
                    ? effectiveAllBranch === "all" ||
                      effectiveAllBranch === "executive"
                    : effectiveStateSubTab === "all" ||
                      effectiveStateSubTab === "executives");
                const showStateLeg =
                  stateLegislature.length > 0 &&
                  (effectiveTab === "all"
                    ? effectiveAllBranch === "all" ||
                      effectiveAllBranch === "legislative"
                    : effectiveStateSubTab === "all" ||
                      effectiveStateSubTab === "legislature");
                const showStateCourt =
                  stateCourt.length > 0 &&
                  (effectiveTab === "all"
                    ? effectiveAllBranch === "all" ||
                      effectiveAllBranch === "judicial"
                    : effectiveStateSubTab === "all" ||
                      effectiveStateSubTab === "court");

                // Show full bench immediately when narrowed to State Supreme Court; toggleable on All / Judicial / All State
                const justicesExpanded =
                  effectiveStateSubTab === "court" || showAllJustices;
                const visibleJustices = justicesExpanded
                  ? stateCourt
                  : stateCourt.slice(0, 3);
                const hiddenJusticesCount =
                  stateCourt.length - visibleJustices.length;
                const courtSelectionHint =
                  stateCourt[0]?.selection_method === "appointed"
                    ? "Appointed"
                    : stateCourt[0]?.selection_method === "retention"
                      ? "Merit selection · Retention elections"
                      : stateCourt[0]?.party
                        ? "Partisan election"
                        : "Nonpartisan election";

                return (
                  <div className="space-y-6">
                    {effectiveTab === "state" && (
                      <div
                        role="tablist"
                        aria-label="Filter state officials by branch"
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        {stateSubTabs.map((sub) => {
                          const isSubSelected = effectiveStateSubTab === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              role="tab"
                              aria-selected={isSubSelected}
                              onClick={() => handleStateSubTabSelect(sub.id)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isSubSelected
                                  ? "border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 font-semibold"
                                  : "border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] text-[#4c4942] dark:text-[#b8b3a8] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34] hover:text-[#1a1916] dark:hover:text-[#f5f3ee]"
                              }`}
                            >
                              <span>{sub.label}</span>
                              <span
                                className={`tabular-nums text-[11px] ${
                                  isSubSelected
                                    ? "text-amber-700 dark:text-amber-300"
                                    : "text-slate-400 dark:text-neutral-500"
                                }`}
                              >
                                {sub.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {showStateExecs && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                          Statewide Executive Officers ({stateExecutives.length})
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {stateExecutives.map((official) => (
                            <OfficialCard
                              key={official.id}
                              official={official}
                              fromParam={activeParam}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {showStateLeg && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                          State Legislature ({stateLegislature.length})
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {stateLegislature.map((official) => (
                            <OfficialCard
                              key={official.id}
                              official={official}
                              fromParam={activeParam}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {showStateCourt && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                              <Scale
                                className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                                aria-hidden="true"
                              />
                              <span>
                                {stateCourt[0].jurisdiction_name} (
                                {stateCourt.length})
                              </span>
                            </h4>
                            <span className="rounded-full border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2 py-0.5 text-[11px] text-slate-600 dark:text-neutral-400">
                              {courtSelectionHint}
                            </span>
                          </div>

                          {effectiveStateSubTab !== "court" &&
                            stateCourt.length > 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setShowAllJustices((prev) => !prev)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c21] px-2.5 py-1 text-xs font-semibold text-[#0f5257] dark:text-amber-300 transition-colors cursor-pointer"
                              >
                                {justicesExpanded ? (
                                  <>
                                    <span>Show top 3 justices</span>
                                    <ChevronUp
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </>
                                ) : (
                                  <>
                                    <span>
                                      Show all {stateCourt.length} justices (+
                                      {hiddenJusticesCount} more)
                                    </span>
                                    <ChevronDown
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </>
                                )}
                              </button>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {visibleJustices.map((official) => (
                            <OfficialCard
                              key={official.id}
                              official={official}
                              fromParam={activeParam}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Local (City Mayor + County Leadership) Group */}
          {showLocal && (() => {
            const cityOfficials = results.groups.municipal.filter(
              (o) => !COUNTY_CATEGORIES.has(o.category)
            );
            const countyOfficials = results.groups.municipal.filter((o) =>
              COUNTY_CATEGORIES.has(o.category)
            );
            const hasBothLocalBranches =
              cityOfficials.length > 0 && countyOfficials.length > 0;

            const localSubTabs: Array<{
              id: LocalSubTab;
              label: string;
              count: number;
            }> = [
              { id: "all", label: "All Local", count: localCount },
              ...(countyOfficials.length > 0
                ? [
                    {
                      id: "county" as const,
                      label: "County",
                      count: countyOfficials.length,
                    },
                  ]
                : []),
              ...(cityOfficials.length > 0
                ? [
                    {
                      id: "city" as const,
                      label: "City / Municipal",
                      count: cityOfficials.length,
                    },
                  ]
                : []),
            ];

            const effectiveLocalSubTab: LocalSubTab =
              effectiveTab !== "local"
                ? "all"
                : localSubTabs.some((t) => t.id === localSubTab)
                  ? localSubTab
                  : "all";

            const showCity =
              cityOfficials.length > 0 &&
              (effectiveLocalSubTab === "all" ||
                effectiveLocalSubTab === "city");
            const showCounty =
              countyOfficials.length > 0 &&
              (effectiveLocalSubTab === "all" ||
                effectiveLocalSubTab === "county");

            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#f3efe7] dark:bg-[#1c1b18] border border-[#ddd6c8] dark:border-[#2b2924]">
                      <Building2
                        className="h-3.5 w-3.5 text-[#4c4942] dark:text-[#b8b3a8]"
                        aria-hidden="true"
                      />
                    </span>
                    <h3 className="font-serif text-lg font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
                      Local — County &amp; Municipal ({results.groups.municipal.length})
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-neutral-400">
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                    Covers County Prosecutors/Sheriffs/Executives &amp; Municipal Mayors/Police Chiefs
                  </span>
                </div>

                {effectiveTab === "local" && hasBothLocalBranches && (
                  <div
                    role="tablist"
                    aria-label="Filter local officials by county or municipal level"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {localSubTabs.map((sub) => {
                      const isSubSelected = effectiveLocalSubTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          role="tab"
                          aria-selected={isSubSelected}
                          onClick={() => handleLocalSubTabSelect(sub.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            isSubSelected
                              ? "border-[#b6d8da] dark:border-amber-500/40 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-200 font-semibold"
                              : "border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] text-[#4c4942] dark:text-[#b8b3a8] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34] hover:text-[#1a1916] dark:hover:text-[#f5f3ee]"
                          }`}
                        >
                          <span>{sub.label}</span>
                          <span
                            className={`tabular-nums text-[11px] ${
                              isSubSelected
                                ? "text-[#0f5257] dark:text-amber-300"
                                : "text-slate-400 dark:text-neutral-500"
                            }`}
                          >
                            {sub.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {results.groups.municipal.length > 0 ? (
                  hasBothLocalBranches ? (
                    <div className="space-y-6">
                      {showCity && (
                        <div className="space-y-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                            City / Municipal ({cityOfficials.length})
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {cityOfficials.map((official) => (
                              <OfficialCard
                                key={official.id}
                                official={official}
                                fromParam={activeParam}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {showCounty && (
                        <div className="space-y-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                            County Leadership ({countyOfficials.length})
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {countyOfficials.map((official) => (
                              <OfficialCard
                                key={official.id}
                                official={official}
                                fromParam={activeParam}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {results.groups.municipal.map((official) => (
                        <OfficialCard
                          key={official.id}
                          official={official}
                          fromParam={activeParam}
                        />
                      ))}
                    </div>
                  )
                ) : (
                  <div className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0c] p-5 text-xs text-slate-600 dark:text-neutral-400 space-y-2">
                    <p className="font-medium text-slate-800 dark:text-neutral-200">
                      Local county and municipal coverage is still expanding for this area.
                    </p>
                    <p className="leading-relaxed">
                      Some unincorporated communities do not have an incorporated
                      mayor, and county/municipal offices are being added
                      incrementally during Alpha. You can locate local
                      city, county, or town offices through the official USA.gov
                      directory.
                    </p>
                    <a
                      href="https://www.usa.gov/local-governments"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-slate-900 dark:text-neutral-100 hover:underline pt-1"
                    >
                      <span>USA.gov Local Government Directory</span>
                      <span className="sr-only"> (opens in new tab)</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            );
          })()}
          </div>
        </section>
        );
      })()}
    </div>
  );
}
