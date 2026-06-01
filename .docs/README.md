# `.docs/` — English reference & workflow docs

This folder holds the **English documentation** for the zh-cn → ko-kr translation pipeline, so non-Korean readers can understand it. The agent/command/rule files here are **English translations** of the actual Korean tooling under `.claude/` — they are **not functional** (Claude Code does not load this folder). The working files live in `.claude/agents/`, `.claude/commands/`, `.claude/rule/`.

**Start here:** `AUTO_WORKFLOW.eng.md` — the high-level overview of how the whole pipeline runs.

```
.docs/
  AUTO_WORKFLOW.eng.md     ← overview (English) — read this first
  AUTO_WORKFLOW.kr.md      ← overview (Korean)
  AUTO_WORKFLOW.ch.md      ← overview (Chinese)
  agents/
    translator.md          EN copy of .claude/agents/translator.md
    reviewer.md            EN copy of .claude/agents/reviewer.md
    sample-grader.md       EN copy of .claude/agents/sample-grader.md
  commands/
    translate-chapter.md   EN copy of .claude/commands/translate-chapter.md
  rule/
    korean-translation-rule.md   EN copy of .claude/rule/korean-translation-rule.md
```

The live data assets (glossary, style-guide, candidates, progress, etc.) live under `translation/ko-kr/`.
