# Bảng Đối Chiếu Bản Vẽ 2D Chương Trình vs Bộ Bản Vẽ Mẫu 2026 (51 Trang A3)

- **Nguồn chuẩn (Source of Truth):** Trọn bộ 51 trang A3 ngang (`ban-ve-mau-trang-01-13.pdf`, `14-20.pdf`, `21-26.pdf`, `27-39.pdf`, `40-51.pdf`) — **BẢN VẼ ĐỊNH HƯỚNG**, **TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG / CÔNG TY ĐIỆN LỰC QUẢNG NGÃI**, `BCKT-KT`, `Tháng 1/2026`.
- **Nguyên tắc:** Mọi tên bản vẽ, ký hiệu, số hiệu, kích thước hình học, bảng kê nguyên vật liệu, khối lượng (đã mạ kẽm / chưa mạ kẽm / cắt vát + đục lỗ / sau trừ) và ghi chú đều trích trực tiếp từ 51 trang PDF gốc, tập trung vào một nguồn dữ liệu duy nhất (`engine/sample_drawings_catalog.json`) dùng chung cho bản vẽ 2D CAD, bảng kê VTTB, khối lượng thép và xuất PDF/DXF.

---

## 1. Sai lệch phát hiện giữa `phan-tich-ban-ve-mau.md` và PDF gốc (lấy PDF làm chuẩn)

| Trang PDF | Bản vẽ số | File `phan-tich-ban-ve-mau.md` ghi | Thực tế trích trực tiếp từ PDF (chuẩn) |
|---:|---|---|---|
| 31 | `TBA-122A` | `TIẾP ĐỊA TRẠM` / `TĐ-(...)` | Khung tên ghi **`TIẾP ĐỊA TRẠM;`** / **`TĐ-(...)`** (gồm 5 bảng kê: `TĐ-24`, `TĐ-32`, `TĐ-38`, `TĐ-48`, `TĐ-60`). |
| 47 | `TBA-139` | `Bố trí thiết bị trong tủ điện đến 400 KVA`; mô tả tủ `1300x760x400` | Khung tên ghi IN HOA: **`BỐ TRÍ THIẾT BỊ TRONG TỦ ĐIỆN ĐẾN 400 KVA`**. **Kích thước vỏ tủ thực tế:** nóc rộng **1300 mm**, thân rộng **1200 mm** (ngăn trái 400 + ngăn phải 800), **cao 1400 mm** (thân 1255 + nóc 102), **sâu 400 mm** (nóc sâu 510 mm). Số `760` là khoảng cách tâm 2 bách treo đứng (200 + 760) và chiều rộng cửa phải (760 mm), **không phải chiều cao tủ**. |
| 48 | `TBA-139A` | `Lò tủ cửa trong các chi tiết vỏ tủ đến 400KVA` | Khung tên ghi chính xác: **`CÁC CHI TIẾT / VỎ TỦ ĐẾN 400KVA`** ("Lề tủ cửa trong" là nhãn nhỏ ở góc dưới bên trái bản vẽ, không phải tên bản vẽ). |
| 49 | `TBA-139B` | `Nắp trong tủ thân tủ, đáy, vách ngăn, cửa trong bên trái vỏ tủ đến 400KVA` | Khung tên ghi chính xác: **`THÂN TỦ, ĐÁY, VÁCH NGĂN, CỬA TRONG BÊN TRÁI / VỎ TỦ ĐẾN 400KVA`** ("Nắp trong tủ" là chú thích mặt bằng đáy tủ). |
| 50 | `TBA-139C` | `Bản vẽ tổng thể vỏ tủ đến 400KVA` | Khung tên ghi IN HOA: **`BẢN VẼ TỔNG THỂ / VỎ TỦ ĐẾN 400KVA`**. |
| 51 | `TBA-139D` | `Bảng tổng kê vỏ tủ đến 400KVA` | Khung tên ghi IN HOA: **`BẢNG TỔNG KÊ / VỎ TỦ ĐẾN 400KVA`** (Phần A Vỏ tủ: `144,171 kg`; Phần B Các chi tiết khác: `8,71 kg`). |

---

## 2. Các bất thường trong bộ PDF mẫu (giữ nguyên tên/số/ghi nhận, không tự ý sửa)

1. **Trang 17 và Trang 18 trùng số `TBA-113`** (`CÙM GIỮ MBA CỘT HÌNH II`): Trang 17 có đầy đủ `BẢNG KÊ CÁC CHI TIẾT` (đã mạ `29,32 kg`, sau trừ `26,25 kg`); Trang 18 là bản vẽ trùng nhưng không có bảng kê. Chương trình chọn bản đầy đủ (Trang 17) và ghi nhận sự trùng lặp của Trang 18.
2. **Trang 5 (`TBA-104`)**: Tên bản vẽ là `XÀ ĐỠ FCO CỘT II` nhưng ký hiệu trong khung tên ghi **`XĐS-TG-II`** (trùng ký hiệu với Trang 8 `TBA-107` — `XÀ ĐỠ SỨ TRUNG GIAN CỘT II`). Giữ nguyên nguyên văn `XĐS-TG-II`.
3. **Thiếu số bản vẽ `TBA-128`**: Số bản vẽ nhảy trực tiếp từ `TBA-127` (Trang 36) sang `TBA-129` (Trang 37).
4. **Tiền tố số bản vẽ `DZTA`** ở 3 tờ thay vì `TBA`: Trang 6 (`DZTA - 105`), Trang 7 (`DZTA - 106`), Trang 21 (`DZTA - 115A`). Giữ nguyên nguyên văn.
5. **Hai biến thể khung tên trong bộ mẫu**:
   - **Kiểu A (BCKT-KT — đa số tờ):** Hàng ký: `P.Giám đốc`, `C.N.D.A`, `C.T.T.K`, `Thiết kế`; góc dưới phải: `Tỷ lệ:` / `Tháng 1/2026` | `BCKT-KT` | `Bản vẽ số:` `TBA-xxx`.
   - **Kiểu B (Cột Hình II & Vỏ tủ 400kVA — Trang 5, 8, 12, 17, 18, 22, 34, 47–51):** Hàng ký: `P.Giám đốc`, `CN đề án`, `Chủ trì TK`, `Người vẽ`; góc dưới phải: `Tỷ lệ:` / `Ngày: 1/2026` | `Tờ số:` / `Ký hiệu: TBA-xxx`.
6. **Sai khác nội bộ trong bảng kê PDF gốc (giữ nguyên số PDF & ghi nhận):**
   - `TBA-102`, `TBA-103`, `TBA-103A`, `TBA-137`: STT 5 tên ghi `Bu lông M16` nhưng cột Quy cách ghi `M14` (dài 50 mm).
   - `TBA-117`: STT 2 tên ghi `Bu lông M16` nhưng cột Quy cách ghi `M8` (dài 30 mm).
   - `TBA-131` (Cột sắt): Hình chi tiết ghi thanh xà dài `1300` mm, bảng kê ghi `1.500` mm (`11,005 kg/thanh`); hai cột đã mạ / chưa mạ đều ghi `51,13 kg` (sau trừ `50,53 kg`).
   - `TBA-133` (Cột sắt): Hai cột đã mạ / chưa mạ đều ghi `67,74 kg` (sau trừ `66,24 kg`).
   - `TBA-135` (Cột đôi dọc): Bảng kê chỉ có dòng `Khối lượng đã mạ kẽm: 25,827` / `chưa mạ kẽm: 24,834`, không có 2 dòng cắt vát + sau trừ.
   - `TBA-120`, `TBA-121`, `TBA-122`: Hình mặt bằng ghi chú `L63x63x63-2m` (lỗi đánh máy gốc của `L63x63x6-2m`); trên `TBA-121` cột STT bảng kê nhảy `1, 2, 3, 5, 4, 5`.
   - `TBA-130`, `TBA-132`, `TBA-133`: Ghi chú gốc có thêm ý thứ 5 `- Chi tiết (7) được hàn vào chi tiết (1)` (trên `TBA-132`/`133` bảng kê chỉ có đến STT 5).

---

## 3. Danh mục đầy đủ 51 trang mẫu (trích trực tiếp từ PDF)

| Trang | Bản vẽ số | Tên bản vẽ nguyên văn | Ký hiệu | Khung tên | Biến thể áp dụng | Kích thước chính & KL sau trừ (đã mạ) |
|---:|---|---|---|---|---|---|
| 1 | `TBA-101` | THANH CHỐNG MBA | `TC-MBA` | A | Cột đơn / Cột đôi / Cột đôi dọc *(Cột II & Cột sắt không dùng)* | `U160x68x5 L=4000`, `L70x70x7 L=610 & 600`, `U14x200x90 x2` — **71,79 kg** (chưa trừ 72,39) |
| 2 | `TBA-102` | XÀ ĐỠ FCO CỘT ĐÔI | `XĐFCO - 2` | A | Cột đôi (12/14/16m) | `2×L70x70x7 L=1850`, `L50x50x5 L=939 & 302`, `3×-8x80 L=726` — **48,2 kg** (49,69) |
| 3 | `TBA-103` | XÀ FCO CỘT ĐƠN | `XĐ-FCO-1` | A | Cột đơn 10,5/12/14m | `2×L70x70x7 L=1850`, `L50x50x5 L=939 & 302`, `3×-8x80 L=510` — **43,90 kg** (45,40) |
| 4 | `TBA-103A` | XÀ FCO CỘT ĐƠN | `XĐ-FCO-1-16m` | A | Cột đơn ≥16m | `2×L70x70x7 L=1850`, `L50x50x5 L=949 & 312`, `3×-8x80 L=520` — **44,135 kg** (45,635) |
| 5 | `TBA-104` | XÀ ĐỠ FCO CỘT II | `XĐS-TG-II` | B | Cột hình II | `2×L70x70x7 L=3000` (tim cột 2600), `6×L70x70x7 L=100` — **53,35 kg** (54,20) |
| 6 | `DZTA - 105` | XÀ ĐỠ SỨ TRUNG GIAN | `XĐSTG - 2` | A | Cột đôi | `2×L70x70x7 L=1350`, `2×L50x50x5 L=1326`, `L70x70x7 L=1700` — **47,7 kg** (48,5) |
| 7 | `DZTA - 106` | XÀ ĐỠ SỨ TRUNG GIAN CỘT ĐƠN | `XĐ_STG_1` | A | Cột đơn | `2×L70x70x7 L=1126`, `2×L50x50x5 L=1090`, `L70x70x7 L=1700` — **42,42 kg** (43,22) |
| 8 | `TBA-107` | XÀ ĐỠ SỨ TRUNG GIAN CỘT II | `XĐS-TG-II` | B | Cột hình II | `L70x70x7 L=3000`, `3×L70x70x7 L=100`, `2×-6x60 L=400` — **25,19 kg** (25,77) |
| 9 | `TBA-108` | XÀ ĐỠ MBA CỘT ĐÔI | `XĐMBA-2` | A | Cột đôi 12/14m | `2×U160x64x5,5 L=2000`, `2×U100x42x4,5 L=850`, `2×L70x7 L=2710`, `M16x700` — **158,4 kg** (160,753) |
| 10 | `TBA-108A` | XÀ ĐỠ MBA CỘT ĐÔI 16 | `XĐMBA-16` | A | Cột đôi ≥16m | Như `TBA-108`, bu lông cùm `M16x750` — **158,8 kg** (161,115) |
| 11 | `TBA-109` | XÀ ĐỠ MBA CỘT ĐƠN | `XĐ_MBA_1` | A | Cột đơn 10,5/12/14m | `2×U160x64x5,5 L=1300`, `2×L70x7 L=1986`, `4×L70x7 L=400`, `2×U100x42x4,5 L=850` — **121,2 kg** (124,501) |
| 12 | `TBA-110` | XÀ ĐỠ MBA CỘT II | `XĐMBA-II` | B | Cột hình II | `2×U160x68x5 L=3000` (tim 2600), `4×L70x70x7 L=460`, `2×L70x70x7 L=600` — **131,96 kg** (132,61) |
| 13 | `TBA-110A` | XÀ ĐỠ MBA CỘT ĐƠN | `XĐ_MBA_1_16m` | A | Cột đơn ≥16m | `2×U160x64x5,5 L=1520`, `2×L70x7 L=2190`, `4×L70x7 L=420`, `2×U100x42x4,5 L=870` — **131,7 kg** (134,989) |
| 14 | `TBA-111` | CÙM GIỮ MÁY BIẾN ÁP CỘT ĐÔI | `CGMBA-2` | A | Cột đôi | `2×-8x80 L=430 (R=105)`, `8×-5x80 L=100`, `4×-6x40 L=500`, `2×tăng đơ φ18 L=400`, `4×M18x550` — **25,54 kg** (27,34) |
| 15 | `TBA-112` | CÙM TREO MBA CỘT ĐƠN | `CMBA_1` | A | Cột đơn 10,5/12/14m | `2×-8x80 L=430 (R=125)`, `8×-5x80 L=100`, `4×-6x40 L=500`, `4×M18x150` — **22,02 kg** (23,82) |
| 16 | `TBA-112A` | CÙM TREO MBA CỘT ĐƠN | `CMBA_1_16` | A | Cột đơn ≥16m | `2×-8x80 L=460 (R=135)`, còn lại như `TBA-112` — **22,3 kg** (24,134) |
| 17 | `TBA-113` | CÙM GIỮ MBA CỘT HÌNH II | *(trống)* | B | Cột hình II | `4×-80x8 L=430 (R=125)`, `16×-80x5 L=100`, `4×-40x6 L=500`, `2×tăng đơ φ18` — **26,25 kg** (29,32) |
| 18 | `TBA-113` | CÙM GIỮ MBA CỘT HÌNH II | *(trống)* | B | *(Trùng trang 17, thiếu bảng kê)* | Bản vẽ hình giống trang 17, không có bảng kê |
| 19 | `TBA-114` | XÀ ĐỠ TỦ ĐIỆN CỘT ĐÔI | `XTĐ-2` | A | Cột đôi | `4×L70x70x7 L=840` (cao 2 tầng 620, 6 lỗ Ø20), `4×M16x350`, `4×M16x100` — **29,3 kg** (29,67) |
| 20 | `TBA-115` | XÀ ĐỠ TỦ ĐIỆN CỘT ĐƠN | `XTĐ-1` | A | Cột đơn 10,5/12/14m | `2×L70x70x7 L=800` (50+175+350+175+50), `2×L70x70x7 L=450` (50+350+50) — **22,9 kg** (23,069) |
| 21 | `DZTA - 115A` | XÀ ĐỠ TỦ ĐIỆN CỘT ĐƠN | `XTĐ-1-16` | A | Cột đơn ≥16m | `2×L70x70x7 L=800` (50+160+380+160+50), `2×L70x70x7 L=480` (50+380+50) — **23,3 kg** (23,529) |
| 22 | `TBA-116` | XÀ ĐỠ TỦ ĐIỆN CỘT HÌNH II | `XTĐ - II` | B | Cột hình II | `2×L70x70x7 L=3020` (40+340+780+700+780+340+40), `Côliê -60x6 L=555/586` — **57,17 kg** (57,65) |
| 23 | `TBA-117` | THANH ĐỠ CHỐNG SÉT VAN TBA | `TĐ-CSV` | A | Mọi trạm gắn CSV nắp MBA | `3×L50x50x5 L=350` (2 lỗ φ20 cách mép 25), `3×M8 L=30` — **4,1 kg** (4,22) |
| 24 | `TBA-118` | HỆ DÂY NỐI TIẾP ĐỊA TBA TRỤ 12M | *(trống)* | A | Trụ ≤12m | Dây chống sét `Φ12 L=10.500`, làm việc `5.000`, CSV `5.000`, 8 cờ nối đất, 3 ống HDPE Fi20 L=3000 — **19,55 kg** (20,35) |
| 25 | `TBA-119` | HỆ DÂY NỐI TIẾP ĐỊA TBA TRỤ 14M | *(trống)* | A | Trụ 14m | Dây chống sét `Φ12 L=12.500` (cao trình 12200/10700/8000/6000/4000/3000), 8 cờ — **21,60 kg** (22,20) |
| 26 | `TBA-119A` | HỆ DÂY NỐI TIẾP ĐỊA TBA TRỤ 16M | *(trống)* | A | Trụ ≥16m | Dây chống sét `Φ12 L=15.700` (cao trình 15700/13000/10700/8000/4000/3000), 10 cờ — **24,71 kg** (25,51) |
| 27 | `TBA-120` | TIẾP ĐỊA GIẾNG | `TĐG-3C` | A | Tiếp địa giếng 3 cọc | 3 ống thép `Φ42-6m` dày 2,3mm (lỗ khoan 10m), dây Φ12 36m+6m, 4 cọc `L63x63x6-2000` — **124,6 kg** |
| 28 | `TBA-120A` | TIẾP ĐỊA GIẾNG | `TĐG-1C` | A | Tiếp địa giếng 1 cọc | 1 ống thép `Φ42-6m` (11,9 kg), dây Φ12 4,8m+3m, 1 khuy, 1 M16-50 — **19,1 kg** |
| 29 | `TBA-121` | TIẾP ĐỊA GIẾNG | `TĐG-6C` | A | Tiếp địa giếng 6 cọc | 6 ống thép `Φ42-6m`, dây Φ12 85m+6m, 4 cọc `L63x63x6-2000` — **208,3 kg** |
| 30 | `TBA-122` | TIẾP ĐỊA GIẾNG | `TĐG-9C` | A | Tiếp địa giếng 9 cọc | 9 ống thép `Φ42-6m`, dây Φ12 125m+6m, 4 cọc `L63x63x6-2000` — **284,8 kg** |
| 31 | `TBA-122A` | TIẾP ĐỊA TRẠM; | `TĐ-(...)` | A | Tiếp địa trạm dạng cọc `TĐ-24/32/38/48/60` | Cọc `L63x63x6 L=2000` cách 4000mm + thanh liên kết `Φ12` + bịt đầu: **372,5 / 498,79 / 594,39 / 753,75 / 944,97 kg** |
| 32 | `TBA-123` | MẶT CẮT - SƠ ĐỒ NGUYÊN LÝ TBA TRÊN CỘT ĐƠN | *(trống)* | A | Cột đơn | Cao trình `9.000 (10.200)` / `7.500 (8.700)` / `4.000` / `1.500` / `00` (ngoặc dùng cho cột 12m) |
| 33 | `TBA-124` | MẶT CẮT - SƠ ĐỒ NGUYÊN LÝ TBA TRÊN CỘT ĐÔI | *(trống)* | A | Cột đôi | Cao trình `12.200 (10.200)` / `10.700 (8.700)` / `4.000` / `1.500` / `00` |
| 34 | `TBA-125` | SĐNL TBA Cột Hình II | *(trống)* | B | Cột hình II | Cao trình `12.200 (10.200)` / `10.700 (8.700)` / `9.200 (7.200)` / `4.000` / `1.500` / `00`, `Pi 2,6` |
| 35 | `TBA-126` | MẶT CẮT - SƠ ĐỒ NGUYÊN LÝ TBA TRÊN CỘT ĐÔI DỌC | *(trống)* | A | Cột đôi dọc | Cao trình `12.200 (10.200)` / `10.700 (8.700)` / `4.000` / `1.500` / `00` |
| 36 | `TBA-127` | MẶT CẮT - SƠ ĐỒ NGUYÊN LÝ TBA TRÊN CỘT SẮT | *(trống)* | A | Cột sắt | Cao trình `10000` / `9000` / `7500` / `4000` / `0,00` (`Xà FCO-CS`, `Xà XĐSTG-CS`, `Xà XĐMBA-CS`) |
| 37 | `TBA-129` | MÓNG THANH CHỐNG MBA | *(trống)* | A | Trạm có thanh chống MBA (`TBA-101`) | Khối BT M150 đá 2x4 `600×600×500 mm = 0,18 m³`, 02 bulông `M18x300` (khoảng cách 400, mép 100, nhô 50, chôn 250) |
| 38 | `TBA-130` | XÀ ĐỠ MBA CỘT SẮT | `XĐMBA-CS` | A | Cột sắt | `2×U160x68-5,0 L=2200`, `2×U80x40-4,5 L=800`, `2×L70x70x7 L=2680` — **164,50 kg** (167,90) |
| 39 | `TBA-131` | XÀ ĐỠ TỦ ĐIỆN CỘT SẮT | *(trống)* | A | Cột sắt | `2×L70x70x7 L=1500` (hình vẽ 1300) + `2×L70x70x7 L=1500`, `2×-6x60 L=175` — **50,53 kg** (51,13) |
| 40 | `TBA-132` | XÀ ĐỠ SỨ TRUNG GIAN TBA CỘT SẮT | `XĐSTG-CS` | A | Cột sắt | `L70x70x7 L=2000`, `L70x70x7 L=940`, `6×L50x50x5 L=70`, `3×L50x50x5 L=300` — **34,34 kg** (35,14) |
| 41 | `TBA-133` | XÀ FCO TBA CỘT SẮT | `XFCO-CS` | A | Cột sắt | `2×L70x70x7 L=2500`, `3×-80x8 L=950`, `2×L70x70x7 L=780` — **66,24 kg** (67,74) |
| 42 | `TBA-134` | XÀ ĐỠ MBA CỘT ĐÔI DỌC | `XĐ_MBA_2-D` | A | Cột đôi dọc | `2×U160x68x5 L=1300`, `2×L80x8 L=1986`, `4×L70x6 L=740`, `2×U100x68x4,5 L=1150` — **157,210 kg** (160,510) |
| 43 | `TBA-135` | XÀ ĐỠ TỦ ĐIỆN CỘT ĐÔI DỌC | `XTĐ-2-D` | A | Cột đôi dọc | `2×L70x70x7 L=800`, `2×L70x70x7 L=450`, `4×M16x700`, `4×M16x100` — **25,827 kg** (chưa mạ 24,834) |
| 44 | `TBA-136` | XÀ ĐỠ SỨ TRUNG GIAN CỘT ĐÔI DỌC | `XĐ_STG_2-D` | A | Cột đôi dọc | `2×L70x70x7 L=1126`, `2×L50x50x5 L=1090`, `L70x70x7 L=1700`, `4×M16x600` — **45,128 kg** (45,928) |
| 45 | `TBA-137` | XÀ FCO CỘT ĐÔI DỌC | `XĐ-FCO-2-D` | A | Cột đôi dọc | `2×L70x70x7 L=2080`, `L50x50x5 L=1169 & 532`, `3×-8x80 L=510` — **49,23 kg** (50,73) |
| 46 | `TBA-138` | CÙM TREO MBA CỘT ĐÔI DỌC | `CMBA_2-D` | A | Cột đôi dọc | `2×-8x80 L=430 (R=105)`, `8×-5x80 L=100`, `4×-6x40 L=500`, `4×M18x550` — **25,6 kg** (27,36) |
| 47 | `TBA-139` | BỐ TRÍ THIẾT BỊ TRONG TỦ ĐIỆN ĐẾN 400 KVA | *(trống)* | B | MBA ≤ 400 kVA | Nóc 1300, thân 1200 (400+800) × cao 1400 × sâu 400, 6Ø35 + 4Ø60, tôn 2mm sơn tĩnh điện |
| 48 | `TBA-139A` | CÁC CHI TIẾT VỎ TỦ ĐẾN 400KVA | *(trống)* | B | MBA ≤ 400 kVA | Cửa trái `-2x390x1270`, cửa phải `-2x790x1270`, cửa trong phải `-2x760x1220`, nóc `1300×510`, bách treo `-4x200x225`, gỗ CT/TI, thanh `L25x3x786` |
| 49 | `TBA-139B` | THÂN TỦ, ĐÁY, VÁCH NGĂN, CỬA TRONG BÊN TRÁI VỎ TỦ ĐẾN 400KVA | *(trống)* | B | MBA ≤ 400 kVA | Thân cao 1255, 45 lỗ Φ14 trên nóc, vách ngăn 40, cửa trong trái `-2x360x1220`, mặt cắt A-A & B-B |
| 50 | `TBA-139C` | BẢN VẼ TỔNG THỂ VỎ TỦ ĐẾN 400KVA | *(trống)* | B | MBA ≤ 400 kVA | Tổng thể 1300×1400×400 (thân 1200), thanh `L25x3x399` & `L25x3x786`, tâm bách treo 760+200 |
| 51 | `TBA-139D` | BẢNG TỔNG KÊ VỎ TỦ ĐẾN 400KVA | *(trống)* | B | MBA ≤ 400 kVA | Phần A Vỏ tủ: **144,171 kg** (21 mục); Phần B Các chi tiết khác: **8,71 kg** (15 mục) |

---

## 4. Đối chiếu 17 tờ hiện tại của chương trình → Tờ mẫu 2026 & Các sai lệch kích thước

| Tờ chương trình cũ | Tờ mẫu 2026 tương ứng | Sai lệch ở chương trình hiện tại | Chuẩn sau khi sửa theo PDF mẫu 2026 |
|---|---|---|---|
| `BV-01` Bìa & DM | *(Không có trong mẫu)* | Liệt kê cố định 17 tờ `BV-01..BV-16B` | Chuyển thành **Tờ bổ sung chương trình (`PL-01`)**, liệt kê động đúng các tờ mẫu `TBA-xxx` / `DZTA-xxx` theo cấu hình đang chọn. |
| `BV-02` Mặt bằng | *(Không có trong mẫu)* | Mang ký hiệu `BV-02` như hồ sơ chính | Giữ là **Tờ bổ sung chương trình (`PL-02`)**, ghi rõ không thuộc bộ mẫu 2026. |
| `BV-03` Mặt đứng | Đã tích hợp trong `TBA-123`..`TBA-127` | Tách riêng, dùng cao trình tự đặt | Đưa mặt cắt/mặt đứng + SĐNL đúng biến thể cột vào `TBA-123`..`TBA-127`; giữ Mặt đứng 2D chi tiết là tờ bổ sung (`PL-03`) nếu cần tham khảo. |
| `BV-04` Nguyên lý | `TBA-123` (Cột đơn), `TBA-124` (Cột đôi), `TBA-125` (Cột II), `TBA-126` (Đôi dọc), `TBA-127` (Cột sắt) | Dùng 1 tờ chung cho mọi kiểu cột | Tách chọn đúng 1 tờ theo kiểu trạm, giữ nguyên cao trình mẫu (VD Cột đơn `9.000 (10.200)` / `7.500 (8.700)` / `4.000` / `1.500` / `00`). |
| `BV-05` Tiếp địa MB | `TBA-120` (`TĐG-3C`), `TBA-120A` (`TĐG-1C`), `TBA-121` (`TĐG-6C`), `TBA-122` (`TĐG-9C`), `TBA-122A` (`TĐ-(...)`) | Chỉ vẽ `LR-6..12`, không có tiếp địa giếng `TĐG-1C/3C/6C/9C` và bảng 5 cấp `TĐ-24..60` | Bổ sung các lựa chọn tiếp địa mẫu (`TĐG-1C/3C/6C/9C`, `TĐ-24/32/38/48/60`) và hiển thị đúng tờ `TBA-120..122A` tương ứng (với `LR-6..12` cũ ghi rõ tham chiếu `TBA-122A` hoặc cảnh báo chưa có tờ mẫu riêng). |
| `BV-06` Đấu TĐ cột | `TBA-118` (12m), `TBA-119` (14m), `TBA-119A` (16m) | Dùng 1 tờ chung, số liệu tự tính | Chọn đúng tờ theo chiều cao cột (`≤12m → TBA-118`, `14m → TBA-119`, `≥16m → TBA-119A`) với đúng bảng kê (`19,55 / 21,60 / 24,71 kg`) và cao trình cờ nối đất. |
| `BV-07` Tủ HT & `BV-08` Vỏ tủ | `TBA-139`, `TBA-139A`, `TBA-139B`, `TBA-139C`, `TBA-139D` (chỉ ≤400kVA) | Gộp vào 2 tờ, tự suy kích thước `1050×1150×400` và tự scale khối lượng cho cả >400kVA | Khi `MBA ≤ 400kVA`: hiển thị đủ 5 tờ mẫu `TBA-139`..`TBA-139D` (nóc 1300, thân 1200×1400×400, vỏ tủ `144,171 kg` + chi tiết khác `8,71 kg`). Khi `MBA > 400kVA`: **cảnh báo rõ chưa có bản vẽ mẫu**, không mượn kích thước tủ 400kVA. |
| `BV-09` Xà MBA | **Tách 2 tờ riêng:** `TBA-101` (`TC-MBA`) + `TBA-108`/`108A`/`109`/`110`/`110A`/`130`/`134` | Gộp Xà MBA + Thanh chống vào 1 tờ; tự suy `U140x62 L=3000`, `U100 L=4400`, `130,18 kg` | Tách riêng `TBA-101` (`U160x68x5 L=4000`, `71,79 kg`) và đúng tờ Xà đỡ MBA theo biến thể cột + chiều cao cột (`U160x64x5,5` / `U160x68x5`, đúng kích thước & bảng kê PDF). |
| `BV-10` Xà FCO | `TBA-102` (Đôi), `TBA-103` (Đơn), `TBA-103A` (Đơn 16m), `TBA-104` (Cột II), `TBA-133` (Cột sắt), `TBA-137` (Đôi dọc) | Tự suy **`L80×80×8 L=1430`** (1 thanh) & `L50x5 L=506` | Sửa đúng **`2×L70x70x7 L=1850`** (cột đôi `TBA-102` & cột đơn `TBA-103`/`103A`), `L=3000` (cột II `TBA-104`), `L=2500` (cột sắt `TBA-133`), `L=2080` (đôi dọc `TBA-137`) với đúng đoạn chia lỗ & bảng kê. |
| `BV-11` Xà CSV | **Tách riêng:** Xà sứ trung gian (`DZTA - 105`, `DZTA - 106`, `TBA-107`, `TBA-132`, `TBA-136`) + Thanh đỡ CSV (`TBA-117`) | Gộp thành 1 tờ `XSĐ-CSV` với `L70x70x7 L=1660` tự suy | Tách đúng tờ Xà đỡ sứ trung gian theo biến thể cột (`1350/1126/3000/2000`) và tờ riêng `TBA-117` (`TĐ-CSV`: `3×L50x50x5 L=350`, `4,1 kg`). |
| `BV-12` Xà đỉnh | *(Không có trong bộ 51 tờ mẫu TBA 2026)* | Mang mã `BV-12` trong bộ tờ chính | Chuyển thành **Tờ bổ sung chương trình (`PL-04`)** nếu người dùng cấu hình xà đỉnh đường dây, ghi rõ không thuộc bộ 51 tờ mẫu TBA. |
| `BV-13` Xà đỡ tủ | `TBA-114` (Đôi), `TBA-115` (Đơn), `DZTA - 115A` (Đơn 16m), `TBA-116` (Cột II), `TBA-131` (Cột sắt), `TBA-135` (Đôi dọc) | Tự suy **`L63×63×6`** (`840/620`, `19,6 kg`) | Sửa đúng **`L70x70x7`** theo từng biến thể (`840×4` / `800+450` / `800+480` / `3020` / `1500` / `800+450`) và đúng bảng kê PDF. |
| `BV-14` Cổ dê/Cùm | `TBA-111` (Đôi), `TBA-112` (Đơn), `TBA-112A` (Đơn 16m), `TBA-113` (Cột II), `TBA-138` (Đôi dọc) | Tự suy `-8×60 L=640`, `L63×63×6 L=700`, `19,58 kg` | Sửa đúng Côlie `-8x80 L=430/460`, tấm tăng cường `-5x80 L=100`, tấm ốp `-6x40 L=500`, móc treo U `MT6`, tăng đơ `φ18 L=400`, đúng khối lượng PDF (`22,02..26,25 kg`). |
| `BV-15` Móng cột | `TBA-129` (**MÓNG THANH CHỐNG MBA**) | Gộp chung móng cột `MT-5`/`MTD-5` với móng thanh chống `1100×500×900 (0,34m³)` tự suy | Tách riêng tờ mẫu **`TBA-129`** (`600×600×500 mm = 0,18 m³` BT M150 đá 2x4 + 2 bulông `M18x300`); giữ móng cột `MT-5/MTD-5` là tờ bổ sung chương trình (`PL-05`). |
| `BV-16A` / `BV-16B` KL Điện & XD | *(Không có trong bộ 51 tờ mẫu)* | Gán mã `BV-16A/B` | Chuyển thành **Tờ bổ sung chương trình (`PL-06A`, `PL-06B`)**, đồng bộ khối lượng thép với bảng kê mẫu. |

---

## 5. Ma trận chọn tờ mẫu tự động theo cấu hình người dùng

| Kiểu trạm (`station_type`) | Thanh chống & Móng | Xà FCO | Xà STG | Xà MBA | Cùm MBA | Xà tủ | Thanh CSV | Dây TĐ cột (12/14/16m) | Tiếp địa | SĐNL | Vỏ tủ (≤400 / >400kVA) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `treo_1cot` (Cột đơn ≤14m) | `TBA-101`, `TBA-129` | `TBA-103` | `DZTA - 106` | `TBA-109` | `TBA-112` | `TBA-115` | `TBA-117` | `TBA-118` / `119` | `TBA-120..122A` | `TBA-123` | `TBA-139..139D` / Cảnh báo |
| `treo_1cot` (Cột đơn ≥16m) | `TBA-101`, `TBA-129` | `TBA-103A` | `DZTA - 106` | `TBA-110A` | `TBA-112A` | `DZTA - 115A` | `TBA-117` | `TBA-119A` | `TBA-120..122A` | `TBA-123` | `TBA-139..139D` / Cảnh báo |
| `treo_cot_doi_ngang_16m` (Cột đôi ≤14m) | `TBA-101`, `TBA-129` | `TBA-102` | `DZTA - 105` | `TBA-108` | `TBA-111` | `TBA-114` | `TBA-117` | `TBA-118` / `119` | `TBA-120..122A` | `TBA-124` | `TBA-139..139D` / Cảnh báo |
| `treo_cot_doi_ngang_16m` (Cột đôi ≥16m) | `TBA-101`, `TBA-129` | `TBA-102` | `DZTA - 105` | `TBA-108A` | `TBA-111` | `TBA-114` | `TBA-117` | `TBA-119A` | `TBA-120..122A` | `TBA-124` | `TBA-139..139D` / Cảnh báo |
| `treo_2cot_hinh2` (Cột hình II) | *(Không dùng TC-MBA)* | `TBA-104` | `TBA-107` | `TBA-110` | `TBA-113` | `TBA-116` | `TBA-117` | `TBA-118` / `119` / `119A` | `TBA-120..122A` | `TBA-125` | `TBA-139..139D` / Cảnh báo |
| `treo_cot_doi_doc` (Cột đôi dọc) | `TBA-101`, `TBA-129` | `TBA-137` | `TBA-136` | `TBA-134` | `TBA-138` | `TBA-135` | `TBA-117` | `TBA-118` / `119` / `119A` | `TBA-120..122A` | `TBA-126` | `TBA-139..139D` / Cảnh báo |
| `treo_cot_sat` (Cột sắt) | *(Không dùng TC-MBA)* | `TBA-133` | `TBA-132` | `TBA-130` | *(Không có tờ riêng)* | `TBA-131` | `TBA-117` | `TBA-118` / `119` / `119A` | `TBA-120..122A` | `TBA-127` | `TBA-139..139D` / Cảnh báo |
| `gian_2cot` / `bet_kiosk` | **Chưa có tờ mẫu trong bộ 51 trang 2026** — cảnh báo rõ, không gán mã `TBA-101..139D` giả | — | — | — | — | — | — | — | `TBA-120..122A` (nếu chọn) | Cảnh báo | `TBA-139..139D` (nếu ≤400kVA) / Cảnh báo |
