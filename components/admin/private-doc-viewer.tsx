"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, Loader2, X, ExternalLink } from "lucide-react";
import { viewPrivateDoc } from "@/app/admin/(protected)/registrations/actions";
import type { DocKind } from "@/lib/storage/docs";

/**
 * Views a private document (Aadhaar / payment screenshot) in an in-page modal
 * so the admin can verify it without leaving the review screen. On click we
 * fetch a SHORT-LIVED presigned URL (never rendered into page HTML), then show
 * the image inline — or a PDF in an iframe. A reliable "Open in new tab" link
 * is offered too (a plain anchor, which — unlike window.open(..,"noopener") —
 * actually lands the document in the new tab).
 */
export function PrivateDocViewer({
  playerId,
  kind,
  label,
}: {
  playerId: string;
  kind: DocKind | "aadhaar_back";
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<{ url: string; isPdf: boolean } | null>(null);

  const close = useCallback(() => setDoc(null), []);

  // Close on Escape + lock background scroll while the modal is open.
  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [doc, close]);

  async function open() {
    setError(null);
    setBusy(true);
    try {
      const res = await viewPrivateDoc(playerId, kind);
      if (res.url) {
        setDoc({ url: res.url, isPdf: Boolean(res.isPdf) });
      } else {
        setError(res.error ?? "Could not open the document.");
      }
    } catch {
      setError("Could not open the document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />}
        {label}
      </button>
      {error && <span className="text-xs text-[var(--closed)]">{error}</span>}

      {doc && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={close}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-black/80 p-4 backdrop-blur-sm"
        >
          {/* Toolbar */}
          <div
            className="flex w-full max-w-4xl items-center justify-between gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-mono text-[11px] tracking-[0.16em] text-white/80 uppercase">
              {label}
            </span>
            <div className="flex items-center gap-2">
              <a
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-sm border border-white/30 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white/10"
              >
                <ExternalLink className="size-3.5" /> Open in new tab
              </a>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="inline-flex items-center gap-1.5 rounded-sm border border-white/30 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white/10"
              >
                <X className="size-3.5" /> Close
              </button>
            </div>
          </div>

          {/* Content */}
          <div
            className="flex max-h-[82vh] w-full max-w-4xl flex-1 items-center justify-center overflow-auto rounded-lg bg-white/5"
            onClick={(e) => e.stopPropagation()}
          >
            {doc.isPdf ? (
              <iframe
                src={doc.url}
                title={label}
                className="h-[82vh] w-full rounded-lg bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={doc.url}
                alt={label}
                className="max-h-[82vh] w-auto max-w-full rounded-lg object-contain"
              />
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
