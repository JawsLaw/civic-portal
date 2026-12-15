import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PreAlphaErrorReporter } from "@/components/PreAlphaErrorReporter";
import { PreAlphaFeedbackWidget } from "@/components/PreAlphaFeedbackWidget";
import { getDbMode } from "@/lib/db";
import { isPreAlphaErrorLoggingEnabled } from "@/lib/prealpha-errors";

export const metadata: Metadata = {
  title: "Civic Lookup Portal — Neutral Public Official Directory",
  description:
    "Look up your federal, state, and top-level municipal (mayor) officials by ZIP code or transient street address. Zero user data retained or sold.",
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

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="darkreader-lock" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col font-sans">
        <SiteHeader prealphaLoggingEnabled={prealphaLoggingEnabled} />
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8">
          <PreAlphaErrorReporter enabled={prealphaLoggingEnabled}>
            {children}
          </PreAlphaErrorReporter>
        </main>
        <SiteFooter
          dbMode={dbMode}
          prealphaLoggingEnabled={prealphaLoggingEnabled}
        />
        <PreAlphaFeedbackWidget enabled={prealphaLoggingEnabled} />
      </body>
    </html>
  );
}
