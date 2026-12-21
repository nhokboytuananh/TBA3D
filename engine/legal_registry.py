"""
Danh mục căn cứ pháp lý & kiểm tra cảnh báo văn bản hết hiệu lực / năm áp dụng (Mục 4).

Nguyên tắc:
- Chỉ gắn trạng thái 'active' cho văn bản đã được kiểm chứng trực tiếp trong hồ sơ/chỉ đạo repo.
- Văn bản nội bộ / chuyên ngành chưa tra văn bản gốc mới nhất trong đợt này được gắn 'verify_needed'
  (Cần kiểm chứng) thay vì khẳng định còn hiệu lực tuyệt đối.
- Văn bản đã hết hiệu lực / bị thay thế chỉ giữ ở nhóm 'superseded' / 'expired' để người dùng
  tra cứu lịch sử đối chiếu — KHÔNG dùng làm căn cứ hiện hành cho file xuất mới.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional


LEGAL_DOCUMENTS: List[Dict[str, Any]] = [
    # --- CÒN HIỆU LỰC (ĐÃ KIỂM CHỨNG) ---
    {
        "id": "tt38_2026_bxd",
        "doc_no": "TT 38/2026/TT-BXD",
        "issued_date": "26/06/2026",
        "effective_date": "01/07/2026",
        "title": "Định mức dự toán xây dựng & Phụ lục VIII định mức chi phí ĐTXD",
        "scope": "QLDA, BCKTKT, thẩm định, giám sát, dự phòng, rà soát mã AM vận chuyển",
        "where_used": "Giao diện Dự toán, Excel (TT38-2026, Tong hop, Van_Chuyen), Word TM1/TM2, Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "TT 12/2021/TT-BXD",
        "note": "Căn cứ hiện hành chính thức từ 01/07/2026 (gói mặc định tt38_2026_v1).",
    },
    {
        "id": "tt37_2026_bxd",
        "doc_no": "TT 37/2026/TT-BXD",
        "issued_date": "06/2026",
        "effective_date": "01/07/2026",
        "title": "Phương pháp xác định giá nhân công theo NHÓM & giá ca máy thi công (Phụ lục IV)",
        "scope": "Chuyển đổi đơn giá nhân công từ bậc thợ sang NHÓM; công thức giá ca máy",
        "where_used": "Giao diện Dự toán, Excel (Nhan_cong, May_TC), Word TM1/TM2, Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "TT 13/2021/TT-BXD, TT 01/2025/TT-BXD",
        "note": "Áp dụng từ 01/07/2026; giá nhân công cụ thể lấy theo công bố Sở Xây dựng địa phương.",
    },
    {
        "id": "tt36_2026_bxd",
        "doc_no": "TT 36/2026/TT-BXD",
        "issued_date": "06/2026",
        "effective_date": "01/07/2026",
        "title": "Phương pháp xác định và quản lý chi phí đầu tư xây dựng",
        "scope": "Khung phương pháp lập & quản lý tổng mức đầu tư, dự toán xây dựng",
        "where_used": "Giao diện Dự toán, wage_data, Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "TT 11/2021/TT-BXD",
        "note": "Áp dụng từ 01/07/2026 đồng bộ với NĐ 206/2026/NĐ-CP.",
    },
    {
        "id": "nd206_2026_cp",
        "doc_no": "NĐ 206/2026/NĐ-CP",
        "issued_date": "2026",
        "effective_date": "01/07/2026",
        "title": "Quản lý chi phí đầu tư xây dựng",
        "scope": "Cơ sở pháp lý tổng thể về chi phí ĐTXD công trình",
        "where_used": "Giao diện Dự toán, wage_data, Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "NĐ 10/2021/NĐ-CP",
        "note": "Áp dụng từ 01/07/2026.",
    },
    {
        "id": "cv4895_sxd_qn",
        "doc_no": "CV 4895/SXD-KTVL",
        "issued_date": "01/07/2026",
        "effective_date": "01/07/2026",
        "title": "Đơn giá nhân công xây dựng tỉnh Quảng Ngãi (14 nhóm × 4 cột [4]–[7])",
        "scope": "96 xã/phường/đặc khu Quảng Ngãi (Tây Trà/Tây Trà Bồng/Thanh Bồng ×1,10; Lý Sơn ×1,17)",
        "where_used": "engine/wages/qn_2026_cv4895.json, Giao diện Dự toán, Excel (Nhan_cong, May_TC), Word, Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "QĐ 797/QĐ-SXD (31/12/2025)",
        "note": "Áp dụng cho năm 2026; khi Sở Xây dựng công bố bảng năm 2027, nạp JSON mới qua cơ chế cập nhật hằng năm.",
    },
    {
        "id": "tt36_2022_bct",
        "doc_no": "TT 36/2022/TT-BCT",
        "issued_date": "22/12/2022",
        "effective_date": "10/02/2023",
        "title": "Định mức dự toán chuyên ngành lắp đặt đường dây tải điện và lắp đặt TBA",
        "scope": "Định mức hao phí lắp đặt điện, vận chuyển/bốc dỡ chuyên ngành (D1.3021–62, VCTC)",
        "where_used": "Giao diện Dự toán, Excel (DT_LapDat, Don_gia_LD, Van_Chuyen), Word, Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "QĐ 4970/QĐ-BCT",
        "note": "Chỉ ban hành định mức hao phí (nhân công, vật liệu, ca máy) — không ấn định đơn giá tiền.",
    },
    {
        "id": "nd293_2025_cp",
        "doc_no": "NĐ 293/2025/NĐ-CP",
        "issued_date": "2025",
        "effective_date": "01/01/2026",
        "title": "Mức lương tối thiểu vùng năm 2026 (Vùng III: 4.140.000; Vùng IV: 3.700.000 đ/tháng)",
        "scope": "Chỉ dùng làm CĂN CỨ THAM CHIẾU pháp lý — không thay đơn giá nhân công dự toán",
        "where_used": "engine/wage_data.py, Giao diện Dự toán, Excel (Nhan_cong!A3), Chatbot",
        "status": "active",
        "replaced_by": "",
        "replaces": "",
        "note": "Tham chiếu cho năm 2026.",
    },
    {
        "id": "nd399_2026_cp",
        "doc_no": "NĐ 399/2026/NĐ-CP",
        "issued_date": "02/11/2026",
        "effective_date": "01/01/2027",
        "title": "Mức lương tối thiểu vùng từ 01/01/2027 (Vùng III: 4.450.000; Vùng IV: 4.040.000 đ/tháng)",
        "scope": "Chỉ dùng tham chiếu cho năm 2027 — KHÔNG tự nhân tỷ lệ tăng đơn giá nhân công",
        "where_used": "engine/wage_data.py, Giao diện Dự toán (khi chọn năm 2027)",
        "status": "active",
        "replaced_by": "",
        "replaces": "",
        "note": "Chờ SXD Quảng Ngãi công bố bảng đơn giá nhân công 2027 riêng.",
    },
    {
        "id": "ttr273_qldt",
        "doc_no": "Tờ trình 273/QLĐT",
        "issued_date": "23/11/2026",
        "effective_date": "23/11/2026",
        "title": "Phân loại Vật tư & Thiết bị (dây dẫn điện, cáp điện, đầu cốt thuộc nhóm THIẾT BỊ)",
        "scope": "Phân loại Bảng kê VTTB sang chi phí VL (XD) và TB",
        "where_used": "Giao diện Bảng kê/Dự toán, engine/calculator.py, Excel (TB/XD), Word",
        "status": "active",
        "replaced_by": "",
        "replaces": "",
        "note": "Đã áp dụng đồng bộ từ v2.15.0.",
    },

    # --- CẦN KIỂM CHỨNG HIỆU LỰC MỚI NHẤT ---
    {
        "id": "nd214_2025_cp",
        "doc_no": "NĐ 214/2025/NĐ-CP",
        "issued_date": "2025",
        "effective_date": "2025",
        "title": "Chi phí lập HSMT, đánh giá HSDT (gói tư vấn, xây lắp, VTTB)",
        "scope": "Mục 4.5–4.7 Tư vấn đấu thầu (45%/55%, TĐ 0,1%, tối thiểu 2–3 tr.đ)",
        "where_used": "Giao diện Dự toán, engine/norms/tt38_2026_v1.json, Excel (Tong hop)",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "NĐ 24/2024/NĐ-CP",
        "note": "Cần đối chiếu bản gốc cập nhật mới nhất trước khi phát hành hồ sơ đấu thầu.",
    },
    {
        "id": "nd193_2026_cp",
        "doc_no": "NĐ 193/2026/NĐ-CP",
        "issued_date": "2026",
        "effective_date": "2026",
        "title": "Thẩm tra quyết toán & kiểm toán độc lập (Bảng 13, Bảng 14)",
        "scope": "Mục 5.2 Quyết toán vốn ĐT & 5.3 Kiểm toán độc lập",
        "where_used": "Giao diện Dự toán, engine/norms/tt38_2026_v1.json, Excel (Tong hop)",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Chưa tra lại bản gốc trong đợt rà soát này — cần kiểm chứng khi lập hồ sơ duyệt.",
    },
    {
        "id": "tt05_2023_bct",
        "doc_no": "TT 05/2023/TT-BCT",
        "issued_date": "2023",
        "effective_date": "2023",
        "title": "Định mức thí nghiệm, hiệu chỉnh thiết bị điện & đo điện trở tiếp địa",
        "scope": "Mục Phần III (TT05) & Phần VI (TB_TN) trong dự toán lắp đặt",
        "where_used": "engine/calculator.py, Giao diện Dự toán, Excel (DT_LapDat, Don_gia_LD)",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Cần kiểm chứng hiệu lực sửa đổi/bổ sung nếu có.",
    },
    {
        "id": "tt39_2020_bct",
        "doc_no": "TT 39/2020/TT-BCT",
        "issued_date": "2020",
        "effective_date": "2020",
        "title": "Quy chuẩn/quy định thi công đấu nối Hotline mang điện 22/35kV (kèm ĐM 203)",
        "scope": "Tùy chọn thi công đấu nối Hotline & khối A.5",
        "where_used": "web/index.html, Giao diện Dự toán, engine/calculator.py",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Cần kiểm chứng quy định EVN/EVNCPC hiện hành khi bật Hotline.",
    },
    {
        "id": "vb9225_bct",
        "doc_no": "VB 9225/BCT-TCNL",
        "issued_date": "—",
        "effective_date": "—",
        "title": "Chi phí nghiệm thu, đóng điện bàn giao TBA (tỷ lệ mặc định 1,45% × Gxd)",
        "scope": "Mục 5.4 Chi phí khác",
        "where_used": "Giao diện Dự toán, Excel (Tong hop), web/index.html",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Kiểm tra lại tỷ lệ áp dụng theo văn bản hướng dẫn nội bộ EVNCPC mới nhất.",
    },
    {
        "id": "cv1000_vndl3",
        "doc_no": "CV 1000/VN-ĐL3",
        "issued_date": "—",
        "effective_date": "—",
        "title": "Bảo hiểm công trình trong thời gian xây dựng (tỷ lệ 0,389% — mặc định TẮT)",
        "scope": "Mục 5.1 Chi phí khác (chỉ tính khi người dùng bật)",
        "where_used": "Giao diện Dự toán, Excel (Tong hop), web/index.html",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Cần kiểm chứng tỷ lệ bảo hiểm thực tế theo hợp đồng bảo hiểm dự án.",
    },
    {
        "id": "tt05_2021_bct",
        "doc_no": "TT 05/2021/TT-BCT",
        "issued_date": "2021",
        "effective_date": "2021",
        "title": "An toàn điện & điện từ trường (E ≤ 5 kV/m)",
        "scope": "Thuyết minh kỹ thuật (Quyển I.1)",
        "where_used": "web/js/main.js (tab Thuyết minh), Word TM1",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Cần kiểm chứng văn bản thay thế/sửa đổi (nếu có) trước khi xuất TM1 chính thức.",
    },
    {
        "id": "nd62_2025_cp",
        "doc_no": "NĐ 62/2025/NĐ-CP",
        "issued_date": "2025",
        "effective_date": "2025",
        "title": "Hướng dẫn Luật Điện lực / hành lang an toàn & môi trường điện lực",
        "scope": "Thuyết minh kỹ thuật (Quyển I.1)",
        "where_used": "web/js/main.js (tab Thuyết minh), Word TM1",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Cần kiểm chứng trích dẫn cụ thể theo hồ sơ dự án.",
    },
    {
        "id": "qd178_hdtv",
        "doc_no": "QĐ 178/QĐ-HĐTV",
        "issued_date": "—",
        "effective_date": "—",
        "title": "Tiêu chuẩn kỹ thuật / tổn hao MBA phân phối EVN",
        "scope": "Card Điện & Tổn hao MBA, catalog thông số Po/Pk",
        "where_used": "web/index.html, engine/catalog.py, Word TM1",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Văn bản nội bộ EVN — kiểm tra cập nhật mới nhất nếu đơn vị ban hành bản thay thế.",
    },
    {
        "id": "qd2816_evncpc",
        "doc_no": "QĐ 2816/QĐ-EVNCPC",
        "issued_date": "—",
        "effective_date": "—",
        "title": "Quy trình an toàn điện EVNCPC",
        "scope": "Thuyết minh tổ chức xây dựng (Quyển I.2)",
        "where_used": "web/js/main.js (tab Thuyết minh), Word TM2",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Văn bản nội bộ EVNCPC — kiểm tra phiên bản đang ban hành.",
    },
    {
        "id": "qd1299_580_evn",
        "doc_no": "QĐ 1299/QĐ-EVN & QĐ 580/QĐ-EVN",
        "issued_date": "—",
        "effective_date": "—",
        "title": "Quy định nội bộ EVN về kỹ thuật / định mức chi phí tham khảo",
        "scope": "Ghi chú trong engine/templates",
        "where_used": "engine/docx_bcktkt.py, engine/calculator.py",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Cần kiểm chứng hiệu lực khi sử dụng trực tiếp trong thuyết minh.",
    },
    {
        "id": "tt16_2014_51_2025",
        "doc_no": "TT 16/2014/TT-BCT & TT 51/2025/TT-BCT",
        "issued_date": "2014 / 2025",
        "effective_date": "—",
        "title": "Quy định biểu giá bán điện tham khảo cho PTKTTC",
        "scope": "Phân tích hiệu quả kinh tế - tài chính (giá điện mặc định có thể chỉnh tay)",
        "where_used": "engine/calculator.py, Excel (PTKTTC)",
        "status": "verify_needed",
        "replaced_by": "",
        "replaces": "",
        "note": "Giá bán lẻ/mua sỉ đầu TBA phải cập nhật theo biểu giá thực tế khu vực.",
    },

    # --- ĐÃ BỊ THAY THẾ / HẾT HIỆU LỰC (LƯU TRỮ / ĐỐI CHIẾU LỊCH SỬ) ---
    {
        "id": "qd4970_bct_legacy",
        "doc_no": "QĐ 4970/QĐ-BCT",
        "issued_date": "—",
        "effective_date": "Hết hiệu lực 10/02/2023",
        "title": "Định mức lắp đặt đường dây/TBA cũ (bậc hàng vận chuyển cũ)",
        "scope": "KHÔNG dùng trong xuất file mới; chỉ giữ intent giải đáp chatbot & migration vctmk_rate_4970",
        "where_used": "Ngoại lệ tối thiểu: helpAssistant.js (legacy_4970_to_tt36), catalog.py/main.js (migration)",
        "status": "expired",
        "replaced_by": "TT 36/2022/TT-BCT (từ 10/02/2023)",
        "replaces": "",
        "note": "Đã gỡ sạch khỏi giao diện, Excel, Word, PDF và JSON mới từ v2.12.0–v2.12.1.",
    },
    {
        "id": "qd797_sxd_legacy",
        "doc_no": "QĐ 797/QĐ-SXD (31/12/2025)",
        "issued_date": "31/12/2025",
        "effective_date": "Thay thế 01/07/2026",
        "title": "Bảng đơn giá nhân công Quảng Ngãi theo bậc thợ 3,5/7 cũ",
        "scope": "KHÔNG còn trong mã nguồn hoạt động",
        "where_used": "Grep toàn repo = 0 kết quả",
        "status": "superseded",
        "replaced_by": "CV 4895/SXD-KTVL (01/07/2026 — theo nhóm TT37/2026)",
        "replaces": "",
        "note": "Đã thay thế hoàn toàn ở v2.16.0.",
    },
    {
        "id": "tt12_2021_bxd_legacy",
        "doc_no": "TT 12/2021/TT-BXD",
        "issued_date": "31/08/2021",
        "effective_date": "15/10/2021 (thay thế 01/07/2026)",
        "title": "Định mức xây dựng cũ (chỉ dùng xem lại hồ sơ duyệt trước 01/07/2026)",
        "scope": "Gói lưu trữ tt12_2021_legacy.json (nếu người dùng chủ động chọn sẽ bị cảnh báo)",
        "where_used": "engine/norms/tt12_2021_legacy.json, registry.json, CHANGELOG.md, docstring/chatbot lịch sử",
        "status": "superseded",
        "replaced_by": "TT 38/2026/TT-BXD (từ 01/07/2026)",
        "replaces": "",
        "note": "Không rò rỉ vào file xuất khi dùng gói mặc định tt38_2026_v1.",
    },
    {
        "id": "tt11_2021_bxd_legacy",
        "doc_no": "TT 11/2021/TT-BXD",
        "issued_date": "31/08/2021",
        "effective_date": "Thay thế 01/07/2026",
        "title": "Phương pháp xác định và quản lý chi phí cũ",
        "scope": "Chỉ còn ghi chú lịch sử trong docstring & chatbot",
        "where_used": "engine/wage_data.py (docstring), helpAssistant.js (giải thích thay thế)",
        "status": "superseded",
        "replaced_by": "TT 36/2026/TT-BXD (từ 01/07/2026)",
        "replaces": "",
        "note": "Đã gỡ khỏi giao diện và file xuất.",
    },
    {
        "id": "tt13_2021_01_2025_legacy",
        "doc_no": "TT 13/2021/TT-BXD & TT 01/2025/TT-BXD",
        "issued_date": "2021 / 2025",
        "effective_date": "Thay thế 01/07/2026",
        "title": "Hướng dẫn giá nhân công & ca máy cũ theo bậc thợ",
        "scope": "Chỉ còn ghi chú lịch sử trong docstring & chatbot",
        "where_used": "engine/wage_data.py (docstring), helpAssistant.js (giải thích thay thế)",
        "status": "superseded",
        "replaced_by": "TT 37/2026/TT-BXD (từ 01/07/2026)",
        "replaces": "",
        "note": "Đã gỡ khỏi giao diện và file xuất.",
    },
    {
        "id": "nd10_2021_legacy",
        "doc_no": "NĐ 10/2021/NĐ-CP",
        "issued_date": "09/02/2021",
        "effective_date": "Thay thế 01/07/2026",
        "title": "Quản lý chi phí đầu tư xây dựng cũ",
        "scope": "Chỉ còn ghi chú lịch sử trong docstring & chatbot",
        "where_used": "engine/wage_data.py (docstring), helpAssistant.js (giải thích thay thế)",
        "status": "superseded",
        "replaced_by": "NĐ 206/2026/NĐ-CP (từ 01/07/2026)",
        "replaces": "",
        "note": "Đã gỡ khỏi giao diện và file xuất.",
    },
    {
        "id": "nd24_2024_legacy",
        "doc_no": "NĐ 24/2024/NĐ-CP",
        "issued_date": "27/02/2024",
        "effective_date": "Thay thế bởi NĐ 214/2025",
        "title": "Quy định lựa chọn nhà thầu cũ",
        "scope": "Chỉ còn ghi chú trong CHANGELOG.md",
        "where_used": "engine/norms/CHANGELOG.md",
        "status": "superseded",
        "replaced_by": "NĐ 214/2025/NĐ-CP (cần kiểm chứng bản gốc)",
        "replaces": "",
        "note": "Không dùng trong file xuất mới.",
    },
]


STATUS_LABELS = {
    "active": "Còn hiệu lực",
    "verify_needed": "Cần kiểm chứng",
    "superseded": "Đã bị thay thế",
    "expired": "Hết hiệu lực",
}


def get_legal_registry() -> List[Dict[str, Any]]:
    """Trả về bản sao danh mục căn cứ pháp lý (kèm nhãn tiếng Việt)."""
    out = []
    for d in LEGAL_DOCUMENTS:
        item = dict(d)
        item["status_label"] = STATUS_LABELS.get(d["status"], d["status"])
        out.append(item)
    return out


def evaluate_legal_status(result: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Đánh giá cảnh báo pháp lý động theo trạng thái tính toán hiện tại:
    - Nhất quán 100% với kiểm tra chặn xuất ở Mục 1 (preflight_validator).
    - Không cảnh báo sai đối với văn bản còn hiệu lực hiện hành (TT38/2026, TT37/2026,
      TT36/2022, CV 4895/SXD-KTVL năm 2026, NĐ 293/2025).
    """
    alerts: List[Dict[str, Any]] = []
    res = result or {}
    nm = res.get("norm_meta") or (res.get("budget") or {}).get("norm_meta") or {}
    wc = (res.get("budget") or {}).get("wage_context") or {}

    norm_id = str(nm.get("version_id") or "tt38_2026_v1")
    norm_status = str(nm.get("status") or "active")
    norm_short = str(nm.get("short_doc") or "TT38/2026/TT-BXD")

    # 1. Đang chọn gói định mức cũ/lưu trữ (vd tt12_2021_legacy)
    if norm_status == "archived" or norm_id == "tt12_2021_legacy" or nm.get("is_latest") is False:
        alerts.append({
            "id": "legacy_norm_active",
            "severity": "warning",
            "doc_no": norm_short,
            "replaced_by": "TT 38/2026/TT-BXD",
            "effective_from": "01/07/2026",
            "title": f"Đang dùng gói định mức lưu trữ cũ ({norm_short})",
            "message": f"Văn bản {norm_short} đã được thay thế bởi TT 38/2026/TT-BXD từ 01/07/2026. Chỉ nên dùng khi đối chiếu lại hồ sơ đã phê duyệt trước 01/07/2026.",
            "action": "Mở mục Phiên bản định mức trong tab Dự toán & Kinh tế và chọn TT38/2026/TT-BXD.",
            "tab": "viewBudget",
            "selector": "#selNormVersion",
        })

    # 2. Định mức quá hạn cập nhật (>365 ngày)
    if bool(nm.get("is_stale")):
        age_months = int((nm.get("age_days") or 0) // 30)
        alerts.append({
            "id": "norm_stale",
            "severity": "warning",
            "doc_no": norm_short,
            "replaced_by": "",
            "effective_from": str(nm.get("updated_date_vn") or ""),
            "title": f"Dữ liệu định mức {norm_short} đã quá 12 tháng ({age_months} tháng)",
            "message": "Cần rà soát xem Bộ Xây dựng / địa phương đã ban hành thông tư sửa đổi hoặc định mức mới chưa.",
            "action": "Kiểm tra danh mục văn bản và cập nhật gói định mức mẫu .xlsx nếu có.",
            "tab": "viewBudget",
            "selector": "#selNormVersion",
        })

    # 3. Năm áp dụng vượt bảng lương công bố đã nạp (blocking ở Mục 1!)
    wage_year = int(wc.get("year") or 2026)
    latest_loaded_year = int(wc.get("latest_loaded_year") or 2026)
    pub_status = str(wc.get("published_status") or "published")
    exact_match = bool(wc.get("exact_year_match", True))
    prov_name = str(wc.get("province_name") or "Quảng Ngãi")
    if pub_status == "pending_year" or (pub_status == "published" and not exact_match):
        alerts.append({
            "id": "wage_year_missing",
            "severity": "error",
            "doc_no": f"Bảng đơn giá nhân công {prov_name} năm {wage_year}",
            "replaced_by": f"Chờ Sở Xây dựng {prov_name} công bố bảng năm {wage_year}",
            "effective_from": f"01/01/{wage_year}",
            "title": f"Chưa có bảng lương công bố năm {wage_year} (mới nạp đến {latest_loaded_year})",
            "message": (
                f"Năm áp dụng {wage_year} vượt quá bảng lương đã nạp ({latest_loaded_year} — "
                f"{wc.get('published_short') or 'CV 4895/SXD-KTVL'}). Hệ thống KHÔNG lặng lẽ dùng giá cũ "
                f"để xuất hồ sơ năm {wage_year} và sẽ chặn xuất ở bước Kiểm tra trước xuất."
            ),
            "action": f"Chọn lại năm {latest_loaded_year} hoặc bấm 'Nạp bảng lương Excel (.xlsx)' khi Sở Xây dựng công bố.",
            "tab": "viewBudget",
            "selector": "#selWageYear",
        })

    # 4. Tỉnh/TP khác chưa có bảng giá công bố
    if pub_status not in ("published", "pending_year"):
        alerts.append({
            "id": "province_no_table",
            "severity": "warning",
            "doc_no": f"Bảng đơn giá nhân công {prov_name}",
            "replaced_by": "Nhập tay theo công bố Sở Xây dựng địa phương",
            "effective_from": f"Năm {wage_year}",
            "title": f"{prov_name} chưa có bảng giá nhân công công bố trong app",
            "message": f"Đang dùng đơn giá nhập tay cho {prov_name} (năm {wage_year}). Vui lòng kiểm tra đối chiếu công bố của Sở Xây dựng sở tại trước khi phát hành hồ sơ.",
            "action": "Nhập/kiểm tra đơn giá từng nhóm ở mục Địa điểm xây dựng & bảng lương.",
            "tab": "viewBudget",
            "selector": "#selWageProvince",
        })

    blocking_count = sum(1 for a in alerts if a["severity"] == "error")
    warn_count = sum(1 for a in alerts if a["severity"] == "warning")

    # Cảnh báo lỗi nguồn dữ liệu DATA-DM38-2026 (#REF! hàng 65, header DG CAMAY TT13/2021 cũ) — KHÔNG chặn xuất
    dm38_warnings: List[Dict[str, Any]] = []
    try:
        from .data_dm38_loader import load_dm38_meta
        dm38_warnings = list(load_dm38_meta().get("source_warnings") or [])
    except Exception:
        dm38_warnings = []

    return {
        "ok": blocking_count == 0,
        "blocking_count": blocking_count,
        "warning_count": warn_count,
        "dm38_warnings": dm38_warnings,
        "active_norm_id": norm_id,
        "active_norm_doc": norm_short,
        "active_norm_status": norm_status,
        "wage_year": wage_year,
        "latest_loaded_year": latest_loaded_year,
        "wage_source_doc": str(wc.get("published_short") or wc.get("published_source") or ""),
        "wage_exact_year_match": exact_match,
        "wage_published_status": pub_status,
        "alerts": alerts,
        "documents": get_legal_registry(),
    }
