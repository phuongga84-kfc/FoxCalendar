# Backend PHP của FoxCalendar

PHP 8.3+, PDO MySQL, mbstring, cURL và InnoDB. Chỉ trỏ web root tới `public/`. Apache và LiteSpeed cần rewrite và chuyển tiếp Authorization. Đặt mã nguồn, thông tin MySQL, cron và bản sao lưu bên ngoài web root.

## Laragon

1. Tạo database MySQL riêng với utf8mb4. Nhập `schema.sql` một lần vào database trống.
2. Đặt biến môi trường `FOX_DSN` (dạng `mysql:host=127.0.0.1;dbname=foxcalendar;charset=utf8mb4`), `FOX_USER`, `FOX_PASSWORD`. Hoặc tạo `backend-php/config.php` không theo dõi trong Git, trả về mảng PHP có khóa `dsn`, `user`, `password`. Biến môi trường DSN được ưu tiên.
3. Chạy `composer install --no-dev` trong backend-php và `php init-push.php` một lần. Bảo vệ và sao lưu riêng push-config.php. Đừng tạo lại khóa khi cập nhật mã. Từ thư mục dự án, đặt `FOX_ORIGIN=http://localhost:5173` cho PHP. Chạy `php -S 127.0.0.1:4311 -t backend-php/public backend-php/public/index.php`. Không chạy máy chủ Node trên cùng cổng.
4. Chạy Vite với `VITE_SYNC_MODE=sse`, `VITE_API_URL` trống và `PORT=4311` để dùng proxy. Với bản phát hành dùng `NODE_ENV=production`, `VITE_SYNC_MODE=sse` và `VITE_API_URL=https://calendarapi.foxlabs.id.vn`. Origin được phép mặc định là `https://calendar.foxlabs.id.vn`.
5. Lên lịch chạy `php backend-php/cron.php` mỗi phút để tạo thông báo trong ứng dụng và dọn dữ liệu hết hạn. Thùng rác mặc định 30 ngày. Cấu hình `EVENT_TRASH_DAYS` từ 1 đến 3650.

## Kiểm thử

Chạy từ gốc dự án trong PowerShell 7 với Laragon ở ổ C. Cần npm dependencies của dự án. Chạy `pwsh -File backend-php/tests/local.ps1`. Script sử dụng MySQL tạm trên 33978 và API trên 4324, tạo replica set MongoDB tạm để thử nhập, rồi dừng các tiến trình thử nghiệm. Đặt `FOX_BROWSER=1` để build và chạy thêm Playwright trên cổng 5186. Có thể đặt `FOX_BROWSER_CHANNEL=chromium` khi dùng Chromium của Playwright.

## Nhập bản sao cục bộ nếu cần

Bỏ qua bước này với cài đặt mới. Chỉ dùng bản sao đã khôi phục trên replica set loopback. Đặt `FOX_LOCAL_SOURCE` theo dạng `mongodb://127.0.0.1:<port>/foxcalendar?replicaSet=<name>` và `PHP_EXE` nếu PHP chưa ở PATH. Chạy `node backend-php/migrate.mjs` sau khi tạo schema và trước khi phục vụ bất kỳ request nào. Script đọc snapshot vào bộ nhớ, chuyển qua stdin cho PHP. Database đích phải trống. Giao dịch ghi sẽ rollback nếu có lỗi. Không chuyển phiên đăng nhập hoặc đăng ký push. So sánh số bản ghi và kiểm tra ngoại lệ, nhóm, quyền chia sẻ trước khi mở truy cập.

## Vận hành

Bảng fox_records lưu mỗi thực thể dưới dạng JSON với khóa loại, ID, chủ sở hữu và chỉ mục tra cứu. Thành viên nằm trong bản ghi nhóm. Phiếu và RSVP nằm trong bản ghi hoạt động. Khóa fox_lock tuần tự hóa giao dịch ghi để tránh cập nhật chồng nhau. Cần đo tải trước khi mở rộng. Phiên dùng bearer ngẫu nhiên và cookie xoay. Phiên Node cũ không dùng lại được.

Tab đang hiển thị mở GET /api/stream với bearer trong header. PHP đọc phiên bản riêng của tài khoản mỗi 400 ms, xác thực lại rồi trả một sự kiện SSE khi thay đổi hoặc sau 15 giây. Kết nối mở lại sau mỗi sự kiện để tương thích proxy. Mỗi tab hoạt động chiếm một worker PHP trong lúc chờ. Dùng VITE_SYNC_MODE=poll khi cần quay về cách đồng bộ cũ.

Web Push gắn với phiên đăng nhập. Cron gửi thông báo chung qua Minishlink, gộp theo thiết bị, thử lại tối đa 5 lần và xóa đăng ký hết hạn. Sau đăng xuất, người dùng cần bật lại trên phiên mới. Kiểm tra giao hàng thực tế cần quyền thông báo trên thiết bị hỗ trợ Push API.

Chỉ chạy snapshot.mjs khi có quyền đọc nguồn cụ thể. Tệp mã hóa trong .data không chứa phiên đăng nhập. Khóa ngẫu nhiên 32 byte dạng base64 được cấp qua stdin và phải được bảo vệ riêng. Trình nhập CLI hỗ trợ --encrypted và --merge. Chế độ merge chỉ thêm bản ghi, từ chối ID hoặc email trùng và rollback toàn bộ giao dịch khi có lỗi. Sao lưu đích trước khi nhập. Không chạy kiểm thử trên nguồn thật.

Sao lưu frontend trước khi đổi, tải tài nguyên có tên băm trước, thay index.html cuối cùng. Kiểm tra HTTPS, CORS, cookie, đăng nhập, thao tác lịch và đồng bộ. Khi cần rollback, phục hồi frontend đã sao lưu và giữ nguyên database mới để đối soát.
