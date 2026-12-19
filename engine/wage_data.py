"""
Địa điểm xây dựng, lương tối thiểu vùng & bảng đơn giá nhân công công bố theo địa phương.

CHUẨN HIỆN HÀNH (ĐÍNH CHÍNH 4 CỘT — THẮNG MỌI BẢN CŨ):
- Quảng Ngãi: Quyết định số 797/QĐ-SXD ngày 31/12/2025 của Sở Xây dựng tỉnh Quảng Ngãi
  (Phụ lục II — Bảng đơn giá nhân công xây dựng trên địa bàn tỉnh Quảng Ngãi, ngày công
  8 giờ, 26 ngày/tháng, đã gồm lương + phụ cấp + các khoản người lao động phải trả):
    • QĐ 797:       https://sxd.quangngai.gov.vn/upload/2006772/20251231/797_QD-SXD_278b3.pdf
    • Phụ lục I:    https://sxd.quangngai.gov.vn/upload/2006772/20251231/2__Phu_luc_thuyet_minh_Bang_don_gia_nhan_cong_b3cfc.pdf
    • Phụ lục II:   https://sxd.quangngai.gov.vn/upload/2006772/20251231/3__Don_gia_nhan_cong__CB___HT__cf7b4.pdf
- 4 cột giá trong Phụ lục II QĐ 797/QĐ-SXD (31/12/2025):
    • Cột [7]:  Vùng III — Quảng Ngãi cũ (14 xã/phường)
    • Cột [8]:  Vùng III — Kon Tum cũ (11 xã/phường)
    • Cột [9]:  Vùng IV  — Quảng Ngãi cũ (42 xã/phường/đặc khu)
    • Cột [10]: Vùng IV  — Kon Tum cũ (29 xã/phường)
- Hệ số địa bàn đặc thù (Ghi chú trang 5 Phụ lục II QĐ 797/QĐ-SXD):
    • Xã Tây Trà, Tây Trà Bồng, Thanh Bồng: Mục I cột [9] × 1,10 (Nhóm I–IV, VH, LX; Kỹ sư II.2.3 không nhân)
    • Đặc khu Lý Sơn:                       Mục I cột [9] × 1,17 (Nhóm I–IV, VH, LX; Kỹ sư II.2.3 không nhân)
- Nguyên tắc pháp lý:
    • Thông tư 36/2022/TT-BCT (22/12/2022, hiệu lực 10/02/2023) chỉ ban hành ĐỊNH MỨC HAO PHÍ
      chuyên ngành lắp đặt đường dây tải điện và lắp đặt trạm biến áp, KHÔNG tự cho đơn giá tiền.
    • Lương tối thiểu vùng I–IV (NĐ 293/2025/NĐ-CP năm 2026; NĐ 399/2026/NĐ-CP từ 01/01/2027)
      chỉ là CĂN CỨ THAM CHIẾU pháp lý, KHÔNG dùng thay đơn giá nhân công và KHÔNG tự nhân tỷ lệ
      tăng giá năm 2027.
    • Năm 2027 chưa có quyết định công bố giá nhân công mới của SXD Quảng Ngãi → tạm giữ
      QĐ 797/QĐ-SXD 31/12/2025 kèm cảnh báo rõ chờ SXD công bố (cho nhập tay từng ô vàng).
"""

from __future__ import annotations

import copy
import math
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple


# ---------------------------------------------------------------------------
# 1. Lương tối thiểu vùng I–IV (chỉ tham chiếu — KHÔNG thay đơn giá nhân công)
# ---------------------------------------------------------------------------
MIN_WAGE_TABLES: Dict[int, Dict[str, Any]] = {
    2026: {
        "year": 2026,
        "doc_no": "Nghị định 293/2025/NĐ-CP",
        "effective_date": "01/01/2026",
        "regions": {
            "I": {"monthly": 5_310_000, "hourly": 25_500},
            "II": {"monthly": 4_730_000, "hourly": 22_700},
            "III": {"monthly": 4_140_000, "hourly": 20_000},
            "IV": {"monthly": 3_700_000, "hourly": 17_800},
        },
    },
    2027: {
        "year": 2027,
        "doc_no": "Nghị định 399/2026/NĐ-CP (ngày 02/11/2026)",
        "effective_date": "01/01/2027",
        "regions": {
            "I": {"monthly": 5_700_000, "hourly": 27_400},
            "II": {"monthly": 5_080_000, "hourly": 24_400},
            "III": {"monthly": 4_450_000, "hourly": 21_400},
            "IV": {"monthly": 4_040_000, "hourly": 19_400},
        },
    },
}

VALID_REGIONS = ("I", "II", "III", "IV")
VALID_YEARS = (2026, 2027)


# ---------------------------------------------------------------------------
# 2. Đủ 96 xã/phường/đặc khu Quảng Ngãi gắn sẵn 4 cột [7], [8], [9], [10]
#    (QĐ 797/QĐ-SXD ngày 31/12/2025 — Phụ lục II)
# ---------------------------------------------------------------------------
QN_COL7_WARDS: List[str] = [
    "Trương Quang Trọng",
    "Cẩm Thành",
    "Nghĩa Lộ",
    "Tịnh Khê",
    "An Phú",
    "Bình Minh",
    "Bình Chương",
    "Bình Sơn",
    "Vạn Tường",
    "Đông Sơn",
    "Trường Giang",
    "Ba Gia",
    "Sơn Tịnh",
    "Thọ Phong",
]

QN_COL8_WARDS: List[str] = [
    "Kon Tum",
    "Đăk Cấm",
    "Đăk Bla",
    "Ngọk Bay",
    "Ia Chim",
    "Đăk Rơ Wa",
    "Đăk Pxi",
    "Đăk Mar",
    "Đăk Ui",
    "Đăk Hà",
    "Ngọk Réo",
]

QN_COL9_WARDS: List[str] = [
    "Nguyễn Nghiêm",
    "Khánh Cường",
    "Trà Câu",
    "Đức Phổ",
    "Sa Huỳnh",
    "Tư Nghĩa",
    "Vệ Giang",
    "Nghĩa Giang",
    "Trà Giang",
    "Long Phụng",
    "Mỏ Cày",
    "Mộ Đức",
    "Lân Phong",
    "Ba Vì",
    "Ba Tô",
    "Ba Dinh",
    "Ba Tơ",
    "Ba Xa",
    "Ba Vinh",
    "Ba Động",
    "Đặng Thùy Trâm",
    "Nghĩa Hành",
    "Đình Cương",
    "Thiện Tín",
    "Phước Giang",
    "Minh Long",
    "Sơn Mai",
    "Sơn Hạ",
    "Sơn Linh",
    "Sơn Hà",
    "Sơn Thủy",
    "Sơn Kỳ",
    "Sơn Tây",
    "Sơn Tây Thượng",
    "Sơn Tây Hạ",
    "Trà Bồng",
    "Đông Trà Bồng",
    "Cà Đam",
    "Tây Trà",
    "Tây Trà Bồng",
    "Thanh Bồng",
    "Đặc khu Lý Sơn",
]

QN_COL10_WARDS: List[str] = [
    "Ngọk Tụ",
    "Đăk Tô",
    "Kon Đào",
    "Đăk Sao",
    "Đăk Tờ Kan",
    "Tu Mơ Rông",
    "Măng Ri",
    "Bờ Y",
    "Sa Loong",
    "Dục Nông",
    "Xốp",
    "Ngọc Linh",
    "Đăk Plô",
    "Đăk Pék",
    "Đăk Môn",
    "Sa Thầy",
    "Sa Bình",
    "Ya Ly",
    "Ia Tơi",
    "Đăk Kôi",
    "Kon Braih",
    "Đăk Rve",
    "Măng Đen",
    "Măng Bút",
    "Kon Plông",
    "Đăk Long",
    "Rờ Kơi",
    "Mô Rai",
    "Ia Đal",
]

# Các mã mục I (áp dụng hệ số 1,10 cho Tây Trà/Tây Trà Bồng/Thanh Bồng và 1,17 cho Đặc khu Lý Sơn)
_SECTION_I_CODES: Tuple[str, ...] = (
    "NCXD-N01-TT37",
    "NCXD-N02-TT37",
    "NCXD-N03-TT37",
    "NCXD-N04-TT37",
    "VH-TT37",
    "LX-TT37",
)

# Hệ số đặc thù theo Ghi chú trang 5 Phụ lục II QĐ 797/QĐ-SXD 31/12/2025
_QN_SPECIAL_COEFFS: Dict[str, Tuple[float, str]] = {
    "tay tra bong": (1.10, "Tây Trà Bồng: mục I cột [9] × 1,10"),
    "tay tra": (1.10, "Tây Trà: mục I cột [9] × 1,10"),
    "thanh bong": (1.10, "Thanh Bồng: mục I cột [9] × 1,10"),
    "ly son": (1.17, "Đặc khu Lý Sơn: mục I cột [9] × 1,17"),
}


# ---------------------------------------------------------------------------
# 3. Bảng đơn giá nhân công công bố chính thức — SXD Quảng Ngãi
#    QĐ 797/QĐ-SXD ngày 31/12/2025 — Phụ lục II (4 cột [7], [8], [9], [10])
# ---------------------------------------------------------------------------
QN_QD797_SHORT = "QĐ 797/QĐ-SXD (31/12/2025) Phụ lục II"
QN_QD797_DOC = "QĐ 797/QĐ-SXD ngày 31/12/2025 (Phụ lục II — Sở Xây dựng tỉnh Quảng Ngãi)"
QN_QD797_DATE = "31/12/2025"
QN_QD797_URLS = {
    "decision": "https://sxd.quangngai.gov.vn/upload/2006772/20251231/797_QD-SXD_278b3.pdf",
    "appendix_1": "https://sxd.quangngai.gov.vn/upload/2006772/20251231/2__Phu_luc_thuyet_minh_Bang_don_gia_nhan_cong_b3cfc.pdf",
    "appendix_2": "https://sxd.quangngai.gov.vn/upload/2006772/20251231/3__Don_gia_nhan_cong__CB___HT__cf7b4.pdf",
}

PUBLISHED_QN_QD797_RATES: Dict[str, Dict[str, Any]] = {
    "col7": {
        "zone_code": "col7",
        "col_number": "[7]",
        "column_label": "Cột [7] — Vùng III (Quảng Ngãi cũ)",
        "region": "III",
        "subzone": "east",
        "doc_no": QN_QD797_DOC,
        "effective_date": QN_QD797_DATE,
        "rates": {
            "NCXD-N01-TT37": 259_700,  # Nhóm I bậc 3,5/7 (HCB 1,52)
            "NCXD-N02-TT37": 265_200,  # Nhóm II bậc 3,5/7 (HCB 1,52)
            "NCXD-N03-TT37": 269_100,  # Nhóm III bậc 3,5/7 (HCB 1,52)
            "NCXD-N04-TT37": 264_900,  # Nhóm IV bậc 3,5/7 (HCB 1,52)
            "VH-TT37": 264_900,        # Nhóm IV (4.1 Vận hành máy) bậc 3,5/7
            "LX-TT37": 274_600,        # Nhóm IV (4.2 Lái xe) bậc 2,0/4 (HCB 1,18)
            "KS-TT37": 312_900,        # Mục II.2.3 Kỹ sư khảo sát, TN bậc 4,0/8 (HCB 1,40)
        },
    },
    "col8": {
        "zone_code": "col8",
        "col_number": "[8]",
        "column_label": "Cột [8] — Vùng III (Kon Tum cũ)",
        "region": "III",
        "subzone": "west",
        "doc_no": QN_QD797_DOC,
        "effective_date": QN_QD797_DATE,
        "rates": {
            "NCXD-N01-TT37": 262_200,
            "NCXD-N02-TT37": 266_300,
            "NCXD-N03-TT37": 273_900,
            "NCXD-N04-TT37": 274_200,
            "VH-TT37": 274_200,
            "LX-TT37": 274_200,
            "KS-TT37": 281_800,
        },
    },
    "col9": {
        "zone_code": "col9",
        "col_number": "[9]",
        "column_label": "Cột [9] — Vùng IV (Quảng Ngãi cũ)",
        "region": "IV",
        "subzone": "east",
        "doc_no": QN_QD797_DOC,
        "effective_date": QN_QD797_DATE,
        "rates": {
            "NCXD-N01-TT37": 249_700,
            "NCXD-N02-TT37": 254_000,
            "NCXD-N03-TT37": 258_500,
            "NCXD-N04-TT37": 254_200,
            "VH-TT37": 254_200,
            "LX-TT37": 261_900,
            "KS-TT37": 298_600,
        },
    },
    "col10": {
        "zone_code": "col10",
        "col_number": "[10]",
        "column_label": "Cột [10] — Vùng IV (Kon Tum cũ)",
        "region": "IV",
        "subzone": "west",
        "doc_no": QN_QD797_DOC,
        "effective_date": QN_QD797_DATE,
        "rates": {
            "NCXD-N01-TT37": 255_400,
            "NCXD-N02-TT37": 262_900,
            "NCXD-N03-TT37": 270_300,
            "NCXD-N04-TT37": 272_500,
            "VH-TT37": 272_500,
            "LX-TT37": 272_500,
            "KS-TT37": 273_500,
        },
    },
}

# Tên chuẩn của các dòng nhân công theo bậc/nhóm QĐ 797/QĐ-SXD Phụ lục II
_QD797_GRADE_META: Dict[str, Tuple[str, str]] = {
    "NCXD-N01-TT37": ("Nhóm I (bậc 3,5/7)", "Nhân công xây dựng Nhóm I — bậc 3,5/7 (QĐ 797 PL II)"),
    "NCXD-N02-TT37": ("Nhóm II (bậc 3,5/7)", "Nhân công xây dựng Nhóm II — bậc 3,5/7 (QĐ 797 PL II)"),
    "NCXD-N03-TT37": ("Nhóm III (bậc 3,5/7)", "Nhân công xây dựng Nhóm III — bậc 3,5/7 (QĐ 797 PL II)"),
    "NCXD-N04-TT37": ("Nhóm IV (bậc 3,5/7)", "Nhân công lắp đặt điện / Nhóm IV — bậc 3,5/7 (QĐ 797 PL II)"),
    "VH-TT37": ("Nhóm IV.4.1 (bậc 3,5/7)", "Vận hành máy, thiết bị TC — bậc 3,5/7 (QĐ 797 PL II)"),
    "LX-TT37": ("Nhóm IV.4.2 (bậc 2,0/4)", "Lái xe các loại — bậc 2,0/4 (QĐ 797 PL II)"),
    "KS-TT37": ("Mục II.2.3 (bậc 4,0/8)", "Kỹ sư khảo sát, thí nghiệm — bậc 4,0/8 (QĐ 797 PL II)"),
}


# ---------------------------------------------------------------------------
# 4. Danh mục tỉnh/thành phố (dễ mở rộng cho các địa phương khác)
# ---------------------------------------------------------------------------
PROVINCE_CATALOG: List[Dict[str, Any]] = [
    {
        "id": "quang_ngai",
        "name": "Quảng Ngãi",
        "has_published_table": True,
        "default_region": "III",
        "default_ward": "Nghĩa Lộ",
        "note": "Đã nạp bảng công bố chính thức QĐ 797/QĐ-SXD (31/12/2025) Phụ lục II đủ 4 cột [7]/[8]/[9]/[10] cho 96 địa bàn.",
    },
    {
        "id": "da_nang",
        "name": "TP. Đà Nẵng",
        "has_published_table": False,
        "default_region": "II",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD Đà Nẵng trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "gia_lai",
        "name": "Gia Lai",
        "has_published_table": False,
        "default_region": "III",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD Gia Lai trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "dak_lak",
        "name": "Đắk Lắk",
        "has_published_table": False,
        "default_region": "III",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD Đắk Lắk trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "khanh_hoa",
        "name": "Khánh Hòa",
        "has_published_table": False,
        "default_region": "II",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD Khánh Hòa trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "hue",
        "name": "TP. Huế",
        "has_published_table": False,
        "default_region": "II",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD TP. Huế trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "ha_noi",
        "name": "TP. Hà Nội",
        "has_published_table": False,
        "default_region": "I",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD Hà Nội trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "tp_hcm",
        "name": "TP. Hồ Chí Minh",
        "has_published_table": False,
        "default_region": "I",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố của Sở XD TP.HCM trong app — nhập tay đơn giá địa phương.",
    },
    {
        "id": "other",
        "name": "Tỉnh / TP khác (nhập tay)",
        "has_published_table": False,
        "default_region": "III",
        "default_ward": "",
        "note": "Chưa có bảng giá nhân công công bố trong app — chọn vùng lương tham chiếu và nhập tay đơn giá địa phương.",
    },
]

PROVINCE_BY_ID: Dict[str, Dict[str, Any]] = {p["id"]: p for p in PROVINCE_CATALOG}


def _strip_vn(text: str) -> str:
    s = str(text or "").strip().lower()
    s = s.replace("đ", "d")
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _normalize_ward_core(ward_name: str) -> str:
    s = _strip_vn(ward_name)
    s = re.sub(r"^(phuong|xa|thi tran|dac khu|huyen|thanh pho|tp|p|x|tt)\s+", "", s).strip()
    return s


_QN_COL7_KEYS = {_normalize_ward_core(w) for w in QN_COL7_WARDS}
_QN_COL8_KEYS = {_normalize_ward_core(w) for w in QN_COL8_WARDS} | {
    "ngoc bay", "ngoc reo", "dak ro wa", "dak pxi", "dak mar", "dak ui", "dak ha",
    "dak cam", "dak bla", "ia chim", "kon tum",
}
_QN_COL9_KEYS = {_normalize_ward_core(w) for w in QN_COL9_WARDS}
_QN_COL10_KEYS = {_normalize_ward_core(w) for w in QN_COL10_WARDS} | {
    "ngoc tu", "ngoc linh", "dak to kan", "dak pek", "dak mon", "dak plo", "dak long",
    "dak koi", "dak rve", "dak sao", "ro koi", "bo y", "kon dao", "kon plong", "mang den",
}


def infer_quang_ngai_locality(ward_name: str, fallback_subzone: str = "east") -> Dict[str, Any]:
    """
    Suy chính xác vùng lương (III/IV), cột giá QĐ 797 ([7]/[8]/[9]/[10]) và hệ số đặc thù
    (×1,10 cho Tây Trà/Tây Trà Bồng/Thanh Bồng; ×1,17 cho Đặc khu Lý Sơn) từ tên địa bàn.
    """
    raw = str(ward_name or "").strip()
    core = _normalize_ward_core(raw)
    sub_fb = "west" if fallback_subzone == "west" else "east"

    if not core:
        zone = "col8" if sub_fb == "west" else "col7"
        return {
            "region": "III",
            "subzone": sub_fb,
            "zone_code": zone,
            "col_number": "[8]" if zone == "col8" else "[7]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"Mặc định Vùng III — Cột {'[8]' if zone == 'col8' else '[7]'} ({QN_QD797_SHORT})",
        }

    # Check exact match in 4 columns (checking longer special keys first)
    if core in _QN_COL7_KEYS:
        return {
            "region": "III",
            "subzone": "east",
            "zone_code": "col7",
            "col_number": "[7]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng III, Cột [7] Quảng Ngãi cũ ({QN_QD797_SHORT})",
        }

    if core in _QN_COL8_KEYS:
        return {
            "region": "III",
            "subzone": "west",
            "zone_code": "col8",
            "col_number": "[8]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng III, Cột [8] Kon Tum cũ ({QN_QD797_SHORT})",
        }

    # Special coefficients in Column [9] (check longer phrase 'tay tra bong' before 'tay tra')
    for sp_key in ("tay tra bong", "tay tra", "thanh bong", "ly son"):
        if core == sp_key or sp_key in core:
            coeff, sp_note = _QN_SPECIAL_COEFFS[sp_key]
            return {
                "region": "IV",
                "subzone": "east",
                "zone_code": "col9",
                "col_number": "[9]",
                "matched_exact": True,
                "special_coeff": coeff,
                "special_note": sp_note,
                "special_codes": _SECTION_I_CODES,
                "inferred_reason": f"“{raw}” → Vùng IV, Cột [9] Quảng Ngãi cũ · áp tự động hệ số ×{str(coeff).replace('.', ',')} (mục I)",
            }

    if core in _QN_COL9_KEYS:
        return {
            "region": "IV",
            "subzone": "east",
            "zone_code": "col9",
            "col_number": "[9]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng IV, Cột [9] Quảng Ngãi cũ ({QN_QD797_SHORT})",
        }

    if core in _QN_COL10_KEYS:
        return {
            "region": "IV",
            "subzone": "west",
            "zone_code": "col10",
            "col_number": "[10]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng IV, Cột [10] Kon Tum cũ ({QN_QD797_SHORT})",
        }

    # Fallback for custom-typed locality name outside 96 list
    full_norm = _strip_vn(raw)
    if any(k in full_norm for k in ("kon tum", "mang den", "kon plong", "dak to", "ngoc hoi", "sa thay", "dak glei", "tu mo rong", "kon ray")):
        return {
            "region": "IV",
            "subzone": "west",
            "zone_code": "col10",
            "col_number": "[10]",
            "matched_exact": False,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” ngoài danh sách 25 xã/phường Vùng III → tự suy Vùng IV, Cột [10] Kon Tum cũ",
        }

    return {
        "region": "IV",
        "subzone": "east",
        "zone_code": "col9",
        "col_number": "[9]",
        "matched_exact": False,
        "special_coeff": 1.0,
        "special_note": "",
        "special_codes": (),
        "inferred_reason": f"“{raw}” ngoài danh sách 25 xã/phường Vùng III → tự suy Vùng IV, Cột [9] Quảng Ngãi cũ",
    }


def _parse_pos_rate(raw: Any) -> Optional[float]:
    if raw is None or isinstance(raw, bool):
        return None
    if isinstance(raw, (int, float)):
        val = float(raw)
        return round(val) if (math.isfinite(val) and val >= 0.0) else None
    s = str(raw).strip().replace(" ", "")
    if not s:
        return None
    if "," in s and "." not in s:
        s = s.replace(",", ".")
    elif "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    elif re.match(r"^\d{1,3}(\.\d{3})+$", s):
        s = s.replace(".", "")
    try:
        val = float(s)
        return round(val) if (math.isfinite(val) and val >= 0.0) else None
    except (TypeError, ValueError):
        return None


def resolve_wage_and_labor(
    params: Dict[str, Any],
    base_labor_rates: Dict[str, Dict[str, Any]],
    base_machine_rates: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Tính toán ngữ cảnh địa điểm, cột giá QĐ 797 ([7]/[8]/[9]/[10]), hệ số đặc thù
    (Tây Trà/Tây Trà Bồng/Thanh Bồng ×1,10; Lý Sơn ×1,17), lương tối thiểu vùng tham chiếu,
    bảng đơn giá nhân công hiệu lực và đồng bộ lương thợ lái/vận hành ca máy.
    """
    prov_id = str(params.get("location_province") or "quang_ngai").strip().lower()
    if prov_id not in PROVINCE_BY_ID:
        prov_id = "other"
    prov_info = PROVINCE_BY_ID[prov_id]

    try:
        year = int(params.get("wage_year") or 2026)
    except (TypeError, ValueError):
        year = 2026
    if year not in MIN_WAGE_TABLES:
        year = 2026

    ward_raw = str(params.get("location_ward") or "").strip()
    if prov_id == "quang_ngai" and not ward_raw and not params.get("wage_region_manual"):
        ward_raw = prov_info["default_ward"]

    # Normalize old prefixed ward names (e.g. "Phường Cẩm Thành" -> "Cẩm Thành") for clean display
    subzone_param = str(params.get("location_subzone") or "east").strip().lower()
    if subzone_param not in ("east", "west"):
        subzone_param = "east"

    region_manual = bool(params.get("wage_region_manual", False))
    req_region = str(params.get("wage_region") or "").strip().upper()
    if req_region not in VALID_REGIONS:
        req_region = ""

    inferred = None
    zone_code = ""
    col_number = ""
    special_coeff = 1.0
    special_note = ""
    special_codes: Tuple[str, ...] = ()

    if prov_id == "quang_ngai":
        inferred = infer_quang_ngai_locality(ward_raw, fallback_subzone=subzone_param)
        if region_manual and req_region:
            region = req_region
            subzone = subzone_param
            if region == "III":
                zone_code = "col8" if subzone == "west" else "col7"
                col_number = "[8]" if subzone == "west" else "[7]"
            elif region == "IV":
                zone_code = "col10" if subzone == "west" else "col9"
                col_number = "[10]" if subzone == "west" else "[9]"
            region_note = f"Chọn trực tiếp Vùng {region}" + (f", Cột {col_number}" if col_number else "") + " (ghi đè tự suy từ xã/phường)"
        else:
            region = inferred["region"]
            subzone = inferred["subzone"]
            zone_code = inferred["zone_code"]
            col_number = inferred["col_number"]
            special_coeff = inferred["special_coeff"]
            special_note = inferred["special_note"]
            special_codes = inferred["special_codes"]
            region_note = inferred["inferred_reason"]
    else:
        region = req_region or prov_info["default_region"]
        subzone = "east"
        region_note = f"Vùng {region} tại {prov_info['name']}" + (f" ({ward_raw})" if ward_raw else "")

    min_wage_meta = MIN_WAGE_TABLES[year]
    min_wage_reg = min_wage_meta["regions"][region]

    published_status = "unpublished"  # "published" | "pending_2027" | "unpublished"
    published_source = ""
    published_date = ""
    published_zone_label = ""
    warning_message = ""
    default_rates_map: Dict[str, int] = {}

    if prov_id == "quang_ngai" and zone_code in PUBLISHED_QN_QD797_RATES:
        z_tbl = PUBLISHED_QN_QD797_RATES[zone_code]
        published_zone_label = z_tbl["column_label"] + (
            f" · hệ số ×{str(special_coeff).replace('.', ',')}" if special_coeff != 1.0 else ""
        )
        for code, base_nc in base_labor_rates.items():
            raw_r = int(z_tbl["rates"].get(code, base_nc["base_rate"]))
            if special_coeff != 1.0 and code in special_codes:
                raw_r = int(round(raw_r * special_coeff))
            default_rates_map[code] = raw_r

        if year == 2026:
            published_status = "published"
            published_source = f"{z_tbl['doc_no']} — Cột {col_number}"
            if special_coeff != 1.0:
                published_source += f" (hệ số ×{str(special_coeff).replace('.', ',')} mục I)"
            published_date = z_tbl["effective_date"]
        else:
            published_status = "pending_2027"
            published_source = f"Tạm giữ {z_tbl['doc_no']} — Cột {col_number} (chờ SXD công bố năm 2027)"
            if special_coeff != 1.0:
                published_source += f" (hệ số ×{str(special_coeff).replace('.', ',')} mục I)"
            published_date = z_tbl["effective_date"]
            warning_message = (
                f"Năm {year} vượt thời điểm bảng giá công bố ({QN_QD797_SHORT}) — chờ Sở Xây dựng Quảng Ngãi công bố đơn giá nhân công mới. "
                f"Mức lương tối thiểu vùng {region} năm {year} là {min_wage_reg['monthly']:,} đ/tháng ({min_wage_meta['doc_no']}) CHỈ là tham chiếu; "
                f"app KHÔNG tự tăng giá nhân công theo tỷ lệ lương tối thiểu. Hãy sửa tay từng ô vàng khi có công bố mới."
            ).replace(",", ".")
    else:
        published_status = "unpublished"
        published_source = f"Chưa có bảng giá nhân công công bố của {prov_info['name']} (Vùng {region}, năm {year}) trong app — nhập tay"
        published_date = "Chưa công bố trong app"
        published_zone_label = f"{prov_info['name']} — Vùng {region}"
        for code, base_nc in base_labor_rates.items():
            default_rates_map[code] = int(round(float(base_nc["base_rate"])))
        if prov_id == "quang_ngai" and region in ("I", "II"):
            warning_message = (
                f"Tỉnh Quảng Ngãi không có địa bàn Vùng {region} trong {QN_QD797_SHORT} (chỉ có Vùng III: cột [7]/[8] và Vùng IV: cột [9]/[10]). "
                f"Vui lòng chọn đúng Vùng III/IV hoặc nhập tay đơn giá nhân công vào các ô vàng."
            )
        else:
            warning_message = (
                f"Chưa có bảng giá nhân công công bố của {prov_info['name']} (Vùng {region}, năm {year}) trong app — "
                f"đang giữ mức tạm để không trống dự toán. Vui lòng tra công bố của Sở Xây dựng {prov_info['name']} "
                f"và nhập tay từng đơn giá vào các ô vàng bên dưới (app KHÔNG tự bịa từ lương tối thiểu vùng)."
            )

    raw_overrides = params.get("labor_rate_overrides")
    clean_overrides: Dict[str, int] = {}
    if isinstance(raw_overrides, dict):
        for code, val in raw_overrides.items():
            if code in base_labor_rates:
                parsed = _parse_pos_rate(val)
                if parsed is not None:
                    clean_overrides[code] = int(parsed)

    effective_labor: Dict[str, Dict[str, Any]] = {}
    labor_rows: List[Dict[str, Any]] = []
    any_user_override = False

    for code, base_nc in base_labor_rates.items():
        nc_copy = copy.deepcopy(base_nc)
        if code in _QD797_GRADE_META:
            grade_label, display_name = _QD797_GRADE_META[code]
        else:
            grade_label, display_name = code, nc_copy["name"]

        is_coeff_applied = (special_coeff != 1.0 and code in special_codes)
        raw_col_rate = int(PUBLISHED_QN_QD797_RATES[zone_code]["rates"].get(code, base_nc["base_rate"])) if (prov_id == "quang_ngai" and zone_code in PUBLISHED_QN_QD797_RATES) else int(round(float(base_nc["base_rate"])))
        local_default = int(default_rates_map.get(code, raw_col_rate))
        is_override = code in clean_overrides and clean_overrides[code] != local_default
        applied_rate = int(clean_overrides[code]) if code in clean_overrides else local_default
        if is_override:
            any_user_override = True

        nc_copy["name"] = display_name
        nc_copy["grade_label"] = grade_label
        nc_copy["base_rate"] = applied_rate
        nc_copy["raw_col_rate"] = raw_col_rate
        nc_copy["local_default_rate"] = local_default
        nc_copy["coeff_applied"] = special_coeff if is_coeff_applied else 1.0
        nc_copy["is_user_override"] = is_override

        if is_override:
            src_tag = "Người dùng nhập tay"
        elif published_status == "published":
            src_tag = f"QĐ 797 Cột {col_number}" + (f" ×{str(special_coeff).replace('.', ',')}" if is_coeff_applied else "")
        elif published_status == "pending_2027":
            src_tag = f"Tạm giữ QĐ 797 {col_number} (chờ 2027)" + (f" ×{str(special_coeff).replace('.', ',')}" if is_coeff_applied else "")
        else:
            src_tag = "Chưa có công bố — nhập tay"

        nc_copy["rate_source"] = src_tag
        effective_labor[code] = nc_copy
        labor_rows.append({
            "code": code,
            "grade_label": grade_label,
            "name": display_name,
            "unit": nc_copy.get("unit", "công"),
            "hcb": nc_copy.get("hcb", 1.0),
            "avg_hcb": nc_copy.get("avg_hcb", 1.0),
            "raw_col_rate": raw_col_rate,
            "coeff_applied": special_coeff if is_coeff_applied else 1.0,
            "local_default_rate": local_default,
            "applied_rate": applied_rate,
            "is_user_override": is_override,
            "source_tag": src_tag,
        })

    # Đồng bộ phần lương thợ lái/vận hành máy trong May_TC
    effective_machines: Dict[str, Dict[str, Any]] = {}
    for m_code, mc in base_machine_rates.items():
        mc_copy = copy.deepcopy(mc)
        drv_nc = mc.get("driver_nc")
        drv_cnt = float(mc.get("driver_cnt", 0.0) or 0.0)
        base_fuel = round(float(mc.get("fuel_cost", 0.0) or 0.0))
        base_shift = round(float(mc.get("shift_rate", 0.0) or 0.0))
        if drv_nc and drv_nc in base_labor_rates and drv_cnt > 0:
            base_drv_wage = round(drv_cnt * float(base_labor_rates[drv_nc]["base_rate"]))
            dep_other = max(0, round(base_shift - base_fuel - base_drv_wage))
            new_drv_wage = round(drv_cnt * float(effective_labor[drv_nc]["base_rate"]))
            mc_copy["dep_other_cost"] = dep_other
            mc_copy["driver_wage_cost"] = new_drv_wage
            mc_copy["shift_rate"] = round(base_fuel + new_drv_wage + dep_other)
        else:
            mc_copy["dep_other_cost"] = max(0, round(base_shift - base_fuel))
            mc_copy["driver_wage_cost"] = 0
            mc_copy["shift_rate"] = base_shift
        effective_machines[m_code] = mc_copy

    price_sources_audit: List[Dict[str, Any]] = [
        {
            "group": "Định mức hao phí lắp đặt điện & TBA",
            "source": "Thông tư 36/2022/TT-BCT (ban hành 22/12/2022, hiệu lực 10/02/2023) & TT38/2026/TT-BXD (XD móng)",
            "location_scope": "Toàn quốc (chỉ định mức hao phí, KHÔNG chứa đơn giá tiền)",
            "effective_time": "ĐM36: 10/02/2023 · TT38: 01/07/2026",
            "auto_by_location": True,
            "status": "norm_only",
            "note": "TT36/2022/TT-BCT chỉ quy định hao phí công/VL/ca máy; đơn giá tiền nhân công lấy theo công bố Sở Xây dựng địa phương.",
        },
        {
            "group": "Đơn giá nhân công xây dựng & lắp đặt (Nhóm I–IV, VH, LX, KS)",
            "source": ("Người dùng nhập tay trên nền " if any_user_override else "") + published_source,
            "location_scope": f"{prov_info['name']} · Vùng {region}" + (f" · Cột {col_number}" if col_number else "") + (f" · {ward_raw}" if ward_raw else ""),
            "effective_time": f"Năm {year} (ĐG NC: {published_date}; LTT vùng: {min_wage_meta['doc_no']})",
            "auto_by_location": published_status == "published",
            "status": "user_override" if any_user_override else published_status,
            "note": (
                f"Tự đổi theo 96 xã/phường/đặc khu Quảng Ngãi gắn 4 cột [7]/[8]/[9]/[10] của {QN_QD797_SHORT}; tự áp hệ số ×1,10 (Tây Trà, Tây Trà Bồng, Thanh Bồng) & ×1,17 (Đặc khu Lý Sơn) cho mục I."
                if published_status == "published"
                else warning_message
            ),
        },
        {
            "group": "Đơn giá ca máy thi công (13 loại máy — May_TC)",
            "source": "Lương thợ lái/VH tự đồng bộ từ Bảng lương NC QĐ 797; nhiên liệu & khấu hao theo mặt bằng EVNCPC / QNg 2026",
            "location_scope": "Lương lái tự đổi theo cột [7]–[10] · Nhiên liệu/khấu hao cố định tham chiếu QNg 2026",
            "effective_time": "2026 (chưa tự đổi theo giá nhiên liệu từng tỉnh)",
            "auto_by_location": False,
            "status": "partial",
            "note": "Sửa tay nhiên liệu/khấu hao trực tiếp tại sheet May_TC nếu lập dự toán ngoài Quảng Ngãi.",
        },
        {
            "group": "Đơn giá VTTB điện & Vật liệu xây dựng (VL_TB)",
            "source": "Đơn giá tham chiếu mặt bằng EVNCPC / PC Quảng Ngãi 2026",
            "location_scope": "Cố định tham chiếu Quảng Ngãi 2026 (CHƯA tự đổi theo tỉnh/tháng)",
            "effective_time": "2026",
            "auto_by_location": False,
            "status": "fixed_warning",
            "note": "Cần đối chiếu công bố giá VLXD địa phương / báo giá thực tế và chỉnh tại tab Bảng kê VTTB hoặc ô vàng sheet VL_TB.",
        },
        {
            "group": "Đơn giá cước vận chuyển & bốc dỡ (Van_Chuyen)",
            "source": "Định mức bốc dỡ/VCTC theo Thông tư 36/2022/TT-BCT; mã cước cơ giới Chương AM (TT12/2021/TT-BXD); đơn giá tiền tham chiếu QNg 2026",
            "location_scope": "Đơn giá tiền cố định tham chiếu QNg 2026 (CHƯA tự đổi theo tỉnh)",
            "effective_time": "2026",
            "auto_by_location": False,
            "status": "fixed_warning",
            "note": "Đơn giá tiền (đ/T·km, đ/tấn, đ/m³) chỉnh trực tiếp tại mục Vận chuyển VTTB hoặc ô vàng sheet Van_Chuyen.",
        },
    ]

    wage_context = {
        "province_id": prov_id,
        "province_name": prov_info["name"],
        "ward": ward_raw,
        "subzone": subzone,
        "zone_code": zone_code,
        "col_number": col_number,
        "subzone_label": (
            "Quảng Ngãi cũ" if (prov_id == "quang_ngai" and subzone == "east")
            else ("Kon Tum cũ" if (prov_id == "quang_ngai" and subzone == "west") else prov_info["name"])
        ),
        "region": region,
        "region_manual": region_manual,
        "region_note": region_note,
        "year": year,
        "min_wage_monthly": min_wage_reg["monthly"],
        "min_wage_hourly": min_wage_reg["hourly"],
        "min_wage_doc": min_wage_meta["doc_no"],
        "min_wage_effective": min_wage_meta["effective_date"],
        "published_status": published_status,
        "published_source": published_source,
        "published_short": QN_QD797_SHORT,
        "published_date": published_date,
        "published_zone_label": published_zone_label,
        "published_urls": QN_QD797_URLS,
        "special_coeff": special_coeff,
        "special_note": special_note,
        "has_user_overrides": any_user_override,
        "user_override_count": sum(1 for r in labor_rows if r["is_user_override"]),
        "labor_rate_overrides": clean_overrides,
        "warning_message": warning_message,
        "tt37_transition_note": (
            "Thông tư 36/2022/TT-BCT chỉ ban hành định mức hao phí (không ấn định đơn giá tiền). "
            "Đơn giá nhân công do Sở Xây dựng khảo sát/công bố theo địa bàn (ngày công 8 giờ, 26 ngày/tháng, "
            "đã gồm lương, phụ cấp và các khoản người lao động phải trả)."
        ),
        "labor_rows": labor_rows,
        "price_sources_audit": price_sources_audit,
    }

    return {
        "wage_context": wage_context,
        "effective_labor": effective_labor,
        "effective_machines": effective_machines,
    }


def get_wage_catalog_payload() -> Dict[str, Any]:
    """Dữ liệu tĩnh gửi xuống frontend qua /api/catalog để dựng dropdown 96 địa bàn Quảng Ngãi."""
    return {
        "provinces": PROVINCE_CATALOG,
        "years": list(VALID_YEARS),
        "regions": list(VALID_REGIONS),
        "min_wage_tables": MIN_WAGE_TABLES,
        "quang_ngai_wards": {
            "col7": QN_COL7_WARDS,
            "col8": QN_COL8_WARDS,
            "col9": QN_COL9_WARDS,
            "col10": QN_COL10_WARDS,
        },
        "published_qn_qd797": PUBLISHED_QN_QD797_RATES,
        "published_urls": QN_QD797_URLS,
        "published_short": QN_QD797_SHORT,
    }
