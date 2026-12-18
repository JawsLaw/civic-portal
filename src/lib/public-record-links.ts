import type { JurisdictionLevel, PublicRecordLink } from "./types";
import { STATE_CAMPAIGN_FINANCE_PORTALS } from "./state-finance-portals";
import { STATE_EXECUTIVE_PORTALS } from "./state-executive-portals";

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

export interface OfficialExternalIds {
  bioguide?: string;
  opensecrets?: string;
  govtrack?: string;
  ballotpedia?: string;
}

interface PublicRecordLinkInput {
  fullName: string;
  level: JurisdictionLevel;
  category: string;
  stateCode: string;
  jurisdictionName: string;
  fecCandidateId?: string | null;
  externalIds?: OfficialExternalIds | null;
}

/**
 * Generates uniform, strictly nonpartisan links to official government disclosures
 * (FEC campaign finance, House/Senate STOCK Act financial & stock disclosures, Congress.gov)
 * and established independent public-record trackers across all offices and parties.
 */
export function getPublicRecordLinksForOfficial(
  input: PublicRecordLinkInput
): PublicRecordLink[] {
  const name = input.fullName.trim();
  const encodedName = encodeURIComponent(name);
  const code = input.stateCode.trim().toUpperCase();
  const stateName = STATE_NAMES[code] ?? code;
  const encodedNameAndState = encodeURIComponent(`${name} ${stateName}`);

  const links: PublicRecordLink[] = [];

  if (input.level === "federal") {
    const ballotpedia = input.externalIds?.ballotpedia?.trim() || null;

    if (input.category === "us_supreme_court") {
      links.push({
        category: "Legislative & Public Records",
        sourceType: "official",
        name: "SupremeCourt.gov — Opinions & Slip Opinions",
        description:
          "Official Supreme Court of the United States archive of slip opinions, bound U.S. Reports, and orders of the Court.",
        url: "https://www.supremecourt.gov/opinions/opinions.aspx",
      });

      links.push({
        category: "Financial & Stock Disclosures",
        sourceType: "official",
        name: "U.S. Courts — Judicial Financial Disclosure Reports",
        description:
          "Official federal judiciary database for annual financial disclosure statements and outside income reports filed by federal judges and Justices.",
        url: "https://www.uscourts.gov/rules-policies/judiciary-policies/ethics-policies/financial-disclosure-reports",
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "official",
        name: "SupremeCourt.gov — Current Members & Biographies",
        description:
          "Official biographies, appointment history, and judicial service summaries published by the Supreme Court.",
        url: "https://www.supremecourt.gov/about/biographies.aspx",
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "CourtListener — Authored Opinions & Profile",
        description:
          "Free Law Project open archive of authored Supreme Court opinions, concurrences, dissents, and judicial records.",
        url: `https://www.courtlistener.com/?q=${encodedName}&type=p`,
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "Oyez — Oral Arguments & Case Summaries",
        description:
          "Nonpartisan multimedia archive of Supreme Court oral arguments, voting alignments, and case summaries.",
        url: "https://www.oyez.org/justices",
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "Ballotpedia Official Profile",
        description:
          "Nonpartisan reference covering judicial career history, Senate confirmation votes, and notable opinions.",
        url: ballotpedia
          ? `https://ballotpedia.org/${encodeURIComponent(ballotpedia.replace(/\s+/g, "_"))}`
          : `https://ballotpedia.org/wiki/index.php?search=${encodedName}`,
      });

      return links;
    }

    if (input.category === "us_circuit_court") {
      links.push({
        category: "Legislative & Public Records",
        sourceType: "official",
        name: "Federal Judicial Center — Article III Biographical Directory",
        description:
          "Official U.S. government biographical record of appointment, Senate confirmation, prior judicial service, and education.",
        url: `https://www.fjc.gov/history/judges/search/glossary-search?search_api_fulltext=${encodedName}`,
      });

      links.push({
        category: "Financial & Stock Disclosures",
        sourceType: "official",
        name: "U.S. Courts — Judicial Financial Disclosure Reports",
        description:
          "Official federal judiciary database for annual financial disclosure statements and outside income reports filed by federal judges.",
        url: "https://www.uscourts.gov/rules-policies/judiciary-policies/ethics-policies/financial-disclosure-reports",
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "CourtListener — Federal Appellate Opinions & Judge Profile",
        description:
          "Free Law Project open archive of authored U.S. Court of Appeals opinions, dissents, concurrences, and judicial records.",
        url: `https://www.courtlistener.com/?q=${encodedName}&type=o`,
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "Ballotpedia Official Profile",
        description:
          "Nonpartisan reference covering judicial career history, Senate confirmation votes, and appellate background.",
        url: ballotpedia
          ? `https://ballotpedia.org/${encodeURIComponent(ballotpedia.replace(/\s+/g, "_"))}`
          : `https://ballotpedia.org/wiki/index.php?search=${encodedName}`,
      });

      return links;
    }

    if (
      input.category === "us_president" ||
      input.category === "us_vice_president"
    ) {
      links.push({
        category: "Campaign Finance",
        sourceType: "official",
        name: "FEC.gov Presidential Campaign Filings",
        description:
          "Primary Federal Election Commission disclosures for presidential committees, donors, PACs, and independent expenditures.",
        url: input.fecCandidateId
          ? `https://www.fec.gov/data/candidate/${encodeURIComponent(input.fecCandidateId)}/`
          : `https://www.fec.gov/data/candidates/?q=${encodedName}&office=P`,
      });

      links.push({
        category: "Financial & Stock Disclosures",
        sourceType: "official",
        name: "U.S. Office of Government Ethics (OGE) — Executive Disclosures",
        description:
          "Official federal executive-branch financial disclosure portal for annual Form 278e asset reports and periodic transaction filings.",
        url: "https://www.oge.gov/",
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "official",
        name: "Federal Register — Presidential Documents & Executive Orders",
        description:
          "Official National Archives publication of signed Executive Orders, Proclamations, and Administrative Orders.",
        url: "https://www.federalregister.gov/presidential-documents",
      });

      links.push({
        category: "Campaign Finance",
        sourceType: "independent",
        name: "OpenSecrets — Campaign Finance & Outside Spending",
        description:
          "Independent nonpartisan breakdown of top contributors, industries, PAC committees, and outside spending from FEC filings.",
        url: `https://www.opensecrets.org/search?q=${encodedName}&type=site`,
      });

      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "Ballotpedia Official Profile",
        description:
          "Nonpartisan digital encyclopedia covering election history, biography, and administration records.",
        url: ballotpedia
          ? `https://ballotpedia.org/${encodeURIComponent(ballotpedia.replace(/\s+/g, "_"))}`
          : `https://ballotpedia.org/wiki/index.php?search=${encodedName}`,
      });

      return links;
    }

    const isSenate = input.category === "us_senate";
    const officeParam = isSenate ? "S" : "H";
    const bioguide = input.externalIds?.bioguide?.trim() || null;
    const opensecrets = input.externalIds?.opensecrets?.trim() || null;
    const govtrack = input.externalIds?.govtrack?.trim() || null;

    // 1. Official FEC Campaign Finance
    const fecUrl = input.fecCandidateId
      ? `https://www.fec.gov/data/candidate/${encodeURIComponent(input.fecCandidateId)}/`
      : `https://www.fec.gov/data/candidates/?q=${encodedName}&state=${encodeURIComponent(code)}&office=${officeParam}`;

    links.push({
      category: "Campaign Finance",
      sourceType: "official",
      name: input.fecCandidateId
        ? `FEC.gov Official Filings (${input.fecCandidateId})`
        : "FEC.gov Candidate Filings Search",
      description:
        "Primary Federal Election Commission disclosures including itemized donors, PACs, committee transfers, and independent expenditures.",
      url: fecUrl,
    });

    // 2. Official Congressional Financial & Stock Disclosures (STOCK Act PTRs — chamber search portals)
    if (isSenate) {
      links.push({
        category: "Financial & Stock Disclosures",
        sourceType: "official",
        name: "U.S. Senate eFD — PTR & Financial Disclosure Search",
        description:
          "Official U.S. Senate Electronic Financial Disclosures search portal for annual asset reports and STOCK Act Periodic Transaction Reports (PTRs).",
        url: "https://efdsearch.senate.gov/search/",
      });
    } else {
      links.push({
        category: "Financial & Stock Disclosures",
        sourceType: "official",
        name: "U.S. House Clerk — PTR & Financial Disclosure Search",
        description:
          "Official Office of the Clerk search portal for annual financial disclosure statements and STOCK Act Periodic Transaction Reports (PTRs).",
        url: "https://disclosures-clerk.house.gov/FinancialDisclosure#Search",
      });
    }

    // 3. Official Congress.gov Record (direct via Bioguide ID when available)
    links.push({
      category: "Legislative & Public Records",
      sourceType: "official",
      name: "Congress.gov Member Legislation",
      description:
        "Official Library of Congress database of sponsored bills, cosponsored legislation, committee assignments, and floor remarks.",
      url: bioguide
        ? `https://www.congress.gov/member/${encodeURIComponent(bioguide)}`
        : `https://www.congress.gov/members?q=${encodeURIComponent(
            JSON.stringify({ search: name })
          )}`,
    });

    // 4. Independent Campaign Finance & PAC Trackers (OpenSecrets direct via CID + Track AIPAC directory)
    links.push({
      category: "Campaign Finance",
      sourceType: "independent",
      name: "OpenSecrets — Donors, Industries & PACs",
      description:
        "Independent nonpartisan breakdown of top contributors, industries, PAC committees, and outside spending from FEC filings.",
      url: opensecrets
        ? `https://www.opensecrets.org/members-of-congress/summary?cid=${encodeURIComponent(opensecrets)}`
        : `https://www.opensecrets.org/search?q=${encodedName}&type=site`,
    });

    links.push({
      category: "Campaign Finance",
      sourceType: "independent",
      name: "Track AIPAC — Independent Advocacy Tracker",
      description:
        "Independent advocacy database tracking career AIPAC PAC, Super PAC, and bundled pro-Israel donor totals from FEC records.",
      url: "https://www.trackaipac.com/",
    });

    // 5. Independent Congressional Stock Trade Trackers (direct via Bioguide ID when available)
    links.push({
      category: "Financial & Stock Disclosures",
      sourceType: "independent",
      name: "Capitol Trades — Disclosed Stock Transactions",
      description:
        "Independent public index of reported Congressional stock and securities trades compiled from official STOCK Act PTR filings.",
      url: bioguide
        ? `https://www.capitoltrades.com/politicians/${encodeURIComponent(bioguide)}`
        : `https://www.capitoltrades.com/politicians?search=${encodedName}`,
    });

    links.push({
      category: "Financial & Stock Disclosures",
      sourceType: "independent",
      name: "Quiver Quantitative — Congress Trading Tracker",
      description:
        "Independent public dashboard indexing disclosed U.S. House and Senate securities transactions from official STOCK Act reports.",
      url: bioguide
        ? `https://www.quiverquant.com/congresstrading/politician/${encodedName}-${encodeURIComponent(bioguide)}`
        : "https://www.quiverquant.com/congresstrading/",
    });

    // 6. Independent Legislative & Biographical Trackers (direct via GovTrack ID & Ballotpedia slug)
    links.push({
      category: "Legislative & Public Records",
      sourceType: "independent",
      name: "GovTrack.us Legislative Profile",
      description:
        "Independent tracker of federal bills, voting statistics, and congressional committee activity.",
      url: govtrack
        ? `https://www.govtrack.us/congress/members/${encodeURIComponent(govtrack)}`
        : `https://www.govtrack.us/search?q=${encodedName}`,
    });

    links.push({
      category: "Legislative & Public Records",
      sourceType: "independent",
      name: "Ballotpedia Official Profile",
      description:
        "Nonpartisan digital encyclopedia covering election history, primary ballots, biography, and campaign context.",
      url: ballotpedia
        ? `https://ballotpedia.org/${encodeURIComponent(ballotpedia.replace(/\s+/g, "_"))}`
        : `https://ballotpedia.org/wiki/index.php?search=${encodedName}`,
    });

    return links;
  }

  if (input.level === "state") {
    const statePortal = STATE_CAMPAIGN_FINANCE_PORTALS[code];
    if (statePortal) {
      links.push({
        category: "Campaign Finance",
        sourceType: "official",
        name: statePortal.agencyName,
        description: `Official ${stateName} campaign finance disclosure portal for live itemized contributions, donors, committees, and PAC filings.`,
        url: statePortal.url,
      });
    }

    const openSecretsStateQuery = new URLSearchParams({
      q: name,
      type: "site",
    }).toString();

    links.push({
      category: "Campaign Finance",
      sourceType: "independent",
      name: "OpenSecrets — State Campaign Finance Search",
      description:
        "Independent nonpartisan archive of historical state-level campaign contributions, top donors, and industries (requires browser scripts enabled).",
      url: `https://www.opensecrets.org/search?${openSecretsStateQuery}`,
    });

    if (input.category === "governor") {
      const execPortal = STATE_EXECUTIVE_PORTALS[code];
      if (execPortal) {
        links.push({
          category: "Legislative & Public Records",
          sourceType: "official",
          name: execPortal.executiveOrdersLabel,
          description: `Official ${stateName} archive of executive orders, proclamations, and emergency declarations issued by the Governor.`,
          url: execPortal.executiveOrdersUrl,
        });
      }
      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: `Open States — ${stateName} Bills & Legislation`,
        description: `Browse ${stateName} bills signed into law, vetoed legislation, and session bill histories.`,
        url: `https://openstates.org/${code.toLowerCase()}/bills/`,
      });
    }

    if (input.category === "state_senate" || input.category === "state_house") {
      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: `Open States — ${stateName} Legislature`,
        description: `Independent public directory of ${stateName} state legislators, bills, committees, and roll-call records.`,
        url: `https://openstates.org/${code.toLowerCase()}/legislators/`,
      });
    }

    if (input.category === "state_supreme_court") {
      links.push({
        category: "Legislative & Public Records",
        sourceType: "independent",
        name: "CourtListener — Judicial Opinions & Profile",
        description:
          "Free Law Project open database of authored state supreme court opinions, biographical records, and appellate filings.",
        url: `https://www.courtlistener.com/?q=${encodedName}&type=p`,
      });
    }

    links.push({
      category: "Legislative & Public Records",
      sourceType: "independent",
      name: "Ballotpedia Official Profile",
      description:
        "Nonpartisan reference covering state election history, primary races, committees, and public biographical records.",
      url: `https://ballotpedia.org/wiki/index.php?search=${encodedNameAndState}`,
    });

    return links;
  }

  // Municipal (Mayor)
  links.push({
    category: "Legislative & Public Records",
    sourceType: "independent",
    name: "Ballotpedia Municipal Profile",
    description:
      "Nonpartisan reference covering municipal elections, ballot history, and city governance context.",
    url: `https://ballotpedia.org/wiki/index.php?search=${encodeURIComponent(
      `${name} ${input.jurisdictionName}`
    )}`,
  });

  const openSecretsMunicipalQuery = new URLSearchParams({
    q: name,
    type: "site",
  }).toString();

  links.push({
    category: "Campaign Finance",
    sourceType: "independent",
    name: "OpenSecrets Public Finance Search",
    description:
      "Search independent public campaign finance records; consult your city clerk or county elections office for local municipal filings.",
    url: `https://www.opensecrets.org/search?${openSecretsMunicipalQuery}`,
  });

  return links;
}
