"use client";

import { useState } from "react";
import { Play } from "lucide-react";

/**
 * Lightweight YouTube embed. Shows the video thumbnail + a play button, and only
 * loads the (heavy) YouTube iframe once the viewer clicks play — so it never
 * slows the initial page load. 16:9.
 */
export function YouTubeFacade({ id, title }: { id: string; title: string }) {
  const [play, setPlay] = useState(false);
  const thumb = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-navy-900/10 bg-navy-950 shadow-[0_26px_60px_-34px_rgba(11,31,75,0.45)]">
      {play ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlay(true)}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 h-full w-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumb}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <span className="absolute inset-0 bg-navy-950/25 transition-colors group-hover:bg-navy-950/10" />
          <span className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold-400 text-navy-950 shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-transform group-hover:scale-110">
            <Play className="size-7 translate-x-0.5" fill="currentColor" />
          </span>
        </button>
      )}
    </div>
  );
}
