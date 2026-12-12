"use client";

import { FRAME_GOLD, FRAME_NAVY } from "~/lib/scene-art";

interface TypographicFrameProps {
  sceneNumber: number;
  location: string;
  title?: string;
  className?: string;
}

/**
 * Neutral scene card for stories that are not the Odyssey demo: navy ground,
 * gold scene number and heading, drawn in code instead of borrowing stills
 * that belong to another film.
 */
export function TypographicFrame({ sceneNumber, location, title, className = "" }: TypographicFrameProps) {
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden ${className}`}
      style={{ backgroundColor: FRAME_NAVY }}
      role="img"
      aria-label={`Scene ${sceneNumber}: ${location}`}
    >
      <div
        className="pointer-events-none absolute inset-[7%] border"
        style={{ borderColor: "rgba(209,169,92,0.32)" }}
      />
      <span
        className="pointer-events-none absolute select-none font-heading font-bold leading-none"
        style={{ color: "rgba(209,169,92,0.16)", fontSize: "clamp(3.5rem, 26vw, 9rem)" }}
      >
        {sceneNumber}
      </span>
      <span
        className="relative font-heading text-[9px] font-semibold tracking-[0.3em] uppercase"
        style={{ color: FRAME_GOLD }}
      >
        Scene {sceneNumber}
      </span>
      <span
        className="relative mt-1.5 max-w-[86%] text-center font-heading text-[11px] font-semibold tracking-[0.12em] uppercase leading-snug"
        style={{ color: FRAME_GOLD }}
      >
        {location}
      </span>
      {title && (
        <span className="relative mt-2 max-w-[80%] truncate text-center text-[10px] tracking-wide text-white/50">
          {title}
        </span>
      )}
    </div>
  );
}
