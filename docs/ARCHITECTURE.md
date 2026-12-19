# Kiến trúc
React → REST Express → Mongoose replica set. Socket.IO chỉ phát tín hiệu yêu cầu tải lại vào phòng riêng do server gán. TanStack Query tải lại theo danh tính hiện tại.
Nguồn chuẩn là personal_events. API mở rộng chuỗi theo giờ Việt Nam rồi loại ngoại lệ. Quyền nhóm là trần của chia sẻ từng sự kiện. Chỉ tính rảnh khi có quyền đọc trạng thái và đã tải thành công. Tính khoảng nửa mở bằng mili giây UTC. Gộp bận trước khi lấy phần bù. Tại mỗi mốc bắt đầu rảnh, xét người có thể ở trọn thời lượng và lấy điểm kết thúc chung. Heatmap dùng khoảng riêng.
Quy tắc biên. Giờ kết thúc nhỏ hơn hoặc bằng giờ bắt đầu tìm kiếm nghĩa là ngày kế. Hai giờ bằng nhau cho 24 giờ. Tối thiểu 1 phút. Khi trạng thái ẩn có thể ảnh hưởng giờ bận, trả status null và các danh sách rỗng. Trạng thái details chỉ có hiệu lực khi cả nhóm và sự kiện đều cho phép. Cùng giờ bận liền kề sẽ gộp. Bảng màu không dùng để suy luận giao.
Bộ tìm giờ gom mốc bắt đầu vào Map. Tại mỗi mốc loại người kết thúc trước thời lượng tối thiểu, giữ đúng tập có mặt, ưu tiên số người rồi thời điểm sớm. Một phương án hợp lệ luôn dịch trái được đến mốc bắt đầu muộn nhất của các thành viên đó. Do vậy tìm được số người tối đa mà không phải rời rạc hóa phút. Không liệt kê mọi tập con. Chi phí sắp xếp O(K log K) với K khoảng, mỗi mốc có thể quét N người. Heatmap đếm người rảnh trọn ô, kể cả ô ngắn cuối cùng.
Khi sửa một lần, lưu ngoại lệ cho mốc cũ và tạo lịch độc lập. Cần lưu ý khi dời cả chuỗi có ngoại lệ.
PWA chỉ cache HTML và tài nguyên tĩnh cùng origin. Không cache API. Trạng thái phiên truy cập nằm trong bộ nhớ, trình duyệt chỉ ghi dấu phiên và tùy chọn. Refresh token cookie xoay, kiểm tra phiên trong DB mỗi request. Mật khẩu bcrypt cost 12. Origin và JSON bắt buộc với POST.

## Lộ trình lịch ngoài
ICS hỗ trợ tệp đơn, theo user + hash UID. Từ chối chuỗi và múi giờ chưa xử lý. Xuất các lần trong năm hiện tại. Đối với Google dự kiến authorization code + PKCE, state một lần ràng buộc phiên, redirect URI cố định, quyền tối thiểu, chọn từng lịch. Mã hóa refresh token bằng AES-GCM với khóa quản lý riêng, IV mới và AAD theo người kết nối. Lưu sync token sau khi xử lý đủ trang, cập nhật hoặc xóa theo provider + calendar + UID + occurrence, tái đồng bộ khi cursor hết hạn, thu hồi token và xóa kết nối khi ngắt. Outlook dùng Graph delta, Apple dùng CalDAV hoặc tệp ICS. Đây là thiết kế cho giai đoạn sau.

Giao dịch MongoDB bảo vệ các thay đổi nhiều collection. Một tiến trình API cho bản đầu. Khi mở rộng cần adapter Socket.IO, rate limit dùng chung và hàng đợi nhắc lịch.


## Quản lý sự kiện cá nhân

Trong Xem lịch, nút Chọn nhiều mở danh sách theo khung lịch hiện tại. Múi giờ Asia/Ho_Chi_Minh, tính đến hết ngày cuối, tối đa 366 ngày và 5.000 mục mỗi đợt. Mặc định chỉ gồm sự kiện nằm trọn trong khoảng. Khi chọn toàn bộ chuỗi hoặc từ một mốc trở đi, mỗi chuỗi được đếm thành một mục. Khôi phục đoạn từ một mốc trở đi tạo chuỗi riêng cho đoạn đó.

Các thao tác ghi dùng POST theo quy ước của ứng dụng. Gửi bộ lọc và phạm vi tới /api/bulk-preview, sau đó gửi lại cùng dữ liệu và token tới /api/bulk-delete. Nếu xóa hết lịch, cần thêm confirmed=true. Khi nhận 409, xem trước lại. GET /api/events/trash trả về các mục chưa hết hạn. POST /api/bulk-restore và /api/bulk-permanent nhận mảng ids của các mục trong thùng rác.

Giao dịch chuyển dữ liệu vào event_trash, lưu ngoại lệ cho từng lần lặp được xóa. Các truy vấn lịch, tìm giờ và nhắc việc vẫn đọc personal_events. MongoDB dọn bản ghi theo chỉ mục TTL trên expires. EVENT_TRASH_DAYS mặc định 30, cho phép 1–3650 ngày và áp dụng cho các lần xóa mới. Thời hạn cũ giữ nguyên. Ngoại lệ đã xóa vĩnh viễn vẫn cần thiết để lịch lặp không tự xuất hiện lại.
