# Sổ Gym HFI v2 — PWA Tập luyện & Dinh dưỡng chuẩn PT (100% Offline)

Ứng dụng web dạng **Progressive Web App (PWA)** xây dựng trên toàn bộ hệ thống kiến thức & công thức từ bộ công cụ PT **HFI – Đại học Y khoa Phạm Ngọc Thạch** (`Gym tool HFI - Y PNT`), viết thuần bằng **HTML5, CSS3 và Vanilla JavaScript (ES Modules)** — không cần build step, không gọi CDN ngoài, tối ưu cài lên Màn hình chính iPhone (iOS Safari).

## Tính năng nổi bật (v2.3.0 · Obsidian Pro + AI OpenAI-compatible)

1. **AI Coach Lai Online / Offline & Offline Advice Playbook (96 kịch bản)**
   - **Cài đặt API chuẩn OpenAI-compatible** ngay trong tab Cài đặt với 3 ô lưu cục bộ (`localStorage`): **Base URL (Endpoint)**, **API Key** (nút **Ẩn/Hiện**, **Xóa key**), **Model Name** cùng nút **Kiểm tra kết nối** (không hardcode, không xuất kèm file JSON sao lưu).
   - [aiClient.js](aiClient.js) gọi `{baseUrl}/chat/completions` (tự xử lý dấu `/` cuối), gửi header `Authorization: Bearer {apiKey}`, hỗ trợ cả **text** (AI Coach) lẫn **ảnh base64 dạng `image_url`** (Chụp ảnh đoán Macro).
   - Tự động báo rõ mã lỗi HTTP (`401`, `404`, `429`, `CORS`, mất mạng) và rơi ngay về kho **Offline Advice Playbook** ([offlineCoachPlaybook.js](offlineCoachPlaybook.js) — **96 kịch bản** chia 9 nhóm tag) kèm nút **Copy Prompt** 1 chạm.

2. **Chụp ảnh đoán Macro (Camera sau iPhone + Fallback Offline)**
   - Nút **Chụp / Chọn ảnh món ăn** ngay trong tab Dinh dưỡng (`accept="image/*" capture="environment"`), tự động nén ảnh phía client (`maxWidth: 1024px`, JPEG `0.75`).
   - Gửi ảnh dạng `image_url` base64 qua `{baseUrl}/chat/completions`, ép trả JSON chuẩn (`ten_mon`, `khoi_luong_g`, `kcal`, `protein_g`, `carb_g`, `fat_g`, `do_tin_cay`, `ghi_chu_sai_so`), mở form chỉnh sửa nhanh có quy đổi theo gram, tỷ lệ phần (`½`, `¾`, `100%`, `1,5×`) và ghi chú tiếng Việt (*ít dầu, nửa chén, bỏ da, ít cơm…*) trước khi lưu vào nhật ký.
   - Khi offline/chưa có key/lỗi API: báo rõ mã lỗi HTTP, giữ ảnh đối chiếu và mở sẵn form nhập tay hoặc nút chọn nhanh từ 189 món HFI.

3. **Tập luyện (Workout · PT Nguyễn Công & HFI)**
   - **Kho 167 bài tập chuẩn HFI** chia đủ **9 nhóm**, **2 bộ lịch mẫu** (PPL 6 buổi & PT Nguyễn Công 4 buổi), log sets/reps/RPE/RIR/Tempo/Đánh giá tạ (`Nhẹ`/`Vừa`/`Nặng`), Progressive Overload, Máy tính RPE/%1RM và Đồng hồ nghỉ Web Audio API.

4. **Dinh dưỡng (Nutrition · 3 chế độ)**
   - **Nhật ký bữa ăn**: vòng tròn Calo + 4 thanh macro (**Protein, Carb, Fat, Chất xơ**) với **189 thực phẩm chuẩn HFI**.
   - **Bảng tính PT HFI & Dinh dưỡng Lâm sàng ĐH Y khoa PNT**: `BMI/LBM/FM/FFMI`, BMR Katch-McArdle & Mifflin, 4 công thức TDEE, giới hạn thâm hụt `50 kcal × kg mỡ`, Diet Break 2 tuần, Mang thai / Cho con bú / Bệnh lý.
   - **Thực đơn quy đổi 13 bước ĐH Y khoa PNT**: 258 thực phẩm thuộc 8 nhóm chuẩn.

5. **Tiến bộ, Cài đặt & Trải nghiệm như app iOS gốc**
   - Check-in cân nặng, `% Mỡ`, bước chân, 7 số đo vòng, bảng tổng quan tuần, 3 biểu đồ SVG thuần & Kỷ lục PR.
   - **Khóa cố định chống phóng to thu nhỏ** (`viewport maximum-scale=1, user-scalable=no`, `touch-action: manipulation`, chặn pinch & double-tap zoom) giúp thao tác 1 tay chắc chắn trong phòng gym.
   - Xuất/Nhập JSON, Xuất CSV tập luyện & cơ thể, 100% hoạt động Offline (Service Worker `so-gym-v2.2.0`).

## Địa chỉ trực tuyến & Cài lên iPhone

- **Link sử dụng trực tiếp (GitHub Pages HTTPS):** `https://doanhct.github.io/so-gym/`
- Mở bằng **Safari** trên iPhone → **Chia sẻ** → **Thêm vào MH chính** → mở 1 lần khi có mạng để lưu offline hoàn toàn.

## Kiểm thử

```bash
node --test tests/logic.test.mjs tests/ai.test.mjs   # Kiểm thử công thức HFI/PNT, Playbook 96 kịch bản & AI Service
npm run test:e2e                                     # Kiểm thử trình duyệt Chrome (iPhone 390×844, Online/Offline)
```
