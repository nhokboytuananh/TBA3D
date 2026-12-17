# Nhật ký phiên bản dữ liệu định mức — SubstationCAD 3D

## Quy trình cập nhật khi có Thông tư / Nghị định mới
1. Sao chép file JSON mới nhất trong `engine/norms/` thành file phiên bản mới (giữ nguyên bản cũ để tính lại hồ sơ đã phê duyệt).
2. Cập nhật số liệu bảng tỷ lệ, hao phí ĐM, hệ số CPC/NT/KXD/LNTT, đơn giá NC/ca máy cùng `doc_no`, `issued_date`, `effective_date`, `updated_date`.
3. Đăng ký phiên bản mới trong `engine/norms/registry.json`, chuyển `default_version` sang bản mới nhất (`is_latest: true`), hạ bản cũ xuống `status: "archived"`.
4. Kiểm chứng đối chiếu từng dòng với 1 dự toán mẫu thật (như mẫu Măng Đen — lệch 0 đ) + `officecli validate` (0 lỗi), sau đó chạy `python build_netlify.py`.

## Lịch sử phiên bản

- **tt38_2026_v1** *(Hiện hành — mặc định, cập nhật 2026-12-16)*:
  - Căn cứ: TT38/2026/TT-BXD Phụ lục VIII (BH 26/06/2026, HL 01/07/2026), NĐ 214/2025/NĐ-CP (04/08/2025), NĐ 193/2026/NĐ-CP (01/06/2026), ĐM36 — TT36/2022/TT-BCT, TT05/2023/TT-BCT, VB 9225/BCT-TCNL, CV 1000/VN-ĐL3 (tắt mặc định 0%).
  - Đầy đủ 15 bảng mốc nội suy (QLDA tới 30.000 tỷ, GS/TĐ tới 10.000 tỷ).
  - Tách riêng dòng Nhà tạm 1,1% (1.6 / 2.4), KXD 2% nằm trong từng khối.
  - Kiểm chứng: preset 400kVA (`QLDA = 10.397.352 đ`, `TMĐT = 669.213.531 đ`), mẫu Măng Đen (`QLDA = 300.405.673 đ`).
- **tt12_2021_legacy** *(Lưu trữ — cập nhật 2025-06-01, cảnh báo >12 tháng)*:
  - Căn cứ cũ: TT12/2021/TT-BXD (BH 31/08/2021, HL 15/10/2021), NĐ 24/2024/NĐ-CP.
  - Tỷ lệ cũ: Giám sát thi công XD `3,285%` (mốc ≤10 tỷ), thẩm tra dự toán `0,280%`. Chỉ dùng để tính lại hồ sơ cũ đã phê duyệt trước 01/07/2026.
