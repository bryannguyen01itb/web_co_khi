# Kết nối Firebase và Cloudinary

Đã thêm Firebase Auth, Firestore và upload ảnh sản phẩm lên Cloudinary vào giao diện hiện tại.

## Bật quyền Firestore

Trong Firebase Console → Firestore Database → Rules, thay nội dung bằng `firestore.rules` ở thư mục dự án rồi nhấn **Publish**. Quy tắc này cho khách đọc sản phẩm đã xuất bản và thông tin shop; chỉ tài khoản `navu9971@gmail.com` được sửa catalog và xem/quản lý đơn hàng.

## Admin và dữ liệu ban đầu

1. Firebase Console → Authentication → Users: tạo hoặc xác nhận tài khoản `navu9971@gmail.com`.
2. Mở trang admin, đăng nhập bằng chính tài khoản đó. Catalog và cấu hình được đọc từ Firestore; website không tự tạo dữ liệu mẫu và không chép dữ liệu local cũ lên cloud.
3. Khi lưu sản phẩm mới, ảnh tải trực tiếp bằng preset unsigned `kimkhi_products`; Firestore chỉ nhận URL ảnh.

Khi lần đầu mở website sau bản cập nhật, các key dữ liệu cũ `shopora_store_v2:*` trong localStorage sẽ bị xóa. Riêng giỏ hàng và yêu thích bắt đầu lưu local lại để giữ tính năng hiện tại.

Dữ liệu catalog đọc từ Firestore được cache trong IndexedDB tối đa 5 phút. Các trang điều hướng lại trong thời gian này dùng cache và bỏ các lượt đọc Firestore lặp lại; thay đổi do admin lưu trên cùng trình duyệt cập nhật cache ngay. Orders cũng được cache tối đa 5 phút trong hồ sơ admin và xóa cache đó khi đăng xuất. Service worker cache tối đa 300 ảnh Cloudinary gần truy cập để lần xem sau giảm tải lại ảnh.

Trong Admin → Thông tin shop có nút **Xóa dữ liệu cửa hàng**. Nút này xóa các collection Firestore mà shop đang dùng (`products`, `siteData`, `productReviews`, `orders`) và toàn bộ ảnh trong asset folder Cloudinary `products`. Tài khoản Firebase Auth admin được giữ để đăng nhập lại.

## Sửa/xóa ảnh Cloudinary

Việc xóa ảnh cũ và ảnh của sản phẩm bị xóa được thực hiện qua Cloudflare Worker trong `cloudflare/`. Worker kiểm tra Firebase ID token của admin rồi gọi Cloudinary Admin API; API secret chỉ nằm trong Cloudflare. Cách này không cần Firebase Cloud Functions hoặc Firebase Blaze. Nếu Worker chưa được deploy/cấu hình, ảnh cần xóa được giữ trong hàng chờ local của admin.

Làm theo [cloudflare/README.md](cloudflare/README.md) để deploy Worker, đặt secrets và điền endpoint vào `CLOUDINARY_CLEANUP_ENDPOINT` trong `assets/js/firebase.js`. Preset unsigned `kimkhi_products` cần giữ asset folder là `products` để nút xóa toàn bộ ảnh sản phẩm biết đúng thư mục.

Firebase web config và preset name nằm trong mã trình duyệt, đây là cấu hình công khai. Không thêm Cloudinary API secret vào website.
