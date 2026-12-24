# NA METAL

Website affiliate shopping demo viết bằng HTML5, CSS3 và JavaScript ES modules thuần. Không dùng framework.

## Chạy local

```bash
cd ~/Documents/affiliate
python3 -m http.server 8080
```

Mở http://localhost:8080. Trình duyệt cần chạy qua HTTP để nạp JavaScript modules. Admin: http://localhost:8080/admin/login.html — `admin` / `admin123`.

## Chức năng

- Public: cửa hàng kim khí có giá, album ảnh, yêu thích, giỏ hàng, form thông tin đặt hàng demo và trang chi tiết sản phẩm.
- Admin demo: dashboard, CRUD sản phẩm (thêm/sửa/xóa/nhân bản/ẩn/xuất bản), danh mục, đơn hàng và trạng thái, banner, section trang chủ, bộ sưu tập, thống kê, cài đặt cửa hàng.
- Import/export JSON ở Cài đặt. Ảnh upload được thu nhỏ giới hạn 900 KB và lưu dạng data URL trong LocalStorage.
- Dữ liệu mẫu khởi tạo lần đầu qua `assets/js/storage.js`; LocalStorage giữ dữ liệu qua refresh.

## Giới hạn demo

- Đăng nhập chỉ lưu trạng thái trong sessionStorage, không có bảo mật server.
- Dữ liệu và ảnh chỉ có trong trình duyệt hiện tại. LocalStorage thường giới hạn vài MB; ảnh lớn hoặc nhiều ảnh sẽ đầy bộ nhớ. Hãy nén ảnh và dùng JSON export để sao lưu.
- Ảnh Unsplash và Google Fonts cần Internet. URL affiliate hiện là URL demo có tham số tracking minh họa; hãy thay bằng link affiliate thật.
- Trang quản lý banner nhận URL ảnh; upload ảnh thiết bị hiện hỗ trợ tại form sản phẩm.

## Cấu trúc để bảo trì

- `*.html` ở thư mục gốc là các entry point public; `admin/*.html` là entry point quản trị. Mỗi trang đặt `data-page` hoặc `data-admin` để JavaScript chọn nội dung cần dựng.
- `assets/css/main.css`: giao diện và component public. `responsive.css`: breakpoint public. `admin.css`: toàn bộ giao diện Admin, tách riêng để không lan sang public.
- `assets/js/app.js`: khung public và tương tác trang. `admin.js`: giao diện và thao tác quản trị.
- `storage.js`: seed demo, LocalStorage và helper dùng chung. Các file `products.js`, `categories.js`, `banners.js`, `homepage.js`, `favorites.js`, `analytics.js` là module truy cập theo từng loại dữ liệu.
- `data/*.json`: điểm đặt dữ liệu mẫu/sao lưu có thể đọc được; seed đang được tạo trong `storage.js` để khởi tạo LocalStorage lần đầu.

CSS đã được format theo block, mỗi rule trên nhiều dòng để dễ tìm selector và sửa responsive. Khi thêm component public, đặt style ở `main.css`; style breakpoint tương ứng ở `responsive.css`. Mọi thay đổi riêng Admin đặt trong `admin.css`.
- Checkout nhập địa chỉ thủ công theo 3 cấp: tỉnh/thành phố, phường/xã, địa chỉ cụ thể; không phụ thuộc API địa giới ngoài.

- GitHub Pages deployment test
