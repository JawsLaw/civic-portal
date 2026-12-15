export interface StateFinancePortal {
  agencyName: string;
  url: string;
}

/**
 * Official 50-state + District of Columbia campaign finance disclosure portals.
 * Presented uniformly on state official profiles alongside independent trackers.
 */
export const STATE_CAMPAIGN_FINANCE_PORTALS: Record<string, StateFinancePortal> = {
  AL: {
    agencyName: "Alabama Secretary of State — Campaign Finance (FCPA)",
    url: "https://fcpa.alabamavotes.gov/PublicSite/Homepage.aspx",
  },
  AK: {
    agencyName: "Alaska Public Offices Commission (APOC)",
    url: "https://aws.state.ak.us/ApocReports/CampaignDisclosure/",
  },
  AZ: {
    agencyName: "Arizona Secretary of State — SeeTheMoney",
    url: "https://seethemoney.az.gov/",
  },
  AR: {
    agencyName: "Arkansas Secretary of State — Campaign Finance",
    url: "https://ethics-disclosures.sos.arkansas.gov/",
  },
  CA: {
    agencyName: "California Secretary of State — Cal-Access",
    url: "https://cal-access.sos.ca.gov/",
  },
  CO: {
    agencyName: "Colorado Secretary of State — TRACER",
    url: "https://tracer.sos.colorado.gov/PublicSite/homepage.aspx",
  },
  CT: {
    agencyName: "Connecticut SEEC — eCRIS Campaign Finance",
    url: "https://seec.ct.gov/Portal/eCRIS/eCRISSearch",
  },
  DE: {
    agencyName: "Delaware Department of Elections — Campaign Finance",
    url: "https://cfrs.elections.delaware.gov/",
  },
  DC: {
    agencyName: "DC Office of Campaign Finance",
    url: "https://ocf.dc.gov/",
  },
  FL: {
    agencyName: "Florida Division of Elections — Campaign Finance",
    url: "https://dos.elections.myflorida.com/campaign-finance/contributions/",
  },
  GA: {
    agencyName: "Georgia State Ethics Commission",
    url: "https://ethics.ga.gov/",
  },
  HI: {
    agencyName: "Hawaii Campaign Spending Commission",
    url: "https://ags.hawaii.gov/campaign/",
  },
  ID: {
    agencyName: "Idaho Secretary of State — Sunshine Portal",
    url: "https://sunshine.voteidaho.gov/",
  },
  IL: {
    agencyName: "Illinois State Board of Elections — Campaign Disclosure",
    url: "https://www.elections.il.gov/CampaignDisclosure/Default.aspx",
  },
  IN: {
    agencyName: "Indiana Election Division — Campaign Finance",
    url: "https://campaignfinance.in.gov/",
  },
  IA: {
    agencyName: "Iowa Ethics and Campaign Disclosure Board",
    url: "https://ethics.iowa.gov/",
  },
  KS: {
    agencyName: "Kansas Governmental Ethics Commission",
    url: "https://ethics.kansas.gov/",
  },
  KY: {
    agencyName: "Kentucky Registry of Election Finance",
    url: "https://kref.ky.gov/",
  },
  LA: {
    agencyName: "Louisiana Ethics Administration Program",
    url: "https://ethics.la.gov/",
  },
  ME: {
    agencyName: "Maine Ethics Commission — Campaign Finance",
    url: "https://www.maine.gov/ethics/",
  },
  MD: {
    agencyName: "Maryland State Board of Elections — MD CRIS",
    url: "https://campaignfinance.maryland.gov/",
  },
  MA: {
    agencyName: "Massachusetts Office of Campaign & Political Finance (OCPF)",
    url: "https://www.ocpf.us/",
  },
  MI: {
    agencyName: "Michigan Secretary of State — Campaign Finance",
    url: "https://www.michigan.gov/sos/elections/disclosure/cfr",
  },
  MN: {
    agencyName: "Minnesota Campaign Finance Board",
    url: "https://cfb.mn.gov/",
  },
  MS: {
    agencyName: "Mississippi Secretary of State — Campaign Finance",
    url: "https://www.sos.ms.gov/elections-voting/campaign-finance",
  },
  MO: {
    agencyName: "Missouri Ethics Commission",
    url: "https://www.mec.mo.gov/",
  },
  MT: {
    agencyName: "Montana Commissioner of Political Practices — CERS",
    url: "https://cers-ext.mt.gov/CampaignTracker/public/search",
  },
  NE: {
    agencyName: "Nebraska Accountability & Disclosure Commission",
    url: "https://nadc-e.nebraska.gov/",
  },
  NV: {
    agencyName: "Nevada Secretary of State — Aurora Campaign Finance",
    url: "https://www.nvsos.gov/SOSCandidateServices/AnonymousAccess/CEFDSearchUU/Search.aspx",
  },
  NH: {
    agencyName: "New Hampshire Secretary of State — Campaign Finance",
    url: "https://cfs.sos.nh.gov/",
  },
  NJ: {
    agencyName: "New Jersey Election Law Enforcement Commission (ELEC)",
    url: "https://www.elec.nj.gov/",
  },
  NM: {
    agencyName: "New Mexico Secretary of State — CFIS",
    url: "https://login.cfis.sos.state.nm.us/",
  },
  NY: {
    agencyName: "New York State Board of Elections — Public Reporting",
    url: "https://publicreporting.elections.ny.gov/",
  },
  NC: {
    agencyName: "North Carolina State Board of Elections — Campaign Finance",
    url: "https://cf.ncsbe.gov/",
  },
  ND: {
    agencyName: "North Dakota Secretary of State — Campaign Finance",
    url: "https://cf.sos.nd.gov/",
  },
  OH: {
    agencyName: "Ohio Secretary of State — Campaign Finance",
    url: "https://www.ohiosos.gov/campaign-finance/",
  },
  OK: {
    agencyName: "Oklahoma Ethics Commission — Guardian",
    url: "https://guardian.ok.gov/",
  },
  OR: {
    agencyName: "Oregon Secretary of State — ORESTAR",
    url: "https://secure.sos.state.or.us/orestar/GotoSearchByName.do",
  },
  PA: {
    agencyName: "Pennsylvania Department of State — Campaign Finance",
    url: "https://www.campaignfinanceonline.pa.gov/",
  },
  RI: {
    agencyName: "Rhode Island Board of Elections — Campaign Finance",
    url: "https://ricampaignfinance.com/",
  },
  SC: {
    agencyName: "South Carolina State Ethics Commission",
    url: "https://ethicsfiling.sc.gov/public/campaign-reports/reports",
  },
  SD: {
    agencyName: "South Dakota Secretary of State — Campaign Finance",
    url: "https://sdcfr.sdsos.gov/",
  },
  TN: {
    agencyName: "Tennessee Registry of Election Finance",
    url: "https://apps.tn.gov/tncamp/",
  },
  TX: {
    agencyName: "Texas Ethics Commission — Campaign Finance",
    url: "https://www.ethics.state.tx.us/search/cf/",
  },
  UT: {
    agencyName: "Utah Lieutenant Governor — Financial Disclosures",
    url: "https://disclosures.utah.gov/",
  },
  VT: {
    agencyName: "Vermont Secretary of State — Campaign Finance",
    url: "https://campaignfinance.vermont.gov/",
  },
  VA: {
    agencyName: "Virginia Department of Elections — Campaign Finance",
    url: "https://www.elections.virginia.gov/candidatepac-info/campaign-finance-disclosure-forms/",
  },
  WA: {
    agencyName: "Washington Public Disclosure Commission (PDC)",
    url: "https://www.pdc.wa.gov/",
  },
  WV: {
    agencyName: "West Virginia Secretary of State — Campaign Finance",
    url: "https://cfrs.wvsos.gov/",
  },
  WI: {
    agencyName: "Wisconsin Ethics Commission — CFIS",
    url: "https://cfis.wi.gov/",
  },
  WY: {
    agencyName: "Wyoming Secretary of State — WYCFIS",
    url: "https://www.wycampaignfinance.gov/",
  },
};
