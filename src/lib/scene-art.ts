// Scene art for scripts that are not the Odyssey demo.
//
// The Odyssey demo keeps its generated stills. Every other story gets a
// neutral typographic frame drawn in code (navy ground, gold scene number and
// heading) — honest about there being no art yet, rather than showing a
// Cyclops' cave behind a keeper's diary.

import { ODYSSEY_CYCLOPS } from "./odyssey-script";
import type { Script } from "./odyssey-script";

export const FRAME_NAVY = "#1a1a2e";
export const FRAME_GOLD = "#d1a95c";

/** True only for the pre-crafted Odyssey demo script. */
export function isOdysseyScript(script: Script | null | undefined): boolean {
  if (!script || !Array.isArray(script.scenes) || script.scenes.length === 0) return false;
  return (
    script.title === ODYSSEY_CYCLOPS.title &&
    script.scenes.length === ODYSSEY_CYCLOPS.scenes.length &&
    script.scenes[0]?.location === ODYSSEY_CYCLOPS.scenes[0]?.location
  );
}

export interface TypographicFrameOptions {
  sceneNumber: number;
  location: string;
  title?: string;
  width: number;
  height: number;
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  template: (px: number) => string
): number {
  let px = size;
  ctx.font = template(px);
  while (px > 8 && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = template(px);
  }
  return px;
}

/** Draws the same neutral frame the storyboard shows, onto a canvas. */
export function drawTypographicFrame(
  ctx: CanvasRenderingContext2D,
  { sceneNumber, location, title, width, height }: TypographicFrameOptions
): void {
  ctx.fillStyle = FRAME_NAVY;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width / 2,
    height * 0.42,
    0,
    width / 2,
    height * 0.42,
    width * 0.7
  );
  glow.addColorStop(0, "rgba(209,169,92,0.10)");
  glow.addColorStop(1, "rgba(26,26,46,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(209,169,92,0.35)";
  ctx.lineWidth = Math.max(1, height * 0.002);
  ctx.strokeRect(width * 0.06, height * 0.1, width * 0.88, height * 0.8);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "rgba(209,169,92,0.16)";
  fitFont(ctx, String(sceneNumber), width * 0.5, Math.round(height * 0.55), (px) => `bold ${px}px Cinzel, Georgia, serif`);
  ctx.fillText(String(sceneNumber), width / 2, height * 0.46);

  ctx.fillStyle = FRAME_GOLD;
  ctx.font = `600 ${Math.round(height * 0.028)}px Cinzel, Georgia, serif`;
  ctx.fillText(`SCENE ${sceneNumber}`, width / 2, height * 0.24);

  const heading = location.toUpperCase();
  fitFont(ctx, heading, width * 0.78, Math.round(height * 0.045), (px) => `600 ${px}px Cinzel, Georgia, serif`);
  ctx.fillText(heading, width / 2, height * 0.7);

  if (title) {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    fitFont(ctx, title, width * 0.7, Math.round(height * 0.026), (px) => `${px}px Inter, system-ui, sans-serif`);
    ctx.fillText(title, width / 2, height * 0.79);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}
