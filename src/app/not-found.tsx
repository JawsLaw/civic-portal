import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <section className="bg-white dark:bg-[#0b0b0c] border border-slate-200 dark:border-neutral-800 rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto my-12">
      <h1 className="text-xl font-semibold text-slate-900 dark:text-neutral-100">
        Public Record Not Found
      </h1>
      <p className="text-sm text-slate-600 dark:text-neutral-400">
        The requested official profile or page could not be found in our public
        civic directory.
      </p>
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-neutral-200 px-4 py-2 text-sm font-medium text-white dark:text-neutral-950 hover:bg-slate-800 dark:hover:bg-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return to Civic Lookup</span>
        </Link>
      </div>
    </section>
  );
}
