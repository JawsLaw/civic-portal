export interface StateExecutivePortal {
  governorSiteUrl: string;
  executiveOrdersUrl: string;
  executiveOrdersLabel: string;
}

/**
 * Verified 50-state official Office of the Governor websites and
 * Executive Orders / Proclamations portals.
 * Presented uniformly on all Governor profiles and reused during ingestion.
 */
export const STATE_EXECUTIVE_PORTALS: Record<string, StateExecutivePortal> = {
  AL: {
    governorSiteUrl: "https://governor.alabama.gov/",
    executiveOrdersLabel: "Alabama Governor — Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.alabama.gov/",
  },
  AK: {
    governorSiteUrl: "https://gov.alaska.gov/",
    executiveOrdersLabel: "Alaska Administrative Orders & Proclamations",
    executiveOrdersUrl: "https://gov.alaska.gov/newsroom/administrative-orders/",
  },
  AZ: {
    governorSiteUrl: "https://azgovernor.gov/",
    executiveOrdersLabel: "Arizona Executive Orders & Proclamations",
    executiveOrdersUrl: "https://azgovernor.gov/executive-orders",
  },
  AR: {
    governorSiteUrl: "https://governor.arkansas.gov/",
    executiveOrdersLabel: "Arkansas Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.arkansas.gov/executive-orders/",
  },
  CA: {
    governorSiteUrl: "https://www.gov.ca.gov/",
    executiveOrdersLabel: "California Executive Orders & Proclamations",
    executiveOrdersUrl: "https://www.gov.ca.gov/category/executive-orders/",
  },
  CO: {
    governorSiteUrl: "https://www.colorado.gov/governor",
    executiveOrdersLabel: "Colorado Executive Orders & Proclamations",
    executiveOrdersUrl: "https://www.colorado.gov/governor/executive-orders",
  },
  CT: {
    governorSiteUrl: "https://portal.ct.gov/governor",
    executiveOrdersLabel: "Connecticut Executive Orders & Declarations",
    executiveOrdersUrl: "https://portal.ct.gov/governor/executive-orders",
  },
  DE: {
    governorSiteUrl: "https://governor.delaware.gov/",
    executiveOrdersLabel: "Delaware Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.delaware.gov/executive-orders/",
  },
  FL: {
    governorSiteUrl: "https://www.flgov.com/",
    executiveOrdersLabel: "Florida Executive Orders & Declarations",
    executiveOrdersUrl: "https://www.flgov.com/eog/news/executive-orders",
  },
  GA: {
    governorSiteUrl: "https://gov.georgia.gov/",
    executiveOrdersLabel: "Georgia Executive Orders & Proclamations",
    executiveOrdersUrl: "https://gov.georgia.gov/executive-action/executive-orders",
  },
  HI: {
    governorSiteUrl: "https://governor.hawaii.gov/",
    executiveOrdersLabel: "Hawaii Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.hawaii.gov/executive-orders/",
  },
  ID: {
    governorSiteUrl: "https://gov.idaho.gov/",
    executiveOrdersLabel: "Idaho Executive Orders & Proclamations",
    executiveOrdersUrl: "https://gov.idaho.gov/executive-orders/",
  },
  IL: {
    governorSiteUrl: "https://gov.illinois.gov/",
    executiveOrdersLabel: "Illinois Executive Orders & Proclamations",
    executiveOrdersUrl: "https://www.illinois.gov/government/executive-orders.html",
  },
  IN: {
    governorSiteUrl: "https://www.in.gov/gov/",
    executiveOrdersLabel: "Indiana Executive Orders & Proclamations",
    executiveOrdersUrl: "https://www.in.gov/gov/newsroom/executive-orders/",
  },
  IA: {
    governorSiteUrl: "https://governor.iowa.gov/",
    executiveOrdersLabel: "Iowa Governor — Official Actions & Orders",
    executiveOrdersUrl: "https://governor.iowa.gov/",
  },
  KS: {
    governorSiteUrl: "https://governor.kansas.gov/",
    executiveOrdersLabel: "Kansas Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.kansas.gov/newsroom/executive-orders/",
  },
  KY: {
    governorSiteUrl: "https://governor.ky.gov/",
    executiveOrdersLabel: "Kentucky Executive Orders (Secretary of State)",
    executiveOrdersUrl: "https://web.sos.ky.gov/execjournal/",
  },
  LA: {
    governorSiteUrl: "https://gov.louisiana.gov/",
    executiveOrdersLabel: "Louisiana Governor — Official Actions & Orders",
    executiveOrdersUrl: "https://gov.louisiana.gov/",
  },
  ME: {
    governorSiteUrl: "https://www.maine.gov/governor/",
    executiveOrdersLabel: "Maine Governor — Official Documents & Orders",
    executiveOrdersUrl: "https://www.maine.gov/governor/",
  },
  MD: {
    governorSiteUrl: "https://governor.maryland.gov/",
    executiveOrdersLabel: "Maryland Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.maryland.gov/news/pages/executive-orders.aspx",
  },
  MA: {
    governorSiteUrl: "https://www.mass.gov/orgs/office-of-the-governor",
    executiveOrdersLabel: "Massachusetts Governor — Executive Orders & Actions",
    executiveOrdersUrl: "https://www.mass.gov/orgs/office-of-the-governor",
  },
  MI: {
    governorSiteUrl: "https://www.michigan.gov/whitmer",
    executiveOrdersLabel: "Michigan Executive Orders & Directives",
    executiveOrdersUrl: "https://www.michigan.gov/whitmer/news/state-orders-and-directives",
  },
  MN: {
    governorSiteUrl: "https://mn.gov/governor/",
    executiveOrdersLabel: "Minnesota Executive Orders",
    executiveOrdersUrl: "https://mn.gov/governor/newsroom/executive-orders/",
  },
  MS: {
    governorSiteUrl: "https://governorreeves.ms.gov/",
    executiveOrdersLabel: "Mississippi Secretary of State — Executive Records",
    executiveOrdersUrl: "https://www.sos.ms.gov/",
  },
  MO: {
    governorSiteUrl: "https://governor.mo.gov/",
    executiveOrdersLabel: "Missouri Executive Orders (Secretary of State)",
    executiveOrdersUrl: "https://www.sos.mo.gov/library/reference/orders",
  },
  MT: {
    governorSiteUrl: "https://gov.mt.gov/",
    executiveOrdersLabel: "Montana Executive Orders & Proclamations",
    executiveOrdersUrl: "https://gov.mt.gov/executiveorders",
  },
  NE: {
    governorSiteUrl: "https://governor.nebraska.gov/",
    executiveOrdersLabel: "Nebraska Governor — Executive Orders & Actions",
    executiveOrdersUrl: "https://governor.nebraska.gov/",
  },
  NV: {
    governorSiteUrl: "https://gov.nv.gov/",
    executiveOrdersLabel: "Nevada Executive Orders & Proclamations",
    executiveOrdersUrl: "https://gov.nv.gov/Newsroom/ExecOrders/Executive-Orders/",
  },
  NH: {
    governorSiteUrl: "https://www.governor.nh.gov/",
    executiveOrdersLabel: "New Hampshire Governor — Executive Orders & Actions",
    executiveOrdersUrl: "https://www.governor.nh.gov/",
  },
  NJ: {
    governorSiteUrl: "https://nj.gov/governor/",
    executiveOrdersLabel: "New Jersey Executive Orders",
    executiveOrdersUrl: "https://nj.gov/infobank/eo/",
  },
  NM: {
    governorSiteUrl: "https://www.governor.state.nm.us/",
    executiveOrdersLabel: "New Mexico Executive Orders",
    executiveOrdersUrl: "https://www.governor.state.nm.us/about-the-governor/executive-orders/",
  },
  NY: {
    governorSiteUrl: "https://www.governor.ny.gov/",
    executiveOrdersLabel: "New York Executive Orders",
    executiveOrdersUrl: "https://www.governor.ny.gov/executiveorders",
  },
  NC: {
    governorSiteUrl: "https://governor.nc.gov/",
    executiveOrdersLabel: "North Carolina Executive Orders",
    executiveOrdersUrl: "https://governor.nc.gov/news/executive-orders",
  },
  ND: {
    governorSiteUrl: "https://www.governor.nd.gov/",
    executiveOrdersLabel: "North Dakota Executive Orders",
    executiveOrdersUrl: "https://www.governor.nd.gov/executive-orders",
  },
  OH: {
    governorSiteUrl: "https://governor.ohio.gov/",
    executiveOrdersLabel: "Ohio Executive Orders",
    executiveOrdersUrl: "https://governor.ohio.gov/media/executive-orders",
  },
  OK: {
    governorSiteUrl: "https://oklahoma.gov/governor.html",
    executiveOrdersLabel: "Oklahoma Executive Orders (Secretary of State)",
    executiveOrdersUrl: "https://www.sos.ok.gov/gov/execorders.aspx",
  },
  OR: {
    governorSiteUrl: "https://www.oregon.gov/gov/",
    executiveOrdersLabel: "Oregon Executive Orders",
    executiveOrdersUrl: "https://www.oregon.gov/gov/pages/executive-orders.aspx",
  },
  PA: {
    governorSiteUrl: "https://www.pa.gov/governor/",
    executiveOrdersLabel: "Pennsylvania Governor — Executive Orders & Actions",
    executiveOrdersUrl: "https://www.pa.gov/governor/",
  },
  RI: {
    governorSiteUrl: "https://governor.ri.gov/",
    executiveOrdersLabel: "Rhode Island Executive Orders",
    executiveOrdersUrl: "https://governor.ri.gov/executive-orders",
  },
  SC: {
    governorSiteUrl: "https://governor.sc.gov/",
    executiveOrdersLabel: "South Carolina Executive Orders",
    executiveOrdersUrl: "https://governor.sc.gov/executive-branch/executive-orders",
  },
  SD: {
    governorSiteUrl: "https://governor.sd.gov/",
    executiveOrdersLabel: "South Dakota Executive Orders (Secretary of State)",
    executiveOrdersUrl: "https://sdsos.gov/general-services/executive-actions.aspx",
  },
  TN: {
    governorSiteUrl: "https://www.tn.gov/governor.html",
    executiveOrdersLabel: "Tennessee Executive Orders (Secretary of State)",
    executiveOrdersUrl: "https://sos.tn.gov/publications/services/executive-orders",
  },
  TX: {
    governorSiteUrl: "https://gov.texas.gov/",
    executiveOrdersLabel: "Texas Executive Orders & Proclamations",
    executiveOrdersUrl: "https://gov.texas.gov/news/category/executive-order",
  },
  UT: {
    governorSiteUrl: "https://governor.utah.gov/",
    executiveOrdersLabel: "Utah Executive Orders & Declarations",
    executiveOrdersUrl: "https://rules.utah.gov/executive-documents/",
  },
  VT: {
    governorSiteUrl: "https://governor.vermont.gov/",
    executiveOrdersLabel: "Vermont Governor — Executive Orders & Actions",
    executiveOrdersUrl: "https://governor.vermont.gov/",
  },
  VA: {
    governorSiteUrl: "https://www.governor.virginia.gov/",
    executiveOrdersLabel: "Virginia Executive Orders",
    executiveOrdersUrl: "https://www.governor.virginia.gov/executive-actions/",
  },
  WA: {
    governorSiteUrl: "https://governor.wa.gov/",
    executiveOrdersLabel: "Washington Executive Orders & Proclamations",
    executiveOrdersUrl: "https://governor.wa.gov/office-governor/official-actions/executive-orders",
  },
  WV: {
    governorSiteUrl: "https://governor.wv.gov/",
    executiveOrdersLabel: "West Virginia Executive Orders",
    executiveOrdersUrl: "https://governor.wv.gov/executive-orders",
  },
  WI: {
    governorSiteUrl: "https://evers.wi.gov/",
    executiveOrdersLabel: "Wisconsin Executive Orders (DOA Archive)",
    executiveOrdersUrl: "https://evers.wi.gov/Pages/Newsroom/Executive-Orders.aspx",
  },
  WY: {
    governorSiteUrl: "https://governor.wyo.gov/",
    executiveOrdersLabel: "Wyoming Executive Orders",
    executiveOrdersUrl: "https://governor.wyo.gov/state-government/executive-orders",
  },
};
