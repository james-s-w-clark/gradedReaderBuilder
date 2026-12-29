import "./styles.css";
import { $typst, loadFonts } from "@myriaddreamin/typst.ts";
import {
  parseAnkiPlainText,
  parseApkgBytes,
  selectAnkiTargetVocab,
  type AnkiImportSummary,
  type AnkiSelectionMode,
} from "./core/ankiImport";
import { parseNamesText, parseVocabText, type ReaderInput, type VocabEntry } from "./core/parser";
import { SAMPLES } from "./core/samples";
import {
  buildStoryPrompt,
  computeStoryPlan,
  parseAiStoryResponse,
  type VocabPacing,
} from "./core/storyPrompt";
import {
  generateTypstDocument,
  type BodyFontMode,
  type GlossaryPosition,
  type ReaderLayoutOptions,
  type SuperscriptMode,
} from "./core/typstGenerator";

const TYPST_COMPILER_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-web-compiler@0.7.0/pkg/typst_ts_web_compiler_bg.wasm";

const CJK_FONT_URLS = [
  "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@f8d157532fbfaeda587e826d4cd5b21a49186f7c/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf",
  "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@f8d157532fbfaeda587e826d4cd5b21a49186f7c/Sans/SubsetOTF/SC/NotoSansSC-Bold.otf",
  "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@f8d157532fbfaeda587e826d4cd5b21a49186f7c/Serif/SubsetOTF/SC/NotoSerifSC-Regular.otf",
];

const el = {
  sampleSelect: document.getElementById("sampleSelect") as HTMLSelectElement,
  titleInput: document.getElementById("titleInput") as HTMLInputElement,
  authorInput: document.getElementById("authorInput") as HTMLInputElement,
  subtitleInput: document.getElementById("subtitleInput") as HTMLInputElement,
  storyInput: document.getElementById("storyInput") as HTMLTextAreaElement,
  vocabInput: document.getElementById("vocabInput") as HTMLTextAreaElement,
  namesInput: document.getElementById("namesInput") as HTMLTextAreaElement,
  superscriptModeSelect: document.getElementById("superscriptModeSelect") as HTMLSelectElement,
  bodyFontSelect: document.getElementById("bodyFontSelect") as HTMLSelectElement,
  glossaryPositionSelect: document.getElementById("glossaryPositionSelect") as HTMLSelectElement,
  statsBar: document.getElementById("statsBar") as HTMLDivElement,
  statusText: document.getElementById("statusText") as HTMLSpanElement,
  compileBtn: document.getElementById("compileBtn") as HTMLButtonElement,
  downloadTypBtn: document.getElementById("downloadTypBtn") as HTMLButtonElement,
  downloadPdfBtn: document.getElementById("downloadPdfBtn") as HTMLButtonElement,
  emptyState: document.getElementById("emptyState") as HTMLDivElement,
  pdfFrame: document.getElementById("pdfFrame") as HTMLIFrameElement,
  typstPreview: document.getElementById("typstPreview") as HTMLPreElement,
  ankiFileInput: document.getElementById("ankiFileInput") as HTMLInputElement,
  ankiModeSelect: document.getElementById("ankiModeSelect") as HTMLSelectElement,
  ankiCountSelect: document.getElementById("ankiCountSelect") as HTMLSelectElement,
  ankiStatus: document.getElementById("ankiStatus") as HTMLParagraphElement,
  ankiChipList: document.getElementById("ankiChipList") as HTMLDivElement,
  promptGenreSelect: document.getElementById("promptGenreSelect") as HTMLSelectElement,
  promptLevelSelect: document.getElementById("promptLevelSelect") as HTMLSelectElement,
  promptPacingSelect: document.getElementById("promptPacingSelect") as HTMLSelectElement,
  copyPromptBtn: document.getElementById("copyPromptBtn") as HTMLButtonElement,
  promptCopyStatus: document.getElementById("promptCopyStatus") as HTMLParagraphElement,
  aiResponseInput: document.getElementById("aiResponseInput") as HTMLTextAreaElement,
  importAiBtn: document.getElementById("importAiBtn") as HTMLButtonElement,
  aiImportStatus: document.getElementById("aiImportStatus") as HTMLParagraphElement,
};

let compilerConfigured = false;
let currentPdfUrl: string | null = null;
let lastTypstSource = "";
let lastCompiledSource = "";
let loadedAnkiDeck: AnkiImportSummary | null = null;
let activeTargetVocab: VocabEntry[] = [];
let activeKnownVocab: VocabEntry[] = [];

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

function readLayoutOptions(): ReaderLayoutOptions {
  return {
    superscriptMode: el.superscriptModeSelect.value as SuperscriptMode,
    bodyFont: el.bodyFontSelect.value as BodyFontMode,
    glossaryPosition: el.glossaryPositionSelect.value as GlossaryPosition,
  };
}

function syncStaleState(): void {
  if (!currentPdfUrl) return;
  const isStale = lastTypstSource !== lastCompiledSource;
  el.downloadPdfBtn.disabled = isStale;
  el.downloadPdfBtn.title = isStale ? "Recompile PDF to include your latest changes" : "";
  el.statusText.classList.toggle("is-stale", isStale);
  if (isStale) {
    el.statusText.innerHTML =
      "Changes made since last compile — click <strong>Compile PDF</strong> to update preview &amp; download.";
  }
}

function refreshSourceAndStats(): string {
  const input = readInput();
  const { typstSource, annotated } = generateTypstDocument(input, readLayoutOptions());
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

  syncStaleState();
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
    lastCompiledSource = typstSource;
    el.downloadPdfBtn.disabled = false;
    el.downloadPdfBtn.title = "";
    el.statusText.classList.remove("is-stale");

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
  el.superscriptModeSelect,
  el.bodyFontSelect,
  el.glossaryPositionSelect,
]) {
  input.addEventListener("input", () => {
    refreshSourceAndStats();
  });
  input.addEventListener("change", () => {
    refreshSourceAndStats();
  });
}

loadSample(SAMPLES[0].id);

// --- Anki-to-Story Workflow ---
function refreshAnkiSelection(): void {
  if (!loadedAnkiDeck || loadedAnkiDeck.cards.length === 0) {
    activeTargetVocab = [];
    activeKnownVocab = [];
    el.ankiChipList.innerHTML = "";
    return;
  }

  const mode = el.ankiModeSelect.value as AnkiSelectionMode;
  const count = Number(el.ankiCountSelect.value) || 15;
  const { target, known } = selectAnkiTargetVocab(loadedAnkiDeck.cards, mode, count);
  activeTargetVocab = target;
  activeKnownVocab = known;

  const schedNote = loadedAnkiDeck.hasScheduling
    ? ` (${known.length} mature known words)`
    : " (no scheduling info — using order/sample)";
  el.ankiStatus.textContent = `Loaded ${loadedAnkiDeck.totalNotes} notes from .${loadedAnkiDeck.sourceType}${schedNote}. Picked ${target.length} target words:`;

  el.ankiChipList.innerHTML = "";
  for (const item of target) {
    const span = document.createElement("span");
    span.className = "chip";
    span.textContent = item.extra ? `${item.word} (${item.extra})` : item.word;
    span.title = item.meaning;
    el.ankiChipList.appendChild(span);
  }
}

el.ankiFileInput.addEventListener("change", async () => {
  const file = el.ankiFileInput.files?.[0];
  if (!file) return;

  el.ankiStatus.textContent = `Reading ${file.name} locally in browser…`;
  try {
    if (file.name.toLowerCase().endsWith(".apkg")) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      loadedAnkiDeck = await parseApkgBytes(bytes);
    } else {
      const text = await file.text();
      loadedAnkiDeck = parseAnkiPlainText(text);
    }

    if (loadedAnkiDeck.cards.length === 0) {
      el.ankiStatus.textContent = "No vocabulary entries detected in that file. Check that notes have at least 2 fields.";
      el.ankiChipList.innerHTML = "";
      return;
    }

    refreshAnkiSelection();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    el.ankiStatus.textContent = `Import error: ${msg}`;
    console.error("Anki import failed:", err);
  }
});

el.ankiModeSelect.addEventListener("change", refreshAnkiSelection);
el.ankiCountSelect.addEventListener("change", refreshAnkiSelection);

el.copyPromptBtn.addEventListener("click", async () => {
  const targetVocab = activeTargetVocab.length > 0 ? activeTargetVocab : parseVocabText(el.vocabInput.value);
  if (targetVocab.length === 0) {
    el.promptCopyStatus.textContent = "Load an Anki deck (Step 1) or add words in the Vocabulary box first.";
    return;
  }

  const pacing = el.promptPacingSelect.value as VocabPacing;
  const plan = computeStoryPlan(targetVocab.length, pacing);
  const prompt = buildStoryPrompt({
    targetVocab,
    knownVocab: activeKnownVocab,
    genre: el.promptGenreSelect.value,
    level: el.promptLevelSelect.value,
    pacing,
  });

  try {
    await navigator.clipboard.writeText(prompt);
    el.promptCopyStatus.textContent = `Copied prompt for ${targetVocab.length} words (~${plan.lengthChars} chars, ~${plan.estimatedPages} A5 pages, ${plan.chapters} chapters)!`;
  } catch {
    el.promptCopyStatus.textContent = "Clipboard blocked by browser — check site permissions.";
  }
});

el.importAiBtn.addEventListener("click", () => {
  const raw = el.aiResponseInput.value.trim();
  if (!raw) {
    el.aiImportStatus.textContent = "Paste the AI response (with ===TITLE=== ... ===STORY===) first.";
    return;
  }

  const expectedWords = activeTargetVocab.map((v) => v.word);
  const parsed = parseAiStoryResponse(raw, expectedWords);

  if (!parsed.story) {
    el.aiImportStatus.textContent = "Could not find a ===STORY=== section. Make sure you pasted the full AI response.";
    return;
  }

  if (parsed.title) el.titleInput.value = parsed.title;
  if (parsed.subtitle) el.subtitleInput.value = parsed.subtitle;
  if (parsed.names) el.namesInput.value = parsed.names;
  if (parsed.vocab) el.vocabInput.value = parsed.vocab;
  el.storyInput.value = parsed.story;

  refreshSourceAndStats();

  if (expectedWords.length > 0) {
    const missingNote =
      parsed.missingTargets.length > 0
        ? ` (missed: ${parsed.missingTargets.slice(0, 5).join(", ")}${parsed.missingTargets.length > 5 ? "…" : ""})`
        : " — 100% coverage!";
    el.aiImportStatus.textContent = `Imported! ${parsed.matchedTargets.length}/${expectedWords.length} Anki words woven into story${missingNote}`;
  } else {
    el.aiImportStatus.textContent = "Imported into editor and compiling PDF…";
  }

  void compilePdf();
});
