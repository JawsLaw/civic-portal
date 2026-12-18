"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  MessageSquare,
  ShieldCheck,
  X,
} from "lucide-react";

type FeedbackCategory = "Bug" | "Data Issue" | "Idea";

const CATEGORIES: FeedbackCategory[] = ["Bug", "Data Issue", "Idea"];
const MAX_IMAGES = 2;
const MAX_DIMENSION = 1280;

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image file."));
      el.src = objectUrl;
    });

    let { width, height } = img;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    // Prefer compact WebP, falling back to JPEG if browser lacks WebP encoding
    let dataUrl = canvas.toDataURL("image/webp", 0.78);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    }
    // If still large, step quality down once
    if (dataUrl.length > 620_000) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.62);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface PreAlphaFeedbackWidgetProps {
  enabled: boolean;
}

export function PreAlphaFeedbackWidget({
  enabled,
}: PreAlphaFeedbackWidgetProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("Bug");
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "submitting" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [tuckedOnMobile, setTuckedOnMobile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Mobile Extended-to-Compact FAB pattern: show full "Feedback" label for 2.5s
  // on arrival (or when scrolled back to top), then tuck into a compact yellow
  // speech-tab icon while reading so it stays 1-tap accessible without blocking content.
  useEffect(() => {
    if (!enabled) return;
    if (open) {
      setTuckedOnMobile(false);
      return;
    }

    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleTuck = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (window.innerWidth < 768) {
          setTuckedOnMobile(true);
        }
      }, 2500);
    };

    if (window.innerWidth < 768) {
      scheduleTuck();
    }

    const onScroll = () => {
      if (window.innerWidth >= 768) {
        setTuckedOnMobile(false);
        return;
      }
      if (window.scrollY > 60) {
        if (idleTimer) clearTimeout(idleTimer);
        setTuckedOnMobile(true);
      } else if (window.scrollY < 24) {
        setTuckedOnMobile(false);
        scheduleTuck();
      }
    };

    const onResize = () => {
      if (window.innerWidth >= 768) {
        if (idleTimer) clearTimeout(idleTimer);
        setTuckedOnMobile(false);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      if (idleTimer) clearTimeout(idleTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [enabled, open]);

  if (!enabled) return null;

  const addImageFiles = async (files: FileList | File[]) => {
    setError(null);
    const remaining = MAX_IMAGES - attachments.length;
    if (remaining <= 0) {
      setError(`You can attach up to ${MAX_IMAGES} screenshots per note.`);
      return;
    }

    const imageFiles = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, remaining);

    if (imageFiles.length === 0) {
      setError("Please choose a PNG, JPEG, or WebP screenshot.");
      return;
    }

    try {
      const encoded = await Promise.all(
        imageFiles.map((f) => compressImageFileToDataUrl(f))
      );
      setAttachments((prev) => [...prev, ...encoded].slice(0, MAX_IMAGES));
    } catch {
      setError("Could not process that image. Please try another screenshot.");
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) pastedImages.push(file);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      await addImageFiles(pastedImages);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      setError("Please add a brief note before sending.");
      return;
    }

    setStatus("submitting");
    setError(null);

    try {
      // Strictly send pathname only (never query strings like ?j=... or addresses)
      const pagePath =
        typeof window !== "undefined" ? window.location.pathname : "/";

      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        body: JSON.stringify({
          category,
          message: trimmed,
          pagePath,
          attachments: attachments.length > 0 ? attachments : undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatus("idle");
        setError(data.error ?? "Could not send feedback right now.");
        return;
      }

      setMessage("");
      setAttachments([]);
      setStatus("sent");
    } catch {
      setStatus("idle");
      setError("Network error while sending feedback. Please try again.");
    }
  };

  const resetAndClose = () => {
    setOpen(false);
    setStatus("idle");
    setError(null);
  };

  const isCompact = tuckedOnMobile && !open;

  return (
    <div
      className={`fixed z-50 flex flex-col items-end transition-[transform,opacity] duration-300 ease-out ${
        isCompact
          ? "bottom-4 right-3 md:bottom-5 md:right-5"
          : "bottom-5 right-5"
      }`}
    >
      {/* Compact Popover Card above the yellow speech-tab */}
      {open && (
        <div
          role="dialog"
          aria-label="Alpha feedback"
          className="mb-3 w-[calc(100vw-2.5rem)] max-w-[350px] rounded-xl border-2 border-[#0F172A] dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-neutral-100 shadow-[4px_4px_0_#0F172A] dark:shadow-[0_14px_40px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 bg-[#FEF9C3] dark:bg-[#141417] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#FACC15] border border-[#0F172A] text-[#0F172A]">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold tracking-tight text-[#0F172A] dark:text-[#FACC15]">
                Alpha Feedback
              </span>
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Close feedback panel"
              className="rounded p-1 text-slate-600 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {status === "sent" ? (
            <div className="p-5 text-center space-y-3">
              <CheckCircle2
                className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mx-auto"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  Feedback received — thank you!
                </p>
                <p className="text-xs text-slate-600 dark:text-neutral-400">
                  Stored anonymously with zero IP, cookie, or search data.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="rounded-md border border-slate-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  Send another
                </button>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="rounded-md bg-[#FACC15] hover:bg-[#FDE047] border-2 border-[#0F172A] px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-[2px_2px_0_#0F172A] transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
              {/* Category Pills */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-neutral-400">
                  Category
                </span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Feedback category">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        aria-pressed={active}
                        className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                          active
                            ? "bg-[#FACC15] text-[#0F172A] border-[#0F172A] shadow-[1px_1px_0_#0F172A]"
                            : "bg-slate-50 dark:bg-[#141417] text-slate-700 dark:text-neutral-300 border-slate-300 dark:border-neutral-700 hover:border-slate-500 dark:hover:border-neutral-500"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message Textarea (supports Ctrl+V image paste) */}
              <div className="space-y-1">
                <label
                  htmlFor="prealpha-feedback-message"
                  className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-neutral-400"
                >
                  Message
                </label>
                <textarea
                  id="prealpha-feedback-message"
                  rows={3}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onPaste={handlePaste}
                  placeholder="Describe a bug, inaccurate data, or idea… (you can also paste a screenshot with Ctrl+V)"
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#0c0c0b] px-3 py-2 text-base sm:text-xs text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-[#0F172A] dark:focus:border-[#FACC15] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 resize-none"
                />
              </div>

              {/* Optional Image Attachments */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) {
                        void addImageFiles(e.target.files);
                        e.target.value = "";
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={attachments.length >= MAX_IMAGES}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141417] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-[#1c1c20] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Attach image ({attachments.length}/{MAX_IMAGES})
                    </span>
                  </button>
                  <span className="text-[11px] text-slate-500 dark:text-neutral-500">
                    Optional · auto-resized
                  </span>
                </div>

                {attachments.length > 0 && (
                  <div className="flex items-center gap-2">
                    {attachments.map((src, idx) => (
                      <div
                        key={`att-${idx}`}
                        className="relative h-14 w-20 rounded-md overflow-hidden border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-black"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`Screenshot attachment ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remove screenshot ${idx + 1}`}
                          className="absolute top-0.5 right-0.5 rounded-full bg-black/75 p-0.5 text-white hover:bg-black"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Explicit Zero-Data Privacy Notice */}
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/[0.07] px-2.5 py-2 text-[11px] text-emerald-900 dark:text-emerald-200/90 leading-snug">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  No IP address, cookies, user agent, or search history are
                  attached. Please do not include street addresses or personal
                  info.
                </p>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={status === "submitting" || !message.trim()}
                  className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] border-2 border-[#0F172A] px-4 py-1.5 text-xs font-bold text-[#0F172A] shadow-[2px_2px_0_#0F172A] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#0F172A] disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color]"
                >
                  {status === "submitting" ? "Sending…" : "Send"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Persistent Yellow Speech-Tab Trigger Button (Extended -> Compact on mobile) */}
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (status === "sent") setStatus("idle");
        }}
        aria-expanded={open}
        aria-label="Open alpha feedback form"
        title="Send anonymous feedback"
        className={`inline-flex h-[38px] items-center justify-center rounded-[10px_10px_2px_10px] border-2 border-[#0F172A] bg-[#FACC15] hover:bg-[#FDE047] text-xs font-bold text-[#0F172A] shadow-[2px_2px_0_#0F172A] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#0F172A] transition-[transform,background-color,padding] duration-300 ease-out ${
          isCompact
            ? "px-2.5 md:px-3.5 opacity-90 hover:opacity-100 md:opacity-100"
            : "px-3.5 opacity-100"
        }`}
      >
        <MessageSquare
          className="h-4 w-4 stroke-[2.25] shrink-0"
          aria-hidden="true"
        />
        <span
          className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-out ${
            isCompact
              ? "max-w-0 opacity-0 ml-0 md:max-w-[90px] md:opacity-100 md:ml-2"
              : "max-w-[90px] opacity-100 ml-2"
          }`}
        >
          Feedback
        </span>
      </button>
    </div>
  );
}
