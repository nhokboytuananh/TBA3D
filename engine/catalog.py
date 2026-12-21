"""
EVN / EVNCPC 2024 Substation Equipment, Structural & Unit Price Catalog.
Grounded directly in real design documents from:
- QĐ 1299/QĐ-EVN & QĐ 580/QĐ-EVN (Thiết kế lưới điện phân phối đến 35kV)
- QĐ 178/QĐ-HĐTV EVNCPC ngày 14/03/2024 (Tiêu chuẩn kỹ thuật VTTB 0,4 - 110kV)
- Hồ sơ BCKTKT: Cấp điện cho dây chuyền mở rộng Công ty TNHH Nhựa Nguyên Đại Tân - KCN Quảng Phú 2024
"""

import math
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, List, Optional
from .norms_loader import load_norm_pack, interp_norm_rate
from .sample_drawings import (
    get_tc_foundation_spec,
    get_sample_cabinet_400_dims,
    get_sample_grounding_catalog,
)

_DEFAULT_NORM_PACK = load_norm_pack()
_SAMPLE_CAB_400_DIMS = get_sample_cabinet_400_dims()


def excel_round(val: float, ndigits: int = 0):
    """Round half away from zero identically to Excel's ROUND() function."""
    d = Decimal(str(float(val)))
    if ndigits >= 0:
        q = Decimal("1") if ndigits == 0 else Decimal("1").scaleb(-ndigits)
        res = d.quantize(q, rounding=ROUND_HALF_UP)
        return int(res) if ndigits == 0 else float(res)
    factor = Decimal("1").scaleb(-ndigits)
    res = (d / factor).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * factor
    return int(res)

# Gam công suất MBA chuẩn EVN / EVNCPC (kVA)
# Bao gồm kích thước hình học thực tế (mm), tổn hao theo QĐ 178/QĐ-HĐTV, khối lượng, đơn giá EVNCPC 2024
MBA_CATALOG: Dict[int, Dict[str, Any]] = {
    50: {
        "kva": 50, "tank_l": 820, "tank_w": 520, "tank_h": 880, "total_h": 1320,
        "fin_depth": 110, "fin_count": 7, "mass_kg": 460, "oil_l": 145,
        "po_amorph": 38, "po_silicon": 115, "pk_w": 850, "uk_pct": 4.0, "noise_db": 50,
        "price_amorph": 98_500_000, "price_silicon": 79_000_000,
        "fuse_22kv": "6K", "fuse_35kv": "4K", "mccb_a": 100, "ti_ratio": "100/5A",
        "lv_cable_spec": "3×CXV-50 + 1×CXV-35", "lv_phase_mm2": 50, "lv_phase_runs": 1, "lv_neutral_mm2": 35, "lv_neutral_runs": 1, "lv_cable_runs": 1, "lv_cable_amp": 195,
        "busbar_spec": "25x3", "cabinet_size": [900, 1000, 350],
    },
    75: {
        "kva": 75, "tank_l": 880, "tank_w": 560, "tank_h": 920, "total_h": 1380,
        "fin_depth": 120, "fin_count": 8, "mass_kg": 560, "oil_l": 175,
        "po_amorph": 48, "po_silicon": 145, "pk_w": 1150, "uk_pct": 4.0, "noise_db": 51,
        "price_amorph": 115_000_000, "price_silicon": 93_000_000,
        "fuse_22kv": "6K", "fuse_35kv": "6K", "mccb_a": 160, "ti_ratio": "150/5A",
        "lv_cable_spec": "3×CXV-70 + 1×CXV-50", "lv_phase_mm2": 70, "lv_phase_runs": 1, "lv_neutral_mm2": 50, "lv_neutral_runs": 1, "lv_cable_runs": 1, "lv_cable_amp": 245,
        "busbar_spec": "25x3", "cabinet_size": [900, 1000, 350],
    },
    100: {
        "kva": 100, "tank_l": 950, "tank_w": 600, "tank_h": 980, "total_h": 1440,
        "fin_depth": 130, "fin_count": 9, "mass_kg": 680, "oil_l": 210,
        "po_amorph": 58, "po_silicon": 175, "pk_w": 1420, "uk_pct": 4.0, "noise_db": 52,
        "price_amorph": 133_101_000, "price_silicon": 109_500_000,
        "fuse_22kv": "6K", "fuse_35kv": "6K", "mccb_a": 200, "ti_ratio": "200/5A",
        "lv_cable_spec": "3×CXV-95 + 1×CXV-50", "lv_phase_mm2": 95, "lv_phase_runs": 1, "lv_neutral_mm2": 50, "lv_neutral_runs": 1, "lv_cable_runs": 1, "lv_cable_amp": 300,
        "busbar_spec": "30x5", "cabinet_size": [1000, 1050, 380],
    },
    160: {
        "kva": 160, "tank_l": 1060, "tank_w": 650, "tank_h": 1060, "total_h": 1520,
        "fin_depth": 145, "fin_count": 10, "mass_kg": 890, "oil_l": 265,
        "po_amorph": 76, "po_silicon": 230, "pk_w": 1950, "uk_pct": 4.0, "noise_db": 54,
        "price_amorph": 165_000_000, "price_silicon": 123_115_000,
        "fuse_22kv": "8K", "fuse_35kv": "6K", "mccb_a": 250, "ti_ratio": "300/5A",
        "lv_cable_spec": "3×CXV-120 + 1×CXV-70", "lv_phase_mm2": 120, "lv_phase_runs": 1, "lv_neutral_mm2": 70, "lv_neutral_runs": 1, "lv_cable_runs": 1, "lv_cable_amp": 355,
        "busbar_spec": "30x8", "cabinet_size": [1050, 1150, 400],
    },
    180: {
        "kva": 180, "tank_l": 1100, "tank_w": 670, "tank_h": 1080, "total_h": 1550,
        "fin_depth": 150, "fin_count": 11, "mass_kg": 960, "oil_l": 285,
        "po_amorph": 82, "po_silicon": 250, "pk_w": 2120, "uk_pct": 4.0, "noise_db": 55,
        "price_amorph": 178_000_000, "price_silicon": 142_000_000,
        "fuse_22kv": "10K", "fuse_35kv": "6K", "mccb_a": 300, "ti_ratio": "300/5A",
        "lv_cable_spec": "3×CXV-150 + 1×CXV-95", "lv_phase_mm2": 150, "lv_phase_runs": 1, "lv_neutral_mm2": 95, "lv_neutral_runs": 1, "lv_cable_runs": 1, "lv_cable_amp": 410,
        "busbar_spec": "30x8", "cabinet_size": [1050, 1150, 400],
    },
    250: {
        "kva": 250, "tank_l": 1180, "tank_w": 710, "tank_h": 1160, "total_h": 1640,
        "fin_depth": 165, "fin_count": 12, "mass_kg": 1180, "oil_l": 350,
        "po_amorph": 100, "po_silicon": 310, "pk_w": 2600, "uk_pct": 4.0, "noise_db": 57,
        "price_amorph": 207_060_000, "price_silicon": 172_000_000,
        "fuse_22kv": "10K", "fuse_35kv": "8K", "mccb_a": 400, "ti_ratio": "400/5A",
        "lv_cable_spec": "3×CXV-240 + 1×CXV-120", "lv_phase_mm2": 240, "lv_phase_runs": 1, "lv_neutral_mm2": 120, "lv_neutral_runs": 1, "lv_cable_runs": 1, "lv_cable_amp": 545,
        "busbar_spec": "40x5", "cabinet_size": [1050, 1150, 400],
    },
    320: {
        "kva": 320, "tank_l": 1260, "tank_w": 750, "tank_h": 1220, "total_h": 1710,
        "fin_depth": 175, "fin_count": 13, "mass_kg": 1390, "oil_l": 410,
        "po_amorph": 116, "po_silicon": 370, "pk_w": 3210, "uk_pct": 4.0, "noise_db": 58,
        "price_amorph": 248_000_000, "price_silicon": 206_000_000,
        "fuse_22kv": "12K", "fuse_35kv": "10K", "mccb_a": 630, "ti_ratio": "500/5A",
        "lv_cable_spec": "3×(2×CXV-150) + 1×CXV-150", "lv_phase_mm2": 150, "lv_phase_runs": 2, "lv_neutral_mm2": 150, "lv_neutral_runs": 1, "lv_cable_runs": 2, "lv_cable_amp": 720,
        "busbar_spec": "50x5", "cabinet_size": [1050, 1150, 400],
    },
    400: {
        "kva": 400, "tank_l": 1340, "tank_w": 790, "tank_h": 1280, "total_h": 1780,
        "fin_depth": 190, "fin_count": 14, "mass_kg": 1620, "oil_l": 470,
        "po_amorph": 132, "po_silicon": 430, "pk_w": 3820, "uk_pct": 4.0, "noise_db": 59,
        "price_amorph": 287_949_000, "price_silicon": 238_000_000,
        "fuse_22kv": "15K", "fuse_35kv": "10K", "mccb_a": 630, "ti_ratio": "600/5A",
        "lv_cable_spec": "3×(2×CXV-240) + 1×CXV-240", "lv_phase_mm2": 240, "lv_phase_runs": 2, "lv_neutral_mm2": 240, "lv_neutral_runs": 1, "lv_cable_runs": 2, "lv_cable_amp": 960,
        "busbar_spec": "50x5", "cabinet_size": [1050, 1150, 400],
    },
    560: {
        "kva": 560, "tank_l": 1450, "tank_w": 840, "tank_h": 1360, "total_h": 1880,
        "fin_depth": 205, "fin_count": 16, "mass_kg": 2050, "oil_l": 590,
        "po_amorph": 172, "po_silicon": 540, "pk_w": 4980, "uk_pct": 4.5, "noise_db": 61,
        "price_amorph": 351_980_000, "price_silicon": 295_000_000,
        "fuse_22kv": "20K", "fuse_35kv": "15K", "mccb_a": 1000, "ti_ratio": "1000/5A",
        "lv_cable_spec": "3×(2×CXV-300) + 1×CXV-300", "lv_phase_mm2": 300, "lv_phase_runs": 2, "lv_neutral_mm2": 300, "lv_neutral_runs": 1, "lv_cable_runs": 2, "lv_cable_amp": 1220,
        "busbar_spec": "60x8", "cabinet_size": [1260, 1150, 450],
    },
    630: {
        "kva": 630, "tank_l": 1500, "tank_w": 870, "tank_h": 1410, "total_h": 1930,
        "fin_depth": 215, "fin_count": 17, "mass_kg": 2250, "oil_l": 650,
        "po_amorph": 190, "po_silicon": 590, "pk_w": 5500, "uk_pct": 4.5, "noise_db": 62,
        "price_amorph": 360_722_000, "price_silicon": 312_000_000,
        "fuse_22kv": "25K", "fuse_35kv": "15K", "mccb_a": 1000, "ti_ratio": "1000/5A",
        "lv_cable_spec": "3×(3×CXV-240) + 2×CXV-240", "lv_phase_mm2": 240, "lv_phase_runs": 3, "lv_neutral_mm2": 240, "lv_neutral_runs": 2, "lv_cable_runs": 3, "lv_cable_amp": 1390,
        "busbar_spec": "60x10", "cabinet_size": [1260, 1150, 450],
    },
    750: {
        "kva": 750, "tank_l": 1580, "tank_w": 920, "tank_h": 1480, "total_h": 2020,
        "fin_depth": 225, "fin_count": 18, "mass_kg": 2620, "oil_l": 760,
        "po_amorph": 225, "po_silicon": 680, "pk_w": 6400, "uk_pct": 5.0, "noise_db": 63,
        "price_amorph": 395_000_000, "price_silicon": 345_000_000,
        "fuse_22kv": "30K", "fuse_35kv": "20K", "mccb_a": 1250, "ti_ratio": "1200/5A",
        "lv_cable_spec": "3×(3×CXV-300) + 2×CXV-240", "lv_phase_mm2": 300, "lv_phase_runs": 3, "lv_neutral_mm2": 240, "lv_neutral_runs": 2, "lv_cable_runs": 3, "lv_cable_amp": 1650,
        "busbar_spec": "80x10", "cabinet_size": [1500, 1200, 550],
    },
    1000: {
        "kva": 1000, "tank_l": 1700, "tank_w": 980, "tank_h": 1580, "total_h": 2160,
        "fin_depth": 240, "fin_count": 20, "mass_kg": 3250, "oil_l": 950,
        "po_amorph": 280, "po_silicon": 850, "pk_w": 8400, "uk_pct": 5.0, "noise_db": 65,
        "price_amorph": 449_420_000, "price_silicon": 398_000_000,
        "fuse_22kv": "40K", "fuse_35kv": "25K", "mccb_a": 1600, "ti_ratio": "1600/5A",
        "lv_cable_spec": "3×(4×CXV-300) + 2×CXV-300", "lv_phase_mm2": 300, "lv_phase_runs": 4, "lv_neutral_mm2": 300, "lv_neutral_runs": 2, "lv_cable_runs": 4, "lv_cable_amp": 2180,
        "busbar_spec": "100x10", "cabinet_size": [1600, 1300, 600],
    },
    1250: {
        "kva": 1250, "tank_l": 1820, "tank_w": 1050, "tank_h": 1680, "total_h": 2280,
        "fin_depth": 255, "fin_count": 22, "mass_kg": 3880, "oil_l": 1150,
        "po_amorph": 340, "po_silicon": 1020, "pk_w": 10200, "uk_pct": 6.0, "noise_db": 66,
        "price_amorph": 545_000_000, "price_silicon": 475_000_000,
        "fuse_22kv": "50K", "fuse_35kv": "30K", "mccb_a": 2000, "ti_ratio": "2000/5A",
        "lv_cable_spec": "3×(5×CXV-300) + 3×CXV-300", "lv_phase_mm2": 300, "lv_phase_runs": 5, "lv_neutral_mm2": 300, "lv_neutral_runs": 3, "lv_cable_runs": 5, "lv_cable_amp": 2700,
        "busbar_spec": "100x10 (x2)", "cabinet_size": [1800, 1400, 700],
    },
    1600: {
        "kva": 1600, "tank_l": 1960, "tank_w": 1120, "tank_h": 1780, "total_h": 2400,
        "fin_depth": 270, "fin_count": 24, "mass_kg": 4650, "oil_l": 1380,
        "po_amorph": 420, "po_silicon": 1250, "pk_w": 12800, "uk_pct": 6.0, "noise_db": 68,
        "price_amorph": 675_000_000, "price_silicon": 590_000_000,
        "fuse_22kv": "65K", "fuse_35kv": "40K", "mccb_a": 2500, "ti_ratio": "2500/5A",
        "lv_cable_spec": "3×(6×CXV-300) + 3×CXV-300", "lv_phase_mm2": 300, "lv_phase_runs": 6, "lv_neutral_mm2": 300, "lv_neutral_runs": 3, "lv_cable_runs": 6, "lv_cable_amp": 3450,
        "busbar_spec": "120x10 (x2)", "cabinet_size": [2000, 1500, 800],
    },
}

# Đồng bộ kích thước vỏ tủ đến 400 kVA theo đúng bản vẽ mẫu TBA-139 / TBA-139C (1200×1400×400, nóc 1300).
# Các cấp công suất > 400 kVA giữ kích thước riêng, tuyệt đối không mượn vỏ tủ 400 kVA.
for _kva, _mba_row in MBA_CATALOG.items():
    if _kva <= 400:
        _mba_row["cabinet_size"] = list(_SAMPLE_CAB_400_DIMS)

# Quy cách cột BTLT ly tâm chuẩn TCVN 5847:2016 (đường kính ngọn & gốc, độ chôn sâu)
POLE_SPECS: Dict[str, Dict[str, Any]] = {
    "BTLT-8.5": {
        "code": "BTLT-8.5", "length_m": 8.5, "buried_m": 1.6, "above_m": 6.9,
        "top_dia_mm": 190, "bot_dia_mm": 304, "mass_kg": 840, "price": 6_250_000,
    },
    "BTLT-10": {
        "code": "BTLT-10", "length_m": 10.0, "buried_m": 1.7, "above_m": 8.3,
        "top_dia_mm": 190, "bot_dia_mm": 323, "mass_kg": 990, "price": 7_400_000,
    },
    "BTLT-10.5": {
        "code": "BTLT-10.5", "length_m": 10.5, "buried_m": 1.8, "above_m": 8.7,
        "top_dia_mm": 190, "bot_dia_mm": 330, "mass_kg": 1050, "price": 7_850_000,
    },
    "BTLT-12": {
        "code": "BTLT-12", "length_m": 12.0, "buried_m": 2.0, "above_m": 10.0,
        "top_dia_mm": 190, "bot_dia_mm": 350, "mass_kg": 1128, "prev_mass_kg": 1320,
        "mass_source": "DATA-DM38-2026.xlsx · chi phi vc VL (1,128 tấn)", "price": 9_600_000,
    },
    "BTLT-14": {
        "code": "BTLT-14", "length_m": 14.0, "buried_m": 2.2, "above_m": 11.8,
        "top_dia_mm": 190, "bot_dia_mm": 377, "mass_kg": 1395, "prev_mass_kg": 1680,
        "mass_source": "DATA-DM38-2026.xlsx · chi phi vc VL (1,395 tấn)", "price": 12_450_000,
    },
    "BTLT-16": {
        "code": "BTLT-16", "length_m": 16.0, "buried_m": 2.5, "above_m": 13.5,
        "top_dia_mm": 210, "bot_dia_mm": 423, "mass_kg": 1870, "prev_mass_kg": 2150,
        "mass_source": "DATA-DM38-2026.xlsx · chi phi vc VL (1,87 tấn)", "price": 16_800_000,
    },
    "BTLT-18": {
        "code": "BTLT-18", "length_m": 18.0, "buried_m": 2.7, "above_m": 15.3,
        "top_dia_mm": 210, "bot_dia_mm": 450, "mass_kg": 2120, "prev_mass_kg": 2580,
        "mass_source": "DATA-DM38-2026.xlsx · chi phi vc VL (2,12 tấn)", "price": 20_400_000,
    },
    "BTLT-20": {
        "code": "BTLT-20", "length_m": 20.0, "buried_m": 3.0, "above_m": 17.0,
        "top_dia_mm": 230, "bot_dia_mm": 496, "mass_kg": 2348, "prev_mass_kg": 3120,
        "mass_source": "DATA-DM38-2026.xlsx · chi phi vc VL (2,348 tấn)", "price": 25_800_000,
    },
    # Quy cách Cột sắt hình / giàn thép mạ kẽm nhúng nóng TBA (TBA-127, TBA-130..133)
    # Mặt cắt vuông 4 góc thép hình L75-L90 + giằng chéo L50-L63, đặt trên móng bu lông neo M-CS (buried_m = 0)
    "CS-10": {
        "code": "CS-10", "length_m": 10.0, "buried_m": 0.0, "above_m": 10.0,
        "top_dia_mm": 460, "bot_dia_mm": 950, "mass_kg": 820, "price": 36_900_000,
        "is_steel": True, "profile": "Giàn thép hình 4 góc L75×75×7 + giằng L50×5 mạ kẽm",
    },
    "CS-12": {
        "code": "CS-12", "length_m": 12.0, "buried_m": 0.0, "above_m": 12.0,
        "top_dia_mm": 440, "bot_dia_mm": 950, "mass_kg": 1020, "price": 45_900_000,
        "is_steel": True, "profile": "Giàn thép hình 4 góc L80×80×8 + giằng L50×5 mạ kẽm",
    },
    "CS-14": {
        "code": "CS-14", "length_m": 14.0, "buried_m": 0.0, "above_m": 14.0,
        "top_dia_mm": 420, "bot_dia_mm": 950, "mass_kg": 1240, "price": 55_800_000,
        "is_steel": True, "profile": "Giàn thép hình 4 góc L90×90×8 + giằng L63×6 mạ kẽm",
    },
    "CS-16": {
        "code": "CS-16", "length_m": 16.0, "buried_m": 0.0, "above_m": 16.0,
        "top_dia_mm": 400, "bot_dia_mm": 950, "mass_kg": 1490, "price": 67_050_000,
        "is_steel": True, "profile": "Giàn thép hình 4 góc L90×90×9 + giằng L63×6 mạ kẽm",
    },
}

# Quy cách Chụp đầu cột thép mạ kẽm nối dài đầu cột (khi trụ BTLT hiện hữu/tiêu chuẩn hơi thấp)
POLE_CAP_CATALOG: Dict[str, Dict[str, Any]] = {
    "pipe_d219": {
        "code": "CĐC-D219",
        "name": "Chụp đầu cột ống thép mạ kẽm Ø219×6mm + mặt bích & cổ dê ôm ngọn cột",
        "dia_mm": 219,
        "sleeve_m": 0.55,
        "steel_kg_per_m": 33.3,
        "base_clamp_kg": 16.5,
    },
    "truss_u120": {
        "code": "CĐC-U120",
        "name": "Chụp đầu cột thép hình ghép 2×U120 + thanh giằng L63×6 mạ kẽm nhúng nóng",
        "dia_mm": 240,
        "sleeve_m": 0.55,
        "steel_kg_per_m": 28.4,
        "base_clamp_kg": 15.0,
    },
}

# Chủng loại dây dẫn trên không nhánh rẽ từ trụ điện hiện hữu gần nhất đến TBA
APPROACH_WIRE_CATALOG: Dict[str, Dict[str, Any]] = {
    "M-XLPE-35": {
        "code": "M/XLPE-35",
        "name": "Dây đồng bọc cách điện XLPE trung áp 24kV M/XLPE-35",
        "price_m": 102_091,
        "mass_kg_m": 0.45,
        "insulated": True,
    },
    "M-XLPE-50": {
        "code": "M/XLPE-50",
        "name": "Dây đồng bọc cách điện XLPE trung áp 24/35kV M/XLPE-50",
        "price_m": 142_000,
        "mass_kg_m": 0.62,
        "insulated": True,
    },
    "M-XLPE-70": {
        "code": "M/XLPE-70",
        "name": "Dây đồng bọc cách điện XLPE trung áp 24/35kV M/XLPE-70",
        "price_m": 192_000,
        "mass_kg_m": 0.84,
        "insulated": True,
    },
    "ACSR-35": {
        "code": "ACSR-35/6.2",
        "name": "Dây nhôm lõi thép trần ACSR-35/6.2",
        "price_m": 28_500,
        "mass_kg_m": 0.134,
        "insulated": False,
    },
    "ACSR-50": {
        "code": "ACSR-50/8",
        "name": "Dây nhôm lõi thép trần ACSR-50/8",
        "price_m": 38_500,
        "mass_kg_m": 0.195,
        "insulated": False,
    },
    "ACSR-70": {
        "code": "ACSR-70/11",
        "name": "Dây nhôm lõi thép trần ACSR-70/11",
        "price_m": 52_000,
        "mass_kg_m": 0.275,
        "insulated": False,
    },
}

# Hệ thống xà thép hình mạ kẽm nhúng nóng (số liệu trích chính xác từ bản vẽ trong folder)
CROSSARM_CATALOG: Dict[str, Dict[str, Any]] = {
    "XSD-CSV-LT(1.0)": {
        "name": "Xà sứ đỡ - chống sét van trên cột ly tâm đơn",
        "code": "XSĐ-CSV-LT(1.0)", "profile": "2×L70x70x7 (L=1660mm)",
        "mass_raw_kg": 29.88, "mass_galv_kg": 31.08, "length_mm": 1660,
    },
    "XCC-LT(2.0)": {
        "name": "Xà cầu chì TBA 3 pha trên cột ly tâm đơn",
        "code": "XCC-LT(2.0)", "profile": "L80x8 (L=1430mm) + tấm bắt CC",
        "mass_raw_kg": 28.67, "mass_galv_kg": 29.82, "length_mm": 1430,
    },
    "XD-MBA-LT(4.0)": {
        "name": "Xà đỡ máy biến áp 3 pha trên cột ly tâm đơn",
        "code": "XĐ-MBA-LT(4.0)", "profile": "2×U140x62x4.9 (L=1690mm) + thanh chống L80x8",
        "mass_raw_kg": 127.32, "mass_galv_kg": 132.41, "length_mm": 1690,
    },
    "TC-MBA": {
        "name": "Thanh chống máy biến áp (khung dàn thép)",
        "code": "TC-MBA", "profile": "2×U100x50x4.8 (H=4400mm) + giằng L50x5",
        "mass_raw_kg": 125.17, "mass_galv_kg": 130.18, "height_mm": 4400, "width_mm": 735,
        "concrete_b125_m3": 0.34, "lean_b35_m3": 0.055,
    },
    "TDMBA-LT": {
        "name": "Tăng đơ giữ máy biến áp cột ly tâm đơn",
        "code": "TĐMBA-LT", "profile": "L63x6 (L=700mm) + tấm ốp cột -6x60",
        "mass_raw_kg": 8.73, "mass_galv_kg": 9.08,
    },
    "DT-10T": {
        "name": "Xà đỡ thẳng cột BTLT (đỉnh cột đường dây 22kV)",
        "code": "ĐT-10T", "profile": "L70x7 (L=1530mm) + giá bắt sứ L50x5",
        "mass_raw_kg": 22.45, "mass_galv_kg": 23.35, "length_mm": 1530,
    },
    "NG": {
        "name": "Xà néo góc cột BTLT (hãm neo đường dây 22kV)",
        "code": "NG", "profile": "2×L80x8 (L=1800mm) + thanh giằng",
        "mass_raw_kg": 65.80, "mass_galv_kg": 68.43, "length_mm": 1800,
    },
    "XTG-2LTN": {
        "name": "Xà néo tam giác đôi cột BTLT",
        "code": "XTG-2LTN", "profile": "3×L80x8 (L=1700mm) + giằng L80x8",
        "mass_raw_kg": 126.56, "mass_galv_kg": 131.62, "length_mm": 1700,
    },
    "CDGC": {
        "name": "Cổ dê ghép cột BTLT hình II",
        "code": "CDGC", "profile": "Thép dẹt 80x5 + 2 bu lông M18x100",
        "mass_raw_kg": 5.05, "mass_galv_kg": 5.25,
    },
    "X-GIAN-2COT": {
        "name": "Hệ dầm đỡ MBA + sàn thao tác trạm giàn 2 cột",
        "code": "XĐ-GIAN-2C", "profile": "2×U160 + dầm sàn I120 + lan can D34",
        "mass_raw_kg": 345.0, "mass_galv_kg": 358.8, "length_mm": 3200,
    },
    # Cấu kiện trạm treo trên cột đôi ngang BTLT 16m (trích chính xác từ tập bản vẽ chuẩn 2026)
    "XDMBA-2": {
        "name": "Xà đỡ MBA cột đôi ngang (kèm thanh chống U160x68x5 dài 4m)",
        "code": "XĐMBA-2", "profile": "2×U160x68x5 (2350mm) + chống đứng U160 (4000mm)",
        "mass_raw_kg": 185.91, "mass_galv_kg": 193.35, "length_mm": 2350,
        "concrete_b125_m3": 0.36, "lean_b35_m3": 0.05,
    },
    "XD-FCO-16m": {
        "name": "Xà cầu chì tự rơi FCO cột đôi 16m",
        "code": "XD-FCO-16m", "profile": "2×L70x70x7 (1850mm) + 3 thanh bắt FCO",
        "mass_raw_kg": 44.11, "mass_galv_kg": 45.87, "length_mm": 1850,
    },
    "XD_STG_MBA_16": {
        "name": "Xà đỡ sứ trung gian MBA cột 16m",
        "code": "XD_STG_MBA_16", "profile": "2×L70x70x7 (1700mm) + thanh chống L50x5",
        "mass_raw_kg": 41.67, "mass_galv_kg": 43.34, "length_mm": 1700,
    },
    "XD_STG_FCO_16": {
        "name": "Xà đỡ sứ trung gian tầng trên cột 16m",
        "code": "XD_STG_FCO_16", "profile": "L70x70x7 (1850mm) + 3 tấm ốp sứ",
        "mass_raw_kg": 17.76, "mass_galv_kg": 18.47, "length_mm": 1850,
    },
    "CMBA_16": {
        "name": "Cụm treo giữ chống lật MBA cột đôi 16m",
        "code": "CMBA_16", "profile": "Cổ dê -8x80 + tăng đơ M16 + thanh giữ",
        "mass_raw_kg": 23.32, "mass_galv_kg": 24.25,
    },
    "XTD-16": {
        "name": "Xà đỡ tủ điện hạ thế cột đôi 16m",
        "code": "XTD-16", "profile": "2×L70x70x7 (800mm) + 2×L70x70x7 (480mm)",
        "mass_raw_kg": 22.62, "mass_galv_kg": 23.52,
    },
    "TD-CSV": {
        "name": "Thanh đỡ chống sét van gắn trên nắp MBA",
        "code": "TĐ-CSV", "profile": "3×L50x50x5 (350mm) + bu lông M16",
        "mass_raw_kg": 4.06, "mass_galv_kg": 4.22,
    },
    "XA-NEO-NR": {
        "name": "Xà thép mạ kẽm néo nhánh rẽ tại trụ điện gần nhất",
        "code": "XNNR-24/35", "profile": "2×L70x70x7 (L=1660mm) + thanh chống + 2 cổ dê",
        "mass_raw_kg": 43.85, "mass_galv_kg": 45.60, "length_mm": 1660,
    },
}

# Quy cách móng cột chuẩn theo sheet ddat dự toán Kon Plong & Bản vẽ bổ sung 9/2026 (DZTA-36/36A/46C/46D)
# Ghi chú chuẩn: BT móng M150 đá 20x40 (AF.11216), BT chèn M200 đá 10x20 (AF.11213), BT lót M100 đá 40x60 (AF.11111),
# cốt thép φ<10 CB240-T & φ≥10 CB300-V (AF.61110), ván khuôn gỗ (AF.81122), đắp đất K=0,85 (AB.65110).
FOUNDATION_CATALOG: Dict[str, Dict[str, Any]] = {
    "MT-0": {
        "code": "MT-0", "name": "Móng cột đơn BTLT MT-0 (hạ áp 8,5m / 10m)",
        "is_double": False, "category": "single",
        "length_mm": 1600, "width_mm": 1200, "depth_mm": 1600,
        "h_by_pole": {8.5: 1600, 10.0: 1700},
        "bt_lot_m3": 0.096, "bt_mong_m3": 0.332, "bt_chen_m3": 0.061,
        "rebar_kg": 8.08, "formwork_m2": 4.28,
        "excavation_m3": 3.072,
        "supported_poles": [8.5, 10.0],
        "source": "Sheet ddat Kon Plong (1,6×1,2×1,6m; cột 10m h=1,7m)",
    },
    "MT-1": {
        "code": "MT-1", "name": "Móng cột đơn BTLT MT-1 (cột 8,5 / 10 / 12 / 14m)",
        "is_double": False, "category": "single",
        "length_mm": 1900, "width_mm": 1400, "depth_mm": 1600,
        "h_by_pole": {8.5: 1600, 10.0: 1400, 12.0: 1600, 14.0: 1800},
        "bt_lot_m3": 0.150, "bt_mong_m3": 0.706, "bt_chen_m3": 0.067,
        "bt_chen_by_pole": {8.5: 0.080, 10.0: 0.080, 12.0: 0.067, 14.0: 0.067},
        "bt_chen_range": "0,067–0,080",
        "rebar_kg": 9.66, "formwork_m2": 5.48,
        "excavation_m3": 4.256,
        "supported_poles": [8.5, 10.0, 12.0, 14.0],
        "source": "Sheet ddat Kon Plong (1,9×1,4m; h=1,4/1,6/1,8m)",
    },
    "MT-2": {
        "code": "MT-2", "name": "Móng cột đơn BTLT MT-2 (cột 12 / 14 / 16m)",
        "is_double": False, "category": "single",
        "length_mm": 2200, "width_mm": 1600, "depth_mm": 1800,
        "h_by_pole": {12.0: 1600, 14.0: 1800, 16.0: 2000},
        "bt_lot_m3": 0.216, "bt_mong_m3": 1.098, "bt_chen_m3": 0.067,
        "bt_chen_by_pole": {12.0: 0.067, 14.0: 0.067, 16.0: 0.055},
        "bt_chen_range": "0,055–0,067",
        "rebar_kg": 10.39, "formwork_m2": 6.34,
        "excavation_m3": 6.336,
        "supported_poles": [12.0, 14.0, 16.0],
        "source": "Sheet ddat Kon Plong (2,2×1,6m; h=1,6/1,8/2,0m)",
    },
    "MT-3": {
        "code": "MT-3", "name": "Móng cột đơn BTLT MT-3 (cột 14 / 16 / 18 / 20m)",
        "is_double": False, "category": "single",
        "length_mm": 2200, "width_mm": 1800, "depth_mm": 2000,
        "h_by_pole": {14.0: 1800, 16.0: 2000, 18.0: 2200, 20.0: 2400},
        "bt_lot_m3": 0.250, "bt_mong_m3": 1.346, "bt_chen_m3": 0.055,
        "bt_chen_by_pole": {14.0: 0.055, 16.0: 0.055, 18.0: 0.014, 20.0: 0.014},
        "bt_chen_range": "0,014–0,055",
        "rebar_kg": 10.39, "formwork_m2": 6.78,
        "excavation_m3": 7.920,
        "supported_poles": [14.0, 16.0, 18.0, 20.0],
        "source": "Sheet ddat Kon Plong (2,2×1,8m; h=1,8/2,0/2,2/2,4m)",
    },
    "MT-4": {
        "code": "MT-4", "name": "Móng cột đơn BTLT MT-4 (tăng cường)",
        "is_double": False, "category": "single",
        "length_mm": 2400, "width_mm": 1800, "depth_mm": 2300,
        "bt_lot_m3": 0.280, "bt_mong_m3": 1.586, "bt_chen_m3": 0.080,
        "rebar_kg": 10.39, "formwork_m2": 7.22,
        "excavation_m3": 9.936,
        "supported_poles": [14.0, 16.0, 18.0, 20.0],
        "source": "Sheet ddat Kon Plong (2,4×1,8×2,3m)",
    },
    "MT-5": {
        "code": "MT-5", "name": "Móng cột đơn BTLT MT-5 (chịu tải lớn)",
        "is_double": False, "category": "single",
        "length_mm": 2600, "width_mm": 2000, "depth_mm": 2500,
        "bt_lot_m3": 0.352, "bt_mong_m3": 2.077, "bt_chen_m3": 0.080,
        "rebar_kg": 11.46, "formwork_m2": 8.40,
        "excavation_m3": 13.000,
        "supported_poles": [16.0, 18.0, 20.0],
        "source": "Sheet ddat Kon Plong (2,6×2,0×2,5m)",
    },
    "MTD-1": {
        "code": "MTĐ-1", "name": "Móng cột đôi BTLT MTĐ-1 / MTĐ-1a (DZTA-36: cột đôi 12 / 14m)",
        "is_double": True, "category": "double",
        "length_mm": 2100, "width_mm": 1800, "depth_mm": 1600,
        "body_l_mm": 1700, "body_w_mm": 1400,
        "h_by_pole": {12.0: 1600, 14.0: 1800},
        "bt_lot_m3": 0.304, "bt_mong_m3": 1.436, "bt_chen_m3": 0.150,
        "bt_chen_by_pole": {12.0: 0.150, 14.0: 0.130},
        "bt_chen_range": "0,13–0,15",
        "rebar_kg": 15.31, "formwork_m2": 8.08,
        "excavation_m3": 6.048,
        "supported_poles": [12.0, 14.0],
        "sample_sheet_id": "DZTA-36",
        "source": "Sheet ddat Kon Plong & Bản vẽ bổ sung 9/2026 DZTA-36 (MTĐ-1a)",
    },
    "MTD-2": {
        "code": "MTĐ-2", "name": "Móng cột đôi BTLT MTĐ-2 / MTĐ-2a (DZTA-36A: cột đôi 12 / 14m)",
        "is_double": True, "category": "double",
        "length_mm": 2500, "width_mm": 2200, "depth_mm": 1800,
        "body_l_mm": 1900, "body_w_mm": 1600,
        "h_by_pole": {12.0: 1600, 14.0: 1800},
        "bt_lot_m3": 0.378, "bt_mong_m3": 1.700, "bt_chen_m3": 0.120,
        "bt_chen_by_pole": {12.0: 0.150, 14.0: 0.120},
        "bt_chen_range": "0,12–0,15",
        "rebar_kg": 15.31, "formwork_m2": 10.60,
        "excavation_m3": 9.900,
        "supported_poles": [12.0, 14.0],
        "sample_sheet_id": "DZTA-36A",
        "source": "Sheet ddat Kon Plong & Bản vẽ bổ sung 9/2026 DZTA-36A (MTĐ-2a)",
    },
    "MTD-3A": {
        "code": "MTĐ-3A", "name": "Móng cột đôi BTLT MTĐ-3A (cột đôi chịu tải lớn)",
        "is_double": True, "category": "double",
        "length_mm": 2700, "width_mm": 2400, "depth_mm": 2300,
        "bt_lot_m3": 0.418, "bt_mong_m3": 2.190, "bt_chen_m3": 0.350,
        "rebar_kg": 58.38, "formwork_m2": 10.60,
        "excavation_m3": 14.904,
        "supported_poles": [14.0, 16.0, 18.0, 20.0],
        "source": "Sheet ddat Kon Plong (2,7×2,4×2,3m)",
    },
    "MTDB-2A": {
        "code": "MTĐB-2a", "name": "Móng cột BTLT ghép đôi MTĐB-2a (DZTA-46C: cột 16 / 18 / 20m)",
        "is_double": True, "category": "double",
        "length_mm": 2400, "width_mm": 2000, "depth_mm": 2000,
        "body_l_mm": 2200, "body_w_mm": 1800,
        "h_by_pole": {16.0: 2000, 18.0: 2200, 20.0: 2400},
        "bt_lot_m3": 0.480, "bt_mong_m3": 2.360, "bt_chen_m3": 0.180,
        "bt_chen_by_pole": {16.0: 0.180, 18.0: 0.150, 20.0: 0.120},
        "rebar_kg": 16.625, "formwork_m2": 0.0,
        "excavation_m3": 9.600,
        "supported_poles": [16.0, 18.0, 20.0],
        "sample_sheet_id": "DZTA-46C",
        "missing_ddat_note": "BT móng/lót/chèn & cốt thép trích đúng bản vẽ DZTA-46C (9/2026); kích thước hố đào ddat & diện tích ván khuôn m² chưa có trong bản chắt lọc (tạm lấy theo đáy lót 2,4×2,0m và để ván khuôn = 0 m²).",
        "source": "Bản vẽ bổ sung 9/2026 DZTA-46C (thân 2,2×1,8m, lót 2,4×2,0m)",
    },
    "MTDB-3A": {
        "code": "MTĐB-3a", "name": "Móng cột BTLT ghép đôi/trạm MTĐB-3a (DZTA-46D: cột 16 / 18 / 20m)",
        "is_double": True, "category": "double",
        "length_mm": 2600, "width_mm": 2200, "depth_mm": 2000,
        "body_l_mm": 2400, "body_w_mm": 2000,
        "h_by_pole": {16.0: 2000, 18.0: 2200, 20.0: 2400},
        "bt_lot_m3": 0.570, "bt_mong_m3": 2.690, "bt_chen_m3": 0.180,
        "bt_chen_by_pole": {16.0: 0.180, 18.0: 0.150, 20.0: 0.120},
        "rebar_kg": 16.625, "formwork_m2": 0.0,
        "excavation_m3": 11.440,
        "supported_poles": [16.0, 18.0, 20.0],
        "sample_sheet_id": "DZTA-46D",
        "missing_ddat_note": "BT móng/lót/chèn & cốt thép trích đúng bản vẽ DZTA-46D (9/2026); kích thước hố đào ddat & diện tích ván khuôn m² chưa có trong bản chắt lọc (tạm lấy theo đáy lót 2,6×2,2m và để ván khuôn = 0 m²).",
        "source": "Bản vẽ bổ sung 9/2026 DZTA-46D (thân 2,4×2,0m, lót 2,6×2,2m)",
    },
    "MONG-COT-SAT": {
        "code": "M-CS", "name": "Móng cột sắt BTCT có bu lông neo 8×M24 (M-CS)",
        "is_double": False, "category": "steel",
        "length_mm": 1800, "width_mm": 1800, "depth_mm": 1900,
        "bt_lot_m3": 0.40, "bt_mong_m3": 2.35, "bt_chen_m3": 0.0, "rebar_kg": 165.0,
        "formwork_m2": 0.0,
        "excavation_m3": 9.6,
        "bolt_spec": "8×Bulông neo M24×900 cấp bền 5.6 + bản mã chân cột",
        "bolt_qty": 8,
        "source": "Quy cách trạm treo trụ sắt TBA-127",
    },
    "MONG-TC": get_tc_foundation_spec(),
    "BE-TRAM-KIOSK": {
        "code": "BT-KIOSK", "name": "Bệ móng bê tông cốt thép trạm bệt / Kiosk + hố thu dầu",
        "is_double": False, "category": "kiosk",
        "length_mm": 4200, "width_mm": 2800, "depth_mm": 1200,
        "bt_lot_m3": 1.18, "bt_mong_m3": 6.80, "bt_chen_m3": 0.0, "rebar_kg": 385.0,
        "formwork_m2": 0.0,
        "excavation_m3": 16.5,
        "source": "Quy cách trạm Kiosk hợp bộ",
    },
}

# Ánh xạ tương thích ngược mã móng cũ (lưu nháp từ phiên bản <= v2.8.2)
FOUNDATION_LEGACY_ALIASES: Dict[str, str] = {
    "MTD-5": "MTDB-3A",
    "MTĐ-1": "MTD-1",
    "MTĐ-1a": "MTD-1",
    "MTĐ-2": "MTD-2",
    "MTĐ-2a": "MTD-2",
    "MTĐ-3A": "MTD-3A",
    "MTĐB-2a": "MTDB-2A",
    "MTĐB-3": "MTDB-3A",
    "MTĐB-3a": "MTDB-3A",
}


def recommend_foundation_type(station_type: str, pole_length_m: float) -> str:
    """
    Đề xuất tự động chủng loại móng theo chiều cao và kiểu cột/trạm
    căn cứ thực tế hồ sơ Kon Plong & Bản vẽ bổ sung 9/2026:
      - Trạm bệt / Kiosk: BE-TRAM-KIOSK
      - Trạm trụ sắt: MONG-COT-SAT
      - Cột BTLT ghép đôi (treo_cot_doi_ngang_16m, treo_cot_doi_doc):
          ≤12m -> MTD-1 (MTĐ-1a / DZTA-36), 14m -> MTD-2 (MTĐ-2a / DZTA-36A), ≥16m -> MTDB-3A (MTĐB-3a / DZTA-46D)
      - Cột BTLT đơn hoặc 2 cột đứng rời (treo_1cot, treo_2cot_hinh2, gian_2cot):
          ≤10,5m -> MT-0, 12m -> MT-1, 14m -> MT-2, ≥16m (16/18/20m) -> MT-3
    """
    h = float(pole_length_m or 12.0)
    if station_type == "bet_kiosk":
        return "BE-TRAM-KIOSK"
    if station_type == "treo_cot_sat":
        return "MONG-COT-SAT"
    if station_type in ("treo_cot_doi_ngang_16m", "treo_cot_doi_doc"):
        if h <= 12.5:
            return "MTD-1"
        if h <= 14.5:
            return "MTD-2"
        return "MTDB-3A"
    # Cột đơn hoặc trạm 2 cột tách rời (hình II 2,6m / giàn 2,8m) -> mỗi cột 1 móng đơn chuẩn
    if h <= 10.5:
        return "MT-0"
    if h <= 12.5:
        return "MT-1"
    if h <= 14.5:
        return "MT-2"
    return "MT-3"


def resolve_foundation_spec(fnd_key: str, pole_length_m: float, fnd_method: str = "CG") -> Dict[str, Any]:
    """
    Trả về thông số đầy đủ của chủng loại móng theo chiều cao cột thực tế
    (cập nhật chính xác chiều sâu h, thể tích đào a×b×h, BT chèn theo h cột và phương pháp CG/TC).
    """
    key = FOUNDATION_LEGACY_ALIASES.get(str(fnd_key or "").strip(), str(fnd_key or "MT-1").strip())
    base = FOUNDATION_CATALOG.get(key) or FOUNDATION_CATALOG["MT-1"]
    spec = dict(base)
    spec["key"] = key
    h_pole = float(pole_length_m or 12.0)

    # Chọn chiều sâu h chính xác theo bảng ddat (nếu có h_by_pole)
    h_map = spec.get("h_by_pole") or {}
    if h_map:
        nearest_p = min(h_map.keys(), key=lambda p: abs(float(p) - h_pole))
        spec["depth_mm"] = int(h_map[nearest_p])
        spec["depth_pole_matched_m"] = float(nearest_p)

    # Chọn BT chèn M200 theo chiều cao cột (nếu có bt_chen_by_pole)
    chen_map = spec.get("bt_chen_by_pole") or {}
    if chen_map:
        nearest_p = min(chen_map.keys(), key=lambda p: abs(float(p) - h_pole))
        spec["bt_chen_m3"] = float(chen_map[nearest_p])

    # Thể tích đào hố móng = a × b × h (chỉ tính lại cho các móng BTLT có a, b, h)
    if spec.get("category") in ("single", "double"):
        spec["excavation_m3"] = excel_round(
            (spec["length_mm"] / 1000.0) * (spec["width_mm"] / 1000.0) * (spec["depth_mm"] / 1000.0),
            3,
        )

    method_u = "TC" if str(fnd_method or "CG").upper() == "TC" else "CG"
    spec["method"] = method_u
    spec["method_label"] = "Thi công thủ công (TC — khác mã đào đất)" if method_u == "TC" else "Thi công cơ giới (CG — máy đào AB.25102)"
    spec["display_code"] = f"{spec['code']}-TC" if (method_u == "TC" and spec.get("category") in ("single", "double")) else spec["code"]
    return spec


# ==============================================================================
# THÔNG SỐ VẬN CHUYỂN MẶC ĐỊNH & HÀM TRA MÃ HIỆU THEO CỰ LY (Bản chắt lọc mục 1)
# ==============================================================================
TRANSPORT_DEFAULTS: Dict[str, Any] = {
    "haul_distance_km": 60.0,           # Mặc định 60 km (sheet VC-BD Kon Plong)
    "haul_distance_tb_km": 60.0,        # Mặc định 60 km phần thiết bị
    "vc_origin": "Kho VTTB / Bãi cung ứng",
    "vc_destination": "",               # Rỗng -> tự lấy theo địa điểm công trình
    "vc_road_type": "3",                # Loại đường tham chiếu (1..6)
    "vc_road_coeff": 1.0,               # Hệ số loại đường / cự ly (chỉnh được)
    "vc_underload_coeff": 1.0,          # Hệ số non tải (chỉnh được)
    # Đơn giá mặc định hiện hành của app (chỉnh được trực tiếp trên UI & ô vàng Excel)
    "vc_pole_rate_km": 3_800,
    "vc_pole_load_rate": 185_000,
    "vc_wire_rate_km": 2_800,
    "vc_wire_load_rate": 150_000,
    "vc_conc_density": 2.35,            # Quy đổi tấn/m³ VL bê tông (hiện hành app)
    "vc_conc_rate_km": 2_350,
    "vc_conc_load_rate": 110_000,
    "vc_mba_rate_km": 12_500,
    "vc_mba_load_rate": 850_000,
    "vc_tb_aux_rate_km": 8_500,
    "vc_tb_aux_load_rate": 480_000,
    # Sheet VCtmk — Giá cấu kiện thép mạ kẽm đến chân hiện trường:
    # Định mức vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT (ngày 22/12/2022, hiệu lực 10/02/2023);
    # Đơn giá tiền (đ/T·km & bốc dỡ đ/tấn) nhập/chỉnh theo địa phương/thực tế.
    # Giá đến HTXL = phí bốc dỡ + cự ly × đơn giá vận chuyển × hệ số
    "vctmk_distance_km": 60.0,
    "vctmk_road_type": "3",
    "vctmk_rate_km": 2_650,
    "vctmk_coeff": 1.0,
    "vctmk_load_fee": 145_000,
    # Sheet VCTC — Vận chuyển thủ công (mốc ≤100 / ≤300 / ≤500 / >500 m)
    # Các đơn giá NC bốc dỡ, NC VCTC đ/km và % hao hụt chưa có số trong bản chắt lọc -> mặc định 0 (nhập tay)
    "vctc_distance_m": 0.0,
    "vctc_load_rate": 0,
    "vctc_haul_rate_km": 0,
    "vctc_loss_pct": 0.0,
    # Vận chuyển đất đào thừa (AB.41433 ≤1000m + AB.42133 tiếp ≤5km, KL = đào − đắp)
    "vc_soil_distance_km": 1.0,
    "vc_soil_rate_1km": 0,
    "vc_soil_rate_extra_km": 0,
    # Di chuyển Hotline (sheet VC hotline — định mức diesel chính xác: xe gàu 0,22 / xe chở người 0,155)
    "hotline_distance_km": 60.0,
    "hotline_trips": 2,
    "hotline_bucket_diesel_l_km": 0.22,
    "hotline_crew_diesel_l_km": 0.155,
    "hotline_diesel_price": 0,
    "hotline_toll_fee": 0,
}

VCTC_ITEM_GROUPS: List[Dict[str, str]] = [
    {"id": "vctc_cat_dat", "name": "Cát, đất, nước (VCTC)", "unit": "Tấn", "source": "Vật liệu bê tông (nếu tách riêng — chỉnh tay)"},
    {"id": "vctc_da_soi", "name": "Đá, sỏi (VCTC)", "unit": "Tấn", "source": "Vật liệu bê tông (nếu tách riêng — chỉnh tay)"},
    {"id": "vctc_xi_mang", "name": "Xi măng bao (VCTC)", "unit": "Tấn", "source": "Vật liệu bê tông (nếu tách riêng — chỉnh tay)"},
    {"id": "vctc_cop_pha", "name": "Cốp pha / ván khuôn (VCTC)", "unit": "Tấn", "source": "Quy đổi theo diện tích ván khuôn móng (nhập tay nếu dùng)"},
    {"id": "vctc_cot_thep", "name": "Cốt thép móng (VCTC)", "unit": "Tấn", "source": "Liên kết bảng kê cốt thép móng"},
    {"id": "vctc_bulong_td", "name": "Bu lông, cọc & dây tiếp địa (VCTC)", "unit": "Tấn", "source": "Liên kết khối lượng thép hệ tiếp địa"},
    {"id": "vctc_bt_duc_san", "name": "Cấu kiện bê tông đúc sẵn (VCTC)", "unit": "Tấn", "source": "Nhập tay nếu có cấu kiện BT đúc sẵn"},
    {"id": "vctc_cot_bt", "name": "Cột bê tông ly tâm BTLT (VCTC)", "unit": "Tấn", "source": "Liên kết khối lượng cột dựng mới"},
    {"id": "vctc_day_cap", "name": "Dây dẫn & cáp lực (VCTC)", "unit": "Tấn", "source": "Liên kết khối lượng dây/cáp bảng kê"},
    {"id": "vctc_phu_kien", "name": "Phụ kiện đấu nối & đầu cốt (VCTC)", "unit": "Tấn", "source": "Liên kết phụ kiện điện"},
    {"id": "vctc_cach_dien", "name": "Cách điện sứ đứng / chuỗi néo (VCTC)", "unit": "Tấn", "source": "Liên kết khối lượng cách điện"},
    {"id": "vctc_sat_thep_go", "name": "Sắt thép kết cấu xà / gỗ ván — phương tiện thô sơ (VCTC)", "unit": "Tấn", "source": "Liên kết khối lượng xà thép mạ kẽm"},
]


def _parse_nonneg_number(raw: Any) -> Optional[float]:
    if raw is None or isinstance(raw, bool):
        return None
    if isinstance(raw, (int, float)):
        val = float(raw)
        return val if (math.isfinite(val) and val >= 0.0) else None
    s = str(raw).strip().replace(" ", "")
    if not s:
        return None
    if "," in s and "." not in s:
        s = s.replace(",", ".")
    elif "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    try:
        val = float(s)
        return val if (math.isfinite(val) and val >= 0.0) else None
    except (TypeError, ValueError):
        return None


def migrate_legacy_transport_params(params: Dict[str, Any]) -> Dict[str, Any]:
    """Tương thích ngược file nháp/payload cũ: ánh xạ vctmk_rate_4970 -> vctmk_rate_km (ưu tiên khóa mới; luôn xóa khóa cũ)."""
    out = dict(params or {})
    legacy_raw = out.pop("vctmk_rate_4970", None)
    cur_val = _parse_nonneg_number(out.get("vctmk_rate_km"))
    if cur_val is not None:
        out["vctmk_rate_km"] = cur_val
    else:
        leg_val = _parse_nonneg_number(legacy_raw)
        if leg_val is not None:
            out["vctmk_rate_km"] = leg_val
        else:
            out.pop("vctmk_rate_km", None)
    return out


def resolve_vc_bd_code(kind: str, km: float) -> Dict[str, str]:
    """
    Tra mã hiệu vận chuyển cơ giới & bốc dỡ theo mốc cự ly:
      - Cự ly: ≤1, ≤5, ≤10, ≤15, ≤20, >20 km
      - Mã cước ô tô đường dài AM.33011..16, AM.23111..16, AM.23211..16: đối chiếu
        Thông tư 36/2022/TT-BCT (chuyên ngành điện) + Thông tư 38/2026/TT-BXD (thay thế định mức XD cũ từ 01/07/2026) & bảng cước vận tải địa phương / sheet VC-BD.
      - Mã bốc dỡ thủ công nhóm D1.3000 (Phần I, Chương I — Thông tư 36/2022/TT-BCT, hiệu lực 10/02/2023):
          * Cấu kiện thép các loại (VCtmk / xà / cốt thép): D1.3021 (bốc lên) / D1.3022 (xếp xuống)
          * Phụ kiện các loại: D1.3031 (bốc lên) / D1.3032 (xếp xuống)
          * Dây dẫn điện các loại: D1.3041 (bốc lên) / D1.3042 (xếp xuống)
          * Cách điện (sứ) các loại: D1.3051 (bốc lên) / D1.3052 (xếp xuống)
          * Cấu kiện bê tông đúc sẵn (cột BTLT): D1.3061 (bốc lên) / D1.3062 (xếp xuống)
    """
    d = max(0.0, float(km or 0.0))
    if d <= 1.0:
        idx, bracket = 1, "≤1 km"
    elif d <= 5.0:
        idx, bracket = 2, "≤5 km"
    elif d <= 10.0:
        idx, bracket = 3, "≤10 km"
    elif d <= 15.0:
        idx, bracket = 4, "≤15 km"
    elif d <= 20.0:
        idx, bracket = 5, "≤20 km"
    else:
        idx, bracket = 6, ">20 km"

    if kind == "pole":
        return {"haul_code": f"AM.3301{idx}", "load_code": "D1.3061/62", "bracket": bracket}
    if kind == "wire":
        return {"haul_code": f"AM.2321{idx}", "load_code": "D1.3041/42", "bracket": bracket}
    if kind == "insulator":
        return {"haul_code": f"AM.2321{idx}", "load_code": "D1.3051/52", "bracket": bracket}
    if kind == "accessory":
        return {"haul_code": f"AM.2311{idx}", "load_code": "D1.3031/32", "bracket": bracket}
    return {"haul_code": f"AM.2311{idx}", "load_code": "D1.3021/22", "bracket": bracket}


def resolve_vctc_bracket(dist_m: float) -> Dict[str, str]:
    """Tra mốc cự ly vận chuyển thủ công (sheet VCTC): ≤100 / ≤300 / ≤500 / >500 m."""
    m = max(0.0, float(dist_m or 0.0))
    if m <= 0:
        return {"code": "VCTC-0", "bracket": "0 m (không phát sinh)", "active": False}
    if m <= 100:
        return {"code": "VCTC-100", "bracket": "≤100 m", "active": True}
    if m <= 300:
        return {"code": "VCTC-300", "bracket": "≤300 m", "active": True}
    if m <= 500:
        return {"code": "VCTC-500", "bracket": "≤500 m", "active": True}
    return {"code": "VCTC-500+", "bracket": ">500 m", "active": True}

# Quy cách hệ tiếp địa: ưu tiên chuẩn bộ 51 bản vẽ mẫu 2026 (TBA-120..122A) + giữ tương thích mã cũ
GROUNDING_CATALOG: Dict[str, Dict[str, Any]] = {
    "SHARED": {
        "code": "Dùng chung", "name": "Dùng chung lưới tiếp địa TBA hiện hữu (chỉ lắp dây tiếp địa trên cột)",
        "rod_count": 0, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 0.0, "excavation_m3": 0.0, "util_factor": 1.0,
    },
    **get_sample_grounding_catalog(),
    "LR-6": {
        "code": "LR-6", "name": "Hệ thống tiếp địa 6 cọc L63x6 dài 2,5m (LR-6 — mã cũ)",
        "rod_count": 6, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 25.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 111.48, "excavation_m3": 8.80, "util_factor": 0.72,
    },
    "LR-8": {
        "code": "LR-8", "name": "Hệ thống tiếp địa 8 cọc L63x6 dài 2,5m (LR-8 — mã cũ)",
        "rod_count": 8, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 35.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.888, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 150.06, "excavation_m3": 11.35, "util_factor": 0.67,
    },
    "LR-10": {
        "code": "LR-10", "name": "Hệ thống tiếp địa 10 cọc L63x6 dài 2,5m (LR-10 — mã cũ)",
        "rod_count": 10, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 45.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 188.77, "excavation_m3": 14.87, "util_factor": 0.63,
    },
    "LR-12": {
        "code": "LR-12", "name": "Hệ thống tiếp địa 12 cọc L63x6 dài 2,5m (LR-12 — mã cũ)",
        "rod_count": 12, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 55.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 227.41, "excavation_m3": 23.23, "util_factor": 0.59,
    },
    "RL-4C": {
        "code": "RL-4C", "name": "Hệ thống tiếp địa lặp lại 4 cọc L63x6 dài 2,0m (RL-4C — mã cũ)",
        "rod_count": 4, "rod_len_m": 2.0, "rod_spacing_m": 4.0, "wire_len_m": 15.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.0,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.888, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 59.08, "excavation_m3": 5.20, "util_factor": 0.78,
    },
    "RL-40": {
        "code": "RL-40", "name": "Hệ thống tiếp địa vùng núi đá 40 cọc L63x6×2m (RL-40 — mã cũ)",
        "rod_count": 40, "rod_len_m": 2.0, "rod_spacing_m": 3.0, "wire_len_m": 134.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.0,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.888, "wire_galv_factor": 1.0,
        "aux_desc": "Bản mã nối góc 2 hàng cọc, kẹp cực & bu-lông M12", "aux_steel_kg": 9.73,
        "steel_kg": 586.32, "excavation_m3": 42.88, "util_factor": 0.58,
    },
}

# Đơn giá vật tư thiết bị chuẩn EVNCPC (trích trực tiếp từ sheet Gia VTTB & Don gia ton kho 2024)
UNIT_PRICES_VND: Dict[str, float] = {
    "steel_galv_kg": 30_700,
    "concrete_m150_m3": 1_350_000,
    "concrete_m100_m3": 1_050_000,
    "rebar_kg": 22_500,
    "fco_24kv": 962_100,
    "fco_35kv": 1_480_000,
    "la_18kv": 816_500,
    "la_30kv": 1_290_000,
    "fuse_link": 24_700,
    "pin_insulator_24kv": 249_600,
    "pin_insulator_35kv": 420_000,
    "tension_insulator_24kv": 685_000,
    "tension_insulator_35kv": 980_000,
    "xlpe_24kv_m35_m": 102_091,
    "xlpe_35kv_m50_m": 165_000,
    # Cáp đồng đơn lõi bọc XLPE/PVC 0,6kV (CXV 1 lõi — đơn giá thực tế EVNCPC 1-Du-Toan-Tu-Thon-2026)
    "cxv_35_m": 89_000,
    "cxv_50_m": 121_000,
    "cxv_70_m": 167_500,
    "cxv_95_m": 227_100,
    "cxv_120_m": 287_700,
    "cxv_150_m": 393_000,
    "cxv_185_m": 465_000,
    "cxv_240_m": 575_000,
    "cxv_300_m": 720_000,
    "tap_clamp_cdrb50": 400_000,
    "tap_clamp_kdrb35": 260_000,
    "tooth_clamp_kr": 280_000,
    "lug_240": 108_008,
    "lug_120": 45_300,
    "lug_35": 12_754,
    "cap_la": 55_000,
    "cap_fco_top": 82_300,
    "cap_fco_bot": 64_700,
    "cap_hv_bushing": 39_800,
    "cap_lv_bushing": 27_000,
    "conduit_105_m": 30_200,
    "conduit_strap": 8_000,
    "ct_tba_set": 6_500_700,
    "sign_tba": 150_000,
    "sign_danger": 85_000,
    "cabinet_composite": 4_246_900,
    "cabinet_steel_large": 12_500_000,
    "mccb_250": 850_000,
    "mccb_400": 950_000,
    "mccb_630": 1_033_880,
    "mccb_1000": 6_800_000,
    "acb_1600": 24_500_000,
    "ti_ct": 420_000,
    "meter_3ph": 2_850_000,
    "busbar_cu_m": 70_756,
    "kiosk_enclosure": 68_000_000,
    "rmu_24kv": 95_000_000,
    "fence_m": 1_450_000,
}

# ==============================================================================
# ĐƠN GIÁ NHÂN CÔNG, CA MÁY & ĐỊNH MỨC LẮP ĐẶT — NẠP TỪ `engine/norms/*.json`
# (Nguồn chân lý duy nhất: sửa/thêm Thông tư mới chỉ cần cập nhật file JSON!)
# ==============================================================================
LABOR_RATES_TT37: Dict[str, Dict[str, Any]] = _DEFAULT_NORM_PACK["labor_rates"]
MACHINE_RATES_VND: Dict[str, Dict[str, Any]] = _DEFAULT_NORM_PACK["machine_rates"]
INSTALL_NORMS_CATALOG: Dict[str, Dict[str, Any]] = _DEFAULT_NORM_PACK["install_norms"]

# Các cấu hình Trạm Biến Áp mẫu chuẩn EVN (sắp xếp theo cấp công suất 160 -> 400 -> 630 -> 1000 kVA)
PROJECT_PRESETS: Dict[str, Dict[str, Any]] = {
    "tram_treo_1cot_160": {
        "preset_id": "tram_treo_1cot_160",
        "preset_label": "Trạm treo 1 cột đơn BTLT 12m — 160kVA (Dân dụng / Xưởng nhỏ)",
        "project_name": "Xây dựng mới TBA 160kVA-22/0,4kV cấp điện phụ tải sản xuất & dân dụng",
        "substation_name": "TBA TREO 1 CỘT 01",
        "project_code": "TK-01",
        "investor": "Tổng công ty Điện lực Miền Trung",
        "consultant": "Công ty Điện lực / Tư vấn Thiết kế",
        "feeder_name": "472XT",
        "pole_number": "18/2",
        "hotline_phone": "19001909",
        "location": "Khu vực dự án",
        "station_type": "treo_1cot",
        "voltage_hv_kv": 22.0,
        "voltage_lv_kv": 0.4,
        "mba_kva": 160,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "BTLT-12",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "top_crossarm": "DT-10T",
        "foundation_auto": True,
        "foundation_type": "MT-1",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "TDG-3C",
        "soil_resistivity": 65.0,
        "elevation_mba_m": 4.0,
        "elevation_fco_m": 8.0,
        "elevation_la_m": 9.0,
        "elevation_cabinet_m": 1.5,
        "lv_cable_length_m": 8.0,
        "hv_cable_length_m": 18.0,
        "overload_factor": 1.4,
        "ksd": 0.85,
        "kdt": 0.85,
        "cos_phi": 0.9,
        "wind_pressure_dan": 125.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": True,
        "include_fence": False,
        "outgoing_feeders": 3,
        "loads": [
            {"name": "Máy tiện & phay CNC", "unit": "Máy", "qty": 3, "p_dm_kw": 22.0, "hours_main": "7-11, 13-17", "hours_trial": "7-10, 13-16"},
            {"name": "Máy hàn công nghiệp", "unit": "Máy", "qty": 4, "p_dm_kw": 12.0, "hours_main": "8-11, 14-17", "hours_trial": "8-10, 14-16"},
            {"name": "Hệ thống chiếu sáng & điều hòa", "unit": "Hệ thống", "qty": 1, "p_dm_kw": 20.0, "hours_main": "0-24", "hours_trial": "6-22"},
        ],
    },
    "tram_treo_2cot_400": {
        "preset_id": "tram_treo_2cot_400",
        "preset_label": "Trạm treo 2 cột BTLT 12m hình II — 400kVA (Xưởng công nghiệp)",
        "project_name": "Xây dựng mới TBA 400kVA-22/0,4kV cấp điện nhà xưởng sản xuất",
        "substation_name": "TBA TREO 2 CỘT 01",
        "project_code": "TK-02",
        "investor": "Tổng công ty Điện lực Miền Trung",
        "consultant": "Công ty Điện lực / Tư vấn Thiết kế",
        "feeder_name": "477XT",
        "pole_number": "24/1",
        "hotline_phone": "19001909",
        "location": "Khu công nghiệp",
        "station_type": "treo_2cot_hinh2",
        "voltage_hv_kv": 22.0,
        "voltage_lv_kv": 0.4,
        "mba_kva": 400,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "BTLT-12",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "top_crossarm": "DT-10T",
        "foundation_auto": True,
        "foundation_type": "MT-1",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "TDG-3C",
        "soil_resistivity": 70.0,
        "elevation_mba_m": 4.0,
        "elevation_fco_m": 8.7,
        "elevation_la_m": 10.2,
        "elevation_cabinet_m": 1.5,
        "lv_cable_length_m": 8.0,
        "hv_cable_length_m": 21.0,
        "overload_factor": 1.4,
        "ksd": 0.9,
        "kdt": 0.9,
        "cos_phi": 0.9,
        "wind_pressure_dan": 125.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": True,
        "include_fence": False,
        "outgoing_feeders": 4,
        "loads": [
            {"name": "Dây chuyền sản xuất chính", "unit": "Dây chuyền", "qty": 2, "p_dm_kw": 75.0, "hours_main": "6-9, 12-16", "hours_trial": "6-8, 12-14"},
            {"name": "Hệ thống máy nén khí", "unit": "Máy", "qty": 2, "p_dm_kw": 30.0, "hours_main": "6-11, 12-17", "hours_trial": "6-9, 12-16"},
            {"name": "Động cơ phụ trợ & băng tải", "unit": "Cụm", "qty": 2, "p_dm_kw": 35.0, "hours_main": "6-8, 12-15", "hours_trial": "6-8, 12-14"},
            {"name": "Chiếu sáng nhà xưởng", "unit": "Hệ thống", "qty": 1, "p_dm_kw": 20.0, "hours_main": "0-6, 18-24", "hours_trial": "0-6, 22-24"},
        ],
    },
    "tram_gian_2cot_630": {
        "preset_id": "tram_gian_2cot_630",
        "preset_label": "Trạm giàn 2 cột BTLT 14m — 630kVA (Công nghiệp có sàn thao tác)",
        "project_name": "Xây dựng mới TBA giàn 630kVA-22/0,4kV cấp điện nhà máy công nghiệp",
        "substation_name": "TBA TRẠM GIÀN 01",
        "project_code": "TK-03",
        "investor": "Tổng công ty Điện lực Miền Trung",
        "consultant": "Công ty Điện lực / Tư vấn Thiết kế",
        "feeder_name": "476XT",
        "pole_number": "34/1",
        "hotline_phone": "19001909",
        "location": "Khu công nghiệp",
        "station_type": "gian_2cot",
        "voltage_hv_kv": 22.0,
        "voltage_lv_kv": 0.4,
        "mba_kva": 630,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "BTLT-14",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "top_crossarm": "XTG-2LTN",
        "foundation_auto": True,
        "foundation_type": "MT-2",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "LR-8",
        "soil_resistivity": 75.0,
        "elevation_mba_m": 4.2,
        "elevation_fco_m": 9.9,
        "elevation_la_m": 8.4,
        "elevation_cabinet_m": 1.4,
        "lv_cable_length_m": 9.0,
        "hv_cable_length_m": 24.0,
        "overload_factor": 1.4,
        "ksd": 0.88,
        "kdt": 0.9,
        "cos_phi": 0.88,
        "wind_pressure_dan": 125.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": True,
        "include_fence": True,
        "outgoing_feeders": 4,
        "loads": [
            {"name": "Dây chuyền gia công tự động", "unit": "Dây chuyền", "qty": 2, "p_dm_kw": 110.0, "hours_main": "6-11, 13-17", "hours_trial": "6-9, 13-15"},
            {"name": "Hệ thống lò sấy & hút bụi", "unit": "Hệ thống", "qty": 2, "p_dm_kw": 95.0, "hours_main": "6-10, 12-16", "hours_trial": "6-8, 12-14"},
            {"name": "Máy ép thủy lực công nghiệp", "unit": "Máy", "qty": 3, "p_dm_kw": 45.0, "hours_main": "7-11, 13-17", "hours_trial": "7-9, 13-15"},
            {"name": "Phụ tải chiếu sáng & văn phòng", "unit": "Hệ thống", "qty": 1, "p_dm_kw": 35.0, "hours_main": "0-24", "hours_trial": "0-6, 18-24"},
        ],
    },
    "tram_bet_kiosk_1000": {
        "preset_id": "tram_bet_kiosk_1000",
        "preset_label": "Trạm bệt / Kiosk hợp bộ — 1000kVA (Nhà máy lớn có hàng rào)",
        "project_name": "Xây dựng mới TBA hợp bộ Kiosk 1000kVA-22/0,4kV cấp điện nhà máy lớn",
        "substation_name": "TBA KIOSK 01",
        "project_code": "TK-04",
        "investor": "Chủ đầu tư dự án",
        "consultant": "Đơn vị Tư vấn Thiết kế Điện",
        "feeder_name": "479XT",
        "pole_number": "K-01",
        "hotline_phone": "19001909",
        "location": "Khu công nghiệp",
        "station_type": "bet_kiosk",
        "voltage_hv_kv": 22.0,
        "voltage_lv_kv": 0.4,
        "mba_kva": 1000,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "BTLT-12",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "top_crossarm": "NG",
        "foundation_auto": True,
        "foundation_type": "BE-TRAM-KIOSK",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "LR-10",
        "soil_resistivity": 85.0,
        "elevation_mba_m": 0.55,
        "elevation_fco_m": 8.0,
        "elevation_la_m": 9.8,
        "elevation_cabinet_m": 0.55,
        "lv_cable_length_m": 6.0,
        "hv_cable_length_m": 25.0,
        "overload_factor": 1.3,
        "ksd": 0.9,
        "kdt": 0.9,
        "cos_phi": 0.9,
        "wind_pressure_dan": 155.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": False,
        "include_fence": True,
        "outgoing_feeders": 6,
        "loads": [
            {"name": "Dây chuyền sản xuất tự động", "unit": "Dây chuyền", "qty": 3, "p_dm_kw": 160.0, "hours_main": "6-14, 14-22", "hours_trial": "6-10, 14-17"},
            {"name": "Hệ thống Chiller làm lạnh nước", "unit": "Cụm", "qty": 2, "p_dm_kw": 110.0, "hours_main": "6-22", "hours_trial": "6-17"},
            {"name": "Máy nén khí trục vít", "unit": "Máy", "qty": 2, "p_dm_kw": 75.0, "hours_main": "6-22", "hours_trial": "6-16"},
            {"name": "Hệ thống phụ trợ & chiếu sáng", "unit": "Hệ thống", "qty": 1, "p_dm_kw": 60.0, "hours_main": "0-24", "hours_trial": "0-24"},
        ],
    },
    "tram_35kv_cotdoi_320": {
        "preset_id": "tram_35kv_cotdoi_320",
        "preset_label": "Trạm treo cột đôi ngang BTLT 16m — 320kVA (35(22)/0,4kV miền núi)",
        "project_name": "Xây dựng mới TBA 320kVA-35(22)/0,4kV trên cột đôi ngang BTLT 16m cấp điện cụm dân cư",
        "substation_name": "TBA CỘT ĐÔI 16M 01",
        "project_code": "TK-05",
        "investor": "Tổng công ty Điện lực Miền Trung",
        "consultant": "Công ty Điện lực / Tư vấn Thiết kế",
        "feeder_name": "477KPL",
        "pole_number": "37",
        "hotline_phone": "19001909",
        "location": "Khu vực miền núi (độ cao >1000m)",
        "station_type": "treo_cot_doi_ngang_16m",
        "voltage_hv_kv": 35.0,
        "dual_voltage": True,
        "voltage_lv_kv": 0.4,
        "mba_kva": 320,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "BTLT-16",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "top_crossarm": "NG",
        "la_mount": "mba_lid",
        "foundation_auto": True,
        "foundation_type": "MTDB-3A",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "TD-38",
        "soil_resistivity": 280.0,
        "elevation_mba_m": 4.0,
        "elevation_fco_m": 10.7,
        "elevation_la_m": 7.5,
        "elevation_cabinet_m": 1.5,
        "lv_cable_length_m": 9.0,
        "hv_cable_length_m": 28.0,
        "overload_factor": 1.4,
        "ksd": 0.85,
        "kdt": 0.85,
        "cos_phi": 0.9,
        "wind_pressure_dan": 125.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": False,
        "include_fence": False,
        "outgoing_feeders": 4,
        "loads": [
            {"name": "Phụ tải sinh hoạt hộ dân cư", "unit": "Hộ", "qty": 120, "p_dm_kw": 1.8, "hours_main": "5-8, 11-13, 17-22", "hours_trial": "6-8, 18-21"},
            {"name": "Chiếu sáng công cộng & nhà văn hóa", "unit": "Cụm", "qty": 1, "p_dm_kw": 18.0, "hours_main": "0-6, 18-24", "hours_trial": "0-6, 18-24"},
            {"name": "Xưởng xay xát & sản xuất nông nghiệp", "unit": "Xưởng", "qty": 2, "p_dm_kw": 22.0, "hours_main": "7-11, 14-17", "hours_trial": "7-10, 14-16"},
        ],
    },
    "tram_dung_tru_moi_nhanh_re_250": {
        "preset_id": "tram_dung_tru_moi_nhanh_re_250",
        "preset_label": "Dựng trụ mới đấu nối từ trụ gần nhất (30m) + Chụp đầu cột 2m — 250kVA",
        "project_name": "Xây dựng mới TBA 250kVA-22/0,4kV (dựng trụ mới + kéo nhánh rẽ từ trụ gần nhất)",
        "substation_name": "TBA DỰNG TRỤ MỚI 250KVA",
        "project_code": "TK-06",
        "investor": "Tổng công ty Điện lực Miền Trung",
        "consultant": "Công ty Điện lực / Tư vấn Thiết kế",
        "feeder_name": "475XT",
        "pole_number": "42/5",
        "hotline_phone": "19001909",
        "location": "Khu vực mở rộng sản xuất",
        "station_type": "treo_1cot",
        "voltage_hv_kv": 22.0,
        "voltage_lv_kv": 0.4,
        "mba_kva": 250,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "BTLT-10.5",
        "pole_cap_enabled": True,
        "pole_cap_height_m": 2.0,
        "pole_cap_type": "pipe_d219",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "has_approach_span": True,
        "approach_span_m": 30.0,
        "approach_wire_type": "M-XLPE-50",
        "approach_intermediate_poles": 0,
        "approach_tap_crossarm": True,
        "top_crossarm": "NG",
        "foundation_auto": True,
        "foundation_type": "MT-0",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "TDG-3C",
        "soil_resistivity": 65.0,
        "elevation_mba_m": 4.2,
        "elevation_fco_m": 8.2,
        "elevation_la_m": 9.3,
        "elevation_cabinet_m": 1.3,
        "lv_cable_length_m": 8.0,
        "hv_cable_length_m": 18.0,
        "overload_factor": 1.4,
        "ksd": 0.85,
        "kdt": 0.85,
        "cos_phi": 0.9,
        "wind_pressure_dan": 125.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": True,
        "include_fence": False,
        "outgoing_feeders": 4,
        "loads": [
            {"name": "Dây chuyền chế biến sản xuất", "unit": "Dây chuyền", "qty": 2, "p_dm_kw": 55.0, "hours_main": "7-11, 13-17", "hours_trial": "7-10, 13-16"},
            {"name": "Hệ thống máy nén & bơm cấp liệu", "unit": "Cụm", "qty": 2, "p_dm_kw": 28.0, "hours_main": "7-11, 13-17", "hours_trial": "7-10, 13-16"},
            {"name": "Chiếu sáng & sinh hoạt xưởng", "unit": "Hệ thống", "qty": 1, "p_dm_kw": 18.0, "hours_main": "0-24", "hours_trial": "6-22"},
        ],
    },
    "tram_treo_cot_sat_400": {
        "preset_id": "tram_treo_cot_sat_400",
        "preset_label": "Trạm treo trụ sắt 12m — 400kVA (TBA-127, 130–133)",
        "project_name": "Xây dựng mới TBA treo trụ sắt 400kVA-22/0,4kV cấp điện phụ tải sản xuất & dân dụng",
        "substation_name": "TBA TRỤ SẮT 400KVA",
        "project_code": "TK-CS01",
        "investor": "Tổng công ty Điện lực Miền Trung",
        "consultant": "Công ty Điện lực / Tư vấn Thiết kế",
        "feeder_name": "474XT",
        "pole_number": "12/CS",
        "hotline_phone": "19001909",
        "location": "Khu vực dự án",
        "station_type": "treo_cot_sat",
        "voltage_hv_kv": 22.0,
        "voltage_lv_kv": 0.4,
        "mba_kva": 400,
        "auto_select_mba": False,
        "core_type": "amorphous",
        "pole_type": "CS-12",
        "use_existing_poles": False,
        "show_existing_tba": False,
        "top_crossarm": "DT-10T",
        "la_mount": "mba_lid",
        "foundation_auto": True,
        "foundation_type": "MONG-COT-SAT",
        "foundation_method": "CG",
        "haul_distance_km": 60.0,
        "haul_distance_tb_km": 60.0,
        "grounding_type": "TDG-3C",
        "soil_resistivity": 70.0,
        "elevation_mba_m": 4.0,
        "elevation_fco_m": 9.8,
        "elevation_la_m": 7.8,
        "elevation_cabinet_m": 1.5,
        "lv_cable_length_m": 8.0,
        "hv_cable_length_m": 20.0,
        "overload_factor": 1.4,
        "ksd": 0.88,
        "kdt": 0.88,
        "cos_phi": 0.9,
        "wind_pressure_dan": 125.0,
        "ambient_temp_c": 45.0,
        "use_inventory_stock": False,
        "hotline_construction": True,
        "include_fence": False,
        "outgoing_feeders": 4,
        "loads": [
            {"name": "Phụ tải xưởng cơ khí & sản xuất", "unit": "Xưởng", "qty": 2, "p_dm_kw": 85.0, "hours_main": "7-11, 13-17", "hours_trial": "7-10, 13-16"},
            {"name": "Hệ thống bơm & máy nén khí", "unit": "Cụm", "qty": 2, "p_dm_kw": 35.0, "hours_main": "7-11, 13-17", "hours_trial": "7-10, 13-16"},
            {"name": "Chiếu sáng & sinh hoạt", "unit": "Hệ thống", "qty": 1, "p_dm_kw": 25.0, "hours_main": "0-6, 18-24", "hours_trial": "18-23"},
        ],
    },
}

# ==============================================================================
# BẢNG ĐỊNH MỨC TỶ LỆ % & THAM SỐ MẶC ĐỊNH — NẠP TỪ `engine/norms/*.json`
# ==============================================================================
TT38_2026_TABLES: Dict[str, Dict[str, Any]] = _DEFAULT_NORM_PACK["rate_tables"]
TT38_DEFAULTS: Dict[str, Any] = _DEFAULT_NORM_PACK["defaults"]
COST_COEFFICIENTS: Dict[str, Any] = _DEFAULT_NORM_PACK["cost_coefficients"]


def interp_tt38(val_ty: float, thresholds: List[float], rates: List[float]) -> float:
    """Nội suy tuyến tính định mức tỷ lệ (%) theo bộ định mức đang chọn."""
    return interp_norm_rate(val_ty, thresholds, rates)
