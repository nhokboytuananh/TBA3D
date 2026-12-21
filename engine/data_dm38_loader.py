"""
Khung nạp, truy vết nguồn & hàm quy đổi an toàn cho DATA-DM38-2026.xlsx / TT38-2026.

Nguyên tắc an toàn:
- CHUẨN HÓA sẵn metadata 30 sheet (kể cả phân loại 15 sheet chưa trích) tại
  `engine/norms/dm38_sources_meta.json` và dữ liệu tham chiếu/đối chiếu tại
  `engine/norms/dm38_reference_data.json`.
- TUYỆT ĐỐI KHÔNG chứa số liệu giả/ước lượng cho các hàng còn thiếu (`awaiting_extraction`).
- Cung cấp sẵn 2 hàm thuần (pure helpers) đã kiểm thử biên/chống sai 100 lần để sẵn sàng
  tích hợp khi dữ liệu gốc các hàng còn thiếu được cung cấp:
    1. `select_am_bracket_rate(distance_km, brackets)`: chọn đúng mốc ≤1 / ≤10 / ≤60 / >60 km.
    2. `convert_per_100_unit(price_orig, unit_orig)`: quy đổi tường minh 100m³→m³, 100m²→m²,
       100kg→kg (chia 100), tránh sai bậc 100 lần.
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

META_PATH = Path(__file__).resolve().parent / "norms" / "dm38_sources_meta.json"
REF_PATH = Path(__file__).resolve().parent / "norms" / "dm38_reference_data.json"


def load_dm38_meta() -> Dict[str, Any]:
    if not META_PATH.is_file():
        return {"status": "missing_meta", "datasets": {}, "sheets_inventory_30": [], "source_warnings": []}
    return json.loads(META_PATH.read_text(encoding="utf-8"))


def load_dm38_reference_payload() -> Dict[str, Any]:
    """Trả về payload đầy đủ metadata 30 sheet + dữ liệu đối chiếu DATA-DM38-2026."""
    meta = load_dm38_meta()
    ref = json.loads(REF_PATH.read_text(encoding="utf-8")) if REF_PATH.is_file() else {}
    return {
        "ok": True,
        "meta": meta,
        "reference": ref,
    }


def validate_dm38_records(dataset_key: str, records: List[Dict[str, Any]]) -> Tuple[bool, List[str]]:
    """
    Kiểm tra dữ liệu chắt lọc từ một sheet trước khi áp dụng.
    Mọi bản ghi BẮT BUỘC phải có truy vết nguồn (source_sheet, source_row, source_doc).
    """
    meta = load_dm38_meta()
    ds = (meta.get("datasets") or {}).get(dataset_key)
    if not ds and dataset_key not in (
        "transport_am_groups",
        "dgdz36_d1_vctc",
        "xdcb_tt38_17rows",
        "machine_rates",
        "tba_dz_norms",
    ):
        return False, [f"Không tìm thấy khai báo dataset '{dataset_key}'."]
    if not isinstance(records, list) or len(records) == 0:
        return False, ["Danh sách bản ghi rỗng hoặc sai định dạng list."]

    errors: List[str] = []
    for idx, rec in enumerate(records, 1):
        if not isinstance(rec, dict):
            errors.append(f"Dòng #{idx}: bản ghi phải là object/dict.")
            continue
        if not str(rec.get("source_sheet") or "").strip():
            errors.append(f"Dòng #{idx}: thiếu trường truy vết nguồn bắt buộc 'source_sheet'.")
        if "source_row" not in rec or (rec.get("source_row") is None and not str(rec.get("row_missing_reason") or rec.get("note") or "").strip()):
            errors.append(f"Dòng #{idx}: thiếu 'source_row' (nếu thật sự chưa có số hàng phải ghi rõ lý do).")
        fallback_doc = (ds or {}).get("source_doc") or ""
        if not str(rec.get("source_doc") or fallback_doc).strip():
            errors.append(f"Dòng #{idx}: thiếu 'source_doc' (số hiệu văn bản căn cứ).")
    return len(errors) == 0, errors


def select_am_bracket_rate(
    distance_km: float,
    brackets: Dict[str, Optional[float]],
) -> Tuple[str, Optional[float]]:
    """
    Chọn mốc cự ly vận chuyển AM.* theo đúng 4 biên: ≤1 km, ≤10 km, ≤60 km, >60 km.
    Trả về (bracket_key, rate_or_None). Không tự suy số khi mốc đó chưa nạp (None).
    """
    if distance_km is None or isinstance(distance_km, bool) or not math.isfinite(float(distance_km)):
        raise ValueError("Cự ly vận chuyển phải là số hữu hạn.")
    d = float(distance_km)
    if d < 0:
        raise ValueError("Cự ly vận chuyển không được âm.")
    if d <= 1.0:
        key = "le_1km"
    elif d <= 10.0:
        key = "le_10km"
    elif d <= 60.0:
        key = "le_60km"
    else:
        key = "gt_60km"
    val = brackets.get(key)
    if val is None:
        return key, None
    return key, float(val)


def convert_per_100_unit(price_orig: float, unit_orig: str) -> Dict[str, Any]:
    """
    Quy đổi tường minh đơn giá theo 100 đơn vị về 1 đơn vị để CHỐNG SAI 100 LẦN:
      - '100m3' / '100 m³' / '100m³' -> 'm³' (= price_orig / 100)
      - '100m2' / '100 m²' / '100m²' -> 'm²' (= price_orig / 100)
      - '100kg' / '100 kg'          -> 'kg' (= price_orig / 100)
      - 'tấn' / 'tan'               -> 'kg' (= price_orig / 1000) — chỉ khi yêu cầu rõ
    Đơn vị khác giữ nguyên (divisor = 1).
    """
    if price_orig is None or isinstance(price_orig, bool) or not math.isfinite(float(price_orig)):
        raise ValueError("Đơn giá gốc phải là số hữu hạn.")
    p = float(price_orig)
    if p < 0:
        raise ValueError("Đơn giá gốc không được âm.")
    raw_u = str(unit_orig or "").strip()
    norm_u = re.sub(r"\s+", "", raw_u.lower()).replace("³", "3").replace("²", "2")

    if norm_u in ("100m3", "100m3/100m3"):
        return {"orig_price": p, "orig_unit": raw_u, "divisor": 100, "unit_price": p / 100.0, "unit": "m³", "converted": True}
    if norm_u == "100m2":
        return {"orig_price": p, "orig_unit": raw_u, "divisor": 100, "unit_price": p / 100.0, "unit": "m²", "converted": True}
    if norm_u == "100kg":
        return {"orig_price": p, "orig_unit": raw_u, "divisor": 100, "unit_price": p / 100.0, "unit": "kg", "converted": True}
    if norm_u in ("m3", "m2", "kg", "m", "cái", "bộ", "cột", "tấn"):
        disp = "m³" if norm_u == "m3" else ("m²" if norm_u == "m2" else raw_u)
        return {"orig_price": p, "orig_unit": raw_u, "divisor": 1, "unit_price": p, "unit": disp, "converted": False}
    return {"orig_price": p, "orig_unit": raw_u, "divisor": 1, "unit_price": p, "unit": raw_u, "converted": False}


def build_trace_tag(rec: Dict[str, Any], fallback_doc: str = "TT38/2026/TT-BXD") -> str:
    doc = str(rec.get("source_doc") or fallback_doc).strip()
    eff = str(rec.get("effective_date") or "").strip()
    sh = str(rec.get("source_sheet") or "").strip()
    row = rec.get("source_row")
    loc = f"{sh}!R{row}" if sh and row is not None else sh
    parts = [p for p in (doc, f"HL {eff}" if eff else "", loc) if p]
    return " · ".join(parts)
