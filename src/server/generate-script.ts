import { createServerFn } from "@tanstack/react-start";
import { adaptStoryToScript } from "~/lib/adapt-story";
import { ODYSSEY_CYCLOPS } from "~/lib/odyssey-script";
import type { Script } from "~/lib/odyssey-script";

export type { Scene, Script } from "~/lib/odyssey-script";

let lastScript: Script | null = null;

export function getLastScript(): Script | null {
  return lastScript;
}

// ── Server function ──

export const generateScript = createServerFn()
  .validator((data: unknown) => {
    const { prompt } = data as { prompt?: string };
    return { prompt: prompt?.trim() || "" };
  })
  .handler(async ({ data }) => {
    // Simulate a brief processing delay for UX (shows progress)
    await new Promise((resolve) => setTimeout(resolve, 1500));

    let script: Script;

    if (
      !data.prompt ||
      data.prompt.toLowerCase().includes("odyssey") ||
      data.prompt.toLowerCase().includes("cyclops") ||
      data.prompt.toLowerCase().includes("odysseus") ||
      data.prompt.toLowerCase().includes("polyphemus") ||
      data.prompt.toLowerCase().includes("siren") ||
      data.prompt.toLowerCase().includes("ithaca")
    ) {
      // Return the pre-crafted Odyssey masterpiece
      script = ODYSSEY_CYCLOPS;
    } else {
      // Deterministic adaptation of the pasted story (no model, no network)
      script = adaptStoryToScript(data.prompt);
    }

    // Store for next pipeline stages
    lastScript = script;

    return script;
  });
