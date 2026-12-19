"""
Địa điểm xây dựng, lương tối thiểu vùng & bảng đơn giá nhân công công bố theo địa phương.

Nguyên tắc pháp lý & kỹ thuật:
1. Thông tư 36/2022/TT-BCT (ban hành 22/12/2022, hiệu lực 10/02/2023) chỉ ban hành
   ĐỊNH MỨC HAO PHÍ chuyên ngành lắp đặt đường dây tải điện và lắp đặt trạm biến áp
   (nhân công, vật liệu, máy thi công), KHÔNG ấn định đơn giá tiền.
2. Từ 01/07/2026, Thông tư 36/2026/TT-BXD và Thông tư 37/2026/TT-BXD (ban hành 26/06/2026,
   kèm QĐ 1538/QĐ-BXD ngày 28/08/2026 đính chính kỹ thuật) chuyển sang phân nhóm nhân công
   xây dựng (Nhóm 1–4, Vận hành máy, Lái xe, Kỹ sư), bỏ bậc thợ; Sở Xây dựng địa phương
   khảo sát/công bố đơn giá nhân công trên địa bàn (đã gồm lương, phụ cấp và các khoản
   BHXH/BHYT/BHTN/KPCĐ theo quy định).
3. Phân biệt rạch ròi:
   - Lương tối thiểu vùng I–IV (NĐ 293/2025/NĐ-CP cho năm 2026; NĐ 399/2026/NĐ-CP cho năm 2027)
     là CĂN CỨ THAM CHIẾU pháp lý về tiền lương tối thiểu, KHÔNG tự nhân tỷ lệ để bịa
     đơn giá nhân công dự toán.
   - Đơn giá nhân công đưa vào dự toán phải lấy từ bảng công bố chính thức của Sở Xây dựng
     địa phương (Quảng Ngãi: Công văn số 4895/SXD-KTVL ngày 01/07/2026, chuyển đổi theo
     TT37/2026/TT-BXD từ QĐ 797/QĐ-SXD ngày 31/12/2025) hoặc do người dùng nhập tay.
   - Năm 2027 (từ 01/01/2027): Lương tối thiểu vùng tăng theo NĐ 399/2026/NĐ-CP, nhưng
     đến thời điểm kiểm chứng (19/12/2026) Sở Xây dựng Quảng Ngãi chưa ban hành bảng giá
     nhân công riêng cho năm 2027 → app tạm giữ mức CV 4895/SXD-KTVL kèm cảnh báo rõ để
     người dùng nhập tay khi có công bố mới, tuyệt đối không tự suy diễn số liệu.
"""

from __future__ import annotations

import copy
import math
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple


# ---------------------------------------------------------------------------
# 1. Lương tối thiểu vùng I–IV (căn cứ tham chiếu — tách biệt với ĐG nhân công)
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
# 2. Danh sách 25 xã/phường Vùng III của Quảng Ngãi (sau sáp nhập) & tiểu khu
# ---------------------------------------------------------------------------
# Cột [4] CV 4895/SXD-KTVL (Đông Quảng Ngãi — 14 xã/phường Vùng III)
QN_R3_EAST_WARDS: List[str] = [
    "Phường Trương Quang Trọng",
    "Phường Cẩm Thành",
    "Phường Nghĩa Lộ",
    "Xã Tịnh Khê",
    "Xã An Phú",
    "Xã Bình Minh",
    "Xã Bình Chương",
    "Xã Bình Sơn",
    "Xã Vạn Tường",
    "Xã Đông Sơn",
    "Xã Trường Giang",
    "Xã Ba Gia",
    "Xã Sơn Tịnh",
    "Xã Thọ Phong",
]

# Cột [5] CV 4895/SXD-KTVL (Tây Quảng Ngãi / Kon Tum cũ — 11 xã/phường Vùng III)
QN_R3_WEST_WARDS: List[str] = [
    "Phường Kon Tum",
    "Phường Đăk Cấm",
    "Phường Đăk Bla",
    "Xã Ngọk Bay",
    "Xã Ia Chim",
    "Xã Đăk Rơ Wa",
    "Xã Đăk Pxi",
    "Xã Đăk Mar",
    "Xã Đăk Ui",
    "Xã Đăk Hà",
    "Xã Ngọk Réo",
]

# Các địa bàn Vùng IV tiêu biểu của Quảng Ngãi (các xã/phường/đặc khu còn lại đều Vùng IV)
QN_R4_EAST_SAMPLE_WARDS: List[str] = [
    "Các xã/phường còn lại — Đông Quảng Ngãi (Vùng IV)",
    "Phường Đức Phổ",
    "Phường Trà Câu",
    "Phường Nguyễn Nghiêm",
    "Phường Sa Huỳnh",
    "Xã Tư Nghĩa",
    "Xã Mộ Đức",
    "Xã Nghĩa Hành",
    "Xã Ba Tơ",
    "Xã Sơn Hà",
    "Xã Sơn Tây",
    "Xã Minh Long",
    "Xã Trà Bồng",
    "Xã Tây Trà (Vùng IV · hệ số 1,10)",
    "Xã Tây Trà Bồng (Vùng IV · hệ số 1,10)",
    "Xã Thanh Bồng (Vùng IV · hệ số 1,10)",
    "Đặc khu Lý Sơn (Vùng IV · hệ số 1,17)",
]

QN_R4_WEST_SAMPLE_WARDS: List[str] = [
    "Các xã/phường còn lại — Tây Quảng Ngãi / Kon Tum cũ (Vùng IV)",
    "Xã Măng Đen",
    "Xã Kon Plông",
    "Xã Đăk Tô",
    "Xã Ngọc Hồi",
    "Xã Sa Thầy",
    "Xã Đăk Glei",
    "Xã Tu Mơ Rông",
    "Xã Ia H'Drai",
    "Xã Kon Rẫy",
]

# Tên khóa địa bàn Tây Quảng Ngãi Vùng IV để suy đúng tiểu khu Cột [7] khi người dùng gõ tay
_QN_R4_WEST_KEYS = {
    "mang den", "kon plong", "dak to", "ngoc hoi", "sa thay",
    "dak glei", "tu mo rong", "ia h drai", "ia hdrai", "kon ray",
    "cac xa/phuong con lai tay quang ngai / kon tum cu (vung iv)",
    "cac xa con lai tay quang ngai",
}

# Hệ số phụ lục CV 4895/SXD-KTVL cho các địa bàn đặc thù Vùng IV Đông Quảng Ngãi
_QN_SPECIAL_COEFFS: Dict[str, Tuple[float, str, Tuple[str, ...]]] = {
    "tay tra": (1.10, "Phụ lục CV 4895/SXD-KTVL: xã Tây Trà nhân hệ số 1,10 (Nhóm 1–4, Cột [6])", ("NCXD-N01-TT37", "NCXD-N02-TT37", "NCXD-N03-TT37", "NCXD-N04-TT37")),
    "tay tra bong": (1.10, "Phụ lục CV 4895/SXD-KTVL: xã Tây Trà Bồng nhân hệ số 1,10 (Nhóm 1–4, Cột [6])", ("NCXD-N01-TT37", "NCXD-N02-TT37", "NCXD-N03-TT37", "NCXD-N04-TT37")),
    "thanh bong": (1.10, "Phụ lục CV 4895/SXD-KTVL: xã Thanh Bồng nhân hệ số 1,10 (Nhóm 1–4, Cột [6])", ("NCXD-N01-TT37", "NCXD-N02-TT37", "NCXD-N03-TT37", "NCXD-N04-TT37")),
    "ly son": (1.17, "Phụ lục CV 4895/SXD-KTVL: Đặc khu Lý Sơn nhân hệ số 1,17 (Cột [6])", ("NCXD-N01-TT37", "NCXD-N02-TT37", "NCXD-N03-TT37", "NCXD-N04-TT37", "VH-TT37", "LX-TT37", "KS-TT37")),
}


# ---------------------------------------------------------------------------
# 3. Bảng đơn giá nhân công công bố chính thức — Sở Xây dựng Quảng Ngãi
#    Công văn số 4895/SXD-KTVL ngày 01/07/2026 (chuyển đổi theo TT37/2026/TT-BXD)
# ---------------------------------------------------------------------------
QN_CV4895_DOC = "Công văn 4895/SXD-KTVL (Sở XD Quảng Ngãi, ngày 01/07/2026 — chuyển đổi theo TT37/2026/TT-BXD)"
QN_CV4895_DATE = "01/07/2026"

PUBLISHED_QN_2026_RATES: Dict[str, Dict[str, Any]] = {
    "qn_east_r3": {
        "zone_code": "qn_east_r3",
        "column_label": "Cột [4] — Vùng III (Khu vực Đông Quảng Ngãi)",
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
            "KS-TT37": 312_900,
        },
    },
    "qn_west_r3": {
        "zone_code": "qn_west_r3",
        "column_label": "Cột [5] — Vùng III (Khu vực Tây Quảng Ngãi / Kon Tum cũ)",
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
            "KS-TT37": 281_800,
        },
    },
    "qn_east_r4": {
        "zone_code": "qn_east_r4",
        "column_label": "Cột [6] — Vùng IV (Khu vực Đông Quảng Ngãi)",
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
            "KS-TT37": 298_600,
        },
    },
    "qn_west_r4": {
        "zone_code": "qn_west_r4",
        "column_label": "Cột [7] — Vùng IV (Khu vực Tây Quảng Ngãi / Kon Tum cũ)",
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
            "KS-TT37": 273_500,
        },
    },
}


# ---------------------------------------------------------------------------
# 4. Danh mục tỉnh/thành phố (mở rộng dễ dàng cho các địa phương khác)
# ---------------------------------------------------------------------------
PROVINCE_CATALOG: List[Dict[str, Any]] = [
    {
        "id": "quang_ngai",
        "name": "Quảng Ngãi",
        "has_published_table": True,
        "default_region": "III",
        "default_ward": "Phường Cẩm Thành",
        "note": "Đã nạp bảng công bố chính thức CV 4895/SXD-KTVL (01/07/2026) cho Vùng III & IV (Đông/Tây Quảng Ngãi). Năm 2027 chưa có quyết định công bố mới.",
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


_QN_R3_EAST_KEYS = {_normalize_ward_core(w) for w in QN_R3_EAST_WARDS}
_QN_R3_WEST_KEYS = {_normalize_ward_core(w) for w in QN_R3_WEST_WARDS} | {
    "ngoc bay", "ngoc reo", "dak ro wa", "dak pxi", "dak mar", "dak ui", "dak ha",
    "dak cam", "dak bla", "ia chim", "kon tum",
}


def infer_quang_ngai_locality(ward_name: str, fallback_subzone: str = "east") -> Dict[str, Any]:
    """
    Suy ra vùng lương (III/IV), tiểu khu (east/west theo CV 4895/SXD-KTVL) và hệ số đặc thù
    từ tên xã/phường thuộc tỉnh Quảng Ngãi.
    - Khớp 25 xã/phường Vùng III -> Vùng III (đúng tiểu khu Đông hoặc Tây QNg).
    - Ngoài danh sách 25 xã/phường -> Vùng IV.
    """
    raw = str(ward_name or "").strip()
    core = _normalize_ward_core(raw)
    sub_fb = "west" if fallback_subzone == "west" else "east"

    if not core:
        return {
            "region": "III",
            "subzone": sub_fb,
            "matched_r3": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": "Mặc định trung tâm tỉnh Quảng Ngãi (Vùng III)",
        }

    if core in _QN_R3_EAST_KEYS:
        return {
            "region": "III",
            "subzone": "east",
            "matched_r3": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"'{raw}' thuộc danh sách 25 xã/phường Vùng III tỉnh Quảng Ngãi (tiểu khu Đông QNg — Cột [4] CV 4895/SXD-KTVL)",
        }

    if core in _QN_R3_WEST_KEYS:
        return {
            "region": "III",
            "subzone": "west",
            "matched_r3": True,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"'{raw}' thuộc danh sách 25 xã/phường Vùng III tỉnh Quảng Ngãi (tiểu khu Tây QNg / Kon Tum cũ — Cột [5] CV 4895/SXD-KTVL)",
        }

    # Check special Vùng IV coefficients (Tây Trà, Tây Trà Bồng, Thanh Bồng, Lý Sơn)
    for sp_key, (coeff, sp_note, sp_codes) in _QN_SPECIAL_COEFFS.items():
        if core == sp_key or sp_key in core:
            return {
                "region": "IV",
                "subzone": "east",
                "matched_r3": False,
                "special_coeff": coeff,
                "special_note": sp_note,
                "special_codes": sp_codes,
                "inferred_reason": f"'{raw}' nằm ngoài 25 xã/phường Vùng III → tự suy Vùng IV ({sp_note})",
            }

    # Check Tây QNg Vùng IV (Kon Tum cũ)
    full_norm = _strip_vn(raw)
    if core in _QN_R4_WEST_KEYS or any(k in full_norm for k in ("tay quang ngai", "kon tum", "mang den", "kon plong", "dak to", "ngoc hoi", "sa thay", "dak glei", "tu mo rong", "ia h drai", "ia hdrai", "kon ray")):
        return {
            "region": "IV",
            "subzone": "west",
            "matched_r3": False,
            "special_coeff": 1.0,
            "special_note": "",
            "special_codes": (),
            "inferred_reason": f"'{raw}' nằm ngoài 25 xã/phường Vùng III → tự suy Vùng IV (tiểu khu Tây QNg / Kon Tum cũ — Cột [7] CV 4895/SXD-KTVL)",
        }

    return {
        "region": "IV",
        "subzone": "east",
        "matched_r3": False,
        "special_coeff": 1.0,
        "special_note": "",
        "special_codes": (),
        "inferred_reason": f"'{raw}' nằm ngoài 25 xã/phường Vùng III → tự suy Vùng IV (tiểu khu Đông QNg — Cột [6] CV 4895/SXD-KTVL)",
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
    Tính toán ngữ cảnh địa điểm, lương tối thiểu vùng, bảng đơn giá nhân công hiệu lực
    và đơn giá ca máy đồng bộ phần lương thợ lái/vận hành.

    Tương thích ngược:
    - File/nháp cũ thiếu `location_province` / `wage_year` -> mặc định Quảng Ngãi + năm 2026
      (Phường Cẩm Thành, Vùng III Đông QNg nếu không chỉ định xã/phường).
    - Không tự bịa/suy diễn đơn giá nhân công từ lương tối thiểu vùng.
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

    subzone_param = str(params.get("location_subzone") or "east").strip().lower()
    if subzone_param not in ("east", "west"):
        subzone_param = "east"

    region_manual = bool(params.get("wage_region_manual", False))
    req_region = str(params.get("wage_region") or "").strip().upper()
    if req_region not in VALID_REGIONS:
        req_region = ""

    inferred = None
    special_coeff = 1.0
    special_note = ""
    special_codes: Tuple[str, ...] = ()

    if prov_id == "quang_ngai":
        inferred = infer_quang_ngai_locality(ward_raw, fallback_subzone=subzone_param)
        if region_manual and req_region:
            region = req_region
            subzone = subzone_param
            region_note = f"Chọn trực tiếp Vùng {region} (ghi đè suy vùng từ xã/phường)"
        else:
            region = inferred["region"]
            subzone = inferred["subzone"]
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

    # Xác định bảng đơn giá nhân công mặc định theo địa phương/vùng/năm
    published_status = "unpublished"  # "published" | "pending_2027" | "unpublished"
    published_source = ""
    published_date = ""
    published_zone_label = ""
    warning_message = ""
    default_rates_map: Dict[str, int] = {}

    if prov_id == "quang_ngai" and region in ("III", "IV"):
        zone_key = f"qn_{subzone}_r{'3' if region == 'III' else '4'}"
        z_tbl = PUBLISHED_QN_2026_RATES[zone_key]
        published_zone_label = z_tbl["column_label"]
        for code, base_nc in base_labor_rates.items():
            raw_r = int(z_tbl["rates"].get(code, base_nc["base_rate"]))
            if special_coeff != 1.0 and code in special_codes:
                raw_r = int(round(raw_r * special_coeff))
            default_rates_map[code] = raw_r

        if year == 2026:
            published_status = "published"
            published_source = z_tbl["doc_no"]
            published_date = z_tbl["effective_date"]
            if special_note:
                published_source = f"{published_source} · {special_note}"
        else:
            # Năm 2027: NĐ 399/2026/NĐ-CP tăng LTT vùng, nhưng Sở XD QNg chưa công bố bảng ĐG NC 2027
            published_status = "pending_2027"
            published_source = f"Tạm giữ {z_tbl['doc_no']} (chưa có công bố riêng năm 2027)"
            published_date = z_tbl["effective_date"]
            warning_message = (
                f"Sở Xây dựng Quảng Ngãi chưa công bố bảng đơn giá nhân công xây dựng riêng cho năm 2027 "
                f"(lương tối thiểu vùng {region} đã tăng lên {min_wage_reg['monthly']:,} đ/tháng theo NĐ 399/2026/NĐ-CP). "
                f"App đang tạm giữ mức công bố gần nhất (CV 4895/SXD-KTVL ngày 01/07/2026) — KHÔNG tự suy diễn từ lương tối thiểu; "
                f"hãy nhập tay đơn giá 2027 vào các ô vàng khi Sở Xây dựng ban hành quyết định mới."
            ).replace(",", ".")
    else:
        # Tỉnh/TP khác hoặc Vùng I/II tại Quảng Ngãi: chưa có bảng giá công bố trong app
        published_status = "unpublished"
        published_source = f"Chưa có bảng giá nhân công công bố của {prov_info['name']} (Vùng {region}, năm {year}) trong app — nhập tay"
        published_date = "Chưa công bố trong app"
        published_zone_label = f"{prov_info['name']} — Vùng {region}"
        for code, base_nc in base_labor_rates.items():
            default_rates_map[code] = int(round(float(base_nc["base_rate"])))
        if prov_id == "quang_ngai" and region in ("I", "II"):
            warning_message = (
                f"Tỉnh Quảng Ngãi không có địa bàn Vùng {region} trong Công văn 4895/SXD-KTVL (chỉ có Vùng III & IV). "
                f"Chưa có bảng giá công bố cho Vùng {region} — vui lòng chọn đúng Vùng III/IV hoặc nhập tay đơn giá nhân công vào các ô vàng."
            )
        else:
            warning_message = (
                f"Chưa có bảng giá nhân công công bố của {prov_info['name']} (Vùng {region}, năm {year}) trong app — "
                f"đang hiển thị mức tham chiếu tạm để không trống dự toán. Vui lòng tra công bố của Sở Xây dựng {prov_info['name']} "
                f"và nhập tay từng đơn giá vào các ô vàng bên dưới (app KHÔNG tự bịa từ lương tối thiểu vùng)."
            )

    # Áp dụng đơn giá nhập tay của người dùng (không bao giờ ghi đè default_rates_map)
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
        local_default = int(default_rates_map.get(code, round(float(base_nc["base_rate"]))))
        is_override = code in clean_overrides and clean_overrides[code] != local_default
        applied_rate = int(clean_overrides[code]) if code in clean_overrides else local_default
        if is_override:
            any_user_override = True
        nc_copy["base_rate"] = applied_rate
        nc_copy["local_default_rate"] = local_default
        nc_copy["is_user_override"] = is_override
        nc_copy["rate_source"] = (
            "Người dùng nhập tay"
            if is_override
            else (published_source if published_status == "published" else f"{published_source}")
        )
        effective_labor[code] = nc_copy
        labor_rows.append({
            "code": code,
            "name": nc_copy["name"],
            "unit": nc_copy.get("unit", "công"),
            "hcb": nc_copy.get("hcb", 1.0),
            "avg_hcb": nc_copy.get("avg_hcb", 1.0),
            "local_default_rate": local_default,
            "applied_rate": applied_rate,
            "is_user_override": is_override,
            "source_tag": "Người dùng nhập tay" if is_override else (
                "CV 4895/SXD-KTVL (01/07/2026)" if published_status == "published"
                else ("Tạm giữ CV 4895 (chờ 2027)" if published_status == "pending_2027" else "Chưa có công bố — nhập tay")
            ),
        })

    # Đồng bộ phần lương thợ lái/vận hành máy trong May_TC (giữ nguyên nhiên liệu & khấu hao của bộ định mức)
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

    # Bảng rà soát nguồn & phạm vi tự động hóa đơn giá (Mục 7)
    price_sources_audit: List[Dict[str, Any]] = [
        {
            "group": "Định mức hao phí lắp đặt điện & TBA",
            "source": "Thông tư 36/2022/TT-BCT (hiệu lực 10/02/2023) & TT38/2026/TT-BXD (XD móng)",
            "location_scope": "Toàn quốc (chỉ định mức hao phí, KHÔNG chứa đơn giá tiền)",
            "effective_time": "ĐM36: 10/02/2023 · TT38: 01/07/2026",
            "auto_by_location": True,
            "status": "norm_only",
            "note": "TT36/2022/TT-BCT chỉ quy định hao phí công/VL/ca máy; đơn giá tiền lấy theo bảng lương địa phương.",
        },
        {
            "group": "Đơn giá nhân công xây dựng & lắp đặt điện (7 nhóm TT37)",
            "source": ("Người dùng nhập tay (một phần/toàn bộ) trên nền " if any_user_override else "") + published_source,
            "location_scope": f"{prov_info['name']} · Vùng {region}" + (f" · {ward_raw}" if ward_raw else ""),
            "effective_time": f"Năm {year} (LTT vùng {min_wage_meta['doc_no']}; ĐG NC: {published_date})",
            "auto_by_location": published_status == "published",
            "status": "user_override" if any_user_override else published_status,
            "note": (
                "Tự đổi theo tỉnh/xã-phường/vùng cho Quảng Ngãi 2026 (CV 4895/SXD-KTVL). Sửa tay được từng ô vàng & khôi phục mặc định."
                if published_status == "published"
                else warning_message
            ),
        },
        {
            "group": "Đơn giá ca máy thi công (13 loại máy — May_TC)",
            "source": "Lương thợ lái/VH tự đồng bộ từ Bảng lương NC; nhiên liệu & khấu hao theo mặt bằng EVNCPC / Quảng Ngãi 2026",
            "location_scope": "Lương lái theo địa bàn · Nhiên liệu/khấu hao cố định tham chiếu QNg 2026",
            "effective_time": "01/07/2026 (chưa tự đổi theo giá xăng dầu từng tỉnh)",
            "auto_by_location": False,
            "status": "partial",
            "note": "Phần lương thợ lái (VH/LX) tự đổi theo vùng; nhiên liệu & khấu hao cần kiểm tra/sửa tại sheet May_TC nếu lập dự toán ngoài Quảng Ngãi.",
        },
        {
            "group": "Đơn giá VTTB điện & Vật liệu xây dựng (VL_TB)",
            "source": "Đơn giá tham chiếu mặt bằng EVNCPC / PC Quảng Ngãi 2026",
            "location_scope": "Cố định tham chiếu Quảng Ngãi 2026 (CHƯA tự đổi theo tỉnh/tháng)",
            "effective_time": "2026",
            "auto_by_location": False,
            "status": "fixed_warning",
            "note": "Cần đối chiếu công bố giá VLXD địa phương / báo giá thiết bị thực tế và chỉnh tại tab Bảng kê VTTB hoặc ô vàng sheet VL_TB.",
        },
        {
            "group": "Đơn giá cước vận chuyển & bốc dỡ (Van_Chuyen)",
            "source": "Định mức bốc dỡ/VCTC theo TT36/2022/TT-BCT; mã cước cơ giới Chương AM (TT12/2021/TT-BXD); đơn giá tiền tham chiếu Quảng Ngãi 2026",
            "location_scope": "Đơn giá tiền cố định tham chiếu QNg 2026 (CHƯA tự đổi theo tỉnh)",
            "effective_time": "2026",
            "auto_by_location": False,
            "status": "fixed_warning",
            "note": "Đơn giá tiền (đ/T·km, đ/tấn, đ/m³) chỉnh trực tiếp tại mục Vận chuyển VTTB hoặc ô vàng sheet Van_Chuyen theo cước địa phương.",
        },
    ]

    wage_context = {
        "province_id": prov_id,
        "province_name": prov_info["name"],
        "ward": ward_raw,
        "subzone": subzone,
        "subzone_label": "Đông Quảng Ngãi (QNg cũ)" if (prov_id == "quang_ngai" and subzone == "east") else (
            "Tây Quảng Ngãi (Kon Tum cũ)" if (prov_id == "quang_ngai" and subzone == "west") else prov_info["name"]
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
        "published_date": published_date,
        "published_zone_label": published_zone_label,
        "special_coeff": special_coeff,
        "special_note": special_note,
        "has_user_overrides": any_user_override,
        "user_override_count": sum(1 for r in labor_rows if r["is_user_override"]),
        "labor_rate_overrides": clean_overrides,
        "warning_message": warning_message,
        "tt37_transition_note": (
            "Thông tư 36/2022/TT-BCT chỉ ban hành định mức hao phí (không có đơn giá tiền). "
            "Từ 01/07/2026, Thông tư 36/2026/TT-BXD & 37/2026/TT-BXD chuyển sang phân nhóm nhân công (Nhóm 1–4, bỏ bậc thợ); "
            "Sở Xây dựng địa phương khảo sát/công bố đơn giá nhân công (đã gồm lương, phụ cấp và BHXH/BHYT/BHTN/KPCĐ)."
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
    """Dữ liệu tĩnh gửi xuống frontend qua /api/catalog để dựng dropdown địa điểm & vùng lương."""
    return {
        "provinces": PROVINCE_CATALOG,
        "years": list(VALID_YEARS),
        "regions": list(VALID_REGIONS),
        "min_wage_tables": MIN_WAGE_TABLES,
        "quang_ngai_wards": {
            "r3_east": QN_R3_EAST_WARDS,
            "r3_west": QN_R3_WEST_WARDS,
            "r4_east_samples": QN_R4_EAST_SAMPLE_WARDS,
            "r4_west_samples": QN_R4_WEST_SAMPLE_WARDS,
        },
        "published_qn_2026": PUBLISHED_QN_2026_RATES,
    }
