export interface CompletedUpdateItem {
  id: string;
  date: string;
  category: "Feature" | "Data Fix" | "UX / Mobile";
  title: string;
  summary: string;
}

export interface DeferredUpdateItem {
  id: string;
  date: string;
  title: string;
  summary: string;
  inPlace: string;
}

export const COMPLETED_UPDATES: CompletedUpdateItem[] = [
  {
    id: "bill-subjects-crs-summaries-and-wider-votes",
    date: "Dec 28, 2026",
    category: "Feature",
    title: "Bill Topic Keywords, Official CRS Summaries & Expanded 119th Congress Votes",
    summary:
      "Expanded 119th Congress recorded roll-call votes to include concurrent and simple resolutions (including H.Con.Res. 58), added official Library of Congress policy areas, clickable legislative subject keyword chips, and CRS plain-English bill summaries (incrementally synced via Congress.gov) across /votes search and bill detail pages, plus a direct Congress.gov search fallback for unvoted or older bills.",
  },
  {
    id: "profile-screenshot-identity-bar",
    date: "Dec 22, 2026",
    category: "UX / Mobile",
    title: "Shareable Screenshot Attribution on Official Profiles",
    summary:
      "Added a slim sticky identity strip (name, role, party dot, and state tag) that appears when scrolling past an official's hero, plus subtle inline attribution pills on Past Election Performance, Campaign Finance, Upcoming/Local Legislation, and Voting/Executive/Judicial sections so even cropped screenshots clearly show who they belong to.",
  },
  {
    id: "nationwide-local-batches-1-3",
    date: "Dec 20, 2026",
    category: "Feature",
    title: "Nationwide Local Expansion: 46 Legistar Councils, CA/FL Bulk Sheriffs & Collision Fixes",
    summary:
      "Scaled the standardized Legistar adapter to 46 active city & county councils (461 councilmembers/commissioners and 516 local ordinances & resolutions, resolving all remaining unmapped ZIP codes). Added bulk statewide sheriff directories for California (52 counties with phones & addresses) and Florida (all 67 counties), introduced a reusable hardened Wikipedia/Wikidata local bio & age enricher, and cleaned 3 cross-state duplicate local official collisions (Hillsborough NH, Essex NY, Kansas City KS).",
  },
  {
    id: "local-expansion-legistar-and-massachusetts",
    date: "Dec 20, 2026",
    category: "Feature",
    title: "Local Government Expansion: Legistar City/County Councils & Full Massachusetts Rollout",
    summary:
      "Added a standardized public Legistar adapter covering 28 active city and county councils (323 councilmembers/commissioners and 351 recent local ordinances & resolutions). Completed a flagship Massachusetts expansion with all 14/14 County Sheriffs (fixing Worcester County MA to Lew Evangelidis), 17 active County Commissioners (Barnstable, Bristol, Dukes, Norfolk, Plymouth), all 47/47 mayoral cities, 37 Police Chiefs/Commissioners, verified City Hall contacts & terms, 2022 certified MA Sheriff election results (electionstats.state.ma.us), and verified Wikipedia/Wikidata biographies and birth dates.",
  },
  {
    id: "compact-editorial-ui-and-federal-vetoes",
    date: "Dec 18, 2026",
    category: "UX / Mobile",
    title: "Compact Editorial Redesign, Newsreader Typography & Federal Presidential Vetoes",
    summary:
      "Refreshed the interface with a Compact Editorial layout featuring self-hosted Newsreader serif display typography, an archival dot-grain canvas, broadsheet double-rule dividers, a unified 4-stat level switcher, compact 2-column official cards with a single metric tray, and cleaner District & Area Map drawers. Also added official U.S. Senate and Congress.gov Presidential vetoes & signed Public Laws with an All / Federal / State filter in Executive Vetoes and on the President's profile.",
  },
  {
    id: "checks-balances-federal-circuit-courts-and-bio-modal",
    date: "Dec 18, 2026",
    category: "Feature",
    title: "Checks & Balances Explorer, All 13 Federal Circuit Courts, Branch Submenus & Compact Bio Sheet",
    summary:
      "Expanded the Vote Explorer into the Votes, Bills & Checks Explorer with a dedicated Checks & Balances view tracking razor-thin congressional margins (≤ 6% or ≤ 12 votes), party crossovers (with a 'Party Crossovers Only' toggle on bill roll calls), state governor vetoes & line-item vetoes, and chronological Split Supreme Court Decisions (with All / Federal SCOTUS / State filters). Added all 179 active judges across all 13 U.S. Courts of Appeals (Federal Circuit Courts) with regional ZIP and map coverage from the Federal Judicial Center, added Executive / Legislative / Judicial branch submenus on lookup results, tucked official biographies behind a compact Bio modal/sheet button, and hid irrelevant campaign finance sections on appointed offices.",
  },
  {
    id: "zero-tracking-district-boundary-maps",
    date: "Dec 17, 2026",
    category: "Feature",
    title: "Official District, County, City & State Boundary Maps on Every Profile",
    summary:
      "Added zero-tracking inline SVG boundary maps powered by the official U.S. Census Bureau TIGERweb API inside 'Areas, Map & ZIP Codes Represented' (and a 'View State Map' toggle for statewide offices). Covers 120th/119th Congressional districts, State Senate and State House districts, Counties, Cities/Mayors, and Statewide offices with State Context / Zoom to Boundary toggles and land area — with zero third-party map tiles or visitor IP exposure.",
  },
  {
    id: "2026-ca-ny-house-certified-votes-backfill",
    date: "Dec 17, 2026",
    category: "Data Fix",
    title: "2026 Vote Counts & Percentages Backfilled for CA, NY & LA House Races",
    summary:
      "Backfilled missing November/December 2026 vote counts and vote shares across California (51 districts), New York (26 districts), and Louisiana runoff U.S. House races, cleaned uncontested Attorney General entries (AR, SD) and WY Senate non-candidate rows, and hid empty Share columns when certified totals are still pending.",
  },
  {
    id: "on-site-profile-depth-and-collapsible-sources",
    date: "Dec 17, 2026",
    category: "Feature",
    title: "Richer On-Site Official Profiles: Neutral Bios, Committees, Executive Orders, STOCK Act Filings & Collapsible Sources",
    summary:
      "Reduced off-site hops by adding neutral Wikipedia/Wikidata biographies with education and prior public service across 1,400+ officials, 50-state Supreme Court clerk phone numbers and courthouse addresses (328 justices), targeted per-justice CourtListener opinion syncing, Congressional standing committee assignments, sponsored legislation, 40 Federal Register Presidential Executive Orders, and official 2025–2026 U.S. House Clerk STOCK Act PTR filings. Also moved external disclosure links into a clean collapsible 'Verify on Official Primary Sources' drawer.",
  },
  {
    id: "nationwide-alpha-data-gap-backfill",
    date: "Dec 16, 2026",
    category: "Data Fix",
    title: "50-State Coverage Backfill: State Executives, Joint-Ticket Lt. Governors, 50-State Mayors & 120th Congress",
    summary:
      "Completed an 8-point nationwide completeness backfill: added all missing Secretaries of State (48/48 jurisdictions), Attorneys General (51/51), and Lieutenant Governors (46/46, including Arizona's inaugural Lt. Governor-elect); synced all 19 joint-ticket 2026 Lieutenant Governor outcomes; added official .gov portals for all 51 State Treasurers; backfilled 228 executive and judicial birth dates; added largest-city Mayors with Census ZIP mappings for the final 10 states (50/50 state coverage); resolved the final 6 U.S. House redistricting/runoff seats (0 unresolved); added Nevada active bills (49/50 states); and synced additional CourtListener opinions for KY, LA, and WA.",
  },
  {
    id: "2026-downballot-executives-and-appointed-cleanup",
    date: "Dec 16, 2026",
    category: "Data Fix",
    title: "2026 Re-Elections & Incoming Successors for AGs, Lt. Governors & Secretaries of State",
    summary:
      "Synced all 66 November 2026 statewide Attorney General, Lieutenant Governor, and Secretary of State election results — extending re-elected incumbents' terms through 2031, marking outgoing incumbents, and adding incoming officeholders-elect. Also simplified appointed official profiles into a single Appointed Office card and fixed 'Unknown' start-date formatting on cards.",
  },
  {
    id: "clickable-role-glossary-popovers",
    date: "Dec 15, 2026",
    category: "UX / Mobile",
    title: "Clickable Civic Role Definitions on All Cards & Profiles",
    summary:
      "Made official job titles clickable (with a subtle '?' icon) across lookup cards and profile headers to open a plain-English explanation of what each office does — covering all 19 federal, state, judicial, county, and municipal roles (including Comptroller, State Auditor, Treasurer, Secretary of State, and District Attorney).",
  },
  {
    id: "alpha-release-opinions-accessibility-caching-privacy",
    date: "Dec 15, 2026",
    category: "Feature",
    title: "Alpha Release: Live Judicial Opinions, VIP Polling Lookup, Accessibility Polish & Privacy Page",
    summary:
      "Graduated from Pre-Alpha to Alpha! Backfilled published appellate opinions from CourtListener for U.S. Supreme Court and State Supreme Court Justices, activated live VIP Polling Place & Sample Ballot lookup, patched Georgia U.S. Senate runoff election records (Ossoff & Warnock), added WCAG AA keyboard/screen-reader accessibility upgrades (skip link, live announcements, contrast & reduced-motion), enabled 1-hour Edge ISR caching on profiles and votes, hardened database access to a least-privilege role, and added a dedicated Privacy & Data Sources page.",
  },
  {
    id: "state-county-map-scotus-and-mobile-polling-fix",
    date: "Dec 12, 2026",
    category: "Feature",
    title: "Interactive State & County Browse Map, U.S. Supreme Court & Mobile Voter Panel Fix",
    summary:
      "Added a clickable 50-state + D.C. tile map with a live county selector to browse statewide and county leaders directly, added all 9 U.S. Supreme Court Justices in a collapsible bottom Federal section alongside a dedicated National Executive group, and fixed mobile button/input sizing on the Polling Place & Ballot drawer.",
  },
  {
    id: "voter-portals-share-link-and-polish",
    date: "Dec 12, 2026",
    category: "UX / Mobile",
    title: "Official 50-State Voter Lookup Banner, 1-Click Share Link & Profile Declutter",
    summary:
      "Added an official 50-state + D.C. voter registration & polling-place banner plus a privacy-safe 'Share Officials' button on lookup results, deduplicated dual-hatted state officers (such as Oregon's Secretary of State / Auditor), hid empty 'Not listed' contact boxes on profiles, and added an automated GitHub Actions data-sync workflow.",
  },
  {
    id: "president-vp-treasurers-auditors-and-addresses-socials",
    date: "Dec 12, 2026",
    category: "Feature",
    title: "President & Vice President, State Treasurers & Auditors, Plus Official Mailing Addresses & Social Channels",
    summary:
      "Added the President and Vice President under Federal results and State Treasurers & State Auditors/Comptrollers across all 50 states under State Executives, and enriched thousands of federal and state profiles with official Capitol mailing addresses and verified public social channels (X, Facebook, Instagram, YouTube).",
  },
  {
    id: "areas-and-zips-represented-on-profiles",
    date: "Dec 12, 2026",
    category: "UX / Mobile",
    title: "Areas & ZIP Codes Represented on Official Profiles",
    summary:
      "Added an 'Areas & ZIP Codes Represented' section directly on official profile pages showing represented communities, a collapsible list of covered ZIP codes (with split-boundary indicators and an instant local ZIP checker), and statewide summaries for statewide offices.",
  },
  {
    id: "upcoming-active-legislation-and-contact-actions",
    date: "Dec 12, 2026",
    category: "Feature",
    title: "Upcoming & Active Legislation with 1-Tap Contact Actions",
    summary:
      "Added a collapsible 'Upcoming & Active Legislation' section on federal and state legislator profiles (synced from Congress.gov and Open States) showing pending bills by stage, official bill text links, and a 'Contact About Bill' quick-action drawer with 1-click bill reference copy plus direct office phone and contact-form links.",
  },
  {
    id: "local-community-links-and-judicial-opinions-ui",
    date: "Dec 12, 2026",
    category: "UX / Mobile",
    title: "Local City & County Reddit/Discord Links + Judicial Opinions Profile Section",
    summary:
      "Added curated local subreddits and Discord discovery links for 120+ major U.S. cities and metro counties (with automatic local Reddit/Discord search links for all other cities and counties), and reframed State Supreme Court profiles around Published Opinions & Court Records (with collapsible opinion cards ready for CourtListener sync).",
  },
  {
    id: "city-police-chiefs-and-expanded-counties",
    date: "Dec 11, 2026",
    category: "Feature",
    title: "Major-City Police Chiefs (Appointed) & Expanded County Sheriff / Executive Coverage",
    summary:
      "Added appointed City Police Chiefs / Commissioners / Superintendents across 80+ major U.S. cities (auto-linked alongside Mayors even on split ZIPs, with appointing Mayor or City Manager clearly labeled) and expanded County Executive and County Sheriff coverage across 260 major U.S. counties.",
  },
  {
    id: "county-leaders-and-branch-subtabs",
    date: "Dec 11, 2026",
    category: "Feature",
    title: "County Leadership (District Attorneys, Sheriffs & County Executives) + State/Local Branch Sub-Tabs",
    summary:
      "Expanded Local coverage to include over 3,000 county District Attorneys/Prosecutors nationwide plus County Sheriffs and County Executives/Board Chairs across major U.S. metros (mapped via official U.S. Census ZCTA-to-County and transient address boundaries), and added secondary branch sub-tabs inside both State and Local views for shorter mobile scrolling.",
  },
  {
    id: "state-supreme-courts-50-states",
    date: "Dec 11, 2026",
    category: "Feature",
    title: "All 50 State Supreme Courts & Judicial Selection Details",
    summary:
      "Added sitting Chief Justices and Associate Justices across all 50 State Supreme Courts, clearly labeling elected, merit-selection/retention, and appointed courts (with appointing governors, term windows, official court portals, and CourtListener opinion links), plus a compact top-3 collapsible bench view on the default 'All' results tab.",
  },
  {
    id: "statewide-executives-and-level-tabs",
    date: "Dec 11, 2026",
    category: "Feature",
    title: "Statewide Executive Offices (AG, Secretary of State, Lt. Governor) & Results Level Tabs",
    summary:
      "Expanded State coverage to include Attorneys General, Secretaries of State, and Lieutenant Governors (clearly distinguishing elected vs. appointed offices), added Federal / State / Local / All tabs on lookup results to cut down vertical scrolling, and sub-grouped State results into Statewide Executive Officers and State Legislature.",
  },
  {
    id: "doj-efta-records-index-disclosure",
    date: "Dec 11, 2026",
    category: "Feature",
    title: "Collapsed DOJ EFTA (Epstein Files) Records Index with Sensitive-Content Notice",
    summary:
      "Added a collapsed-by-default 'Potentially NSFW · Sensitive Records' section under Public Disclosures for verified officials indexed in released DOJ EFTA files, displaying a clear context disclaimer, indexed document counts, and links to both justice.gov/epstein and the public index.",
  },
  {
    id: "concurrent-general-special-election-labels",
    date: "Dec 11, 2026",
    category: "UX / Mobile",
    title: "Clarified Same-Date General & Special Elections",
    summary:
      "When an official won both a full-term general election and an unexpired-term special election on the same ballot (such as California's 2024 and 2022 U.S. Senate races), cards are now clearly labeled '(Full Term)' and '(Unexpired Term)' with a brief note explaining why vote totals differ slightly.",
  },
  {
    id: "mobile-auto-hide-header",
    date: "Dec 11, 2026",
    category: "UX / Mobile",
    title: "Auto-Hiding Mobile Header with Optional Pin",
    summary:
      "The top header now smoothly tucks away on phones when scrolling down and reappears when scrolling up, with a subtle pin icon next to the theme button if you prefer keeping it fixed (saved locally only).",
  },
  {
    id: "governor-signed-vetoed-bills-and-executive-orders",
    date: "Dec 11, 2026",
    category: "Feature",
    title: "Governor Profiles: Recent Bills Signed & Vetoed + Official Executive Orders",
    summary:
      "Added native collapsible 'Recent Bills Signed & Vetoed' records (with All / Signed / Vetoed filters and direct bill links) across sitting governors from Open States, plus a verified 50-state directory of official Executive Orders & Proclamations portals.",
  },
  {
    id: "state-finance-portals-opensecrets",
    date: "Dec 10, 2026",
    category: "Data Fix",
    title: "Official 50-State Campaign Finance Portals & Updated OpenSecrets Links",
    summary:
      "Replaced broken FollowTheMoney links on state profiles with direct links to each state's official campaign finance disclosure portal (all 50 states + D.C.) alongside updated OpenSecrets search links.",
  },
  {
    id: "home-purpose-mobile-theme-jump-bar",
    date: "Dec 10, 2026",
    category: "UX / Mobile",
    title: "Home Page Overview, Compact Mobile Theme Menu & Profile Jump Bar",
    summary:
      "Added a concise explanation of the portal on the home page, tucked the Light/Dark/System toggle into a compact header icon menu for phones, and added a top section jump bar on official profiles so campaign finance and voting sections are easy to find.",
  },
  {
    id: "split-zip-mobile-polish",
    date: "Dec 10, 2026",
    category: "UX / Mobile",
    title: "Cleaner Split-ZIP Picker & Mobile Typography",
    summary:
      "Removed identical boilerplate descriptions in split-ZIP prompts, made the transient street-address matcher (never saved) the primary option when district clues match, and improved mobile wrapping and spacing.",
  },
  {
    id: "governors-2026-outgoing-badges",
    date: "Dec 10, 2026",
    category: "Data Fix",
    title: "2026 Gubernatorial Transitions & Outgoing Official Badges",
    summary:
      "Synced all 36 November 2026 gubernatorial races (including term-limited governors such as Georgia's), added incoming governors-elect, and labeled outgoing officials with exact end-of-term dates rather than showing a 2030 reelection.",
  },
  {
    id: "official-search-and-candidate-links",
    date: "Dec 10, 2026",
    category: "Feature",
    title: "Direct Official Name Search & Clickable Past-Election Candidates",
    summary:
      "Added a header search box with lightweight autocomplete to look up officials directly by name (zero search logging) and linked past-election candidates to their profile pages when available.",
  },
  {
    id: "fec-finance-pacs-aipac-trackers",
    date: "Dec 9, 2026",
    category: "Feature",
    title: "FEC Campaign Finance, Top PACs, AIPAC FEC Pill & Direct Public Trackers",
    summary:
      "Added 2024–2026 FEC fundraising summaries, collapsible Top-5 contributing PAC lists, a neutral AIPAC PAC/UDP FEC filing pill, and direct links to FEC.gov, Congress.gov, OpenSecrets, GovTrack, Ballotpedia, Capitol Trades, Quiver Quantitative, and official House/Senate STOCK Act portals.",
  },
  {
    id: "cross-chamber-vote-comparator",
    date: "Dec 9, 2026",
    category: "Feature",
    title: "Cross-Chamber Vote Explorer & Representative Comparator",
    summary:
      "Launched the Compare Votes page so voters can compare up to six House and Senate representatives side-by-side on the same bills across both chambers.",
  },
];

export const DEFERRED_UPDATES: DeferredUpdateItem[] = [
  {
    id: "state-local-native-donors",
    date: "Dec 10, 2026",
    title: "Native In-App State & Municipal Donor Breakdowns",
    summary:
      "Storing itemized state and city donor tables directly in-app requires maintaining 50+ separate state election feeds and hundreds of local clerk portals.",
    inPlace:
      "Added direct links to all 50 official state + D.C. campaign finance portals and OpenSecrets on every state official's profile (federal officials already display native 2024–2026 FEC totals and Top PACs in-app).",
  },
  {
    id: "mayor-office-hours-directory",
    date: "Dec 10, 2026",
    title: "Structured Mayor Office Hours Directory",
    summary:
      "Municipal office hours change frequently and have no standardized national dataset across 170+ cities.",
    inPlace:
      "Added a direct 'Official <City> Portal & Office Hours' button on municipal mayor profiles pointing to the city's official website.",
  },
  {
    id: "native-stock-trade-ledger",
    date: "Dec 17, 2026",
    title: "Full Senate eFD & Itemized Congressional Stock Trade Line-Items",
    summary:
      "Parsing individual Senate eFD PDF/HTML transaction tables and per-ticker trade amounts across both chambers adds ongoing scraper maintenance.",
    inPlace:
      "Official 2025–2026 U.S. House Clerk Periodic Transaction Reports (934 PTR filings) now appear directly on House profiles, alongside official House/Senate disclosure portals and exact-member links to Capitol Trades and Quiver Quantitative.",
  },
];
