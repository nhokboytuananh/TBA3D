"""
EVN / EVNCPC 2024 Substation Equipment, Structural & Unit Price Catalog.
Grounded directly in real design documents from:
- QĐ 1299/QĐ-EVN & QĐ 580/QĐ-EVN (Thiết kế lưới điện phân phối đến 35kV)
- QĐ 178/QĐ-HĐTV EVNCPC ngày 14/03/2024 (Tiêu chuẩn kỹ thuật VTTB 0,4 - 110kV)
- Hồ sơ BCKTKT: Cấp điện cho dây chuyền mở rộng Công ty TNHH Nhựa Nguyên Đại Tân - KCN Quảng Phú 2024
"""

from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, List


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
        "top_dia_mm": 190, "bot_dia_mm": 350, "mass_kg": 1320, "price": 9_600_000,
    },
    "BTLT-14": {
        "code": "BTLT-14", "length_m": 14.0, "buried_m": 2.2, "above_m": 11.8,
        "top_dia_mm": 190, "bot_dia_mm": 377, "mass_kg": 1680, "price": 12_450_000,
    },
    "BTLT-16": {
        "code": "BTLT-16", "length_m": 16.0, "buried_m": 2.5, "above_m": 13.5,
        "top_dia_mm": 210, "bot_dia_mm": 423, "mass_kg": 2150, "price": 16_800_000,
    },
    "BTLT-18": {
        "code": "BTLT-18", "length_m": 18.0, "buried_m": 2.7, "above_m": 15.3,
        "top_dia_mm": 210, "bot_dia_mm": 450, "mass_kg": 2580, "price": 20_400_000,
    },
    "BTLT-20": {
        "code": "BTLT-20", "length_m": 20.0, "buried_m": 3.0, "above_m": 17.0,
        "top_dia_mm": 230, "bot_dia_mm": 496, "mass_kg": 3120, "price": 25_800_000,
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

# Quy cách móng cột (từ bản vẽ Mong-MT5.pdf, Mong-MTD5.pdf)
FOUNDATION_CATALOG: Dict[str, Dict[str, Any]] = {
    "MT-5": {
        "code": "MT-5", "name": "Móng cột BTLT đơn MT-5",
        "length_mm": 2200, "width_mm": 1600, "depth_mm": 2000,
        "bt_lot_m3": 0.35, "bt_mong_m3": 1.75, "bt_chen_m3": 0.084, "rebar_kg": 28.2,
        "excavation_m3": 9.8,
    },
    "MTD-5": {
        "code": "MTD-5", "name": "Móng cột BTLT đôi MTD-5",
        "length_mm": 3400, "width_mm": 2200, "depth_mm": 2100,
        "bt_lot_m3": 0.65, "bt_mong_m3": 3.65, "bt_chen_m3": 0.168, "rebar_kg": 62.5,
        "excavation_m3": 18.5,
    },
    "MONG-TC": {
        "code": "M-TC", "name": "Móng thanh chống MBA (BT B12.5)",
        "length_mm": 1100, "width_mm": 500, "depth_mm": 900,
        "bt_lot_m3": 0.055, "bt_mong_m3": 0.34, "bt_chen_m3": 0.0, "rebar_kg": 0.0,
        "excavation_m3": 0.72,
    },
    "BE-TRAM-KIOSK": {
        "code": "BT-KIOSK", "name": "Bệ móng bê tông cốt thép trạm bệt / Kiosk + hố thu dầu",
        "length_mm": 4200, "width_mm": 2800, "depth_mm": 1200,
        "bt_lot_m3": 1.18, "bt_mong_m3": 6.80, "bt_chen_m3": 0.0, "rebar_kg": 385.0,
        "excavation_m3": 16.5,
    },
}

# Quy cách hệ tiếp địa (từ bản vẽ Tiepdia-LR6.pdf, Tiepdia-LR8.pdf, sheet ctiet mong-tdia)
GROUNDING_CATALOG: Dict[str, Dict[str, Any]] = {
    "SHARED": {
        "code": "Dùng chung", "name": "Dùng chung lưới tiếp địa TBA hiện hữu (chỉ lắp CT-TBA trên cột)",
        "rod_count": 0, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 0.0, "excavation_m3": 0.0, "util_factor": 1.0,
    },
    "LR-6": {
        "code": "LR-6", "name": "Hệ thống tiếp địa 6 cọc L63x6 dài 2,5m (LR-6)",
        "rod_count": 6, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 25.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 111.48, "excavation_m3": 8.80, "util_factor": 0.72,
    },
    "LR-8": {
        "code": "LR-8", "name": "Hệ thống tiếp địa 8 cọc L63x6 dài 2,5m (LR-8)",
        "rod_count": 8, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 35.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.888, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 150.06, "excavation_m3": 11.35, "util_factor": 0.67,
    },
    "LR-10": {
        "code": "LR-10", "name": "Hệ thống tiếp địa 10 cọc L63x6 dài 2,5m (LR-10)",
        "rod_count": 10, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 45.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 188.77, "excavation_m3": 14.87, "util_factor": 0.63,
    },
    "LR-12": {
        "code": "LR-12", "name": "Hệ thống tiếp địa 12 cọc L63x6 dài 2,5m (LR-12)",
        "rod_count": 12, "rod_len_m": 2.5, "rod_spacing_m": 5.0, "wire_len_m": 55.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.04,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.89, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 227.41, "excavation_m3": 23.23, "util_factor": 0.59,
    },
    "RL-4C": {
        "code": "RL-4C", "name": "Hệ thống tiếp địa lặp lại 4 cọc L63x6 dài 2,0m (RL-4C)",
        "rod_count": 4, "rod_len_m": 2.0, "rod_spacing_m": 4.0, "wire_len_m": 15.0,
        "rod_profile": "L63x63x6", "rod_kg_m": 5.72, "rod_galv_factor": 1.0,
        "wire_profile": "Thép tròn Φ12 mạ kẽm", "wire_kg_m": 0.888, "wire_galv_factor": 1.0,
        "aux_desc": "", "aux_steel_kg": 0.0,
        "steel_kg": 59.08, "excavation_m3": 5.20, "util_factor": 0.78,
    },
    "RL-40": {
        "code": "RL-40", "name": "Hệ thống tiếp địa vùng núi đá 40 cọc L63x6×2m (2 hàng × 20 cọc, dài 57m)",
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
# ĐƠN GIÁ NHÂN CÔNG XÂY DỰNG & LẮP ĐẶT ĐIỆN (CHUẨN TT37 / EVNCPC 2026-2027)
# (Trích chính xác từ sheet 'Nhân công' trong Du-Toan-Dak-Ha & DAK-TO)
# ==============================================================================
LABOR_RATES_TT37: Dict[str, Dict[str, Any]] = {
    "NCXD-N04-TT37": {"code": "NCXD-N04-TT37", "name": "Nhân công lắp đặt điện, đường dây & TBA (Nhóm 4 - TT37)", "unit": "công", "hcb": 1.0, "base_rate": 301_300, "avg_hcb": 1.0},
    "NCXD-N03-TT37": {"code": "NCXD-N03-TT37", "name": "Nhân công xây dựng móng, bê tông, tiếp địa (Nhóm 3 - TT37)", "unit": "công", "hcb": 1.0, "base_rate": 279_000, "avg_hcb": 1.0},
    "KS-TT37":       {"code": "KS-TT37",       "name": "Kỹ sư khảo sát, thí nghiệm hiệu chỉnh thiết bị điện - TT37", "unit": "công", "hcb": 1.0, "base_rate": 281_800, "avg_hcb": 1.0},
    "NCXD-N02-TT37": {"code": "NCXD-N02-TT37", "name": "Nhân công xây dựng phổ thông (Nhóm 2 - TT37)", "unit": "công", "hcb": 1.0, "base_rate": 268_800, "avg_hcb": 1.0},
    "NCXD-N01-TT37": {"code": "NCXD-N01-TT37", "name": "Nhân công đào đắp đất thủ công (Nhóm 1 - TT37)", "unit": "công", "hcb": 1.0, "base_rate": 239_800, "avg_hcb": 1.0},
    "VH-TT37":       {"code": "VH-TT37",       "name": "Nhân công vận hành máy thi công - TT37", "unit": "công", "hcb": 1.0, "base_rate": 298_100, "avg_hcb": 1.0},
    "LX-TT37":       {"code": "LX-TT37",       "name": "Lái xe ô tô tải / cần trục / xe nâng - TT37", "unit": "công", "hcb": 1.0, "base_rate": 284_800, "avg_hcb": 1.0},
}

# ==============================================================================
# ĐƠN GIÁ CA MÁY THI CÔNG & THIẾT BỊ THÍ NGHIỆM (CHUẨN EVNCPC 2026-2027)
# (Trích chính xác từ sheet 'Máy thi công' trong Du-Toan-Dak-Ha)
# ==============================================================================
MACHINE_RATES_VND: Dict[str, Dict[str, Any]] = {
    "M102.0103":  {"code": "M102.0103",  "name": "Cần trục ô tô sức nâng 5 tấn", "unit": "ca", "orig_price": 769_879_000,  "shifts_yr": 250, "fuel_cost": 653_610, "driver_nc": "LX-TT37", "driver_cnt": 2.0, "shift_rate": 1_804_272},
    "M102.0105":  {"code": "M102.0105",  "name": "Cần trục ô tô sức nâng 10 tấn", "unit": "ca", "orig_price": 1_328_572_000, "shifts_yr": 250, "fuel_cost": 845_000, "driver_nc": "LX-TT37", "driver_cnt": 2.0, "shift_rate": 2_348_517},
    "M101.0101":  {"code": "M101.0101",  "name": "Máy đào 1 gàu bánh xích 0,4m³", "unit": "ca", "orig_price": 809_944_000,  "shifts_yr": 280, "fuel_cost": 936_841, "driver_nc": "VH-TT37", "driver_cnt": 1.0, "shift_rate": 2_018_030},
    "M101.0803":  {"code": "M101.0803",  "name": "Máy đầm đất cầm tay (70 kg)", "unit": "ca", "orig_price": 35_771_000,   "shifts_yr": 200, "fuel_cost": 74_520,  "driver_nc": "VH-TT37", "driver_cnt": 1.0, "shift_rate": 423_117},
    "M104.0102":  {"code": "M104.0102",  "name": "Máy trộn bê tông 250 lít", "unit": "ca", "orig_price": 30_210_000,   "shifts_yr": 165, "fuel_cost": 24_244,  "driver_nc": "VH-TT37", "driver_cnt": 1.0, "shift_rate": 375_920},
    "M112.1101":  {"code": "M112.1101",  "name": "Máy đầm bàn / đầm dùi bê tông 1,0kW", "unit": "ca", "orig_price": 6_420_000,    "shifts_yr": 200, "fuel_cost": 18_500,  "driver_nc": "VH-TT37", "driver_cnt": 1.0, "shift_rate": 325_849},
    "M112.2601":  {"code": "M112.2601",  "name": "Máy cắt uốn cốt thép 5kW", "unit": "ca", "orig_price": 18_200_000,   "shifts_yr": 200, "fuel_cost": 26_400,  "driver_nc": "VH-TT37", "driver_cnt": 1.0, "shift_rate": 335_687},
    "M112.4002":  {"code": "M112.4002",  "name": "Máy hàn xoay chiều CS 14kW", "unit": "ca", "orig_price": 8_600_000,    "shifts_yr": 220, "fuel_cost": 68_200,  "driver_nc": "VH-TT37", "driver_cnt": 1.0, "shift_rate": 378_456},
    "M112.1705":  {"code": "M112.1705",  "name": "Máy khoan cầm tay & ép cốt thủy lực", "unit": "ca", "orig_price": 10_400_000,   "shifts_yr": 220, "fuel_cost": 12_500,  "driver_nc": None,      "driver_cnt": 0.0, "shift_rate": 35_104},
    "M203.0007":  {"code": "M203.0007",  "name": "Hợp bộ thí nghiệm cao áp & đo tỷ số biến", "unit": "ca", "orig_price": 507_559_000,  "shifts_yr": 220, "fuel_cost": 0,       "driver_nc": None,      "driver_cnt": 0.0, "shift_rate": 403_740},
    "M203.0025":  {"code": "M203.0025",  "name": "Mê gôm mét đo cách điện 2500V/5000V", "unit": "ca", "orig_price": 50_446_000,   "shifts_yr": 220, "fuel_cost": 0,       "driver_nc": None,      "driver_cnt": 0.0, "shift_rate": 40_128},
    "M203.0015":  {"code": "M203.0015",  "name": "Máy đo điện trở tiếp địa & tiếp xúc", "unit": "ca", "orig_price": 61_109_000,   "shifts_yr": 220, "fuel_cost": 0,       "driver_nc": None,      "driver_cnt": 0.0, "shift_rate": 132_056},
    "MHOTLINE":   {"code": "MHOTLINE",   "name": "Xe gầu cách điện thi công Hotline 22/35kV", "unit": "ca", "orig_price": 5_814_000_000, "shifts_yr": 220, "fuel_cost": 720_000, "driver_nc": "LX-TT37", "driver_cnt": 2.0, "shift_rate": 5_557_678},
}

# ==============================================================================
# ĐỊNH MỨC LẮP ĐẶT, XÂY DỰNG, THÍ NGHIỆM & HOTLINE TRẠM BIẾN ÁP (TT38/2026 / ĐM36 / TT05 / ĐM203)
# Mỗi đầu việc gồm: Vật liệu phụ (đ — không trùng VL chính ở bom_civil), Định mức công NC1 + NC2, ca MTC
# Đã đối chiếu mã hiệu & hao phí trực tiếp với hồ sơ mẫu Măng Đen (Quảng Ngãi 2026/2027)
# ==============================================================================
INSTALL_NORMS_CATALOG: Dict[str, Dict[str, Any]] = {
    # --- PHẦN I: XÂY DỰNG MÓNG, ĐẤT & RÃNH TIẾP ĐỊA (TT38/2026/TT-BXD — Phụ lục Định mức XD) ---
    # Lưu ý: vlp chỉ tính vật liệu phụ; bê tông/cốt thép chính đã tính trong bảng kê vật liệu (ctiet mong-tdia).
    # Ghi chú: Ván khuôn móng gỗ AF.81122 (0,297 công/m²) có thể bổ sung trực tiếp trên sheet DT_LapDat khi có KL.
    "XD_DAO_MONG":   {"section": "TT38", "code": "AB.25102",       "name": "Đào móng công trình, rộng ≤6m, máy đào ≤0,4m³ (đất cấp II) — TT38", "unit": "m³",  "vlp": 0,       "nc1": "NCXD-N01-TT37", "nc1_q": 0.039,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M101.0101", "mtc_q": 0.0071},
    "XD_BT_LOT":     {"section": "TT38", "code": "AF.11111",       "name": "Đổ BT lót móng rộng ≤250cm, M100 đá 4×6 (máy trộn, đổ TC) — TT38", "unit": "m³",  "vlp": 18_500,  "nc1": "NCXD-N03-TT37", "nc1_q": 1.07,   "nc2": None,      "nc2_q": 0.0,  "mtc": "M104.0102", "mtc_q": 0.171},
    "XD_BT_MONG":    {"section": "TT38", "code": "AF.11216",       "name": "Đổ BT móng rộng ≤250cm, M150 đá 2×4 & chèn gốc M200 — TT38",      "unit": "m³",  "vlp": 42_000,  "nc1": "NCXD-N03-TT37", "nc1_q": 1.23,   "nc2": None,      "nc2_q": 0.0,  "mtc": "M104.0102", "mtc_q": 0.172},
    "XD_COT_THEP":   {"section": "TT38", "code": "AF.61110",       "name": "SXLD cốt thép móng tại chỗ, đường kính Ø≤10mm — TT38",            "unit": "kg",  "vlp": 620,     "nc1": "NCXD-N03-TT37", "nc1_q": 0.01075,"nc2": None,      "nc2_q": 0.0,  "mtc": "M112.2601", "mtc_q": 0.0004},
    "XD_DAP_DAT":    {"section": "TT38", "code": "AB.65110",       "name": "Đắp đất công trình bằng đầm cầm tay 70kg (K = 0,85) — TT38",      "unit": "m³",  "vlp": 0,       "nc1": "NCXD-N01-TT37", "nc1_q": 0.0539, "nc2": None,      "nc2_q": 0.0,  "mtc": "M101.0803", "mtc_q": 0.035},
    "XD_RANH_TD":    {"section": "TT38", "code": "AB.11513",       "name": "Đào rãnh tiếp địa rộng ≤3m, sâu ≤1m (đất cấp III, TC) — TT38",    "unit": "m³",  "vlp": 0,       "nc1": "NCXD-N01-TT37", "nc1_q": 1.35,   "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},

    # --- PHẦN II: DỰNG CỘT, LẮP XÀ, CỌC TIẾP ĐỊA, TỦ HẠ THẾ, CÁP & PHỤ KIỆN (ĐM36 — TT36/2022/TT-BCT) ---
    "XD_COC_TD":     {"section": "TT36", "code": "D2.8103",        "name": "Đóng cọc tiếp địa L63×63×6 dài 2–2,5m, đất cấp III (ĐM36)",       "unit": "cọc", "vlp": 2_205,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.40,   "nc2": None,      "nc2_q": 0.0,  "mtc": "M112.4002", "mtc_q": 0.005},
    "LD_COT_BTLT":   {"section": "TT36", "code": "3.02.20.641",    "name": "Dựng cột bê tông ly tâm DƯL (BTLT 10,5–16m) bằng cần trục",       "unit": "cột", "vlp": 29_500,  "nc1": "NCXD-N04-TT37", "nc1_q": 1.89,   "nc2": None,      "nc2_q": 0.0,  "mtc": "M102.0105", "mtc_q": 0.12},
    "LD_XA_THEP":    {"section": "TT36", "code": "3.06.15.001",    "name": "Lắp dựng kết cấu xà đỡ MBA, xà FCO, CSV, STG, TC-MBA, giá tủ", "unit": "100kg", "vlp": 11_500, "nc1": "NCXD-N04-TT37", "nc1_q": 0.72,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M112.1705", "mtc_q": 0.15},
    "LD_SU_CACH":    {"section": "TT36", "code": "3.04.80.001",    "name": "Lắp đặt sứ đứng Pinpost / Polymer trung áp 24–35kV", "unit": "bộ",  "vlp": 4_200,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.24,  "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},
    "LD_CHUOI_NEO":  {"section": "TT36", "code": "3.04.85.002",    "name": "Lắp đặt chuỗi cách điện néo Polymer 24–35kV kèm khóa néo dây", "unit": "chuỗi", "vlp": 14_500, "nc1": "NCXD-N04-TT37", "nc1_q": 0.48,  "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},
    "LD_DAY_NHANH":  {"section": "TT36", "code": "3.10.22.011",    "name": "Rải, lấy độ võng & hãm néo dây dẫn nhánh rẽ từ trụ gần nhất đến TBA", "unit": "m dây", "vlp": 3_200, "nc1": "NCXD-N04-TT37", "nc1_q": 0.055, "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},
    "LD_DAY_TA":     {"section": "TT36", "code": "3.15.45.001",    "name": "Rải, căng, đấu lèo dây đồng bọc trung áp XLPE 24–35kV", "unit": "m",   "vlp": 2_800,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.085, "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},
    "LD_TU_HA_THE":  {"section": "TT36", "code": "3.62.95.421",    "name": "Lắp đặt tủ điện phân phối hạ thế 3 pha trọn bộ + đấu dây nhị thứ", "unit": "tủ",  "vlp": 119_369, "nc1": "NCXD-N04-TT37", "nc1_q": 7.92,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M102.0103", "mtc_q": 0.06},
    "LD_CAP_HA_THE": {"section": "TT36", "code": "T4.4103",        "name": "Rải, luồn ống bảo vệ Φ105 & đấu nối cáp đồng đơn lõi CXV 0,6kV lộ tổng", "unit": "m",   "vlp": 495,     "nc1": "NCXD-N04-TT37", "nc1_q": 0.110, "nc2": None,      "nc2_q": 0.0,  "mtc": "M112.1705", "mtc_q": 0.015},
    "LD_DAU_COT":    {"section": "TT36", "code": "3.20.80.258",    "name": "Ép đầu cốt đồng lực & đấu nối cực MBA / MCCB / TI", "unit": "cái", "vlp": 1_800,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.085, "nc2": None,      "nc2_q": 0.0,  "mtc": "M112.1705", "mtc_q": 0.02},
    "LD_CT_TBA":     {"section": "TT36", "code": "CT-TBA-36",      "name": "Lắp đặt hệ dây nối tiếp địa trên cột (CT-TBA), cờ nối đất & biển báo", "unit": "bộ",  "vlp": 48_000,  "nc1": "NCXD-N04-TT37", "nc1_q": 2.45,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M112.4002", "mtc_q": 0.08},
    "LD_HANG_RAO":   {"section": "TT36", "code": "HR-B40-36",      "name": "Lắp dựng hàng rào bảo vệ lưới B40 khung thép & cửa khóa", "unit": "m",   "vlp": 25_000,  "nc1": "NCXD-N03-TT37", "nc1_q": 0.42,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M112.4002", "mtc_q": 0.04},

    # --- PHẦN III: THÍ NGHIỆM VẬT LIỆU ĐIỆN & TIẾP ĐỊA (TT05) ---
    "TN_TIEP_DIA":   {"section": "TT05", "code": "EC.21010/05",    "name": "Thí nghiệm đo điện trở tiếp đất hệ thống TBA ≤ 35kV", "unit": "hệ thống", "vlp": 111_000, "nc1": "NCXD-N04-TT37", "nc1_q": 2.08,  "nc2": "KS-TT37", "nc2_q": 2.71, "mtc": "M203.0015", "mtc_q": 0.729},
    "TN_MCCB_TONG":  {"section": "TT05", "code": "EB.101010/05",   "name": "Thí nghiệm Áptômát tổng 3 pha (AT-250A..1600A)", "unit": "cái", "vlp": 5_487,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.35,  "nc2": "KS-TT37", "nc2_q": 0.50, "mtc": "M203.0007", "mtc_q": 0.08},
    "TN_MCCB_NHANH": {"section": "TT05", "code": "EB.102040/05",   "name": "Thí nghiệm Áptômát nhánh xuất tuyến 100A–300A", "unit": "cái", "vlp": 3_849,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.28,  "nc2": "KS-TT37", "nc2_q": 0.44, "mtc": "M203.0025", "mtc_q": 0.12},
    "TN_CAP_LUC":    {"section": "TT05", "code": "EB.111010/05",   "name": "Thí nghiệm cáp lực hạ thế & dây bọc trung áp", "unit": "sợi", "vlp": 24_000,  "nc1": "NCXD-N04-TT37", "nc1_q": 0.25,  "nc2": "KS-TT37", "nc2_q": 0.36, "mtc": "M203.0007", "mtc_q": 0.14},
    "TN_SU_CACH":    {"section": "TT05", "code": "EB.71010/05",    "name": "Thí nghiệm cách điện đứng 24–35kV (tại phòng TN)", "unit": "cái", "vlp": 10_448,  "nc1": "NCXD-N04-TT37", "nc1_q": 0.015, "nc2": "KS-TT37", "nc2_q": 0.02, "mtc": "M203.0025", "mtc_q": 0.04},
    "TN_CHUOI_NEO":  {"section": "TT05", "code": "EB.71020/05",    "name": "Thí nghiệm chuỗi cách điện néo trung áp 24–35kV", "unit": "chuỗi", "vlp": 12_800, "nc1": "NCXD-N04-TT37", "nc1_q": 0.035, "nc2": "KS-TT37", "nc2_q": 0.045, "mtc": "M203.0025", "mtc_q": 0.05},

    # --- PHẦN IV: THI CÔNG ĐẤU NỐI HOTLINE (ĐM 203 / TT39/2020/TT-BCT) ---
    "HOTLINE_DAU":   {"section": "HOTLINE", "code": "16.04.001/203", "name": "Lắp cụm đấu rẽ & cò lèo đường dây 3 pha mang điện (Hotline)", "unit": "bộ 3P", "vlp": 404_960, "nc1": "NCXD-N04-TT37", "nc1_q": 4.69,  "nc2": None,      "nc2_q": 0.0,  "mtc": "MHOTLINE",  "mtc_q": 0.816},

    # --- PHẦN V: LẮP ĐẶT THIẾT BỊ CHÍNH (TT36 — PHẦN THIẾT BỊ) ---
    "TB_LD_MBA_180": {"section": "TB_LD", "code": "t1.141.4",      "name": "Lắp đặt máy biến áp phân phối 3 pha ≤ 180 kVA", "unit": "máy", "vlp": 913_752, "nc1": "NCXD-N04-TT37", "nc1_q": 4.97,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M102.0103", "mtc_q": 0.26},
    "TB_LD_MBA_320": {"section": "TB_LD", "code": "t1.141.5",      "name": "Lắp đặt máy biến áp phân phối 3 pha 250–320 kVA", "unit": "máy", "vlp": 913_752, "nc1": "NCXD-N04-TT37", "nc1_q": 5.81,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M102.0103", "mtc_q": 0.33},
    "TB_LD_MBA_560": {"section": "TB_LD", "code": "t1.141.6",      "name": "Lắp đặt máy biến áp phân phối 3 pha 400–560 kVA", "unit": "máy", "vlp": 913_752, "nc1": "NCXD-N04-TT37", "nc1_q": 6.93,  "nc2": None,      "nc2_q": 0.0,  "mtc": "M102.0103", "mtc_q": 0.33},
    "TB_LD_MBA_BIG": {"section": "TB_LD", "code": "t1.141.7",      "name": "Lắp đặt máy biến áp phân phối 3 pha 630–1600 kVA (hoặc Kiosk)", "unit": "máy", "vlp": 1_150_000, "nc1": "NCXD-N04-TT37", "nc1_q": 8.65, "nc2": None,     "nc2_q": 0.0,  "mtc": "M102.0105", "mtc_q": 0.45},
    "TB_LD_FCO":     {"section": "TB_LD", "code": "t2.350.5",      "name": "Lắp đặt cầu chì tự rơi FCO 24–35kV (bộ 3 pha)", "unit": "bộ",  "vlp": 2_294,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.792, "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},
    "TB_LD_CSV":     {"section": "TB_LD", "code": "t2.340.2",      "name": "Lắp đặt chống sét van LA-18kV / LA-48kV + nắp chụp silicon", "unit": "cái", "vlp": 18_500,  "nc1": "NCXD-N04-TT37", "nc1_q": 0.45,  "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},
    "TB_LD_TI_KWH":  {"section": "TB_LD", "code": "t2.410.1",      "name": "Lắp đặt 03 biến dòng đo đếm TI & công tơ điện tử 3 pha", "unit": "bộ",  "vlp": 35_000,  "nc1": "NCXD-N04-TT37", "nc1_q": 1.65,  "nc2": None,      "nc2_q": 0.0,  "mtc": None,        "mtc_q": 0.0},

    # --- PHẦN VI: THÍ NGHIỆM HIỆU CHỈNH THIẾT BỊ CHÍNH (TT05 — PHẦN THIẾT BỊ) ---
    "TB_TN_MBA":     {"section": "TB_TN", "code": "EA.22110/05",   "name": "Thí nghiệm hiệu chỉnh MBA 3 pha U=22–35kV, S≤1,6MVA", "unit": "máy", "vlp": 260_566, "nc1": "NCXD-N04-TT37", "nc1_q": 2.10,  "nc2": "KS-TT37", "nc2_q": 5.08, "mtc": "M203.0007", "mtc_q": 0.81},
    "TB_TN_CSV":     {"section": "TB_TN", "code": "EC.11010/05",   "name": "Thí nghiệm chống sét van điện áp ≤ 35kV (1 bộ 1 pha)", "unit": "cái", "vlp": 7_107,   "nc1": "NCXD-N04-TT37", "nc1_q": 0.15,  "nc2": "KS-TT37", "nc2_q": 0.25, "mtc": "M203.0007", "mtc_q": 0.064},
    "TB_TN_FCO":     {"section": "TB_TN", "code": "EB.22010/05-1", "name": "Thí nghiệm cầu chì tự rơi FCO ≤ 35kV (bộ 3 pha)", "unit": "bộ",  "vlp": 12_402,  "nc1": "NCXD-N04-TT37", "nc1_q": 0.04,  "nc2": "KS-TT37", "nc2_q": 0.07, "mtc": "M203.0007", "mtc_q": 0.006},
}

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
        "foundation_type": "MT-5",
        "grounding_type": "LR-6",
        "soil_resistivity": 65.0,
        "elevation_mba_m": 4.0,
        "elevation_fco_m": 8.0,
        "elevation_la_m": 9.0,
        "elevation_cabinet_m": 1.4,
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
        "foundation_type": "MT-5",
        "grounding_type": "LR-6",
        "soil_resistivity": 70.0,
        "elevation_mba_m": 4.0,
        "elevation_fco_m": 8.0,
        "elevation_la_m": 9.0,
        "elevation_cabinet_m": 1.2,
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
        "foundation_type": "MTD-5",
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
        "foundation_type": "BE-TRAM-KIOSK",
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
        "foundation_type": "MTD-5",
        "grounding_type": "RL-40",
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
        "foundation_type": "MT-5",
        "grounding_type": "LR-6",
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
}

# ==============================================================================
# BẢNG ĐỊNH MỨC TỶ LỆ % — THÔNG TƯ 38/2026/TT-BXD (ban hành 26/6/2026, hiệu lực 01/7/2026, Phụ lục VIII)
# Bổ sung NĐ 193/2026/NĐ-CP ngày 01/6/2026 (Bảng 13 Quyết toán & Bảng 14 Kiểm toán)
# Đầy đủ 15 bảng, đủ mốc nội suy theo hồ sơ mẫu Măng Đen (Quảng Ngãi 2027)
# ==============================================================================
TT38_2026_TABLES: Dict[str, Dict[str, Any]] = {
    "qlda": {
        "no": 1,
        "title": "Bảng 1: Định mức chi phí quản lý dự án (TT38/2026 PL VIII)",
        "base_label": "Chi phí XD & TB (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 30000],
        "rates": [3.557, 3.018, 2.694, 2.082, 1.947, 1.564, 1.279, 1.103, 0.734, 0.527, 0.393, 0.314],
    },
    "bcktkt": {
        "no": 2,
        "title": "Bảng 2: Định mức chi phí lập báo cáo kinh tế - kỹ thuật",
        "base_label": "Chi phí XD & TB (chưa VAT, tỷ đồng)",
        "thresholds": [1, 3, 7, 15, 20, 40],
        "rates": [6.700, 4.800, 4.300, 3.800, 3.200, 2.500],
    },
    "tttk": {
        "no": 3,
        "title": "Bảng 3: Định mức chi phí thẩm tra / thẩm định thiết kế xây dựng",
        "base_label": "Chi phí XD (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 8000, 10000],
        "rates": [0.290, 0.252, 0.192, 0.146, 0.113, 0.087, 0.066, 0.053, 0.038, 0.031, 0.028],
    },
    "ttdt": {
        "no": 4,
        "title": "Bảng 4: Định mức chi phí thẩm tra / thẩm định dự toán xây dựng",
        "base_label": "Chi phí XD (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 8000, 10000],
        "rates": [0.282, 0.244, 0.185, 0.141, 0.108, 0.083, 0.062, 0.050, 0.034, 0.030, 0.027],
    },
    "hsmt_xl": {
        "no": 5,
        "title": "Bảng 5: Định mức lập HSMT, đánh giá HSDT thi công xây dựng",
        "base_label": "Chi phí XD (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000],
        "rates": [0.549, 0.379, 0.211, 0.144, 0.096, 0.067, 0.052, 0.041],
    },
    "hsmt_tb": {
        "no": 6,
        "title": "Bảng 6: Định mức lập HSMT, đánh giá HSDT mua sắm thiết bị",
        "base_label": "Chi phí TB (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000],
        "rates": [0.549, 0.494, 0.280, 0.177, 0.152, 0.123, 0.084, 0.066],
    },
    "gs_xd": {
        "no": 7,
        "title": "Bảng 7: Định mức chi phí giám sát thi công xây dựng",
        "base_label": "Chi phí XD - NT (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 8000, 10000],
        "rates": [3.508, 3.137, 2.559, 2.074, 1.604, 1.301, 0.823, 0.716, 0.640, 0.550, 0.493],
    },
    "gs_tb": {
        "no": 8,
        "title": "Bảng 8: Định mức chi phí giám sát lắp đặt thiết bị",
        "base_label": "Chi phí TB - TN - NT (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 8000, 10000],
        "rates": [1.147, 1.005, 0.958, 0.811, 0.490, 0.422, 0.356, 0.309, 0.270, 0.230, 0.210],
    },
    "bcnckt": {
        "no": 9,
        "title": "Bảng 9: Định mức chi phí lập báo cáo nghiên cứu khả thi",
        "base_label": "Chi phí XD & TB (chưa VAT, tỷ đồng)",
        "thresholds": [15, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 30000],
        "rates": [1.261, 1.112, 0.882, 0.654, 0.515, 0.466, 0.404, 0.315, 0.248, 0.189, 0.135, 0.107],
    },
    "tt_bcnckt": {
        "no": 10,
        "title": "Bảng 10: Định mức chi phí thẩm tra báo cáo nghiên cứu khả thi",
        "base_label": "Chi phí XD & TB (chưa VAT, tỷ đồng)",
        "thresholds": [15, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 30000],
        "rates": [0.281, 0.238, 0.190, 0.141, 0.107, 0.080, 0.070, 0.056, 0.044, 0.029, 0.020, 0.015],
    },
    "tk_bvtc": {
        "no": 11,
        "title": "Bảng 11: Định mức chi phí thiết kế bản vẽ thi công",
        "base_label": "Chi phí XD (chưa VAT, tỷ đồng)",
        "thresholds": [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 8000, 10000],
        "rates": [2.780, 2.570, 2.160, 1.990, 1.790, 1.680, 1.470, 1.250, 0.910, 0.720, 0.640],
    },
    "tk_cap_ngam": {
        "no": 12,
        "title": "Bảng 12: Định mức chi phí thiết kế công trình cáp ngầm",
        "base_label": "Chi phí XD & TB (chưa VAT, tỷ đồng)",
        "thresholds": [5, 15, 25, 50, 100, 200, 500],
        "rates": [1.900, 1.600, 1.450, 1.300, 1.200, 1.050, 0.950],
    },
    "quyet_toan": {
        "no": 13,
        "title": "Bảng 13: Định mức chi phí thẩm tra, phê duyệt quyết toán (NĐ 193/2026/NĐ-CP)",
        "base_label": "Tổng mức đầu tư (chưa DP - ½ BT, tỷ đồng)",
        "thresholds": [5, 10, 50, 100, 500, 1000, 10000],
        "rates": [0.570, 0.390, 0.285, 0.225, 0.135, 0.090, 0.048],
    },
    "kiem_toan": {
        "no": 14,
        "title": "Bảng 14: Định mức chi phí kiểm toán độc lập (NĐ 193/2026/NĐ-CP)",
        "base_label": "Tổng mức đầu tư (chưa DP - ½ BT, tỷ đồng)",
        "thresholds": [5, 10, 50, 100, 500, 1000, 10000],
        "rates": [0.960, 0.645, 0.450, 0.345, 0.195, 0.129, 0.069],
    },
    "gs_ks": {
        "no": 15,
        "title": "Bảng 15: Định mức chi phí giám sát khảo sát xây dựng",
        "base_label": "Chi phí khảo sát (chưa VAT, tỷ đồng)",
        "thresholds": [1, 5, 10, 20, 50],
        "rates": [4.072, 3.541, 3.079, 2.707, 2.381],
    },
}

TT38_DEFAULTS: Dict[str, Any] = {
    "qlda_self_managed": True,       # Chủ đầu tư tự QLDA (×0,8)
    "qlda_special_region": False,    # Địa bàn đặc biệt khó khăn / biên giới / hải đảo (×1,35)
    "qlda_multi_province": False,    # Công trình trên ≥ 2 tỉnh (×1,1)
    "td_no_consultant_check": True,  # Không thuê TV thẩm tra (×0,8 khi thẩm định TK/DT)
    "bcktkt_renovation": False,      # Công trình cải tạo (Kct=1,15); XDM = 1,0
    "hsmt_tv_rate_pct": 0.816,       # Tỷ lệ lập+đánh giá HSMT gói tư vấn (mẫu Măng Đen ≤10 tỷ)
    "hsmt_td_rate_pct": 0.10,        # Thẩm định HSMT & KQLCNT theo NĐ 214/2025/NĐ-CP
    "hsmt_lap_share": 0.45,          # 45% lập HSMT
    "hsmt_dg_share": 0.55,           # 55% đánh giá HSDT
    "hsmt_lap_min": 3_000_000,       # Min lập HSMT theo NĐ 214/2025
    "hsmt_dg_min": 3_000_000,        # Min đánh giá HSDT theo NĐ 214/2025
    "hsmt_td_hsmt_min": 2_000_000,   # Min thẩm định HSMT theo NĐ 214/2025
    "hsmt_td_kq_min": 3_000_000,     # Min thẩm định KQLCNT theo NĐ 214/2025
    "include_hsmt_tuvan": True,      # Gói tư vấn (GS + Kiểm toán) theo mẫu Măng Đen
    "include_audit": True,           # Chi phí kiểm toán độc lập (NĐ 193/2026)
    "qt_k_audited": 0.5,             # Hệ số đã kiểm toán khi thẩm tra quyết toán
    "qt_k_approval": 0.7,            # Hệ số thẩm tra phê duyệt quyết toán
    "include_insurance": False,      # Mặc định TẮT (0%) theo mẫu Măng Đen (Ann đã chốt)
    "insurance_rate_pct": 0.389,     # CV 1000/VN-ĐL3 ngày 02/3/2005
    "nt_tba_rate_pct": 1.45,         # VB 9225/BCT-TCNL ngày 05/10/2011 (1,45% × Gxd TBA)
    "loan_ratio_pct": 70.0,          # Tỷ lệ vốn vay (mẫu Măng Đen 70%)
    "loan_rate_yr_pct": 8.5,         # Lãi suất vay (%/năm, mẫu Măng Đen 8,5%)
    "loan_months": 8.0,              # Thời gian vay/thi công (tháng, mẫu Măng Đen 8 tháng)
    "contingency_pct": 5.0,          # Chi phí dự phòng khối lượng (%)
    "cp_ks_custom": 0.0,             # 0 = tạm tính max(12tr, 1,8%×(XD+TB)); >0 = nhập thay từ DTKS chi tiết
}


def interp_tt38(val_ty: float, thresholds: List[float], rates: List[float]) -> float:
    """Nội suy tuyến tính định mức tỷ lệ (%) theo Thông tư 38/2026/TT-BXD (ROUND 3 chữ số thập phân)."""
    if val_ty <= thresholds[0]:
        return rates[0]
    if val_ty >= thresholds[-1]:
        return rates[-1]
    for i in range(len(thresholds) - 1):
        x0, x1 = thresholds[i], thresholds[i + 1]
        y0, y1 = rates[i], rates[i + 1]
        if x0 <= val_ty <= x1:
            return excel_round(y0 - (y0 - y1) / (x1 - x0) * (val_ty - x0), 3)
    return rates[-1]
