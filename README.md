# NA METAL

Website bán hàng kim khí gồm giao diện khách hàng và trang quản trị. Dự án dùng HTML, CSS và JavaScript thuần, không cần bước build hay cài package frontend.

## Chạy thử

Cần Python 3 để chạy web server tĩnh. Từ thư mục dự án:

```bash
python3 -m http.server 8080
```

Mở `http://localhost:8080`. Trang quản trị ở `http://localhost:8080/admin/login.html`.

Admin đăng nhập bằng tài khoản Firebase Authentication được cấp quyền trong dự án. Không có mật khẩu mặc định trong mã nguồn. Nếu quên mật khẩu, dùng **Quên mật khẩu?** tại trang đăng nhập để nhận email đặt lại.

## Chức năng

- Khách xem sản phẩm, tìm kiếm, lọc theo danh mục, xem Flash Sale và đánh giá sản phẩm.
- Khách thêm sản phẩm yêu thích, quản lý giỏ hàng, tạo đơn và tra cứu đơn hàng.
- Admin quản lý sản phẩm, danh mục, thương hiệu, khuyến mãi và đơn hàng.
- Admin chỉnh các nhóm hiển thị trang chủ, tải ảnh banner lên Cloudinary, sửa tiêu đề và phụ đề.
- Admin xem báo cáo và chỉnh thông tin liên hệ, chủ đề cửa hàng.
- Danh mục, sản phẩm, đơn hàng, banner và cấu hình cửa hàng lưu trên Firebase. Giỏ hàng và yêu thích lưu trong trình duyệt hiện tại, không tự đồng bộ giữa thiết bị.

## Dịch vụ cần có khi triển khai

Website production cần một static web host chạy HTTPS, Firebase Authentication, Cloud Firestore và Cloudinary. Cloudflare Worker dùng để dọn ảnh Cloudinary cũ; nếu Worker chưa sẵn sàng, yêu cầu xóa ảnh được giữ trong hàng chờ của trình duyệt admin và thử lại khi admin mở trang.

### Trước khi bàn giao cho khách

1. **Firebase Authentication:** bật đăng nhập email/mật khẩu và tạo tài khoản admin cho chủ cửa hàng. Nếu dùng Firebase project khác, thay `firebaseConfig` trong `assets/js/firebase.js` và project mặc định trong `.firebaserc`. Email admin hiện được khai báo trong `assets/js/firebase.js`, `firestore.rules` và `cloudflare/worker.js`; đổi đồng nhất cả ba nơi nếu chuyển sang tài khoản khác.
2. **Firestore:** publish nội dung `firestore.rules` trong Firebase Console. Thêm domain website vào danh sách Authorized domains của Firebase Authentication.
3. **Cloudinary:** tạo unsigned upload preset tên `kimkhi_products`. Cấu hình asset folder là `products`; preset name và cloud name nằm trong `assets/js/firebase.js`. Cấu hình này là công khai, không đặt API secret ở frontend.
4. **Cloudflare Worker:** nếu cần tự động dọn ảnh cũ, làm theo [`cloudflare/README.md`](cloudflare/README.md), nhập secrets trong Cloudflare và khai báo đúng origin production.
5. **Static hosting:** tải các file HTML, CSS, JavaScript, ảnh và font lên host hỗ trợ HTTPS. Không cần chạy backend riêng cho storefront.
6. **Dữ liệu ban đầu:** đăng nhập admin để thêm sản phẩm, banner và thông tin shop vào Firebase. Website không tự chép dữ liệu từ trình duyệt cũ lên Firestore.
7. **Google Search:** sau khi deploy, thêm domain `nakimkhi.vip` vào Google Search Console, xác minh bằng bản ghi DNS TXT do Google cung cấp và gửi sitemap `https://nakimkhi.vip/sitemap.xml`. Google cần thời gian để thu thập dữ liệu và không đảm bảo thứ hạng tìm kiếm.

## Cấu trúc chính

- Các HTML ở thư mục gốc là trang khách; `admin/*.html` là các trang quản trị.
- `assets/js/app.js` và `assets/js/ui/shell.js` dựng storefront; `assets/js/admin.js` dựng admin.
- `assets/js/components/` chứa các control UI light-DOM dùng chung; entrypoint và CSS được tách riêng cho storefront/admin.
- `assets/js/firebase.js` kết nối Firebase và Cloudinary; `firestore.rules` chứa quyền Firestore.
- `assets/css/main.css` và `assets/css/design-system.css` là CSS storefront; `assets/css/admin.css` và `assets/css/admin-design-system.css` dành riêng cho admin. Component styles nằm trong `assets/css/components/`.
- `cloudflare/worker.js` xác thực admin và gọi Cloudinary Admin API để xóa ảnh.

## Quy trình quản lý dữ liệu

- Thêm hoặc sửa sản phẩm: dữ liệu được ghi trực tiếp vào collection `products` của Firestore.
- Xóa sản phẩm: hệ thống xoá tài liệu Firestore trước, sau đó dọn các ảnh Cloudinary không còn được sản phẩm nào khác sử dụng.
- Nếu xoá Firestore thất bại, sản phẩm giữ nguyên trong giao diện và ảnh không bị dọn.
- Nếu xoá Cloudinary thất bại sau khi Firestore đã xoá thành công, public ID ảnh được giữ trong hàng chờ local của trình duyệt admin để thử lại khi admin mở lại trang.
- Khách công khai chỉ nhận các sản phẩm có `status == "published"`; sản phẩm có trạng thái `draft` không hiển thị ngoài trang quản trị.

## Kiểm tra trước khi đóng gói

1. Chạy `python3 -m http.server 8080` và mở thử trang khách cùng trang quản trị.
2. Đăng nhập bằng tài khoản admin; kiểm tra thêm, sửa, ẩn/hiện và xoá sản phẩm.
3. Sau khi xoá sản phẩm, tải lại trang và xác nhận sản phẩm không xuất hiện trở lại.
4. Kiểm tra ảnh đã xoá trên Cloudinary và ảnh còn được sản phẩm khác dùng không bị dọn nhầm.
5. Mở Console trình duyệt để kiểm tra lỗi `permission-denied`, liên kết tài nguyên hoặc Firebase/Worker.
6. Xác nhận email admin giống nhau trong `assets/js/firebase.js`, `firestore.rules` và `cloudflare/worker.js`.

Tài liệu cấu hình Firebase và Cloudinary chi tiết ở [`README-FIREBASE.md`](README-FIREBASE.md).

## Phạm vi hiện tại

- Nút xuất Excel trong đơn hàng hiện thông báo tính năng đang phát triển; chưa tạo file.
- Nút đăng nhập Google/Facebook ở trang tài khoản chưa kết nối OAuth.
- Website ghi nhận đơn hàng; thanh toán trực tuyến chưa được tích hợp.
- Mã Firebase web config, admin email allowlist và tên upload preset nằm phía trình duyệt. Cloudinary API secret chỉ được lưu trong Cloudflare Worker.
