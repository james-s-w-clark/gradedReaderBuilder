# Graded Reader Builder (`AGENTS.md`)

Context, architecture invariants, and workflow rules for **Graded Reader Builder** — a client-side WASM web app (`web/`) that turns plain text stories, vocabulary lists, and character names into print-ready **Typst-typeset PDF graded readers** with zero server cost and zero user installs.

## 1. Core Architecture & Invariants

- **100% client-side static app (`web/`):** No backend server, no LaTeX, no JDK, no PDFBox scraping.
- **Typst single-pass layout invariant:** Never reintroduce 2-pass PDF text extraction or regex splicing. All `page.num` superscripts and balanced left/right per-page vocab footers are computed natively by Typst using `context`, `state()`, and `query(<grb-vocab>)`.
- **Vocab matching & ordering (`web/src/core/annotator.ts`):**
  - Match longest vocabulary/name tokens first so multi-character words (e.g., `软件`) match before single-character substrings.
  - Order vocabulary by **first appearance in the story** (ported from `gradedReaderBuilderServer`), not raw input file order.
  - For space-delimited Latin languages (e.g., English L2), respect word boundaries; for CJK (Mandarin/Japanese), match directly on character sequences.
- **Pinyin normalization (`web/src/core/pinyin.ts`):** Convert numbered pinyin (`yi1xia4`, `nv3`, `lu:4`) to tone-marked Unicode (`yīxià`, `nǚ`, `lǜ`) while leaving already-toned pinyin untouched.

## 2. Tooling & Commands (`mise.toml`)

Always use `mise` (never `brew` or global installs). Pinned tools: `node = "26"`, `typst = "0.15.1"`, `wrangler`.

```bash
mise install
mise run setup   # npm install in web/
mise run dev     # Vite dev server
mise run test    # Vitest unit tests + real Typst CLI PDF compilation integration test
mise run check   # Typecheck + tests + production static build
```

## 3. Verification Rules

- Run `mise run check` after any change to `web/src/core/` or `web/src/`.
- Every Typst template change must pass the real `typst compile` integration test in `web/tests/typst.integration.test.ts` (verifying exit code 0 and non-empty `%PDF-` output).
- Keep commits small, atomic, and conventional (`feat:`, `fix:`, `docs:`, `chore:`).
