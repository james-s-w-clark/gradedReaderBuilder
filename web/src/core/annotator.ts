import type { CharacterName, VocabEntry } from "./parser";

export type StoryToken =
  | { kind: "text"; text: string }
  | { kind: "vocab"; id: number; num: number; entry: VocabEntry; first: boolean }
  | { kind: "name"; entry: CharacterName };

export interface StoryBlock {
  kind: "chapter" | "paragraph";
  rawHeading?: string;
  tokens: StoryToken[];
}

export interface AnnotatedStory {
  blocks: StoryBlock[];
  /** Vocabulary entries actually matched in the story, ordered by first appearance. */
  orderedVocab: Array<{ id: number; num: number; entry: VocabEntry; count: number }>;
  /** Vocabulary entries from input that did not appear in the story. */
  unmatchedVocab: VocabEntry[];
  matchedNames: CharacterName[];
  totalCharCount: number;
}

const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
const LATIN_WORD_CHAR_RE = /[A-Za-z0-9_'-]/;

function isWordBoundaryMatch(text: string, start: number, end: number, needle: string): boolean {
  // For CJK words, no whitespace boundaries are expected.
  if (CJK_RE.test(needle)) return true;

  const before = start > 0 ? text[start - 1] : "";
  const after = end < text.length ? text[end] : "";
  return (!before || !LATIN_WORD_CHAR_RE.test(before)) && (!after || !LATIN_WORD_CHAR_RE.test(after));
}

function isChapterHeading(line: string): string | null {
  const trimmed = line.trim();
  if (/^#{1,2}\s+/.test(trimmed)) {
    return trimmed.replace(/^#{1,2}\s+/, "").trim();
  }
  if (/^(Chapter\s+\d+|第[一二三四五六七八九十百千\d]+章)/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function annotateStory(
  story: string,
  vocab: VocabEntry[],
  names: CharacterName[]
): AnnotatedStory {
  type Matcher =
    | { kind: "vocab"; key: string; entry: VocabEntry }
    | { kind: "name"; key: string; entry: CharacterName };

  // Longest-match-first prevents e.g. "软" from shadowing "软件".
  // If a word appears in both vocab and names, vocab takes priority.
  const matchers: Matcher[] = [
    ...vocab.map((entry): Matcher => ({ kind: "vocab", key: entry.word, entry })),
    ...names
      .filter((n) => !vocab.some((v) => v.word === n.name))
      .map((entry): Matcher => ({ kind: "name", key: entry.name, entry })),
  ].sort((a, b) => b.key.length - a.key.length);

  const vocabOrderMap = new Map<string, { id: number; num: number; entry: VocabEntry; count: number }>();
  const matchedNameSet = new Set<string>();

  function tokenizeLine(line: string): StoryToken[] {
    const tokens: StoryToken[] = [];
    let buf = "";
    let i = 0;

    const flushBuf = () => {
      if (buf) {
        tokens.push({ kind: "text", text: buf });
        buf = "";
      }
    };

    while (i < line.length) {
      let matched: Matcher | null = null;
      for (const m of matchers) {
        if (line.startsWith(m.key, i) && isWordBoundaryMatch(line, i, i + m.key.length, m.key)) {
          matched = m;
          break;
        }
      }

      if (matched) {
        flushBuf();
        if (matched.kind === "vocab") {
          let record = vocabOrderMap.get(matched.key);
          let first = false;
          if (!record) {
            const num = vocabOrderMap.size + 1;
            record = { id: num, num, entry: matched.entry, count: 0 };
            vocabOrderMap.set(matched.key, record);
            first = true;
          }
          record.count += 1;
          tokens.push({
            kind: "vocab",
            id: record.id,
            num: record.num,
            entry: matched.entry,
            first,
          });
        } else {
          matchedNameSet.add(matched.key);
          tokens.push({ kind: "name", entry: matched.entry });
        }
        i += matched.key.length;
      } else {
        buf += line[i];
        i += 1;
      }
    }

    flushBuf();
    return tokens;
  }

  const blocks: StoryBlock[] = [];
  const rawParagraphs = story.split(/\r?\n\s*\r?\n/);

  for (const rawPara of rawParagraphs) {
    const lines = rawPara
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;

    // Handle chapter headings that might sit on the first line of a block
    const firstHeading = isChapterHeading(lines[0]);
    if (firstHeading && lines.length === 1) {
      blocks.push({ kind: "chapter", rawHeading: firstHeading, tokens: [] });
      continue;
    }

    let startIdx = 0;
    if (firstHeading) {
      blocks.push({ kind: "chapter", rawHeading: firstHeading, tokens: [] });
      startIdx = 1;
    }

    const joined = lines.slice(startIdx).join("\n");
    if (joined) {
      blocks.push({ kind: "paragraph", tokens: tokenizeLine(joined) });
    }
  }

  const orderedVocab = Array.from(vocabOrderMap.values());
  const unmatchedVocab = vocab.filter((v) => !vocabOrderMap.has(v.word));
  const matchedNames = names.filter((n) => matchedNameSet.has(n.name));
  const totalCharCount = story.replace(/\s+/g, "").length;

  return {
    blocks,
    orderedVocab,
    unmatchedVocab,
    matchedNames,
    totalCharCount,
  };
}
