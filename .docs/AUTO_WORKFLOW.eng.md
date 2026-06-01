# Automated Translation Workflow (zh-cn → ko-kr)

> This document describes the full flow, components, and policies of the **semi-automated translation pipeline** that converts Chinese source docs (`docs/zh-cn/`) into Korean (`docs/ko-kr/`).
> For fine-grained rules, open the individual files. The goal here is to convey *how it runs*.
>
> ⚠️ **This is currently the Phase 1 (interim) setup.** A human reviews each chapter once while the system accumulates calibration data for the automated gate; once enough data is gathered, it graduates to Phase 2 (near-unattended automation). (See the bottom section.)

---

## 1. One-line summary

> Instead of handing the whole translation to an AI "in one shot," we put it on a conveyor belt: **translate → mechanical checks → AI review → (loop) → human sample review**. The human does **not** read Chinese and only looks at the **2 most suspicious paragraphs**.

The goal is not a "perfect translation" but **consistent quality that doesn't drift at scale**. So terminology and style are pinned down as standards, and whatever a machine can verify, the machine verifies.

---

## 2. Core philosophy (why it's built this way)

- **The reviewer can't read Chinese and full inspection is impossible** → use human eyes minimally, but make that minimum unbiased.
- **Self-review can't be trusted** → **separate** the translating AI from the reviewing AI. The sample-selecting AI is separated too.
- **AI phrases the same concept differently each time** → pin words with the **ubiquitous-language glossary**, pin sentence patterns with the **style guide**.
- **Let the machine do what the machine can count** → structure, links, images, and build are handled by a script; meaning and nuance by the AI reviewer. (No overlap.)

---

## 3. End-to-end flow

```
/translate-chapter <chapter path>
        │
   [0] Pre-gate ── if the glossary has unresolved candidates, STOP (resolve first)
        │
   [1] Path resolution (zh-cn source → ko-kr output path; section-based if >8k chars)
        │
   [2] 🔁 Ralph loop (max 4 iterations)
        │   ① translate/fix   (translator, sonnet)
        │   ② mechanical check (check-translation.mjs — not an AI)
        │   ③ semantic review  (reviewer, opus → flags + confidence)
        │   └ exit condition: mechcheck PASS && Critical 0 && Major 0
        │
   [2.5] Web-verify new proper nouns → add to glossary gloss table
        │
   [3] 🎲 Human sample ── random 5 paragraphs → sample-grader picks the worst 2
        │
   [4] Record (reviews / qa-log / progress / glossary-candidates)
        │
   [4.5] Final build (npm run build) ── cannot commit if it fails
        │
   [5] Report to human → commit on approval (never auto-commits)
        │
   [6] If the human edited wording → accumulate it into the style guide (learning)
```

---

## 4. Components

### 4-1. Three agents (`.claude/agents/`)

| Agent | Model | Role | Permissions |
|---|---|---|---|
| **translator** | sonnet | zh→ko translation. Follows glossary & style guide. Emits per-section confidence | read/write |
| **reviewer** | opus | Source↔translation comparison. Judges with a fixed flag set. **Never edits — only points out problems** | read-only |
| **sample-grader** | sonnet | Receives 5 random paragraphs **blind**, ranks by Korean quality → worst 2 | read-only |

> **Why three?** If the translator reviews its own work, it can't see its blind spots → separate reviewer. If the reviewer only picks "what it's unsure about," that's also biased (it never surfaces things it's confidently wrong about) → the sample is drawn **at random**, and that grading is done by a **third party (sample-grader) that doesn't know the source or the flags**.

### 4-2. Slash command (`.claude/commands/translate-chapter.md`)

The orchestrator (director). It runs [0]–[6] in order, calls the agents, and collects results. It does not translate or review directly.

### 4-3. Mechanical check script (`translation/ko-kr/check-translation.mjs`)

A zeroth gate that runs via `node` with no AI. Checks:

1. **Structure parity** — heading/list/table-row/code-fence/image/link counts match the source
2. **Frontmatter key preservation** — keys unchanged, only values translated
3. **Internal link localization** — `/zh-cn/` links changed to `/ko-kr/`
4. **Image existence** — relative paths point to real files (auto-detects depth errors)
5. **Inline code preservation** — source inline-code tokens remain in the translation
6. **Residual Chinese** — Han characters in body/code blocks (under Policy C, in-code natural language must also be translated → reviewer confirms)
7. **Forbidden-term scan** — glossary forbidden terms (distinctive, 4+ chars)
8. **Build** (`--build`) — `npm run build` passes

### 4-4. Data assets (`translation/ko-kr/`)

| File | Role |
|---|---|
| `glossary.md` | **Ubiquitous-language glossary** (word-level standard). See §6 |
| `glossary-candidates.md` | New term/proper-noun candidates (moved to glossary on approval) |
| `style-guide.md` | Naturalness **DO/DON'T** (sentence-pattern standard). Accumulated from human edits |
| `qa-log.md` | Flags and fixes found in review (traceability) |
| `progress.md` | Per-chapter status + **automated-gate calibration data** |
| `reviews/<chapter>.md` | Final review report per chapter |

> Translations are written directly into `docs/ko-kr/`, and images are not copied — they reference `docs/zh-cn/` via relative paths.

---

## 5. Policies (numbers & rules)

| Policy | Value | Description |
|---|---|---|
| **Ralph loop max iterations** | **4** | If exceeded, hard stop → marked `보류` (auto-resolution failed) for the human |
| **Loop exit condition** | `mechcheck PASS && Critical 0 && Major 0` | Minor does not block exit (fixed quietly and accumulated) |
| **Stagnation detection** | Compare finding **signature** sets (code@location) | If only the count matches but contents changed, it's treated as progressing. If the same problem stays unfixed, early-stop |
| **Human sample** | random **5 paragraphs → worst 2** | The pool is random (zero bias); the worst-2 just spends human attention efficiently |
| **Auto-pass gate** | `mechcheck PASS && C0 && M0 && confidence ≥ 90 && build PASS` | Otherwise `격리` (quarantined — human reviews) |
| **Tone** | polite form (`~합니다`) | UI labels stay as noun phrases without polite endings |
| **In-code natural language (Policy C)** | **translated** | Comments, system prompts, UI labels, test samples → Korean. Only code identifiers, variable names, API URLs, model names stay original |
| **Industry-standard terms** | keep **English** if ambiguous | e.g. `text-to-image`, `image-to-image` (no forced transliteration) |
| **Image path depth** | stage-1=`../../../`, stage-2=`../../../../` | Depth differs by whether a category folder exists. Wrong depth → mechcheck FAIL |

### Flag system (the reviewer judges using only this list)

| Code | Flag | Severity |
|---|---|---|
| `A1` mistranslation / `A2` omission / `A3` hallucination·addition | meaning damage | 🔴 Critical |
| `A4` over-paraphrase / `T1` terminology drift / `U1` ambiguous source | | 🟠 Major |
| `N1` unnatural Korean / `N2` tone violation | | 🟡 Minor |

🔴 Critical / 🟠 Major → must fix (loop continues). 🟡 Minor → does not block exit; fixed quietly.

---

## 6. Ubiquitous-language glossary (a dictionary that keeps growing)

Translation consistency is 80% glossary. It stops the AI from rendering the same concept differently each time.

### Glossary structure (`glossary.md`)
- **Word standard table** — 4 columns: `Chinese | Korean standard | keep-English policy | forbidden terms`
  - *keep-English policy*: `원문유지` (don't translate) / `외래어표기` (fixed Korean loanword) / `번역` (translate)
  - *forbidden terms*: wrong alternatives the AI might drift to (e.g. 用户→사용자, forbidden: "유저·고객")
- **Proper-noun gloss table** — companies/services unfamiliar to Korean readers (Chinese firms, etc.) get `Name(description)` **on first mention only**, then just the name. Descriptions are added after **web verification**. (e.g. `Trae(中 ByteDance's AI coding IDE)`)

### How it grows (how the dictionary accumulates)
```
New term found during translation
   ├─ general term   → glossary-candidates.md (new candidate)
   └─ proper noun     → orchestrator web-verifies → added directly to glossary gloss table
        │
   Human approves candidate → moved into glossary.md main table + removed from candidates
        │
   From the next chapter, translator & reviewer enforce that standard
```
- **Pre-gate**: if `glossary-candidates.md` has unresolved candidates, `/translate-chapter` **will not start translating.** (Glossary freshness comes first.)

### Style guide (`style-guide.md`) — sentence-pattern dictionary
If the glossary is for *words*, this is for *sentence patterns*. Translationese that humans fix during review is accumulated as **DO/DON'T**.
```
Human fixes wording → recorded in style-guide "pending"
   → (immediately if clear / after 2 recurrences if fuzzy) promoted to "established patterns"
   → translator avoids that translationese from the start; reviewer flags violations as N1
```
→ The more chapters processed, the **less the human has to fix.**

---

## 7. Consistency & verification (current interim setup)

| What | How (current) |
|---|---|
| **Term consistency** | glossary (words) + style-guide (patterns) enforced. Forbidden-term machine scan + reviewer T1 |
| **Meaning accuracy** | A separate opus reviewer compares against the source (human doesn't read Chinese) |
| **Structure/links/images** | check-translation.mjs mechanical checks (count parity + image existence) |
| **Build stability** | One mandatory `npm run build` before commit |
| **Human quality estimation** | Only the random-5 → worst-2 sample is checked (unbiased sample) |
| **Auto/human verdict calibration** | progress.md records gate-verdict vs human-verdict → accumulates agreement rate |

> This setup is **not final — it's being tuned while running.** Thresholds (confidence 90, 4 loops, etc.) will be adjusted as data accumulates.

---

## 8. Phase 1 → Phase 2 (now / later)

| | Phase 1 (now) | Phase 2 (later) |
|---|---|---|
| Execution | One chapter at a time, manual `/translate-chapter` | Many chapters auto-continuous (workflow) |
| Human review | **every chapter** (check worst 2) | **only quarantined ones** (auto-passed are not reviewed) |
| Purpose | **collect calibration data** for the auto gate | bulk automatic processing |

The stages (translate/check/review) stay the same; only the **final verdict mechanism** changes. Once "gate = auto-pass" and "human = OK" agree consistently in Phase 1, the gate is trusted and we switch to Phase 2. (Decided by agreement count, not by gut feeling.)

---

## 9. Directory map

```
.claude/
  agents/         translator.md · reviewer.md · sample-grader.md
  commands/       translate-chapter.md          (orchestrator)
  rule/           korean-translation-rule.md    (full translation rules)
translation/
  ko-kr/
    glossary.md              ubiquitous-language glossary (words)
    glossary-candidates.md   new candidates (gate)
    style-guide.md           naturalness DO/DON'T (patterns)
    qa-log.md                flags & fix history
    progress.md              per-chapter status + calibration data
    reviews/                 per-chapter review reports
    check-translation.mjs    mechanical check script
docs/
  zh-cn/          source (original images)
  ko-kr/          translation output (images reference zh-cn)
```
