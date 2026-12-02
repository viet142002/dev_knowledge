# Làm mới UI đợt 1: nền tảng và landing page

Trạng thái: đã duyệt (2026-12-02), kèm yêu cầu test UI thật bằng agent-browser

## Mục đích

UI hiện tại gần như bản nháp. Đợt này dựng nền tảng giao diện chung và thêm trang giới thiệu web.

## Phạm vi

Làm: nền tảng (phase 1), trang `/about`, làm gọn trang `/`.

Chưa làm: đọc bài, tìm kiếm và bộ lọc, admin và editor (phase 2, 3, 5).

Không được: quảng cáo Developer Tools như tính năng đã có; thêm dependency; tải font hay script bên ngoài.

## Ràng buộc

- CSP `default-src 'self'`, không inline script.
- JS và CSS ban đầu dưới 250 KB gzip.
- Rộng từ 360px, WCAG AA, dùng được bằng bàn phím, UI tiếng Anh.
- Giữ nguyên h1, tên link, tên nút mà test hiện tại đang kiểm tra. Menu chính giữ đúng 5 link.

## Phương án đã cân nhắc

Vị trí landing:

- Thay `/`: có sẵn SEO, nhưng không phải trang giới thiệu thuần.
- **Trang riêng `/about` (đã chọn)**: layout riêng full-width, phải thêm SEO meta và sitemap.
- `/` full-width không sidebar: phải sửa test điều hướng.

Phong cách: **Quiet Docs (đã chọn)**, thay vì Terminal Ink (teal, tiêu đề mono) hoặc Warm Paper (nền ngà, serif).

Đợt triển khai: **nền tảng và landing (đã chọn)**, thay vì cả 5 phase hoặc chỉ landing.

## Nền tảng

Token đặt trong `apps/web/src/styles.css` (`:root`, `.dark`, `@theme inline`):

| Token | Sáng | Tối |
|---|---|---|
| canvas | #FFFFFF | #0F0F11 |
| surface | #F7F7F8 | #18181B |
| line | #E4E4E7 | #27272A |
| control-border | #8A8A94 | #71717A |
| fg | #18181B | #EDEDEF |
| muted | #52525B | #A1A1AA |
| accent | #2563EB | #60A5FA |
| on-accent | #FFFFFF | #0F0F11 |
| danger | #B91C1C | #F87171 |

- Font hệ thống, bo góc 6px cho control, 8px cho khối và dialog.
- Một rule `:focus-visible` chung dùng màu accent.
- `ui.tsx`: `BUTTON` và `INPUT` chuyển sang token; thêm biến thể nút primary.
- Header sticky, sidebar sticky trên desktop.
- Nút đổi theme trên header (light, dark, system); trang Settings giữ nguyên.
- Thay ký tự ☰ ✕ bằng icon lucide, giữ nguyên tên truy cập.
- `favicon.svg` cùng nguồn (chữ lồng đơn giản) và `<meta name="description">`.

## Trang `/about`

Route nằm ngoài `AppLayout`, nội dung tĩnh, không gọi API. Có skip link, `<main>`, title `About · DevSpace`.

1. Header: "DevSpace", nút đổi theme, link "Browse knowledge".
2. Hero: h1 "A developer's knowledge, easy to find again". Dòng dẫn: "A personal library of hooks, snippets, tips and references, written down once and open to anyone." Nút "Browse knowledge" tới `/knowledge`.
3. Ba điểm, mỗi điểm một icon:
   - "Search everything": full-text search, command palette (Ctrl K) bên trong ứng dụng.
   - "Readable code": syntax highlighting, copy một chạm, mục lục.
   - "Organised": category, tag, type, language; giao diện sáng và tối.
4. Footer: "Written and maintained by one developer. Anyone can read."

Mobile xếp một cột; desktop ba điểm nằm ngang, bề rộng tối đa khoảng 64rem.

SEO: thêm `/about` vào `pageMeta.ts` và `sitemap.ts`, kèm test.

## Trang `/`

Giữ h1 "DevSpace", "Recent articles" (5 bài), "All knowledge". Thêm một dòng giới thiệu, link "About DevSpace" tới `/about`, danh sách bài có tóm tắt.

`DEFAULT_DESCRIPTION` đổi thành "A personal library of developer knowledge." vì tools chưa có.

## Kiểm tra

`npm run lint`, `npm run typecheck`, `npm test` đều qua; xem thật trên trình duyệt ở 360px và desktop, cả sáng lẫn tối.

## Phần tôi tự quyết (sửa nếu không đúng)

- Câu chữ tiếng Anh ở trên.
- Không nhắc Developer Tools trên `/about`.
- Lối vào `/about` là link ở trang `/`, không thêm vào menu chính.
- Dùng font hệ thống, accent xanh dương, favicon chữ lồng.
