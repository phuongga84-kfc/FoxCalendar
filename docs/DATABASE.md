# Mô hình MongoDB
<<<<<<< HEAD
users 1–1 user_settings, 1–n refresh_tokens, notifications, personal_events, calendar_connections. event_exceptions tham chiếu chuỗi và mốc gốc.
=======
users 1–1 user_settings, 1–n refresh_tokens, notifications, personal_events, availability_confirmations, calendar_connections. event_exceptions tham chiếu chuỗi và mốc gốc.
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
groups n–n users qua group_members duy nhất theo cặp. group_invites có TTL. group_activities liên kết polls, poll_votes và activity_participants. Mỗi RSVP tạo tối đa một sự kiện theo người và hoạt động. audit_logs chỉ ghi hành động và định danh.
## Ràng buộc
Schema thực thi ở backend/src/config/db.ts, dùng UUID chuỗi, createdAt và updatedAt tự động. Bật transactionAsyncLocalStorage và khởi tạo model trước khi nghe cổng.
| Collection | Khóa và cách truy vấn |
|---|---|
| users, user_settings | email chuẩn hóa duy nhất, user duy nhất trong cài đặt |
| personal_events | user + start, activity, reminder. Unique có điều kiện theo user + activity và user + external với giá trị chuỗi |
| event_exceptions | event + original duy nhất. Lần thay thế là sự kiện đơn |
<<<<<<< HEAD
| availability_confirmations | Dữ liệu lịch sử được giữ tại chỗ. Ứng dụng đã dừng đọc và ghi collection này. |
=======
| availability_confirmations | user + date duy nhất, updatedAt là lần xác nhận gần nhất |
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
| groups, group_members | _id nhóm, group + user duy nhất, thêm index user |
| group_invites | digest SHA-256 duy nhất, index group và expires TTL 7 ngày |
| group_activities, polls | group và activity duy nhất ở poll |
| activity_participants, poll_votes | activity + user duy nhất và index user |
| notifications | user + createdAt, key sparse duy nhất chống nhắc trùng, TTL 90 ngày |
| calendar_connections | user + provider + calendar duy nhất. Chưa lưu token thực |
| refresh_tokens | digest SHA-256 duy nhất, user, expires TTL 30 ngày |
| audit_logs | user, expires TTL 90 ngày. Không lưu nội dung yêu cầu |

Thời điểm UTC, khóa ngày theo Asia/Ho_Chi_Minh. Hết hạn kiểm tra cả khi truy vấn, không đợi TTL.

