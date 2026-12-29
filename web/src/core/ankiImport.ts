import { unzipSync } from "fflate";
import { decompress as zstdDecompress } from "fzstd";
import initSqlJs from "sql.js";
import type { VocabEntry } from "./parser";
import { numberedPinyinToToned } from "./pinyin";

const SQL_JS_WASM_URL = "https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm.wasm";

export interface AnkiCardRecord {
  word: string;
  extra: string | null;
  meaning: string;
  /** Interval in days (0 = new/unscheduled, >21 = mature). */
  intervalDays: number;
  lapses: number;
  reps: number;
  /** Modified timestamp (seconds) if available. */
  mod: number;
}

export type AnkiSelectionMode = "recent-and-leeches" | "leeches" | "recent" | "random";

export interface AnkiImportSummary {
  sourceType: "apkg" | "txt";
  totalNotes: number;
  cards: AnkiCardRecord[];
  hasScheduling: boolean;
}

const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
const TONED_PINYIN_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i;
const NUMBERED_PINYIN_RE = /^(?:[a-zA-ZüÜ:]+[1-5][\s'-]*)+$/;
const HTML_TAG_RE = /<[^>]+>/g;
const SOUND_TAG_RE = /\[sound:[^\]]+\]/gi;

export function cleanAnkiField(raw: string): string {
  return raw
    .replace(SOUND_TAG_RE, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(HTML_TAG_RE, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikePinyin(text: string): boolean {
  if (!text || text.length > 60 || CJK_RE.test(text)) return false;
  if (TONED_PINYIN_RE.test(text)) return true;
  if (NUMBERED_PINYIN_RE.test(text)) return true;
  return false;
}

/**
 * Heuristically extracts (word, optional pinyin/extra, meaning) from an arbitrary Anki note's fields.
 * Works cleanly with Mandarin decks (Hanzi + Pinyin + Meaning) as well as 2-field L2 decks.
 */
export function detectAnkiFields(rawFields: string[]): VocabEntry | null {
  const fields = rawFields
    .map(cleanAnkiField)
    .filter((f) => f.length > 0 && !/^\d+$/.test(f));

  if (fields.length < 2) return null;

  // Prefer the first short CJK field as the target word (avoid picking long example sentences)
  const cjkIdx = fields.findIndex((f) => CJK_RE.test(f) && f.length <= 24);
  const wordIdx = cjkIdx !== -1 ? cjkIdx : 0;
  const rawWord = fields[wordIdx];
  const word = CJK_RE.test(rawWord)
    ? rawWord
        .replace(/(?<=[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af])\s+(?=[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af])/g, "")
        .replace(/[。．]+$/g, "")
        .trim()
    : rawWord;

  const remaining = fields.filter((_, idx) => idx !== wordIdx);
  const pinyinIdx = remaining.findIndex((f) => looksLikePinyin(f));
  const extra = pinyinIdx !== -1 ? numberedPinyinToToned(remaining[pinyinIdx]) : null;

  const meaningCandidates = remaining.filter((_, idx) => idx !== pinyinIdx);
  // Pick the first non-CJK meaning if available, otherwise the first remaining field
  const meaning =
    meaningCandidates.find((f) => !CJK_RE.test(f) && f.length <= 120) ??
    meaningCandidates[0] ??
    "";

  if (!word || !meaning) return null;
  return { word, extra, meaning };
}

/**
 * Parses Anki's "Notes in Plain Text (.txt)" tab-delimited export.
 */
export function parseAnkiPlainText(raw: string): AnkiImportSummary {
  const seen = new Set<string>();
  const cards: AnkiCardRecord[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const delimiter = line.includes("\t") ? "\t" : "|";
    const entry = detectAnkiFields(line.split(delimiter));
    if (!entry || seen.has(entry.word)) continue;
    seen.add(entry.word);

    cards.push({
      ...entry,
      intervalDays: 0,
      lapses: 0,
      reps: 0,
      mod: 0,
    });
  }

  return {
    sourceType: "txt",
    totalNotes: cards.length,
    cards,
    hasScheduling: false,
  };
}

/**
 * Parses a raw Anki SQLite database (collection.anki2 / collection.anki21) or .apkg archive
 * (including modern Anki 23.10+ zstd-compressed collection.anki21b) 100% client-side.
 */
export async function parseApkgBytes(bytes: Uint8Array): Promise<AnkiImportSummary> {
  // Check if the user dropped a raw SQLite file ("SQLite format 3\0") directly
  const isRawSqlite =
    bytes.length >= 16 &&
    String.fromCharCode(...bytes.subarray(0, 15)) === "SQLite format 3";

  let sqliteBytes: Uint8Array | null = null;
  if (isRawSqlite) {
    sqliteBytes = bytes;
  } else {
    const files = unzipSync(bytes);
    if (files["collection.anki21b"]) {
      sqliteBytes = zstdDecompress(files["collection.anki21b"]);
    } else if (files["collection.anki21"]) {
      sqliteBytes = files["collection.anki21"];
    } else if (files["collection.anki2"]) {
      sqliteBytes = files["collection.anki2"];
    }
  }

  if (!sqliteBytes) {
    throw new Error(
      "No Anki SQLite database found inside .apkg (expected collection.anki21b, collection.anki21, or collection.anki2)."
    );
  }

  const SQL = await initSqlJs({
    locateFile: () => SQL_JS_WASM_URL,
  });

  const db = new SQL.Database(sqliteBytes);
  try {
    const query = `
      SELECT
        n.flds,
        MAX(c.ivl) AS ivl,
        MAX(c.lapses) AS lapses,
        MAX(c.reps) AS reps,
        MAX(c.mod) AS mod
      FROM notes n
      LEFT JOIN cards c ON c.nid = n.id
      GROUP BY n.id
    `;
    const res = db.exec(query);
    const seen = new Set<string>();
    const cards: AnkiCardRecord[] = [];
    let hasScheduling = false;

    if (res.length > 0) {
      for (const row of res[0].values) {
        const fldsStr = String(row[0] ?? "");
        const ivl = Number(row[1] ?? 0);
        const lapses = Number(row[2] ?? 0);
        const reps = Number(row[3] ?? 0);
        const mod = Number(row[4] ?? 0);

        if (reps > 0 || ivl > 0 || lapses > 0) hasScheduling = true;

        const entry = detectAnkiFields(fldsStr.split("\u001f"));
        if (!entry || seen.has(entry.word)) continue;
        seen.add(entry.word);

        cards.push({
          ...entry,
          intervalDays: ivl > 0 ? ivl : 0,
          lapses,
          reps,
          mod,
        });
      }
    }

    return {
      sourceType: "apkg",
      totalNotes: cards.length,
      cards,
      hasScheduling,
    };
  } finally {
    db.close();
  }
}

export interface SelectedAnkiVocab {
  target: AnkiCardRecord[];
  known: AnkiCardRecord[];
}

export function selectAnkiTargetVocab(
  cards: AnkiCardRecord[],
  mode: AnkiSelectionMode,
  count: number
): SelectedAnkiVocab {
  const limit = Math.max(1, Math.min(count, cards.length));
  const pool = [...cards];

  if (mode === "leeches") {
    pool.sort((a, b) => b.lapses - a.lapses || a.intervalDays - b.intervalDays);
  } else if (mode === "recent") {
    // Prefer recently reviewed cards with short intervals (1–21 days), then newest mod
    pool.sort((a, b) => {
      const aRecent = a.reps > 0 && a.intervalDays <= 21 ? 1 : 0;
      const bRecent = b.reps > 0 && b.intervalDays <= 21 ? 1 : 0;
      if (bRecent !== aRecent) return bRecent - aRecent;
      return b.mod - a.mod;
    });
  } else if (mode === "recent-and-leeches") {
    // Score cards: high lapses + active short-interval learning/young cards first
    const score = (c: AnkiCardRecord): number => {
      let s = c.lapses * 10;
      if (c.reps > 0 && c.intervalDays >= 1 && c.intervalDays <= 21) s += 15;
      else if (c.reps > 0 && c.intervalDays === 0) s += 12; // currently learning
      return s;
    };
    pool.sort((a, b) => score(b) - score(a) || b.mod - a.mod);
  } else {
    // Deterministic-friendly Fisher-Yates shuffle for random mode
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  }

  const target = pool.slice(0, limit);
  const targetSet = new Set(target.map((c) => c.word));
  const known = cards.filter((c) => !targetSet.has(c.word) && c.intervalDays > 21).slice(0, 60);

  return { target, known };
}
