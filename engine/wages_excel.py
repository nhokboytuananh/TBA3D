"""
Xuất file Excel mẫu & kiểm tra / nạp bảng đơn giá nhân công hằng năm bằng Excel (.xlsx).

Thiết kế cho người dùng không biết code:
- 4 sheet rõ ràng:
  1) Huong_dan: hướng dẫn ngắn tiếng Việt, chú giải ô vàng được sửa, 2 dòng [VÍ DỤ] (không nạp).
  2) Thong_tin_chung: tỉnh/TP, năm áp dụng, số hiệu văn bản nguồn, ngày ban hành/hiệu lực, ghi chú.
  3) Bang_luong: 14 nhóm nhân công × 4 cột [4]/[5]/[6]/[7] (ô vàng mở khóa, định dạng số tiền).
  4) Dia_ban_he_so: 96 xã/phường/đặc khu gắn cột [4]–[7] + hệ số đặc thù (Lý Sơn ×1,17; Tây Trà ×1,10).
- Kiểm tra lỗi từng ô: báo rõ Sheet + Dòng + Cột/Ô + giá trị hiện tại + cách sửa.
- Không nạp nửa vời khi có lỗi chặn.
- Địa bàn mới (ngoài danh mục gốc 96 xã/phường) được cảnh báo KHÔNG CHẶN và yêu cầu xác nhận trước khi áp dụng.
"""

from __future__ import annotations

import copy
import io
import math
import zipfile
from typing import Any, Dict, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from .wages_loader import load_wage_pack_by_id, validate_custom_wage_pack


SHEET_GUIDE = "Huong_dan"
SHEET_INFO = "Thong_tin_chung"
SHEET_RATES = "Bang_luong"
SHEET_WARDS = "Dia_ban_he_so"

COLS_SPEC = [
    ("4", "E", "Cột [4] — Vùng III QNg cũ"),
    ("5", "F", "Cột [5] — Vùng III Kon Tum cũ"),
    ("6", "G", "Cột [6] — Vùng IV QNg cũ"),
    ("7", "H", "Cột [7] — Vùng IV Kon Tum cũ"),
]

# Style palette (EVN utility clean white + soft yellow editable cells)
_THIN = Side(style="thin", color="CBD5E1")
_BORDER = Border(left=_THIN, right=_THIN, top=_THIN, bottom=_THIN)
_FILL_HEAD = PatternFill("solid", fgColor="1E3A8A")
_FILL_SUB = PatternFill("solid", fgColor="DBEAFE")
_FILL_YELLOW = PatternFill("solid", fgColor="FEF9C3")
_FILL_LOCK = PatternFill("solid", fgColor="F1F5F9")
_FILL_WARN = PatternFill("solid", fgColor="FFEDD5")
_FONT_HEAD = Font(name="Arial", size=10, bold=True, color="FFFFFF")
_FONT_TITLE = Font(name="Arial", size=12, bold=True, color="1E3A8A")
_FONT_BODY = Font(name="Arial", size=10, color="0F172A")
_FONT_BLUE = Font(name="Arial", size=10, color="1D4ED8")
_FONT_BOLD = Font(name="Arial", size=10, bold=True, color="0F172A")
_FONT_MUTED = Font(name="Arial", size=9, italic=True, color="475569")


def _get_base_pack() -> Dict[str, Any]:
    return load_wage_pack_by_id("quang_ngai_2026_cv4895")


def _parse_money(raw: Any) -> Tuple[str, Optional[float]]:
    """
    Trả về (status, value):
      - ('blank', None): ô trống hoặc '-'
      - ('ok', float_val): số hợp lệ
      - ('bad', None): chuỗi không phải số / NaN / Inf
    """
    if raw is None or isinstance(raw, bool):
        return "blank", None
    if isinstance(raw, (int, float)):
        f = float(raw)
        if not math.isfinite(f):
            return "bad", None
        return "ok", f
    s = str(raw).strip()
    if s == "" or s in ("-", "—", "–"):
        return "blank", None
    s_norm = s.replace(" ", "")
    if "," in s_norm and "." in s_norm:
        s_norm = s_norm.replace(".", "").replace(",", ".")
    elif "," in s_norm:
        s_norm = s_norm.replace(",", ".")
    try:
        f = float(s_norm)
        if not math.isfinite(f):
            return "bad", None
        return "ok", f
    except ValueError:
        return "bad", None


def export_wage_template_excel_bytes(
    year_hint: Optional[int] = None,
    base_pack: Optional[Dict[str, Any]] = None,
) -> bytes:
    """Sinh file Excel mẫu chuẩn (.xlsx) để người dùng cập nhật bảng lương hằng năm."""
    pack = copy.deepcopy(base_pack or _get_base_pack())
    meta = pack.get("meta") or {}
    columns = pack.get("columns") or {}
    labor_order = pack.get("labor_order") or []
    wards_map = pack.get("wards") or {}
    special_coeffs = pack.get("special_coeffs") or {}
    col_keys = ("4", "5", "6", "7")

    wb = openpyxl.Workbook()

    # ------------------------------------------------------------------
    # Sheet 1: Huong_dan
    # ------------------------------------------------------------------
    ws_g = wb.active
    ws_g.title = SHEET_GUIDE
    ws_g.sheet_view.showGridLines = True
    ws_g.column_dimensions["A"].width = 6
    ws_g.column_dimensions["B"].width = 28
    ws_g.column_dimensions["C"].width = 58
    ws_g.column_dimensions["D"].width = 22

    ws_g.merge_cells("A1:D1")
    ws_g["A1"] = "HƯỚNG DẪN CẬP NHẬT BẢNG ĐƠN GIÁ NHÂN CÔNG HẰNG NĂM (SUBSTATIONCAD 3D)"
    ws_g["A1"].font = _FONT_TITLE
    ws_g["A1"].fill = _FILL_SUB
    ws_g["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_g.row_dimensions[1].height = 28

    steps = [
        ("Bước 1", "Sheet Thong_tin_chung", "Sửa các ô MÀU VÀNG: Năm áp dụng (VD: 2027), Số hiệu văn bản nguồn, Ngày ban hành/hiệu lực, Ghi chú.", "Bắt buộc"),
        ("Bước 2", "Sheet Bang_luong", "Cập nhật đơn giá (đ/công) ở 4 cột E–H (ô MÀU VÀNG) cho đủ 14 nhóm nhân công. KHÔNG xóa/sửa cột Mã nhóm (B).", "Bắt buộc"),
        ("Bước 3", "Sheet Dia_ban_he_so", "Kiểm tra danh sách 96 xã/phường/đặc khu và hệ số đặc thù (Lý Sơn ×1,17; Tây Trà/Tây Trà Bồng/Thanh Bồng ×1,10). Nếu thêm xã mới, app sẽ cảnh báo để bạn xác nhận.", "Tùy chọn"),
        ("Bước 4", "Lưu & nạp vào app", "Lưu file dạng .xlsx → quay lại SubstationCAD 3D → mục Địa điểm & bảng lương → bấm 'Nạp bảng lương Excel (.xlsx)'.", "Không cần JSON"),
        ("Lưu ý 1", "Ý nghĩa màu ô", "Ô NỀN VÀNG = được phép sửa/điền. Ô NỀN XÁM = khóa tham chiếu, không nên sửa mã nhóm.", "Dễ nhận biết"),
        ("Lưu ý 2", "Ô để trống hợp lệ", "Riêng dòng MTTB-TT37 (tàu biển): cột [5] và [7] (Kon Tum không giáp biển) được phép để trống hoặc '-'.", "Theo CV 4895"),
        ("Lưu ý 3", "Kiểm tra lỗi tự động", "Nếu thiếu năm/văn bản, giá âm/trống/bằng 0, trùng mã nhóm hoặc thiếu nhóm bắt buộc → app từ chối nạp và báo rõ Sheet + Dòng + Cột.", "An toàn"),
    ]
    for idx, (col_a, col_b, col_c, col_d) in enumerate(steps, 3):
        ws_g.cell(idx, 1, idx - 2).alignment = Alignment(horizontal="center", vertical="center")
        ws_g.cell(idx, 2, col_b).font = _FONT_BOLD
        ws_g.cell(idx, 3, col_c).font = _FONT_BODY
        ws_g.cell(idx, 4, col_d).font = _FONT_BLUE
        for c in range(1, 5):
            cell = ws_g.cell(idx, c)
            cell.border = _BORDER
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            if c == 2:
                cell.fill = _FILL_LOCK
        ws_g.row_dimensions[idx].height = 30

    ws_g.merge_cells("A11:D11")
    ws_g["A11"] = "VÍ DỤ CÁCH ĐIỀN (CHỈ MINH HỌA — APP KHÔNG NẠP 2 DÒNG NÀY):"
    ws_g["A11"].font = _FONT_BOLD
    ws_g["A11"].fill = _FILL_WARN
    ws_g["A11"].border = _BORDER
    ex_headers = ["Ví dụ", "Mã nhóm", "Tên nhóm", "Cột [4] / Cột [6] (đ/công)"]
    for c, h in enumerate(ex_headers, 1):
        cell = ws_g.cell(12, c, h)
        cell.font = _FONT_HEAD
        cell.fill = _FILL_HEAD
        cell.border = _BORDER
        cell.alignment = Alignment(horizontal="center", vertical="center")
    examples = [
        ("[VÍ DỤ 1]", "NCXD-N01-TT37", "Nhóm 1 (ví dụ năm mới)", "250.000 / 240.000"),
        ("[VÍ DỤ 2]", "NCXD-N02-TT37", "Nhóm 2 (ví dụ năm mới)", "280.000 / 268.000"),
    ]
    for r_off, row_vals in enumerate(examples, 13):
        for c, v in enumerate(row_vals, 1):
            cell = ws_g.cell(r_off, c, v)
            cell.fill = _FILL_YELLOW if c == 4 else _FILL_LOCK
            cell.font = _FONT_MUTED
            cell.border = _BORDER
            cell.alignment = Alignment(vertical="center", horizontal="center" if c in (1, 4) else "left")

    # ------------------------------------------------------------------
    # Sheet 2: Thong_tin_chung
    # ------------------------------------------------------------------
    ws_i = wb.create_sheet(SHEET_INFO)
    ws_i.column_dimensions["A"].width = 28
    ws_i.column_dimensions["B"].width = 50
    ws_i.column_dimensions["C"].width = 40

    ws_i.merge_cells("A1:C1")
    ws_i["A1"] = "THÔNG TIN VĂN BẢN NGUỒN & NĂM ÁP DỤNG (SỬA CÁC Ô MÀU VÀNG)"
    ws_i["A1"].font = _FONT_TITLE
    ws_i["A1"].fill = _FILL_SUB
    ws_i["A1"].alignment = Alignment(vertical="center", indent=1)
    ws_i.row_dimensions[1].height = 26

    for c, h in enumerate(["Trường thông tin", "Giá trị (điền ô vàng)", "Ghi chú hướng dẫn"], 1):
        cell = ws_i.cell(3, c, h)
        cell.font = _FONT_HEAD
        cell.fill = _FILL_HEAD
        cell.border = _BORDER
        cell.alignment = Alignment(horizontal="center", vertical="center")

    target_year = int(year_hint) if year_hint and 2020 <= int(year_hint) <= 2100 else int(meta.get("year") or 2026)
    info_rows = [
        ("Tỉnh / Thành phố", "Quảng Ngãi", "Giữ đúng 'Quảng Ngãi' để khớp 96 xã/phường trong app"),
        ("Năm áp dụng", target_year, "Số nguyên 4 chữ số (VD: 2026, 2027)"),
        ("Số hiệu văn bản nguồn", str(meta.get("doc_no") or ""), "Bắt buộc — VD: Công văn 4895/SXD-KTVL"),
        ("Tên rút gọn văn bản", str(meta.get("short_doc") or ""), "Hiển thị ngắn gọn trên giao diện & Excel"),
        ("Ngày ban hành / hiệu lực", str(meta.get("effective_date") or ""), "Bắt buộc — VD: 01/07/2026"),
        ("Ghi chú căn cứ", "Theo TT37/2026/TT-BXD (chuyển đơn giá theo NHÓM)", "Ghi chú hiển thị kèm nguồn bảng lương"),
    ]
    for r_idx, (lbl, val, note) in enumerate(info_rows, 4):
        c1 = ws_i.cell(r_idx, 1, lbl)
        c2 = ws_i.cell(r_idx, 2, val)
        c3 = ws_i.cell(r_idx, 3, note)
        c1.font, c1.fill, c1.border = _FONT_BOLD, _FILL_LOCK, _BORDER
        c2.font, c2.fill, c2.border = _FONT_BLUE, _FILL_YELLOW, _BORDER
        c3.font, c3.fill, c3.border = _FONT_MUTED, PatternFill("solid", fgColor="FFFFFF"), _BORDER
        c1.alignment = Alignment(vertical="center")
        c2.alignment = Alignment(vertical="center", wrap_text=True)
        c3.alignment = Alignment(vertical="center", wrap_text=True)
        if r_idx == 5:
            c2.number_format = "0"
        ws_i.row_dimensions[r_idx].height = 24

    # ------------------------------------------------------------------
    # Sheet 3: Bang_luong (14 groups × 4 cols)
    # ------------------------------------------------------------------
    ws_r = wb.create_sheet(SHEET_RATES)
    ws_r.merge_cells("A1:I1")
    ws_r["A1"] = "BẢNG ĐƠN GIÁ NHÂN CÔNG XÂY DỰNG THEO NHÓM (ĐỒNG / NGÀY CÔNG — SỬA Ô MÀU VÀNG)"
    ws_r["A1"].font = _FONT_TITLE
    ws_r["A1"].fill = _FILL_SUB
    ws_r["A1"].alignment = Alignment(vertical="center", indent=1)
    ws_r.row_dimensions[1].height = 26

    ws_r.merge_cells("A2:I2")
    ws_r["A2"] = f"Mẫu gốc: {meta.get('doc_no') or 'CV 4895/SXD-KTVL'} | Sửa giá tại cột E–H; KHÔNG sửa Mã nhóm (cột B). Lưu file .xlsx rồi nạp lại vào app."
    ws_r["A2"].font = _FONT_MUTED
    ws_r["A2"].fill = PatternFill("solid", fgColor="FFFBEB")
    ws_r["A2"].alignment = Alignment(vertical="center", indent=1)
    ws_r.row_dimensions[2].height = 20

    r_headers = [
        "STT",
        "Mã nhóm",
        "Nhóm nhân công",
        "ĐVT",
        "Cột [4] — Vùng III QNg cũ",
        "Cột [5] — Vùng III Kon Tum cũ",
        "Cột [6] — Vùng IV QNg cũ",
        "Cột [7] — Vùng IV Kon Tum cũ",
        "Ghi chú",
    ]
    for c, h in enumerate(r_headers, 1):
        cell = ws_r.cell(3, c, h)
        cell.font = _FONT_HEAD
        cell.fill = _FILL_HEAD
        cell.border = _BORDER
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws_r.row_dimensions[3].height = 34

    # Map rates by col -> code -> val
    for idx, entry in enumerate(labor_order, 1):
        r_idx = 3 + idx
        if isinstance(entry, dict):
            code = str(entry.get("code") or "")
            name = str(entry.get("name") or code)
        else:
            code = str(entry[0])
            name = str(entry[1])
        ws_r.cell(r_idx, 1, idx).alignment = Alignment(horizontal="center", vertical="center")
        ws_r.cell(r_idx, 1).fill = _FILL_LOCK
        ws_r.cell(r_idx, 1).border = _BORDER

        c_code = ws_r.cell(r_idx, 2, code)
        c_code.font = Font(name="Consolas", size=9, bold=True, color="0F172A")
        c_code.fill = _FILL_LOCK
        c_code.border = _BORDER
        c_code.alignment = Alignment(horizontal="center", vertical="center")

        c_name = ws_r.cell(r_idx, 3, name)
        c_name.font = _FONT_BODY
        c_name.fill = _FILL_LOCK
        c_name.border = _BORDER
        c_name.alignment = Alignment(vertical="center", wrap_text=True)

        c_unit = ws_r.cell(r_idx, 4, "đ/công")
        c_unit.font = _FONT_MUTED
        c_unit.fill = _FILL_LOCK
        c_unit.border = _BORDER
        c_unit.alignment = Alignment(horizontal="center", vertical="center")

        for c_off, ck in enumerate(col_keys, 5):
            col_rates = (columns.get(f"col{ck}") or columns.get(ck) or {}).get("rates") or {}
            val = col_rates.get(code)
            cell = ws_r.cell(r_idx, c_off, int(round(val)) if val is not None else "-")
            cell.fill = _FILL_YELLOW
            cell.font = _FONT_BLUE
            cell.border = _BORDER
            cell.alignment = Alignment(horizontal="right" if val is not None else "center", vertical="center")
            if val is not None:
                cell.number_format = "#,##0"

        note_txt = "Kon Tum không giáp biển (cột [5]/[7] có thể để trống/-)" if code == "MTTB-TT37" else ""
        c_note = ws_r.cell(r_idx, 9, note_txt)
        c_note.font = _FONT_MUTED
        c_note.border = _BORDER
        c_note.alignment = Alignment(vertical="center", wrap_text=True)
        ws_r.row_dimensions[r_idx].height = 24

    widths_r = [6, 16, 42, 9, 17, 17, 17, 17, 30]
    for i, w in enumerate(widths_r, 1):
        ws_r.column_dimensions[get_column_letter(i)].width = w
    ws_r.freeze_panes = "D4"

    # ------------------------------------------------------------------
    # Sheet 4: Dia_ban_he_so (96 localities + special coeffs)
    # ------------------------------------------------------------------
    ws_w = wb.create_sheet(SHEET_WARDS)
    ws_w.merge_cells("A1:F1")
    ws_w["A1"] = "DANH MỤC ĐỊA BÀN (XÃ / PHƯỜNG / ĐẶC KHU) & HỆ SỐ ĐẶC THÙ"
    ws_w["A1"].font = _FONT_TITLE
    ws_w["A1"].fill = _FILL_SUB
    ws_w["A1"].alignment = Alignment(vertical="center", indent=1)
    ws_w.row_dimensions[1].height = 26

    w_headers = ["STT", "Xã / Phường / Đặc khu", "Cột giá [4–7]", "Vùng lương", "Hệ số đặc thù", "Ghi chú"]
    for c, h in enumerate(w_headers, 1):
        cell = ws_w.cell(3, c, h)
        cell.font = _FONT_HEAD
        cell.fill = _FILL_HEAD
        cell.border = _BORDER
        cell.alignment = Alignment(horizontal="center", vertical="center")
    ws_w.row_dimensions[3].height = 26

    stt = 1
    for ck in ("4", "5", "6", "7"):
        col_region = "III" if ck in ("4", "5") else "IV"
        for ward_name in (wards_map.get(f"col{ck}") or []):
            r_idx = 3 + stt
            sp = special_coeffs.get(ward_name) or {}
            coeff_val = float(sp.get("coeff", 1.0)) if sp else 1.0
            note_val = str(sp.get("note") or "") if sp else ""
            ws_w.cell(r_idx, 1, stt).alignment = Alignment(horizontal="center", vertical="center")
            ws_w.cell(r_idx, 1).fill = _FILL_LOCK
            ws_w.cell(r_idx, 2, ward_name).font = _FONT_BODY
            ws_w.cell(r_idx, 3, int(ck)).alignment = Alignment(horizontal="center", vertical="center")
            ws_w.cell(r_idx, 3).fill = _FILL_YELLOW
            ws_w.cell(r_idx, 3).font = _FONT_BLUE
            ws_w.cell(r_idx, 4, col_region).alignment = Alignment(horizontal="center", vertical="center")
            ws_w.cell(r_idx, 4).fill = _FILL_LOCK
            c_cf = ws_w.cell(r_idx, 5, coeff_val)
            c_cf.number_format = "0.00"
            c_cf.alignment = Alignment(horizontal="center", vertical="center")
            c_cf.fill = _FILL_YELLOW
            c_cf.font = _FONT_BLUE
            ws_w.cell(r_idx, 6, note_val).font = _FONT_MUTED
            for c in range(1, 7):
                ws_w.cell(r_idx, c).border = _BORDER
            stt += 1

    widths_w = [6, 26, 13, 12, 14, 42]
    for i, w in enumerate(widths_w, 1):
        ws_w.column_dimensions[get_column_letter(i)].width = w
    ws_w.freeze_panes = "A4"

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def parse_and_validate_wage_excel(xlsx_bytes: bytes, filename: str = "") -> Dict[str, Any]:
    """
    Đọc & kiểm tra TỪNG Ô file Excel bảng lương người dùng tải lên.
    Trả về:
      ok: bool (False nếu có lỗi chặn — KHÔNG nạp nửa vời)
      blocking_errors: list[{sheet, row, col, cell, value, message, how_to_fix}]
      warnings: list[{sheet, row, col, cell, value, message}]
      needs_confirm: bool (True nếu có cảnh báo không chặn như địa bàn mới)
      pack: dict (gói bảng lương chuẩn tương thích validate_custom_wage_pack) khi ok=True
      summary: dict tóm tắt nhanh (year, doc_no, n1_col4, n1_col6, ward_count, ...)
    """
    errors: List[Dict[str, Any]] = []
    warnings: List[Dict[str, Any]] = []

    def add_err(sheet: str, row: Any, col: str, cell_ref: str, val: Any, msg: str, fix: str) -> None:
        errors.append({
            "sheet": sheet,
            "row": row,
            "col": col,
            "cell": cell_ref,
            "value": "(trống)" if val is None or str(val).strip() == "" else str(val),
            "message": msg,
            "how_to_fix": fix,
        })

    def add_warn(sheet: str, row: Any, col: str, cell_ref: str, val: Any, msg: str) -> None:
        warnings.append({
            "sheet": sheet,
            "row": row,
            "col": col,
            "cell": cell_ref,
            "value": "(trống)" if val is None else str(val),
            "message": msg,
        })

    if filename and not filename.lower().endswith(".xlsx"):
        add_err("Tệp tải lên", "-", "-", "-", filename, "Tệp không phải định dạng Excel .xlsx.", "Tải mẫu bảng lương (.xlsx) từ app, điền và lưu đúng định dạng .xlsx.")
        return {"ok": False, "blocking_errors": errors, "warnings": warnings, "needs_confirm": False}

    if not xlsx_bytes or len(xlsx_bytes) < 100:
        add_err("Tệp tải lên", "-", "-", "-", filename or "(rỗng)", "Tệp rỗng hoặc bị hỏng.", "Kiểm tra lại file .xlsx và tải lên lại.")
        return {"ok": False, "blocking_errors": errors, "warnings": warnings, "needs_confirm": False}

    try:
        wb = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=True)
    except (zipfile.BadZipFile, Exception) as exc:
        add_err("Tệp tải lên", "-", "-", "-", filename or ".xlsx", f"Không thể đọc file Excel (file hỏng hoặc sai định dạng .xlsx): {exc}", "Mở lại bằng Excel, lưu thành .xlsx chuẩn rồi nạp lại.")
        return {"ok": False, "blocking_errors": errors, "warnings": warnings, "needs_confirm": False}

    try:
        # 1. Kiểm tra đủ sheet bắt buộc
        missing_sheets = [s for s in (SHEET_INFO, SHEET_RATES) if s not in wb.sheetnames]
        if missing_sheets:
            for ms in missing_sheets:
                add_err(ms, "-", "-", "-", "(thiếu sheet)", f"Thiếu sheet bắt buộc '{ms}'.", "Dùng đúng file mẫu 'Tải mẫu bảng lương (.xlsx)' từ app và không đổi tên sheet.")
            return {"ok": False, "blocking_errors": errors, "warnings": warnings, "needs_confirm": False}

        # 2. Đọc & kiểm tra Thong_tin_chung
        ws_i = wb[SHEET_INFO]
        info_map: Dict[str, Tuple[int, Any]] = {}
        for r_idx in range(4, ws_i.max_row + 1):
            k = str(ws_i.cell(r_idx, 1).value or "").strip().lower()
            v = ws_i.cell(r_idx, 2).value
            if k:
                info_map[k] = (r_idx, v)

        def find_info(keywords: Tuple[str, ...]) -> Tuple[int, Any]:
            for k, pair in info_map.items():
                if all(kw in k for kw in keywords):
                    return pair
            return (0, None)

        r_prov, raw_prov = find_info(("tỉnh",))
        r_year, raw_year = find_info(("năm",))
        r_doc, raw_doc = find_info(("số hiệu",))
        r_short, raw_short = find_info(("rút gọn",))
        r_eff, raw_eff = find_info(("ngày",))
        r_note, raw_note = find_info(("ghi chú",))

        prov_name = str(raw_prov or "").strip()
        if not prov_name:
            add_err(SHEET_INFO, r_prov or 4, "B", f"B{r_prov or 4}", raw_prov, "Thiếu Tỉnh / Thành phố áp dụng.", "Điền 'Quảng Ngãi' vào ô B4 sheet Thong_tin_chung.")

        st_y, num_y = _parse_money(raw_year)
        year_int: Optional[int] = None
        if st_y != "ok" or num_y is None or abs(num_y - round(num_y)) > 1e-6 or not (2020 <= int(round(num_y)) <= 2100):
            add_err(SHEET_INFO, r_year or 5, "B", f"B{r_year or 5}", raw_year, "Năm áp dụng trống hoặc không hợp lệ (cần số nguyên 2020–2100).", "Nhập năm hợp lệ (VD: 2027) vào ô B5 sheet Thong_tin_chung.")
        else:
            year_int = int(round(num_y))

        doc_no = str(raw_doc or "").strip()
        if not doc_no:
            add_err(SHEET_INFO, r_doc or 6, "B", f"B{r_doc or 6}", raw_doc, "Thiếu số hiệu văn bản nguồn công bố bảng lương.", "Nhập số hiệu văn bản (VD: Công văn .../SXD-KTVL) vào ô B6 sheet Thong_tin_chung.")

        eff_date = str(raw_eff or "").strip()
        if not eff_date:
            add_err(SHEET_INFO, r_eff or 8, "B", f"B{r_eff or 8}", raw_eff, "Thiếu ngày ban hành / hiệu lực của văn bản nguồn.", "Nhập ngày hiệu lực (VD: 01/01/2027) vào ô B8 sheet Thong_tin_chung.")

        short_doc = str(raw_short or "").strip() or doc_no

        # 3. Kiểm tra cấu trúc cột sheet Bang_luong
        ws_r = wb[SHEET_RATES]
        hdr_row = 3
        hdr_texts = [str(ws_r.cell(hdr_row, c).value or "").strip().lower() for c in range(1, 9)]
        if "mã" not in hdr_texts[1] or "nhóm" not in hdr_texts[2]:
            add_err(SHEET_RATES, hdr_row, "B–C", "B3:C3", " / ".join(hdr_texts[1:3]), "Thiếu tiêu đề cột bắt buộc 'Mã nhóm' (cột B) hoặc 'Nhóm nhân công' (cột C).", "Giữ nguyên dòng tiêu đề dòng 3 của file mẫu.")
        for ck, letter, label in COLS_SPEC:
            c_idx = openpyxl.utils.column_index_from_string(letter)
            h_txt = str(ws_r.cell(hdr_row, c_idx).value or "").strip().lower()
            if f"[{ck}]" not in h_txt and f"cột {ck}" not in h_txt and f"cot {ck}" not in h_txt:
                add_err(SHEET_RATES, hdr_row, letter, f"{letter}{hdr_row}", ws_r.cell(hdr_row, c_idx).value, f"Thiếu tiêu đề {label} ở cột {letter}.", f"Giữ nguyên cột {letter} đúng theo file mẫu ({label}).")

        # 4. Kiểm tra từng dòng & từng ô giá trong Bang_luong
        base_pack = _get_base_pack()
        base_order = base_pack.get("labor_order") or []
        base_order_map: Dict[str, Dict[str, Any]] = {}
        required_codes: Dict[str, str] = {}
        for x in base_order:
            if isinstance(x, dict):
                cx = str(x.get("code") or "")
                nx = str(x.get("name") or cx)
                base_order_map[cx] = dict(x)
            else:
                cx, nx = str(x[0]), str(x[1])
                base_order_map[cx] = {"code": cx, "name": nx, "group_label": nx, "unit": "công", "used_in_calc": True}
            required_codes[cx] = nx
        seen_codes: Dict[str, int] = {}
        parsed_order: List[Dict[str, Any]] = []
        parsed_rates: Dict[str, Dict[str, Optional[int]]] = {"4": {}, "5": {}, "6": {}, "7": {}}

        for r_idx in range(4, ws_r.max_row + 1):
            raw_code = ws_r.cell(r_idx, 2).value
            raw_name = ws_r.cell(r_idx, 3).value
            raw_vals = [ws_r.cell(r_idx, c).value for c in (5, 6, 7, 8)]
            if raw_code is None and raw_name is None and all(v is None for v in raw_vals):
                continue
            code = str(raw_code or "").strip()
            name = str(raw_name or "").strip()
            if not code:
                add_err(SHEET_RATES, r_idx, "B", f"B{r_idx}", raw_code, f"Dòng {r_idx}: Mã nhóm nhân công bị trống.", "Điền đúng Mã nhóm theo file mẫu (hoặc xóa dòng trống thừa).")
                continue
            if not name:
                add_err(SHEET_RATES, r_idx, "C", f"C{r_idx}", raw_name, f"Dòng {r_idx}: Tên nhóm nhân công bị trống.", "Điền tên nhóm nhân công.")
            if code in seen_codes:
                add_err(SHEET_RATES, r_idx, "B", f"B{r_idx}", code, f"Trùng mã nhóm '{code}' (đã xuất hiện ở dòng {seen_codes[code]}).", "Xóa dòng trùng, mỗi mã nhóm chỉ xuất hiện 1 lần.")
                continue
            seen_codes[code] = r_idx
            if code not in required_codes:
                add_warn(SHEET_RATES, r_idx, "B", f"B{r_idx}", code, f"Mã nhóm mới '{code}' không có trong danh mục 14 nhóm chuẩn CV 4895 — vẫn giữ lại nhưng app chỉ tự ánh xạ các mã chuẩn.")
                parsed_order.append({"code": code, "group_label": name or code, "name": name or code, "unit": "công", "used_in_calc": False})
            else:
                meta_e = dict(base_order_map[code])
                if name:
                    meta_e["name"] = name
                parsed_order.append(meta_e)

            for ck, letter, col_lbl in COLS_SPEC:
                c_idx = openpyxl.utils.column_index_from_string(letter)
                raw_v = ws_r.cell(r_idx, c_idx).value
                st, num_v = _parse_money(raw_v)
                allow_blank = code == "MTTB-TT37" and ck in ("5", "7")
                if st == "blank":
                    if allow_blank:
                        parsed_rates[ck][code] = None
                    else:
                        add_err(SHEET_RATES, r_idx, letter, f"{letter}{r_idx}", raw_v, f"Thiếu đơn giá {col_lbl} cho nhóm '{code}'.", "Nhập đơn giá > 0 đ/công.")
                elif st == "bad" or num_v is None:
                    add_err(SHEET_RATES, r_idx, letter, f"{letter}{r_idx}", raw_v, f"Giá trị '{raw_v}' ở {col_lbl} không phải số hợp lệ.", "Nhập số tiền nguyên dương (đ/công), không nhập chữ.")
                elif num_v <= 0:
                    add_err(SHEET_RATES, r_idx, letter, f"{letter}{r_idx}", raw_v, f"Đơn giá {col_lbl} = {raw_v} không hợp lệ (phải > 0 đ/công).", "Nhập đơn giá dương > 0 đ/công.")
                else:
                    parsed_rates[ck][code] = int(round(num_v))

        # Thiếu nhóm bắt buộc
        missing_codes = [c for c in required_codes if c not in seen_codes]
        for mc in missing_codes:
            add_err(SHEET_RATES, "-", "B", "Bang_luong!B", mc, f"Thiếu nhóm nhân công bắt buộc '{mc}' ({required_codes[mc]}).", "Bổ sung lại đủ 14 nhóm nhân công theo file mẫu.")

        # 5. Kiểm tra sheet Dia_ban_he_so (nếu có)
        base_wards = base_pack.get("wards") or {}
        known_wards: Dict[str, str] = {}
        for ck in ("4", "5", "6", "7"):
            for wn in (base_wards.get(f"col{ck}") or []):
                known_wards[wn] = ck

        new_wards_map: Dict[str, List[str]] = {"col4": [], "col5": [], "col6": [], "col7": []}
        new_special_coeffs: Dict[str, Dict[str, Any]] = {}
        seen_wards: Dict[str, int] = {}

        if SHEET_WARDS in wb.sheetnames:
            ws_w = wb[SHEET_WARDS]
            for r_idx in range(4, ws_w.max_row + 1):
                w_name_raw = ws_w.cell(r_idx, 2).value
                w_col_raw = ws_w.cell(r_idx, 3).value
                w_cf_raw = ws_w.cell(r_idx, 5).value
                w_note = str(ws_w.cell(r_idx, 6).value or "").strip()
                if w_name_raw is None and w_col_raw is None and w_cf_raw is None:
                    continue
                w_name = str(w_name_raw or "").strip()
                if not w_name:
                    add_err(SHEET_WARDS, r_idx, "B", f"B{r_idx}", w_name_raw, f"Dòng {r_idx}: Tên xã/phường bị trống.", "Điền tên xã/phường hoặc xóa dòng thừa.")
                    continue
                if w_name in seen_wards:
                    add_err(SHEET_WARDS, r_idx, "B", f"B{r_idx}", w_name, f"Trùng địa bàn '{w_name}' (đã có ở dòng {seen_wards[w_name]}).", "Xóa dòng địa bàn bị trùng.")
                    continue
                seen_wards[w_name] = r_idx
                st_c, num_c = _parse_money(w_col_raw)
                if st_c != "ok" or num_c is None or int(round(num_c)) not in (4, 5, 6, 7):
                    add_err(SHEET_WARDS, r_idx, "C", f"C{r_idx}", w_col_raw, f"Cột giá '{w_col_raw}' không hợp lệ (chỉ nhận 4, 5, 6 hoặc 7).", "Nhập số 4, 5, 6 hoặc 7.")
                    continue
                ck_str = str(int(round(num_c)))
                new_wards_map[f"col{ck_str}"].append(w_name)
                if w_name not in known_wards:
                    add_warn(SHEET_WARDS, r_idx, "B", f"B{r_idx}", w_name, f"Địa bàn mới '{w_name}' (cột [{ck_str}]) chưa có trong danh mục 96 xã/phường gốc — cần xác nhận trước khi áp dụng.")
                st_cf, num_cf = _parse_money(w_cf_raw)
                if st_cf == "blank":
                    coeff = 1.0
                elif st_cf != "ok" or num_cf is None or num_cf <= 0 or num_cf > 5:
                    add_err(SHEET_WARDS, r_idx, "E", f"E{r_idx}", w_cf_raw, f"Hệ số đặc thù '{w_cf_raw}' không hợp lệ (phải > 0 và ≤ 5).", "Nhập hệ số hợp lệ (mặc định 1,00; Tây Trà 1,10; Lý Sơn 1,17).")
                    continue
                else:
                    coeff = round(num_cf, 4)
                if abs(coeff - 1.0) > 1e-6:
                    new_special_coeffs[w_name] = {
                        "coeff": coeff,
                        "column": ck_str,
                        "note": w_note or f"Hệ số đặc thù {w_name}: cột [{ck_str}] × {str(coeff).replace('.', ',')}",
                    }
        else:
            new_wards_map = copy.deepcopy(base_wards)
            new_special_coeffs = copy.deepcopy(base_pack.get("special_coeffs") or {})

        if errors:
            return {
                "ok": False,
                "blocking_errors": errors,
                "warnings": warnings,
                "needs_confirm": False,
                "detail": f"Từ chối nạp bảng lương Excel: phát hiện {len(errors)} lỗi cần sửa. Đã giữ nguyên bảng đang dùng.",
            }

        # 6. Dựng pack chuẩn tương thích hoàn toàn với engine/wages_loader.py & qn_2026_cv4895.json
        pack_id = f"quang_ngai_{year_int}_excel"
        base_cols = base_pack.get("columns") or {}
        columns_out = {}
        for ck in ("4", "5", "6", "7"):
            col_key = f"col{ck}"
            bc = base_cols.get(col_key) or base_cols.get(ck) or {}
            columns_out[col_key] = {
                "zone_code": bc.get("zone_code") or f"QN_{col_key.upper()}",
                "col_number": ck,
                "column_label": bc.get("column_label") or f"Cột [{ck}]",
                "region": bc.get("region") or ("III" if ck in ("4", "5") else "IV"),
                "subzone": bc.get("subzone") or ("east" if ck in ("4", "6") else "west"),
                "doc_no": doc_no,
                "effective_date": eff_date,
                "rates": parsed_rates[ck],
            }

        pack = {
            "meta": {
                "id": pack_id,
                "province_id": "quang_ngai",
                "year": year_int,
                "doc_no": doc_no,
                "short_doc": short_doc,
                "effective_date": eff_date,
                "source_type": "excel_import",
                "source_note": str(raw_note or "").strip(),
                "status": "active",
            },
            "labor_order": parsed_order,
            "coeff_applicable_codes": copy.deepcopy(base_pack.get("coeff_applicable_codes") or []),
            "special_coeffs": new_special_coeffs,
            "wards": new_wards_map,
            "columns": columns_out,
        }

        v_ok, v_errs, norm_pack = validate_custom_wage_pack(pack)
        if not v_ok or norm_pack is None:
            v_err = "; ".join(v_errs) if v_errs else "Lỗi kiểm tra cấu trúc bảng lương"
            add_err("Cấu trúc gói", "-", "-", "-", pack_id, f"Lỗi kiểm tra nội bộ bảng lương: {v_err}", "Kiểm tra lại các ô vàng trong file Excel mẫu.")
            return {
                "ok": False,
                "blocking_errors": errors,
                "warnings": warnings,
                "needs_confirm": False,
                "detail": v_err,
            }
        pack = norm_pack

        n1_c4 = parsed_rates["4"].get("NCXD-N01-TT37")
        n1_c6 = parsed_rates["6"].get("NCXD-N01-TT37")
        ward_total = sum(len(v) for v in new_wards_map.values())
        return {
            "ok": True,
            "blocking_errors": [],
            "warnings": warnings,
            "needs_confirm": len(warnings) > 0,
            "pack": pack,
            "summary": {
                "id": pack_id,
                "province_name": prov_name,
                "year": year_int,
                "doc_no": doc_no,
                "short_doc": short_doc,
                "effective_date": eff_date,
                "group_count": len(parsed_order),
                "ward_count": ward_total,
                "n1_col4": n1_c4,
                "n1_col6": n1_c6,
                "warning_count": len(warnings),
            },
        }
    finally:
        wb.close()
