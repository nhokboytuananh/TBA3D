"""
SubstationCAD 3D — Official EVN Load Registration & 24h Load Profile Word Exporter (.docx)
Generates a publication-grade 4-page Vietnamese Word document strictly matching EVN / EVNCPC forms:
  - Page 1: Mẫu M-04 — PHIẾU XÁC ĐỊNH MỤC ĐÍCH SỬ DỤNG ĐIỆN VÀ ÁP GIÁ BÁN ĐIỆN
            (7 columns: Mục đích | Tên thiết bị | Công suất | Số lượng | Số giờ/ngày | Tổng CS | Điện năng;
             grouped into I. SINH HOẠT, II. SẢN XUẤT, III. KINH DOANH, IV. KHÁC)
  - Page 2: BẢNG KÊ CÔNG SUẤT THIẾT BỊ SỬ DỤNG ĐIỆN
            (10 columns: 1..10 with merged "Thời gian sử dụng ngày: Từ...đến... | Tổng", 8=3x4x5, 9=8x7)
  - Page 3: BẢN ĐĂNG KÝ BIỂU ĐỒ PHỤ TẢI ĐIỂN HÌNH MỘT NGÀY ĐÊM — SẢN XUẤT CHÍNH THỨC (80–90% Pđm)
            (embedded crisp step load chart + 2-column summary: Ptb/Pmax/Pmin/Peak hours & Shifts + signature)
  - Page 4: BẢN ĐĂNG KÝ BIỂU ĐỒ PHỤ TẢI ĐIỂN HÌNH MỘT NGÀY ĐÊM — CHẠY THỬ MÁY / SẢN XUẤT THỬ (50–60% Pđm)

Strict OOXML schema ordering (passes `officecli validate` with 0 errors and `officecli view issues` with 0 issues).
"""

from __future__ import annotations

import io
from typing import Any, Dict, List, Optional, Tuple

from docx import Document
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor


def _fmt_vn(val: float, decimals: int = 2) -> str:
    n = round(float(val or 0.0), decimals)
    if abs(n) < 1e-9:
        return "0"
    if decimals == 0 or abs(n - round(n)) < 1e-6:
        return f"{int(round(n)):,}".replace(",", ".")
    s = f"{n:,.{decimals}f}".rstrip("0").rstrip(".")
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def _insert_before_tags(parent, element, following_local_names: Tuple[str, ...]) -> None:
    following = {qn(f"w:{name}") for name in following_local_names}
    for idx, child in enumerate(list(parent)):
        if child.tag in following:
            parent.insert(idx, element)
            return
    parent.append(element)


def _style_table(table, *, borders: bool = True, top: int = 45, bottom: int = 45, left: int = 75, right: int = 75) -> None:
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    tblPr = table._tbl.tblPr
    if borders:
        bdr = parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'  <w:top w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            f'  <w:left w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            f'  <w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            f'  <w:right w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            f'  <w:insideH w:val="single" w:sz="4" w:space="0" w:color="333333"/>'
            f'  <w:insideV w:val="single" w:sz="4" w:space="0" w:color="333333"/>'
            f"</w:tblBorders>"
        )
    else:
        bdr = parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'  <w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
            f'  <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
            f'  <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
            f'  <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
            f'  <w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
            f'  <w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
            f"</w:tblBorders>"
        )
    _insert_before_tags(tblPr, bdr, ("shd", "tblLayout", "tblCellMar", "tblLook", "tblCaption", "tblDescription"))
    mar = parse_xml(
        f'<w:tblCellMar {nsdecls("w")}>'
        f'  <w:top w:w="{top}" w:type="dxa"/>'
        f'  <w:left w:w="{left}" w:type="dxa"/>'
        f'  <w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'  <w:right w:w="{right}" w:type="dxa"/>'
        f"</w:tblCellMar>"
    )
    _insert_before_tags(tblPr, mar, ("tblLook", "tblCaption", "tblDescription"))


def _shade_cell(cell, fill_hex: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>')
    _insert_before_tags(tcPr, shd, ("noWrap", "tcMar", "textDirection", "tcFitText", "vAlign", "hideMark"))


def _row_cant_split(row) -> None:
    row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))


def _row_header(row) -> None:
    row._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))


def _add_run(p, text: str, *, size: float = 11.5, bold: bool = False, italic: bool = False, underline: bool = False, highlight_yellow: bool = False):
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(size)
    r.bold = bold
    r.italic = italic
    r.underline = underline
    r.font.color.rgb = RGBColor(0x00, 0x00, 0x00)
    if highlight_yellow:
        r.font.highlight_color = WD_COLOR_INDEX.YELLOW
    return r


def _set_cell(cell, text: str, *, size: float = 10.5, bold: bool = False, italic: bool = False, align=WD_ALIGN_PARAGRAPH.LEFT, fill: Optional[str] = None, width_cm: Optional[float] = None, highlight_yellow: bool = False):
    if width_cm is not None:
        cell.width = Cm(width_cm)
    if fill:
        _shade_cell(cell, fill)
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.line_spacing = 1.08
    if text:
        _add_run(p, text, size=size, bold=bold, italic=italic, highlight_yellow=highlight_yellow)
    return p


def _detect_shifts(hourly_kw: List[float]) -> List[Tuple[int, int]]:
    """Detect active contiguous operating blocks from 24h curve for '2. Chế độ sử dụng điện theo thời gian'."""
    segs: List[Tuple[int, int]] = []
    i = 0
    while i < 24:
        if (hourly_kw[i] or 0) > 0:
            s = i
            while i < 24 and (hourly_kw[i] or 0) > 0:
                i += 1
            segs.append((s, i))
        else:
            i += 1
    return segs


def _add_republic_header(doc: Document, *, left_org: Optional[Tuple[str, str]] = None, top_right_code: Optional[str] = None, page_break: bool = False) -> None:
    if top_right_code:
        p_code = doc.add_paragraph()
        p_code.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p_code.paragraph_format.space_before = Pt(0)
        p_code.paragraph_format.space_after = Pt(2)
        if page_break:
            p_code.paragraph_format.page_break_before = True
        _add_run(p_code, top_right_code, size=11, bold=False)
        page_break = False

    if left_org:
        tbl = doc.add_table(rows=1, cols=2)
        _style_table(tbl, borders=False, top=15, bottom=15, left=30, right=30)
        if page_break:
            tbl.rows[0].cells[0].paragraphs[0].paragraph_format.page_break_before = True
        c0, c1 = tbl.rows[0].cells[0], tbl.rows[0].cells[1]
        c0.width = Cm(8.2)
        c1.width = Cm(9.8)
        p0 = c0.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p0.paragraph_format.space_before = Pt(0)
        p0.paragraph_format.space_after = Pt(1)
        _add_run(p0, left_org[0].upper() + "\n", size=11, bold=False)
        _add_run(p0, left_org[1], size=11, bold=True, underline=True, highlight_yellow=("..." in left_org[1]))

        p1 = c1.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p1.paragraph_format.space_before = Pt(0)
        p1.paragraph_format.space_after = Pt(1)
        _add_run(p1, "CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM\n", size=11, bold=True)
        _add_run(p1, "Độc lập - Tự do - Hạnh phúc", size=11.5, bold=True, underline=True)
    else:
        p1 = doc.add_paragraph()
        p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p1.paragraph_format.space_before = Pt(0)
        p1.paragraph_format.space_after = Pt(4)
        if page_break:
            p1.paragraph_format.page_break_before = True
        _add_run(p1, "CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM\n", size=12, bold=True)
        _add_run(p1, "Độc lập - Tự do - Hạnh phúc", size=12, bold=True, underline=True)


def _add_signature_block(doc: Document, location_short: str, year: str) -> None:
    tbl = doc.add_table(rows=1, cols=2)
    _style_table(tbl, borders=False, top=40, bottom=20, left=30, right=30)
    c0, c1 = tbl.rows[0].cells[0], tbl.rows[0].cells[1]
    c0.width = Cm(9.0)
    c1.width = Cm(9.0)
    _set_cell(c0, "", size=11)
    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p1.paragraph_format.space_before = Pt(4)
    p1.paragraph_format.space_after = Pt(2)
    _add_run(p1, f"{location_short}, ngày ...... tháng ...... năm {year}\n", size=11, italic=True, highlight_yellow=True)
    _add_run(p1, "BÊN MUA ĐIỆN\n", size=11.5, bold=True)
    _add_run(p1, "(Ký, ghi rõ họ tên và đóng dấu)", size=10, italic=True)


def _add_load_curve_registration_page(
    doc: Document,
    *,
    stage_subtitle: str,
    customer: str,
    location: str,
    design_year: str,
    hourly_kw: List[float],
    stats: Dict[str, Any],
    chart_png: Optional[bytes],
    pct_label: str,
) -> None:
    """Build Page 3 / Page 4: BẢN ĐĂNG KÝ BIỂU ĐỒ PHỤ TẢI ĐIỂN HÌNH MỘT NGÀY ĐÊM."""
    p_t = doc.add_paragraph()
    p_t.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_t.paragraph_format.page_break_before = True
    p_t.paragraph_format.space_before = Pt(0)
    p_t.paragraph_format.space_after = Pt(2)
    _add_run(p_t, "BẢN ĐĂNG KÝ BIỂU ĐỒ PHỤ TẢI ĐIỂN HÌNH MỘT NGÀY ĐÊM", size=13, bold=True)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(4)
    _add_run(p_sub, f"({stage_subtitle} — Hệ số vận hành {pct_label})", size=11, bold=True, italic=True)

    for lbl, val, hl in [
        ("Tên khách hàng mua điện: ", customer, False),
        ("Địa chỉ mua điện: ", location, False),
        ("(Thời gian từ ngày ...... tháng ...... năm ", f"{design_year} đến ngày ...... tháng ...... năm {design_year})", True),
    ]:
        pi = doc.add_paragraph()
        pi.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pi.paragraph_format.space_before = Pt(1)
        pi.paragraph_format.space_after = Pt(1)
        if lbl.startswith("("):
            _add_run(pi, lbl + val, size=10.5, italic=True, highlight_yellow=hl)
        else:
            _add_run(pi, lbl, size=11, bold=False)
            _add_run(pi, val, size=11, bold=True)

    # Embedded crisp step load curve chart PNG (300 DPI rendered from EVN SVG)
    if chart_png:
        p_img = doc.add_paragraph()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.paragraph_format.space_before = Pt(4)
        p_img.paragraph_format.space_after = Pt(4)
        run_img = p_img.add_run()
        run_img.add_picture(io.BytesIO(chart_png), width=Cm(17.4))
    else:
        # Clean fallback 24-hour tabular grid if called without PNG bytes
        tbl_h = doc.add_table(rows=2, cols=13)
        _style_table(tbl_h, borders=True, top=25, bottom=25, left=30, right=30)
        _set_cell(tbl_h.rows[0].cells[0], "Giờ", size=9, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="E2E8F0")
        _set_cell(tbl_h.rows[1].cells[0], "P (kW)", size=9, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="F8FAFC")
        for idx_h in range(12):
            _set_cell(tbl_h.rows[0].cells[idx_h + 1], f"{idx_h*2}-{idx_h*2+2}h", size=8.5, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="E2E8F0")
            val_pair = max(hourly_kw[idx_h * 2], hourly_kw[idx_h * 2 + 1])
            _set_cell(tbl_h.rows[1].cells[idx_h + 1], _fmt_vn(val_pair, 1), size=8.5, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Exact 2-column summary table matching user's Word template
    shifts = _detect_shifts(hourly_kw)
    is_office_only = len(shifts) > 0 and all(a >= 6 and b <= 18 for (a, b) in shifts)
    shift_count = len(shifts)

    def _shift_str(i_sh: int) -> str:
        if i_sh < len(shifts):
            a, b = shifts[i_sh]
            return f"Từ {a:02d}h00 đến {b:02d}h00"
        return "Từ ............ đến ............"

    tbl_sum = doc.add_table(rows=2, cols=2)
    _style_table(tbl_sum, borders=False, top=25, bottom=25, left=40, right=40)
    c_h0, c_h1 = tbl_sum.rows[0].cells[0], tbl_sum.rows[0].cells[1]
    c_h0.width = Cm(10.0)
    c_h1.width = Cm(8.0)
    _set_cell(c_h0, "1. Công suất và sản lượng điện sử dụng:", size=11, bold=True)
    _set_cell(c_h1, "2. Chế độ sử dụng điện theo thời gian:", size=11, bold=True)

    c_b0, c_b1 = tbl_sum.rows[1].cells[0], tbl_sum.rows[1].cells[1]
    c_b0.width = Cm(10.0)
    c_b1.width = Cm(8.0)

    p_left = c_b0.paragraphs[0]
    p_left.paragraph_format.space_before = Pt(1)
    p_left.paragraph_format.space_after = Pt(1)
    p_left.paragraph_format.line_spacing = 1.18
    left_lines = [
        (f"- Công suất sử dụng trung bình ngày (Ptb): ", f"{_fmt_vn(stats.get('p_avg_kw', 0))} kW\n"),
        (f"- Công suất sử dụng lớn nhất trong ngày (Pmax): ", f"{_fmt_vn(stats.get('p_max_kw', 0))} kW\n"),
        (f"- Công suất sử dụng nhỏ nhất trong ngày (Pmin): ", f"{_fmt_vn(stats.get('p_min_kw', 0))} kW\n"),
        ("- Công suất sử dụng lớn nhất trong giờ cao điểm:\n", ""),
        ("   + Từ 09h30 đến 11h30: ", f"{_fmt_vn(stats.get('p_peak_morning_kw', 0))} kW\n"),
        ("   + Từ 17h00 đến 20h00: ", f"{_fmt_vn(stats.get('p_peak_evening_kw', 0))} kW\n"),
        ("- Sản lượng điện dự kiến: ", f"{_fmt_vn(stats.get('e_day_kwh', 0))} kWh/ngày ({_fmt_vn(stats.get('e_month_kwh', 0), 0)} kWh/tháng)"),
    ]
    for lbl, v in left_lines:
        _add_run(p_left, lbl, size=10.5)
        if v:
            _add_run(p_left, v, size=10.5, bold=True)

    p_right = c_b1.paragraphs[0]
    p_right.paragraph_format.space_before = Pt(1)
    p_right.paragraph_format.space_after = Pt(1)
    p_right.paragraph_format.line_spacing = 1.18
    right_lines = [
        ("- Giờ hành chính: ", "Có\n" if is_office_only else "Không (theo ca)\n"),
        ("- Theo ca: ", f"{max(1, shift_count)} khung/ca\n"),
        ("   + Ca 1: ", _shift_str(0) + "\n"),
        ("   + Ca 2: ", _shift_str(1) + "\n"),
        ("   + Ca 3: ", _shift_str(2)),
    ]
    for lbl, v in right_lines:
        _add_run(p_right, lbl, size=10.5)
        _add_run(p_right, v, size=10.5, bold=True, highlight_yellow=("..." in v))

    _add_signature_block(doc, "............", design_year)


def build_load_profile_docx_bytes(
    result: Dict[str, Any],
    chart_main_png: Optional[bytes] = None,
    chart_trial_png: Optional[bytes] = None,
) -> bytes:
    """Generate the complete 4-page EVN Load Registration & 24h Load Profile Word (.docx) document."""
    doc = Document()

    inp = result["inputs"]
    elec = result["electrical"]
    load_s = result["load_summary"]
    lp = result.get("load_profile") or {}
    lp_cfg = lp.get("cfg") or {}
    rows = lp.get("rows") or []
    sm = lp.get("stats_main") or {}
    st = lp.get("stats_trial") or {}

    customer = (inp.get("substation_name") or inp.get("project_name") or "Khách hàng mua điện").strip()
    location = (inp.get("location") or "Khu vực dự án").strip()
    consultant = (inp.get("consultant") or "CÔNG TY ĐIỆN LỰC").strip()
    design_year = str(inp.get("design_year") or "2026").strip()
    u_hv = elec.get("voltage_hv_kv", 22.0)
    sum_pld = float(load_s.get("sum_pld_kw", 0) or 0)

    # A4 Portrait setup (1.6cm top/bottom, 1.8cm left, 1.2cm right -> 18.0cm printable width)
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.4)
    sec.bottom_margin = Cm(1.4)
    sec.left_margin = Cm(1.7)
    sec.right_margin = Cm(1.3)

    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(11.5)
    rFonts = normal._element.get_or_add_rPr().get_or_add_rFonts()
    rFonts.set(qn("w:ascii"), "Times New Roman")
    rFonts.set(qn("w:hAnsi"), "Times New Roman")
    rFonts.set(qn("w:cs"), "Times New Roman")

    # =========================================================================
    # PAGE 1: Mẫu M-04 — PHIẾU XÁC ĐỊNH MỤC ĐÍCH SỬ DỤNG ĐIỆN VÀ ÁP GIÁ BÁN ĐIỆN
    # =========================================================================
    _add_republic_header(
        doc,
        left_org=(consultant, "ĐIỆN LỰC ...................."),
        top_right_code="Mẫu M-04",
        page_break=False,
    )

    p_m04 = doc.add_paragraph()
    p_m04.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_m04.paragraph_format.space_before = Pt(6)
    p_m04.paragraph_format.space_after = Pt(2)
    _add_run(p_m04, "PHIẾU XÁC ĐỊNH MỤC ĐÍCH SỬ DỤNG ĐIỆN\nVÀ ÁP GIÁ BÁN ĐIỆN", size=13, bold=True)

    p_hd = doc.add_paragraph()
    p_hd.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_hd.paragraph_format.space_before = Pt(0)
    p_hd.paragraph_format.space_after = Pt(6)
    _add_run(p_hd, "(Phụ lục của hợp đồng số: ..................... ngày: ....../....../......)", size=10.5, italic=True, highlight_yellow=True)

    for lbl, val, hl in [
        ("- Tên khách hàng: ", customer.upper(), False),
        ("- Địa chỉ: ", location, False),
        ("- Lộ trình: ", "........................................................................", True),
    ]:
        p = doc.add_paragraph()
        p.paragraph_format.first_line_indent = Cm(0.5)
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(2)
        _add_run(p, lbl, size=11)
        _add_run(p, val, size=11, bold=(lbl.startswith("- Tên")), highlight_yellow=hl)

    p_sec1 = doc.add_paragraph()
    p_sec1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sec1.paragraph_format.space_before = Pt(4)
    p_sec1.paragraph_format.space_after = Pt(4)
    _add_run(p_sec1, "CÁC MỤC ĐÍCH SỬ DỤNG ĐIỆN", size=11.5, bold=True)

    # Group equipment by M-04 purpose: SH, SX, KD, KHAC
    groups = [
        ("SH", "I. SINH HOẠT"),
        ("SX", "II. SẢN XUẤT"),
        ("KD", "III. KINH DOANH"),
        ("KHAC", "IV. KHÁC"),
    ]
    by_grp: Dict[str, List[Dict[str, Any]]] = {k: [] for k, _ in groups}
    for r in rows:
        gk = r.get("purpose", "SX")
        if gk not in by_grp:
            gk = "KHAC"
        by_grp[gk].append(r)

    m04_widths = [2.9, 5.5, 1.8, 1.5, 2.0, 2.1, 2.2]  # sum = 18.0 cm
    m04_hdrs = [
        "Mục đích sử dụng\n(SH, SX, KD, khác...)",
        "Tên thiết bị",
        "Công suất\n(kW)",
        "Số lượng",
        "Số giờ sử dụng/ngày\n(giờ)",
        "Tổng C.suất\n(kW)",
        "Điện năng\n(kWh/ngày)",
    ]

    t_m04 = doc.add_table(rows=1, cols=7)
    _style_table(t_m04, borders=True, top=40, bottom=40, left=55, right=55)
    _row_header(t_m04.rows[0])
    _row_cant_split(t_m04.rows[0])
    for ci, htxt in enumerate(m04_hdrs):
        _set_cell(t_m04.rows[0].cells[ci], htxt, size=10, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="EDF2F7", width_cm=m04_widths[ci])

    m04_tot_p = 0.0
    m04_tot_e = 0.0
    grp_energy: Dict[str, float] = {}

    for gkey, gtitle in groups:
        # Group header row
        gr = t_m04.add_row()
        _row_cant_split(gr)
        _set_cell(gr.cells[0], gtitle, size=10.5, bold=True, fill="F8FAFC", width_cm=m04_widths[0])
        for ci in range(1, 7):
            _set_cell(gr.cells[ci], "", size=10, fill="F8FAFC", width_cm=m04_widths[ci])

        items = by_grp[gkey]
        g_e = 0.0
        for idx_i, item in enumerate(items, 1):
            rr = t_m04.add_row()
            _row_cant_split(rr)
            p_tot_item = float(item["p_ld_kw"])
            hrs = int(item.get("hours_count_main", 0) or 0)
            e_item = round(p_tot_item * hrs, 2)
            m04_tot_p += p_tot_item
            m04_tot_e += e_item
            g_e += e_item
            lbl_col0 = item["name"] if gkey == "SH" else str(idx_i)
            _set_cell(rr.cells[0], lbl_col0, size=10, align=WD_ALIGN_PARAGRAPH.LEFT if gkey == "SH" else WD_ALIGN_PARAGRAPH.CENTER, width_cm=m04_widths[0])
            _set_cell(rr.cells[1], item["name"], size=10, align=WD_ALIGN_PARAGRAPH.LEFT, width_cm=m04_widths[1])
            _set_cell(rr.cells[2], _fmt_vn(item["p_dm_kw"], 2), size=10, align=WD_ALIGN_PARAGRAPH.CENTER, width_cm=m04_widths[2])
            _set_cell(rr.cells[3], _fmt_vn(item["qty"], 0), size=10, align=WD_ALIGN_PARAGRAPH.CENTER, width_cm=m04_widths[3])
            _set_cell(rr.cells[4], str(hrs), size=10, align=WD_ALIGN_PARAGRAPH.CENTER, width_cm=m04_widths[4])
            _set_cell(rr.cells[5], _fmt_vn(p_tot_item, 2), size=10, align=WD_ALIGN_PARAGRAPH.RIGHT, width_cm=m04_widths[5])
            _set_cell(rr.cells[6], _fmt_vn(e_item, 1), size=10, align=WD_ALIGN_PARAGRAPH.RIGHT, width_cm=m04_widths[6])

        # Add 1-2 blank editable rows per section just like official M-04
        blank_cnt = 1 if items else 2
        for _ in range(blank_cnt):
            br = t_m04.add_row()
            _row_cant_split(br)
            for ci in range(7):
                _set_cell(br.cells[ci], "", size=9.5, width_cm=m04_widths[ci])
        grp_energy[gkey] = g_e

    # Total row on M-04
    tr_tot = t_m04.add_row()
    _row_cant_split(tr_tot)
    _set_cell(tr_tot.cells[0], "TỔNG CỘNG", size=10.5, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="E2E8F0", width_cm=m04_widths[0])
    pct_summary = " | ".join(
        f"{k}: {(grp_energy[k] / m04_tot_e * 100.0):.1f}%"
        for k in ("SH", "SX", "KD", "KHAC")
        if m04_tot_e > 0 and grp_energy.get(k, 0) > 0
    )
    _set_cell(tr_tot.cells[1], f"Tỷ lệ áp giá: {pct_summary}" if pct_summary else "", size=9.5, bold=True, fill="E2E8F0", width_cm=m04_widths[1])
    for ci in (2, 3, 4):
        _set_cell(tr_tot.cells[ci], "", size=10, fill="E2E8F0", width_cm=m04_widths[ci])
    _set_cell(tr_tot.cells[5], _fmt_vn(m04_tot_p, 2), size=10.5, bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, fill="E2E8F0", width_cm=m04_widths[5])
    _set_cell(tr_tot.cells[6], _fmt_vn(m04_tot_e, 1), size=10.5, bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, fill="E2E8F0", width_cm=m04_widths[6])

    # =========================================================================
    # PAGE 2: BẢNG KÊ CÔNG SUẤT THIẾT BỊ SỬ DỤNG ĐIỆN (Exact 10-column EVN table)
    # =========================================================================
    _add_republic_header(doc, left_org=None, top_right_code=None, page_break=True)

    p_bk = doc.add_paragraph()
    p_bk.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_bk.paragraph_format.space_before = Pt(6)
    p_bk.paragraph_format.space_after = Pt(6)
    _add_run(p_bk, "BẢNG KÊ CÔNG SUẤT THIẾT BỊ SỬ DỤNG ĐIỆN", size=13, bold=True)

    bk_info = [
        f"Tên khách hàng mua điện: {customer}",
        f"Địa chỉ mua điện: {location}",
        f"Tổng công suất lắp đặt: {_fmt_vn(sum_pld, 2)} kW;\t\tCấp điện áp: {_fmt_vn(u_hv, 0)} kV",
        f"Công suất sử dụng cao nhất: {_fmt_vn(sm.get('p_max_kw', load_s.get('p_max_kw', 0)), 2)} kW;\t\tCông suất sử dụng trung bình: {_fmt_vn(sm.get('p_avg_kw', 0), 2)} kW",
    ]
    for line in bk_info:
        pi = doc.add_paragraph()
        pi.paragraph_format.first_line_indent = Cm(0.5)
        pi.paragraph_format.space_before = Pt(1.5)
        pi.paragraph_format.space_after = Pt(2)
        _add_run(pi, line, size=11)

    bk_widths = [0.9, 4.1, 1.5, 1.1, 1.4, 2.3, 1.2, 1.8, 2.0, 1.7]  # sum = 18.0 cm
    t_bk = doc.add_table(rows=3, cols=10)
    _style_table(t_bk, borders=True, top=35, bottom=35, left=40, right=40)
    for r_idx in range(3):
        _row_header(t_bk.rows[r_idx])
        _row_cant_split(t_bk.rows[r_idx])

    # Merge header cells: cols 0..4 and 7..9 vertically across rows 0-1; cols 5-6 horizontally on row 0
    for ci in (0, 1, 2, 3, 4, 7, 8, 9):
        t_bk.cell(0, ci).merge(t_bk.cell(1, ci))
    t_bk.cell(0, 5).merge(t_bk.cell(0, 6))

    hdr_top = {
        0: "TT",
        1: "Tên thiết bị",
        2: "Công suất\n(kW)",
        3: "Số\nlượng",
        4: "Hệ số\nđồng thời",
        5: "Thời gian sử dụng ngày",
        7: "Tổng công suất sử dụng (kW)",
        8: "Điện năng sử dụng (kWh/ngày)",
        9: "Ghi chú",
    }
    for ci, txt in hdr_top.items():
        _set_cell(t_bk.cell(0, ci), txt, size=9.5, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="EDF2F7", width_cm=bk_widths[ci])
    _set_cell(t_bk.cell(1, 5), "Từ ... đến ... giờ", size=9, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="EDF2F7", width_cm=bk_widths[5])
    _set_cell(t_bk.cell(1, 6), "Tổng", size=9, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="EDF2F7", width_cm=bk_widths[6])

    col_nums = ["1", "2", "3", "4", "5", "6", "7", "8=3x4x5", "9=8x7", "10"]
    for ci, txt in enumerate(col_nums):
        _set_cell(t_bk.cell(2, ci), txt, size=9, bold=True, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="F8FAFC", width_cm=bk_widths[ci])

    tot_qty = 0.0
    tot_p_use = 0.0
    tot_e_use = 0.0
    for idx_i, item in enumerate(rows, 1):
        rr = t_bk.add_row()
        _row_cant_split(rr)
        k_eff = float(item.get("k_main", 0.85))
        p_use = float(item.get("p_eff_main_kw", 0))
        hrs = int(item.get("hours_count_main", 0) or 0)
        e_use = round(p_use * hrs, 2)
        tot_qty += float(item["qty"])
        tot_p_use += p_use
        tot_e_use += e_use

        vals = [
            (str(idx_i), WD_ALIGN_PARAGRAPH.CENTER),
            (item["name"], WD_ALIGN_PARAGRAPH.LEFT),
            (_fmt_vn(item["p_dm_kw"], 2), WD_ALIGN_PARAGRAPH.RIGHT),
            (_fmt_vn(item["qty"], 0), WD_ALIGN_PARAGRAPH.CENTER),
            (_fmt_vn(k_eff, 2), WD_ALIGN_PARAGRAPH.CENTER),
            (item.get("hours_main", ""), WD_ALIGN_PARAGRAPH.CENTER),
            (str(hrs), WD_ALIGN_PARAGRAPH.CENTER),
            (_fmt_vn(p_use, 2), WD_ALIGN_PARAGRAPH.RIGHT),
            (_fmt_vn(e_use, 2), WD_ALIGN_PARAGRAPH.RIGHT),
            (item.get("purpose", "SX"), WD_ALIGN_PARAGRAPH.CENTER),
        ]
        for ci, (txt, al) in enumerate(vals):
            _set_cell(rr.cells[ci], txt, size=9.5, align=al, width_cm=bk_widths[ci])

    # Add 1 blank row + TỔNG CỘNG row
    br = t_bk.add_row()
    _row_cant_split(br)
    for ci in range(10):
        _set_cell(br.cells[ci], "", size=9.5, width_cm=bk_widths[ci])

    tr_bktot = t_bk.add_row()
    _row_cant_split(tr_bktot)
    _set_cell(tr_bktot.cells[0], "", size=10, fill="E2E8F0", width_cm=bk_widths[0])
    _set_cell(tr_bktot.cells[1], "TỔNG CỘNG:", size=10, bold=True, align=WD_ALIGN_PARAGRAPH.LEFT, fill="E2E8F0", width_cm=bk_widths[1])
    _set_cell(tr_bktot.cells[2], _fmt_vn(sum_pld, 2), size=10, bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, fill="E2E8F0", width_cm=bk_widths[2])
    _set_cell(tr_bktot.cells[3], _fmt_vn(tot_qty, 0), size=10, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, fill="E2E8F0", width_cm=bk_widths[3])
    for ci in (4, 5, 6):
        _set_cell(tr_bktot.cells[ci], "", size=10, fill="E2E8F0", width_cm=bk_widths[ci])
    _set_cell(tr_bktot.cells[7], _fmt_vn(tot_p_use, 2), size=10, bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, fill="E2E8F0", width_cm=bk_widths[7])
    _set_cell(tr_bktot.cells[8], _fmt_vn(tot_e_use, 2), size=10, bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, fill="E2E8F0", width_cm=bk_widths[8])
    _set_cell(tr_bktot.cells[9], "", size=10, fill="E2E8F0", width_cm=bk_widths[9])

    _add_signature_block(doc, "............", design_year)

    # =========================================================================
    # PAGE 3: BẢN ĐĂNG KÝ BIỂU ĐỒ PHỤ TẢI ĐIỂN HÌNH — SẢN XUẤT CHÍNH THỨC (80-90%)
    # =========================================================================
    _add_load_curve_registration_page(
        doc,
        stage_subtitle="Giai đoạn Sản xuất chính thức",
        customer=customer,
        location=location,
        design_year=design_year,
        hourly_kw=lp.get("main_24h") or [0.0] * 24,
        stats=sm,
        chart_png=chart_main_png,
        pct_label=f"{_fmt_vn(lp_cfg.get('main_pct', 85), 1)}% Pđm",
    )

    # =========================================================================
    # PAGE 4: BẢN ĐĂNG KÝ BIỂU ĐỒ PHỤ TẢI ĐIỂN HÌNH — CHẠY THỬ / SẢN XUẤT THỬ (50-60%)
    # =========================================================================
    _add_load_curve_registration_page(
        doc,
        stage_subtitle="Giai đoạn Chạy thử máy / Sản xuất thử",
        customer=customer,
        location=location,
        design_year=design_year,
        hourly_kw=lp.get("trial_24h") or [0.0] * 24,
        stats=st,
        chart_png=chart_trial_png,
        pct_label=f"{_fmt_vn(lp_cfg.get('trial_pct', 55), 1)}% Pđm",
    )

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()
