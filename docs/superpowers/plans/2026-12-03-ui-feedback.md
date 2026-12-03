# UI feedback (borderless, filters, select, admin popups) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lighter, borderless app UI; chip + popup filters on `/knowledge`; one select style; admin Tags/Categories as a list with New/Edit popups, busy buttons and toasts.

**Architecture:** Three small shared pieces: `Modal` and `BusyButton` in `src/ui.tsx`, and a toast context in `src/layout/Toast.tsx` mounted by `AppLayout`. Pages consume them. No API, Worker, D1 or URL change. Styling stays in Tailwind classes plus `src/styles.css`.

**Tech Stack:** React 19, react-router 8, TanStack Query 5, Tailwind 4, lucide-react, Vitest 4 + jsdom + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-03-ui-feedback-design.md`

## Global Constraints

- Only React app screens. Do not touch `/about` (`public/about/`, `public/kit/`).
- No API, Worker, D1 or filter URL change. No new dependency.
- CSP unchanged: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:` (a `data:` SVG in CSS is allowed).
- Initial bundle under 250 KB gzip (`test/bundle.test.ts`). `Modal`, `BusyButton` and the toast are tiny; do not import anything heavy into `ui.tsx` or `AppLayout`.
- Keep the 3:1 border (`border-control`) on input, select, editor and secondary buttons. Keep focus outlines. Keep the blockquote left bar and article table borders.
- `aria-current` stays as it is. Chips are `<button type="button" aria-pressed>`.
- No commit steps: the owner commits only on request.
- Done means: `npm run lint`, `npm run typecheck`, `npm test` (it builds first) all pass at the repo root.

## Review Focus

1. Tag or category in the URL that no longer exists: it must still show (chip `Unknown: old` pressed, Category select `Unknown: gone`, Filters count) and be removable. Task 7.
2. Deleting the row whose button opened a dialog, or whose Delete was pressed: focus must land on the "New tag"/"New category" button, not `<body>`. Tasks 4, 5.
3. A non-field save error (500, offline, 404) while the popup is open: the page behind is inert under the backdrop, so the error must render inside the popup. Tasks 4, 5.
4. An 11th tag chip: `readFilters` keeps only 10, so the 11th click would look ignored. Unpressed tag chips are disabled at 10. Task 7.
5. Back button after chip or popup changes: every filter change uses `refine` (`replace: true`). Only "Clear filters", search submit and paging push. Task 7.

## Risks checked against the code

- **Toast and top layer.** Success calls the page's close (unmounts `Modal`) and `toast()` in the same handler, so no modal is open when the toast paints. A toast shown before a later dialog opens sits under that dialog's backdrop. That is acceptable: it was already announced. No popover is needed.
- **Toast lifetime.** The provider lives in `AppLayout`, above `<Outlet />`. It survives the dialog unmount and route changes. Limit: `useTaxonomyWrite.send` passes `onSuccess` to `mutate()`, and TanStack drops those callbacks when the page has unmounted. A reply that lands after the user left shows no toast. Accept this.
- **`useTaxonomyWrite`.** `busy` (`isPending`) stays true until `onSettled` has awaited the list refetch. So the spinner covers save and reload, and the popup closes onto a fresh list. Errors leave `error` set; `reset()` must run when a popup opens. The hook does not change.
- **Key reset and autofocus.** The forms mount only while their popup is open, so the `key`/`formVersion` reset goes away. React does not write the `autofocus` attribute, so `autoFocus` props are removed. `Modal` focuses the first `input, select, textarea` after `showModal()`, as `CommandPalette` does.
- **`confirm()` deletes.** Delete stays on the row with the existing `window.confirm` text. It runs outside any popup.
- **Focus return.** jsdom's `close()` polyfill does not restore focus, and Safari does not focus clicked buttons. So `Modal` restores focus itself on unmount via a `returnFocus()` callback. Pages record `event.currentTarget` as the opener. They fall back to the New button when `!opener.isConnected`.
- **`appearance: base-select`** (checked on MDN). The opt-in must be on both `select` and `::picker(select)`. The picker is a popover in the top layer, so it works inside modal dialogs. `::picker-icon` draws its own arrow, and `option::checkmark` marks the chosen option. Support is limited, so guard with `@supports (appearance: base-select)`. Without a `<button><selectedcontent>` child, the closed box shows the option text. NBSP indentation is not collapsed. jsdom loads no CSS, so tests are unaffected. **Not verified:** whether Tailwind's Lightning CSS keeps `::picker(select)`. That is why Task 2 Step 4 can be skipped.

---

### Task 1: Borderless surfaces and the current-item style

**Files:**
- Modify: `apps/web/src/ui.tsx` (`PANEL`, `ROWS`, `CURRENT`)
- Modify: `apps/web/src/layout/AppLayout.tsx` (header `border-b border-line`, aside `border-r border-line`), `layout/MobileNav.tsx` (drawer `border-r border-line` becomes `shadow-xl`), `modules/search/CommandPalette.tsx` (dialog `border border-line`, footer `border-t border-line`), `modules/knowledge/KnowledgeNav.tsx` (`border-t border-line`), `modules/knowledge/ArticlePage.tsx:87` (`border-b border-line`), `modules/knowledge/TableOfContents.tsx` (`border-l border-line`), `pages/HomePage.tsx:33` (card: `border border-line ... hover:border-accent` becomes `bg-surface ... hover:text-accent`), `modules/admin/editor/Editor.tsx:170` (sticky bar `border-b border-line`), `modules/markdown/CodeBlock.tsx:41-42` (both borders), `styles.css` `.markdown pre` (drop `border border-line`)
- Keep: `ErrorNotice` border (an alert), `ContentField` preview border (editor area), `RouteError` button, the `paletteFailed` banner, `.markdown blockquote`, `.markdown :is(th, td)`.
- Test: `apps/web/test/theme-contrast.test.ts`

**Interfaces:**
- Produces: `PANEL = "rounded-lg bg-surface p-4"`, `ROWS = "space-y-2"`, `CURRENT = "bg-accent/10 font-semibold text-accent"`. Rows are not filled: `CHIP` is `bg-surface` and would vanish on a filled row.

- [ ] **Step 1: Write the failing test.** In `theme-contrast.test.ts`, add `blend(fg: string, bg: string, alpha: number): string` (sRGB per-channel mix, returns `#rrggbb`). Add it to each theme's `it.each`: `["accent", "accent/10 on surface", 4.5]` and `["accent", "accent/10 on canvas", 4.5]`. Compute the background as `blend(t.accent, t.surface | t.canvas, 0.1)`. Add a source check: `expect(readFileSync(ui.tsx)).not.toContain("inset_2px")`.
- [ ] **Step 2:** Run `npx vitest run apps/web/test/theme-contrast.test.ts`. Expected: FAIL on `inset_2px` only. The contrast pairs should already pass (about 7.5:1 light, 5:1 dark). If one fails, stop and report it.
- [ ] **Step 3:** Apply the class changes listed under Files.
- [ ] **Step 4:** Run `npx vitest run apps/web/test` (from the repo root, as `npm test` does after build). Expected: PASS. `knowledgeNav` and `routes` already pin `aria-current`.

### Task 2: One select style

**Files:**
- Modify: `apps/web/src/ui.tsx` (add `SELECT`), `apps/web/src/styles.css` (`.select-box`)
- Modify: every `<select>`: `modules/admin/ArticleListPage.tsx:61`, `modules/admin/editor/Editor.tsx` (Type, Language, Category), `modules/admin/CategoriesPage.tsx` Parent (moves in Task 5; use `SELECT` there), `/knowledge` selects (written in Task 7 with `SELECT`). That makes 8, because Type becomes chips.
- Test: `apps/web/test/theme-contrast.test.ts`

**Interfaces:**
- Produces: `export const SELECT = \`${INPUT} select-box pr-8\``. Inside `Field`, override the class: `<select {...control} className={SELECT}>`.

- [ ] **Step 1: Write the failing test.** Add `it("select dùng mũi tên riêng, không dùng mũi tên hệ thống")`. Assert `css` matches `/\.select-box\s*\{[^}]*appearance:\s*none/` and contains `url("data:image/svg+xml`. Assert `ui.tsx` source matches ``/SELECT = `\$\{INPUT\} select-box/``.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** In `@layer components`, add `.select-box { appearance: none; background-image: url("data:image/svg+xml,…chevron-down, stroke %23737985…"); background-repeat: no-repeat; background-position: right 0.625rem center; background-size: 1rem; }`. `#737985` is `--control` (about 4.2:1 on both canvases); add a one-line comment saying so. The height already matches `INPUT` (`py-2 text-sm`). Apply `SELECT` at every select listed above.
- [ ] **Step 4 (skippable):** Add `@supports (appearance: base-select) { .select-box, .select-box::picker(select) { appearance: base-select } .select-box { background-image: none } .select-box::picker-icon { color: var(--muted) } .select-box::picker(select) { border: 0; border-radius: var(--radius-md); background: var(--canvas); box-shadow: 0 8px 24px rgb(0 0 0 / .18); padding: .25rem } .select-box option { padding: .375rem .75rem; border-radius: var(--radius-sm) } .select-box option:is(:hover, :focus-visible) { background: var(--surface) } }`. Run `npm run build`, then grep `apps/web/dist/assets/*.css` for `::picker(select)`. If it is missing, or the build warns or fails, delete this block and record "base-select skipped: <reason>" in the final report. Never block the task on it.
- [ ] **Step 5:** Run `npx vitest run apps/web/test`. Expected: PASS. Then check in Chrome at 360 and 1280, light and dark: the closed box is as tall as an input with one arrow; category options are indented.

### Task 3: Toast

**Files:**
- Create: `apps/web/src/layout/Toast.tsx`
- Modify: `apps/web/src/layout/AppLayout.tsx` (wrap the content inside `AuthProvider` in `<ToastProvider>`)
- Test: `apps/web/test/toast.test.tsx`

**Interfaces:**
- Produces: `export function ToastProvider({ children }: { children: ReactNode })` and `export function useToast(): (message: string) => void` (context default: a no-op).
- The provider always renders `<div role="status" className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 …">`. The live region exists before its text changes. The visible pill (`rounded-md bg-fg px-4 py-2 text-sm text-canvas shadow-lg enter`) renders only while a message is set. The message clears 4000 ms after the last `toast()` call; a repeat call restarts the timer (keep a counter in state).

- [ ] **Step 1: Write the failing tests** (fake timers, `render`, like the CodeBlock test in `uiFixes.test.tsx`). Use a `Trigger` button that calls `useToast()("Tag created")`.
  - `"hiện trong role=status rồi tự ẩn sau 4 giây"`: click. `screen.getByRole("status").textContent` is `"Tag created"`. After `advanceTimersByTime(3999)` it is still there. After `advanceTimersByTime(1)` it is `""`.
  - `"gọi lại thì tính lại từ đầu"`: click, advance 3000, click, advance 3000. It still shows `"Tag created"`.
- [ ] **Step 2:** Run `npx vitest run apps/web/test/toast.test.tsx`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement and mount it in `AppLayout`.
- [ ] **Step 4:** Run the toast test and `uiFixes.test.tsx`. Expected: PASS (the CodeBlock test renders without `AppLayout`, so it finds only one status).

### Task 4: Modal, BusyButton, TagForm and the Tags page

**Files:**
- Modify: `apps/web/src/ui.tsx` (add `Modal`, `BusyButton`)
- Create: `apps/web/src/modules/admin/TagForm.tsx`
- Modify: `apps/web/src/modules/admin/TagsPage.tsx`
- Test: `apps/web/test/tags.test.tsx`

**Interfaces:**
- `export function Modal({ label, onClose, returnFocus, children }: { label: string; onClose(): void; returnFocus(): HTMLElement | null | undefined; children: ReactNode })`
  - Mounted only while open. The ref callback runs `showModal()`, then focuses the first `input, select, textarea`.
  - `onClose` fires from the native `close` event (Esc).
  - A backdrop click (`event.target === event.currentTarget`) calls `dialog.close()`.
  - A `useEffect` cleanup calls `returnFocus()?.focus()`.
  - Class: `fixed m-0 rounded-lg bg-canvas p-4 text-fg shadow-xl backdrop:bg-black/50`, a centred card from `sm:`, and a bottom sheet below `sm` (`inset-x-0 bottom-0 top-auto w-full max-w-none rounded-b-none`) with the `sheet` class.
  - Add `@keyframes slide-up` and, under `@media (max-width: 39.99rem)`, `dialog.sheet[open] { animation: slide-up 200ms ease-out }` to `styles.css`. The existing reduced-motion block already covers it.
- `export function BusyButton({ busy, disabled, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean })`: renders `<button aria-busy={busy} disabled={busy || disabled}>`. While busy it puts `<LoaderCircle aria-hidden="true" size={14} className="mr-1 inline animate-spin align-[-2px]" />` before `children`. The accessible name stays the same.
- `export function TagForm({ tag, error, busy, onSubmit, onCancel }: { tag: TagDto | null; error: Error | null; busy: boolean; onSubmit(body: TagInput): void; onCancel(): void })`. It renders `<ErrorNotice error={error} />`, then the Name and Slug `Field`s with `maxLength={50}`. Field errors come from `error instanceof ApiError ? error.fields : {}`. Name is the first control. Buttons: `BusyButton` `"Create tag"` / `"Save tag"`, then `"Cancel"`.
- `TagsPage` state: `dialog: { tag: TagDto | null } | null`, plus `opener` and `newButton` refs. Heading row: `<h1>Tags</h1>` and a `"New tag"` `BUTTON_PRIMARY`.
  - Opening calls `write.reset()` and records `event.currentTarget`.
  - Success calls `setDialog(null)` and `toast("Tag created" | "Tag saved")`.
  - Delete success shows `toast("Tag deleted")` and focuses `newButton`.
  - The page `<ErrorNotice error={write.error} />` renders only while `dialog === null`.
  - `returnFocus = () => (opener.current?.isConnected ? opener.current : newButton.current)`.
  - Remove `formVersion`, `clearForm`, `autoFocus` and the `PANEL` form.

- [ ] **Step 1: Rewrite `tags.test.tsx`.** Helpers: `dialog = () => screen.queryByRole("dialog", { name: /tag$/ })` and `status = () => screen.getByRole("status")`. Keep `open()` and the `cache: "reload"` check.
  - `"chỉ có danh sách; New tag mở popup, focus vào Name"`: `queryByRole("textbox", { name: "Name" })` is null. Click `"New tag"`. `getByRole("dialog", { name: "New tag" })` exists. `document.activeElement` is `box("Name")`.
  - `"tạo: đóng popup, toast, tải lại, focus về New tag"`: POST `json(tag, 201)`. Type `"Beta"` and click `"Create tag"`. `await waitFor(() => expect(dialog()).toBeNull())`. `status().textContent` is `"Tag created"`. The body equals `{ name: "Beta", slug: "" }`. `GET /tags` has length 2. `document.activeElement` is the `"New tag"` button.
  - `"đang lưu: spinner, aria-busy, tên nút giữ nguyên"`: POST `deferred().handler`. Submit. `button("Create tag")` has `aria-busy` `"true"` and is disabled. Resolve `Response.json(tag, { status: 201 })`, then expect the dialog to close.
  - `"sửa đổi tên giữ slug, toast Tag saved, focus về Edit Alpha"`: the Name value is `"Alpha"`. The PATCH body equals `{ name: "A1", slug: "alpha" }`. Status shows `"Tag saved"`. The active element is `button("Edit Alpha")`.
  - `"xoá hỏi trước"`: keep the confirm text assertion. After confirm, set `server.routes["GET /tags"] = json([])`. Expect the status `"Tag deleted"` and focus on `"New tag"`.
  - `"lỗi theo ô: popup không đóng, giữ chữ"`: 409 `slug_taken` with fields. `within(dialog()!).findByText("Slug is already in use")`. `box("Name").value` is `"Alpha"`. `button("Create tag").getAttribute("aria-busy")` is `"false"`.
  - `"lỗi không theo ô hiện trong popup"`: POST `fail(500, "internal")`. `within(dialog()!).findByRole("alert")`.
  - `"Esc và Cancel đóng, focus về nút mở"`: open Edit, then `fireEvent(dialog()!, new Event("close"))`. The dialog is null and focus is on `"Edit Alpha"`. Open New and click `"Cancel"`. The dialog is null.
  - `"mục đang sửa bị xoá nơi khác: đóng popup thì focus về New tag"`: set PATCH `fail(404, "not_found")` and `GET /tags` → `json([])` before saving. Await the alert in the dialog. Fire `close`. The active element is `"New tag"`.
  - `"tạo xong rời trang, toast vẫn còn"`: after `"Tag created"`, `await act(() => router.navigate("/admin"))`. The status still reads `"Tag created"`. This needs `open()` to return the router.
- [ ] **Step 2:** Run `npx vitest run apps/web/test/tags.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement `Modal`, `BusyButton`, `TagForm` and the `TagsPage` changes as specified.
- [ ] **Step 4:** Run `tags.test.tsx` and `admin.test.tsx`. Expected: PASS.

### Task 5: CategoryForm and the Categories page

**Files:**
- Create: `apps/web/src/modules/admin/CategoryForm.tsx`
- Modify: `apps/web/src/modules/admin/CategoriesPage.tsx`
- Test: `apps/web/test/categories.test.tsx`, `apps/web/test/knowledgeNav.test.tsx` (the `"form category gợi ý tên icon"` test)

**Interfaces:**
- Consumes: `Modal`, `BusyButton`, `SELECT`, `useToast` (Tasks 2-4).
- `export function CategoryForm({ category, categories, error, busy, onSubmit, onCancel }: { category: CategoryDto | null; categories: CategoryDto[]; error: Error | null; busy: boolean; onSubmit(body: CategoryInput): void; onCancel(): void })`.
  - It owns the `excluded` set, the Parent `<select className={SELECT}>` (NBSP indentation unchanged), the icon `datalist` (`useId`) and all five fields.
  - It sends every field, as today.
  - Buttons: `"Create category"` / `"Save category"`, then `"Cancel"`.
- Page: same state, refs and toast rules as Task 4. Toasts: `"Category created" | "Category saved" | "Category deleted"`. No toast for reorder.
  - Rows drop `border-t border-line pt-2`. Nested lists drop `border-l border-line` and keep `pl-4`.
  - The page `ErrorNotice` for `write.error` (reorder and delete failures) renders only while no popup is open.

- [ ] **Step 1: Update the tests.**
  - Tree and reorder tests: unchanged.
  - Create: click `"New category"` first. The body is unchanged. Then: the dialog is gone, status shows `"Category created"`, and focus is on `"New category"`.
  - Edit: the Parent combobox is `within(getByRole("dialog", { name: "Edit category" }))`. Its options still equal `["", "web", "css", "ops"]`. The PATCH body is unchanged and the toast reads `"Category saved"`.
  - Delete in use: unchanged. The alert is now the page one, and no toast appears.
  - Field error: inside the dialog; `aria-invalid` on Slug; the dialog stays open.
  - Add `"xoá thành công: toast, focus về New category"`.
  - `knowledgeNav.test.tsx`: click `await screen.findByRole("button", { name: "New category" })` before finding the `Icon` combobox.
- [ ] **Step 2:** Run both files. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `categories.test.tsx`, `knowledgeNav.test.tsx` and `tags.test.tsx`. Expected: PASS.

### Task 6: Editor Save spinner

**Files:**
- Modify: `apps/web/src/modules/admin/editor/Editor.tsx`
- Test: `apps/web/test/editor.test.tsx`

**Interfaces:** consumes `BusyButton`. Add `const [saving, setSaving] = useState(false)`. `save()` sets it to true after its dirty check, and only when `!inFlight.current`. `send`'s `onSettled` also calls `setSaving(false)`. Save becomes `<BusyButton type="submit" busy={saving} disabled={write.isPending || (meta !== null && !dirty)} className={BUTTON_PRIMARY}>Save</BusyButton>`. `write.isPending` alone would spin during Publish and Delete.

- [ ] **Step 1:** In `"khóa form trong lúc tạo…"`, after the fieldset disables, expect `button("Save").getAttribute("aria-busy")` to be `"true"`. After the 500, it is `"false"`. In `editorActions.test.tsx`, add a check that a slow Publish (`deferred`) leaves Save's `aria-busy` at `"false"`.
- [ ] **Step 2:** Run both files. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run them. Expected: PASS. `button("Save")` still matches by name.

### Task 7: `/knowledge` chips and the Filters popup

**Files:**
- Modify: `apps/web/src/modules/knowledge/KnowledgeListPage.tsx`, `apps/web/src/modules/knowledge/filters.ts` (`export const MAX_TAGS`), `apps/web/src/ui.tsx` (add `TOGGLE`)
- Test: `apps/web/test/knowledgeList.test.tsx`, `apps/web/test/searchPage.test.tsx`, `apps/web/test/uiFixes.test.tsx`

**Interfaces:**
- `TOGGLE = "rounded-full border border-control px-3 py-1 text-sm hover:bg-surface disabled:opacity-50 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"`.
- Layout, top to bottom (the `PANEL` wrapper is removed):
  1. One row: the search form, unchanged (input and Search), then the Filters button outside the form.
  2. A chip row: `KNOWLEDGE_TYPES` chips (`displayName`), then `tagOptions` chips (unknown ones included).
  3. Clear filters, unchanged.
- Type chip: `refine({ type: type === value ? undefined : value })`.
- Tag chip: `refine({ tags: pressed ? chosen.filter(...) : [...chosen, slug] })`. Disabled when `!pressed && chosen.length >= MAX_TAGS`.
- Filters button: `type="button"`, `aria-haspopup="dialog"`, `aria-expanded`, `aria-label={count ? \`Filters, ${count} active\` : "Filters"}`, where `count = Number(!!language) + Number(!!category)`. It shows the `SlidersHorizontal` icon and an `aria-hidden` count badge.
- The popup is `<Modal label="Filters" returnFocus={() => filtersButton.current}>`. It holds Language, Category (including the `Unknown:` option) and Sort, or "Sorted by relevance" when `q` is set. Every change goes through `refine`. A "Done" button closes it.
- The `select()` helper uses `SELECT`.

- [ ] **Step 1: Update the tests.** Helpers: `openFilters = async () => fireEvent.click(await screen.findByRole("button", { name: /^Filters/ }))` and `chip = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement`.
  - knowledgeList `"gửi filter lấy từ URL"`: `chip("Hook").getAttribute("aria-pressed")` is `"true"`. The button name is `"Filters, 2 active"`. After `openFilters()`, `[select("Category").value, select("Sort").value]` equals `["web", "title"]`.
  - `"đổi filter về trang 1…"`: wait for `chip("Beta")`. Click `"Note"`: type is `note` and page is `1`. Click `"Beta"`: tags are `["beta"]` and the search is `"?type=note&tag=beta"`. Click `"Note"` again: the search is `"?tag=beta"`.
  - `"category và tag không còn…"`: `chip("Unknown: old")` is pressed. After `openFilters()`, the Category selected text is `"Unknown: gone"`. Close (fire `close` on the dialog) and click `chip("Unknown: old")`. The search is `"?category=gone"`. Then Clear filters gives `""`.
  - New `"tối đa 10 tag: chip chưa chọn bị khoá"`: tags `t0..t10` and the URL holds `t0..t9`. `chip("t10").disabled` is true and `chip("t0").disabled` is false.
  - New `"popup: đổi Language áp dụng ngay, Esc đóng, focus về nút"`: open, change Language to `typescript`. `sent(server).get("language")` is `"typescript"` and `router.state.historyAction` is `"REPLACE"`. Fire `close`. The dialog is null and `document.activeElement` is the Filters button.
  - searchPage: replace each `findByRole("combobox", { name: "Sort" })` load wait with `main().findByRole("link", { name: "Hello" })`.
    - `"có q thì ẩn Sort…"`: `openFilters()`, check the text, fire `close`, `submit("")`, `openFilters()`, find the Sort combobox.
    - `"q chỉ có dấu câu…"`: `openFilters()` before the last two expects.
  - uiFixes `"đổi filter không thêm vào history"`: click `await screen.findByRole("button", { name: "Alpha" })` (the row's Alpha is a link).
- [ ] **Step 2:** Run the three files. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them. Expected: PASS.

### Task 8: Full verification

- [ ] At the repo root, run `npm run lint && npm run typecheck && npm test`. Expected: all green, including `bundle.test.ts` (under 250 KB) and `architecture.test.ts`.
- [ ] Run `npm run dev:web` and check in Chrome at 360px and 1280px, light and dark:
  - `/knowledge`: chips wrap; the Filters popup is a bottom sheet on mobile; keyboard Tab, Esc and focus return work.
  - Selects: the closed box has one arrow; the base-select picker (if kept) works inside a popup.
  - `/admin/tags` and `/admin/categories`: New, Edit and Delete with toasts; keyboard only.
  - Editor Save spinner.
  - No left accent bar in the sidebar or drawer.
  Report anything skipped (base-select).
