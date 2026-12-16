import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { getBillDetailBySlug } from "@/lib/votes-service";
import { buildJurisdictionParam, parseJurisdictionParam } from "@/lib/format";
import { BillRollCallView } from "@/components/BillRollCallView";

export const revalidate = 3600;

const getCachedBillDetailBySlug = unstable_cache(
  async (slug: string) => getBillDetailBySlug(slug),
  ["bill-detail-slug-v1"],
  { revalidate: 3600 }
);

interface BillDetailPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}

export default async function BillDetailPage({
  params,
  searchParams,
}: BillDetailPageProps) {
  const { slug } = await params;
  const resolvedSearchParams = await searchParams;
  const rawFrom = Array.isArray(resolvedSearchParams.from)
    ? resolvedSearchParams.from[0]
    : resolvedSearchParams.from;

  const bill = await getCachedBillDetailBySlug(slug);
  if (!bill) {
    notFound();
  }

  const safeFromParam = buildJurisdictionParam(parseJurisdictionParam(rawFrom));

  return <BillRollCallView bill={bill} fromParam={safeFromParam} />;
}
