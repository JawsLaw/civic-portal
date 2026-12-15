import type { CommunityLink, JurisdictionLevel } from "./types";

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

const STATE_SUBREDDITS: Record<string, string> = {
  DC: "washingtondc",
  NY: "newyork",
  NC: "NorthCarolina",
  SC: "southcarolina",
  ND: "northdakota",
  SD: "SouthDakota",
  NH: "newhampshire",
  NJ: "newjersey",
  NM: "NewMexico",
  RI: "RhodeIsland",
  WV: "WestVirginia",
};

interface LocalSubredditEntry {
  subreddit: string;
  label: string;
  discordQuery: string;
}

/**
 * Verified community-run subreddits for major U.S. cities (keyed by municipal OCD ID)
 * and major U.S. counties (keyed by `county-fips:XXXXX`).
 */
const VERIFIED_LOCAL_COMMUNITIES: Record<string, LocalSubredditEntry> = {
  // Major Cities (OCD place IDs)
  "ocd-division/country:us/state:ny/place:new_york": { subreddit: "nyc", label: "New York City", discordQuery: "nyc" },
  "ocd-division/country:us/state:ca/place:los_angeles": { subreddit: "LosAngeles", label: "City of Los Angeles", discordQuery: "los angeles" },
  "ocd-division/country:us/state:il/place:chicago": { subreddit: "chicago", label: "City of Chicago", discordQuery: "chicago" },
  "ocd-division/country:us/state:tx/place:houston": { subreddit: "houston", label: "City of Houston", discordQuery: "houston" },
  "ocd-division/country:us/state:az/place:phoenix": { subreddit: "phoenix", label: "City of Phoenix", discordQuery: "phoenix" },
  "ocd-division/country:us/state:pa/place:philadelphia": { subreddit: "philadelphia", label: "City of Philadelphia", discordQuery: "philadelphia" },
  "ocd-division/country:us/state:tx/place:san_antonio": { subreddit: "sanantonio", label: "City of San Antonio", discordQuery: "san antonio" },
  "ocd-division/country:us/state:ca/place:san_diego": { subreddit: "sandiego", label: "City of San Diego", discordQuery: "san diego" },
  "ocd-division/country:us/state:tx/place:dallas": { subreddit: "Dallas", label: "City of Dallas", discordQuery: "dallas" },
  "ocd-division/country:us/state:tx/place:austin": { subreddit: "Austin", label: "City of Austin", discordQuery: "austin" },
  "ocd-division/country:us/state:ca/place:san_jose": { subreddit: "SanJose", label: "City of San Jose", discordQuery: "san jose" },
  "ocd-division/country:us/state:fl/place:jacksonville": { subreddit: "jacksonville", label: "City of Jacksonville", discordQuery: "jacksonville" },
  "ocd-division/country:us/state:tx/place:fort_worth": { subreddit: "FortWorth", label: "City of Fort Worth", discordQuery: "fort worth" },
  "ocd-division/country:us/state:oh/place:columbus": { subreddit: "Columbus", label: "City of Columbus", discordQuery: "columbus ohio" },
  "ocd-division/country:us/state:in/place:indianapolis": { subreddit: "indianapolis", label: "City of Indianapolis", discordQuery: "indianapolis" },
  "ocd-division/country:us/state:nc/place:charlotte": { subreddit: "Charlotte", label: "City of Charlotte", discordQuery: "charlotte" },
  "ocd-division/country:us/state:ca/place:san_francisco": { subreddit: "sanfrancisco", label: "San Francisco", discordQuery: "san francisco" },
  "ocd-division/country:us/state:wa/place:seattle": { subreddit: "Seattle", label: "City of Seattle", discordQuery: "seattle" },
  "ocd-division/country:us/state:co/place:denver": { subreddit: "Denver", label: "City of Denver", discordQuery: "denver" },
  "ocd-division/country:us/state:tn/place:nashville": { subreddit: "nashville", label: "Nashville", discordQuery: "nashville" },
  "ocd-division/country:us/state:ok/place:oklahoma_city": { subreddit: "okc", label: "Oklahoma City", discordQuery: "oklahoma city" },
  "ocd-division/country:us/state:tx/place:el_paso": { subreddit: "ElPaso", label: "City of El Paso", discordQuery: "el paso" },
  "ocd-division/country:us/state:ma/place:boston": { subreddit: "boston", label: "City of Boston", discordQuery: "boston" },
  "ocd-division/country:us/state:or/place:portland": { subreddit: "Portland", label: "City of Portland", discordQuery: "portland oregon" },
  "ocd-division/country:us/state:or/place:lake_oswego": { subreddit: "LakeOswego", label: "City of Lake Oswego", discordQuery: "oregon" },
  "ocd-division/country:us/state:or/place:tigard": { subreddit: "Tigard", label: "City of Tigard", discordQuery: "oregon" },
  "ocd-division/country:us/state:nv/place:las_vegas": { subreddit: "vegaslocals", label: "Las Vegas", discordQuery: "las vegas" },
  "ocd-division/country:us/state:mi/place:detroit": { subreddit: "Detroit", label: "City of Detroit", discordQuery: "detroit" },
  "ocd-division/country:us/state:tn/place:memphis": { subreddit: "memphis", label: "City of Memphis", discordQuery: "memphis" },
  "ocd-division/country:us/state:ky/place:louisville": { subreddit: "Louisville", label: "Louisville", discordQuery: "louisville" },
  "ocd-division/country:us/state:md/place:baltimore": { subreddit: "baltimore", label: "City of Baltimore", discordQuery: "baltimore" },
  "ocd-division/country:us/state:wi/place:milwaukee": { subreddit: "milwaukee", label: "City of Milwaukee", discordQuery: "milwaukee" },
  "ocd-division/country:us/state:nm/place:albuquerque": { subreddit: "Albuquerque", label: "City of Albuquerque", discordQuery: "albuquerque" },
  "ocd-division/country:us/state:az/place:tucson": { subreddit: "Tucson", label: "City of Tucson", discordQuery: "tucson" },
  "ocd-division/country:us/state:ca/place:fresno": { subreddit: "fresno", label: "City of Fresno", discordQuery: "fresno" },
  "ocd-division/country:us/state:ca/place:sacramento": { subreddit: "Sacramento", label: "City of Sacramento", discordQuery: "sacramento" },
  "ocd-division/country:us/state:mo/place:kansas_city": { subreddit: "kansascity", label: "Kansas City", discordQuery: "kansas city" },
  "ocd-division/country:us/state:ga/place:atlanta": { subreddit: "Atlanta", label: "City of Atlanta", discordQuery: "atlanta" },
  "ocd-division/country:us/state:fl/place:miami": { subreddit: "Miami", label: "City of Miami", discordQuery: "miami" },
  "ocd-division/country:us/state:nc/place:raleigh": { subreddit: "raleigh", label: "City of Raleigh", discordQuery: "raleigh" },
  "ocd-division/country:us/state:ne/place:omaha": { subreddit: "Omaha", label: "City of Omaha", discordQuery: "omaha" },
  "ocd-division/country:us/state:mn/place:minneapolis": { subreddit: "Minneapolis", label: "City of Minneapolis", discordQuery: "minneapolis" },
  "ocd-division/country:us/state:mn/place:saint_paul": { subreddit: "saintpaul", label: "City of Saint Paul", discordQuery: "twin cities" },
  "ocd-division/country:us/state:ca/place:oakland": { subreddit: "oakland", label: "City of Oakland", discordQuery: "oakland" },
  "ocd-division/country:us/state:fl/place:tampa": { subreddit: "tampa", label: "City of Tampa", discordQuery: "tampa" },
  "ocd-division/country:us/state:la/place:new_orleans": { subreddit: "NewOrleans", label: "City of New Orleans", discordQuery: "new orleans" },
  "ocd-division/country:us/state:oh/place:cleveland": { subreddit: "Cleveland", label: "City of Cleveland", discordQuery: "cleveland" },
  "ocd-division/country:us/state:oh/place:cincinnati": { subreddit: "cincinnati", label: "City of Cincinnati", discordQuery: "cincinnati" },
  "ocd-division/country:us/state:pa/place:pittsburgh": { subreddit: "pittsburgh", label: "City of Pittsburgh", discordQuery: "pittsburgh" },
  "ocd-division/country:us/state:mo/place:st_louis": { subreddit: "StLouis", label: "City of St. Louis", discordQuery: "st louis" },
  "ocd-division/country:us/state:fl/place:orlando": { subreddit: "orlando", label: "City of Orlando", discordQuery: "orlando" },
  "ocd-division/country:us/state:ut/place:salt_lake_city": { subreddit: "SaltLakeCity", label: "Salt Lake City", discordQuery: "salt lake city" },
  "ocd-division/country:us/state:hi/place:honolulu": { subreddit: "Honolulu", label: "Honolulu", discordQuery: "honolulu" },
  "ocd-division/country:us/state:ny/place:buffalo": { subreddit: "Buffalo", label: "City of Buffalo", discordQuery: "buffalo" },
  "ocd-division/country:us/state:va/place:richmond": { subreddit: "rva", label: "City of Richmond", discordQuery: "richmond virginia" },
  "ocd-division/country:us/state:va/place:virginia_beach": { subreddit: "VirginiaBeach", label: "Virginia Beach", discordQuery: "virginia beach" },
  "ocd-division/country:us/state:id/place:boise": { subreddit: "Boise", label: "City of Boise", discordQuery: "boise" },
  "ocd-division/country:us/state:wi/place:madison": { subreddit: "madisonwi", label: "City of Madison", discordQuery: "madison wisconsin" },
  "ocd-division/country:us/state:ak/place:anchorage": { subreddit: "anchorage", label: "Anchorage", discordQuery: "anchorage" },
  "ocd-division/country:us/state:ia/place:des_moines": { subreddit: "desmoines", label: "City of Des Moines", discordQuery: "des moines" },
  "ocd-division/country:us/state:ok/place:tulsa": { subreddit: "tulsa", label: "City of Tulsa", discordQuery: "tulsa" },
  "ocd-division/country:us/state:ks/place:wichita": { subreddit: "wichita", label: "City of Wichita", discordQuery: "wichita" },
  "ocd-division/country:us/state:ca/place:long_beach": { subreddit: "longbeach", label: "City of Long Beach", discordQuery: "long beach" },
  "ocd-division/country:us/state:ca/place:anaheim": { subreddit: "orangecounty", label: "Anaheim / Orange County", discordQuery: "orange county california" },
  "ocd-division/country:us/state:nj/place:newark": { subreddit: "Newark", label: "City of Newark", discordQuery: "newark nj" },
  "ocd-division/country:us/state:nj/place:jersey_city": { subreddit: "jerseycity", label: "Jersey City", discordQuery: "jersey city" },
  "ocd-division/country:us/state:ri/place:providence": { subreddit: "providence", label: "City of Providence", discordQuery: "providence" },

  // Major Metro Counties (Census 5-digit FIPS)
  "county-fips:06037": { subreddit: "LosAngeles", label: "Los Angeles County", discordQuery: "los angeles" },
  "county-fips:17031": { subreddit: "chicago", label: "Cook County / Chicago Metro", discordQuery: "chicago" },
  "county-fips:48201": { subreddit: "houston", label: "Harris County / Houston Metro", discordQuery: "houston" },
  "county-fips:04013": { subreddit: "phoenix", label: "Maricopa County / Phoenix Metro", discordQuery: "phoenix" },
  "county-fips:06073": { subreddit: "sandiego", label: "San Diego County", discordQuery: "san diego" },
  "county-fips:06059": { subreddit: "orangecounty", label: "Orange County, CA", discordQuery: "orange county california" },
  "county-fips:12086": { subreddit: "Miami", label: "Miami-Dade County", discordQuery: "miami" },
  "county-fips:48113": { subreddit: "Dallas", label: "Dallas County", discordQuery: "dallas" },
  "county-fips:06065": { subreddit: "InlandEmpire", label: "Riverside County / Inland Empire", discordQuery: "inland empire" },
  "county-fips:36047": { subreddit: "Brooklyn", label: "Kings County (Brooklyn)", discordQuery: "brooklyn" },
  "county-fips:36081": { subreddit: "astoria", label: "Queens County / NYC", discordQuery: "queens nyc" },
  "county-fips:36061": { subreddit: "nyc", label: "New York County (Manhattan)", discordQuery: "nyc" },
  "county-fips:36005": { subreddit: "bronx", label: "Bronx County", discordQuery: "nyc" },
  "county-fips:36085": { subreddit: "statenisland", label: "Richmond County (Staten Island)", discordQuery: "nyc" },
  "county-fips:53033": { subreddit: "Seattle", label: "King County / Seattle Metro", discordQuery: "seattle" },
  "county-fips:32003": { subreddit: "vegaslocals", label: "Clark County / Las Vegas", discordQuery: "las vegas" },
  "county-fips:48439": { subreddit: "FortWorth", label: "Tarrant County / Fort Worth", discordQuery: "fort worth" },
  "county-fips:48029": { subreddit: "sanantonio", label: "Bexar County / San Antonio", discordQuery: "san antonio" },
  "county-fips:12011": { subreddit: "broward", label: "Broward County", discordQuery: "broward florida" },
  "county-fips:06085": { subreddit: "SanJose", label: "Santa Clara County / South Bay", discordQuery: "san jose" },
  "county-fips:26163": { subreddit: "Detroit", label: "Wayne County / Detroit", discordQuery: "detroit" },
  "county-fips:06001": { subreddit: "oakland", label: "Alameda County / East Bay", discordQuery: "east bay" },
  "county-fips:42101": { subreddit: "philadelphia", label: "Philadelphia County", discordQuery: "philadelphia" },
  "county-fips:36103": { subreddit: "longisland", label: "Suffolk County / Long Island", discordQuery: "long island" },
  "county-fips:36059": { subreddit: "longisland", label: "Nassau County / Long Island", discordQuery: "long island" },
  "county-fips:12057": { subreddit: "tampa", label: "Hillsborough County / Tampa", discordQuery: "tampa" },
  "county-fips:12095": { subreddit: "orlando", label: "Orange County / Orlando", discordQuery: "orlando" },
  "county-fips:39049": { subreddit: "Columbus", label: "Franklin County / Columbus", discordQuery: "columbus ohio" },
  "county-fips:48453": { subreddit: "Austin", label: "Travis County / Austin", discordQuery: "austin" },
  "county-fips:27053": { subreddit: "Minneapolis", label: "Hennepin County / Twin Cities", discordQuery: "minneapolis" },
  "county-fips:39035": { subreddit: "Cleveland", label: "Cuyahoga County / Cleveland", discordQuery: "cleveland" },
  "county-fips:42003": { subreddit: "pittsburgh", label: "Allegheny County / Pittsburgh", discordQuery: "pittsburgh" },
  "county-fips:49035": { subreddit: "SaltLakeCity", label: "Salt Lake County", discordQuery: "salt lake city" },
  "county-fips:51059": { subreddit: "nova", label: "Fairfax County / Northern Virginia", discordQuery: "northern virginia" },
  "county-fips:37183": { subreddit: "raleigh", label: "Wake County / Triangle", discordQuery: "raleigh" },
  "county-fips:37119": { subreddit: "Charlotte", label: "Mecklenburg County / Charlotte", discordQuery: "charlotte" },
  "county-fips:13121": { subreddit: "Atlanta", label: "Fulton County / Atlanta", discordQuery: "atlanta" },
  "county-fips:24031": { subreddit: "MontgomeryCountyMD", label: "Montgomery County, MD", discordQuery: "maryland" },
  "county-fips:04019": { subreddit: "Tucson", label: "Pima County / Tucson", discordQuery: "tucson" },
  "county-fips:41051": { subreddit: "Portland", label: "Multnomah County / Portland", discordQuery: "portland oregon" },
  "county-fips:41067": { subreddit: "beaverton", label: "Washington County, OR", discordQuery: "portland oregon" },
  "county-fips:41005": { subreddit: "Portland", label: "Clackamas County / Portland Metro", discordQuery: "portland oregon" },
  "county-fips:25025": { subreddit: "boston", label: "Suffolk County / Boston", discordQuery: "boston" },
  "county-fips:25017": { subreddit: "boston", label: "Middlesex County / Greater Boston", discordQuery: "boston" },
  "county-fips:08031": { subreddit: "Denver", label: "Denver County", discordQuery: "denver" },
  "county-fips:55079": { subreddit: "milwaukee", label: "Milwaukee County", discordQuery: "milwaukee" },
  "county-fips:55025": { subreddit: "madisonwi", label: "Dane County / Madison", discordQuery: "madison wisconsin" },
  "county-fips:47037": { subreddit: "nashville", label: "Davidson County / Nashville", discordQuery: "nashville" },
  "county-fips:47157": { subreddit: "memphis", label: "Shelby County / Memphis", discordQuery: "memphis" },
  "county-fips:21111": { subreddit: "Louisville", label: "Jefferson County / Louisville", discordQuery: "louisville" },
  "county-fips:22071": { subreddit: "NewOrleans", label: "Orleans Parish / New Orleans", discordQuery: "new orleans" },
  "county-fips:06075": { subreddit: "sanfrancisco", label: "San Francisco", discordQuery: "san francisco" },
  "county-fips:18097": { subreddit: "indianapolis", label: "Marion County / Indianapolis", discordQuery: "indianapolis" },
  "county-fips:29189": { subreddit: "StLouis", label: "St. Louis County", discordQuery: "st louis" },
  "county-fips:29095": { subreddit: "kansascity", label: "Jackson County / Kansas City", discordQuery: "kansas city" },
  "county-fips:39061": { subreddit: "cincinnati", label: "Hamilton County / Cincinnati", discordQuery: "cincinnati" },
};

const FEDERAL_COMMUNITY_LINKS: CommunityLink[] = [
  {
    platform: "Reddit",
    name: "r/NeutralPolitics",
    description:
      "Independent, source-required public forum for fact-checked discussion of U.S. policy and legislation.",
    url: "https://www.reddit.com/r/NeutralPolitics/",
    scopeLabel: "Federal / National",
  },
];

function cleanLocalLabel(raw: string): string {
  return raw
    .replace(/^City of\s+/i, "")
    .replace(/^Town of\s+/i, "")
    .replace(/^Village of\s+/i, "")
    .replace(/^Municipality of\s+/i, "")
    .trim();
}

export function getCommunityLinksForJurisdiction(
  level: JurisdictionLevel,
  stateCode: string,
  externalOcdId: string | null,
  jurisdictionName?: string | null
): CommunityLink[] {
  const links: CommunityLink[] = [];
  const code = stateCode.trim().toUpperCase();
  const stateName = STATE_NAMES[code];

  const verifiedLocal = externalOcdId
    ? VERIFIED_LOCAL_COMMUNITIES[externalOcdId]
    : undefined;

  if (verifiedLocal) {
    links.push({
      platform: "Reddit",
      name: `r/${verifiedLocal.subreddit}`,
      description: `Independent community-run subreddit discussing ${verifiedLocal.label} local issues, municipal services, and civic news.`,
      url: `https://www.reddit.com/r/${verifiedLocal.subreddit}/`,
      scopeLabel: verifiedLocal.label,
    });
    links.push({
      platform: "Discord",
      name: `${verifiedLocal.label} Communities (Discord Discovery)`,
      description: `Browse independent, user-operated Discord servers for ${verifiedLocal.label}.`,
      url: `https://discord.com/servers?query=${encodeURIComponent(verifiedLocal.discordQuery)}`,
      scopeLabel: verifiedLocal.label,
    });
  } else if (level === "municipal" && jurisdictionName && stateName) {
    // Dynamic local Reddit & Discord discovery links for any city or county without a curated entry
    const localName = cleanLocalLabel(jurisdictionName);
    const queryStr = `${localName} ${stateName}`;
    links.push({
      platform: "Reddit",
      name: `Find ${localName} Communities on Reddit`,
      description: `Search independent, resident-run subreddits covering ${localName}, ${stateName} local government and neighborhood news.`,
      url: `https://www.reddit.com/search/?q=${encodeURIComponent(queryStr)}&type=communities`,
      scopeLabel: localName,
    });
    links.push({
      platform: "Discord",
      name: `${localName} Communities (Discord Discovery)`,
      description: `Search independent, user-run Discord servers for ${localName}, ${stateName}.`,
      url: `https://discord.com/servers?query=${encodeURIComponent(localName.toLowerCase())}`,
      scopeLabel: localName,
    });
  }

  if (stateName) {
    const sub =
      STATE_SUBREDDITS[code] ?? stateName.toLowerCase().replace(/\s+/g, "");
    const redditUrl = `https://www.reddit.com/r/${sub}/`;
    if (!links.some((existing) => existing.url === redditUrl)) {
      links.push({
        platform: "Reddit",
        name: `r/${sub}`,
        description: `Independent statewide community forum for ${stateName} news, legislative updates, and local civic discussion.`,
        url: redditUrl,
        scopeLabel: stateName,
      });
    }

    const discordUrl = `https://discord.com/servers?query=${encodeURIComponent(stateName.toLowerCase())}`;
    if (!links.some((existing) => existing.url === discordUrl)) {
      links.push({
        platform: "Discord",
        name: `${stateName} Communities (Discord Discovery)`,
        description: `Browse independent, user-run ${stateName} community servers on Discord Discovery.`,
        url: discordUrl,
        scopeLabel: stateName,
      });
    }
  }

  if (level === "federal") {
    for (const item of FEDERAL_COMMUNITY_LINKS) {
      if (!links.some((existing) => existing.url === item.url)) {
        links.push(item);
      }
    }
  }

  return links;
}
