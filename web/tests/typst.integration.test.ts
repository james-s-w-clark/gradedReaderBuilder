import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseNamesText, parseVocabText } from "../src/core/parser";
import { SAMPLES } from "../src/core/samples";
import { generateTypstDocument } from "../src/core/typstGenerator";

describe("Typst CLI PDF compilation integration", () => {
  it("compiles all sample graded readers into valid non-empty PDFs", () => {
    const dir = mkdtempSync(join(tmpdir(), "grb-typst-test-"));
    try {
      for (const sample of SAMPLES) {
        const { typstSource } = generateTypstDocument({
          title: sample.title,
          author: sample.author,
          subtitle: sample.subtitle,
          story: sample.story,
          vocab: parseVocabText(sample.vocab),
          names: parseNamesText(sample.names),
        });

        const typPath = join(dir, `${sample.id}.typ`);
        const pdfPath = join(dir, `${sample.id}.pdf`);
        writeFileSync(typPath, typstSource, "utf8");

        execFileSync("typst", ["compile", typPath, pdfPath], { stdio: "pipe" });

        const pdf = readFileSync(pdfPath);
        expect(pdf.length).toBeGreaterThan(5_000);
        expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
