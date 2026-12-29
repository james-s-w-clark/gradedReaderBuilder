import { describe, expect, it } from "vitest";
import { annotateStory } from "../src/core/annotator";
import {
  parseExercisesText,
  parseNamesText,
  parsePatternsText,
  parseVocabText,
} from "../src/core/parser";
import { decodeSavePoint, encodeSavePoint } from "../src/core/pdfSavePoint";
import { numberedPinyinToToned } from "../src/core/pinyin";
import { SAMPLES } from "../src/core/samples";
import { generateTypstDocument } from "../src/core/typstGenerator";

describe("numberedPinyinToToned", () => {
  it("converts numbered Mandarin pinyin into Unicode tone marks", () => {
    expect(numberedPinyinToToned("yi1xia4")).toBe("yīxià");
    expect(numberedPinyinToToned("dan4shi4")).toBe("dànshì");
    expect(numberedPinyinToToned("ruan3jian4")).toBe("ruǎnjiàn");
    expect(numberedPinyinToToned("nv3")).toBe("nǚ");
    expect(numberedPinyinToToned("lu:4")).toBe("lǜ");
    expect(numberedPinyinToToned("gou3")).toBe("gǒu");
    expect(numberedPinyinToToned("ma5")).toBe("ma");
  });

  it("leaves already toned pinyin and plain text untouched", () => {
    expect(numberedPinyinToToned("yīxià")).toBe("yīxià");
    expect(numberedPinyinToToned("hello")).toBe("hello");
  });
});

describe("parseVocabText & parseNamesText", () => {
  it("parses pipe- and tab-delimited vocab entries and normalizes pinyin", () => {
    const parsed = parseVocabText(`
      # comment line
      一下|yi1xia4|for a short while
      软件\truan3jian4\tsoftware
      bonjour|hello
      一下|yi1xia4|duplicate ignored
    `);

    expect(parsed).toEqual([
      { word: "一下", extra: "yīxià", meaning: "for a short while" },
      { word: "软件", extra: "ruǎnjiàn", meaning: "software" },
      { word: "bonjour", extra: null, meaning: "hello" },
    ]);
  });

  it("parses character names with optional pinyin and descriptions", () => {
    const names = parseNamesText("林明|Lin2 Ming2|Software engineer\n小安|Café owner\n老王");
    expect(names).toEqual([
      { name: "林明", extra: "Lín Míng", description: "Software engineer" },
      { name: "小安", extra: null, description: "Café owner" },
      { name: "老王", extra: null, description: "" },
    ]);
  });
  it("parses grammar patterns and chapter-grouped exercises", () => {
    const patterns = parsePatternsText("干脆 + V | gan1cui4 + V | might as well\n虽然……但是…… | although...");
    expect(patterns).toEqual([
      { pattern: "干脆 + V", extra: "gāncuì + V", explanation: "might as well" },
      { pattern: "虽然……但是……", extra: null, explanation: "although..." },
    ]);

    const exercises = parseExercisesText(`
      Chapter 1 Review
      - Comprehension: 为什么下雨？
      - Cloze: 他____走了。
      Chapter 2 Review
      - Speak: 你喜欢雨天吗？
    `);
    expect(exercises).toHaveLength(2);
    expect(exercises[0]).toMatchObject({ chapterIndex: 1, heading: "Chapter 1 Review" });
    expect(exercises[0].items).toHaveLength(2);
    expect(exercises[1]).toMatchObject({ chapterIndex: 2, heading: "Chapter 2 Review" });
  });

  it("round-trips UTF-8 BookSavePoint payloads cleanly", () => {
    const payload = encodeSavePoint({
      v: 1,
      title: "雨天的咖啡馆",
      author: "Tim Budong",
      subtitle: "HSK 3→4",
      story: "第一章：测试",
      vocab: "干脆|gāncuì|might as well",
      names: "林明|Lín Míng|Engineer",
      patterns: "干脆 + V | might as well",
      exercises: "Chapter 1\n- Q1",
      options: { glossLayout: "margin", nameStyle: "italic" },
    });
    const decoded = decodeSavePoint(payload);
    expect(decoded?.title).toBe("雨天的咖啡馆");
    expect(decoded?.options.glossLayout).toBe("margin");
    expect(decoded?.options.nameStyle).toBe("italic");
  });
});

describe("annotateStory", () => {
  it("orders vocab by first appearance in the story, prefers longest match, and marks first vs repeat", () => {
    const vocab = parseVocabText("软|ruan3|soft\n软件|ruan3jian4|software\n但是|dan4shi4|but");
    const names = parseNamesText("詹姆斯|James");
    const story = "Chapter 1: Intro\n\n詹姆斯写了一个软件，但是这个软件很简单。";

    const res = annotateStory(story, vocab, names);

    expect(res.orderedVocab.map((v) => ({ word: v.entry.word, num: v.num, count: v.count }))).toEqual([
      { word: "软件", num: 1, count: 2 },
      { word: "但是", num: 2, count: 1 },
    ]);
    expect(res.unmatchedVocab.map((v) => v.word)).toEqual(["软"]);
    expect(res.matchedNames.map((n) => n.name)).toEqual(["詹姆斯"]);

    const para = res.blocks.find((b) => b.kind === "paragraph");
    const vocabTokens = para?.tokens.filter((t) => t.kind === "vocab") ?? [];
    expect(vocabTokens).toHaveLength(3);
    expect(vocabTokens[0]).toMatchObject({ kind: "vocab", num: 1, first: true });
    expect(vocabTokens[1]).toMatchObject({ kind: "vocab", num: 2, first: true });
    expect(vocabTokens[2]).toMatchObject({ kind: "vocab", num: 1, first: false });
  });

  it("respects word boundaries for Latin L2 vocabulary", () => {
    const vocab = parseVocabText("cat|feline");
    const res = annotateStory("The cat saw a caterpillar.", vocab, []);
    expect(res.orderedVocab[0]?.count).toBe(1);
  });
});

describe("generateTypstDocument", () => {
  it("emits valid Typst markers for both sample books", () => {
    for (const sample of SAMPLES) {
      const { typstSource, annotated } = generateTypstDocument({
        title: sample.title,
        author: sample.author,
        subtitle: sample.subtitle,
        story: sample.story,
        vocab: parseVocabText(sample.vocab),
        names: parseNamesText(sample.names),
      });

      expect(annotated.orderedVocab.length).toBeGreaterThan(0);
      expect(typstSource).toContain("<grb-vocab-first>");
      expect(typstSource).toContain("#vocab(");
      expect(typstSource).toContain("#charname(");
      expect(typstSource).toContain("Vocabulary Preview");
    }

    const backRes = generateTypstDocument(
      {
        title: SAMPLES[0].title,
        author: SAMPLES[0].author,
        subtitle: SAMPLES[0].subtitle,
        story: SAMPLES[0].story,
        vocab: parseVocabText(SAMPLES[0].vocab),
        names: parseNamesText(SAMPLES[0].names),
        patterns: parsePatternsText(SAMPLES[0].patterns),
        exercises: parseExercisesText(SAMPLES[0].exercises),
      },
      { glossaryPosition: "back", superscriptMode: "first", bodyFont: "sans", glossLayout: "margin", nameStyle: "italic" }
    );
    expect(backRes.typstSource).toContain("Vocabulary Index");
    expect(backRes.typstSource).toContain("Key Patterns");
    expect(backRes.typstSource).toContain("Chapter 1 Review");
    expect(backRes.typstSource).toContain('paper: "a4"');
    expect(backRes.typstSource).toContain("skew(ax: -11deg");
    expect(backRes.typstSource).toContain("else {\n    [#word]");
  });
});
