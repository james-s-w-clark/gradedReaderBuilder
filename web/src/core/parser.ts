import { numberedPinyinToToned } from "./pinyin";

export interface VocabEntry {
  word: string;
  extra: string | null; // e.g., pinyin / romaja / IPA
  meaning: string;
}

export interface CharacterName {
  name: string;
  extra: string | null; // optional pronunciation / pinyin
  description: string;
}

export interface GrammarPattern {
  pattern: string;
  extra: string | null; // optional pinyin
  explanation: string;
}

export interface ChapterExercises {
  /** 1-based chapter number (1 = Chapter 1 / 第一章). */
  chapterIndex: number;
  heading: string;
  items: string[];
}

export interface ReaderInput {
  title: string;
  author: string;
  subtitle: string;
  story: string;
  vocab: VocabEntry[];
  names: CharacterName[];
  patterns?: GrammarPattern[];
  exercises?: ChapterExercises[];
}

function splitDelimitedLine(line: string): string[] {
  const delimiter = line.includes("|") ? "|" : "\t";
  return line.split(delimiter).map((part) => part.trim());
}

export function parseVocabText(raw: string): VocabEntry[] {
  const seen = new Set<string>();
  const result: VocabEntry[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const parts = splitDelimitedLine(line).filter((_, idx, arr) => idx < 3 || arr.length <= 3);
    if (parts.length < 2) continue;

    const word = parts[0];
    if (!word || seen.has(word)) continue;
    seen.add(word);

    if (parts.length >= 3) {
      const extraRaw = parts[1];
      const meaning = parts.slice(2).join(" | ").trim();
      result.push({
        word,
        extra: extraRaw ? numberedPinyinToToned(extraRaw) : null,
        meaning,
      });
    } else {
      result.push({
        word,
        extra: null,
        meaning: parts[1],
      });
    }
  }

  return result;
}

export function parseNamesText(raw: string): CharacterName[] {
  const seen = new Set<string>();
  const result: CharacterName[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const parts = splitDelimitedLine(line);
    const name = parts[0];
    if (!name || seen.has(name)) continue;
    seen.add(name);

    if (parts.length >= 3) {
      const extraRaw = parts[1];
      result.push({
        name,
        extra: extraRaw ? numberedPinyinToToned(extraRaw) : null,
        description: parts.slice(2).join(" | ").trim(),
      });
    } else {
      result.push({
        name,
        extra: null,
        description: parts.slice(1).join(" | ").trim(),
      });
    }
  }

  return result;
}

export function parsePatternsText(raw: string): GrammarPattern[] {
  const seen = new Set<string>();
  const result: GrammarPattern[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const parts = splitDelimitedLine(line);
    if (parts.length < 2) continue;

    const pattern = parts[0];
    if (!pattern || seen.has(pattern)) continue;
    seen.add(pattern);

    if (parts.length >= 3) {
      const extraRaw = parts[1];
      result.push({
        pattern,
        extra: extraRaw ? numberedPinyinToToned(extraRaw) : null,
        explanation: parts.slice(2).join(" | ").trim(),
      });
    } else {
      result.push({
        pattern,
        extra: null,
        explanation: parts[1],
      });
    }
  }

  return result;
}

const CHAPTER_EX_RE = /^(?:#{1,3}\s*)?(?:Chapter\s+(\d+)|第([一二三四五六七八九十\d]+)章)(.*)$/i;
const CN_NUM: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};

function parseChapterNumber(arabic?: string, cn?: string, fallback = 1): number {
  if (arabic) return Math.max(1, Number(arabic));
  if (cn) {
    if (/^\d+$/.test(cn)) return Math.max(1, Number(cn));
    if (CN_NUM[cn]) return CN_NUM[cn];
  }
  return fallback;
}

/**
 * Parses chapter-grouped retrieval exercises:
 *   Chapter 1
 *   - Comprehension: 林明为什么走进咖啡馆？
 *   - Cloze: 外面下雨了，他____走进一家咖啡馆。(干脆 / 熟悉)
 *   - Speak: 你下雨的时候喜欢做什么？
 */
export function parseExercisesText(raw: string): ChapterExercises[] {
  const groups: ChapterExercises[] = [];
  let current: ChapterExercises | null = null;

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(CHAPTER_EX_RE);
    if (headingMatch) {
      const chapterIndex = parseChapterNumber(headingMatch[1], headingMatch[2], groups.length + 1);
      const cleanHeading = line.replace(/^#{1,3}\s*/, "").trim();
      current = { chapterIndex, heading: cleanHeading, items: [] };
      groups.push(current);
      continue;
    }

    if (!current) {
      current = { chapterIndex: 1, heading: "Chapter 1 Review", items: [] };
      groups.push(current);
    }

    const cleanedItem = line.replace(/^[-*•]\s*/, "").trim();
    if (cleanedItem) current.items.push(cleanedItem);
  }

  return groups.filter((g) => g.items.length > 0);
}
