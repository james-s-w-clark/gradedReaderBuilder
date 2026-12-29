import { describe, expect, it } from "vitest";
import {
  cleanAnkiField,
  detectAnkiFields,
  parseAnkiPlainText,
  selectAnkiTargetVocab,
  type AnkiCardRecord,
} from "../src/core/ankiImport";
import { buildStoryPrompt, computeStoryPlan, parseAiStoryResponse } from "../src/core/storyPrompt";

describe("ankiImport", () => {
  it("strips HTML tags, entities, and [sound:...] markers cleanly", () => {
    expect(cleanAnkiField("<div>软件[sound:ruanjian.mp3]</div> &amp; <b>硬件</b>")).toBe("软件 & 硬件");
  });

  it("auto-detects Hanzi, pinyin, and English meaning across columns", () => {
    expect(detectAnkiFields(["101", "干脆", "gan1cui4", "might as well"])).toEqual({
      word: "干脆",
      extra: "gāncuì",
      meaning: "might as well",
    });

    expect(detectAnkiFields(["难怪", "no wonder"])).toEqual({
      word: "难怪",
      extra: null,
      meaning: "no wonder",
    });

    expect(detectAnkiFields(["优先 项", "you1xian1 xiang4", "priority"])).toEqual({
      word: "优先项",
      extra: "yōuxiān xiàng",
      meaning: "priority",
    });

    expect(detectAnkiFields(["他专心做着家庭作业。", "He was buried in his homework."])).toEqual({
      word: "他专心做着家庭作业",
      extra: null,
      meaning: "He was buried in his homework.",
    });
  });

  it("parses Anki Notes in Plain Text (.txt) exports and skips # headers", () => {
    const sampleTxt = [
      "#separator:tab",
      "#html:true",
      "#notetype column:1",
      "软件\truan3jian4\tsoftware[sound:a.mp3]",
      "习惯\txi2guan4\t<div>be used to</div>",
      "软件\truan3jian4\tduplicate",
    ].join("\n");

    const res = parseAnkiPlainText(sampleTxt);
    expect(res.sourceType).toBe("txt");
    expect(res.cards).toHaveLength(2);
    expect(res.cards[0]).toMatchObject({ word: "软件", extra: "ruǎnjiàn", meaning: "software" });
    expect(res.cards[1]).toMatchObject({ word: "习惯", extra: "xíguàn", meaning: "be used to" });
  });

  it("prioritizes recent young cards and leeches over mature cards", () => {
    const cards: AnkiCardRecord[] = [
      { word: "成熟", extra: "chéngshú", meaning: "mature", intervalDays: 120, lapses: 0, reps: 15, mod: 100 },
      { word: "难怪", extra: "nánguài", meaning: "no wonder", intervalDays: 5, lapses: 3, reps: 6, mod: 300 },
      { word: "干脆", extra: "gāncuì", meaning: "might as well", intervalDays: 7, lapses: 0, reps: 3, mod: 250 },
    ];

    const { target, known } = selectAnkiTargetVocab(cards, "recent-and-leeches", 2);
    expect(target.map((c) => c.word)).toEqual(["难怪", "干脆"]);
    expect(known.map((c) => c.word)).toEqual(["成熟"]);
  });
});

describe("storyPrompt", () => {
  it("auto-scales story length and chapters from target word count and pacing", () => {
    const steady15 = computeStoryPlan(15, "steady");
    const steady30 = computeStoryPlan(30, "steady");
    expect(steady30.lengthChars).toBeGreaterThan(steady15.lengthChars);
    expect(steady30.estimatedPages).toBeGreaterThan(steady15.estimatedPages);
    expect(steady15.wordsPerPageLabel).toBe("2–3");
  });

  it("builds a prompt with strict ===SECTION=== markers and parses AI responses", () => {
    const prompt = buildStoryPrompt({
      targetVocab: [
        { word: "干脆", extra: "gāncuì", meaning: "might as well" },
        { word: "难怪", extra: "nánguài", meaning: "no wonder" },
      ],
      genre: "Slice of Life",
      level: "HSK 3→4",
      pacing: "steady",
    });

    expect(prompt).toContain("===TITLE===");
    expect(prompt).toContain("===STORY===");
    expect(prompt).toContain("Steady pacing & distribution");
    expect(prompt).toContain("Max 1 new target word per sentence");
    expect(prompt).toContain("Spaced recycling (3–5× per word)");
    expect(prompt).toContain("No surprise literary vocab");
    expect(prompt).toContain("干脆 (gāncuì)");
    expect(prompt).toContain("Simplified Chinese (简体中文)");

    const tradPrompt = buildStoryPrompt({
      targetVocab: [{ word: "干脆", extra: "gāncuì", meaning: "might as well" }],
      genre: "Slice of Life",
      level: "HSK 3→4",
      script: "traditional",
    });
    expect(tradPrompt).toContain("Traditional Chinese (繁體中文)");
    expect(tradPrompt).toContain("convert any Simplified target words");

    const bridgePrompt = buildStoryPrompt({
      targetVocab: [{ word: "干脆", extra: "gāncuì", meaning: "might as well" }],
      genre: "Slice of Life",
      level: "HSK 4→5",
      definitionLanguage: "l2-l1",
    });
    expect(bridgePrompt).toContain("very simple HSK 1–2 Chinese explanation");
    expect(bridgePrompt).toContain("concise English backup");

    const aiReply = [
      "```text",
      "===TITLE===",
      "雨天散步",
      "",
      "===SUBTITLE===",
      "Mandarin Graded Reader · HSK 3→4",
      "",
      "===NAMES===",
      "林明 | Engineer",
      "",
      "===VOCAB===",
      "干脆 | gāncuì | might as well",
      "",
      "===STORY===",
      "第一章：出门",
      "",
      "外面下雨了，林明干脆留在家里看书。这是优先项，他专心做着家庭作业，连头都没有抬起来。",
      "",
      "===END===",
      "```",
    ].join("\n");

    const parsed = parseAiStoryResponse(aiReply, ["干脆", "优先 项", "他专心做着家庭作业。", "难怪"]);
    expect(parsed.title).toBe("雨天散步");
    expect(parsed.names).toBe("林明 | Engineer");
    expect(parsed.vocab).toBe("干脆 | gāncuì | might as well");
    expect(parsed.story).not.toContain("===END===");
    expect(parsed.matchedTargets).toEqual(["干脆", "优先 项", "他专心做着家庭作业。"]);
    expect(parsed.missingTargets).toEqual(["难怪"]);
  });
});
