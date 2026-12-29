import type { VocabEntry } from "./parser";

export type VocabPacing = "relaxed" | "steady" | "dense";

export interface StoryPlan {
  lengthChars: number;
  estimatedPages: number;
  chapters: number;
  wordsPerPageLabel: string;
}

export function computeStoryPlan(targetWordCount: number, pacing: VocabPacing = "steady"): StoryPlan {
  const count = Math.max(4, targetWordCount);
  // ~200-220 Chinese characters comfortably fit on one A5 graded-reader page (12pt + footer)
  const charsPerWord = pacing === "relaxed" ? 100 : pacing === "dense" ? 55 : 75;
  const rawChars = count * charsPerWord;
  const lengthChars = Math.max(450, Math.round(rawChars / 100) * 100);
  const estimatedPages = Math.max(2, Math.round(lengthChars / 210));
  const chapters = Math.max(2, Math.min(6, Math.round(estimatedPages / 2)));
  const wordsPerPageLabel =
    pacing === "relaxed" ? "1–2" : pacing === "dense" ? "4–5" : "2–3";

  return { lengthChars, estimatedPages, chapters, wordsPerPageLabel };
}

export interface StoryPromptOptions {
  targetVocab: VocabEntry[];
  knownVocab?: VocabEntry[];
  genre: string;
  level: string;
  pacing?: VocabPacing;
  lengthChars?: number;
}

export interface ParsedAiStory {
  title: string;
  subtitle: string;
  names: string;
  vocab: string;
  story: string;
  matchedTargets: string[];
  missingTargets: string[];
}

export function buildStoryPrompt(opts: StoryPromptOptions): string {
  const plan = computeStoryPlan(opts.targetVocab.length, opts.pacing ?? "steady");
  const lengthChars = opts.lengthChars ?? plan.lengthChars;

  const targetLines = opts.targetVocab
    .map((v) => (v.extra ? `- ${v.word} (${v.extra}) — ${v.meaning}` : `- ${v.word} — ${v.meaning}`))
    .join("\n");

  const knownSample =
    opts.knownVocab && opts.knownVocab.length > 0
      ? `\nSample of words I already know well (use freely without glossing):\n${opts.knownVocab
          .slice(0, 40)
          .map((v) => v.word)
          .join("、")}\n`
      : "";

  return `Write an engaging, natural Mandarin Chinese graded-reader short story (~${lengthChars} Chinese characters, ${plan.chapters} short chapters, roughly ${plan.estimatedPages} A5 pages) at **${opts.level}** level.

Genre / vibe: **${opts.genre}**

Requirements:
1. Naturally weave in **ALL** of these target vocabulary words from my Anki deck:
${targetLines}
${knownSample}
2. **Steady pacing & distribution (98% comprehensible-input rule):** Introduce only **~${plan.wordsPerPageLabel} new target words per ~210 characters (per A5 page)**, spread evenly across all ${plan.chapters} chapters. Do NOT clump them all into the first paragraph.
3. **Max 1 new target word per sentence:** Never stack two unknown words in the same sentence—keep every surrounding word comfortably within ${opts.level} so context clues carry the meaning naturally.
4. **Spaced recycling (3–5× per word):** Reuse each target word **3 to 5 times** across later paragraphs and chapters (mixing natural dialogue and narration) so it actually sticks.
5. **No surprise literary vocab:** Stay comfortably within ${opts.level} for the rest of the text (~98% known). Avoid unglossed idioms (成语) or rare literary words so the only new friction on the page is the target vocab.
6. Give 2–3 memorable characters simple Chinese names.
7. Return your response **ONLY** using the exact section markers below (no extra commentary before or after):

===TITLE===
<Chinese title>

===SUBTITLE===
Mandarin Graded Reader · ${opts.level}

===NAMES===
<Character Name> | <tone-marked pinyin> | <Brief English role>

===VOCAB===
<Word> | <tone-marked pinyin> | <concise English meaning>
(Include all target words used in the story, plus any extra non-${opts.level} words you introduced.)

===STORY===
第一章：<Chapter 1 title>

<Paragraphs...>

第二章：<Chapter 2 title>

<Paragraphs...>`;
}

const SECTION_RE = /^===\s*(TITLE|SUBTITLE|NAMES|VOCAB|STORY)\s*===$/gim;

/**
 * Tolerantly parses a structured AI response using ===TITLE=== ... ===STORY=== markers
 * (automatically stripping surrounding markdown code fences if the AI wrapped its reply).
 */
export function parseAiStoryResponse(
  raw: string,
  expectedTargetWords: string[] = []
): ParsedAiStory {
  // Strip outer markdown ``` fences if present
  const cleaned = raw
    .trim()
    .replace(/^```[a-zA-Z]*\r?\n/, "")
    .replace(/\r?\n```$/, "")
    .trim();

  const matches = Array.from(cleaned.matchAll(SECTION_RE));
  const sections: Record<string, string> = {};

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const key = m[1].toUpperCase();
    const contentStart = (m.index ?? 0) + m[0].length;
    const contentEnd = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    sections[key] = cleaned.slice(contentStart, contentEnd).trim();
  }

  const story = sections.STORY ?? "";
  const matchedTargets: string[] = [];
  const missingTargets: string[] = [];

  for (const word of expectedTargetWords) {
    if (story.includes(word)) matchedTargets.push(word);
    else missingTargets.push(word);
  }

  return {
    title: sections.TITLE ?? "",
    subtitle: sections.SUBTITLE ?? "",
    names: sections.NAMES ?? "",
    vocab: sections.VOCAB ?? "",
    story,
    matchedTargets,
    missingTargets,
  };
}
