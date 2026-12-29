# Graded Reader Builder — Product & L2A Ideas Backlog

Captured ideas for future iterations, grounded in Second Language Acquisition (SLA) research and practical print-reading ergonomics.

---

## High-Priority / Next Up

### 1. Tufte-Style Wide-Margin Glosses (A4 Side Column)
- **Research basis:** SLA gloss-placement studies show marginal glosses placed beside the line of text beat bottom-of-page footers for reading flow and incidental vocabulary retention (less eye travel and working-memory disruption).
- **Design:** Add a **Gloss Layout** toggle: **`Footers (A5 compact)`** vs. **`Wide Margin (A4 / Tufte-style)`**.
- **Paper bonus:** Readers can easily cover the right-hand margin with a bookmark or index card to self-test while reading.

### 2. Optional 1-Page Chapter Exercises (Retrieval Practice)
- **Research basis:** Extensive reading builds recognition, while low-stakes retrieval practice after each chapter strengthens long-term retention against the forgetting curve.
- **Design:** Optional `===EXERCISES===` section generating a clean 1-page mix at the end of each chapter:
  - 2–3 simple L2 comprehension questions (e.g., *"林明为什么走进咖啡馆？"*)
  - Short cloze / fill-in-the-blank reusing 3–4 target words from that chapter
  - 1 personal speaking/writing prompt (e.g., *"你下雨的时候喜欢做什么？"*)

### 3. "The PDF Is the Save Point" — Serialized Narrow Reading
- **Research basis:** Krashen's **narrow reading** (multiple chapters/episodes with the same characters and setting) accelerates comprehension and vocabulary recycling.
- **Design:** Embed lightweight JSON metadata (settings, characters, vocab list, story markdown) inside the compiled PDF (via PDF metadata / embedded file stream).
- **Workflow:** Drop your *previous* PDF + an *updated* Anki deck into the browser → the app extracts your characters, story recap, and already-covered words, and generates a **"Next Chapter / Sequel"** prompt weaving in your newest Anki words. Zero accounts, zero cloud database—the PDF itself is the save file.

### 4. Collocations & Level-Appropriate Grammar Patterns
- **Research basis:** Moving from passive recognition to active use requires multi-word chunks and sentence patterns, not just isolated lemmas.
- **Design:** Allow glossing short patterns/collocations (e.g., `干脆…吧`, `对…熟悉`) alongside single words, plus a compact **Key Patterns** box in the front matter alongside Characters & Vocabulary Preview so each reader delivers grammar wins appropriate to the learner's level.

### 5. Character Name Styling Toggle
- Add a display option for character names in the story body: **Teal underline** (current default), **Italics**, or **Subtle bold**.

---

## Future Explorations

### 6. Bridge to ThunderCards (Audio-Assisted Reading)
- Pair printed reading with **Audio-Assisted Reading (AAR)** to connect Hanzi with spoken prosody and tones.
- Add a subtle back-page QR code (or 1-click **"Send key sentences to ThunderCards"** export) so you can drill the chapter's sentences eyes-free on your next walk with [ThunderCards](https://james-s-w-clark.github.io/thundercards-audio/).

### 7. L1 → L2 Progressive Glossing (HSK 4–5+)
- *To revisit and unpack further:* Explore a **Gloss Language** toggle for upper-intermediate learners that explains new words in **simple target-language Mandarin** (e.g., `干脆 · gāncuì · 直接做，不再犹豫`) with optional English fallback, encouraging deeper L2 semantic networking once L1 translations are no longer needed.
