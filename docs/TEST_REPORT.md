<<<<<<< HEAD
# Lịch ngày, tuần và thời tiết

[Hướng dẫn, danh sách file, điều khoản API và ảnh trước/sau](WEATHER.md)

| Hạng mục | Kết quả thực chạy |
|---|---|
| Lint và Vitest | Lint đạt. 36/36 bài ở 4 file sau khi chuyển thư mục tạm sang ổ D vì ENOSPC. Gồm cache, timeout, dữ liệu thiếu, múi giờ, bận/rảnh và phân quyền. |
| Open-Meteo | Truy vấn thật cho Hà Nội trả hai kết quả địa danh. Đã nhận 24 mốc giờ trong ngày, dữ liệu cả tuần và lịch sử cách 90 ngày. Lỗi mạng và phản hồi chậm được mô phỏng trong test. |
| Playwright | 15/15 bài trong khoảng 1,9 phút. Bộ kiểm thử bao phủ 320, 360, 375, 390, 430, 768, 1024, 1440, 1920 px. Kiểm tra lịch ngày/tuần, sự kiện chồng giờ, cả ngày, kéo, sao chép, đổi khung giờ, từ chối vị trí, đổi địa danh và ngày nhanh, °F, giao diện tối, giảm chuyển động, đăng nhập, CORS và realtime. |
| npm run seed:demo:ui | Backend cục bộ nối Atlas. 10/10 tài khoản demo đăng nhập đúng nhóm và vai trò, chặn truy cập chéo với 403. Đã kiểm tra heatmap, ba trạng thái và tạo, sửa, xóa sự kiện của foxdemo03 khi foxdemo01 theo dõi. Không ghi nhận lỗi. Chạy trước các chỉnh sửa cuối về nhãn và giao diện. |
| Chrome DevTools | Lighthouse Accessibility 100/100 trên màn hình Tuần desktop sau khi sửa nhãn. Kiểm tra Tab và mốc 09:00. Điểm chỉ áp dụng cho lần đo này. |
| npm run build | TypeScript, Vite và backend thành công với VITE_API_URL=https://calendarapi.foxlabs.id.vn. Gói JS chính 496,60 kB, gzip 159,22 kB. Chưa triển khai. Cổng 4323, 5185 và 5199 đã đóng. |

Đã sửa mốc giờ bị tiêu đề cố định che, bảng tùy chọn đóng sớm khi có phản hồi nhanh và nhãn đọc màn hình không khớp chữ hiện trên nút. Chưa đo FPS hoặc thử cấp GPS thật trên điện thoại. Dữ liệu thời tiết chỉ có trong phạm vi nhà cung cấp hỗ trợ. Tùy chọn thời tiết lưu theo tài khoản trên từng trình duyệt.

Dùng Context7 MCP, Playwright MCP, Chrome DevTools MCP, skill chrome-devtools-mcp:a11y-debugging, Playwright CLI, npm, Git và kết nối Mongoose của ứng dụng.

# Lịch nhóm và dữ liệu demo · 18/12/2026

- Atlas foxcalendar, bộ FoxCalendar Demo v1. Dry-run phát hiện 0 bản ghi demo. Đã lưu danh sách ID dự kiến và số lượng ban đầu, sau đó thêm bằng transaction. Kết quả đọc lại sau kiểm thử gồm 10 user, 10 settings, 2 nhóm, 10 thành viên và 318 sự kiện. Collection xác nhận cũ được giữ lại. Đợt ghi chỉ thêm dữ liệu mới, không có bản sao lưu toàn cluster.
- Fox Friends gồm foxdemo01–05, Fox Study gồm foxdemo06–10. Trong mỗi nhóm, theo thứ tự username có 30, 31, 32, 33 và 33 sự kiện. Số lượng tính theo bản ghi gốc. Từ 11/12/2026 đến 17/01/2027 theo giờ Việt Nam. Kiểm tra giao giờ 08:00–22:00, tối thiểu 60 phút, ngày 18–24/12 cho kết quả 5, 1, 2, 3, 4, 0, 5 người ở cả hai nhóm.
- Chrome qua Playwright với API cục bộ nối Atlas. Đăng nhập 10/10 bằng email, kiểm tra hồ sơ, vai trò, nhóm, 403 khi xem chéo nhóm, tiêu đề, thống kê, heatmap và gợi ý. Không ghi nhận lỗi trang, console hoặc phản hồi HTTP bất thường. Hai context độc lập kiểm tra thao tác API tạo, sửa, xóa của foxdemo03 và giao diện foxdemo01. Ô tự cập nhật từ rảnh sang một phần, bận rồi rảnh. Chi tiết riêng tư bị ẩn.
- Lượt đầu phát hiện lỗi ghép tiền tố thứ trong Chrome. Đã chuyển sang tính thứ ISO theo giờ Việt Nam, kiểm tra đủ bảy ngày từ trình duyệt đặt múi giờ New York. Playwright hồi quy đạt 12/12 trên MongoDB tạm, gồm chín kích thước 320–1920 px. Vitest đạt 30/30. ESLint và build production đạt. Chưa đo FPS.
- Chạy seed hai lần rồi reset trên replica set tạm giữ được tài khoản ngoài bộ demo. Atlas chỉ chạy tạo và xác minh. Công cụ gồm Mongoose, Context7 MCP, Chrome DevTools MCP, Playwright MCP và Playwright CLI. Chưa triển khai bản cập nhật.

=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
# Khôi phục phiên đăng nhập · 18/12/2026

- Chrome với MongoDB tạm, qua Vite preview. Playwright đạt 12/12 trong 1,9 phút. Đã kiểm tra đăng nhập bằng mật khẩu và đối chiếu email sau tải lại, mất dấu phiên trong localStorage, đăng xuất, một lần API trả 503 và hai thẻ cùng tải trang.
- Vitest đạt 31/31. API từ chối refresh token cũ sau khi xoay và vẫn chấp nhận access token còn hạn của cùng phiên.
- ESLint, build Vite và biên dịch backend đạt. Proxy Vite ghi nhận ECONNRESET trên WebSocket trong lượt kiểm thử giao diện. Ca đồng bộ lại hai tài khoản đạt.
- Chưa kiểm thử trên tên miền production.

# Nghiệm thu nâng cấp UI và MongoDB · 17/12/2026

Kết quả mới nhất ở phần này. Phần bên dưới lưu kết quả phiên bản trước khi tách thư mục.

| Phạm vi | Kết quả |
|---|---|
| npm run db:check | Ping thành công, khớp database foxcalendar, replica set hoặc router. API local dùng cấu hình mới. Không di chuyển dữ liệu từ .data/dev |
| npm run lint, npm run build | ESLint, TypeScript, Vite và biên dịch backend đều qua. Index JS 494,37 KB, gzip 158,30 KB. Nhóm được tách riêng 134,80 KB |
| npm test | 31/31 qua trong 3 file, 11,85 giây. Bao gồm hai ca cấu hình xác thực MongoDB |
| npm run e2e -- --workers=2 | 10/10 qua trong 1,8 phút. Chín chiều rộng 320, 360, 375, 390, 430, 768, 1024, 1440, 1920 và một ca đồng bộ hai tài khoản |
| Smoke API | Node đã biên dịch, cookie bảo mật và socket đã qua với DB tạm. Local /api/health trả ok |
| Chrome DevTools MCP | Lượt trace cuối trên preview local, không giới hạn mạng, CPU 1×. LCP 667 ms, CLS 0,01. Event Timing trong Chrome qua Playwright có giá trị lớn nhất 136 ms trên bảy thao tác thử. Chưa có INP thực địa hoặc xác nhận 60 FPS |
| Lighthouse mobile | Accessibility 100, Best Practices 100, SEO 83, Agentic Browsing 50. Còn cảnh báo liên kết không crawl được, robots.txt, llms.txt và ARD manifest |
| axe WCAG A/AA | Không báo lỗi trên lịch khách sáng 1440 px và tối theo hệ thống 390 px. Chưa kiểm định WCAG toàn ứng dụng |

## Kiểm tra giao diện
1. Xem [desktop trước](audit/before-1440.png) và [sau](audit/after-1440.png). Đã thống nhất Inter, màu, chuyển động tab, trạng thái ngày, tiêu đề và lịch sắp tới. JS chính tăng so với phiên bản cũ, chưa có benchmark cùng điều kiện để kết luận nhanh hơn.
2. [Mobile trước](audit/before-375.png) và [sau](audit/after-375.png), [320 px](audit/after-320.png), [tối 390 px](audit/dark-390.png). Tên lễ bị cắt đã chuyển thành dấu chấm trên lưới hẹp, tên đầy đủ xuất hiện khi chọn ngày. Phát hiện hàng cuối bị che dù trang không tràn ngang, đã sửa kích thước và thêm kiểm tra cuộn nội bộ. Có thao tác vuốt, nút nổi, bottom sheet và giảm chuyển động. Đã kiểm tra Escape và reduced motion ở 390 px.
3. [Bảng nhóm trên desktop](audit/group-1440.png) và [mobile](audit/group-375.png) dùng dữ liệu tự tạo trên DB test. Kiểm tra thay đổi thời lượng, qua đêm, cột cố định, heatmap, bảng chi tiết và hoạt động chỉnh sửa. Virtualization bật từ 51 hàng, chưa thử tải giao diện với hàng trăm người.
4. Khi mất mạng, Socket.IO từng giữ nhãn đã đồng bộ quá 12 giây. Đã xử lý offline/online, kiểm tra hai tài khoản thêm và xóa, trở lại sau mất mạng, giữ cuộn và hộp thoại, không lộ tên sự kiện. Thử phản hồi 409 và xác nhận rollback, giữ nội dung form. Chỉ cập nhật lạc quan với sự kiện đơn. Server vẫn trả snapshot trong khoảng tìm kiếm. Giao diện giữ dữ liệu cũ lúc chờ, gộp tín hiệu trong 120 ms và chuyển màu ô thay đổi.
5. Đã dùng Product Design audit, MagicPath kiểm tra dự án đang mở, Figma xác minh kết nối, Context7 đọc Motion và Mongoose, Playwright MCP điều hướng và đo layout, Chrome DevTools MCP trace và Lighthouse, Playwright CLI chạy kịch bản. Không có thiết kế FoxCalendar được chỉ định trên Figma hay dự án đang mở phù hợp ở MagicPath. Không thay đổi dự án thiết kế từ xa. Không có GitHub MCP trong phiên.
6. Không chạy thử ghi trên database người dùng. Các bài test tự động dùng MongoDB tạm. Chưa thử mọi nút trên phần cứng thật, Push, trình đọc màn hình, mạng production, hạ tầng hoặc SSL. Không triển khai production.

---
## Lịch sử kiểm thử FoxCalendar · 17/12/2026
Trạng thái bản 0.1.0 chạy local. Chưa nghiệm thu production. Không sử dụng dữ liệu người dùng thật.

## Bằng chứng đã chạy
| Lệnh hoặc công cụ | Kết quả |
|---|---|
| npm test | 29/29 qua, 2 file, 12,45 giây lần hồi quy. Trong đó 21 ca thời gian và âm lịch, 8 ca tích hợp |
| npm run build | Qua kiểm tra TypeScript, Vite và biên dịch API NodeNext. Vite 9,98 giây, JS index 426,82 KB, gzip 134,56 KB. Có cảnh báo chú thích Rollup trong Zod |
| npm run e2e | 3/3 qua trên Chrome với Vite preview và API dùng DB tạm, 33,5 giây. Desktop 1440×900, tablet 768×1024, mobile 375×812. Múi giờ trình duyệt America/New_York |
| axe-core qua Playwright | Không có violation trong lượt WCAG 2 A/AA trên lịch tháng khách, desktop sáng. Không phải chứng nhận toàn ứng dụng |
| node scripts/smoke.mjs | Khởi động API đã build với NODE_ENV production trên loopback, đăng ký, kiểm tra cookie HttpOnly/Secure/SameSite Strict và kết nối Socket.IO thành công. Không đo TLS |
| npx tsx scripts/benchmark.ts | 100 người × 12 khoảng, 40 lượt, p95 phần tìm thời gian 16,64 ms trên máy phát triển |
| npm audit --omit=dev | 0 lỗ hổng được registry báo tại thời điểm chạy. Chưa đánh giá xâm nhập độc lập |
| node --check | Đã kiểm tra cú pháp PM2 config và service worker. Chưa chạy PM2 trên Ubuntu |
| Chrome DevTools MCP | Chụp lịch tháng, kiểm tra console khách không lỗi, 46 tài nguyên không có HTTP >=400. loadEventEnd khoảng 430 ms của một lần tải dev, không đại diện production |
| Local | Sau khi khởi động lại, http://localhost:5173 trả 200, /api/health trả ok. Git check-ignore xác nhận loại .env, .data, node_modules, dist và build |

## Đã thực hiện
- Lịch khách, tháng/tuần/ngày/năm, ngày lễ và âm lịch Việt Nam, lịch cá nhân, tìm trong khoảng, lặp và ngoại lệ, đệm, xác nhận, bảo mật theo nhóm và sự kiện.
- Tạo và quản lý nhóm, mã/QR/liên kết, phân vai, bảng cuộn, khung giờ, thời lượng, giao khoảng, người bắt buộc, heatmap, đề xuất, vote, chốt và RSVP. Realtime phát yêu cầu tải mới, lấy lại khi kết nối.
- Thông báo trong ứng dụng, mã nhắc và Web Push theo VAPID, giao diện tối, manifest và service worker. Nhập ICS cơ bản, cập nhật theo UID và xử lý CANCELLED đủ trường. Xuất năm hiện tại thành các lần đơn. Xuất JSON và xóa tài khoản.
- Tài liệu và mẫu cấu hình hạ tầng. Không đưa fixture test vào cơ sở dữ liệu vận hành.

## Lỗi phát hiện và xử lý
1. Lần đầu 23/26. Kiểm thử dùng access token cũ sau rotation khiến 401 và chờ socket. Sửa dữ liệu phiên. API spread trực tiếp Mongoose document làm Zod thiếu trường và RSVP trả 400. Đã chuyển qua toObject. Hồi quy qua.
2. Node ESM không nhận default export của web-push. Chuyển namespace import, kiểm tra lại tiến trình đã biên dịch.
3. Axe báo 13 vị trí tương phản thấp. Đã chỉnh màu chữ và ngày ngoài tháng. Bảng tự reset gây treo khi mở Quản lý, đã tắt autoResetPageIndex và chạy lại cả ba viewport.
4. Tệp kiểm thử ICS chứa ký tự xuống dòng sai. Sửa CRLF, tách kiểm thử khỏi dev hot reload bằng preview. Bổ sung kiểm tra tải và nhập ngay trong Chrome.
5. Khởi động lại volume Mongo có thể xung đột replSetReconfig. Dùng cấu hình replica sẵn có khi khởi động lại. Máy có sẵn binary MongoDB 8.3.16. Lần chạy local đầu gặp lỗi trước khi có dữ liệu, để nguyên volume cũ ngoài .data/dev.
6. Tách JS chính từ 978,99 KB thành các gói nhỏ. Tổng dung lượng tải ban đầu vẫn cần đo trên điện thoại mạng chậm.

## Công cụ
Đã dùng Context7 MCP cho FullCalendar, Mongoose và Socket.IO, Playwright MCP mở web local, Chrome DevTools MCP và skill chrome-devtools. Kịch bản tự động dùng Playwright CLI, Vitest, Supertest, axe, MongoDB replica set và Socket.IO client. Không thấy MongoDB/GitHub MCP, gh, Docker, PM2 hoặc Nginx trong PATH tương ứng. Dùng Git CLI và Mongoose. Có công cụ Figma và OnePanel trong danh mục, chưa kết nối tài khoản hoặc thay đổi server. Thiết kế trực tiếp trong code với Radix và component theo mẫu shadcn/ui. Không chạy CLI shadcn. Git mới, chưa commit hoặc push. Git dưới tài khoản Windows báo khác chủ sở hữu sandbox, kiểm tra qua git -c safe.directory=D:/FoxNexus/FoxCalendar, không đổi thiết lập toàn cục.

## Chưa hoàn thành hoặc cần xác minh
- Chưa triển khai OAuth Google, Outlook, Apple hoặc đồng bộ nền. ICS chỉ nhận sự kiện đơn có UID, UTC hoặc giờ Việt Nam, giới hạn 100 mục và 100 KB JSON sau chuyển đổi. Không nhập lại bản xuất do chính FoxCalendar tạo.
- Chưa thử gửi Push thật, thông báo nền dài hạn, cài PWA trên thiết bị thật, trình đọc màn hình, mọi màn hình lỗi hoặc tải lớn nhiều kết nối. Lịch nhắc dựa trên tiến trình duy nhất, không có hàng đợi bù khi server dừng. Chưa có retry bền vững cho Push. Lời mời qua địa chỉ email là thông báo nội bộ cho tài khoản đã có.
- Lịch hoạt động trong khoảng 1970–2099, bộ tính dùng UTC+7 cố định cho lặp. Ngày lễ theo thư viện và một số ngày phổ biến, không phải thông báo nghỉ bù. Phạm vi tìm nhóm tối đa 62 ngày. Thao tác đổi gốc hoặc kiểu lặp cả chuỗi có thể bỏ ngoại lệ cũ, lần đã tách là sự kiện độc lập. Nên kiểm thử thêm thay đổi chuỗi phức tạp.
- Chưa xác minh host Ubuntu, DNS, SSL, cổng máy chủ hoặc khả năng chạy Node dài hạn trên OnePanel. Chưa tạo remote GitHub, chưa triển khai và chưa có smoke test production. Xem DEPLOYMENT.md trước khi phê duyệt.
