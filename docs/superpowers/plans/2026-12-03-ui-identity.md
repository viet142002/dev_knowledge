# One identity for the whole site — plan

**Spec:** `docs/superpowers/specs/2026-12-03-ui-identity-design.md`. Executed inline. No commit unless the owner asks.

1. **Tokens.** `styles.css` values and radius, self-hosted Chivo from `backup/ui-chivo`, test `theme-contrast.test.ts` over the real token names.
2. **`/about` static.** `public/about/` + the used part of `public/kit/`; theme follows `theme.js`; worker serves it at `/about` with CSP and meta, redirects `/about/`; Vite dev rewrite; links reload the document; remove `AboutPage`. Worker and web tests first.
3. **Skill checks.** copy-lint, consistency, check, shoot, perf, gate; waivers with reasons.
4. **Public screens.** Shell, Home (category entry), list and favorites, article.
5. **Palette, settings, admin, editor.**
6. **Verify.** build, lint, typecheck, test; browser at 360 and 1280, light and dark, admin included.

## Review focus
- Direct load of `/about` in dark theme, and with storage blocked.
- `/about` when the recent-articles call fails or the library is empty.
- `/about/`, `/about/index.html`, `HEAD /about`.
- Long unbroken titles in the new list rows at 360px.
- Font fails to load: layout still holds.
