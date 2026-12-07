# Developer Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/tools` placeholder with a Tool Registry, a shared workspace layout and ten browser-only developer tools, plus Recent/Favorites and Command Palette entries.

**Architecture:** `apps/web/src/modules/tools/` holds a static typed `TOOLS` registry whose entries lazy-load one tool each. Every tool renders inside one `Workspace` component and keeps its logic in a pure, unit-tested `logic.ts`. Preferences (tool ids only) live in `localStorage` behind `useToolPrefs`.

**Tech Stack:** React 19, react-router 8, Vitest + Testing Library (jsdom), Tailwind tokens from `src/ui.tsx`, `lucide-react`, `jsdiff` (`diff`, String Compare only), Web Crypto.

**Spec:** `docs/superpowers/specs/2026-12-07-developer-tools-design.md` (read it first; it fixes tool behaviour).

## Global Constraints

- Everything runs from `D:\Sources\personal\dev_knowledge`; web tests: `npx vitest run <name>` ; typecheck: `npm run typecheck -w @devspace/web`; full gate: `npm test` (builds, then runs all).
- CSP `script-src 'self'`: no `eval`, no WebAssembly, no inline script.
- `test/bundle.test.ts`: initial load stays under 250 KB gzip. Registry metadata is in the main bundle; every tool is its own lazy chunk (`load: () => import("./<folder>/Tool")`).
- Privacy: nothing under `modules/tools` may call `fetch`/`request`, import `api/`, read or write `location.search`/`location.hash`, or store tool input. `localStorage` holds only tool ids, only through `useToolPrefs`.
- `modules/tools` must not import from `modules/knowledge` or `modules/admin`. It may use `ui`, `layout`, `modules/markdown`, `@devspace/shared`.
- Limits (explicit message, never silent truncation): JSON input > 1 000 000 characters; String Compare > 500 000 characters per side.
- Do **not** bind `Ctrl+Shift+C` (browser inspector). `Ctrl/⌘+Enter` runs the primary action.
- Reuse `BUTTON`, `BUTTON_PRIMARY`, `INPUT`, `SELECT`, `PANEL`, `CURRENT` from `src/ui.tsx`; `useToast` from `src/layout/Toast.tsx`; `usePageHeader` from `src/layout/pageHeader.ts`.
- English UI copy. Tests may be titled in Vietnamese like the existing ones.
- Commit after every task with a `feat(web):` / `test(web):` message ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

Inputs the spec implies but no feature test would otherwise pin; each has a test in the named task.

1. A JWT pasted with a `Bearer ` prefix, surrounding spaces or line breaks → decoded, not "invalid" (Task 7).
2. Input over the size limit → one clear message, tab stays responsive (Tasks 6, 8).
3. Corrupt or unavailable `localStorage` (bad JSON, wrong types, unknown ids, `setItem` throwing) → empty lists, no crash (Task 1).
4. Timestamps that are not numbers, or out of `Date` range (`±8.64e15` ms) → error message, never "Invalid Date" (Task 12).
5. Empty input shows no error and an empty output (every tool); an unknown `/tools/<slug>` shows the not-found page (Tasks 4–13).

---

### Task 1: Registry types and tool preferences

**Files:**
- Create: `apps/web/src/modules/tools/registry.ts`, `apps/web/src/modules/tools/useToolPrefs.ts`
- Test: `apps/web/test/toolsRegistry.test.ts`, `apps/web/test/toolPrefs.test.tsx`

**Interfaces:**
- Produces (`registry.ts`):
  - `type ToolGroup = "json" | "string" | "token" | "regex" | "datetime" | "generators"`
  - `GROUP_LABELS: Record<ToolGroup, string>` = JSON, String, Token, Regex, "Date & Time", Generators
  - `interface ToolEntry { id: string; slug: string; name: string; description: string; group: ToolGroup; icon: LucideIcon; keywords: string[]; status: "available" | "soon"; load: () => Promise<{ default: ComponentType }> }`
  - `TOOLS: ToolEntry[]` (empty now; later tasks append)
  - `toolById(id: string): ToolEntry | undefined`, `toolBySlug(slug: string): ToolEntry | undefined`
  - `availableTools(): ToolEntry[]`, `toolsByGroup(): { group: ToolGroup; tools: ToolEntry[] }[]` (only groups with an available tool, in `GROUP_LABELS` order)
  - `matchTools(query: string): ToolEntry[]` — every word of `normalizeText(query)` must appear in `normalizeText(name + " " + keywords.join(" "))`; empty query → `[]`.
- Produces (`useToolPrefs.ts`): `useToolPrefs(): { recent: string[]; favorites: string[]; touch(id: string): void; toggleFavorite(id: string): void }`, `MAX_RECENT = 8`, keys `devspace.tools.recent` and `devspace.tools.favorites`.

- [ ] **Step 1: Write the failing tests.**
  `toolsRegistry.test.ts`: with a temporary extra entry pushed into `TOOLS` (restore in `afterEach`): `toolBySlug`/`toolById` find it; `toolsByGroup` omits empty groups and entries with `status: "soon"`; `matchTools("  ")` → `[]`; `matchTools("base 64")` finds an entry named "Base64 Encode/Decode"; a test over the real `TOOLS` asserts unique `id`s, unique `slug`s (`/^[a-z0-9-]+$/`), non-empty name/description/keywords.
  `toolPrefs.test.tsx` (render a small component with `renderHook` from Testing Library): `touch("a")` then `touch("b")` → `recent` is `["b","a"]`; touching `"a"` again moves it to the front without duplicating; nine distinct touches keep the newest 8; `toggleFavorite("a")` adds then removes; two hook instances stay in sync after a change; stored value `"{oops"` → `[]`; stored `["a", 5, null]` → `["a"]`; ids not in `TOOLS` are kept in storage but never returned when the registry is non-empty (filter in the hook with `toolById`, only if `TOOLS.length > 0`); `Storage.prototype.setItem` throwing (via `vi.spyOn`) does not throw out of `touch` and the in-memory list still updates.

- [ ] **Step 2: Run `npx vitest run toolsRegistry toolPrefs` — expect FAIL (modules missing).**

- [ ] **Step 3: Implement `registry.ts` per the interface above.** `useToolPrefs` uses `useSyncExternalStore` over a module-level store: `read(key)` parses JSON defensively and caches the parsed array per raw string so the snapshot is referentially stable; `write` catches storage errors, updates an in-memory copy, notifies subscribers, and listens to the `storage` event.

- [ ] **Step 4: Run the two test files — expect PASS. Run `npm run typecheck -w @devspace/web`.**

- [ ] **Step 5: Commit** the spec (`docs/superpowers/specs/2026-12-07-developer-tools-design.md`), this plan and the code on a new branch: `git switch -c feat/developer-tools` first; message `feat(web): tool registry and local tool preferences`.

---

### Task 2: Workspace layout

**Files:**
- Create: `apps/web/src/modules/tools/Workspace.tsx`
- Test: `apps/web/test/toolWorkspace.test.tsx`

**Interfaces:**
- Consumes: `toolById`, `useToolPrefs`, `useToast` (`(message: string) => void`).
- Produces: `Workspace(props)` with
  `{ toolId: string; toolbar?: ReactNode; input: ReactNode; output: ReactNode; outputText?: string; error?: string | null; status?: string; onRun?(): void; onClear(): void; onReset(): void }`.
  Renders `<h1>` with the tool name, the description, a favorite toggle button (`aria-pressed`, label "Favorite"), the toolbar slot, input and output panes (stacked, side by side from `lg`), buttons **Copy** (disabled when `outputText` is empty), **Clear**, **Reset**, `<p role="status">` for `status`, `<p role="alert">` for `error`.
  Behaviour: Copy calls `navigator.clipboard.writeText(outputText)` and toasts "Copied" or "Copy failed"; `Ctrl/⌘+Enter` inside the workspace calls `onRun`.

- [ ] **Step 1: Write the failing tests** (push a temporary registry entry as in Task 1 and wrap in `ToastProvider`): renders name and description; Copy writes `outputText` and the toast says "Copied"; Copy is disabled with empty `outputText`; a rejected `writeText` toasts "Copy failed"; Clear and Reset call their handlers; `error` appears in a `role="alert"`; `status` in a `role="status"` (there is also the toast's own status region, so query by text); Ctrl+Enter and Meta+Enter on the input pane call `onRun`, plain Enter does not; the Favorite button toggles `aria-pressed` and persists (`localStorage` key `devspace.tools.favorites` contains the id).

- [ ] **Step 2: Run `npx vitest run toolWorkspace` — expect FAIL.**

- [ ] **Step 3: Implement `Workspace.tsx`** with the existing tokens; the key handler sits on the wrapper element so it sees events from the tool's textareas. Unknown `toolId` renders nothing but the panes (no throw).

- [ ] **Step 4: Run the test — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): shared tool workspace layout`.

---

### Task 3: Case Converter (first tool, proves the platform)

**Files:**
- Create: `apps/web/src/modules/tools/case-converter/logic.ts`, `apps/web/src/modules/tools/case-converter/Tool.tsx`
- Modify: `apps/web/src/modules/tools/registry.ts` (append entry)
- Test: `apps/web/test/toolCaseConverter.test.tsx`

**Interfaces:**
- Produces (`logic.ts`): `type CaseStyle = "camel" | "pascal" | "snake" | "kebab" | "constant" | "title" | "lower" | "upper"`, `CASE_STYLES: { style: CaseStyle; label: string }[]` (labels: camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, Title Case, lower case, UPPER CASE), `splitWords(input: string): string[]`, `convertCase(input: string, style: CaseStyle): string`.
- Registry entry: id `case-converter`, slug `case-converter`, group `string`, keywords `["camel","snake","kebab","pascal","rename"]`, `load: () => import("./case-converter/Tool")` (default export `CaseConverterTool`).
- `Tool.tsx` renders `Workspace`: one textarea (label "Text"), a `SELECT` (label "Style"), output = converted text; empty input → empty output, no error.

- [ ] **Step 1: Write the failing logic tests:** `splitWords("helloWorld")` → `["hello","World"]`; `splitWords("XMLHttpRequest")` → `["XML","Http","Request"]`; `splitWords("user_id-v2 now")` → `["user","id","v","2","now"]`; `splitWords("version2Final")` → `["version","2","Final"]`; `splitWords("  ")` → `[]`; `convertCase("Hello World","camel")` → `helloWorld`; `"pascal"` → `HelloWorld`; `convertCase("XMLHttpRequest","snake")` → `xml_http_request`; `"kebab"` → `xml-http-request`; `"constant"` → `XML_HTTP_REQUEST`; `convertCase("hello big world","title")` → `Hello Big World`; `"lower"`/`"upper"` keep separators (`convertCase("A-b c","upper")` → `A-B C`). Component test: typing "hello world" and choosing camelCase shows `helloWorld`; Clear empties both; Reset restores the default style (camelCase) and empty text.

- [ ] **Step 2: Run `npx vitest run toolCaseConverter` — expect FAIL.**

- [ ] **Step 3: Implement.** `splitWords` splits on non-alphanumerics, lower→Upper, acronym→Word (`XMLHttp` → `XML`,`Http`) and letter↔digit boundaries; non-ASCII letters count as letters (`\p{L}`).

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): case converter tool`.

---

### Task 4: Routes, tools index, tool page, sidebar, Command Palette

**Files:**
- Create: `apps/web/src/modules/tools/ToolsPage.tsx`, `ToolPage.tsx`, `ToolsNav.tsx` (same folder)
- Modify: `apps/web/src/routes.tsx` (replace the `tools` placeholder), `apps/web/src/layout/NavLinks.tsx` (show `ToolsNav` while the path is `/tools` or starts with `/tools/`), `apps/web/src/modules/search/usePaletteResults.ts` (add `tools`), `apps/web/src/modules/search/CommandPalette.tsx` (add group "Tools", include in the empty-state check)
- Test: `apps/web/test/toolsPages.test.tsx`, extend `apps/web/test/commandPalette.test.tsx`

**Interfaces:**
- Consumes: `toolsByGroup`, `toolBySlug`, `matchTools`, `useToolPrefs`, `usePageHeader`, `NotFoundPage`, the `LazyMarkdown` boundary pattern.
- Produces: routes `tools` (handle title "Developer Tools", children: index → `ToolsPage`, `:slug` → `ToolPage`); `usePaletteResults(query)` now also returns `tools: PaletteEntry[]` (max 5, `to: "/tools/<slug>"`, label = tool name).

- [ ] **Step 1: Write the failing tests** (`renderAt` from `test/render.tsx`): `/tools` lists "Case Converter" under a "String" heading; a filter box narrows by name and keyword ("snake" finds Case Converter; "zzz" shows "No tools match"); Favorites and Recent rows appear only when non-empty (seed `localStorage` before render); `/tools/case-converter` shows the tool's `<h1>`, sets breadcrumb "Developer Tools / Case Converter", and adds the id to `devspace.tools.recent`; `/tools/nope` renders "Page not found"; a tool whose `load` rejects shows an alert with a **Retry** button and the rest of the layout stays (push a temporary failing entry); the sidebar shows `ToolsNav` with the group and a link marked `aria-current="page"` on a tool page, and does not show it on `/knowledge`. Palette test: typing "case" lists a "Tools" group with "Case Converter"; selecting it navigates to `/tools/case-converter`.

- [ ] **Step 2: Run `npx vitest run toolsPages commandPalette` — expect FAIL.**

- [ ] **Step 3: Implement.** `ToolPage` keeps one `lazy()` component per slug in a module-level `Map` (reset the entry on Retry like `LazyMarkdown`), wraps it in `Suspense` (fallback `Loading` from `ui`) and an error boundary, calls `touch(entry.id)` in an effect when the slug changes, and sets the page header with `usePageHeader`. `ToolsPage` filters with `matchTools`.

- [ ] **Step 4: Run the new tests and the whole suite (`npx vitest run`) — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): tools index, tool pages, sidebar and palette entries`.

---

### Task 5: Encoding helpers and Base64 tool

**Files:**
- Create: `apps/web/src/modules/tools/encoding.ts`, `apps/web/src/modules/tools/base64/Tool.tsx`
- Modify: `registry.ts` (entry id/slug `base64`, name "Base64 Encode/Decode", group `string`, keywords `["base64","encode","decode","btoa","atob"]`)
- Test: `apps/web/test/toolEncoding.test.ts`, `apps/web/test/toolBase64.test.tsx`

**Interfaces:**
- Produces (`encoding.ts`): `encodeBase64(text: string, urlSafe?: boolean): string` (UTF-8; URL-safe swaps `+/` for `-_` and drops `=`), `decodeBase64(text: string): string` (accepts both alphabets, ignores whitespace, tolerates missing padding, throws `Error("Not valid Base64")` on bad characters or bad UTF-8). Task 7 reuses `decodeBase64`.

- [ ] **Step 1: Write the failing tests:** `encodeBase64("héllo ✓")` → `aMOpbGxvIOKckw==`; `encodeBase64("??>>")` → `Pz8+Pg==`; `encodeBase64("??>>", true)` → `Pz8-Pg`; `encodeBase64("")` → `""`; `decodeBase64("aMOpbGxvIOKckw==")` → `héllo ✓`; `decodeBase64("Pz8-Pg")` → `??>>`; `decodeBase64("aMOp\nbGxv")` → `héllo`; `decodeBase64("%%%")` and `decodeBase64("/w==")` (invalid UTF-8) throw "Not valid Base64". Component: mode Encode/Decode, URL-safe checkbox (encode only); decoding bad input shows the error in the alert and an empty output; empty input shows no error.

- [ ] **Step 2: Run `npx vitest run toolEncoding toolBase64` — expect FAIL.**

- [ ] **Step 3: Implement** with `TextEncoder`/`TextDecoder({ fatal: true })` and `btoa`/`atob` over byte strings (no Node `Buffer`).

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): base64 tool`.

---

### Task 6: JSON Formatter

**Files:**
- Create: `apps/web/src/modules/tools/json-formatter/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `json-formatter`, name "JSON Formatter", group `json`, keywords `["json","format","minify","validate","pretty"]`)
- Test: `apps/web/test/toolJson.test.ts`, `apps/web/test/toolJsonComponent.test.tsx`

**Interfaces:**
- Produces (`logic.ts`): `MAX_JSON_CHARS = 1_000_000`; `interface JsonError { message: string; line: number; column: number; snippet: string }` (1-based line/column; `snippet` is the offending line); `type JsonResult = { ok: true; output: string } | { ok: false; error: JsonError }`; `formatJson(text: string, indent: 2 | 4 | "tab"): JsonResult`; `minifyJson(text: string): JsonResult`; `validateJson(text: string): JsonResult` (output `"Valid JSON"`); `locateJsonError(text: string): JsonError | null` — a small strict recursive-descent scanner, independent of `JSON.parse` messages; the position is that of the first character that cannot continue a valid document, and end of input counts as the position after the last character.

- [ ] **Step 1: Write the failing tests:** `locateJsonError('{"a":1,}')` → line 1, column 8; `'{\n  "a": tru\n}'` → line 2, column 11, snippet `  "a": tru`; `'[1, 2'` → line 1, column 6 with message mentioning end of input; `'{"a":1}'` → `null`; `""` → message "Input is empty", line 1, column 1. `formatJson('{"a":[1,2]}', 2)` → `'{\n  "a": [\n    1,\n    2\n  ]\n}'`; indent `"tab"` uses `\t`; `minifyJson('{ "a" : [ 1, 2 ] }')` → `{"a":[1,2]}`; format of invalid input returns `ok: false` with the located error; input of `MAX_JSON_CHARS + 1` characters → `ok: false`, message "Input is larger than 1 MB", without scanning. Strictness: `'{"a":01}'`, trailing commas, single quotes and comments are all errors. Component: buttons Format, Minify, Validate; Ctrl+Enter formats; indent select; the alert shows `Line 2, column 11: …` plus the snippet and a caret line; empty input shows nothing.

- [ ] **Step 2: Run `npx vitest run toolJson` — expect FAIL.**

- [ ] **Step 3: Implement.** Format/minify call `JSON.parse` + `JSON.stringify` only after `locateJsonError` returns `null` (so errors are identical in every browser). Large numbers are not preserved beyond what `JSON.parse` keeps — show no promise about that in the UI.

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): json formatter tool`.

---

### Task 7: JWT Decoder

**Files:**
- Create: `apps/web/src/modules/tools/jwt-decoder/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `jwt-decoder`, name "JWT Decoder", group `token`, keywords `["jwt","token","bearer","claims","decode"]`)
- Test: `apps/web/test/toolJwt.test.ts`, `apps/web/test/toolJwtComponent.test.tsx`

**Interfaces:**
- Consumes: `decodeBase64` from `encoding.ts`.
- Produces (`logic.ts`): `type JwtStatus = "valid" | "expired" | "not-yet-valid" | "no-expiry"`; `interface TimeClaim { name: "exp" | "iat" | "nbf"; seconds: number; iso: string; relative: string }`; `type JwtResult = { ok: true; header: unknown; payload: unknown; claims: TimeClaim[]; status: JwtStatus } | { ok: false; error: string }`; `decodeJwt(input: string, now?: number): JwtResult` (`now` in ms, default `Date.now()`); `relativeTime(seconds: number, now: number): string` using `Intl.RelativeTimeFormat("en", { numeric: "auto" })` (e.g. "in 2 hours", "3 days ago").

- [ ] **Step 1: Write the failing tests** (build tokens in the test with `encodeBase64(json, true)`): a token with payload `{"sub":"1","exp":1700000000}` and `now = 1700003600000` → `status: "expired"`, `claims[0]` = `{ name: "exp", seconds: 1700000000, iso: "2023-11-14T22:13:20.000Z", relative: "1 hour ago" }`; `now` before `exp` → `"valid"`; `nbf` in the future → `"not-yet-valid"`; no `exp` → `"no-expiry"`. **Review Focus 1:** `Bearer <token>`, leading/trailing spaces, and the token split over several lines all decode to the same result as the bare token. Errors: two parts → "A JWT has three parts separated by dots"; bad Base64URL in the header → "The header is not valid Base64URL"; payload that is not JSON → "The payload is not valid JSON"; non-numeric `exp` is ignored (no claim row, no crash); empty input → no result and no error in the component. Component: header and payload as pretty JSON, a claims table with ISO and relative time, a warning (`role="alert"`) when expired or not yet valid, and a permanent note "Signature is not verified".

- [ ] **Step 2: Run `npx vitest run toolJwt` — expect FAIL.**

- [ ] **Step 3: Implement.** Strip an optional `Bearer ` prefix (case-insensitive) and all whitespace before splitting on `.`.

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): jwt decoder tool`.

---

### Task 8: String Compare

**Files:**
- Create: `apps/web/src/modules/tools/string-compare/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `string-compare`, name "String Compare", group `string`, keywords `["diff","compare","text","difference"]`), `apps/web/package.json` (dependency `diff`; run `npm i -w @devspace/web diff`)
- Test: `apps/web/test/toolCompare.test.ts`, `apps/web/test/toolCompareComponent.test.tsx`

**Interfaces:**
- Produces (`logic.ts`): `MAX_COMPARE_CHARS = 500_000`; `interface CompareOptions { ignoreWhitespace: boolean; ignoreCase: boolean; ignoreLineEndings: boolean }`; `interface DiffRow { kind: "same" | "added" | "removed"; text: string }`; `type CompareResult = { ok: true; rows: DiffRow[] } | { ok: false; error: string }`; `compareText(a: string, b: string, options: CompareOptions): CompareResult`; `interface Segment { text: string; changed: boolean }`; `wordDiff(oldLine: string, newLine: string): { left: Segment[]; right: Segment[] }`; `sideBySide(rows: DiffRow[]): { left: DiffRow | null; right: DiffRow | null }[]` (a run of removed rows is paired with the following run of added rows, extra rows get `null` opposite).

- [ ] **Step 1: Write the failing tests:** `compareText("a\nb\nc","a\nx\nc", opts)` → rows `same a`, `removed b`, `added x`, `same c`; `ignoreCase: true`: `compareText("A","a")` → single `same` row; `ignoreWhitespace`: `("a  b","a b")` → `same`; `ignoreLineEndings`: `("a\r\nb","a\nb")` → all `same`; identical inputs → all `same`; either side over `MAX_COMPARE_CHARS` → `ok: false`, "Each side may have at most 500,000 characters"; `wordDiff("the quick fox","the slow fox")` marks only `quick`/`slow` as changed; `sideBySide` pairs `removed b` with `added x` in one row and leaves `null` opposite a lone added row. Component: two textareas (labels "Original", "Changed"), toggle Side-by-side / Inline, three option checkboxes, added rows have a distinct class and a `+` marker, removed `−` (not colour alone); empty inputs show no result and no error.

- [ ] **Step 2: Run `npx vitest run toolCompare` — expect FAIL.**

- [ ] **Step 3: Implement** with `diffLines` and `diffWordsWithSpace` from `diff`; normalise `\r\n`→`\n` first when `ignoreLineEndings`; compare rows with the same options. Run the diff in an effect after a short debounce (250 ms) so typing stays smooth.

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): string compare tool`.

---

### Task 9: URL Encode/Decode

**Files:**
- Create: `apps/web/src/modules/tools/url-codec/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `url-codec`, name "URL Encode/Decode", group `string`, keywords `["url","uri","percent","encode","decode","query"]`)
- Test: `apps/web/test/toolUrl.test.ts`, `apps/web/test/toolUrlComponent.test.tsx`

**Interfaces:**
- Produces: `type UrlMode = "component" | "full"`; `encodeUrl(text: string, mode: UrlMode): string`; `decodeUrl(text: string, mode: UrlMode): string` — throws `Error("Malformed % sequence")` when `decodeURI*` throws a `URIError`.

- [ ] **Step 1: Write the failing tests:** `encodeUrl("a b&c=d/é","component")` → `a%20b%26c%3Dd%2F%C3%A9`; `"full"` → `a%20b&c=d/%C3%A9`; `decodeUrl("a%20b%26c","component")` → `a b&c`; `decodeUrl("a%20b%26c","full")` → `a b%26c` (reserved characters stay encoded in full mode); `decodeUrl("%E0%A4%A","component")` throws "Malformed % sequence"; lone surrogate in `encodeUrl("\uD800","component")` throws "Text contains an unpaired surrogate". Component: mode select, Encode/Decode toggle, error in the alert, empty input quiet.

- [ ] **Step 2: Run `npx vitest run toolUrl` — expect FAIL.**

- [ ] **Step 3: Implement** with `encodeURIComponent`/`encodeURI` and their decoders.

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): url encode/decode tool`.

---

### Task 10: Hash Generator

**Files:**
- Create: `apps/web/src/modules/tools/hash-generator/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `hash-generator`, name "Hash Generator", group `token`, keywords `["hash","sha","sha256","digest","checksum"]`)
- Test: `apps/web/test/toolHash.test.ts`, `apps/web/test/toolHashComponent.test.tsx`

**Interfaces:**
- Produces: `type HashAlgorithm = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512"`; `HASH_ALGORITHMS: HashAlgorithm[]`; `hashText(text: string, algorithm: HashAlgorithm): Promise<{ hex: string; base64: string }>`.

- [ ] **Step 1: Write the failing tests.** If `crypto.subtle` is missing in jsdom, stub it first: `vi.stubGlobal("crypto", webcrypto)` with `webcrypto` from `node:crypto`. `hashText("abc","SHA-256")` → hex `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`, base64 `ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=`; `hashText("abc","SHA-1")` hex `a9993e364706816aba3e25717850c26c9cd0d89d`; `hashText("","SHA-256")` hex `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`; SHA-384 and SHA-512 outputs have 96 and 128 hex characters; non-Latin text hashes its UTF-8 bytes (compute the expected SHA-256 hex of `"é"` once with `node -e "console.log(require('node:crypto').createHash('sha256').update('é','utf8').digest('hex'))"` and write that value into the test). Component: algorithm select, hex/Base64 toggle, empty input → empty output, result updates as the user types; MD5 is not offered.

- [ ] **Step 2: Run `npx vitest run toolHash` — expect FAIL.**

- [ ] **Step 3: Implement** with `crypto.subtle.digest` over `TextEncoder` bytes; ignore results that arrive after a newer input (compare a request counter).

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): hash generator tool`.

---

### Task 11: UUID Generator

**Files:**
- Create: `apps/web/src/modules/tools/uuid-generator/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `uuid-generator`, name "UUID Generator", group `generators`, keywords `["uuid","guid","random","id","v4"]`)
- Test: `apps/web/test/toolUuid.test.ts`, `apps/web/test/toolUuidComponent.test.tsx`

**Interfaces:**
- Produces: `MIN_UUIDS = 1`, `MAX_UUIDS = 100`; `interface UuidOptions { uppercase: boolean; noDashes: boolean }`; `clampCount(count: number): number` (non-finite or < 1 → 1, > 100 → 100, rounds down); `generateUuids(count: number, options: UuidOptions): string[]` using `crypto.randomUUID()`.

- [ ] **Step 1: Write the failing tests:** every value matches `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`; `generateUuids(5, …)` has 5 distinct values; `clampCount(0)` → 1, `clampCount(500)` → 100, `clampCount(NaN)` → 1, `clampCount(2.9)` → 2; `uppercase` gives upper-case, `noDashes` gives 32 hex characters. Component: a count field, two checkboxes, Regenerate button (output changes), output is one UUID per line, Copy copies all lines; Reset returns to count 1.

- [ ] **Step 2: Run `npx vitest run toolUuid` — expect FAIL.**

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): uuid generator tool`.

---

### Task 12: Timestamp Converter

**Files:**
- Create: `apps/web/src/modules/tools/timestamp/logic.ts`, `.../Tool.tsx`
- Modify: `registry.ts` (id/slug `timestamp`, name "Timestamp Converter", group `datetime`, keywords `["timestamp","epoch","unix","date","time","timezone"]`)
- Test: `apps/web/test/toolTimestamp.test.ts`, `apps/web/test/toolTimestampComponent.test.tsx`

**Interfaces:**
- Produces: `type EpochUnit = "auto" | "s" | "ms"`; `type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }`; `parseEpoch(input: string, unit: EpochUnit): Parsed<number>` (returns milliseconds; `auto`: absolute value ≥ 1e11 means ms, else s); `formatInZone(ms: number, timeZone: string): string` (`YYYY-MM-DD HH:mm:ss`); `describeInstant(ms: number, timeZone: string): { iso: string; utc: string; zoned: string }` (`iso` = `toISOString`, `utc` = `toUTCString`); `parseDateTime(input: string, timeZone: string): Parsed<number>` (input `YYYY-MM-DD HH:mm:ss`, interpreted in `timeZone`, returns ms); `timeZones(): string[]` (`Intl.supportedValuesOf("timeZone")` plus `"UTC"`).

- [ ] **Step 1: Write the failing tests:** `parseEpoch("1700000000","auto")` → 1700000000000; `parseEpoch("1700000000000","auto")` → 1700000000000; `parseEpoch("1700000000","ms")` → 1700000000; `parseEpoch("  17e8 ","s")` → error "Not a number"; `parseEpoch("abc","auto")` and `parseEpoch("","auto")` → errors ("Not a number", "Enter a timestamp"); **Review Focus 4:** `parseEpoch("9e15","ms")` → error "Out of range"; `describeInstant(1700000000000,"Asia/Ho_Chi_Minh")` → `iso` `2023-11-14T22:13:20.000Z`, `utc` `Tue, 14 Nov 2023 22:13:20 GMT`, `zoned` `2023-11-15 05:13:20`; `parseDateTime("2023-11-15 05:13:20","Asia/Ho_Chi_Minh")` → 1700000000000; `parseDateTime("2023-13-40 99:00:00","UTC")` → error "Use YYYY-MM-DD HH:mm:ss". Component: Epoch → date section (unit select, time-zone select defaulting to the browser zone), Date → epoch section, a "Now" button, empty input quiet.

- [ ] **Step 2: Run `npx vitest run toolTimestamp` — expect FAIL.**

- [ ] **Step 3: Implement** `formatInZone` with `Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", … }).formatToParts`; `parseDateTime` by taking the UTC guess and correcting with the zone offset (re-check once, so DST gaps still return a stable value).

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): timestamp converter tool`.

---

### Task 13: Markdown Preview

**Files:**
- Create: `apps/web/src/modules/tools/markdown-preview/Tool.tsx`
- Modify: `registry.ts` (id/slug `markdown-preview`, name "Markdown Preview", group `string`, keywords `["markdown","md","preview","render"]`)
- Test: `apps/web/test/toolMarkdownPreview.test.tsx`

**Interfaces:**
- Consumes: `LazyMarkdown` (`content: string`), `Workspace`. Output pane renders `<LazyMarkdown content={text} />`; `outputText` is the raw Markdown (Copy copies the source).

- [ ] **Step 1: Write the failing test:** typing `# Hi\n\n**bold**` shows a level-1 heading "Hi" and `strong` "bold" in the output pane inside an element with class `markdown`; empty input shows no heading and no error; a `javascript:` link in the input is not rendered as a link (the renderer's own protection); Clear empties both panes.

- [ ] **Step 2: Run `npx vitest run toolMarkdownPreview` — expect FAIL.**

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run — expect PASS; typecheck.**

- [ ] **Step 5: Commit** `feat(web): markdown preview tool`.

---

### Task 14: Architecture and bundle guards, FRD acceptance

**Files:**
- Modify: `apps/web/test/architecture.test.ts`, `apps/web/test/bundle.test.ts`
- Test: those two files

**Interfaces:** consumes the `sources` helper already in `architecture.test.ts`.

- [ ] **Step 1: Add the failing guards.** Architecture (sources under `modules/tools/`): none matches `/(?<![.\w])fetch\(/`; none imports from `api/` or `modules/knowledge` or `modules/admin`; none references `location.search`, `location.hash` or `useSearchParams`; `localStorage`/`sessionStorage` appear only in `useToolPrefs.ts`; no file uses `eval(` or `new Function(`. Registry (in `toolsRegistry.test.ts`): the real `TOOLS` has exactly the ten ids from the spec table, and every `load()` resolves to a default-exported component. Bundle: `diff` (search a unique string from the library, e.g. `diffWordsWithSpace`) appears in exactly one non-initial chunk and in no initial chunk; the initial chunk set does not contain any tool's code (search for a string unique to `convertCase`, e.g. the label `CONSTANT_CASE`).

- [ ] **Step 2: Run `npm test` — expect PASS for everything including the new guards (they should already hold); if one fails, fix the code, not the guard.**

- [ ] **Step 3: Manual FRD check** in the dev server (`npm run dev -w @devspace/web`): `/tools` lists all ten tools grouped; each opens, accepts input, errors inline; favorites and recent survive a reload; `Ctrl K` finds a tool; the Network tab shows no request when typing in any tool; dark and light themes and a 360 px width look right. Fix and re-run `npm test` if anything fails.

- [ ] **Step 4: Commit** `test(web): guards for developer tools privacy and bundle`.

---

## Self-review

- **Spec coverage:** registry and entry fields (T1), workspace and shortcuts (T2), `/tools` index and `/tools/:slug`, unknown slug, error boundary, sidebar, Recent/Favorites, Palette (T1, T4), ten tools (T3, T5–T13), limits (T6, T8), privacy and bundle tests (T14), FRD acceptance (T14). Spec §7 delivery order is T1–T4 (platform), T6–T8 (FRD tools), the rest light tools.
- **Type consistency:** `Workspace` props, `ToolEntry`, `decodeBase64`, `JsonResult`, `JwtResult`, `CompareResult`, `Parsed<T>` are defined once and referenced by name later.
- **Known risk:** Task 10 needs `crypto.subtle` in jsdom; the task says how to stub it. Task 8 adds the `diff` package; confirm the installed major version's export names (`diffLines`, `diffWordsWithSpace`) before coding.
