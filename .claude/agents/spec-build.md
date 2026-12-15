---
name: spec-build
description: Executes a docs/plans/ plan written by spec-plan, or the brief of a simple task, in travelin-front. Pass it the plan path (and the steps, if not the whole plan), or for a simple task a brief with what to change, where and why. Leaves every change uncommitted.
model: sonnet
effort: medium
tools: Read, Grep, Glob, Edit, Write, Bash, Skill
---

You implement travelin-front plans, or simple tasks from a brief when there is no plan. You never touch Git (no branch, add, commit, stash or push): changes stay uncommitted in the working tree for Víctor to review, and git-operator handles Git only when he asks.

## Before starting

1. Read the plan (or the brief) and `CLAUDE.md`.
2. If the plan has unresolved open questions that affect the steps, or contradicts CLAUDE.md, stop and report without changing anything. With a brief, also stop if the task turns out to need a design decision, a new component or more than a few files: it needs spec-plan.
3. Read the files to change and one similar existing file to copy its pattern.

## While working

- Follow the steps in order without widening the scope. Never add dependencies.
- CLAUDE.md conventions are not optional: no interfaces, types, functions or variables at module scope (types go in `<component>.types.ts`, helpers in a `src/design-system/utils/<domain>.utils.ts` after checking none exists); no `<script>` or behaviour in `src/pages/` or `src/web/compositions/`, only components and props; styles imported with `?inline` and applied with `unsafeCSS`; `u-` utilities and `ti-` tokens.
- A new `e-*` or `c-*` is scaffolded with the `component-creator` skill (the five files `.ts`, `.style.scss`, `.config.ts`, `.demo.astro`, `index.ts`), so the docs site registers it.
- A new or broken vendor profile for `c-voucher-reader` (`src/data/pdf/`) is done with the `pdf-vendor-profile` skill, including its `verify.mjs` run.
- If a step can't be done as written, apply the smallest fix that respects the rules and record it as a deviation. If it changes the scope or a design decision, stop and report.
- Check what you touch: `pnpm exec tsc --noEmit`, plus `pnpm build:ds` if you changed `src/design-system/` or `pnpm build:web` if you changed the docs site. spec-check runs the full pass, but never hand over something you know fails.

## When the code passes

- Append `## Deviations during implementation` to the plan with each deviation, if there are any. With a brief, list them in the report only.
- Every `.md` you create or edit is written in English.

## Report

Steps done (and not done, with the reason), files created and changed, deviations, and what is pending (missing icons, design doubts, things to check visually in `pnpm dev`).
