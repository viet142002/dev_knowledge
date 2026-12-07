# Developer Tools (P6 + lightweight P8) — Design

Date: 2026-12-07 · Status: waiting for approval · Source: `docs/FRD.md` §5, §8.3, §9, §12, §15 (P6)

## 1. Intent

DevSpace is a personal developer knowledge base. Its second half, **Developer Tools**, is still a placeholder
(`/tools` renders "No tools yet." in `routes.tsx`; the nav link already exists). The owner wants small utilities
next to the notes: open the site, paste something, get the answer, without sending it anywhere.

This first iteration delivers the tool **platform** and ten tools, so `/tools` is useful from day one.

## 2. Goals, non-goals, anti-goals

**Goals**
- A central **Tool Registry** and one shared **workspace layout**, so adding a tool later is one folder and one registry line.
- Three tools required by the FRD: JSON Formatter, String Compare, JWT Decoder.
- Seven light tools: Base64, URL Encode/Decode, Hash Generator, UUID Generator, Timestamp Converter, Case Converter, Markdown Preview.
- `/tools` index (grouped, filterable), `/tools/:slug` workspace, tools in the Command Palette, Recent tools and Favorites kept in the browser.

**Non-goals (later iterations)**
- Regex Tester, JSON→TypeScript, JSON Tree Viewer, YAML/XML/SQL formatters, Cron Explainer, ULID/password generators.
- JWT signature verification (FRD: "No signature verification in MVP").
- Saving a tool result as a knowledge article.
- Any backend, D1 table or API for tools (FRD §9).

**Anti-goals** (a failure even if it works)
- A tool input leaves the browser: no `fetch`, no API call, no URL query/hash, no storage of the input text.
- A tool pulls weight into the first page load (limit below), or needs `eval`/WebAssembly (blocked by the CSP).
- A tool crashes the page on bad input (it must show an inline error, never reach the route error screen).

## 3. Constraints

- CSP `script-src 'self'`: no `eval`, no WebAssembly, no inline script (`public/_headers`).
- `test/bundle.test.ts`: initial load under 250 KB gzip. Every tool is its own lazy chunk; only the registry metadata is in the main bundle.
- Reuse what exists: shared classes in `src/ui.tsx` (`BUTTON`, `INPUT`, `SELECT`, …), `useToast`, `LazyMarkdown`, design tokens in `styles.css`, `PageHeader`, the `lazy()` + error-boundary pattern of `LazyMarkdown`.
- `modules/tools` stays independent from `modules/knowledge` (FRD §8.3); it may use `ui`, `layout`, `markdown`.
- Browser support: those with `crypto.subtle` and `crypto.randomUUID` (secure contexts; localhost counts).

## 4. Approaches considered

| Question | Chosen | Not chosen, and why |
|---|---|---|
| Registry | Static typed array `TOOLS` with `load: () => import("./<slug>/Tool")`. One line per tool; the architecture test can read it. | `import.meta.glob` auto-registration: order/group are hard to control, harder to test. |
| Diff engine | `diff` (jsdiff), loaded only inside the String Compare chunk. Options (ignore whitespace/case/line endings) map to its parameters. | Own Myers implementation: no dependency but more code to test; this is not where the product's value is. |
| JSON error position | Own small function that turns the failure position into line/column, so every browser shows the same result. | Parsing the `JSON.parse` message: Chrome gives a character offset, Firefox line/column, Safari differs. |
| Local data | `localStorage`, tool ids only. | IndexedDB / D1: more machinery for a list of ids; FRD says preferences stay local. |

## 5. Design

### 5.1 Layout of the code

```
apps/web/src/modules/tools/
  registry.ts          TOOLS, groups, helpers (bySlug, byGroup)
  ToolsPage.tsx        /tools: grouped list, filter, Favorites and Recent rows
  ToolPage.tsx         /tools/:slug: finds the entry, lazy-loads it, error boundary, 404 for unknown slug
  ToolsNav.tsx         sidebar groups (shown on /tools*), like KnowledgeNav
  Workspace.tsx        shared layout: header, favorite star, toolbar, input/output panes, status line
  useToolPrefs.ts      recent + favorites in localStorage
  <slug>/              one folder per tool: Tool.tsx (UI) + logic.ts (pure functions, unit-tested)
```

### 5.2 Registry entry (FRD §5.1)

`{ id, slug, name, description, group, icon, keywords, load, status }` where `group` is one of the FRD nav groups
(`json | string | token | regex | datetime | generators`) and `status` is `available | soon`. The index only shows groups
that have an available tool. `id` and `slug` are unique (test).

| id / slug | Group | Tool |
|---|---|---|
| json-formatter | JSON | JSON Formatter |
| string-compare | String | String Compare |
| base64 | String | Base64 Encode/Decode |
| url-codec | String | URL Encode/Decode |
| case-converter | String | Case Converter |
| markdown-preview | String | Markdown Preview |
| jwt-decoder | Token | JWT Decoder |
| hash-generator | Token | Hash Generator |
| timestamp | Date & Time | Timestamp Converter |
| uuid-generator | Generators | UUID Generator |

### 5.3 Workspace (FRD §5.2)

One component every tool renders inside. It provides: title and description, favorite toggle, a toolbar slot, an input
pane and an output pane (stacked on mobile, side by side from `lg`), **Copy** (output), **Clear** (input and output),
**Reset** (back to the tool's defaults), a status line (`role="status"`) and an error area (`role="alert"`).
Keyboard: `Ctrl/⌘+Enter` runs the primary action where a tool has one. `Ctrl+Shift+C` must **not** be used
(the browser's inspector owns it). Copy uses `navigator.clipboard` and reports success or failure through the toast.

### 5.4 Tools

- **JSON Formatter** — Format (2 spaces, 4 spaces, tab), Minify, Validate. On error: message plus line and column,
  and the offending line shown with a caret. Large input (> 1 MB) is refused with a message instead of freezing the tab.
- **String Compare** — two inputs; side-by-side and inline views; added/removed highlighting (line level, and word level
  inside a changed line); options: ignore whitespace, ignore case, ignore line endings. Input over 500 KB per side is refused.
- **JWT Decoder** — header and payload pretty-printed, a claims table, `exp`/`iat`/`nbf` shown as ISO time plus
  relative time, a warning when expired or not yet valid, a visible note that the signature is **not** verified.
  Malformed tokens (not 3 parts, bad Base64URL, bad JSON) give a specific message.
- **Base64** — encode/decode UTF-8 text correctly (not only Latin-1), standard and URL-safe variants.
- **URL Encode/Decode** — component mode (`encodeURIComponent`) and full-URL mode (`encodeURI`); malformed `%` sequences give an error.
- **Hash Generator** — SHA-1, SHA-256, SHA-384, SHA-512 through Web Crypto, hex and Base64 output. MD5 is not offered.
- **UUID Generator** — v4 through `crypto.randomUUID`, count 1–100, upper-case and no-dash options, regenerate, copy all.
- **Timestamp Converter** — epoch seconds or milliseconds (auto-detected, overridable) to ISO, UTC and local time with a
  chosen IANA time zone; date/time back to epoch; "Now" button; invalid input gives an error.
- **Case Converter** — camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, Title Case, lower, UPPER; splits words
  on case changes, digits, spaces and separators.
- **Markdown Preview** — textarea plus preview using the article renderer (`LazyMarkdown`), so it looks like the published page.

### 5.5 Navigation, search, preferences

- Routes: `tools` (index) and `tools/:slug`; the placeholder is removed. An unknown slug renders the existing not-found page.
- `ToolsNav` lists the groups in the sidebar while the path starts with `/tools`; the main nav link is unchanged.
- Command Palette: each available tool is an entry (`{ id, label, to: "/tools/<slug>" }`), found by name and keywords.
- `useToolPrefs`: keys `devspace.tools.recent` (last 8 ids, most recent first) and `devspace.tools.favorites` (ids). Unknown ids are
  dropped on read; broken JSON or unavailable storage falls back to empty without throwing. **Only ids are stored.**

### 5.6 Errors and limits

Each tool catches its own failures and shows them in the workspace error area. `ToolPage` wraps the lazy tool in a
boundary (like `LazyMarkdown`) with a retry button, so a chunk that fails to download or a tool that throws does not
reach the route error screen. Size limits above are explicit messages, not silent truncation.

### 5.7 Accessibility

Every input and output has a visible label; results update a `role="status"` region; errors use `role="alert"`;
everything works by keyboard; layout works from 360 px wide.

## 6. Testing

- **Pure logic** (`logic.ts` per tool), table-driven: JSON error line/column, diff option handling, JWT parsing and expiry,
  Base64 with non-Latin text, URL malformed input, hash known vectors, UUID format, timestamp unit detection and time zones, case splitting.
- **Component**: each tool renders, runs its action and shows result and error; Copy/Clear/Reset work in `Workspace`.
- **Registry**: unique ids and slugs, every entry has a name, description, group and loadable component.
- **Prefs**: recent order and cap, favorites toggle, corrupt storage, unknown ids.
- **Architecture** (`test/architecture.test.ts` style): nothing under `modules/tools` calls `fetch`/`request` or imports `api/`;
  no tool reads or writes `location.search`/`hash`; tool code writes to storage only through `useToolPrefs`.
- **Bundle** (`test/bundle.test.ts`): initial load still under 250 KB gzip; the `diff` library appears only in the String Compare chunk.

## 7. Delivery order (for the plan)

1. Registry, `Workspace`, `ToolPage`/`ToolsPage`/`ToolsNav`, routes, `useToolPrefs`, Palette entries — verified with one trivial tool (Case Converter).
2. JSON Formatter, JWT Decoder, String Compare (the FRD tools).
3. Base64, URL, Hash, UUID, Timestamp, Markdown Preview.
4. Architecture and bundle tests, FRD acceptance check.

## 8. Left to the builder

Icons (use the existing `lucide-react`), exact copy text, visual styling inside the existing tokens, the `diff` version,
the exact `Workspace` prop names, and the key bindings beyond `Ctrl/⌘+Enter`.
