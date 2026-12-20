export interface RoleDefinition {
  heading: string;
  summary: string;
  responsibilities: string[];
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

// States where an elected Lieutenant Governor constitutionally presides over the State Senate
const LT_GOV_PRESIDES_SENATE = new Set([
  "AL", "AR", "CA", "CT", "DE", "GA", "ID", "IN", "MI", "MS", "MO",
  "NE", "NV", "NM", "NY", "NC", "ND", "OK", "PA", "SD", "TX", "VT", "VA", "WA",
]);

// States where the State Senate elects one of its own members as Senate President / Lieutenant Governor
const LT_GOV_IS_SENATE_LEADER = new Set(["TN", "WV"]);

// States where a separate state board/commission oversees elections instead of the Secretary of State
const SOS_NO_ELECTIONS_STATES = new Set([
  "DE", "IL", "MD", "NY", "NC", "OK", "SC", "VA", "WI",
]);

// States where the Secretary of State administers driver's licenses and motor vehicle registrations
const SOS_DMV_STATES = new Set(["IL", "ME", "MI"]);

// States where the Secretary of State regulates state securities
const SOS_SECURITIES_STATES = new Set(["IN", "MA", "MS", "WY"]);

/**
 * State- and charter-specific plain-English, strictly nonpartisan civic glossary
 * for every federal, state, judicial, county, and municipal office category.
 */
export function getRoleDefinition(
  category: string,
  roleTitle: string,
  stateCode?: string | null,
  governanceNote?: string | null
): RoleDefinition | null {
  const titleLower = (roleTitle || "").toLowerCase();
  const st = (stateCode || "").trim().toUpperCase();
  const stateName = STATE_NAMES[st] ?? null;

  switch (category) {
    case "us_president":
      return {
        heading: "President of the United States",
        summary:
          "Head of the federal executive branch and Commander-in-Chief of the U.S. armed forces. Enforces federal law, leads foreign policy, and signs or vetoes bills passed by Congress.",
        responsibilities: [
          "Signs or vetoes federal legislation and issues executive orders",
          "Nominates federal judges (including Supreme Court Justices) and Cabinet secretaries",
          "Directs federal agencies, foreign diplomacy, and national defense",
        ],
      };

    case "us_vice_president":
      return {
        heading: "Vice President of the United States",
        summary:
          "Second-highest executive officer in the federal government, constitutional President of the U.S. Senate, and first in the presidential line of succession.",
        responsibilities: [
          "Presides over the U.S. Senate and casts tie-breaking votes when evenly divided",
          "Advises the President and represents the administration domestically and abroad",
          "Assumes the presidency if the President is unable to serve",
        ],
      };

    case "us_supreme_court": {
      const isChief = /\bchief\s+justice\b/i.test(roleTitle);
      return {
        heading: isChief
          ? "Chief Justice of the United States"
          : "Associate Justice of the U.S. Supreme Court",
        summary: isChief
          ? "Head of the federal judiciary and presiding justice of the nation's highest court, serving a lifetime appointment under Article III of the U.S. Constitution."
          : "One of nine justices on the nation's highest court, serving a lifetime Article III appointment to decide federal constitutional and statutory disputes.",
        responsibilities: [
          "Hears appeals on major constitutional questions and conflicts between federal courts",
          "Issues binding legal precedents through written majority, concurring, and dissenting opinions",
          isChief
            ? "Presides over Supreme Court oral arguments, conferences, and Senate impeachment trials"
            : "Votes on which petitions (writs of certiorari) the Court agrees to hear each term",
        ],
      };
    }

    case "us_circuit_court": {
      const isChief = /\bchief\s+judge\b/i.test(roleTitle);
      return {
        heading: isChief
          ? "Chief Judge, U.S. Court of Appeals"
          : "U.S. Court of Appeals Circuit Judge",
        summary:
          "Federal intermediate appellate judge serving an Article III lifetime appointment (nominated by the President and confirmed by the U.S. Senate) between U.S. District Courts and the U.S. Supreme Court.",
        responsibilities: [
          "Sits on 3-judge panels (or full-court en banc panels) reviewing federal trial court decisions and agency orders",
          "Issues binding federal appellate precedent across every state in the Circuit",
          "Serves as the final appellate review for the vast majority of federal cases",
        ],
      };
    }

    case "us_senate":
      return {
        heading: stateName ? `U.S. Senator (${stateName})` : "U.S. Senator",
        summary: stateName
          ? `One of two U.S. Senators representing all of ${stateName} in the upper chamber of Congress for a 6-year term. Writes federal laws and confirms presidential nominees.`
          : "One of two senators representing an entire state in the upper chamber of Congress for a 6-year term. Writes federal laws and approves presidential nominees.",
        responsibilities: [
          "Drafts, debates, and votes on federal laws, taxes, and national budgets",
          "Confirms federal judges, Cabinet officials, and ambassadors, and ratifies treaties",
          "Conducts congressional oversight and helps constituents navigate federal agencies",
        ],
      };

    case "us_house": {
      const isDelegate = /\bdelegate\b/i.test(roleTitle) || st === "DC";
      return {
        heading: isDelegate
          ? "U.S. House Delegate"
          : stateName
            ? `U.S. Representative (${stateName})`
            : "U.S. Representative",
        summary: isDelegate
          ? "Represents Washington, D.C. or a U.S. territory in the U.S. House of Representatives for a 2-year term — sponsors legislation and votes in committees, though not on final floor passage."
          : `Represents a congressional district${stateName ? ` in ${stateName}` : ""} in the U.S. House for a 2-year term. Introduces federal bills, shapes taxes and spending, and handles constituent casework.`,
        responsibilities: [
          "Introduces and votes on federal legislation, appropriations, and revenue bills",
          "Serves on House committees investigating policy issues and federal programs",
          "Provides direct constituent help with Social Security, VA, passport, and IRS issues",
        ],
      };
    }

    case "governor":
      return {
        heading: stateName ? `Governor of ${stateName}` : "State Governor",
        summary: stateName
          ? `Chief executive of ${stateName} — manages state agencies, proposes the state budget, signs or vetoes state bills, and commands the ${stateName} National Guard.`
          : "Chief executive of a state government — manages state agencies, proposes the state budget, signs or vetoes state bills, and commands the state National Guard.",
        responsibilities: [
          `Signs or vetoes bills passed by the ${stateName ? `${stateName} ` : ""}legislature and issues executive orders`,
          "Proposes the state budget and oversees state departments (transportation, health, public safety)",
          "Appoints state agency heads, board members, and issues state pardons or clemency",
        ],
      };

    case "lieutenant_governor": {
      const heading = stateName
        ? `Lieutenant Governor of ${stateName}`
        : "Lieutenant Governor";

      if (st === "TX") {
        return {
          heading,
          summary:
            "Second-highest executive officer in Texas and one of the most powerful legislative leaders in the state. Presides over the Texas Senate with broad control over committees and floor bills.",
          responsibilities: [
            "Presides over the Texas Senate, appoints Senate committee chairs, and controls which bills reach the floor",
            "Casts tie-breaking votes in the Texas Senate and co-chairs the Legislative Budget Board",
            "Acts as Governor when the Governor is out of state and succeeds to the governorship if vacant",
          ],
        };
      }

      if (st === "AK" || st === "UT") {
        return {
          heading,
          summary: `${stateName} has no separate Secretary of State — the Lieutenant Governor serves as both second-in-command to the Governor and the state's chief election and public-records officer (and does not preside over the State Senate).`,
          responsibilities: [
            `Oversees ${stateName} elections, voter registration rolls, and ballot certification`,
            "Maintains official state records, administrative rules, and notary commissions",
            `First in line to succeed the Governor of ${stateName} if the office becomes vacant`,
          ],
        };
      }

      if (st === "HI") {
        return {
          heading,
          summary:
            "Second-highest executive officer in Hawaii. Because Hawaii has no separate Secretary of State, the Lieutenant Governor handles official state records and name changes (elections are run separately by the Office of Elections) and does not preside over the State Senate.",
          responsibilities: [
            "First in line to succeed the Governor of Hawaii and acts as Governor when the Governor is away",
            "Maintains official state records, certified laws, and legal name-change filings",
            "Leads statewide executive initiatives assigned by the Governor or Hawaii law",
          ],
        };
      }

      if (st === "NJ") {
        return {
          heading,
          summary:
            "Second-highest executive officer in New Jersey. By state constitution, the Lieutenant Governor does not preside over the State Senate and must also serve as the head of a Cabinet department (such as Secretary of State).",
          responsibilities: [
            "Heads a Cabinet-level executive department appointed by the Governor (cannot serve as Attorney General)",
            "First in line to succeed the Governor and serves as Acting Governor when the Governor is out of state",
            "Does not preside over the New Jersey Senate (the Senate elects its own Senate President)",
          ],
        };
      }

      if (st === "MA") {
        return {
          heading,
          summary:
            "Second-highest executive officer in Massachusetts and first in line to succeed the Governor. Does not preside over the State Senate — instead serves as a voting member and presiding officer (in the Governor's absence) of the Massachusetts Governor's Council.",
          responsibilities: [
            "Assumes the Governor's duties as Acting Governor if the office becomes vacant or the Governor is absent",
            "Serves on the Governor's Council, which reviews judicial nominees, pardons, and state warrants",
            "Leads municipal partnerships and statewide executive commissions assigned by the Governor",
          ],
        };
      }

      if (st === "NE") {
        return {
          heading,
          summary:
            "Second-highest executive officer in Nebraska and constitutional presiding officer of Nebraska's unique unicameral (single-chamber) Legislature.",
          responsibilities: [
            "Presides over the Nebraska Legislature and casts tie-breaking votes on non-final-reading ties",
            "First in line to succeed the Governor of Nebraska if the office becomes vacant",
            "Represents the administration on state boards and executive initiatives",
          ],
        };
      }

      if (LT_GOV_IS_SENATE_LEADER.has(st)) {
        return {
          heading,
          summary: `In ${stateName}, voters do not separately elect a Lieutenant Governor — the ${stateName} Senate elects one of its own sitting senators as Senate President/Speaker, who simultaneously holds the title of Lieutenant Governor.`,
          responsibilities: [
            `Presides over the ${stateName} Senate, assigns committees, and votes as a full sitting Senator`,
            `First in line to succeed the Governor of ${stateName} if the office becomes vacant`,
            "Co-leads the state legislative agenda and budget negotiations",
          ],
        };
      }

      if (LT_GOV_PRESIDES_SENATE.has(st)) {
        return {
          heading,
          summary: `Second-highest executive officer in ${stateName}, first in line to succeed the Governor, and constitutional President of the ${stateName} State Senate.`,
          responsibilities: [
            `Presides over the ${stateName} State Senate and casts tie-breaking votes when the chamber is evenly split`,
            `First in line to assume the governorship of ${stateName} if the office becomes vacant`,
            `Serves on statutory ${stateName} boards, commissions, and executive policy initiatives`,
          ],
        };
      }

      // Executive-only Lieutenant Governor states (e.g., IL, FL, CO, IA, KS, KY, LA, MD, MN, MT, OH, RI, SC, WI, AZ)
      return {
        heading,
        summary: stateName
          ? `Second-highest executive officer in ${stateName} and first in line to succeed the Governor. Unlike in some states, the ${stateName} Lieutenant Governor does not preside over the State Senate and focuses on executive duties.`
          : "Second-highest executive officer in state government and first in line to succeed the Governor, focusing on executive initiatives and state commissions.",
        responsibilities: [
          `First in line to assume the office of Governor if the ${stateName ? `${stateName} ` : ""}Governor is unable to serve`,
          stateName
            ? `Does not preside over the ${stateName} Senate (the Senate elects its own presiding officer)`
            : "Works strictly within the executive branch rather than presiding over the legislature",
          `Chairs statutory ${stateName ? `${stateName} ` : ""}boards and leads executive policy initiatives assigned by the Governor or state law`,
        ],
      };
    }

    case "attorney_general":
      return {
        heading: stateName
          ? `Attorney General of ${stateName}`
          : "State Attorney General",
        summary: stateName
          ? `${stateName}'s chief legal officer and top state law enforcement advisor — represents ${stateName} in court, enforces consumer protection laws, and advises state agencies.`
          : "A state's chief legal officer and top law enforcement advisor — represents the state in court, enforces consumer protection laws, and advises state agencies.",
        responsibilities: [
          `Represents ${stateName ?? "the state"} and its agencies in state and federal lawsuits and appeals`,
          "Enforces consumer protection, antitrust, environmental, charity, and civil rights statutes",
          "Coordinates statewide investigations and issues formal legal opinions for state officials",
        ],
      };

    case "secretary_of_state": {
      const isElectionOfficer = /election/i.test(roleTitle);
      if (isElectionOfficer) {
        return {
          heading: stateName
            ? `Chief Election Officer (${stateName})`
            : "Chief State Election Officer",
          summary: stateName
            ? `Leads ${stateName}'s dedicated state election agency — administers statewide voter registration, polling operations, and official ballot certification.`
            : "Oversees statewide election administration, voter registration rolls, ballot certification, and compliance with state and federal voting laws.",
          responsibilities: [
            `Administers ${stateName ? `${stateName} ` : ""}voter registration systems and statewide ballot certification`,
            "Supports county election boards and publishes official certified election results",
            "Enforces absentee/mail voting procedures and election security standards",
          ],
        };
      }

      const officialTitle =
        st === "MA" || st === "PA" || st === "VA"
          ? `Secretary of the Commonwealth of ${stateName}`
          : st === "CT"
            ? "Secretary of the State of Connecticut"
            : stateName
              ? `Secretary of State of ${stateName}`
              : "Secretary of State";

      const noElections = SOS_NO_ELECTIONS_STATES.has(st);
      const runsDmv = SOS_DMV_STATES.has(st);
      const runsSecurities = SOS_SECURITIES_STATES.has(st);

      if (st === "OR") {
        return {
          heading: officialTitle,
          summary:
            "Oregon's chief elections officer, official state auditor, and first in line to succeed the Governor (Oregon has no Lieutenant Governor).",
          responsibilities: [
            "Administers Oregon's vote-by-mail elections, voter registration, and ballot measures",
            "Directs the Audits Division, conducting independent performance and financial audits of state agencies",
            "Registers Oregon businesses, maintains state archives, and is first in line to succeed the Governor",
          ],
        };
      }

      if (noElections) {
        const bullets: string[] = [];
        if (runsDmv) {
          bullets.push(
            `Issues ${stateName} driver's licenses, vehicle registrations, and license plates (unlike most states where a separate DMV handles this)`
          );
        }
        bullets.push(
          `Registers ${stateName} corporations, LLCs, nonprofits, lobbyists, and notaries public`
        );
        bullets.push(
          `Maintains official ${stateName} public records and archives (elections are overseen separately by a dedicated ${stateName} elections board/commission)`
        );
        return {
          heading: officialTitle,
          summary: runsDmv
            ? `${stateName}'s chief administrative and records officer — runs driver's licenses and motor vehicle services, registers businesses, and maintains state archives. Elections in ${stateName} are run separately by a state elections board.`
            : `${stateName}'s chief records and administrative officer — registers businesses and maintains official state filings. Unlike in most states, ${stateName} elections are overseen separately by a dedicated state elections board.`,
          responsibilities: bullets,
        };
      }

      const bullets: string[] = [
        `Serves as ${stateName ? `${stateName}'s` : "the state's"} chief election officer — oversees voter registration, ballot access, and certified election results`,
      ];
      if (runsDmv) {
        bullets.push(
          `Administers ${stateName} driver's licenses, vehicle titles, and motor vehicle registrations`
        );
      } else {
        bullets.push(
          `Registers ${stateName ? `${stateName} ` : ""}corporations, LLCs, nonprofits, trademarks, and notaries public`
        );
      }
      if (st === "WY") {
        bullets.push(
          "Regulates Wyoming securities and is first in line to succeed the Governor (Wyoming has no Lieutenant Governor)"
        );
      } else if (runsSecurities) {
        bullets.push(
          `Oversees ${stateName} securities regulation and maintains official state laws and archives`
        );
      } else {
        bullets.push(
          `Maintains official ${stateName ? `${stateName} ` : ""}laws, state archives, and public filings`
        );
      }

      return {
        heading: officialTitle,
        summary: `${stateName ? `${stateName}'s` : "A state's"} chief elections and public-records officer — oversees statewide voting administration, registers businesses, and preserves official state records.`,
        responsibilities: bullets,
      };
    }

    case "state_treasurer":
      return {
        heading: stateName
          ? `State Treasurer of ${stateName}`
          : "State Treasurer",
        summary: stateName
          ? `${stateName}'s chief banker and investment officer — safeguards public money, manages state cash and bond debt, and returns unclaimed property to ${stateName} residents.`
          : "A state's chief banker and investment officer — safeguards public money, manages state cash and bond debt, and returns unclaimed property to residents.",
        responsibilities: [
          `Invests ${stateName ? `${stateName} ` : ""}state reserves, operating cash, and local government investment pools`,
          "Manages state borrowing, public bonds, and state banking relationships",
          "Administers college savings (529) plans and returns unclaimed property (forgotten accounts, checks)",
        ],
      };

    case "state_auditor": {
      const isComptroller = /comptroller/i.test(titleLower);
      const isCfo = /chief financial officer/i.test(titleLower);
      if (isComptroller || isCfo) {
        const label = isCfo
          ? stateName
            ? `Chief Financial Officer of ${stateName}`
            : "State Chief Financial Officer"
          : stateName
            ? `Comptroller of ${stateName}`
            : "State Comptroller";
        return {
          heading: label,
          summary: stateName
            ? `${stateName}'s chief fiscal officer and bill-payer — oversees official state accounting, pays state bills and employee payroll, tracks cash flow, and reviews public spending (separate from the State Treasurer, who invests state funds).`
            : "A state's chief fiscal officer and bill-payer — oversees official state accounting, pays state bills and employee payroll, tracks cash flow, and audits public spending.",
          responsibilities: [
            `Issues ${stateName ? `${stateName} ` : ""}state payments, vendor invoices, tax refunds, and state employee payroll`,
            "Maintains official public accounting ledgers and monitors state budget cash flow",
            "Reviews state agency expenditures to verify funds are spent lawfully",
          ],
        };
      }
      return {
        heading: stateName ? `State Auditor of ${stateName}` : "State Auditor",
        summary: stateName
          ? `${stateName}'s independent financial watchdog — audits state agencies, public schools, and local governments to detect waste, fraud, or mismanagement of taxpayer funds.`
          : "A state's independent financial watchdog — audits state agencies, public schools, and local governments to detect waste, fraud, or mismanagement of taxpayer dollars.",
        responsibilities: [
          `Conducts independent financial and performance audits of ${stateName ? `${stateName} ` : ""}state and local agencies`,
          "Verifies that public funds are spent according to state law and approved budgets",
          "Publishes public audit findings and recommendations for taxpayer accountability",
        ],
      };
    }

    case "state_senate": {
      if (st === "NE") {
        return {
          heading: "Nebraska State Senator (Unicameral)",
          summary:
            "Represents a legislative district in Nebraska's unique unicameral (single-chamber), officially nonpartisan Legislature — the only state legislature in the U.S. with one chamber.",
          responsibilities: [
            "Drafts, debates, and votes on all Nebraska state laws, taxes, and budgets",
            "Confirms gubernatorial appointments and oversees Nebraska state agencies",
            "Assists district residents with state programs and constituent services",
          ],
        };
      }
      return {
        heading: stateName ? `${stateName} State Senator` : "State Senator",
        summary: stateName
          ? `Represents a state senate district in the upper chamber of the ${stateName} Legislature — writes state laws, negotiates the state budget, and reviews gubernatorial appointees.`
          : "Represents a state senate district in the upper chamber of the state legislature — writes state laws, votes on the state budget, and reviews gubernatorial appointees.",
        responsibilities: [
          `Drafts and votes on ${stateName ? `${stateName} ` : "state "}laws covering schools, healthcare, roads, housing, and taxes`,
          "Negotiates and approves the state operating and capital budgets",
          "Reviews executive appointments and conducts oversight of state agencies in committee",
        ],
      };
    }

    case "state_house":
      return {
        heading: stateName
          ? `${stateName} State Representative`
          : "State Representative / Assemblymember",
        summary: stateName
          ? `Represents a local district in the lower chamber of the ${stateName} Legislature — introduces state bills, shapes local funding and tax policy, and assists district residents.`
          : "Represents a local district in the lower chamber of the state legislature — introduces state bills, shapes local funding and tax policy, and assists district residents.",
        responsibilities: [
          `Introduces and votes on ${stateName ? `${stateName} ` : "state "}laws affecting schools, transit, public safety, and daily life`,
          "Votes on state tax policy, local school/municipal funding, and the state budget",
          "Advocates for district infrastructure and helps constituents resolve state agency issues",
        ],
      };

    case "state_supreme_court": {
      const isChief = /\bchief\b/i.test(roleTitle);
      const courtLabel =
        st === "NY"
          ? "New York Court of Appeals"
          : st === "MD"
            ? "Supreme Court of Maryland"
            : stateName
              ? `${stateName} Supreme Court`
              : "State Supreme Court";
      return {
        heading: isChief ? `Chief Justice (${courtLabel})` : `Justice (${courtLabel})`,
        summary: stateName
          ? `Serves on ${stateName}'s highest appellate court (${courtLabel}) — has final authority on interpreting the ${stateName} Constitution and state statutes.`
          : "Serves on a state's highest appellate court — has final authority on interpreting the state constitution and state statutes, and oversees the state court system.",
        responsibilities: [
          `Decides final appeals on ${stateName ? `${stateName} ` : "state "}constitutional rights, criminal law, and civil disputes`,
          `Sets binding legal precedent for all lower courts in ${stateName ?? "the state"} through written opinions`,
          isChief
            ? `Leads administration, budgeting, and court rules for the ${stateName ? `${stateName} ` : "state "}judicial branch`
            : "Reviews petitions for appeal and oversees attorney licensing and judicial conduct",
        ],
      };
    }

    case "county_executive":
      return {
        heading: "County Executive / Board Chair",
        summary:
          "Top administrative leader of the county government — oversees county departments, proposes the county budget, and manages regional public services.",
        responsibilities: [
          "Proposes and manages the county budget, property-tax services, and capital projects",
          "Oversees county agencies such as public health, county roads, parks, and social services",
          "Coordinates emergency management and regional services across towns and unincorporated areas",
        ],
      };

    case "county_sheriff":
      return {
        heading: "County Sheriff",
        summary:
          "Chief county law enforcement officer — operates county detention facilities, provides courtroom security, serves civil process, and patrols unincorporated areas.",
        responsibilities: [
          "Operates county jails / detention facilities and transports inmates to court",
          "Provides courtroom security and serves civil warrants, evictions, and subpoenas",
          "Provides primary policing for unincorporated areas and smaller contracted communities",
        ],
      };

    case "district_attorney": {
      const label = /state'?s\s+attorney/i.test(roleTitle)
        ? "State's Attorney"
        : /commonwealth'?s\s+attorney/i.test(roleTitle)
          ? "Commonwealth's Attorney"
          : /county\s+attorney/i.test(roleTitle)
            ? "County Attorney / Prosecutor"
            : /prosecuting\s+attorney/i.test(roleTitle)
              ? "County Prosecuting Attorney"
              : "District Attorney";
      return {
        heading: label,
        summary:
          "Chief local criminal prosecutor for the county or judicial district — decides which criminal charges to file, leads prosecutions in court, and sets local charging priorities.",
        responsibilities: [
          "Reviews police arrests and decides whether to bring felony or misdemeanor charges",
          "Prosecutes criminal cases on behalf of the public and negotiates plea agreements",
          "Directs diversion programs, victim services, and local prosecution policies",
        ],
      };
    }

    case "mayor": {
      const noteLower = (governanceNote || "").toLowerCase();
      const isCouncilManager = /council-manager|city manager/i.test(noteLower);
      const isStrongMayor = /strong-mayor|strong mayor/i.test(noteLower);

      if (isCouncilManager) {
        return {
          heading: "Mayor (Council-Manager City)",
          summary:
            "Top elected official in a council-manager city — chairs the City Council, represents the city publicly, and helps set policy while an appointed professional City Manager runs day-to-day municipal departments.",
          responsibilities: [
            "Chairs City Council meetings and votes on local ordinances, zoning, and the city budget",
            "Works with the City Council to hire and oversee the City Manager",
            "Represents the city with county, state, and federal partners and guides long-term priorities",
          ],
        };
      }

      if (isStrongMayor) {
        return {
          heading: "Mayor (Strong-Mayor City)",
          summary:
            "Chief executive of a strong-mayor city — directly manages municipal departments, appoints agency heads (including Police and Fire), proposes the city budget, and can veto City Council ordinances.",
          responsibilities: [
            "Directly oversees day-to-day city services (policing, transit, housing, parks, public works)",
            "Proposes the annual municipal budget and signs or vetoes ordinances passed by the City Council",
            "Appoints city department commissioners and leads municipal emergency response",
          ],
        };
      }

      return {
        heading: "City / Town Mayor",
        summary:
          "Top elected official of the city or town — sets local policy priorities on housing, public safety, transit, and municipal services, and works with the City Council on the city budget.",
        responsibilities: [
          "Guides city priorities on housing, transit, policing, parks, and local economic development",
          "Proposes or votes on the municipal budget and local ordinances",
          "Represents the city with state/federal agencies and leads local emergency response",
        ],
      };
    }

    case "city_council":
      return {
        heading: "City Councilmember / Alderperson",
        summary:
          "Elected member of the city's legislative body — writes and votes on local ordinances, zoning rules, public safety policies, and the annual municipal budget.",
        responsibilities: [
          "Passes local ordinances, resolutions, and land-use/zoning regulations",
          "Reviews, amends, and approves the city's annual operating and capital budgets",
          "Represents local residents and provides oversight of municipal departments and agencies",
        ],
      };

    case "county_commission":
      return {
        heading: "County Commissioner / Supervisor",
        summary:
          "Elected member of the county's governing legislative board — adopts county ordinances, sets the county budget, and oversees countywide services such as public health, courts, and roads.",
        responsibilities: [
          "Adopts county ordinances, policies, and annual budgets for county agencies",
          "Oversees countywide infrastructure, public health, libraries, transit, and justice administration",
          "Approves contracts, land-use plans in unincorporated areas, and appointments to county boards",
        ],
      };

    case "police_chief":
      return {
        heading: "City Police Chief / Commissioner",
        summary:
          "Appointed executive head of the municipal police department — manages day-to-day policing operations, department policies, officer discipline, and community safety strategy.",
        responsibilities: [
          "Directs patrol operations, criminal investigations, and emergency response across the city",
          "Sets department training standards, use-of-force policies, and staffing assignments",
          "Reports to the Mayor, City Manager, or civilian oversight board (appointed, not directly elected)",
        ],
      };

    default:
      return null;
  }
}
