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
        expectedFilename: "雨天的咖啡馆.pdf",
        minPages: 3,
        mustContain: [
          "雨天的咖啡馆",
          "Tim Budong",
          "第一章",
          "第二章",
          "gāncuì",
          "might as well",
          "ruǎnjiàn",
          "software",
          "Vocabulary Index",
          "Characters",
          "林明",
          "小安",
        ],
      },
      {
        id: "classic-2019",
        expectedFilename: "Graded-Reader-Builder-An-Introduction.pdf",
        minPages: 3,
        mustContain: [
          "Graded Reader Builder: An Introduction",
          "James Clark",
          "yīxià",
          "for a short while",
          "dànshì",
          "software",
          "Vocabulary Index",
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

      // Extract real text from the compiled PDF and assert expected content
      const pdfDoc = await getDocumentProxy(pdfBytes);
      const { totalPages, text } = await extractText(pdfDoc, { mergePages: true });

      expect(totalPages).toBeGreaterThanOrEqual(tc.minPages);
      for (const snippet of tc.mustContain) {
        expect(text, `Expected PDF (${tc.id}) to contain "${snippet}"`).toContain(snippet);
      }
    }

    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(pageErrors, `Unexpected page errors: ${pageErrors.join("; ")}`).toEqual([]);
  });
});
