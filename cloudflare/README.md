# Cloudinary cleanup Worker

Worker xóa ảnh Cloudinary cũ sau khi admin thay ảnh sản phẩm hoặc banner, và ảnh của sản phẩm bị xóa. Worker xác thực Firebase ID token của admin rồi gọi Cloudinary Admin API. Cloudinary API secret chỉ nằm trong Cloudflare; không cần Firebase Cloud Functions hoặc Firebase Blaze.

## Deploy

1. Cài Wrangler nếu máy chưa có:

   ```sh
   npm install -g wrangler
   ```

2. Từ thư mục gốc dự án, đăng nhập Cloudflare và deploy:

   ```sh
   wrangler login
   wrangler deploy --config cloudflare/wrangler.toml
   ```

3. Lưu Cloudinary credentials thành Worker secrets. Nhập API key, API secret trong Cloudinary **API Keys** và cloud name tương ứng:

   ```sh
   wrangler secret put CLOUDINARY_API_KEY --config cloudflare/wrangler.toml
   wrangler secret put CLOUDINARY_API_SECRET --config cloudflare/wrangler.toml
   wrangler secret put CLOUDINARY_CLOUD_NAME --config cloudflare/wrangler.toml
   ```

4. Đặt `ALLOWED_ORIGINS` thành các origin chính xác của storefront/admin, không có slash cuối. Ví dụ: `http://127.0.0.1:5500,http://localhost:5500,https://shop.example.com`. Đặt biến trong Cloudflare Worker Settings → Variables and Secrets hoặc cập nhật `[vars]` trong `wrangler.toml` rồi deploy lại.
5. Sao chép Worker URL và đặt `CLOUDINARY_CLEANUP_ENDPOINT` trong `assets/js/firebase.js` thành `https://<worker-subdomain>.workers.dev/api/cloudinary-cleanup`.
6. Publish lại storefront/admin. Hàng chờ dọn ảnh cũ sẽ thử lại khi admin mở trang.

Upload preset unsigned `kimkhi_products` phải trỏ tới asset folder `products`. Banner và sản phẩm hiện dùng preset này; thao tác xóa toàn bộ asset trong folder sẽ ảnh hưởng mọi ảnh được tải lên bằng preset đó.

## Ghi chú

- Chỉ admin có email được allowlist trong `worker.js` mới gọi được endpoint.
- Worker nhận tối đa 100 public ID mỗi request; dọn folder xử lý theo từng trang Cloudinary.
- Nếu đổi email admin, cập nhật allowlist trong Worker và Firebase/Firestore rules.
