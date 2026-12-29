import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseExercisesText,
  parseNamesText,
  parsePatternsText,
  parseVocabText,
} from "../src/core/parser";
import { encodeSavePoint, extractSavePointFromPdfBytes } from "../src/core/pdfSavePoint";
import { SAMPLES } from "../src/core/samples";
import { generateTypstDocument } from "../src/core/typstGenerator";

describe("Typst CLI PDF compilation integration", () => {
  it("compiles all sample graded readers in footer & wide-margin layouts and round-trips PDF save points", async () => {
    const dir = mkdtempSync(join(tmpdir(), "grb-typst-test-"));
    try {
      for (const sample of SAMPLES) {
        for (const glossLayout of ["footer", "margin"] as const) {
          const savePayload = encodeSavePoint({
            v: 1,
            title: sample.title,
            author: sample.author,
            subtitle: sample.subtitle,
            story: sample.story,
            vocab: sample.vocab,
            names: sample.names,
            patterns: sample.patterns,
            exercises: sample.exercises,
            options: { glossLayout, nameStyle: glossLayout === "margin" ? "italic" : "underline" },
          });

          const { typstSource } = generateTypstDocument(
            {
              title: sample.title,
              author: sample.author,
              subtitle: sample.subtitle,
              story: sample.story,
              vocab: parseVocabText(sample.vocab),
              names: parseNamesText(sample.names),
              patterns: parsePatternsText(sample.patterns),
              exercises: parseExercisesText(sample.exercises),
            },
            {
              glossLayout,
              nameStyle: glossLayout === "margin" ? "italic" : "underline",
              includeExercises: true,
              savePointPayload: savePayload,
            }
          );

          const typPath = join(dir, `${sample.id}-${glossLayout}.typ`);
          const pdfPath = join(dir, `${sample.id}-${glossLayout}.pdf`);
          writeFileSync(typPath, typstSource, "utf8");

          execFileSync("typst", ["compile", typPath, pdfPath], { stdio: "pipe" });

          const pdf = new Uint8Array(readFileSync(pdfPath));
          expect(pdf.length).toBeGreaterThan(5_000);
          expect(Buffer.from(pdf.subarray(0, 5)).toString("ascii")).toBe("%PDF-");

          // Verify the embedded save point can be extracted cleanly from the compiled PDF
          const extracted = await extractSavePointFromPdfBytes(pdf);
          expect(extracted).not.toBeNull();
          expect(extracted?.title).toBe(sample.title);
          expect(extracted?.options.glossLayout).toBe(glossLayout);
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
