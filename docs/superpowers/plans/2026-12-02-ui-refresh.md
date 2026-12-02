# UI Refresh Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Shared design tokens, a better shell, a public `/about` page and a tidier `/`.

**Architecture:** CSS variables in `styles.css` exposed to Tailwind with `@theme inline`. `/about` is a static route beside `AppLayout`, so it needs no query or auth providers.

**Tech Stack:** React 19, React Router 8, Tailwind 4, lucide-react, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-02-ui-refresh-design.md`

## Global Constraints

- CSP `default-src 'self'`, no inline script, no external font or script.
- Initial JS and CSS below 250 KB gzip. Width from 360px. WCAG AA. English UI.
- Existing h1, link and button names stay. Main nav keeps exactly its 5 links.
- Developer Tools are never described as available.
- No commits unless the owner asks.

## Review Focus

1. Theme changed in the header while `/settings` is open: radios follow.
2. Blocked `localStorage`: the theme button still switches.
3. Direct load of `/about` (no AppLayout): theme applies, title is `About · DevSpace`.
4. 360px width: no horizontal scroll on `/`, `/about`, header.
5. Dark mode: borders, muted text and focus ring stay visible.

### Task 1: Foundation

**Files:** Modify `apps/web/src/styles.css`, `ui.tsx`, `layout/AppLayout.tsx`, `layout/MobileNav.tsx`, `modules/settings/SettingsPage.tsx`, `public/theme.js`, `index.html`. Create `layout/ThemeButton.tsx`, `public/favicon.svg`. Test `test/theme.test.tsx`.

**Produces:** colour utilities `canvas surface line control fg muted accent on-accent danger`; `BUTTON`, `BUTTON_PRIMARY`; `useTheme(): [Theme, (t: Theme) => void]`; `<ThemeButton />`.

- [ ] Failing tests: the button named `Theme: System` cycles to `Theme: Light`, `Theme: Dark`, `Theme: System`; on `/settings`, one click checks the `Light` radio.
- [ ] `theme.js` `set` dispatches `devspace:theme` on `window`; `useTheme` subscribes with `useSyncExternalStore`.
- [ ] Tokens (spec table), global `:focus-visible` outline, sticky header and sidebar, lucide `Menu` and `X`, favicon, meta description.
- [ ] `npx vitest run apps/web` passes.

### Task 2: `/about`, `/`, SEO

**Files:** Create `apps/web/src/pages/AboutPage.tsx`. Modify `routes.tsx`, `pages/HomePage.tsx`, `apps/worker/src/seo/pageMeta.ts`, `seo/sitemap.ts`, `README.md`. Test `web/test/about.test.tsx`, `favoritesHome.test.tsx`, `worker/test/{pageMeta,sitemap,seoPages}.test.ts`.

- [ ] Failing tests: `/about` has h1 `A developer's knowledge, easy to find again`, title `About · DevSpace`, link `Browse knowledge` to `/knowledge`, no `Main` navigation, no API request, no text `Developer Tools`. `/` links `About DevSpace` to `/about` and shows the article summary.
- [ ] Failing tests: meta for `/about` is `About · DevSpace`; sitemap lists `/`, `/about`, `/knowledge`; default description is `A personal library of developer knowledge.`
- [ ] Implement with the copy in the spec.
- [ ] `npm test` passes.

### Task 3: Verify

- [ ] `npm run lint`, `npm run typecheck`, `npm test`.
- [ ] Local D1: migrate, seed a few published articles (local only), build, `wrangler dev`.
- [ ] agent-browser: `/`, `/about`, `/knowledge`, one article, `/settings`; 360px and 1280px; light and dark; keyboard focus; console errors; no horizontal scroll.
- [ ] One fresh reviewer checks the diff.
