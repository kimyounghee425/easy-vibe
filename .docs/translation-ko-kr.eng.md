# `translation/ko-kr/` — data assets (per-file guide)

This folder holds the **live data** the translation pipeline reads and writes for the Korean locale. (One such folder per target locale, e.g. a future `translation/ja-jp/`.) Unlike `.claude/` (the tool-specific machinery), these files are **tool-agnostic** — any contributor or tool can read/use them.

For the overall flow see `AUTO_WORKFLOW.eng.md`.

```
translation/ko-kr/
  glossary.md              ubiquitous-language glossary (word standard)
  glossary-candidates.md   pending new terms/proper-nouns (gate)
  style-guide.md           naturalness DO/DON'T (sentence-pattern standard)
  qa-log.md                flags & fixes found in review (audit trail)
  progress.md              per-chapter status + gate calibration data
  reviews/<chapter>.md     final review report per chapter
  check-translation.mjs    mechanical check script (Node, no AI)
```

---

## `glossary.md` — ubiquitous-language glossary
The single word-level standard. Stops the AI from rendering the same concept differently each time.
- **Word table** — 4 columns: `Chinese | Korean standard | keep-English policy | forbidden terms`.
  - *keep-English policy*: `원문유지` (don't translate) / `외래어표기` (fixed Korean loanword) / `번역` (translate).
  - *forbidden terms*: wrong alternatives the AI might drift to (used by the reviewer's T1 check and the script's forbidden scan).
- **Proper-noun gloss table** — names Korean readers won't recognize (Chinese firms/services, etc.). Format: `Name(description)` on **first mention only**, then name only. Descriptions are web-verified before being added.
- **Read by**: translator (must comply), reviewer (judges T1), check-translation.mjs (forbidden scan).

## `glossary-candidates.md` — pending candidates (the gate)
Where newly discovered terms wait for human approval before entering `glossary.md`.
- Sections: `unresolved` (decisions needed), `new candidates` (accumulated during translation), `resolution log` (history).
- **Gate behavior**: if this file has any real (non-placeholder) entries, `/translate-chapter` **refuses to start** — glossary freshness comes first.
- Flow: discovered → here → human approves → moved into `glossary.md` and deleted here.

## `style-guide.md` — naturalness DO/DON'T (sentence patterns)
If the glossary fixes *words*, this fixes *sentence patterns*. It accumulates translationese fixes a human made during review.
- Sections: `established patterns` (a DON'T→DO table the agents apply) and `pending` (raw fixes awaiting promotion).
- Promotion: clear patterns immediately, fuzzy ones after 2 recurrences.
- **Read by**: translator (applies from the start), reviewer (flags violations as N1). This is the learning loop that steadily reduces human review.

## `qa-log.md` — flags & fixes (audit trail)
A running log of Critical/Major findings the reviewer caught and how they were fixed, per chapter. For traceability and spotting recurring problems. Append-only-ish.

## `progress.md` — status + calibration data
Per-chapter table tracking the pipeline and, crucially, **calibration data for the auto gate**.
- Columns: status, loop count, Critical/Major/Minor, confidence, **gate verdict** (auto-pass/quarantine, computed), **human verdict** + **match?** (filled by the human after review).
- The agreement between gate verdict and human verdict, accumulated here, is what decides when to switch from Phase 1 (human reviews every chapter) to Phase 2 (auto-gate; human reviews only quarantined).

## `reviews/<chapter>.md` — per-chapter review report
The final reviewer output for a chapter: loop history, all flags by severity, the random-5 sample with the worst-2 selection, glossary/proper-noun changes. One file per translated chapter.

## `check-translation.mjs` — mechanical check (Node, no AI)
The "gate 0" script. Run as `node translation/ko-kr/check-translation.mjs docs/ko-kr/<path> [--build]`. It checks only countable things (structure parity, frontmatter keys, internal-link localization, real image existence, inline-code preservation, residual Chinese, forbidden terms, and optionally `npm run build`). Meaning/nuance is deliberately left to the reviewer agent — no overlap. Exit code 0 = PASS, 1 = FAIL.
