import { notFound } from "next/navigation";
import { getBillDetailBySlug } from "@/lib/votes-service";
import { buildJurisdictionParam, parseJurisdictionParam } from "@/lib/format";
import { BillRollCallView } from "@/components/BillRollCallView";

export const dynamic = "force-dynamic";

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

  const bill = await getBillDetailBySlug(slug);
  if (!bill) {
    notFound();
  }

  const safeFromParam = buildJurisdictionParam(parseJurisdictionParam(rawFrom));

  return <BillRollCallView bill={bill} fromParam={safeFromParam} />;
}
