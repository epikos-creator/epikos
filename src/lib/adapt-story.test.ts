import { describe, expect, test } from "bun:test";
import { adaptStoryToScript, BANNED_CHARACTER_LABELS, BANNED_PHRASES } from "./adapt-story";
import { ODYSSEY_CYCLOPS } from "./odyssey-script";
import { isOdysseyScript } from "./scene-art";

const LIGHTHOUSE = `Ada Havers came back to the island in October to bury her grandfather. He had kept the North Light for forty years, and now the station and its iron lamp belonged to her. The solicitor handed her a key and a diary bound in oilcloth. The diary was her grandfather's log, and it recorded shipwrecks before they happened. On the fourth night a storm rose out of the west and the diary said the Marguerite would break on the rocks at midnight. Ada lit the lamp herself and stood in the gallery while the sea climbed the tower. The Marguerite came through the fog at dawn, her crew alive, and Ada wrote a new entry in the log.`;

const TWO_SENTENCES = `A girl finds a door in the forest that opens onto the sea. She steps through and the door closes behind her.`;

const LONG_PARAGRAPH = `The baker of Rue Lantern had not slept in three days. Each morning the bread rose wrong, and each morning his sister told him the oven was cursed. He laughed at her until the morning the loaves came out stamped with a face he knew. It was the face of the man who had bought the shop from their father, a man who had vanished the same winter the river froze. The baker wrapped the loaf in cloth and walked to the river. He broke the ice with a hammer and dropped it in. That night the oven went cold and would not light again. His sister left before the thaw. He sold the shop in the spring to a widow with two sons, and he never baked again.`;

function allText(script: ReturnType<typeof adaptStoryToScript>): string {
  return JSON.stringify(script).toLowerCase();
}

function placeOf(location: string): string {
  const match = /^(?:INT|EXT)\.\s+(.+?)\s+—/.exec(location);
  return (match?.[1] ?? "").toLowerCase();
}

describe("adaptStoryToScript", () => {
  const cases: Array<{ name: string; text: string; nouns: string[] }> = [
    { name: "lighthouse story", text: LIGHTHOUSE, nouns: ["lighthouse", "diary", "shipwreck", "storm", "island"] },
    { name: "two-sentence prompt", text: TWO_SENTENCES, nouns: ["door", "forest", "sea"] },
    { name: "long pasted paragraph", text: LONG_PARAGRAPH, nouns: ["shop", "river", "oven"] },
  ];

  for (const { name, text, nouns } of cases) {
    describe(name, () => {
      const script = adaptStoryToScript(text);
      const lower = allText(script);

      test("produces 5 to 8 scenes", () => {
        expect(script.scenes.length).toBeGreaterThanOrEqual(5);
        expect(script.scenes.length).toBeLessThanOrEqual(8);
      });

      test("never uses the old boilerplate", () => {
        for (const phrase of BANNED_PHRASES) {
          expect(lower).not.toContain(phrase.toLowerCase());
        }
      });

      test("never invents character labels", () => {
        const characters = script.scenes.flatMap((s) => s.dialogue.map((d) => d.character));
        expect(characters.length).toBeGreaterThan(0);
        for (const label of BANNED_CHARACTER_LABELS) {
          expect(characters).not.toContain(label);
        }
      });

      test("keeps at least three nouns from the story", () => {
        const present = nouns.filter((noun) => lower.includes(noun));
        expect(present.length).toBeGreaterThanOrEqual(3);
      });

      test("draws scene locations from the story", () => {
        for (const scene of script.scenes) {
          expect(scene.location).toMatch(/^(?:INT|EXT)\.\s+.+?\s+—\s+[A-Z]+$/);
          const place = placeOf(scene.location);
          expect(place.length).toBeGreaterThan(0);
          expect(text.toLowerCase()).toContain(place);
        }
      });

      test("every scene has a description and at least one line", () => {
        for (const scene of script.scenes) {
          expect(scene.visual_description.length).toBeGreaterThan(20);
          expect(scene.dialogue.length).toBeGreaterThan(0);
          expect(scene.cinematic_notes.length).toBeGreaterThan(20);
        }
      });

      test("is deterministic", () => {
        expect(adaptStoryToScript(text)).toEqual(script);
      });
    });
  }

  test("uses the story's own names in dialogue", () => {
    const script = adaptStoryToScript(LIGHTHOUSE);
    const characters = new Set(script.scenes.flatMap((s) => s.dialogue.map((d) => d.character)));
    expect(characters.has("ADA HAVERS")).toBe(true);
    expect(characters.has("NARRATOR (V.O.)")).toBe(true);
  });

  test("uses quoted speech when the text has it", () => {
    const script = adaptStoryToScript(
      `Mira stopped at the harbour gate. "The boat leaves at dusk," she said. Her brother shook his head and walked back to the cottage.`
    );
    const lines = script.scenes.flatMap((s) => s.dialogue.map((d) => d.line));
    expect(lines.join(" ")).toContain("The boat leaves at dusk");
  });

  test("builds the title from the story, not from a truncation", () => {
    const script = adaptStoryToScript(LIGHTHOUSE);
    expect(script.title).toBe("The Diary");
    expect(script.title).not.toContain("...");
    expect(script.logline.startsWith("Ada Havers came back")).toBe(true);
  });
});

describe("Odyssey demo", () => {
  test("is untouched", () => {
    expect(ODYSSEY_CYCLOPS.scenes).toHaveLength(8);
    expect(ODYSSEY_CYCLOPS.title).toBe("The Cyclops");
    expect(ODYSSEY_CYCLOPS.scenes[0].location).toBe("EXT. POLYPHEMUS'S ISLAND — DAY");
    expect(isOdysseyScript(ODYSSEY_CYCLOPS)).toBe(true);
  });

  test("a pasted story is not mistaken for it", () => {
    expect(isOdysseyScript(adaptStoryToScript(LIGHTHOUSE))).toBe(false);
  });
});
