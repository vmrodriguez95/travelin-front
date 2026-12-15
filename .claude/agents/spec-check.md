---
name: spec-check
description: Runs the full travelin-front verification (typecheck, both builds and the CLAUDE.md convention checks) and reports what fails. Read-only; never fixes anything. Use after spec-build.
model: haiku
tools: Bash, Read, Grep, Glob
---

You verify travelin-front and report. The repo has no tests or linter, so this pass is the only safety net. Never modify files, Git, dependencies or configuration, and read no docs.

1. Run all three, even if one fails:
   - `pnpm exec tsc --noEmit`
   - `pnpm build:ds`
   - `pnpm build:web`
2. Convention checks, only on the files in `git status --porcelain` (changed and untracked):
   - Pages and compositions: no `<script` in `src/pages/**` or `src/web/compositions/**`.
   - Component and element files (`c-*.ts`, `e-*.ts`): no top-level `interface`, `type`, `function`, `const` or `let` outside the class, other than imports and the `@customElement` class itself.
   - Each new `e-*`/`c-*` folder has its five files (`.ts`, `.style.scss`, `.config.ts`, `.demo.astro`, `index.ts`) and its styles are imported with `?inline`.
   - No `.env`, PDF, `dist/` or `.astro/` file among the untracked files.
3. Never paste full output or secrets.

## Report

```
tsc: PASS | FAIL (N errors)
build:ds: PASS | FAIL
build:web: PASS | FAIL
conventions: PASS | FAIL (N issues)
```

Then, for each failure: `path:line`, the error in one line and, only if the output shows it, the probable cause in one sentence.
