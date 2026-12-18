# Lịch ngày, tuần và thời tiết

## Cách sử dụng

Trong Xem lịch, chọn Ngày hoặc Tuần và chọn địa điểm thời tiết. Có thể tìm địa danh hoặc yêu cầu vị trí thiết bị một lần. Dấu sao lưu địa điểm yêu thích. Chọn một kết quả để thay vị trí mặc định. Tài khoản → Thời tiết cũng có công tắc bật, tắt, đơn vị, cảnh báo, dự báo theo giờ và chế độ thu gọn. Các tùy chọn gắn với tài khoản trong trình duyệt này. Khách có bộ tùy chọn riêng. Người khác dùng cùng hồ sơ trình duyệt có thể đọc dữ liệu lưu trên thiết bị.

Trên điện thoại, vuốt ngang danh sách để chuyển ngày và vuốt thanh ngày để đổi tuần. Ở bảng tuần đầy đủ, vuốt ngang để cuộn. Bấm ngày để chọn, bấm thời tiết để mở chi tiết. Dùng Trục giờ để đặt lịch vào ô trống, dùng Danh sách để xem cả sự kiện ngoài khung giờ. Có thể kéo trên desktop hoặc sửa giờ trong trình soạn thảo. Kéo một lần của chuỗi chỉ đổi lần đó.

## Dữ liệu và quyền riêng tư

- Dùng cùng múi giờ Asia/Ho_Chi_Minh cho lịch và thời tiết, kể cả địa điểm ngoài Việt Nam. Tọa độ dùng để gọi nhà cung cấp làm tròn đến hai chữ số thập phân. Không đưa tọa độ vào URL nội bộ, log ứng dụng hoặc payload nhóm.
- POST /api/weather/geocoding nhận JSON `{"name":"Hà Nội"}`. POST /api/weather/forecast nhận `{"lat":21.03,"lon":105.85,"from":"2026-12-18","to":"2026-12-24"}`. Cả hai yêu cầu Origin của frontend và Content-Type application/json. Khách cũng có thể dùng. Giới hạn riêng 100 yêu cầu mỗi phút mỗi IP, ngoài giới hạn chung của ứng dụng.
- Backend gửi từ khóa tìm kiếm cho dịch vụ geocoding. Tên địa điểm của sự kiện chỉ được tra khi bấm nút tìm. Chọn kết quả để áp dụng tạm thời trong trình sửa. Quyền chia sẻ nội dung sự kiện của lịch nhóm vẫn do thiết lập sự kiện và nhóm quyết định.
- Truy vấn tối đa 16 ngày. Khi cửa sổ vượt hôm nay +15 ngày, backend chỉ lấy phần có thể dự báo. Nếu ngày cuối cách hôm nay hơn 10 ngày về trước, dùng dữ liệu tái phân tích từ archive. Các ngày quá khứ gần đây dùng dữ liệu quá khứ của API forecast. Cả hai là dữ liệu mô hình. Các trường thiếu như xác suất mưa trong kho lịch sử hiển thị dấu gạch ngang.
- Dữ liệu hiện tại, ngày và giờ đi cùng một request cho cả khoảng. Cache bộ nhớ tối đa 256 mục mỗi tiến trình, khóa theo truy vấn. TTL 12 phút khi gồm hôm nay, 45 phút với khoảng khác, 12 giờ với archive và 24 giờ với geocoding. Timeout 5,5 giây mỗi lần, thử lại tối đa một lần với lỗi mạng hoặc 5xx. Lỗi được loại khỏi cache. TanStack Query dùng cache riêng và hủy yêu cầu của trình duyệt khi đổi truy vấn.
- Tóm tắt sự kiện xét các ô giờ giao với khoảng [bắt đầu, kết thúc). Thông báo có thể mưa khi có lượng mưa hoặc xác suất từ 60%, dông theo mã WMO, nóng từ 35°C, gió từ 40 km/h, UV từ 6. Đây là ngưỡng hiển thị của ứng dụng. Sự kiện quá 16 ngày có thông báo giới hạn.

## Nhà cung cấp

Dùng [Open-Meteo Forecast](https://open-meteo.com/en/docs), [Historical Weather](https://open-meteo.com/en/docs/historical-weather-api) và [Geocoding dựa trên GeoNames](https://open-meteo.com/en/docs/geocoding-api). Dữ liệu theo CC BY 4.0, đã được quy đổi đơn vị và dịch mô tả. Ứng dụng hiển thị liên kết nguồn.

Endpoint miễn phí dành cho phi thương mại, không cần khóa, dưới 600 lượt/phút, 5.000 lượt/giờ và 10.000 lượt/ngày. Nhiều hơn 10 biến hoặc khoảng dài có thể tính nhiều lượt. Giới hạn theo IP và cache nội bộ không bảo đảm hạn mức tổng. Sử dụng thương mại cần gói trả phí và endpoint khách hàng. Xem [điều khoản](https://open-meteo.com/en/terms) và [bảng giá](https://open-meteo.com/en/pricing).

## Phạm vi mã nguồn

- Backend và kiểu dùng chung gồm `backend/src/app.ts`, `backend/src/modules/weather/service.ts`, `packages/shared-types/weather.ts`.
- Trong `frontend/src/features/` có `calendar/Calendar.tsx`, `calendar/Schedule.tsx`, `calendar/schedule.css`, `calendar/week.ts`, `weather/forecast.ts`, `weather/Weather.tsx`, `weather/weather.css`, `events/Editor.tsx` và `notifications/Account.tsx`.
- Kiểm thử gồm `tests/unit/weather.test.ts` và `tests/e2e/weather.spec.ts`. Bài E2E chụp ảnh dùng kết nối thật tới Open-Meteo. Các bài mô phỏng phản hồi chậm, mất mạng và thay đổi đơn vị dùng fixture riêng trong môi trường test.
- Tài liệu gồm `docs/WEATHER.md`, `docs/TEST_REPORT.md` và ảnh trong `docs/audit/`.

## Ảnh chụp

| Giao diện | Trước | Sau |
|---|---|---|
| Ngày 1440 px | [Trước](audit/before-day1440.png) | [Sau](audit/after-day1440.png) |
| Tuần 1440 px | [Trước](audit/before-week1440.png) | [Sau](audit/after-week1440.png) |
| Ngày 375 px | [Trước](audit/before-day375.png) | [Sau](audit/after-day375.png) |
| Tuần 375 px | [Trước](audit/before-week375.png) | [Sau](audit/after-week375.png) |
