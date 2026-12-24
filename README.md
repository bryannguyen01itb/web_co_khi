# NA METAL

Cửa hàng kim khí demo chạy bằng HTML, CSS và JavaScript thuần. Không dùng framework frontend.

## Chạy local

```bash
cd ~/Documents/affiliate
python3 -m http.server 8080
```

Mở `http://localhost:8080`. Admin ở `/admin/login.html` (`admin` / `admin123`).

## Cấu trúc

- Các file HTML ở thư mục gốc là entry point public; `admin/*.html` là entry point quản trị. Mỗi trang khai báo metadata, stylesheet và module khởi chạy.
- `assets/js/ui/shell.js` dựng header, footer, navigation và category rail dùng chung. `assets/js/app.js` xử lý nội dung và tương tác public.
- `assets/js/admin.js` dựng Admin; `assets/css/admin.css` chỉ được nạp trong Admin và không tác động public.
- `assets/css/main.css` là entry point public, import các module theo thứ tự: tokens, base, header, storefront, structure, controls, theme, commerce, refinements.
- `assets/css/modules/tokens.css`: font và biến màu dùng chung. Sửa biến tại đây để cập nhật đồng bộ.
- `assets/css/modules/header.css`, `storefront.css`, `structure.css`, `controls.css`, `commerce.css`: style theo nhóm thành phần và luồng mua hàng.
- `assets/css/responsive.css`: breakpoint public tổng quát. `assets/css/admin.css`: toàn bộ style Admin tách riêng.
- `assets/js/products.js`, `categories.js`, `banners.js`, `homepage.js`, `favorites.js`, `cart.js`, `reviews.js` và `storage.js`: module dữ liệu public.
- `data/*.json` chứa dữ liệu mẫu có thể đọc; LocalStorage là dữ liệu demo thực tế trên từng trình duyệt.

## Chức năng và giới hạn demo

- Public có sản phẩm, giá, danh mục, album ảnh, yêu thích, giỏ hàng, checkout và tra cứu đơn.
- Khách có thể gửi đánh giá không cần đăng nhập bằng tên và số điện thoại; đánh giá lưu cục bộ trong trình duyệt.
- Admin demo quản lý sản phẩm, danh mục, đơn hàng, banner, section và cài đặt cửa hàng.
- Upload ảnh được nén và lưu trong LocalStorage. Dữ liệu không đồng bộ giữa thiết bị/người dùng; LocalStorage thường giới hạn vài MB.
- Đăng nhập Admin chỉ là demo local, không có xác thực server. Google/Facebook chưa kết nối OAuth thật.
- Google Fonts và ảnh Unsplash cần Internet. Ảnh lớn hoặc nhiều ảnh có thể làm đầy LocalStorage; hãy nén ảnh và xuất JSON để sao lưu.
