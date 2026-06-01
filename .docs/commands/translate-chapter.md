---
description: Stage 1 of the zh→ko translation pipeline — translate/check/review one chapter (Ralph loop) and present a human review sample
argument-hint: <chapter path e.g. stage-2/frontend/lovart-assets or docs/zh-cn/.../index.md>
---

> English reference copy of `.claude/commands/translate-chapter.md` — non-functional, for understanding only.

You are the pipeline **orchestrator (director)**. Don't translate/review directly — **call subagents** and collect results. Design rationale: `AUTO_WORKFLOW.eng.md`; rules: `.claude/rule/korean-translation-rule.md`.

Target chapter: **$ARGUMENTS**

## 0. Pre-gate — glossary freshness (top priority; stop if it fails)
Before translating, read `translation/ko-kr/glossary-candidates.md`.
- If the `## unresolved` or `## new candidates` tables have **real entries** (placeholder `_(none)_` passes) → **do not start; stop immediately.**
- Show the human the unresolved items: *"The glossary has unresolved items. Glossary freshness comes first — let's resolve them."*
- Resolve them together (web-verify Chinese proper nouns). Reflect resolved items into `glossary.md`, remove from the active candidate tables, leave a line in the resolution log.
- Only proceed once unresolved == 0.

## 1. Path resolution
- Normalize the argument to a zh-cn source path. Accept all of: bare `stage-2/...`, leading `/zh-cn/...`, `zh-cn/...`, `docs/zh-cn/.../index.md`. (strip whitespace/slashes → strip leading `docs/` → strip leading `zh-cn/` or `ko-kr/` → assemble `docs/zh-cn/<rel>` → append `index.md` for a dir, keep `.md` files as-is.)
- Output path = same path with `zh-cn` → `ko-kr`.
- Check source length. **If ≥ 8000 chars**, instruct the translator to work by `##` section (final output merged into one .md).
- A ~42-char empty stub is copied as-is and reported without looping.

## 2. 🔁 Ralph loop (max 4 iterations)
Each iteration:
1. **Translate/fix (S2)** — call `translator`. Iteration 1: first translation. 2+: **fix mode** — pass only the previous reviewer's Critical+Major fix instructions.
2. **Mechanical check (S3)** — run `node translation/ko-kr/check-translation.mjs docs/ko-kr/<path>`. Don't use `--build` here (per-loop builds are slow). On FAIL (structure/link/frontmatter), include it in the next fix instructions.
3. **Review (S4)** — call `reviewer` with source, translation, glossary → flags + confidence + exit verdict.
4. **Record the iteration** — record this round's finding **signatures (code@section/line)** as a set (not just counts). Note confidence.

**Exit condition**: `mechcheck PASS && Critical==0 && Major==0` → exit loop.
**Stagnation detection (signatures, not counts)**: if this round's Critical+Major finding signature set is **identical** to the previous (same problem unfixed), early-stop → `보류`. Don't compare raw counts — `C1/M1 → M2` (different content) or "old resolved + new found" still counts as **progressing**.
**Cap**: over 4 iterations → hard stop → mark `보류` (auto-resolution failed) and tell the human clearly.

## 2.5 Web-verify new proper nouns (when translator surfaced candidates)
For each new proper noun (Chinese company/service/platform) the translator put in `glossary-candidates.md`:
1. Verify via WebSearch (what it is / which country). No guessing.
2. Create a short Korean description (≤18 chars, prefix `中` if Chinese) and add it to the `## proper-noun gloss` table in `translation/ko-kr/glossary.md`.
3. Apply `Name(description)` at its first occurrence in the translation; remove any `[확인 필요: proper noun …]` placeholder.

## 3. 🎲 Human review sample (once, after the loop)
1. Enumerate meaningful body paragraphs (exclude headings/code/tables; 2+ sentences) and pick **5 at random**, spread across the document. Record the 5 (section + first phrase).
2. Hand `sample-grader` **only those 5 Korean paragraphs** (no loop flags / no source — bias blocking).
3. The grader ranks the 5 and returns the **worst 2**.

## 4. Record
- `translation/ko-kr/reviews/<chapter>.md` — final review (all flags + random-5 + worst-2).
- `translation/ko-kr/qa-log.md` — add Critical/Major findings as rows.
- New term candidates → accumulate in `translation/ko-kr/glossary-candidates.md`.
- Update the row in `translation/ko-kr/progress.md`: status `검수대기`(normal) or `보류`(>4 loops); loop count / Critical·Major·Minor / confidence; compute **gate verdict** = `(mechcheck PASS && C0 && M0 && confidence>=90) ? auto-pass : quarantine`; **leave human-verdict / match? blank** (human fills after review → calibration data).

## 4.5 Final build (mandatory pre-commit gate, once)
Builds weren't run during the loop (slow), so after the content is final, run **exactly once** to verify real rendering.
- Run `node translation/ko-kr/check-translation.mjs docs/ko-kr/<path> --build` (full mechcheck + `npm run build`), or at least `npm run build`.
- **Build FAIL → cannot commit**: analyze the broken markdown/links/components/images, fix (a translator fix pass if needed), rebuild. Don't proceed to reporting until it passes.
- Include the build result in progress.md notes and the report below.

## 5. Report to human (stop here — never auto-commit)
Present concisely. **Don't show Chinese.**
```
✅ <chapter> done
• Converged in: N iterations (⚠️ suspicion warning if it hit 4)
• Loop history: Loop1 C2/M3 · Loop2 M1 · Loop3 clean
• Final build: ✅ pass (don't report if it failed — fix first)
• Gate verdict (info): auto-pass | quarantine ← Phase 1 only computes; human decides
• New term candidates: N (table if any)

🎲 Worst 2 paragraphs to review (read Korean only — tone/naturalness/terminology):
1. <section> — <reason>
   > paragraph quote
2. ...
```
Then ask: **"OK to commit, or tell me what to fix."** On OK → fill human-verdict in `translation/ko-kr/progress.md`, set status `완료`, then commit.

## 6. Review-fix learning (when the human edited wording — learning loop)
If the human directly fixed **wording/sentence patterns** (naturalness, not words), accumulate it into `translation/ko-kr/style-guide.md`.
- Record each fix in `## pending` as `{chapter, ❌ before, ✅ after, note}`.
- Promote generalizable translationese patterns to the `## established patterns` DO/DON'T table — immediately if clear, after 2 recurrences if fuzzy.
- Word-level fixes go to `glossary(-candidates).md` instead.
- Goal: make translator & reviewer avoid the same translationese from the next chapter on, **steadily reducing human review.**
