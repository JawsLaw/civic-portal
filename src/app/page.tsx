import { getOfficialsByJurisdictionIds } from "@/lib/civic-service";
import { buildJurisdictionParam, parseJurisdictionParam } from "@/lib/format";
import { CivicLookupPortal } from "@/components/CivicLookupPortal";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ j?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedParams = await searchParams;
  const rawJ = Array.isArray(resolvedParams.j)
    ? resolvedParams.j[0]
    : resolvedParams.j;

  const ids = parseJurisdictionParam(rawJ);
  const initialResults =
    ids.length > 0 ? await getOfficialsByJurisdictionIds(ids) : null;
  const canonicalParam = ids.length > 0 ? buildJurisdictionParam(ids) : "";

  return (
    <CivicLookupPortal
      initialResults={initialResults}
      initialJurisdictionParam={canonicalParam}
    />
  );
}
