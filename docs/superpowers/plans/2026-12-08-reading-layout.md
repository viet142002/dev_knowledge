# Reading Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Hideable sidebar and contents, with a wider article when the contents are hidden.

**Architecture:** One hook keeps a panel's hidden state in `localStorage` and listens for its key. The layout and the article page use it; CSS widens the text.

**Tech Stack:** React, Tailwind, lucide-react, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-reading-layout-design.md`

## Global Constraints

- No new dependency.
- Keys `[` (sidebar, from 48rem) and `]` (contents, from 80rem).
- Article width `68ch`, `100ch` with contents hidden.

## Review Focus

- Key typed into a field or the editor: nothing moves.
- Blocked `localStorage`: the buttons still work.
- Article with fewer than two headings: `]` changes nothing.

---

### Task 1: Sidebar

**Files:** create `apps/web/src/layout/usePanel.ts`; modify `apps/web/src/layout/AppLayout.tsx`; test `apps/web/test/panels.test.tsx`.

**Interfaces:** produces `usePanel(storageKey: string, shortcut: string, media: string, enabled = true): [hidden: boolean, toggle: () => void]`.

- [ ] Failing tests: button and `[` toggle, state survives remount, key ignored in a field and on a narrow screen.
- [ ] Implement, run `npx vitest run panels`, commit.

### Task 2: Contents and width

**Files:** modify `apps/web/src/modules/knowledge/ArticlePage.tsx`, `apps/web/src/styles.css`; test `apps/web/test/panels.test.tsx`.

**Interfaces:** consumes `usePanel`; the article's grid carries `data-contents="hidden"` when collapsed.

- [ ] Failing tests: button and `]` toggle `data-contents`; no button and no effect without contents.
- [ ] Implement, run `npm test`, check in a browser, commit.
