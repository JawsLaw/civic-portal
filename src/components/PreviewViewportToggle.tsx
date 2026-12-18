"use client";

import { useEffect, useRef, useState } from "react";
import { Monitor, Smartphone, X } from "lucide-react";

interface PreviewViewportToggleProps {
  isPreviewDeployment: boolean;
}

export function PreviewViewportToggle({
  isPreviewDeployment,
}: PreviewViewportToggleProps) {
  const [inIframe, setInIframe] = useState(true);
  const [mobileMode, setMobileMode] = useState(false);
  const [frameSrc, setFrameSrc] = useState<string>("");
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }
  }, []);

  useEffect(() => {
    if (!mobileMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        exitMobileMode();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileMode]);

  if (!isPreviewDeployment || inIframe) {
    return null;
  }

  const enterMobileMode = () => {
    setFrameSrc(window.location.href);
    setMobileMode(true);
  };

  const exitMobileMode = () => {
    try {
      const iframeHref = iframeRef.current?.contentWindow?.location?.href;
      if (iframeHref && iframeHref !== window.location.href) {
        window.location.href = iframeHref;
        return;
      }
    } catch {
      // Ignore cross-origin access errors
    }
    setMobileMode(false);
  };

  return (
    <>
      {/* Bottom-left Preview-only Viewport Switcher (desktop viewports only) */}
      {!mobileMode && (
        <div
          role="group"
          aria-label="Preview viewport toggle"
          className="hidden md:inline-flex fixed bottom-4 left-4 z-40 items-center gap-1 rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white/95 dark:bg-[#141412]/95 backdrop-blur-md p-1 shadow-lg text-xs"
        >
          <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#6f6a60] dark:text-[#9c968b] select-none">
            Preview
          </span>
          <button
            type="button"
            aria-pressed={!mobileMode}
            className="inline-flex items-center gap-1 rounded-md bg-[#edf6f6] dark:bg-amber-500/15 border border-[#b6d8da] dark:border-amber-500/35 px-2.5 py-1 font-semibold text-[#0f5257] dark:text-amber-300 cursor-default"
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            aria-pressed={mobileMode}
            onClick={enterMobileMode}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium text-[#4c4942] dark:text-[#b8b3a8] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:bg-[#f3efe7] dark:hover:bg-[#1c1b18] transition-colors cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mobile</span>
          </button>
        </div>
      )}

      {/* Interactive 390px Mobile Frame Overlay (real CSS mobile breakpoints) */}
      {mobileMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile 390px preview viewport"
          className="fixed inset-0 z-50 flex flex-col items-center bg-[#09090b]/95 backdrop-blur-sm p-3 sm:p-4"
        >
          <div className="w-full max-w-3xl flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-[#f5f3ee]">
            <div className="inline-flex items-center gap-2">
              <span className="rounded bg-amber-500/15 border border-amber-500/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Preview Build
              </span>
              <span className="text-[#b8b3a8]">
                Live Mobile Viewport (390px · real mobile breakpoints)
              </span>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg border border-[#2b2924] bg-[#141412] p-1">
              <button
                type="button"
                onClick={exitMobileMode}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium text-[#b8b3a8] hover:text-[#f5f3ee] hover:bg-[#1c1b18] transition-colors cursor-pointer"
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                aria-pressed={true}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/35 px-2.5 py-1 font-semibold text-amber-300 cursor-default"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mobile (390px)</span>
              </button>
              <button
                type="button"
                onClick={exitMobileMode}
                aria-label="Exit mobile preview"
                className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#9c968b] hover:text-[#f5f3ee] hover:bg-[#1c1b18] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 w-full max-w-[406px] max-h-[856px] rounded-[28px] border-[6px] border-[#262522] bg-[#0c0c0b] shadow-2xl overflow-hidden">
            <iframe
              ref={iframeRef}
              src={frameSrc}
              title="Civic Lookup Portal Mobile Preview (390px)"
              className="w-full h-full border-0 bg-transparent"
            />
          </div>
        </div>
      )}
    </>
  );
}
