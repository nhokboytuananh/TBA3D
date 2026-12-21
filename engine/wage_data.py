"""
Địa điểm xây dựng, lương tối thiểu vùng & bảng đơn giá nhân công công bố theo địa phương.

CHUẨN PHÁP LÝ HIỆN HÀNH (TỪ 01/07/2026):
- Nghị định 206/2026/NĐ-CP (thay thế NĐ 10/2021/NĐ-CP): quản lý chi phí đầu tư xây dựng.
- Thông tư 36/2026/TT-BXD (thay thế TT11/2021/TT-BXD): phương pháp xác định và quản lý chi phí.
- Thông tư 37/2026/TT-BXD (thay thế TT13/2021/TT-BXD + TT01/2025/TT-BXD): phương pháp xác định
  giá nhân công theo NHÓM (bỏ hệ thống bậc thợ) & giá ca máy thi công (Phụ lục IV).
- Thông tư 38/2026/TT-BXD (thay thế TT12/2021/TT-BXD): định mức dự toán xây dựng.
- Thông tư 36/2022/TT-BCT (22/12/2022, hiệu lực 10/02/2023): định mức hao phí chuyên ngành
  lắp đặt đường dây tải điện & lắp đặt trạm biến áp (KHÔNG tự cho đơn giá tiền).
- Quảng Ngãi: Công văn số 4895/SXD-KTVL ngày 01/07/2026 của Sở Xây dựng tỉnh Quảng Ngãi
  (chuyển đổi giá nhân công xây dựng sang NHÓM theo TT37/2026/TT-BXD — thay thế các bảng
  theo bậc thợ cũ trước 01/07/2026):
    • Cột [4]: Vùng III — Quảng Ngãi cũ (14 xã/phường)
    • Cột [5]: Vùng III — Kon Tum cũ (11 xã/phường)
    • Cột [6]: Vùng IV  — Quảng Ngãi cũ (42 xã/phường/đặc khu)
    • Cột [7]: Vùng IV  — Kon Tum cũ (29 xã/phường)
- Hệ số địa bàn đặc thù (áp cho cột [6] — Nhóm nhân công XD + vận hành máy/tàu thuyền + thợ lặn):
    • Xã Tây Trà, Tây Trà Bồng, Thanh Bồng: cột [6] × 1,10
    • Đặc khu Lý Sơn:                       cột [6] × 1,17
- Lương tối thiểu vùng I–IV (NĐ 293/2025/NĐ-CP năm 2026; NĐ 399/2026/NĐ-CP từ 01/01/2027)
  chỉ là CĂN CỨ THAM CHIẾU pháp lý, KHÔNG dùng thay đơn giá nhân công và KHÔNG tự nhân tỷ lệ
  tăng giá năm 2027.
"""

from __future__ import annotations

import copy
import math
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

from .wages_loader import (
    load_wage_registry,
    load_wage_pack_by_id,
    resolve_annual_wage_pack,
    validate_custom_wage_pack,
)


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
# 2. Đủ 96 xã/phường/đặc khu Quảng Ngãi gắn sẵn 4 cột [4], [5], [6], [7]
#    (Công văn 4895/SXD-KTVL ngày 01/07/2026 — SXD Quảng Ngãi)
# ---------------------------------------------------------------------------
QN_COL4_WARDS: List[str] = [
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

QN_COL5_WARDS: List[str] = [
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

QN_COL6_WARDS: List[str] = [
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

QN_COL7_WARDS: List[str] = [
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

# Các mã áp dụng hệ số địa bàn đặc thù (cột [6] × 1,10 cho Tây Trà/Tây Trà Bồng/Thanh Bồng; × 1,17 cho Lý Sơn):
# Nhóm nhân công xây dựng (Nhóm 1–4, Vận hành máy, Lái xe) + Vận hành tàu thuyền + Thợ lặn.
# (Kỹ sư khảo sát/thí nghiệm/trực tiếp và Nghệ nhân KHÔNG nhân hệ số.)
_COEFF_APPLICABLE_CODES: Tuple[str, ...] = (
    "NCXD-N01-TT37",
    "NCXD-N02-TT37",
    "NCXD-N03-TT37",
    "NCXD-N04-TT37",
    "VH-TT37",
    "LX-TT37",
    "TTTM-TT37",
    "MTTS-TT37",
    "MTTB-TT37",
    "TTRU-TT37",
    "TPHO-TT37",
    "TLAN-TT37",
)

# Hệ số đặc thù theo Công văn 4895/SXD-KTVL (01/07/2026)
_QN_SPECIAL_COEFFS: Dict[str, Tuple[float, str]] = {
    "tay tra bong": (1.10, "Tây Trà Bồng: cột [6] × 1,10 (Nhóm I + vận hành máy/tàu + thợ lặn)"),
    "tay tra": (1.10, "Tây Trà: cột [6] × 1,10 (Nhóm I + vận hành máy/tàu + thợ lặn)"),
    "thanh bong": (1.10, "Thanh Bồng: cột [6] × 1,10 (Nhóm I + vận hành máy/tàu + thợ lặn)"),
    "ly son": (1.17, "Đặc khu Lý Sơn: cột [6] × 1,17 (Nhóm I + vận hành máy/tàu + thợ lặn)"),
}


# ---------------------------------------------------------------------------
# 3. Bảng đơn giá nhân công công bố chính thức — SXD Quảng Ngãi
#    Công văn 4895/SXD-KTVL ngày 01/07/2026 (theo TT37/2026/TT-BXD — 4 cột [4]/[5]/[6]/[7])
# ---------------------------------------------------------------------------
QN_CV4895_SHORT = "CV 4895/SXD-KTVL (01/07/2026) — TT37/2026/TT-BXD"
QN_CV4895_DOC = "Công văn 4895/SXD-KTVL ngày 01/07/2026 (Sở Xây dựng tỉnh Quảng Ngãi — theo TT37/2026/TT-BXD)"
QN_CV4895_DATE = "01/07/2026"

# Thứ tự chuẩn 14 nhóm nhân công theo CV 4895/SXD-KTVL (không dùng bậc thợ)
CV4895_LABOR_ORDER: List[Tuple[str, str, str, str, bool]] = [
    ("NCXD-N01-TT37", "Nhóm 1 (Mục I)", "Nhân công xây dựng — Nhóm 1 (quy đổi TT37/2026)", "công", True),
    ("NCXD-N02-TT37", "Nhóm 2 (Mục I)", "Nhân công xây dựng — Nhóm 2 (quy đổi TT37/2026)", "công", True),
    ("NCXD-N03-TT37", "Nhóm 3 (Mục I)", "Nhân công xây dựng — Nhóm 3 (quy đổi TT37/2026)", "công", True),
    ("NCXD-N04-TT37", "Nhóm 4 (Mục I)", "Nhân công lắp đặt điện & TBA — Nhóm 4 (quy đổi TT37/2026)", "công", True),
    ("VH-TT37", "Vận hành máy", "Nhân công vận hành, điều khiển máy thi công (TT37/2026)", "công", True),
    ("LX-TT37", "Lái xe", "Lái xe ô tô tải / cần trục / xe nâng (TT37/2026)", "công", True),
    ("TTTM-TT37", "Vận hành tàu thuyền", "Thủy thủ / thợ máy / thợ điện (CV 4895)", "công", False),
    ("MTTS-TT37", "Tàu sông", "Máy trưởng / máy I / II / điện trưởng / KTV cuốc tàu sông", "công", False),
    ("MTTB-TT37", "Tàu biển", "Máy trưởng / máy I / II / điện trưởng / KTV cuốc tàu biển", "công", False),
    ("TTRU-TT37", "Tàu thuyền", "Thuyền trưởng (CV 4895)", "công", False),
    ("TPHO-TT37", "Tàu thuyền", "Thuyền phó (CV 4895)", "công", False),
    ("KS-TT37", "Kỹ sư", "Kỹ sư khảo sát / thí nghiệm / trực tiếp (CV 4895)", "công", True),
    ("TLAN-TT37", "Thợ lặn", "Thợ lặn (CV 4895)", "công", False),
    ("NGHE-TT37", "Nghệ nhân", "Nghệ nhân (CV 4895)", "công", False),
]

CV4895_META_BY_CODE: Dict[str, Tuple[str, str, str, bool]] = {
    code: (grp, name, unit, used_in_calc) for code, grp, name, unit, used_in_calc in CV4895_LABOR_ORDER
}

PUBLISHED_QN_CV4895_RATES: Dict[str, Dict[str, Any]] = {
    "col4": {
        "zone_code": "col4",
        "col_number": "[4]",
        "column_label": "Cột [4] — Vùng III (Quảng Ngãi cũ)",
        "region": "III",
        "subzone": "east",
        "doc_no": QN_CV4895_DOC,
        "effective_date": QN_CV4895_DATE,
        "rates": {
            "NCXD-N01-TT37": 237_500,
            "NCXD-N02-TT37": 267_700,
            "NCXD-N03-TT37": 277_800,
            "NCXD-N04-TT37": 299_600,
            "VH-TT37": 288_000,
            "LX-TT37": 285_200,
            "TTTM-TT37": 318_300,
            "MTTS-TT37": 349_800,
            "MTTB-TT37": 394_800,
            "TTRU-TT37": 399_000,
            "TPHO-TT37": 399_000,
            "KS-TT37": 312_900,
            "TLAN-TT37": 553_600,
            "NGHE-TT37": 527_000,
        },
    },
    "col5": {
        "zone_code": "col5",
        "col_number": "[5]",
        "column_label": "Cột [5] — Vùng III (Kon Tum cũ)",
        "region": "III",
        "subzone": "west",
        "doc_no": QN_CV4895_DOC,
        "effective_date": QN_CV4895_DATE,
        "rates": {
            "NCXD-N01-TT37": 239_800,
            "NCXD-N02-TT37": 268_800,
            "NCXD-N03-TT37": 279_000,
            "NCXD-N04-TT37": 301_300,
            "VH-TT37": 298_100,
            "LX-TT37": 284_800,
            "TTTM-TT37": 305_000,
            "MTTS-TT37": 324_000,
            "MTTB-TT37": None,
            "TTRU-TT37": 389_000,
            "TPHO-TT37": 362_000,
            "KS-TT37": 281_800,
            "TLAN-TT37": 534_000,
            "NGHE-TT37": 504_000,
        },
    },
    "col6": {
        "zone_code": "col6",
        "col_number": "[6]",
        "column_label": "Cột [6] — Vùng IV (Quảng Ngãi cũ)",
        "region": "IV",
        "subzone": "east",
        "doc_no": QN_CV4895_DOC,
        "effective_date": QN_CV4895_DATE,
        "rates": {
            "NCXD-N01-TT37": 228_300,
            "NCXD-N02-TT37": 256_400,
            "NCXD-N03-TT37": 266_100,
            "NCXD-N04-TT37": 287_000,
            "VH-TT37": 276_400,
            "LX-TT37": 272_000,
            "TTTM-TT37": 303_100,
            "MTTS-TT37": 333_100,
            "MTTB-TT37": 376_000,
            "TTRU-TT37": 380_000,
            "TPHO-TT37": 380_000,
            "KS-TT37": 298_600,
            "TLAN-TT37": 527_200,
            "NGHE-TT37": 502_000,
        },
    },
    "col7": {
        "zone_code": "col7",
        "col_number": "[7]",
        "column_label": "Cột [7] — Vùng IV (Kon Tum cũ)",
        "region": "IV",
        "subzone": "west",
        "doc_no": QN_CV4895_DOC,
        "effective_date": QN_CV4895_DATE,
        "rates": {
            "NCXD-N01-TT37": 233_600,
            "NCXD-N02-TT37": 265_400,
            "NCXD-N03-TT37": 275_400,
            "NCXD-N04-TT37": 297_400,
            "VH-TT37": 296_300,
            "LX-TT37": 283_100,
            "TTTM-TT37": 288_000,
            "MTTS-TT37": 312_000,
            "MTTB-TT37": None,
            "TTRU-TT37": 371_000,
            "TPHO-TT37": 345_000,
            "KS-TT37": 273_500,
            "TLAN-TT37": 509_000,
            "NGHE-TT37": 479_000,
        },
    },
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
        "note": "Đã nạp bảng giá nhân công theo NHÓM CV 4895/SXD-KTVL (01/07/2026 — TT37/2026/TT-BXD) đủ 4 cột [4]/[5]/[6]/[7] cho 96 địa bàn.",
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


_QN_COL4_KEYS = {_normalize_ward_core(w) for w in QN_COL4_WARDS}
_QN_COL5_KEYS = {_normalize_ward_core(w) for w in QN_COL5_WARDS} | {
    "ngoc bay", "ngoc reo", "dak ro wa", "dak pxi", "dak mar", "dak ui", "dak ha",
    "dak cam", "dak bla", "ia chim", "kon tum",
}
_QN_COL6_KEYS = {_normalize_ward_core(w) for w in QN_COL6_WARDS}
_QN_COL7_KEYS = {_normalize_ward_core(w) for w in QN_COL7_WARDS} | {
    "ngoc tu", "ngoc linh", "dak to kan", "dak pek", "dak mon", "dak plo", "dak long",
    "dak koi", "dak rve", "dak sao", "ro koi", "bo y", "kon dao", "kon plong", "mang den",
}


def infer_quang_ngai_locality(ward_name: str, fallback_subzone: str = "east") -> Dict[str, Any]:
    """
    Suy chính xác vùng lương (III/IV), cột giá CV 4895 ([4]/[5]/[6]/[7]) và hệ số đặc thù
    (×1,10 cho Tây Trà/Tây Trà Bồng/Thanh Bồng; ×1,17 cho Đặc khu Lý Sơn) từ tên địa bàn.
    """
    raw = str(ward_name or "").strip()
    core = _normalize_ward_core(raw)
    sub_fb = "west" if fallback_subzone == "west" else "east"

    if not core:
        zone = "col5" if sub_fb == "west" else "col4"
        col_n = "[5]" if zone == "col5" else "[4]"
        return {
            "region": "III",
            "subzone": sub_fb,
            "zone_code": zone,
            "col_number": col_n,
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"Mặc định Vùng III — Cột {col_n} ({QN_CV4895_SHORT})",
        }

    if core in _QN_COL4_KEYS:
        return {
            "region": "III",
            "subzone": "east",
            "zone_code": "col4",
            "col_number": "[4]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng III, Cột [4] Quảng Ngãi cũ ({QN_CV4895_SHORT})",
        }

    if core in _QN_COL5_KEYS:
        return {
            "region": "III",
            "subzone": "west",
            "zone_code": "col5",
            "col_number": "[5]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng III, Cột [5] Kon Tum cũ ({QN_CV4895_SHORT})",
        }

    for sp_key in ("tay tra bong", "tay tra", "thanh bong", "ly son"):
        if core == sp_key or sp_key in core:
            coeff, sp_note = _QN_SPECIAL_COEFFS[sp_key]
            return {
                "region": "IV",
                "subzone": "east",
                "zone_code": "col6",
                "col_number": "[6]",
                "matched_exact": True,
                "special_coeff": coeff,
                "special_note": sp_note,
                "special_codes": _COEFF_APPLICABLE_CODES,
                "inferred_reason": f"“{raw}” → Vùng IV, Cột [6] Quảng Ngãi cũ · áp tự động hệ số ×{str(coeff).replace('.', ',')}",
            }

    if core in _QN_COL6_KEYS:
        return {
            "region": "IV",
            "subzone": "east",
            "zone_code": "col6",
            "col_number": "[6]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng IV, Cột [6] Quảng Ngãi cũ ({QN_CV4895_SHORT})",
        }

    if core in _QN_COL7_KEYS:
        return {
            "region": "IV",
            "subzone": "west",
            "zone_code": "col7",
            "col_number": "[7]",
            "matched_exact": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” → Vùng IV, Cột [7] Kon Tum cũ ({QN_CV4895_SHORT})",
        }

    full_norm = _strip_vn(raw)
    if any(k in full_norm for k in ("kon tum", "mang den", "kon plong", "dak to", "ngoc hoi", "sa thay", "dak glei", "tu mo rong", "kon ray")):
        return {
            "region": "IV",
            "subzone": "west",
            "zone_code": "col7",
            "col_number": "[7]",
            "matched_exact": False,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"“{raw}” ngoài 25 xã/phường Vùng III → tự suy Vùng IV, Cột [7] Kon Tum cũ",
        }

    return {
        "region": "IV",
        "subzone": "east",
        "zone_code": "col6",
        "col_number": "[6]",
        "matched_exact": False,
        "special_coeff": 1.0,
        "special_note": "",
        "special_codes": (),
        "inferred_reason": f"“{raw}” ngoài 25 xã/phường Vùng III → tự suy Vùng IV, Cột [6] Quảng Ngãi cũ",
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
    Tính toán ngữ cảnh địa điểm, cột giá CV 4895/SXD-KTVL ([4]/[5]/[6]/[7]), hệ số đặc thù
    (Tây Trà/Tây Trà Bồng/Thanh Bồng ×1,10; Lý Sơn ×1,17), lương tối thiểu vùng tham chiếu,
    bảng đơn giá nhân công 14 nhóm hiệu lực và đồng bộ lương thợ lái/vận hành ca máy (PL IV TT37/2026).
    """
    prov_id = str(params.get("location_province") or "quang_ngai").strip().lower()
    if prov_id not in PROVINCE_BY_ID:
        prov_id = "other"
    prov_info = PROVINCE_BY_ID[prov_id]

    try:
        year = int(params.get("wage_year") or 2026)
    except (TypeError, ValueError):
        year = 2026
    if year < 2020 or year > 2100:
        year = 2026

    ward_raw = str(params.get("location_ward") or "").strip()
    if prov_id == "quang_ngai" and not ward_raw:
        ward_raw = prov_info["default_ward"]

    subzone_param = str(params.get("location_subzone") or "east").strip().lower()
    if subzone_param not in ("east", "west"):
        subzone_param = "east"

    # KHÓA hoàn toàn vùng/cột giá theo xã/phường — bỏ mọi đường đổi tay thủ công.
    inferred = None
    zone_code = ""
    col_number = ""
    special_coeff = 1.0
    special_note = ""
    special_codes: Tuple[str, ...] = ()

    if prov_id == "quang_ngai":
        inferred = infer_quang_ngai_locality(ward_raw, fallback_subzone=subzone_param)
        region = inferred["region"]
        subzone = inferred["subzone"]
        zone_code = inferred["zone_code"]
        col_number = inferred["col_number"]
        special_coeff = inferred["special_coeff"]
        special_note = inferred["special_note"]
        special_codes = inferred["special_codes"]
        region_note = inferred["inferred_reason"] + " (đã khóa theo xã/phường)"
    else:
        region = prov_info["default_region"]
        subzone = "east"
        region_note = f"Vùng {region} tại {prov_info['name']}" + (f" ({ward_raw})" if ward_raw else "") + " (đã khóa theo địa bàn)"

    if year in MIN_WAGE_TABLES:
        min_wage_meta = MIN_WAGE_TABLES[year]
    else:
        max_mw_yr = max(MIN_WAGE_TABLES.keys())
        min_wage_meta = MIN_WAGE_TABLES[max_mw_yr]
    min_wage_reg = min_wage_meta["regions"][region]

    published_status = "unpublished"  # "published" | "pending_2027" | "unpublished"
    published_source = ""
    published_date = ""
    published_zone_label = ""
    warning_message = ""

    raw_overrides = params.get("labor_rate_overrides")
    valid_codes = {code for code, *_ in CV4895_LABOR_ORDER} | set(base_labor_rates.keys())
    clean_overrides: Dict[str, int] = {}
    if isinstance(raw_overrides, dict):
        for code, val in raw_overrides.items():
            if code in valid_codes:
                parsed = _parse_pos_rate(val)
                if parsed is not None:
                    clean_overrides[code] = int(parsed)

    # Nạp bảng lương theo NĂM & VĂN BẢN (tách dữ liệu tại engine/wages/, KHÔNG ghi cứng 1 bảng duy nhất)
    custom_wage_tables = params.get("custom_wage_tables") if isinstance(params.get("custom_wage_tables"), dict) else None
    annual_res = resolve_annual_wage_pack(prov_id, year, custom_wage_tables=custom_wage_tables)
    active_pack = annual_res.get("pack")
    exact_year_match = bool(annual_res.get("exact_year_match", False))
    is_custom_loaded = bool(annual_res.get("is_custom_loaded", False))
    latest_loaded_year = annual_res.get("latest_loaded_year")
    loaded_years = annual_res.get("loaded_years") or []
    available_tables = annual_res.get("available_tables") or []

    pack_meta = (active_pack or {}).get("meta") or {}
    pack_columns = (active_pack or {}).get("columns") or {}
    pack_labor_order = (active_pack or {}).get("labor_order") or []

    # Fallback order from official CV 4895 list if custom pack omitted labor_order
    if pack_labor_order:
        effective_order = [
            (
                str(it["code"]),
                str(it.get("group_label") or "Nhóm"),
                str(it.get("name") or it["code"]),
                str(it.get("unit") or "công"),
                bool(it.get("used_in_calc", True)),
            )
            for it in pack_labor_order
            if isinstance(it, dict) and it.get("code")
        ]
    else:
        effective_order = list(CV4895_LABOR_ORDER)
    effective_meta_by_code = {c: (g, n, u, uc) for c, g, n, u, uc in effective_order}

    coeff_codes_set = set((active_pack or {}).get("coeff_applicable_codes") or _COEFF_APPLICABLE_CODES)

    if active_pack and pack_columns and zone_code in pack_columns:
        z_tbl = pack_columns[zone_code]
        p_doc = str(pack_meta.get("doc_no") or z_tbl.get("doc_no") or QN_CV4895_DOC)
        p_short = str(pack_meta.get("short_doc") or p_doc)
        p_eff = str(pack_meta.get("effective_date") or z_tbl.get("effective_date") or QN_CV4895_DATE)
        p_year = int(pack_meta.get("year") or year)
        published_zone_label = str(z_tbl.get("column_label") or f"Cột {col_number}") + (
            f" · hệ số ×{str(special_coeff).replace('.', ',')}" if special_coeff != 1.0 else ""
        )
        if exact_year_match:
            published_status = "published"
            custom_tag = " [Bảng năm mới người dùng nạp]" if is_custom_loaded else ""
            published_source = f"{p_doc} — Cột {col_number}{custom_tag}"
            if special_coeff != 1.0:
                published_source += f" (hệ số ×{str(special_coeff).replace('.', ',')} Nhóm I + VH máy/tàu + thợ lặn)"
            published_date = p_eff
            active_table_short = p_short
            active_table_year = p_year
        else:
            published_status = "pending_year"
            published_source = f"Chưa có bảng lương năm {year} (tạm tham chiếu bảng {p_year}: {p_short} — Cột {col_number})"
            if special_coeff != 1.0:
                published_source += f" (hệ số ×{str(special_coeff).replace('.', ',')})"
            published_date = p_eff
            active_table_short = f"{p_short} (bảng năm {p_year})"
            active_table_year = p_year
            warning_message = (
                f"CẢNH BÁO: Năm áp dụng {year} chưa có bảng lương công bố đã nạp "
                f"(bảng mới nhất hiện có: năm {latest_loaded_year or p_year} — {p_short}). "
                f"Mức lương tối thiểu vùng {region} năm {year} là {min_wage_reg['monthly']:,} đ/tháng ({min_wage_meta['doc_no']}) CHỈ là tham chiếu; "
                f"app KHÔNG lặng lẽ dùng giá năm {p_year} làm giá năm {year} và KHÔNG tự nhân tỷ lệ lương tối thiểu. "
                f"Hãy nạp file JSON bảng lương năm {year} khi Sở Xây dựng công bố hoặc sửa tay từng ô vàng."
            ).replace(",", ".")
    else:
        published_status = "unpublished"
        published_source = f"Chưa có bảng giá nhân công công bố của {prov_info['name']} (Vùng {region}, năm {year}) trong app — nhập tay"
        published_date = "Chưa công bố trong app"
        published_zone_label = f"{prov_info['name']} — Vùng {region}"
        active_table_short = "Chưa có bảng công bố"
        active_table_year = None
        warning_message = (
            f"Chưa có bảng giá nhân công công bố của {prov_info['name']} (Vùng {region}, năm {year}) trong app — "
            f"đang giữ mức tạm để không trống dự toán. Hãy nạp file JSON bảng lương địa phương hoặc nhập tay từng đơn giá vào các ô vàng "
            f"(app KHÔNG tự bịa từ lương tối thiểu vùng)."
        )

    effective_labor: Dict[str, Dict[str, Any]] = {}
    labor_rows: List[Dict[str, Any]] = []
    any_user_override = False

    ordered_codes = [c for c, *_ in effective_order] + [
        c for c in base_labor_rates.keys() if c not in effective_meta_by_code
    ]

    for code in ordered_codes:
        base_nc = base_labor_rates.get(code)
        grp_lbl, disp_name, unit_str, used_in_calc = effective_meta_by_code.get(
            code,
            ("Khác", base_nc["name"] if base_nc else code, base_nc.get("unit", "công") if base_nc else "công", True),
        )
        is_coeff_applied = (special_coeff != 1.0 and code in coeff_codes_set)

        raw_col_rate: Optional[int]
        if active_pack and pack_columns and zone_code in pack_columns:
            tbl_val = pack_columns[zone_code].get("rates", {}).get(code)
            raw_col_rate = int(round(tbl_val)) if tbl_val is not None else None
        else:
            raw_col_rate = int(round(float(base_nc["base_rate"]))) if base_nc else None

        not_applicable = (raw_col_rate is None and code not in clean_overrides)
        if raw_col_rate is not None:
            local_default: Optional[int] = int(round(raw_col_rate * special_coeff)) if is_coeff_applied else int(raw_col_rate)
        else:
            local_default = None

        is_override = (code in clean_overrides and clean_overrides[code] != local_default)
        if code in clean_overrides:
            applied_rate: Optional[int] = int(clean_overrides[code])
        else:
            applied_rate = local_default

        if is_override:
            any_user_override = True

        if is_override:
            src_tag = "Người dùng nhập tay"
        elif not_applicable:
            src_tag = "Không áp dụng (—)"
        elif published_status == "published":
            yr_tag = f"Năm {active_table_year}" + (" (nạp)" if is_custom_loaded else "")
            src_tag = f"{yr_tag} · Cột {col_number}" + (f" ×{str(special_coeff).replace('.', ',')}" if is_coeff_applied else "")
        elif published_status == "pending_year":
            src_tag = f"Tạm giữ {active_table_year} {col_number} (chờ {year})" + (f" ×{str(special_coeff).replace('.', ',')}" if is_coeff_applied else "")
        else:
            src_tag = "Chưa có công bố — nhập tay"

        nc_copy = copy.deepcopy(base_nc) if base_nc else {
            "code": code,
            "name": disp_name,
            "unit": unit_str,
            "hcb": 1.0,
            "base_rate": 0,
            "avg_hcb": 1.0,
        }
        nc_copy["name"] = disp_name
        nc_copy["group_label"] = grp_lbl
        nc_copy["unit"] = unit_str
        nc_copy["base_rate"] = int(applied_rate) if applied_rate is not None else 0
        nc_copy["raw_col_rate"] = raw_col_rate
        nc_copy["local_default_rate"] = local_default
        nc_copy["coeff_applied"] = special_coeff if (is_coeff_applied and raw_col_rate is not None) else 1.0
        nc_copy["is_user_override"] = is_override
        nc_copy["not_applicable"] = not_applicable
        nc_copy["used_in_calc"] = used_in_calc
        nc_copy["rate_source"] = src_tag

        effective_labor[code] = nc_copy
        labor_rows.append({
            "code": code,
            "group_label": grp_lbl,
            "name": disp_name,
            "unit": unit_str,
            "hcb": nc_copy.get("hcb", 1.0),
            "avg_hcb": nc_copy.get("avg_hcb", 1.0),
            "raw_col_rate": raw_col_rate,
            "coeff_applied": special_coeff if (is_coeff_applied and raw_col_rate is not None) else 1.0,
            "local_default_rate": local_default,
            "applied_rate": applied_rate,
            "is_user_override": is_override,
            "not_applicable": not_applicable,
            "used_in_calc": used_in_calc,
            "source_tag": src_tag,
        })

    # Đồng bộ phần lương thợ lái/vận hành máy trong May_TC (Phụ lục IV TT37/2026/TT-BXD + CV 4895)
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
            "source": "Thông tư 36/2022/TT-BCT (ban hành 22/12/2022, hiệu lực 10/02/2023) & Thông tư 38/2026/TT-BXD (hiệu lực 01/07/2026)",
            "location_scope": "Toàn quốc (chỉ định mức hao phí, KHÔNG chứa đơn giá tiền)",
            "effective_time": "ĐM36: 10/02/2023 · TT38: 01/07/2026",
            "auto_by_location": True,
            "status": "norm_only",
            "note": "TT36/2022/TT-BCT quy định hao phí công/VL/ca máy; định mức nhân công đã quy đổi sang NHÓM theo TT37/2026/TT-BXD (bỏ bậc thợ).",
        },
        {
            "group": "Đơn giá nhân công theo NHÓM (14 nhóm — CV 4895/SXD-KTVL)",
            "source": ("Người dùng nhập tay trên nền " if any_user_override else "") + published_source,
            "location_scope": f"{prov_info['name']} · Vùng {region}" + (f" · Cột {col_number}" if col_number else "") + (f" · {ward_raw}" if ward_raw else ""),
            "effective_time": f"Năm {year} (CV 4895: {published_date}; LTT vùng: {min_wage_meta['doc_no']})",
            "auto_by_location": published_status == "published",
            "status": "user_override" if any_user_override else published_status,
            "note": (
                f"Tự đổi & khóa vùng/cột theo 96 xã/phường/đặc khu Quảng Ngãi gắn 4 cột [4]/[5]/[6]/[7] của {QN_CV4895_SHORT}; tự áp hệ số ×1,10 (Tây Trà, Tây Trà Bồng, Thanh Bồng) & ×1,17 (Đặc khu Lý Sơn) cho Nhóm I + vận hành máy/tàu + thợ lặn."
                if published_status == "published"
                else warning_message
            ),
        },
        {
            "group": "Đơn giá ca máy thi công (13 loại máy — May_TC)",
            "source": "Phụ lục IV TT37/2026/TT-BXD + nhiên liệu Petrolimex + nhân công vận hành/lái xe CV 4895/SXD-KTVL (01/07/2026)",
            "location_scope": "Lương lái/VH tự đổi theo cột [4]–[7] · Nhiên liệu Petrolimex/khấu hao sửa tay tại May_TC",
            "effective_time": "Từ 01/07/2026",
            "auto_by_location": False,
            "status": "partial",
            "note": "Cập nhật giá nhiên liệu Petrolimex theo kỳ điều hành hoặc khấu hao trực tiếp tại sheet May_TC khi cần.",
        },
        {
            "group": "Đơn giá VTTB điện & Vật liệu xây dựng (VL_TB)",
            "source": "Đơn giá tham chiếu mặt bằng EVNCPC / PC Quảng Ngãi 2026 (TT36/2026/TT-BXD, NĐ 206/2026/NĐ-CP)",
            "location_scope": "Cố định tham chiếu Quảng Ngãi 2026 (CHƯA tự đổi theo tỉnh/tháng)",
            "effective_time": "2026",
            "auto_by_location": False,
            "status": "fixed_warning",
            "note": "Đối chiếu công bố giá VLXD địa phương / báo giá thực tế và chỉnh tại tab Bảng kê VTTB hoặc ô vàng sheet VL_TB.",
        },
        {
            "group": "Đơn giá cước vận chuyển & bốc dỡ (Van_Chuyen)",
            "source": "Định mức bốc dỡ/VCTC theo TT36/2022/TT-BCT chuyên ngành; mã AM.* / đất thừa AB.* đối chiếu TT38/2026/TT-BXD & bảng cước địa phương",
            "location_scope": "Đơn giá tiền cố định tham chiếu QNg 2026 (CHƯA tự đổi theo tỉnh)",
            "effective_time": "Từ 01/07/2026",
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
        "region_manual": False,
        "region_locked": True,
        "region_note": region_note,
        "year": year,
        "min_wage_monthly": min_wage_reg["monthly"],
        "min_wage_hourly": min_wage_reg["hourly"],
        "min_wage_doc": min_wage_meta["doc_no"],
        "min_wage_effective": min_wage_meta["effective_date"],
        "published_status": published_status,
        "published_source": published_source,
        "published_short": active_table_short,
        "published_date": published_date,
        "published_zone_label": published_zone_label,
        "active_table_year": active_table_year,
        "exact_year_match": exact_year_match,
        "is_custom_loaded": is_custom_loaded,
        "latest_loaded_year": latest_loaded_year,
        "loaded_years": loaded_years,
        "available_tables": available_tables,
        "update_cycle": "Hằng năm (01 lần/năm khi Sở Xây dựng công bố bảng mới)",
        "special_coeff": special_coeff,
        "special_note": special_note,
        "has_user_overrides": any_user_override,
        "user_override_count": sum(1 for r in labor_rows if r["is_user_override"]),
        "labor_rate_overrides": clean_overrides,
        "warning_message": warning_message,
        "tt37_transition_note": (
            "Áp dụng từ 01/07/2026: NĐ 206/2026/NĐ-CP; TT36/2026/TT-BXD; TT37/2026/TT-BXD "
            "(đơn giá nhân công tính theo NHÓM, bỏ bậc thợ; giá ca máy theo Phụ lục IV TT37/2026 + nhiên liệu Petrolimex); "
            "TT38/2026/TT-BXD. TT36/2022/TT-BCT chỉ ban hành định mức hao phí chuyên ngành điện."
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
    """Dữ liệu tĩnh gửi xuống frontend qua /api/catalog để dựng dropdown 96 địa bàn Quảng Ngãi & registry bảng lương theo năm."""
    reg = load_wage_registry()
    official_qn_2026 = load_wage_pack_by_id("quang_ngai_2026_cv4895")
    return {
        "provinces": PROVINCE_CATALOG,
        "years": list(VALID_YEARS),
        "regions": list(VALID_REGIONS),
        "min_wage_tables": MIN_WAGE_TABLES,
        "quang_ngai_wards": {
            "col4": QN_COL4_WARDS,
            "col5": QN_COL5_WARDS,
            "col6": QN_COL6_WARDS,
            "col7": QN_COL7_WARDS,
        },
        "registry": reg,
        "template_pack": official_qn_2026,
        "published_qn_cv4895": (official_qn_2026 or {}).get("columns", PUBLISHED_QN_CV4895_RATES),
        "published_short": QN_CV4895_SHORT,
    }
