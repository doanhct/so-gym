# Sổ Gym HFI v2 — PWA Tập luyện & Dinh dưỡng chuẩn PT (100% Offline)

Ứng dụng web dạng **Progressive Web App (PWA)** xây dựng trên toàn bộ hệ thống kiến thức & công thức từ bộ công cụ PT **HFI – Đại học Y khoa Phạm Ngọc Thạch** (`Gym tool HFI - Y PNT`), viết thuần bằng **HTML5, CSS3 và Vanilla JavaScript (ES Modules)** — không cần build step, không gọi CDN ngoài, tối ưu cài lên Màn hình chính iPhone (iOS Safari).

## Tính năng nổi bật (v2.5.0 · Obsidian Pro · Cá nhân hóa · Chuyển động giải phẫu & Quick Swap)

1. **Thư viện 358 bài tập tạ chuẩn Chuyển động giải phẫu & Đổi bài tập nhanh (Quick Swap)**
   - **358 bài tập** phủ kín 9 nhóm cơ (167 bài HFI + 116 bài mở rộng gồm Máy Smith + **75 bài tạ mới**: Barbell, Dumbbell, Cable, Machine, Smith, Landmine, Kettlebell, Weighted Bodyweight).
   - **100% bài tập gắn thẻ Chuyển động giải phẫu** theo chuẩn **Tiếng Anh (Tiếng Việt)** (vd `Horizontal Adduction (Khép ngang)`, `Shoulder Abduction (Dạng vai)`, `Hip Hinge / Hip Extension (Gập hông / Duỗi hông)`...).
   - **Lọc đa tầng Nhóm cơ → Chuyển động** trong Thư viện bài tập.
   - **Màn hình Chi tiết bài tập**: hướng dẫn kỹ thuật chuẩn PT (Setup · Quỹ đạo · Lưu ý form), nhóm cơ chính/phụ, thiết bị, danh sách chuyển động và **toàn bộ bài tương đồng cùng chuyển động** (bấm xem nhanh ngay).
   - **Đổi bài tập nhanh (Quick Swap)** ngay trên từng bài trong buổi đang tập: tự gợi ý bài thay thế có cùng chuyển động + hiển thị sẵn mức tạ/rep gần nhất, đổi 1 chạm mà không hỏng lịch gốc hay các set của bài khác.

2. **Tối ưu trải nghiệm iOS Safari PWA (Không giật · Không đứng giờ · Tìm món không tụt sau bàn phím)**
   - **Rest Timer chống đóng băng trên iOS**: lưu mốc `endTimestamp` tuyệt đối trong `localStorage` và tự đồng bộ ngay khi mở lại app (`visibilitychange` / `pageshow` / `focus`), không bao giờ đứng hoặc lệch giờ khi khóa màn hình / chuyển app.
   - **Chống giật khi chuyển app (background ↔ resume)**: giữ nguyên DOM, vị trí cuộn và biểu đồ SVG, không nháy transition khi quay lại app.
   - **Tìm kiếm thực phẩm neo đỉnh theo `visualViewport`**: danh sách kết quả luôn căn trên cùng (`flex-start`) ngay cả khi chỉ có 1 món, sắp xếp thông minh ưu tiên khớp chính xác / bắt đầu bằng ký tự gõ (hỗ trợ tiếng Việt không dấu).

3. **Tiện ích Dinh dưỡng 1 chạm & Thư viện 324 món Việt/Gym**
   - **Thư viện Bữa ăn ruột (Meal Presets)**, **Quy đổi thực phẩm Sống ↔ Chín 1 chạm**, **Gợi ý món bù Macro còn thiếu** & **Chép bữa ăn hôm qua** 1 chạm.
   - **Kho 324 thực phẩm**, vòng tròn Calo + 4 macro, bảng tính PT HFI / Lâm sàng & Quy đổi 13 bước ĐH Y khoa PNT.

4. **Tiến bộ cá nhân chuẩn MacroFactor / PT & AI Coach Lai Online/Offline**
   - Cá nhân hóa 100% (Nhật ký cơ thể & Kỷ lục), **Đường trung bình cân nặng 7 ngày (Moving Average)**, **Bản đồ Volume theo nhóm cơ**, check-in cân nặng / `% Mỡ` / bước chân / 7 số đo vòng & PR.
   - **AI Coach** (OpenAI-compatible `/chat/completions`, 3 ô Settings Base URL / API Key / Model Name + **96 kịch bản Offline Playbook**) & **Chụp ảnh đoán Macro** (nén ảnh client 1024px + fallback offline).
   - Khóa chống phóng to thu nhỏ trên iOS, Xuất/Nhập JSON/CSV, 100% hoạt động Offline (Service Worker `so-gym-v2.5.0`).

## Địa chỉ trực tuyến & Cài lên iPhone

- **Link sử dụng trực tiếp (GitHub Pages HTTPS):** `https://doanhct.github.io/so-gym/`
- Mở bằng **Safari** trên iPhone → **Chia sẻ** → **Thêm vào MH chính** → mở 1 lần khi có mạng để lưu offline hoàn toàn.

## Kiểm thử

```bash
node --test tests/logic.test.mjs tests/ai.test.mjs tests/features_v24.test.mjs tests/features_v25.test.mjs
npm run test:e2e
```
