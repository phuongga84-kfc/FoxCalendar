# Đề xuất triển khai, đang chờ phê duyệt
Dự kiến thêm đúng hai virtual host calendar.foxlabs.id.vn và calendarapi.foxlabs.id.vn, tiến trình foxcalendar-api riêng, database và user MongoDB riêng. Không ghi đè site khác. Đây là mẫu, chưa áp dụng vào máy chủ.

## Trước khi thay đổi
- Xác nhận Ubuntu có Node tương thích, Mongo replica set, quyền chạy tiến trình dài hạn và WebSocket. Hosting chỉ PHP/MySQL không đáp ứng. Kiểm tra DNS A/AAAA, CAA, chứng chỉ, `ss -lntp`, `pm2 ls`, `nginx -T` tại máy chủ, không công khai đầu ra nhạy cảm. 4311 là đề xuất, phải đổi nhất quán nếu bận.
- Sao lưu cấu hình và dữ liệu. Thử phục hồi database vào môi trường riêng. Đánh dấu release hiện tại, lưu checksum lockfile. Không tiếp tục khi còn lỗi nghiêm trọng.
- Tạo /srv/foxcalendar/releases/<revision> và file biến môi trường ngoài web root, quyền 600. NODE_ENV=production, ORIGIN=https://calendar.foxlabs.id.vn, VITE_API_URL=https://calendarapi.foxlabs.id.vn lúc build, PORT khớp upstream, MONGODB_URI với TLS, MONGODB_USERNAME, MONGODB_PASSWORD, MONGODB_DATABASE=foxcalendar, JWT_SECRET ngẫu nhiên riêng. Cấu hình cả ba biến VAPID nếu dùng Push. Không cho Vite truy cập secret qua VITE_.
- npm ci, npm run lint, npm test, npm run build với VITE_API_URL trống cho QA, npm run e2e trên runner có Chrome, node scripts/smoke.mjs. Build lại với VITE_API_URL production trước khi đóng gói. Chỉ phục vụ dist. Giữ build, package và dependency production cho API. Liên kết .env của API vào release. Đối chiếu index trước khi chạy.
- Sau xác nhận riêng mới được cấp SSL, đổi symlink current, chạy PM2 theo deploy/ecosystem.config.cjs, thêm file site riêng dựa trên deploy/nginx.conf. Kiểm tra tên chứng chỉ và đường dẫn thực tế. Chạy nginx -t trước reload. Không restart toàn bộ dịch vụ. Theo dõi RAM, lỗi 5xx, độ trễ và luồng change stream.
- Smoke HTTPS cả hai host, /api/health, đăng ký tài khoản thử, cookie Secure, WebSocket upgrade 101, ngắt nối, kiểm tra quyền với hai nhóm và xác nhận site cũ còn hoạt động. Kiểm tra cập nhật service worker.

## Rollback
Nếu lỗi TLS, 5xx, rò dữ liệu hoặc lệch lịch, ngắt riêng site mới, trỏ current về bản cũ, reload riêng tiến trình foxcalendar-api và phục hồi file Nginx đã sao lưu sau nginx -t. Nếu lần đầu phát hành, dừng riêng tiến trình và bỏ đúng hai host mới. Khôi phục DB chỉ khi có phê duyệt và phương án giữ các ghi mới. Kiểm tra lại site khác và thông báo phạm vi sự cố.
