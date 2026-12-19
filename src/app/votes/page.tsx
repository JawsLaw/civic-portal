import { unstable_cache } from "next/cache";
import { parseOfficialIdsParam } from "@/lib/format";
import {
  compareOfficialsVotes,
  getChecksAndBalancesFeed,
  listComparableLegislators,
  listRecentBills,
} from "@/lib/votes-service";
import { VoteExplorerClient } from "@/components/VoteExplorerClient";

export const revalidate = 3600;

const getCachedComparableLegislators = unstable_cache(
  async () => listComparableLegislators(),
  ["votes-comparable-legislators-v1"],
  { revalidate: 3600 }
);

const getCachedRecentBills = unstable_cache(
  async () => listRecentBills({ limit: 200 }),
  ["votes-recent-bills-v2"],
  { revalidate: 3600 }
);

const getCachedChecksAndBalances = unstable_cache(
  async () => getChecksAndBalancesFeed(),
  ["votes-checks-balances-v4"],
  { revalidate: 3600 }
);

interface VotesPageProps {
  searchParams: Promise<{
    o?: string | string[];
    tab?: string | string[];
  }>;
}

export default async function VotesPage({ searchParams }: VotesPageProps) {
  const resolved = await searchParams;
  const rawO = Array.isArray(resolved.o) ? resolved.o[0] : resolved.o;
  const rawTab = Array.isArray(resolved.tab) ? resolved.tab[0] : resolved.tab;

  const officialIds = parseOfficialIdsParam(rawO, 6);

  const [directoryRes, comparisonRes, billsRes, checksRes] = await Promise.all([
    getCachedComparableLegislators(),
    compareOfficialsVotes(officialIds),
    getCachedRecentBills(),
    getCachedChecksAndBalances(),
  ]);

  const initialTab: "compare" | "bills" | "checks" =
    rawTab === "bills" ? "bills" : rawTab === "checks" ? "checks" : "compare";

  return (
    <VoteExplorerClient
      directory={directoryRes.officials}
      initialComparison={comparisonRes}
      initialBills={billsRes.bills}
      totalBillsCount={billsRes.totalBills}
      crossChamberBillsCount={billsRes.crossChamberCount}
      checksAndBalances={checksRes}
      initialTab={initialTab}
    />
  );
}
