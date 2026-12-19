"""
Chi phí khảo sát theo Phụ lục 02 — nhập liệu trực tiếp trong app & xuất Excel công thức sống.

Mặc định chuẩn mẫu (Phụ lục 02):
  a) Công tác phí:      1 người × 1 ngày × 100.000 = 100.000 đ | VAT 0% = 0 đ | Sau thuế = 100.000 đ
  b) Lưu trú:           0 người × 0 ngày × 636.364 = 0 đ       | VAT 10% = 0 đ | Sau thuế = 0 đ
  c) Nhiên liệu:        1 chuyến × 2 lượt × 26 km × 15 lít/100km × 17.945,45 đ/lít (19.740 đ gồm VAT 10% ÷ 1,1)
                        = 139.975 đ | VAT 10% = 13.997 đ (INT/ROUNDDOWN) | Sau thuế = 153.972 đ
  d) Lệ phí giao thông: 0 chuyến × 0 lượt × 0 trạm × 40.000 = 0 đ | VAT 0% = 0 đ | Sau thuế = 0 đ
  e) Văn phòng phẩm:    500.000 đ | VAT 10% = 50.000 đ | Sau thuế = 550.000 đ
  -----------------------------------------------------------------------------------------------
  TỔNG CỘNG MẪU: Trước thuế = 739.975 đ | VAT = 63.997 đ | Sau thuế = 803.972 đ
"""

from __future__ import annotations

import copy
import math
from typing import Any, Dict, List


DEFAULT_SURVEY_ITEMS: List[Dict[str, Any]] = [
    {
        "id": "ks_per_diem",
        "kind": "person_day",
        "name": "Công tác phí",
        "people": 1,
        "days": 1,
        "unit_price": 100_000,
        "vat_pct": 0,
        "note": "Phụ lục 02 — miễn VAT (0%)",
        "locked_kind": True,
    },
    {
        "id": "ks_lodging",
        "kind": "person_day",
        "name": "Lưu trú (nghỉ qua đêm)",
        "people": 0,
        "days": 0,
        "unit_price": 636_364,
        "vat_pct": 10,
        "note": "700.000 đ gồm VAT 10% ÷ 1,1 = 636.364 đ",
        "locked_kind": True,
    },
    {
        "id": "ks_fuel",
        "kind": "fuel",
        "name": "Nhiên liệu xe khảo sát",
        "trips": 1,
        "legs": 2,
        "km": 26,
        "lit_per_100": 15,
        "unit_price": 17_945.45,
        "vat_pct": 10,
        "note": "Đơn giá chưa VAT: 19.740 đ/lít ÷ 1,1 ≈ 17.945 đ/lít (địa danh tự nhảy theo xã)",
        "locked_kind": True,
    },
    {
        "id": "ks_toll",
        "kind": "toll",
        "name": "Lệ phí giao thông (trạm BOT)",
        "trips": 0,
        "legs": 0,
        "stations": 0,
        "unit_price": 40_000,
        "vat_pct": 0,
        "note": "Nhập chuyến / lượt / số trạm × 40.000 đ/lượt",
        "locked_kind": True,
    },
    {
        "id": "ks_stationery",
        "kind": "lump_sum",
        "name": "Văn phòng phẩm (VPP)",
        "people": 1,
        "days": 1,
        "unit_price": 500_000,
        "vat_pct": 10,
        "note": "Chi phí in ấn, giấy mực hồ sơ khảo sát",
        "locked_kind": True,
    },
]


def _num(val: Any, default: float = 0.0) -> float:
    if val is None or isinstance(val, bool):
        return default
    try:
        v = float(val)
        return v if math.isfinite(v) and v >= 0 else default
    except (TypeError, ValueError):
        return default


def get_default_survey_items() -> List[Dict[str, Any]]:
    return copy.deepcopy(DEFAULT_SURVEY_ITEMS)


def compute_survey_cost(
    params: Dict[str, Any],
    location_label: str = "",
) -> Dict[str, Any]:
    """
    Tính chi tiết & tổng chi phí khảo sát (Phụ lục 02).
    - Trước thuế: ROUND(..., 0)
    - Thuế VAT: INT(before_tax * vat_pct / 100)  [ROUNDDOWN khớp đúng 139.975 × 10% = 13.997]
    - Sau thuế: before_tax + vat
    """
    raw_items = params.get("survey_items")
    if isinstance(raw_items, list) and len(raw_items) > 0:
        src_items = raw_items
        is_default = False
    else:
        src_items = get_default_survey_items()
        is_default = True

    loc_str = str(location_label or "").strip()
    computed_rows: List[Dict[str, Any]] = []
    total_bt = 0
    total_vat = 0
    total_at = 0

    for idx, it in enumerate(src_items, 1):
        if not isinstance(it, dict):
            continue
        kind = str(it.get("kind") or "person_day").strip()
        if kind not in ("person_day", "fuel", "toll", "lump_sum"):
            kind = "person_day"
        row_id = str(it.get("id") or f"ks_row_{idx}")
        name = str(it.get("name") or "Hạng mục khảo sát").strip()
        vat_pct = max(0.0, min(100.0, _num(it.get("vat_pct"), 0.0)))
        unit_price = _num(it.get("unit_price"), 0.0)
        note = str(it.get("note") or "")

        row_out: Dict[str, Any] = {
            "stt": idx,
            "id": row_id,
            "kind": kind,
            "name": name,
            "unit_price": unit_price,
            "vat_pct": vat_pct,
            "note": note,
            "locked_kind": bool(it.get("locked_kind", False)),
        }

        if kind == "fuel":
            trips = _num(it.get("trips"), 0.0)
            legs = _num(it.get("legs"), 0.0)
            km = _num(it.get("km"), 0.0)
            lit_per_100 = _num(it.get("lit_per_100"), 15.0)
            liters = trips * legs * km * (lit_per_100 / 100.0)
            before_tax = int(round(liters * unit_price + 1e-9))
            row_out.update({
                "trips": trips,
                "legs": legs,
                "km": km,
                "lit_per_100": lit_per_100,
                "liters": round(liters, 3),
                "location_label": loc_str or str(it.get("location_label") or ""),
                "people": trips,
                "days": legs,
            })
        elif kind == "toll":
            trips = _num(it.get("trips"), 0.0)
            legs = _num(it.get("legs"), 0.0)
            stations = _num(it.get("stations"), 0.0)
            before_tax = int(round(trips * legs * stations * unit_price + 1e-9))
            row_out.update({
                "trips": trips,
                "legs": legs,
                "stations": stations,
                "people": trips,
                "days": stations,
            })
        elif kind == "lump_sum":
            people = _num(it.get("people"), 1.0)
            days = _num(it.get("days"), 1.0)
            # If user edits lump_sum directly, keep people*days*unit_price (defaults 1*1*500000)
            before_tax = int(round(people * days * unit_price + 1e-9))
            row_out.update({
                "people": people,
                "days": days,
            })
        else:
            people = _num(it.get("people"), 0.0)
            days = _num(it.get("days"), 0.0)
            before_tax = int(round(people * days * unit_price + 1e-9))
            row_out.update({
                "people": people,
                "days": days,
            })

        vat_vnd = int(math.floor(before_tax * vat_pct / 100.0 + 1e-9))
        after_tax = before_tax + vat_vnd

        row_out["before_tax"] = before_tax
        row_out["vat"] = vat_vnd
        row_out["after_tax"] = after_tax

        total_bt += before_tax
        total_vat += vat_vnd
        total_at += after_tax
        computed_rows.append(row_out)

    return {
        "source": "Phụ lục 02 — Bảng tính chi phí khảo sát",
        "is_default": is_default,
        "location_label": loc_str,
        "items": computed_rows,
        "total_before_tax": total_bt,
        "total_vat": total_vat,
        "total_after_tax": total_at,
    }
