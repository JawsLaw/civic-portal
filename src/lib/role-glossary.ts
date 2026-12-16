export interface RoleDefinition {
  heading: string;
  summary: string;
  responsibilities: string[];
}

/**
 * Plain-English, strictly nonpartisan civic glossary for all federal, state,
 * county, and municipal office categories displayed in Civic Lookup Portal.
 */
export function getRoleDefinition(
  category: string,
  roleTitle: string
): RoleDefinition | null {
  const titleLower = (roleTitle || "").toLowerCase();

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

    case "us_senate":
      return {
        heading: "U.S. Senator",
        summary:
          "One of two senators representing an entire state in the upper chamber of Congress for a 6-year term. Writes and votes on federal laws and approves presidential nominees.",
        responsibilities: [
          "Drafts, debates, and votes on federal laws, taxes, and national budgets",
          "Confirms federal judges, Cabinet officials, and ambassadors, and ratifies treaties",
          "Conducts congressional oversight and helps constituents navigate federal agencies",
        ],
      };

    case "us_house": {
      const isDelegate = /\bdelegate\b/i.test(roleTitle);
      return {
        heading: isDelegate
          ? "U.S. House Delegate"
          : "U.S. Representative",
        summary: isDelegate
          ? "Represents a U.S. territory or Washington, D.C. in the U.S. House of Representatives for a 2-year term — sponsors legislation and votes in committees, though not on final floor passage."
          : "Represents a specific congressional district in the lower chamber of Congress for a 2-year term. Introduces federal bills, shapes taxes and spending, and serves local constituents.",
        responsibilities: [
          "Introduces and votes on federal legislation, appropriations, and revenue bills",
          "Serves on House committees investigating policy issues and federal programs",
          "Provides direct constituent casework for Social Security, VA, passport, and IRS issues",
        ],
      };
    }

    case "governor":
      return {
        heading: "State Governor",
        summary:
          "Chief executive of a state government — manages state agencies, proposes the state budget, signs or vetoes state bills, and commands the state National Guard.",
        responsibilities: [
          "Signs or vetoes legislation passed by the state legislature and issues executive orders",
          "Proposes the state budget and oversees state departments (transportation, health, public safety)",
          "Appoints state agency heads and, in many states, fills judicial or legislative vacancies",
        ],
      };

    case "lieutenant_governor":
      return {
        heading: "Lieutenant Governor",
        summary:
          "Second-highest executive officer in a state government and first in line to succeed the Governor. Duties vary by state, often including presiding over the State Senate.",
        responsibilities: [
          "Assumes the Governor's duties if the office becomes vacant or the Governor is absent",
          "Presides over the State Senate and casts tie-breaking votes in many states",
          "Leads state commissions, economic development, or policy initiatives assigned by law",
        ],
      };

    case "attorney_general":
      return {
        heading: "State Attorney General",
        summary:
          "A state's chief legal officer and top law enforcement advisor — represents the state in court, enforces consumer protection laws, and issues legal opinions for state agencies.",
        responsibilities: [
          "Represents the state and its agencies in state and federal lawsuits and appeals",
          "Enforces consumer protection, antitrust, environmental, and civil rights statutes",
          "Coordinates statewide criminal investigations and assists local prosecutors",
        ],
      };

    case "secretary_of_state": {
      const isElectionOfficer = /election/i.test(roleTitle);
      return {
        heading: isElectionOfficer
          ? "Chief State Election Officer"
          : "Secretary of State",
        summary: isElectionOfficer
          ? "Oversees statewide election administration, voter registration rolls, ballot certification, and compliance with state and federal voting laws."
          : "A state's chief records and elections officer — in most states, administers voter registration and elections, registers businesses, and maintains official public records.",
        responsibilities: [
          "Oversees statewide elections, voter registration systems, and ballot certification (in most states)",
          isElectionOfficer
            ? "Trains county election boards and publishes official statewide election results"
            : "Registers corporations, LLCs, nonprofits, lobbyists, and notaries public",
          isElectionOfficer
            ? "Administers absentee/mail voting rules and election security standards"
            : "Maintains official state archives, laws, and public filings",
        ],
      };
    }

    case "state_treasurer":
      return {
        heading: "State Treasurer",
        summary:
          "A state's chief banker and investment officer — safeguards public money, manages state cash and bond debt, and returns unclaimed property to residents.",
        responsibilities: [
          "Invests state reserves, operating cash, and local government investment pools",
          "Manages state borrowing, municipal bonds, and banking relationships",
          "Administers college savings (529) plans and unclaimed property funds",
        ],
      };

    case "state_auditor": {
      const isComptroller = /comptroller/i.test(titleLower);
      const isCfo = /chief financial officer/i.test(titleLower);
      if (isComptroller || isCfo) {
        return {
          heading: isCfo ? "State Chief Financial Officer" : "State Comptroller",
          summary:
            "A state's chief fiscal officer and bill-payer — oversees official state accounting, pays state bills and employee payroll, tracks cash flow, and audits public spending.",
          responsibilities: [
            "Issues state payments, vendor invoices, tax refunds, and state employee payroll",
            "Maintains official public accounting ledgers and monitors state budget health",
            "Reviews agency expenditures to ensure funds are spent lawfully",
          ],
        };
      }
      return {
        heading: "State Auditor",
        summary:
          "A state's independent financial watchdog — audits state agencies, public schools, and local governments to detect waste, fraud, or mismanagement of taxpayer dollars.",
        responsibilities: [
          "Conducts independent financial and performance audits of state and local agencies",
          "Verifies that public funds are spent according to state law and legislative budgets",
          "Publishes public audit reports and recommendations for taxpayer accountability",
        ],
      };
    }

    case "state_senate":
      return {
        heading: "State Senator",
        summary:
          "Represents a state senate district in the upper chamber of the state legislature — writes state laws, votes on the state budget, and often confirms gubernatorial appointees.",
        responsibilities: [
          "Drafts and votes on state laws covering schools, healthcare, roads, housing, and taxes",
          "Negotiates and approves the state operating and capital budgets",
          "Confirms gubernatorial appointments and oversees state agencies in committee",
        ],
      };

    case "state_house":
      return {
        heading: "State Representative / Assemblymember",
        summary:
          "Represents a local district in the lower chamber of the state legislature — introduces state bills, shapes local funding and tax policy, and assists district residents.",
        responsibilities: [
          "Introduces and votes on state laws affecting daily life, local schools, and public services",
          "Originates revenue and budget bills in most state legislatures",
          "Advocates for district infrastructure and helps constituents resolve state agency issues",
        ],
      };

    case "state_supreme_court": {
      const isChief = /\bchief\b/i.test(roleTitle);
      return {
        heading: isChief
          ? "State Supreme Court Chief Justice"
          : "State Supreme Court Justice",
        summary:
          "Serves on a state's highest appellate court — has final authority on interpreting the state constitution and state statutes, and oversees the state court system.",
        responsibilities: [
          "Decides appeals on state constitutional rights, criminal law, and major civil disputes",
          "Sets binding legal precedent for all lower state courts through written opinions",
          isChief
            ? "Leads administration, budgeting, and rules for the statewide judicial branch"
            : "Reviews petitions for appeal and oversees attorney licensing and judicial ethics",
        ],
      };
    }

    case "county_executive":
      return {
        heading: "County Executive / Board Chair",
        summary:
          "Top administrative leader of a county government — oversees county departments, proposes the county budget, and manages regional public services.",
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
          "Chief county law enforcement officer (elected in nearly all U.S. counties) — typically operates county jails, provides court security, and patrols unincorporated areas.",
        responsibilities: [
          "Operates county detention facilities / jails and transports inmates to court",
          "Provides courtroom security and serves civil warrants, evictions, and subpoenas",
          "Provides primary policing for unincorporated areas and smaller contracted towns",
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
          "Chief local criminal prosecutor for a county or judicial district — decides which criminal charges to file, leads prosecutions in court, and sets local charging priorities.",
        responsibilities: [
          "Reviews police arrests and decides whether to bring felony or misdemeanor charges",
          "Prosecutes criminal cases on behalf of the public and negotiates plea agreements",
          "Directs diversion programs, victim services, and local prosecution policies",
        ],
      };
    }

    case "mayor":
      return {
        heading: "City / Town Mayor",
        summary:
          "Top elected official of a city or town — depending on the city's charter, either runs day-to-day municipal departments directly ('strong mayor') or chairs the city council ('council-manager').",
        responsibilities: [
          "Guides city priorities on housing, transit, policing, parks, and local economic development",
          "Proposes or votes on the municipal budget and local ordinances",
          "Represents the city with state/federal agencies and leads local emergency response",
        ],
      };

    case "police_chief":
      return {
        heading: "City Police Chief / Commissioner",
        summary:
          "Appointed executive head of a municipal police department — manages day-to-day policing operations, department policies, officer discipline, and community safety strategy.",
        responsibilities: [
          "Directs patrol operations, criminal investigations, and emergency response across the city",
          "Sets department training standards, use-of-force policies, and staffing assignments",
          "Reports to the Mayor, City Manager, or civilian oversight board (not directly elected)",
        ],
      };

    default:
      return null;
  }
}
