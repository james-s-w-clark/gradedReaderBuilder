import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { extractText, getDocumentProxy } from "unpdf";

test.describe("Browser Typst-WASM PDF E2E", () => {
  test("compiles, downloads, and verifies extracted PDF content for both sample books", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/");

    const cases = [
      {
        id: "mandarin-cafe",
        title: "雨天的咖啡馆",
        author: "Tim Budong",
        expectedFilename: "雨天的咖啡馆.pdf",
        minPages: 4,
        firstVocabWord: "决定",
        firstVocabPinyin: "juédìng",
        firstVocabMeaning: "to decide",
        laterPageOnlyGloss: "ruǎnjiàn",
        mustContain: [
          "雨天的咖啡馆",
          "Tim Budong",
          "第一章",
          "第二章",
          "gāncuì",
          "might as well",
          "ruǎnjiàn",
          "software",
          "Vocabulary Preview",
          "Key Patterns",
          "Chapter 1 Review",
          "Chapter 2 Review",
          "Characters",
          "林明",
          "Lín Míng",
          "小安",
          "Xiǎo Ān",
        ],
      },
      {
        id: "classic-2019",
        title: "Graded Reader Builder: An Introduction",
        author: "James Clark",
        expectedFilename: "Graded-Reader-Builder-An-Introduction.pdf",
        minPages: 3,
        firstVocabWord: "一下",
        firstVocabPinyin: "yīxià",
        firstVocabMeaning: "for a short while",
        laterPageOnlyGloss: null,
        mustContain: [
          "Graded Reader Builder: An Introduction",
          "James Clark",
          "yīxià",
          "for a short while",
          "dànshì",
          "software",
          "Vocabulary Preview",
          "詹姆斯",
        ],
      },
    ];

    for (const tc of cases) {
      await page.selectOption("#sampleSelect", tc.id);
      await page.click("#compileBtn");

      // Wait for Typst-WASM + CJK font load & compilation to finish
      await expect(page.locator("#statusText")).toContainText("Compiled PDF");
      await expect(page.locator("#downloadPdfBtn")).toBeEnabled();
      await expect(page.locator("#pdfFrame")).toBeVisible();

      // Trigger real browser download and inspect the downloaded PDF bytes
      const downloadPromise = page.waitForEvent("download");
      await page.click("#downloadPdfBtn");
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toBe(tc.expectedFilename);

      const filePath = await download.path();
      expect(filePath).toBeTruthy();

      const pdfBytes = new Uint8Array(readFileSync(filePath!));
      expect(pdfBytes.length).toBeGreaterThan(10_000);
      expect(Buffer.from(pdfBytes.subarray(0, 5)).toString("ascii")).toBe("%PDF-");

      // Extract real text per page from the compiled PDF and assert graded-reader invariants
      const pdfDoc = await getDocumentProxy(pdfBytes);
      const { totalPages, text: rawPages } = await extractText(pdfDoc, { mergePages: false });
      const pages = rawPages.map((p) => p.replace(/\s+/g, " "));
      const fullText = pages.join("\n");

      expect(totalPages).toBeGreaterThanOrEqual(tc.minPages);
      for (const snippet of tc.mustContain) {
        expect(fullText, `Expected PDF (${tc.id}) to contain "${snippet}"`).toContain(snippet);
      }

      // 1. Title page (page 0) has title + author, and no glossary/footer noise
      expect(pages[0]).toContain(tc.title);
      expect(pages[0]).toContain(tc.author);
      expect(pages[0]).not.toContain("Vocabulary Preview");

      // 2. Front Matter (page 1, default "front") has Characters + Vocabulary Preview with resolved 1.1 page ref
      expect(pages[1]).toContain("Vocabulary Preview");
      expect(pages[1]).toContain("1.1");
      expect(pages[1]).toContain(tc.firstVocabWord);
      expect(pages[1]).toContain(tc.firstVocabMeaning);

      // 3. Story page 1 (page 2) contains the first-appearance 1.1 superscript AND its footer gloss
      expect(pages[2]).toContain("1.1");
      expect(pages[2]).toContain(tc.firstVocabWord);
      expect(pages[2]).toContain(tc.firstVocabPinyin);
      expect(pages[2]).toContain(tc.firstVocabMeaning);

      // 4. Per-page footer scoping: a word first introduced on Chapter 2 must NOT appear in Story Page 1's footer
      if (tc.laterPageOnlyGloss) {
        expect(pages[2]).not.toContain(tc.laterPageOnlyGloss);
        const storyPagesAfterFirst = pages.slice(3).join("\n");
        expect(storyPagesAfterFirst).toContain(tc.laterPageOnlyGloss);
      }
    }

    // Test Tufte Wide Margin (A4) + Italic character names + PDF Save-Point round-trip!
    await page.selectOption("#sampleSelect", "mandarin-cafe");
    await page.selectOption("#glossLayoutSelect", "margin");
    await page.selectOption("#nameStyleSelect", "italic");
    await page.click("#compileBtn");
    await expect(page.locator("#statusText")).toContainText("Save point embedded");

    const marginDownloadPromise = page.waitForEvent("download");
    await page.click("#downloadPdfBtn");
    const marginDownload = await marginDownloadPromise;
    const marginPdfPath = await marginDownload.path();
    expect(marginPdfPath).toBeTruthy();

    const marginBytes = new Uint8Array(readFileSync(marginPdfPath!));
    const marginDoc = await getDocumentProxy(marginBytes);
    const { text: marginRawPages } = await extractText(marginDoc, { mergePages: false });
    const marginFull = marginRawPages.map((p) => p.replace(/\s+/g, " ")).join("\n");
    expect(marginFull).toContain("PAGE NOTES");
    expect(marginFull).toContain("Chapter 1 Review");

    // Upload the just-downloaded PDF back as a Save Point and verify restore works!
    await page.locator("#ankiStudio > summary").click();
    await page.setInputFiles("#prevPdfInput", marginPdfPath!);
    await expect(page.locator("#prevPdfStatus")).toContainText('Loaded save point: "雨天的咖啡馆"');

    // Editing after compile disables Download PDF and shows stale warning until recompiled
    await page.fill("#titleInput", "Edited Title");
    await expect(page.locator("#downloadPdfBtn")).toBeDisabled();
    await expect(page.locator("#statusText")).toContainText("Changes made since last compile");

    // Clicking Restore PDF restores the original saved title, closes the studio, and recompiles!
    await page.click("#restorePdfBtn");
    await expect(page.locator("#titleInput")).toHaveValue("雨天的咖啡馆");
    await expect(page.locator("#ankiStudio")).not.toHaveAttribute("open", "");
    await expect(page.locator("#statusText")).toContainText("Save point embedded");

    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(pageErrors, `Unexpected page errors: ${pageErrors.join("; ")}`).toEqual([]);
  });
});
