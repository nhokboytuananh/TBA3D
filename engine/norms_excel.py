"""
Standardized Norm Template Excel (.xlsx) Exporter, Strict Validator & Diff Engine.
Allows updating SubstationCAD 3D norms when new Circulars/Decrees are issued without editing code.
Freeform estimate workbooks (TDT / Tong hop / etc.) are strictly rejected.
"""

import io
import re
from copy import deepcopy
from datetime import date, datetime
from typing import Any, Dict, List, Tuple, Optional

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, Protection
from openpyxl.utils import get_column_letter

from .norms_loader import load_norm_pack, load_norm_registry
from .xlsx_cache import inject_cached_formula_values

TEMPLATE_SIGNATURE = "SCAD3D_NORM_TEMPLATE_V1"
REQUIRED_SHEETS = [
    "Thong_tin_can_cu",
    "Bang_ty_le",
    "He_so_Mac_dinh",
    "Nhan_cong_May_TC",
    "Hao_phi_Lap_dat",
]

COEFF_LABELS = {
    "cpc_on_nc": ("Chi phí chung (% trên Nhân công)", "float", "0 – 2.0 (VD 0.65 = 65%)"),
    "nt_on_tt": ("Chi phí nhà tạm (% trên TT)", "float", "0 – 0.15 (VD 0.011 = 1,1%)"),
    "kxd_on_tt": ("CP không XĐ khối lượng (% trên TT)", "float", "0 – 0.20 (VD 0.02 = 2%)"),
    "tnct_on_tt_gt": ("LNTT / Thu nhập chịu thuế tính trước", "float", "0 – 0.30 (VD 0.06 = 6%)"),
    "vat_rate": ("Thuế suất VAT mặc định", "float", "0 – 0.25 (VD 0.10 = 10%)"),
}

DEFAULT_META = {
    "qlda_self_managed": ("Mặc định CĐT tự QLDA (×0,8)", "bool", "TRUE hoặc FALSE"),
    "qlda_special_region": ("Mặc định địa bàn ĐBKK (×1,35)", "bool", "TRUE hoặc FALSE"),
    "qlda_multi_province": ("Mặc định ≥ 2 tỉnh (×1,1)", "bool", "TRUE hoặc FALSE"),
    "td_no_consultant_check": ("Mặc định không thuê TV thẩm tra (×0,8)", "bool", "TRUE hoặc FALSE"),
    "td_min_nott": ("Min thẩm định TK/DT khi không thuê TV (VNĐ)", "float", "≥ 0 (80% × 2.000.000 = 1.600.000)"),
    "bcktkt_renovation": ("Mặc định công trình cải tạo (Kct=1,15)", "bool", "TRUE hoặc FALSE"),
    "hsmt_tv_rate_pct": ("Tỷ lệ HSMT gói tư vấn (%)", "float", "0 – 10"),
    "hsmt_td_rate_pct": ("Tỷ lệ thẩm định HSMT & KQLCNT (%)", "float", "0 – 5"),
    "hsmt_lap_share": ("Tỷ trọng lập HSMT", "float", "0 – 1 (cộng đánh giá = 1.0)"),
    "hsmt_dg_share": ("Tỷ trọng đánh giá HSDT", "float", "0 – 1 (cộng lập = 1.0)"),
    "hsmt_lap_min": ("Min lập HSMT (VNĐ)", "float", "≥ 0"),
    "hsmt_dg_min": ("Min đánh giá HSDT (VNĐ)", "float", "≥ 0"),
    "hsmt_td_hsmt_min": ("Min thẩm định HSMT (VNĐ)", "float", "≥ 0"),
    "hsmt_td_kq_min": ("Min thẩm định KQLCNT (VNĐ)", "float", "≥ 0"),
    "include_hsmt_tuvan": ("Mặc định gồm HSMT gói tư vấn", "bool", "TRUE hoặc FALSE"),
    "include_audit": ("Mặc định gồm kiểm toán độc lập", "bool", "TRUE hoặc FALSE"),
    "audit_k_tb_high": ("Hệ số kiểm toán khi TB > ngưỡng % × (TMĐT-DP)", "float", "0 – 2 (VD 0.7)"),
    "audit_tb_ratio_threshold_pct": ("Ngưỡng tỷ trọng Gtb/(TMĐT-DP) áp hệ số KT (%)", "float", "0 – 100 (VD 50)"),
    "qt_k_audited": ("Hệ số quyết toán khi đã kiểm toán", "float", "0 – 2"),
    "qt_k_approval": ("Hệ số thẩm tra phê duyệt QT", "float", "0 – 2"),
    "include_insurance": ("Mặc định bật bảo hiểm công trình", "bool", "TRUE hoặc FALSE"),
    "insurance_rate_pct": ("Tỷ lệ bảo hiểm công trình (%)", "float", "0 – 5"),
    "nt_tba_rate_pct": ("Tỷ lệ nghiệm thu đóng điện TBA (%)", "float", "0 – 10"),
    "loan_ratio_pct": ("Tỷ lệ vốn vay (%)", "float", "0 – 100"),
    "loan_rate_yr_pct": ("Lãi suất vay (%/năm)", "float", "0 – 30"),
    "loan_months": ("Thời gian vay / thi công (tháng)", "float", "0 – 120"),
    "contingency_pct": ("Dự phòng khối lượng (%)", "float", "0 – 30"),
}

_THIN = Side(style="thin", color="CBD5E1")
_B_ALL = Border(left=_THIN, right=_THIN, top=_THIN, bottom=_THIN)
_F_TITLE = Font(name="Calibri", size=13, bold=True, color="0F172A")
_F_HEAD = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
_F_LOCK = Font(name="Calibri", size=10, color="1E293B")
_F_LOCK_B = Font(name="Calibri", size=10, bold=True, color="0F172A")
_F_EDIT = Font(name="Calibri", size=10, bold=True, color="0037B8")
_F_FORM = Font(name="Calibri", size=10, bold=True, color="065F46")
_F_NOTE = Font(name="Calibri", size=9.5, italic=True, color="475569")
_FILL_HEAD = PatternFill("solid", fgColor="1E3A5F")
_FILL_SEC = PatternFill("solid", fgColor="DBEAFE")
_FILL_LOCK = PatternFill("solid", fgColor="F1F5F9")
_FILL_EDIT = PatternFill("solid", fgColor="FFF9C4")
_FILL_FORM = PatternFill("solid", fgColor="ECFDF5")
_AL_L = Alignment(horizontal="left", vertical="center", wrap_text=True)
_AL_C = Alignment(horizontal="center", vertical="center", wrap_text=True)
_AL_R = Alignment(horizontal="right", vertical="center")
_PROT_LOCK = Protection(locked=True)
_PROT_EDIT = Protection(locked=False)


def _suggest_next_version_id(cur_id: str) -> str:
    m = re.match(r"^(.*?)_v(\d+)$", cur_id)
    if m:
        return f"{m.group(1)}_v{int(m.group(2)) + 1}"
    return f"{cur_id}_new"


def _protect_sheet(ws) -> None:
    """
    Protect structural/header/formula cells WITHOUT password while keeping EVERY unlocked
    yellow input cell 100% selectable & editable in Microsoft Excel.
    IMPORTANT OOXML (ECMA-376) semantics:
      selectLockedCells=False & selectUnlockedCells=False => ALLOW selecting cells!
      (Setting True writes ="1" in XML which PROHIBITS selecting even unlocked cells in Excel!)
    """
    ws.protection.sheet = True
    ws.protection.selectLockedCells = False
    ws.protection.selectUnlockedCells = False
    ws.protection.formatColumns = False
    ws.protection.formatRows = False


def _parse_iso_date(val: Any, field_label: str) -> Tuple[Optional[str], Optional[str]]:
    if isinstance(val, datetime):
        return val.date().isoformat(), None
    if isinstance(val, date):
        return val.isoformat(), None
    s = str(val or "").strip()
    if not s:
        return None, f"{field_label}: không được để trống ngày"
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(s, fmt).date().isoformat(), None
        except ValueError:
            pass
    return None, f"{field_label}: sai định dạng ngày '{s}' (dùng YYYY-MM-DD hoặc DD/MM/YYYY)"


def _parse_bool(val: Any) -> Optional[bool]:
    if isinstance(val, bool):
        return val
    s = str(val or "").strip().lower()
    if s in ("true", "1", "yes", "co", "có", "bat", "bật"):
        return True
    if s in ("false", "0", "no", "khong", "không", "tat", "tắt"):
        return False
    return None


def _parse_float(val: Any) -> Optional[float]:
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip().replace(" ", "")
    if not s:
        return None
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def _fmt_val(v: Any) -> str:
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, float):
        if v.is_integer():
            return f"{int(v):,}".replace(",", ".")
        return f"{v:.6f}".rstrip("0").rstrip(".")
    if isinstance(v, int):
        return f"{v:,}".replace(",", ".")
    return str(v if v is not None else "")


def export_norm_template_bytes(version_id: Optional[str] = None) -> bytes:
    """Export the standardized, structure-locked Excel norm template (.xlsx) from a selected version."""
    pack = load_norm_pack(version_id)
    meta = pack.get("meta", {})
    base_id = meta.get("id", "tt38_2026_v1")
    wb = Workbook()

    # ------------------------------------------------------------------
    # SHEET 1: Thong_tin_can_cu
    # ------------------------------------------------------------------
    ws1 = wb.active
    ws1.title = "Thong_tin_can_cu"
    ws1.views.sheetView[0].showGridLines = True

    ws1.cell(1, 1, "MÃ MẪU CHUẨN").font = _F_LOCK_B
    ws1.cell(1, 2, TEMPLATE_SIGNATURE).font = _F_LOCK_B
    ws1.cell(1, 3, "KHÔNG sửa mã này — phần mềm dùng để nhận diện file định mức mẫu chuẩn").font = _F_NOTE
    ws1.cell(2, 1, "Phiên bản gốc xuất ra").font = _F_LOCK_B
    ws1.cell(2, 2, base_id).font = _F_LOCK
    ws1.cell(2, 3, "Dùng để đối chiếu thay đổi khi nhập lại; bản gốc luôn được giữ nguyên").font = _F_NOTE
    for r in (1, 2):
        for c in (1, 2, 3):
            cell = ws1.cell(r, c)
            cell.fill = _FILL_SEC
            cell.border = _B_ALL
            cell.protection = _PROT_LOCK
            cell.alignment = _AL_L

    ws1.cell(3, 1, "HƯỚNG DẪN: Ô NỀN VÀNG NHẠT là ô nhập thông số (đã mở khóa sửa trực tiếp); ô nền xám/xanh lá là ô khóa hoặc công thức (không sửa trực tiếp). Không đặt mật khẩu bảo vệ sheet.").font = _F_NOTE
    ws1.merge_cells("A3:E3")

    info_rows = [
        ("version_id", "Mã phiên bản mới (chỉ gồm a-z, 0-9, _, -)", _suggest_next_version_id(base_id), "Đặt mã mới để không ghi đè bản cũ (VD: tt39_2027_v1)"),
        ("label", "Tên hiển thị phiên bản", meta.get("label", ""), "Hiện trong danh sách chọn phiên bản định mức"),
        ("short_doc", "Số hiệu văn bản chính (ngắn)", meta.get("short_doc", ""), "Hiện trên banner Dự toán, Thuyết minh & file Excel xuất ra"),
        ("doc_no", "Số hiệu văn bản đầy đủ", meta.get("doc_no", ""), "VD: 38/2026/TT-BXD (PL VIII)"),
        ("issued_date", "Ngày ban hành (YYYY-MM-DD)", meta.get("issued_date", ""), "VD: 2026-06-26"),
        ("effective_date", "Ngày hiệu lực (YYYY-MM-DD)", meta.get("effective_date", ""), "VD: 2026-07-01"),
        ("updated_date", "Ngày cập nhật dữ liệu (YYYY-MM-DD)", date.today().isoformat(), "Hệ thống cảnh báo nếu quá 12 tháng kể từ ngày này"),
        ("summary", "Mô tả / ghi chú thay đổi", meta.get("summary", ""), "Ghi ngắn gọn nội dung cập nhật so với bản trước"),
    ]
    ws1.cell(4, 1, "Khóa").font = _F_HEAD
    ws1.cell(4, 2, "Trường thông tin").font = _F_HEAD
    ws1.cell(4, 3, "Giá trị (Sửa ô này)").font = _F_HEAD
    ws1.cell(4, 4, "Ghi chú").font = _F_HEAD
    for c in range(1, 5):
        hc = ws1.cell(4, c)
        hc.fill = _FILL_HEAD; hc.alignment = _AL_C; hc.border = _B_ALL; hc.protection = _PROT_LOCK
    ws1.row_dimensions[4].height = 24

    for idx, (k, lbl, val, note) in enumerate(info_rows, start=5):
        ca = ws1.cell(idx, 1, k); ca.font = _F_LOCK; ca.fill = _FILL_LOCK; ca.protection = _PROT_LOCK
        cb = ws1.cell(idx, 2, lbl); cb.font = _F_LOCK_B; cb.fill = _FILL_LOCK; cb.protection = _PROT_LOCK
        cc = ws1.cell(idx, 3, val); cc.font = _F_EDIT; cc.fill = _FILL_EDIT; cc.protection = _PROT_EDIT
        cc.number_format = "@"
        cd = ws1.cell(idx, 4, note); cd.font = _F_NOTE; cd.fill = _FILL_LOCK; cd.protection = _PROT_LOCK
        for c in (ca, cb, cc, cd):
            c.border = _B_ALL; c.alignment = _AL_L

    # Source legal documents table
    src_head_r = 14
    ws1.cell(src_head_r - 1, 1, "BẢNG CĂN CỨ PHÁP LÝ CHI TIẾT THEO TỪNG NHÓM ĐỊNH MỨC").font = _F_LOCK_B
    for c, title in enumerate(["STT", "Nhóm định mức / đơn giá", "Số hiệu văn bản", "Ngày ban hành", "Ngày hiệu lực"], start=1):
        hc = ws1.cell(src_head_r, c, title)
        hc.font = _F_HEAD; hc.fill = _FILL_HEAD; hc.alignment = _AL_C; hc.border = _B_ALL; hc.protection = _PROT_LOCK
    ws1.row_dimensions[src_head_r].height = 24

    for i, s in enumerate(meta.get("sources", []), start=1):
        rr = src_head_r + i
        c1 = ws1.cell(rr, 1, i); c1.alignment = _AL_C; c1.font = _F_LOCK; c1.fill = _FILL_LOCK; c1.protection = _PROT_LOCK
        c2 = ws1.cell(rr, 2, s.get("group", "")); c2.alignment = _AL_L; c2.font = _F_LOCK_B; c2.fill = _FILL_LOCK; c2.protection = _PROT_LOCK
        c3 = ws1.cell(rr, 3, s.get("doc_no", "")); c3.alignment = _AL_L; c3.font = _F_EDIT; c3.fill = _FILL_EDIT; c3.protection = _PROT_EDIT
        c4 = ws1.cell(rr, 4, s.get("issued_date", "")); c4.alignment = _AL_C; c4.font = _F_EDIT; c4.fill = _FILL_EDIT; c4.protection = _PROT_EDIT; c4.number_format = "@"
        c5 = ws1.cell(rr, 5, s.get("effective_date", "")); c5.alignment = _AL_C; c5.font = _F_EDIT; c5.fill = _FILL_EDIT; c5.protection = _PROT_EDIT; c5.number_format = "@"
        for c in (c1, c2, c3, c4, c5):
            c.border = _B_ALL

    for col, w in {"A": 22, "B": 48, "C": 44, "D": 42, "E": 18}.items():
        ws1.column_dimensions[col].width = w
    _protect_sheet(ws1)

    # ------------------------------------------------------------------
    # SHEET 2: Bang_ty_le (15 rate tables: thresholds + rates rows)
    # ------------------------------------------------------------------
    ws2 = wb.create_sheet("Bang_ty_le")
    ws2.cell(1, 1, "BẢNG ĐỊNH MỨC TỶ LỆ % THEO MỐC NỘI SUY (QLDA, TƯ VẤN, GIÁM SÁT, HSMT, QUYẾT TOÁN, KIỂM TOÁN)").font = _F_TITLE
    ws2.cell(2, 1, "HƯỚNG DẪN: Mỗi bảng gồm 2 dòng MOC_TY_DONG (mốc tăng dần > 0) và TY_LE_PCT (0 < r ≤ 25%). Ô NỀN VÀNG NHẠT là ô nhập thông số (đã mở khóa sửa trực tiếp); ô nền xám không sửa.").font = _F_NOTE
    headers2 = ["table_key", "STT", "Tên bảng", "Cơ sở tra cứu", "Loại dòng"] + [f"Mốc {i}" for i in range(1, 13)]
    for c, h in enumerate(headers2, start=1):
        hc = ws2.cell(3, c, h)
        hc.font = _F_HEAD; hc.fill = _FILL_HEAD; hc.alignment = _AL_C; hc.border = _B_ALL; hc.protection = _PROT_LOCK
    ws2.row_dimensions[3].height = 24
    ws2.freeze_panes = "F4"

    r2 = 4
    for tkey, tbl in sorted(pack["rate_tables"].items(), key=lambda kv: kv[1].get("no", 99)):
        ths = tbl.get("thresholds", [])
        rts = tbl.get("rates", [])
        for rkind, vals, nfmt in [("MOC_TY_DONG", ths, "#,##0.##"), ("TY_LE_PCT", rts, "0.000")]:
            meta_cells = [tkey, tbl.get("no", ""), tbl.get("title", ""), tbl.get("base_label", ""), rkind]
            for c_idx, mv in enumerate(meta_cells, start=1):
                mc = ws2.cell(r2, c_idx, mv)
                mc.font = _F_LOCK_B if c_idx in (1, 5) else _F_LOCK
                mc.fill = _FILL_SEC if rkind == "MOC_TY_DONG" else _FILL_LOCK
                mc.alignment = _AL_C if c_idx in (2, 5) else _AL_L
                mc.border = _B_ALL; mc.protection = _PROT_LOCK
            for j in range(12):
                cc = ws2.cell(r2, 6 + j)
                cc.border = _B_ALL; cc.alignment = _AL_R
                if j < len(vals):
                    cc.value = vals[j]
                    cc.font = _F_EDIT; cc.fill = _FILL_EDIT; cc.protection = _PROT_EDIT
                    cc.number_format = nfmt
                else:
                    cc.fill = _FILL_LOCK; cc.protection = _PROT_LOCK
            r2 += 1

    widths2 = {"A": 17, "B": 6, "C": 52, "D": 36, "E": 16}
    for ci in range(6, 18):
        widths2[get_column_letter(ci)] = 10.5
    for col, w in widths2.items():
        ws2.column_dimensions[col].width = w
    _protect_sheet(ws2)

    # ------------------------------------------------------------------
    # SHEET 3: He_so_Mac_dinh (Cost coefficients + Default options)
    # ------------------------------------------------------------------
    ws3 = wb.create_sheet("He_so_Mac_dinh")
    ws3.cell(1, 1, "HỆ SỐ CHI PHÍ (CPC, NHÀ TẠM, KXD, LNTT, VAT) & THAM SỐ MẶC ĐỊNH (QLDA, HSMT, QT, KT, BẢO HIỂM, LÃI VAY)").font = _F_TITLE
    ws3.cell(2, 1, "HƯỚNG DẪN: Chỉ sửa cột E (Ô NỀN VÀNG NHẠT, đã mở khóa). Giá trị logic nhập TRUE hoặc FALSE; tỷ lệ phần thập phân (VD 0.65 = 65%) hoặc (%) tùy mô tả.").font = _F_NOTE
    for c, h in enumerate(["Nhóm", "Khóa (key)", "Diễn giải", "Kiểu", "Giá trị (Sửa ô này)", "Miền hợp lệ / Ghi chú"], start=1):
        hc = ws3.cell(3, c, h)
        hc.font = _F_HEAD; hc.fill = _FILL_HEAD; hc.alignment = _AL_C; hc.border = _B_ALL; hc.protection = _PROT_LOCK
    ws3.row_dimensions[3].height = 30
    ws3.freeze_panes = "A4"

    r3 = 4
    coeffs = pack.get("cost_coefficients", {})
    for ck, (clbl, ctype, cnote) in COEFF_LABELS.items():
        vals = [("HE_SO_CHI_PHI", ck, clbl, ctype, coeffs.get(ck, 0), cnote)]
        for row_v in vals:
            for ci, v in enumerate(row_v, start=1):
                cell = ws3.cell(r3, ci, v)
                cell.border = _B_ALL
                if ci == 5:
                    cell.font = _F_EDIT; cell.fill = _FILL_EDIT; cell.protection = _PROT_EDIT
                    cell.alignment = _AL_R; cell.number_format = "0.####"
                else:
                    cell.font = _F_LOCK_B if ci == 2 else (_F_NOTE if ci == 6 else _F_LOCK)
                    cell.fill = _FILL_LOCK; cell.protection = _PROT_LOCK
                    cell.alignment = _AL_C if ci in (1, 4) else _AL_L
        r3 += 1

    defs = pack.get("defaults", {})
    for dk, (dlbl, dtype, dnote) in DEFAULT_META.items():
        val = defs.get(dk, False if dtype == "bool" else 0)
        for ci, v in enumerate(("MAC_DINH", dk, dlbl, dtype, val, dnote), start=1):
            cell = ws3.cell(r3, ci, v)
            cell.border = _B_ALL
            if ci == 5:
                cell.font = _F_EDIT; cell.fill = _FILL_EDIT; cell.protection = _PROT_EDIT
                cell.alignment = _AL_C if dtype == "bool" else _AL_R
                cell.number_format = "@" if dtype == "bool" else ("#,##0" if (dk.endswith("_min") or dk == "td_min_nott") else "0.###")
            else:
                cell.font = _F_LOCK_B if ci == 2 else (_F_NOTE if ci == 6 else _F_LOCK)
                cell.fill = _FILL_LOCK; cell.protection = _PROT_LOCK
                cell.alignment = _AL_C if ci in (1, 4) else _AL_L
        r3 += 1

    for col, w in {"A": 16, "B": 25, "C": 46, "D": 9, "E": 21, "F": 36}.items():
        ws3.column_dimensions[col].width = w
    _protect_sheet(ws3)

    # ------------------------------------------------------------------
    # SHEET 4: Nhan_cong_May_TC
    # ------------------------------------------------------------------
    ws4 = wb.create_sheet("Nhan_cong_May_TC")
    ws4.cell(1, 1, "ĐƠN GIÁ NHÂN CÔNG & CA MÁY THI CÔNG / THIẾT BỊ THÍ NGHIỆM").font = _F_TITLE
    ws4.cell(2, 1, "HƯỚNG DẪN: Ô NỀN VÀNG NHẠT là ô nhập thông số (đã mở khóa sửa trực tiếp); cột K (nền xanh lá nhạt) là Ô CÔNG THỨC TỰ TÍNH (không sửa trực tiếp).").font = _F_NOTE
    headers4 = ["Nhóm", "Mã", "Tên nhóm nhân công / máy", "ĐVT", "HCB / Nguyên giá", "Đơn giá NC / Số ca năm", "HCB BQ / Nhiên liệu", "Mã NC lái", "Số lái / ca", "Đơn giá ca máy (VNĐ)", "ĐG áp dụng (Công thức)"]
    for c, h in enumerate(headers4, start=1):
        hc = ws4.cell(3, c, h)
        hc.font = _F_HEAD; hc.fill = _FILL_HEAD; hc.alignment = _AL_C; hc.border = _B_ALL; hc.protection = _PROT_LOCK
    ws4.row_dimensions[3].height = 26
    ws4.freeze_panes = "D4"

    nc_row_map: Dict[str, int] = {}
    mc_row_map: Dict[str, int] = {}
    r4 = 4
    for code, nc in pack.get("labor_rates", {}).items():
        nc_row_map[code] = r4
        row_data = ["NHAN_CONG", code, nc.get("name", ""), nc.get("unit", "công"), nc.get("hcb", 1.0), nc.get("base_rate", 0), nc.get("avg_hcb", 1.0), "", "", ""]
        for ci, v in enumerate(row_data, start=1):
            cell = ws4.cell(r4, ci, v)
            cell.border = _B_ALL
            if ci in (5, 6, 7):
                cell.font = _F_EDIT; cell.fill = _FILL_EDIT; cell.protection = _PROT_EDIT
                cell.alignment = _AL_R
                cell.number_format = "#,##0" if ci == 6 else "0.00"
            else:
                cell.font = _F_LOCK_B if ci == 2 else _F_LOCK
                cell.fill = _FILL_LOCK; cell.protection = _PROT_LOCK
                cell.alignment = _AL_C if ci in (1, 2, 4) else _AL_L
        ck = ws4.cell(r4, 11, f"=ROUND(E{r4}*F{r4}/G{r4},0)")
        ck.font = _F_FORM; ck.fill = _FILL_FORM; ck.protection = _PROT_LOCK; ck.alignment = _AL_R; ck.number_format = "#,##0"; ck.border = _B_ALL
        r4 += 1

    for code, mc in pack.get("machine_rates", {}).items():
        mc_row_map[code] = r4
        row_data = ["MAY_TC", code, mc.get("name", ""), mc.get("unit", "ca"), mc.get("orig_price", 0), mc.get("shifts_yr", 200), mc.get("fuel_cost", 0), mc.get("driver_nc") or "", mc.get("driver_cnt", 0.0), mc.get("shift_rate", 0)]
        for ci, v in enumerate(row_data, start=1):
            cell = ws4.cell(r4, ci, v)
            cell.border = _B_ALL
            if ci in (5, 6, 7, 9, 10):
                cell.font = _F_EDIT; cell.fill = _FILL_EDIT; cell.protection = _PROT_EDIT
                cell.alignment = _AL_R
                cell.number_format = "0.0" if ci == 9 else "#,##0"
            else:
                cell.font = _F_LOCK_B if ci == 2 else _F_LOCK
                cell.fill = _FILL_LOCK; cell.protection = _PROT_LOCK
                cell.alignment = _AL_C if ci in (1, 2, 4, 8) else _AL_L
        ck = ws4.cell(r4, 11, f"=J{r4}")
        ck.font = _F_FORM; ck.fill = _FILL_FORM; ck.protection = _PROT_LOCK; ck.alignment = _AL_R; ck.number_format = "#,##0"; ck.border = _B_ALL
        r4 += 1

    for col, w in {"A": 12, "B": 18, "C": 52, "D": 8, "E": 17, "F": 16, "G": 15, "H": 16, "I": 12, "J": 18, "K": 20}.items():
        ws4.column_dimensions[col].width = w
    _protect_sheet(ws4)

    # ------------------------------------------------------------------
    # SHEET 5: Hao_phi_Lap_dat
    # ------------------------------------------------------------------
    ws5 = wb.create_sheet("Hao_phi_Lap_dat")
    ws5.cell(1, 1, "BẢNG HAO PHÍ VẬT LIỆU PHỤ, NHÂN CÔNG & MÁY THI CÔNG (TT38 / ĐM36 / TT05 / ĐM203)").font = _F_TITLE
    ws5.cell(2, 1, "HƯỚNG DẪN: Không xóa/đổi norm_key (cột A). Ô NỀN VÀNG NHẠT là ô nhập thông số (đã mở khóa); cột M (nền xanh lá nhạt) là ĐƠN GIÁ TRỰC TIẾP TỰ TÍNH (không sửa trực tiếp).").font = _F_NOTE
    headers5 = ["norm_key", "Phần", "Mã hiệu", "Nội dung công việc", "ĐVT", "Vật liệu phụ (đ)", "Mã NC1", "Hao phí NC1", "Mã NC2", "Hao phí NC2", "Mã MTC", "Hao phí MTC", "ĐG Trực tiếp (CT)"]
    for c, h in enumerate(headers5, start=1):
        hc = ws5.cell(3, c, h)
        hc.font = _F_HEAD; hc.fill = _FILL_HEAD; hc.alignment = _AL_C; hc.border = _B_ALL; hc.protection = _PROT_LOCK
    ws5.row_dimensions[3].height = 25
    ws5.freeze_panes = "E4"

    r5 = 4
    for nk, n in pack.get("install_norms", {}).items():
        row_data = [
            nk, n.get("section", ""), n.get("code", ""), n.get("name", ""), n.get("unit", ""),
            n.get("vlp", 0), n.get("nc1") or "", n.get("nc1_q", 0.0),
            n.get("nc2") or "", n.get("nc2_q", 0.0), n.get("mtc") or "", n.get("mtc_q", 0.0),
        ]
        for ci, v in enumerate(row_data, start=1):
            cell = ws5.cell(r5, ci, v)
            cell.border = _B_ALL
            if ci in (3, 4, 6, 8, 10, 12):
                cell.font = _F_EDIT; cell.fill = _FILL_EDIT; cell.protection = _PROT_EDIT
                cell.alignment = _AL_L if ci == 4 else (_AL_C if ci == 3 else _AL_R)
                if ci == 6:
                    cell.number_format = "#,##0"
                elif ci in (8, 10, 12):
                    cell.number_format = "0.00000"
            else:
                cell.font = _F_LOCK_B if ci == 1 else _F_LOCK
                cell.fill = _FILL_LOCK; cell.protection = _PROT_LOCK
                cell.alignment = _AL_C if ci in (1, 2, 5, 7, 9, 11) else _AL_L
        # Live cross-sheet direct unit price formula referencing Nhan_cong_May_TC!K
        terms = [f"F{r5}"]
        if n.get("nc1") and n["nc1"] in nc_row_map:
            terms.append(f"ROUND(H{r5}*Nhan_cong_May_TC!K{nc_row_map[n['nc1']]},0)")
        if n.get("nc2") and n["nc2"] in nc_row_map:
            terms.append(f"ROUND(J{r5}*Nhan_cong_May_TC!K{nc_row_map[n['nc2']]},0)")
        if n.get("mtc") and n["mtc"] in mc_row_map:
            terms.append(f"ROUND(L{r5}*Nhan_cong_May_TC!K{mc_row_map[n['mtc']]},0)")
        cm = ws5.cell(r5, 13, "=" + "+".join(terms))
        cm.font = _F_FORM; cm.fill = _FILL_FORM; cm.protection = _PROT_LOCK; cm.alignment = _AL_R; cm.number_format = "#,##0"; cm.border = _B_ALL
        r5 += 1

    for col, w in {"A": 18, "B": 10, "C": 16, "D": 58, "E": 10, "F": 15, "G": 18, "H": 12, "I": 14, "J": 12, "K": 14, "L": 12, "M": 19}.items():
        ws5.column_dimensions[col].width = w
    _protect_sheet(ws5)

    wb.calculation.calcMode = "auto"
    wb.calculation.fullCalcOnLoad = True
    buf = io.BytesIO()
    wb.save(buf)
    return inject_cached_formula_values(wb, buf.getvalue())


def parse_and_validate_norm_excel(raw_bytes: bytes, base_version_id: Optional[str] = None) -> Dict[str, Any]:
    """
    Strictly parse and validate an uploaded standardized Norm Template (.xlsx).
    Rejects freeform estimate workbooks with clear Vietnamese error messages.
    Computes exact cell-by-cell diff against `base_pack` (ONLY changed cells).
    """
    errors: List[str] = []
    try:
        wb = load_workbook(io.BytesIO(raw_bytes), data_only=True)
    except Exception as exc:
        return {"ok": False, "errors": [f"Không đọc được file Excel (.xlsx): {exc}. Chỉ nhận đúng file định mức mẫu chuẩn."]}

    missing_sheets = [s for s in REQUIRED_SHEETS if s not in wb.sheetnames]
    if missing_sheets:
        return {
            "ok": False,
            "errors": [
                "File không đúng định mức mẫu chuẩn (không nhận file dự toán tự do).",
                f"Thiếu sheet bắt buộc: {', '.join(missing_sheets)}.",
                "Vui lòng bấm 'Xuất file định mức mẫu (.xlsx)' để tải file chuẩn, sửa các ô nền vàng nhạt (đã mở khóa) rồi nhập lại.",
            ],
        }

    # Verify strict template signature
    ws1 = wb["Thong_tin_can_cu"]
    sig = str(ws1.cell(1, 2).value or "").strip()
    if sig != TEMPLATE_SIGNATURE:
        return {
            "ok": False,
            "errors": [
                f"Sai mã mẫu chuẩn ở sheet Thong_tin_can_cu!B1 (tìm thấy: '{sig or 'trống'}', yêu cầu: '{TEMPLATE_SIGNATURE}').",
                "Phần mềm chỉ nhận file được xuất từ nút 'Xuất file định mức mẫu (.xlsx)'.",
            ],
        }

    reg = load_norm_registry()
    existing_ids = {v["id"] for v in reg.get("versions", [])}
    file_base_id = str(ws1.cell(2, 2).value or "").strip()
    cmp_base_id = base_version_id if (base_version_id and base_version_id in existing_ids) else (file_base_id if file_base_id in existing_ids else reg["default_version"])
    base_pack = load_norm_pack(cmp_base_id)
    cand = deepcopy(base_pack)

    # --- 1. Validate Thong_tin_can_cu ---
    info_map: Dict[str, Any] = {}
    for r in range(5, 13):
        k = str(ws1.cell(r, 1).value or "").strip()
        if not k:
            errors.append(f"Thong_tin_can_cu dòng {r}: thiếu khóa ở cột A.")
            continue
        info_map[k] = ws1.cell(r, 3).value

    new_vid = str(info_map.get("version_id") or "").strip()
    if not re.match(r"^[a-zA-Z0-9_-]{3,40}$", new_vid):
        errors.append(f"Thong_tin_can_cu (version_id): mã phiên bản '{new_vid}' không hợp lệ (dùng 3–40 ký tự a-z, 0-9, _, -).")
    if new_vid in existing_ids:
        errors.append(f"Thong_tin_can_cu (version_id): mã '{new_vid}' đã tồn tại trong danh sách phiên bản! Hãy đổi sang mã phiên bản mới để giữ nguyên lịch sử quay lui.")

    label = str(info_map.get("label") or "").strip()
    short_doc = str(info_map.get("short_doc") or "").strip()
    doc_no = str(info_map.get("doc_no") or "").strip()
    summary = str(info_map.get("summary") or "").strip()
    if not label:
        errors.append("Thong_tin_can_cu (label): thiếu tên hiển thị phiên bản.")
    if not short_doc:
        errors.append("Thong_tin_can_cu (short_doc): thiếu số hiệu văn bản chính ngắn gọn.")
    if not doc_no:
        errors.append("Thong_tin_can_cu (doc_no): thiếu số hiệu văn bản đầy đủ.")

    issued_iso, err = _parse_iso_date(info_map.get("issued_date"), "Thong_tin_can_cu (issued_date)")
    if err: errors.append(err)
    effective_iso, err = _parse_iso_date(info_map.get("effective_date"), "Thong_tin_can_cu (effective_date)")
    if err: errors.append(err)
    updated_iso, err = _parse_iso_date(info_map.get("updated_date"), "Thong_tin_can_cu (updated_date)")
    if err: errors.append(err)

    new_sources: List[Dict[str, str]] = []
    r_src = 15
    while r_src <= ws1.max_row:
        grp = str(ws1.cell(r_src, 2).value or "").strip()
        if not grp:
            r_src += 1
            continue
        sd_no = str(ws1.cell(r_src, 3).value or "").strip()
        if not sd_no:
            errors.append(f"Thong_tin_can_cu dòng {r_src} ({grp}): thiếu số hiệu văn bản.")
        s_iss, e1 = _parse_iso_date(ws1.cell(r_src, 4).value, f"Thong_tin_can_cu dòng {r_src} (Ngày BH)")
        s_eff, e2 = _parse_iso_date(ws1.cell(r_src, 5).value, f"Thong_tin_can_cu dòng {r_src} (Ngày HL)")
        if e1: errors.append(e1)
        if e2: errors.append(e2)
        new_sources.append({
            "group": grp,
            "doc_no": sd_no,
            "issued_date": s_iss or "",
            "effective_date": s_eff or "",
        })
        r_src += 1
    if not new_sources:
        errors.append("Thong_tin_can_cu: bảng căn cứ pháp lý từng nhóm đang trống.")

    cand["meta"]["id"] = new_vid
    cand["meta"]["label"] = label
    cand["meta"]["short_doc"] = short_doc
    cand["meta"]["doc_no"] = doc_no
    cand["meta"]["issued_date"] = issued_iso or ""
    cand["meta"]["effective_date"] = effective_iso or ""
    cand["meta"]["updated_date"] = updated_iso or ""
    cand["meta"]["summary"] = summary
    cand["meta"]["sources"] = new_sources
    cand["meta"]["status"] = "active"
    cand["meta"]["is_latest"] = True

    # --- 2. Validate Bang_ty_le ---
    ws2 = wb["Bang_ty_le"]
    req_tbl_keys = set(base_pack["rate_tables"].keys())
    parsed_tbl_rows: Dict[str, Dict[str, List[float]]] = {}
    for r in range(4, ws2.max_row + 1):
        tkey = str(ws2.cell(r, 1).value or "").strip()
        if not tkey:
            continue
        rkind = str(ws2.cell(r, 5).value or "").strip()
        if rkind not in ("MOC_TY_DONG", "TY_LE_PCT"):
            errors.append(f"Bang_ty_le dòng {r} ({tkey}): loại dòng '{rkind}' không hợp lệ.")
            continue
        vals: List[float] = []
        for ci in range(6, 18):
            raw_v = ws2.cell(r, ci).value
            if raw_v is None or str(raw_v).strip() == "":
                continue
            fv = _parse_float(raw_v)
            if fv is None:
                errors.append(f"Bang_ty_le dòng {r} ({tkey}, cột {get_column_letter(ci)}): giá trị '{raw_v}' không phải số hợp lệ.")
            else:
                vals.append(round(fv, 6))
        parsed_tbl_rows.setdefault(tkey, {})[rkind] = vals

    missing_tbls = sorted(req_tbl_keys - set(parsed_tbl_rows.keys()))
    if missing_tbls:
        errors.append(f"Bang_ty_le: thiếu bảng bắt buộc: {', '.join(missing_tbls)}.")

    for tkey in sorted(req_tbl_keys & set(parsed_tbl_rows.keys())):
        ths = parsed_tbl_rows[tkey].get("MOC_TY_DONG", [])
        rts = parsed_tbl_rows[tkey].get("TY_LE_PCT", [])
        if len(ths) < 2 or len(rts) < 2:
            errors.append(f"Bang_ty_le ({tkey}): cần ít nhất 2 mốc và 2 tỷ lệ (hiện có {len(ths)} mốc / {len(rts)} tỷ lệ).")
            continue
        if len(ths) != len(rts):
            errors.append(f"Bang_ty_le ({tkey}): số lượng mốc ({len(ths)}) không khớp số lượng tỷ lệ ({len(rts)}).")
            continue
        for j, th in enumerate(ths):
            if th <= 0:
                errors.append(f"Bang_ty_le ({tkey}): mốc {j+1} = {th} phải > 0.")
            elif j > 0 and th <= ths[j - 1]:
                errors.append(f"Bang_ty_le ({tkey}): các mốc phải tăng dần nghiêm ngặt (mốc {j+1} = {th} ≤ mốc {j} = {ths[j-1]}).")
        for j, rt in enumerate(rts):
            if rt <= 0 or rt > 25.0:
                errors.append(f"Bang_ty_le ({tkey}): tỷ lệ mốc {j+1} = {rt}% ngoài khoảng hợp lý (0 < r ≤ 25%).")
        cand["rate_tables"][tkey]["thresholds"] = [int(x) if float(x).is_integer() else x for x in ths]
        cand["rate_tables"][tkey]["rates"] = rts

    # --- 3. Validate He_so_Mac_dinh ---
    ws3 = wb["He_so_Mac_dinh"]
    coeff_bounds = {
        "cpc_on_nc": (0.0, 2.0),
        "nt_on_tt": (0.0, 0.15),
        "kxd_on_tt": (0.0, 0.20),
        "tnct_on_tt_gt": (0.0, 0.30),
        "vat_rate": (0.0, 0.25),
    }
    def_bounds = {
        "hsmt_tv_rate_pct": (0.0, 10.0),
        "hsmt_td_rate_pct": (0.0, 5.0),
        "hsmt_lap_share": (0.0, 1.0),
        "hsmt_dg_share": (0.0, 1.0),
        "qt_k_audited": (0.0, 2.0),
        "qt_k_approval": (0.0, 2.0),
        "audit_k_tb_high": (0.0, 2.0),
        "audit_tb_ratio_threshold_pct": (0.0, 100.0),
        "insurance_rate_pct": (0.0, 5.0),
        "nt_tba_rate_pct": (0.0, 10.0),
        "loan_ratio_pct": (0.0, 100.0),
        "loan_rate_yr_pct": (0.0, 30.0),
        "loan_months": (0.0, 120.0),
        "contingency_pct": (0.0, 30.0),
    }
    seen_coeffs = set()
    seen_defs = set()
    for r in range(4, ws3.max_row + 1):
        grp = str(ws3.cell(r, 1).value or "").strip()
        key = str(ws3.cell(r, 2).value or "").strip()
        if not grp or not key:
            continue
        raw_v = ws3.cell(r, 5).value
        if grp == "HE_SO_CHI_PHI" and key in COEFF_LABELS:
            seen_coeffs.add(key)
            fv = _parse_float(raw_v)
            lo, hi = coeff_bounds[key]
            if fv is None or fv < lo or fv > hi:
                errors.append(f"He_so_Mac_dinh dòng {r} ({key}): giá trị '{raw_v}' phải nằm trong [{lo}, {hi}].")
            else:
                cand["cost_coefficients"][key] = round(fv, 6)
        elif grp == "MAC_DINH" and key in DEFAULT_META:
            seen_defs.add(key)
            dtype = DEFAULT_META[key][1]
            if dtype == "bool":
                bv = _parse_bool(raw_v)
                if bv is None:
                    errors.append(f"He_so_Mac_dinh dòng {r} ({key}): giá trị '{raw_v}' phải là TRUE hoặc FALSE.")
                else:
                    cand["defaults"][key] = bv
            else:
                fv = _parse_float(raw_v)
                if fv is None or fv < 0:
                    errors.append(f"He_so_Mac_dinh dòng {r} ({key}): giá trị '{raw_v}' phải là số không âm.")
                elif key in def_bounds and not (def_bounds[key][0] <= fv <= def_bounds[key][1]):
                    lo, hi = def_bounds[key]
                    errors.append(f"He_so_Mac_dinh dòng {r} ({key}): giá trị {fv} ngoài khoảng hợp lý [{lo}, {hi}].")
                else:
                    cand["defaults"][key] = int(round(fv)) if (key.endswith("_min") or key == "td_min_nott") else round(fv, 6)

    missing_c = sorted(set(COEFF_LABELS.keys()) - seen_coeffs)
    missing_d = sorted(set(DEFAULT_META.keys()) - seen_defs)
    if missing_c: errors.append(f"He_so_Mac_dinh: thiếu hệ số chi phí: {', '.join(missing_c)}.")
    if missing_d: errors.append(f"He_so_Mac_dinh: thiếu tham số mặc định: {', '.join(missing_d)}.")
    if "hsmt_lap_share" in seen_defs and "hsmt_dg_share" in seen_defs:
        sh_sum = float(cand["defaults"]["hsmt_lap_share"]) + float(cand["defaults"]["hsmt_dg_share"])
        if abs(sh_sum - 1.0) > 0.002:
            errors.append(f"He_so_Mac_dinh: tổng hsmt_lap_share + hsmt_dg_share = {sh_sum:.3f} phải bằng 1.000.")

    # --- 4. Validate Nhan_cong_May_TC ---
    ws4 = wb["Nhan_cong_May_TC"]
    seen_nc = set()
    seen_mc = set()
    for r in range(4, ws4.max_row + 1):
        grp = str(ws4.cell(r, 1).value or "").strip()
        code = str(ws4.cell(r, 2).value or "").strip()
        if not grp or not code:
            continue
        if grp == "NHAN_CONG" and code in base_pack["labor_rates"]:
            seen_nc.add(code)
            for ci, fld in [(5, "hcb"), (6, "base_rate"), (7, "avg_hcb")]:
                fv = _parse_float(ws4.cell(r, ci).value)
                if fv is None or fv < 0 or (fld in ("hcb", "avg_hcb") and fv == 0):
                    errors.append(f"Nhan_cong_May_TC dòng {r} ({code}.{fld}): giá trị '{ws4.cell(r, ci).value}' không hợp lệ.")
                else:
                    cand["labor_rates"][code][fld] = int(round(fv)) if fld == "base_rate" else round(fv, 4)
        elif grp == "MAY_TC" and code in base_pack["machine_rates"]:
            seen_mc.add(code)
            for ci, fld in [(5, "orig_price"), (6, "shifts_yr"), (7, "fuel_cost"), (9, "driver_cnt"), (10, "shift_rate")]:
                fv = _parse_float(ws4.cell(r, ci).value)
                if fv is None or fv < 0 or (fld == "shifts_yr" and fv == 0):
                    errors.append(f"Nhan_cong_May_TC dòng {r} ({code}.{fld}): giá trị '{ws4.cell(r, ci).value}' không hợp lệ.")
                else:
                    cand["machine_rates"][code][fld] = round(fv, 3) if fld == "driver_cnt" else int(round(fv))

    miss_nc = sorted(set(base_pack["labor_rates"].keys()) - seen_nc)
    miss_mc = sorted(set(base_pack["machine_rates"].keys()) - seen_mc)
    if miss_nc: errors.append(f"Nhan_cong_May_TC: thiếu mã nhân công: {', '.join(miss_nc)}.")
    if miss_mc: errors.append(f"Nhan_cong_May_TC: thiếu mã máy thi công: {', '.join(miss_mc)}.")

    # --- 5. Validate Hao_phi_Lap_dat ---
    ws5 = wb["Hao_phi_Lap_dat"]
    seen_in = set()
    for r in range(4, ws5.max_row + 1):
        nk = str(ws5.cell(r, 1).value or "").strip()
        if not nk or nk not in base_pack["install_norms"]:
            continue
        seen_in.add(nk)
        code_v = str(ws5.cell(r, 3).value or "").strip()
        name_v = str(ws5.cell(r, 4).value or "").strip()
        if not code_v or not name_v:
            errors.append(f"Hao_phi_Lap_dat dòng {r} ({nk}): mã hiệu hoặc nội dung công việc không được trống.")
        else:
            cand["install_norms"][nk]["code"] = code_v
            cand["install_norms"][nk]["name"] = name_v
        for ci, fld in [(6, "vlp"), (8, "nc1_q"), (10, "nc2_q"), (12, "mtc_q")]:
            fv = _parse_float(ws5.cell(r, ci).value)
            if fv is None or fv < 0:
                errors.append(f"Hao_phi_Lap_dat dòng {r} ({nk}.{fld}): giá trị '{ws5.cell(r, ci).value}' phải là số ≥ 0.")
            else:
                cand["install_norms"][nk][fld] = int(round(fv)) if fld == "vlp" else round(fv, 6)

    miss_in = sorted(set(base_pack["install_norms"].keys()) - seen_in)
    if miss_in:
        errors.append(f"Hao_phi_Lap_dat: thiếu mã định mức: {', '.join(miss_in[:10])}{'...' if len(miss_in) > 10 else ''}.")

    if errors:
        return {"ok": False, "errors": errors, "base_version_id": cmp_base_id}

    # --- Compute cell-by-cell diff (ONLY changed cells) ---
    diff: List[Dict[str, str]] = []

    def _add_diff(sheet: str, key: str, label_str: str, old_v: Any, new_v: Any) -> None:
        if isinstance(old_v, (int, float)) and isinstance(new_v, (int, float)) and not isinstance(old_v, bool) and not isinstance(new_v, bool):
            if abs(float(old_v) - float(new_v)) < 1e-9:
                return
        elif old_v == new_v:
            return
        diff.append({
            "sheet": sheet,
            "key": key,
            "label": label_str,
            "old_val": _fmt_val(old_v),
            "new_val": _fmt_val(new_v),
        })

    # Metadata diffs
    for mk in ("label", "short_doc", "doc_no", "issued_date", "effective_date", "updated_date", "summary"):
        _add_diff("Thong_tin_can_cu", mk, f"Thông tin: {mk}", base_pack["meta"].get(mk, ""), cand["meta"].get(mk, ""))
    old_srcs = {s["group"]: s for s in base_pack["meta"].get("sources", [])}
    for s in cand["meta"].get("sources", []):
        osrc = old_srcs.get(s["group"], {})
        for fk in ("doc_no", "issued_date", "effective_date"):
            _add_diff("Thong_tin_can_cu", f"{s['group']}.{fk}", f"Căn cứ: {s['group']} ({fk})", osrc.get(fk, ""), s.get(fk, ""))

    # Rate table diffs
    for tkey in sorted(base_pack["rate_tables"].keys()):
        bt = base_pack["rate_tables"][tkey]
        nt = cand["rate_tables"][tkey]
        for j in range(max(len(bt["thresholds"]), len(nt["thresholds"]))):
            ov = bt["thresholds"][j] if j < len(bt["thresholds"]) else "(trống)"
            nv = nt["thresholds"][j] if j < len(nt["thresholds"]) else "(trống)"
            _add_diff("Bang_ty_le", f"{tkey}.moc{j+1}", f"{tkey} — Mốc {j+1} (tỷ)", ov, nv)
        for j in range(max(len(bt["rates"]), len(nt["rates"]))):
            ov = bt["rates"][j] if j < len(bt["rates"]) else "(trống)"
            nv = nt["rates"][j] if j < len(nt["rates"]) else "(trống)"
            _add_diff("Bang_ty_le", f"{tkey}.rate{j+1}", f"{tkey} — Tỷ lệ mốc {j+1} (%)", ov, nv)

    # Cost coeffs & defaults diffs
    for ck, (clbl, _, _) in COEFF_LABELS.items():
        _add_diff("He_so_Mac_dinh", ck, clbl, base_pack["cost_coefficients"].get(ck), cand["cost_coefficients"].get(ck))
    for dk, (dlbl, _, _) in DEFAULT_META.items():
        _add_diff("He_so_Mac_dinh", dk, dlbl, base_pack["defaults"].get(dk), cand["defaults"].get(dk))

    # Labor & machine diffs
    for code, onc in base_pack["labor_rates"].items():
        nnc = cand["labor_rates"][code]
        for fk in ("hcb", "base_rate", "avg_hcb"):
            _add_diff("Nhan_cong_May_TC", f"{code}.{fk}", f"NC {code} ({fk})", onc.get(fk), nnc.get(fk))
    for code, omc in base_pack["machine_rates"].items():
        nmc = cand["machine_rates"][code]
        for fk in ("orig_price", "shifts_yr", "fuel_cost", "driver_cnt", "shift_rate"):
            _add_diff("Nhan_cong_May_TC", f"{code}.{fk}", f"Máy {code} ({fk})", omc.get(fk), nmc.get(fk))

    # Install norm diffs
    for nk, oin in base_pack["install_norms"].items():
        nin = cand["install_norms"][nk]
        for fk in ("code", "name", "vlp", "nc1_q", "nc2_q", "mtc_q"):
            _add_diff("Hao_phi_Lap_dat", f"{nk}.{fk}", f"{nk} ({fk})", oin.get(fk), nin.get(fk))

    # Count changed cells (value cells excluding pure metadata version_id)
    import_date_vn = date.today().strftime("%d/%m/%Y")
    log_entry = f"{import_date_vn} ({new_vid}): Nhập từ file Excel mẫu — {len(diff)} ô thay đổi ({short_doc}, hiệu lực {effective_iso})."
    cand["meta"]["changelog"] = [log_entry] + list(base_pack["meta"].get("changelog", []))

    return {
        "ok": True,
        "errors": [],
        "base_version_id": cmp_base_id,
        "new_version_id": new_vid,
        "diff": diff,
        "diff_count": len(diff),
        "candidate_pack": cand,
        "summary": {
            "version_id": new_vid,
            "label": label,
            "short_doc": short_doc,
            "doc_no": doc_no,
            "issued_date": issued_iso,
            "effective_date": effective_iso,
            "updated_date": updated_iso,
            "diff_count": len(diff),
        },
    }
