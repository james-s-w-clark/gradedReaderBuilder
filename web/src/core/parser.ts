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

export interface ReaderInput {
  title: string;
  author: string;
  subtitle: string;
  story: string;
  vocab: VocabEntry[];
  names: CharacterName[];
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
