# REST v1
Tiền tố /api. JSON. Bearer cho dữ liệu cá nhân, cookie HttpOnly cho xoay phiên. Lỗi 400 đầu vào, 401 phiên, 403 quyền, 404 tài nguyên, 409 xung đột.
## Tuyến và dữ liệu
Tất cả POST cần Origin trùng ORIGIN và Content-Type application/json. Ngoài health và auth cần Authorization Bearer. ID là UUID. Ngày YYYY-MM-DD, giờ HH:mm. start/end là epoch ms nguyên phút, end loại trừ. Kiểu đầu vào thực thi ở packages/shared-types/index.ts. Lỗi có trường error.
| Phương thức | Đường dẫn sau /api | Nội dung |
|---|---|---|
| GET | /health | Kiểm tra tiến trình |
| POST | /auth/register, /auth/login | email, password và name khi đăng ký. Trả token 15 phút, user và cookie refresh 30 ngày |
| POST | /auth/refresh | Gửi `{}` cùng cookie. Xoay refresh token một lần, giữ ID phiên cho các thẻ khác. Khi tải trang, gửi `{"restore":true}` để nhận `{"guest":true}` nếu không có cookie. Cookie sai hoặc hết hạn trả 401. |
| POST | /auth/logout | Gửi `{}` cùng cookie để thu hồi phiên và xóa cookie. |
| GET | /events?from=…&to=… | Các lần trong tối đa 366 ngày, gồm origin và version |
| POST | /events | Schema event, gồm start, end, title, kind, color, location, notes, before, after, allDay, busy, privacy, repeat, weekdays, count hoặc until và reminder tùy chọn |
| POST | /edit | id, version, start của lần gốc đang chọn, scope one/future/all. Bỏ data để xóa, gửi đủ event để thay thế |
<<<<<<< HEAD
=======
| POST | /confirm | date và days bằng 1 hoặc 7 |
| GET | /confirmed?date=… | Ngày đã xác nhận trong 7 ngày kể từ date |
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
| GET, POST | /groups | Danh sách của tôi hoặc tạo bằng name, description, avatar |
| POST | /join | code từ lời mời còn hạn |
| POST | /action | group, type và tham số bên dưới |
| POST | /groups/:id/search | from, to, a, b, min theo phút, threshold, required là danh sách UUID. Tối đa 62 ngày. Trả windows, rows với cells và matches |
| GET | /groups/:id/activities | Hoạt động, phương án, phiếu và phản hồi |
| GET | /inbox | 50 thông báo mới nhất và cài đặt |
| POST | /settings | disabled, muted, push tùy chọn |
| POST | /import | entries gồm uid, cancel, data sự kiện đơn. Tối đa 100 mục và JSON 100 KB |
| GET | /export | JSON cá nhân không chứa hash, token, push endpoint |
| POST | /erase | password, phải chuyển hoặc xóa nhóm sở hữu trước |

<<<<<<< HEAD
Hành động nhóm gồm share (share), edit (name, avatar, description), invite (email tùy chọn), revoke, transfer/remove (target), role (target và role), leave, delete. Hoạt động gồm propose (title, options gồm start/end), vote (activity, choices là chỉ mục từ 0, [] để thu hồi), final (activity, chosen), cancel (activity), respond (activity, response yes/no/maybe).
Socket.IO nhận auth.token lúc kết nối. Khi connect hoặc nhận sync không payload, tải lại các truy vấn hiện hành. Không gửi token qua query string.

Luồng đăng ký → sự kiện → nhóm → mời → truy vấn khoảng → đề xuất và bình chọn. Socket không nhận yêu cầu tự tham gia phòng.


Ô lịch nhóm có status free, partial hoặc busy. Nếu thiếu quyền hoặc hồ sơ, status là null, unavailable là private hoặc missing và các danh sách khoảng trống. Mỗi gợi ý có unavailable chứa ID thiếu dữ liệu trong missing. Lỗi đọc cơ sở dữ liệu trả lỗi HTTP.
=======
Hành động nhóm gồm share (share), edit (name, avatar, description), invite (email tùy chọn), revoke, nudge/transfer/remove (target), role (target và role), leave, delete. Hoạt động gồm propose (title, options gồm start/end), vote (activity, choices là chỉ mục từ 0, [] để thu hồi), final (activity, chosen), cancel (activity), respond (activity, response yes/no/maybe).
Socket.IO nhận auth.token lúc kết nối. Khi connect hoặc nhận sync không payload, tải lại các truy vấn hiện hành. Không gửi token qua query string.

Luồng đăng ký → sự kiện → nhóm → mời → xác nhận → truy vấn khoảng → đề xuất và bình chọn. Socket không nhận yêu cầu tự tham gia phòng.

>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
