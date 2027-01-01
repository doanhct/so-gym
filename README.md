# Sổ Gym HFI v2.6 — PWA Tập luyện & Dinh dưỡng 100% Offline

Ứng dụng web dạng **Progressive Web App (PWA)** xây dựng trên toàn bộ hệ thống kiến thức & công thức từ bộ công cụ PT **HFI – Đại học Y khoa Phạm Ngọc Thạch** (`Gym tool HFI - Y PNT`), viết thuần bằng **HTML5, CSS3 và Vanilla JavaScript (ES Modules)** — **100% Offline, không gọi API ngoài, không build step, không CDN ngoài**, tối ưu cài lên Màn hình chính iPhone (iOS Safari).

## Tính năng nổi bật (v2.6.0 · Obsidian Pro · 100% Offline)

1. **Kho 40 Giáo án mẫu chuẩn PT & Thư viện 358 bài tập gắn Chuyển động giải phẫu**
   - Lịch mặc định gọn gàng (**PPL 6 buổi**), kết hợp **Kho 40 Giáo án mẫu** tách riêng theo 5 nhóm mục tiêu (*Cân bằng*, *Ưu tiên nhóm cơ*, *Sức mạnh & Điểm yếu*, *Giảm mỡ / Bận rộn*, *Maximalist Volume cao*) và số buổi/tuần (`2–3`, `4`, `5`, `6` buổi).
   - Xem trước chi tiết từng buổi & bài tập (Sets, Reps, RPE, Tempo, Nghỉ), chọn **Thay thế lịch đang dùng** hoặc **Thêm thành lịch mới** mà không mất lịch sử tập cũ.
   - **358 bài tập** phủ kín 9 nhóm cơ, **100% gắn thẻ Chuyển động giải phẫu** theo chuẩn **Tiếng Anh (Tiếng Việt)**, Chi tiết bài tập (Setup · Quỹ đạo · Form · Bài tương đồng) và **Đổi bài tập nhanh (Quick Swap)** 1 chạm trong buổi.

2. **Phân tích & Lời khuyên 100% Offline (192 kịch bản + Review cuối buổi & chu kỳ)**
   - Hoàn toàn cục bộ — đã gỡ bỏ toàn bộ API Key / AI Online, hoạt động mượt cả khi bật Chế độ máy bay.
   - **192 kịch bản tư vấn thực chiến** (`offlineCoachPlaybook.js`) chia 12 nhóm tag: Xả bữa, Thiếu đạm, Vi chất & Đa dạng, Biến động Rep/Tạ, RPE/RIR, Tempo/Form, Kỹ thuật, Cân nước vs Mỡ, Ngủ/Mệt mỏi, Deload/Refeed & Chu kỳ.
   - **Nhận xét tự động Cuối mỗi buổi tập (Post-Workout Review)** ngay khi bấm Hoàn thành: so sánh trực tiếp Volume (kg/%), tiến bộ từng bài, RPE/RIR, cảm giác tạ và PR mới với buổi gần nhất.
   - **Tổng kết tự động Cuối chu kỳ (End-of-Cycle Review)**: phân bổ set theo nhóm cơ, bài tiến bộ vs chững, bám sát dinh dưỡng, biến động MA7 & 2–3 đề xuất hành động vòng sau.

3. **Bảng 10 Vi chất cốt lõi khớp Macro & Cảnh báo ăn đơn điệu**
   - Tự động tính **10 vi chất cốt lõi** (`Vitamin A, C, D, B12, Sắt, Kẽm, Magie, Canxi, Kali, Omega-3`) từ 324 món ăn trong ngày + dòng tick nhanh viên uống (*Multivitamin / D3 / Omega-3*).
   - **Gợi ý thực phẩm bù vi chất tương thích Macro**: chạm bất kỳ vi chất nào đang thiếu để nhận 3–5 món ăn vừa giàu vi chất đó vừa khớp phần Kcal/P/C/F còn lại trong ngày, kèm nút **`+ Thêm`** 1 chạm.
   - **Cảnh báo ăn uống đơn điệu (3–7 ngày)** tự phát hiện lặp 1 nguồn đạm, thiếu Fat hoặc thiếu rau/cá kéo dài và gợi ý đổi gió cụ thể.

4. **Chụp ảnh bữa ăn (lưu IndexedDB) & Lịch bữa ăn theo tháng (Meal Calendar)**
   - Chụp bằng camera sau iPhone hoặc chọn ảnh từ thư viện, tự nén JPEG (`maxWidth: 1024px`, `0.72`) và lưu an toàn dạng `Blob` trong **IndexedDB** (0 byte trong `localStorage`).
   - 2 chế độ lưu linh hoạt: **Chỉ lưu ảnh để nhớ** hoặc **Lưu ảnh + Tự nhập Macro / Chọn từ 324 món**.
   - **Lịch bữa ăn theo tháng** phân biệt ngày có ảnh vs ngày có nhật ký chữ; chạm bất kỳ ngày nào để xem tổng Macro và lưới ảnh chia rõ **4 bữa (Bữa sáng · Bữa trưa · Bữa phụ · Bữa tối)**, bấm xem phóng to / sửa / xóa cả khi Offline.

5. **Tối ưu iOS Safari PWA & Dữ liệu cá nhân**
   - **Rest Timer** dùng mốc `endTimestamp` tuyệt đối không đứng giờ khi khóa màn hình, tìm kiếm món tiếng Việt có dấu/không dấu chuẩn xác neo đỉnh, chống giật khi chuyển app, khóa zoom, Xuất/Nhập JSON/CSV, Service Worker **`so-gym-v2.6.0`**.

## Địa chỉ trực tuyến & Cài lên iPhone

- **Link sử dụng trực tiếp (GitHub Pages HTTPS):** `https://doanhct.github.io/so-gym/`
- Mở bằng **Safari** trên iPhone → **Chia sẻ** → **Thêm vào MH chính** → mở 1 lần khi có mạng để lưu offline hoàn toàn.

## Kiểm thử

```bash
node --test tests/*.test.mjs
npm run test:e2e
```
