import "./styles.css";
import { $typst, loadFonts } from "@myriaddreamin/typst.ts";
import { parseNamesText, parseVocabText, type ReaderInput } from "./core/parser";
import { SAMPLES } from "./core/samples";
import { generateTypstDocument } from "./core/typstGenerator";

const TYPST_COMPILER_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-web-compiler@0.7.0/pkg/typst_ts_web_compiler_bg.wasm";

const CJK_FONT_URLS = [
  "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@f8d157532fbfaeda587e826d4cd5b21a49186f7c/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf",
  "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@f8d157532fbfaeda587e826d4cd5b21a49186f7c/Sans/SubsetOTF/SC/NotoSansSC-Bold.otf",
];

const el = {
  sampleSelect: document.getElementById("sampleSelect") as HTMLSelectElement,
  titleInput: document.getElementById("titleInput") as HTMLInputElement,
  authorInput: document.getElementById("authorInput") as HTMLInputElement,
  subtitleInput: document.getElementById("subtitleInput") as HTMLInputElement,
  storyInput: document.getElementById("storyInput") as HTMLTextAreaElement,
  vocabInput: document.getElementById("vocabInput") as HTMLTextAreaElement,
  namesInput: document.getElementById("namesInput") as HTMLTextAreaElement,
  statsBar: document.getElementById("statsBar") as HTMLDivElement,
  statusText: document.getElementById("statusText") as HTMLSpanElement,
  compileBtn: document.getElementById("compileBtn") as HTMLButtonElement,
  downloadTypBtn: document.getElementById("downloadTypBtn") as HTMLButtonElement,
  downloadPdfBtn: document.getElementById("downloadPdfBtn") as HTMLButtonElement,
  emptyState: document.getElementById("emptyState") as HTMLDivElement,
  pdfFrame: document.getElementById("pdfFrame") as HTMLIFrameElement,
  typstPreview: document.getElementById("typstPreview") as HTMLPreElement,
};

let compilerConfigured = false;
let currentPdfUrl: string | null = null;
let lastTypstSource = "";

function ensureCompilerConfigured(): void {
  if (compilerConfigured) return;
  $typst.setCompilerInitOptions({
    getModule: () => TYPST_COMPILER_WASM_URL,
    beforeBuild: [loadFonts(CJK_FONT_URLS)],
  });
  compilerConfigured = true;
}

function readInput(): ReaderInput {
  return {
    title: el.titleInput.value,
    author: el.authorInput.value,
    subtitle: el.subtitleInput.value,
    story: el.storyInput.value,
    vocab: parseVocabText(el.vocabInput.value),
    names: parseNamesText(el.namesInput.value),
  };
}

function refreshSourceAndStats(): string {
  const input = readInput();
  const { typstSource, annotated } = generateTypstDocument(input);
  lastTypstSource = typstSource;
  el.typstPreview.textContent = typstSource;

  const unmatchedNote =
    annotated.unmatchedVocab.length > 0
      ? ` · ${annotated.unmatchedVocab.length} unused vocab`
      : "";
  el.statsBar.textContent =
    `${annotated.totalCharCount} chars · ` +
    `${annotated.orderedVocab.length} vocab matched${unmatchedNote} · ` +
    `${annotated.matchedNames.length} character names`;

  return typstSource;
}

async function compilePdf(): Promise<void> {
  const typstSource = refreshSourceAndStats();
  el.compileBtn.disabled = true;
  el.statusText.textContent = compilerConfigured
    ? "Compiling PDF in browser…"
    : "Loading Typst WASM + Noto Sans SC font (first run)…";

  const t0 = performance.now();
  try {
    ensureCompilerConfigured();
    const pdfBytes = await $typst.pdf({ mainContent: typstSource });
    if (!pdfBytes || pdfBytes.length === 0) {
      throw new Error("Typst returned an empty PDF buffer.");
    }

    if (currentPdfUrl) URL.revokeObjectURL(currentPdfUrl);
    const copy = new Uint8Array(pdfBytes);
    const blob = new Blob([copy], { type: "application/pdf" });
    currentPdfUrl = URL.createObjectURL(blob);

    el.emptyState.hidden = true;
    el.pdfFrame.hidden = false;
    el.pdfFrame.src = currentPdfUrl;
    el.downloadPdfBtn.disabled = false;

    const elapsed = Math.round(performance.now() - t0);
    const kb = (pdfBytes.length / 1024).toFixed(1);
    el.statusText.textContent = `Compiled PDF (${kb} KB) in ${elapsed} ms`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    el.statusText.textContent = `Compile error: ${msg}`;
    console.error("Typst compile failed:", err);
  } finally {
    el.compileBtn.disabled = false;
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugifyFilename(title: string): string {
  const clean = title.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "");
  return clean || "graded-reader";
}

function loadSample(id: string): void {
  const sample = SAMPLES.find((s) => s.id === id) ?? SAMPLES[0];
  el.titleInput.value = sample.title;
  el.authorInput.value = sample.author;
  el.subtitleInput.value = sample.subtitle;
  el.vocabInput.value = sample.vocab;
  el.namesInput.value = sample.names;
  el.storyInput.value = sample.story;
  refreshSourceAndStats();
}

for (const s of SAMPLES) {
  const opt = document.createElement("option");
  opt.value = s.id;
  opt.textContent = s.label;
  el.sampleSelect.appendChild(opt);
}

el.sampleSelect.addEventListener("change", () => loadSample(el.sampleSelect.value));
el.compileBtn.addEventListener("click", () => void compilePdf());

el.downloadTypBtn.addEventListener("click", () => {
  const src = lastTypstSource || refreshSourceAndStats();
  downloadBlob(new Blob([src], { type: "text/plain;charset=utf-8" }), `${slugifyFilename(el.titleInput.value)}.typ`);
});

el.downloadPdfBtn.addEventListener("click", () => {
  if (!currentPdfUrl) return;
  const a = document.createElement("a");
  a.href = currentPdfUrl;
  a.download = `${slugifyFilename(el.titleInput.value)}.pdf`;
  a.click();
});

for (const input of [
  el.titleInput,
  el.authorInput,
  el.subtitleInput,
  el.storyInput,
  el.vocabInput,
  el.namesInput,
]) {
  input.addEventListener("input", () => {
    refreshSourceAndStats();
  });
}

loadSample(SAMPLES[0].id);
