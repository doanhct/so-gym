# Sổ Gym — PWA theo dõi tập gym & dinh dưỡng (100% Offline)

Ứng dụng web dạng **Progressive Web App (PWA)** viết thuần bằng **HTML5, CSS3 và Vanilla JavaScript (ES Modules)** — không cần build step, không gọi CDN ngoài, tối ưu cài lên Màn hình chính của iPhone (iOS Safari).

## Tính năng chính

1. **Tập luyện (Workout)**
   - Lịch mẫu 6 buổi/tuần (Push/Pull/Legs, Chủ nhật nghỉ); hỗ trợ thêm/sửa/xoá lịch mẫu và thư viện bài tập.
   - Ghi chi tiết từng set: mức tạ (`kg`), `reps`, **RPE** (1–10), **tempo** (vd `3-1-1-0`), ghi chú và checkbox hoàn thành.
   - Tự động hiển thị thông số buổi gần nhất và gợi ý **progressive overload** (tăng tạ hoặc tăng reps).
   - **Đồng hồ nghỉ (Rest Timer)** ngay trên màn hình (chọn nhanh `60s`, `90s`, `2p`, `3p`, nút `−15s`/`+15s`, âm báo Web Audio API và rung khi hết giờ).
2. **Dinh dưỡng (Nutrition)**
   - Máy tính **BMR & TDEE** (Mifflin-St Jeor) theo giới tính, tuổi, chiều cao, cân nặng, mức vận động và mục tiêu (siết/giữ/xả cơ).
   - Thanh tiến trình **Calo, Protein, Carb, Fat** theo ngày.
   - 31 thực phẩm Việt Nam phổ biến (ức gà, trứng gà, cơm trắng, rau sống, chuối, sữa chua…), nhập theo gram để tự tính macro và hỗ trợ tự tạo thực phẩm mới.
3. **Tiến bộ (Progress)**
   - Ghi nhận cân nặng theo ngày, thống kê volume theo buổi/tuần, kỷ lục cá nhân (**PR** & 1RM ước tính) và biểu đồ **SVG thuần** (không cần mạng).
4. **Cài đặt & Sao lưu**
   - Chỉnh thông số cá nhân, mục tiêu calo/macro, thời gian nghỉ mặc định, bước tăng tạ.
   - **Xuất JSON**, **Xuất lịch sử tập CSV** (có UTF-8 BOM để mở đúng tiếng Việt trong Excel), **Nhập JSON** (ghi đè an toàn trong 1 transaction IndexedDB) và **Khôi phục dữ liệu mẫu**.

## Cấu trúc thư mục

```text
so-gym/
├── index.html          # Khung ứng dụng, meta iOS standalone, bộ icon SVG nội tuyến
├── styles.css          # Giao diện dark mode mobile-first, safe-area-inset, nút ≥ 44px
├── app.js              # Điều phối UI 4 tab, đồng hồ nghỉ, Web Audio, sao lưu, đăng ký SW
├── db.js               # Wrapper IndexedDB không thư viện + cài đặt localStorage
├── logic.js            # Hàm thuần: BMR/TDEE, macro, volume, PR, overload, CSV, validate backup
├── seed.js             # Dữ liệu mẫu 4 tuần tập, 6 buổi PPL, 26 bài tập, 31 thực phẩm VN
├── charts.js           # Biểu đồ đường và cột bằng SVG thuần
├── sw.js               # Service Worker chiến lược Cache-First (offline hoàn toàn)
├── manifest.json       # Cấu hình PWA (standalone, icon 180/192/512/maskable/SVG)
├── icons/              # Bộ icon PNG & SVG
├── tests/              # Kiểm thử logic (Node) & kiểm thử trình duyệt (E2E)
├── tools/make_icons.py # Script tái tạo bộ icon
├── .nojekyll           # Tắt Jekyll khi deploy GitHub Pages
└── vercel.json         # Cấu hình header no-cache cho sw.js khi deploy Vercel
```

## Chạy thử & kiểm thử tại máy

```bash
# 1. Chạy thử local (cần HTTP server vì dùng ES Modules & Service Worker)
python3 -m http.server 8080
# Mở http://localhost:8080

# 2. Kiểm thử logic (không cần cài thêm gói)
node --test tests/logic.test.mjs

# 3. Kiểm thử trình duyệt đầy đủ (yêu cầu Chrome & npm install)
npm run test:e2e
```

## Đẩy lên GitHub Pages (miễn phí)

1. Tạo một repository mới trên GitHub (ví dụ `so-gym`, chế độ Public).
2. Trong thư mục `so-gym/`, chạy:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial Sổ Gym PWA"
   git remote add origin https://github.com/doanhct/so-gym.git
   git push -u origin main
   ```
3. Vào **Settings → Pages** của repository:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/ (root)` → nhấn **Save**.
4. Chờ 1–2 phút, ứng dụng sẽ chạy tại `https://doanhct.github.io/so-gym/` (có HTTPS sẵn để Service Worker hoạt động).

> Hoặc kéo thả thư mục lên **Vercel** (Framework Preset: `Other`, không cần Build Command, Output Directory để trống).

## Cài lên Màn hình chính iPhone (iOS Safari)

1. Mở link GitHub Pages / Vercel bằng **Safari** trên iPhone (không dùng Chrome hay trình duyệt trong Zalo/Facebook).
2. Nhấn biểu tượng **Chia sẻ** (ô vuông có mũi tên hướng lên ở thanh dưới).
3. Cuộn xuống chọn **Thêm vào MH chính** (*Add to Home Screen*) → nhấn **Thêm**.
4. Mở biểu tượng **Sổ Gym** trên Màn hình chính **1 lần khi đang có mạng** để Service Worker lưu bộ nhớ đệm. Từ lần sau bạn có thể bật **Chế độ máy bay** và sử dụng bình thường.

> **Mẹo sao lưu trên iPhone:** Định kỳ vào tab **Cài đặt → Xuất dữ liệu (JSON)** và chọn **Lưu vào Tệp (iCloud Drive)** để phòng trường hợp xoá dữ liệu Safari hoặc đổi máy.
