// Deterministic story adapter.
//
// Turns pasted prose into a Script with no model, no network and no
// randomness: every choice below is a pure function of the input text.
// The Odyssey demo never goes through here (see generate-script.ts).

import type { Scene, Script } from "./odyssey-script";

/* ── Phrases the old template used to emit. Never allowed in output. ── */

export const BANNED_PHRASES: string[] = [
  "comes to life",
  "this is the moment everything changes",
  "there's no turning back now",
  "the story was decided long before you arrived",
  "camera establishes the setting",
  "peak visual drama",
  "ring the emotional bell",
  "a tale that begins now",
  "the central conflict crystallizes",
  "the decisive confrontation",
  "visual poetry",
  "the world around them seems to fall away",
  "opening scene",
  "climax location",
  "magic hour",
  "ai-crafted cinematic adaptation",
  "let the environment breathe",
  "deliberate composition",
  "the outcome hangs in a single suspended breath",
  "the atmosphere is thick with anticipation",
];

/** Character labels the old adapter invented. Asserted case-sensitively. */
export const BANNED_CHARACTER_LABELS: string[] = ["PROTAGONIST", "COMPANION", "ANTAGONIST"];

/* ── Small text helpers ── */

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

function normalize(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}

function titleCase(s: string): string {
  return s
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function capitalize(s: string): string {
  const t = s.trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}

function stripQuotes(s: string): string {
  return s.replace(/["“”]/g, "").replace(/\s{2,}/g, " ").trim();
}

function endWithStop(s: string): string {
  const t = s.trim();
  if (!t) return t;
  return /[.!?…]$/.test(t) ? t : t + ".";
}

const ABBREVIATION = /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|Capt|St|Jr|Sr|No|vs)\.|\b[A-Z])$/;

/** Split prose into sentences, keeping abbreviations together. */
export function splitSentences(text: string): string[] {
  const flat = normalize(text).replace(/\n+/g, " ");
  const rough = flat.match(/[^.!?…]+[.!?…]+["'”’)]?|[^.!?…]+$/g) ?? [flat];
  const out: string[] = [];
  for (const fragment of rough) {
    const piece = fragment.trim();
    if (!piece) continue;
    const prev = out[out.length - 1];
    if (prev !== undefined && ABBREVIATION.test(prev)) out[out.length - 1] = `${prev} ${piece}`;
    else out.push(piece);
  }
  return out.filter((s) => /[A-Za-z]/.test(s));
}

/** Clause-level fragments, used only when the input is too short for 5 beats. */
function splitClauses(sentence: string): string[] {
  return sentence
    .split(/\s*(?:;|—|–|--|,)\s*|\s+(?:and|but|then|so|because|while|until|when)\s+/i)
    .map((p) => p.replace(/^[,;:—–\-\s]+|[,;:—–\-\s]+$/g, "").trim())
    .filter((p) => wordCount(p) >= 3);
}

/* ── Vocabulary ── */

const NOT_A_PERSON = new Set(
  [
    // articles / pronouns / connectives that survive capitalisation mid-sentence
    "the", "a", "an", "and", "but", "or", "if", "then", "so", "when", "while", "after",
    "before", "because", "though", "although", "yet", "she", "he", "they", "it", "we",
    "you", "i", "her", "his", "their", "our", "my", "its", "them", "us", "him", "me",
    "this", "that", "these", "those", "there", "here", "one", "two", "three", "first",
    "last", "next", "now", "then", "no", "not", "yes", "oh", "ah", "chapter", "part",
    "god", "lord", "lord's", "christmas", "easter", "monday", "tuesday", "wednesday",
    "thursday", "friday", "saturday", "sunday", "january", "february", "march", "april",
    "may", "june", "july", "august", "september", "october", "november", "december",
    "england", "scotland", "wales", "ireland", "britain", "america", "france", "spain",
    "italy", "greece", "norway", "iceland", "canada", "australia", "india", "china",
    "japan", "germany", "russia", "europe", "africa", "asia", "london", "paris",
    "edinburgh", "dublin", "york", "mr", "mrs", "ms", "miss", "dr", "sir", "madam",
  ].map((w) => w.toLowerCase())
);

const ROLE_NOUNS: string[] = [
  "keeper", "lighthouse keeper", "grandfather", "grandmother", "granddaughter",
  "grandson", "father", "mother", "daughter", "son", "sister", "brother", "widow",
  "widower", "captain", "sailor", "fisherman", "doctor", "nurse", "teacher", "priest",
  "stranger", "girl", "boy", "woman", "man", "child", "apprentice", "clerk",
  "detective", "mayor", "sheriff", "warden", "farmer", "shepherd", "cook", "innkeeper",
  "harbourmaster", "harbormaster", "librarian", "curator", "engineer", "soldier",
  "baker", "solicitor", "shopkeeper", "butcher", "blacksmith", "merchant", "monk",
  "nun", "student", "writer", "artist", "musician", "poet", "king", "queen", "prince",
  "princess", "servant", "guard", "thief", "uncle", "aunt", "cousin", "nephew", "niece",
  "neighbour", "neighbor", "lodger", "tenant", "landlord",
];

interface PlaceCue {
  label: string;
  intExt: "INT" | "EXT";
  sound: string;
}

const PLACES: PlaceCue[] = [
  { label: "lighthouse", intExt: "EXT", sound: "wind, and a foghorn somewhere out on the water" },
  { label: "harbour", intExt: "EXT", sound: "gulls, rope creaking, water slapping hulls" },
  { label: "harbor", intExt: "EXT", sound: "gulls, rope creaking, water slapping hulls" },
  { label: "station", intExt: "INT", sound: "the hum of the lamp mechanism, wind at the glass" },
  { label: "island", intExt: "EXT", sound: "surf, and wind moving over bare grass" },
  { label: "city", intExt: "EXT", sound: "traffic, distant sirens, footsteps" },
  { label: "forest", intExt: "EXT", sound: "wind in the branches, birds" },
  { label: "sea", intExt: "EXT", sound: "long waves, wind" },
  { label: "ocean", intExt: "EXT", sound: "long waves, wind" },
  { label: "ship", intExt: "INT", sound: "timber creaking, water against the hull" },
  { label: "boat", intExt: "EXT", sound: "water slapping the hull" },
  { label: "village", intExt: "EXT", sound: "dogs, doors, voices" },
  { label: "town", intExt: "EXT", sound: "footsteps, a distant bell" },
  { label: "house", intExt: "INT", sound: "floorboards, a clock" },
  { label: "cottage", intExt: "INT", sound: "a fire settling, wind at the door" },
  { label: "manor", intExt: "INT", sound: "long corridors, a ticking clock" },
  { label: "castle", intExt: "INT", sound: "stone echo, wind in the towers" },
  { label: "cave", intExt: "INT", sound: "dripping water, echoes" },
  { label: "mountain", intExt: "EXT", sound: "wind, loose stone" },
  { label: "river", intExt: "EXT", sound: "running water" },
  { label: "beach", intExt: "EXT", sound: "surf, shingle shifting" },
  { label: "cliff", intExt: "EXT", sound: "wind and surf far below" },
  { label: "tower", intExt: "INT", sound: "stone, wind at the slit windows" },
  { label: "cabin", intExt: "INT", sound: "wood settling, a stove ticking" },
  { label: "market", intExt: "EXT", sound: "crowds, vendors calling" },
  { label: "school", intExt: "INT", sound: "chairs scraping, a bell" },
  { label: "library", intExt: "INT", sound: "pages turning, a clock" },
  { label: "church", intExt: "INT", sound: "stone echo, a low organ note" },
  { label: "garden", intExt: "EXT", sound: "leaves, bees" },
  { label: "road", intExt: "EXT", sound: "gravel underfoot" },
  { label: "train", intExt: "INT", sound: "rails, a steady rhythm" },
  { label: "bridge", intExt: "EXT", sound: "wind under the span" },
  { label: "attic", intExt: "INT", sound: "timbers settling" },
  { label: "basement", intExt: "INT", sound: "a dripping pipe" },
  { label: "cellar", intExt: "INT", sound: "a dripping pipe" },
  { label: "kitchen", intExt: "INT", sound: "a kettle, pipes" },
  { label: "office", intExt: "INT", sound: "phones, keyboards" },
  { label: "hospital", intExt: "INT", sound: "trolley wheels, a distant monitor" },
  { label: "pier", intExt: "EXT", sound: "water under planks" },
  { label: "dock", intExt: "EXT", sound: "water under planks" },
  { label: "quay", intExt: "EXT", sound: "water under planks" },
  { label: "workshop", intExt: "INT", sound: "tools, sawdust" },
  { label: "shed", intExt: "INT", sound: "a tin roof ticking" },
  { label: "yard", intExt: "EXT", sound: "gravel, a gate" },
  { label: "hill", intExt: "EXT", sound: "wind over open ground" },
  { label: "valley", intExt: "EXT", sound: "water, birds" },
  { label: "desert", intExt: "EXT", sound: "wind over sand" },
  { label: "jungle", intExt: "EXT", sound: "insects, heavy leaves" },
  { label: "ruins", intExt: "EXT", sound: "wind through broken walls" },
  { label: "inn", intExt: "INT", sound: "glasses, low voices" },
  { label: "tavern", intExt: "INT", sound: "glasses, low voices" },
  { label: "shop", intExt: "INT", sound: "a door chime" },
  { label: "studio", intExt: "INT", sound: "a lamp buzzing" },
  { label: "theatre", intExt: "INT", sound: "a hollow room, distant footsteps" },
  { label: "cemetery", intExt: "EXT", sound: "wind in long grass" },
  { label: "graveyard", intExt: "EXT", sound: "wind in long grass" },
];

const TIMES: Array<{ key: string; heading: string }> = [
  { key: "midnight", heading: "NIGHT" },
  { key: "night", heading: "NIGHT" },
  { key: "dawn", heading: "DAWN" },
  { key: "sunrise", heading: "DAWN" },
  { key: "morning", heading: "MORNING" },
  { key: "afternoon", heading: "AFTERNOON" },
  { key: "evening", heading: "EVENING" },
  { key: "dusk", heading: "DUSK" },
  { key: "sunset", heading: "DUSK" },
  { key: "twilight", heading: "DUSK" },
  { key: "storm", heading: "STORM" },
  { key: "rain", heading: "RAIN" },
  { key: "fog", heading: "FOG" },
  { key: "snow", heading: "SNOW" },
  { key: "winter", heading: "WINTER" },
  { key: "summer", heading: "SUMMER" },
  { key: "autumn", heading: "AUTUMN" },
  { key: "spring", heading: "SPRING" },
];

const SALIENT_NOUNS: string[] = [
  "diary", "journal", "logbook", "ledger", "notebook", "letter", "telegram", "map",
  "telescope", "radio", "lamp", "lantern", "photograph", "painting", "portrait",
  "clock", "watch", "ring", "key", "knife", "book", "chest", "desk", "door", "window",
  "coin", "bottle", "candle", "mirror", "rope", "sail", "anchor", "compass", "coat",
  "boat", "ship", "grave", "engine", "gramophone", "piano", "violin", "sword",
  "wreck", "shipwreck", "treasure", "fire", "storm", "flood", "war", "secret",
];


// Present-tense rewrite table. Past-tense verbs not listed here are left as
// they are (a known limit of a dictionary this size).
const PRESENT_PAIRS: Array<[string, string]> = [
  ["was", "is"],
  ["were", "are"],
  ["had", "has"],
  ["did", "does"],
  ["been", "is"],
  ["went", "goes"],
  ["came", "comes"],
  ["found", "finds"],
  ["saw", "sees"],
  ["took", "takes"],
  ["gave", "gives"],
  ["made", "makes"],
  ["knew", "knows"],
  ["thought", "thinks"],
  ["felt", "feels"],
  ["heard", "hears"],
  ["said", "says"],
  ["told", "tells"],
  ["ran", "runs"],
  ["stood", "stands"],
  ["left", "leaves"],
  ["began", "begins"],
  ["kept", "keeps"],
  ["held", "holds"],
  ["brought", "brings"],
  ["bought", "buys"],
  ["sold", "sells"],
  ["wrote", "writes"],
  ["read", "reads"],
  ["opened", "opens"],
  ["closed", "closes"],
  ["walked", "walks"],
  ["looked", "looks"],
  ["watched", "watches"],
  ["climbed", "climbs"],
  ["carried", "carries"],
  ["pulled", "pulls"],
  ["pushed", "pushes"],
  ["dropped", "drops"],
  ["lit", "lights"],
  ["tied", "ties"],
  ["sailed", "sails"],
  ["rowed", "rows"],
  ["burned", "burns"],
  ["burnt", "burns"],
  ["sank", "sinks"],
  ["wrecked", "wrecks"],
  ["vanished", "vanishes"],
  ["disappeared", "disappears"],
  ["whispered", "whispers"],
  ["shouted", "shouts"],
  ["remembered", "remembers"],
  ["noticed", "notices"],
  ["realised", "realises"],
  ["realized", "realizes"],
  ["discovered", "discovers"],
  ["decided", "decides"],
  ["returned", "returns"],
  ["arrived", "arrives"],
  ["died", "dies"],
  ["lived", "lives"],
  ["inherited", "inherits"],
  ["sat", "sits"],
  ["slept", "sleeps"],
  ["woke", "wakes"],
  ["ate", "eats"],
  ["drank", "drinks"],
  ["fell", "falls"],
  ["rose", "rises"],
  ["grew", "grows"],
  ["built", "builds"],
  ["broke", "breaks"],
  ["tore", "tears"],
  ["hid", "hides"],
  ["lost", "loses"],
  ["met", "meets"],
  ["sent", "sends"],
  ["spent", "spends"],
  ["struck", "strikes"],
  ["swore", "swears"],
  ["belonged", "belongs"],
  ["recorded", "records"],
  ["contained", "contains"],
  ["mentioned", "mentions"],
  ["described", "describes"],
  ["covered", "covers"],
  ["remained", "remains"],
  ["continued", "continues"],
  ["appeared", "appears"],
  ["lasted", "lasts"],
  ["seemed", "seems"],
  ["wrapped", "wraps"],
  ["baked", "bakes"],
  ["borrowed", "borrows"],
  ["planted", "plants"],
  ["wept", "weeps"],
  ["knelt", "kneels"],
  ["leaned", "leans"],
  ["dived", "dives"],
  ["hurried", "hurries"],
  ["poured", "pours"],
  ["emptied", "empties"],
  ["locked", "locks"],
  ["unlocked", "unlocks"],
  ["bolted", "bolts"],
  ["nailed", "nails"],
  ["hammered", "hammers"],
  ["dragged", "drags"],
  ["hauled", "hauls"],
  ["moored", "moors"],
  ["loaded", "loads"],
  ["unloaded", "unloads"],
  ["muttered", "mutters"],
  ["murmured", "murmurs"],
  ["insisted", "insists"],
  ["admitted", "admits"],
  ["explained", "explains"],
  ["repeated", "repeats"],
  ["argued", "argues"],
  ["stared", "stares"],
  ["glanced", "glances"],
  ["peered", "peers"],
  ["glimpsed", "glimpses"],
  ["examined", "examines"],
  ["traced", "traces"],
  ["folded", "folds"],
  ["unfolded", "unfolds"],
  ["sealed", "seals"],
  ["posted", "posts"],
  ["delivered", "delivers"],
  ["received", "receives"],
  ["signed", "signs"],
  ["painted", "paints"],
  ["drew", "draws"],
  ["sketched", "sketches"],
  ["cleaned", "cleans"],
  ["washed", "washes"],
  ["mended", "mends"],
  ["repaired", "repairs"],
  ["replaced", "replaces"],
  ["installed", "installs"],
  ["tested", "tests"],
  ["fixed", "fixes"],
  ["wound", "winds"],
  ["turned", "turns"],
  ["moved", "moves"],
  ["passed", "passes"],
  ["entered", "enters"],
  ["stepped", "steps"],
  ["reached", "reaches"],
  ["touched", "touches"],
  ["lifted", "lifts"],
  ["searched", "searches"],
  ["studied", "studies"],
  ["counted", "counts"],
  ["pointed", "points"],
  ["smiled", "smiles"],
  ["cried", "cries"],
  ["laughed", "laughs"],
  ["screamed", "screams"],
  ["called", "calls"],
  ["asked", "asks"],
  ["answered", "answers"],
  ["waited", "waits"],
  ["feared", "fears"],
  ["hoped", "hopes"],
  ["promised", "promises"],
  ["refused", "refuses"],
  ["agreed", "agrees"],
  ["warned", "warns"],
  ["lied", "lies"],
  ["wore", "wears"],
  ["drove", "drives"],
  ["rode", "rides"],
  ["flew", "flies"],
  ["swam", "swims"],
  ["filled", "fills"],
  ["spilled", "spills"],
  ["hung", "hangs"],
  ["lay", "lies"],
  ["shone", "shines"],
  ["swept", "sweeps"],
  ["dug", "digs"],
  ["buried", "buries"],
  ["killed", "kills"],
  ["saved", "saves"],
  ["married", "marries"],
  ["forgave", "forgives"],
  ["chose", "chooses"],
  ["forgot", "forgets"],
  ["understood", "understands"],
  ["believed", "believes"],
  ["doubted", "doubts"],
  ["needed", "needs"],
  ["wanted", "wants"],
  ["started", "starts"],
  ["stopped", "stops"],
  ["finished", "finishes"],
  ["ended", "ends"],
  ["became", "becomes"],
  ["set", "sets"],
  ["cut", "cuts"],
  ["shut", "shuts"],
  ["let", "lets"],
  ["put", "puts"],
  ["cost", "costs"],
  ["hit", "hits"],
  ["hurt", "hurts"],
];

const PAST_TO_PRESENT: Record<string, string> = Object.fromEntries(PRESENT_PAIRS);

const CHARGE_WORDS = [
  "storm", "wreck", "wrecked", "died", "dead", "death", "lost", "alone", "never",
  "finally", "secret", "found", "discovered", "sank", "sinking", "vanished",
  "disappeared", "screamed", "cried", "afraid", "fear", "blood", "fire", "burned",
  "burnt", "broke", "broken", "collapsed", "warned", "danger", "dangerous",
  "urgent", "must", "cannot", "can't", "won't", "wouldn't", "please", "help",
  "gone", "missing", "drowned", "drowning", "trapped", "escaped", "ran", "shouted",
  "whispered", "promised", "swore", "refused", "truth", "lie", "lied", "buried",
];

/* ── Tokenising and names ── */

interface Token {
  text: string;
  start: number;
  end: number;
  sentenceInitial: boolean;
}

function isSentenceInitial(text: string, index: number): boolean {
  let i = index - 1;
  while (i >= 0 && /[\s"'“”‘’(\[]/.test(text[i])) i--;
  if (i < 0) return true;
  return /[.!?…:;—–-]/.test(text[i]);
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  const re = /[A-Za-z][A-Za-z'’-]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    tokens.push({
      text: m[0],
      start: m.index,
      end: m.index + m[0].length,
      sentenceInitial: isSentenceInitial(text, m.index),
    });
  }
  return tokens;
}

interface NameInfo {
  name: string;
  tokens: string[];
  count: number;
  firstAt: number;
}

function isCapitalisedWord(t: Token): boolean {
  const raw = t.text;
  if (raw.length < 2) return false;
  if (!/^[A-Z]/.test(raw)) return false;
  if (/^[A-Z]{2,}$/.test(raw)) return false; // acronym / shout
  return !NOT_A_PERSON.has(raw.toLowerCase());
}

function adjacent(text: string, a: Token, b: Token): boolean {
  return /^\s+$/.test(text.slice(a.end, b.start));
}

/** True when the word is preceded by an article or a place preposition. */
function looksLikeThing(text: string, t: Token): boolean {
  const before = text.slice(Math.max(0, t.start - 24), t.start);
  return /\b(?:the|a|an|of|in|at|on|from|to|near|across)\s+$/i.test(before);
}

function extractNames(text: string, tokens: Token[]): NameInfo[] {
  const runs: Token[][] = [];
  let current: Token[] = [];
  const flush = () => {
    if (current.length) runs.push(current);
    current = [];
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const eligible = isCapitalisedWord(t);
    if (!eligible) {
      flush();
      continue;
    }
    if (t.sentenceInitial) {
      // A sentence-initial capital only counts as a name when it opens a
      // multi-word name ("Ada Havers came back..."), never on its own.
      const next = tokens[i + 1];
      const startsFullName = next !== undefined && isCapitalisedWord(next) && adjacent(text, t, next);
      flush();
      if (startsFullName) current.push(t);
      continue;
    }
    if (current.length && !adjacent(text, current[current.length - 1], t)) flush();
    current.push(t);
  }
  flush();

  const byKey = new Map<string, NameInfo>();
  for (const run of runs) {
    // "the Marguerite", "of Rue Lantern", "the North Light" are things, not people.
    if (looksLikeThing(text, run[0])) continue;
    const name = run.map((t) => t.text).join(" ");
    const key = name.toLowerCase();
    const existing = byKey.get(key);
    if (existing) existing.count += 1;
    else
      byKey.set(key, {
        name,
        tokens: run.map((t) => t.text),
        count: 1,
        firstAt: run[0].start,
      });
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.firstAt - b.firstAt);
}

interface RoleInfo {
  label: string;
  key: string;
  count: number;
  firstAt: number;
}

function extractRoles(text: string): RoleInfo[] {
  const lower = text.toLowerCase();
  const found: RoleInfo[] = [];
  for (const role of ROLE_NOUNS) {
    const re = new RegExp(`\\b${escapeRegExp(role)}s?\\b`, "g");
    const count = (lower.match(re) ?? []).length;
    if (!count) continue;
    const at = lower.search(re);
    // A longer role ("lighthouse keeper") shadows its substring ("keeper").
    if (found.some((f) => f.key.includes(role))) continue;
    found.push({
      label: `THE ${role.toUpperCase()}`,
      key: role,
      count,
      firstAt: at < 0 ? 0 : at,
    });
  }
  return found.sort((a, b) => b.count - a.count || a.firstAt - b.firstAt);
}

function namesIn(text: string, names: NameInfo[]): NameInfo[] {
  const present = new Set(tokenize(text).map((t) => t.text.toLowerCase()));
  return names.filter((n) => n.tokens.some((tok) => present.has(tok.toLowerCase())));
}

function roleIn(text: string, roles: RoleInfo[]): RoleInfo | null {
  const lower = text.toLowerCase();
  for (const role of roles) {
    if (new RegExp(`\\b${escapeRegExp(role.key)}s?\\b`).test(lower)) return role;
  }
  return null;
}

/* ── Places, times, nouns ── */

interface CueHit {
  cue: PlaceCue;
  count: number;
  firstAt: number;
}

function matchPlaces(text: string): CueHit[] {
  const lower = text.toLowerCase();
  const hits: CueHit[] = [];
  const seen = new Set<string>();
  for (const cue of PLACES) {
    const re = new RegExp(`\\b${escapeRegExp(cue.label)}(?:s|es)?\\b`, "g");
    const count = (lower.match(re) ?? []).length;
    if (!count) continue;
    if (seen.has(cue.label)) continue;
    seen.add(cue.label);
    const at = lower.search(re);
    hits.push({ cue, count, firstAt: at < 0 ? 0 : at });
  }
  return hits.sort((a, b) => b.count - a.count || a.firstAt - b.firstAt);
}

function dominantTime(text: string): string | null {
  const lower = text.toLowerCase();
  let best: string | null = null;
  let bestCount = 0;
  for (const t of TIMES) {
    const re = new RegExp(`\\b${escapeRegExp(t.key)}\\b`, "g");
    const n = (lower.match(re) ?? []).length;
    if (n > bestCount) {
      best = t.heading;
      bestCount = n;
    }
  }
  return best;
}

function timeHeadingIn(text: string): string | null {
  const lower = text.toLowerCase();
  for (const t of TIMES) {
    if (new RegExp(`\\b${escapeRegExp(t.key)}\\b`).test(lower)) return t.heading;
  }
  return null;
}

function nounCounts(text: string): Map<string, number> {
  const lower = text.toLowerCase();
  const counts = new Map<string, number>();
  for (const noun of SALIENT_NOUNS) {
    const re = new RegExp(`\\b${escapeRegExp(noun)}(?:s|es)?\\b`, "g");
    const n = (lower.match(re) ?? []).length;
    if (n) counts.set(noun, n);
  }
  return counts;
}

function topNoun(counts: Map<string, number>): string | null {
  let best: string | null = null;
  let bestCount = 0;
  for (const noun of SALIENT_NOUNS) {
    const n = counts.get(noun) ?? 0;
    if (n > bestCount) {
      best = noun;
      bestCount = n;
    }
  }
  return best;
}

/* ── Present-tense rewriting ── */

export function toPresentTense(sentence: string): string {
  const parts = sentence.split(/(\b[A-Za-z][A-Za-z'’-]*\b)/);
  let prevWord = "";
  let prevPrevWord = "";
  return parts
    .map((part) => {
      if (!/^[A-Za-z]/.test(part)) return part;
      const lower = part.toLowerCase();
      // "had kept" / "has not slept" stay perfect: only the auxiliary changes.
      const perfect =
        prevWord === "not" && ["has", "have", "had"].includes(prevPrevWord) ||
        ["has", "have", "had"].includes(prevWord);
      const replacement = perfect ? undefined : PAST_TO_PRESENT[lower];
      const result = replacement
        ? /^[A-Z]/.test(part)
          ? capitalize(replacement)
          : replacement
        : part;
      prevPrevWord = prevWord;
      prevWord = lower;
      return result;
    })
    .join("");
}

/* ── Camera language (deterministic, varied by scene index) ── */

const CAMERA_LINES: Array<(focus: string, article: string) => string> = [
  (f, a) => `Close on ${a}${f}.`,
  (f, a) => `The camera pushes in on ${a}${f}, unhurried.`,
  (f, a) => `Wide first, ${a}${f} small in the frame.`,
  (f, a) => `Cut to ${a}${f}, and hold there.`,
  (f, a) => `A slow pan that ends on ${a}${f}.`,
  (f, a) => `Low angle on ${a}${f}, the space leaning over it.`,
  (f, a) => `Handheld, following ${a}${f} through the frame.`,
  (f, a) => `Last frame of the scene: ${a}${f}, still.`,
];

const CRAFT_NOTES: string[] = [
  "Keep the frame still and let the light change.",
  "Follow the action in one continuous move.",
  "Cut on movement, not on dialogue.",
  "Stay wide long enough for the space to register.",
  "Push in only when the beat lands.",
  "Hold the last shot a second longer than is comfortable.",
  "Shoot toward the light source where the light allows.",
  "Let faces fill the frame; no coverage.",
];

/* ── Beats ── */

interface Unit {
  text: string;
  weight: number;
  sentenceIndex: number;
}

function buildUnits(sentences: string[]): Unit[] {
  const sentenceUnits: Unit[] = sentences.map((text, i) => ({
    text,
    weight: wordCount(text),
    sentenceIndex: i,
  }));
  if (sentenceUnits.length >= 5) return sentenceUnits;

  const clauseUnits: Unit[] = [];
  sentences.forEach((text, i) => {
    const clauses = splitClauses(text);
    if (clauses.length >= 2) {
      for (const clause of clauses) clauseUnits.push({ text: clause, weight: wordCount(clause), sentenceIndex: i });
    } else {
      clauseUnits.push({ text, weight: wordCount(text), sentenceIndex: i });
    }
  });
  return clauseUnits.length > sentenceUnits.length ? clauseUnits : sentenceUnits;
}

function allocate(units: Unit[], sceneCount: number): Unit[][] {
  const groups: Unit[][] = Array.from({ length: sceneCount }, () => []);
  const total = units.reduce((sum, u) => sum + Math.max(1, u.weight), 0);
  let acc = 0;
  for (const unit of units) {
    const idx = Math.min(sceneCount - 1, Math.floor((acc / total) * sceneCount));
    groups[idx].push(unit);
    acc += Math.max(1, unit.weight);
  }
  // Very short inputs: give empty scenes a beat of their own rather than nothing.
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].length === 0) groups[i].push(units[i % units.length]);
  }
  return groups;
}

/* ── Dialogue ── */

function extractQuotes(sentence: string): string[] {
  const out: string[] = [];
  const re = /["“]([^"”]{2,400})["”]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sentence)) !== null) {
    const line = m[1].replace(/\s+/g, " ").trim();
    if (wordCount(line) >= 1) out.push(line);
  }
  return out;
}

function scoreSentence(sentence: string): number {
  const lower = sentence.toLowerCase();
  let score = 0;
  for (const w of CHARGE_WORDS) {
    if (new RegExp(`\\b${escapeRegExp(w)}\\b`).test(lower)) score += 2;
  }
  if (/!/.test(sentence)) score += 2;
  if (/\?/.test(sentence)) score += 1;
  score += Math.min(2, wordCount(sentence) / 8);
  return score;
}

function asLine(sentence: string, maxWords = 26): string {
  let line = stripQuotes(sentence).replace(/^(And|But|Then|So)\s+/i, "").trim();
  if (wordCount(line) > maxWords) {
    const clauses = splitClauses(line);
    if (clauses.length) line = clauses[0];
    if (wordCount(line) > maxWords) line = line.split(/\s+/).slice(0, maxWords).join(" ");
  }
  return endWithStop(capitalize(line));
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/* ── The adapter ── */

export function adaptStoryToScript(input: string): Script {
  const text = normalize(input);
  const sentences = splitSentences(text);
  const source = sentences.length ? sentences : [text];

  const allTokens = tokenize(source.join(" "));
  const names = extractNames(source.join(" "), allTokens);
  const roles = extractRoles(source.join(" "));
  const places = matchPlaces(source.join(" "));
  const nouns = nounCounts(source.join(" "));
  const globalPlace = places[0]?.cue ?? null;
  const globalTime = dominantTime(source.join(" "));
  const globalNoun = topNoun(nouns);

  const units = buildUnits(source);
  const sceneCount = Math.max(5, Math.min(8, Math.round(units.length / 1.5)));
  const groups = allocate(units, sceneCount);

  const scenes: Scene[] = groups.map((group, sceneIdx) => {
    const beatSentences = unique(group.map((u) => u.text.trim()));
    const beatText = beatSentences.join(" ");

    // ── Location and time from this beat, falling back to the whole story ──
    const beatPlace = matchPlaces(beatText)[0]?.cue ?? globalPlace;
    const beatTime = timeHeadingIn(beatText) ?? globalTime ?? "DAY";
    const placeLabel = beatPlace?.label ?? globalNoun ?? "the story";
    const intExt = beatPlace?.intExt ?? "EXT";
    const location = `${intExt}. ${placeLabel.toUpperCase()} — ${beatTime}`;

    // ── Who the beat is about ──
    const beatNames = namesIn(beatText, names);
    const beatRole = roleIn(beatText, roles);
    const speaker =
      beatNames[0]?.name ?? names[0]?.name ?? beatRole?.label ?? roles[0]?.label ?? null;

    // ── Visual description: the beat's own sentences, present tense ──
    const narrative = beatSentences.filter((s) => !/^["“]/.test(s));
    const visualSource = (narrative.length ? narrative : beatSentences).slice(0, 3);
    const described = visualSource
      .map((s) => endWithStop(capitalize(toPresentTense(stripQuotes(s)))))
      .join(" ");

    const beatNouns = nounCounts(beatText);
    const focusCandidates = unique([
      ...matchPlaces(beatText).map((h) => h.cue.label),
      ...SALIENT_NOUNS.filter((n) => (beatNouns.get(n) ?? 0) > 0),
      ...beatNames.map((n) => n.name),
      ...(globalPlace ? [globalPlace.label] : []),
      ...(globalNoun ? [globalNoun] : []),
    ]);
    const focus = focusCandidates.length
      ? focusCandidates[sceneIdx % focusCandidates.length]
      : globalPlace?.label ?? "the room";
    const isName = names.some((n) => n.name.toLowerCase() === focus.toLowerCase());
    const camera = CAMERA_LINES[sceneIdx % CAMERA_LINES.length](focus, isName ? "" : "the ");
    const visual_description = described ? `${described} ${camera}` : camera;

    // ── Dialogue: the text's own lines, or its own sentences as lines ──
    const dialogue: Array<{ character: string; line: string }> = [];

    const quotes: Array<{ line: string; character: string }> = [];
    for (const sentence of beatSentences) {
      for (const q of extractQuotes(sentence)) {
        const before = sentence.slice(0, sentence.indexOf(q));
        const speakerHere = namesIn(before, names)[0]?.name ?? speaker;
        if (speakerHere) quotes.push({ line: endWithStop(capitalize(stripQuotes(q))), character: speakerHere.toUpperCase() });
      }
    }

    const ranked = [...beatSentences].sort((a, b) => scoreSentence(b) - scoreSentence(a) || wordCount(b) - wordCount(a));
    const summaryPool = beatSentences.length > 1
      ? beatSentences.filter((s) => s !== visualSource[0])
      : beatSentences;
    const summarySource = [...(summaryPool.length ? summaryPool : beatSentences)].sort(
      (a, b) => wordCount(a) - wordCount(b)
    )[0] ?? "";
    const summary = summarySource ? asLine(summarySource) : "";

    if (quotes.length) {
      for (const q of quotes.slice(0, 2)) dialogue.push({ character: q.character, line: q.line });
    } else if (speaker) {
      const charged = ranked.find((s) => asLine(s) !== summary) ?? ranked[0];
      if (charged) dialogue.push({ character: speaker.toUpperCase(), line: asLine(charged) });
    }

    if (summary && !dialogue.some((d) => d.line === summary)) {
      dialogue.unshift({ character: "NARRATOR (V.O.)", line: summary });
    }

    // ── Cinematic notes: light, sound and craft from the beat's own cues ──
    const sound = beatPlace?.sound ?? "room tone, close and quiet";
    const light =
      intExt === "EXT"
        ? `${beatTime.toLowerCase()} light over the ${placeLabel}`
        : `${beatTime.toLowerCase()} light inside the ${placeLabel}`;
    const cinematic_notes = `${light}. Sound: ${sound}. ${CRAFT_NOTES[sceneIdx % CRAFT_NOTES.length]}`;

    return {
      scene_number: sceneIdx + 1,
      location,
      visual_description,
      dialogue,
      cinematic_notes,
    };
  });

  // ── Title and logline from the story itself ──
  const salient = topNoun(nouns);
  const title = salient
    ? `The ${titleCase(salient)}`
    : titleCase(source[0].split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?…]+$/, ""));

  const opening = source[0] ?? text;
  const loglineSource =
    wordCount(opening) < 6 && source[1] ? `${opening} ${source[1]}` : opening;
  const logline =
    loglineSource.length > 240
      ? loglineSource.slice(0, 240).replace(/\s+\S*$/, "") + "…"
      : loglineSource;

  return {
    title: title || "Untitled",
    logline,
    duration_estimate: `~${Math.max(3, Math.round(sceneCount * 0.8))} minutes`,
    scenes,
  };
}
