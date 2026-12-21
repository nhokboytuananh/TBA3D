"""
SubstationCAD 3D — Professional Engineering Deliverables Exporter
1. 11-Sheet Live Cross-Sheet-Formula EVNCPC Excel Estimate Workbook (.xlsx)
   mirroring real EVNCPC 2026 structure:
   TDT <-> Tong hop <-> XD / TB / TT38-2026 / TV <-> MS-LD / ctiet mong-tdia / TL_xa / Gia_VTTB <-> PTKTTC
2. Complete BCKTKT Technical Specification & Construction Organization Report (.docx)
3. Crisp AutoCAD R2010 Drawing (.dxf) powered by ezdxf (layers, hatches, elevation + side view + SLD)
"""

import io
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List, Tuple, Optional

# Ensure Drive-D .pylibs is on sys.path for ezdxf
_PYLIBS = str(Path(__file__).resolve().parent.parent / ".pylibs")
if os.path.isdir(_PYLIBS) and _PYLIBS not in sys.path:
    sys.path.insert(0, _PYLIBS)

from .catalog import (
    CROSSARM_CATALOG,
    GROUNDING_CATALOG,
    POLE_CAP_CATALOG,
    LABOR_RATES_TT37,
    MACHINE_RATES_VND,
    INSTALL_NORMS_CATALOG,
    TT38_2026_TABLES,
    TT38_DEFAULTS,
    excel_round,
)
from .norms_loader import load_norm_pack, build_norm_meta
from .svg_dxf import export_drawings_dxf_bytes


# ==============================================================================
# 1. 21-SHEET LIVE CROSS-SHEET-LINKED EVNCPC EXCEL ESTIMATE WORKBOOK (.XLSX)
# ==============================================================================
def export_excel_bytes(result: Dict[str, Any]) -> bytes:
    """
    Create an authentic 21-sheet EVNCPC 2026-2027 Excel Estimate & PTKTTC workbook where
    DM_HaoPhi_ChiTiet (sheet 21) holds per-code VL/NC/MTC breakdown as SINGLE source of truth
    for norm consumptions, Data_DM_HaoPhi aggregates via SUMIFS, and Don_gia_LD links VL/NC/MTC
    totals directly via SUMIFS (zero duplicate truth, zero invented DMTBA36 values).
    """
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, Protection
    from openpyxl.utils import get_column_letter
    from .xlsx_cache import inject_cached_formula_values

    wb = openpyxl.Workbook()
    inp = result["inputs"]
    load_s = result["load_summary"]
    elec = result["electrical"]
    struct = result["structural"]
    bom = result["bom"]
    budget_meta = result["budget"]
    xd_blocks = budget_meta["xd_blocks"]
    tb_blocks = budget_meta["tb_blocks"]
    proj_title = f"Công trình: {inp.get('project_name', 'Xây dựng mới Trạm Biến Áp')}"

    # Shared styles
    F_TITLE = Font(name="Times New Roman", size=13, bold=True, color="1B365D")
    F_SUB = Font(name="Times New Roman", size=11, bold=True, color="102A43")
    F_HEAD = Font(name="Times New Roman", size=10, bold=True, color="FFFFFF")
    F_SEC = Font(name="Times New Roman", size=10, bold=True, color="1B365D")
    F_BOLD = Font(name="Times New Roman", size=10, bold=True, color="000000")
    F_NORM = Font(name="Times New Roman", size=10, color="000000")
    F_INPUT = Font(name="Times New Roman", size=10, color="0000FF")
    F_INPUT_B = Font(name="Times New Roman", size=10, bold=True, color="0000FF")
    F_LINK = Font(name="Times New Roman", size=10, color="006400")
    F_LINK_B = Font(name="Times New Roman", size=10, bold=True, color="006400")
    F_NOTE = Font(name="Times New Roman", size=9, italic=True, color="475569")

    FILL_NAVY = PatternFill("solid", fgColor="1B365D")
    FILL_SEC = PatternFill("solid", fgColor="DCE6F1")
    FILL_TOT = PatternFill("solid", fgColor="FDE68A")
    FILL_ALT = PatternFill("solid", fgColor="F8FAFC")
    FILL_INPUT = PatternFill("solid", fgColor="FFF9C4")
    PROT_UNLOCK = Protection(locked=False)
    PROT_LOCK = Protection(locked=True)

    THIN = Side(border_style="thin", color="94A3B8")
    MED = Side(border_style="medium", color="1B365D")
    B_ALL = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
    B_TOT = Border(left=THIN, right=THIN, top=MED, bottom=MED)

    AL_C = Alignment(horizontal="center", vertical="center", wrap_text=True)
    AL_L = Alignment(horizontal="left", vertical="center", wrap_text=True)
    AL_R = Alignment(horizontal="right", vertical="center")

    NUM_VND = "#,##0"
    NUM_DEC = "#,##0.00"
    NUM_PCT = "0.00%"

    def fmt_qty_fmt(val: float) -> str:
        if abs(val - round(val)) < 1e-6:
            return "#,##0"
        if abs(val) < 1.0 or abs(val * 100 - round(val * 100)) > 1e-4:
            return "#,##0.000"
        return "#,##0.00"

    def setup_sheet(ws, col_widths: Dict[str, float], landscape: bool = True, fit_one_page: bool = False):
        ws.views.sheetView[0].showGridLines = True
        ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE if landscape else ws.ORIENTATION_PORTRAIT
        ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.page_margins.left = 0.4
        ws.page_margins.right = 0.4
        ws.page_margins.top = 0.45
        ws.page_margins.bottom = 0.45
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 1 if fit_one_page else 0
        for col, width in col_widths.items():
            ws.column_dimensions[col].width = width

    def style_header_row(ws, row_idx: int, headers: List[str]):
        ws.row_dimensions[row_idx].height = 28
        for c_idx, h in enumerate(headers, 1):
            cell = ws.cell(row_idx, c_idx, h)
            cell.fill = FILL_NAVY
            cell.font = F_HEAD
            cell.alignment = AL_C
            cell.border = B_ALL

    # Create all 21 sheets (17 existing tabs + 3 Data sheets + DM_HaoPhi_ChiTiet)
    ws_tdt = wb.active
    ws_tdt.title = "TDT"
    ws_th = wb.create_sheet("Tong hop")
    ws_xd = wb.create_sheet("XD")
    ws_tb = wb.create_sheet("TB")
    ws_dtld = wb.create_sheet("DT_LapDat")
    ws_dgld = wb.create_sheet("Don_gia_LD")
    ws_nc = wb.create_sheet("Nhan_cong")
    ws_mtc = wb.create_sheet("May_TC")
    ws_vc = wb.create_sheet("Van_Chuyen")
    ws_tt38 = wb.create_sheet("TT38-2026")
    ws_tv = wb.create_sheet("TV")
    ws_msld = wb.create_sheet("MS-LD")
    ws_mong = wb.create_sheet("ctiet mong-tdia")
    ws_tlxa = wb.create_sheet("TL_xa")
    ws_gia = wb.create_sheet("Gia_VTTB")
    ws_pt = wb.create_sheet("PTKTTC")
    # Note: Do_thi_phu_tai (sheet 17) is created below; tabs 18–20 are Data_* sheets

    # ==========================================================================
    # SHEET 15: Gia_VTTB (Bảng giá VTTB gốc EVNCPC — Editable Blue Inputs!)
    # ==========================================================================
    ws_gia["A1"] = "BẢNG GIÁ VẬT TƯ THIẾT BỊ GỐC (EVNCPC 2024–2026) — NGUỒN NHẬP GỐC DUY NHẤT"
    ws_gia["A1"].font = F_TITLE
    ws_gia["A2"] = "=TDT!$A$4"
    ws_gia["A2"].font = F_LINK_B
    ws_gia["A3"] = "Hướng dẫn: Ô NỀN VÀNG NHẠT (cột E, chữ xanh, đã mở khóa) là ô nhập đơn giá mua gốc — sửa tại đây lan tới MS-LD / ctiet mong-tdia → XD/TB → Tong hop → TDT!E15 (không có liên kết vòng)."
    ws_gia["A3"].font = F_NOTE
    style_header_row(ws_gia, 5, [
        "STT", "Mã VTTB", "Tên Vật tư - Thiết bị", "ĐVT", "Đơn giá gốc (VNĐ)",
        "Phân loại", "Nguồn giá / Căn cứ", "Kỳ / Ngày tham chiếu", "Ghi chú tác động"
    ])

    price_row_map: Dict[str, int] = {}
    gia_r = 6
    all_bom = [(x, "Phần Điện") for x in bom["electrical"]] + [(x, "Phần Xây dựng") for x in bom["civil"]]
    gia_date_tag = f"Kỳ {inp.get('wage_year') or 2026} (EVNCPC 2024–2026)"
    for idx, (item, grp) in enumerate(all_bom, 1):
        ws_gia.cell(gia_r, 1, idx).alignment = AL_C
        ws_gia.cell(gia_r, 2, item["code"]).alignment = AL_C
        ws_gia.cell(gia_r, 3, item["name"]).alignment = AL_L
        ws_gia.cell(gia_r, 4, item["unit"]).alignment = AL_C
        c_p = ws_gia.cell(gia_r, 5, item.get("catalog_price", item["unit_price"]))
        c_p.font = F_INPUT_B
        c_p.fill = FILL_INPUT
        c_p.number_format = NUM_VND
        c_p.alignment = AL_R
        ws_gia.cell(gia_r, 6, grp).alignment = AL_C
        ws_gia.cell(gia_r, 7, item.get("price_source") or "Danh mục giá EVNCPC / Báo giá 2024–2026").alignment = AL_L
        ws_gia.cell(gia_r, 8, gia_date_tag).alignment = AL_C
        ws_gia.cell(gia_r, 9, "Sửa cột E → MS-LD / ctiet mong-tdia → TDT").alignment = AL_L
        for col in range(1, 10):
            cell = ws_gia.cell(gia_r, col)
            if col != 5:
                cell.font = F_NOTE if col in (8, 9) else F_NORM
            cell.border = B_ALL
        price_row_map[item["id"]] = gia_r
        gia_r += 1
    # Note: Gia_VTTB VLP-TH-* rows (for DM_HaoPhi_ChiTiet VL links) will be appended right after unique_norm_items is built.
    gia_vlp_next_r = gia_r
    gia_vlp_row_map: Dict[str, int] = {}
    setup_sheet(ws_gia, {"A": 6, "B": 18, "C": 48, "D": 8, "E": 18, "F": 15, "G": 32, "H": 20, "I": 34})

    # ==========================================================================
    # SHEET 9: TL_xa (Trọng lượng cấu kiện thép & Tiếp địa mạ kẽm nhúng nóng)
    # ==========================================================================
    ws_tlxa["A1"] = "BẢNG TÍNH TRỌNG LƯỢNG CẤU KIỆN THÉP & HỆ TIẾP ĐỊA MẠ KẼM NHÚNG NÓNG"
    ws_tlxa["A1"].font = F_TITLE
    ws_tlxa["A2"] = "=TDT!$A$4"
    ws_tlxa["A2"].font = F_LINK_B
    style_header_row(ws_tlxa, 4, [
        "STT", "Tên cấu kiện xà / giá đỡ / tiếp địa", "Mã hiệu", "ĐVT",
        "KL chưa mạ (kg)", "Cắt vát đột lỗ (kg)", "KL sau mạ kẽm (kg)",
        "Quy cách / Công thức chi tiết", "SL bộ dùng", "KL áp dụng TBA (kg)"
    ])

    tlxa_galv_by_code = {arm["code"]: arm["mass_galv_kg"] for arm in CROSSARM_CATALOG.values()}
    used_arm_mult: Dict[str, int] = {}
    for it in bom["civil"]:
        if it["unit"] == "Kg" and it["code"] in tlxa_galv_by_code:
            base_galv = tlxa_galv_by_code[it["code"]]
            mult = max(1, int(excel_round(it["qty"] / base_galv, 0))) if base_galv > 0 else 1
            used_arm_mult[it["code"]] = used_arm_mult.get(it["code"], 0) + mult

    tlxa_row_map: Dict[str, int] = {}
    tx_r = 5
    tx_first_cross = tx_r
    for idx, (k, arm) in enumerate(CROSSARM_CATALOG.items(), 1):
        raw = arm["mass_raw_kg"]
        cut_loss = excel_round(max(0.1, raw * 0.015), 2)
        u_mult = used_arm_mult.get(arm["code"], 0)
        ws_tlxa.cell(tx_r, 1, idx).alignment = AL_C
        ws_tlxa.cell(tx_r, 2, arm["name"]).alignment = AL_L
        ws_tlxa.cell(tx_r, 3, arm["code"]).alignment = AL_C
        ws_tlxa.cell(tx_r, 4, "Kg").alignment = AL_C
        c_raw = ws_tlxa.cell(tx_r, 5, excel_round(raw + cut_loss, 2))
        c_raw.font = F_INPUT; c_raw.number_format = NUM_DEC; c_raw.alignment = AL_R
        c_cut = ws_tlxa.cell(tx_r, 6, cut_loss)
        c_cut.font = F_INPUT; c_cut.number_format = NUM_DEC; c_cut.alignment = AL_R
        # KL sau mạ = (KL thô - cắt vát) * hệ số mạ kẽm 1.04
        c_galv = ws_tlxa.cell(tx_r, 7, f"=ROUND((E{tx_r}-F{tx_r})*1.04,2)")
        c_galv.font = F_BOLD; c_galv.number_format = NUM_DEC; c_galv.alignment = AL_R
        ws_tlxa.cell(tx_r, 8, arm.get("profile", "")).alignment = AL_L
        c_mult = ws_tlxa.cell(tx_r, 9, u_mult)
        c_mult.number_format = '0;-0;"-"'
        c_mult.alignment = AL_C
        c_mult.font = F_INPUT_B if u_mult > 0 else F_NORM
        if u_mult > 0:
            c_mult.fill = FILL_INPUT
        c_used = ws_tlxa.cell(tx_r, 10, f"=ROUND(G{tx_r}*I{tx_r},2)")
        c_used.font = F_BOLD if u_mult > 0 else F_NORM
        c_used.number_format = NUM_DEC; c_used.alignment = AL_R
        for col in range(1, 11):
            ws_tlxa.cell(tx_r, col).border = B_ALL
            if col not in (5, 6, 7, 9, 10):
                ws_tlxa.cell(tx_r, col).font = F_BOLD if (col == 2 and u_mult > 0) else F_NORM
        tlxa_row_map[arm["code"]] = tx_r
        tx_r += 1
    tx_last_cat = tx_r - 1

    # Bổ sung các cấu kiện xà/giá đỡ theo Bộ bản vẽ mẫu 2026 (TBA-101..138) đang dùng trong cấu hình hiện tại
    sample_steel_idx = 0
    for it in bom["civil"]:
        if it["unit"] == "Kg" and it["code"] not in tlxa_row_map and it["id"].startswith("civil_sample_"):
            sample_steel_idx += 1
            m_galv = float(it["qty"])
            ws_tlxa.cell(tx_r, 1, f"M{sample_steel_idx}").alignment = AL_C
            ws_tlxa.cell(tx_r, 2, it["name"]).alignment = AL_L
            ws_tlxa.cell(tx_r, 3, it["code"]).alignment = AL_C
            ws_tlxa.cell(tx_r, 4, "Kg").alignment = AL_C
            c_raw = ws_tlxa.cell(tx_r, 5, m_galv)
            c_raw.font = F_INPUT; c_raw.number_format = NUM_DEC; c_raw.alignment = AL_R
            c_cut = ws_tlxa.cell(tx_r, 6, 0.0)
            c_cut.font = F_INPUT; c_cut.number_format = NUM_DEC; c_cut.alignment = AL_R
            c_galv = ws_tlxa.cell(tx_r, 7, f"=ROUND(E{tx_r}-F{tx_r},2)")
            c_galv.font = F_BOLD; c_galv.number_format = NUM_DEC; c_galv.alignment = AL_R
            ws_tlxa.cell(tx_r, 8, it.get("note", "Theo bộ bản vẽ mẫu 2026")).alignment = AL_L
            c_mult = ws_tlxa.cell(tx_r, 9, 1)
            c_mult.font = F_INPUT_B; c_mult.fill = FILL_INPUT; c_mult.alignment = AL_C; c_mult.number_format = "0"
            c_used = ws_tlxa.cell(tx_r, 10, f"=ROUND(G{tx_r}*I{tx_r},2)")
            c_used.font = F_BOLD; c_used.number_format = NUM_DEC; c_used.alignment = AL_R
            for col in range(1, 11):
                ws_tlxa.cell(tx_r, col).border = B_ALL
                if col in (1, 2, 3, 4, 8):
                    ws_tlxa.cell(tx_r, col).font = F_BOLD if col == 2 else F_NORM
            tlxa_row_map[it["code"]] = tx_r
            tlxa_galv_by_code[it["code"]] = m_galv
            tx_r += 1

    # Chụp đầu cột nối dài ngọn (nếu được bật)
    r_tl_cap: Optional[int] = None
    pole_cap_info = struct.get("pole_cap") or {}
    if pole_cap_info.get("enabled") and pole_cap_info.get("count", 0) > 0:
        cap_type = pole_cap_info.get("type", "pipe_d219")
        cap_cat = POLE_CAP_CATALOG.get(cap_type, POLE_CAP_CATALOG["pipe_d219"])
        cap_h = float(pole_cap_info.get("height_m", 1.5))
        cap_cnt = int(pole_cap_info.get("count", 1))
        r_tl_cap = tx_r
        ws_tlxa.cell(tx_r, 1, "B1").alignment = AL_C
        ws_tlxa.cell(tx_r, 2, f"{cap_cat['name']} (nối cao +{cap_h:g}m)").alignment = AL_L
        ws_tlxa.cell(tx_r, 3, f"{cap_cat['code']}-{cap_h:g}M").alignment = AL_C
        ws_tlxa.cell(tx_r, 4, "Kg").alignment = AL_C
        c_cap_raw = ws_tlxa.cell(tx_r, 5, f"={cap_cat['base_clamp_kg']}+({cap_h}+{cap_cat['sleeve_m']})*{cap_cat['steel_kg_per_m']}")
        c_cap_raw.font = F_NORM; c_cap_raw.number_format = NUM_DEC; c_cap_raw.alignment = AL_R
        c_cap_cut = ws_tlxa.cell(tx_r, 6, 0)
        c_cap_cut.font = F_INPUT; c_cap_cut.number_format = NUM_DEC; c_cap_cut.alignment = AL_R
        c_cap_galv = ws_tlxa.cell(tx_r, 7, f"=ROUND((E{tx_r}-F{tx_r})*1.04,2)")
        c_cap_galv.font = F_BOLD; c_cap_galv.number_format = NUM_DEC; c_cap_galv.alignment = AL_R
        ws_tlxa.cell(tx_r, 8, f"Bản mã {cap_cat['base_clamp_kg']}kg + ({cap_h:g}+{cap_cat['sleeve_m']}m lồng)×{cap_cat['steel_kg_per_m']}kg/m × 1.04").alignment = AL_L
        c_cap_m = ws_tlxa.cell(tx_r, 9, cap_cnt)
        c_cap_m.font = F_INPUT_B; c_cap_m.fill = FILL_INPUT; c_cap_m.alignment = AL_C; c_cap_m.number_format = "0"
        c_cap_u = ws_tlxa.cell(tx_r, 10, f"=ROUND(G{tx_r}*I{tx_r},2)")
        c_cap_u.font = F_BOLD; c_cap_u.number_format = NUM_DEC; c_cap_u.alignment = AL_R
        for col in range(1, 11):
            ws_tlxa.cell(tx_r, col).border = B_ALL
            if col in (1, 2, 3, 4, 8):
                ws_tlxa.cell(tx_r, col).font = F_BOLD if col == 2 else F_NORM
        tx_r += 1
    tx_last_cross = tx_r - 1

    # Cộng I: Xà thép, giá đỡ & chụp đầu cột
    r_tl_cross_tot = tx_r
    ws_tlxa.cell(r_tl_cross_tot, 2, "CỘNG PHẦN I: THÉP HÌNH XÀ, GIÁ ĐỠ & CHỤP ĐẦU CỘT ÁP DỤNG").font = F_BOLD
    c_ctot = ws_tlxa.cell(r_tl_cross_tot, 10, f"=ROUND(SUM(J{tx_first_cross}:J{tx_last_cross}),2)")
    c_ctot.number_format = NUM_DEC; c_ctot.alignment = AL_R
    for col in range(1, 11):
        ws_tlxa.cell(r_tl_cross_tot, col).fill = FILL_TOT
        ws_tlxa.cell(r_tl_cross_tot, col).border = B_TOT
        if col != 10:
            ws_tlxa.cell(r_tl_cross_tot, col).font = F_BOLD

    # PHẦN II: Tính khối lượng thép hệ tiếp địa bằng CÔNG THỨC (không gõ cứng)
    tx_r = r_tl_cross_tot + 2
    g_info = struct.get("grounding") or {}
    g_code = g_info.get("type", "LR-6")
    g_spec = GROUNDING_CATALOG.get(g_code, GROUNDING_CATALOG["SHARED"])
    g_active = 1 if (g_code != "SHARED" and (g_spec["rod_count"] > 0 or g_spec["wire_len_m"] > 0)) else 0
    ws_tlxa.cell(tx_r, 1, "II").alignment = AL_C
    ws_tlxa.cell(tx_r, 2, f"PHẦN II: TÍNH THÉP MẠ KẼM HỆ TIẾP ĐỊA ({g_spec['code']}) BẰNG CÔNG THỨC").font = F_SEC
    ws_tlxa.merge_cells(start_row=tx_r, start_column=2, end_row=tx_r, end_column=10)
    for col in range(1, 11):
        ws_tlxa.cell(tx_r, col).fill = FILL_SEC; ws_tlxa.cell(tx_r, col).border = B_ALL
        if col == 1:
            ws_tlxa.cell(tx_r, col).font = F_SEC
    tx_r += 1
    r_gnd_first = tx_r
    rod_cnt = g_spec["rod_count"]
    rod_len = g_spec["rod_len_m"]
    rod_kg_m = g_spec.get("rod_kg_m", 5.72)
    rod_galv = g_spec.get("rod_galv_factor", 1.04)
    ws_tlxa.cell(tx_r, 1, "TĐ1").alignment = AL_C
    ws_tlxa.cell(tx_r, 2, f"Cọc tiếp địa thép góc {g_spec.get('rod_profile', 'L63x63x6')} (L={rod_len:g}m × {rod_cnt} cọc)").alignment = AL_L
    ws_tlxa.cell(tx_r, 3, "COC-L63x6").alignment = AL_C
    ws_tlxa.cell(tx_r, 4, "Kg").alignment = AL_C
    c_gr_e = ws_tlxa.cell(tx_r, 5, f"=ROUND({rod_cnt}*{rod_len}*{rod_kg_m},2)")
    c_gr_e.font = F_NORM; c_gr_e.number_format = NUM_DEC; c_gr_e.alignment = AL_R
    c_gr_f = ws_tlxa.cell(tx_r, 6, 0)
    c_gr_f.font = F_INPUT; c_gr_f.number_format = NUM_DEC; c_gr_f.alignment = AL_R
    c_gr_g = ws_tlxa.cell(tx_r, 7, f"=ROUND((E{tx_r}-F{tx_r})*{rod_galv},2)")
    c_gr_g.font = F_BOLD; c_gr_g.number_format = NUM_DEC; c_gr_g.alignment = AL_R
    ws_tlxa.cell(tx_r, 8, f"{rod_cnt} cọc × {rod_len:g}m × {rod_kg_m:g} kg/m (hệ số mạ {rod_galv:g})").alignment = AL_L
    c_gr_i = ws_tlxa.cell(tx_r, 9, g_active if rod_cnt > 0 else 0)
    c_gr_i.font = F_INPUT_B if g_active else F_NORM; c_gr_i.fill = FILL_INPUT if g_active else PatternFill(); c_gr_i.alignment = AL_C; c_gr_i.number_format = '0;-0;"-"'
    c_gr_j = ws_tlxa.cell(tx_r, 10, f"=ROUND(G{tx_r}*I{tx_r},2)")
    c_gr_j.font = F_BOLD; c_gr_j.number_format = NUM_DEC; c_gr_j.alignment = AL_R
    for col in range(1, 11):
        ws_tlxa.cell(tx_r, col).border = B_ALL
        if col in (1, 2, 3, 4, 8):
            ws_tlxa.cell(tx_r, col).font = F_NORM
    tx_r += 1

    wire_len = g_spec["wire_len_m"]
    wire_kg_m = g_spec.get("wire_kg_m", 0.89)
    wire_galv = g_spec.get("wire_galv_factor", 1.0)
    ws_tlxa.cell(tx_r, 1, "TĐ2").alignment = AL_C
    ws_tlxa.cell(tx_r, 2, f"Dây nối tiếp địa {g_spec.get('wire_profile', 'Thép tròn Φ12 mạ kẽm')} ({wire_len:g}m)").alignment = AL_L
    ws_tlxa.cell(tx_r, 3, "THEP-D12").alignment = AL_C
    ws_tlxa.cell(tx_r, 4, "Kg").alignment = AL_C
    c_gw_e = ws_tlxa.cell(tx_r, 5, f"=ROUND({wire_len}*{wire_kg_m},2)")
    c_gw_e.font = F_NORM; c_gw_e.number_format = NUM_DEC; c_gw_e.alignment = AL_R
    c_gw_f = ws_tlxa.cell(tx_r, 6, 0)
    c_gw_f.font = F_INPUT; c_gw_f.number_format = NUM_DEC; c_gw_f.alignment = AL_R
    c_gw_g = ws_tlxa.cell(tx_r, 7, f"=ROUND((E{tx_r}-F{tx_r})*{wire_galv},2)")
    c_gw_g.font = F_BOLD; c_gw_g.number_format = NUM_DEC; c_gw_g.alignment = AL_R
    ws_tlxa.cell(tx_r, 8, f"{wire_len:g}m × {wire_kg_m:g} kg/m (hệ số mạ {wire_galv:g})").alignment = AL_L
    c_gw_i = ws_tlxa.cell(tx_r, 9, g_active if wire_len > 0 else 0)
    c_gw_i.font = F_INPUT_B if g_active else F_NORM; c_gw_i.fill = FILL_INPUT if g_active else PatternFill(); c_gw_i.alignment = AL_C; c_gw_i.number_format = '0;-0;"-"'
    c_gw_j = ws_tlxa.cell(tx_r, 10, f"=ROUND(G{tx_r}*I{tx_r},2)")
    c_gw_j.font = F_BOLD; c_gw_j.number_format = NUM_DEC; c_gw_j.alignment = AL_R
    for col in range(1, 11):
        ws_tlxa.cell(tx_r, col).border = B_ALL
        if col in (1, 2, 3, 4, 8):
            ws_tlxa.cell(tx_r, col).font = F_NORM
    tx_r += 1

    aux_kg = excel_round(g_spec.get("aux_steel_kg", 0.0), 2)
    if aux_kg > 0:
        ws_tlxa.cell(tx_r, 1, "TĐ3").alignment = AL_C
        ws_tlxa.cell(tx_r, 2, g_spec.get("aux_desc") or "Phụ kiện nối góc & bu-lông tiếp địa mạ kẽm").alignment = AL_L
        ws_tlxa.cell(tx_r, 3, "PK-TD").alignment = AL_C
        ws_tlxa.cell(tx_r, 4, "Kg").alignment = AL_C
        c_ga_e = ws_tlxa.cell(tx_r, 5, aux_kg)
        c_ga_e.font = F_INPUT; c_ga_e.number_format = NUM_DEC; c_ga_e.alignment = AL_R
        c_ga_f = ws_tlxa.cell(tx_r, 6, 0)
        c_ga_f.font = F_INPUT; c_ga_f.number_format = NUM_DEC; c_ga_f.alignment = AL_R
        c_ga_g = ws_tlxa.cell(tx_r, 7, f"=ROUND(E{tx_r}-F{tx_r},2)")
        c_ga_g.font = F_BOLD; c_ga_g.number_format = NUM_DEC; c_ga_g.alignment = AL_R
        ws_tlxa.cell(tx_r, 8, "Tấm nối, kẹp cực & bu-lông M12").alignment = AL_L
        c_ga_i = ws_tlxa.cell(tx_r, 9, g_active)
        c_ga_i.font = F_INPUT_B; c_ga_i.fill = FILL_INPUT; c_ga_i.alignment = AL_C; c_ga_i.number_format = "0"
        c_ga_j = ws_tlxa.cell(tx_r, 10, f"=ROUND(G{tx_r}*I{tx_r},2)")
        c_ga_j.font = F_BOLD; c_ga_j.number_format = NUM_DEC; c_ga_j.alignment = AL_R
        for col in range(1, 11):
            ws_tlxa.cell(tx_r, col).border = B_ALL
            if col in (1, 2, 3, 4, 8):
                ws_tlxa.cell(tx_r, col).font = F_NORM
        tx_r += 1
    r_gnd_last = tx_r - 1

    r_tl_gnd_tot = tx_r
    ws_tlxa.cell(r_tl_gnd_tot, 2, f"CỘNG PHẦN II: THÉP MẠ KẼM HỆ TIẾP ĐỊA ({g_spec['code']})").font = F_BOLD
    c_gtot = ws_tlxa.cell(r_tl_gnd_tot, 10, f"=ROUND(SUM(J{r_gnd_first}:J{r_gnd_last}),2)")
    c_gtot.number_format = NUM_DEC; c_gtot.alignment = AL_R
    for col in range(1, 11):
        ws_tlxa.cell(r_tl_gnd_tot, col).fill = FILL_TOT
        ws_tlxa.cell(r_tl_gnd_tot, col).border = B_TOT
        if col != 10:
            ws_tlxa.cell(r_tl_gnd_tot, col).font = F_BOLD
    tx_r += 1

    r_tl_grand = tx_r
    ws_tlxa.cell(r_tl_grand, 2, "TỔNG CỘNG KHỐI LƯỢNG THÉP MẠ KẼM TOÀN TRẠM (PHẦN I + PHẦN II)").font = F_BOLD
    c_grtot = ws_tlxa.cell(r_tl_grand, 10, f"=ROUND(J{r_tl_cross_tot}+J{r_tl_gnd_tot},2)")
    c_grtot.number_format = NUM_DEC; c_grtot.alignment = AL_R
    for col in range(1, 11):
        ws_tlxa.cell(r_tl_grand, col).fill = FILL_TOT
        ws_tlxa.cell(r_tl_grand, col).border = B_TOT
        ws_tlxa.cell(r_tl_grand, col).font = F_BOLD
    tx_r += 1

    ws_tlxa.cell(tx_r, 2, "Tham chiếu (không gộp mạ kẽm): Cốt thép móng cột CB300 & Tổng 18 mẫu xà thư viện").font = F_NOTE
    c_rb = ws_tlxa.cell(tx_r, 10, excel_round(struct.get("rebar_fnd_kg", 0.0), 2))
    c_rb.font = F_NOTE; c_rb.number_format = NUM_DEC; c_rb.alignment = AL_R
    c_ref_cat = ws_tlxa.cell(tx_r, 7, f"=ROUND(SUM(G{tx_first_cross}:G{tx_last_cat}),2)")
    c_ref_cat.font = F_NOTE; c_ref_cat.number_format = NUM_DEC; c_ref_cat.alignment = AL_R
    ws_tlxa.cell(tx_r, 8, "Cột G: Tổng 18 mẫu thư viện (chỉ tham khảo) | Cột J: Thép móng CB300").font = F_NOTE
    setup_sheet(ws_tlxa, {"A": 6, "B": 44, "C": 16, "D": 7, "E": 14, "F": 15, "G": 16, "H": 40, "I": 12, "J": 18})

    # ==========================================================================
    # SHEET 12: MS-LD (Chi tiết Mua sắm & Lắp đặt Thiết bị & Vật liệu Điện)
    # ==========================================================================
    ws_msld["A1"] = "BẢNG CHI TIẾT MUA SẮM VẬT TƯ - THIẾT BỊ ĐIỆN (MS-LD)"
    ws_msld["A1"].font = F_TITLE
    ws_msld["A2"] = "=TDT!$A$4"
    ws_msld["A2"].font = F_LINK_B
    ws_msld["A3"] = 'Hướng dẫn: Ô NỀN VÀNG NHẠT (cột E khối lượng, cột F "Tồn kho"/"Mua mới") là ô nhập thông số (đã mở khóa) — sửa trực tiếp để tự tính lại Dự toán & Nhân công; ô công thức không sửa trực tiếp.'
    ws_msld["A3"].font = F_NOTE
    style_header_row(ws_msld, 5, [
        "STT", "Mã hiệu", "Tên Vật tư - Thiết bị Điện", "ĐVT", "Khối lượng",
        "Nguồn (Tồn kho / Mua mới)", "Đơn giá gốc (VNĐ)", "Đơn giá áp dụng (VNĐ)",
        "Thành tiền thực chi (VNĐ)", "Thành tiền mua mới 100% (VNĐ)"
    ])

    tb_items = [x for x in bom["electrical"] if x["category"] == "TB"]
    vl_items = [x for x in bom["electrical"] if x["category"] == "VL"]
    msld_row_map: Dict[str, int] = {}

    def write_msld_block(start_r: int, sec_label: str, items: List[Dict[str, Any]]) -> Tuple[int, int]:
        ws_msld.cell(start_r, 1, sec_label).font = F_SEC
        ws_msld.merge_cells(start_row=start_r, start_column=1, end_row=start_r, end_column=10)
        for col in range(1, 11):
            ws_msld.cell(start_r, col).fill = FILL_SEC
            ws_msld.cell(start_r, col).border = B_ALL
        r = start_r + 1
        first_data = r
        for i, it in enumerate(items, 1):
            g_row = price_row_map[it["id"]]
            msld_row_map[it["id"]] = r
            ws_msld.cell(r, 1, i).alignment = AL_C
            ws_msld.cell(r, 2, it["code"]).alignment = AL_C
            ws_msld.cell(r, 3, it["name"]).alignment = AL_L
            ws_msld.cell(r, 4, it["unit"]).alignment = AL_C
            c_qty = ws_msld.cell(r, 5, it["qty"])
            c_qty.font = F_INPUT; c_qty.alignment = AL_R; c_qty.number_format = fmt_qty_fmt(it["qty"])
            c_src = ws_msld.cell(r, 6, "Tồn kho" if it["is_stock"] else "Mua mới")
            c_src.font = F_INPUT_B; c_src.fill = FILL_INPUT; c_src.alignment = AL_C
            c_g = ws_msld.cell(r, 7, f"=Gia_VTTB!E{g_row}")
            c_g.font = F_LINK; c_g.alignment = AL_R; c_g.number_format = NUM_VND
            c_app = ws_msld.cell(r, 8, f'=IF(F{r}="Tồn kho",0,G{r})')
            c_app.font = F_NORM; c_app.alignment = AL_R; c_app.number_format = NUM_VND
            c_tot = ws_msld.cell(r, 9, f"=ROUND(E{r}*H{r},0)")
            c_tot.font = F_BOLD; c_tot.alignment = AL_R; c_tot.number_format = NUM_VND
            c_new = ws_msld.cell(r, 10, f"=ROUND(E{r}*G{r},0)")
            c_new.font = F_NORM; c_new.alignment = AL_R; c_new.number_format = NUM_VND
            for col in range(1, 11):
                ws_msld.cell(r, col).border = B_ALL
                if col in (1, 2, 3, 4):
                    ws_msld.cell(r, col).font = F_NORM
            r += 1
        last_data = r - 1
        ws_msld.cell(r, 3, f"Cộng {sec_label}").font = F_BOLD
        c_sum1 = ws_msld.cell(r, 9, f"=SUM(I{first_data}:I{last_data})" if last_data >= first_data else 0)
        c_sum2 = ws_msld.cell(r, 10, f"=SUM(J{first_data}:J{last_data})" if last_data >= first_data else 0)
        c_sum1.number_format = NUM_VND; c_sum2.number_format = NUM_VND
        c_sum1.alignment = AL_R; c_sum2.alignment = AL_R
        for col in range(1, 11):
            ws_msld.cell(r, col).fill = FILL_TOT
            ws_msld.cell(r, col).font = F_BOLD
            ws_msld.cell(r, col).border = B_TOT
        return r, r + 2

    msld_tb_tot_row, next_r = write_msld_block(
        6,
        "A. PHẦN THIẾT BỊ — TỜ TRÌNH 273/QLĐT NGÀY 23/11/2026 (MBA, TU/TI, FCO/ATM, chống sét, DÂY DẪN ĐIỆN, CÁP ĐIỆN, cách điện, phụ kiện đường dây/TBA gồm ĐẦU CỐT, tủ trọn bộ → Sheet TB)",
        tb_items,
    )
    msld_vl_tot_row, _ = write_msld_block(
        next_r,
        "B. PHẦN VẬT TƯ — TỜ TRÌNH 273/QLĐT NGÀY 23/11/2026 (Nắp chụp, ống HDPE/Φ105 + đai thép, tiếp địa, biển báo → Sheet XD)",
        vl_items,
    )
    setup_sheet(ws_msld, {"A": 6, "B": 17, "C": 46, "D": 8, "E": 11, "F": 16, "G": 16, "H": 16, "I": 18, "J": 18})

    # ==========================================================================
    # SHEET 13: ctiet mong-tdia (Chi tiết Xây dựng: Cột, Xà mạ kẽm, Móng, Tiếp địa)
    # ==========================================================================
    ws_mong["A1"] = "BẢNG CHI TIẾT PHẦN XÂY DỰNG (CỘT BTLT, XÀ MẠ KẼM, MÓNG, TIẾP ĐỊA)"
    ws_mong["A1"].font = F_TITLE
    ws_mong["A2"] = "=TDT!$A$4"
    ws_mong["A2"].font = F_LINK_B
    style_header_row(ws_mong, 4, [
        "STT", "Mã hiệu", "Hạng mục Xây dựng", "ĐVT", "Khối lượng",
        "Nguồn", "Đơn giá gốc (VNĐ)", "Đơn giá áp dụng (VNĐ)",
        "Thành tiền thực chi (VNĐ)", "Thành tiền mua mới 100% (VNĐ)", "Ghi chú quy cách"
    ])
    tlxa_galv_by_code = {arm["code"]: arm["mass_galv_kg"] for arm in CROSSARM_CATALOG.values()}
    mong_row_map: Dict[str, int] = {}
    mong_arm_rows: List[int] = []
    m_r = 5
    m_first = m_r
    for i, it in enumerate(bom["civil"], 1):
        g_row = price_row_map[it["id"]]
        mong_row_map[it["id"]] = m_r
        ws_mong.cell(m_r, 1, i).alignment = AL_C
        ws_mong.cell(m_r, 2, it["code"]).alignment = AL_C
        ws_mong.cell(m_r, 3, it["name"]).alignment = AL_L
        ws_mong.cell(m_r, 4, it["unit"]).alignment = AL_C
        # Link crossarm steel weight directly from TL_xa sheet (supporting multi-set qty e.g. 2x CDGC)
        if it["unit"] == "Kg" and it["code"] in tlxa_row_map:
            mong_arm_rows.append(m_r)
            base_galv = tlxa_galv_by_code.get(it["code"], it["qty"])
            mult = max(1, int(excel_round(it["qty"] / base_galv, 0))) if base_galv > 0 else 1
            f_qty = f"=ROUND(TL_xa!G{tlxa_row_map[it['code']]}*{mult},2)" if mult > 1 else f"=TL_xa!G{tlxa_row_map[it['code']]}"
            c_qty = ws_mong.cell(m_r, 5, f_qty)
            c_qty.font = F_LINK
        elif it["id"] == "civil_pole_cap" and r_tl_cap is not None:
            mong_arm_rows.append(m_r)
            c_qty = ws_mong.cell(m_r, 5, f"=TL_xa!J{r_tl_cap}")
            c_qty.font = F_LINK
        else:
            if it["unit"] == "Kg":
                mong_arm_rows.append(m_r)
            c_qty = ws_mong.cell(m_r, 5, it["qty"])
            c_qty.font = F_INPUT
        c_qty.alignment = AL_R; c_qty.number_format = fmt_qty_fmt(it["qty"])
        c_src = ws_mong.cell(m_r, 6, "Tồn kho" if it["is_stock"] else "Mua mới")
        c_src.font = F_INPUT_B; c_src.fill = FILL_INPUT; c_src.alignment = AL_C
        c_g = ws_mong.cell(m_r, 7, f"=Gia_VTTB!E{g_row}")
        c_g.font = F_LINK; c_g.alignment = AL_R; c_g.number_format = NUM_VND
        c_app = ws_mong.cell(m_r, 8, f'=IF(F{m_r}="Tồn kho",0,G{m_r})')
        c_app.font = F_NORM; c_app.alignment = AL_R; c_app.number_format = NUM_VND
        c_tot = ws_mong.cell(m_r, 9, f"=ROUND(E{m_r}*H{m_r},0)")
        c_tot.font = F_BOLD; c_tot.alignment = AL_R; c_tot.number_format = NUM_VND
        c_new = ws_mong.cell(m_r, 10, f"=ROUND(E{m_r}*G{m_r},0)")
        c_new.font = F_NORM; c_new.alignment = AL_R; c_new.number_format = NUM_VND
        ws_mong.cell(m_r, 11, it.get("note", "")).alignment = AL_L
        for col in range(1, 12):
            ws_mong.cell(m_r, col).border = B_ALL
            if col in (1, 2, 3, 4, 11):
                ws_mong.cell(m_r, col).font = F_NORM
        m_r += 1
    m_last = m_r - 1
    mong_tot_row = m_r
    ws_mong.cell(mong_tot_row, 3, "TỔNG CỘNG VẬT LIỆU PHẦN XÂY DỰNG (Đưa sang Sheet XD)").font = F_BOLD
    c_ms1 = ws_mong.cell(mong_tot_row, 9, f"=SUM(I{m_first}:I{m_last})" if m_last >= m_first else 0)
    c_ms2 = ws_mong.cell(mong_tot_row, 10, f"=SUM(J{m_first}:J{m_last})" if m_last >= m_first else 0)
    c_ms1.number_format = NUM_VND; c_ms2.number_format = NUM_VND
    c_ms1.alignment = AL_R; c_ms2.alignment = AL_R
    for col in range(1, 12):
        ws_mong.cell(mong_tot_row, col).fill = FILL_TOT
        ws_mong.cell(mong_tot_row, col).font = F_BOLD
        ws_mong.cell(mong_tot_row, col).border = B_TOT

    # Bảng tổng hợp kiểm chứng khối lượng thép toàn trạm ngay dưới ctiet mong-tdia (không gõ cứng!)
    sr = mong_tot_row + 2
    ws_mong.cell(sr, 2, "TỔNG HỢP KHỐI LƯỢNG THÉP MẠ KẼM TOÀN TRẠM (LIÊN KẾT CÔNG THỨC 100%)").font = F_SEC
    ws_mong.merge_cells(start_row=sr, start_column=2, end_row=sr, end_column=11)
    for col in range(1, 12):
        ws_mong.cell(sr, col).fill = FILL_SEC; ws_mong.cell(sr, col).border = B_ALL
    sr += 1
    style_header_row(ws_mong, sr, [
        "STT", "Mã", "Thành phần khối lượng thép", "ĐVT",
        "KL bảng tính (kg)", "Nguồn kiểm chứng", "KL sheet TL_xa (kg)", "Chênh lệch (kg)", "", "", "Ghi chú công thức"
    ])
    sr += 1
    r_mong_cross = sr
    arm_sum_expr = "+".join(f"E{rr}" for rr in mong_arm_rows) if mong_arm_rows else "0"
    ws_mong.cell(sr, 1, "1").alignment = AL_C
    ws_mong.cell(sr, 2, "XA-GD").alignment = AL_C
    ws_mong.cell(sr, 3, "Thép kết cấu xà, giá đỡ & chụp đầu cột mạ kẽm (tổng các dòng ĐVT=Kg)").alignment = AL_L
    ws_mong.cell(sr, 4, "Kg").alignment = AL_C
    c_mc1 = ws_mong.cell(sr, 5, f"=ROUND({arm_sum_expr},2)")
    c_mc1.font = F_BOLD; c_mc1.number_format = NUM_DEC; c_mc1.alignment = AL_R
    ws_mong.cell(sr, 6, "TL_xa (Phần I)").alignment = AL_C
    c_mc2 = ws_mong.cell(sr, 7, f"=TL_xa!J{r_tl_cross_tot}")
    c_mc2.font = F_LINK; c_mc2.number_format = NUM_DEC; c_mc2.alignment = AL_R
    c_mc3 = ws_mong.cell(sr, 8, f"=ROUND(E{sr}-G{sr},2)")
    c_mc3.font = F_BOLD; c_mc3.number_format = NUM_DEC; c_mc3.alignment = AL_R
    ws_mong.cell(sr, 11, "Dùng cho ĐM lắp đặt xà TT36 (DT_LapDat)").alignment = AL_L
    for col in range(1, 12):
        ws_mong.cell(sr, col).border = B_ALL
        if col in (1, 2, 3, 4, 6, 11):
            ws_mong.cell(sr, col).font = F_NORM

    sr += 1
    r_mong_gnd = sr
    ws_mong.cell(sr, 1, "2").alignment = AL_C
    ws_mong.cell(sr, 2, g_spec["code"]).alignment = AL_C
    ws_mong.cell(sr, 3, f"Thép mạ kẽm hệ tiếp địa {g_spec['code']} (cọc + dây Φ12 tính ở TL_xa)").alignment = AL_L
    ws_mong.cell(sr, 4, "Kg").alignment = AL_C
    c_mg1 = ws_mong.cell(sr, 5, f"=TL_xa!J{r_tl_gnd_tot}")
    c_mg1.font = F_LINK_B; c_mg1.number_format = NUM_DEC; c_mg1.alignment = AL_R
    ws_mong.cell(sr, 6, "TL_xa (Phần II)").alignment = AL_C
    c_mg2 = ws_mong.cell(sr, 7, f"=TL_xa!J{r_tl_gnd_tot}")
    c_mg2.font = F_LINK; c_mg2.number_format = NUM_DEC; c_mg2.alignment = AL_R
    c_mg3 = ws_mong.cell(sr, 8, f"=ROUND(E{sr}-G{sr},2)")
    c_mg3.font = F_BOLD; c_mg3.number_format = NUM_DEC; c_mg3.alignment = AL_R
    ws_mong.cell(sr, 11, f"Công thức: {g_spec['rod_count']}×{g_spec['rod_len_m']:g}m×{g_spec.get('rod_kg_m', 5.72)}×{g_spec.get('rod_galv_factor', 1.04)} + {g_spec['wire_len_m']:g}m×{g_spec.get('wire_kg_m', 0.89)}").alignment = AL_L
    for col in range(1, 12):
        ws_mong.cell(sr, col).border = B_ALL
        if col in (1, 2, 3, 4, 6, 11):
            ws_mong.cell(sr, col).font = F_NORM

    sr += 1
    r_mong_steel_tot = sr
    ws_mong.cell(sr, 1, "∑").alignment = AL_C
    ws_mong.cell(sr, 2, "THÉP MK").alignment = AL_C
    ws_mong.cell(sr, 3, "TỔNG THÉP MẠ KẼM TOÀN TRẠM (1 + 2 → Link Van_Chuyen)").alignment = AL_L
    ws_mong.cell(sr, 4, "Kg").alignment = AL_C
    c_mt1 = ws_mong.cell(sr, 5, f"=ROUND(E{r_mong_cross}+E{r_mong_gnd},2)")
    c_mt1.number_format = NUM_DEC; c_mt1.alignment = AL_R
    ws_mong.cell(sr, 6, "Khớp TL_xa 100%").alignment = AL_C
    c_mt2 = ws_mong.cell(sr, 7, f"=TL_xa!J{r_tl_grand}")
    c_mt2.number_format = NUM_DEC; c_mt2.alignment = AL_R
    c_mt3 = ws_mong.cell(sr, 8, f"=ROUND(E{sr}-G{sr},2)")
    c_mt3.number_format = NUM_DEC; c_mt3.alignment = AL_R
    ws_mong.cell(sr, 11, "Chia 1000 sang tấn ở Sheet Van_Chuyen").alignment = AL_L
    for col in range(1, 12):
        ws_mong.cell(sr, col).fill = FILL_TOT
        ws_mong.cell(sr, col).font = F_BOLD
        ws_mong.cell(sr, col).border = B_TOT

    sr += 1
    r_mong_rebar_ref = sr
    ws_mong.cell(sr, 3, "Tham chiếu: Cốt thép móng bê tông cột CB300 (không gộp thép mạ kẽm)").font = F_NOTE
    c_mr = ws_mong.cell(sr, 5, excel_round(struct.get("rebar_fnd_kg", 0.0), 2))
    c_mr.font = F_LINK; c_mr.number_format = NUM_DEC; c_mr.alignment = AL_R
    ws_mong.cell(sr, 4, "Kg").alignment = AL_C

    # Bảng tổng hợp khối lượng móng cột (liên kết sống sang Van_Chuyen: BT lót/móng/chèn, đất đào thừa, ván khuôn)
    fnd_sp = struct.get("foundation_spec") or {}
    fnd_vols = struct.get("foundation_volumes") or {}
    sr += 2
    ws_mong.cell(sr, 2, f"BẢNG TỔNG HỢP KHỐI LƯỢNG MÓNG CỘT — {fnd_sp.get('display_code', 'MT-1')} ({fnd_sp.get('method_label', '')})").font = F_SEC
    ws_mong.merge_cells(start_row=sr, start_column=2, end_row=sr, end_column=11)
    for col in range(1, 12):
        ws_mong.cell(sr, col).fill = FILL_SEC; ws_mong.cell(sr, col).border = B_ALL
    sr += 1
    style_header_row(ws_mong, sr, [
        "STT", "Mã ĐM / Ký hiệu", "Thành phần khối lượng móng cột & tiếp địa", "ĐVT",
        "Khối lượng", "Quy cách / Ghi chú", "", "", "", "", "Nguồn tham chiếu"
    ])
    sr += 1
    fnd_vol_rows_spec = [
        ("exc_fnd", "AB.25102 / TC", "Đào hố móng cột (a×b×h)", "m³", fnd_vols.get("exc_fnd_m3", 0.0), f"KT {fnd_sp.get('length_mm', 0)/1000:g}×{fnd_sp.get('width_mm', 0)/1000:g}×{fnd_sp.get('depth_mm', 0)/1000:g}m × {struct.get('foundation_qty', 0)} móng", fnd_sp.get("source", "")),
        ("bt_lot", "AF.11111 / vcbtl-100-4x6", "Bê tông lót móng M100 đá 4×6", "m³", fnd_vols.get("bt_lot_m3", 0.0), "Đưa sang DT_LapDat & Van_Chuyen", "Sheet ddat / 9-2026"),
        ("bt_mong", "AF.11216 / vcbtm-150-2x4", "Bê tông móng M150 đá 2×4", "m³", fnd_vols.get("bt_mong_m3", 0.0), "Đưa sang DT_LapDat & Van_Chuyen", "Sheet ddat / 9-2026"),
        ("bt_chen", "AF.11213 / vcbtm-200-1x2", "Bê tông chèn gốc cột M200 đá 1×2", "m³", fnd_vols.get("bt_chen_m3", 0.0), "Đưa sang DT_LapDat & Van_Chuyen", "Sheet ddat / 9-2026"),
        ("rebar_fnd", "AF.61110", "Cốt thép móng (φ<10 CB240-T, φ≥10 CB300-V)", "Kg", fnd_vols.get("rebar_fnd_kg", 0.0), "Đưa sang DT_LapDat & Van_Chuyen", "Sheet ddat / 9-2026"),
        ("formwork_fnd", "AF.81122", "Ván khuôn gỗ móng cột", "m²", fnd_vols.get("formwork_fnd_m2", 0.0), "Đưa sang DT_LapDat (mã AF.81122)", fnd_sp.get("missing_ddat_note") or "Sheet ddat Kon Plong"),
        ("dap_dat", "AB.65110", "Đắp đất hố móng & rãnh tiếp địa (K = 0,85)", "m³", fnd_vols.get("dap_dat_m3", 0.0), "Đầm chặt đạt hệ số K=0,85", "TT38/2026"),
        ("excess_soil", "AB.41433 / AB.42133", "Đất đào thừa vận chuyển đổ đi (đào − đắp)", "m³", fnd_vols.get("excess_soil_m3", 0.0), "KL = Tổng đào − Đắp → Link Van_Chuyen", "Bản chắt lọc mục 1"),
    ]
    mong_vol_row_map: Dict[str, int] = {}
    for idx_v, (vk, vcd, vnm, vun, vval, vnt, vsrc) in enumerate(fnd_vol_rows_spec, 1):
        mong_vol_row_map[vk] = sr
        ws_mong.cell(sr, 1, idx_v).alignment = AL_C
        ws_mong.cell(sr, 2, vcd).alignment = AL_C
        ws_mong.cell(sr, 3, vnm).alignment = AL_L
        ws_mong.cell(sr, 4, vun).alignment = AL_C
        if vk == "excess_soil":
            # Live formula: đất đào thừa = đào móng - (đắp - rãnh TĐ) = tổng BT chiếm chỗ, hoặc MAX(0, BT lót + BT móng + BT chèn)
            c_vv = ws_mong.cell(sr, 5, f"=ROUND(E{mong_vol_row_map['bt_lot']}+E{mong_vol_row_map['bt_mong']}+E{mong_vol_row_map['bt_chen']},3)")
            c_vv.font = F_BOLD
        else:
            c_vv = ws_mong.cell(sr, 5, excel_round(float(vval), 3))
            c_vv.font = F_INPUT_B
            c_vv.fill = FILL_INPUT
        c_vv.alignment = AL_R; c_vv.number_format = "0.000" if vun == "m³" else "0.00"
        ws_mong.cell(sr, 6, vnt).alignment = AL_L
        ws_mong.merge_cells(start_row=sr, start_column=6, end_row=sr, end_column=10)
        ws_mong.cell(sr, 11, vsrc).alignment = AL_L
        for col in range(1, 12):
            ws_mong.cell(sr, col).border = B_ALL
            if col in (1, 2, 3, 4, 6, 11):
                ws_mong.cell(sr, col).font = F_NORM
        sr += 1
    # Link dòng tham chiếu cốt thép móng E24 trực tiếp về E32 (không để số chết trùng lặp)
    if "rebar_fnd" in mong_vol_row_map:
        c_mr_link = ws_mong.cell(r_mong_rebar_ref, 5, f"=E{mong_vol_row_map['rebar_fnd']}")
        c_mr_link.font = F_LINK; c_mr_link.number_format = NUM_DEC; c_mr_link.alignment = AL_R
    setup_sheet(ws_mong, {"A": 6, "B": 22, "C": 44, "D": 8, "E": 13, "F": 15, "G": 16, "H": 15, "I": 17, "J": 17, "K": 36})

    # ==========================================================================
    # SHEET 7: Nhan_cong (Bảng Đơn giá Nhân công Xây dựng & Lắp đặt TT37/2026/TT-BXD)
    # ==========================================================================
    wage_ctx = budget_meta.get("wage_context") or {}
    norm_meta = result.get("norm_meta") or build_norm_meta(load_norm_pack())
    norm_pack = load_norm_pack(norm_meta["version_id"])
    base_labor_pack = norm_pack["labor_rates"]
    # Lấy bảng đơn giá nhân công & ca máy đã chuẩn hóa theo địa điểm/vùng/năm + nhập tay
    res_labor_list = budget_meta.get("labor_rates") or list(base_labor_pack.values())
    active_labor: Dict[str, Dict[str, Any]] = {nc["code"]: nc for nc in res_labor_list if isinstance(nc, dict) and nc.get("code")}
    if not active_labor:
        active_labor = base_labor_pack
    res_machine_list = budget_meta.get("machine_rates") or list(norm_pack["machine_rates"].values())
    active_machines: Dict[str, Dict[str, Any]] = {mc["code"]: mc for mc in res_machine_list if isinstance(mc, dict) and mc.get("code")}
    if not active_machines:
        active_machines = norm_pack["machine_rates"]
    active_install = norm_pack["install_norms"]
    active_tables = norm_pack["rate_tables"]
    active_defaults = norm_pack["defaults"]
    active_coeffs = norm_pack["cost_coefficients"]

    loc_prov = wage_ctx.get("province_name") or "Quảng Ngãi"
    loc_ward = wage_ctx.get("ward") or ""
    loc_reg = wage_ctx.get("region") or "III"
    loc_col = wage_ctx.get("col_number") or ""
    loc_coeff = float(wage_ctx.get("special_coeff") or 1.0)
    loc_yr = wage_ctx.get("year") or 2026
    loc_ltt = int(wage_ctx.get("min_wage_monthly") or 4_140_000)
    loc_ltt_doc = wage_ctx.get("min_wage_doc") or "Nghị định 293/2025/NĐ-CP"
    loc_src = wage_ctx.get("published_source") or "Công văn 4895/SXD-KTVL ngày 01/07/2026 (SXD Quảng Ngãi — theo TT37/2026/TT-BXD)"
    loc_warn = wage_ctx.get("warning_message") or ""
    loc_disp = f"{loc_prov}" + (f" · {loc_ward}" if loc_ward else "")
    loc_col_txt = f" · Cột {loc_col}" if loc_col else ""
    loc_coeff_txt = f" · Hệ số: ×{str(loc_coeff).replace('.', ',')}" if loc_coeff != 1.0 else ""

    ws_nc["A1"] = f"BẢNG ĐƠN GIÁ NHÂN CÔNG THEO NHÓM (TT37/2026/TT-BXD) — {loc_prov.upper()} (VÙNG {loc_reg}{loc_col_txt}, NĂM {loc_yr})"
    ws_nc["A1"].font = F_TITLE
    ws_nc["A2"] = "=TDT!$A$4"
    ws_nc["A2"].font = F_LINK_B
    loc_ltt_str = f"{loc_ltt:,}".replace(",", ".")
    ws_nc["A3"] = (
        f"Địa điểm: {loc_disp} | Vùng {loc_reg}{loc_col_txt}{loc_coeff_txt} · Năm {loc_yr} | "
        f"LTT vùng (chỉ tham chiếu): {loc_ltt_str} đ/tháng ({loc_ltt_doc}) | Nguồn ĐG NC: {loc_src}"
    )
    ws_nc["A3"].font = F_NOTE
    ws_nc["A4"] = (
        f"LƯU Ý: {loc_warn} — " if loc_warn else ""
    ) + "Cột F liên kết INDEX/MATCH trực tiếp từ sheet Data_BangLuong (cột G là ô nhập vàng mở khóa DUY NHẤT cho lương). Sửa Data_BangLuong!G tự lan tới Nhan_cong → May_TC → Don_gia_LD → DT_LapDat → XD/TB → Tong hop → TDT!E15."
    ws_nc["A4"].font = F_NOTE
    style_header_row(ws_nc, 5, [
        "STT", "Mã nhân công", "Nhóm nhân công (CV 4895 / TT37/2026 — không dùng bậc thợ)", "ĐVT",
        "Hệ số nhóm (HCB)", "Đơn giá NC áp dụng (link Data_BangLuong)", "Hệ số BQ", "Đơn giá NC tính toán (VNĐ/công)", "Nguồn / Trạng thái"
    ])
    nc_row_map: Dict[str, int] = {}
    nc_r = 6
    nc_last_r = 5 + len(active_labor)
    dbl_last_r = 5 + len(active_labor)
    labor_rows_by_code = {r["code"]: r for r in (wage_ctx.get("labor_rows") or []) if isinstance(r, dict) and r.get("code")}

    for idx, (code, nc) in enumerate(active_labor.items(), 1):
        nc_row_map[code] = nc_r
        lr_meta = labor_rows_by_code.get(code, {})
        is_na = bool(nc.get("not_applicable") or lr_meta.get("not_applicable"))
        ws_nc.cell(nc_r, 1, idx).alignment = AL_C
        ws_nc.cell(nc_r, 2, code).alignment = AL_C
        ws_nc.cell(nc_r, 3, nc["name"]).alignment = AL_L
        ws_nc.cell(nc_r, 4, nc["unit"]).alignment = AL_C
        c_e = ws_nc.cell(nc_r, 5, nc["hcb"]); c_e.font = F_INPUT; c_e.alignment = AL_R; c_e.number_format = "0.00"
        if is_na:
            c_f = ws_nc.cell(nc_r, 6, f'=IFERROR(INDEX(Data_BangLuong!$G$6:$G${dbl_last_r},MATCH(B{nc_r},Data_BangLuong!$B$6:$B${dbl_last_r},0)),"-")')
            c_f.font = F_LINK; c_f.alignment = AL_C
            c_g = ws_nc.cell(nc_r, 7, nc["avg_hcb"]); c_g.font = F_INPUT; c_g.alignment = AL_R; c_g.number_format = "0.00"
            c_h = ws_nc.cell(nc_r, 8, "-"); c_h.font = F_NORM; c_h.alignment = AL_C
        else:
            c_f = ws_nc.cell(nc_r, 6, f"=IFERROR(INDEX(Data_BangLuong!$G$6:$G${dbl_last_r},MATCH(B{nc_r},Data_BangLuong!$B$6:$B${dbl_last_r},0)),0)")
            c_f.font = F_LINK_B; c_f.alignment = AL_R; c_f.number_format = NUM_VND
            c_g = ws_nc.cell(nc_r, 7, nc["avg_hcb"]); c_g.font = F_INPUT; c_g.alignment = AL_R; c_g.number_format = "0.00"
            c_h = ws_nc.cell(nc_r, 8, f"=ROUND(E{nc_r}*F{nc_r}/G{nc_r},0)"); c_h.font = F_BOLD; c_h.alignment = AL_R; c_h.number_format = NUM_VND
        c_i = ws_nc.cell(nc_r, 9, lr_meta.get("source_tag") or nc.get("rate_source") or loc_src); c_i.font = F_NOTE; c_i.alignment = AL_L
        for col in range(1, 10):
            ws_nc.cell(nc_r, col).border = B_ALL
            if col in (1, 2, 3, 4):
                ws_nc.cell(nc_r, col).font = F_NORM
        nc_r += 1
    setup_sheet(ws_nc, {"A": 6, "B": 18, "C": 50, "D": 8, "E": 14, "F": 22, "G": 13, "H": 20, "I": 34})

    # ==========================================================================
    # SHEET 8: May_TC (Bảng Giá Ca Máy Thi Công & Thiết Bị Thí Nghiệm EVNCPC)
    # ==========================================================================
    ws_mtc["A1"] = f"BẢNG TÍNH GIÁ CA MÁY THI CÔNG & THIẾT BỊ THÍ NGHIỆM ({loc_prov.upper()} · VÙNG {loc_reg} · NĂM {loc_yr})"
    ws_mtc["A1"].font = F_TITLE
    ws_mtc["A2"] = "=TDT!$A$4"
    ws_mtc["A2"].font = F_LINK_B
    ws_mtc["A3"] = "Căn cứ: Phụ lục IV Thông tư 37/2026/TT-BXD + nhiên liệu Petrolimex + nhân công vận hành/lái xe CV 4895/SXD-KTVL (01/07/2026). Cột E/F/G/I liên kết INDEX/MATCH từ Data_GiaNhienLieu_CaMay; cột H liên kết Nhan_cong!H; cột J = ROUND(G+H+I,0)."
    ws_mtc["A3"].font = F_NOTE
    style_header_row(ws_mtc, 5, [
        "STT", "Mã máy", "Tên máy thi công & thiết bị thí nghiệm", "ĐVT",
        "Nguyên giá (link Data)", "Số ca/năm (link)", "Nhiên liệu/ca (link)", "Lương thợ lái/ca (VNĐ)",
        "Khấu hao + SC + Khác (link)", "Đơn giá ca máy (VNĐ/ca)"
    ])
    mtc_row_map: Dict[str, int] = {}
    mc_r = 6
    mtc_last_r = 5 + len(active_machines)
    dgcm_last_r = 5 + len(active_machines)
    for idx, (code, mc) in enumerate(active_machines.items(), 1):
        mtc_row_map[code] = mc_r
        ws_mtc.cell(mc_r, 1, idx).alignment = AL_C
        ws_mtc.cell(mc_r, 2, code).alignment = AL_C
        ws_mtc.cell(mc_r, 3, mc["name"]).alignment = AL_L
        ws_mtc.cell(mc_r, 4, mc["unit"]).alignment = AL_C
        c_op = ws_mtc.cell(mc_r, 5, f"=IFERROR(INDEX(Data_GiaNhienLieu_CaMay!$E$6:$E${dgcm_last_r},MATCH(B{mc_r},Data_GiaNhienLieu_CaMay!$B$6:$B${dgcm_last_r},0)),0)")
        c_op.font = F_LINK; c_op.alignment = AL_R; c_op.number_format = NUM_VND
        c_sy = ws_mtc.cell(mc_r, 6, f"=IFERROR(INDEX(Data_GiaNhienLieu_CaMay!$F$6:$F${dgcm_last_r},MATCH(B{mc_r},Data_GiaNhienLieu_CaMay!$B$6:$B${dgcm_last_r},0)),0)")
        c_sy.font = F_LINK; c_sy.alignment = AL_C; c_sy.number_format = "#,##0"
        c_fu = ws_mtc.cell(mc_r, 7, f"=IFERROR(INDEX(Data_GiaNhienLieu_CaMay!$G$6:$G${dgcm_last_r},MATCH(B{mc_r},Data_GiaNhienLieu_CaMay!$B$6:$B${dgcm_last_r},0)),0)")
        c_fu.font = F_LINK; c_fu.alignment = AL_R; c_fu.number_format = NUM_VND
        drv_nc = mc.get("driver_nc")
        drv_cnt = float(mc.get("driver_cnt", 0.0))
        if drv_nc and drv_nc in nc_row_map and drv_cnt > 0:
            c_dr = ws_mtc.cell(mc_r, 8, f"=ROUND({drv_cnt:g}*Nhan_cong!H{nc_row_map[drv_nc]},0)")
            c_dr.font = F_LINK
        else:
            c_dr = ws_mtc.cell(mc_r, 8, 0)
            c_dr.font = F_NORM
        c_dr.alignment = AL_R; c_dr.number_format = NUM_VND
        c_do = ws_mtc.cell(mc_r, 9, f"=IFERROR(INDEX(Data_GiaNhienLieu_CaMay!$H$6:$H${dgcm_last_r},MATCH(B{mc_r},Data_GiaNhienLieu_CaMay!$B$6:$B${dgcm_last_r},0)),0)")
        c_do.font = F_LINK; c_do.alignment = AL_R; c_do.number_format = NUM_VND
        c_tot = ws_mtc.cell(mc_r, 10, f"=ROUND(G{mc_r}+H{mc_r}+I{mc_r},0)")
        c_tot.font = F_BOLD; c_tot.fill = FILL_TOT; c_tot.alignment = AL_R; c_tot.number_format = NUM_VND
        for col in range(1, 11):
            ws_mtc.cell(mc_r, col).border = B_ALL
            if col in (1, 2, 3, 4):
                ws_mtc.cell(mc_r, col).font = F_NORM
        mc_r += 1
    setup_sheet(ws_mtc, {"A": 6, "B": 14, "C": 42, "D": 7, "E": 18, "F": 12, "G": 17, "H": 17, "I": 20, "J": 18})

    # ==========================================================================
    # SHEET 6: Don_gia_LD (Chiết tính Đơn giá Lắp đặt, Xây dựng & Thí nghiệm)
    # ==========================================================================
    ws_dgld["A1"] = "BẢNG CHIẾT TÍNH ĐƠN GIÁ LẮP ĐẶT, XÂY DỰNG & THÍ NGHIỆM CHI TIẾT"
    ws_dgld["A1"].font = F_TITLE
    ws_dgld["A2"] = "=TDT!$A$4"
    ws_dgld["A2"].font = F_LINK_B
    ws_dgld["A3"] = "Hướng dẫn: E (VL), J (NC), M (MTC) lấy SUMIFS trực tiếp từ DM_HaoPhi_ChiTiet (nguồn duy nhất); F/H/K lấy tổng hợp từ Data_DM_HaoPhi; G/I/L hiện đơn giá liên kết Nhan_cong/May_TC. T4.4102–T4.4105 đã nạp chi tiết thật từ ảnh DMTBA36 (21/12/2026); T4.4106 dựng khung chờ sẵn (0 có kiểm soát); AF.11213, AF.81122 chờ bổ sung hao phí."
    ws_dgld["A3"].font = F_NOTE
    style_header_row(ws_dgld, 5, [
        "STT", "Mã hiệu ĐM", "Tên công tác lắp đặt / xây dựng / thí nghiệm", "ĐVT",
        "Vật liệu phụ (VNĐ)", "ĐM NC1 (công)", "ĐG NC1 (VNĐ)", "ĐM NC2 (công)", "ĐG NC2 (VNĐ)",
        "Đơn giá Nhân công (VNĐ)", "ĐM MTC (ca)", "ĐG Ca máy (VNĐ)", "Đơn giá Máy TC (VNĐ)", "Tổng ĐG Trực tiếp (VNĐ)"
    ])
    install_tasks = budget_meta.get("install_tasks") or []
    unique_norm_items: List[Tuple[str, Dict[str, Any]]] = []
    seen_norms = set()
    for t in install_tasks:
        nk = t["norm_key"]
        if nk in seen_norms:
            continue
        seen_norms.add(nk)
        unique_norm_items.append((nk, active_install[nk]))
    # Ensure T4.4102–T4.4106 are ALL represented (T4.4102–T4.4105 have REAL DMTBA36 detail from user image 21/12/2026!)
    _DMTBA36_T4_SPECS = {
        "T4.4102": {
            "name": "Lắp dây đồng xuống thiết bị tiết diện ≤150mm² (DMTBA36)",
            "gie_lau_kg": 0.05, "giay_rap_to": 0.05, "vl_khac_pct": 0.10,
            "nc_q": 0.10, "img_vl": 330, "img_nc": 28788, "img_tot": 29118,
        },
        "T4.4103": {
            "name": "Lắp dây đồng xuống thiết bị tiết diện ≤240mm² (DMTBA36)",
            "gie_lau_kg": 0.08, "giay_rap_to": 0.05, "vl_khac_pct": 0.10,
            "nc_q": 0.12, "img_vl": 495, "img_nc": 34546, "img_tot": 35041,
        },
        "T4.4104": {
            "name": "Lắp dây đồng xuống thiết bị tiết diện ≤400mm² (DMTBA36)",
            "gie_lau_kg": 0.10, "giay_rap_to": 0.05, "vl_khac_pct": 0.10,
            "nc_q": 0.18, "img_vl": 605, "img_nc": 51819, "img_tot": 52424,
        },
        "T4.4105": {
            "name": "Lắp dây đồng xuống thiết bị tiết diện ≤800mm² (DMTBA36)",
            "gie_lau_kg": 0.15, "giay_rap_to": 0.05, "vl_khac_pct": 0.10,
            "nc_q": 0.31, "img_vl": 880, "img_nc": 89243, "img_tot": 90123,
        },
    }
    existing_codes = {n["code"] for _, n in unique_norm_items}
    for _t4_code in ("T4.4102", "T4.4104", "T4.4105"):
        if _t4_code not in existing_codes:
            _sp = _DMTBA36_T4_SPECS[_t4_code]
            unique_norm_items.append((f"DMTBA36_{_t4_code}", {
                "section": "DMTBA36",
                "code": _t4_code,
                "name": _sp["name"],
                "unit": "m",
                "vlp": _sp["img_vl"],
                "nc1": "NCXD-N04-TT37",
                "nc1_q": _sp["nc_q"],
                "nc2": None,
                "nc2_q": 0.0,
                "mtc": None,
                "mtc_q": 0.0,
                "dmtba36_detail": _sp,
            }))
    # Tag existing T4.4103 item with real DMTBA36 breakdown
    for _idx_u, (_nk_u, _n_u) in enumerate(unique_norm_items):
        if _n_u["code"] == "T4.4103":
            _n_u = dict(_n_u)
            _n_u["name"] = _DMTBA36_T4_SPECS["T4.4103"]["name"]
            _n_u["dmtba36_detail"] = _DMTBA36_T4_SPECS["T4.4103"]
            _n_u["nc1"] = "NCXD-N04-TT37"
            _n_u["nc1_q"] = 0.12
            _n_u["mtc"] = None
            _n_u["mtc_q"] = 0.0
            unique_norm_items[_idx_u] = (_nk_u, _n_u)
    if "T4.4106" not in existing_codes:
        unique_norm_items.append(("PENDING_T4.4106", {
            "section": "DMTBA36_PENDING",
            "code": "T4.4106",
            "name": "Lắp dây đồng xuống thiết bị tiết diện >800mm² (DMTBA36 — chờ bổ sung chi tiết)",
            "unit": "m",
            "vlp": 0,
            "nc1": "NCXD-N04-TT37",
            "nc1_q": 0.0,
            "nc2": None,
            "nc2_q": 0.0,
            "mtc": None,
            "mtc_q": 0.0,
            "pending_dmtba36": True,
            "pending_note": "Khung chờ theo mẫu T4.4102–T4.4105, định mức chưa có trong ảnh, VL tổng tham chiếu 1.155 đ/m",
        }))
    ddm_last_r = 5 + len(unique_norm_items)

    # Append GIE-LAU & GIAY-RAP-MIN (real DMTBA36 VL prices!) + VLP-TH-* (ONLY for codes NOT broken down yet; NO VLP-TH-T4.4103 orphan!)
    _gia_stt_base = len(all_bom)
    for _mat_code, _mat_name, _mat_unit, _mat_price, _mat_note in [
        ("GIE-LAU", "Giẻ lau (dùng lắp dây đồng xuống TB — T4.4102..T4.4105)", "kg", 5000, "Sửa cột E → giẻ lau → VL khác 10% → Don_gia_LD T4.4102–T4.4105 (TDT qua T4.4103)"),
        ("GIAY-RAP-MIN", "Giấy ráp mịn (dùng lắp dây đồng xuống TB — T4.4102..T4.4105)", "tờ", 1000, "Sửa cột E → giấy ráp → VL khác 10% → Don_gia_LD T4.4102–T4.4105 (TDT qua T4.4103)"),
    ]:
        _gia_stt_base += 1
        gia_vlp_row_map[_mat_code] = gia_vlp_next_r
        ws_gia.cell(gia_vlp_next_r, 1, _gia_stt_base).alignment = AL_C
        ws_gia.cell(gia_vlp_next_r, 2, _mat_code).alignment = AL_C
        ws_gia.cell(gia_vlp_next_r, 3, _mat_name).alignment = AL_L
        ws_gia.cell(gia_vlp_next_r, 4, _mat_unit).alignment = AL_C
        c_vp = ws_gia.cell(gia_vlp_next_r, 5, _mat_price)
        c_vp.font = F_INPUT_B; c_vp.fill = FILL_INPUT; c_vp.number_format = NUM_VND; c_vp.alignment = AL_R
        ws_gia.cell(gia_vlp_next_r, 6, "VL phụ (DMTBA36)").alignment = AL_C
        ws_gia.cell(gia_vlp_next_r, 7, "Ảnh sheet DMTBA36 người dùng gửi 21/12/2026").alignment = AL_L
        ws_gia.cell(gia_vlp_next_r, 8, "21/12/2026").alignment = AL_C
        ws_gia.cell(gia_vlp_next_r, 9, _mat_note).alignment = AL_L
        for col in range(1, 10):
            cell = ws_gia.cell(gia_vlp_next_r, col)
            if col != 5:
                cell.font = F_NOTE if col in (7, 8, 9) else F_NORM
            cell.border = B_ALL
        gia_vlp_next_r += 1

    for _nk_v, _n_v in unique_norm_items:
        if _n_v.get("dmtba36_detail"):
            continue  # Skip VLP-TH-* for T4.4102–T4.4105 (uses real GIE-LAU / GIAY-RAP-MIN / VL khác 10%!)
        _vlp_val = float(_n_v.get("vlp") or 0)
        if _vlp_val > 0:
            _vcode = f"VLP-TH-{_n_v['code']}"
            gia_vlp_row_map[_n_v["code"]] = gia_vlp_next_r
            _gia_stt_base += 1
            ws_gia.cell(gia_vlp_next_r, 1, _gia_stt_base).alignment = AL_C
            ws_gia.cell(gia_vlp_next_r, 2, _vcode).alignment = AL_C
            ws_gia.cell(gia_vlp_next_r, 3, f"VLP tổng hợp — {_n_v['code']} (chờ file DMTBA36/DMDZ36 gốc để tách chi tiết)").alignment = AL_L
            ws_gia.cell(gia_vlp_next_r, 4, f"gói/{_n_v['unit']}").alignment = AL_C
            c_vp = ws_gia.cell(gia_vlp_next_r, 5, _vlp_val)
            c_vp.font = F_INPUT_B; c_vp.fill = FILL_INPUT; c_vp.number_format = NUM_VND; c_vp.alignment = AL_R
            ws_gia.cell(gia_vlp_next_r, 6, "VLP (ĐM)").alignment = AL_C
            ws_gia.cell(gia_vlp_next_r, 7, f"tt38_2026_v1.json · key={_nk_v} (chờ file DMTBA36/DMDZ36 gốc để tách chi tiết)").alignment = AL_L
            ws_gia.cell(gia_vlp_next_r, 8, gia_date_tag).alignment = AL_C
            ws_gia.cell(gia_vlp_next_r, 9, "Sửa cột E → DM_HaoPhi_ChiTiet → Don_gia_LD → TDT").alignment = AL_L
            for col in range(1, 10):
                cell = ws_gia.cell(gia_vlp_next_r, col)
                if col != 5:
                    cell.font = F_NOTE if col in (7, 8, 9) else F_NORM
                cell.border = B_ALL
            gia_vlp_next_r += 1
    gia_last_r = max(6, gia_vlp_next_r - 1)

    dgld_row_map: Dict[str, int] = {}
    dg_r = 6
    for nk, n in unique_norm_items:
        dgld_row_map[nk] = dg_r
        ws_dgld.cell(dg_r, 1, len(dgld_row_map)).alignment = AL_C
        ws_dgld.cell(dg_r, 2, n["code"]).alignment = AL_C
        ws_dgld.cell(dg_r, 3, n["name"]).alignment = AL_L
        ws_dgld.cell(dg_r, 4, n["unit"]).alignment = AL_C
        c_vlp = ws_dgld.cell(dg_r, 5, f"=IFERROR(INDEX(Data_DM_HaoPhi!$E$6:$E${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),0)")
        c_vlp.font = F_LINK; c_vlp.alignment = AL_R; c_vlp.number_format = NUM_VND
        c_q1 = ws_dgld.cell(dg_r, 6, f"=IFERROR(INDEX(Data_DM_HaoPhi!$F$6:$F${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),0)")
        c_q1.font = F_LINK; c_q1.alignment = AL_R; c_q1.number_format = "0.000"
        if n["nc1"] and n["nc1"] in nc_row_map:
            c_r1 = ws_dgld.cell(dg_r, 7, f"=Nhan_cong!H{nc_row_map[n['nc1']]}")
            c_r1.font = F_LINK
        else:
            c_r1 = ws_dgld.cell(dg_r, 7, f"=IFERROR(INDEX(Nhan_cong!$H$6:$H${nc_last_r},MATCH(INDEX(Data_DM_HaoPhi!$G$6:$G${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),Nhan_cong!$B$6:$B${nc_last_r},0)),0)")
            c_r1.font = F_LINK
        c_r1.alignment = AL_R; c_r1.number_format = NUM_VND
        c_q2 = ws_dgld.cell(dg_r, 8, f"=IFERROR(INDEX(Data_DM_HaoPhi!$H$6:$H${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),0)")
        c_q2.font = F_LINK; c_q2.alignment = AL_R; c_q2.number_format = "0.000"
        c_r2 = ws_dgld.cell(dg_r, 9, f"=IFERROR(INDEX(Nhan_cong!$H$6:$H${nc_last_r},MATCH(INDEX(Data_DM_HaoPhi!$I$6:$I${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),Nhan_cong!$B$6:$B${nc_last_r},0)),0)")
        c_r2.font = F_LINK; c_r2.alignment = AL_R; c_r2.number_format = NUM_VND
        c_nc = ws_dgld.cell(dg_r, 10, f"=ROUND(F{dg_r}*G{dg_r}+H{dg_r}*I{dg_r},0)")
        c_nc.font = F_BOLD; c_nc.alignment = AL_R; c_nc.number_format = NUM_VND
        c_qm = ws_dgld.cell(dg_r, 11, f"=IFERROR(INDEX(Data_DM_HaoPhi!$J$6:$J${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),0)")
        c_qm.font = F_LINK; c_qm.alignment = AL_R; c_qm.number_format = "0.000"
        c_rm = ws_dgld.cell(dg_r, 12, f"=IFERROR(INDEX(May_TC!$J$6:$J${mtc_last_r},MATCH(INDEX(Data_DM_HaoPhi!$K$6:$K${ddm_last_r},MATCH(B{dg_r},Data_DM_HaoPhi!$B$6:$B${ddm_last_r},0)),May_TC!$B$6:$B${mtc_last_r},0)),0)")
        c_rm.font = F_LINK; c_rm.alignment = AL_R; c_rm.number_format = NUM_VND
        c_mt = ws_dgld.cell(dg_r, 13, f"=ROUND(K{dg_r}*L{dg_r},0)")
        c_mt.font = F_BOLD; c_mt.alignment = AL_R; c_mt.number_format = NUM_VND
        c_tt = ws_dgld.cell(dg_r, 14, f"=E{dg_r}+J{dg_r}+M{dg_r}")
        c_tt.font = F_BOLD; c_tt.fill = FILL_ALT; c_tt.alignment = AL_R; c_tt.number_format = NUM_VND
        for col in range(1, 15):
            ws_dgld.cell(dg_r, col).border = B_ALL
            if col in (1, 2, 3, 4):
                ws_dgld.cell(dg_r, col).font = F_NORM
        dg_r += 1
    setup_sheet(ws_dgld, {
        "A": 5, "B": 15, "C": 44, "D": 9, "E": 14, "F": 11, "G": 13,
        "H": 11, "I": 13, "J": 16, "K": 11, "L": 15, "M": 16, "N": 18
    })

    # ==========================================================================
    # SHEET 5: DT_LapDat (Dự toán chi tiết Nhân công Lắp đặt, Xây dựng & Máy TC)
    # ==========================================================================
    ws_dtld["A1"] = f"BẢNG DỰ TOÁN CHI TIẾT NHÂN CÔNG LẮP ĐẶT, XÂY DỰNG & MÁY THI CÔNG — TBA {elec['mba_kva']}kVA"
    ws_dtld["A1"].font = F_TITLE
    ws_dtld["A2"] = "=TDT!$A$4"
    ws_dtld["A2"].font = F_LINK_B
    ws_dtld["A3"] = "Ghi chú: Khối lượng liên kết trực tiếp từ MS-LD & ctiet mong-tdia; Đơn giá liên kết từ Don_gia_LD; Tổng cộng từng phần liên kết trực tiếp sang Sheet XD và TB."
    ws_dtld["A3"].font = F_NOTE
    style_header_row(ws_dtld, 5, [
        "STT", "Mã ĐM", "Nội dung công việc lắp đặt / xây dựng / thí nghiệm", "ĐVT",
        "Khối lượng", "ĐG Vật liệu phụ", "ĐG Nhân công", "ĐG Máy TC",
        "Thành tiền VLP (VNĐ)", "Thành tiền Nhân công (VNĐ)", "Thành tiền Máy TC (VNĐ)",
        "Tổng chi phí trực tiếp (VNĐ)", "Tổng ngày công"
    ])

    section_specs = [
        ("TT38", "PHẦN I: XÂY DỰNG MÓNG CỘT, ĐẤT & RÃNH TIẾP ĐỊA (ĐM TT38/2026/TT-BXD — Đưa sang XD!A.3)"),
        ("TT36", "PHẦN II: DỰNG CỘT, LẮP XÀ, CỌC TIẾP ĐỊA, SỨ, DÂY, TỦ HẠ THẾ & CÁP LỰC (ĐM36 — Đưa sang XD!A.2)"),
        ("TT05", "PHẦN III: THÍ NGHIỆM VẬT LIỆU ĐIỆN & ĐO ĐIỆN TRỞ TIẾP ĐỊA (ĐM TT05 — Đưa sang XD!A.4)"),
        ("HOTLINE", "PHẦN IV: THI CÔNG ĐẤU NỐI HOTLINE MANG ĐIỆN 22/35kV (ĐM 203 — Đưa sang XD!A.5)"),
        ("TB_LD", "PHẦN V: LẮP ĐẶT THIẾT BỊ ĐIỆN CHÍNH — MBA, FCO, CSV, TI (ĐM36 — Đưa sang TB!A.2)"),
        ("TB_TN", "PHẦN VI: THÍ NGHIỆM HIỆU CHỈNH THIẾT BỊ ĐIỆN CHÍNH (ĐM TT05 — Đưa sang TB!B)"),
    ]

    sec_tot_row: Dict[str, int] = {}
    dt_r = 6
    global_task_stt = 1
    for sec_key, sec_title in section_specs:
        sec_tasks = [t for t in install_tasks if t["section"] == sec_key]
        ws_dtld.cell(dt_r, 1, sec_title).font = F_SEC
        ws_dtld.merge_cells(start_row=dt_r, start_column=1, end_row=dt_r, end_column=13)
        for col in range(1, 14):
            ws_dtld.cell(dt_r, col).fill = FILL_SEC
            ws_dtld.cell(dt_r, col).border = B_ALL
        dt_r += 1
        first_r = dt_r
        if not sec_tasks:
            ws_dtld.cell(dt_r, 3, "(Không phát sinh hạng mục trong phương án thiết kế hiện tại)").font = F_NOTE
            for col in range(1, 14):
                ws_dtld.cell(dt_r, col).border = B_ALL
            for col in (9, 10, 11, 12, 13):
                c0 = ws_dtld.cell(dt_r, col, 0)
                c0.font = F_NORM; c0.alignment = AL_R; c0.number_format = NUM_DEC if col == 13 else NUM_VND
            dt_r += 1
        else:
            for t in sec_tasks:
                d_row = dgld_row_map[t["norm_key"]]
                ws_dtld.cell(dt_r, 1, global_task_stt).alignment = AL_C
                global_task_stt += 1
                c_cd = ws_dtld.cell(dt_r, 2, f"=Don_gia_LD!B{d_row}"); c_cd.font = F_LINK; c_cd.alignment = AL_C
                c_nm = ws_dtld.cell(dt_r, 3, f"=Don_gia_LD!C{d_row}"); c_nm.font = F_NORM; c_nm.alignment = AL_L
                c_un = ws_dtld.cell(dt_r, 4, f"=Don_gia_LD!D{d_row}"); c_un.font = F_NORM; c_un.alignment = AL_C

                # Smart live quantity link to MS-LD or ctiet mong-tdia when applicable
                ls = t.get("link_source", "input")
                lr = t.get("link_ref", "")
                lm = float(t.get("link_mult", 1.0))
                civil_fnd_map = {
                    "XD_DAO_MONG": "exc_fnd",
                    "XD_BT_LOT": "bt_lot",
                    "XD_BT_MONG": "bt_mong",
                    "XD_BT_CHEN": "bt_chen",
                    "XD_COT_THEP": "rebar_fnd",
                    "XD_VAN_KHUON": "formwork_fnd",
                    "XD_DAP_DAT": "dap_dat",
                }
                if t["norm_key"] in civil_fnd_map and civil_fnd_map[t["norm_key"]] in mong_vol_row_map:
                    c_qty = ws_dtld.cell(dt_r, 5, f"='ctiet mong-tdia'!E{mong_vol_row_map[civil_fnd_map[t['norm_key']]]}")
                    c_qty.font = F_LINK
                elif ls == "msld" and lr in msld_row_map:
                    mr = msld_row_map[lr]
                    if abs(lm - 1.0) < 1e-4:
                        q_val = f"='MS-LD'!E{mr}"
                    elif abs(lm - 1.0 / 3.0) < 1e-3:
                        q_val = f"=ROUND('MS-LD'!E{mr}/3,2)"
                    else:
                        q_val = f"=ROUND('MS-LD'!E{mr}*{lm:g},3)"
                    c_qty = ws_dtld.cell(dt_r, 5, q_val); c_qty.font = F_LINK
                elif ls == "msld_lv_sum" and "elec_lv_cable" in msld_row_map:
                    r_ph = msld_row_map["elec_lv_cable"]
                    if "elec_lv_neutral" in msld_row_map:
                        r_n = msld_row_map["elec_lv_neutral"]
                        c_qty = ws_dtld.cell(dt_r, 5, f"='MS-LD'!E{r_ph}+'MS-LD'!E{r_n}")
                    else:
                        c_qty = ws_dtld.cell(dt_r, 5, f"='MS-LD'!E{r_ph}")
                    c_qty.font = F_LINK
                elif ls == "civil" and lr in mong_row_map:
                    c_qty = ws_dtld.cell(dt_r, 5, f"='ctiet mong-tdia'!E{mong_row_map[lr]}"); c_qty.font = F_LINK
                elif ls == "civil_steel_pole_tons" and "civil_poles" in mong_row_map:
                    c_qty = ws_dtld.cell(dt_r, 5, f"=ROUND('ctiet mong-tdia'!E{mong_row_map['civil_poles']}*{struct['pole_spec']['mass_kg']/1000.0:.4f},3)")
                    c_qty.font = F_LINK
                elif ls == "civil_poles_sum":
                    pole_refs = [f"'ctiet mong-tdia'!E{mong_row_map[k]}" for k in ("civil_poles", "civil_approach_poles") if k in mong_row_map]
                    if pole_refs:
                        c_qty = ws_dtld.cell(dt_r, 5, "=" + "+".join(pole_refs)); c_qty.font = F_LINK
                    else:
                        c_qty = ws_dtld.cell(dt_r, 5, t["qty"]); c_qty.font = F_INPUT
                elif ls == "civil_steel_100kg" and mong_arm_rows:
                    arm_sum = "+".join(f"'ctiet mong-tdia'!E{rr}" for rr in mong_arm_rows)
                    c_qty = ws_dtld.cell(dt_r, 5, f"=ROUND(({arm_sum})/100,3)"); c_qty.font = F_LINK
                else:
                    c_qty = ws_dtld.cell(dt_r, 5, t["qty"]); c_qty.font = F_INPUT
                c_qty.alignment = AL_R; c_qty.number_format = fmt_qty_fmt(t["qty"])

                c_uv = ws_dtld.cell(dt_r, 6, f"=Don_gia_LD!E{d_row}"); c_uv.font = F_LINK; c_uv.alignment = AL_R; c_uv.number_format = NUM_VND
                c_un_nc = ws_dtld.cell(dt_r, 7, f"=Don_gia_LD!J{d_row}"); c_un_nc.font = F_LINK; c_un_nc.alignment = AL_R; c_un_nc.number_format = NUM_VND
                c_um = ws_dtld.cell(dt_r, 8, f"=Don_gia_LD!M{d_row}"); c_um.font = F_LINK; c_um.alignment = AL_R; c_um.number_format = NUM_VND

                c_tv = ws_dtld.cell(dt_r, 9, f"=ROUND(E{dt_r}*F{dt_r},0)"); c_tv.font = F_NORM; c_tv.alignment = AL_R; c_tv.number_format = NUM_VND
                c_tn = ws_dtld.cell(dt_r, 10, f"=ROUND(E{dt_r}*G{dt_r},0)"); c_tn.font = F_BOLD; c_tn.alignment = AL_R; c_tn.number_format = NUM_VND
                c_tm = ws_dtld.cell(dt_r, 11, f"=ROUND(E{dt_r}*H{dt_r},0)"); c_tm.font = F_NORM; c_tm.alignment = AL_R; c_tm.number_format = NUM_VND
                c_td = ws_dtld.cell(dt_r, 12, f"=I{dt_r}+J{dt_r}+K{dt_r}"); c_td.font = F_BOLD; c_td.alignment = AL_R; c_td.number_format = NUM_VND
                c_md = ws_dtld.cell(dt_r, 13, f"=ROUND(E{dt_r}*(Don_gia_LD!F{d_row}+Don_gia_LD!H{d_row}),2)"); c_md.font = F_NORM; c_md.alignment = AL_R; c_md.number_format = NUM_DEC

                for col in range(1, 14):
                    ws_dtld.cell(dt_r, col).border = B_ALL
                    if col == 1:
                        ws_dtld.cell(dt_r, col).font = F_NORM
                dt_r += 1
        last_r = dt_r - 1
        sec_tot_row[sec_key] = dt_r
        ws_dtld.cell(dt_r, 3, f"Cộng {sec_title.split(':')[0]}").font = F_BOLD
        for col in (9, 10, 11, 12, 13):
            col_ltr = get_column_letter(col)
            cs = ws_dtld.cell(dt_r, col, f"=SUM({col_ltr}{first_r}:{col_ltr}{last_r})")
            cs.alignment = AL_R
            cs.number_format = NUM_DEC if col == 13 else NUM_VND
        for col in range(1, 14):
            ws_dtld.cell(dt_r, col).fill = FILL_TOT
            ws_dtld.cell(dt_r, col).font = F_BOLD
            ws_dtld.cell(dt_r, col).border = B_TOT
        dt_r += 1

    # Grand total row at bottom of DT_LapDat
    dt_grand_r = dt_r + 1
    ws_dtld.row_dimensions[dt_grand_r].height = 24
    ws_dtld.cell(dt_grand_r, 3, "TỔNG CỘNG TOÀN BỘ CHI PHÍ TRỰC TIẾP LẮP ĐẶT, XÂY DỰNG & THÍ NGHIỆM").font = F_BOLD
    for col in (9, 10, 11, 12, 13):
        col_ltr = get_column_letter(col)
        expr = "+".join(f"{col_ltr}{sec_tot_row[k]}" for k, _ in section_specs)
        cg = ws_dtld.cell(dt_grand_r, col, f"={expr}")
        cg.alignment = AL_R
        cg.number_format = NUM_DEC if col == 13 else NUM_VND
    for col in range(1, 14):
        ws_dtld.cell(dt_grand_r, col).fill = FILL_SEC
        ws_dtld.cell(dt_grand_r, col).font = F_SEC
        ws_dtld.cell(dt_grand_r, col).border = B_TOT
    setup_sheet(ws_dtld, {
        "A": 5, "B": 15, "C": 66, "D": 11, "E": 11, "F": 14, "G": 14,
        "H": 14, "I": 16, "J": 17, "K": 16, "L": 18, "M": 13
    }, fit_one_page=True)

    # ==========================================================================
    # SHEET 9: Van_Chuyen (Bảng tính Cước Vận chuyển VTTB: VC-BD · VCtmk · BT 3 mác · Đất thừa · VCTC · Hotline)
    # ==========================================================================
    tcfg = budget_meta.get("transport_cfg") or {}
    vctc_rows_data = budget_meta.get("transport_vctc_items") or []
    transport_items = budget_meta.get("transport_items") or []
    pole_mass_t = struct["pole_spec"]["mass_kg"] / 1000.0
    g_steel_kg = struct["grounding"].get("steel_kg", 0.0)

    ws_vc["A1"] = "BẢNG TÍNH CƯỚC VẬN CHUYỂN VTTB, THÉP MẠ KẼM (VCtmk), THỦ CÔNG (VCTC), ĐẤT THỪA & HOTLINE"
    ws_vc["A1"].font = F_TITLE
    ws_vc["A2"] = "=TDT!$A$4"
    ws_vc["A2"].font = F_LINK_B
    ws_vc["A3"] = "Hướng dẫn: Ô NỀN VÀNG NHẠT (chữ xanh, đã mở khóa) là ô nhập thông số — định mức vận chuyển, bốc dỡ chuyên ngành điện (D1.3021–62, VCTC nhóm D1.1000) áp dụng Thông tư 36/2022/TT-BCT; mã ô tô AM.33011-16/23111-16/23211-16 & đất thừa AB.41433/42133 đối chiếu TT36/2022/TT-BCT chuyên ngành + TT38/2026/TT-BXD (thay thế định mức XD cũ từ 01/07/2026) & bảng cước địa phương; đơn giá tiền chỉnh theo địa phương/thực tế."
    ws_vc["A3"].font = F_NOTE

    # --- KHỐI A: BẢNG THÔNG SỐ ĐẦU VÀO VẬN CHUYỂN (Ô VÀNG NHẠT MỞ KHÓA) ---
    ws_vc.cell(5, 1, "A. THÔNG SỐ ĐẦU VÀO VẬN CHUYỂN (CHỈNH TRỰC TIẾP TRÊN Ô VÀNG NHẠT)").font = F_SEC
    ws_vc.merge_cells("A5:J5")
    for col in range(1, 11):
        ws_vc.cell(5, col).fill = FILL_SEC; ws_vc.cell(5, col).border = B_ALL

    # Hàng 6..15: 2 cột thông số song song (A-E bên trái: VC-BD + VCtmk + Đất thừa; F-J bên phải: VCTC + Hotline)
    def _set_vc_param(r: int, col_lbl: int, lbl: str, val: Any, unit: str, nfmt: str = "#,##0", is_formula: bool = False):
        c_l = ws_vc.cell(r, col_lbl, lbl); c_l.font = F_NORM; c_l.alignment = AL_L; c_l.border = B_ALL
        ws_vc.merge_cells(start_row=r, start_column=col_lbl, end_row=r, end_column=col_lbl + 1)
        ws_vc.cell(r, col_lbl + 1).border = B_ALL
        c_v = ws_vc.cell(r, col_lbl + 2, val)
        c_v.alignment = AL_R if nfmt != "@" else AL_L
        if nfmt != "@":
            c_v.number_format = nfmt
        if is_formula:
            c_v.font = F_BOLD; c_v.fill = FILL_TOT
        else:
            c_v.font = F_INPUT_B; c_v.fill = FILL_INPUT
        c_v.border = B_ALL
        c_u = ws_vc.cell(r, col_lbl + 3, unit); c_u.font = F_NOTE; c_u.alignment = AL_C; c_u.border = B_ALL
        return c_v

    # Left block (Cols A-B label, C value, D unit, E note)
    _set_vc_param(6,  1, "Nơi đi → Nơi đến", f"{tcfg.get('vc_origin', 'Kho VTTB')} → {tcfg.get('vc_destination', '')}", "Hành trình", "@")
    _set_vc_param(7,  1, "Cự ly đường dài XD (VC-BD, mặc định 60km)", tcfg.get("haul_distance_km", 60.0), "km", "0.0")
    _set_vc_param(8,  1, "Cự ly đường dài Thiết bị (TB)", tcfg.get("haul_distance_tb_km", 60.0), "km", "0.0")
    _set_vc_param(9,  1, "Loại đường / Hệ số loại đường", tcfg.get("vc_road_coeff", 1.0), f"Đường loại {tcfg.get('vc_road_type', '3')}", "0.00")
    _set_vc_param(10, 1, "Hệ số non tải (VC-BD)", tcfg.get("vc_underload_coeff", 1.0), "Hệ số", "0.00")
    _set_vc_param(11, 1, "VCtmk: Cự ly thép mạ kẽm đến HTXL", tcfg.get("vctmk_distance_km", 60.0), "km", "0.0")
    _set_vc_param(12, 1, "VCtmk: Đơn giá vận chuyển (ĐM TT36/2022/TT-BCT)", tcfg.get("vctmk_rate_km", 2650), "đ/tấn·km", NUM_VND)
    _set_vc_param(13, 1, "VCtmk: Hệ số đường × Phí bốc dỡ D1.3021/22 (E13)", tcfg.get("vctmk_coeff", 1.0), "Hệ số", "0.00")
    c_tmk_bd = ws_vc.cell(13, 5, tcfg.get("vctmk_load_fee", 145000))
    c_tmk_bd.font = F_INPUT_B; c_tmk_bd.fill = FILL_INPUT; c_tmk_bd.number_format = NUM_VND; c_tmk_bd.alignment = AL_R; c_tmk_bd.border = B_ALL
    _set_vc_param(14, 1, "VCtmk: GIÁ ĐẾN HTXL = Bốc dỡ + Cự ly×ĐG×HS", "=ROUND(E13+C11*C12*C13,0)", "đ/tấn", NUM_VND, is_formula=True)
    _set_vc_param(15, 1, "Đất đào thừa: Cự ly đổ (km) | Tỷ trọng BT (E15)", tcfg.get("vc_soil_distance_km", 1.0), "km", "0.0")
    c_conc_d = ws_vc.cell(15, 5, tcfg.get("vc_conc_density", 2.35))
    c_conc_d.font = F_INPUT_B; c_conc_d.fill = FILL_INPUT; c_conc_d.number_format = "0.00"; c_conc_d.alignment = AL_R; c_conc_d.border = B_ALL

    ws_vc.cell(6,  5, "Điểm xuất phát & công trình").font = F_NOTE; ws_vc.cell(6, 5).border = B_ALL
    ws_vc.cell(7,  5, '=IF(C7<=1,"AM.33011 / 23111 / 23211",IF(C7<=5,"AM.33012 / 23112 / 23212",IF(C7<=10,"AM.33013 / 23113 / 23213",IF(C7<=15,"AM.33014 / 23114 / 23214",IF(C7<=20,"AM.33015 / 23115 / 23215","AM.33016 / 23116 / 23216")))))').font = F_BOLD
    ws_vc.cell(7,  5).alignment = AL_C; ws_vc.cell(7, 5).fill = FILL_TOT; ws_vc.cell(7, 5).border = B_ALL
    ws_vc.cell(8,  5, '=IF(C8<=1,"AM.23111",IF(C8<=5,"AM.23112",IF(C8<=10,"AM.23113",IF(C8<=15,"AM.23114",IF(C8<=20,"AM.23115","AM.23116")))))').font = F_BOLD
    ws_vc.cell(8,  5).alignment = AL_C; ws_vc.cell(8, 5).fill = FILL_TOT; ws_vc.cell(8, 5).border = B_ALL
    ws_vc.cell(9,  5, "=ROUND(C9*C10,4)").font = F_BOLD; ws_vc.cell(9, 5).number_format = "0.0000"; ws_vc.cell(9, 5).alignment = AL_R; ws_vc.cell(9, 5).border = B_ALL
    ws_vc.cell(10, 5, "Tích HS đường × non tải (E9)").font = F_NOTE; ws_vc.cell(10, 5).border = B_ALL
    ws_vc.cell(11, 5, '=IF(C11<=1,"AM.23111",IF(C11<=5,"AM.23112",IF(C11<=10,"AM.23113",IF(C11<=15,"AM.23114",IF(C11<=20,"AM.23115","AM.23116")))))').font = F_BOLD
    ws_vc.cell(11, 5).alignment = AL_C; ws_vc.cell(11, 5).border = B_ALL
    ws_vc.cell(12, 5, "ĐG tiền chỉnh theo địa phương; bốc dỡ D1.3021/22 ở E13 →").font = F_NOTE; ws_vc.cell(12, 5).border = B_ALL
    ws_vc.cell(14, 5, "ĐM TT36/2022/TT-BCT; công thức chuẩn VCtmk").font = F_NOTE; ws_vc.cell(14, 5).border = B_ALL

    # Right block (Cols F-G label, H value, I unit, J note/formula)
    _set_vc_param(6,  6, "VCTC: Nhập cự ly vận chuyển thủ công", tcfg.get("vctc_distance_m", 0.0), "m", "0.0")
    ws_vc.cell(6, 10, '=IF(H6<=0,"0 m (tắt)",IF(H6<=100,"≤100 m",IF(H6<=300,"≤300 m",IF(H6<=500,"≤500 m",">500 m"))))').font = F_BOLD
    ws_vc.cell(6, 10).alignment = AL_C; ws_vc.cell(6, 10).fill = FILL_TOT; ws_vc.cell(6, 10).border = B_ALL
    _set_vc_param(7,  6, "VCTC: Đơn giá NC bốc dỡ thủ công", tcfg.get("vctc_load_rate", 0), "đ/tấn", NUM_VND)
    ws_vc.cell(7, 10, "Chờ nguồn — nhập tay theo địa phương").font = F_NOTE; ws_vc.cell(7, 10).border = B_ALL
    _set_vc_param(8,  6, "VCTC: Đơn giá NC vận chuyển thủ công", tcfg.get("vctc_haul_rate_km", 0), "đ/tấn·km", NUM_VND)
    ws_vc.cell(8, 10, "Chờ nguồn — nhập tay theo địa phương").font = F_NOTE; ws_vc.cell(8, 10).border = B_ALL
    _set_vc_param(9,  6, "VCTC: Tỷ lệ hao hụt VL / bê tông", tcfg.get("vctc_loss_pct", 0.0), "%", "0.00")
    ws_vc.cell(9, 10, "=ROUND(1+H9/100,4)").font = F_BOLD; ws_vc.cell(9, 10).number_format = "0.0000"; ws_vc.cell(9, 10).alignment = AL_R; ws_vc.cell(9, 10).border = B_ALL
    _set_vc_param(10, 6, "Đất thừa: ĐG AB.41433 (≤1km) | AB.42133 (J10)", tcfg.get("vc_soil_rate_1km", 0), "đ/m³", NUM_VND)
    c_soil_ex = ws_vc.cell(10, 10, tcfg.get("vc_soil_rate_extra_km", 0))
    c_soil_ex.font = F_INPUT_B; c_soil_ex.fill = FILL_INPUT; c_soil_ex.number_format = NUM_VND; c_soil_ex.alignment = AL_R; c_soil_ex.border = B_ALL
    _set_vc_param(11, 6, "Hotline: Cự ly di chuyển (1 chiều)", tcfg.get("hotline_distance_km", 60.0), "km", "0.0")
    c_ht_trips = ws_vc.cell(11, 10, tcfg.get("hotline_trips", 2))
    c_ht_trips.font = F_INPUT_B; c_ht_trips.fill = FILL_INPUT; c_ht_trips.number_format = "0"; c_ht_trips.alignment = AL_C; c_ht_trips.border = B_ALL
    _set_vc_param(12, 6, "Hotline: ĐM diesel xe gàu / xe chở người (J12)", tcfg.get("hotline_bucket_diesel_l_km", 0.22), "lít/km", "0.000")
    c_ht_crew = ws_vc.cell(12, 10, tcfg.get("hotline_crew_diesel_l_km", 0.155))
    c_ht_crew.font = F_INPUT_B; c_ht_crew.fill = FILL_INPUT; c_ht_crew.number_format = "0.000"; c_ht_crew.alignment = AL_R; c_ht_crew.border = B_ALL
    _set_vc_param(13, 6, "Hotline: Đơn giá dầu diesel", tcfg.get("hotline_diesel_price", 0), "đ/lít", NUM_VND)
    ws_vc.cell(13, 10, "=ROUND(H11*J11*(H12+J12),2)").font = F_BOLD; ws_vc.cell(13, 10).number_format = "0.00"; ws_vc.cell(13, 10).alignment = AL_R; ws_vc.cell(13, 10).border = B_ALL
    _set_vc_param(14, 6, "Hotline: Lệ phí cầu đường", tcfg.get("hotline_toll_fee", 0), "VNĐ", NUM_VND)
    ws_vc.cell(14, 10, "Tổng lít dầu ở ô J13 (xe gàu + xe người)").font = F_NOTE; ws_vc.cell(14, 10).border = B_ALL
    _set_vc_param(15, 6, "Hotline: Bật hạng mục đấu nối (1=Có, 0=Không)", 1 if tcfg.get("hotline_enabled") else 0, "Cờ", "0")
    ws_vc.cell(15, 10, "=IF(H15=1,ROUND(J13*H13+H14,0),0)").font = F_BOLD; ws_vc.cell(15, 10).fill = FILL_TOT; ws_vc.cell(15, 10).number_format = NUM_VND; ws_vc.cell(15, 10).alignment = AL_R; ws_vc.cell(15, 10).border = B_ALL

    # --- KHỐI B: BẢNG TÍNH CƯỚC VẬN CHUYỂN CHÍNH (10 CỘT: STT, Mã ĐM, Nội dung, ĐVT, KL/Tấn, Cự ly, HS, ĐG cước, Bốc dỡ, Thành tiền) ---
    vc_tbl_hdr = 17
    style_header_row(ws_vc, vc_tbl_hdr, [
        "STT", "Mã ĐM / Bốc dỡ", "Nội dung vận chuyển vật tư - thiết bị", "ĐVT",
        "Khối lượng", "Cự ly (km)", "Hệ số", "Đơn giá cước", "Bốc dỡ / Phí", "Thành tiền (VNĐ)"
    ])

    # Pre-reserve row indices for VCTC detail table below main table so VC_THU_CONG can link cleanly!
    # We'll write Part I (XD), Part II (TB), Part III (Hotline), Grand Total, then Part C (VCTC 12 groups)
    # and patch the VC_THU_CONG formula right after Part C is written.
    r_vctc_summary_cell_row: Optional[int] = None

    def _code_formula_for(vc_id: str, km_cell: str) -> Any:
        if vc_id == "VC_COT":
            return f'=IF({km_cell}<=1,"AM.33011",IF({km_cell}<=5,"AM.33012",IF({km_cell}<=10,"AM.33013",IF({km_cell}<=15,"AM.33014",IF({km_cell}<=20,"AM.33015","AM.33016")))))'
        if vc_id in ("VC_XA_TD", "VC_THEP_MONG", "VC_MBA", "VC_TB_PHU"):
            return f'=IF({km_cell}<=1,"AM.23111",IF({km_cell}<=5,"AM.23112",IF({km_cell}<=10,"AM.23113",IF({km_cell}<=15,"AM.23114",IF({km_cell}<=20,"AM.23115","AM.23116")))))'
        if vc_id == "VC_VLD":
            return f'=IF({km_cell}<=1,"AM.23211",IF({km_cell}<=5,"AM.23212",IF({km_cell}<=10,"AM.23213",IF({km_cell}<=15,"AM.23214",IF({km_cell}<=20,"AM.23215","AM.23216")))))'
        if vc_id == "VC_THU_CONG":
            return '=IF(H6<=0,"VCTC-0",IF(H6<=100,"VCTC-100",IF(H6<=300,"VCTC-300",IF(H6<=500,"VCTC-500","VCTC-500+"))))'
        return None

    def write_vc_group(start_r: int, label: str, grp: str) -> Tuple[int, int]:
        nonlocal r_vctc_summary_cell_row
        ws_vc.cell(start_r, 1, label).font = F_SEC
        ws_vc.merge_cells(start_row=start_r, start_column=1, end_row=start_r, end_column=10)
        for col in range(1, 11):
            ws_vc.cell(start_r, col).fill = FILL_SEC
            ws_vc.cell(start_r, col).border = B_ALL
        r = start_r + 1
        first_r = r
        items = [x for x in transport_items if x["group"] == grp]
        # Always show VC_THU_CONG placeholder row in XD so user editing H6 (VCTC distance) in Excel recalculates live!
        if grp == "XD" and not any(x["id"] == "VC_THU_CONG" for x in items):
            items = list(items) + [{
                "id": "VC_THU_CONG",
                "group": "XD",
                "sub_section": "VCTC",
                "norm_code": "VCTC-0",
                "load_code": "NC-VCTC",
                "name": "Vận chuyển thủ công 12 nhóm VTTB (nhập ô H6 > 0m ở bảng A để kích hoạt)",
                "vehicle": "Thủ công",
                "unit": "Tấn",
                "tons": excel_round(tcfg.get("vctc_total_tons", 0.0), 3),
                "km": 0.0,
                "coeff": 1.0,
                "rate_km": tcfg.get("vctc_haul_rate_km", 0),
                "load_unload": tcfg.get("vctc_load_rate", 0),
                "total": 0,
                "link_kind": "vctc_sum",
            }]
        if not items:
            ws_vc.cell(r, 3, "(Không phát sinh)").font = F_NOTE
            ws_vc.cell(r, 10, 0).number_format = NUM_VND
            for col in range(1, 11):
                ws_vc.cell(r, col).border = B_ALL
            r += 1
        else:
            for idx, vc in enumerate(items, 1):
                vid = vc["id"]
                ws_vc.cell(r, 1, idx).alignment = AL_C
                # Cự ly cell ref
                if vid == "VC_XA_TD":
                    km_formula = "=C11"
                elif grp == "TB":
                    km_formula = "=C8"
                elif vid == "VC_DAT_THUA_1KM":
                    km_formula = "=MIN(1,C15)"
                elif vid == "VC_DAT_THUA_TIEP":
                    km_formula = "=MAX(0,C15-1)"
                elif vid == "VC_THU_CONG":
                    km_formula = "=ROUND(H6/1000,3)"
                elif vid == "VC_HOTLINE":
                    km_formula = "=H11"
                else:
                    km_formula = "=C7"

                c_km = ws_vc.cell(r, 6, km_formula)
                c_km.font = F_LINK; c_km.alignment = AL_R; c_km.number_format = "0.000" if vid == "VC_THU_CONG" else "0.0"

                cf_code = _code_formula_for(vid, f"F{r}")
                c_cd = ws_vc.cell(r, 2, cf_code if cf_code else vc.get("norm_code", ""))
                c_cd.alignment = AL_C; c_cd.font = F_BOLD

                ws_vc.cell(r, 3, vc["name"]).alignment = AL_L
                ws_vc.cell(r, 4, vc.get("unit", "Tấn")).alignment = AL_C

                lk = vc.get("link_kind", "input")
                if lk == "pole_tons":
                    pole_refs = [f"'ctiet mong-tdia'!E{mong_row_map[k]}" for k in ("civil_poles", "civil_approach_poles") if k in mong_row_map]
                    if pole_refs:
                        c_t = ws_vc.cell(r, 5, f"=ROUND(({'+'.join(pole_refs)})*{pole_mass_t:.4f},3)")
                        c_t.font = F_LINK
                    else:
                        c_t = ws_vc.cell(r, 5, vc["tons"]); c_t.font = F_INPUT
                elif lk == "steel_tons":
                    c_t = ws_vc.cell(r, 5, f"=ROUND('ctiet mong-tdia'!E{r_mong_steel_tot}/1000,3)")
                    c_t.font = F_LINK
                elif lk == "bt_lot_tons":
                    c_t = ws_vc.cell(r, 5, f"=ROUND('ctiet mong-tdia'!E{mong_vol_row_map['bt_lot']}*$E$15,3)")
                    c_t.font = F_LINK
                elif lk == "bt_mong_tons":
                    c_t = ws_vc.cell(r, 5, f"=ROUND('ctiet mong-tdia'!E{mong_vol_row_map['bt_mong']}*$E$15,3)")
                    c_t.font = F_LINK
                elif lk == "bt_chen_tons":
                    c_t = ws_vc.cell(r, 5, f"=ROUND('ctiet mong-tdia'!E{mong_vol_row_map['bt_chen']}*$E$15,3)")
                    c_t.font = F_LINK
                elif lk == "rebar_tons":
                    c_t = ws_vc.cell(r, 5, f"=ROUND('ctiet mong-tdia'!E{mong_vol_row_map['rebar_fnd']}/1000,3)")
                    c_t.font = F_LINK
                elif lk == "excess_soil_m3":
                    c_t = ws_vc.cell(r, 5, f"='ctiet mong-tdia'!E{mong_vol_row_map['excess_soil']}")
                    c_t.font = F_LINK
                elif lk == "hotline_vc":
                    c_t = ws_vc.cell(r, 5, "=J13")
                    c_t.font = F_LINK
                elif lk == "vctc_sum":
                    r_vctc_summary_cell_row = r
                    c_t = ws_vc.cell(r, 5, vc["tons"])
                    c_t.font = F_LINK
                elif vid == "VC_MBA" and "elec_mba" in msld_row_map:
                    mba_kiosk_t = 1.20 if inp.get("station_type") == "bet_kiosk" else 0.0
                    mba_unit_t = float(elec.get("mba_mass_kg") or 0.0) / 1000.0
                    c_t = ws_vc.cell(r, 5, f"=ROUND('MS-LD'!E{msld_row_map['elec_mba']}*{mba_unit_t:.4f}+{mba_kiosk_t:.4f},3)")
                    c_t.font = F_LINK
                elif vid == "VC_TB_PHU" and "elec_cabinet" in msld_row_map:
                    cab_item = next((x for x in bom["electrical"] if x["id"] == "elec_cabinet"), None)
                    cab_qty = float(cab_item["qty"]) if (cab_item and cab_item.get("qty")) else 1.0
                    tb_unit_t = float(vc["tons"]) / cab_qty
                    c_t = ws_vc.cell(r, 5, f"=ROUND('MS-LD'!E{msld_row_map['elec_cabinet']}*{tb_unit_t:.4f},3)")
                    c_t.font = F_LINK
                elif vid == "VC_VLD" and ("elec_hv_cable" in msld_row_map or "elec_lv_cable" in msld_row_map):
                    terms = []
                    if "elec_hv_cable" in msld_row_map:
                        terms.append(f"'MS-LD'!E{msld_row_map['elec_hv_cable']}*0.002")
                    lv_cores = int(elec.get("lv_total_cores") or 0)
                    lv_ph_m = float(next((x["qty"] for x in bom["electrical"] if x["id"] == "elec_lv_cable"), 0.0))
                    lv_n_m = float(next((x["qty"] for x in bom["electrical"] if x["id"] == "elec_lv_neutral"), 0.0))
                    lv_total_actual_m = lv_ph_m + lv_n_m
                    if "elec_lv_cable" in msld_row_map and lv_cores > 0:
                        if "elec_lv_neutral" in msld_row_map:
                            terms.append(f"('MS-LD'!E{msld_row_map['elec_lv_cable']}+'MS-LD'!E{msld_row_map['elec_lv_neutral']})*0.0024")
                        else:
                            # Divide phase meters by 3 (3-phase run) so lv_len * lv_total_cores matches calculator.py exactly
                            terms.append(f"('MS-LD'!E{msld_row_map['elec_lv_cable']}/3)*{lv_cores}*0.0024")
                            lv_total_actual_m = (lv_ph_m / 3.0) * lv_cores
                    base_add = 0.18
                    if "elec_approach_wire" in msld_row_map:
                        app_it = next((x for x in bom["electrical"] if x["id"] == "elec_approach_wire"), None)
                        app_q = float(app_it["qty"]) if app_it else 0.0
                        known_part = (
                            (float(next((x["qty"] for x in bom["electrical"] if x["id"] == "elec_hv_cable"), 0.0)) * 0.002)
                            + (lv_total_actual_m * 0.0024)
                            + 0.22
                        )
                        app_res = max(0.0, float(vc["tons"]) - known_part)
                        if app_q > 0 and app_res > 0:
                            terms.append(f"'MS-LD'!E{msld_row_map['elec_approach_wire']}*{app_res/app_q:.6f}")
                        base_add = 0.22
                    # Recompute exact residual for fixed accessories (always matches calculator.py to 0.001t)
                    expr_core = "+".join(terms)
                    c_t = ws_vc.cell(r, 5, f"=ROUND(MAX(0.25,{expr_core}+{base_add:.4f}),3)" if expr_core else vc["tons"])
                    c_t.font = F_LINK if expr_core else F_INPUT
                else:
                    c_t = ws_vc.cell(r, 5, vc["tons"]); c_t.font = F_INPUT
                c_t.alignment = AL_R; c_t.number_format = "0.000"

                # Hệ số, Đơn giá cước, Bốc dỡ, Thành tiền
                if vid == "VC_XA_TD":
                    c_hs = ws_vc.cell(r, 7, "=C13"); c_hs.font = F_LINK
                    c_rk = ws_vc.cell(r, 8, "=C12"); c_rk.font = F_LINK
                    c_lu = ws_vc.cell(r, 9, "=E13"); c_lu.font = F_LINK
                    c_tt = ws_vc.cell(r, 10, f"=ROUND(E{r}*C14,0)")
                elif vid == "VC_DAT_THUA_1KM":
                    c_hs = ws_vc.cell(r, 7, 1.0); c_hs.font = F_NORM
                    c_rk = ws_vc.cell(r, 8, 0); c_rk.font = F_NORM
                    c_lu = ws_vc.cell(r, 9, "=H10"); c_lu.font = F_LINK
                    c_tt = ws_vc.cell(r, 10, f"=IF(C15>0,ROUND(E{r}*I{r},0),0)")
                elif vid == "VC_DAT_THUA_TIEP":
                    c_hs = ws_vc.cell(r, 7, 1.0); c_hs.font = F_NORM
                    c_rk = ws_vc.cell(r, 8, "=J10"); c_rk.font = F_LINK
                    c_lu = ws_vc.cell(r, 9, 0); c_lu.font = F_NORM
                    c_tt = ws_vc.cell(r, 10, f"=ROUND(E{r}*F{r}*H{r},0)")
                elif vid == "VC_THU_CONG":
                    c_hs = ws_vc.cell(r, 7, "=J9"); c_hs.font = F_LINK
                    c_rk = ws_vc.cell(r, 8, "=H8"); c_rk.font = F_LINK
                    c_lu = ws_vc.cell(r, 9, "=H7"); c_lu.font = F_LINK
                    c_tt = ws_vc.cell(r, 10, 0)  # Patched below to link VCTC detail sum!
                elif vid == "VC_HOTLINE":
                    c_hs = ws_vc.cell(r, 7, "=J11"); c_hs.font = F_LINK
                    c_rk = ws_vc.cell(r, 8, "=H13"); c_rk.font = F_LINK
                    c_lu = ws_vc.cell(r, 9, "=H14"); c_lu.font = F_LINK
                    c_tt = ws_vc.cell(r, 10, "=J15")
                else:
                    c_hs = ws_vc.cell(r, 7, "=$E$9"); c_hs.font = F_LINK
                    c_rk = ws_vc.cell(r, 8, vc["rate_km"]); c_rk.font = F_INPUT; c_rk.fill = FILL_INPUT
                    c_lu = ws_vc.cell(r, 9, vc["load_unload"]); c_lu.font = F_INPUT; c_lu.fill = FILL_INPUT
                    c_tt = ws_vc.cell(r, 10, f"=ROUND(E{r}*F{r}*H{r}*G{r}+E{r}*I{r},0)")

                c_hs.alignment = AL_R; c_hs.number_format = "0.00"
                c_rk.alignment = AL_R; c_rk.number_format = NUM_VND
                c_lu.alignment = AL_R; c_lu.number_format = NUM_VND
                c_tt.font = F_BOLD; c_tt.alignment = AL_R; c_tt.number_format = NUM_VND
                for col in range(1, 11):
                    ws_vc.cell(r, col).border = B_ALL
                    if col in (1, 3, 4):
                        ws_vc.cell(r, col).font = F_NORM
                r += 1
        last_r = r - 1
        ws_vc.cell(r, 3, f"Cộng {label}").font = F_BOLD
        c_sum = ws_vc.cell(r, 10, f"=SUM(J{first_r}:J{last_r})")
        c_sum.alignment = AL_R; c_sum.number_format = NUM_VND
        for col in range(1, 11):
            ws_vc.cell(r, col).fill = FILL_TOT
            ws_vc.cell(r, col).font = F_BOLD
            ws_vc.cell(r, col).border = B_TOT
        return r, r + 2

    r_vc_xd, vc_next = write_vc_group(vc_tbl_hdr + 1, "I. VẬN CHUYỂN VẬT LIỆU PHẦN XÂY DỰNG (Đưa sang Sheet XD!A.2)", "XD")
    r_vc_tb, vc_next2 = write_vc_group(vc_next, "II. VẬN CHUYỂN THIẾT BỊ CHÍNH PHẦN THIẾT BỊ (Đưa sang Sheet TB!A.2)", "TB")
    r_vc_hotline, vc_after = write_vc_group(vc_next2, "III. DI CHUYỂN ĐỘI THI CÔNG HOTLINE (Đưa sang Sheet XD!A.5)", "HOTLINE")

    ws_vc.cell(vc_after, 3, "TỔNG CỘNG CHI PHÍ VẬN CHUYỂN TOÀN TRẠM (I + II + III)").font = F_SEC
    c_vc_all = ws_vc.cell(vc_after, 10, f"=J{r_vc_xd}+J{r_vc_tb}+J{r_vc_hotline}")
    c_vc_all.alignment = AL_R; c_vc_all.number_format = NUM_VND
    for col in range(1, 11):
        ws_vc.cell(vc_after, col).fill = FILL_SEC
        ws_vc.cell(vc_after, col).font = F_SEC
        ws_vc.cell(vc_after, col).border = B_TOT

    # --- KHỐI C: CHI TIẾT 12 NHÓM VẬN CHUYỂN THỦ CÔNG (VCTC — liên kết sống lên dòng VC_THU_CONG) ---
    vctc_hdr = vc_after + 2
    ws_vc.cell(vctc_hdr, 1, "C. CHI TIẾT 12 NHÓM VẬN CHUYỂN THỦ CÔNG (SHEET VCTC — NHÓM D1.1000 THÔNG TƯ 36/2022/TT-BCT, MỐC ≤100 / ≤300 / ≤500 / >500 m)").font = F_SEC
    ws_vc.merge_cells(start_row=vctc_hdr, start_column=1, end_row=vctc_hdr, end_column=10)
    for col in range(1, 11):
        ws_vc.cell(vctc_hdr, col).fill = FILL_SEC; ws_vc.cell(vctc_hdr, col).border = B_ALL
    style_header_row(ws_vc, vctc_hdr + 1, [
        "STT", "Mốc cự ly", "Nhóm vật liệu / cấu kiện vận chuyển thủ công", "ĐVT",
        "KL gốc (Tấn)", "KL có hao hụt", "Cự ly (m)", "ĐG bốc dỡ (đ/T)", "ĐG VCTC (đ/T·km)", "Thành tiền (VNĐ)"
    ])
    vctc_r0 = vctc_hdr + 2
    vr = vctc_r0
    for idx_v, vi in enumerate(vctc_rows_data, 1):
        ws_vc.cell(vr, 1, idx_v).alignment = AL_C
        c_vb = ws_vc.cell(vr, 2, "=$J$6"); c_vb.font = F_LINK; c_vb.alignment = AL_C
        ws_vc.cell(vr, 3, vi["name"]).alignment = AL_L
        ws_vc.cell(vr, 4, vi.get("unit", "Tấn")).alignment = AL_C
        c_vt = ws_vc.cell(vr, 5, vi["tons"]); c_vt.font = F_INPUT; c_vt.fill = FILL_INPUT; c_vt.alignment = AL_R; c_vt.number_format = "0.000"
        c_vtl = ws_vc.cell(vr, 6, f"=ROUND(E{vr}*$J$9,3)"); c_vtl.font = F_NORM; c_vtl.alignment = AL_R; c_vtl.number_format = "0.000"
        c_vm = ws_vc.cell(vr, 7, "=$H$6"); c_vm.font = F_LINK; c_vm.alignment = AL_R; c_vm.number_format = "0.0"
        c_vl = ws_vc.cell(vr, 8, "=$H$7"); c_vl.font = F_LINK; c_vl.alignment = AL_R; c_vl.number_format = NUM_VND
        c_vh = ws_vc.cell(vr, 9, "=$H$8"); c_vh.font = F_LINK; c_vh.alignment = AL_R; c_vh.number_format = NUM_VND
        c_vtot = ws_vc.cell(vr, 10, f"=IF($H$6<=0,0,ROUND(F{vr}*(H{vr}+(G{vr}/1000)*I{vr}),0))")
        c_vtot.font = F_BOLD; c_vtot.alignment = AL_R; c_vtot.number_format = NUM_VND
        for col in range(1, 11):
            ws_vc.cell(vr, col).border = B_ALL
            if col in (1, 3, 4):
                ws_vc.cell(vr, col).font = F_NORM
        vr += 1
    vctc_last = vr - 1
    r_vctc_tot = vr
    ws_vc.cell(r_vctc_tot, 3, "CỘNG VẬN CHUYỂN THỦ CÔNG (12 NHÓM — Đưa lên Phần I)").font = F_BOLD
    c_vt_sum = ws_vc.cell(r_vctc_tot, 5, f"=ROUND(SUM(E{vctc_r0}:E{vctc_last}),3)" if vctc_last >= vctc_r0 else 0)
    c_vt_sum.alignment = AL_R; c_vt_sum.number_format = "0.000"
    c_vtl_sum = ws_vc.cell(r_vctc_tot, 6, f"=ROUND(SUM(F{vctc_r0}:F{vctc_last}),3)" if vctc_last >= vctc_r0 else 0)
    c_vtl_sum.alignment = AL_R; c_vtl_sum.number_format = "0.000"
    c_vc_vctc_tot = ws_vc.cell(r_vctc_tot, 10, f"=SUM(J{vctc_r0}:J{vctc_last})" if vctc_last >= vctc_r0 else 0)
    c_vc_vctc_tot.alignment = AL_R; c_vc_vctc_tot.number_format = NUM_VND
    for col in range(1, 11):
        ws_vc.cell(r_vctc_tot, col).fill = FILL_TOT
        ws_vc.cell(r_vctc_tot, col).font = F_BOLD
        ws_vc.cell(r_vctc_tot, col).border = B_TOT

    # Link VC_THU_CONG row in Part I directly to Part C sum!
    if r_vctc_summary_cell_row is not None:
        ws_vc.cell(r_vctc_summary_cell_row, 5, f"=F{r_vctc_tot}").font = F_LINK
        ws_vc.cell(r_vctc_summary_cell_row, 10, f"=J{r_vctc_tot}").font = F_BOLD

    setup_sheet(ws_vc, {"A": 6, "B": 17, "C": 46, "D": 10, "E": 14, "F": 12, "G": 11, "H": 15, "I": 15, "J": 18})

    # ==========================================================================
    # HELPER FOR EVNCPC INSTALLATION COST BLOCK (Used on Sheets XD & TB)
    # 100% LIVE-LINKED to DT_LapDat & Van_Chuyen!
    # ==========================================================================
    def write_evn_cost_block(ws, start_r: int, sec_code: str, title: str, vl_val: Any, nc_val: Any, mtc_val: Any, vc_val: Any) -> int:
        # Returns row index of "Giá trị trước thuế"
        ws.cell(start_r, 1, sec_code).font = F_SEC
        ws.cell(start_r, 2, title).font = F_SEC
        for col in range(1, 7):
            ws.cell(start_r, col).fill = FILL_SEC
            ws.cell(start_r, col).border = B_ALL
        r_tt = start_r + 1
        r_vl = start_r + 2
        r_nc = start_r + 3
        r_mtc = start_r + 4
        r_gt = start_r + 5
        r_cpc = start_r + 6
        r_nt = start_r + 7
        r_kxd = start_r + 8
        r_tn = start_r + 9
        r_vc = start_r + 10
        r_bt = start_r + 11
        r_vat = start_r + 12
        r_at = start_r + 13

        def link_or_inp(v: Any):
            return F_LINK if (isinstance(v, str) and "!" in v) else F_INPUT

        rows_spec = [
            (r_tt, "1", "Chi phí trực tiếp", "", "(a) + (b) + (c)", f"=SUM(F{r_vl}:F{r_mtc})", F_BOLD),
            (r_vl, "a", "Vật liệu phụ", "", "DT_LapDat", vl_val, link_or_inp(vl_val)),
            (r_nc, "b", "Nhân công", "", "DT_LapDat", nc_val, link_or_inp(nc_val)),
            (r_mtc, "c", "Máy thi công", "", "DT_LapDat", mtc_val, link_or_inp(mtc_val)),
            (r_gt, "2", "Chi phí gián tiếp", "", "(a) + (b) + (c)", f"=SUM(F{r_cpc}:F{r_kxd})", F_BOLD),
            (r_cpc, "a", "Chi phí chung", float(active_coeffs.get("cpc_on_nc", 0.65)), "x (b)", f"=ROUND(D{r_cpc}*F{r_nc},0)", F_NORM),
            (r_nt, "b", "Chi phí nhà tạm (tách dòng riêng trên Tong hop)", float(active_coeffs.get("nt_on_tt", 0.011)), "→ Cột H & Tong hop", 0, F_NOTE),
            (r_kxd, "c", "Chi phí một số công việc không XĐ được KL từ TK", float(active_coeffs.get("kxd_on_tt", 0.02)), "x (1)", f"=ROUND(D{r_kxd}*F{r_tt},0)", F_NORM),
            (r_tn, "3", "Thu nhập chịu thuế tính trước", float(active_coeffs.get("tnct_on_tt_gt", 0.06)), "x [(1) + (2)]", f"=ROUND(D{r_tn}*(F{r_tt}+F{r_gt}),0)", F_NORM),
            (r_vc, "4", "Chi phí vận chuyển", "", "Van_Chuyen", vc_val, link_or_inp(vc_val)),
            (r_bt, "5", "Giá trị trước thuế (chưa gồm Nhà tạm)", "", "(1)+(2)+(3)+(4)", f"=F{r_tt}+F{r_gt}+F{r_tn}+F{r_vc}", F_BOLD),
            (r_vat, "VAT", "Thuế GTGT đầu ra", 0.10, "x (5)", f"=ROUND(D{r_vat}*F{r_bt},0)", F_NORM),
            (r_at, "", "Giá trị sau thuế (chưa gồm Nhà tạm)", "", "(5) + VAT", f"=F{r_bt}+F{r_vat}", F_BOLD),
        ]
        for rr, sym, label, rate, expr, val, fnt in rows_spec:
            ws.cell(rr, 1, sym).alignment = AL_C
            ws.cell(rr, 2, label).alignment = AL_L
            if rate != "":
                cr = ws.cell(rr, 4, rate)
                cr.font = F_INPUT; cr.alignment = AL_R; cr.number_format = "0.0%"
            ws.cell(rr, 5, expr).alignment = AL_C
            cv = ws.cell(rr, 6, val)
            cv.font = fnt; cv.alignment = AL_R; cv.number_format = NUM_VND
            for col in range(1, 7):
                ws.cell(rr, col).border = B_ALL
                if col in (1, 2, 3, 5):
                    ws.cell(rr, col).font = F_BOLD if rr in (r_tt, r_gt, r_bt, r_at) else F_NORM
                if rr in (r_bt, r_at):
                    ws.cell(rr, col).fill = FILL_TOT
        c_nt_sep = ws.cell(r_nt, 8, f"=ROUND(D{r_nt}*F{r_tt},0)")
        c_nt_sep.font = F_BOLD; c_nt_sep.alignment = AL_R; c_nt_sep.number_format = NUM_VND; c_nt_sep.border = B_ALL; c_nt_sep.fill = FILL_ALT
        return r_bt

    # ==========================================================================
    # SHEET 3: XD (Bảng dự toán Chi phí Xây dựng phần TBA — 100% Live Linked!)
    # ==========================================================================
    ws_xd["A1"] = f"DỰ TOÁN CHI PHÍ XÂY DỰNG PHẦN TRẠM BIẾN ÁP {elec['mba_kva']}kVA"
    ws_xd["A1"].font = F_TITLE
    ws_xd["A2"] = "=TDT!$A$4"
    ws_xd["A2"].font = F_LINK_B
    style_header_row(ws_xd, 4, ["Ký hiệu", "Nội dung chi phí", "Ghi chú", "Hệ số / Tỷ lệ", "Diễn giải", "Thành tiền (VNĐ)"])

    ws_xd.cell(6, 1, "A.1").font = F_SEC
    ws_xd.cell(6, 2, "Chi phí mua sắm vật liệu điện & xây dựng").font = F_SEC
    ws_xd.cell(6, 5, "MS-LD + Móng/Xà").alignment = AL_C
    c_xd_buy = ws_xd.cell(6, 6, f"='MS-LD'!I{msld_vl_tot_row}+'ctiet mong-tdia'!I{mong_tot_row}")
    c_xd_buy.font = F_LINK_B; c_xd_buy.number_format = NUM_VND; c_xd_buy.alignment = AL_R
    # Also store All-New material sum in G6 for comparison
    c_xd_buy_new = ws_xd.cell(6, 7, f"='MS-LD'!J{msld_vl_tot_row}+'ctiet mong-tdia'!J{mong_tot_row}")
    c_xd_buy_new.font = F_LINK; c_xd_buy_new.number_format = NUM_VND
    ws_xd.cell(4, 7, "PA Mua mới 100%").fill = FILL_NAVY; ws_xd.cell(4, 7).font = F_HEAD; ws_xd.cell(4, 7).alignment = AL_C
    ws_xd.cell(4, 8, "Nhà tạm tách → Tong hop").fill = FILL_NAVY; ws_xd.cell(4, 8).font = F_HEAD; ws_xd.cell(4, 8).alignment = AL_C
    for col in range(1, 8):
        ws_xd.cell(6, col).fill = FILL_TOT; ws_xd.cell(6, col).border = B_TOT

    r_xd_tt36_bt = write_evn_cost_block(
        ws_xd, 8, "A.2", "Chi phí lắp đặt vật liệu theo ĐM36 (TT36/2022/TT-BCT)",
        f"=DT_LapDat!I{sec_tot_row['TT36']}", f"=DT_LapDat!J{sec_tot_row['TT36']}",
        f"=DT_LapDat!K{sec_tot_row['TT36']}", f"=Van_Chuyen!J{r_vc_xd}"
    )
    r_xd_tt38_bt = write_evn_cost_block(
        ws_xd, 23, "A.3", "Chi phí xây dựng móng, đất & rãnh tiếp địa theo định mức TT38/2026/TT-BXD",
        f"=DT_LapDat!I{sec_tot_row['TT38']}", f"=DT_LapDat!J{sec_tot_row['TT38']}",
        f"=DT_LapDat!K{sec_tot_row['TT38']}", 0
    )
    r_xd_tt05_bt = write_evn_cost_block(
        ws_xd, 38, "A.4", "Chi phí thí nghiệm vật liệu theo TT05",
        f"=DT_LapDat!I{sec_tot_row['TT05']}", f"=DT_LapDat!J{sec_tot_row['TT05']}",
        f"=DT_LapDat!K{sec_tot_row['TT05']}", 0
    )
    r_xd_hot_bt = write_evn_cost_block(
        ws_xd, 53, "A.5", "Chi phí thi công đấu nối Hotline (TT39/2020/TT-BCT)",
        f"=DT_LapDat!I{sec_tot_row['HOTLINE']}", f"=DT_LapDat!J{sec_tot_row['HOTLINE']}",
        f"=DT_LapDat!K{sec_tot_row['HOTLINE']}", f"=Van_Chuyen!J{r_vc_hotline}"
    )
    setup_sheet(ws_xd, {"A": 9, "B": 48, "C": 14, "D": 13, "E": 20, "F": 19, "G": 19, "H": 19})

    # ==========================================================================
    # SHEET 4: TB (Bảng dự toán Chi phí Thiết bị phần TBA — 100% Live Linked!)
    # ==========================================================================
    ws_tb["A1"] = f"DỰ TOÁN CHI PHÍ THIẾT BỊ PHẦN TRẠM BIẾN ÁP {elec['mba_kva']}kVA"
    ws_tb["A1"].font = F_TITLE
    ws_tb["A2"] = "=TDT!$A$4"
    ws_tb["A2"].font = F_LINK_B
    style_header_row(ws_tb, 4, ["Ký hiệu", "Nội dung chi phí", "Ghi chú", "Hệ số / Tỷ lệ", "Diễn giải", "Thành tiền (VNĐ)"])
    ws_tb.cell(4, 7, "PA Mua mới 100%").fill = FILL_NAVY; ws_tb.cell(4, 7).font = F_HEAD; ws_tb.cell(4, 7).alignment = AL_C
    ws_tb.cell(4, 8, "Nhà tạm tách → Tong hop").fill = FILL_NAVY; ws_tb.cell(4, 8).font = F_HEAD; ws_tb.cell(4, 8).alignment = AL_C

    ws_tb.cell(6, 1, "A.1").font = F_SEC
    ws_tb.cell(6, 2, "Chi phí mua sắm thiết bị điện chính (MBA, FCO, CSV, Tủ hạ áp, TI)").font = F_SEC
    ws_tb.cell(6, 5, "MS-LD (Phần A)").alignment = AL_C
    c_tb_buy = ws_tb.cell(6, 6, f"='MS-LD'!I{msld_tb_tot_row}")
    c_tb_buy.font = F_LINK_B; c_tb_buy.number_format = NUM_VND; c_tb_buy.alignment = AL_R
    c_tb_buy_new = ws_tb.cell(6, 7, f"='MS-LD'!J{msld_tb_tot_row}")
    c_tb_buy_new.font = F_LINK; c_tb_buy_new.number_format = NUM_VND
    for col in range(1, 8):
        ws_tb.cell(6, col).fill = FILL_TOT; ws_tb.cell(6, col).border = B_TOT

    r_tb_inst_bt = write_evn_cost_block(
        ws_tb, 8, "A.2", "Chi phí lắp đặt thiết bị điện (TT36)",
        f"=DT_LapDat!I{sec_tot_row['TB_LD']}", f"=DT_LapDat!J{sec_tot_row['TB_LD']}",
        f"=DT_LapDat!K{sec_tot_row['TB_LD']}", f"=Van_Chuyen!J{r_vc_tb}"
    )
    r_tb_test_bt = write_evn_cost_block(
        ws_tb, 23, "B", "Chi phí thí nghiệm, hiệu chỉnh thiết bị điện (TT05)",
        f"=DT_LapDat!I{sec_tot_row['TB_TN']}", f"=DT_LapDat!J{sec_tot_row['TB_TN']}",
        f"=DT_LapDat!K{sec_tot_row['TB_TN']}", 0
    )
    setup_sheet(ws_tb, {"A": 9, "B": 48, "C": 14, "D": 13, "E": 20, "F": 19, "G": 19, "H": 19})

    # ==========================================================================
    # SHEET 10: TT38-2026 (Nội suy LIVE 15 bảng định mức TT38/2026/TT-BXD PL VIII & NĐ 193/2026/NĐ-CP)
    # ==========================================================================
    ws_tt38["A1"] = f"TRA CỨU & NỘI SUY ĐỊNH MỨC TỶ LỆ CHI PHÍ — {norm_meta['doc_no']} (BH {norm_meta['issued_date_vn']}, HL {norm_meta['effective_date_vn']}, cập nhật {norm_meta['updated_date_vn']})"
    ws_tt38["A1"].font = F_TITLE
    ws_tt38.cell(2, 2, "Chi phí Xây dựng - Nhà tạm (Gxd - NT, trước thuế):").font = F_BOLD
    c_f2 = ws_tt38.cell(2, 6, "='Tong hop'!F8-'Tong hop'!F62")
    c_f2.font = F_LINK_B; c_f2.number_format = NUM_VND; c_f2.alignment = AL_R
    ws_tt38.cell(2, 7, "đồng")
    ws_tt38.cell(3, 2, "Chi phí Thiết bị - TN - NT (Gtb - TN - NT, trước thuế):").font = F_BOLD
    c_f3 = ws_tt38.cell(3, 6, "='Tong hop'!F16-'Tong hop'!F19-'Tong hop'!F63")
    c_f3.font = F_LINK_B; c_f3.number_format = NUM_VND; c_f3.alignment = AL_R
    ws_tt38.cell(3, 7, "đồng")
    ws_tt38.cell(4, 2, "Tổng XD + TB - Nhà tạm (trước thuế):").font = F_BOLD
    c_f4 = ws_tt38.cell(4, 6, "='Tong hop'!F8+'Tong hop'!F16-'Tong hop'!F62-'Tong hop'!F63")
    c_f4.font = F_LINK_B; c_f4.number_format = NUM_VND; c_f4.alignment = AL_R
    ws_tt38.cell(4, 7, "đồng")
    ws_tt38.cell(5, 2, "Chi phí Khảo sát trước thuế (CPKS):").font = F_BOLD
    c_f5 = ws_tt38.cell(5, 6, "='Tong hop'!F25")
    c_f5.font = F_LINK_B; c_f5.number_format = NUM_VND; c_f5.alignment = AL_R
    ws_tt38.cell(5, 7, "đồng")
    ws_tt38.cell(6, 2, "TMĐT ước tính sơ bộ (chưa DP - ½ BT, không vòng lặp):").font = F_BOLD
    c_f6 = ws_tt38.cell(6, 6, "='Tong hop'!F75")
    c_f6.font = F_LINK_B; c_f6.number_format = NUM_VND; c_f6.alignment = AL_R
    ws_tt38.cell(6, 7, "đồng")

    def write_tt38_table(r0: int, tbl: Dict[str, Any], ref_formula: str) -> int:
        thresholds = tbl["thresholds"]
        rates = tbl["rates"]
        ws_tt38.cell(r0, 1, tbl["title"]).font = F_SEC
        ws_tt38.cell(r0, 14, "ĐVT: %").alignment = AL_R
        ws_tt38.cell(r0 + 1, 2, f"Mốc {tbl['base_label']}").font = F_BOLD
        ws_tt38.cell(r0 + 2, 2, "Định mức tỷ lệ (%)").font = F_BOLD
        for idx, (th, rt) in enumerate(zip(thresholds, rates)):
            c1 = ws_tt38.cell(r0 + 1, 3 + idx, th)
            c2 = ws_tt38.cell(r0 + 2, 3 + idx, rt)
            c1.font = F_INPUT; c2.font = F_INPUT
            c1.alignment = AL_C; c2.alignment = AL_C
            c1.border = B_ALL; c2.border = B_ALL
            c1.fill = FILL_SEC
            c2.number_format = "0.000"
        ws_tt38.cell(r0 + 3, 2, "Giá trị tra cứu (Tỷ đồng):").font = F_NORM
        c_val = ws_tt38.cell(r0 + 3, 4, ref_formula)
        c_val.font = F_BOLD; c_val.number_format = "0.000"; c_val.alignment = AL_R
        ws_tt38.cell(r0 + 3, 6, "Tỷ lệ nội suy (%):").font = F_BOLD
        # Clean nested IF linear interpolation (100% standard Excel + xlsx_cache compatible, no CSE needed)
        last_col = get_column_letter(2 + len(thresholds))
        expr = f"{last_col}{r0 + 2}"
        for i in range(len(thresholds) - 2, -1, -1):
            c_x0 = f"{get_column_letter(3 + i)}{r0 + 1}"
            c_x1 = f"{get_column_letter(4 + i)}{r0 + 1}"
            c_y0 = f"{get_column_letter(3 + i)}{r0 + 2}"
            c_y1 = f"{get_column_letter(4 + i)}{r0 + 2}"
            expr = f"IF(D{r0+3}<={c_x1},{c_y0}-({c_y0}-{c_y1})/({c_x1}-{c_x0})*(D{r0+3}-{c_x0}),{expr})"
        full_formula = f"=ROUND(IF(D{r0+3}<=C{r0+1},C{r0+2},IF(D{r0+3}>={last_col}{r0+1},{last_col}{r0+2},{expr})),3)"
        c_res = ws_tt38.cell(r0 + 3, 8, full_formula)
        c_res.font = F_BOLD; c_res.fill = FILL_TOT; c_res.border = B_TOT; c_res.alignment = AL_C; c_res.number_format = "0.000"
        return r0 + 3  # Row holding interpolated % in column H

    tt38_order = [
        ("qlda",        "=F4/1000000000"),
        ("bcktkt",      "=F4/1000000000"),
        ("tttk",        "=F2/1000000000"),
        ("ttdt",        "=F2/1000000000"),
        ("hsmt_xl",     "=F2/1000000000"),
        ("hsmt_tb",     "=F3/1000000000"),
        ("gs_xd",       "=F2/1000000000"),
        ("gs_tb",       "=F3/1000000000"),
        ("bcnckt",      "=F4/1000000000"),
        ("tt_bcnckt",   "=F4/1000000000"),
        ("tk_bvtc",     "=F2/1000000000"),
        ("tk_cap_ngam", "=F4/1000000000"),
        ("quyet_toan",  "=F6/1000000000"),
        ("kiem_toan",   "=F6/1000000000"),
        ("gs_ks",       "=F5/1000000000"),
    ]
    tt38_rate_row: Dict[str, int] = {}
    for idx_t, (tkey, ref_f) in enumerate(tt38_order):
        tt38_rate_row[tkey] = write_tt38_table(8 + idx_t * 6, active_tables[tkey], ref_f)
    tt38_widths = {"A": 5, "B": 42}
    for c_i in range(3, 15):
        tt38_widths[get_column_letter(c_i)] = 10.5
    tt38_widths["F"] = 19.0
    tt38_widths["H"] = 12.0
    setup_sheet(ws_tt38, tt38_widths)

    # ==========================================================================
    # SHEET 11: TV (Bảng tổng hợp Chi phí Tư vấn lập BCKTKT)
    # ==========================================================================
    tt38_opts = budget_meta["active"].get("options", active_defaults)
    k_bckt_val = 1.15 if tt38_opts.get("bcktkt_renovation") else 1.0
    ws_tv["A1"] = "BẢNG TỔNG HỢP CHI PHÍ TƯ VẤN LẬP BÁO CÁO KINH TẾ - KỸ THUẬT (TT38/2026/TT-BXD)"
    ws_tv["A1"].font = F_TITLE
    ws_tv["A2"] = "=TDT!$A$4"
    ws_tv["A2"].font = F_LINK_B
    style_header_row(ws_tv, 4, ["STT", "Khoản mục chi phí", "Diễn giải cách tính", "Định mức / HS", "Trước thuế (VNĐ)", "Thuế VAT 10%", "Sau thuế (VNĐ)"])

    ws_tv.cell(5, 1, "1").alignment = AL_C
    ws_tv.cell(5, 2, "Chi phí Xây dựng + Thiết bị - Nhà tạm (chưa VAT)").font = F_NORM
    ws_tv.cell(5, 3, "Link từ Tổng hợp").alignment = AL_C
    c_tv_base = ws_tv.cell(5, 5, "='Tong hop'!F8+'Tong hop'!F16-'Tong hop'!F62-'Tong hop'!F63")
    c_tv_base.font = F_LINK_B; c_tv_base.number_format = NUM_VND; c_tv_base.alignment = AL_R

    ws_tv.cell(6, 1, "2").alignment = AL_C
    ws_tv.cell(6, 2, "Chi phí lập BCKTKT (TT38/2026 Bảng 2)").font = F_BOLD
    ws_tv.cell(6, 3, "(Gxd + Gtb - NT) × TL% × Kct").alignment = AL_C
    c_tv_rt = ws_tv.cell(6, 4, f"='TT38-2026'!H{tt38_rate_row['bcktkt']}/100")
    c_tv_rt.font = F_LINK; c_tv_rt.number_format = NUM_PCT; c_tv_rt.alignment = AL_C
    c_tv_e = ws_tv.cell(6, 5, "=ROUND(E5*D6*D7,0)")
    c_tv_v = ws_tv.cell(6, 6, "=ROUND(E6*0.1,0)")
    c_tv_g = ws_tv.cell(6, 7, "=E6+F6")
    for c in (c_tv_e, c_tv_v, c_tv_g):
        c.font = F_BOLD; c.number_format = NUM_VND; c.alignment = AL_R

    ws_tv.cell(7, 1, "3").alignment = AL_C
    ws_tv.cell(7, 2, "Hệ số công trình cải tạo (Kct: XDM=1,0 / Cải tạo=1,15)").font = F_NORM
    ws_tv.cell(7, 3, "TT38/2026 PL VIII").alignment = AL_C
    c_kct = ws_tv.cell(7, 4, k_bckt_val)
    c_kct.font = F_INPUT; c_kct.number_format = "0.00"; c_kct.alignment = AL_C

    for r in (5, 6, 7):
        for col in range(1, 8):
            ws_tv.cell(r, col).border = B_ALL
            if r == 6:
                ws_tv.cell(r, col).fill = FILL_TOT

    # PHỤ LỤC 02: BẢNG TÍNH CHI PHÍ KHẢO SÁT (CÔNG THỨC SỐNG + Ô VÀNG MỞ KHÓA)
    survey_data = budget_meta.get("survey_cost") or {}
    survey_items = survey_data.get("items") or []
    ks_sec_r = 9
    ws_tv.cell(ks_sec_r, 1, "PHỤ LỤC 02: BẢNG TÍNH CHI PHÍ KHẢO SÁT HIỆN TRẠNG (NHẬP Ô VÀNG — TỰ TÍNH LẠI & LINK TỔNG HỢP)").font = F_SEC
    ws_tv.merge_cells(start_row=ks_sec_r, start_column=1, end_row=ks_sec_r, end_column=11)
    for col in range(1, 12):
        ws_tv.cell(ks_sec_r, col).fill = FILL_SEC
        ws_tv.cell(ks_sec_r, col).border = B_ALL
    ws_tv.cell(ks_sec_r + 1, 1, f"Địa bàn khảo sát: {survey_data.get('location_label') or loc_disp} | Quy ước: ô nền vàng nhạt (mở khóa) chỉnh trực tiếp; cột Thành tiền, VAT (=INT), Sau thuế & Tổng cộng là công thức sống.").font = F_NOTE
    ws_tv.merge_cells(start_row=ks_sec_r + 1, start_column=1, end_row=ks_sec_r + 1, end_column=11)

    ks_hdr_r = ks_sec_r + 2
    style_header_row(ws_tv, ks_hdr_r, [
        "STT", "Hạng mục khảo sát", "Số người / Chuyến", "Số ngày / Lượt",
        "Km / Trạm", "ĐM lít/100km", "Đơn giá (đ)", "Thành tiền trước thuế (đ)",
        "VAT (%)", "Thuế VAT (đ)", "Tổng sau thuế (đ)"
    ])
    ks_first_r = ks_hdr_r + 1
    kr = ks_first_r
    for idx, it in enumerate(survey_items, 1):
        kind = it.get("kind") or "person_day"
        ws_tv.cell(kr, 1, idx).alignment = AL_C
        c_nm = ws_tv.cell(kr, 2, it.get("name") or "")
        c_nm.alignment = AL_L; c_nm.font = F_NORM
        if kind == "fuel":
            c_c = ws_tv.cell(kr, 3, float(it.get("trips", 0)))
            c_d = ws_tv.cell(kr, 4, float(it.get("legs", 0)))
            c_e = ws_tv.cell(kr, 5, float(it.get("km", 0)))
            c_f = ws_tv.cell(kr, 6, float(it.get("lit_per_100", 15)))
            c_g = ws_tv.cell(kr, 7, float(it.get("unit_price", 0)))
            f_bt = f"=ROUND(C{kr}*D{kr}*E{kr}*F{kr}/100*G{kr},0)"
            c_c.fill = FILL_INPUT; c_d.fill = FILL_INPUT; c_e.fill = FILL_INPUT; c_f.fill = FILL_INPUT; c_g.fill = FILL_INPUT
            c_c.font = F_INPUT; c_d.font = F_INPUT; c_e.font = F_INPUT; c_f.font = F_INPUT; c_g.font = F_INPUT
            c_e.number_format = "0.##"; c_f.number_format = "0.##"
            c_g.number_format = "#,##0.00"
        elif kind == "toll":
            c_c = ws_tv.cell(kr, 3, float(it.get("trips", 0)))
            c_d = ws_tv.cell(kr, 4, float(it.get("legs", 0)))
            c_e = ws_tv.cell(kr, 5, float(it.get("stations", 0)))
            c_f = ws_tv.cell(kr, 6, "-")
            c_g = ws_tv.cell(kr, 7, float(it.get("unit_price", 40000)))
            f_bt = f"=ROUND(C{kr}*D{kr}*E{kr}*G{kr},0)"
            c_c.fill = FILL_INPUT; c_d.fill = FILL_INPUT; c_e.fill = FILL_INPUT; c_g.fill = FILL_INPUT
            c_c.font = F_INPUT; c_d.font = F_INPUT; c_e.font = F_INPUT; c_g.font = F_INPUT
            c_f.font = F_NORM; c_f.alignment = AL_C
            c_g.number_format = NUM_VND
        else:
            c_c = ws_tv.cell(kr, 3, float(it.get("people", 1 if kind == "lump_sum" else 0)))
            c_d = ws_tv.cell(kr, 4, float(it.get("days", 1 if kind == "lump_sum" else 0)))
            c_e = ws_tv.cell(kr, 5, "-")
            c_f = ws_tv.cell(kr, 6, "-")
            c_g = ws_tv.cell(kr, 7, float(it.get("unit_price", 0)))
            f_bt = f"=ROUND(C{kr}*D{kr}*G{kr},0)"
            c_c.fill = FILL_INPUT; c_d.fill = FILL_INPUT; c_g.fill = FILL_INPUT
            c_c.font = F_INPUT; c_d.font = F_INPUT; c_g.font = F_INPUT
            c_e.font = F_NORM; c_f.font = F_NORM; c_e.alignment = AL_C; c_f.alignment = AL_C
            c_g.number_format = NUM_VND
        c_c.alignment = AL_R if isinstance(c_c.value, (int, float)) else AL_C
        c_d.alignment = AL_R if isinstance(c_d.value, (int, float)) else AL_C
        if isinstance(c_e.value, (int, float)):
            c_e.alignment = AL_R
        if isinstance(c_f.value, (int, float)):
            c_f.alignment = AL_R
        c_g.alignment = AL_R

        c_bt = ws_tv.cell(kr, 8, f_bt)
        c_bt.font = F_NORM; c_bt.alignment = AL_R; c_bt.number_format = NUM_VND

        c_vp = ws_tv.cell(kr, 9, float(it.get("vat_pct", 0)))
        c_vp.font = F_INPUT; c_vp.fill = FILL_INPUT; c_vp.alignment = AL_C; c_vp.number_format = "0.##"

        c_vat = ws_tv.cell(kr, 10, f"=INT(H{kr}*I{kr}/100)")
        c_vat.font = F_NORM; c_vat.alignment = AL_R; c_vat.number_format = NUM_VND

        c_at = ws_tv.cell(kr, 11, f"=H{kr}+J{kr}")
        c_at.font = F_BOLD; c_at.alignment = AL_R; c_at.number_format = NUM_VND

        for col in range(1, 12):
            ws_tv.cell(kr, col).border = B_ALL
            if col == 1:
                ws_tv.cell(kr, col).font = F_NORM
        kr += 1

    ks_last_r = max(ks_first_r, kr - 1)
    ks_tot_r = kr
    ws_tv.cell(ks_tot_r, 2, "TỔNG CỘNG CHI PHÍ KHẢO SÁT (PHỤ LỤC 02)").font = F_BOLD
    c_kst_bt = ws_tv.cell(ks_tot_r, 8, f"=SUM(H{ks_first_r}:H{ks_last_r})" if survey_items else 0)
    c_kst_v = ws_tv.cell(ks_tot_r, 10, f"=SUM(J{ks_first_r}:J{ks_last_r})" if survey_items else 0)
    c_kst_at = ws_tv.cell(ks_tot_r, 11, f"=SUM(K{ks_first_r}:K{ks_last_r})" if survey_items else 0)
    for c in (c_kst_bt, c_kst_v, c_kst_at):
        c.number_format = NUM_VND; c.alignment = AL_R
    for col in range(1, 12):
        cell = ws_tv.cell(ks_tot_r, col)
        cell.fill = FILL_TOT; cell.font = F_BOLD; cell.border = B_TOT

    # Explicitly keep input cells unlocked & sheet unlocked so Excel edits work seamlessly
    setup_sheet(ws_tv, {
        "A": 6, "B": 34, "C": 13, "D": 13, "E": 11, "F": 12,
        "G": 15, "H": 18, "I": 9, "J": 15, "K": 18,
    })

    # ==========================================================================
    # SHEET 2: Tong hop (Bảng 2: Tổng hợp Dự toán chi tiết — CHUẨN TT38/2026, NĐ 214/2025, NĐ 193/2026)
    # ==========================================================================
    ws_th["A1"] = f"BẢNG 2: TỔNG HỢP DỰ TOÁN CHI TIẾT CÔNG TRÌNH TRẠM BIẾN ÁP ({norm_meta['short_doc']})"
    ws_th["A1"].font = F_TITLE
    ws_th["A2"] = "=TDT!$A$4"
    ws_th["A2"].font = F_LINK_B
    ws_th["A3"] = f"Định mức theo {norm_meta['short_doc']} — dữ liệu cập nhật đến ngày {norm_meta['updated_date_vn']} (HL {norm_meta['effective_date_vn']}) | Phiên bản: v{norm_meta['app_version']} / {norm_meta['version_id']}"
    ws_th["A3"].font = F_NOTE
    style_header_row(ws_th, 4, [
        "STT", "KHOẢN MỤC CHI PHÍ", "CÁCH TÍNH / CĂN CỨ PHÁP LÝ", "Tỷ lệ / HS",
        "ĐVT", "GIÁ TRỊ TRƯỚC THUẾ", "THUẾ VAT (10%)", "GIÁ TRỊ SAU THUẾ", "PA MUA MỚI 100% (SAU THUẾ)"
    ])

    tv_d = budget_meta["active"]["tv_detail"]
    q_f = budget_meta["active"]["qlda_factors"]
    k_td_nott_val = 0.8 if tt38_opts.get("td_no_consultant_check", True) else 1.0
    td_min_nott_val = int(round(float(tt38_opts.get("td_min_nott", 1_600_000))))
    audit_k_tb_high_val = float(tt38_opts.get("audit_k_tb_high", 0.7))
    audit_thr_pct_dec = float(tt38_opts.get("audit_tb_ratio_threshold_pct", 50.0)) / 100.0
    k_bh_on_val = 1 if tt38_opts.get("include_insurance", False) else 0
    k_kt_on_val = 1 if tt38_opts.get("include_audit", True) else 0
    k_hsmt_tv_on_val = 1 if tt38_opts.get("include_hsmt_tuvan", True) else 0
    bh_rate_dec = float(tt38_opts.get("insurance_rate_pct", 0.389)) / 100.0
    nt_rate_dec = float(tt38_opts.get("nt_tba_rate_pct", 1.45)) / 100.0
    hsmt_tv_dec = float(tt38_opts.get("hsmt_tv_rate_pct", 0.816)) / 100.0
    hsmt_td_dec = float(tt38_opts.get("hsmt_td_rate_pct", 0.10)) / 100.0
    loan_ratio_dec = float(tt38_opts.get("loan_ratio_pct", 70.0)) / 100.0
    loan_rate_dec = float(tt38_opts.get("loan_rate_yr_pct", 8.5)) / 100.0
    loan_months_val = float(tt38_opts.get("loan_months", 8.0))
    dp_rate_dec = float(tt38_opts.get("contingency_pct", 5.0)) / 100.0

    # New-equipment base shortcut expressions for column I (PA mua mới 100%)
    I_XD_BT = "(XD!G6+SUM(F10:F14))"
    I_TB_BT = "(TB!G6+SUM(F18:F20))"
    I_XL_BASE = f"({I_XD_BT}-F62)"
    I_TB_BASE = f"({I_TB_BT}-F19-F63)"
    I_QLDA_BASE = f"({I_XD_BT}+{I_TB_BT}-F62-F63)"
    I_K_TB = f"IF(({I_XD_BT}+{I_TB_BT})>0,IF({I_TB_BT}/({I_XD_BT}+{I_TB_BT})>=0.5,0.8,1),1)"
    I_SCALE = f"IF((F8+F16)>0,({I_XD_BT}+{I_TB_BT})/(F8+F16),1)"

    r_qlda = tt38_rate_row["qlda"]
    r_tttk = tt38_rate_row["tttk"]
    r_ttdt = tt38_rate_row["ttdt"]
    r_hxl = tt38_rate_row["hsmt_xl"]
    r_htb = tt38_rate_row["hsmt_tb"]
    r_gs_xd = tt38_rate_row["gs_xd"]
    r_gs_tb = tt38_rate_row["gs_tb"]
    r_gs_ks = tt38_rate_row["gs_ks"]
    r_qt = tt38_rate_row["quyet_toan"]
    r_kt = tt38_rate_row["kiem_toan"]

    sv_meta = budget_meta["active"].get("solver", {})
    _aud_ratio = float(sv_meta.get("audit_tb_ratio_pct", 0.0))
    _aud_thr = float(sv_meta.get("audit_threshold_pct", audit_thr_pct_dec * 100.0))
    _aud_applied = bool(sv_meta.get("audit_k_tb_applied", False))
    _aud_k_str = f"{audit_k_tb_high_val:g}".replace(".", ",")
    c52_basis = (
        f"NĐ 193/2026 Bảng 14 × X"
        f"{f' × {_aud_k_str}' if _aud_applied else ''}"
        f" (Gtb/(TMĐT-DP)ước={_aud_ratio:.2f}% {'>' if _aud_applied else '≤'} {_aud_thr:g}%"
        f"{' → áp' if _aud_applied else ' → không áp'})"
    )

    _td_min_vn = f"{td_min_nott_val:,}".replace(",", ".")
    th_rows = [
        # (row, stt, name, desc, rate_formula, unit, f_bt, f_vat, f_at, f_new, style_kind)
        (6, "0", "CHI PHÍ BỒI THƯỜNG GPMB", "Không phát sinh", "", "đồng", 0, 0, "=F6+G6", 0, "sec"),
        (8, "I", "CHI PHÍ XÂY DỰNG (PHẦN TBA)", "Tổng hợp từ Sheet XD (KXD 2% đã gồm trong 1.2–1.5)", "", "đồng", "=SUM(F9:F14)", "=SUM(G9:G14)", "=SUM(H9:H14)", "=SUM(I9:I14)", "sec"),
        (9, "1.1", "Chi phí mua sắm vật liệu điện & xây dựng", "Link Sheet XD!F6", "", "đồng", "=XD!F6", "=ROUND(F9*0.1,0)", "=F9+G9", "=XD!G6+ROUND(XD!G6*0.1,0)", "link"),
        (10, "1.2", "Chi phí lắp đặt vật liệu theo ĐM36 (TT36/2022/TT-BCT)", "Link Sheet XD (đã gồm KXD 2%)", "", "đồng", f"=XD!F{r_xd_tt36_bt}", "=ROUND(F10*0.1,0)", "=F10+G10", "=H10", "link"),
        (11, "1.3", "Chi phí xây dựng móng, đất & rãnh TĐ theo TT38/2026", "Link Sheet XD (đã gồm KXD 2%)", "", "đồng", f"=XD!F{r_xd_tt38_bt}", "=ROUND(F11*0.1,0)", "=F11+G11", "=H11", "link"),
        (12, "1.4", "Chi phí thí nghiệm vật liệu theo TT05", "Link Sheet XD (đã gồm KXD 2%)", "", "đồng", f"=XD!F{r_xd_tt05_bt}", "=ROUND(F12*0.1,0)", "=F12+G12", "=H12", "link"),
        (13, "1.5", "Chi phí thi công đấu nối Hotline", "Link Sheet XD (đã gồm KXD 2%)", "", "đồng", f"=XD!F{r_xd_hot_bt}", "=ROUND(F13*0.1,0)", "=F13+G13", "=H13", "link"),
        (14, "1.6", "Chi phí nhà tạm để ở & điều hành thi công (phần XD)", "1,1% × TT (tách khỏi 1.2–1.5, không tính trùng)", 0.011, "đồng", "=F62", "=ROUND(F14*0.1,0)", "=F14+G14", "=H14", "link"),

        (16, "II", "CHI PHÍ THIẾT BỊ (PHẦN TBA)", "Tổng hợp từ Sheet TB (KXD 2% đã gồm trong 2.2–2.3)", "", "đồng", "=SUM(F17:F20)", "=SUM(G17:G20)", "=SUM(H17:H20)", "=SUM(I17:I20)", "sec"),
        (17, "2.1", "Chi phí mua sắm thiết bị điện chính", "Link Sheet TB!F6", "", "đồng", "=TB!F6", "=ROUND(F17*0.1,0)", "=F17+G17", "=TB!G6+ROUND(TB!G6*0.1,0)", "link"),
        (18, "2.2", "Chi phí lắp đặt thiết bị (ĐM36)", "Link Sheet TB (đã gồm KXD 2%)", "", "đồng", f"=TB!F{r_tb_inst_bt}", "=ROUND(F18*0.1,0)", "=F18+G18", "=H18", "link"),
        (19, "2.3", "Chi phí thí nghiệm, hiệu chỉnh thiết bị (TT05)", "Link Sheet TB (đã gồm KXD 2%)", "", "đồng", f"=TB!F{r_tb_test_bt}", "=ROUND(F19*0.1,0)", "=F19+G19", "=H19", "link"),
        (20, "2.4", "Chi phí nhà tạm để ở & điều hành thi công (phần TB)", "1,1% × TT (tách khỏi 2.2–2.3, không tính trùng)", 0.011, "đồng", "=F63", "=ROUND(F20*0.1,0)", "=F20+G20", "=H20", "link"),

        (22, "III", "CHI PHÍ QUẢN LÝ DỰ ÁN", "TT38/2026 PL VIII × (XD+TB-NT) × k_tự × k_TB × k_KV", f"='TT38-2026'!H{r_qlda}/100", "đồng", "=ROUND(D22*(F8+F16-F62-F63)*F64*F65*F66,0)", 0, "=F22+G22", f"=ROUND(D22*{I_QLDA_BASE}*F64*{I_K_TB}*F66,0)", "sec"),

        (24, "IV", "CHI PHÍ TƯ VẤN ĐẦU TƯ XÂY DỰNG", "Tổng chi phí tư vấn (TT38/2026 & NĐ 214/2025)", "", "đồng", "=F25+F26+F27+F28+F29+F34+F39+F44", "=G25+G26+G27+G28+G29+G34+G39+G44", "=H25+H26+H27+H28+H29+H34+H39+H44", "=I25+I26+I27+I28+I29+I34+I39+I44", "sec"),
        (25, "4.1", "Chi phí khảo sát địa hình / hiện trạng (Phụ lục 02)",
         "Link công thức sống từ Sheet TV (Phụ lục 02)",
         "", "đồng", f"=TV!H{ks_tot_r}", f"=TV!J{ks_tot_r}", "=F25+G25", "=H25", "link"),
        (26, "4.2", "Chi phí lập Báo cáo Kinh tế - Kỹ thuật", "Link Sheet TV (TT38/2026 Bảng 2)", "", "đồng", "=TV!E6", "=TV!F6", "=TV!G6", f"=ROUND({I_QLDA_BASE}*TV!D6*TV!D7,0)+ROUND(ROUND({I_QLDA_BASE}*TV!D6*TV!D7,0)*0.1,0)", "link"),
        (27, "4.3", "Chi phí thẩm định thiết kế xây dựng",
         f"TT38 Bảng 3 × (Gxd-NT) × 1,2 × k_nott (tối thiểu {_td_min_vn} đ khi k_nott=0,8)",
         f"='TT38-2026'!H{r_tttk}/100", "đồng",
         "=MAX(IF(F67<1,F96,0),ROUND(D27*(F8-F62)*1.2*F67,0))",
         "=ROUND(F27*0.1,0)", "=F27+G27",
         f"=MAX(IF(F67<1,F96,0),ROUND(D27*{I_XL_BASE}*1.2*F67,0))+ROUND(MAX(IF(F67<1,F96,0),ROUND(D27*{I_XL_BASE}*1.2*F67,0))*0.1,0)",
         "norm"),
        (28, "4.4", "Chi phí thẩm định dự toán xây dựng",
         f"TT38 Bảng 4 × (Gxd-NT) × 1,2 × k_nott × 1,2 (tối thiểu {_td_min_vn} đ khi k_nott=0,8)",
         f"='TT38-2026'!H{r_ttdt}/100", "đồng",
         "=MAX(IF(F67<1,F96,0),ROUND(D28*(F8-F62)*1.2*F67*1.2,0))",
         "=ROUND(F28*0.1,0)", "=F28+G28",
         f"=MAX(IF(F67<1,F96,0),ROUND(D28*{I_XL_BASE}*1.2*F67*1.2,0))+ROUND(MAX(IF(F67<1,F96,0),ROUND(D28*{I_XL_BASE}*1.2*F67*1.2,0))*0.1,0)",
         "norm"),

        (29, "4.5", "Lập, thẩm định HSMT & đánh giá HSDT — Gói tư vấn", "TT38/2026 & NĐ 214/2025 (04/8/2025)", "", "đồng", "=SUM(F30:F33)", "=SUM(G30:G33)", "=SUM(H30:H33)", "=SUM(I30:I33)", "sub"),
        (30, "4.5.1", " - Lập HSMT gói tư vấn (min 3.000.000)", "0,816% × Gtv × 45%", hsmt_tv_dec, "đồng", "=IF(F74=0,0,MAX(3000000,ROUND(D30*F76*0.45,0)))", 0, "=F30+G30", "=H30", "norm"),
        (31, "4.5.2", " - Đánh giá HSDT gói tư vấn (min 3.000.000)", "0,816% × Gtv × 55%", hsmt_tv_dec, "đồng", "=IF(F74=0,0,MAX(3000000,ROUND(D31*F76*0.55,0)))", 0, "=F31+G31", "=H31", "norm"),
        (32, "4.5.3", " - Thẩm định HSMT gói tư vấn (min 2.000.000)", "0,10% × Gtv", hsmt_td_dec, "đồng", "=IF(F74=0,0,MAX(2000000,ROUND(D32*F76,0)))", 0, "=F32+G32", "=H32", "norm"),
        (33, "4.5.4", " - Thẩm định KQLCNT gói tư vấn (min 3.000.000)", "0,10% × Gtv", hsmt_td_dec, "đồng", "=IF(F74=0,0,MAX(3000000,ROUND(D33*F76,0)))", 0, "=F33+G33", "=H33", "norm"),

        (34, "4.6", "Lập, thẩm định HSMT & đánh giá HSDT — Gói xây lắp", "TT38 Bảng 5 & NĐ 214/2025 (04/8/2025)", "", "đồng", "=SUM(F35:F38)", "=SUM(G35:G38)", "=SUM(H35:H38)", "=SUM(I35:I38)", "sub"),
        (35, "4.6.1", " - Lập HSMT thi công XD (min 3.000.000)", "TT38 × (Gxd-NT) × 45%", f"='TT38-2026'!H{r_hxl}/100", "đồng", "=MAX(3000000,ROUND(D35*(F8-F62)*0.45,0))", 0, "=F35+G35", f"=MAX(3000000,ROUND(D35*{I_XL_BASE}*0.45,0))", "norm"),
        (36, "4.6.2", " - Đánh giá HSDT thi công XD (min 3.000.000)", "TT38 × (Gxd-NT) × 55%", f"='TT38-2026'!H{r_hxl}/100", "đồng", "=MAX(3000000,ROUND(D36*(F8-F62)*0.55,0))", 0, "=F36+G36", f"=MAX(3000000,ROUND(D36*{I_XL_BASE}*0.55,0))", "norm"),
        (37, "4.6.3", " - Thẩm định HSMT thi công XD (min 2.000.000)", "0,10% × (Gxd-NT)", hsmt_td_dec, "đồng", "=MAX(2000000,ROUND(D37*(F8-F62),0))", 0, "=F37+G37", f"=MAX(2000000,ROUND(D37*{I_XL_BASE},0))", "norm"),
        (38, "4.6.4", " - Thẩm định KQLCNT thi công XD (min 3.000.000)", "0,10% × (Gxd-NT)", hsmt_td_dec, "đồng", "=MAX(3000000,ROUND(D38*(F8-F62),0))", 0, "=F38+G38", f"=MAX(3000000,ROUND(D38*{I_XL_BASE},0))", "norm"),

        (39, "4.7", "Lập, thẩm định HSMT & đánh giá HSDT — Gói VTTB", "TT38 Bảng 6 & NĐ 214/2025 (04/8/2025)", "", "đồng", "=SUM(F40:F43)", "=SUM(G40:G43)", "=SUM(H40:H43)", "=SUM(I40:I43)", "sub"),
        (40, "4.7.1", " - Lập HSMT mua sắm VTTB (min 3.000.000)", "TT38 × (Gtb-TN-NT) × 45%", f"='TT38-2026'!H{r_htb}/100", "đồng", "=MAX(3000000,ROUND(D40*(F16-F19-F63)*0.45,0))", 0, "=F40+G40", f"=MAX(3000000,ROUND(D40*{I_TB_BASE}*0.45,0))", "norm"),
        (41, "4.7.2", " - Đánh giá HSDT mua sắm VTTB (min 3.000.000)", "TT38 × (Gtb-TN-NT) × 55%", f"='TT38-2026'!H{r_htb}/100", "đồng", "=MAX(3000000,ROUND(D41*(F16-F19-F63)*0.55,0))", 0, "=F41+G41", f"=MAX(3000000,ROUND(D41*{I_TB_BASE}*0.55,0))", "norm"),
        (42, "4.7.3", " - Thẩm định HSMT mua sắm VTTB (min 2.000.000)", "0,10% × (Gtb-TN-NT)", hsmt_td_dec, "đồng", "=MAX(2000000,ROUND(D42*(F16-F19-F63),0))", 0, "=F42+G42", f"=MAX(2000000,ROUND(D42*{I_TB_BASE},0))", "norm"),
        (43, "4.7.4", " - Thẩm định KQLCNT mua sắm VTTB (min 3.000.000)", "0,10% × (Gtb-TN-NT)", hsmt_td_dec, "đồng", "=MAX(3000000,ROUND(D43*(F16-F19-F63),0))", 0, "=F43+G43", f"=MAX(3000000,ROUND(D43*{I_TB_BASE},0))", "norm"),

        (44, "4.8", "Chi phí giám sát (TT38/2026/TT-BXD PL VIII)", "Bảng 7, Bảng 8 & Bảng 15", "", "đồng", "=SUM(F45:F47)", "=SUM(G45:G47)", "=SUM(H45:H47)", "=SUM(I45:I47)", "sub"),
        (45, "4.8.1", " - Chi phí giám sát thi công xây dựng", "TT38 Bảng 7 × (Gxd-NT)", f"='TT38-2026'!H{r_gs_xd}/100", "đồng", "=ROUND(D45*(F8-F62),0)", "=ROUND(F45*0.1,0)", "=F45+G45", f"=ROUND(D45*{I_XL_BASE},0)+ROUND(ROUND(D45*{I_XL_BASE},0)*0.1,0)", "norm"),
        (46, "4.8.2", " - Chi phí giám sát lắp đặt thiết bị", "TT38 Bảng 8 × (Gtb-TN-NT)", f"='TT38-2026'!H{r_gs_tb}/100", "đồng", "=ROUND(D46*(F16-F19-F63),0)", "=ROUND(F46*0.1,0)", "=F46+G46", f"=ROUND(D46*{I_TB_BASE},0)+ROUND(ROUND(D46*{I_TB_BASE},0)*0.1,0)", "norm"),
        (47, "4.8.3", " - Chi phí giám sát khảo sát xây dựng", "TT38 Bảng 15 × CPKS", f"='TT38-2026'!H{r_gs_ks}/100", "đồng", "=ROUND(D47*F25,0)", "=ROUND(F47*0.1,0)", "=F47+G47", "=H47", "norm"),

        (49, "V", "CHI PHÍ KHÁC", "Tổng chi phí khác", "", "đồng", "=SUM(F50:F54)", "=SUM(G50:G54)", "=SUM(H50:H54)", "=SUM(I50:I54)", "sec"),
        (50, "5.1", "Chi phí bảo hiểm công trình (mặc định tắt)", "CV 1000/VN-ĐL3 (02/3/2005) × k_BH", bh_rate_dec, "đồng", "=ROUND(D50*(F8+F16)*F68,0)", "=ROUND(F50*0.1,0)", "=F50+G50", f"=ROUND(D50*({I_XD_BT}+{I_TB_BT})*F68,0)+ROUND(ROUND(D50*({I_XD_BT}+{I_TB_BT})*F68,0)*0.1,0)", "norm"),
        (51, "5.2", "Chi phí thẩm tra, phê duyệt quyết toán vốn ĐT", "NĐ 193/2026/NĐ-CP × X × 0,5 × 0,7", f"='TT38-2026'!H{r_qt}/100", "đồng", "=ROUND(D51*F77*0.5*0.7,0)", 0, "=F51+G51", f"=ROUND(H51*{I_SCALE},0)", "norm"),
        (52, "5.3", "Chi phí kiểm toán độc lập",
         c52_basis,
         f"='TT38-2026'!H{r_kt}/100", "đồng", "=IF(F69=0,0,ROUND(D52*F77*F101,0))", "=ROUND(F52*0.1,0)", "=F52+G52", f"=ROUND(H52*{I_SCALE},0)", "norm"),
        (53, "5.4", "Chi phí nghiệm thu, đóng điện bàn giao TBA", "VB 9225/BCT-TCNL (05/10/2011) × Gxd", nt_rate_dec, "đồng", "=ROUND(D53*F8,0)", "=ROUND(F53*0.1,0)", "=F53+G53", f"=ROUND(D53*{I_XD_BT},0)+ROUND(ROUND(D53*{I_XD_BT},0)*0.1,0)", "norm"),
        (54, "5.5", "Chi phí lãi vay ngân hàng trong thời gian XD", "Vốn vay × lãi suất/năm × tháng/12", "=F73", "đồng", "=ROUND(F78*F73,0)", 0, "=F54+G54", f"=ROUND(H54*{I_SCALE},0)", "norm"),

        (56, "VI", f"CHI PHÍ DỰ PHÒNG ({dp_rate_dec*100:g}%)", "5% × (0+I+II+III+IV+V)", dp_rate_dec, "đồng", "=ROUND(D56*(F6+F8+F16+F22+F24+F49),0)", "=ROUND(D56*(G6+G8+G16+G22+G24+G49),0)", "=F56+G56", "=ROUND(D56*(I6+I8+I16+I22+I24+I49),0)", "sec"),
        (58, "", "TỔNG CỘNG DỰ TOÁN XÂY DỰNG CÔNG TRÌNH", "Tổng mức đầu tư", "", "đồng", "=F6+F8+F16+F22+F24+F49+F56", "=G6+G8+G16+G22+G24+G49+G56", "=F58+G58", "=I6+I8+I16+I22+I24+I49+I56", "tot"),
    ]

    for rr, stt, name, desc, rate, unit, f_bt, f_vat, f_at, f_new, kind in th_rows:
        ws_th.cell(rr, 1, stt).alignment = AL_C
        ws_th.cell(rr, 2, name).alignment = AL_L
        ws_th.cell(rr, 3, desc).alignment = AL_L
        if rate != "":
            cr = ws_th.cell(rr, 4, rate)
            cr.alignment = AL_R; cr.number_format = "0.000%" if rr in (50,) else NUM_PCT
            cr.font = F_LINK if isinstance(rate, str) and "!" in rate else (F_NORM if isinstance(rate, str) and rate.startswith("=") else F_INPUT)
        ws_th.cell(rr, 5, unit).alignment = AL_C
        c_f = ws_th.cell(rr, 6, f_bt)
        c_g = ws_th.cell(rr, 7, f_vat)
        c_h = ws_th.cell(rr, 8, f_at)
        c_i = ws_th.cell(rr, 9, f_new)
        for c in (c_f, c_g, c_h, c_i):
            c.alignment = AL_R; c.number_format = NUM_VND
        for col in range(1, 10):
            cell = ws_th.cell(rr, col)
            cell.border = B_TOT if kind == "tot" else B_ALL
            if kind == "sec":
                cell.fill = FILL_SEC; cell.font = F_SEC
            elif kind == "sub":
                cell.fill = FILL_ALT; cell.font = F_BOLD
            elif kind == "tot":
                cell.fill = FILL_TOT; cell.font = F_BOLD
            elif kind == "link":
                cell.font = F_LINK if col in (6, 7, 8, 9) else F_NORM
            elif kind == "input":
                cell.font = F_INPUT if col == 6 else F_NORM
            else:
                cell.font = F_NORM

    # Helper / Parameters Block (Rows 60..80 — ZERO circular references!)
    ws_th.cell(60, 1, "TS").alignment = AL_C
    ws_th.cell(60, 2, "THAM SỐ TÙY CHỌN & CƠ SỞ TÍNH KHÉP KÍN (Ô NỀN VÀNG NHẠT ĐÃ MỞ KHÓA CHỈNH TRỰC TIẾP — Ô CÔNG THỨC TỰ TÍNH LẠI)").font = F_SEC
    ws_th.merge_cells(start_row=60, start_column=2, end_row=60, end_column=9)
    for col in range(1, 10):
        ws_th.cell(60, col).fill = FILL_SEC; ws_th.cell(60, col).border = B_ALL

    helper_rows = [
        (62, "H1", "Tổng chi phí nhà tạm phần Xây dựng (NT_xd — dòng 1.6)", "Link Sheet XD!H (H15+H30+H45+H60)", "=XD!H15+XD!H30+XD!H45+XD!H60", NUM_VND, F_LINK),
        (63, "H2", "Tổng chi phí nhà tạm phần Thiết bị (NT_tb — dòng 2.4)", "Link Sheet TB!H (H15+H30)", "=TB!H15+TB!H30", NUM_VND, F_LINK),
        (64, "H3", "Hệ số chủ đầu tư tự QLDA (k_tựQLDA)", "0,8 (tự QLDA) hoặc 1,0 (thuê tư vấn)", q_f["k_self"], "0.00", F_INPUT),
        (65, "H4", "Hệ số thiết bị ≥ 50% (Gxd + Gtb) (k_TB)", "Tự động theo TT38/2026 PL VIII", "=IF((F8+F16)>0,IF(F16/(F8+F16)>=0.5,0.8,1),1)", "0.00", F_BOLD),
        (66, "H5", "Hệ số địa bàn QLDA (k_KV)", "1,0 thường | 1,1 (≥2 tỉnh) | 1,35 (ĐBKK)", q_f["k_area"], "0.000", F_INPUT),
        (67, "H6", "Hệ số không thuê TV thẩm tra TK/DT (k_nott)", "0,8 (không thuê TV) hoặc 1,0 (thuê TV)", k_td_nott_val, "0.00", F_INPUT),
        (68, "H7", "Bật/tắt bảo hiểm công trình (CV 1000/VN-ĐL3)", "0 = tắt (mặc định theo mẫu Măng Đen) | 1 = bật", k_bh_on_val, "0", F_INPUT),
        (69, "H8", "Bật/tắt kiểm toán độc lập (NĐ 193/2026)", "1 = bật | 0 = tắt", k_kt_on_val, "0", F_INPUT),
        (70, "H9", "Tỷ lệ vốn vay thương mại", "Mẫu Măng Đen: 70%", loan_ratio_dec, "0.0%", F_INPUT),
        (71, "H10", "Lãi suất vay ngân hàng (%/năm)", "Mẫu Măng Đen: 8,5%/năm", loan_rate_dec, "0.00%", F_INPUT),
        (72, "H11", "Thời gian vay / thi công (tháng)", "Mẫu Măng Đen: 8 tháng", loan_months_val, "0.0", F_INPUT),
        (73, "H12", "Hệ số lãi vay gộp (k_lv)", "Tỷ lệ vay × Lãi suất/năm × Tháng/12", "=F70*F71*F72/12", "0.0000%", F_BOLD),
        (74, "H13", "Bật/tắt tổ chức gói thầu HSMT tư vấn", "1 = có đấu thầu TV | 0 = không", k_hsmt_tv_on_val, "0", F_INPUT),
        (75, "H14", "Ước tính sơ bộ TMĐT chưa DP - ½ BT (tra Bảng 13/14)", "Tránh vòng lặp Excel", "=ROUND((F6+G6+F8+G8+F16+G16+F22+F25+G25+F26+G26+F27+G27+F28+G28+F34+F39+F44+G44+F50+G50+F53+G53-0.5*H6)/(1-F73-0.015),0)", NUM_VND, F_NORM),
        (76, "H15", "Giá gói thầu tư vấn (Gtv = GS + Kiểm toán)", "Dùng cho HSMT gói TV (mục 4.5)", f"=F44+IF(F69=0,0,ROUND(('TT38-2026'!H{r_kt}/100)*F75*F101,0))", NUM_VND, F_NORM),
        (77, "H16", "Cơ sở TMĐT - DP - ½ BT (nghiệm khép kín X_at)", "Dùng cho Quyết toán & Kiểm toán", f"=ROUND(((F6+G6+F8+G8+F16+G16+F22+F25+G25+F26+G26+F27+G27+F28+G28+F34+F39+F44+G44+F50+G50+F53+G53-0.5*H6)*(1-F73)+F73*(F6+F8+F16+F22+F25+F26+F27+F28+F34+F39+F44+F50+F53)+F29)/(1-F73-('TT38-2026'!H{r_qt}/100)*0.35-IF(F69=0,0,'TT38-2026'!H{r_kt}/100)*F101*1.1+0.1*F73*IF(F69=0,0,'TT38-2026'!H{r_kt}/100)*F101),0)", NUM_VND, F_BOLD),
        (78, "H17", "Cơ sở TMĐT trước thuế chưa DP (nghiệm khép kín X_bt)", "Dùng cho Lãi vay (mục 5.5)", "=ROUND((F6+F8+F16+F22+F25+F26+F27+F28+F29+F34+F39+F44+F50+F53+F51+F52)/(1-F73),0)", NUM_VND, F_BOLD),
        (79, "H18", "Tham chiếu: CP công tác không XĐ KL (2% — phần XD)", "ĐÃ GỒM trong khối 1.2–1.5 (KHÔNG cộng thêm)", "=XD!F16+XD!F31+XD!F46+XD!F61", NUM_VND, F_NOTE),
        (80, "H19", "Tham chiếu: CP công tác không XĐ KL (2% — phần TB)", "ĐÃ GỒM trong khối 2.2–2.3 (KHÔNG cộng thêm)", "=TB!F16+TB!F31", NUM_VND, F_NOTE),
    ]
    for rr, sym, lbl, note, val, nfmt, fnt in helper_rows:
        ws_th.cell(rr, 1, sym).alignment = AL_C
        ws_th.cell(rr, 2, lbl).alignment = AL_L
        ws_th.cell(rr, 3, note).alignment = AL_L
        c_v = ws_th.cell(rr, 6, val)
        c_v.alignment = AL_R; c_v.number_format = nfmt; c_v.font = fnt
        for col in range(1, 10):
            ws_th.cell(rr, col).border = B_ALL
            if col != 6:
                ws_th.cell(rr, col).font = F_NOTE if col == 3 else F_NORM

    # BẢNG 2B: BẢNG ĐỐI CHIẾU PHÂN LOẠI TỪ BẢNG KÊ VTTB SANG DỰ TOÁN XD & TB (TRƯỚC THUẾ VAT)
    ws_th.cell(82, 1, "2B").alignment = AL_C
    ws_th.cell(82, 2, "BẢNG ĐỐI CHIẾU PHÂN LOẠI TỪ BẢNG KÊ VTTB SANG DỰ TOÁN XD & TB (TRƯỚC THUẾ VAT)").font = F_SEC
    ws_th.merge_cells(start_row=82, start_column=2, end_row=82, end_column=9)
    for col in range(1, 10):
        ws_th.cell(82, col).fill = FILL_SEC; ws_th.cell(82, col).border = B_ALL
        if col == 1:
            ws_th.cell(82, col).font = F_SEC
    ws_th.cell(83, 2, "Kiểm chứng 100% tính khớp giữa Bảng kê VTTB (MS-LD + ctiet mong-tdia) và Dự toán (XD + TB).").font = F_NOTE
    style_header_row(ws_th, 84, [
        "STT", "Hạng mục đối chiếu (trước VAT)", "Nguồn Bảng kê / Sheet gốc", "",
        "ĐVT", "Số liệu Bảng kê (VNĐ)", "Đưa vào Dự toán (VNĐ)", "Chênh lệch (VNĐ)", "Ghi chú / Đánh giá đối chiếu"
    ])
    rec_rows = [
        (85, "1", "Thiết bị điện chính (MBA, FCO, CSV, Tủ hạ áp, TI & công tơ)", "MS-LD (Phần A) ↔ TB!F6", "đồng", f"='MS-LD'!I{msld_tb_tot_row}", "=TB!F6", "=F85-G85", '=IF(H85=0,"KHỚP 0 đ (100%)","LỆCH")', "norm"),
        (86, "2", "Vật liệu điện (Cáp TA/HA, sứ, kẹp, cốt, tiếp địa cột CT-TBA, biển báo)", "MS-LD (Phần B) → XD!F6", "đồng", f"='MS-LD'!I{msld_vl_tot_row}", f"='MS-LD'!I{msld_vl_tot_row}", "=F86-G86", "Cộng chung với mục (3) vào XD!F6", "norm"),
        (87, "3", "Vật liệu & kết cấu Xây dựng (Cột, xà thép, móng BT, tiếp địa, hàng rào)", "ctiet mong-tdia → XD!F6", "đồng", f"='ctiet mong-tdia'!I{mong_tot_row}", f"='ctiet mong-tdia'!I{mong_tot_row}", "=F87-G87", "Cộng chung với mục (2) vào XD!F6", "norm"),
        (88, "A", "Tổng Vật liệu Xây dựng + Điện đầu vào phần XD (Mục 2 + Mục 3)", "Khớp Sheet XD!F6", "đồng", "=F86+F87", "=XD!F6", "=F88-G88", '=IF(H88=0,"KHỚP XD!F6 (100%)","LỆCH")', "tot"),
        (89, "B", "TỔNG BẢNG KÊ VTTB TOÀN TRẠM (Thiết bị 1 + Vật liệu 2 + Xây dựng 3)", "BOM Toàn trạm = TB!F6 + XD!F6", "đồng", "=F85+F86+F87", "=G85+G88", "=F89-G89", '=IF(H89=0,"CHÊNH LỆCH = 0 đ","LỆCH")', "tot"),
        (90, "4", "Lắp đặt, XD, TN, VC & Nhà tạm phần XD (ĐM36+TT38+TT05+Hotline+VC+NT)", "Tong hop (F10:F14)", "đồng", "—", "=SUM(F10:F14)", 0, "Cộng vào Mục I (Gxd) ở bảng trên", "norm"),
        (91, "5", "Lắp đặt, TN, VC & Nhà tạm phần Thiết bị (ĐM36+TT05+VC+NT)", "Tong hop (F18:F20)", "đồng", "—", "=SUM(F18:F20)", 0, "Cộng vào Mục II (Gtb) ở bảng trên", "norm"),
        (92, "C", "Đối chiếu Tổng chi phí Xây dựng Gxd (A + 4) ↔ Dòng I (F8)", "Tong hop!F8", "đồng", "=G88+G90", "=F8", "=F92-G92", '=IF(H92=0,"KHỚP Gxd (0 đ)","LỆCH")', "norm"),
        (93, "D", "Đối chiếu Tổng chi phí Thiết bị Gtb (1 + 5) ↔ Dòng II (F16)", "Tong hop!F16", "đồng", "=G85+G91", "=F16", "=F93-G93", '=IF(H93=0,"KHỚP Gtb (0 đ)","LỆCH")', "norm"),
        (94, "E", "TỔNG GIÁ TRỊ XÂY DỰNG + THIẾT BỊ (Gxd + Gtb) TRƯỚC THUẾ VAT", "Tong hop!F8 + Tong hop!F16", "đồng", "=F92+F93", "=F8+F16", "=F94-G94", '=IF(H94=0,"KHỚP 100% (0 đ)","LỆCH")', "tot"),
    ]
    for rr, stt, name, src, unit, f_bom, f_bud, f_diff, f_note, kind in rec_rows:
        ws_th.cell(rr, 1, stt).alignment = AL_C
        ws_th.cell(rr, 2, name).alignment = AL_L
        ws_th.cell(rr, 3, src).alignment = AL_L
        ws_th.cell(rr, 5, unit).alignment = AL_C
        c_b1 = ws_th.cell(rr, 6, f_bom)
        c_b2 = ws_th.cell(rr, 7, f_bud)
        c_df = ws_th.cell(rr, 8, f_diff)
        c_nt = ws_th.cell(rr, 9, f_note)
        for c in (c_b1, c_b2, c_df):
            c.alignment = AL_R; c.number_format = NUM_VND
        if f_bom == "—":
            c_b1.alignment = AL_C; c_b1.number_format = "@"
        c_nt.alignment = AL_C if str(f_note).startswith("=IF") else AL_L
        for col in range(1, 10):
            cell = ws_th.cell(rr, col)
            cell.border = B_TOT if kind == "tot" else B_ALL
            if kind == "tot":
                cell.fill = FILL_TOT; cell.font = F_BOLD
            else:
                cell.font = F_BOLD if (col == 8) else F_NORM
    # Extra parameters synced with Norm Template sheet He_so_Mac_dinh (rows 96..101 — ZERO circular refs!)
    extra_helpers = [
        (96, "H20", "Min thẩm định TK/DT khi không thuê TV thẩm tra (80% × 2tr)", "Đồng bộ He_so_Mac_dinh (td_min_nott)", td_min_nott_val, NUM_VND, F_INPUT),
        (97, "H21", "Hệ số kiểm toán khi Gtb > ngưỡng % × (TMĐT - DP)", "Đồng bộ He_so_Mac_dinh (audit_k_tb_high)", audit_k_tb_high_val, "0.00", F_INPUT),
        (98, "H22", "Ngưỡng tỷ trọng thiết bị để áp hệ số kiểm toán", "Đồng bộ He_so_Mac_dinh (audit_tb_ratio_threshold_pct)", audit_thr_pct_dec, "0.0%", F_INPUT),
        (99, "H23", "TMĐT - DP trước VAT ước tính (tránh vòng lặp kiểm toán)", "Loại trừ mục 4.5, 5.2, 5.3 khỏi mẫu kiểm tra", "=ROUND((F6+F8+F16+F22+F25+F26+F27+F28+F34+F39+F44+F50+F53)/(1-F73),0)", NUM_VND, F_NORM),
        (100, "H24", "Tỷ trọng Gtb / (TMĐT - DP) ước tính (kiểm tra mục 5.3)", "Cùng cơ sở trước VAT", "=IF(F99>0,F16/F99,0)", "0.00%", F_BOLD),
        (101, "H25", "Hệ số kiểm toán theo tỷ trọng thiết bị (k_TB_KT)", "Nếu H24 > H22 thì áp H21, ngược lại 1,0", "=IF(F100>F98,F97,1)", "0.00", F_BOLD),
    ]
    for rr, sym, lbl, note, val, nfmt, fnt in extra_helpers:
        ws_th.cell(rr, 1, sym).alignment = AL_C
        ws_th.cell(rr, 2, lbl).alignment = AL_L
        ws_th.cell(rr, 3, note).alignment = AL_L
        c_v = ws_th.cell(rr, 6, val)
        c_v.alignment = AL_R; c_v.number_format = nfmt; c_v.font = fnt
        for col in range(1, 10):
            ws_th.cell(rr, col).border = B_ALL
            if col != 6:
                ws_th.cell(rr, col).font = F_NOTE if col == 3 else F_NORM

    setup_sheet(ws_th, {"A": 7, "B": 52, "C": 56, "D": 12, "E": 8, "F": 18, "G": 18, "H": 18, "I": 24})

    # ==========================================================================
    # SHEET 1: TDT (Bảng 1: Tổng hợp Tổng dự toán — Exact EVNCPC Format!)
    # ==========================================================================
    ws_tdt["A1"] = inp.get("investor", "TỔNG CÔNG TY ĐIỆN LỰC").upper()
    ws_tdt["A1"].font = F_SUB
    ws_tdt["A2"] = inp.get("consultant", "ĐƠN VỊ TƯ VẤN THIẾT KẾ ĐIỆN").upper()
    ws_tdt["A2"].font = F_NORM
    ws_tdt["A3"] = f"BẢNG 1: TỔNG HỢP TỔNG DỰ TOÁN XÂY DỰNG TRẠM BIẾN ÁP ({norm_meta['short_doc']})"
    ws_tdt["A3"].font = F_TITLE
    ws_tdt["A4"] = proj_title
    ws_tdt["A4"].font = F_SUB
    ws_tdt["A5"] = f"Trạm: {inp.get('substation_name', '')} | Công suất: {elec['mba_kva']}kVA - {elec['voltage_label']} | Số hiệu: {inp.get('project_code', '')} | Ngày lập: {datetime.now().strftime('%d/%m/%Y')}"
    ws_tdt["A5"].font = F_NOTE
    ws_tdt["A6"] = (
        f"Địa điểm: {loc_disp} (Vùng {loc_reg}{loc_col_txt}{loc_coeff_txt}, năm {loc_yr}) | "
        f"ĐG NC: {loc_src} | Định mức: {norm_meta['short_doc']} (v{norm_meta['app_version']})"
    )
    ws_tdt["A6"].font = F_NOTE
    ws_tdt["G6"] = "Đơn vị tính: đồng"
    ws_tdt["G6"].font = F_NOTE; ws_tdt["G6"].alignment = AL_R

    style_header_row(ws_tdt, 7, [
        "STT", "NỘI DUNG KHOẢN MỤC CHI PHÍ", "GIÁ TRỊ TRƯỚC THUẾ", "THUẾ VAT",
        "GIÁ TRỊ SAU THUẾ (ÁP DỤNG)", "PA MUA MỚI 100% (SAU THUẾ)", "TIẾT KIỆM TẬN DỤNG KHO"
    ])
    tdt_links = [
        (1, "CHI PHÍ BỒI THƯỜNG GPMB", 6),
        (2, "CHI PHÍ XÂY DỰNG", 8),
        (3, "CHI PHÍ THIẾT BỊ", 16),
        (4, "CHI PHÍ QUẢN LÝ DỰ ÁN", 22),
        (5, "CHI PHÍ TƯ VẤN ĐẦU TƯ XÂY DỰNG", 24),
        (6, "CHI PHÍ KHÁC", 49),
        (7, "CHI PHÍ DỰ PHÒNG", 56),
    ]
    for idx, (stt, label, th_r) in enumerate(tdt_links, start=8):
        ws_tdt.cell(idx, 1, stt).alignment = AL_C
        ws_tdt.cell(idx, 2, label).alignment = AL_L
        ws_tdt.cell(idx, 3, f"='Tong hop'!F{th_r}").font = F_LINK
        ws_tdt.cell(idx, 4, f"='Tong hop'!G{th_r}").font = F_LINK
        ws_tdt.cell(idx, 5, f"=ROUND(C{idx}+D{idx},0)").font = F_BOLD
        ws_tdt.cell(idx, 6, f"='Tong hop'!I{th_r}").font = F_LINK
        ws_tdt.cell(idx, 7, f"=MAX(0,F{idx}-E{idx})").font = F_NORM
        for col in range(1, 8):
            cell = ws_tdt.cell(idx, col)
            cell.border = B_ALL
            if col >= 3:
                cell.number_format = NUM_VND; cell.alignment = AL_R
            elif col in (1, 2):
                cell.font = F_BOLD if col == 2 else F_NORM

    tot_r = 15
    ws_tdt.cell(tot_r, 2, "TỔNG CỘNG TỔNG MỨC ĐẦU TƯ (ĐÃ LÀM TRÒN)").font = F_BOLD
    ws_tdt.cell(tot_r, 3, "=SUM(C8:C14)")
    ws_tdt.cell(tot_r, 4, "=SUM(D8:D14)")
    ws_tdt.cell(tot_r, 5, "=SUM(E8:E14)")
    ws_tdt.cell(tot_r, 6, "=SUM(F8:F14)")
    ws_tdt.cell(tot_r, 7, "=F15-E15")
    for col in range(1, 8):
        cell = ws_tdt.cell(tot_r, col)
        cell.fill = FILL_TOT; cell.font = F_BOLD; cell.border = B_TOT
        if col >= 3:
            cell.number_format = NUM_VND; cell.alignment = AL_R

    ws_tdt.cell(18, 2, "NGƯỜI LẬP DỰ TOÁN").font = F_BOLD; ws_tdt.cell(18, 2).alignment = AL_C
    ws_tdt.cell(18, 5, "NGƯỜI KIỂM TRA / PHÊ DUYỆT").font = F_BOLD; ws_tdt.cell(18, 5).alignment = AL_C
    setup_sheet(ws_tdt, {"A": 6, "B": 40, "C": 20, "D": 17, "E": 22, "F": 22, "G": 20})

    # ==========================================================================
    # SHEET 11: PTKTTC (Phụ tải + Thông số MBA + Phân tích Kinh tế Tài chính LIVE!)
    # ==========================================================================
    ws_pt["A1"] = "PHỤ LỤC: TÍNH TOÁN PHỤ TẢI & PHÂN TÍCH KINH TẾ - TÀI CHÍNH (PTKTTC)"
    ws_pt["A1"].font = F_TITLE
    ws_pt["A2"] = "=TDT!$A$4"
    ws_pt["A2"].font = F_LINK_B

    # Block 1: Load Table (Rows 4..)
    style_header_row(ws_pt, 4, ["STT", "Thiết bị phụ tải", "ĐVT", "Số lượng", "P định mức (kW)", "Tổng P lắp đặt (kW)", "Ghi chú"])
    lr = 5
    for row in load_s["rows"]:
        ws_pt.cell(lr, 1, row["stt"]).alignment = AL_C
        ws_pt.cell(lr, 2, row["name"]).alignment = AL_L
        ws_pt.cell(lr, 3, row["unit"]).alignment = AL_C
        ws_pt.cell(lr, 4, row["qty"]).font = F_INPUT; ws_pt.cell(lr, 4).alignment = AL_R
        ws_pt.cell(lr, 5, row["p_dm_kw"]).font = F_INPUT; ws_pt.cell(lr, 5).alignment = AL_R
        ws_pt.cell(lr, 6, f"=D{lr}*E{lr}").font = F_BOLD; ws_pt.cell(lr, 6).alignment = AL_R; ws_pt.cell(lr, 6).number_format = NUM_DEC
        for col in range(1, 8):
            ws_pt.cell(lr, col).border = B_ALL
            if col in (1, 2, 3, 7):
                ws_pt.cell(lr, col).font = F_NORM
        lr += 1
    r_pld = lr
    ws_pt.cell(r_pld, 2, "Tổng công suất lắp đặt ΣPlđ (kW)").font = F_BOLD
    ws_pt.cell(r_pld, 6, f"=SUM(F5:F{r_pld-1})" if r_pld > 5 else 0).number_format = NUM_DEC
    for col in range(1, 8):
        ws_pt.cell(r_pld, col).fill = FILL_TOT; ws_pt.cell(r_pld, col).font = F_BOLD; ws_pt.cell(r_pld, col).border = B_TOT

    # Block 2: PTKTTC Parameters & Live NPV / IRR / B/C
    p0 = r_pld + 2
    pt_b = budget_meta["ptkttc"]["base"]
    pt_assump = pt_b.get("assumptions") or {}
    pt_yrs = int(pt_assump.get("years") or 15)
    ws_pt.cell(p0, 1, f"PHÂN TÍCH HIỆU QUẢ KINH TẾ - TÀI CHÍNH ({pt_yrs} NĂM VẬN HÀNH — ĐVT: TRIỆU ĐỒNG)").font = F_SEC
    params_pt = [
        (p0 + 1, "Tổng vốn đầu tư trước thuế (Triệu đồng)", "=TDT!C15/1000000", F_LINK_B, "#,##0.00"),
        (p0 + 2, f"Sản lượng điện năm 1 ({pt_b.get('e_day_kwh', 0):g} kWh/ng × {pt_b.get('operating_days_yr', 312)} ng)", pt_b["annual_kwh"], F_INPUT, "#,##0"),
        (p0 + 3, "Giá bán điện bình quân (VNĐ/kWh)", pt_assump.get("sell_price", 2150), F_INPUT, "#,##0"),
        (p0 + 4, "Giá mua điện + chi phí truyền tải (VNĐ/kWh)", pt_assump.get("buy_price", 1960), F_INPUT, "#,##0"),
        (p0 + 5, "Tốc độ tăng trưởng phụ tải hàng năm", (pt_assump.get("growth_pct", 2.8)) / 100.0, F_INPUT, "0.0%"),
        (p0 + 6, "Lãi suất chiết khấu tài chính (WACC)", (pt_assump.get("wacc_pct", 9.2)) / 100.0, F_INPUT, "0.0%"),
        (p0 + 7, "Chi phí O&M hàng năm (% VĐT)", (pt_assump.get("om_pct", 2.5)) / 100.0, F_INPUT, "0.0%"),
        (p0 + 8, "Tổn thất điện năng MBA hàng năm (kWh/năm)", round(elec.get("annual_loss_kwh", 0)), F_INPUT, "#,##0"),
    ]
    for rr, lbl, val, fnt, nfmt in params_pt:
        ws_pt.cell(rr, 2, lbl).font = F_NORM; ws_pt.cell(rr, 2).border = B_ALL
        c = ws_pt.cell(rr, 3, val)
        c.font = fnt; c.number_format = nfmt; c.alignment = AL_R; c.border = B_ALL

    cf_hdr = p0 + 10
    style_header_row(ws_pt, cf_hdr, ["Năm", "Vốn ĐT (Tr.đ)", "Doanh thu (Tr.đ)", "Mua điện + Tổn thất + O&M (Tr.đ)", "Dòng tiền ròng NCF (Tr.đ)", "Dòng tiền tích lũy (Tr.đ)", "Ghi chú"])
    cf_y0 = cf_hdr + 1
    ws_pt.cell(cf_y0, 1, 0).alignment = AL_C
    ws_pt.cell(cf_y0, 2, f"=C{p0+1}").number_format = NUM_DEC
    ws_pt.cell(cf_y0, 3, 0).number_format = NUM_DEC
    ws_pt.cell(cf_y0, 4, 0).number_format = NUM_DEC
    ws_pt.cell(cf_y0, 5, f"=C{cf_y0}-B{cf_y0}-D{cf_y0}").number_format = NUM_DEC
    ws_pt.cell(cf_y0, 6, f"=E{cf_y0}").number_format = NUM_DEC
    ws_pt.cell(cf_y0, 7, "Năm đầu tư xây dựng")
    for col in range(1, 8):
        ws_pt.cell(cf_y0, col).border = B_ALL; ws_pt.cell(cf_y0, col).font = F_NORM

    for yr in range(1, pt_yrs + 1):
        rr = cf_y0 + yr
        ws_pt.cell(rr, 1, yr).alignment = AL_C
        ws_pt.cell(rr, 2, 0).number_format = NUM_DEC
        ws_pt.cell(rr, 3, f"=$C${p0+2}*((1+$C${p0+5})^(A{rr}-1))*$C${p0+3}/1000000").number_format = NUM_DEC
        ws_pt.cell(rr, 4, f"=($C${p0+2}*((1+$C${p0+5})^(A{rr}-1))+$C${p0+8})*$C${p0+4}/1000000+$C${p0+1}*$C${p0+7}").number_format = NUM_DEC
        ws_pt.cell(rr, 5, f"=C{rr}-B{rr}-D{rr}").number_format = NUM_DEC
        ws_pt.cell(rr, 6, f"=F{rr-1}+E{rr}").number_format = NUM_DEC
        ws_pt.cell(rr, 7, f'=IF(F{rr}>=0,"Đã hoàn vốn","Đang thu hồi vốn")')
        for col in range(1, 8):
            ws_pt.cell(rr, col).border = B_ALL; ws_pt.cell(rr, col).font = F_NORM
    cf_y15 = cf_y0 + pt_yrs

    # Summary KPI box next to PTKTTC params (cols E-F)
    ws_pt.cell(p0 + 1, 5, "CHỈ TIÊU HIỆU QUẢ DỰ ÁN (TÍNH TỰ ĐỘNG)").font = F_SEC
    ws_pt.cell(p0 + 2, 5, "Giá trị hiện tại ròng NPV (Triệu đồng):").font = F_BOLD
    c_npv = ws_pt.cell(p0 + 2, 6, f"=ROUND(NPV(C{p0+6},E{cf_y0+1}:E{cf_y15})+E{cf_y0},2)")
    c_npv.font = F_BOLD; c_npv.fill = FILL_TOT; c_npv.number_format = "#,##0.00"; c_npv.border = B_TOT

    ws_pt.cell(p0 + 3, 5, "Tỷ suất sinh lợi nội tại IRR (%):").font = F_BOLD
    c_irr = ws_pt.cell(p0 + 3, 6, f"=IFERROR(IRR(E{cf_y0}:E{cf_y15}),0)")
    c_irr.font = F_BOLD; c_irr.fill = FILL_TOT; c_irr.number_format = "0.00%"; c_irr.border = B_TOT

    ws_pt.cell(p0 + 4, 5, "Tỷ số Lợi ích / Chi phí (B/C):").font = F_BOLD
    c_bc = ws_pt.cell(p0 + 4, 6, f"=ROUND(NPV(C{p0+6},C{cf_y0+1}:C{cf_y15})/(B{cf_y0}+NPV(C{p0+6},D{cf_y0+1}:D{cf_y15})),3)")
    c_bc.font = F_BOLD; c_bc.fill = FILL_TOT; c_bc.number_format = "0.000"; c_bc.border = B_TOT

    ws_pt.cell(p0 + 5, 5, "Đánh giá tính khả thi dự án:").font = F_BOLD
    c_ok = ws_pt.cell(p0 + 5, 6, f'=IF(AND(F{p0+2}>0,F{p0+4}>=1),"KHẢ THI ĐẦU TƯ","CẦN XEM XÉT LẠI")')
    c_ok.font = F_LINK_B; c_ok.fill = FILL_SEC; c_ok.alignment = AL_C; c_ok.border = B_TOT
    ws_pt.cell(p0 + 6, 5, "Cơ sở VĐT & B/C: Dùng Tổng mức ĐT trước VAT (TDT!C15); B/C = PV(Doanh thu) / [VĐT + PV(Mua điện + Tổn thất + O&M)]").font = F_NOTE
    ws_pt.merge_cells(start_row=p0 + 6, start_column=5, end_row=p0 + 6, end_column=7)

    setup_sheet(ws_pt, {"A": 7, "B": 36, "C": 16, "D": 18, "E": 34, "F": 20, "G": 22})

    # ==========================================================================
    # SHEET 17: Do_thi_phu_tai (Bảng phân bố phụ tải 24h & Đồ thị bậc thang EVN)
    # ==========================================================================
    lp = result.get("load_profile") or {}
    lp_rows = list(lp.get("rows") or [])
    lp_cfg = lp.get("cfg") or {}
    if not lp_rows:
        p_fallback = round(float(elec.get("p_max_kw") or elec.get("p_total_kw") or 100.0), 2)
        lp_rows = [{
            "name": "Phụ tải tổng hợp trạm biến áp (mặc định)",
            "qty": 1,
            "p_dm_kw": p_fallback,
            "k_main": 0.85,
            "k_trial": 0.55,
            "hours_main": "7-11, 13-17",
            "hours_trial": "8-11, 14-16",
            "mask_main": [1 if (7 <= h < 11 or 13 <= h < 17) else 0 for h in range(24)],
            "mask_trial": [1 if (8 <= h < 11 or 14 <= h < 16) else 0 for h in range(24)],
        }]
    if lp_rows:
        from openpyxl.chart import ScatterChart, Reference, Series

        ws_lp = wb.create_sheet("Do_thi_phu_tai")
        ws_lp.views.sheetView[0].showGridLines = True
        ws_lp["A1"] = "PHÂN BỐ PHỤ TẢI ĐIỆN THEO GIỜ (24H) & ĐỒ THỊ PHỤ TẢI NGÀY ĐIỂN HÌNH"
        ws_lp["A1"].font = F_TITLE
        ws_lp["A2"] = f"{proj_title} | Ngày làm việc: {lp_cfg.get('working_days_month', 26)} ngày/tháng"
        ws_lp["A2"].font = F_SUB

        # Table 1: Hourly distribution (Main production — 80-90% Pđm)
        ws_lp["A4"] = f"1. BẢNG PHÂN BỐ PHỤ TẢI SẢN XUẤT CHÍNH THỨC THEO GIỜ (kW) — Hệ số tải {lp_cfg.get('main_pct', 85):g}% Pđm"
        ws_lp["A4"].font = F_SEC
        hdr_lp = ["STT", "Tên thiết bị phụ tải", "SL", "Pđm (kW)", "HS tải (%)", "Giờ SX chính"] + [f"{h}-{h+1}h" for h in range(24)]
        style_header_row(ws_lp, 5, hdr_lp)

        r_m0 = 6
        for idx, item in enumerate(lp_rows):
            rr = r_m0 + idx
            ws_lp.cell(rr, 1, idx + 1).alignment = AL_C
            ws_lp.cell(rr, 2, item["name"]).alignment = AL_L
            ws_lp.cell(rr, 3, item["qty"]).alignment = AL_R
            ws_lp.cell(rr, 4, item["p_dm_kw"]).alignment = AL_R
            c_km = ws_lp.cell(rr, 5, item.get("k_main", 0.85)); c_km.alignment = AL_R; c_km.number_format = NUM_PCT
            ws_lp.cell(rr, 6, item.get("hours_main", "")).alignment = AL_C
            mask = item.get("mask_main") or [0] * 24
            for h in range(24):
                c = ws_lp.cell(rr, 7 + h, f"=ROUND($C{rr}*$D{rr}*$E{rr},2)" if mask[h] else 0)
                c.alignment = AL_R
                c.number_format = "#,##0.##"
            for col in range(1, 31):
                cell = ws_lp.cell(rr, col)
                cell.border = B_ALL
                cell.font = F_INPUT if col in (3, 4, 5) else F_NORM

        r_m_tot = r_m0 + len(lp_rows)
        ws_lp.cell(r_m_tot, 2, "TỔNG PHỤ TẢI SẢN XUẤT CHÍNH P(t) (kW)").font = F_BOLD
        for h in range(24):
            col_l = get_column_letter(7 + h)
            c = ws_lp.cell(r_m_tot, 7 + h, f"=ROUND(SUM({col_l}{r_m0}:{col_l}{r_m_tot - 1}),2)")
            c.font = F_BOLD; c.fill = FILL_TOT; c.alignment = AL_R; c.number_format = "#,##0.##"
        for col in range(1, 31):
            ws_lp.cell(r_m_tot, col).border = B_TOT
            if col < 7:
                ws_lp.cell(r_m_tot, col).fill = FILL_TOT

        # Table 2: Trial / commissioning production hourly distribution (50-60% Pđm)
        r_t_title = r_m_tot + 2
        ws_lp.cell(r_t_title, 1, f"2. BẢNG PHÂN BỐ PHỤ TẢI CHẠY THỬ MÁY / SẢN XUẤT THỬ THEO GIỜ (kW) — Hệ số tải {lp_cfg.get('trial_pct', 55):g}% Pđm").font = F_SEC
        hdr_tr = ["STT", "Tên thiết bị phụ tải", "SL", "Pđm (kW)", "HS thử (%)", "Giờ SX thử"] + [f"{h}-{h+1}h" for h in range(24)]
        style_header_row(ws_lp, r_t_title + 1, hdr_tr)
        r_t0 = r_t_title + 2
        for idx, item in enumerate(lp_rows):
            rr = r_t0 + idx
            ws_lp.cell(rr, 1, idx + 1).alignment = AL_C
            ws_lp.cell(rr, 2, item["name"]).alignment = AL_L
            ws_lp.cell(rr, 3, item["qty"]).alignment = AL_R
            ws_lp.cell(rr, 4, item["p_dm_kw"]).alignment = AL_R
            c_kt = ws_lp.cell(rr, 5, item.get("k_trial", 0.55)); c_kt.alignment = AL_R; c_kt.number_format = NUM_PCT
            ws_lp.cell(rr, 6, item.get("hours_trial", "")).alignment = AL_C
            mask = item.get("mask_trial") or [0] * 24
            for h in range(24):
                c = ws_lp.cell(rr, 7 + h, f"=ROUND($C{rr}*$D{rr}*$E{rr},2)" if mask[h] else 0)
                c.alignment = AL_R
                c.number_format = "#,##0.##"
            for col in range(1, 31):
                cell = ws_lp.cell(rr, col)
                cell.border = B_ALL
                cell.font = F_INPUT if col in (3, 4, 5) else F_NORM

        r_t_tot = r_t0 + len(lp_rows)
        ws_lp.cell(r_t_tot, 2, "TỔNG PHỤ TẢI SẢN XUẤT THỬ P(t) (kW)").font = F_BOLD
        for h in range(24):
            col_l = get_column_letter(7 + h)
            c = ws_lp.cell(r_t_tot, 7 + h, f"=ROUND(SUM({col_l}{r_t0}:{col_l}{r_t_tot - 1}),2)")
            c.font = F_BOLD; c.fill = FILL_TOT; c.alignment = AL_R; c.number_format = "#,##0.##"
        for col in range(1, 31):
            ws_lp.cell(r_t_tot, col).border = B_TOT
            if col < 7:
                ws_lp.cell(r_t_tot, col).fill = FILL_TOT

        # KPI summary block
        r_kpi = r_t_tot + 2
        ws_lp.cell(r_kpi, 2, "CHỈ TIÊU ĐỒ THỊ PHỤ TẢI NGÀY").font = F_SEC
        ws_lp.cell(r_kpi, 3, "SX CHÍNH").font = F_SEC; ws_lp.cell(r_kpi, 3).alignment = AL_C
        ws_lp.cell(r_kpi, 4, "SX THỬ").font = F_SEC; ws_lp.cell(r_kpi, 4).alignment = AL_C
        ws_lp.cell(r_kpi, 5, "ĐVT").font = F_SEC; ws_lp.cell(r_kpi, 5).alignment = AL_C
        kpi_defs = [
            ("Công suất cực đại Pmax", f"=MAX(G{r_m_tot}:AD{r_m_tot})", f"=MAX(G{r_t_tot}:AD{r_t_tot})", "kW"),
            ("Công suất trung bình Ptb", f"=ROUND(AVERAGE(G{r_m_tot}:AD{r_m_tot}),2)", f"=ROUND(AVERAGE(G{r_t_tot}:AD{r_t_tot}),2)", "kW"),
            ("Điện năng tiêu thụ 1 ngày", f"=ROUND(SUM(G{r_m_tot}:AD{r_m_tot}),2)", f"=ROUND(SUM(G{r_t_tot}:AD{r_t_tot}),2)", "kWh/ngày"),
            (f"Sản lượng điện tháng ({lp_cfg.get('working_days_month', 26)} ngày)", f"=ROUND(C{r_kpi+3}*{lp_cfg.get('working_days_month', 26)},0)", f"=ROUND(D{r_kpi+3}*{lp_cfg.get('working_days_month', 26)},0)", "kWh/tháng"),
        ]
        for ki, (lbl, fm, ft, unit) in enumerate(kpi_defs, start=1):
            rr = r_kpi + ki
            ws_lp.cell(rr, 2, lbl).font = F_BOLD
            cm = ws_lp.cell(rr, 3, fm); cm.font = F_BOLD; cm.alignment = AL_R; cm.number_format = "#,##0.##"
            ct = ws_lp.cell(rr, 4, ft); ct.font = F_NORM; ct.alignment = AL_R; ct.number_format = "#,##0.##"
            ws_lp.cell(rr, 5, unit).alignment = AL_C
            for col in range(2, 6):
                ws_lp.cell(rr, col).border = B_ALL

        # Step-chart XY coordinate table (48 rows: exact orthogonal step line for Excel ScatterChart!)
        r_xy_hdr = r_kpi + 7
        ws_lp.cell(r_xy_hdr, 1, "Giờ (X)").font = F_SEC
        ws_lp.cell(r_xy_hdr, 2, "P_SX_Chính (kW)").font = F_SEC
        ws_lp.cell(r_xy_hdr, 3, "P_SX_Thử (kW)").font = F_SEC
        for h in range(24):
            col_l = get_column_letter(7 + h)
            r1 = r_xy_hdr + 1 + h * 2
            r2 = r1 + 1
            ws_lp.cell(r1, 1, h); ws_lp.cell(r1, 2, f"={col_l}{r_m_tot}"); ws_lp.cell(r1, 3, f"={col_l}{r_t_tot}")
            ws_lp.cell(r2, 1, h + 1); ws_lp.cell(r2, 2, f"={col_l}{r_m_tot}"); ws_lp.cell(r2, 3, f"={col_l}{r_t_tot}")
        r_xy_end = r_xy_hdr + 48

        def _mk_step_chart(title_txt: str, y_col: int, y_max_hint: float, anchor_cell: str):
            ch = ScatterChart()
            ch.scatterStyle = "line"
            ch.title = title_txt
            ch.legend = None
            ch.x_axis.title = "Thời gian (Giờ)"
            ch.y_axis.title = "KW"
            ch.x_axis.scaling.min = 0
            ch.x_axis.scaling.max = 24
            ch.x_axis.majorUnit = 1
            ch.y_axis.scaling.min = 0
            if y_max_hint > 0:
                ch.y_axis.scaling.max = y_max_hint
            ch.y_axis.majorUnit = 50
            ch.width = 22
            ch.height = 12
            xvals = Reference(ws_lp, min_col=1, min_row=r_xy_hdr + 1, max_row=r_xy_end)
            yvals = Reference(ws_lp, min_col=y_col, min_row=r_xy_hdr + 1, max_row=r_xy_end)
            s = Series(yvals, xvals, title=title_txt)
            s.graphicalProperties.line.solidFill = "000000"
            s.graphicalProperties.line.width = 28575  # 2.25pt crisp black EVN line
            ch.series.append(s)
            ws_lp.add_chart(ch, anchor_cell)

        _mk_step_chart(lp_cfg.get("title_main", "ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH"), 2, float(lp_cfg.get("y_max_main") or 0), f"F{r_kpi}")
        _mk_step_chart(lp_cfg.get("title_trial", "ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ"), 3, float(lp_cfg.get("y_max_trial") or 0), f"F{r_kpi + 25}")

        lp_widths = {"A": 6, "B": 32, "C": 10, "D": 11, "E": 12, "F": 16}
        for h in range(24):
            lp_widths[get_column_letter(7 + h)] = 7.5
        setup_sheet(ws_lp, lp_widths)

    # ==========================================================================
    # SHEET 18: Data_BangLuong (Nguồn dữ liệu gốc DUY NHẤT cho đơn giá lương)
    # ==========================================================================
    ws_dbl = wb.create_sheet("Data_BangLuong")
    ws_dbl["A1"] = f"DATA NGUỒN BẢNG LƯƠNG NHÂN CÔNG — {loc_prov.upper()} (VÙNG {loc_reg}{loc_col_txt}, NĂM {loc_yr})"
    ws_dbl["A1"].font = F_TITLE
    ws_dbl["A2"] = "=TDT!$A$4"
    ws_dbl["A2"].font = F_LINK_B
    ws_dbl["A3"] = f"Nguồn gốc: {loc_src} | LTT vùng tham chiếu: {loc_ltt_str} đ/tháng ({loc_ltt_doc}) | Hệ số địa bàn đặc biệt: ×{loc_coeff:g}"
    ws_dbl["A3"].font = F_NOTE
    ws_dbl["A4"] = "Ô VÀNG NHẠT #FFF9C4 (cột G, đã mở khóa) là NGUỒN NHẬP GỐC DUY NHẤT cho bảng lương. Sửa tại đây tự động lan sang Nhan_cong → May_TC → Don_gia_LD → DT_LapDat → XD/TB → Tong hop → TDT!E15."
    ws_dbl["A4"].font = F_NOTE
    style_header_row(ws_dbl, 5, [
        "STT", "Khóa tra cứu (duy nhất)", "Nhóm nhân công (CV 4895 / TT37/2026)", "Vùng / Cột / Năm",
        "HS đặc biệt", "ĐVT", "Đơn giá gốc (đ/công)", "Nguồn / Văn bản căn cứ", "Ghi chú tác động"
    ])
    db_r = 6
    for idx_b, (code, nc) in enumerate(active_labor.items(), 1):
        lr_meta = labor_rows_by_code.get(code, {})
        is_na = bool(nc.get("not_applicable") or lr_meta.get("not_applicable"))
        ws_dbl.cell(db_r, 1, idx_b).alignment = AL_C
        ws_dbl.cell(db_r, 2, code).alignment = AL_C
        ws_dbl.cell(db_r, 3, nc["name"]).alignment = AL_L
        ws_dbl.cell(db_r, 4, f"Vùng {loc_reg}{loc_col_txt} · {loc_yr}").alignment = AL_C
        c_sp = ws_dbl.cell(db_r, 5, loc_coeff); c_sp.alignment = AL_C; c_sp.number_format = "0.00"
        ws_dbl.cell(db_r, 6, nc["unit"]).alignment = AL_C
        if is_na:
            c_g = ws_dbl.cell(db_r, 7, "-"); c_g.font = F_NORM; c_g.alignment = AL_C
        else:
            c_g = ws_dbl.cell(db_r, 7, nc["base_rate"])
            c_g.font = F_INPUT_B; c_g.fill = FILL_INPUT; c_g.alignment = AL_R; c_g.number_format = NUM_VND
        ws_dbl.cell(db_r, 8, lr_meta.get("source_tag") or nc.get("rate_source") or loc_src).alignment = AL_L
        ws_dbl.cell(db_r, 9, "Lan tới Nhan_cong!F → May_TC / Don_gia_LD → TDT").alignment = AL_L
        for col in range(1, 10):
            cell = ws_dbl.cell(db_r, col)
            if col != 7:
                cell.font = F_NOTE if col in (8, 9) else F_NORM
            cell.border = B_ALL
        db_r += 1

    # Bảng tham chiếu đầy đủ 4 cột CV 4895/SXD-KTVL (đọc trực tiếp từ file JSON, không trùng khóa vùng tra cứu 6..19)
    try:
        import json as _json
        _w4895_path = Path(__file__).resolve().parent / "wages" / "qn_2026_cv4895.json"
        if _w4895_path.is_file():
            _w4895 = _json.loads(_w4895_path.read_text(encoding="utf-8"))
            _cols = _w4895.get("columns") or {}
            _ref_r = db_r + 2
            ws_dbl.cell(_ref_r, 1, "BẢNG THAM CHIẾU GỐC 4 CỘT CV 4895/SXD-KTVL (01/07/2026 — CHỈ ĐỌC THAM KHẢO, KHÔNG TRÙNG VÙNG TRA CỨU B6:B19)").font = F_SEC
            ws_dbl.merge_cells(start_row=_ref_r, start_column=1, end_row=_ref_r, end_column=9)
            for col in range(1, 10):
                ws_dbl.cell(_ref_r, col).fill = FILL_SEC; ws_dbl.cell(_ref_r, col).border = B_ALL
            style_header_row(ws_dbl, _ref_r + 1, [
                "STT", "Mã nhóm", "Tên nhóm nhân công", "ĐVT",
                "Cột [4] QN III", "Cột [5] KT III", "Cột [6] QN IV", "Cột [7] KT IV", "Ghi chú hệ số"
            ])
            _rr = _ref_r + 2
            for _i, _lo in enumerate(_w4895.get("labor_order") or [], 1):
                _lc = _lo["code"]
                ws_dbl.cell(_rr, 1, _i).alignment = AL_C
                ws_dbl.cell(_rr, 2, _lc).alignment = AL_C
                ws_dbl.cell(_rr, 3, _lo["name"]).alignment = AL_L
                ws_dbl.cell(_rr, 4, _lo.get("unit", "công")).alignment = AL_C
                for _ci, _ck in enumerate(("col4", "col5", "col6", "col7"), 5):
                    _rv = (_cols.get(_ck) or {}).get("rates", {}).get(_lc)
                    _cell = ws_dbl.cell(_rr, _ci, "-" if _rv is None else _rv)
                    _cell.alignment = AL_C if _rv is None else AL_R
                    if _rv is not None:
                        _cell.number_format = NUM_VND
                ws_dbl.cell(_rr, 9, "Tây Trà/TTB/TB: [6]×1,10 | Lý Sơn: [6]×1,17 (N1+VH+TLăn)").alignment = AL_L
                for col in range(1, 10):
                    ws_dbl.cell(_rr, col).border = B_ALL
                    ws_dbl.cell(_rr, col).font = F_NOTE if col == 9 else F_NORM
                _rr += 1
    except Exception:
        pass
    setup_sheet(ws_dbl, {"A": 6, "B": 18, "C": 46, "D": 18, "E": 12, "F": 8, "G": 20, "H": 36, "I": 38})

    # ==========================================================================
    # SHEET 19: Data_DM_HaoPhi (Bảng tổng hợp động SUMIFS từ DM_HaoPhi_ChiTiet)
    # ==========================================================================
    ws_ddm = wb.create_sheet("Data_DM_HaoPhi")
    ws_ddm["A1"] = f"DATA TỔNG HỢP ĐỊNH MỨC HAO PHÍ — {len(unique_norm_items)} MÃ CÔNG TÁC ({norm_meta['short_doc']})"
    ws_ddm["A1"].font = F_TITLE
    ws_ddm["A2"] = "=TDT!$A$4"
    ws_ddm["A2"].font = F_LINK_B
    ws_ddm["A3"] = "Bảng này TỔNG HỢP ĐỘNG (SUMIFS) từ sheet DM_HaoPhi_ChiTiet (nguồn sự thật DUY NHẤT cho định mức hao phí — không giữ 2 nguồn độc lập)."
    ws_ddm["A3"].font = F_NOTE
    ws_ddm["A4"] = "Không có ô vàng sửa tay ở sheet này. Muốn sửa định mức hao phí từng dòng VL/NC/MTC, hãy sửa ô vàng cột I trên sheet DM_HaoPhi_ChiTiet."
    ws_ddm["A4"].font = F_NOTE
    style_header_row(ws_ddm, 5, [
        "STT", "Mã ĐM (Khóa)", "Tên công tác lắp đặt / xây dựng / thí nghiệm", "ĐVT",
        "Tổng VL (VNĐ)", "ĐM NC1 (công)", "Mã NC1", "ĐM NC2 (công)", "Mã NC2",
        "ĐM MTC (ca)", "Mã MTC", "Nguồn / Truy vết"
    ])
    dm_r = 6
    ddm_row_map: Dict[str, int] = {}
    for idx_d, (nk, n) in enumerate(unique_norm_items, 1):
        ddm_row_map[n["code"]] = dm_r
        ws_ddm.cell(dm_r, 1, idx_d).alignment = AL_C
        ws_ddm.cell(dm_r, 2, n["code"]).alignment = AL_C
        ws_ddm.cell(dm_r, 3, n["name"]).alignment = AL_L
        ws_ddm.cell(dm_r, 4, n["unit"]).alignment = AL_C
        ws_ddm.cell(dm_r, 5, 0).alignment = AL_R
        ws_ddm.cell(dm_r, 6, 0).alignment = AL_R
        ws_ddm.cell(dm_r, 7, n.get("nc1") or "").alignment = AL_C
        ws_ddm.cell(dm_r, 8, 0).alignment = AL_R
        ws_ddm.cell(dm_r, 9, n.get("nc2") or "").alignment = AL_C
        ws_ddm.cell(dm_r, 10, 0).alignment = AL_R
        ws_ddm.cell(dm_r, 11, n.get("mtc") or "").alignment = AL_C
        if n.get("pending_dmtba36"):
            trace = f"DMTBA36 · chờ bổ sung hao phí (chưa có file DATA-DM38-2026.xlsx)"
        else:
            trace = f"tt38_2026_v1.json · key={nk} · section={n.get('section', '')}"
            if n["nc1_q"] == 0 and n["mtc_q"] == 0 and n["vlp"] == 0:
                trace += " (chờ bổ sung hao phí)"
        ws_ddm.cell(dm_r, 12, trace).alignment = AL_L
        for col in range(1, 13):
            cell = ws_ddm.cell(dm_r, col)
            cell.font = F_NOTE if col == 12 else F_NORM
            cell.border = B_ALL
        dm_r += 1
    setup_sheet(ws_ddm, {
        "A": 5, "B": 16, "C": 46, "D": 9, "E": 14, "F": 12,
        "G": 16, "H": 12, "I": 14, "J": 12, "K": 13, "L": 48
    })

    # ==========================================================================
    # SHEET 20: Data_GiaNhienLieu_CaMay (Nguồn gốc DUY NHẤT cho May_TC + NL)
    # ==========================================================================
    ws_dgcm = wb.create_sheet("Data_GiaNhienLieu_CaMay")
    ws_dgcm["A1"] = f"DATA NGUỒN GIÁ NHIÊN LIỆU & THÔNG SỐ CA MÁY ({loc_prov.upper()} · NĂM {loc_yr})"
    ws_dgcm["A1"].font = F_TITLE
    ws_dgcm["A2"] = "=TDT!$A$4"
    ws_dgcm["A2"].font = F_LINK_B
    ws_dgcm["A3"] = "Căn cứ: Phụ lục IV TT37/2026/TT-BXD + nhiên liệu Petrolimex + tt38_2026_v1.json. Khóa tra cứu duy nhất ở cột B."
    ws_dgcm["A3"].font = F_NOTE
    ws_dgcm["A4"] = "Ô VÀNG NHẠT #FFF9C4 (cột E, F, G, H, đã mở khóa) là NGUỒN NHẬP GỐC DUY NHẤT cho May_TC. Sửa tại đây tự động lan sang May_TC → Don_gia_LD → DT_LapDat → XD/TB → Tong hop → TDT!E15."
    ws_dgcm["A4"].font = F_NOTE
    style_header_row(ws_dgcm, 5, [
        "STT", "Mã máy (Khóa)", "Tên máy thi công & thiết bị thí nghiệm", "ĐVT",
        "Nguyên giá (VNĐ)", "Số ca/năm", "Nhiên liệu/ca (VNĐ)", "Khấu hao + SC + Khác (VNĐ)",
        "NC lái / vận hành", "Nguồn / Truy vết", "Ghi chú tác động"
    ])
    cm_r = 6
    for idx_m, (code, mc) in enumerate(active_machines.items(), 1):
        drv_nc = mc.get("driver_nc")
        drv_cnt = float(mc.get("driver_cnt", 0.0))
        drv_wage = round(drv_cnt * active_labor[drv_nc]["base_rate"]) if (drv_nc and drv_nc in active_labor and drv_cnt > 0) else 0
        dep_other = int(mc["dep_other_cost"]) if "dep_other_cost" in mc else max(0, round(mc["shift_rate"] - mc["fuel_cost"] - drv_wage))
        ws_dgcm.cell(cm_r, 1, idx_m).alignment = AL_C
        ws_dgcm.cell(cm_r, 2, code).alignment = AL_C
        ws_dgcm.cell(cm_r, 3, mc["name"]).alignment = AL_L
        ws_dgcm.cell(cm_r, 4, mc["unit"]).alignment = AL_C
        c_e = ws_dgcm.cell(cm_r, 5, mc["orig_price"]); c_e.font = F_INPUT; c_e.fill = FILL_INPUT; c_e.alignment = AL_R; c_e.number_format = NUM_VND
        c_f = ws_dgcm.cell(cm_r, 6, mc["shifts_yr"]); c_f.font = F_INPUT; c_f.fill = FILL_INPUT; c_f.alignment = AL_C; c_f.number_format = "#,##0"
        c_g = ws_dgcm.cell(cm_r, 7, mc["fuel_cost"]); c_g.font = F_INPUT; c_g.fill = FILL_INPUT; c_g.alignment = AL_R; c_g.number_format = NUM_VND
        c_h = ws_dgcm.cell(cm_r, 8, dep_other); c_h.font = F_INPUT; c_h.fill = FILL_INPUT; c_h.alignment = AL_R; c_h.number_format = NUM_VND
        ws_dgcm.cell(cm_r, 9, f"{drv_cnt:g} × {drv_nc}" if drv_nc and drv_cnt > 0 else "—").alignment = AL_C
        ws_dgcm.cell(cm_r, 10, "tt38_2026_v1.json · PL IV TT37/2026 + Petrolimex").alignment = AL_L
        ws_dgcm.cell(cm_r, 11, "Lan tới May_TC!E/F/G/I → Don_gia_LD → TDT").alignment = AL_L
        for col in range(1, 12):
            cell = ws_dgcm.cell(cm_r, col)
            if col not in (5, 6, 7, 8):
                cell.font = F_NOTE if col in (10, 11) else F_NORM
            cell.border = B_ALL
        cm_r += 1

    # Reference block: fuel prices from dm38_reference_data.json (region 2 before VAT, reference_only!)
    try:
        import json as _json
        _dm38_path = Path(__file__).resolve().parent / "norms" / "dm38_reference_data.json"
        if _dm38_path.is_file():
            _dm38 = _json.loads(_dm38_path.read_text(encoding="utf-8"))
            _fuels = _dm38.get("fuel_prices_region2_before_vat") or []
            if _fuels:
                _fr = cm_r + 2
                ws_dgcm.cell(_fr, 1, "GIÁ NHIÊN LIỆU THAM KHẢO (DATA-DM38-2026.xlsx · GIA NHIEN LIEU — vùng 2 trước VAT, CHỈ reference_only)").font = F_SEC
                ws_dgcm.merge_cells(start_row=_fr, start_column=1, end_row=_fr, end_column=11)
                for col in range(1, 12):
                    ws_dgcm.cell(_fr, col).fill = FILL_SEC; ws_dgcm.cell(_fr, col).border = B_ALL
                style_header_row(ws_dgcm, _fr + 1, [
                    "STT", "Mã NL", "Tên nhiên liệu / năng lượng", "ĐVT",
                    "Giá trước VAT", "Vùng giá", "Nguồn sheet", "Đối chiếu app", "", "", ""
                ])
                ws_dgcm.merge_cells(start_row=_fr + 1, start_column=8, end_row=_fr + 1, end_column=11)
                _fr_cur = _fr + 2
                for _fi, _fl in enumerate(_fuels, 1):
                    ws_dgcm.cell(_fr_cur, 1, _fi).alignment = AL_C
                    ws_dgcm.cell(_fr_cur, 2, _fl.get("fuel_id", "")).alignment = AL_C
                    ws_dgcm.cell(_fr_cur, 3, _fl.get("name", "")).alignment = AL_L
                    ws_dgcm.cell(_fr_cur, 4, _fl.get("unit", "")).alignment = AL_C
                    _cfp = ws_dgcm.cell(_fr_cur, 5, _fl.get("price_before_vat", 0))
                    _cfp.alignment = AL_R; _cfp.number_format = "#,##0.00"
                    ws_dgcm.cell(_fr_cur, 6, _fl.get("region", "")).alignment = AL_C
                    ws_dgcm.cell(_fr_cur, 7, _fl.get("source_sheet", "")).alignment = AL_C
                    ws_dgcm.cell(_fr_cur, 8, _fl.get("app_compare", "")).alignment = AL_L
                    ws_dgcm.merge_cells(start_row=_fr_cur, start_column=8, end_row=_fr_cur, end_column=11)
                    for col in range(1, 12):
                        ws_dgcm.cell(_fr_cur, col).border = B_ALL
                        ws_dgcm.cell(_fr_cur, col).font = F_NOTE if col >= 7 else F_NORM
                    _fr_cur += 1
    except Exception:
        pass
    setup_sheet(ws_dgcm, {
        "A": 5, "B": 14, "C": 42, "D": 8, "E": 17, "F": 12,
        "G": 16, "H": 20, "I": 17, "J": 38, "K": 34
    })

    # ==========================================================================
    # SHEET 21: DM_HaoPhi_ChiTiet (Chi tiết hao phí VL/NC/MTC từng mã — NGUỒN GỐC DUY NHẤT)
    # ==========================================================================
    ws_ct = wb.create_sheet("DM_HaoPhi_ChiTiet")
    ws_ct["A1"] = f"CHI TIẾT HAO PHÍ VẬT LIỆU / NHÂN CÔNG / MÁY THI CÔNG TỪNG MÃ ({len(unique_norm_items)} MÃ — MẪU DMTBA36 / DMDZ36)"
    ws_ct["A1"].font = F_TITLE
    ws_ct["A2"] = "=TDT!$A$4"
    ws_ct["A2"].font = F_LINK_B
    ws_ct["A3"] = "Ghi chú minh bạch nguồn: T4.4102–T4.4105 đã nạp chi tiết thật từ ảnh DMTBA36 (21/12/2026); T4.4106 dựng khung chờ sẵn theo mẫu (I=0 ô vàng chờ nhập, VL tổng tham chiếu 1.155 đ/m); AF.11213, AF.81122 chờ bổ sung hao phí. Lưu ý NC bậc 4,0/7: áp tạm theo Nhóm 4 lắp đặt điện & TBA (TT37/CV 4895) — giả định hiện hành, không khẳng định tương đương pháp lý, chờ xác nhận thẩm định."
    ws_ct["A3"].font = F_NOTE
    ws_ct["A4"] = "Ô VÀNG NHẠT #FFF9C4 (cột I Định mức, đã mở khóa) là NGUỒN DUY NHẤT; cột J (Đơn giá) link INDEX/MATCH → Gia_VTTB / Nhan_cong / May_TC; cột K = ROUND(I*J,0). Cộng nhóm & Don_gia_LD & Data_DM_HaoPhi lấy SUMIFS trực tiếp từ sheet này."
    ws_ct["A4"].font = F_NOTE
    style_header_row(ws_ct, 5, [
        "STT", "Mã ĐM", "Tên công tác", "ĐVT CT", "Nhóm (VL/NC/MTC)",
        "Mã hao phí", "Tên vật liệu / nhóm-bậc NC / máy TC", "ĐVT HP",
        "Định mức HP", "Đơn giá (VNĐ)", "Thành tiền (VNĐ)", "Nguồn DM38 / Truy vết", "Ghi chú / Cơ sở tính"
    ])
    FILL_VL = PatternFill("solid", fgColor="ECFDF5")
    FILL_NC = PatternFill("solid", fgColor="EFF6FF")
    FILL_MTC = PatternFill("solid", fgColor="FFFBEB")
    FILL_SUB = PatternFill("solid", fgColor="F1F5F9")

    ct_r = 6
    for _idx_b, (_nk, _n) in enumerate(unique_norm_items, 1):
        _code = _n["code"]
        _nm = _n["name"]
        _unit = _n["unit"]
        _sec = _n.get("section") or ""
        _is_pending = bool(_n.get("pending_dmtba36"))
        _sec_label = (
            "DMTBA36 (chờ file gốc)" if _is_pending else
            ("Ảnh DMTBA36 (21/12/2026)" if _n.get("dmtba36_detail") else
             ("DMDZ36 / TT36" if _sec == "TT36" else
              ("DMTBA36 / TT36" if _sec == "TB_LD" else
               ("DM TN05-2023 / TT05" if _sec in ("TT05", "TB_TN") else
                ("TT38/2026 (dg XDCB)" if _sec == "TT38" else "203/QĐ-EVN")))))
        )
        # Block header row
        ws_ct.cell(ct_r, 1, _idx_b).alignment = AL_C
        ws_ct.cell(ct_r, 2, _code).alignment = AL_C
        ws_ct.cell(ct_r, 3, _nm).alignment = AL_L
        ws_ct.cell(ct_r, 4, _unit).alignment = AL_C
        ws_ct.cell(ct_r, 5, "MÃ").alignment = AL_C
        ws_ct.cell(ct_r, 12, f"{_sec_label} · key={_nk}").alignment = AL_L
        ws_ct.cell(ct_r, 13, _n.get("pending_note") or ("Chờ bổ sung hao phí chi tiết DMTBA36" if _is_pending else "")).alignment = AL_L
        for col in range(1, 14):
            c = ws_ct.cell(ct_r, col)
            c.fill = FILL_SEC; c.font = F_SEC; c.border = B_ALL
        ct_r += 1
        _blk_first = ct_r

        _det_rows: List[Tuple[str, str, str, str, float, str, str, str]] = []
        _dm_det = _n.get("dmtba36_detail")
        if _dm_det:
            # EXACT real DMTBA36 breakdown (3 VL + 1 NC bậc 4,0/7 + 1 MTC=0!)
            _r_gie = ct_r
            _r_rap = ct_r + 1
            _det_rows.append((
                "VL", "GIE-LAU", "Giẻ lau", "kg", float(_dm_det["gie_lau_kg"]),
                f"=IFERROR(INDEX(Gia_VTTB!$E$6:$E${gia_last_r},MATCH(F{{r}},Gia_VTTB!$B$6:$B${gia_last_r},0)),0)",
                "Ảnh sheet DMTBA36 người dùng gửi 21/12/2026",
                "Link Gia_VTTB!E (GIE-LAU = 5.000 đ/kg)"
            ))
            _det_rows.append((
                "VL", "GIAY-RAP-MIN", "Giấy ráp mịn", "tờ", float(_dm_det["giay_rap_to"]),
                f"=IFERROR(INDEX(Gia_VTTB!$E$6:$E${gia_last_r},MATCH(F{{r}},Gia_VTTB!$B$6:$B${gia_last_r},0)),0)",
                "Ảnh sheet DMTBA36 người dùng gửi 21/12/2026",
                "Link Gia_VTTB!E (GIAY-RAP-MIN = 1.000 đ/tờ)"
            ))
            _det_rows.append((
                "VL", "VL-KHAC-PCT", "Vật liệu khác (10% × VL chính: giẻ lau + giấy ráp)", "%", float(_dm_det["vl_khac_pct"]),
                f"=K{_r_gie}+K{_r_rap}",
                "Ảnh sheet DMTBA36 người dùng gửi 21/12/2026",
                "Cột J = cơ sở VL chính (giẻ lau + giấy ráp); TT = % × J (không circular)"
            ))
            _det_rows.append((
                "NC", "NCXD-N04-TT37", "Nhân công bậc 4,0/7 (DMTBA36) → tạm áp Nhóm 4 (CV 4895/SXD-KTVL)", "công", float(_dm_det["nc_q"]),
                f"=IFERROR(INDEX(Nhan_cong!$H$6:$H${nc_last_r},MATCH(F{{r}},Nhan_cong!$B$6:$B${nc_last_r},0)),0)",
                "Ảnh DMTBA36 21/12/2026 (giá ảnh 287.882 đ/công chỉ tham chiếu)",
                "(a) Định mức & bậc gốc 4,0/7 từ ảnh DMTBA36; (b) Tạm áp Nhóm 4 lắp đặt điện & TBA theo TT37/CV 4895 (giả định hiện hành của app, chờ người dùng/cơ quan thẩm định xác nhận việc tạm áp Nhóm 4 — không khẳng định tương đương pháp lý); (c) Giá ảnh 287.882 đ/công chỉ tham chiếu."
            ))
            _det_rows.append((
                "MTC", "", "Không hao phí MTC theo DMTBA36", "ca", 0.0, "=0",
                "Ảnh sheet DMTBA36 người dùng gửi 21/12/2026",
                "Trống trên ảnh DMTBA36 (bỏ máy khoan cũ của T4.4103)"
            ))
        elif _code == "T4.4106" and _is_pending:
            # Ready-to-use skeleton matching T4.4102–T4.4105 (I=0 yellow unlocked, live J links, 0 fabricated numbers!)
            _r_gie = ct_r
            _r_rap = ct_r + 1
            _p_note = "Khung chờ theo mẫu T4.4102–T4.4105, định mức chưa có trong ảnh, VL tổng tham chiếu 1.155 đ/m"
            _det_rows.append((
                "VL", "GIE-LAU", "Giẻ lau (khung chờ — nhập định mức cột I khi có nguồn)", "kg", 0.0,
                f"=IFERROR(INDEX(Gia_VTTB!$E$6:$E${gia_last_r},MATCH(F{{r}},Gia_VTTB!$B$6:$B${gia_last_r},0)),0)",
                "Khung chờ DMTBA36 (chưa có số trong ảnh 21/12/2026)",
                _p_note
            ))
            _det_rows.append((
                "VL", "GIAY-RAP-MIN", "Giấy ráp mịn (khung chờ — nhập định mức cột I khi có nguồn)", "tờ", 0.0,
                f"=IFERROR(INDEX(Gia_VTTB!$E$6:$E${gia_last_r},MATCH(F{{r}},Gia_VTTB!$B$6:$B${gia_last_r},0)),0)",
                "Khung chờ DMTBA36 (chưa có số trong ảnh 21/12/2026)",
                _p_note
            ))
            _det_rows.append((
                "VL", "VL-KHAC-PCT", "Vật liệu khác (% × VL chính: giẻ lau + giấy ráp — khung chờ)", "%", 0.0,
                f"=K{_r_gie}+K{_r_rap}",
                "Khung chờ DMTBA36 (chưa có số trong ảnh 21/12/2026)",
                f"{_p_note}; cột J = K{_r_gie}+K{_r_rap}, TT = % × J"
            ))
            _det_rows.append((
                "NC", "NCXD-N04-TT37", "Nhân công bậc 4,0/7 (DMTBA36) → tạm áp Nhóm 4 (khung chờ)", "công", 0.0,
                f"=IFERROR(INDEX(Nhan_cong!$H$6:$H${nc_last_r},MATCH(F{{r}},Nhan_cong!$B$6:$B${nc_last_r},0)),0)",
                "Khung chờ DMTBA36 (giá ảnh 287.882 đ/công chỉ tham chiếu)",
                f"{_p_note}; (a) bậc gốc 4,0/7 mẫu DMTBA36; (b) tạm áp Nhóm 4 TT37/CV 4895 (giả định hiện hành, chờ người dùng/cơ quan thẩm định xác nhận việc tạm áp Nhóm 4); (c) giá ảnh 287.882 đ/công chỉ tham chiếu"
            ))
            _det_rows.append((
                "MTC", "", "Khung chờ MTC (0 có kiểm soát — chưa có trong ảnh DMTBA36)", "ca", 0.0, "=0",
                "Khung chờ DMTBA36 (chưa có số trong ảnh 21/12/2026)",
                _p_note
            ))
        else:
            # VL line(s) for non-DMTBA36-detailed codes
            _vlp = float(_n.get("vlp") or 0)
            if _vlp > 0 and _code in gia_vlp_row_map:
                _det_rows.append((
                    "VL", f"VLP-TH-{_code}",
                    f"VLP tổng hợp — {_code} (chờ file DMTBA36/DMDZ36 gốc để tách chi tiết)",
                    f"gói/{_unit}", 1.0,
                    f"=IFERROR(INDEX(Gia_VTTB!$E$6:$E${gia_last_r},MATCH(F{{r}},Gia_VTTB!$B$6:$B${gia_last_r},0)),0)",
                    f"tt38_2026_v1.json · key={_nk}",
                    "Chờ file DMTBA36/DMDZ36 gốc để tách chi tiết"
                ))
            else:
                _vl_note = _n.get("pending_note") or "0 có kiểm soát — không tự suy diễn giẻ lau/giấy ráp"
                _det_rows.append((
                    "VL", "",
                    "Chờ bổ sung hao phí VL (VL tổng tham chiếu 1.155 đ/m theo ảnh DMTBA36, chi tiết chưa thấy)" if _code == "T4.4106"
                    else ("Chờ bổ sung hao phí VL (chưa có file DMTBA36/DMDZ36 gốc)" if (_is_pending or (_n.get("nc1_q", 0) == 0 and _n.get("mtc_q", 0) == 0)) else "Không hao phí VL theo nguồn hiện có"),
                    "-", 0.0, "=0",
                    f"{_sec_label} · chờ bổ sung" if _is_pending else f"tt38_2026_v1.json · key={_nk}",
                    _vl_note
                ))

            # NC line(s)
            _has_nc = False
            if _n.get("nc1"):
                _nc1_c = _n["nc1"]
                _nc1_nm = (active_labor.get(_nc1_c) or {}).get("name") or _nc1_c
                _det_rows.append((
                    "NC", _nc1_c, _nc1_nm, "công", float(_n.get("nc1_q") or 0.0),
                    f"=IFERROR(INDEX(Nhan_cong!$H$6:$H${nc_last_r},MATCH(F{{r}},Nhan_cong!$B$6:$B${nc_last_r},0)),0)",
                    f"CV 4895/SXD-KTVL · tt38_2026_v1.json",
                    "Link Nhan_cong!H → Data_BangLuong!G (nhóm TT37)"
                ))
                _has_nc = True
            if _n.get("nc2"):
                _nc2_c = _n["nc2"]
                _nc2_nm = (active_labor.get(_nc2_c) or {}).get("name") or _nc2_c
                _det_rows.append((
                    "NC", _nc2_c, _nc2_nm, "công", float(_n.get("nc2_q") or 0.0),
                    f"=IFERROR(INDEX(Nhan_cong!$H$6:$H${nc_last_r},MATCH(F{{r}},Nhan_cong!$B$6:$B${nc_last_r},0)),0)",
                    f"CV 4895/SXD-KTVL · tt38_2026_v1.json",
                    "Link Nhan_cong!H → Data_BangLuong!G (nhóm thứ 2 cho TN)"
                ))
                _has_nc = True
            if not _has_nc:
                _det_rows.append((
                    "NC", "",
                    "Chờ bổ sung hao phí NC (chưa thấy chi tiết trên ảnh DMTBA36)" if _is_pending else "Không hao phí NC theo nguồn hiện có",
                    "công", 0.0, "=0",
                    f"{_sec_label} · chờ bổ sung" if _is_pending else f"tt38_2026_v1.json · key={_nk}",
                    "0 có kiểm soát — không tự bịa hệ số bậc 4,0/7"
                ))

            # MTC line(s)
            if _n.get("mtc"):
                _mc_c = _n["mtc"]
                _mc_nm = (active_machines.get(_mc_c) or {}).get("name") or _mc_c
                _det_rows.append((
                    "MTC", _mc_c, _mc_nm, "ca", float(_n.get("mtc_q") or 0.0),
                    f"=IFERROR(INDEX(May_TC!$J$6:$J${mtc_last_r},MATCH(F{{r}},May_TC!$B$6:$B${mtc_last_r},0)),0)",
                    f"PL IV TT37/2026 · tt38_2026_v1.json",
                    "Link May_TC!J (đã gồm khấu hao+NL+NC lái, không cộng trùng NC)"
                ))
            else:
                _det_rows.append((
                    "MTC", "",
                    "Chờ bổ sung hao phí MTC từ DMTBA36" if _is_pending else "Không hao phí MTC theo nguồn hiện có",
                    "ca", 0.0, "=0",
                    f"{_sec_label} · chờ bổ sung" if _is_pending else f"tt38_2026_v1.json · key={_nk}",
                    "0 có kiểm soát"
                ))

        _sub_stt = 1
        for _grp, _hcode, _hname, _hunit, _hq, _hpf, _hsrc, _hnote in _det_rows:
            _fill_g = FILL_VL if _grp == "VL" else (FILL_NC if _grp == "NC" else FILL_MTC)
            ws_ct.cell(ct_r, 1, _sub_stt).alignment = AL_C
            ws_ct.cell(ct_r, 2, _code).alignment = AL_C
            ws_ct.cell(ct_r, 3, _nm).alignment = AL_L
            ws_ct.cell(ct_r, 4, _unit).alignment = AL_C
            ws_ct.cell(ct_r, 5, _grp).alignment = AL_C
            ws_ct.cell(ct_r, 6, _hcode).alignment = AL_C
            ws_ct.cell(ct_r, 7, _hname).alignment = AL_L
            ws_ct.cell(ct_r, 8, _hunit).alignment = AL_C
            _ci = ws_ct.cell(ct_r, 9, _hq)
            _ci.font = F_INPUT; _ci.fill = FILL_INPUT; _ci.alignment = AL_R
            _ci.number_format = "0.0%" if _hunit == "%" else ("0.00000" if (0 < abs(_hq) < 0.01) else "0.000")
            _pf_eval = _hpf.format(r=ct_r)
            _cj = ws_ct.cell(ct_r, 10, _pf_eval)
            _cj.font = F_LINK if "!" in _pf_eval else F_NORM
            _cj.alignment = AL_R; _cj.number_format = NUM_VND
            _ck = ws_ct.cell(ct_r, 11, f"=ROUND(I{ct_r}*J{ct_r},0)")
            _ck.font = F_BOLD; _ck.alignment = AL_R; _ck.number_format = NUM_VND
            ws_ct.cell(ct_r, 12, _hsrc).alignment = AL_L
            ws_ct.cell(ct_r, 13, _hnote).alignment = AL_L
            for col in range(1, 14):
                _cc = ws_ct.cell(ct_r, col)
                _cc.border = B_ALL
                if col != 9:
                    _cc.fill = _fill_g
                if col in (1, 2, 3, 4, 5, 6, 7, 8):
                    _cc.font = F_BOLD if col == 5 else F_NORM
                elif col in (12, 13):
                    _cc.font = F_NOTE
            _sub_stt += 1
            ct_r += 1
        _blk_last = ct_r - 1

        # Subtotal rows: Cộng VL, Cộng NC, Cộng MTC (use tag SUM_* in col E so SUMIFS never double-counts!)
        _r_sub: Dict[str, int] = {}
        for _grp_s, _lbl_s in [("VL", "Cộng Vật liệu (VL)"), ("NC", "Cộng Nhân công (NC)"), ("MTC", "Cộng Máy thi công (MTC)")]:
            _r_sub[_grp_s] = ct_r
            ws_ct.cell(ct_r, 2, _code).alignment = AL_C
            ws_ct.cell(ct_r, 5, f"SUM_{_grp_s}").alignment = AL_C
            ws_ct.cell(ct_r, 7, _lbl_s).alignment = AL_R
            _cs = ws_ct.cell(ct_r, 11, f'=ROUND(SUMIFS($K${_blk_first}:$K${_blk_last},$B${_blk_first}:$B${_blk_last},B{ct_r},$E${_blk_first}:$E${_blk_last},"{_grp_s}"),0)')
            _cs.number_format = NUM_VND; _cs.alignment = AL_R
            for col in range(1, 14):
                _cc = ws_ct.cell(ct_r, col)
                _cc.fill = FILL_SUB; _cc.font = F_BOLD if col in (7, 11) else F_NOTE; _cc.border = B_ALL
            ct_r += 1

        # Block total row: TỔNG ĐƠN GIÁ TRỰC TIẾP
        ws_ct.cell(ct_r, 2, _code).alignment = AL_C
        ws_ct.cell(ct_r, 5, "TONG").alignment = AL_C
        ws_ct.cell(ct_r, 7, f"TỔNG ĐƠN GIÁ TRỰC TIẾP ({_code})").alignment = AL_R
        _ctot = ws_ct.cell(ct_r, 11, f"=K{_r_sub['VL']}+K{_r_sub['NC']}+K{_r_sub['MTC']}")
        _ctot.number_format = NUM_VND; _ctot.alignment = AL_R
        for col in range(1, 14):
            _cc = ws_ct.cell(ct_r, col)
            _cc.fill = FILL_TOT; _cc.font = F_BOLD; _cc.border = B_TOT
        ct_r += 1

    ct_last_r = ct_r - 1
    ws_ct.freeze_panes = "D6"
    ws_ct.auto_filter.ref = f"A5:M{ct_last_r}"
    ws_ct.print_title_rows = "1:5"
    setup_sheet(ws_ct, {
        "A": 5, "B": 15, "C": 36, "D": 9, "E": 11, "F": 18,
        "G": 42, "H": 10, "I": 12, "J": 15, "K": 16, "L": 34, "M": 42
    })

    # Patch Data_DM_HaoPhi (sheet 19) to aggregate LIVE via SUMIFS from DM_HaoPhi_ChiTiet (single source of truth!)
    for _nk, _n in unique_norm_items:
        _c_code = _n["code"]
        _dr = ddm_row_map[_c_code]
        _ce = ws_ddm.cell(_dr, 5, f'=ROUND(SUMIFS(DM_HaoPhi_ChiTiet!$K$6:$K${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dr},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"VL"),0)')
        _ce.font = F_LINK; _ce.alignment = AL_R; _ce.number_format = NUM_VND
        _cf = ws_ddm.cell(_dr, 6, f'=IF(G{_dr}="",0,SUMIFS(DM_HaoPhi_ChiTiet!$I$6:$I${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dr},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"NC",DM_HaoPhi_ChiTiet!$F$6:$F${ct_last_r},G{_dr}))')
        _cf.font = F_LINK; _cf.alignment = AL_R; _cf.number_format = "0.000"
        _ch = ws_ddm.cell(_dr, 8, f'=IF(I{_dr}="",0,SUMIFS(DM_HaoPhi_ChiTiet!$I$6:$I${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dr},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"NC",DM_HaoPhi_ChiTiet!$F$6:$F${ct_last_r},I{_dr}))')
        _ch.font = F_LINK; _ch.alignment = AL_R; _ch.number_format = "0.000"
        _cj = ws_ddm.cell(_dr, 10, f'=IF(K{_dr}="",0,SUMIFS(DM_HaoPhi_ChiTiet!$I$6:$I${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dr},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"MTC",DM_HaoPhi_ChiTiet!$F$6:$F${ct_last_r},K{_dr}))')
        _cj.font = F_LINK; _cj.alignment = AL_R; _cj.number_format = "0.000"

    # Patch Don_gia_LD E (VL), J (NC), M (MTC) to pull LIVE via SUMIFS directly from DM_HaoPhi_ChiTiet!
    for _nk, _n in unique_norm_items:
        _dg_r = dgld_row_map[_nk]
        _vl_tot_f = f'=ROUND(SUMIFS(DM_HaoPhi_ChiTiet!$K$6:$K${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dg_r},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"VL"),0)'
        _nc_tot_f = f'=ROUND(SUMIFS(DM_HaoPhi_ChiTiet!$K$6:$K${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dg_r},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"NC"),0)'
        _mt_tot_f = f'=ROUND(SUMIFS(DM_HaoPhi_ChiTiet!$K$6:$K${ct_last_r},DM_HaoPhi_ChiTiet!$B$6:$B${ct_last_r},B{_dg_r},DM_HaoPhi_ChiTiet!$E$6:$E${ct_last_r},"MTC"),0)'
        ws_dgld.cell(_dg_r, 5, _vl_tot_f).font = F_LINK
        ws_dgld.cell(_dg_r, 10, _nc_tot_f).font = F_LINK_B
        ws_dgld.cell(_dg_r, 13, _mt_tot_f).font = F_LINK_B

    # Universal post-pass across ALL sheets:
    # - Keep every sheet UNPROTECTED (no password, no editing lock)
    # - Unlock all editable input cells (F_INPUT / F_INPUT_B) + highlight pale yellow (#FFF9C4)
    # - Keep all formula cells locked-flagged & clearly distinguished (never yellow input fill)
    for ws in wb.worksheets:
        ws.protection.sheet = False
        ws.protection.selectLockedCells = False
        ws.protection.selectUnlockedCells = False
        for row in ws.iter_rows():
            for cell in row:
                v = cell.value
                if isinstance(v, str) and v.startswith("="):
                    cell.protection = PROT_LOCK
                else:
                    f_rgb = (cell.font.color.rgb or "") if (cell.font and cell.font.color and cell.font.color.type == "rgb") else ""
                    if f_rgb.endswith("0000FF"):
                        cell.protection = PROT_UNLOCK
                        cell.fill = FILL_INPUT

    wb.calculation.calcMode = "auto"
    wb.calculation.fullCalcOnLoad = True
    buf = io.BytesIO()
    wb.save(buf)
    return inject_cached_formula_values(wb, buf.getvalue())


# ==============================================================================
# 2. FORMAL VIETNAMESE EVNCPC 2026 BCKTKT REPORT (.DOCX — TEMPLATE-PRESERVING)
# ==============================================================================
def export_docx_bytes(result: Dict[str, Any], part: str = "tm1") -> bytes:
    """Export EVNCPC 2026 BCKTKT Report preserving 100% original Word template formatting with yellow highlights."""
    from .docx_bcktkt import build_bcktkt_docx_bytes
    return build_bcktkt_docx_bytes(result, part=part)


def export_load_profile_docx_bytes(
    result: Dict[str, Any],
    chart_main_png: bytes | None = None,
    chart_trial_png: bytes | None = None,
) -> bytes:
    """Export official EVN Load Registration Word Pack (Mẫu M-04 + Bảng kê thiết bị + Biểu đồ phụ tải 24h)."""
    from .docx_load_profile import build_load_profile_docx_bytes
    return build_load_profile_docx_bytes(result, chart_main_png=chart_main_png, chart_trial_png=chart_trial_png)


def _export_dxf_pure_python_r12(result: Dict[str, Any]) -> bytes:
    """Zero-dependency pure-Python AutoCAD R12 ASCII DXF generator (used seamlessly in browser Pyodide)."""
    g = result["geometry"]
    elec = result["electrical"]
    inp = result["inputs"]
    above = g["pole_above_m"]
    buried = g["pole_buried_m"]
    top_r = g["pole_top_r_m"]
    bot_r = g["pole_bot_r_m"]
    stype = g["station_type"]

    layers = [
        ("COT_BTLT", 7), ("XA_THEP", 4), ("MBA", 2), ("THIET_BI", 1),
        ("DAY_DAN", 1), ("TU_HA_THE", 5), ("MONG", 6), ("TIEP_DIA", 3),
        ("KICH_THUOC", 3), ("TEXT", 7), ("KHUNG_TEN", 7),
    ]
    ent: List[str] = []

    def add_line(x1, y1, x2, y2, layer="0"):
        ent.extend(["0", "LINE", "8", layer, "10", f"{x1:.4f}", "20", f"{y1:.4f}", "30", "0.0", "11", f"{x2:.4f}", "21", f"{y2:.4f}", "31", "0.0"])

    def add_poly(pts, layer="0", close=True):
        for i in range(len(pts) - (0 if close else 1)):
            p1, p2 = pts[i], pts[(i + 1) % len(pts)]
            add_line(p1[0], p1[1], p2[0], p2[1], layer)

    def add_rect(x, y, w, h, layer="0"):
        add_poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], layer, close=True)

    def add_circle(cx, cy, r, layer="0"):
        ent.extend(["0", "CIRCLE", "8", layer, "10", f"{cx:.4f}", "20", f"{cy:.4f}", "30", "0.0", "40", f"{r:.4f}"])

    def add_text(x, y, s, h=0.22, layer="TEXT"):
        clean = str(s).encode("ascii", "ignore").decode("ascii") or "TBA"
        ent.extend(["0", "TEXT", "8", layer, "10", f"{x:.4f}", "20", f"{y:.4f}", "30", "0.0", "40", f"{h:.4f}", "1", clean])

    # Ground line
    add_line(-5.0, 0, 6.0, 0, "TIEP_DIA")
    add_text(-4.8, 0.12, "GL +/-0.000 MAT DAT TU NHIEN", 0.2, "KICH_THUOC")

    def draw_pole(cx):
        add_poly([(cx - bot_r, -buried), (cx - top_r, above), (cx + top_r, above), (cx + bot_r, -buried)], "COT_BTLT")
        add_line(cx, -buried - 0.3, cx, above + 0.3, "KICH_THUOC")
        add_rect(cx - 0.85, -buried - 0.15, 1.7, 0.55, "MONG")

    if stype in ("treo_2cot_hinh2", "gian_2cot", "treo_cot_doi_ngang_16m"):
        sp = g["pole_spacing_m"] / 2.0
        draw_pole(-sp)
        draw_pole(sp)
    elif stype != "bet_kiosk":
        draw_pole(0.0)

    mba_l = g["mba_dims_m"]["l"]
    mba_h = g["mba_dims_m"]["h"]
    y_mba = g["elev_mba_m"]
    mba_x = (g["pole_spacing_m"] / 2.0 + 0.96) if stype in ("treo_2cot_hinh2", "treo_cot_doi_ngang_16m") else (0.92 if stype == "treo_1cot" else 0.0)

    if stype == "bet_kiosk":
        add_rect(-2.2, -0.5, 4.4, 0.7, "MONG")
        add_rect(-1.8, 0.2, 3.6, 2.3, "MBA")
        add_text(-1.4, 1.3, f"TRAM KIOSK {elec['mba_kva']}kVA", 0.26, "TEXT")
    else:
        y_la = g["elev_la_m"]
        y_fco = g["elev_fco_m"]
        add_rect(mba_x - 1.0, y_la - 0.06, 2.0, 0.12, "XA_THEP")
        add_rect(mba_x - 0.95, y_fco - 0.06, 1.9, 0.12, "XA_THEP")
        for ox in (-0.45, 0.0, 0.45):
            add_rect(mba_x + ox - 0.05, y_la + 0.06, 0.10, 0.38, "THIET_BI")
            add_line(mba_x + ox, y_fco + 0.06, mba_x + ox + 0.16, y_fco + 0.50, "THIET_BI")
        add_text(mba_x + 1.3, y_la, f"+{y_la:.2f}m XA CSV ({elec['la_code']})", 0.2, "KICH_THUOC")
        add_text(mba_x + 1.3, y_fco, f"+{y_fco:.2f}m XA FCO ({elec['fco_code']})", 0.2, "KICH_THUOC")
        add_rect(mba_x - mba_l / 2, y_mba, mba_l, mba_h, "MBA")
        for i in range(1, 9):
            fx = mba_x - mba_l / 2 + (mba_l * i) / 9.0
            add_line(fx, y_mba + 0.10, fx, y_mba + mba_h - 0.10, "MBA")
        add_rect(mba_x - mba_l * 0.3, y_mba + mba_h + 0.18, mba_l * 0.55, 0.20, "MBA")
        add_text(mba_x + mba_l / 2 + 0.3, y_mba + mba_h * 0.5, f"+{y_mba:.2f}m MBA {elec['mba_kva']}kVA ({elec['voltage_label']})", 0.22, "KICH_THUOC")
        cab_w = g["cabinet_dims_m"]["w"]
        cab_h = g["cabinet_dims_m"]["h"]
        y_cab = g["elev_cab_m"]
        cab_x = (-g["pole_spacing_m"] / 2.0 - 0.65) if stype == "treo_cot_doi_ngang_16m" else mba_x
        add_rect(cab_x - cab_w / 2, y_cab, cab_w, cab_h, "TU_HA_THE")
        add_line(cab_x, y_cab, cab_x, y_cab + cab_h, "TU_HA_THE")
        add_text(cab_x + cab_w / 2 + 0.3, y_cab + cab_h * 0.5, f"+{y_cab:.2f}m TU HA AP AT-{elec['mccb_a']}A", 0.2, "KICH_THUOC")

    # Right side: Single-Line Diagram
    sx = 11.5
    add_text(sx - 2.6, above + 0.5, f"SO DO NGUYEN LY TBA {elec['mba_kva']}kVA - {elec['voltage_label']}", 0.28, "TEXT")
    add_line(sx - 2.6, above - 0.3, sx + 2.6, above - 0.3, "DAY_DAN")
    add_line(sx, above - 0.3, sx, above - 1.6, "DAY_DAN")
    add_line(sx, above - 1.0, sx + 1.0, above - 1.0, "THIET_BI")
    add_rect(sx + 1.0, above - 1.15, 0.65, 0.30, "THIET_BI")
    add_text(sx + 1.85, above - 1.1, elec["la_code"], 0.2, "TEXT")
    add_line(sx, above - 1.6, sx - 0.25, above - 2.35, "THIET_BI")
    add_line(sx, above - 2.35, sx, above - 3.6, "DAY_DAN")
    add_text(sx + 0.55, above - 2.1, f"{elec['fco_code']} ({elec['fuse_code']})", 0.2, "TEXT")
    add_circle(sx, above - 4.2, 0.6, "MBA")
    add_circle(sx, above - 5.1, 0.6, "MBA")
    add_text(sx + 0.9, above - 4.7, f"MBA {elec['mba_kva']}kVA Dyn11", 0.22, "TEXT")
    add_line(sx, above - 5.7, sx, above - 8.2, "TU_HA_THE")
    add_circle(sx, above - 6.3, 0.22, "THIET_BI")
    add_text(sx + 0.55, above - 6.4, f"03 TI {elec['ti_ratio']} / kWh 3P", 0.2, "TEXT")
    add_line(sx, above - 7.1, sx - 0.25, above - 7.6, "TU_HA_THE")
    add_text(sx + 0.55, above - 7.4, f"MCCB AT-{elec['mccb_a']}A", 0.2, "TEXT")
    add_line(sx - 2.0, above - 8.2, sx + 2.0, above - 8.2, "TU_HA_THE")
    add_text(sx - 2.0, above - 8.6, f"THANH CAI 0.4kV ({elec['busbar_spec']})", 0.2, "TEXT")

    # Title block
    add_rect(-5.0, -4.4, 22.0, 1.5, "KHUNG_TEN")
    add_text(-4.7, -3.45, f"TRAM: {inp.get('substation_name', 'TBA')} | SO HIEU: {inp.get('project_code', '')} | XT: {inp.get('feeder_name', '')}", 0.24, "TEXT")
    add_text(-4.7, -4.05, f"CONG TRINH: {inp.get('project_name', '')} | SUBSTATIONCAD 3D (EVNCPC)", 0.19, "TEXT")

    out: List[str] = [
        "0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "0", "ENDSEC",
        "0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LAYER", "70", str(len(layers)),
    ]
    for lname, col in layers:
        out.extend(["0", "LAYER", "2", lname, "70", "0", "62", str(col), "6", "CONTINUOUS"])
    out.extend(["0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"])
    out.extend(ent)
    out.extend(["0", "ENDSEC", "0", "EOF"])
    return ("\n".join(out) + "\n").encode("utf-8")


# ==============================================================================
# 3. CRISP AUTOCAD R2010 DRAWING (.DXF) VIA EZDXF (WITH PURE-PYTHON FALLBACK)
# ==============================================================================
def export_dxf_bytes(result: Dict[str, Any], svg_pages: Optional[List[str]] = None) -> bytes:
    """
    Generate a crisp AutoCAD R2010 DXF drawing matching all 9 A3 sheets (BV-01..BV-09)
    when `svg_pages` is provided, or fallback elevation+SLD when called standalone.
    """
    if svg_pages:
        return export_drawings_dxf_bytes(svg_pages)

    try:
        import ezdxf
    except Exception:
        return _export_dxf_pure_python_r12(result)

    doc = ezdxf.new("R2010", setup=True)
    msp = doc.modelspace()

    layers = [
        ("COT_BTLT", 7),
        ("XA_THEP", 4),
        ("MBA", 2),
        ("THIET_BI", 1),
        ("DAY_DAN", 1),
        ("TU_HA_THE", 5),
        ("MONG", 6),
        ("TIEP_DIA", 3),
        ("KICH_THUOC", 3),
        ("HATCH", 8),
        ("TEXT", 7),
        ("KHUNG_TEN", 7),
    ]
    for lname, col in layers:
        if lname not in doc.layers:
            doc.layers.add(lname, color=col)

    g = result["geometry"]
    elec = result["electrical"]
    inp = result["inputs"]
    above = g["pole_above_m"]
    buried = g["pole_buried_m"]
    top_r = g["pole_top_r_m"]
    bot_r = g["pole_bot_r_m"]
    stype = g["station_type"]

    def rect(x, y, w, h, layer):
        msp.add_lwpolyline([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], close=True, dxfattribs={"layer": layer})

    def hatch_rect(x, y, w, h, pattern="ANSI31", scale=0.12):
        ht = msp.add_hatch(color=8, dxfattribs={"layer": "HATCH"})
        ht.set_pattern_fill(pattern, scale=scale)
        ht.paths.add_polyline_path([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], is_closed=True)

    def txt(x, y, text, h=0.22, layer="TEXT"):
        msp.add_text(str(text), height=h, dxfattribs={"layer": layer, "insert": (x, y)})

    # Ground line + soil hatch
    msp.add_line((-5.0, 0), (6.0, 0), dxfattribs={"layer": "TIEP_DIA"})
    hatch_rect(-5.0, -0.5, 11.0, 0.5, "ANSI31", 0.16)
    txt(-4.8, 0.12, "GL +/-0.000 MAT DAT TU NHIEN", 0.2, "KICH_THUOC")

    def draw_pole(cx):
        msp.add_lwpolyline(
            [(cx - bot_r, -buried), (cx - top_r, above), (cx + top_r, above), (cx + bot_r, -buried)],
            close=True, dxfattribs={"layer": "COT_BTLT"}
        )
        # Centerline
        msp.add_line((cx, -buried - 0.3), (cx, above + 0.3), dxfattribs={"layer": "KICH_THUOC", "linetype": "CENTER"})
        # Foundation block + concrete hatch
        rect(cx - 0.85, -buried - 0.15, 1.7, 0.55, "MONG")
        hatch_rect(cx - 0.85, -buried - 0.15, 1.7, 0.55, "AR-CONC", 0.04)

    if stype in ("treo_2cot_hinh2", "gian_2cot", "treo_cot_doi_ngang_16m"):
        sp = g["pole_spacing_m"] / 2.0
        draw_pole(-sp)
        draw_pole(sp)
    else:
        draw_pole(0.0)

    # Crossarms + Equipment
    mba_l = g["mba_dims_m"]["l"]
    mba_h = g["mba_dims_m"]["h"]
    y_mba = g["elev_mba_m"]
    mba_x = (g["pole_spacing_m"] / 2.0 + 0.96) if stype in ("treo_2cot_hinh2", "treo_cot_doi_ngang_16m") else (0.92 if stype == "treo_1cot" else 0.0)

    if stype != "bet_kiosk":
        y_la = g["elev_la_m"]
        y_fco = g["elev_fco_m"]
        rect(mba_x - 1.0, y_la - 0.06, 2.0, 0.12, "XA_THEP")
        rect(mba_x - 0.95, y_fco - 0.06, 1.9, 0.12, "XA_THEP")
        for ox in (-0.45, 0.0, 0.45):
            rect(mba_x + ox - 0.05, y_la + 0.06, 0.10, 0.38, "THIET_BI")
            msp.add_line((mba_x + ox, y_fco + 0.06), (mba_x + ox + 0.16, y_fco + 0.50), dxfattribs={"layer": "THIET_BI"})
        txt(mba_x + 1.3, y_la, f"+{y_la:.2f}m XA CSV ({elec['la_code']})", 0.2, "KICH_THUOC")
        txt(mba_x + 1.3, y_fco, f"+{y_fco:.2f}m XA FCO ({elec['fco_code']})", 0.2, "KICH_THUOC")

    # Detailed MBA with cooling fins + conservator + 3 HV bushings
    rect(mba_x - mba_l / 2, y_mba, mba_l, mba_h, "MBA")
    for i in range(1, 9):
        fx = mba_x - mba_l / 2 + (mba_l * i) / 9.0
        msp.add_line((fx, y_mba + 0.10), (fx, y_mba + mba_h - 0.10), dxfattribs={"layer": "MBA"})
    # Conservator cylinder
    rect(mba_x - mba_l * 0.3, y_mba + mba_h + 0.18, mba_l * 0.55, 0.20, "MBA")
    for bx in (-mba_l * 0.28, 0.0, mba_l * 0.28):
        rect(mba_x + bx - 0.04, y_mba + mba_h, 0.08, 0.44, "THIET_BI")
    txt(mba_x + mba_l / 2 + 0.3, y_mba + mba_h * 0.5, f"+{y_mba:.2f}m MBA {elec['mba_kva']}kVA ({elec['voltage_label']})", 0.22, "KICH_THUOC")

    # TC-MBA Support truss + foundation
    if stype in ("treo_1cot", "treo_2cot_hinh2", "treo_cot_doi_ngang_16m"):
        rect(mba_x - 0.36, -0.75, 0.72, y_mba + 0.75, "XA_THEP")
        for k in range(5):
            yy0 = 0.15 + k * (y_mba - 0.3) / 5.0
            yy1 = 0.15 + (k + 1) * (y_mba - 0.3) / 5.0
            p1 = (mba_x - 0.36, yy0) if k % 2 == 0 else (mba_x + 0.36, yy0)
            p2 = (mba_x + 0.36, yy1) if k % 2 == 0 else (mba_x - 0.36, yy1)
            msp.add_line(p1, p2, dxfattribs={"layer": "XA_THEP"})
        rect(mba_x - 0.55, -0.90, 1.10, 0.90, "MONG")
        hatch_rect(mba_x - 0.55, -0.90, 1.10, 0.90, "AR-CONC", 0.04)

    # LV Cabinet (opposite side of double pole for 16m transverse pole!)
    cab_w = g["cabinet_dims_m"]["w"]
    cab_h = g["cabinet_dims_m"]["h"]
    y_cab = g["elev_cab_m"]
    cab_x = (-g["pole_spacing_m"] / 2.0 - 0.65) if stype == "treo_cot_doi_ngang_16m" else mba_x
    rect(cab_x - cab_w / 2, y_cab, cab_w, cab_h, "TU_HA_THE")
    msp.add_line((cab_x, y_cab), (cab_x, y_cab + cab_h), dxfattribs={"layer": "TU_HA_THE"})
    txt(cab_x + cab_w / 2 + 0.3, y_cab + cab_h * 0.5, f"+{y_cab:.2f}m TU HA AP AT-{elec['mccb_a']}A", 0.2, "KICH_THUOC")

    # Right Side: Single-Line Diagram (Đ-03)
    sx = 11.5
    txt(sx - 2.6, above + 0.5, f"SO DO NGUYEN LY TBA {elec['mba_kva']}kVA - {elec['voltage_label']}", 0.28, "TEXT")
    msp.add_line((sx - 2.6, above - 0.3), (sx + 2.6, above - 0.3), dxfattribs={"layer": "DAY_DAN"})
    msp.add_line((sx, above - 0.3), (sx, above - 1.6), dxfattribs={"layer": "DAY_DAN"})
    msp.add_line((sx, above - 1.0), (sx + 1.0, above - 1.0), dxfattribs={"layer": "THIET_BI"})
    rect(sx + 1.0, above - 1.15, 0.65, 0.30, "THIET_BI")
    txt(sx + 1.85, above - 1.1, elec["la_code"], 0.2, "TEXT")
    msp.add_line((sx, above - 1.6), (sx - 0.25, above - 2.35), dxfattribs={"layer": "THIET_BI"})
    msp.add_line((sx, above - 2.35), (sx, above - 3.6), dxfattribs={"layer": "DAY_DAN"})
    txt(sx + 0.55, above - 2.1, f"{elec['fco_code']} ({elec['fuse_code']})", 0.2, "TEXT")
    msp.add_circle((sx, above - 4.2), 0.6, dxfattribs={"layer": "MBA"})
    msp.add_circle((sx, above - 5.1), 0.6, dxfattribs={"layer": "MBA"})
    txt(sx + 0.9, above - 4.7, f"MBA {elec['mba_kva']}kVA Dyn11", 0.22, "TEXT")
    msp.add_line((sx, above - 5.7), (sx, above - 8.2), dxfattribs={"layer": "TU_HA_THE"})
    msp.add_circle((sx, above - 6.3), 0.22, dxfattribs={"layer": "THIET_BI"})
    txt(sx + 0.55, above - 6.4, f"03 TI {elec['ti_ratio']} / kWh 3P", 0.2, "TEXT")
    msp.add_line((sx, above - 7.1), (sx - 0.25, above - 7.6), dxfattribs={"layer": "TU_HA_THE"})
    txt(sx + 0.55, above - 7.4, f"MCCB AT-{elec['mccb_a']}A", 0.2, "TEXT")
    msp.add_line((sx - 2.0, above - 8.2), (sx + 2.0, above - 8.2), dxfattribs={"layer": "TU_HA_THE"})
    txt(sx - 2.0, above - 8.6, f"THANH CAI 0.4kV ({elec['busbar_spec']})", 0.2, "TEXT")

    # A3 Title Block
    rect(-5.0, -4.4, 22.0, 1.5, "KHUNG_TEN")
    txt(-4.7, -3.45, f"TRAM: {inp.get('substation_name', 'TBA')} | SO HIEU: {inp.get('project_code', '')} | XT: {inp.get('feeder_name', '')} | COT: {inp.get('pole_number', '')}", 0.26, "TEXT")
    txt(-4.7, -4.05, f"CONG TRINH: {inp.get('project_name', '')} | SUBSTATIONCAD 3D (CHUAN EVNCPC)", 0.20, "TEXT")

    sio = io.StringIO()
    doc.write(sio)
    return sio.getvalue().encode("utf-8")


# ==============================================================================
# 4. MULTI-PAGE A3 / A4 LANDSCAPE VECTOR CAD BLUEPRINT PACK (.PDF) VIA PYMUPDF
# ==============================================================================
def _expand_svg_patterns_for_pdf(svg_str: str) -> str:
    """
    MuPDF's SVG parser does not render SVG <pattern> fills and falls back to solid black.
    Expand all hatch/stripe pattern fills into pure-vector <clipPath> line/polygon hatches
    so exported A3/A4 PDF sheets match Chromium's TCVN linework 100%.
    """
    import re

    # Capture pattern stroke colors from the sheet's own <defs>
    pat_colors: Dict[str, str] = {}
    for m in re.finditer(r'<pattern[^>]*id="([^"]+)"[^>]*>(.*?)</pattern>', svg_str, re.S):
        pid, body = m.group(1), m.group(2)
        sc_m = re.search(r'stroke="([^"]+)"', body)
        pat_colors[pid] = sc_m.group(1) if sc_m else "#475569"

    # Strip <pattern> definitions so MuPDF never hits them
    out = re.sub(r'<pattern[^>]*>.*?</pattern>', "", svg_str, flags=re.S)

    def _poly_from_points(pts_str: str):
        nums = [float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', pts_str)]
        if len(nums) < 6:
            return None
        return [(nums[i], nums[i + 1]) for i in range(0, len(nums) - 1, 2)]

    def _pt_in_poly(px: float, py: float, poly) -> bool:
        inside = False
        n = len(poly)
        j = n - 1
        for i in range(n):
            xi, yi = poly[i]
            xj, yj = poly[j]
            if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / ((yj - yi) or 1e-12) + xi):
                inside = not inside
            j = i
        return inside

    def _clip_seg_to_poly(x1: float, y1: float, x2: float, y2: float, poly):
        """Return list of exact sub-segments inside closed polygon (even-odd rule)."""
        dx, dy = x2 - x1, y2 - y1
        ts = [0.0, 1.0]
        n = len(poly)
        for i in range(n):
            x3, y3 = poly[i]
            x4, y4 = poly[(i + 1) % n]
            ex, ey = x4 - x3, y4 - y3
            denom = dx * ey - dy * ex
            if abs(denom) < 1e-12:
                continue
            t = ((x3 - x1) * ey - (y3 - y1) * ex) / denom
            u = ((x3 - x1) * dy - (y3 - y1) * dx) / denom
            if 0.0 < t < 1.0 and 0.0 <= u <= 1.0:
                ts.append(t)
        ts.sort()
        out_segs = []
        for k in range(len(ts) - 1):
            ta, tb = ts[k], ts[k + 1]
            if tb - ta < 1e-4:
                continue
            tm = 0.5 * (ta + tb)
            if _pt_in_poly(x1 + tm * dx, y1 + tm * dy, poly):
                out_segs.append((x1 + ta * dx, y1 + ta * dy, x1 + tb * dx, y1 + tb * dy))
        return out_segs

    def _make_hatch_lines(pid: str, poly, bx: float, by: float, bw: float, bh: float, col: str) -> str:
        bw = max(1.0, bw)
        bh = max(1.0, bh)
        area = bw * bh
        segs: List[str] = []

        def emit_line(x1, y1, x2, y2, stroke_col, sw, extra=""):
            for sx1, sy1, sx2, sy2 in _clip_seg_to_poly(x1, y1, x2, y2, poly):
                segs.append(f'<line x1="{sx1:.1f}" y1="{sy1:.1f}" x2="{sx2:.1f}" y2="{sy2:.1f}" stroke="{stroke_col}" stroke-width="{sw}"{extra}/>')

        if pid == "soilHatch":
            step_x = 24.0 if area < 200000 else 32.0
            y = by + 2.0
            row_i = 0
            while y < by + bh + 2.0:
                x = bx + (13.0 if (row_i % 2) else 2.0)
                while x < bx + bw + 2.0:
                    emit_line(x, y, x + 6, y + 6, col, "0.55")
                    emit_line(x + 3, y, x + 9, y + 6, col, "0.55")
                    emit_line(x + 6, y, x + 12, y + 6, col, "0.55")
                    x += step_x
                y += 8.0
                row_i += 1
        elif pid == "concHatch":
            step = 18.0 if area < 120000 else 26.0
            y = by + 2.0
            ri = 0
            while y < by + bh - 1.0:
                x = bx + (9.0 if (ri % 2) else 3.0)
                while x < bx + bw - 1.0:
                    pts = [(x, y + 6), (x + 3, y + 1), (x + 6, y + 6)]
                    if all(_pt_in_poly(px, py, poly) for px, py in pts):
                        segs.append(f'<polygon points="{x:.1f},{y+6:.1f} {x+3:.1f},{y+1:.1f} {x+6:.1f},{y+6:.1f}" fill="none" stroke="{col}" stroke-width="0.55"/>')
                    if _pt_in_poly(x + 10, y + 4, poly):
                        segs.append(f'<circle cx="{x+10:.1f}" cy="{y+4:.1f}" r="0.7" fill="{col}"/>')
                    x += step
                y += step
                ri += 1
        elif pid == "leanHatch":
            step = 12.0 if area < 100000 else 18.0
            d = -bh
            while d < bw + bh:
                emit_line(bx + d, by + bh, bx + d + bh, by, col, "0.45")
                d += step
            d = -bh
            while d < bw + bh:
                emit_line(bx + d, by, bx + d + bh, by + bh, col, "0.35", ' opacity="0.6"')
                d += step * 1.4
        elif pid == "steelCutHatch":
            step = 6.0 if area < 50000 else 10.0
            d = -bh
            while d < bw + bh:
                emit_line(bx + d, by + bh, bx + d + bh, by, col, "0.65")
                d += step
        elif pid == "woodHatch":
            y = by + 4.0
            while y < by + bh:
                emit_line(bx, y, bx + bw, y, col, "0.45", ' opacity="0.6"')
                y += 8.0
        elif pid == "peStripe":
            pts_s = " ".join(f"{px:.1f},{py:.1f}" for px, py in poly)
            segs.append(f'<polygon points="{pts_s}" fill="#e5e7eb" stroke="none"/>')
            step = 10.0
            d = -bh
            while d < bw + bh:
                emit_line(bx + d, by + bh, bx + d + bh, by, col, "3.0")
                d += step
        elif pid == "warnHatch":
            pts_s = " ".join(f"{px:.1f},{py:.1f}" for px, py in poly)
            segs.append(f'<polygon points="{pts_s}" fill="#f1f5f9" stroke="none"/>')
            step = 9.0
            d = -bh
            while d < bw + bh:
                emit_line(bx + d, by + bh, bx + d + bh, by, col, "1.0")
                d += step
        return "".join(segs)

    def _replace_shape(match: re.Match) -> str:
        tag_name = match.group(1)
        attrs = match.group(2)
        pat_m = re.search(r'fill="url\(#([^)]+)\)"', attrs)
        if not pat_m:
            return match.group(0)
        pid = pat_m.group(1)
        col = pat_colors.get(pid, "#475569")

        poly = None
        if tag_name == "rect":
            try:
                xm = re.search(r'\bx="(-?\d+(?:\.\d+)?)"', attrs)
                ym = re.search(r'\by="(-?\d+(?:\.\d+)?)"', attrs)
                wm = re.search(r'\bwidth="(-?\d+(?:\.\d+)?)"', attrs)
                hm = re.search(r'\bheight="(-?\d+(?:\.\d+)?)"', attrs)
                if wm and hm:
                    rx = float(xm.group(1)) if xm else 0.0
                    ry = float(ym.group(1)) if ym else 0.0
                    rw = float(wm.group(1))
                    rh = float(hm.group(1))
                    poly = [(rx, ry), (rx + rw, ry), (rx + rw, ry + rh), (rx, ry + rh)]
            except Exception:
                poly = None
        elif tag_name == "polygon":
            pm = re.search(r'\bpoints="([^"]+)"', attrs)
            if pm:
                poly = _poly_from_points(pm.group(1))
        elif tag_name == "path":
            dm = re.search(r'\bd="([^"]+)"', attrs)
            if dm:
                poly = _poly_from_points(dm.group(1))

        if not poly:
            return match.group(0).replace(pat_m.group(0), 'fill="#f1f5f9"')

        xs = [pt[0] for pt in poly]
        ys = [pt[1] for pt in poly]
        bx, by, bw, bh = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
        if bw <= 0 or bh <= 0:
            return ""

        hatch_xml = _make_hatch_lines(pid, poly, bx, by, bw, bh, col)
        stroke_outline = ""
        if 'stroke="' in attrs:
            outline_attrs = attrs.replace(pat_m.group(0), 'fill="none"')
            stroke_outline = f'<{tag_name}{outline_attrs}/>'
        return f'<g>{hatch_xml}</g>{stroke_outline}'

    out = re.sub(
        r'<(rect|polygon|path)(\s[^>]*fill="url\(#[^)]+\)"[^>]*?)(?:\s*/>|>\s*</\1>)',
        _replace_shape,
        out,
    )
    return out


def _load_sample_svg_bytes(sample_id: str) -> Optional[bytes]:
    """Load pre-extracted authentic 2026 vector sample SVG from web/assets/samples/."""
    import gzip
    import re

    sid = str(sample_id or "").strip()
    if not sid or not re.fullmatch(r"[A-Za-z0-9-]+", sid):
        return None
    samples_dir = Path(__file__).resolve().parent.parent / "web" / "assets" / "samples"
    gz_path = samples_dir / f"{sid}.svg.gz"
    if gz_path.is_file():
        return gzip.decompress(gz_path.read_bytes())
    raw_path = samples_dir / f"{sid}.svg"
    if raw_path.is_file():
        return raw_path.read_bytes()
    return None


_SAMPLE_MANIFEST_CACHE: Optional[Dict[str, Any]] = None


def _load_sample_manifest() -> Dict[str, Any]:
    global _SAMPLE_MANIFEST_CACHE
    if _SAMPLE_MANIFEST_CACHE is not None:
        return _SAMPLE_MANIFEST_CACHE
    mf_path = Path(__file__).resolve().parent.parent / "web" / "assets" / "samples" / "manifest.json"
    if mf_path.is_file():
        import json
        _SAMPLE_MANIFEST_CACHE = json.loads(mf_path.read_text(encoding="utf-8"))
    else:
        _SAMPLE_MANIFEST_CACHE = {}
    return _SAMPLE_MANIFEST_CACHE


def _draw_pdf_titleblock_overlay(
    page: Any,
    sample_id: str,
    tb_inputs: Optional[Dict[str, Any]],
    scale_x: float = 1.0,
    scale_y: float = 1.0,
) -> None:
    """
    Overlay dynamic user-entered title-block fields (4 signers, organization, design year)
    directly onto the exact measured PDF cell rects for `sample_id`.
    Uses PyMuPDF built-in Unicode Serif (`insert_htmlbox` -> Noto Serif / Charis SIL) so all
    Vietnamese diacritics render crisply and remain selectable on BOTH Windows and Vercel Linux!
    """
    import html as html_lib
    import re
    import fitz

    if not tb_inputs or not isinstance(tb_inputs, dict):
        return
    mf = _load_sample_manifest()
    entry = (mf.get("sheets") or {}).get(sample_id)
    tb = (entry or {}).get("titleblock") if isinstance(entry, dict) else None
    if not tb or not tb.get("cells"):
        return

    cells = tb["cells"]
    tb_type = tb.get("type", "A")
    role_fs = float(tb.get("role_font_size") or (10.0 if tb_type == "B" else 8.0))
    sc_font = min(scale_x, scale_y)

    def _norm(s: Any) -> str:
        return re.sub(r"\s+", " ", str(s or "").strip()).upper()

    def _cell_rect(c: Dict[str, Any]) -> fitz.Rect:
        return fitz.Rect(
            float(c["x"]) * scale_x,
            float(c["y"]) * scale_y,
            (float(c["x"]) + float(c["w"])) * scale_x,
            (float(c["y"]) + float(c["h"])) * scale_y,
        )

    def _draw_fitted_box(rect: fitz.Rect, text: str, base_fs: float, bold: bool = False) -> None:
        # Mask exact inner cell with pure white (never touches PDF border lines!)
        page.draw_rect(rect, color=None, fill=(1, 1, 1), overlay=True)
        txt = re.sub(r"\s+", " ", str(text or "").strip())
        if not txt:
            return
        # Slight horizontal inset inside mask rect
        pad_x = min(2.0 * scale_x, rect.width * 0.04)
        inner = fitz.Rect(rect.x0 + pad_x, rect.y0 + 0.4, rect.x1 - pad_x, rect.y1 - 0.4)
        fs_pt = max(4.5, min(base_fs * sc_font, inner.height * 0.62))
        weight = "700" if bold else "400"
        esc_txt = html_lib.escape(txt)
        # Prefer clean single-line auto-shrink for standard names (<=26 chars); allow clean 2-line wrap for ultra-long names
        single_line = len(txt) <= 26 or (" " not in txt)
        ws_css = "white-space:nowrap;" if single_line else ""
        # Estimate font shrink for single-line strings so vertical centering matches actual rendered cap-height
        est_w = len(txt) * fs_pt * 0.46
        eff_fs = fs_pt if (not single_line or est_w <= inner.width) else max(4.4, fs_pt * (inner.width / max(1.0, est_w)))
        html_snippet = (
            f'<div style="font-family:serif;font-size:{eff_fs:.2f}pt;font-weight:{weight};'
            f'color:#000000;text-align:center;line-height:1.08;margin:0;padding:0;{ws_css}">{esc_txt}</div>'
        )
        n_lines = 1 if single_line else 2
        est_text_h = eff_fs * (1.18 if n_lines == 1 else 2.2)
        v_off = max(0.0, (inner.height - est_text_h) * 0.44)
        draw_r = fitz.Rect(inner.x0, inner.y0 + v_off, inner.x1, inner.y1)
        rc = page.insert_htmlbox(draw_r, html_snippet, scale_low=0.35, overlay=True)
        if rc[0] < 0:
            # Fallback allowing wrap inside full cell height
            html_wrap = (
                f'<div style="font-family:serif;font-size:{fs_pt:.2f}pt;font-weight:{weight};'
                f'color:#000000;text-align:center;line-height:1.06;margin:0;padding:0;">{esc_txt}</div>'
            )
            page.insert_htmlbox(inner, html_wrap, scale_low=0.22, overlay=True)

    # 1) All 4 signer name cells (same semantic row order on both Type A and Type B)
    for key in ("sign_director", "sign_project_lead", "sign_design_lead", "sign_designer"):
        c = cells.get(key)
        if not c:
            continue
        val = str(tb_inputs.get(key) or "").strip()
        r = _cell_rect(c)
        if val:
            _draw_fitted_box(r, val, min(role_fs, float(c["h"]) * 0.56), bold=False)
        else:
            page.draw_rect(r, color=None, fill=(1, 1, 1), overlay=True)

    # 2) Organization cell (only when user customized investor/consultant vs native EVNCPC/QNPC text)
    org_c = cells.get("org")
    if org_c:
        def1 = "TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG"
        def2 = "CÔNG TY ĐIỆN LỰC QUẢNG NGÃI"
        inv = str(tb_inputs.get("investor") or "").strip()
        con = str(tb_inputs.get("consultant") or "").strip()
        if (inv and _norm(inv) != _norm(def1)) or (con and _norm(con) != _norm(def2)):
            r_org = _cell_rect(org_c)
            page.draw_rect(r_org, color=None, fill=(1, 1, 1), overlay=True)
            line1 = (inv or def1).upper()
            line2 = (con or def2).upper()
            mid_y = r_org.y0 + r_org.height * 0.48
            r_top = fitz.Rect(r_org.x0, r_org.y0 + 0.6, r_org.x1, mid_y)
            r_bot = fitz.Rect(r_org.x0, mid_y, r_org.x1, r_org.y1 - 0.6)
            org_fs = 9.2 if tb_type == "B" else 8.0
            _draw_fitted_box(r_top, line1, org_fs, bold=False)
            _draw_fitted_box(r_bot, line2, org_fs, bold=True)

    # 3) Design year cell ("Tháng 1/<year>" on A, "1/<year>" on B) when changed from 2026
    yr_c = cells.get("design_year")
    if yr_c:
        raw_yr = str(tb_inputs.get("design_year") or "").strip()
        m_yr = re.search(r"\d{4}", raw_yr)
        yr = m_yr.group(0) if m_yr else raw_yr
        if yr and yr != "2026":
            prefix = str(yr_c.get("prefix") or ("1/" if tb_type == "B" else "Tháng 1/"))
            _draw_fitted_box(_cell_rect(yr_c), f"{prefix}{yr}", float(yr_c.get("font_size") or role_fs), bold=False)


def export_drawings_pdf_bytes(
    svg_pages: List[Any],
    title: str = "Bo Ban Ve TBA",
    page_size: str = "a3",
    titleblock_inputs: Optional[Dict[str, Any]] = None,
) -> bytes:
    """
    Convert a list of engineering SVG sheets into a publication-grade multi-page
    ISO A3 Landscape (420×297mm) or A4 Landscape (297×210mm) Vector PDF via PyMuPDF.
    Supports both:
      - Raw SVG markup strings (supplemental PL-01..PL-06B / CB-01..CB-02 sheets)
      - Lightweight sample sheet refs `{"sample_id": "TBA-139", "sheet_title": "..."}`
        resolved directly from `web/assets/samples/<id>.svg.gz` (100% exact PDF vector layer,
        keeping request payloads tiny and immune to serverless body limits) plus dynamic
        Vietnamese title-block overlay rendered cleanly with PyMuPDF Unicode Serif fonts.
    """
    import html
    import re
    import fitz

    out_pdf = fitz.open()
    if str(page_size or "a3").lower() == "a4":
        pg_w, pg_h = 841.89, 595.28  # ISO A4 Landscape in points (297 × 210 mm)
        supp_margin = 18.0
    else:
        pg_w, pg_h = 1190.55, 841.89  # ISO A3 Landscape in points (420 × 297 mm)
        supp_margin = 14.0

    scale_x = pg_w / 1190.55
    scale_y = pg_h / 841.89

    toc: List[List[Any]] = []
    for item in svg_pages:
        is_exact_sample = False
        s_no_override = ""
        s_ti_override = ""
        item_tb_inputs = titleblock_inputs
        svg_bytes: Optional[bytes] = None
        svg_str = ""

        if isinstance(item, dict) and item.get("sample_id"):
            sid = str(item.get("sample_id") or "").strip()
            svg_bytes = _load_sample_svg_bytes(sid)
            if not svg_bytes:
                continue
            is_exact_sample = True
            s_no_override = sid
            s_ti_override = str(item.get("sheet_title") or "").strip()
            if isinstance(item.get("titleblock_inputs"), dict):
                item_tb_inputs = item["titleblock_inputs"]
        elif isinstance(item, str) and "<svg" in item:
            svg_str = item
            is_exact_sample = 'cad-svg-sample-exact' in svg_str
            svg_fixed = svg_str if is_exact_sample else _expand_svg_patterns_for_pdf(svg_str)
            svg_bytes = svg_fixed.encode("utf-8")
        else:
            continue

        svg_doc = fitz.open(stream=svg_bytes, filetype="svg")
        single_pdf_bytes = svg_doc.convert_to_pdf()
        svg_doc.close()

        src_pdf = fitz.open(stream=single_pdf_bytes, filetype="pdf")
        page = out_pdf.new_page(width=pg_w, height=pg_h)
        # Authentic extracted sample SVGs already carry exact ISO A3 (1190.55x841.89pt) borders & margins
        if is_exact_sample:
            target_rect = fitz.Rect(0, 0, pg_w, pg_h)
        else:
            target_rect = fitz.Rect(supp_margin, supp_margin, pg_w - supp_margin, pg_h - supp_margin)
        page.show_pdf_page(target_rect, src_pdf, 0, keep_proportion=True)
        src_pdf.close()

        # Overlay dynamic title-block fields (4 signers, org, year) onto exact sample sheet cells!
        if is_exact_sample and s_no_override and item_tb_inputs:
            _draw_pdf_titleblock_overlay(page, s_no_override, item_tb_inputs, scale_x=scale_x, scale_y=scale_y)

        if s_no_override:
            s_no = s_no_override
            s_ti = s_ti_override
            toc.append([1, f"{s_no} — {s_ti}" if s_ti else s_no, len(out_pdf)])
        elif svg_str:
            m_no = re.search(r'data-sheet-no="([^"]+)"', svg_str)
            m_ti = re.search(r'data-sheet-title="([^"]+)"', svg_str)
            if m_no or m_ti:
                s_no = html.unescape((m_no.group(1) if m_no else f"TO-{len(out_pdf):02d}")).strip()
                s_ti = html.unescape((m_ti.group(1) if m_ti else "")).strip()
                toc.append([1, f"{s_no} — {s_ti}" if s_ti else s_no, len(out_pdf)])

    if toc:
        try:
            out_pdf.set_toc(toc)
        except Exception:
            pass

    out_pdf.set_metadata({
        "title": title,
        "author": "SubstationCAD 3D — EVNCPC",
        "creator": "SubstationCAD 3D Engineering Studio",
    })
    pdf_bytes = out_pdf.tobytes(deflate=True, deflate_images=True, deflate_fonts=True, garbage=4)
    out_pdf.close()
    return pdf_bytes

