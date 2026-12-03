# Một bộ nhận diện cho cả site

Trạng thái: đã duyệt (2026-12-03)

## Mục đích

UI sau đợt 1 đã dùng được nhưng giống mẫu chung: chữ hệ thống, `/about` là tiêu đề giữa trang, một nút và ba cột icon, không cho thấy sản phẩm. Đợt này cho cả site một bộ nhận diện và chỉnh bố cục từng màn.

## Phương án đã cân nhắc

- **A (đã chọn):** một bộ nhận diện cho cả site. `/about` làm đủ quy trình `design-taste-frontend`; app lấy token, font, bo góc, nút. Khối lượng lớn nhất.
- B: chỉ làm mới `/about`. Hai trang trông như hai sản phẩm.
- C: giữ "Quiet Docs", làm đẹp trong React. Ít rủi ro, ít khác biệt.

Tài liệu này thay phần phong cách (token, font, bo góc) và phần trang `/about` của `2026-12-02-ui-refresh-design.md`. Các ràng buộc còn lại giữ nguyên.

## Ràng buộc

- CSP hiện tại, không inline script. Font và kit tự host, không tải gì từ ngoài. Không thêm dependency.
- JS và CSS ban đầu của app dưới 250 KB gzip. Từ 360px. WCAG AA. UI tiếng Anh.
- Giữ h1, tên link, tên nút mà test đang kiểm tra. Menu chính đúng 5 link.
- Không quảng cáo Developer Tools. Không đụng `/tools`.
- Không đổi API, dữ liệu hay hành vi, trừ những gì ghi dưới đây.

## Nhận diện

| Token | Sáng | Tối |
|---|---|---|
| canvas | #F7F8FA | #0B0C0E |
| surface | #EEF0F3 | #17181A |
| line | #CED0D3 | #2B2C2F |
| control | #7A808B | #6E7076 |
| fg | #0B0C0E | #EEF0F3 |
| muted | #5D6470 | #9A9DA3 |
| accent (cobalt) | #1F2DE6 | #7C9CFF |
| on-accent | #FFFFFF | #0B0C0E |
| danger | #B42318 | #F97066 |

- Giữ nguyên tên token, chỉ đổi giá trị, nên component không phải đổi class.
- Chữ Chivo, mã Chivo Mono, tự host, có subset tiếng Việt (đã có trong `backup/ui-chivo`).
- Bo góc 4px cho control, 6px cho khối và dialog, tag không còn dạng viên thuốc.
- Một test tính tương phản mọi cặp token, sáng và tối.

## `/about`

- Trang HTML tĩnh `apps/web/public/about/` với bộ kit của skill ở `public/kit/`, chỉ phần trang dùng. Dùng lại landing trong `backup/ui-chivo`.
- Hero nói rõ đây là gì, kèm UI thật của app dựng bằng HTML. Các phần sau: danh sách và bài đọc, tìm kiếm và command palette, tổ chức (category, tag, language), 5 bài mới nhất lấy từ API (lỗi thì ẩn), câu hỏi thường gặp, footer.
- Mọi câu về tính năng và con số phải đúng với app.
- Giữ h1 "A developer's knowledge, easy to find again", title `About · DevSpace`, link "Browse knowledge", skip link, nút theme. Theo theme đã chọn, cả tối.
- Worker phục vụ `/about` từ file tĩnh, vẫn gắn CSP và meta như hiện nay; `/about/` chuyển về `/about`. Vite dev cũng phải mở được `/about`.
- Link tới `/about` trong app tải lại tài liệu. Bỏ route và `AboutPage` của React.
- Phải qua gate của skill (`GATE: PASS`, hoặc waiver có lý do).

## Các màn app

Không dùng kit, không hiệu ứng cuộn, không section full màn hình.

- **Khung:** header, sidebar, breadcrumb, drawer theo nhận diện mới; mục đang chọn có vạch accent.
- **Home:** giữ h1 và hai lối vào; 5 bài mới nhất dạng khối dễ lướt có type, language, ngày; thêm lối vào theo category gốc.
- **Danh sách và Favorites:** bộ lọc gọn một hàng trên desktop; mỗi bài có tiêu đề rõ, tóm tắt, một dòng meta.
- **Bài viết:** cột đọc khoảng 68 ký tự, khối đầu bài rõ thứ bậc, mục lục đánh dấu bằng vạch, code block và bảng theo token mới.
- **Command palette, Settings:** đồng bộ khoảng cách, nhóm và nút.
- **Admin, editor:** danh sách và form chung một kiểu hàng, nhãn và khoảng cách; thanh action của editor tách rõ khỏi nội dung.

## Kiểm tra

`lint`, `typecheck`, `test`, `build` đều qua. Xem thật trên trình duyệt ở 360px và 1280px, sáng và tối, **gồm cả admin và editor** (đăng nhập bằng session test trên D1 local).

## Non-goals

Developer Tools, tính năng mới, đổi menu, ảnh hoặc minh hoạ mua ngoài.

## Phần tôi tự quyết (sửa nếu không đúng)

- Cobalt ở theme tối là #7C9CFF thay vì chữ sáng như bộ gốc của skill, để link vẫn nhận ra được.
- `/about` giữ cả theme tối, dù skill thường chỉ làm một tông.
- Chivo thay font hệ thống, tải thêm khoảng 60 KB cho chữ Latin.
- Làm trên branch `feat/ui-identity`, chưa merge.
