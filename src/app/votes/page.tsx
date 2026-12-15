import { parseOfficialIdsParam } from "@/lib/format";
import {
  compareOfficialsVotes,
  listComparableLegislators,
  listRecentBills,
} from "@/lib/votes-service";
import { VoteExplorerClient } from "@/components/VoteExplorerClient";

export const dynamic = "force-dynamic";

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

  const [directoryRes, comparisonRes, billsRes] = await Promise.all([
    listComparableLegislators(),
    compareOfficialsVotes(officialIds),
    listRecentBills({ limit: 200 }),
  ]);

  const initialTab: "compare" | "bills" =
    rawTab === "bills" ? "bills" : "compare";

  return (
    <VoteExplorerClient
      directory={directoryRes.officials}
      initialComparison={comparisonRes}
      initialBills={billsRes.bills}
      totalBillsCount={billsRes.totalBills}
      crossChamberBillsCount={billsRes.crossChamberCount}
      initialTab={initialTab}
    />
  );
}
