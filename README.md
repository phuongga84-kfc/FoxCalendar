# FoxCalendar
Lịch cá nhân và tìm giờ gặp nhóm của FoxLabs, tiếng Việt, Asia/Ho_Chi_Minh. Mã React và Express TypeScript dùng chung schema và bộ tính thời gian.

## Khởi động cục bộ
Máy kiểm thử dùng Node 26.12.1, npm 11.20.0 và Chrome. Chạy trong thư mục FoxCalendar.

1. `npm ci`
2. Cấu hình .env tại gốc theo .env.example. Nếu đã có .env hãy giữ nguyên thông tin hiện tại. Đặt MONGODB_URI, MONGODB_DATABASE=foxcalendar, MONGODB_USERNAME và MONGODB_PASSWORD. Khi điền hai biến xác thực, URI nên chỉ chứa cụm và tùy chọn. Không mã hóa phần trăm mật khẩu trong MONGODB_PASSWORD. Bao giá trị có dấu # bằng dấu nháy. Thiết lập ORIGIN, PORT và JWT_SECRET ngẫu nhiên ít nhất 32 ký tự. Không dùng tiền tố VITE_ cho bí mật.
3. Chạy **npm run db:check** để kiểm tra kết nối chỉ đọc. MongoDB cần replica set hoặc mongos cho giao dịch và change stream. **npm run api** chạy API kết nối DB trong .env và khởi tạo index. **npm run dev** trong terminal thứ hai mở giao diện tại http://localhost:5173. Vite proxy đến API cổng 4311.
4. Để thử nghiệm tách biệt, thay npm run api bằng npm run local. Lệnh này sử dụng MongoDB riêng trong .data/dev, không sao chép dữ liệu sang database đã cấu hình. Lần đầu có thể tải binary 8.3.16. Không chạy cả hai API cùng cổng.

## Cấu trúc
- frontend/src chứa components, features, hooks, services, stores và utils. frontend/public chứa tài nguyên công khai.
- backend/src chứa modules theo nghiệp vụ, middleware, sockets, jobs và config.
- packages/availability-engine giữ thuật toán không phụ thuộc giao diện, packages/shared-types chứa Zod và kiểu dùng chung.
- tests chia theo unit, integration, security, e2e. Test dùng replica set tạm. Chạy npm run lint trước khi build.
- docs chứa tài liệu kỹ thuật, ảnh QA và báo cáo. Giữ package.json và package-lock.json dùng chung tại gốc.

## Dùng thử
- Chọn tiêu đề tháng để đến ngày. Khách xem lịch tự do. Đăng nhập → Đăng ký để tạo tài khoản. Tìm kiếm trong khoảng đang xem, dùng chế độ Năm để mở rộng.
- Tạo sự kiện, đánh dấu Tính là bận và thiết lập đệm. Lịch cố định dùng lặp hằng ngày hoặc hằng tuần, chọn ngày kết thúc kế tiếp nếu qua đêm. Sự kiện cả ngày dùng ngày cuối bao gồm trên form.
- Lịch nhóm → Tạo nhóm → Quản lý → Tạo liên kết mời. Mở link trên trình duyệt khác hoặc quét QR bằng camera. Mỗi người xác nhận lịch sau khi nhập đủ sự kiện, kể cả ngày hôm sau nếu tìm qua đêm. Xám không góp vào số người rảnh.
- Đặt ngày, giờ, số phút và thành viên bắt buộc, bấm Tìm giờ rảnh. Chọn ô để xem khoảng. Bình chọn trong Hoạt động nhóm. Chỉ phản hồi Tham gia tạo lịch cá nhân.
- Tài khoản cho phép cấu hình thông báo, nhập và xuất ICS, tải JSON và xóa tài khoản. Cần chuyển quyền hoặc xóa các nhóm mình sở hữu trước.
- Web Push cần bộ VAPID và HTTPS, service worker chỉ đăng ký trong bản build. Chưa có OAuth Google trực tiếp.

## Kiểm tra và vận hành
`npm test` cho Vitest và Supertest. `npm run e2e` chạy sau build, dùng Chrome đã cài, cổng 5185 và 4323 riêng. `npm run build` sinh dist và build. `node scripts/smoke.mjs` thử API đã build với DB tạm. `npx tsx scripts/benchmark.ts` đo bộ tính. `npm start` chạy API đã biên dịch với cấu hình thật.
Xem trong docs/ các tệp PRD.md, ARCHITECTURE.md, DATABASE.md, API.md, TEST_PLAN.md, TEST_REPORT.md và DEPLOYMENT.md trước khi phát hành.

