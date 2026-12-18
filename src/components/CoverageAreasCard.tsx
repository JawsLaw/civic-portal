"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Map as MapIcon, MapPin, Search } from "lucide-react";
import type { JurisdictionCoverageSummary } from "@/lib/types";
import { DistrictBoundaryMap } from "./DistrictBoundaryMap";

const PENDING_ZIP_STORAGE_KEY = "civic_portal_pending_zip";

interface CoverageAreasCardProps {
  jurisdictionId: number;
  jurisdictionName: string;
  stateCode: string;
  coverage: JurisdictionCoverageSummary;
}

const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "Washington, D.C.",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

const INITIAL_ZIP_COUNT = 24;

export function CoverageAreasCard({
  jurisdictionId,
  jurisdictionName,
  stateCode,
  coverage,
}: CoverageAreasCardProps) {
  const router = useRouter();
  const [sectionOpen, setSectionOpen] = useState(false);
  const [showStateMap, setShowStateMap] = useState(false);
  const [showAllZips, setShowAllZips] = useState(false);
  const [zipFilter, setZipFilter] = useState("");
  const [navigatingZip, setNavigatingZip] = useState<string | null>(null);

  const handleZipLookup = (zip5: string) => {
    setNavigatingZip(zip5);
    try {
      window.sessionStorage.setItem(PENDING_ZIP_STORAGE_KEY, zip5);
    } catch {
      // Ignore storage restrictions
    }
    router.push("/");
  };

  const stateName = STATE_NAMES[stateCode.trim().toUpperCase()] ?? stateCode;
  const cleanedFilter = zipFilter.replace(/[^\d]/g, "").slice(0, 5);

  if (coverage.is_statewide) {
    const isNational = stateCode.trim().toUpperCase() === "US";
    const isCircuit = /court of appeals/i.test(jurisdictionName);
    return (
      <div className="pt-4 border-t border-slate-200 dark:border-neutral-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-neutral-400">
          <div className="flex items-center gap-2">
            <MapPin
              className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 shrink-0"
              aria-hidden="true"
            />
            <span>
              {isCircuit ? (
                <>
                  Federal appellate jurisdiction:{" "}
                  <strong className="font-medium text-slate-800 dark:text-neutral-200">
                    {jurisdictionName}
                  </strong>
                </>
              ) : isNational ? (
                <>
                  Represents the entire{" "}
                  <strong className="font-medium text-slate-800 dark:text-neutral-200">
                    United States
                  </strong>{" "}
                  (nationwide)
                </>
              ) : (
                <>
                  Represents all of{" "}
                  <strong className="font-medium text-slate-800 dark:text-neutral-200">
                    {stateName}
                  </strong>
                  {coverage.total_zips > 0 && (
                    <span> ({coverage.total_zips.toLocaleString()} ZIP codes)</span>
                  )}
                </>
              )}
            </span>
          </div>
          {!isNational && (
            <button
              type="button"
              onClick={() => setShowStateMap((prev) => !prev)}
              aria-expanded={showStateMap}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:border-teal-400 dark:hover:border-teal-500/50 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
            >
              <MapIcon className="h-3 w-3 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>{showStateMap ? "Hide State Map" : "View State Map"}</span>
            </button>
          )}
        </div>
        {!isNational && showStateMap && (
          <DistrictBoundaryMap
            jurisdictionId={jurisdictionId}
            jurisdictionName={jurisdictionName}
          />
        )}
      </div>
    );
  }

  if (coverage.total_zips === 0 && coverage.area_names.length === 0) {
    return null;
  }

  const filteredZips = cleanedFilter
    ? coverage.zips.filter((z) => z.zip5.startsWith(cleanedFilter))
    : coverage.zips;

  const visibleZips =
    showAllZips || cleanedFilter
      ? filteredZips
      : filteredZips.slice(0, INITIAL_ZIP_COUNT);
  const hiddenCount = filteredZips.length - visibleZips.length;

  return (
    <div className="pt-4 border-t border-slate-200 dark:border-neutral-800">
      <button
        type="button"
        onClick={() => setSectionOpen((prev) => !prev)}
        aria-expanded={sectionOpen}
        className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#141416] hover:bg-slate-100/80 dark:hover:bg-[#1a1a1f] px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin
            className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0"
            aria-hidden="true"
          />
          <span className="font-medium text-slate-800 dark:text-neutral-200 truncate">
            Areas, Map &amp; ZIP Codes Represented
          </span>
          <span className="text-slate-500 dark:text-neutral-400 shrink-0">
            ({coverage.total_zips}{" "}
            {coverage.total_zips === 1 ? "ZIP" : "ZIPs"})
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-neutral-400 shrink-0">
          <span>{sectionOpen ? "Hide" : "Show"}</span>
          {sectionOpen ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {sectionOpen && (
        <div className="mt-3 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0e0e11] p-4 space-y-3.5">
          <DistrictBoundaryMap
            jurisdictionId={jurisdictionId}
            jurisdictionName={jurisdictionName}
          />
          {coverage.total_zips > 12 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                Click any ZIP to look up all officials for that area, or filter locally:
              </span>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={zipFilter}
                  onChange={(e) => setZipFilter(e.target.value)}
                  placeholder="Check a ZIP…"
                  aria-label={`Filter ZIP codes represented by ${jurisdictionName}`}
                  className="w-36 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#0c0c0b] pl-8 pr-2.5 py-1 text-base sm:text-xs text-[#1a1916] dark:text-[#f5f3ee] placeholder:text-[#6f6a60] dark:placeholder:text-[#9c968b] focus:border-[#0f5257] dark:focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5257]/30 dark:focus-visible:ring-amber-400/35"
                />
              </div>
            </div>
          )}

          {coverage.area_names.length > 0 && (
            <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
              <span className="font-medium text-slate-800 dark:text-neutral-200">
                Communities / Areas:
              </span>{" "}
              {coverage.area_names.join(", ")}
            </p>
          )}

          {visibleZips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleZips.map((z) => (
                <button
                  key={z.zip5}
                  type="button"
                  onClick={() => handleZipLookup(z.zip5)}
                  disabled={navigatingZip !== null}
                  title={
                    z.is_partial
                      ? `Look up ZIP ${z.zip5} (split across multiple districts/cities)`
                      : `Look up all officials for ZIP ${z.zip5}`
                  }
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs transition-colors cursor-pointer disabled:opacity-60 ${
                    z.is_partial
                      ? "border-amber-200/90 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 hover:border-amber-400 dark:hover:border-amber-400/60 hover:bg-amber-100/80 dark:hover:bg-amber-500/20 text-amber-900 dark:text-amber-200"
                      : "border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#141416] hover:border-teal-400 dark:hover:border-teal-500/60 hover:bg-teal-50/70 dark:hover:bg-teal-500/15 hover:text-teal-900 dark:hover:text-teal-200 text-slate-700 dark:text-neutral-200"
                  }`}
                >
                  <span>{z.zip5}</span>
                  {z.is_partial && (
                    <span className="font-sans text-[10px] font-medium opacity-80">
                      part
                    </span>
                  )}
                </button>
              ))}

              {!cleanedFilter && hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllZips(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-teal-200 dark:border-teal-500/35 bg-teal-50/70 dark:bg-teal-500/10 hover:bg-teal-100 dark:hover:bg-teal-500/20 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:text-teal-300 transition-colors cursor-pointer"
                >
                  <span>+{hiddenCount} more ZIPs</span>
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                </button>
              )}

              {!cleanedFilter &&
                showAllZips &&
                filteredZips.length > INITIAL_ZIP_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowAllZips(false)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c21] px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer"
                  >
                    <span>Show fewer</span>
                    <ChevronUp className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              ZIP{" "}
              <span className="font-mono font-semibold">{cleanedFilter}</span>{" "}
              is not listed in {jurisdictionName}.
            </p>
          )}

          {coverage.partial_zips_count > 0 && (
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              ZIP codes marked{" "}
              <span className="font-medium text-amber-800 dark:text-amber-300">
                part
              </span>{" "}
              cross district or municipal boundaries — use a street address on
              the home page to verify your exact side of the line.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
