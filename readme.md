# Graded Reader Builder

**Build print-ready PDF graded readers in one click — 100% in your browser, with zero LaTeX, zero JDK, and zero server cost.**

> **Live Web App:** https://james-s-w-clark.github.io/gradedReaderBuilder/  
> *(Looking for the 2019 Kotlin + JavaFX + XeLaTeX desktop version? It is preserved at git tag [`v1-legacy-kotlin-xelatex`](../../tree/v1-legacy-kotlin-xelatex).)*

## Why Print-Ready Graded Readers?

Digital readers already have pop-up dictionaries (Pleco, Yomitan, etc.), so the real magic of **Graded Reader Builder** is **screen-free, distraction-free printed reading**:
- **Single-pass Typst-WASM PDF typesetting:** Compiles crisp A5 print-ready PDFs directly in your browser using `@myriaddreamin/typst.ts` and Noto Sans SC.
- **Smart `page.num` vocabulary superscripts:** Every vocabulary word is ordered by first appearance in the story; later occurrences point right back to the page where the word was first introduced.
- **Balanced 2-column per-page glossaries:** Each page footer automatically lists *only* the new vocabulary introduced on that page, split evenly across left and right columns.
- **Underlined character names & back-of-book Vocabulary Index.**
- **Automatic numbered-to-toned Pinyin:** Write `yi1xia4` or `yīxià` — both render with clean Unicode tone marks.

## Local Development & Verification

Managed with [`mise`](https://mise.jdx.dev/) (pins `node = "26"` and `typst = "0.15.1"`):

```bash
mise install
mise run setup    # Install web/ dependencies
mise run dev      # Start Vite dev server
mise run check    # Typecheck + Vitest unit tests + real Typst CLI PDF integration test + production build
```

Pushing to `master` automatically builds and deploys `web/dist/` to GitHub Pages via [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml).

## Docs

- [`AGENTS.md`](./AGENTS.md) — Architecture invariants, Typst single-pass rules, and verification commands.
- [`docs/LEGACY_AUDIT.md`](./docs/LEGACY_AUDIT.md) — Synthesis of all 5 historical repos (2017–2023) and why Typst-WASM replaced the 2-pass XeLaTeX + PDFBox pipeline.
