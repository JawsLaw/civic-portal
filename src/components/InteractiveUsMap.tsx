"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Map as MapIcon,
  Search,
  X,
} from "lucide-react";
import type { BrowseMapStateResponse } from "@/app/api/browse-map/route";

interface StateTile {
  code: string;
  name: string;
  row: number;
  col: number;
}

// 12x8 NPR/ProPublica-style geographic US tile cartogram (all 50 states + D.C.)
const US_STATE_TILES: StateTile[] = [
  { code: "AK", name: "Alaska", row: 0, col: 0 },
  { code: "ME", name: "Maine", row: 0, col: 11 },

  { code: "VT", name: "Vermont", row: 1, col: 10 },
  { code: "NH", name: "New Hampshire", row: 1, col: 11 },

  { code: "WA", name: "Washington", row: 2, col: 1 },
  { code: "ID", name: "Idaho", row: 2, col: 2 },
  { code: "MT", name: "Montana", row: 2, col: 3 },
  { code: "ND", name: "North Dakota", row: 2, col: 4 },
  { code: "MN", name: "Minnesota", row: 2, col: 5 },
  { code: "WI", name: "Wisconsin", row: 2, col: 6 },
  { code: "MI", name: "Michigan", row: 2, col: 7 },
  { code: "NY", name: "New York", row: 2, col: 9 },
  { code: "MA", name: "Massachusetts", row: 2, col: 10 },
  { code: "RI", name: "Rhode Island", row: 2, col: 11 },

  { code: "OR", name: "Oregon", row: 3, col: 1 },
  { code: "NV", name: "Nevada", row: 3, col: 2 },
  { code: "WY", name: "Wyoming", row: 3, col: 3 },
  { code: "SD", name: "South Dakota", row: 3, col: 4 },
  { code: "IA", name: "Iowa", row: 3, col: 5 },
  { code: "IL", name: "Illinois", row: 3, col: 6 },
  { code: "IN", name: "Indiana", row: 3, col: 7 },
  { code: "OH", name: "Ohio", row: 3, col: 8 },
  { code: "PA", name: "Pennsylvania", row: 3, col: 9 },
  { code: "NJ", name: "New Jersey", row: 3, col: 10 },
  { code: "CT", name: "Connecticut", row: 3, col: 11 },

  { code: "CA", name: "California", row: 4, col: 1 },
  { code: "UT", name: "Utah", row: 4, col: 2 },
  { code: "CO", name: "Colorado", row: 4, col: 3 },
  { code: "NE", name: "Nebraska", row: 4, col: 4 },
  { code: "MO", name: "Missouri", row: 4, col: 5 },
  { code: "KY", name: "Kentucky", row: 4, col: 6 },
  { code: "WV", name: "West Virginia", row: 4, col: 7 },
  { code: "VA", name: "Virginia", row: 4, col: 8 },
  { code: "MD", name: "Maryland", row: 4, col: 9 },
  { code: "DE", name: "Delaware", row: 4, col: 10 },
  { code: "DC", name: "District of Columbia", row: 4, col: 11 },

  { code: "AZ", name: "Arizona", row: 5, col: 2 },
  { code: "NM", name: "New Mexico", row: 5, col: 3 },
  { code: "KS", name: "Kansas", row: 5, col: 4 },
  { code: "AR", name: "Arkansas", row: 5, col: 5 },
  { code: "TN", name: "Tennessee", row: 5, col: 6 },
  { code: "NC", name: "North Carolina", row: 5, col: 7 },
  { code: "SC", name: "South Carolina", row: 5, col: 8 },

  { code: "OK", name: "Oklahoma", row: 6, col: 4 },
  { code: "LA", name: "Louisiana", row: 6, col: 5 },
  { code: "MS", name: "Mississippi", row: 6, col: 6 },
  { code: "AL", name: "Alabama", row: 6, col: 7 },
  { code: "GA", name: "Georgia", row: 6, col: 8 },

  { code: "HI", name: "Hawaii", row: 7, col: 0 },
  { code: "TX", name: "Texas", row: 7, col: 4 },
  { code: "FL", name: "Florida", row: 7, col: 9 },
];

const SORTED_STATES = [...US_STATE_TILES].sort((a, b) =>
  a.name.localeCompare(b.name)
);

const STATE_BY_CODE = new Map(US_STATE_TILES.map((s) => [s.code, s]));

interface InteractiveUsMapProps {
  onSelectJurisdictions: (jurisdictionIds: number[], areaSummary: string) => void;
  onClose: () => void;
}

export function InteractiveUsMap({
  onSelectJurisdictions,
  onClose,
}: InteractiveUsMapProps) {
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [cache, setCache] = useState<Record<string, BrowseMapStateResponse>>({});
  const [isLoadingState, setIsLoadingState] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [countyQuery, setCountyQuery] = useState("");

  const activeData = selectedState ? cache[selectedState] ?? null : null;
  const activeMeta = selectedState ? STATE_BY_CODE.get(selectedState) ?? null : null;

  const handleSelectState = async (code: string) => {
    setSelectedState(code);
    setCountyQuery("");
    setErrorMsg(null);

    if (cache[code]) return;

    setIsLoadingState(true);
    try {
      const res = await fetch(`/api/browse-map?state=${encodeURIComponent(code)}`);
      if (!res.ok) throw new Error("Failed to load state data");
      const data = (await res.json()) as BrowseMapStateResponse;
      setCache((prev) => ({ ...prev, [code]: data }));
    } catch {
      setErrorMsg("Unable to load county list for this state right now.");
    } finally {
      setIsLoadingState(false);
    }
  };

  const filteredCounties = useMemo(() => {
    if (!activeData) return [];
    const q = countyQuery.trim().toLowerCase();
    if (!q) return activeData.counties;
    return activeData.counties.filter((c) => c.name.toLowerCase().includes(q));
  }, [activeData, countyQuery]);

  // Build 8x12 grid cells
  const gridCells = useMemo(() => {
    const byPos = new Map<string, StateTile>();
    for (const tile of US_STATE_TILES) {
      byPos.set(`${tile.row}-${tile.col}`, tile);
    }
    const cells: Array<{ key: string; tile: StateTile | null }> = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 12; c++) {
        const key = `${r}-${c}`;
        cells.push({ key, tile: byPos.get(key) ?? null });
      }
    }
    return cells;
  }, []);

  return (
    <section
      aria-label="Interactive United States and County Browse Map"
      className="bg-white dark:bg-[#0b0b0d] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MapIcon
              className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-neutral-100">
              Browse by State &amp; County Map
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-neutral-400">
            Click any state below to view its statewide leaders or narrow down to
            a specific county. For your exact U.S. House and state legislative
            districts, enter a ZIP code or street address above.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close state and county map"
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1d1d21] px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hide Map</span>
        </button>
      </div>

      {/* Quick mobile-friendly state jump selector */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:hidden">
        <label
          htmlFor="mobile-state-select"
          className="text-xs font-medium text-slate-600 dark:text-neutral-400"
        >
          Quick state picker:
        </label>
        <select
          id="mobile-state-select"
          value={selectedState ?? ""}
          onChange={(e) => {
            if (e.target.value) void handleSelectState(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 py-2 text-base text-slate-900 dark:text-neutral-100"
        >
          <option value="">Select a state or D.C.…</option>
          {SORTED_STATES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
      </div>

      {/* Interactive 12x8 Geographic US Tile Map */}
      <div className="overflow-x-auto pb-1">
        <div
          role="group"
          aria-label="Clickable map of U.S. states and D.C."
          className="grid grid-cols-12 gap-1 sm:gap-1.5 min-w-[320px] max-w-2xl mx-auto"
        >
          {gridCells.map(({ key, tile }) => {
            if (!tile) {
              return <div key={key} aria-hidden="true" className="aspect-square" />;
            }
            const isSelected = selectedState === tile.code;
            return (
              <button
                key={tile.code}
                type="button"
                title={tile.name}
                aria-label={`${tile.name} (${tile.code})`}
                aria-pressed={isSelected}
                onClick={() => void handleSelectState(tile.code)}
                className={`aspect-square rounded-md border text-[10px] sm:text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer select-none ${
                  isSelected
                    ? "border-[#0f5257] dark:border-amber-400 bg-[#0f5257] dark:bg-amber-500 text-white dark:text-[#0c0c0b] shadow-sm"
                    : "border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] text-[#1a1916] dark:text-[#f5f3ee] hover:border-[#0f5257] dark:hover:border-amber-400/70 hover:bg-[#edf6f6] dark:hover:bg-amber-500/15"
                }`}
              >
                {tile.code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected State Action & County Picker */}
      {selectedState && activeMeta && (
        <div className="rounded-xl border border-[#b6d8da] dark:border-amber-500/30 bg-[#edf6f6]/50 dark:bg-amber-500/[0.06] p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                {activeMeta.name} ({activeMeta.code})
              </h3>
              <p className="text-xs text-slate-600 dark:text-neutral-400">
                {isLoadingState
                  ? "Loading statewide and county jurisdictions…"
                  : activeData
                    ? activeData.counties.length > 0
                      ? `${activeData.counties.length} ${activeData.counties.length === 1 ? "county" : "counties"} available — pick one below or view statewide leaders.`
                      : "View federal and statewide officials."
                    : ""}
              </p>
            </div>
            {activeData && activeData.statewideJurisdictionIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSelectJurisdictions(
                    activeData.statewideJurisdictionIds,
                    `${activeMeta.name} (Statewide)`
                  );
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0c0c0b] transition-colors cursor-pointer shrink-0"
              >
                <span>View {activeMeta.code} Statewide Officials</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-red-700 dark:text-red-400">{errorMsg}</p>
          )}

          {activeData && activeData.counties.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[#b6d8da]/60 dark:border-amber-500/20">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label
                  htmlFor="map-county-filter"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200"
                >
                  <Building2
                    className="h-3.5 w-3.5 text-[#0f5257] dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>
                    Select a County in {activeMeta.name} ({filteredCounties.length})
                  </span>
                </label>
                {activeData.counties.length > 12 && (
                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      id="map-county-filter"
                      type="text"
                      value={countyQuery}
                      onChange={(e) => setCountyQuery(e.target.value)}
                      placeholder="Filter counties…"
                      autoComplete="off"
                      className="w-full rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] pl-8 pr-2.5 py-1.5 text-base sm:text-xs text-[#1a1916] dark:text-[#f5f3ee] placeholder:text-[#6f6a60] dark:placeholder:text-[#9c968b] focus:border-[#0f5257] dark:focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5257]/30 dark:focus-visible:ring-amber-400/35"
                    />
                  </div>
                )}
              </div>

              {filteredCounties.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  No counties match &ldquo;{countyQuery}&rdquo;.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                  {filteredCounties.map((county) => (
                    <button
                      key={`${county.name}-${county.jurisdictionIds.join("-")}`}
                      type="button"
                      onClick={() => {
                        const combinedIds = Array.from(
                          new Set([
                            ...activeData.statewideJurisdictionIds,
                            ...county.jurisdictionIds,
                          ])
                        ).sort((a, b) => a - b);
                        onSelectJurisdictions(
                          combinedIds,
                          `${county.name}, ${activeMeta.code}`
                        );
                        onClose();
                      }}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#111114] hover:border-[#0f5257] dark:hover:border-amber-500/50 hover:bg-[#edf6f6]/70 dark:hover:bg-amber-500/10 px-3 py-2 text-left text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors cursor-pointer"
                    >
                      <span className="truncate">{county.name}</span>
                      <ArrowRight
                        className="h-3 w-3 text-slate-400 dark:text-neutral-500 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
