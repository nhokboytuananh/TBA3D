# KIỂM KÊ SAI KHÁC & CHUẨN HOÁ 51 TỜ BẢN VẼ MẪU EVNCPC / PC QUẢNG NGÃI 2026

- **Nguồn chuẩn duy nhất**: `ban ve TBA 2026.pdf` (51 trang PDF = 50 mã bản vẽ duy nhất `TBA-101` .. `TBA-139D`; trang 18 là bản trùng thiếu bảng kê của trang 17 `TBA-113`).
- **Mốc đối chiếu trước sửa**: `v2.5.0 · 55f1c25` trên nhánh `main` (`nhokboytuananh/TBA3D`).
- **Nguyên tắc chuẩn hoá áp dụng từ `v2.6.0`**:
  1. File mẫu 51 trang là **chuẩn hình học và trình bày duy nhất**. Bãi bỏ hướng vẽ thiết bị theo ảnh thực tế ngoài hiện trường (lưới tản nhiệt, cánh gió, ô kính, tam giác cảnh báo, màu dây pha, màu đường kích thước…) ở mọi vị trí mà trang mẫu tương ứng không vẽ.
  2. Toàn bộ 50 tờ mẫu và tờ bổ sung kỹ thuật hiển thị **trắng–đen thuần kỹ thuật A3** (`#000000` trên nền `#ffffff`), không màu trang trí (bỏ cyan kích thước, đỏ tâm/khung tên, xanh/đỏ/lục dây điện, nền xám khung ghi chú và nền kẻ sọc bảng kê không có trong mẫu).
  3. Căn chỉnh vùng đặt hình, bảng kê, ghi chú và khung tên A3 khớp tọa độ tương đối theo từng nhóm trang mẫu để vượt qua kiểm tra chồng hình bán trong suốt (overlay check).
  4. **Giữ nguyên 100% số liệu & bất thường gốc của mẫu** đã ghi nhận trong `docs/doi-chieu-ban-ve-mau-2026.md`, tuyệt đối không tự ý sửa số liệu của mẫu.
  5. Tờ bổ sung chương trình (`PL-01`..`PL-06B`) ghi nhãn minh bạch `BẢN VẼ BỔ SUNG CHƯƠNG TRÌNH (NGOÀI BỘ MẪU 51 TỜ 2026)`; biến thể ngoài mẫu (tủ > 400 kVA, trạm giàn, trạm bệt/kiosk) chỉ giữ tờ cảnh báo giới hạn `CB-01`/`CB-02`.

---

## 1. Kiểm chứng phủ đủ 50/50 tờ mẫu trên mọi cấu hình hỗ trợ

| Cấu hình trạm | Cao cột hỗ trợ | Tiếp địa mẫu | Tủ hạ thế | Các mã tờ mẫu kích hoạt |
|---|---|---|---|---|
| **Cột đơn BTLT** (`treo_1cot`) | 12m, 14m, 16m | TĐG-1C/3C/6C/9C, TĐ-24..60 | ≤400 kVA (TBA-139..139D) / >400 kVA (CB-02) | `TBA-101`, `TBA-103`/`103A`, `DZTA-106`, `TBA-109`/`110A`, `TBA-112`/`112A`, `TBA-115`/`DZTA-115A`, `TBA-117` (khi `la_mount=mba_lid`), `TBA-118`/`119`/`119A`, `TBA-120..122A`, `TBA-123`, `TBA-129`, `TBA-139..139D` |
| **Cột đôi ngang BTLT** (`treo_cot_doi_ngang_16m`) | 12m, 14m, 16m | nt | nt | `TBA-101`, `TBA-102`, `DZTA-105`, `TBA-108`/`108A`, `TBA-111`, `TBA-114`, `TBA-117`, `TBA-118..119A`, `TBA-120..122A`, `TBA-124`, `TBA-129`, `TBA-139..139D` |
| **Cột hình II (Pi 2,6)** (`treo_2cot_hinh2`) | 12m, 14m, 16m | nt | nt | `TBA-104`, `TBA-107`, `TBA-110`, `TBA-113`, `TBA-116`, `TBA-117`, `TBA-118..119A`, `TBA-120..122A`, `TBA-125`, `TBA-139..139D` *(không dùng `TBA-101`, `TBA-129`)* |
| **Cột đôi dọc BTLT** (`treo_cot_doi_doc`) | 12m, 14m, 16m | nt | nt | `TBA-101`, `TBA-137`, `TBA-136`, `TBA-134`, `TBA-138`, `TBA-135`, `TBA-117`, `TBA-118..119A`, `TBA-120..122A`, `TBA-126`, `TBA-129`, `TBA-139..139D` |
| **Trụ / Cột sắt** (`treo_cot_sat`) | 12m, 14m, 16m | nt | nt | `TBA-133`, `TBA-132`, `TBA-130`, `TBA-131`, `TBA-117`, `TBA-118..119A`, `TBA-120..122A`, `TBA-127`, `TBA-139..139D` *(không dùng `TBA-101`, `TBA-129`)* |
| **Trạm giàn 2 cột / Bệt Kiosk** (`gian_2cot`, `bet_kiosk`) | — | nt | nt | `CB-01` (cảnh báo chưa có tờ kết cấu mẫu) + tờ tiếp địa mẫu + `TBA-139..139D` (nếu ≤400 kVA) hoặc `CB-02` (>400 kVA) |

- **Kết quả kiểm tra phủ catalog**: **50 / 50 tờ mẫu duy nhất** đều có thể kích hoạt qua tổ hợp cấu hình hợp lệ (0 tờ bị bỏ sót).

---

## 2. Bảng kiểm kê sai khác trước sửa (`55f1c25`) và phương án chuẩn hoá (`v2.6.0`)

| Nhóm tờ & Trang PDF | Sai khác phát hiện ở mốc `55f1c25` so với PDF mẫu | Chuẩn hoá áp dụng trong `v2.6.0` |
|---|---|---|
| **Toàn bộ 50 tờ mẫu** (`TBA-101`..`TBA-139D`) | (1) Chế độ `paper` tô màu cyan kích thước, đỏ đường tâm & số bản vẽ, xám nền bảng kê & thép, đóng khung xám quanh `Ghi chú:`. (2) Khung tên rộng `576×144` lệch kích thước mẫu (`~486×122`). (3) Bảng kê bị ép lên góc trên-phải `y=46` mọi tờ. | Chuyển toàn bộ tờ mẫu sang **trắng–đen thuần (`#000` / `#fff`)**, bỏ tô màu & bỏ khung hộp `Ghi chú:`, thu chuẩn khung tên `486×122` khớp mẫu, đặt lại tọa độ vùng hình/BOM/Ghi chú theo đúng từng nhóm trang PDF. |
| **Thanh chống MBA**: `TBA-101` (tr.1) | Chi tiết 3, Chi tiết 2, Bulong U xếp dọc ở cột giữa trong khi mẫu xếp **hàng ngang phía trên-phải** (`y≈150..290`), Bảng kê nằm giữa-phải (`y≈305`), Ghi chú nằm ngay dưới Bảng kê (`y≈510`). | Xếp hàng ngang Chi tiết 3 → Chi tiết 2 → Bulong U 14-200-90 trên-phải, đặt Bảng kê ở giữa-phải và Ghi chú không khung phía dưới khớp tr.1. |
| **Xà FCO**: `TBA-102` (tr.2), `TBA-103` (tr.3), `TBA-103A` (tr.4), `TBA-104` (tr.5), `TBA-133` (tr.41), `TBA-137` (tr.45) | Bảng kê đặt đỉnh phải (`y=46`) đè vị trí Chi tiết 2/3/4 (tr.2-4,45) hoặc Tấm ốp bắt sứ 2 (tr.5); nhãn tiêu đề chi tiết tự nối dài chuỗi `(MẶT TRÊN — L70x70x7...)` không theo cách ghi gọn của mẫu. | Đặt Chi tiết 2, 3, 4 (hoặc Tấm ốp 2 trên `TBA-104`) ở vùng trên-phải, Bảng kê ở giữa-phải (`y≈310..380`) và Ghi chú ngay dưới; chuẩn hoá nhãn chi tiết ngắn gọn đúng mẫu. |
| **Xà STG**: `DZTA-105` (tr.6), `DZTA-106` (tr.7), `TBA-107` (tr.8), `TBA-132` (tr.40), `TBA-136` (tr.44) | Tương tự nhóm FCO: Bảng kê bị đẩy lên đỉnh phải; `TBA-107` có 3 sứ đứng tô thực tế trong khi mẫu tr.8 chỉ vẽ mặt đứng xà & 2 cột BTLT sạch. | Đưa Cô li ê / Tấm ốp lên trên-phải, Bảng kê xuống giữa-phải và Ghi chú ngay dưới; đơn giản hoá đúng nét mẫu tr.6–8, 40, 44. |
| **Xà MBA**: `TBA-108` (tr.9), `TBA-108A` (tr.10), `TBA-109` (tr.11), `TBA-110` (tr.12), `TBA-110A` (tr.13), `TBA-130` (tr.38), `TBA-134` (tr.42) | (1) `TBA-108/109/130/134` vẽ cả thân MBA thực tế có cánh tản nhiệt & sứ xuyên trong khi tr.9 mẫu chỉ vẽ **hình thang phần đáy thùng MBA ghi chữ `MBA`** (tr.38 cột sắt không vẽ thùng MBA). (2) Bảng kê ở đỉnh phải thay vì giữa-phải (`y≈430`), Ghi chú ở dưới BOM thay vì **góc dưới-trái** (`y≈690`). | Thay MBA thực tế bằng hình đáy thang `MBA` đúng tr.9 (bỏ thùng MBA trên `TBA-130` đúng tr.38); đặt Thanh chống giữa-trên, Chi tiết 2/4/5/7 trên-phải, Bảng kê giữa-phải, Ghi chú góc dưới-trái khớp tr.9–13, 38, 42. |
| **Cùm giữ MBA**: `TBA-111` (tr.14), `TBA-112` (tr.15), `TBA-112A` (tr.16), `TBA-113` (tr.17/18), `TBA-138` (tr.46) | Chi tiết Côlie, Chi tiết 2/3/5 bị dồn về cột giữa-trái, Bảng kê bị đẩy lên đỉnh phải và Ghi chú nằm dưới BOM thay vì **góc dưới-trái** như tr.14–17. | Đặt lắp ráp bên trái, Ghi chú góc dưới-trái, Côlie giữa-trên, Chi tiết 3/2/5 trên-phải, Bảng kê giữa-phải ngay trên khung tên khớp tr.14–17, 46. |
| **Xà đỡ tủ**: `TBA-114` (tr.19), `TBA-115` (tr.20), `DZTA-115A` (tr.21), `TBA-116` (tr.22), `TBA-131` (tr.39), `TBA-135` (tr.43) | Khớp nhóm Bảng kê trên-phải & Ghi chú giữa-phải như tr.19–22, 39, 43 nhưng còn màu cyan/đỏ và đóng khung hộp Ghi chú. | Chuyển thuần trắng–đen, bỏ khung Ghi chú, chỉnh tỷ lệ lắp ráp và khai triển thanh xà khớp tr.19–22, 39, 43. |
| **Thanh đỡ CSV**: `TBA-117` (tr.23) | **Sai khác lớn do hướng thực tế cũ**: tự vẽ thêm 3 chống sét van lớn có tán, dây nối cao áp, dây tiếp địa xanh và 4 nhãn `Sứ hạ áp`, `Sứ cao áp`, `3×CSV (LA-18kV)`, `Dây nối đất CSV` — **tr.23 mẫu hoàn toàn KHÔNG CÓ**. Bảng kê đặt lệch góc trên-phải thay vì chính giữa tờ. | Gỡ bỏ toàn bộ 3 CSV, dây dẫn và 4 nhãn ngoài mẫu; chỉ giữ phần nắp MBA cắt ngang + 2 sứ cơ bản + thanh đỡ CSV + đúng 2 nhãn `Nắp máy biến áp` & `Thanh đỡ CSV`, chi tiết `350` (`2 lỗ φ 20`) bên phải, Bảng kê căn giữa tờ, Ghi chú dưới-trái khớp tr.23. |
| **Hệ dây nối tiếp địa trụ**: `TBA-118` (tr.24), `TBA-119` (tr.25), `TBA-119A` (tr.26) | Thứ tự cột phải bị ngược: chương trình đặt Bảng kê trên Ghi chú, còn tr.24–26 mẫu đặt **Sơ đồ đấu nối CSV trên-phải → Ghi chú giữa-phải → Bảng kê dưới-phải** ngay trên khung tên. | Đảo đúng thứ tự Sơ đồ CSV (trên-phải) → Ghi chú không khung (giữa-phải) → Bảng kê (dưới-phải), 3 tuyến dây nối đất dàn đều bên trái + hộp `CHI TIẾT CỜ NỐI ĐẤT` giữa-trên khớp tr.24–26. |
| **Tiếp địa giếng & trạm**: `TBA-120` (tr.27), `TBA-120A` (tr.28), `TBA-121` (tr.29), `TBA-122` (tr.30), `TBA-122A` (tr.31) | Nhóm giếng (tr.27–30): mặt bằng bị đẩy sang trái, Bảng kê ở đỉnh phải thay vì dưới-phải, Ghi chú ở phải thay vì góc dưới-trái. `TBA-122A` (tr.31): còn màu đỏ/xanh và đóng khung Ghi chú. | Đặt Mặt bằng giữa-trên, Rãnh tiếp địa & Cọc ống giữa-trái, Hàn nối & Dây gốc giữa-phải, Bảng kê dưới-phải, Ghi chú góc dưới-trái không khung (tr.27–30); `TBA-122A` thuần trắng–đen với 5 bảng kê xếp dọc cột phải khớp tr.31. |
| **Mặt cắt & SĐNL**: `TBA-123` (tr.32), `TBA-124` (tr.33), `TBA-125` (tr.34), `TBA-126` (tr.35), `TBA-127` (tr.36) | **Sai khác lớn do hướng thực tế cũ**: vẽ tủ điện có lá sách, ô kính, tam giác cảnh báo điện, cáp thò đáy; vẽ biển cấm trèo trên cột; tô đỏ/xanh dương/xanh lá cho SĐNL; thêm nhãn ngoài mẫu `A, B, C (22kV)`, `N (TĐLV)`, `A, B, C, N (0,4kV)`. Trên `TBA-125` (tr.34) tự thêm tiêu đề `SƠ ĐỒ NGUYÊN LÝ TBA` và ghi `MẶT CẮT A-A` thay vì `A-A`. | Chuyển 100% trắng–đen; vẽ tủ hạ thế dạng hình chữ nhật chuẩn kỹ thuật (`TỦ ĐIỆN HẠ THẾ` hoặc ô tay nắm gọn trên `TBA-125`), MBA cánh sọc dọc đơn giản, cột sạch; bỏ toàn bộ nhãn pha/màu tự thêm; `TBA-125` dùng nhãn `A-A`, khung nét đứt và lời chuẩn tr.34; `TBA-123/124/126/127` dùng lời chuẩn & khung bảng nét liền tr.32–33, 35–36. |
| **Móng thanh chống**: `TBA-129` (tr.37) | Còn màu cyan kích thước và nền xám thép; vị trí hình & khối lượng nhìn chung sát tr.37. | Chuyển thuần trắng–đen, tinh chỉnh tỷ lệ và lề khớp tr.37. |
| **Vỏ tủ ≤ 400 kVA**: `TBA-139` (tr.47), `TBA-139A` (tr.48), `TBA-139B` (tr.49), `TBA-139C` (tr.50), `TBA-139D` (tr.51) | (1) `TBA-139` (tr.47) tự chèn chữ ngoài mẫu vào trong tủ (`Wh 3P`, `RF`, `HỘP THỬ NGHIỆM`, `3×TI...`, `Thanh cái đồng...`, `A/B/C/N`, `AT1..AT4`, `THANH NỐI ĐẤT...`). (2) `TBA-139C` (tr.50) vẽ sai mẫu do có **ô kính công tơ, tam giác cảnh báo `TỦ ĐIỆN HẠ THẾ 0,4kV`, khe gió lá sách đáy cửa và cáp thò đáy** — tr.50 hoàn toàn không có. (3) `TBA-139A/B` có chấm tròn đỏ `Φ3`, nền xám, khung hộp Ghi chú. | (1) `TBA-139`: gỡ bỏ toàn bộ chữ ngoài mẫu trong lòng tủ, bổ sung đủ chuỗi kích thước 2 mặt cắt bên (`30/120/69/130/10`, `45/100/75/1240`, `760/88/200/208/238/96/92/15/1080`), bỏ khung Ghi chú. (2) `TBA-139C`: vẽ đúng mặt trước 2 cánh cửa phẳng, nóc `1300`, 2 tay nắm khóa, đường thanh ngang & mũi tên `Thanh L25x3x399`, `Thanh L25x3x786`, bỏ sạch ô kính/lá sách/tam giác cảnh báo/cáp đáy. (3) `TBA-139A/B/D`: thuần trắng–đen, không khung Ghi chú, căn vùng khớp tr.48/49/51. |
| **Tờ bổ sung & Cảnh báo**: `PL-01..PL-06B`, `CB-01`, `CB-02` | `PL-02/03/04/06A/06B` còn màu nhấn ở chế độ `paper`, cần nhấn rõ nhãn bổ sung ngoài bộ mẫu 51 tờ. | Chuyển đồng bộ trắng–đen chuẩn kỹ thuật A3 ở chế độ giấy in, đóng nhãn rõ `TỜ BỔ SUNG CHƯƠNG TRÌNH (NGOÀI BỘ MẪU 51 TỜ 2026)`, không dùng số hiệu `TBA-xxx`; giữ `CB-01`/`CB-02` cho trạm giàn/kiosk và tủ > 400 kVA. |

---

## 3. Bất thường của bộ PDF mẫu gốc được giữ nguyên (không tự ý sửa)

Mọi bất thường trong file gốc `ban ve TBA 2026.pdf` đã ghi tại mục 5 của `docs/doi-chieu-ban-ve-mau-2026.md` đều được **bảo toàn nguyên trạng** trong dữ liệu và bản vẽ xuất ra:
1. **Trang 18 (`TBA-113`)**: bản trùng thiếu bảng kê của trang 17 → chương trình chỉ hiển thị 1 tờ đầy đủ của trang 17.
2. **`TBA-104` (tr.5)**: khung tên ghi ký hiệu `XĐS-TG-II` dù tên bản vẽ là `XÀ ĐỠ FCO CỘT II` → giữ nguyên.
3. **`TBA-117` (tr.23)**: dòng 2 bảng kê ghi `Bu lông M16` nhưng cột quy cách ghi `M8` → giữ nguyên.
4. **`TBA-120`/`121`/`122` (tr.27, 29, 30)**: tên chi tiết ghi `2,5m` nhưng quy cách ghi `L63x63x6 -2000` (11,440 kg/cọc = cọc 2,0m) → giữ nguyên.
5. **`TBA-129` (tr.37)**: hình vẽ `600×600×500` (= 0,18 m³), ghi chú góc phải ghi `0,18 m³` → giữ nguyên.
6. **`TBA-131` (tr.39)**: hình khai triển thanh xà ghi tổng `1300`, bảng kê ghi `1500` → giữ nguyên cả hai.
7. **`TBA-135` (tr.43)**: bảng kê tổng chưa mạ ghi `20,76` lớn hơn đã mạ `19,99` → giữ nguyên.


---

## 5. Cập nhật Nghiệm thu Độc lập Vòng 2–3–4 (`v2.7.0`)

- **Vòng 2 — Đối chiếu hình học đủ 50/50 tờ duy nhất** (trang 17 & 18 trùng số `TBA-113` được ghi rõ):
  - Đã kết xuất toàn bộ 50 tờ duy nhất từ đúng cấu hình sinh ra chúng (không còn thiếu tờ nào), dựng ảnh song song & ảnh chồng bán trong suốt đỏ/xanh ở cùng khung A3 `1320×840`, và đối chiếu trực quan 100% trên 5 bảng tổng hợp liên hoàn.
  - Phát hiện và sửa **22 tờ còn lệch vị trí bảng kê/ghi chú/trục hình** (`TBA-103`, `TBA-103A`, `DZTA-105`, `DZTA-106`, `TBA-107`, `TBA-110`, `TBA-113`, `TBA-115`, `DZTA-115A`, `TBA-116`, `TBA-123`, `TBA-124`, `TBA-126`, `TBA-129`, `TBA-130`, `TBA-131`, `TBA-132`, `TBA-133`, `TBA-134`, `TBA-136`, `TBA-139A`, `TBA-139B`).
  - **Khôi phục 100% chuỗi kích thước lỗ phụ trên `TBA-139A` (tr.48, IoU `0,854 → 0,968`) và `TBA-139B` (tr.49, IoU `0,946 → 0,957`)** theo ảnh PDF gốc 260 DPI — bãi bỏ hoàn toàn việc lược gọn lỗ phụ ở phiên bản trước:
    - `TBA-139A`: đủ `90/40`, `70|80|80|80|70`, `90/30/5`, `15`, `50/23`, `365|365`, `60/10`, `183|183|183`, `25|25`, `143|457|457|143`, nóc `255/150/121/50/77/60/100/510`, bách treo `Φ40/22/200/4/20/80/60`, tấm phíp `12/62/35|65|65|35/22|53|53|22`, tấm gỗ công tơ `72|250|72` & `100|250|100`, tấm gỗ TI `4Φ10/350/394/150/190`, lề tủ `38/20/4/56/16`, chốt lề `110/Φ8/25`, lề cửa trong `35/20`, thanh lắp ATN `15/2Φ8/764/786` và chi tiết chốt bản lề `Φ8.2/Φ14/Φ16/15|40|15`.
    - `TBA-139B`: đủ `22x50=1100`, `21x50=1050`, `25/50/23/35/102`, `45LỗΦ14`, `300/575/150/255/130/20`, `60|45|60|45|60`, `140|80|70|80|70|80|70|80`, `LỗΦ8x25`, `17/35/764`, đáy `1204/200/12/140/Φ35/Φ14/399/799`, cửa trong trái `90/40`, `55|80|80|80|55`, `50/23/60/10/25|25`, `143|457|457|143`, `143|914|143`, `333|565`, cạnh bên `10/510|40|100|40`, chi tiết `9d` khoanh tròn (`65/40/50`), và đầy đủ mặt cắt vỏ `A-A`, `B-B`.
- **Vòng 3 — Nội dung, xuất PDF/DXF đa cấu hình & cố định Excel 17 sheet**:
  - Xác nhận 4 cấu hình xuất PDF A3 vector (`420,0 × 297,0 mm`, `0` ảnh raster, `5.599–6.333` nét vector, `30.550–33.831` ký tự chọn được) và DXF tỷ lệ `1:1 mm` (`$DIMLFAC=1.0`): cột đơn 12m (22 tờ), hình II 12m (20 tờ), trụ sắt 12m (19 tờ), đôi dọc 14m (21 tờ); xác nhận `CB-01`/`CB-02` đúng giới hạn.
  - Sửa nguyên nhân lệch 16/17 sheet Excel trong `engine/exporters.py`: luôn sinh sheet thứ 17 `Do_thi_phu_tai` kể cả khi chưa có danh sách phụ tải chi tiết (`17/17` sheet ở mọi cấu hình, `0` sheet khoá, `704–722` ô nhập mở khoá, `1.390–1.445` công thức sống, `0` lỗi công thức); xác nhận Word `TM1` & `TM2` xuất OOXML hợp lệ.
- **Vòng 4 — Giao diện sáng đủ 6 tab Desktop & Mobile 390px**:
  - Tăng độ hiện diện họa tiết vector đường dây/cột điện (`evncpc-light-backdrop.svg`) ở vùng trống mà không che chữ và không phủ lên tờ vẽ 2D CAD; sửa tương phản dòng `Đối chiếu số liệu` trên tab Đồ thị phụ tải (`#cbd5e1 → #1e293b`); xác nhận `0 px` tràn ngang trên đủ 6 tab Desktop & Mobile `390px`, `0` lỗi console/page/network, chuyển đổi cấu hình trụ sắt cập nhật nhất quán 3D/2D/VTTB/Dự toán.

---

## 6. Chuyển kiến trúc Trích xuất Vector Trực tiếp từ PDF Mẫu 51 Trang & Nền Ảnh Điện Lực Sống Động (`v2.8.0`)

- **Phương pháp bản vẽ mẫu 100% y như đúc**:
  - Bãi bỏ việc vẽ lại bằng tay 50 tờ mẫu `TBA-101..TBA-139D`. Toàn bộ 50 tờ duy nhất được trích xuất trực tiếp thành SVG vector chuẩn từ `ban ve TBA 2026.pdf` qua PyMuPDF (`text_as_path=True` nhằm bảo toàn chính xác 100% phông chữ TCVN3 `.VnTime`/`.VnAvantH` trên mọi trình duyệt không cài phông hệ thống), lưu nén trước tại `web/assets/samples/<MA_TO>.svg.gz` kèm `manifest.json` (trang 18 trùng `TBA-113` giữ ghi chú, bảo toàn nguyên trạng cả 7 bất thường gốc của mẫu).
  - **Tối ưu dung lượng & tải lười**: làm tròn tọa độ glyph `3` chữ số / nét vẽ `2` chữ số, nén lại ảnh bảng kê OLE nhúng trong một số trang PDF sang PNG 4 mức xám độ phân giải gốc (giảm ~10×, sắc nét hơn JPEG gốc), nén gzip mức 9. Tổng dung lượng 50 tờ giảm từ **`52,41 MB` (gốc) → `23,13 MB` (tối ưu) → `7,30 MB` (`.svg.gz`)**, trung bình **`149,5 KB/tờ`** (riêng nhóm tủ điện `TBA-139..139D` thuần vector `0` ảnh raster, chỉ `67,1–94,7 KB/tờ`).
  - Frontend (`web/js/sampleSvgLoader.js`) **tải lười theo tờ đang xem** (`0` yêu cầu SVG khi mới mở tab 3D), lưu bộ nhớ đệm `Map` + prefetch tối đa 2 tờ kề khi trình duyệt rảnh; server (`server.py` + `vercel.json`) phục vụ `/api/sample-svg/{sheet_id}` với `Content-Encoding: gzip` và `Cache-Control: public, max-age=31536000, immutable`.
  - **Xuất PDF A3 vector**: trình duyệt gửi danh sách tham chiếu nhẹ `{"sample_id": "TBA-xxx"}` (`~1,3–1,6 KB`), backend (`engine/exporters.py`) đọc trực tiếp lớp vector mẫu từ đĩa, xuất chuẩn ISO A3 `420,0 × 297,0 mm` không viền thừa (`2,95–3,91 MB/bộ`, an toàn dưới giới hạn `4,5 MB` của Vercel Serverless).
  - **Giới hạn DXF còn lại**: tệp `.dxf` vẫn sử dụng bộ sinh hình học tham số tỉ lệ `1:1 mm` (`$DIMLFAC = 1.0`) thay vì chuyển đổi trực tiếp từ PDF mẫu (đã ghi chú rõ trên nút/menu xuất và mục Hướng dẫn).
- **Ảnh nền điện lực thực sống động (`evncpc-power-bg.webp`)**:
  - Nguồn & quyền sử dụng: biên tập trực tiếp từ ấn phẩm nhận diện thương hiệu EVNCPC — Công ty Điện lực Quảng Ngãi do người dùng cung cấp trong dự án (`web/assets/brand/evncpc-banner-ref.jpg`), giữ trọn hình trụ sở PC Quảng Ngãi, công nhân điện lực, 3 cột điện cao thế hoàng hôn và sóng xanh–vàng EVN, lược sạch khối chữ CSKH/email/website giữa khung và tối ưu thành `web/assets/brand/evncpc-power-bg.webp` (`1600×900`, `95,2 KB`, `<link rel="preload">`).
  - Kết hợp lớp phủ trắng sáng trung tâm, panel kính mờ (`backdrop-filter: blur`), hiệu ứng tia sáng năng lượng chạy dọc đường dây + sóng xanh lượn nhẹ + parallax GPU (`web/js/evnBackdrop.js`), tự tắt hoàn toàn khi bật `prefers-reduced-motion: reduce`.

