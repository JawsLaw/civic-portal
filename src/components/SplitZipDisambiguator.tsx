"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type {
  AreaPresetOption,
  DisambiguationGroup,
  JurisdictionRecord,
} from "@/lib/types";
import { getPartyStyle } from "@/lib/party-styles";

interface SplitZipDisambiguatorProps {
  zip5: string;
  strippedZipPlus4?: boolean;
  sharedJurisdictions: JurisdictionRecord[];
  areaPresets: AreaPresetOption[];
  ambiguousGroups: DisambiguationGroup[];
  onResolveJurisdictions: (
    jurisdictionIds: number[],
    areaSummary: string
  ) => void;
  onTransientAddressSubmit: (
    streetAddress: string,
    scopedZip: string
  ) => Promise<void>;
  isLoadingAddress: boolean;
  addressError: string | null;
}

function getDistinctHintForOption(
  hint: string | null,
  optionName: string,
  allHintsInGroup: Array<string | null>
): string | null {
  if (!hint) return null;
  const trimmed = hint.trim();
  if (!trimmed) return null;

  // Strip the generic "(covers ... area)" suffix that Census ZCTA attached identically to every option in a ZIP
  const stripped = trimmed.replace(/\s*\(covers [^)]+\)\s*$/i, "").trim();
  const normalizedOption = optionName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const normalizedStripped = stripped.toLowerCase().replace(/[^a-z0-9]/g, "");

  // If the hint only repeats the district name + state + shared ZIP city list, it adds zero differentiation
  if (
    normalizedStripped.length === 0 ||
    normalizedOption.includes(normalizedStripped) ||
    normalizedStripped.includes(normalizedOption)
  ) {
    return null;
  }

  // Also suppress if every option in the group has the exact same hint text
  const uniqueNonEmpty = new Set(
    allHintsInGroup
      .map((h) => (h ?? "").trim().toLowerCase())
      .filter((h) => h.length > 0)
  );
  if (allHintsInGroup.length > 1 && uniqueNonEmpty.size <= 1) {
    return null;
  }

  return trimmed;
}

export function SplitZipDisambiguator({
  zip5,
  strippedZipPlus4 = false,
  sharedJurisdictions,
  areaPresets,
  ambiguousGroups,
  onResolveJurisdictions,
  onTransientAddressSubmit,
  isLoadingAddress,
  addressError,
}: SplitZipDisambiguatorProps) {
  const [transientAddress, setTransientAddress] = useState("");
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  // Only show 1-click neighborhood preset cards when they actually carry distinct plain-English area clues
  const distinctPresetClues = new Set(
    areaPresets
      .map((p) =>
        p.neighborhoodClue
          .replace(/\s*\(covers [^)]+\)\s*$/i, "")
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  );
  const hasDistinctPresets =
    areaPresets.length > 0 &&
    (areaPresets.length === 1 || distinctPresetClues.size > 1);

  const splitOfficeSummary = ambiguousGroups.map((g) => g.label).join(" and ");

  const [selectedByCategory, setSelectedByCategory] = useState<
    Record<string, number>
  >(() => {
    const initial: Record<string, number> = {};
    for (const group of ambiguousGroups) {
      if (group.options[0]) {
        initial[group.category] = group.options[0].jurisdiction_id;
      }
    }
    return initial;
  });

  const handleAddressFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = transientAddress.trim();
    if (!raw) return;
    setTransientAddress("");
    await onTransientAddressSubmit(raw, zip5);
  };

  const handleCustomApply = () => {
    const sharedIds = sharedJurisdictions.map((j) => j.id);
    const chosenIds = Object.values(selectedByCategory);
    const merged = Array.from(new Set([...sharedIds, ...chosenIds])).sort(
      (a, b) => a - b
    );
    const municipalGroup = ambiguousGroups.find((g) => g.category === "mayor");
    const chosenMunicipal = municipalGroup?.options.find(
      (o) => o.jurisdiction_id === selectedByCategory["mayor"]
    );
    const summary = chosenMunicipal
      ? `${chosenMunicipal.name} (ZIP ${zip5})`
      : `ZIP ${zip5} Selection`;
    onResolveJurisdictions(merged, summary);
  };

  return (
    <section
      aria-labelledby="split-zip-heading"
      className="relative overflow-hidden bg-white dark:bg-[#0b0b0d] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.06),transparent_55%)] border border-slate-300 dark:border-neutral-800 rounded-xl p-6 space-y-6 shadow-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-500/70 via-amber-400/30 to-transparent"
      />
      <div className="space-y-2 border-b border-slate-200 dark:border-neutral-800 pb-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          <MapPin
            className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <span>ZIP {zip5} crosses city or district lines</span>
        </div>
        <h2
          id="split-zip-heading"
          className="text-lg font-semibold text-slate-900 dark:text-neutral-100"
        >
          {hasDistinctPresets
            ? `Choose your neighborhood or area in ZIP ${zip5}`
            : `Enter your street address to match your exact districts in ZIP ${zip5}`}
        </h2>
        {strippedZipPlus4 && (
          <p className="rounded-md border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/70 dark:bg-amber-500/[0.08] px-3 py-2 text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
            ZIP+4 extensions aren&apos;t mapped in free U.S. Census district
            files—enter your street address below (never saved) to match your
            exact districts immediately.
          </p>
        )}
        <p className="text-sm text-slate-600 dark:text-neutral-400 leading-relaxed">
          {hasDistinctPresets ? (
            <>
              You do not need to know your district numbers. Pick the town or
              neighborhood description that best matches where you live, or
              match exact districts with a street address below.
            </>
          ) : (
            <>
              ZIP {zip5} spans multiple{" "}
              <strong className="font-medium text-slate-800 dark:text-neutral-200">
                {splitOfficeSummary || "district"}
              </strong>{" "}
              boundaries. The fastest, most accurate way to find your exact
              representatives is to enter your street address below — it is
              resolved in memory and never saved.
            </>
          )}
        </p>
      </div>

      {/* Plain-English Area Quick-Pick Cards (only when presets carry distinct area clues) */}
      {hasDistinctPresets && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-neutral-400">
            Option 1 — Pick your area by neighborhood & current officials
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {areaPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onResolveJurisdictions(
                    preset.jurisdictionIds,
                    `${preset.label} (ZIP ${zip5})`
                  )
                }
                className="text-left rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/60 dark:bg-[#141416]/70 hover:bg-slate-100/80 dark:hover:bg-[#1c1c1f] hover:border-slate-400 dark:hover:border-neutral-500 p-4 flex flex-col justify-between gap-3 transition-colors group min-w-0"
              >
                <div className="space-y-2 min-w-0">
                  <span className="block text-sm font-semibold leading-snug break-words text-slate-900 dark:text-neutral-100 group-hover:underline underline-offset-2">
                    {preset.label}
                  </span>
                  <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed break-words">
                    {preset.neighborhoodClue}
                  </p>
                </div>

                {preset.officialsPreview.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-200/80 dark:border-neutral-700/80 space-y-1.5 min-w-0">
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                      Includes current officeholders:
                    </span>
                    <ul className="space-y-1 text-xs leading-snug text-slate-700 dark:text-neutral-300">
                      {preset.officialsPreview.slice(0, 4).map((off, idx) => {
                        const dot = getPartyStyle(off.party).dot;
                        return (
                          <li
                            key={`${preset.id}-${idx}`}
                            className="flex items-start gap-1.5 min-w-0"
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full shrink-0 mt-1.5 ${dot}`}
                            />
                            <span className="min-w-0 break-words">
                              <span className="font-medium">
                                {off.full_name}
                              </span>{" "}
                              <span className="text-slate-500 dark:text-neutral-400">
                                — {off.role_title}
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                <span className="inline-flex items-center justify-center rounded-md bg-[#0f5257] group-hover:bg-[#0b3f43] dark:bg-amber-500 dark:group-hover:bg-amber-400 text-white dark:text-[#0c0c0b] text-xs font-semibold px-3 py-1.5 transition-colors">
                  Show officials for this area
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Inline Transient Street Address Fallback */}
      <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#141416] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <label
            htmlFor="transient-address-fallback"
            className="text-sm font-semibold leading-snug text-slate-900 dark:text-neutral-100"
          >
            {hasDistinctPresets ? "Option 2 — " : ""}Match exact districts — never saved
          </label>
          <span className="inline-flex items-start sm:items-center gap-1 text-xs leading-relaxed text-slate-600 dark:text-neutral-400">
            <ShieldCheck
              className="h-3.5 w-3.5 text-slate-500 dark:text-neutral-400 shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <span>
              Resolved in memory, discarded immediately, never placed in the URL
            </span>
          </span>
        </div>

        <form
          onSubmit={handleAddressFormSubmit}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            id="transient-address-fallback"
            type="text"
            value={transientAddress}
            onChange={(e) => setTransientAddress(e.target.value)}
            placeholder={`e.g., 380 A Ave, Lake Oswego, OR ${zip5}`}
            autoComplete="off"
            spellCheck={false}
            className="flex-1 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#000000] px-3.5 py-2 text-sm text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-slate-700 dark:focus:border-neutral-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoadingAddress || !transientAddress.trim()}
            className="rounded-md bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2 text-sm font-semibold text-white dark:text-[#0c0c0b] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {isLoadingAddress ? "Matching…" : "Match exact districts"}
          </button>
        </form>

        {zip5 === "97035" && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-neutral-400">
            <span>Dry-run sample addresses:</span>
            {[
              "380 A Ave, Lake Oswego, OR 97035",
              "11321 SW Terwilliger Blvd, Portland, OR 97035",
              "13125 SW Hall Blvd, Tigard, OR 97035",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setTransientAddress("");
                  void onTransientAddressSubmit(sample, zip5);
                }}
                className="rounded border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#0b0b0c] px-2 py-0.5 text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#1c1c1f] transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        )}

        {addressError && (
          <p
            role="alert"
            className="text-xs font-medium text-slate-800 dark:text-neutral-200 bg-white dark:bg-[#0b0b0c] border border-slate-300 dark:border-neutral-700 rounded px-3 py-2"
          >
            {addressError}
          </p>
        )}
      </div>

      {/* Optional Office-by-Office Selection for Edge Boundary Cases */}
      <div className="border-t border-slate-200 dark:border-neutral-800 pt-4">
        <button
          type="button"
          onClick={() => setShowCustomPicker((prev) => !prev)}
          aria-expanded={showCustomPicker}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Or choose each overlapping office manually (if you recognize your
            representative)
          </span>
          {showCustomPicker ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {showCustomPicker && (
          <div className="mt-4 space-y-5">
            {sharedJurisdictions.length > 0 && (
              <p className="text-xs leading-relaxed break-words text-slate-600 dark:text-neutral-400">
                Automatically included for all of ZIP {zip5}:{" "}
                <span className="font-medium text-slate-800 dark:text-neutral-200">
                  {sharedJurisdictions.map((j) => j.name).join(" · ")}
                </span>
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ambiguousGroups.map((group) => {
                const groupHints = group.options.map((o) => o.refinement_hint);
                return (
                  <fieldset
                    key={group.category}
                    className="rounded-lg border border-slate-200 dark:border-neutral-700/80 p-4 space-y-2.5"
                  >
                    <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-neutral-400">
                      {group.label}
                    </legend>
                    <div className="space-y-2">
                      {group.options.map((opt) => {
                        const checked =
                          selectedByCategory[group.category] ===
                          opt.jurisdiction_id;
                        const distinctHint = getDistinctHintForOption(
                          opt.refinement_hint,
                          opt.name,
                          groupHints
                        );
                        return (
                          <label
                            key={opt.jurisdiction_id}
                            className={`flex items-start gap-2.5 rounded-md border p-2.5 cursor-pointer transition-colors ${
                              checked
                                ? "border-slate-700 dark:border-neutral-400 bg-slate-50 dark:bg-[#141416]"
                                : "border-slate-200 dark:border-neutral-800 hover:border-slate-300 dark:hover:border-neutral-600"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`group-${group.category}`}
                              value={opt.jurisdiction_id}
                              checked={checked}
                              onChange={() =>
                                setSelectedByCategory((prev) => ({
                                  ...prev,
                                  [group.category]: opt.jurisdiction_id,
                                }))
                              }
                              className="mt-0.5 accent-slate-900 dark:accent-neutral-200"
                            />
                            <span className="text-xs space-y-1 min-w-0 flex-1 leading-snug">
                              {opt.officials.length > 0 ? (
                                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  {opt.officials.map((o) => {
                                    const pStyle = getPartyStyle(o.party);
                                    return (
                                      <span
                                        key={o.id}
                                        className="inline-flex flex-wrap items-center gap-1.5"
                                      >
                                        <span className="font-semibold break-words text-slate-900 dark:text-neutral-100">
                                          {o.full_name}
                                        </span>
                                        {o.party && (
                                          <span
                                            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${pStyle.badge}`}
                                          >
                                            <span
                                              aria-hidden="true"
                                              className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                                            />
                                            {o.party}
                                          </span>
                                        )}
                                      </span>
                                    );
                                  })}
                                </span>
                              ) : null}
                              <span
                                className={
                                  opt.officials.length > 0
                                    ? "block text-[11px] break-words text-slate-500 dark:text-neutral-400"
                                    : "block font-semibold break-words text-slate-900 dark:text-neutral-100"
                                }
                              >
                                {opt.name}
                              </span>
                              {distinctHint && (
                                <span className="block break-words leading-relaxed text-slate-600 dark:text-neutral-400">
                                  {distinctHint}
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCustomApply}
                className="rounded-md bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2 text-sm font-semibold text-white dark:text-[#0c0c0b] transition-colors"
              >
                View Selected Representatives
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
