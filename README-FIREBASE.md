# Cấu hình Firebase và Cloudinary

Website dùng Firebase Authentication và Cloud Firestore cho tài khoản admin, catalog, đơn hàng và dữ liệu cửa hàng. Cloudinary lưu ảnh sản phẩm và banner; trình duyệt chỉ giữ URL ảnh trong Firestore.

## Firebase Authentication

1. Bật phương thức **Email/Password** trong Firebase Console → Authentication → Sign-in method.
2. Tạo tài khoản email cho chủ cửa hàng trong Authentication → Users.
3. Nếu dùng Firebase project mới, cập nhật `firebaseConfig` trong `assets/js/firebase.js` và project mặc định trong `.firebaserc`. Email admin phải khớp với `ADMIN_EMAIL` trong `assets/js/firebase.js`, `firestore.rules` và allowlist trong `cloudflare/worker.js`.
4. Thêm domain production vào Authentication → Settings → Authorized domains.
5. Người dùng có thể đặt lại mật khẩu qua liên kết **Quên mật khẩu?** ở `/admin/login.html`.

## Firestore

Trong Firebase Console → Firestore Database → Rules, publish nội dung `firestore.rules`. Rules cho phép khách đọc sản phẩm đã xuất bản và dữ liệu công khai; chỉ admin được quản lý catalog và dữ liệu đơn hàng theo các điều kiện trong file.

Website không khởi tạo catalog mẫu trên cloud và không tự chuyển dữ liệu LocalStorage cũ lên Firestore. Đăng nhập admin rồi nhập dữ liệu cửa hàng trên giao diện quản trị.

## Cloudinary upload

Trong `assets/js/firebase.js`, `CLOUDINARY_CLOUD_NAME` và `CLOUDINARY_UPLOAD_PRESET` là giá trị công khai dùng cho upload unsigned. Tạo preset `kimkhi_products` trong Cloudinary và đặt asset folder là `products`. Không đưa API secret vào website.

Admin tải ảnh sản phẩm và banner lên Cloudinary. Banner được chỉnh tại Admin → Hiển thị trang chủ; thay ảnh banner sẽ lưu URL mới vào Firestore rồi yêu cầu Worker dọn ảnh Cloudinary cũ.

## Cache và dữ liệu cục bộ

Catalog Firestore được cache trong IndexedDB tối đa 5 phút. Service worker cache ảnh Cloudinary thường dùng. Giỏ hàng và yêu thích lưu trong LocalStorage của từng trình duyệt và không đồng bộ giữa thiết bị.

## Dọn ảnh Cloudinary

Việc xóa ảnh thay thế hoặc ảnh của sản phẩm bị xóa đi qua Cloudflare Worker để API secret không rời Cloudflare. Cấu hình Worker theo [`cloudflare/README.md`](cloudflare/README.md), sau đó đặt `CLOUDINARY_CLEANUP_ENDPOINT` trong `assets/js/firebase.js` thành endpoint đã deploy. Khi Worker chưa sẵn sàng, yêu cầu xóa được giữ trong hàng chờ local admin và thử lại khi trang admin được mở.

## Thứ tự xoá sản phẩm

Khi admin xoá một hoặc nhiều sản phẩm, `deleteProductsFromFirestore()` được queue cùng các lệnh ghi Firestore và commit tài liệu xoá trong Firestore trước.

Sau khi Firestore commit thành công:

- Giao diện admin và cache local mới loại bỏ sản phẩm đã xoá.
- Danh sách public ID được tính lại để không dọn ảnh vẫn còn được sản phẩm khác sử dụng.
- Cloudflare Worker được gọi để dọn các ảnh Cloudinary dư thừa.
- Nếu Worker chưa sẵn sàng, public ID được lưu trong hàng chờ `shopora_store_v2:cloudinaryCleanupQueue` và thử lại khi admin mở trang.

Nếu Firestore từ chối commit do rules, phiên đăng nhập hết hạn hoặc mất kết nối, thao tác xoá dừng lại; hệ thống không xoá cache/ảnh và thông báo lỗi thay vì giả định dữ liệu đã xoá thành công.
