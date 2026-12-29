import type { VocabEntry } from "./parser";
import type { BookSavePoint } from "./pdfSavePoint";

export type VocabPacing = "relaxed" | "steady" | "dense";
export type DefinitionLanguage = "l1" | "l2-l1" | "l2";
export type ChineseScript = "simplified" | "traditional";

export interface StoryPlan {
  lengthChars: number;
  estimatedPages: number;
  chapters: number;
  wordsPerPageLabel: string;
}

export function computeStoryPlan(targetWordCount: number, pacing: VocabPacing = "steady"): StoryPlan {
  const count = Math.max(4, targetWordCount);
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
  definitionLanguage?: DefinitionLanguage;
  script?: ChineseScript;
  lengthChars?: number;
  /** Optional previous PDF save-point to continue as a serialized sequel! */
  previousBook?: BookSavePoint | null;
}

export interface ParsedAiStory {
  title: string;
  subtitle: string;
  names: string;
  patterns: string;
  vocab: string;
  exercises: string;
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

  const sequelBlock = opts.previousBook
    ? `\n**Serialized Sequel Mode (Narrow Reading):** Continue the story from my previous graded reader!\n- Previous Title: ${opts.previousBook.title}\n- Returning Characters:\n${opts.previousBook.names || "(keep same characters)"}\n- Ending excerpt from previous episode:\n${opts.previousBook.story.slice(-450).trim()}\n(Keep the same characters and world, recycle a few old words naturally without re-glossing them, and focus the new glossed vocabulary on the target list below.)\n`
    : "";

  const defLang: DefinitionLanguage = opts.definitionLanguage ?? "l1";
  const script: ChineseScript = opts.script ?? "simplified";
  const scriptLabel =
    script === "traditional" ? "Traditional Chinese (繁體中文)" : "Simplified Chinese (简体中文)";
  const scriptInstruction =
    script === "traditional"
      ? `Write the entire story, title, character names, grammar patterns, exercises, and \`===VOCAB===\` headwords in **Traditional Chinese (繁體中文)** (convert any Simplified target words below into their exact Traditional forms so they match the story).`
      : `Write the entire story, title, character names, grammar patterns, exercises, and \`===VOCAB===\` headwords in **Simplified Chinese (简体中文)** (convert any Traditional target words below into their exact Simplified forms so they match the story).`;

  const vocabFormatHint =
    defLang === "l2"
      ? `<Word> | <tone-marked pinyin> | <very simple HSK 1–2 Chinese explanation — never use harder words than the target word>`
      : defLang === "l2-l1"
        ? `<Word> | <tone-marked pinyin> | <very simple HSK 1–2 Chinese explanation> (<concise English backup>)`
        : `<Word> | <tone-marked pinyin> | <concise English meaning>`;

  return `Write an engaging, natural Mandarin Chinese graded-reader short story (~${lengthChars} Chinese characters, ${plan.chapters} short chapters, roughly ${plan.estimatedPages} pages) at **${opts.level}** level in **${scriptLabel}**.

Genre / vibe: **${opts.genre}**
Script: ${scriptInstruction}
${sequelBlock}
Requirements:
1. Naturally weave in **ALL** of these target vocabulary words from my Anki deck:
${targetLines}
${knownSample}
2. **Steady pacing & distribution (98% comprehensible-input rule):** Introduce only **~${plan.wordsPerPageLabel} new target words per ~210 characters (per page)**, spread evenly across all ${plan.chapters} chapters. Do NOT clump them all into the first paragraph.
3. **Max 1 new target word per sentence:** Never stack two unknown words in the same sentence—keep every surrounding word comfortably within ${opts.level} so context clues carry the meaning naturally.
4. **Spaced recycling (3–5× per word):** Reuse each target word **3 to 5 times** across later paragraphs and chapters (mixing natural dialogue and narration) so it actually sticks.
5. **No surprise literary vocab:** Stay comfortably within ${opts.level} for the rest of the text (~98% known). Avoid unglossed idioms (成语) or rare literary words so the only new friction on the page is the target vocab.
6. Include **2–4 level-appropriate grammar patterns / collocations** in \`===PATTERNS===\` and **3 short retrieval exercises per chapter** (1 comprehension question, 1 fill-in-the-blank cloze using chapter vocab, 1 speaking/writing prompt) in \`===EXERCISES===\`.
7. Return your response **ONLY** using the exact section markers below (no extra commentary before or after):

===TITLE===
<Chinese title>

===SUBTITLE===
Mandarin Graded Reader · ${opts.level}

===NAMES===
<Character Name> | <tone-marked pinyin> | <Brief English role>

===PATTERNS===
<Grammar pattern / collocation> | <tone-marked pinyin> | <Concise English explanation>

===VOCAB===
${vocabFormatHint}

===EXERCISES===
Chapter 1 Review
- Comprehension: <simple Chinese question>
- Cloze: <sentence with ____ blank> (<word A> / <word B>)
- Speak / Write: <short personal prompt in Chinese>

===STORY===
第一章：<Chapter 1 title>

<Paragraphs...>

第二章：<Chapter 2 title>

<Paragraphs...>`;
}

const SECTION_RE = /^===\s*(TITLE|SUBTITLE|NAMES|PATTERNS|VOCAB|EXERCISES|STORY|END)\s*===$/gim;
const CJK_SPACE_RE = /(?<=[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af])\s+(?=[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af])/g;

function normalizeForTargetCheck(text: string): string {
  return text.replace(CJK_SPACE_RE, "").replace(/[。！？.!?]+$/g, "").trim();
}

export function parseAiStoryResponse(
  raw: string,
  expectedTargetWords: string[] = []
): ParsedAiStory {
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
    if (key === "END") continue;
    const contentStart = (m.index ?? 0) + m[0].length;
    const contentEnd = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    sections[key] = cleaned.slice(contentStart, contentEnd).trim();
  }

  const story = sections.STORY ?? "";
  const normalizedStory = story.replace(CJK_SPACE_RE, "");
  const matchedTargets: string[] = [];
  const missingTargets: string[] = [];

  for (const word of expectedTargetWords) {
    const needle = normalizeForTargetCheck(word);
    if (story.includes(word) || (needle && normalizedStory.includes(needle))) {
      matchedTargets.push(word);
    } else {
      missingTargets.push(word);
    }
  }

  return {
    title: sections.TITLE ?? "",
    subtitle: sections.SUBTITLE ?? "",
    names: sections.NAMES ?? "",
    patterns: sections.PATTERNS ?? "",
    vocab: sections.VOCAB ?? "",
    exercises: sections.EXERCISES ?? "",
    story,
    matchedTargets,
    missingTargets,
  };
}
