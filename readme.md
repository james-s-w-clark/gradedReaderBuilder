# Graded Reader Builder

**Build print-ready PDF graded readers in one click — 100% in your browser, with zero LaTeX, zero JDK, and zero server cost.**

> **Live Web App:** https://james-s-w-clark.github.io/gradedReaderBuilder/  
> *(Looking for the 2019 Kotlin + JavaFX + XeLaTeX desktop version? It is preserved at git tag [`v1-legacy-kotlin-xelatex`](../../tree/v1-legacy-kotlin-xelatex).)*

## Why Print-Ready Graded Readers?

Digital readers already have pop-up dictionaries (Pleco, Yomitan, etc.), so the real magic of **Graded Reader Builder** is **screen-free, distraction-free printed reading**:
- **Single-pass Typst-WASM PDF typesetting:** Compiles crisp A5 print-ready PDFs directly in your browser using `@myriaddreamin/typst.ts` and Noto Sans SC.
- **Smart `page.num` vocabulary superscripts:** Every vocabulary word is ordered by first appearance in the story; later occurrences point right back to the page where the word was first introduced.
- **Balanced 2-column per-page glossaries *or* Tufte-style wide-margin notes (A4):** Choose compact A5 footers or an A4 right-hand side column you can cover with a bookmark to self-test.
- **Character names, Key Patterns, and optional 1-page Chapter Exercises:** Optional Pinyin on character names (underline, italics, or bold), a Key Patterns grammar box, and end-of-chapter retrieval practice (comprehension, fill-in-the-blank, and speaking/writing prompts).
- **The PDF is your Save Point:** Every compiled PDF embeds its book data and settings in PDF metadata—drop an old PDF + an updated Anki deck back into the browser to restore your book or generate a serialized sequel using only your newest words.
- **Automatic numbered-to-toned Pinyin:** Write `yi1xia4` or `yīxià` and both render with clean Unicode tone marks.
- **Anki-to-Story workflow:** Drop an Anki `.apkg` or `.txt` export in your browser, pick recent or often-forgotten words, copy a structured story prompt into your own AI (or write the story yourself), paste it back, and compile a printable PDF.

## The Research Behind the Pacing

The built-in **Vocab Pacing** presets (`Relaxed`, `Steady`, `Dense`) and AI story prompt rules are based on extensive-reading research rather than guesswork:

- **The 98% coverage rule:** [Hu & Nation (2000)](https://nflrc.hawaii.edu/rfl/PastIssues/rfl131hu.pdf) found that learners need roughly **98% known running words** (~1 unknown word per 50 words) for smooth, unassisted reading where context clues actually work. Below **95%**, unknown words start colliding in the same sentence and reading turns into puzzle-solving.
- **2–3 new words per A5 page:** One printed A5 Chinese page at 12pt holds ~180–220 characters (~110–140 words), so **2–3 new words per page** (`Steady`) hits the ~98% sweet spot without overwhelming the page footer.
- **Spaced recycling beats single exposure:** Studies on incidental vocabulary learning from graded readers ([Waring & Takaki, 2003](https://nflrc.hawaii.edu/rfl/October2003/waring/waring.html); [Nation & Wang, 1999](https://nflrc.hawaii.edu/rfl/PastIssues/rfl122nation.pdf)) show that seeing a new word once rarely sticks, whereas **6–12+ spaced encounters** in meaningful context dramatically improve retention. Publishers like [Mandarin Companion](https://mandarincompanion.com/what-is-extensive-reading/) apply this by keeping total unique characters tightly bounded and recycling them across chapters.
- **Applied in the prompt:** The generated story prompt auto-scales story length and chapter count from your target word count, limits sentences to **at most 1 new word**, asks for **3–5× spaced repetition** across dialogue and narration, and tells the AI not to sneak in unglossed literary idioms outside your HSK level.

## History & Why This Rewrite Exists

I've been coming back to this idea on and off since 2017. Getting automatic per-page vocabulary footers and `page.num` superscripts into a nice printable PDF, without asking people to install a pile of heavy tools, turned out to be trickier than I expected. Here's how the earlier attempts went:

| Year | Approach | What worked | What didn't |
| :--- | :--- | :--- | :--- |
| **2017** | Manual XeLaTeX template (`Graded-Reader-Template-TeX-old`) | Got the book look right: title page, centered chapters, underlined character names, and split left/right vocab footers. | Doing every `\textsuperscript{1.2}` and footer split by hand got old very fast. |
| **2019** | Kotlin + JavaFX + XeLaTeX desktop app (`v1.0`–`v1.3`, Java 12) | Automated the whole thing from plain text (`story`, `vocab`, `names`) and added a Vocabulary Index at the back. | Needed a hacky 2-pass loop: render once with `xelatex`, scrape the PDF with PDFBox to see which words landed on each page, splice footers back into `.tex`, and compile again. Users also had to install Java 12, JavaFX, XeLaTeX, and CJK fonts, which was never realistic without building a huge custom installer. |
| **2020** | Kotlin + Spring Boot server (`gradedReaderBuilderServer`) | Some good logic improvements: ordering vocab by first appearance in the story, converting numbered pinyin (`yi1xia4` to `yīxià`) to drop `xpinyin`, and trying out more languages. | Still relied on server-side XeLaTeX, and I didn't want to host, maintain, or pay for a PDF-rendering backend (and users definitely shouldn't have to either). |
| **2023** | Scala + Laika spike (`gradedReaderBuilder-ng`) | Explored moving away from LaTeX using Markdown/reST to PDF. | Ran into the exact same 2-pass footer problem: there was no clean way to know which words landed on which page in a single pass. |
| **2026 (v2)** | **Browser-only Typst WASM (`web/`)** | Runs completely in the browser with nothing to install and nothing to host. Typst's built-in `context` and `query()` handle `page.num` superscripts and balanced 2-column page footers in one pass. | Early days, so expect rough edges as I keep tinkering. |

### A Note on AI-Assisted Development

The last desktop release here was **`1.3` (2019, Java 12 + JavaFX + XeLaTeX)**, kept at tag [`v1-legacy-kotlin-xelatex`](../../tree/v1-legacy-kotlin-xelatex).

I don't have loads of spare time right now, but I still want to explore this space, mostly because I'd love to read more long-form Mandarin on paper and away from screens. From v2 onward, the code here is AI-assisted so I can try ideas and keep things moving without spending whole weekends wrestling with setup. The core logic stays small and covered by unit tests plus real `typst compile` PDF checks (`mise run check`). Issues, PRs, and ideas are always welcome.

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
- [`docs/IDEAS.md`](./docs/IDEAS.md) — L2A & product roadmap (Tufte-style wide-margin glosses, chapter retrieval exercises, PDF-as-save-point sequels, grammar patterns, and ThunderCards audio bridge).
- [`docs/LEGACY_AUDIT.md`](./docs/LEGACY_AUDIT.md) — Synthesis of all 5 historical repos (2017–2023) and why Typst-WASM replaced the 2-pass XeLaTeX + PDFBox pipeline.
