# Translation Rules (zh-cn → ko-kr)

> English reference copy of `.claude/rule/korean-translation-rule.md` — non-functional, for understanding only.

Rules for translating large Chinese docs into Korean with **consistency, traceability, reviewability**. Full pipeline design: `AUTO_WORKFLOW.eng.md`.

Priority order:
1. Preserve meaning
2. Preserve structure
3. Term consistency
4. Natural Korean
5. Improve readability only without changing meaning

Accuracy beats elegant prose.

---

## Tone
**Body in polite form (`~합니다` / `~입니다` / `~하세요`).** (matches stage-1)
Prefer `~합니다`, `~할 수 있습니다`, `~해야 합니다`. Avoid marketing fluff, casual/colloquial tone, needless embellishment, arbitrary paraphrasing.
> **Exception — UI labels**: buttons/menus/fields/tabs/status values stay as short noun phrases **without polite endings** (Rule 4).

**Naturalness**: follow the established DO/DON'T patterns in `translation/ko-kr/style-guide.md`. These are translationese bans accumulated from human review; the translator applies them from the start and the reviewer flags violations as N1.

---

## Mandatory rules
### 1. Don't drop content
Without explicit instruction, never summarize/omit/merge/delete any sentence, paragraph, table row, list item, heading, caption, note, warning, footnote. If a source sentence is unclear, translate as literally as possible and mark `U1`.

### 2. Preserve structure
Keep headings, numbering, bullets, tables, code blocks, captions, warnings, notes, UI labels, section order as in the source. Don't reorder sections or arbitrarily merge paragraphs.

### 3. Follow the glossary
Before translating, check `translation/ko-kr/glossary.md` (4 columns: Chinese · Korean standard · keep-English policy · forbidden terms).
- Use the exact Korean standard for glossary terms. `원문유지` = don't translate; `외래어표기` = use the fixed Korean loanword.
- **Never** use forbidden terms. Don't invent synonyms or use alternates for readability.
- Recurring terms not in the glossary go to `translation/ko-kr/glossary-candidates.md` (don't translate inconsistently).

### 4. Keep UI terms stable
UI labels/buttons/menus/fields/tabs/status: short noun phrases, no polite endings, no paraphrasing, identical labels stay identical. e.g. 保存→저장, 删除→삭제, 确认→확인, 取消→취소.

### 5. Mark uncertain translation (U1)
For multi-meaning sentences, don't silently guess. Format: `translation [확인 필요: reason]`.

### 6. Don't change technical terms carelessly (no translation)
Unless the glossary says otherwise, keep as-is: product names, API names, file names, function names, variable names, code identifiers, URLs, version numbers, error codes, config keys. Code identifiers are never translated.

**Keep industry-standard terms in English when ambiguous**: terms that become awkward/unclear in Korean (e.g. `text-to-image`, `image-to-image`) stay in **English**. No forced transliteration (문생도, 텍스트→이미지, etc.). When decided, register them as `원문유지` in the glossary.

### 7. Proper-noun gloss on first mention (companies/services unfamiliar to Korean readers)
Names in the glossary `## proper-noun gloss` table (Chinese firms, AI models, services Korean readers won't recognize):
- Write `Name(description)` **only on first mention per chapter**, using the table's "first-mention form" **verbatim** (don't reword — consistency). e.g. first `Trae(中 ByteDance's AI coding IDE)` → later `Trae`.
- **From the second mention, name only.** Don't repeat the description.
- **New proper nouns (standing rule)**: for unfamiliar names not in the table, the translator does **not invent** a description — adds it to `glossary-candidates.md`. The orchestrator **web-verifies** and adds it to the gloss table, then the first-mention rule applies. (Until verified, leave the name only with `[확인 필요: proper-noun description unverified]`.)

---

## VitePress preservation (breakage fails the build)
- **Code fences**: **translate the natural language inside.** This educational doc requires readers to understand even in-code content, so translate: code comments; natural-language string literals (system prompts/intent templates like `SYSTEM_PROMPT`, `INTENT_PROMPT_TEMPLATE`; UI labels/placeholder text; user-facing messages; print/output text); **test/example natural-language input paragraphs** (e.g. sample article body); natural-language output examples. **But keep original**: code identifiers, variable/function/class names, syntax, API URLs/endpoints, model names, config keys, file paths, import paths, CLI flags, error codes (same as Rule 6). ⚠️ **Prompt translation consistency**: if you translate an output-format instruction inside a prompt (e.g. "数字 + 中文描述"), check it doesn't conflict with the parsing/branching code — keep both sides consistent.
- **Inline code**: keep code identifiers; translate only if the inline span is a natural-language phrase.
- **frontmatter**: keys unchanged, only values translated.
- **Markdown links**: translate visible text, keep URLs/paths. Don't rename files.
- **Heading anchors**: if a translated heading breaks an internally-referenced `#anchor`, pin `## Title {#original-anchor}`.
- **Directives** (`::: tip` etc.): keep the directive name, translate content.
- **Image paths**: don't copy into ko-kr; reference zh-cn. **`../` count depends on depth** — go up as many dirs as the ko file sits below `docs/`. stage-1 (`docs/ko-kr/stage-1/<chapter>/`) → `../../../zh-cn/...` (3 levels). stage-2 (`docs/ko-kr/stage-2/<category>/<chapter>/`) → `../../../../zh-cn/...` (4 levels, extra category folder). If unsure, don't guess — `check-translation.mjs` verifies real file existence and FAILs on wrong depth.
- **Vue components**: keep component names & prop keys, translate only text prop values.
- **HTML tags**: keep tags/attributes, translate only inner text.

---

## Output location & workflow
- Write translations directly into `docs/ko-kr/<same path>` (no separate chunk docs).
- Large chapters (~8000+ chars): translate/review by `##` section, but merge to one `.md`.
- Per-chapter review → `translation/ko-kr/reviews/<chapter>.md`; status → `translation/ko-kr/progress.md`; findings/fixes → `translation/ko-kr/qa-log.md`.

---

## Review flag system (used by the reviewer)
Mechanical-countable things (residual Chinese, structure counts, links, forbidden terms, build) are handled by `translation/ko-kr/check-translation.mjs`, so the reviewer focuses **only on meaning/nuance**.

| Code | Flag | Severity |
|------|------|----------|
| `A1` mistranslation / `A2` omission / `A3` hallucination·addition | 🔴 Critical |
| `A4` over-paraphrase / `T1` terminology drift / `U1` ambiguous source | 🟠 Major |
| `N1` unnatural Korean / `N2` tone violation | 🟡 Minor |

Severity handling: 🔴 Critical → must fix, report to human. 🟠 Major → fix, human checks if nominated. 🟡 Minor → fix quietly (accumulate), don't report.
Loop exit (Ralph): `Critical 0 && Major 0 && mechcheck PASS`. Minor doesn't block exit.

---

## Hard prohibitions
Summarizing the source · dropping examples/notes/table rows · renaming terms without a glossary update · translating the same Chinese term differently · translating code identifiers · inventing missing context · removing ambiguity without marking it · changing heading hierarchy.
