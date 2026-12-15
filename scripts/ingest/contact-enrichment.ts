import { gunzipSync } from "node:zlib";
import type { Client } from "pg";
import { STATE_BY_ABBR } from "./state-fips";

const LEGISLATORS_CURRENT_URL =
  "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml";
const LEGISLATORS_SOCIAL_URL =
  "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-social-media.yaml";
const OPENSTATES_TARBALL_URL =
  "https://codeload.github.com/openstates/people/tar.gz/refs/heads/main";

interface SocialLinks {
  twitter?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
}

function unquoteYaml(raw: string): string {
  const t = raw.trim();
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    return t.slice(1, -1).trim();
  }
  return t;
}

function cleanAddress(raw: string): string | null {
  const cleaned = raw
    .replace(/\\n/g, ", ")
    .replace(/\s*;\s*/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/,\s*,/g, ",")
    .trim();
  return cleaned.length >= 8 && cleaned.length <= 220 ? cleaned : null;
}

function extractSocialFromUrl(url: string, target: SocialLinks): void {
  const lower = url.toLowerCase();
  const tw = url.match(/(?:twitter\.com|x\.com)\/(@?[A-Za-z0-9_]{2,30})(?:\/|\?|$)/i);
  if (tw && !/^(?:home|share|intent|search|i)$/i.test(tw[1]) && !target.twitter) {
    target.twitter = tw[1].replace(/^@/, "");
    return;
  }
  const fb = url.match(/facebook\.com\/([A-Za-z0-9._-]{2,60})(?:\/|\?|$)/i);
  if (fb && !/^(?:sharer|share|pages|profile\.php|groups|watch)$/i.test(fb[1]) && !target.facebook) {
    target.facebook = fb[1];
    return;
  }
  const ig = url.match(/instagram\.com\/([A-Za-z0-9._]{2,40})(?:\/|\?|$)/i);
  if (ig && !/^(?:p|reel|explore)$/i.test(ig[1]) && !target.instagram) {
    target.instagram = ig[1].replace(/^@/, "");
    return;
  }
  if (lower.includes("youtube.com/") && !target.youtube) {
    const yt = url.match(/youtube\.com\/(?:@|channel\/|user\/|c\/)?([A-Za-z0-9._@-]{2,60})(?:\/|\?|$)/i);
    if (yt && !/^(?:watch|playlist|shorts)$/i.test(yt[1])) {
      target.youtube = yt[0].replace(/^youtube\.com\//i, "");
    }
  }
}

/**
 * Parses `legislators-current.yaml` for bioguide -> latest term office street address.
 */
function parseCongressAddresses(yamlText: string): Map<string, string> {
  const map = new Map<string, string>();
  const blocks = yamlText.split(/\n(?=- id:\s*\n)/);
  for (const block of blocks) {
    const bioMatch = block.match(/^\s+bioguide:\s*([A-Z0-9]+)/m);
    if (!bioMatch) continue;
    const bioguide = bioMatch[1].trim();
    // Use the LAST `address:` entry in the member's terms list (their current term)
    const addrMatches = [...block.matchAll(/^\s+address:\s*(.+)$/gm)];
    const lastAddr = addrMatches[addrMatches.length - 1]?.[1];
    if (lastAddr) {
      const cleaned = cleanAddress(unquoteYaml(lastAddr));
      if (cleaned) map.set(bioguide, cleaned);
    }
  }
  return map;
}

/**
 * Parses `legislators-social-media.yaml` for bioguide -> official social handles.
 */
function parseCongressSocials(yamlText: string): Map<string, SocialLinks> {
  const map = new Map<string, SocialLinks>();
  const blocks = yamlText.split(/\n(?=- id:\s*\n)/);
  for (const block of blocks) {
    const bioMatch = block.match(/^\s+bioguide:\s*([A-Z0-9]+)/m);
    if (!bioMatch) continue;
    const bioguide = bioMatch[1].trim();
    const socials: SocialLinks = {};

    const tw = block.match(/^\s+twitter:\s*(.+)$/m);
    if (tw) {
      const v = unquoteYaml(tw[1]).replace(/^@/, "");
      if (v) socials.twitter = v;
    }
    const fb = block.match(/^\s+facebook:\s*(.+)$/m);
    if (fb) {
      const v = unquoteYaml(fb[1]);
      if (v) socials.facebook = v;
    }
    const ig = block.match(/^\s+instagram:\s*(.+)$/m);
    if (ig) {
      const v = unquoteYaml(ig[1]).replace(/^@/, "");
      if (v) socials.instagram = v;
    }
    const ytId = block.match(/^\s+youtube_id:\s*(.+)$/m);
    const yt = block.match(/^\s+youtube:\s*(.+)$/m);
    if (ytId) {
      const v = unquoteYaml(ytId[1]);
      if (v) socials.youtube = `channel/${v}`;
    } else if (yt) {
      const v = unquoteYaml(yt[1]);
      if (v) socials.youtube = `user/${v}`;
    }

    if (Object.keys(socials).length > 0) {
      map.set(bioguide, socials);
    }
  }
  return map;
}

function* iterateOpenStatesPersonFiles(
  tarBuf: Buffer
): Generator<{ stateCode: string; content: string }> {
  let offset = 0;
  let paxPath: string | null = null;

  while (offset + 512 <= tarBuf.length) {
    const header = tarBuf.subarray(offset, offset + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;

    const nameRaw = header.subarray(0, 100).toString("utf8").replace(/\0.*$/, "");
    const prefixRaw = header.subarray(345, 500).toString("utf8").replace(/\0.*$/, "");
    const sizeOctal = header.subarray(124, 136).toString("utf8").replace(/\0.*$/, "").trim();
    const typeFlag = String.fromCharCode(header[156]);
    const fileSize = Number.parseInt(sizeOctal || "0", 8) || 0;

    offset += 512;
    const dataStart = offset;
    const dataEnd = dataStart + fileSize;
    offset += Math.ceil(fileSize / 512) * 512;

    if (typeFlag === "x") {
      const paxText = tarBuf.subarray(dataStart, dataEnd).toString("utf8");
      const m = paxText.match(/\d+\s+path=([^\n]+)/);
      if (m) paxPath = m[1].trim();
      continue;
    }

    const fullPath = paxPath ?? (prefixRaw ? `${prefixRaw}/${nameRaw}` : nameRaw);
    paxPath = null;

    if (typeFlag === "0" || typeFlag === "\0") {
      const match = fullPath.match(
        /\/data\/([a-z]{2})\/(?:legislature|executive)\/[^/]+\.yml$/i
      );
      if (match) {
        yield {
          stateCode: match[1].toUpperCase(),
          content: tarBuf.subarray(dataStart, dataEnd).toString("utf8"),
        };
      }
    }
  }
}

function parseOpenStatesContact(yamlText: string): {
  name: string;
  address: string | null;
  socials: SocialLinks | null;
} | null {
  const lines = yamlText.split(/\r?\n/);
  let name = "";
  const offices: Array<{ classification: string; address: string | null }> = [];
  const socials: SocialLinks = {};

  let section: "none" | "offices" | "links" | "ids" = "none";
  let curOffice: { classification: string; address: string | null } | null = null;

  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;
    if (!/^\s/.test(line) && !line.startsWith("-")) {
      if (section === "offices" && curOffice) {
        offices.push(curOffice);
        curOffice = null;
      }
      section = "none";
      if (line.startsWith("name:")) {
        name = unquoteYaml(line.slice(5));
      } else if (line.startsWith("offices:")) {
        section = "offices";
      } else if (line.startsWith("links:")) {
        section = "links";
      } else if (line.startsWith("ids:")) {
        section = "ids";
      }
      continue;
    }

    if (section === "offices") {
      const itemM = line.match(/^\s*-\s+([a-z_]+):\s*(.*)$/);
      if (itemM) {
        if (curOffice) offices.push(curOffice);
        curOffice = { classification: "", address: null };
        if (itemM[1] === "classification") curOffice.classification = unquoteYaml(itemM[2]).toLowerCase();
        else if (itemM[1] === "address") curOffice.address = cleanAddress(unquoteYaml(itemM[2]));
        continue;
      }
      const propM = line.match(/^\s+([a-z_]+):\s*(.*)$/);
      if (propM && curOffice) {
        if (propM[1] === "classification") curOffice.classification = unquoteYaml(propM[2]).toLowerCase();
        else if (propM[1] === "address") curOffice.address = cleanAddress(unquoteYaml(propM[2]));
      }
    } else if (section === "links") {
      const urlM = line.match(/^\s*(?:-\s+)?url:\s*(.*)$/);
      if (urlM) {
        extractSocialFromUrl(unquoteYaml(urlM[1]), socials);
      }
    } else if (section === "ids") {
      const idM = line.match(/^\s+(twitter|facebook|instagram|youtube):\s*(.*)$/);
      if (idM) {
        const val = unquoteYaml(idM[2]).replace(/^@/, "");
        if (val) {
          if (idM[1] === "twitter" && !socials.twitter) socials.twitter = val;
          else if (idM[1] === "facebook" && !socials.facebook) socials.facebook = val;
          else if (idM[1] === "instagram" && !socials.instagram) socials.instagram = val;
          else if (idM[1] === "youtube" && !socials.youtube) socials.youtube = val;
        }
      }
    }
  }
  if (section === "offices" && curOffice) offices.push(curOffice);
  if (!name) return null;

  const withAddr = offices.filter((o) => o.address);
  const capitol = withAddr.find((o) => o.classification.includes("capitol"));
  const address = (capitol ?? withAddr[0])?.address ?? null;
  const hasSocial = Object.keys(socials).length > 0;
  if (!address && !hasSocial) return null;

  return { name, address, socials: hasSocial ? socials : null };
}

export async function ingestContactEnrichment(client: Client): Promise<{
  federalAddresses: number;
  federalSocials: number;
  stateEnriched: number;
}> {
  console.log("Fetching Congress office addresses and social handles...");
  const [currRes, socRes] = await Promise.all([
    fetch(LEGISLATORS_CURRENT_URL, { headers: { "User-Agent": "CivicLookupPortal/0.1" } }),
    fetch(LEGISLATORS_SOCIAL_URL, { headers: { "User-Agent": "CivicLookupPortal/0.1" } }),
  ]);
  if (!currRes.ok || !socRes.ok) {
    throw new Error(`Congress YAML fetch failed (${currRes.status}/${socRes.status})`);
  }

  const [addrByBio, socByBio] = [
    parseCongressAddresses(await currRes.text()),
    parseCongressSocials(await socRes.text()),
  ];

  // Batch update federal officials matched by external_ids->>'bioguide'
  const allBios = Array.from(new Set([...addrByBio.keys(), ...socByBio.keys()]));
  const bioArr: string[] = [];
  const addrArr: (string | null)[] = [];
  const socArr: (string | null)[] = [];
  for (const bio of allBios) {
    bioArr.push(bio);
    addrArr.push(addrByBio.get(bio) ?? null);
    socArr.push(socByBio.has(bio) ? JSON.stringify(socByBio.get(bio)) : null);
  }

  const fedRes = await client.query(
    `UPDATE officials o
     SET office_address = COALESCE(t.addr, o.office_address),
         social_links = COALESCE(t.soc::jsonb, o.social_links)
     FROM UNNEST($1::text[], $2::text[], $3::text[]) AS t(bio, addr, soc)
     WHERE o.external_ids->>'bioguide' = t.bio`,
    [bioArr, addrArr, socArr]
  );

  console.log(
    `✓ Updated ${fedRes.rowCount ?? 0} federal legislators (${addrByBio.size} addresses, ${socByBio.size} social records parsed).`
  );

  // State legislators & executives from OpenStates tarball
  console.log("Downloading OpenStates people archive for state office addresses & socials...");
  const tarRes = await fetch(OPENSTATES_TARBALL_URL, {
    headers: { "User-Agent": "CivicLookupPortal/0.1" },
  });
  if (!tarRes.ok) {
    throw new Error(`OpenStates tarball download failed: HTTP ${tarRes.status}`);
  }
  const tarBuf = gunzipSync(Buffer.from(await tarRes.arrayBuffer()));

  const stateBatch: Array<{
    stateCode: string;
    nameLower: string;
    address: string | null;
    socialsJson: string | null;
  }> = [];

  for (const f of iterateOpenStatesPersonFiles(tarBuf)) {
    if (!STATE_BY_ABBR.has(f.stateCode)) continue;
    const parsed = parseOpenStatesContact(f.content);
    if (!parsed) continue;
    stateBatch.push({
      stateCode: f.stateCode,
      nameLower: parsed.name.trim().toLowerCase(),
      address: parsed.address,
      socialsJson: parsed.socials ? JSON.stringify(parsed.socials) : null,
    });
  }

  let stateEnriched = 0;
  const BATCH = 500;
  for (let i = 0; i < stateBatch.length; i += BATCH) {
    const chunk = stateBatch.slice(i, i + BATCH);
    const r = await client.query(
      `UPDATE officials o
       SET office_address = COALESCE(t.addr, o.office_address),
           social_links = COALESCE(t.soc::jsonb, o.social_links)
       FROM jurisdictions j,
            UNNEST($1::char(2)[], $2::text[], $3::text[], $4::text[]) AS t(st, nm, addr, soc)
       WHERE o.jurisdiction_id = j.id
         AND j.level = 'state'
         AND TRIM(j.state_code) = TRIM(t.st)
         AND LOWER(TRIM(o.full_name)) = t.nm`,
      [
        chunk.map((c) => c.stateCode),
        chunk.map((c) => c.nameLower),
        chunk.map((c) => c.address),
        chunk.map((c) => c.socialsJson),
      ]
    );
    stateEnriched += r.rowCount ?? 0;
  }

  console.log(
    `✓ Enriched ${stateEnriched} state officials with Capitol addresses & social links.`
  );

  return {
    federalAddresses: addrByBio.size,
    federalSocials: socByBio.size,
    stateEnriched,
  };
}
