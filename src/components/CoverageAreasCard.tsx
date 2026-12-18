"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Map as MapIcon, MapPin } from "lucide-react";
import type { JurisdictionCoverageSummary } from "@/lib/types";
import { DistrictBoundaryMap } from "./DistrictBoundaryMap";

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

export function CoverageAreasCard({
  jurisdictionId,
  jurisdictionName,
  stateCode,
  coverage,
}: CoverageAreasCardProps) {
  const [sectionOpen, setSectionOpen] = useState(false);
  const [showStateMap, setShowStateMap] = useState(false);

  const stateName = STATE_NAMES[stateCode.trim().toUpperCase()] ?? stateCode;

  if (coverage.is_statewide) {
    const isNational = stateCode.trim().toUpperCase() === "US";
    const isCircuit = /court of appeals/i.test(jurisdictionName);
    return (
      <div className="pt-4 border-t border-[#eae4d9] dark:border-[#22201c] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4c4942] dark:text-[#b8b3a8]">
          <div className="flex items-center gap-2">
            <MapPin
              className="h-3.5 w-3.5 text-[#6f6a60] dark:text-[#9c968b] shrink-0"
              aria-hidden="true"
            />
            <span>
              {isCircuit ? (
                <>
                  Federal appellate jurisdiction:{" "}
                  <strong className="font-medium text-[#1a1916] dark:text-[#f5f3ee]">
                    {jurisdictionName}
                  </strong>
                </>
              ) : isNational ? (
                <>
                  Represents the entire{" "}
                  <strong className="font-medium text-[#1a1916] dark:text-[#f5f3ee]">
                    United States
                  </strong>{" "}
                  (nationwide)
                </>
              ) : (
                <>
                  Represents all of{" "}
                  <strong className="font-medium text-[#1a1916] dark:text-[#f5f3ee]">
                    {stateName}
                  </strong>
                </>
              )}
            </span>
          </div>
          {!isNational && (
            <button
              type="button"
              onClick={() => setShowStateMap((prev) => !prev)}
              aria-expanded={showStateMap}
              className="inline-flex items-center gap-1 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1 text-[11px] font-medium text-[#1a1916] dark:text-[#f5f3ee] transition-colors cursor-pointer"
            >
              <MapIcon
                className="h-3 w-3 text-[#0f5257] dark:text-amber-400"
                aria-hidden="true"
              />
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

  return (
    <div className="pt-4 border-t border-[#eae4d9] dark:border-[#22201c]">
      <button
        type="button"
        onClick={() => setSectionOpen((prev) => !prev)}
        aria-expanded={sectionOpen}
        className="w-full flex items-center justify-between gap-2 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapIcon
            className="h-3.5 w-3.5 text-[#0f5257] dark:text-amber-400 shrink-0"
            aria-hidden="true"
          />
          <span className="font-medium text-[#1a1916] dark:text-[#f5f3ee] truncate">
            District &amp; Area Map
          </span>
          {coverage.area_names.length > 0 && (
            <span className="hidden sm:inline text-[#6f6a60] dark:text-[#9c968b] truncate">
              · {coverage.area_names.slice(0, 3).join(", ")}
              {coverage.area_names.length > 3 ? "…" : ""}
            </span>
          )}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f5257] dark:text-amber-300 shrink-0">
          <span>{sectionOpen ? "Hide Map" : "View Map"}</span>
          {sectionOpen ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {sectionOpen && (
        <div className="mt-3 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] p-4 space-y-3">
          <DistrictBoundaryMap
            jurisdictionId={jurisdictionId}
            jurisdictionName={jurisdictionName}
          />
          {coverage.area_names.length > 0 && (
            <p className="text-xs text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
              <span className="font-medium text-[#1a1916] dark:text-[#f5f3ee]">
                Communities / Areas:
              </span>{" "}
              {coverage.area_names.join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
