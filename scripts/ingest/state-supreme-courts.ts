import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  ensureJurisdiction,
  ensureUpcomingElection,
  stateOcdPrefix,
} from "./state-fips";

type CourtSelectionMethod = "elected" | "retention" | "appointed";

interface StateCourtMeta {
  courtName: string;
  wikiTitle: string;
  /** Optional transcluded page/template containing the Current Justices wikitable */
  tableTitle?: string;
  selectionMethod: CourtSelectionMethod;
  selectionLabel: string;
  defaultAppointer?: string;
  courtUrl: string;
  chiefTitle?: string;
  memberTitle?: string;
}

export const STATE_SUPREME_COURTS: Record<string, StateCourtMeta> = {
  AL: {
    courtName: "Supreme Court of Alabama",
    wikiTitle: "Supreme Court of Alabama",
    selectionMethod: "elected",
    selectionLabel: "Partisan statewide election (6-year terms)",
    courtUrl: "https://judicial.alabama.gov/Appellate/SupremeCourt",
  },
  AK: {
    courtName: "Alaska Supreme Court",
    wikiTitle: "Alaska Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by retention elections",
    defaultAppointer: "Governor of Alaska",
    courtUrl: "https://courts.alaska.gov/appellate/index.htm",
  },
  AZ: {
    courtName: "Arizona Supreme Court",
    wikiTitle: "Arizona Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by retention elections",
    defaultAppointer: "Governor of Arizona",
    courtUrl: "https://www.azcourts.gov/supreme/",
  },
  AR: {
    courtName: "Arkansas Supreme Court",
    wikiTitle: "Arkansas Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (8-year terms)",
    courtUrl: "https://www.arcourts.gov/courts/supreme-court",
  },
  CA: {
    courtName: "Supreme Court of California",
    wikiTitle: "Supreme Court of California",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment confirmed by commission, followed by 12-year retention elections",
    defaultAppointer: "Governor of California",
    courtUrl: "https://supreme.courts.ca.gov/",
  },
  CO: {
    courtName: "Colorado Supreme Court",
    wikiTitle: "Colorado Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 10-year retention elections",
    defaultAppointer: "Governor of Colorado",
    courtUrl: "https://www.coloradojudicial.gov/supreme-court",
  },
  CT: {
    courtName: "Connecticut Supreme Court",
    wikiTitle: "Connecticut Supreme Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Connecticut General Assembly (8-year terms)",
    defaultAppointer: "Governor of Connecticut",
    courtUrl: "https://www.jud.ct.gov/supremecourt/",
  },
  DE: {
    courtName: "Delaware Supreme Court",
    wikiTitle: "Delaware Supreme Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Delaware Senate (12-year terms)",
    defaultAppointer: "Governor of Delaware",
    courtUrl: "https://courts.delaware.gov/supreme/",
  },
  FL: {
    courtName: "Florida Supreme Court",
    wikiTitle: "Florida Supreme Court",
    tableTitle: "Template:Florida Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 6-year retention elections",
    defaultAppointer: "Governor of Florida",
    courtUrl: "https://supremecourt.flcourts.gov/",
  },
  GA: {
    courtName: "Supreme Court of Georgia",
    wikiTitle: "Supreme Court of Georgia (U.S. state)",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (6-year terms)",
    courtUrl: "https://www.gasupreme.us/",
  },
  HI: {
    courtName: "Supreme Court of Hawaii",
    wikiTitle: "Supreme Court of Hawaii",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Hawaii Senate, with commission reappointment (10-year terms)",
    defaultAppointer: "Governor of Hawaii",
    courtUrl: "https://www.courts.state.hi.us/courts/supreme/hawaii_supreme_court",
  },
  ID: {
    courtName: "Idaho Supreme Court",
    wikiTitle: "Idaho Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (6-year terms)",
    courtUrl: "https://isc.idaho.gov/",
  },
  IL: {
    courtName: "Supreme Court of Illinois",
    wikiTitle: "Supreme Court of Illinois",
    selectionMethod: "elected",
    selectionLabel: "Partisan district election (10-year terms), followed by nonpartisan retention elections",
    courtUrl: "https://www.illinoiscourts.gov/courts/supreme-court/",
  },
  IN: {
    courtName: "Indiana Supreme Court",
    wikiTitle: "Indiana Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 10-year retention elections",
    defaultAppointer: "Governor of Indiana",
    courtUrl: "https://www.in.gov/courts/supreme/",
  },
  IA: {
    courtName: "Iowa Supreme Court",
    wikiTitle: "Iowa Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 8-year retention elections",
    defaultAppointer: "Governor of Iowa",
    courtUrl: "https://www.iowacourts.gov/iowa-courts/supreme-court/",
  },
  KS: {
    courtName: "Kansas Supreme Court",
    wikiTitle: "Kansas Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 6-year retention elections",
    defaultAppointer: "Governor of Kansas",
    courtUrl: "https://kscourts.gov/About-the-Courts/Supreme-Court",
  },
  KY: {
    courtName: "Kentucky Supreme Court",
    wikiTitle: "Kentucky Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan district election (8-year terms)",
    courtUrl: "https://www.kycourts.gov/Courts/Supreme-Court/Pages/default.aspx",
  },
  LA: {
    courtName: "Louisiana Supreme Court",
    wikiTitle: "Louisiana Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Partisan district election (10-year terms)",
    courtUrl: "https://www.lasc.org/",
  },
  ME: {
    courtName: "Maine Supreme Judicial Court",
    wikiTitle: "Maine Supreme Judicial Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Maine Senate (7-year terms)",
    defaultAppointer: "Governor of Maine",
    courtUrl: "https://www.courts.maine.gov/courts/sjc/index.html",
  },
  MD: {
    courtName: "Supreme Court of Maryland",
    wikiTitle: "Supreme Court of Maryland",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment confirmed by the Maryland Senate, followed by 10-year retention elections",
    defaultAppointer: "Governor of Maryland",
    courtUrl: "https://mdcourts.gov/coappeals",
  },
  MA: {
    courtName: "Massachusetts Supreme Judicial Court",
    wikiTitle: "Massachusetts Supreme Judicial Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Governor's Council (mandatory retirement at age 70)",
    defaultAppointer: "Governor of Massachusetts",
    courtUrl: "https://www.mass.gov/orgs/supreme-judicial-court",
  },
  MI: {
    courtName: "Michigan Supreme Court",
    wikiTitle: "Michigan Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Party-nominated, nonpartisan statewide ballot election (8-year terms)",
    courtUrl: "https://www.courts.michigan.gov/courts/supreme-court/",
  },
  MN: {
    courtName: "Minnesota Supreme Court",
    wikiTitle: "Minnesota Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (6-year terms)",
    courtUrl: "https://www.mncourts.gov/SupremeCourt.aspx",
  },
  MS: {
    courtName: "Supreme Court of Mississippi",
    wikiTitle: "Supreme Court of Mississippi",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan district election (8-year terms)",
    courtUrl: "https://courts.ms.gov/appellatecourts/sc/sc.php",
  },
  MO: {
    courtName: "Supreme Court of Missouri",
    wikiTitle: "Supreme Court of Missouri",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment under the Missouri Plan, followed by 12-year retention elections",
    defaultAppointer: "Governor of Missouri",
    courtUrl: "https://www.courts.mo.gov/page.jsp?id=27",
  },
  MT: {
    courtName: "Montana Supreme Court",
    wikiTitle: "Montana Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (8-year terms)",
    courtUrl: "https://courts.mt.gov/Courts/Supreme",
  },
  NE: {
    courtName: "Nebraska Supreme Court",
    wikiTitle: "Nebraska Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 6-year retention elections",
    defaultAppointer: "Governor of Nebraska",
    courtUrl: "https://supremecourt.nebraska.gov/",
  },
  NV: {
    courtName: "Supreme Court of Nevada",
    wikiTitle: "Supreme Court of Nevada",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (6-year terms)",
    courtUrl: "https://nvcourts.gov/supreme/",
  },
  NH: {
    courtName: "New Hampshire Supreme Court",
    wikiTitle: "New Hampshire Supreme Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Executive Council (mandatory retirement at age 70)",
    defaultAppointer: "Governor of New Hampshire",
    courtUrl: "https://www.courts.nh.gov/our-courts/supreme-court",
  },
  NJ: {
    courtName: "Supreme Court of New Jersey",
    wikiTitle: "Supreme Court of New Jersey",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the New Jersey Senate (7-year initial term, tenure to age 70 upon reappointment)",
    defaultAppointer: "Governor of New Jersey",
    courtUrl: "https://www.njcourts.gov/courts/supreme",
  },
  NM: {
    courtName: "New Mexico Supreme Court",
    wikiTitle: "New Mexico Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Gubernatorial appointment or partisan election, followed by 8-year retention elections",
    courtUrl: "https://supremecourt.nmcourts.gov/",
  },
  NY: {
    courtName: "New York Court of Appeals",
    wikiTitle: "New York Court of Appeals",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment from nominating commission confirmed by the New York Senate (14-year terms)",
    defaultAppointer: "Governor of New York",
    courtUrl: "https://www.nycourts.gov/ctapps/",
    chiefTitle: "Chief Judge",
    memberTitle: "Associate Judge",
  },
  NC: {
    courtName: "North Carolina Supreme Court",
    wikiTitle: "North Carolina Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Partisan statewide election (8-year terms)",
    courtUrl: "https://www.nccourts.gov/courts/supreme-court",
  },
  ND: {
    courtName: "North Dakota Supreme Court",
    wikiTitle: "North Dakota Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (10-year terms)",
    courtUrl: "https://www.ndcourts.gov/supreme-court",
  },
  OH: {
    courtName: "Supreme Court of Ohio",
    wikiTitle: "Supreme Court of Ohio",
    selectionMethod: "elected",
    selectionLabel: "Partisan statewide election (6-year terms)",
    courtUrl: "https://www.supremecourt.ohio.gov/",
  },
  OK: {
    courtName: "Oklahoma Supreme Court",
    wikiTitle: "Oklahoma Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 6-year retention elections",
    defaultAppointer: "Governor of Oklahoma",
    courtUrl: "https://www.oscn.net/oscn/schome/",
  },
  OR: {
    courtName: "Oregon Supreme Court",
    wikiTitle: "Oregon Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (6-year terms)",
    courtUrl: "https://www.courts.oregon.gov/courts/appellate/supreme/",
  },
  PA: {
    courtName: "Supreme Court of Pennsylvania",
    wikiTitle: "Supreme Court of Pennsylvania",
    selectionMethod: "elected",
    selectionLabel: "Partisan statewide election (10-year terms), followed by nonpartisan retention elections",
    courtUrl: "https://www.pacourts.us/courts/supreme-court/",
  },
  RI: {
    courtName: "Rhode Island Supreme Court",
    wikiTitle: "Rhode Island Supreme Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment from nominating commission confirmed by the General Assembly (life tenure)",
    defaultAppointer: "Governor of Rhode Island",
    courtUrl: "https://www.courts.ri.gov/Courts/SupremeCourt/",
  },
  SC: {
    courtName: "South Carolina Supreme Court",
    wikiTitle: "South Carolina Supreme Court",
    selectionMethod: "appointed",
    selectionLabel: "Elected by the South Carolina General Assembly (10-year terms)",
    defaultAppointer: "South Carolina General Assembly",
    courtUrl: "https://www.sccourts.org/supreme/",
  },
  SD: {
    courtName: "South Dakota Supreme Court",
    wikiTitle: "South Dakota Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 8-year retention elections",
    defaultAppointer: "Governor of South Dakota",
    courtUrl: "https://ujs.sd.gov/Supreme_Court/",
  },
  TN: {
    courtName: "Tennessee Supreme Court",
    wikiTitle: "Tennessee Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment confirmed by the General Assembly, followed by 8-year retention elections",
    defaultAppointer: "Governor of Tennessee",
    courtUrl: "https://www.tncourts.gov/courts/supreme-court",
  },
  TX: {
    courtName: "Supreme Court of Texas",
    wikiTitle: "Supreme Court of Texas",
    selectionMethod: "elected",
    selectionLabel: "Partisan statewide election (6-year terms)",
    courtUrl: "https://www.txcourts.gov/supreme/",
  },
  UT: {
    courtName: "Utah Supreme Court",
    wikiTitle: "Utah Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment confirmed by the Utah Senate, followed by 10-year retention elections",
    defaultAppointer: "Governor of Utah",
    courtUrl: "https://www.utcourts.gov/en/about/courts/sup.html",
  },
  VT: {
    courtName: "Vermont Supreme Court",
    wikiTitle: "Vermont Supreme Court",
    selectionMethod: "appointed",
    selectionLabel: "Gubernatorial appointment confirmed by the Vermont Senate, retained by the General Assembly (6-year terms)",
    defaultAppointer: "Governor of Vermont",
    courtUrl: "https://www.vermontjudiciary.org/supreme-court",
  },
  VA: {
    courtName: "Supreme Court of Virginia",
    wikiTitle: "Supreme Court of Virginia",
    tableTitle: "List of justices of the Supreme Court of Virginia",
    selectionMethod: "appointed",
    selectionLabel: "Elected by the Virginia General Assembly (12-year terms)",
    defaultAppointer: "Virginia General Assembly",
    courtUrl: "https://www.vacourts.gov/courts/scv/home",
  },
  WA: {
    courtName: "Washington Supreme Court",
    wikiTitle: "Washington Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (6-year terms)",
    courtUrl: "https://www.courts.wa.gov/appellate_trial_courts/SupremeCourt/",
  },
  WV: {
    courtName: "Supreme Court of Appeals of West Virginia",
    wikiTitle: "Supreme Court of Appeals of West Virginia",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (12-year terms)",
    courtUrl: "https://www.courtswv.gov/appellate-courts/supreme-court-of-appeals",
  },
  WI: {
    courtName: "Wisconsin Supreme Court",
    wikiTitle: "Wisconsin Supreme Court",
    selectionMethod: "elected",
    selectionLabel: "Nonpartisan statewide election (10-year terms)",
    courtUrl: "https://www.wicourts.gov/courts/supreme/",
  },
  WY: {
    courtName: "Wyoming Supreme Court",
    wikiTitle: "Wyoming Supreme Court",
    selectionMethod: "retention",
    selectionLabel: "Gubernatorial appointment from nominating commission, followed by 8-year retention elections",
    defaultAppointer: "Governor of Wyoming",
    courtUrl: "https://www.courts.state.wy.us/supreme-court/",
  },
};

const MONTH_MAP: Record<string, number> = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function stripTemplatesAndMarkup(raw: string): string {
  let s = raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  // Iteratively clean nested simple templates like {{efn|...}}, {{dts|...}}, {{sortname|...}}
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\{\{(?:efn|note|sfn|cite [a-z]+)[^}]*\}\}/gi, "")
      .replace(/\{\{sortname\|([^|}]+)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1 $2")
      .replace(/\{\{sort\|[^|}]+\|([^}]+)\}\}/gi, "$1")
      .replace(/\{\{(?:nowrap|small|abbr)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1")
      .replace(/\{\{party shading\/[^}]*\}\}/gi, "")
      .replace(/\{\{dts\|[^}]*\}\}/gi, "")
      .replace(/\{\{birth[^}]*\}\}/gi, "")
      .replace(/\{\{n\/a(?:\|[^}]*)?\}\}/gi, "");
  }

  return s
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;|&mdash;/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

function parseExactBirthDate(raw: string): string | null {
  // {{birth date and age|YYYY|M|D...}} or {{birth date|YYYY|M|D...}}
  const tmpl = raw.match(
    /\{\{birth date(?:\s+and\s+age)?\s*\|(?:df=\w+\||mf=\w+\|)?(\d{4})\|(\d{1,2})\|(\d{1,2})/i
  );
  if (tmpl) {
    const y = Number.parseInt(tmpl[1], 10);
    const m = Number.parseInt(tmpl[2], 10);
    const d = Number.parseInt(tmpl[3], 10);
    if (y >= 1920 && y <= 2005 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }
  const md = raw.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\b/i
  );
  if (md) {
    const m = MONTH_MAP[md[1].toLowerCase()];
    const d = Number.parseInt(md[2], 10);
    const y = Number.parseInt(md[3], 10);
    if (m && y >= 1920 && y <= 2005 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }
  return null;
}

function parseDateCell(raw: string, isTermEnd = false): string | null {
  // 1. {{dts|YYYY|M|D}} or {{dts|YYYY|Month|D}}
  const dtsNum = raw.match(/\{\{dts\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (dtsNum) {
    return `${dtsNum[1]}-${pad2(Number(dtsNum[2]))}-${pad2(Number(dtsNum[3]))}`;
  }
  const dtsText = raw.match(
    /\{\{dts\|(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2}),?\s*(\d{4})/i
  );
  if (dtsText) {
    const m = MONTH_MAP[dtsText[1].toLowerCase()];
    if (m) return `${dtsText[3]}-${pad2(m)}-${pad2(Number(dtsText[2]))}`;
  }
  const dtsIso = raw.match(/\{\{dts\|(\d{4}-\d{2}-\d{2})/i);
  if (dtsIso) return dtsIso[1];

  const cleaned = stripTemplatesAndMarkup(raw);
  const iso = cleaned.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const md = cleaned.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2}),?\s*(\d{4})\b/i
  );
  if (md) {
    const m = MONTH_MAP[md[1].toLowerCase()];
    if (m) return `${md[3]}-${pad2(m)}-${pad2(Number(md[2]))}`;
  }

  const yr = cleaned.match(/\b(19[7-9]\d|20[0-4]\d)\b/);
  if (yr) {
    const y = Number.parseInt(yr[1], 10);
    return isTermEnd ? `${y}-12-31` : `${y}-01-01`;
  }
  return null;
}

function parsePartyCell(raw: string): string | null {
  const lower = raw.toLowerCase();
  if (lower.includes("democratic") || /\(d\)/i.test(raw)) return "Democratic";
  if (lower.includes("republican") || /\(r\)/i.test(raw)) return "Republican";
  if (lower.includes("nonpartisan")) return "Nonpartisan";
  if (lower.includes("independent")) return "Independent";
  return null;
}

function parseAppointerCell(raw: string): string | null {
  const cleaned = stripTemplatesAndMarkup(raw)
    .replace(/\s*\([DRI]\)\s*$/i, "")
    .replace(/^[-–—\s]+$/, "")
    .trim();
  if (!cleaned || cleaned.length < 3 || /^none$|^n\/a$|^elected$/i.test(cleaned)) {
    return null;
  }
  if (/legislature|assembly|elected|voters|court|commission/i.test(cleaned)) {
    return cleaned;
  }
  return `Governor ${cleaned}`;
}

function extractCurrentJusticesTable(
  wikitext: string
): { headers: string[]; rows: string[][] } | null {
  // Strip HTML comments BEFORE splitting tables/rows so commented-out future rows are ignored
  const cleanedWikitext = wikitext.replace(/<!--[\s\S]*?-->/g, "");

  // Ordered search regions: most specific current-composition heading first, then whole page
  const sectionPatterns = [
    /={2,4}\s*Current\s+(?:justices|judges|members|composition)\s*={2,4}([\s\S]*?)(?:\n={2,3}\s*[^=]|$)/i,
    /={2,3}\s*Members\s*={2,3}([\s\S]*?)(?:\n==[^=]|$)/i,
    /={2,3}\s*(?:Justices|Judges|Membership|Composition)\s*={2,3}([\s\S]*?)(?:\n==[^=]|$)/i,
  ];

  const regions: string[] = [];
  for (const pat of sectionPatterns) {
    const m = cleanedWikitext.match(pat);
    if (m?.[1]) regions.push(m[1]);
  }
  regions.push(cleanedWikitext);

  for (const region of regions) {
    const tables = [...region.matchAll(/\{\|[^\n]*wikitable[\s\S]*?\|\}/gi)];
    for (const m of tables) {
      const tbl = m[0];
      const rowBlocks = tbl.split(/\n\|-[^\n]*/);
      let headers: string[] = [];
      const dataRows: string[][] = [];
      // Track active rowspans per column index: remaining rows & carried cell value
      const activeRowspans = new Map<number, { remaining: number; value: string }>();

      for (const block of rowBlocks) {
        const lines = block
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const headerCells: string[] = [];
        const rawDataCells: Array<{ value: string; rowspan: number }> = [];

        for (const line of lines) {
          if (
            line.startsWith("{|") ||
            line.startsWith("|+") ||
            line.startsWith("|}")
          ) {
            continue;
          }
          if (line.startsWith("!")) {
            const parts = line.slice(1).split("!!");
            for (const p of parts) {
              const attrCleaned = p.replace(
                /^\s*(?:scope|style|class|align|width|rowspan|colspan)[^|]*\|/i,
                ""
              );
              headerCells.push(
                stripTemplatesAndMarkup(attrCleaned).toLowerCase()
              );
            }
          } else if (line.startsWith("|")) {
            const parts = line.slice(1).split("||");
            for (const p of parts) {
              let cell = p.trim();
              let rowspan = 1;
              if (
                /^(?:style|align|class|scope|rowspan|colspan|data-sort-value)/i.test(
                  cell
                ) ||
                /^\{\{party shading/i.test(cell)
              ) {
                const pipeIdx = cell.indexOf("|");
                if (pipeIdx >= 0) {
                  const prefix = cell.slice(0, pipeIdx);
                  const rsMatch = prefix.match(/rowspan\s*=\s*"?(\d+)"?/i);
                  if (rsMatch) {
                    rowspan = Math.max(1, Number.parseInt(rsMatch[1], 10));
                  }
                  const rest = cell.slice(pipeIdx + 1).trim();
                  cell = /party shading/i.test(prefix)
                    ? `${prefix} ${rest}`
                    : rest;
                }
              }
              rawDataCells.push({ value: cell, rowspan });
            }
          }
        }

        if (headerCells.length >= 2 && headers.length === 0) {
          headers = headerCells;
        } else if (rawDataCells.length >= 2 && headers.length > 0) {
          const expanded: string[] = [];
          let col = 0;
          let rawIdx = 0;
          const maxCols = Math.max(headers.length, rawDataCells.length + activeRowspans.size);

          while (col < maxCols && (rawIdx < rawDataCells.length || activeRowspans.has(col))) {
            const carried = activeRowspans.get(col);
            if (carried) {
              expanded.push(carried.value);
              if (carried.remaining <= 1) {
                activeRowspans.delete(col);
              } else {
                carried.remaining -= 1;
              }
              col++;
            } else if (rawIdx < rawDataCells.length) {
              const item = rawDataCells[rawIdx++];
              expanded.push(item.value);
              if (item.rowspan > 1) {
                activeRowspans.set(col, {
                  remaining: item.rowspan - 1,
                  value: item.value,
                });
              }
              col++;
            } else {
              break;
            }
          }

          dataRows.push(expanded);
        }
      }

      const hasNameCol = headers.some((h) => /^name$|justice|judge/i.test(h));
      const hasTermCol = headers.some((h) =>
        /start|born|term|appointer|appointed|took office|assumed/i.test(h)
      );
      const isVacancyTable = headers.some(
        (h) => /vacator|successor|reason|end/i.test(h) && !/term ends/i.test(h)
      );
      if (hasNameCol && hasTermCol && !isVacancyTable && dataRows.length >= 3) {
        return { headers, rows: dataRows };
      }
    }
  }
  return null;
}

interface ParsedJustice {
  stateCode: string;
  fullName: string;
  isChief: boolean;
  birthDate: string | null;
  termStart: string | null;
  termEnd: string | null;
  party: string | null;
  appointedBy: string | null;
}

function parseJusticesFromTable(
  stateCode: string,
  meta: StateCourtMeta,
  parsed: { headers: string[]; rows: string[][] }
): ParsedJustice[] {
  const { headers, rows } = parsed;

  const findCol = (re: RegExp) => headers.findIndex((h) => re.test(h));
  const nameIdx = findCol(/^name$|justice|judge/i);
  const seatIdx = findCol(/seat|position|place|title|district|division/i);
  const bornIdx = findCol(/born/i);
  const startIdx = findCol(/start|took office|assumed|since|term began/i);
  const chiefIdx = findCol(/chief/i);
  const termEndIdx = findCol(/term ends|next election|expires|retention/i);
  const partyIdx = findCol(/party|affiliation/i);
  const appointerIdx = findCol(/appointer|appointed by/i);

  if (nameIdx < 0) return [];

  const todayIso = new Date().toISOString().slice(0, 10);
  const justices: ParsedJustice[] = [];
  const seenNames = new Set<string>();

  for (const row of rows) {
    const rawName = row[nameIdx] ?? "";
    const cleanedRawName = stripTemplatesAndMarkup(rawName);
    if (
      !cleanedRawName ||
      cleanedRawName.length < 4 ||
      /vacant|tbd|to be determined|seat|total|average/i.test(cleanedRawName)
    ) {
      continue;
    }

    const rawSeat = seatIdx >= 0 ? stripTemplatesAndMarkup(row[seatIdx] ?? "") : "";
    const rawChief = chiefIdx >= 0 ? stripTemplatesAndMarkup(row[chiefIdx] ?? "") : "";

    const isChief =
      /(?<!associate\s+)(?<!vice\s+)(?<!deputy\s+)\bchief\s+(?:justice|judge)\b/i.test(
        cleanedRawName
      ) ||
      (/\bchief\b/i.test(rawSeat) &&
        !/\b(?:vice|associate|deputy)\b/i.test(rawSeat)) ||
      /\bpresent\b|\bincumbent\b/i.test(rawChief);

    const fullName = cleanedRawName
      .replace(/,?\s*(?:acting\s+)?(?:vice\s+|associate\s+|deputy\s+|senior\s+)?chief\s+(?:justice|judge).*$/i, "")
      .replace(/,?\s*(?:acting\s+)?(?:associate\s+|senior\s+|presiding\s+)?(?:justice|judge).*$/i, "")
      .replace(/,?\s*\bacting\b.*$/i, "")
      .replace(/\s*\([^)]*(?:chief|justice|judge|acting|retiring|elect)[^)]*\)\s*/gi, " ")
      .replace(/\s*,\s*$/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!fullName || fullName.length < 4 || !fullName.includes(" ")) continue;
    const normKey = fullName.toLowerCase();
    if (seenNames.has(normKey)) continue;

    const termStart = startIdx >= 0 ? parseDateCell(row[startIdx] ?? "", false) : null;
    // Skip clearly future/unseated successors unless within normal transition window
    if (termStart && termStart > todayIso) continue;

    const termEnd = termEndIdx >= 0 ? parseDateCell(row[termEndIdx] ?? "", true) : null;
    const birthDate = bornIdx >= 0 ? parseExactBirthDate(row[bornIdx] ?? "") : null;

    // Only assign party if the table explicitly has a Party column (partisan courts)
    const party = partyIdx >= 0 ? parsePartyCell(row[partyIdx] ?? "") : null;

    const parsedAppointer =
      appointerIdx >= 0 ? parseAppointerCell(row[appointerIdx] ?? "") : null;
    const appointedBy =
      parsedAppointer ??
      (meta.selectionMethod !== "elected" ? meta.defaultAppointer ?? null : null);

    seenNames.add(normKey);
    justices.push({
      stateCode,
      fullName,
      isChief,
      birthDate,
      termStart,
      termEnd,
      party,
      appointedBy,
    });
  }

  // Put Chief Justice first
  justices.sort((a, b) => {
    if (a.isChief !== b.isChief) return a.isChief ? -1 : 1;
    return (a.termStart ?? "9999").localeCompare(b.termStart ?? "9999");
  });

  return justices;
}

function novemberElectionDate(year: number): string {
  const nov1 = new Date(Date.UTC(year, 10, 1));
  const dow = nov1.getUTCDay();
  const firstMonday = dow <= 1 ? 1 + (1 - dow) : 1 + (8 - dow);
  const electionDay = firstMonday + 1;
  return `${year}-11-${String(electionDay).padStart(2, "0")}`;
}

function deriveJudicialNextElection(
  stateCode: string,
  termEnd: string | null
): string | null {
  if (!termEnd || !/^\d{4}-\d{2}-\d{2}$/.test(termEnd)) return null;
  const endYear = Number.parseInt(termEnd.slice(0, 4), 10);
  const endMonth = Number.parseInt(termEnd.slice(5, 7), 10);

  // Wisconsin holds Spring (April) nonpartisan Supreme Court elections
  if (stateCode === "WI") {
    const year = endMonth <= 8 ? endYear : endYear;
    if (year >= 2027 && year <= 2038) {
      // First Tuesday in April
      const apr1 = new Date(Date.UTC(year, 3, 1));
      const dow = apr1.getUTCDay();
      const firstTue = dow <= 2 ? 1 + (2 - dow) : 1 + (9 - dow);
      return `${year}-04-${pad2(firstTue)}`;
    }
    return null;
  }

  // Terms ending Jan–Mar are decided in November of the preceding year;
  // terms ending Dec (or year-only YYYY-12-31) are decided in November of that year (or prior even year if odd)
  let electionYear = endMonth <= 3 ? endYear - 1 : endYear;
  if (
    termEnd.endsWith("-12-31") &&
    electionYear % 2 === 1 &&
    !["PA", "LA"].includes(stateCode)
  ) {
    electionYear -= 1;
  }
  if (electionYear >= 2027 && electionYear <= 2038) {
    return novemberElectionDate(electionYear);
  }
  return null;
}

export async function fetchAllStateSupremeCourts(): Promise<{
  byState: Map<string, ParsedJustice[]>;
  missingStates: string[];
}> {
  const entries = Object.entries(STATE_SUPREME_COURTS);
  const titleSet = new Set<string>();
  for (const [, meta] of entries) {
    titleSet.add(meta.tableTitle ?? meta.wikiTitle);
  }
  const allTitles = Array.from(titleSet);
  const wikitextByTitle = new Map<string, string>();
  const redirectMap = new Map<string, string>();

  for (let i = 0; i < allTitles.length; i += 25) {
    const batch = allTitles.slice(i, i + 25);
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${encodeURIComponent(
      batch.join("|")
    )}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic lookup)",
      },
    });
    if (!res.ok) {
      throw new Error(`Wikipedia API failed: HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      query?: {
        redirects?: Array<{ from: string; to: string }>;
        pages?: Record<
          string,
          {
            title: string;
            missing?: string;
            revisions?: Array<{ slots?: { main?: { "*": string } } }>;
          }
        >;
      };
    };

    for (const r of json.query?.redirects ?? []) {
      redirectMap.set(r.from, r.to);
    }
    for (const p of Object.values(json.query?.pages ?? {})) {
      const text = p.revisions?.[0]?.slots?.main?.["*"];
      if (!p.missing && text) {
        wikitextByTitle.set(p.title, text);
      }
    }
  }

  const byState = new Map<string, ParsedJustice[]>();
  const missingStates: string[] = [];

  for (const [stateCode, meta] of entries) {
    const requested = meta.tableTitle ?? meta.wikiTitle;
    const resolved = redirectMap.get(requested) ?? requested;
    const text = wikitextByTitle.get(resolved);
    if (!text) {
      missingStates.push(`${stateCode} (page missing: ${requested})`);
      continue;
    }
    const table = extractCurrentJusticesTable(text);
    if (!table) {
      missingStates.push(`${stateCode} (table missing: ${resolved})`);
      continue;
    }
    const justices = parseJusticesFromTable(stateCode, meta, table);
    if (justices.length === 0) {
      missingStates.push(`${stateCode} (0 rows parsed: ${resolved})`);
      continue;
    }
    byState.set(stateCode, justices);
  }

  return { byState, missingStates };
}

export async function ingestStateSupremeCourts(
  client: Client
): Promise<{
  statesSynced: number;
  justicesSynced: number;
  zipMappingsAdded: number;
  missingStates: string[];
}> {
  console.log("Fetching 50-state Supreme Court rosters via Wikipedia MediaWiki API...");
  const { byState, missingStates } = await fetchAllStateSupremeCourts();

  let statesSynced = 0;
  let justicesSynced = 0;

  for (const [stateCode, justices] of byState.entries()) {
    const meta = STATE_SUPREME_COURTS[stateCode];
    const stMeta = STATE_BY_ABBR.get(stateCode);
    if (!meta || !stMeta) continue;

    const jurisdictionId = await ensureJurisdiction(client, {
      level: "state",
      category: "state_supreme_court",
      stateCode,
      name: meta.courtName,
      externalOcdId: stateOcdPrefix(stateCode),
    });

    const chiefTitle = meta.chiefTitle ?? "Chief Justice";
    const memberTitle = meta.memberTitle ?? "Justice";

    const activeNamesLower: string[] = [];

    for (const j of justices) {
      activeNamesLower.push(j.fullName.toLowerCase());
      const roleTitle = `${j.isChief ? chiefTitle : memberTitle}, ${meta.courtName}`;
      const governanceNote = `${meta.courtName} is ${stMeta.name}'s highest appellate court. Selection method: ${meta.selectionLabel}.${
        j.appointedBy ? ` Initially appointed by ${j.appointedBy}.` : ""
      } Justices issue judicial opinions rather than legislative roll-call votes.`;

      const existing = await client.query<{ id: number }>(
        `SELECT id FROM officials
         WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2)
         LIMIT 1`,
        [jurisdictionId, j.fullName]
      );

      let officialId: number;
      if (existing.rows[0]) {
        officialId = Number(existing.rows[0].id);
        await client.query(
          `UPDATE officials
           SET role_title = $1,
               party = COALESCE($2, party),
               term_start = COALESCE($3, term_start),
               term_end = COALESCE($4, term_end),
               website_url = COALESCE($5, website_url),
               governance_note = $6,
               selection_method = $7,
               appointed_by = $8,
               birth_date = COALESCE($9, birth_date),
               last_synced_at = NOW()
           WHERE id = $10`,
          [
            roleTitle,
            j.party,
            j.termStart,
            j.termEnd,
            meta.courtUrl,
            governanceNote,
            meta.selectionMethod,
            j.appointedBy,
            j.birthDate,
            officialId,
          ]
        );
      } else {
        const ins = await client.query<{ id: number }>(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, party, term_start, term_end,
             website_url, governance_note, selection_method, appointed_by,
             birth_date, last_synced_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
           RETURNING id`,
          [
            jurisdictionId,
            j.fullName,
            roleTitle,
            j.party,
            j.termStart,
            j.termEnd,
            meta.courtUrl,
            governanceNote,
            meta.selectionMethod,
            j.appointedBy,
            j.birthDate,
          ]
        );
        officialId = Number(ins.rows[0].id);
      }

      if (meta.selectionMethod !== "appointed") {
        const nextDate = deriveJudicialNextElection(stateCode, j.termEnd);
        if (nextDate) {
          await ensureUpcomingElection(client, {
            jurisdictionId,
            officialId,
            electionDate: nextDate,
            electionType: "general",
            status: "projected",
          });
        }
      }

      justicesSynced++;
    }

    statesSynced++;
  }

  // Clone every ZIP mapping from each state's governor jurisdiction onto the new state_supreme_court jurisdiction
  const zipRes = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, court_j.id, FALSE, NULL
     FROM zip_jurisdiction_map z
     JOIN jurisdictions gov_j
       ON gov_j.id = z.jurisdiction_id
      AND gov_j.category = 'governor'
     JOIN jurisdictions court_j
       ON TRIM(court_j.state_code) = TRIM(gov_j.state_code)
      AND court_j.category = 'state_supreme_court'
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5
         AND existing.jurisdiction_id = court_j.id
     )`
  );

  const zipMappingsAdded = zipRes.rowCount ?? 0;
  console.log(
    `✓ Synced State Supreme Courts: ${statesSynced}/50 states, ${justicesSynced} sitting justices (${zipMappingsAdded} ZIP mappings added).`
  );
  if (missingStates.length > 0) {
    console.warn("Missing states:", missingStates);
  }

  return { statesSynced, justicesSynced, zipMappingsAdded, missingStates };
}
