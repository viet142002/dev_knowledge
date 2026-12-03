# Sửa UI theo đánh giá của chủ dự án

Trạng thái: chờ duyệt (2026-12-03). Làm trên `feat/ui-identity`.

## Mục đích

UI sau đợt nhận diện còn nặng viền, bộ lọc ở `/knowledge` thô, select xấu, và hai trang admin bắt cuộn xuống cuối mới tạo được mục mới.

## Phạm vi

Chỉ các màn app React. Không đụng `/about`. Không đổi API, Worker, D1, URL của bộ lọc. Không thêm dependency. CSP giữ nguyên.

## Quyết định

### 1. Không có vạch accent bên trái
Mục đang chọn ở sidebar và drawer dùng nền accent nhạt, chữ accent, đậm. `aria-current` giữ nguyên. Blockquote trong bài viết **giữ** vạch trái.

### 2. Borderless
- Bỏ viền ở khối, danh sách, thẻ, header, sidebar, đầu bài viết. Phân tách bằng nền `surface` và khoảng cách.
- Giữ viền 3:1 cho input, select, editor, nút phụ (WCAG 1.4.11). Giữ outline focus.
- Giữ viền bảng trong bài viết. Dialog dùng bóng và backdrop.

### 3. `/knowledge`: tìm và lọc
(Sửa theo đánh giá lần hai, đã duyệt 2026-12-03.)
- Trang chỉ có một hàng chip và nút "Filters" (có số đếm mọi filter đang lọc). Không còn ô tìm và nút Search trên trang.
- Hàng chip: filter đang chọn đứng trước và luôn hiện; type và tag lấp cho đủ 6 chip (2 trên mobile); còn lại gom vào nút `+N` mở popup. Từ khóa đang tìm là một chip bấm để bỏ.
- Popup: ô tìm (được focus khi mở), Type (chọn một), Tags (chọn nhiều, tối đa 10), Language, Category, Sort, "Clear filters" và "Show N articles" (đổi thành "Search" khi chữ trong ô khác từ khóa hiện tại).
- Chip và select áp dụng ngay; từ khóa áp dụng khi Enter hoặc bấm nút. Trên mobile popup trượt từ dưới lên. Esc đóng, focus về nút.
- URL, API, Worker không đổi.

### 4. Select
Giữ `<select>` gốc, một style dùng chung cho cả 9 chỗ: ô đóng có mũi tên riêng, cao bằng input. Danh sách xổ xuống dùng `appearance: base-select` sau `@supports`; trình duyệt không hỗ trợ hiện danh sách mặc định. Không đạt được thì chỉ style ô đóng.

### 5. Admin Tags và Categories
- Trang chỉ còn danh sách. Nút "New tag" / "New category" ở đầu trang.
- New và Edit mở popup. Form là component riêng, một file cho tag, một file cho category, để sau này thêm field.
- Đang lưu: nút có spinner và `aria-busy`, tên nút không đổi. Lỗi field hiện trong popup, popup không đóng.
- Thành công: đóng popup và hiện toast (`role="status"`, tự ẩn sau khoảng 4 giây) cho tạo, sửa, xoá.

## Đã cân nhắc

- Sửa API để chọn nhiều type: không làm.
- Dropdown tự dựng: tốn công về bàn phím và accessibility.
- Trang route riêng cho New/Edit: popup đủ, vì form đã tách thành component và có thể chuyển sang route sau.
- Form đặt trên danh sách: vẫn trộn hai việc trong một trang.

## Kiểm tra

`lint`, `typecheck`, `test`, `build`. Xem thật trên trình duyệt ở 360px và 1280px, sáng và tối, gồm admin; thử popup bằng bàn phím.

## Phần tôi tự quyết (sửa nếu không đúng)

- Chọn popup, không làm trang riêng.
- Tên tag dài bị cắt bằng dấu … ở hàng chip; mobile chỉ hiện icon cho nút Filters.
- Spinner áp dụng cho cả nút Save của editor.
