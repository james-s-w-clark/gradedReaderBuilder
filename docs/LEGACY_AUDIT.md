# Legacy Graded Reader Repos — Audit & Synthesis (2017–2023)

Before modernizing `gradedReaderBuilder` (8★, MIT) into a zero-install client-side WASM builder, we audited all 5 historical repositories to preserve every good domain idea and drop the brittle LaTeX/JDK/PDF-inspection stack.

---

## 1. Value Extracted From Each Repo

| Repo | Year / Stack | What Was Valuable | What To Drop |
| :--- | :--- | :--- | :--- |
| **`Graded-Reader-Template-TeX-old`** *(Private)* | 2017 · TeX | Established the core book aesthetic: title page, centered chapter titles, horizontal footer rule, underlined character names, superscripted vocab. | Manual XeLaTeX + `ctex`/`xpinyin`/`soul` package jungle. |
| **`gradedReaderBuilder_deprecated`** *(Private, ★1)* | Jan 2019 · Kotlin | Contains the original example PDF & screenshots referenced in the README. | Bundled platform-specific JavaFX `.so`/`.jar` binaries in git. |
| **`gradedReaderBuilder`** *(Public, ★8, MIT)* | Jun 2019 · Kotlin + JavaFX + Gradle | **Core product spec:** `word\|pinyin\|meaning` & `name\|desc` inputs, `page.num` superscripts pointing back to first-appearance page, split left/right per-page vocab footers, underlined character names, back-of-book Vocabulary Summary page. | 2-pass `xelatex` → PDFBox text scraping → regex-splicing `\thispagestyle{fN}\clearpage` into `.tex` → 2nd `xelatex` run. Requires JDK 12 + JavaFX + TeXLive/MiKTeX + system CJK fonts. |
| **`gradedReaderBuilderServer`** *(Public, ★1)* | Aug 2020 · Kotlin + Spring Boot | **Major domain-logic upgrades:** (1) Ordering vocab by **order of appearance in the story** (`getVocabOrderedByAppearance`), (2) Converting **numbered pinyin → tone-marked Unicode pinyin** (`yi1xia4` → `yīxià`) to drop `xpinyin`, (3) Avoiding static mutable footer state & styling-breaks-footer bugs, (4) Multi-language test fixtures (Mandarin, English, Korean). | Server-hosted XeLaTeX + Spring Boot deployment overhead. |
| **`gradedReaderBuilder-ng`** *(Private)* | Apr 2023 · Scala + Laika | Validated the core pain point: even Scala's Laika Markdown→PDF couldn't easily do dynamic per-page footers without a 2-pass page-splitting hack. | Unfinished Scala/sbt spike. |

---

## 2. Why Typst-WASM Solves the Root Problem

Every 2017–2023 attempt broke on the same two hurdles:
1. **Zero-install distribution:** Asking language learners or teachers to install TeXLive/MiKTeX + CJK fonts + JDK is a non-starter.
2. **The 2-pass page-footer hack:** LaTeX and Laika didn't let us cleanly know which vocab words landed on which page without rendering once, scraping the PDF, and mutating source files.

**Typst (compiled to WebAssembly in the browser via `@myriaddreamin/typst.ts`) eliminates both:**
- **Zero install, £0 hosting:** Runs 100% client-side as a static site (Cloudflare Pages/Workers or GitHub Pages), loading Noto CJK fonts on demand in the browser.
- **Native single-pass page-aware footers:** Typst's `context`, `state()`, and `query()` know the exact page number of every vocab marker during layout—automatically generating `page.num` superscripts *and* balanced left/right per-page vocab footers in one clean pass, with zero regex splicing or PDF scraping.

---

## 3. Recommendation on Legacy Kotlin/LaTeX Tooling

- **Current state:** The legacy Kotlin/JavaFX/XeLaTeX files (`src/`, `build.gradle`, `gradlew`, `input/`) are untouched for now while `web/` proves out the static WASM builder.
- **Recommended next step once `web/` is verified:** **Wipe the legacy Kotlin/JavaFX/Gradle files from `main`** (preserving a git tag like `v1-legacy-kotlin-xelatex` so nothing is ever lost). Nobody is running a 2019 Java 12 + JavaFX + XeLaTeX desktop build, and removing it keeps the 8-star repo clean, inviting, and easy to contribute to.
