/**
 * Converts numbered Mandarin pinyin (e.g. "yi1xia4", "nv3", "lu:4")
 * into standard tone-marked Unicode pinyin ("yīxià", "nǚ", "lǜ").
 * Already tone-marked pinyin or non-pinyin strings are preserved untouched.
 */

const TONE_MAP: Record<string, readonly [string, string, string, string, string]> = {
  a: ["a", "ā", "á", "ǎ", "à"],
  e: ["e", "ē", "é", "ě", "è"],
  i: ["i", "ī", "í", "ǐ", "ì"],
  o: ["o", "ō", "ó", "ǒ", "ò"],
  u: ["u", "ū", "ú", "ǔ", "ù"],
  ü: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
  A: ["A", "Ā", "Á", "Ǎ", "À"],
  E: ["E", "Ē", "É", "Ě", "È"],
  I: ["I", "Ī", "Í", "Ǐ", "Ì"],
  O: ["O", "Ō", "Ó", "Ǒ", "Ò"],
  U: ["U", "Ū", "Ú", "Ǔ", "Ù"],
  Ü: ["Ü", "Ǖ", "Ǘ", "Ǚ", "Ǜ"],
};

function applyToneToSyllable(rawSyllable: string, toneDigit: number): string {
  // Normalize v / u: to ü
  const normalized = rawSyllable
    .replace(/u:/g, "ü")
    .replace(/U:/g, "Ü")
    .replace(/v/g, "ü")
    .replace(/V/g, "Ü");

  if (toneDigit < 1 || toneDigit > 4) {
    return normalized; // tone 5 or 0 = neutral tone (no mark)
  }

  const lower = normalized.toLowerCase();

  // Standard pinyin tone placement rules:
  // 1. 'a' or 'e' always takes the tone mark.
  let targetIdx = lower.indexOf("a");
  if (targetIdx === -1) targetIdx = lower.indexOf("e");

  // 2. In 'ou', 'o' takes the tone mark.
  if (targetIdx === -1) {
    const ouIdx = lower.indexOf("ou");
    if (ouIdx !== -1) targetIdx = ouIdx;
  }

  // 3. Otherwise, the last vowel (i, o, u, ü) takes the tone mark.
  if (targetIdx === -1) {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ("iouü".includes(lower[i])) {
        targetIdx = i;
        break;
      }
    }
  }

  if (targetIdx === -1) return normalized;

  const ch = normalized[targetIdx];
  const mapped = TONE_MAP[ch]?.[toneDigit];
  if (!mapped) return normalized;

  return normalized.slice(0, targetIdx) + mapped + normalized.slice(targetIdx + 1);
}

const SYLLABLE_RE = /([a-zA-ZüÜ]+:?|[a-zA-ZüÜ]+)([1-5])/g;

export function numberedPinyinToToned(input: string): string {
  if (!input || !/[1-5]/.test(input)) return input;
  return input.replace(SYLLABLE_RE, (full, syllable: string, toneStr: string) => {
    // Only convert if syllable contains a valid pinyin vowel (a,e,i,o,u,v,ü)
    if (!/[aeiouvüAEIOUVÜ]/.test(syllable)) return full;
    return applyToneToSyllable(syllable, Number(toneStr));
  });
}
