# Sổ Gym HFI v2 — PWA Tập luyện & Dinh dưỡng chuẩn PT (100% Offline)

Ứng dụng web dạng **Progressive Web App (PWA)** xây dựng trên toàn bộ hệ thống kiến thức & công thức từ bộ công cụ PT **HFI – Đại học Y khoa Phạm Ngọc Thạch** (`Gym tool HFI - Y PNT`), viết thuần bằng **HTML5, CSS3 và Vanilla JavaScript (ES Modules)** — không cần build step, không gọi CDN ngoài, tối ưu cài lên Màn hình chính iPhone (iOS Safari).

## Tính năng nổi bật (v2.1.0 · Giao diện Obsidian Pro)

1. **Tập luyện (Workout · PT Nguyễn Công & HFI)**
   - **Kho 167 bài tập chuẩn HFI** chia đủ **9 nhóm**: Ngực, Lưng, Tay trước, Tay sau, Vai, Chân & Mông, Bụng (Core), **Cải thiện linh hoạt & Phục hồi (Mobility/Rehab)** và **Cardio** (lọc nhanh theo nhóm, tìm kiếm tiếng Việt không dấu).
   - **2 bộ lịch mẫu sẵn có** chuyển đổi trong 1 chạm: **Push/Pull/Legs 6 buổi** và **Lịch PT Nguyễn Công 4 buổi** (`Full Body 1/2`, `Thân dưới 1/2`); hỗ trợ tự thêm/sửa/xoá bài tập & buổi tập.
   - Ghi nhận chi tiết từng set: `kg`, `reps`, **RPE** (1–10) → tự tính **RIR (`10 − RPE`)**, **Đánh giá tạ (`Nhẹ` / `Vừa` / `Nặng`)**, **Tempo (`3-1-1-0`)**, ghi chú & checkbox hoàn thành.
   - **Gợi ý Progressive Overload** tự động từ buổi gần nhất (kết hợp khoảng reps, RPE và đánh giá tạ `Nhẹ`).
   - **Máy tính REP theo RPE & %1RM**: tích hợp ngay trên thanh Tập luyện (lấy 1RM ước tính từ kỷ lục bài tập, đánh dấu vùng `80–85%` phát triển cơ tối ưu).
   - **Đồng hồ nghỉ (Rest Timer)**: `60s`, `90s`, `2p`, `3p`, `−15s`/`+15s`, âm báo Web Audio API và rung khi hết giờ.

2. **Dinh dưỡng (Nutrition · 3 chế độ)**
   - **Nhật ký bữa ăn**: theo dõi **5 chỉ số** (**Calo, Protein, Carb, Fat, Chất xơ/Fiber**); tích hợp **189 thực phẩm chuẩn HFI** (chia 7 nhóm kể cả thực phẩm bổ sung & món ăn ngoài như phở, bún, bánh mì, cơm rang theo `gram` hoặc `phần/bát`), hỗ trợ tạo món mới.
   - **Bảng tính PT HFI & Dinh dưỡng Lâm sàng ĐH Y khoa PNT**:
     - **PT HFI**: `BMI`, `LBM`, `FM`, `FFMI`, **BMR Katch-McArdle & Mifflin-St Jeor**, **4 công thức TDEE** (`NEAT + EAT` và `PAL = LF + EF`), **giới hạn thâm hụt an toàn (`50 kcal × kg mỡ`, khuyến nghị 80%)** tự động cảnh báo nguy cơ mất cơ, phân tích mô **80% mỡ / 20% cơ**, dự báo số tuần đạt `% mỡ` & `FFMI mục tiêu` (kèm mô hình **Lyle McDonald**), và **Lộ trình giảm cân có Diet Break 2 tuần**.
     - **Lâm sàng ĐH Y khoa PNT** *(tham khảo, cần thẩm định bác sĩ)*: tính năng lượng cho **Phụ nữ mang thai** (3 tam cá nguyệt theo BMI trước thai), **Phụ nữ cho con bú** (+500 / +675 kcal), và **Người trưởng thành bệnh lý** (tra bảng CHCB theo giới/tuổi + hệ số bệnh lý & sốt/khó thở).
   - **Thực đơn dinh dưỡng quy đổi (ĐH Y khoa PNT — 13 bước)**: tự động tính số **Đơn vị chuyển đổi (ĐVCĐ)** cho Ngũ cốc (`/20`), Thịt/cá/trứng/đậu (`/7`), Dầu/mỡ/bơ (`/5`), Rau, Trái cây, Sữa, Gia vị và quy đổi trực tiếp ra **gram** với **258 thực phẩm thuộc 8 nhóm chuẩn ĐH Y khoa PNT**.

3. **Tiến bộ & Nhật ký Client**
   - **Check-in hằng ngày**: Cân nặng (`kg`), **% Mỡ (`%BDF`)**, **Số bước chân**, mở rộng **7 số đo các vòng** (`Eo`, `Bụng 1`, `Bụng 2`, `Mông`, `Đùi`, `Tay duỗi`, `Ngực`) và ghi chú thể trạng/giấc ngủ.
   - **Bảng Tổng quan theo tuần**: trung bình tuần của Cân nặng, `% Mỡ`, `LBM`, Bước chân, Số buổi & Volume.
   - **3 biểu đồ SVG thuần** (không cần mạng): Cân nặng / LBM / `% Mỡ` / Vòng eo, Volume tuần, Tiến trình bài tập (`Tạ cao nhất`, `1RM ước tính`, `Volume`) và bảng **Kỷ lục cá nhân (PR)**.

4. **Cài đặt & Sao lưu**
   - Hồ sơ cá nhân/học viên, mục tiêu calo/macro/chất xơ, cài đặt nghỉ mặc định.
   - **Xuất JSON**, **Xuất lịch sử tập CSV**, **Xuất nhật ký cơ thể CSV**, **Nhập JSON**, **Khôi phục dữ liệu mẫu** và **Xoá lịch sử**.

## Địa chỉ trực tuyến & Cài lên iPhone

- **Link sử dụng trực tiếp (GitHub Pages HTTPS):** `https://doanhct.github.io/so-gym/`
- Mở bằng **Safari** trên iPhone → **Chia sẻ** → **Thêm vào MH chính** → mở 1 lần khi có mạng để lưu offline hoàn toàn.

## Kiểm thử

```bash
node --test tests/logic.test.mjs   # Kiểm thử toàn bộ công thức HFI & ĐH Y khoa PNT
npm run test:e2e                   # Kiểm thử trình duyệt Chrome (iPhone 390×844 + offline reload)
```
