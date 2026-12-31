# Sổ Gym HFI v2 — PWA Tập luyện & Dinh dưỡng chuẩn PT (100% Offline)

Ứng dụng web dạng **Progressive Web App (PWA)** xây dựng trên toàn bộ hệ thống kiến thức & công thức từ bộ công cụ PT **HFI – Đại học Y khoa Phạm Ngọc Thạch** (`Gym tool HFI - Y PNT`), viết thuần bằng **HTML5, CSS3 và Vanilla JavaScript (ES Modules)** — không cần build step, không gọi CDN ngoài, tối ưu cài lên Màn hình chính iPhone (iOS Safari).

## Tính năng nổi bật (v2.4.0 · Obsidian Pro + Kho mở rộng & Tiện ích 1 chạm)

1. **Tiện ích Dinh dưỡng 1 chạm & Thư viện 324 món Việt/Gym**
   - **Thư viện Bữa ăn ruột (Meal Presets)**: 6 combo gym mẫu sẵn có + lưu bất kỳ bữa ăn nào trong ngày thành bữa ruột + tạo/xoá combo tùy ý + thêm cả bữa trong 1 chạm.
   - **Quy đổi thực phẩm Sống ↔ Chín 1 chạm**: đổi trực tiếp từ món nguồn (chọn **Sống** hoặc **Chín**, vd *100g thịt lợn thăn chín*) sang món đích (chọn **Sống** hoặc **Chín**, vd *ức gà / đùi gà / bò / cá / cơm / khoai*) theo **Đạm**, **Calo** hoặc **Carb**, kèm tùy chọn **Cân sống / Cân chín** ngay cả khi ghi món hằng ngày.
   - **Gợi ý món bù Macro còn thiếu** & **Chép bữa ăn hôm qua** 1 chạm.
   - **Kho 324 thực phẩm** (189 món chuẩn HFI + 135 món Việt/Gym mở rộng kèm hệ số sống–chín), vòng tròn Calo + 4 macro, bảng tính PT HFI / Lâm sàng & Quy đổi 13 bước ĐH Y khoa PNT.

2. **Tập luyện & Kho 283 bài tập (đầy đủ trọn bộ Máy Smith)**
   - **283 bài tập** chia 9 nhóm (167 bài HFI + 116 bài mở rộng gồm **20+ bài Máy Smith**, Hammer Strength, Cable, Unilateral, Core, Mobility & Cardio).
   - **2 bộ lịch mẫu** (PPL 6 buổi & PT Nguyễn Công 4 buổi), log sets/reps/RPE/RIR/Tempo/Đánh giá tạ, Progressive Overload, Máy tính RPE/%1RM và Đồng hồ nghỉ Web Audio API.

3. **Tiến bộ chuẩn MacroFactor / PT**
   - **Đường trung bình cân nặng 7 ngày (Moving Average)** vẽ mượt trực tiếp trên biểu đồ check-in để tách xu hướng giảm mỡ thật khỏi dao động nước.
   - **Bản đồ Volume theo nhóm cơ trong tuần** (7 nhóm cơ, so sánh với vùng tối ưu PT `10–20 set/tuần`, chuyển nhanh `Tuần này` / `7 ngày qua`).
   - Check-in cân nặng, `% Mỡ`, bước chân, 7 số đo vòng, bảng tổng quan tuần, 3 biểu đồ SVG thuần & Kỷ lục PR.

4. **AI Coach Lai Online/Offline (OpenAI-compatible) & Chụp ảnh đoán Macro**
   - Cài đặt 3 ô lưu cục bộ (`localStorage`): **Base URL**, **API Key** (Ẩn/Hiện & Xóa), **Model Name** + nút **Kiểm tra**.
   - [aiClient.js](aiClient.js) gọi `{baseUrl}/chat/completions` (`Authorization: Bearer ...`), hỗ trợ cả text (AI Coach) lẫn ảnh nén base64 `image_url` (Chụp ảnh đoán Macro), báo rõ mã lỗi HTTP (`401/404/429/CORS`) và tự động rơi về [offlineCoachPlaybook.js](offlineCoachPlaybook.js) (**96 kịch bản**) / form nhập tay.
   - Khóa chống phóng to thu nhỏ trên iOS, Xuất/Nhập JSON/CSV, 100% hoạt động Offline (Service Worker `so-gym-v2.4.0`).

## Địa chỉ trực tuyến & Cài lên iPhone

- **Link sử dụng trực tiếp (GitHub Pages HTTPS):** `https://doanhct.github.io/so-gym/`
- Mở bằng **Safari** trên iPhone → **Chia sẻ** → **Thêm vào MH chính** → mở 1 lần khi có mạng để lưu offline hoàn toàn.

## Kiểm thử

```bash
node --test tests/logic.test.mjs tests/ai.test.mjs tests/features_v24.test.mjs
npm run test:e2e
```
