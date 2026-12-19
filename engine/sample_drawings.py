"""
Single Source of Truth loader & dynamic selector for the 51-sheet EVNCPC / PC Quang Ngai
2026 Sample Drawings Catalog (`engine/sample_drawings_catalog.json`).

Used identically by:
- `engine/catalog.py` (synchronized crossarm, foundation, grounding & cabinet dimensions/masses)
- `engine/calculator.py` (BOM steel masses, concrete volumes, warnings, and active sheet list)
- `web/js/cadCore.js` / `web/js/cadFabrication.js` / `web/js/drawings2d.js` (2D CAD sheets)
- PDF & DXF exporters (sheet numbers, titles, and layout)
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

CATALOG_PATH = Path(__file__).resolve().parent / "sample_drawings_catalog.json"

STATION_VARIANTS_WITH_SAMPLES = {
    "treo_1cot",
    "treo_cot_doi_ngang_16m",
    "treo_2cot_hinh2",
    "treo_cot_doi_doc",
    "treo_cot_sat",
}

GROUNDING_SAMPLE_MAP = {
    "TDG-1C": "TBA-120A",
    "TDG-3C": "TBA-120",
    "TDG-6C": "TBA-121",
    "TDG-9C": "TBA-122",
    "TD-24": "TBA-122A",
    "TD-32": "TBA-122A",
    "TD-38": "TBA-122A",
    "TD-48": "TBA-122A",
    "TD-60": "TBA-122A",
}

TD_STATION_CODE_MAP = {
    "TD-24": "TĐ-24",
    "TD-32": "TĐ-32",
    "TD-38": "TĐ-38",
    "TD-48": "TĐ-48",
    "TD-60": "TĐ-60",
}

FOUNDATION_DZTA_SAMPLE_MAP = {
    "MTD-1": "DZTA-36",
    "MTD-2": "DZTA-36A",
    "MTDB-2A": "DZTA-46C",
    "MTDB-3A": "DZTA-46D",
}

ALL_DZTA_SUPPLEMENT_IDS = [
    "DZTA-36", "DZTA-36A", "DZTA-46C", "DZTA-46D",
    "DZTA-275", "DZTA-183", "DZTA-276", "DZTA-277",
    "DZTA-278", "DZTA-279", "DZTA-280",
]


@lru_cache(maxsize=1)
def load_sample_catalog() -> Dict[str, Any]:
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def get_sample_sheet(sheet_id: str) -> Optional[Dict[str, Any]]:
    cat = load_sample_catalog()
    return cat["sheets"].get(sheet_id)


def get_sheet_steel_kg(sheet_id: str) -> float:
    """Return exact galvanized net steel mass (kg) from a sample sheet's BOM summary."""
    sheet = get_sample_sheet(sheet_id)
    if not sheet:
        return 0.0
    bom = sheet.get("bom") or {}
    summary = bom.get("summary") or {}
    for key in ("net_galv_kg", "net_kg", "galv_kg", "total_kg"):
        val = summary.get(key)
        if val is not None:
            return float(val)
    return 0.0


def get_sheet_bare_kg(sheet_id: str) -> float:
    sheet = get_sample_sheet(sheet_id)
    if not sheet:
        return 0.0
    bom = sheet.get("bom") or {}
    summary = bom.get("summary") or {}
    for key in ("net_bare_kg", "bare_kg", "net_kg", "total_kg"):
        val = summary.get(key)
        if val is not None:
            return float(val)
    return 0.0


def get_tc_foundation_spec() -> Dict[str, Any]:
    """Exact Móng thanh chống MBA from TBA-129 (600x600x500 mm, BT M150 = 0,18 m³)."""
    s = get_sample_sheet("TBA-129") or {}
    g = s.get("geom") or {}
    length = int(g.get("length_mm", 600))
    width = int(g.get("width_mm", 600))
    depth = int(g.get("depth_mm", 500))
    vol = float(g.get("concrete_m3", 0.18))
    return {
        "code": "TBA-129",
        "name": "Móng thanh chống MBA (TBA-129: BT M150 đá 2x4, 600×600×500)",
        "length_mm": length,
        "width_mm": width,
        "depth_mm": depth,
        "bt_lot_m3": 0.0,
        "bt_mong_m3": vol,
        "bt_chen_m3": 0.0,
        "rebar_kg": 0.0,
        "excavation_m3": round((length / 1000.0 + 0.3) * (width / 1000.0 + 0.3) * (depth / 1000.0), 3),
        "bolt_spec": g.get("bolt_spec", "Bulong, đai ốc M18x300"),
        "bolt_qty": int(g.get("bolt_qty", 2)),
    }


def get_sample_cabinet_400_dims() -> List[int]:
    """Exact cabinet body dimensions [W, H, D] (mm) from TBA-139/139C (<= 400 kVA)."""
    s = get_sample_sheet("TBA-139") or {}
    g = s.get("geom") or {}
    return [
        int(g.get("body_w_mm", 1200)),
        int(g.get("total_h_mm", 1400)),
        int(g.get("depth_mm", 400)),
    ]


def get_sample_grounding_catalog() -> Dict[str, Dict[str, Any]]:
    """Build grounding catalog entries directly from TBA-120..TBA-122A in the JSON catalog."""
    cat = load_sample_catalog()
    sheets = cat["sheets"]
    out: Dict[str, Dict[str, Any]] = {}

    well_defs = [
        ("TDG-1C", "TBA-120A", 1, 0, 1.0, 1.0, 0.85, "Tiếp địa giếng 1 cọc ống Ø42-6m sâu 10m (TĐG-1C — TBA-120A)"),
        ("TDG-3C", "TBA-120", 3, 4, 34.0, 10.0, 0.78, "Tiếp địa giếng 3 cọc ống Ø42-6m + 4 cọc phụ L63 (TĐG-3C — TBA-120)"),
        ("TDG-6C", "TBA-121", 6, 4, 65.0, 10.0, 0.72, "Tiếp địa giếng 6 cọc ống Ø42-6m + 4 cọc phụ L63 (TĐG-6C — TBA-121)"),
        ("TDG-9C", "TBA-122", 9, 4, 96.0, 10.0, 0.68, "Tiếp địa giếng 9 cọc ống Ø42-6m + 4 cọc phụ L63 (TĐG-9C — TBA-122)"),
    ]
    for key, sid, wells, aux_rods, wire_m, spacing_m, util, label in well_defs:
        s = sheets[sid]
        net_kg = float(s["bom"]["summary"].get("net_kg", s["bom"]["summary"].get("total_kg", 0.0)))
        out[key] = {
            "code": s["symbol"] or key,
            "name": label,
            "sample_sheet_id": sid,
            "is_well": True,
            "wells": wells,
            "well_depth_m": int(s["geom"].get("well_depth_m", 10)),
            "rod_count": wells + aux_rods,
            "rod_len_m": 6.0,
            "rod_spacing_m": spacing_m,
            "wire_len_m": wire_m,
            "rod_profile": s["geom"].get("pipe_spec", "Ống thép mạ kẽm Ø42-6m"),
            "rod_kg_m": 0.0,
            "rod_galv_factor": 1.0,
            "wire_profile": "Thép tròn Ø12 / Ø10 mạ kẽm",
            "wire_kg_m": 0.0,
            "wire_galv_factor": 1.0,
            "aux_desc": f"Khoan {wells} giếng sâu 10m" + (f" + {aux_rods} cọc phụ L63×63×6" if aux_rods else ""),
            "aux_steel_kg": net_kg,
            "steel_kg": net_kg,
            "excavation_m3": round(wire_m * 0.4 * 0.7, 2),
            "util_factor": util,
        }

    s122a = sheets["TBA-122A"]
    util_map = {"TĐ-24": 0.60, "TĐ-32": 0.56, "TĐ-38": 0.53, "TĐ-48": 0.50, "TĐ-60": 0.47}
    for v in s122a["variants_bom"]:
        code_vn = v["code"]  # e.g. "TĐ-24"
        key = code_vn.replace("Đ", "D")  # "TD-24"
        rods = int(v["rods"])
        wire_m = float(v["wire_mm"]) / 1000.0
        net_kg = float(v["net_galv_kg"])
        out[key] = {
            "code": code_vn,
            "name": f"Tiếp địa trạm {rods} cọc L63×63×6 dài 2m ({code_vn} — TBA-122A)",
            "sample_sheet_id": "TBA-122A",
            "is_well": False,
            "rod_count": rods,
            "rod_len_m": 2.0,
            "rod_spacing_m": 4.0,
            "wire_len_m": wire_m,
            "rod_profile": "L63x63x6",
            "rod_kg_m": 5.72,
            "rod_galv_factor": 1.0,
            "wire_profile": "Thép tròn Ø12 mạ kẽm",
            "wire_kg_m": 0.89,
            "wire_galv_factor": 1.0,
            "aux_desc": "Đai ốp trụ + dây xuống Ø10 + mạ kẽm trừ đục lỗ (TBA-122A)",
            "aux_steel_kg": round(net_kg - float(v["rod_kg"]) - float(v["wire_kg"]), 2),
            "steel_kg": net_kg,
            "exact_net_galv_kg": net_kg,
            "excavation_m3": round(wire_m * 0.4 * 0.7, 2),
            "util_factor": util_map.get(code_vn, 0.52),
        }
    return out


def _pole_height_bucket(pole_length_m: float) -> str:
    if pole_length_m <= 12.5:
        return "12m"
    if pole_length_m <= 14.5:
        return "14m"
    return "16m"


def select_sample_drawings(
    station_type: str,
    pole_length_m: float,
    grounding_type: str,
    mba_kva: int,
    la_mount: str = "mba_lid",
    foundation_type: str = "",
    foundation_code: str = "",
    include_dzta_supplements: bool = False,
) -> Dict[str, Any]:
    """
    Dynamically select the exact subset of the 51 sample sheets (TBA-101 .. TBA-139D)
    corresponding to the user's active configuration.

    Rules enforced strictly:
    - Never show sheets belonging to other pole/station variants.
    - Never merge MBA/FCO/STG/Cabinet arms onto one sheet.
    - Never borrow 400kVA cabinet dimensions (TBA-139..139D) for MBA > 400kVA.
    - Never assign fake TBA-xxx numbers to unsupported variants (gian_2cot, bet_kiosk) or supplemental sheets.
    """
    cat = load_sample_catalog()
    sheets_map = cat["sheets"]
    bucket = _pole_height_bucket(float(pole_length_m or 12.0))
    is_16m = bucket == "16m"
    gnd_wire_id = "TBA-118" if bucket == "12m" else ("TBA-119" if bucket == "14m" else "TBA-119A")

    warnings: List[Dict[str, str]] = []
    structural_arm_ids: List[str] = []
    sdnl_id: Optional[str] = None
    tc_fnd_id: Optional[str] = None
    station_has_sample = station_type in STATION_VARIANTS_WITH_SAMPLES

    if station_type == "treo_1cot":
        if is_16m:
            structural_arm_ids = [
                "TBA-101", "TBA-103A", "DZTA-106", "TBA-110A",
                "TBA-112A", "DZTA-115A", "TBA-117",
            ]
        else:
            structural_arm_ids = [
                "TBA-101", "TBA-103", "DZTA-106", "TBA-109",
                "TBA-112", "TBA-115", "TBA-117",
            ]
        sdnl_id = "TBA-123"
        tc_fnd_id = "TBA-129"
    elif station_type == "treo_cot_doi_ngang_16m":
        mba_arm = "TBA-108A" if is_16m else "TBA-108"
        structural_arm_ids = [
            "TBA-101", "TBA-102", "DZTA-105", mba_arm,
            "TBA-111", "TBA-114", "TBA-117",
        ]
        sdnl_id = "TBA-124"
        tc_fnd_id = "TBA-129"
    elif station_type == "treo_2cot_hinh2":
        structural_arm_ids = [
            "TBA-104", "TBA-107", "TBA-110",
            "TBA-113", "TBA-116", "TBA-117",
        ]
        sdnl_id = "TBA-125"
        tc_fnd_id = None
    elif station_type == "treo_cot_doi_doc":
        structural_arm_ids = [
            "TBA-101", "TBA-137", "TBA-136", "TBA-134",
            "TBA-138", "TBA-135", "TBA-117",
        ]
        sdnl_id = "TBA-126"
        tc_fnd_id = "TBA-129"
    elif station_type == "treo_cot_sat":
        structural_arm_ids = [
            "TBA-133", "TBA-132", "TBA-130",
            "TBA-131", "TBA-117",
        ]
        sdnl_id = "TBA-127"
        tc_fnd_id = None
    else:
        st_label = "Trạm giàn 2 cột (có sàn thao tác)" if station_type == "gian_2cot" else "Trạm bệt / Kiosk hợp bộ"
        warnings.append({
            "level": "warn",
            "code": "STATION_NO_SAMPLE",
            "msg": (
                f"Kiểu trạm '{st_label}' KHÔNG có tờ kết cấu xà/mặt cắt trong bộ 51 bản vẽ mẫu 2026 "
                "(bộ mẫu chỉ gồm 5 biến thể trạm treo: Cột đơn, Cột đôi, Cột hình II, Cột đôi dọc, Cột sắt). "
                "Chương trình không tự bịa số hiệu TBA-xxx; chỉ hiển thị các tờ bổ sung của chương trình và tờ mẫu áp dụng được (tiếp địa / vỏ tủ ≤400kVA)."
            ),
        })

    # Respect la_mount setting: TBA-117 (TĐ-CSV) is specifically the MBA-lid surge arrester bracket.
    if station_has_sample and la_mount == "crossarm" and "TBA-117" in structural_arm_ids:
        structural_arm_ids = [sid for sid in structural_arm_ids if sid != "TBA-117"]

    # Grounding plan sheet
    grounding_sheet_id = GROUNDING_SAMPLE_MAP.get(grounding_type)
    grounding_has_sample = (grounding_type == "SHARED") or (grounding_sheet_id is not None)
    if not grounding_has_sample:
        warnings.append({
            "level": "warn",
            "code": "GROUNDING_LEGACY_NO_SAMPLE",
            "msg": (
                f"Kiểu tiếp địa '{grounding_type}' là mã cũ không nằm trong bộ 51 bản vẽ mẫu 2026 "
                "(mẫu dùng TĐG-1C/3C/6C/9C ở TBA-120..122 hoặc TĐ-24/32/38/48/60 ở TBA-122A). "
                "Chương trình giữ tờ bổ sung PL-05 thay vì gán nhầm số hiệu mẫu."
            ),
        })

    # Cabinet sheets (<= 400 kVA only!)
    cabinet_has_sample = int(mba_kva) <= 400
    cabinet_sheet_ids: List[str] = (
        ["TBA-139", "TBA-139A", "TBA-139B", "TBA-139C", "TBA-139D"]
        if cabinet_has_sample else []
    )
    if not cabinet_has_sample:
        warnings.append({
            "level": "warn",
            "code": "CABINET_OVER_400KVA_NO_SAMPLE",
            "msg": (
                f"MBA {mba_kva} kVA (> 400 kVA): Bộ bản vẽ mẫu 2026 CHỈ CÓ thiết kế vỏ tủ đến 400 kVA "
                "(TBA-139 đến TBA-139D, thân 1200×1400×400, nóc 1300). Chương trình KHÔNG mượn kích thước vỏ tủ 400 kVA "
                "cho cấu hình này — cần lập bản vẽ gia công vỏ tủ riêng theo công suất thực tế."
            ),
        })

    # Pole grounding wire applies to all pole-mounted sample variants
    pole_gnd_sheet_ids = [gnd_wire_id] if station_has_sample else []

    # Ordered list of active sample sheets (following official numbering sequence)
    sample_ids: List[str] = []
    if station_has_sample:
        # Put SDNL first or in official numeric order? Official numeric order follows TBA-101..139D,
        # which is also super intuitive for CAD sheet tabs (TC-MBA -> FCO -> STG -> MBA -> Clamp -> Cab -> CSV -> GndWire -> GndPlan -> SDNL -> FndTC -> Cabinet).
        sample_ids.extend(structural_arm_ids)
        sample_ids.extend(pole_gnd_sheet_ids)
        if grounding_sheet_id:
            sample_ids.append(grounding_sheet_id)
        if sdnl_id:
            sample_ids.append(sdnl_id)
        if tc_fnd_id:
            sample_ids.append(tc_fnd_id)
    else:
        if grounding_sheet_id:
            sample_ids.append(grounding_sheet_id)

    sample_ids.extend(cabinet_sheet_ids)

    # Tờ bản vẽ móng DZTA vector trích trực tiếp từ PDF bổ sung 9/2026 (DZTA-36/36A/46C/46D)
    fnd_sample_sheet_id: Optional[str] = FOUNDATION_DZTA_SAMPLE_MAP.get(str(foundation_type or "").strip())
    if fnd_sample_sheet_id and fnd_sample_sheet_id in sheets_map and fnd_sample_sheet_id not in sample_ids:
        sample_ids.append(fnd_sample_sheet_id)

    # Khi người dùng bật xem đủ 11 tờ ĐZTA bổ sung 9/2026 (móng + dây néo + xà + cùm)
    if include_dzta_supplements:
        for dz_id in ALL_DZTA_SUPPLEMENT_IDS:
            if dz_id in sheets_map and dz_id not in sample_ids:
                sample_ids.append(dz_id)

    # Build steel items directly from the selected sample fabrication sheets
    steel_sheet_ids = list(structural_arm_ids) + list(pole_gnd_sheet_ids)
    steel_items: List[Dict[str, Any]] = []
    steel_total_kg = 0.0
    for sid in steel_sheet_ids:
        s = sheets_map[sid]
        kg = get_sheet_steel_kg(sid)
        bare = get_sheet_bare_kg(sid)
        steel_total_kg += kg
        steel_items.append({
            "sheet_id": sid,
            "drawing_no": s["drawing_no"],
            "title": s["title"],
            "symbol": s["symbol"] or s["drawing_no"],
            "pdf_page": s["pdf_page"],
            "net_galv_kg": kg,
            "net_bare_kg": bare,
            "profile_summary": _summarize_sheet_profile(s),
        })

    # Build ordered full sheet list (Supplemental Cover/TOC -> Active Sample Sheets -> Warnings -> Supplemental Program Sheets)
    ordered_sheets: List[Dict[str, Any]] = [
        {
            "key": "pl_cover",
            "kind": "supplemental",
            "no": "PL-01",
            "title": "BÌA & DANH MỤC BẢN VẼ (TỜ BỔ SUNG CHƯƠNG TRÌNH)",
            "short_label": "PL-01: Bìa & Danh mục",
            "scale": "KTL",
            "group": "supplemental",
        }
    ]

    for sid in sample_ids:
        s = sheets_map[sid]
        ordered_sheets.append({
            "key": f"sample:{sid}",
            "kind": "sample",
            "sheet_id": sid,
            "no": s["drawing_no"],
            "title": s["title"],
            "symbol": s["symbol"],
            "short_label": s["short_label"],
            "pdf_page": s["pdf_page"],
            "category": s["category"],
            "title_block_style": s["title_block_style"],
            "scale": "KTL",
            "group": "sample",
        })

    if not station_has_sample:
        ordered_sheets.append({
            "key": "warn_station",
            "kind": "warning",
            "no": "CB-01",
            "title": "CẢNH BÁO: CHƯA CÓ BẢN VẼ MẪU CHO KIỂU TRẠM NÀY",
            "short_label": "CB-01: Chưa có mẫu trạm",
            "scale": "—",
            "group": "warning",
        })

    if not cabinet_has_sample:
        ordered_sheets.append({
            "key": "warn_cabinet",
            "kind": "warning",
            "no": "CB-02",
            "title": f"CẢNH BÁO: CHƯA CÓ BẢN VẼ MẪU VỎ TỦ > 400kVA ({mba_kva}kVA)",
            "short_label": f"CB-02: Vỏ tủ {mba_kva}kVA",
            "scale": "—",
            "group": "warning",
        })

    # Program supplemental sheets (clearly labeled, never impersonating TBA-xxx)
    supplemental_tail = [
        {
            "key": "pl_site_plan",
            "kind": "supplemental",
            "no": "PL-02",
            "title": "MẶT BẰNG BỐ TRÍ TRẠM BIẾN ÁP (TỜ BỔ SUNG CHƯƠNG TRÌNH)",
            "short_label": "PL-02: Mặt bằng TBA",
            "scale": "1:50",
            "group": "supplemental",
        },
        {
            "key": "pl_elevation",
            "kind": "supplemental",
            "no": "PL-03",
            "title": "MẶT ĐỨNG & MẶT BÊN CHI TIẾT 3D→2D (TỜ BỔ SUNG CHƯƠNG TRÌNH)",
            "short_label": "PL-03: Mặt đứng TBA",
            "scale": "1:50",
            "group": "supplemental",
        },
        {
            "key": "pl_foundation",
            "kind": "supplemental",
            "no": "PL-04",
            "title": (
                "MÓNG CỘT SẮT BTCT BU LÔNG NEO M-CS (TỜ BỔ SUNG CHƯƠNG TRÌNH)"
                if station_type == "treo_cot_sat"
                else f"MÓNG CỘT BTLT {foundation_code or foundation_type or 'MT-1'} (TỜ BỔ SUNG CHƯƠNG TRÌNH)"
            ),
            "short_label": (
                "PL-04: Móng cột sắt"
                if station_type == "treo_cot_sat"
                else f"PL-04: Móng {foundation_code or foundation_type or 'BTLT'}"
            ),
            "scale": "1:25",
            "group": "supplemental",
        },
    ]
    if not grounding_has_sample:
        supplemental_tail.append({
            "key": "pl_grounding_legacy",
            "kind": "supplemental",
            "no": "PL-05",
            "title": f"TIẾP ĐỊA MÃ CŨ {grounding_type} (TỜ BỔ SUNG CHƯƠNG TRÌNH)",
            "short_label": f"PL-05: Tiếp địa {grounding_type}",
            "scale": "1:50",
            "group": "supplemental",
        })
    supplemental_tail.extend([
        {
            "key": "pl_bom_elec",
            "kind": "supplemental",
            "no": "PL-06A",
            "title": "BẢNG TỔNG HỢP KHỐI LƯỢNG VTTB ĐIỆN (TỜ BỔ SUNG CHƯƠNG TRÌNH)",
            "short_label": "PL-06A: KL VTTB Điện",
            "scale": "—",
            "group": "supplemental",
        },
        {
            "key": "pl_bom_civil",
            "kind": "supplemental",
            "no": "PL-06B",
            "title": "BẢNG TỔNG HỢP KHỐI LƯỢNG XÂY DỰNG & XÀ (TỜ BỔ SUNG CHƯƠNG TRÌNH)",
            "short_label": "PL-06B: KL Xây dựng",
            "scale": "—",
            "group": "supplemental",
        },
    ])
    ordered_sheets.extend(supplemental_tail)

    # Embed full catalog data ONLY for the active sample sheets (compact payload, 100% single source!)
    active_sheet_data = {sid: sheets_map[sid] for sid in sample_ids}

    return {
        "meta": cat["meta"],
        "pole_bucket": bucket,
        "station_has_sample": station_has_sample,
        "cabinet_has_sample": cabinet_has_sample,
        "grounding_has_sample": grounding_has_sample,
        "grounding_active_code": TD_STATION_CODE_MAP.get(grounding_type, grounding_type),
        "selected_sample_ids": sample_ids,
        "steel_sheet_ids": steel_sheet_ids,
        "steel_items": steel_items,
        "steel_total_kg": round(steel_total_kg, 3),
        "grounding_sheet_id": grounding_sheet_id,
        "foundation_sheet_id": fnd_sample_sheet_id,
        "sdnl_sheet_id": sdnl_id,
        "tc_foundation_sheet_id": tc_fnd_id,
        "cabinet_sheet_ids": cabinet_sheet_ids,
        "dzta_supplement_ids": ALL_DZTA_SUPPLEMENT_IDS,
        "include_dzta_supplements": bool(include_dzta_supplements),
        "sheets": ordered_sheets,
        "sheet_data": active_sheet_data,
        "warnings": warnings,
    }


def _summarize_sheet_profile(sheet: Dict[str, Any]) -> str:
    bom = sheet.get("bom") or {}
    rows = bom.get("rows") or []
    if not rows:
        return sheet.get("symbol") or sheet.get("drawing_no") or ""
    r0 = rows[0]
    if len(r0) >= 4:
        return f"{r0[2]} (L={r0[3]}mm)"
    return sheet.get("symbol") or ""
