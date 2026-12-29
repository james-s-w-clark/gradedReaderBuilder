import { describe, expect, it } from "vitest";
import { annotateStory } from "../src/core/annotator";
import { parseNamesText, parseVocabText } from "../src/core/parser";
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
      },
      { glossaryPosition: "back", superscriptMode: "first", bodyFont: "sans" }
    );
    expect(backRes.typstSource).toContain("Vocabulary Index");
    expect(backRes.typstSource).toContain("else {\n    [#word]");
  });
});
