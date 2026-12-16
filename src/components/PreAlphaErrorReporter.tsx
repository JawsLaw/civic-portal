"use client";

import React, { useEffect } from "react";
import {
  normalizeRoutePattern,
  scrubPiiText,
  type BrowserFamily,
  type PreAlphaErrorKind,
  type ThemeMode,
} from "@/lib/pii-scrub";

const MAX_REPORTS_PER_PAGE = 5;

function detectCoarseBrowserFamily(): BrowserFamily {
  if (typeof navigator === "undefined") return "Other";
  const ua = navigator.userAgent;
  if (/Edg\//i.test(ua)) return "Edge";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return "Safari";
  return "Other";
}

function detectThemeMode(): ThemeMode {
  try {
    const stored = window.localStorage.getItem("civic_portal_theme");
    if (stored === "light" || stored === "dark") return stored;
    return "system";
  } catch {
    return "unknown";
  }
}

function isHydrationErrorText(text: string): boolean {
  return /hydration|hydrating|didn't match|did not match|text content does not match|data-darkreader/i.test(
    text
  );
}

function isThirdPartyWebViewNoise(message: string, stack?: string): boolean {
  const combined = `${message}\n${stack ?? ""}`;
  return /iabjs:\/\/|Java object is gone|navigation_performance_logger|chrome-extension:\/\/|moz-extension:\/\//i.test(
    combined
  );
}

const sentSignatures = new Set<string>();

function sendAnonymizedError(
  enabled: boolean,
  errorKind: PreAlphaErrorKind,
  rawMessage: string,
  rawStack?: string
) {
  if (!enabled || typeof window === "undefined") return;
  if (sentSignatures.size >= MAX_REPORTS_PER_PAGE) return;

  const message = scrubPiiText(rawMessage || "Unknown error", 400);
  const stack = rawStack ? scrubPiiText(rawStack, 1200) : undefined;
  const route = normalizeRoutePattern(window.location.pathname);
  const sig = `${errorKind}:${route}:${message.slice(0, 120)}`;

  if (sentSignatures.has(sig)) return;
  sentSignatures.add(sig);

  const payload = JSON.stringify({
    errorKind,
    route,
    message,
    stack,
    browserFamily: detectCoarseBrowserFamily(),
    themeMode: detectThemeMode(),
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/prealpha-errors", blob);
      return;
    }
    void fetch("/api/prealpha-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
      credentials: "omit",
    });
  } catch {
    // Never throw from telemetry reporting
  }
}

interface BoundaryProps {
  enabled: boolean;
  children: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class NeutralErrorBoundary extends React.Component<
  BoundaryProps,
  BoundaryState
> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const kind: PreAlphaErrorKind = isHydrationErrorText(error.message)
      ? "hydration_mismatch"
      : "react_boundary";
    sendAnonymizedError(
      this.props.enabled,
      kind,
      error.message || "React render error",
      info.componentStack || error.stack
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="bg-white dark:bg-[#0b0b0c] border border-slate-200 dark:border-neutral-800 rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto my-12">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-neutral-100">
            Display Error Encountered
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            This page encountered a rendering error.{" "}
            {this.props.enabled
              ? "An anonymous technical stack trace (with zero location or personal data) was logged for alpha debugging."
              : "Please reload the page to try again."}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 dark:bg-neutral-200 px-4 py-2 text-sm font-medium text-white dark:text-neutral-950 hover:bg-slate-800 dark:hover:bg-white transition-colors"
          >
            Reload Page
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

export function PreAlphaErrorReporter({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!enabled) return;

    const handleWindowError = (event: ErrorEvent) => {
      const msg = event.message || event.error?.message || "Runtime error";
      const stack =
        event.error instanceof Error ? event.error.stack : undefined;
      // Ignore generic cross-origin browser extension noise and Android in-app WebView scripts
      if (
        (!stack && /^script error\.?$/i.test(msg.trim())) ||
        isThirdPartyWebViewNoise(msg, stack)
      ) {
        return;
      }
      const kind: PreAlphaErrorKind = isHydrationErrorText(msg)
        ? "hydration_mismatch"
        : "runtime_error";
      sendAnonymizedError(enabled, kind, msg, stack);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === "string"
            ? reason
            : "Unhandled promise rejection";
      const stack = reason instanceof Error ? reason.stack : undefined;
      if (isThirdPartyWebViewNoise(msg, stack)) {
        return;
      }
      sendAnonymizedError(enabled, "unhandled_rejection", msg, stack);
    };

    // Intercept React hydration warnings printed to console.error (non-destructive)
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      try {
        const joined = args
          .map((arg) =>
            arg instanceof Error
              ? `${arg.message}\n${arg.stack ?? ""}`
              : typeof arg === "string"
                ? arg
                : ""
          )
          .filter(Boolean)
          .join(" ");

        if (isHydrationErrorText(joined)) {
          sendAnonymizedError(
            enabled,
            "hydration_mismatch",
            joined.slice(0, 400),
            joined.length > 400 ? joined.slice(400, 1600) : undefined
          );
        }
      } catch {
        // Never disrupt console.error
      }
      originalConsoleError.apply(console, args);
    };

    window.addEventListener("error", handleWindowError);
    window.addEventListener("unhandledrejection", handleRejection);

    return () => {
      console.error = originalConsoleError;
      window.removeEventListener("error", handleWindowError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, [enabled]);

  return (
    <NeutralErrorBoundary enabled={enabled}>{children}</NeutralErrorBoundary>
  );
}
