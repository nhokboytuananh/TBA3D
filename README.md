# SubstationCAD 3D — Phần mềm Thiết kế Trạm Biến Áp 22/35kV Chuẩn EVNCPC

Ứng dụng web thiết kế Trạm Biến Áp phân phối 3D trực quan (`Three.js WebGL2`), bản vẽ 2D CAD khổ A3 (09 tờ), bảng kê VTTB, dự toán Excel 17 sheet công thức sống (`TT36/TT37/TT38/2026/NĐ 214/NĐ 193/PTKTTC`) và bộ Thuyết minh BCKTKT Word 2026 giữ nguyên định dạng mẫu (`TM1` 70 trang + `TM2` 11 trang có đánh dấu bôi vàng tự động).

## Kiến trúc Dual-Mode (Chạy cục bộ & Deploy 100% tĩnh trên Netlify)

- **Chế độ Netlify (Static + Pyodide WebAssembly):** Khi deploy lên Netlify, toàn bộ lõi tính toán Python (`engine/*.py`), bộ xuất Excel 16 sheet (`openpyxl`), bộ xuất Thuyết minh Word giữ nguyên mẫu (`python-docx` + `templates/*.docx`), AutoCAD DXF, PDF 9 tờ A3 (`jsPDF`) và nhập file PDF (`pdf.js`) chạy trực tiếp ngay trên trình duyệt — **không cần thuê server backend riêng**.
- **Chế độ cục bộ (FastAPI):** Chạy `python server.py` và mở `http://127.0.0.1:8765`.

## Cài đặt & chạy cục bộ

```bash
pip install -r requirements.txt
python server.py
```

## Deploy lên Netlify từ GitHub

1. Đẩy mã nguồn lên repository GitHub của bạn (`main`).
2. Vào **Netlify → Add new site → Import an existing project → GitHub** và chọn repository.
3. Netlify sẽ tự động đọc cấu hình trong `netlify.toml`:
   - **Build command:** `python3 build_netlify.py`
   - **Publish directory:** `dist`
