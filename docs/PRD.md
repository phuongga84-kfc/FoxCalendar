# FoxCalendar · kế hoạch nghiệm thu
Mục tiêu là giúp người dùng Việt quản lý thời gian và chọn giờ gặp nhau. Loại trừ xếp ca và chấm công.
1. Lập đặc tả, hợp đồng API, sơ đồ dữ liệu và giới hạn phát hành.
2. Cho khách xem ngày dương, âm và lễ. Đăng nhập để đặt lịch phút, cả ngày, chuỗi, ngoại lệ, đệm. Kiểm tra quyền sở hữu và phiên bản mỗi lần ghi.
<<<<<<< HEAD
3. Cho thành viên tạo nhóm, mời, chọn phạm vi chia sẻ rồi tìm giờ. Mỗi ô có nhãn và chi tiết. Giờ gợi ý phải đủ cho cùng một tập người, kể cả khi qua đêm. Kiểm tra vote và RSVP lặp.
=======
3. Cho thành viên tạo nhóm, mời, chọn phạm vi chia sẻ, xác nhận rồi tìm giờ. Mỗi ô có nhãn và chi tiết. Giờ gợi ý phải đủ cho cùng một tập người, kể cả khi qua đêm. Kiểm tra vote và RSVP lặp.
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
4. Hoàn thiện nhắc lịch, PWA, tối, ICS và chuẩn bị kết nối Google.
5. Chạy bộ test trong TEST_PLAN, sửa lỗi và ghi bằng chứng. Chặn phát hành khi còn lỗi riêng tư hoặc kết quả giờ sai.
6. Build riêng web/API, kiểm tra hạ tầng và rollback. Chờ xác nhận triển khai, sau đó kiểm tra HTTPS và realtime.

## Thiết kế
Hai tab Xem lịch và Lịch nhóm. Lưới tháng là trang đầu, cạnh phải có chi tiết ngày và lịch sắp tới. Trên điện thoại đặt chi tiết dưới lưới và điều hướng dưới ngón tay. Bảng nhóm có vùng cuộn độc lập. Màu xanh dương cho thao tác, màu trạng thái luôn kèm chữ và ký hiệu.
