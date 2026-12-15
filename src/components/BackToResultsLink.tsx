"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buildJurisdictionParam } from "@/lib/format";

const SESSION_STORAGE_KEY = "civic_portal_public_jurisdictions";

interface BackToResultsLinkProps {
  fromParam: string;
}

export function BackToResultsLink({ fromParam }: BackToResultsLinkProps) {
  const [resolvedHref, setResolvedHref] = useState(
    fromParam ? `/?j=${encodeURIComponent(fromParam)}` : "/"
  );

  useEffect(() => {
    if (fromParam) {
      setResolvedHref(`/?j=${encodeURIComponent(fromParam)}`);
      return;
    }
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { jurisdictionIds?: number[] };
      if (
        Array.isArray(parsed.jurisdictionIds) &&
        parsed.jurisdictionIds.length > 0
      ) {
        const param = buildJurisdictionParam(parsed.jurisdictionIds);
        if (param) {
          setResolvedHref(`/?j=${encodeURIComponent(param)}`);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [fromParam]);

  return (
    <Link
      href={resolvedHref}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white transition-colors"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span>Back to lookup results</span>
    </Link>
  );
}
