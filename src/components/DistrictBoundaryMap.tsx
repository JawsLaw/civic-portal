"use client";

import { useEffect, useState } from "react";
import { Loader2, Map as MapIcon, Maximize2, Minimize2 } from "lucide-react";

interface DistrictMapPayload {
  available: boolean;
  viewBox?: string;
  isStatewide?: boolean;
  label?: string;
  stateName?: string;
  statePath?: string;
  districtPath?: string | null;
  districtZoomPath?: string | null;
  stateContextZoomPath?: string | null;
  centroid?: { x: number; y: number } | null;
  isSmallInState?: boolean;
  areaSqMiles?: number | null;
  population?: number | null;
}

interface DistrictBoundaryMapProps {
  jurisdictionId: number;
  jurisdictionName: string;
}

export function DistrictBoundaryMap({
  jurisdictionId,
  jurisdictionName,
}: DistrictBoundaryMapProps) {
  const [data, setData] = useState<DistrictMapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/district-map?jurisdictionId=${jurisdictionId}`)
      .then((res) => (res.ok ? res.json() : { available: false }))
      .then((json: DistrictMapPayload) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData({ available: false });
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [jurisdictionId]);

  if (loading) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#121215] p-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
        <Loader2 className="h-4 w-4 animate-spin text-[#0f5257] dark:text-amber-400" aria-hidden="true" />
        <span>Loading official U.S. Census boundary map…</span>
      </div>
    );
  }

  if (!data?.available || !data.statePath || !data.viewBox) {
    return null;
  }

  const canZoom = Boolean(!data.isStatewide && data.districtZoomPath);
  const activeStatePath =
    zoomed && canZoom ? data.stateContextZoomPath : data.statePath;
  const activeDistrictPath =
    zoomed && canZoom ? data.districtZoomPath : data.districtPath;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-[#111114] overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapIcon
            className="h-3.5 w-3.5 text-[#0f5257] dark:text-amber-400 shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 truncate">
            {data.label ?? jurisdictionName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {data.areaSqMiles != null && data.areaSqMiles > 0 && (
            <span className="text-[11px] text-slate-500 dark:text-neutral-400">
              {data.areaSqMiles.toLocaleString()} sq mi
            </span>
          )}
          {canZoom && (
            <button
              type="button"
              onClick={() => setZoomed((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#18181c] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
            >
              {zoomed ? (
                <>
                  <Minimize2 className="h-3 w-3" aria-hidden="true" />
                  <span>State Context</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  <span>Zoom to Boundary</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="relative bg-slate-100/70 dark:bg-[#09090b] px-3 py-2 flex items-center justify-center">
        <svg
          viewBox={data.viewBox}
          role="img"
          aria-label={`Official Census boundary map of ${data.label ?? jurisdictionName}`}
          className="w-full max-w-md h-auto max-h-60 select-none overflow-hidden"
        >
          {/* Base State Outline */}
          {activeStatePath && (
            <path
              d={activeStatePath}
              fillRule="evenodd"
              className={
                data.isStatewide
                  ? "fill-[#0f5257]/25 dark:fill-amber-400/25 stroke-[#0f5257] dark:stroke-amber-300"
                  : "fill-slate-200/80 dark:fill-neutral-800/80 stroke-slate-400 dark:stroke-neutral-600"
              }
              strokeWidth={zoomed ? 1 : 1.2}
              strokeLinejoin="round"
            />
          )}

          {/* Highlighted Sub-State District / County / City Boundary */}
          {activeDistrictPath && (
            <path
              d={activeDistrictPath}
              fillRule="evenodd"
              className="fill-[#0f5257]/40 dark:fill-amber-400/35 stroke-[#0f5257] dark:stroke-amber-300"
              strokeWidth={zoomed ? 1.8 : 1.5}
              strokeLinejoin="round"
            />
          )}

          {/* Location pin ring for compact urban districts when viewing whole state */}
          {!zoomed && data.isSmallInState && data.centroid && (
            <g>
              <circle
                cx={data.centroid.x}
                cy={data.centroid.y}
                r={9}
                className="fill-[#0f5257]/20 dark:fill-amber-400/20 stroke-[#0f5257] dark:stroke-amber-300"
                strokeWidth={1.5}
              />
              <circle
                cx={data.centroid.x}
                cy={data.centroid.y}
                r={3.2}
                className="fill-[#0f5257] dark:fill-amber-300"
              />
            </g>
          )}
        </svg>
      </div>

      <div className="px-3.5 py-2 border-t border-slate-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
        <span>
          {data.isStatewide
            ? `Statewide boundary (${data.stateName})`
            : zoomed
              ? `Zoomed boundary inside ${data.stateName}`
              : `Highlighted within ${data.stateName}`}
        </span>
        <span>Source: U.S. Census Bureau TIGERweb</span>
      </div>
    </div>
  );
}
