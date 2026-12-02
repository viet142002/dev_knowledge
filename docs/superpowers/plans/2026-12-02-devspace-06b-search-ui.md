# DevSpace Search UI Implementation Plan (giai đoạn 6b/8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người đọc tìm bài từ `/knowledge?q=` (trang kết quả đầy đủ) và từ command palette mở bằng Ctrl/Cmd+K, tìm được bài, category, tag và trang.

**Architecture:** Chỉ sửa `apps/web`; API đã có `q` từ 6a. `q` là một filter nữa trong URL của `/knowledge`, đi qua `readFilters`/`toParams` như các filter khác. Palette là một `<dialog>` modal (cùng cách với `MobileNav`) chứa `cmdk` với `shouldFilter={false}`: bài lấy từ API sau khi debounce, category, tag và trang lọc ở client bằng `normalizeText`. Palette được lazy-load ở lần mở đầu tiên.

**Tech Stack:** React 19.3, react-router 8, TanStack Query 5, `cmdk@^1` (mới), Tailwind 4.3, Vitest 4.1 + Testing Library (jsdom).

**Spec:** [docs/superpowers/specs/2026-11-30-devspace-design.md](../specs/2026-11-30-devspace-design.md) (§10, §12, §14, §15; FRD §6.1–6.2)

## Phạm vi

Giao diện tìm kiếm. API, database, `shared` không đổi. SEO (`noindex` cho trang kết quả) thuộc 6c. Tool chưa tồn tại (giai đoạn 7) nên palette chưa có nhóm Tools; giai đoạn 7 thêm vào `usePaletteResults`.

## Global Constraints

- Node `>=24.15`, npm 11, `typescript` `~6.0.3`, `vitest` `~4.1.0`.
- Dependency mới, chỉ cho `@devspace/web`: `cmdk@^1`. Không dùng `Command.Dialog` (kéo Radix Dialog); dùng `<dialog>` sẵn của trình duyệt.
- Command palette: Ctrl/Cmd+K. Knowledge lấy từ API (debounce); tool, category, tag và trang lọc ở client bằng `normalizeText`. `/knowledge?q=` là trang kết quả đầy đủ.
- `q` gửi API tối đa 200 ký tự (`publicListQuerySchema`); dài hơn thì cắt chứ không gửi để nhận 400.
- Query chỉ có dấu câu (rỗng sau `normalizeText`) thì không gọi API.
- Có `q` thì kết quả xếp theo độ liên quan; trang kết quả không cho chọn Sort.
- JavaScript tải ban đầu dưới 250 KB gzip: `cmdk` nằm trong chunk nạp lười, không vào bundle đầu.
- Không có script hay tài nguyên bên thứ ba; CSP giữ nguyên.
- Dùng được bằng bàn phím, mọi ô có tên truy cập được, rộng từ 360 px; đóng palette thì focus về nút đã mở nó.
- Giao diện tiếng Anh. Tên test và README tiếng Việt. Không đọc hay ghi `.dev.vars`.
- Commit message kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push.

## Review Focus

1. Gõ `ab` rồi `abc` nhanh, response của `ab` về sau: palette không bao giờ hiện kết quả của `ab` dưới ô đang là `abc`. Test ở Task 2.
2. Query toàn dấu câu, dài hơn 200 ký tự, có `&`, `#`, `%`, `"`: không gọi API sai, không 400, URL của "Search for" mã hóa đúng. Test ở Task 1 và 2.
3. Ctrl/Cmd+K khi focus đang ở ô nhập hay trong editor: mở được, không gõ ký tự vào ô, nhấn lần nữa thì đóng; Esc đóng và focus về nút mở. Test ở Task 4.
4. Gõ không dấu tìm category/tag/trang tiếng Việt (`ly` ra "Quản lý"); NFD và NFC như nhau. Test ở Task 2.
5. API lỗi hoặc offline khi đang gõ: palette báo lỗi cho phần bài nhưng category, tag, trang và "Search for …" vẫn dùng được. Test ở Task 3.

## Quyết định của plan (cần duyệt)

| Quyết định | Lý do |
|---|---|
| `<dialog>` + `showModal()` tự viết, `cmdk` chỉ lo danh sách và phím mũi tên | Cùng mẫu với `MobileNav` (focus trap, Esc, trả focus); tránh Radix |
| Mọi dòng của palette dùng `shouldFilter={false}` | Lọc tự làm bằng `normalizeText` để cùng quy tắc với server |
| Dòng đầu "Search for “q”" luôn có khi `q` không rỗng, chọn thì sang `/knowledge?q=` | FRD §6.1; đường tới trang kết quả đầy đủ |
| Debounce 250 ms, tối đa 8 bài; mỗi nhóm category/tag tối đa 5 | Đủ nhanh, không spam API |
| Danh sách trang dùng chung với `NavLinks` (xuất `NAV_LINKS`) | Một nguồn cho điều hướng |
| Nút "Search" ở header (cho cảm ứng) kèm gợi ý phím; gợi ý là ⌘K trên Mac/iOS, Ctrl K còn lại | Palette không chỉ dành cho người dùng bàn phím |
| Trang kết quả đặt ô tìm trên cùng; có `q` thì ẩn Sort và ghi "Sorted by relevance" | Spec §9: có `q` thì bỏ qua `sort` |

## Cấu trúc file (trong `apps/web`)

| File | Trách nhiệm |
|---|---|
| `src/modules/knowledge/filters.ts` | Thêm `q` vào `ListFilters`, `readFilters`, `toParams` |
| `src/modules/knowledge/KnowledgeListPage.tsx` | Ô tìm, Sort ẩn khi có `q`, thông báo rỗng |
| `src/layout/NavLinks.tsx` | Xuất `NAV_LINKS` |
| `src/modules/search/{useDebounced.ts,entries.ts,usePaletteResults.ts}` (mới) | Debounce, lọc phía client, dữ liệu của palette |
| `src/modules/search/CommandPalette.tsx` (mới) | Dialog + cmdk |
| `src/layout/AppLayout.tsx` | Nút Search, phím tắt, lazy-load palette |
| `test/{searchPage,paletteResults,commandPalette,paletteShortcut}.test.tsx`, `test/setup.ts` | Test; stub `ResizeObserver` |
| `README.md` | Mô tả palette và trang kết quả |

---

### Task 1: `q` trong URL và trang kết quả

**Files:**
- Modify: `apps/web/src/modules/knowledge/filters.ts`, `apps/web/src/modules/knowledge/KnowledgeListPage.tsx`
- Test: `apps/web/test/searchPage.test.tsx` (mới)

**Interfaces:**
- Produces: `ListFilters.q?: string`; `readFilters` đặt `q` là chuỗi đã `trim`, cắt còn 200 ký tự, `undefined` nếu rỗng; `toParams` ghi `q` khi có.

- [ ] **Step 1: Viết test lỗi** trong `searchPage.test.tsx` (mẫu `open(...)` và `sent(...)` của `knowledgeList.test.tsx`, handler `"GET /knowledge"`, `"GET /categories"`, `"GET /tags"`):
  - `it("gửi q lấy từ URL và điền vào ô tìm")`: mở `/knowledge?q=debounce` → request có `q=debounce`; `getByRole("searchbox", { name: "Search articles" })` có value `debounce`.
  - `it("có q thì ẩn Sort và ghi xếp theo độ liên quan")`: không có combobox tên "Sort"; có chữ "Sorted by relevance"; bỏ `q` thì Sort trở lại.
  - `it("gửi form đặt q, về trang 1, giữ filter khác")`: mở `/knowledge?type=hook&page=3`, gõ ` cache ` rồi submit → URL có `q=cache&type=hook`, không có `page`; request cuối có `q=cache`.
  - `it("submit ô rỗng bỏ q")`.
  - `it("q dài hơn 200 ký tự bị cắt, q chỉ có khoảng trắng bị bỏ")`: request gửi `q` dài đúng 200; `?q=%20%20` không gửi `q`.
  - `it("không có kết quả: nói rõ từ khóa")`: list rỗng → `No articles match “cache”.`; không có `q` thì vẫn `No articles found.`.
  - `it("q không phải chuỗi sạch: &, #, %, dấu nháy không làm hỏng URL")`: submit `a&b #c 100% "x"` → request có `q` đúng nguyên văn đã trim (đọc từ `URLSearchParams`).
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/searchPage.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** `q` trong `filters.ts` (đặt `q` trước `type` trong `toParams`). Trong `KnowledgeListPage`: `<form role="search">` ở đầu với `<input type="search" aria-label="Search articles">` (dùng `INPUT`) và nút "Search" (`BUTTON`); submit gọi `change({ q: giá trị trim || undefined })`; ô nhập là uncontrolled có `key={q ?? ""}` để URL đổi thì ô đổi theo. Ẩn select Sort khi có `q` và thay bằng dòng "Sorted by relevance". `emptyText` theo `q`. Nút "Clear filters" tính cả `q`.
- [ ] **Step 4: Chạy** `npx vitest run apps/web/test` — Expected: PASS, test cũ không vỡ.
- [ ] **Step 5: Commit** `feat(web): add search box and q to the knowledge list`.

---

### Task 2: Dữ liệu của palette

**Files:**
- Create: `apps/web/src/modules/search/{useDebounced.ts,entries.ts,usePaletteResults.ts}`
- Modify: `apps/web/src/layout/NavLinks.tsx` (xuất `NAV_LINKS`, đổi tên từ `LINKS`)
- Test: `apps/web/test/paletteResults.test.tsx` (mới)

**Interfaces:**
- Consumes: `useCategories`, `useTags` (`modules/knowledge/taxonomy`), `useAuth().status`, `api`, `normalizeText` từ `@devspace/shared`.
- Produces:
  - `export const NAV_LINKS: { to: string; label: string; ownerOnly?: boolean }[]`.
  - `useDebounced<T>(value: T, ms: number): T`.
  - `interface PaletteEntry { id: string; label: string; to: string }`.
  - `matchEntries(entries: PaletteEntry[], query: string, limit: number): PaletteEntry[]` — giữ entry mà `normalizeText(label)` chứa mọi từ của `normalizeText(query)`; query rỗng trả `limit` entry đầu; giữ thứ tự.
  - `usePaletteResults(query: string): { pages: PaletteEntry[]; categories: PaletteEntry[]; tags: PaletteEntry[]; knowledge: KnowledgeSummary[]; searching: boolean; error: unknown }` — `categories` và `tags` rỗng khi query rỗng, mỗi nhóm tối đa 5; `pages` lấy từ `NAV_LINKS` (Admin chỉ khi đăng nhập), tối đa 8; `knowledge` từ `GET /knowledge?q=<term>&pageSize=8` với `term = query.trim().slice(0, 200)` sau `DEBOUNCE_MS = 250`, query key `["palette", term]`, `staleTime` 60 s, chỉ chạy khi `normalizeText(term) !== ""`; `searching` đúng khi `query` khác bản đã debounce hoặc request đang chạy; dữ liệu của term cũ không bao giờ trả khi term hiện tại đã đổi.

- [ ] **Step 1: Viết test lỗi.** Test thuần `matchEntries`: `"ly"` khớp "Quản lý" và NFD của nó; `"react hook"` khớp "React Hooks", không khớp "React"; query rỗng trả `limit` đầu; `"dong bo"` khớp "Đồng bộ". Test hook bằng component nhỏ trong `QueryClientProvider` + `AuthProvider` + `MemoryRouter` (hoặc `renderAt`), dùng `mockApi`, `deferred`, `json`, `offline` của `test/api.ts`:
  - `it("không gọi API cho query rỗng, chỉ dấu câu, hay chưa qua debounce")`: gõ `?!` → `server.sent("GET /knowledge")` rỗng.
  - `it("gửi q đã trim, cắt 200 ký tự, pageSize 8")`.
  - `it("ab rồi abc: response của ab về sau không đè abc")`: hai `deferred`; trả `abc` trước rồi `ab`; kết quả cuối là của `abc` (Review Focus 1).
  - `it("lỗi API: knowledge có error, nhóm client vẫn có")` (Review Focus 5).
  - `it("Admin chỉ hiện khi đã đăng nhập")`.
  - `it("giới hạn 5 category và 5 tag")`.
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/paletteResults.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** các file trên theo Interfaces; `usePaletteResults` dùng `useDebounced(query, DEBOUNCE_MS)` và `useQuery` với `enabled`.
- [ ] **Step 4: Chạy** `npx vitest run apps/web` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add command palette data hook`.

---

### Task 3: `CommandPalette`

**Files:**
- Create: `apps/web/src/modules/search/CommandPalette.tsx`
- Modify: `apps/web/package.json` (qua `npm install cmdk@^1 -w @devspace/web`), `apps/web/test/setup.ts` (stub `ResizeObserver` nếu thiếu, như các stub jsdom khác trong file)
- Test: `apps/web/test/commandPalette.test.tsx` (mới)

**Interfaces:**
- Consumes: `usePaletteResults` (Task 2), `useNavigate` từ `react-router`.
- Produces: `export function CommandPalette({ open, onClose }: { open: boolean; onClose(): void })` — trả `null` khi `open` là `false` (đóng là gỡ hẳn, nên ô nhập tự về rỗng); khi mở là `<dialog aria-label="Search">` gọi `showModal()`, chứa `Command` (`shouldFilter={false}`, `loop`) với `Command.Input` (`aria-label="Search knowledge, categories, tags and pages"`, placeholder `Search…`), nhóm "Articles", "Categories", "Tags", "Pages" (nhóm rỗng thì không hiện) và dòng đầu `Search for “<q>”` khi `q` (đã trim) không rỗng. Chọn một dòng thì `navigate(to)` rồi `onClose()`: bài `/knowledge/<slug>`, category `/knowledge?category=<slug>`, tag `/knowledge?tag=<slug>`, trang theo `NAV_LINKS`, "Search for" là `/knowledge?` + `URLSearchParams({ q })`. Esc (sự kiện `close` của dialog) và bấm nền ngoài hộp gọi `onClose`. Trạng thái: "Searching…" khi `searching`; "No matches" khi không có dòng nào và không `searching`; `role="alert"` "Could not search articles." khi `error`.

- [ ] **Step 1: Cài dependency:** chạy `npm install cmdk@^1 -w @devspace/web`; Expected: `apps/web/package.json` có `cmdk`, `package-lock.json` đổi, không cảnh báo peer React.
- [ ] **Step 2: Viết test lỗi** (render `CommandPalette open` trong router + query client + `mockApi`; gõ bằng `fireEvent.change(screen.getByRole("combobox"), …)`, duyệt phím bằng `fireEvent.keyDown`):
  - `it("mở thì focus ở ô nhập và gõ ra bài, category, tag, trang")`: category `Quản lý`, gõ `ly` → option "Quản lý"; gõ tên bài → option bài sau debounce.
  - `it("Enter mở dòng đang chọn và đóng palette")`: mũi tên xuống, Enter → router tới `/knowledge/<slug>`, `onClose` được gọi.
  - `it("dòng Search for dẫn tới trang kết quả, mã hóa đúng")`: gõ `a&b #c` → chọn dòng đầu → URL `/knowledge?q=a%26b+%23c`.
  - `it("query chỉ dấu câu: có Search for, không gọi API")`.
  - `it("lỗi API: báo lỗi nhưng category, trang và Search for vẫn chọn được")` (Review Focus 5).
  - `it("Esc và bấm nền gọi onClose")`.
  - `it("open=false không render gì")`; mở lại thì ô nhập rỗng.
  - `it("không có cảnh báo console khi mở")`: spy `console.error`/`console.warn` không bị gọi.
- [ ] **Step 3: Chạy** `npx vitest run apps/web/test/commandPalette.test.tsx` — Expected: FAIL (không có module).
- [ ] **Step 4: Implement** `CommandPalette` theo Interfaces; phong cách theo `MobileNav` (backdrop, màu tối/sáng), dòng đang chọn tô bằng `data-[selected=true]:`, rộng `w-[min(32rem,calc(100vw-2rem))]`, đặt gần đầu màn hình.
- [ ] **Step 5: Chạy** `npx vitest run apps/web` — Expected: PASS.
- [ ] **Step 6: Commit** `feat(web): add command palette`.

---

### Task 4: Nút Search, phím tắt và lazy-load

**Files:**
- Modify: `apps/web/src/layout/AppLayout.tsx`, `README.md`
- Test: `apps/web/test/paletteShortcut.test.tsx` (mới), `apps/web/test/bundle.test.ts` (thêm một test)

**Interfaces:**
- Consumes: `CommandPalette` (Task 3).
- Produces: nút `aria-label="Search"` trong header (chữ "Search" ẩn ở màn hẹp, kèm `<kbd>` ⌘K hoặc Ctrl K), phím tắt Ctrl/Cmd+K toàn trang.

- [ ] **Step 1: Viết test lỗi** (`renderAt("/")` + `mockApi`):
  - `it("bấm nút Search mở palette; Esc đóng và focus về nút")` (Review Focus 3).
  - `it("Ctrl+K và Cmd+K mở, nhấn lần nữa đóng")`; keydown bị `preventDefault` (`defaultPrevented` là `true`).
  - `it("Ctrl+K khi focus đang ở một ô nhập vẫn mở và không gõ ký tự vào ô")`: focus ô tìm của `/knowledge`, gửi `keydown` `key: "k", ctrlKey: true` → palette mở, giá trị ô không đổi.
  - `it("phím k thường không mở")`, `it("Ctrl+Shift+K và Alt+K không mở")`.
  - `it("chunk palette chỉ tải ở lần mở đầu")`: trước lần mở đầu không có `role="dialog"` tên "Search"; sau đó có.
  - `it("mở palette rồi chuyển trang: palette đã đóng")`: chọn một trang trong palette → `router` tới trang đó và palette biến mất.
  - Trong `bundle.test.ts`: `it("cmdk nằm ngoài bundle đầu")`: đọc các file JS mà `index.html` tải (như test 250 KB) và khẳng định không file nào chứa chuỗi đặc trưng của cmdk (`cmdk-list` hoặc `cmdk-input`); tồn tại ít nhất một file JS khác trong `dist/assets` chứa chuỗi đó.
- [ ] **Step 2: Chạy** `npx vitest run apps/web/test/paletteShortcut.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** trong `AppLayout`: state `open` và `loaded` (đặt `loaded` ở lần mở đầu), `CommandPalette` qua `lazy` + `Suspense fallback={null}`; `useEffect` đăng ký `keydown` trên `window` cho `(ctrlKey || metaKey) && !shiftKey && !altKey && key.toLowerCase() === "k"`, gọi `preventDefault()` rồi đảo `open`. Nút Search đặt ở cuối header (`ml-auto`). Cập nhật README (trạng thái giai đoạn 6b; mục Tìm kiếm: palette, phím tắt, `/knowledge?q=`, palette chưa có nhóm Tools tới giai đoạn 7).
- [ ] **Step 4: Chạy toàn bộ** `npm run lint && npm run typecheck && npm test` — Expected: không lỗi; mọi test qua (476 cũ + test mới), `bundle.test.ts` vẫn dưới 250 KB gzip.
- [ ] **Step 5: Commit** `feat(web): open the command palette with Ctrl/Cmd+K`.

---

## Self-review

- **Spec coverage:** §10 palette (Ctrl/Cmd+K, `cmdk`, knowledge từ API có debounce, category/tag/trang lọc client bằng `normalizeText`) → Task 2–4; `/knowledge?q=` là trang kết quả → Task 1; FRD §6.2 Navigate pages, Keyboard navigation → Task 3–4. Nhóm Tools chờ giai đoạn 7 (nêu ở Phạm vi).
- **Nhất quán tên:** `NAV_LINKS`, `PaletteEntry`, `matchEntries`, `usePaletteResults`, `useDebounced`, `DEBOUNCE_MS`, `CommandPalette` dùng đồng nhất giữa các task.
- **Tỷ lệ:** chỉ chữ ký, giá trị spec và assertion; thân hàm do người thực hiện viết.
