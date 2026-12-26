"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ExternalLink,
  FileText,
  GitCompareArrows,
  Loader2,
  MapPin,
  Plus,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  buildOfficialIdsParam,
  formatShortDate,
  formatVotePosition,
} from "@/lib/format";
import { getPartyStyle, getVotePositionBadgeStyle } from "@/lib/party-styles";
import type {
  BillDirectoryItem,
  ChecksAndBalancesFeed,
  ComparableOfficialOption,
  VoteComparisonResponse,
} from "@/lib/types";

const SESSION_STORAGE_KEY = "civic_portal_public_jurisdictions";
const MAX_COMPARE = 6;

interface VoteExplorerClientProps {
  directory: ComparableOfficialOption[];
  initialComparison: VoteComparisonResponse;
  initialBills: BillDirectoryItem[];
  totalBillsCount: number;
  crossChamberBillsCount: number;
  checksAndBalances: ChecksAndBalancesFeed;
  initialTab: "compare" | "bills" | "checks";
}

export function VoteExplorerClient({
  directory,
  initialComparison,
  initialBills,
  totalBillsCount,
  crossChamberBillsCount,
  checksAndBalances,
  initialTab,
}: VoteExplorerClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"compare" | "bills" | "checks">(
    initialTab
  );

  // Comparator state
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    initialComparison.officials.map((o) => o.id)
  );
  const [comparison, setComparison] =
    useState<VoteComparisonResponse>(initialComparison);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  // Official picker state
  const [officialSearch, setOfficialSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Comparison matrix filters
  const [matrixQuery, setMatrixQuery] = useState("");
  const [onlyShared, setOnlyShared] = useState(false);
  const [onlyCrossChamber, setOnlyCrossChamber] = useState(false);
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  // Bill directory filters
  const [billQuery, setBillQuery] = useState("");
  const [billChamberFilter, setBillChamberFilter] = useState<
    "all" | "both" | "U.S. House" | "U.S. Senate" | "close" | "crossovers" | "veto_override"
  >("all");
  const [vetoLevelFilter, setVetoLevelFilter] = useState<"all" | "federal" | "state">("all");
  const [vetoStateFilter, setVetoStateFilter] = useState<string>("all");
  const [splitLevelFilter, setSplitLevelFilter] = useState<"all" | "federal" | "state">("all");
  const [splitCourtFilter, setSplitCourtFilter] = useState<string>("all");
  const [checksSubView, setChecksSubView] = useState<"all" | "margins" | "vetoes" | "courts">("all");

  // Optional looked-up delegation from sessionStorage (public jurisdiction IDs only)
  const [sessionDelegationOfficials, setSessionDelegationOfficials] = useState<
    ComparableOfficialOption[]
  >([]);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { jurisdictionIds?: number[] };
      if (!Array.isArray(parsed.jurisdictionIds)) return;
      const jSet = new Set(parsed.jurisdictionIds);
      const matched = directory.filter((o) => jSet.has(o.jurisdiction_id));
      if (matched.length > 0) {
        setSessionDelegationOfficials(matched.slice(0, MAX_COMPARE));
      }
    } catch {
      // Ignore storage errors
    }
  }, [directory]);

  // Close search dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const stateList = useMemo(() => {
    return Array.from(new Set(directory.map((o) => o.state_code))).sort();
  }, [directory]);

  const officialById = useMemo(() => {
    const map = new Map<number, ComparableOfficialOption>();
    for (const o of directory) {
      map.set(o.id, o);
    }
    for (const o of comparison.officials) {
      map.set(o.id, o);
    }
    return map;
  }, [directory, comparison.officials]);

  const pickerSuggestions = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    const q = officialSearch.trim().toLowerCase();
    const candidates = directory.filter((o) => {
      if (selectedSet.has(o.id)) return false;
      if (!q) return true;
      const hay =
        `${o.full_name} ${o.state_code} ${o.jurisdiction_name} ${o.chamber} ${o.party ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
    return candidates.slice(0, 12);
  }, [directory, selectedIds, officialSearch]);

  async function applyOfficialIds(nextIds: number[]) {
    const clean = nextIds.slice(0, MAX_COMPARE);
    setSelectedIds(clean);
    setCompareError(null);

    const param = buildOfficialIdsParam(clean, MAX_COMPARE);
    const nextUrl = param ? `/votes?o=${encodeURIComponent(param)}` : "/votes";
    router.replace(nextUrl, { scroll: false });

    if (clean.length === 0) {
      setComparison({
        officials: [],
        bills: [],
        total_bills: 0,
        shared_bills_count: 0,
        cross_chamber_bills_count: 0,
        pairwise_agreement: [],
        dbMode: comparison.dbMode,
      });
      return;
    }

    setLoadingCompare(true);
    try {
      const res = await fetch(
        `/api/votes/compare?o=${encodeURIComponent(param)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as VoteComparisonResponse;
      setComparison(data);
    } catch {
      setCompareError("Unable to load vote comparison right now.");
    } finally {
      setLoadingCompare(false);
    }
  }

  function handleAddOfficial(id: number) {
    if (selectedIds.includes(id) || selectedIds.length >= MAX_COMPARE) return;
    setOfficialSearch("");
    setPickerOpen(false);
    setActiveTab("compare");
    void applyOfficialIds([...selectedIds, id]);
  }

  function handleRemoveOfficial(id: number) {
    void applyOfficialIds(selectedIds.filter((x) => x !== id));
  }

  function handleLoadStateDelegation(stateCode: string) {
    if (!stateCode) return;
    const inState = directory.filter((o) => o.state_code === stateCode);
    if (inState.length === 0) return;
    // Prefer up to 2 Senators + up to 4 House Reps so both chambers appear side-by-side
    const senators = inState.filter((o) => o.chamber === "U.S. Senate");
    const house = inState.filter((o) => o.chamber === "U.S. House");
    const others = inState.filter(
      (o) => o.chamber !== "U.S. Senate" && o.chamber !== "U.S. House"
    );
    const chosen = [...senators.slice(0, 2), ...house.slice(0, 4), ...others]
      .slice(0, MAX_COMPARE)
      .map((o) => o.id);
    setActiveTab("compare");
    void applyOfficialIds(chosen);
  }

  function handleLoadSessionDelegation() {
    if (sessionDelegationOfficials.length === 0) return;
    setActiveTab("compare");
    void applyOfficialIds(sessionDelegationOfficials.map((o) => o.id));
  }

  // Filtered comparison rows
  const filteredMatrixBills = useMemo(() => {
    const q = matrixQuery.trim().toLowerCase();
    const minShared = Math.min(2, comparison.officials.length);

    return comparison.bills.filter((bill) => {
      if (onlyShared && bill.shared_by_count < minShared) {
        return false;
      }
      if (onlyCrossChamber && !bill.is_cross_chamber) {
        return false;
      }
      if (onlyDifferences && comparison.officials.length >= 2) {
        const positions = new Set<string>();
        for (const off of comparison.officials) {
          const pos = bill.votes_by_official[off.id]?.position;
          if (pos === "yea" || pos === "nay") {
            positions.add(pos);
          }
        }
        if (positions.size < 2) return false;
      }
      if (q) {
        const hay =
          `${bill.bill_number} ${bill.title} ${bill.summary ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    comparison.bills,
    comparison.officials,
    matrixQuery,
    onlyShared,
    onlyCrossChamber,
    onlyDifferences,
  ]);

  const closeMarginBills = useMemo(
    () =>
      initialBills
        .filter((b) => b.is_close_margin)
        .sort(
          (a, b) =>
            (a.min_margin_pct ?? 999) - (b.min_margin_pct ?? 999) ||
            b.latest_vote_date.localeCompare(a.latest_vote_date)
        ),
    [initialBills]
  );

  const crossoverBillsCount = useMemo(
    () => initialBills.filter((b) => (b.crossover_count ?? 0) > 0).length,
    [initialBills]
  );

  const vetoOverrideBills = useMemo(
    () => initialBills.filter((b) => b.is_veto_override),
    [initialBills]
  );

  const federalVetoCount = useMemo(
    () =>
      checksAndBalances.vetoes.filter(
        (v) => v.level === "federal" || v.state_code === "US"
      ).length,
    [checksAndBalances.vetoes]
  );

  const stateVetoCount = useMemo(
    () =>
      checksAndBalances.vetoes.filter(
        (v) => v.level !== "federal" && v.state_code !== "US"
      ).length,
    [checksAndBalances.vetoes]
  );

  const vetoStateOptions = useMemo(
    () =>
      Array.from(
        new Set(
          checksAndBalances.vetoes
            .filter((v) => v.level !== "federal" && v.state_code !== "US")
            .map((v) => v.state_code)
        )
      ).sort(),
    [checksAndBalances.vetoes]
  );

  const filteredVetoes = useMemo(
    () =>
      checksAndBalances.vetoes.filter((v) => {
        const isFederal = v.level === "federal" || v.state_code === "US";
        if (vetoLevelFilter === "federal" && !isFederal) return false;
        if (vetoLevelFilter === "state" && isFederal) return false;
        if (vetoLevelFilter !== "federal" && vetoStateFilter !== "all") {
          if (v.state_code !== vetoStateFilter) return false;
        }
        return true;
      }),
    [checksAndBalances.vetoes, vetoLevelFilter, vetoStateFilter]
  );

  const federalSplitCount = useMemo(
    () =>
      checksAndBalances.splitRulings.filter(
        (r) => r.level === "federal" || r.state_code === "US"
      ).length,
    [checksAndBalances.splitRulings]
  );

  const stateSplitCount = useMemo(
    () =>
      checksAndBalances.splitRulings.filter(
        (r) => r.level !== "federal" && r.state_code !== "US"
      ).length,
    [checksAndBalances.splitRulings]
  );

  const splitStateOptions = useMemo(() => {
    const codes = Array.from(
      new Set(
        checksAndBalances.splitRulings
          .filter((r) => r.level !== "federal" && r.state_code !== "US")
          .map((r) => r.state_code)
      )
    );
    return codes.sort((a, b) => a.localeCompare(b));
  }, [checksAndBalances.splitRulings]);

  const filteredSplitRulings = useMemo(() => {
    const list = checksAndBalances.splitRulings.filter((r) => {
      const isFederal = r.level === "federal" || r.state_code === "US";
      if (splitLevelFilter === "federal" && !isFederal) return false;
      if (splitLevelFilter === "state" && isFederal) return false;
      if (splitLevelFilter !== "federal" && splitCourtFilter !== "all") {
        if (r.state_code !== splitCourtFilter) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => b.date_filed.localeCompare(a.date_filed));
  }, [checksAndBalances.splitRulings, splitLevelFilter, splitCourtFilter]);

  // Filtered bill directory
  const filteredDirectoryBills = useMemo(() => {
    const q = billQuery.trim().toLowerCase();
    const list = initialBills.filter((b) => {
      if (billChamberFilter === "both" && !b.is_cross_chamber) return false;
      if (billChamberFilter === "close" && !b.is_close_margin) return false;
      if (billChamberFilter === "crossovers" && (b.crossover_count ?? 0) === 0)
        return false;
      if (billChamberFilter === "veto_override" && !b.is_veto_override)
        return false;
      if (
        (billChamberFilter === "U.S. House" ||
          billChamberFilter === "U.S. Senate") &&
        !b.chambers.includes(billChamberFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = [
          b.bill_number,
          b.title,
          b.summary ?? "",
          b.policy_area ?? "",
          b.crs_summary ?? "",
          ...(b.subjects ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (billChamberFilter === "close") {
      return [...list].sort(
        (a, b) => (a.min_margin_pct ?? 999) - (b.min_margin_pct ?? 999)
      );
    }
    if (billChamberFilter === "crossovers") {
      return [...list].sort(
        (a, b) => (b.crossover_count ?? 0) - (a.crossover_count ?? 0)
      );
    }
    return list;
  }, [initialBills, billQuery, billChamberFilter]);

  const hasMultipleChambersSelected = useMemo(() => {
    const chambers = new Set(comparison.officials.map((o) => o.chamber));
    return chambers.size >= 2;
  }, [comparison.officials]);

  return (
    <div className="space-y-8">
      {/* Top Return Link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to ZIP / Address Lookup</span>
        </Link>
        <span className="text-xs text-slate-500 dark:text-neutral-400">
          119th Congress Roll-Call Records · {totalBillsCount} bills ·{" "}
          {crossChamberBillsCount} voted in both chambers
        </span>
      </div>

      {/* Hero + Mode Switcher */}
      <section className="relative overflow-hidden bg-white dark:bg-[#141412] bg-[radial-gradient(ellipse_80%_70%_at_15%_0%,rgba(15,82,87,0.06),transparent_65%)] dark:bg-[radial-gradient(ellipse_80%_70%_at_15%_0%,rgba(217,119,6,0.09),transparent_65%),radial-gradient(ellipse_60%_60%_at_92%_0%,rgba(20,184,166,0.06),transparent_60%)] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-7 shadow-sm space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0f5257] via-teal-500/50 to-transparent dark:from-amber-500/85 dark:via-teal-500/40 dark:to-transparent"
        />

        <div className="space-y-1.5 max-w-3xl">
          <h1 className="font-serif text-2xl sm:text-[30px] font-semibold tracking-tight leading-tight text-[#1a1916] dark:text-[#f5f3ee]">
            Votes, Bills &amp; Checks Explorer
          </h1>
          <p className="text-sm text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
            Inspect congressional roll calls and cross-branch constitutional
            signals using strictly public records. Only public official IDs are
            used in URLs — zero personal data is stored.
          </p>
        </div>

        {/* Unified 3-section tab selector with built-in descriptions */}
        <div
          role="tablist"
          aria-label="Vote Explorer Mode"
          className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "compare"}
            onClick={() => setActiveTab("compare")}
            className={`text-left rounded-md border px-3.5 py-2.5 transition-colors cursor-pointer ${
              activeTab === "compare"
                ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/10 shadow-sm"
                : "border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34]"
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
              <GitCompareArrows
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeTab === "compare"
                    ? "text-[#0f5257] dark:text-amber-400"
                    : "text-[#6f6a60] dark:text-[#9c968b]"
                }`}
                aria-hidden="true"
              />
              <span>Compare Officials</span>
              {selectedIds.length > 0 && (
                <span className="rounded-full bg-[#0f5257]/15 dark:bg-amber-500/20 text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 px-1.5 py-0.5 text-[10px] tabular-nums">
                  {selectedIds.length}
                </span>
              )}
            </span>
            <span className="block text-[#4c4942] dark:text-[#b8b3a8] mt-1 leading-snug">
              Line up 2–6 U.S. House &amp; Senate members side-by-side to see
              voting agreement and differences.
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "bills"}
            onClick={() => setActiveTab("bills")}
            className={`text-left rounded-md border px-3.5 py-2.5 transition-colors cursor-pointer ${
              activeTab === "bills"
                ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/10 shadow-sm"
                : "border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34]"
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
              <FileText
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeTab === "bills"
                    ? "text-[#0f5257] dark:text-amber-400"
                    : "text-[#6f6a60] dark:text-[#9c968b]"
                }`}
                aria-hidden="true"
              />
              <span>Browse Bills</span>
              <span className="rounded-full bg-[#eae4d9] dark:bg-[#2b2924] text-[#4c4942] dark:text-[#b8b3a8] px-1.5 py-0.5 text-[10px] tabular-nums">
                {totalBillsCount}
              </span>
            </span>
            <span className="block text-[#4c4942] dark:text-[#b8b3a8] mt-1 leading-snug">
              Search 119th Congress roll calls and filter by close margins,
              cross-party votes, or veto overrides.
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "checks"}
            onClick={() => setActiveTab("checks")}
            className={`text-left rounded-md border px-3.5 py-2.5 transition-colors cursor-pointer ${
              activeTab === "checks"
                ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/10 shadow-sm"
                : "border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34]"
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
              <Scale
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeTab === "checks"
                    ? "text-[#0f5257] dark:text-amber-400"
                    : "text-[#6f6a60] dark:text-[#9c968b]"
                }`}
                aria-hidden="true"
              />
              <span>Checks &amp; Balances</span>
            </span>
            <span className="block text-[#4c4942] dark:text-[#b8b3a8] mt-1 leading-snug">
              Follow procedural signals across branches: razor-thin votes,
              governor vetoes, and split Supreme Court rulings.
            </span>
          </button>
        </div>
      </section>

      {/* TAB 1: SIDE-BY-SIDE OFFICIAL COMPARATOR */}
      {activeTab === "compare" && (
        <div className="space-y-6">
          {/* Official Selector Card */}
          <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
                  Select Officials to Compare (2–{MAX_COMPARE})
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  Mix U.S. House Representatives and U.S. Senators from any
                  state to compare votes across both chambers.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sessionDelegationOfficials.length > 0 && (
                  <button
                    type="button"
                    onClick={handleLoadSessionDelegation}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 transition-colors"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load my ZIP&apos;s federal officials</span>
                  </button>
                )}

                <select
                  aria-label="Quick-load a state delegation"
                  defaultValue=""
                  onChange={(e) => {
                    handleLoadStateDelegation(e.target.value);
                    e.target.value = "";
                  }}
                  className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
                >
                  <option value="" disabled>
                    Quick-load by State...
                  </option>
                  {stateList.map((st) => (
                    <option key={st} value={st}>
                      {st} Delegation (Senate + House)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Search & Add Box */}
            <div ref={pickerRef} className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-neutral-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={officialSearch}
                disabled={selectedIds.length >= MAX_COMPARE}
                onFocus={() => setPickerOpen(true)}
                onChange={(e) => {
                  setOfficialSearch(e.target.value);
                  setPickerOpen(true);
                }}
                placeholder={
                  selectedIds.length >= MAX_COMPARE
                    ? `Maximum of ${MAX_COMPARE} officials selected — remove one to add another`
                    : "Search by name, state (e.g. MA, OR, TX), chamber (House / Senate), or party…"
                }
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35 disabled:opacity-60"
              />

              {pickerOpen && selectedIds.length < MAX_COMPARE && (
                <div className="absolute z-20 mt-1.5 w-full max-h-72 overflow-y-auto rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0e0e11] shadow-xl divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {pickerSuggestions.length > 0 ? (
                    pickerSuggestions.map((opt) => {
                      const pStyle = getPartyStyle(opt.party);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAddOfficial(opt.id)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-[#18181c] transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-neutral-100 truncate">
                              {opt.full_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                              {opt.chamber} · {opt.jurisdiction_name} ·{" "}
                              {opt.vote_count} votes
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${pStyle.badge}`}
                            >
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                              />
                              {opt.party ?? "Unaffiliated"}
                            </span>
                            <Plus
                              className="h-4 w-4 text-slate-400 dark:text-neutral-500"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <p className="px-4 py-3 text-xs text-slate-500 dark:text-neutral-400">
                      No matching officials found.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Selected Officials Chips */}
            {selectedIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedIds.map((id) => {
                  const off = officialById.get(id);
                  if (!off) return null;
                  const pStyle = getPartyStyle(off.party);
                  return (
                    <div
                      key={id}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] pl-2.5 pr-1.5 py-1.5 text-xs"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full ${pStyle.dot}`}
                      />
                      <Link
                        href={`/officials/${off.id}`}
                        className="font-semibold text-slate-900 dark:text-neutral-100 hover:underline"
                      >
                        {off.full_name}
                      </Link>
                      <span className="text-slate-500 dark:text-neutral-400">
                        {off.state_code} ·{" "}
                        {off.chamber === "U.S. Senate"
                          ? "Senate"
                          : off.chamber === "U.S. House"
                            ? "House"
                            : off.chamber}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${off.full_name}`}
                        onClick={() => handleRemoveOfficial(id)}
                        className="rounded p-0.5 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-neutral-700/70 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void applyOfficialIds([])}
                  className="text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100 ml-1"
                >
                  Clear all
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-neutral-700 bg-slate-50/70 dark:bg-[#111114] p-5 text-center space-y-3">
                <p className="text-sm font-medium text-slate-800 dark:text-neutral-200">
                  Pick 2 or more officials above to compare their roll-call
                  votes side-by-side.
                </p>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Try quick-loading any state delegation above, or browse{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setBillChamberFilter("both");
                      setActiveTab("bills");
                    }}
                    className="font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                  >
                    all {crossChamberBillsCount} bills voted on in both chambers
                  </button>
                  .
                </p>
              </div>
            )}
          </section>

          {compareError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-800 dark:text-rose-300">
              {compareError}
            </div>
          )}

          {/* Pairwise Factual Agreement Summary */}
          {comparison.officials.length >= 2 &&
            comparison.pairwise_agreement.length > 0 && (
              <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      className="h-4 w-4 text-[#0f5257] dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                      Factual Voting Alignment on Shared Bills
                    </h2>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                    Counts bills where both officials cast Yea or Nay
                    {hasMultipleChambersSelected
                      ? " (including cross-chamber House & Senate votes)"
                      : ""}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {comparison.pairwise_agreement.map((pair) => {
                    const a = officialById.get(pair.official_a_id);
                    const b = officialById.get(pair.official_b_id);
                    if (!a || !b) return null;
                    return (
                      <div
                        key={`${pair.official_a_id}-${pair.official_b_id}`}
                        className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-medium text-slate-800 dark:text-neutral-200 truncate">
                            {a.full_name.split(" ").slice(-1)[0]} &amp;{" "}
                            {b.full_name.split(" ").slice(-1)[0]}
                          </p>
                          <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                            {pair.agreement_pct != null
                              ? `${pair.agreement_pct.toFixed(1)}%`
                              : "—"}
                          </span>
                        </div>
                        {pair.total_both_voted > 0 ? (
                          <>
                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-neutral-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0f5257] dark:bg-amber-400"
                                style={{
                                  width: `${pair.agreement_pct ?? 0}%`,
                                }}
                              />
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                              Same vote on {pair.agreed} of{" "}
                              {pair.total_both_voted} shared Yea/Nay bills (
                              {pair.disagreed} different)
                            </p>
                          </>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                            No shared Yea/Nay bills in this dataset.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

          {/* Comparison Matrix Table */}
          {comparison.officials.length > 0 && (
            <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-neutral-800 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100 flex items-center gap-2">
                    <span>Roll-Call Comparison Matrix</span>
                    {loadingCompare && (
                      <Loader2
                        className="h-4 w-4 animate-spin text-[#0f5257] dark:text-amber-400"
                        aria-hidden="true"
                      />
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Showing {filteredMatrixBills.length} of{" "}
                    {comparison.total_bills} bills ·{" "}
                    {comparison.shared_bills_count} shared ·{" "}
                    {comparison.cross_chamber_bills_count} voted in both
                    chambers
                  </p>
                </div>

                {/* Matrix Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={matrixQuery}
                      onChange={(e) => setMatrixQuery(e.target.value)}
                      placeholder="Filter bills..."
                      className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
                    />
                  </div>

                  {comparison.officials.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setOnlyShared((v) => !v)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        onlyShared
                          ? "border-[#0f5257] bg-[#0f5257] text-white dark:border-amber-400 dark:bg-amber-500 dark:text-[#0c0c0b]"
                          : "border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] text-slate-700 dark:text-neutral-300"
                      }`}
                    >
                      Shared Bills Only
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setOnlyCrossChamber((v) => !v)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      onlyCrossChamber
                        ? "border-[#0f5257] bg-[#0f5257] text-white dark:border-amber-400 dark:bg-amber-500 dark:text-[#0c0c0b]"
                        : "border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] text-slate-700 dark:text-neutral-300"
                    }`}
                  >
                    Both Chambers
                  </button>

                  {comparison.officials.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setOnlyDifferences((v) => !v)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        onlyDifferences
                          ? "border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-neutral-950"
                          : "border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] text-slate-700 dark:text-neutral-300"
                      }`}
                    >
                      Differences Only
                    </button>
                  )}
                </div>
              </div>

              {filteredMatrixBills.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-neutral-800">
                        <th className="py-3 pr-4 font-semibold text-slate-600 dark:text-neutral-400 min-w-[260px]">
                          Bill / Legislation
                        </th>
                        {comparison.officials.map((off) => {
                          const pStyle = getPartyStyle(off.party);
                          return (
                            <th
                              key={off.id}
                              className="py-3 px-3 font-medium text-center min-w-[130px] align-top"
                            >
                              <div className="space-y-1">
                                <Link
                                  href={`/officials/${off.id}`}
                                  className="block font-semibold text-slate-900 dark:text-neutral-100 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline leading-tight"
                                >
                                  {off.full_name}
                                </Link>
                                <div className="inline-flex items-center justify-center gap-1 text-[11px] text-slate-500 dark:text-neutral-400">
                                  <span
                                    aria-hidden="true"
                                    className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                                  />
                                  <span>
                                    {off.state_code} ·{" "}
                                    {off.chamber === "U.S. Senate"
                                      ? "Senate"
                                      : off.chamber === "U.S. House"
                                        ? "House"
                                        : off.chamber}
                                  </span>
                                </div>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                      {filteredMatrixBills.map((bill) => (
                        <tr
                          key={bill.bill_key}
                          className="hover:bg-slate-50/70 dark:hover:bg-[#141416]/70 transition-colors"
                        >
                          <td className="py-3 pr-4 align-top">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/bills/${encodeURIComponent(bill.slug)}`}
                                  className="font-mono font-semibold text-slate-900 dark:text-neutral-100 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
                                >
                                  {bill.bill_number}
                                </Link>
                                {bill.is_cross_chamber ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300">
                                    Both Chambers
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                                    {bill.chambers.join(", ")}
                                  </span>
                                )}
                                <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                                  · {formatShortDate(bill.latest_vote_date)}
                                </span>
                              </div>
                              <Link
                                href={`/bills/${encodeURIComponent(bill.slug)}`}
                                className="block text-xs text-slate-700 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white line-clamp-2 leading-snug"
                              >
                                {bill.title}
                              </Link>
                            </div>
                          </td>

                          {comparison.officials.map((off) => {
                            const cell = bill.votes_by_official[off.id];
                            return (
                              <td
                                key={off.id}
                                className="py-3 px-3 text-center align-middle whitespace-nowrap"
                              >
                                {cell ? (
                                  <div className="inline-flex flex-col items-center gap-0.5">
                                    <span
                                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${getVotePositionBadgeStyle(
                                        cell.position
                                      )}`}
                                    >
                                      {formatVotePosition(cell.position)}
                                    </span>
                                    <span className="text-[10px] text-slate-400 dark:text-neutral-500">
                                      {cell.chamber === "U.S. Senate"
                                        ? "Senate"
                                        : cell.chamber === "U.S. House"
                                          ? "House"
                                          : cell.chamber}
                                    </span>
                                  </div>
                                ) : (
                                  <span
                                    title="Not voted on in this official's chamber in the loaded dataset"
                                    className="text-slate-300 dark:text-neutral-700"
                                  >
                                    —
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-600 dark:text-neutral-400 py-8 text-center">
                  No bills match the current comparison filters. Try turning off
                  one of the filters above.
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: BROWSE RECENT BILLS */}
      {activeTab === "bills" && (
        <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-5">
          <div className="space-y-3 border-b border-slate-100 dark:border-neutral-800 pb-4">
            <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
              Open any bill for full chamber tallies, party breakdowns, and individual member votes.{" "}
              <strong className="font-medium text-slate-700 dark:text-neutral-300">Close Margins</strong> = decided by ≤ 6% or ≤ 12 votes ·{" "}
              <strong className="font-medium text-slate-700 dark:text-neutral-300">Party Crossovers</strong> = members who voted opposite their party majority.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-neutral-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={billQuery}
                onChange={(e) => setBillQuery(e.target.value)}
                placeholder="Search bills by number or topic (e.g. H.R., S., defense)…"
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#0f5257]/35 dark:focus:ring-amber-400/35"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: `All (${totalBillsCount})` },
                  {
                    id: "both",
                    label: `Both Chambers (${crossChamberBillsCount})`,
                  },
                  { id: "close", label: `Close Margins (${closeMarginBills.length})` },
                  { id: "crossovers", label: `Party Crossovers (${crossoverBillsCount})` },
                  ...(vetoOverrideBills.length > 0
                    ? [
                        {
                          id: "veto_override" as const,
                          label: `Veto Overrides (${vetoOverrideBills.length})`,
                        },
                      ]
                    : []),
                  { id: "U.S. House", label: "U.S. House" },
                  { id: "U.S. Senate", label: "U.S. Senate" },
                ] as const
              ).map((tab) => {
                const active = billChamberFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBillChamberFilter(tab.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white dark:border-neutral-200 dark:bg-neutral-100 dark:text-neutral-950"
                        : "border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#1c1c20]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            </div>
          </div>

          {filteredDirectoryBills.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
              {filteredDirectoryBills.map((bill) => (
                <Link
                  key={bill.bill_key}
                  href={`/bills/${encodeURIComponent(bill.slug)}`}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3 group"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-neutral-100 group-hover:text-[#0f5257] dark:group-hover:text-amber-300">
                        {bill.bill_number}
                      </span>
                      {bill.is_cross_chamber ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300">
                          <Building2 className="h-3 w-3" aria-hidden="true" />
                          <span>Both Chambers</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                          {bill.chambers.join(", ")}
                        </span>
                      )}
                      {bill.is_veto_override && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:text-rose-300">
                          Veto Override
                        </span>
                      )}
                      {bill.is_close_margin && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                          Close Margin{bill.min_margin_pct != null ? ` (${bill.min_margin_pct}%)` : ""}
                        </span>
                      )}
                      {(bill.crossover_count ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-800/80 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:text-neutral-300">
                          {bill.crossover_count} Cross-Party
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                        · {formatShortDate(bill.latest_vote_date)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-800 dark:text-neutral-200 group-hover:text-slate-950 dark:group-hover:text-white leading-snug">
                      {bill.title}
                    </p>
                    {(bill.policy_area || (bill.subjects && bill.subjects.length > 0)) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {bill.policy_area && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setBillQuery(bill.policy_area!);
                            }}
                            className="rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7] dark:bg-[#1c1b18] px-1.5 py-0.5 text-[10px] font-medium text-[#4c4942] dark:text-[#b8b3a8] hover:text-[#0f5257] dark:hover:text-amber-300 transition-colors cursor-pointer"
                          >
                            {bill.policy_area}
                          </button>
                        )}
                        {(bill.subjects ?? []).slice(0, 4).map((subj) => (
                          <button
                            key={subj}
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setBillQuery(subj);
                            }}
                            className="rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-transparent px-1.5 py-0.5 text-[10px] text-[#6f6a60] dark:text-[#9c968b] hover:bg-[#f3efe7] dark:hover:bg-[#1c1b18] hover:text-[#1a1916] dark:hover:text-[#e7e4dc] transition-colors cursor-pointer"
                          >
                            {subj}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {bill.roll_calls.map((rc) => (
                      <div
                        key={rc.roll_call_id}
                        className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-semibold text-slate-700 dark:text-neutral-300 mr-1.5">
                          {rc.chamber === "U.S. House"
                            ? "House"
                            : rc.chamber === "U.S. Senate"
                              ? "Senate"
                              : rc.chamber}
                        </span>
                        <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                          {rc.yea_count}Y
                        </span>
                        <span className="text-slate-400 dark:text-neutral-600 mx-0.5">
                          –
                        </span>
                        <span className="font-mono text-rose-700 dark:text-rose-300 font-semibold">
                          {rc.nay_count}N
                        </span>
                      </div>
                    ))}
                    <ArrowRight
                      className="h-4 w-4 text-slate-400 dark:text-neutral-500 group-hover:text-[#0f5257] dark:group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-neutral-400">
                No bills or recorded votes match{" "}
                {billQuery.trim() ? (
                  <span className="font-semibold text-[#1a1916] dark:text-[#f5f3ee]">
                    &ldquo;{billQuery.trim()}&rdquo;
                  </span>
                ) : (
                  "your search filter"
                )}{" "}
                in our current on-site snapshot ({totalBillsCount} bills).
              </p>
              <p className="text-xs text-[#6f6a60] dark:text-[#9c968b] max-w-md mx-auto">
                Unvoted introduced resolutions and older roll calls may not be stored on-site yet.
              </p>
              <a
                href={
                  billQuery.trim()
                    ? `https://www.congress.gov/search?q=${encodeURIComponent(
                        JSON.stringify({ source: "legislation", search: billQuery.trim() })
                      )}`
                    : "https://www.congress.gov/search?q=%7B%22source%22%3A%22legislation%22%7D"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3.5 py-2 text-xs font-semibold text-[#1a1916] dark:text-[#e7e4dc] transition-colors"
              >
                <span>
                  {billQuery.trim()
                    ? `Search "${billQuery.trim()}" on Congress.gov`
                    : "Search All Bills & Resolutions on Congress.gov"}
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CHECKS & BALANCES (PURELY PROCEDURAL CONSTITUTIONAL SIGNALS) */}
      {activeTab === "checks" && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-neutral-100">
                  <Scale className="h-4 w-4 text-[#4c4942] dark:text-[#b8b3a8]" aria-hidden="true" />
                  <span>Checks &amp; Balances — Procedural Constitutional Highlights</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
                  Automatically surfaced by procedural criteria alone — close legislative margins,
                  executive vetoes &amp; overrides, and split appellate court rulings across branches and parties.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All Signals" },
                    { id: "margins", label: `Close Margins (${closeMarginBills.length})` },
                    { id: "vetoes", label: `Vetoes (${checksAndBalances.vetoes.length})` },
                    { id: "courts", label: `Split Rulings (${checksAndBalances.splitRulings.length})` },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setChecksSubView(sub.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      checksSubView === sub.id
                        ? "border-slate-900 bg-slate-900 text-white dark:border-neutral-200 dark:bg-neutral-100 dark:text-neutral-950"
                        : "border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#1c1c20]"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 1. Close-Margin & Veto-Override Congressional Roll Calls */}
          {(checksSubView === "all" || checksSubView === "margins") && (
            <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-neutral-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Closest Congressional Roll-Call Margins &amp; Veto Overrides
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Roll calls decided by ≤ 6% margin or ≤ 12 votes — open any bill to filter Party Crossovers.
                  </p>
                </div>
              </div>

              {closeMarginBills.length > 0 || vetoOverrideBills.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {Array.from(
                    new Map(
                      [...vetoOverrideBills, ...closeMarginBills].map((b) => [b.bill_key, b])
                    ).values()
                  )
                    .slice(0, checksSubView === "margins" ? 30 : 8)
                    .map((bill) => (
                      <Link
                        key={bill.bill_key}
                        href={`/bills/${encodeURIComponent(bill.slug)}`}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3 group"
                      >
                        <div className="space-y-1 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-neutral-100 group-hover:text-[#0f5257] dark:group-hover:text-amber-300">
                              {bill.bill_number}
                            </span>
                            {bill.is_veto_override && (
                              <span className="rounded-full border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:text-rose-300">
                                Veto Override
                              </span>
                            )}
                            {bill.min_margin_pct != null && (
                              <span className="rounded-full border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                {bill.min_margin_pct}% margin
                              </span>
                            )}
                            {(bill.crossover_count ?? 0) > 0 && (
                              <span className="rounded-full border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-800/80 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:text-neutral-300">
                                {bill.crossover_count} cross-party
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                              · {formatShortDate(bill.latest_vote_date)}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-neutral-200 leading-snug">
                            {bill.title}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {bill.roll_calls.map((rc) => (
                            <div
                              key={rc.roll_call_id}
                              className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] px-2.5 py-1 text-[11px]"
                            >
                              <span className="font-semibold text-slate-700 dark:text-neutral-300 mr-1.5">
                                {rc.chamber === "U.S. House" ? "House" : rc.chamber === "U.S. Senate" ? "Senate" : rc.chamber}
                              </span>
                              <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                                {rc.yea_count}Y
                              </span>
                              <span className="text-slate-400 mx-0.5">–</span>
                              <span className="font-mono text-rose-700 dark:text-rose-300 font-semibold">
                                {rc.nay_count}N
                              </span>
                            </div>
                          ))}
                          <ArrowRight className="h-4 w-4 text-[#6f6a60] dark:text-[#9c968b] group-hover:text-[#0f5257] dark:group-hover:text-amber-400" aria-hidden="true" />
                        </div>
                      </Link>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  No close-margin roll calls recorded in the current dataset yet.
                </p>
              )}
            </section>
          )}

          {/* 2. Executive Vetoes (Federal Presidential & State Gubernatorial) */}
          {(checksSubView === "all" || checksSubView === "vetoes") && (
            <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-neutral-800 pb-3">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <span>Executive Vetoes &amp; Line-Item Vetoes ({filteredVetoes.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Recent presidential and gubernatorial vetoes recorded from U.S. Senate, Congress.gov, and official state legislative feeds.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Filter executive vetoes by Federal or State level"
                    className="inline-flex rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-100 dark:bg-[#141416] p-0.5 text-xs"
                  >
                    {(
                      [
                        {
                          id: "all" as const,
                          label: `All (${checksAndBalances.vetoes.length})`,
                        },
                        {
                          id: "federal" as const,
                          label: `Federal (${federalVetoCount})`,
                        },
                        {
                          id: "state" as const,
                          label: `State (${stateVetoCount})`,
                        },
                      ] as const
                    ).map((opt) => {
                      const active = vetoLevelFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setVetoLevelFilter(opt.id);
                            if (opt.id === "federal") {
                              setVetoStateFilter("all");
                            }
                          }}
                          className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                            active
                              ? "bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-white shadow-sm font-semibold"
                              : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {vetoLevelFilter !== "federal" && vetoStateOptions.length > 1 && (
                    <select
                      aria-label="Filter state vetoes by state"
                      value={vetoStateFilter}
                      onChange={(e) => {
                        setVetoStateFilter(e.target.value);
                        if (e.target.value !== "all" && vetoLevelFilter === "all") {
                          setVetoLevelFilter("state");
                        }
                      }}
                      className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-100"
                    >
                      <option value="all">All States ({vetoStateOptions.length})</option>
                      {vetoStateOptions.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {filteredVetoes.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {filteredVetoes
                    .slice(0, checksSubView === "vetoes" ? 45 : 10)
                    .map((v) => {
                      const isFederal = v.level === "federal" || v.state_code === "US";
                      return (
                      <li key={v.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-[#141416] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-900 dark:text-neutral-100">
                              {isFederal ? "U.S." : v.state_code} · {v.bill_number}
                            </span>
                            <span className="rounded-full border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:text-rose-300">
                              {v.action_type === "line_item_veto" ? "Line-Item Veto" : "Vetoed"}
                            </span>
                            <Link
                              href={`/officials/${v.official_id}`}
                              className="text-xs font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                            >
                              {isFederal ? "Pres." : "Gov."} {v.governor_name}
                            </Link>
                            <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                              · {formatShortDate(v.action_date)}
                            </span>
                          </div>
                          {v.source_url && (
                            <a
                              href={v.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline shrink-0"
                            >
                              <span>Official Bill</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-neutral-200 leading-snug">
                          {v.title}
                        </p>
                        {isFederal && v.action_description && (
                          <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
                            {v.action_description}
                          </p>
                        )}
                      </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  No veto records match the selected filter.
                </p>
              )}
            </section>
          )}

          {/* 3. Split Supreme Court Rulings (Dissents & Concurrences) */}
          {(checksSubView === "all" || checksSubView === "courts") && (
            <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-neutral-800 pb-3">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    <Scale className="h-4 w-4 text-[#4c4942] dark:text-[#b8b3a8]" aria-hidden="true" />
                    <span>Split Supreme Court Decisions — Recorded Dissents &amp; Concurrences ({filteredSplitRulings.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Published U.S. Supreme Court and State Supreme Court rulings sorted chronologically by filing date (newest first).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Filter split rulings by Federal or State court"
                    className="inline-flex rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-100 dark:bg-[#141416] p-0.5 text-xs"
                  >
                    {(
                      [
                        {
                          id: "all" as const,
                          label: `All (${checksAndBalances.splitRulings.length})`,
                        },
                        {
                          id: "federal" as const,
                          label: `Federal (${federalSplitCount})`,
                        },
                        {
                          id: "state" as const,
                          label: `State (${stateSplitCount})`,
                        },
                      ] as const
                    ).map((opt) => {
                      const active = splitLevelFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSplitLevelFilter(opt.id);
                            if (opt.id === "federal") {
                              setSplitCourtFilter("all");
                            }
                          }}
                          className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                            active
                              ? "bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-white shadow-sm font-semibold"
                              : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {splitLevelFilter !== "federal" && splitStateOptions.length > 1 && (
                    <select
                      aria-label="Filter state supreme court rulings by state"
                      value={splitCourtFilter}
                      onChange={(e) => {
                        setSplitCourtFilter(e.target.value);
                        if (e.target.value !== "all" && splitLevelFilter === "all") {
                          setSplitLevelFilter("state");
                        }
                      }}
                      className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-100"
                    >
                      <option value="all">All States ({splitStateOptions.length})</option>
                      {splitStateOptions.map((st) => (
                        <option key={st} value={st}>
                          {st} Supreme Court
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {filteredSplitRulings.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {filteredSplitRulings
                    .slice(0, checksSubView === "courts" ? 50 : 12)
                    .map((sr) => (
                      <li key={sr.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-[#141416] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700 dark:text-neutral-300">
                              {sr.state_code === "US" ? "SCOTUS" : `${sr.state_code} Supreme Court`}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                sr.opinion_type === "dissent"
                                  ? "border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300"
                                  : "border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              }`}
                            >
                              {sr.opinion_type === "dissent"
                                ? "Dissenting Opinion"
                                : sr.opinion_type === "concurrence"
                                  ? "Concurring Opinion"
                                  : sr.opinion_authors_count && sr.opinion_authors_count >= 2
                                    ? `Split / ${sr.opinion_authors_count} Separate Opinions`
                                    : "Divided Opinion"}
                            </span>
                            <Link
                              href={`/officials/${sr.official_id}`}
                              className="text-xs font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                            >
                              {sr.justice_name}
                            </Link>
                            <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                              · {formatShortDate(sr.date_filed)}
                            </span>
                          </div>
                          {sr.source_url && (
                            <a
                              href={sr.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline shrink-0"
                            >
                              <span>Read Opinion</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
                          {sr.case_name}
                          {sr.citation && (
                            <span className="ml-2 font-mono text-[11px] font-normal text-slate-500 dark:text-neutral-400">
                              {sr.citation}
                            </span>
                          )}
                        </p>
                        {sr.summary && (
                          <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed line-clamp-2">
                            {sr.summary}
                          </p>
                        )}
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  No split Supreme Court rulings synced yet.
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
