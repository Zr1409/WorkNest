# Dịch vụ xác thực khuôn mặt WorkNest

Flask đối chiếu khuôn mặt với mẫu của một tài khoản. Giao diện webcam và ba API vẫn giữ nguyên. Chỉ dùng dữ liệu thử nghiệm có sự đồng ý. Spring đang cấp token trước bước này và Flask chưa xác minh tài khoản qua phiên Spring. Người đăng ký lần đầu chưa được ràng buộc với chủ tài khoản tại máy chủ.

## Chạy cục bộ

Từ thư mục `Flask`, dùng Python 3.10–3.12 và môi trường riêng để tránh cài chồng hai bản OpenCV.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest -v test_face_login
```

Nếu chưa có `.env`, sao chép `.env.example` thành `.env` và điền thông tin Cloudinary. Cần ba biến `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET`. Không đưa các giá trị này vào frontend hoặc gói triển khai.

Vite có thể tự chạy Flask khi mở `npm run dev` ở frontend. Để chạy riêng, dùng `.\.venv\Scripts\python.exe -m flask --app app run --host=127.0.0.1 --port=5000`. Khởi động lại Flask sau khi đổi cấu hình hoặc mô hình. Khi triển khai thử bằng Docker, chọn thư mục `Flask` làm ngữ cảnh build, giữ thư mục `models` và thiết lập biến môi trường ở máy chủ. Đặt `VITE_FACE_API_ORIGIN` ở frontend trỏ tới URL HTTPS của dịch vụ. CORS hiện cho phép bản WorkNest trên Netlify và các cổng localhost.

## Cách đối chiếu

- YuNet tìm đúng một mặt. Flask kiểm tra kích thước, độ sáng và độ nét. Ảnh đăng ký được lật lại theo cách webcam hiện tại chụp ảnh.
- Mỗi lần đăng ký cần 9 ảnh khác nhau. Với ngưỡng cosine 0,363, mỗi ảnh phải khớp ít nhất 4 ảnh khác trong bộ. Phía trình duyệt hướng dẫn 3 tư thế. Máy chủ chưa xác minh chuyển động theo thử thách.
- SFace tạo 9 vector, mỗi vector có 128 số thực. Đăng nhập cần ít nhất 5 mẫu đạt độ tương đồng cosine từ 0,45. Các ngưỡng là cấu hình thử nghiệm cho WorkNest.
- Bộ lọc thụ động anti-spoof-mn3 mặc định tắt. Đặt `WORKNEST_FACE_ANTISPOOF=1` rồi khởi động lại Flask để thử trên camera. Khi bật, từng khung đăng ký mới và xác thực cần điểm người thật từ 0,5. Ảnh lưu từ trước không qua bộ lọc này. Kiểm tra một ảnh riêng lẻ chưa chứng minh được người dùng đang hiện diện.

## Mẫu lưu trên Cloudinary

Khi đăng ký mới, sau khi kiểm tra chất lượng và tính nhất quán, Flask lưu 9 ảnh gốc trong **Media Library → worknest_face_auth → email của tài khoản**. Tên hiển thị gồm `front_0` đến `front_2`, `left_0` đến `left_2` và `right_0` đến `right_2`. Flask chỉ xử lý khung hình xác thực khi đăng nhập trong bộ nhớ.

Tài khoản Cloudinary của dự án dùng [thư mục động](https://cloudinary.com/documentation/folder_modes). Tên thư mục trong Media Library chứa email. Public ID của ảnh dùng `worknest_face_auth/<sha256(userId)>/<mã lần đăng ký>/<tên ảnh>`. Dịch vụ dùng chế độ [authenticated](https://cloudinary.com/documentation/control_access_to_media) cho cả ảnh và tệp JSON, tắt ghi đè và không trả liên kết tải về trình duyệt. Chỉ cấp quyền xem thư mục cho người được phép xử lý ảnh sinh trắc học.

Sau khi Cloudinary xác nhận đủ 9 ảnh, Flask ghi và đọc lại tệp JSON tại `worknest_face_templates/sface-v1/<sha256(userId)>.json`. Tệp chứa mã phiên bản mô hình, 9 vector và `photo_prefix` để liên kết bộ ảnh, giới hạn 40 KiB. Đăng nhập vẫn dùng JSON, kể cả với mẫu trước đây chưa có `photo_prefix`. Không thể khôi phục ảnh gốc từ các mẫu chỉ có vector.

Khi tải ảnh thất bại hoặc có đăng ký trùng, Flask cố gắng dọn riêng các ảnh vừa được xác nhận tạo mới trong lần thử. Nếu mất kết nối trước khi nhận mã tệp hoặc không xác định được kết quả ghi JSON, có thể còn ảnh tạm. Cần đối chiếu `photo_prefix` trước khi xử lý thủ công. Không xóa theo toàn bộ thư mục email.

Cloudinary của dự án từ chối ghi tệp `.bin`. Dịch vụ vẫn hỗ trợ đọc tệp nhị phân 4.608 byte đã lưu trước đây. Nếu cùng tài khoản có cả hai định dạng, dịch vụ dừng xác thực để kiểm tra dữ liệu và không tự thay thế mẫu.

Khi chưa có mẫu mới, Flask tìm 9 ảnh cũ ở `worknest_face_auth/<userId>/` theo tên `front_0` đến `right_2`, tính lại đặc trưng SFace trong bộ nhớ và yêu cầu ít nhất 5 ảnh đủ chất lượng, nhất quán. Không xóa, chuyển đổi hoặc ghi đè dữ liệu cũ trên Cloudinary. Bộ nhớ đệm giữ tối đa 128 bộ mẫu trong 5 phút mỗi tiến trình và loại mục hết hạn khi truy vấn tiếp. Ảnh cũ vẫn giữ quyền truy cập ban đầu.

Nếu chỉ có 2–4 ảnh cũ đạt yêu cầu, Flask xét lại các ảnh cũ bị báo nhiều mặt. Chỉ xét mặt chính ở giữa có cạnh ngắn từ 96 pixel sau khi chuẩn hóa, với mọi vùng còn lại nhỏ hơn 64 pixel và nhỏ hơn nửa mặt chính. Mỗi ảnh bổ sung phải khớp ít nhất 2 ảnh một mặt ban đầu ở ngưỡng 0,45. Các ảnh xét lại không được dùng làm mốc cho nhau. Đăng ký mới và khung hình xác thực trực tiếp vẫn từ chối khi phát hiện nhiều mặt.

Nếu bộ cũ thiếu tệp hoặc dữ liệu không đọc được, dịch vụ trả 503. Kiểm tra đúng tài khoản Cloudinary, quyền đọc, các tệp mẫu và tình trạng dịch vụ. Nếu ghi thành công nhưng đọc lại lỗi, kiểm tra lại trạng thái qua luồng đăng nhập. Bản Flask cũ chưa đọc được tệp mẫu mới. Tránh chạy xen kẽ hai phiên bản.

## Kiểm chứng trước khi dùng thật

Các kiểm thử tự động mô phỏng Cloudinary. Thử nghiệm so khớp dùng 400 ảnh từ [AT&T Laboratories Cambridge](https://www.cl.cam.ac.uk/research/dtg/attarchive/facedatabase.html). Mỗi người dùng ảnh 1–9 làm mẫu đăng ký lật ngang và ảnh 10 làm ảnh xác thực, mã hóa JPEG chất lượng 92. Với bộ lọc chống giả mạo tắt, API nhận đúng 40/40 và từ chối 1.560/1.560 cặp khác người. Bộ ảnh này đã dùng khi chọn ngưỡng, chỉ gồm 40 người và không đo khả năng phát hiện ảnh chụp lại.

Trước khi dùng thực tế, cần kiểm tra độc lập trên nhiều camera, ánh sáng, tư thế và các lần chụp khác nhau. Đo riêng tỷ lệ nhận nhầm, từ chối nhầm và khả năng phát hiện ảnh in hoặc video phát lại. Xác nhận quyền đọc, ghi và khôi phục mẫu bằng tài khoản thử nghiệm. Cần ràng buộc đăng ký và xác thực với phiên Spring trước khi cấp token, giới hạn số lần thử và có quy trình thu hồi, lưu giữ, xóa mẫu.

## Nguồn mô hình

- [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) và [SFace](https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface) của OpenCV Zoo.
- [anti-spoof-mn3](https://github.com/openvinotoolkit/open_model_zoo/tree/master/models/public/anti-spoof-mn3) bản ONNX gốc từ Open Model Zoo.

Giấy phép đi kèm từng mô hình trong `models/`. Flask kiểm tra SHA-256 khi nạp và không tải mô hình qua mạng trong quá trình chạy.
