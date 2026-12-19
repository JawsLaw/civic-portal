import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const newsreader = localFont({
  src: "./fonts/newsreader-latin.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-newsreader",
  display: "swap",
});
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PreAlphaErrorReporter } from "@/components/PreAlphaErrorReporter";
import { PreAlphaFeedbackWidget } from "@/components/PreAlphaFeedbackWidget";
import { PreviewViewportToggle } from "@/components/PreviewViewportToggle";
import { getDbMode } from "@/lib/db";
import { isPreAlphaErrorLoggingEnabled } from "@/lib/prealpha-errors";

export const metadata: Metadata = {
  title: "Civic Lookup Portal — Neutral Public Official Directory",
  description:
    "Look up your federal, circuit & supreme court, state, county, and municipal officials by ZIP code, transient street address, or map — plus compare roll-call votes, checks & balances, and district maps with zero user data retained.",
};

// Strictly client-side theme hydration from localStorage (never sent to server; no cookies).
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = window.localStorage.getItem("civic_portal_theme");
    var root = document.documentElement;
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (stored === "dark") {
      root.setAttribute("data-theme", "dark");
      root.classList.add("dark");
    } else if (stored === "light") {
      root.setAttribute("data-theme", "light");
      root.classList.remove("dark");
    } else {
      root.removeAttribute("data-theme");
      root.classList.toggle("dark", !!prefersDark);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const dbMode = getDbMode();
  const prealphaLoggingEnabled = isPreAlphaErrorLoggingEnabled();
  const isPreviewDeployment = process.env.VERCEL_ENV === "preview";

  return (
    <html lang="en" className={newsreader.variable} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta
          name="theme-color"
          content="#faf8f4"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#0c0c0b"
          media="(prefers-color-scheme: dark)"
        />
        <meta name="darkreader-lock" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#0f5257] dark:focus:bg-amber-500 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white dark:focus:text-[#0c0c0b] focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-white"
        >
          Skip to main content
        </a>
        <SiteHeader prealphaLoggingEnabled={prealphaLoggingEnabled} />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 focus:outline-none"
        >
          <PreAlphaErrorReporter enabled={prealphaLoggingEnabled}>
            {children}
          </PreAlphaErrorReporter>
        </main>
        <SiteFooter
          dbMode={dbMode}
          prealphaLoggingEnabled={prealphaLoggingEnabled}
        />
        <PreAlphaFeedbackWidget enabled={prealphaLoggingEnabled} />
        <PreviewViewportToggle isPreviewDeployment={isPreviewDeployment} />
      </body>
    </html>
  );
}
