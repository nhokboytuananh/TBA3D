# CHANGELOG — SubstationCAD 3D (TBA 3D)

## v2.24.2 (2026-12-21)
- **Sửa Preview sheet `DM_HaoPhi_ChiTiet` hiển thị đủ `295/295` dòng** (trước đây bị cắt `65/295` dòng đầu, không thấy `T4.4102–T4.4106`). Giữ số dòng thật theo Excel (`row_nums`), bổ sung ô lọc nhanh theo mã ĐM/tên (`#inpPvSheetSearch`) và chip nhảy nhanh `T4.4102`–`T4.4106` ngay trong modal Xem trước Excel.
- **Chính xác hóa ghi chú `Gia_VTTB` cột `I`** của `GIE-LAU` và `GIAY-RAP-MIN`: `→ Don_gia_LD T4.4102–T4.4105 (TDT qua T4.4103)`.
- **Làm rõ đầy đủ ghi chú cột `M` dòng NC `T4.4102–T4.4106`**: nêu rõ `(a)` định mức & bậc gốc `4,0/7` từ DMTBA36, `(b)` chờ người dùng/cơ quan thẩm định xác nhận việc tạm áp Nhóm 4 (TT37/CV 4895), `(c)` giá ảnh `287.882 đ/công` chỉ tham chiếu.
- Không thay đổi số liệu dự toán (`TMĐT` 6 địa danh chênh `0 đ` so với `v2.24.1`).

## v2.24.1 (2026-12-21)
- Làm rõ lưu ý tạm áp NC bậc `4,0/7 → Nhóm 4`, dựng khung chờ sẵn dùng cho `T4.4106` (`I=0` ô vàng mở khóa, link sống, tổng `0`), cập nhật ghi chú `Don_gia_LD!A3` và `DM_HaoPhi_ChiTiet!A3`.

## v2.24.0 (2026-12-21)
- Nạp chi tiết định mức thật từ ảnh `DMTBA36` (`21/12/2026`) cho `T4.4102–T4.4105` (giẻ lau, giấy ráp mịn, vật liệu khác `10%` công thức sống, NC bậc `4,0/7` link lương CV 4895, MTC `0`), gỡ `VLP-TH-T4.4103`, giữ `T4.4106` chờ bổ sung.
