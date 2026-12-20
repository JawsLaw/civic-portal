import Link from "next/link";
import {
  ArrowLeft,
  Database,
  ExternalLink,
  Lock,
  Scale,
  Server,
  ShieldCheck,
} from "lucide-react";

export const metadata = {
  title: "Privacy, Zero-Retention & Data Sources — Civic Lookup Portal",
  description:
    "How Civic Lookup Portal protects your privacy with zero user tracking, zero cookies, transient address lookups, and strictly public nonpartisan data sources.",
};

const DATA_SOURCES = [
  {
    name: "U.S. Census Bureau Geocoder, ZCTA Crosswalks & TIGERweb",
    scope:
      "Transient street-address district matching, county/ZIP geography, and inline district boundary maps",
    url: "https://geocoding.geo.census.gov/",
  },
  {
    name: "Congress.gov, U.S. Senate & UnitedStates.io Public Legislators",
    scope:
      "U.S. Senators, U.S. Representatives, committee assignments, sponsored legislation, roll-call votes, active federal bills, presidential vetoes, and enacted Public Laws",
    url: "https://www.congress.gov/",
  },
  {
    name: "Federal Election Commission (FEC)",
    scope: "Federal campaign finance totals, committee filings, and PAC contributions",
    url: "https://www.fec.gov/data/",
  },
  {
    name: "U.S. House Clerk (STOCK Act Financial Disclosures)",
    scope: "Periodic Transaction Reports (PTRs) for U.S. House members",
    url: "https://disclosures-clerk.house.gov/",
  },
  {
    name: "Federal Register (National Archives)",
    scope: "Signed Presidential Executive Orders and official proclamations",
    url: "https://www.federalregister.gov/",
  },
  {
    name: "Federal Judicial Center (FJC)",
    scope: "Active judges across all 13 U.S. Courts of Appeals (Federal Circuit Courts)",
    url: "https://www.fjc.gov/history/judges",
  },
  {
    name: "Open States",
    scope: "50-state legislators, sponsored & pending state bills, and governor veto actions",
    url: "https://openstates.org/",
  },
  {
    name: "Legistar Public Legislative Portals (Granicus)",
    scope: "Local city councilmembers, county commissioners, and recent municipal/county ordinances & resolutions",
    url: "https://www.granicus.com/solution/govmeetings/legistar/",
  },
  {
    name: "Statewide Sheriffs' Associations (California, Florida & Massachusetts)",
    scope: "County sheriffs, office addresses, phone numbers, and official agency websites",
    url: "https://www.calsheriffs.org/sheriffs",
  },
  {
    name: "Massachusetts Municipal Association, Mass.gov & PD43+ (electionstats.state.ma.us)",
    scope: "Massachusetts mayors, county sheriffs, county commissioners, and certified county sheriff election results",
    url: "https://electionstats.state.ma.us/",
  },
  {
    name: "Voting Information Project (VIP) via Google Civic Information API",
    scope: "Transient polling places, early voting sites, drop boxes, and sample ballots",
    url: "https://www.votinginfoproject.org/",
  },
  {
    name: "CourtListener (Free Law Project)",
    scope:
      "Published appellate opinions and split rulings for U.S. Supreme Court and State Supreme Court Justices",
    url: "https://www.courtlistener.com/",
  },
  {
    name: "MIT Election Data and Science Lab & State Election Boards",
    scope: "Certified historical election vote shares, margins, and turnout records",
    url: "https://electionlab.mit.edu/",
  },
  {
    name: "Wikipedia & Wikidata (CC BY-SA / CC0)",
    scope: "Neutral biographical summaries, education history, and prior public offices",
    url: "https://www.wikidata.org/",
  },
];

export default function PrivacyPage() {
  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Civic Lookup</span>
        </Link>
      </div>

      <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 sm:p-8 shadow-sm space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Zero User Data Retained or Sold</span>
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee]">
          Privacy, Architecture &amp; Public Data Sources
        </h1>
        <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
          Civic Lookup Portal is designed as a neutral, nonpartisan public
          utility. You should be able to verify who represents you without
          creating an account, accepting tracking cookies, or putting your home
          address in a database.
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-neutral-100">
            <Lock
              className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold">No Accounts, Cookies, or Trackers</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
            This site sets zero authentication, advertising, or analytics
            cookies, and loads zero third-party client analytics scripts. Only
            your optional light/dark theme and header pin preferences are saved
            locally in your browser.
          </p>
        </div>

        <div className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-neutral-100">
            <Server
              className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold">Transient Street-Address Proxy</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
            When you enter a street address for exact district matching or live
            polling places, it is sent via <code className="font-mono">POST</code>{" "}
            to our server, proxied to the U.S. Census Geocoder or the VIP Voter
            Info API without forwarding your IP or cookies, and immediately
            discarded in memory. Shareable URLs (<code className="font-mono">/?j=...</code>)
            contain only public numeric jurisdiction IDs.
          </p>
        </div>

        <div className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-neutral-100">
            <Database
              className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold">Aggregate-Only Feature Counters</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
            To understand overall site load without tracking visitors, the
            server increments simple daily integer totals (for example, how many
            ZIP lookups or vote comparisons occurred on a given day). No IP
            addresses, visitor hashes, ZIP codes, or search strings are stored.
          </p>
        </div>

        <div className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-neutral-100">
            <Scale
              className="h-4 w-4 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold">Strict Nonpartisan Neutrality</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
            Officials across all political parties and branches are displayed
            with identical card layouts, identical public-record links, and
            factual official data — with zero endorsements, partisan scores, or
            editorial ratings.
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-6 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
          Public Data Sources &amp; Methodology
        </h2>
        <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
          All public official rosters, election histories, roll-call votes,
          campaign finance records, and judicial opinions are synced on a
          recurring schedule from official government feeds and established
          nonpartisan civic datasets:
        </p>
        <ul className="divide-y divide-slate-200 dark:divide-neutral-800">
          {DATA_SOURCES.map((src) => (
            <li
              key={src.name}
              className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                  {src.name}
                </p>
                <p className="text-xs text-slate-600 dark:text-neutral-400">
                  {src.scope}
                </p>
              </div>
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5257] dark:text-amber-300 hover:underline shrink-0"
              >
                <span>Source</span>
                <span className="sr-only"> (opens in new tab)</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-600 dark:text-neutral-400 pt-2 border-t border-slate-200 dark:border-neutral-800">
          During Alpha, optional anonymous feedback submissions and scrubbed
          client crash logs (stripped of IPs, locations, and search inputs) may
          be used solely to fix bugs and data discrepancies. Always verify
          certified ballots and official legislative transcripts directly with
          your state or local election office.
        </p>
      </section>
    </div>
  );
}
