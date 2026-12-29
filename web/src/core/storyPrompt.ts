import type { VocabEntry } from "./parser";

export interface StoryPromptOptions {
  targetVocab: VocabEntry[];
  knownVocab?: VocabEntry[];
  genre: string;
  level: string;
  lengthChars: number;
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

  return `Write an engaging, natural Mandarin Chinese graded-reader short story (~${opts.lengthChars} Chinese characters, 2–3 short chapters) at **${opts.level}** level.

Genre / vibe: **${opts.genre}**

Requirements:
1. Naturally weave in **ALL** of these target vocabulary words from my Anki deck (try to repeat key words 2–3 times across the story so they stick):
${targetLines}
${knownSample}
2. Keep ~95–98% of the rest of the story comfortably within ${opts.level} vocabulary so it reads smoothly without a dictionary.
3. Give 2–3 memorable characters simple Chinese names.
4. Return your response **ONLY** using the exact section markers below (no extra commentary before or after):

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
