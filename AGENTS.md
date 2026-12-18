# FoxCalendar
- Làm việc trong FoxCalendar. Không in token, ghi dữ liệu lịch vào log hay commit .env và .data.
<<<<<<< HEAD
- Đọc docs/PRD.md, docs/ARCHITECTURE.md và docs/TEST_PLAN.md. Giữ packages/availability-engine/index.ts độc lập khỏi React và MongoDB. Mọi khoảng đều nửa mở. Lịch trống có chia sẻ là rảnh. Loại dữ liệu ẩn hoặc lỗi khỏi phép tính rảnh.
=======
- Đọc docs/PRD.md, docs/ARCHITECTURE.md và docs/TEST_PLAN.md. Giữ packages/availability-engine/index.ts độc lập khỏi React và MongoDB. Mọi khoảng đều nửa mở. Không suy ra rảnh từ lịch trống chưa xác nhận.
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
- Kiểm tra thành viên và phạm vi từng sự kiện trước khi gửi kết quả, kể cả với admin. Dùng phòng socket theo định danh đã xác thực.
- Bổ sung ca hồi quy và chạy npm test, npm run build, npm run e2e trước khi phát hành. Dùng replica set tạm cho test. Không dùng MongoDB production.
- Không đổi Nginx, PM2, DNS hoặc triển khai nếu chưa báo cáo và được xác nhận.
