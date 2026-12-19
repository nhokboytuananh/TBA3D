"""
SubstationCAD 3D — Lossless EVNCPC 2026 BCKTKT Word Exporter (Template-Preserving + Yellow Highlight)

Preserves 100% of the exact formatting, styles, borders, headers, footers, embedded figures,
OLE/MathType equations, and table structures of the user's official EVNCPC 2026 templates:
  1. templates/template_TM1_GiaiPhapKyThuat.docx (QUYỂN I.1 — 70 pages, 39 tables)
  2. templates/template_TM2_TCXD.docx            (QUYỂN I.2 — 11 pages, 6 tables)

Workflow:
  - Automatically replaces project metadata & calculated substation (TBA) parameters in place
    without altering run fonts, sizes, bold/italic styles, or embedded XML objects.
  - Automatically updates key engineering tables (Load, Wind, MBA losses, TBA BOM, Grounding).
  - Highlights in YELLOW (<w:highlight w:val="yellow"/>) all remaining sample-specific,
    site-specific, MV-line-specific, local-decision, schedule, and transport items so the
    engineer can review and adjust them directly in Microsoft Word to match field reality.
"""

from __future__ import annotations

import copy
import io
import math
import re
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

from docx import Document
from docx.enum.text import WD_COLOR_INDEX
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BASE_DIR = Path(__file__).resolve().parent.parent
TEMPLATE_TM1_PATH = BASE_DIR / "templates" / "template_TM1_GiaiPhapKyThuat.docx"
TEMPLATE_TM2_PATH = BASE_DIR / "templates" / "template_TM2_TCXD.docx"

_SPECIAL_CHILD_TAGS = {
    qn("w:drawing"),
    qn("w:pict"),
    qn("w:object"),
    qn("w:fldChar"),
    qn("w:instrText"),
    qn("w:delInstrText"),
    qn("w:sym"),
    qn("w:tab"),
    qn("w:br"),
    qn("w:cr"),
    qn("w:pgNum"),
    qn("w:footnoteReference"),
    qn("w:endnoteReference"),
}
_SENTINEL = "\uFFFC"


# ---------------------------------------------------------------------------
# Formatting & Vietnamese number helpers
# ---------------------------------------------------------------------------
def _fmt_vn(val: float, decimals: int = 0) -> str:
    if decimals == 0:
        return f"{round(val):,}".replace(",", ".")
    s = f"{val:,.{decimals}f}"
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def _station_type_short(stype: str) -> str:
    return {
        "treo_1cot": "Treo trên 01 cột BTLT ngoài trời",
        "treo_2cot_hinh2": "Treo trên 02 cột BTLT hình II ngoài trời",
        "treo_cot_doi_ngang_16m": "Treo trên cột đôi ngang BTLT 16m ngoài trời",
        "gian_2cot": "Trạm giàn trên 02 cột BTLT có sàn thao tác ngoài trời",
        "bet_kiosk": "Trạm biến áp hợp bộ Kiosk ngoài trời đặt trên bệ móng BTCT",
    }.get(stype, "Treo trên cột BTLT ngoài trời")


def _station_type_build(
    stype: str,
    pole_spec: Dict[str, Any],
    include_fence: bool,
    pole_cap: Optional[Dict[str, Any]] = None,
    approach: Optional[Dict[str, Any]] = None,
) -> str:
    fence = "có tường rào bảo vệ" if include_fence else "không tường rào bảo vệ"
    p_len = pole_spec.get("length_m", 14)
    p_code = pole_spec.get("code", f"BTLT {p_len:g}m")
    cap_txt = ""
    if pole_cap and pole_cap.get("enabled"):
        cap_txt = f" (lắp chụp đầu cột nối cao +{pole_cap.get('height_m', 1.5):g}m)"
    app_txt = ""
    if approach and approach.get("enabled"):
        app_txt = f", đấu nối nhánh rẽ từ trụ gần nhất L={approach.get('span_m', 25):g}m ({approach.get('wire_code', 'M/XLPE-50')})"
    mapping = {
        "treo_1cot": f"treo trên 01 cột đơn {p_code} cao {p_len:g}m{cap_txt} xây dựng mới ngoài trời, {fence}{app_txt}",
        "treo_2cot_hinh2": f"treo trên cột 2BTLT hình II ({p_code}) cao {p_len:g}m{cap_txt} xây dựng mới ngoài trời, {fence}{app_txt}",
        "treo_cot_doi_ngang_16m": f"treo trên cột đôi ngang ({p_code}) cao {p_len:g}m{cap_txt} xây dựng mới ngoài trời, {fence}{app_txt}",
        "gian_2cot": f"trạm giàn trên 02 cột {p_code} cao {p_len:g}m{cap_txt} có sàn thao tác ngoài trời, {fence}{app_txt}",
        "bet_kiosk": f"trạm biến áp hợp bộ Kiosk đặt trên bệ móng BTCT ngoài trời, {fence}{app_txt}",
    }
    return mapping.get(stype, f"treo trên cột {p_code} cao {p_len:g}m{cap_txt} ngoài trời, {fence}{app_txt}")


# ---------------------------------------------------------------------------
# Run-preserving XML helpers (zero style / equation / image loss)
# ---------------------------------------------------------------------------
def _dedup_vml_shape_ids(doc: Document) -> None:
    """Ensure every v:shape @id is unique so OOXML validation passes with 0 errors."""
    seen: Dict[str, int] = {}
    for el in doc.element.iter():
        if el.tag.endswith("}shape"):
            sid = el.get("id")
            if sid:
                if sid in seen:
                    seen[sid] += 1
                    el.set("id", f"{sid}_{seen[sid]}")
                else:
                    seen[sid] = 1


def _is_special_run(run) -> bool:
    for child in run._r:
        if child.tag in _SPECIAL_CHILD_TAGS:
            return True
    return False


def _set_run_text(r_el, text: str) -> None:
    for child in list(r_el):
        if child.tag == qn("w:t"):
            r_el.remove(child)
    if text:
        t = OxmlElement("w:t")
        if text.startswith(" ") or text.endswith(" ") or "  " in text:
            t.set(qn("xml:space"), "preserve")
        t.text = text
        r_el.append(t)


def _clone_run_with_text(source_r_el, text: str, highlight_yellow: bool = False):
    new_r = OxmlElement("w:r")
    src_rPr = source_r_el.find(qn("w:rPr"))
    if src_rPr is not None:
        new_rPr = copy.deepcopy(src_rPr)
        new_r.append(new_rPr)
    _set_run_text(new_r, text)
    if highlight_yellow:
        _apply_yellow_to_r_el(new_r)
    return new_r


def _apply_yellow_to_r_el(r_el) -> None:
    """Insert <w:highlight w:val='yellow'/> into <w:rPr> at strict CT_RPr schema position."""
    rPr = r_el.find(qn("w:rPr"))
    if rPr is None:
        rPr = OxmlElement("w:rPr")
        r_el.insert(0, rPr)
    # Remove any existing highlight
    for old in rPr.findall(qn("w:highlight")):
        rPr.remove(old)
    hl = OxmlElement("w:highlight")
    hl.set(qn("w:val"), "yellow")
    # Strict ECMA-376 CT_RPr elements that come AFTER <w:highlight>
    after_hl = {
        qn("w:u"), qn("w:effect"), qn("w:bdr"), qn("w:shd"), qn("w:fitText"),
        qn("w:vertAlign"), qn("w:rtl"), qn("w:cs"), qn("w:em"), qn("w:lang"),
        qn("w:eastAsianLayout"), qn("w:specVanish"), qn("w:oMath"), qn("w:rPrChange"),
    }
    for idx, child in enumerate(list(rPr)):
        if child.tag in after_hl:
            rPr.insert(idx, hl)
            return
    rPr.append(hl)


def _build_run_map(paragraph) -> Tuple[str, List[Tuple[Any, int, int]]]:
    """Return full text (with sentinel at non-text runs) and [(run, start, end)] for editable runs."""
    parts: List[str] = []
    spans: List[Tuple[Any, int, int]] = []
    pos = 0
    for run in paragraph.runs:
        if _is_special_run(run):
            parts.append(_SENTINEL)
            pos += 1
        else:
            txt = run.text or ""
            if txt:
                parts.append(txt)
                spans.append((run, pos, pos + len(txt)))
                pos += len(txt)
    return "".join(parts), spans


def _replace_span_in_paragraph(
    paragraph,
    pattern: str,
    replacement: Optional[str],
    *,
    regex: bool = False,
    flags: int = 0,
    highlight: bool = False,
) -> bool:
    """
    Find every match of `pattern` across potentially split XML runs in `paragraph`.
    - If `replacement` is a str, replaces the matched span while keeping original run styling.
    - If `replacement` is None, keeps matched text unchanged (useful for highlight-only).
    - If `highlight=True`, marks the matched/replaced run with bright YELLOW highlight.
    Never modifies special runs (equations, symbols, images, page fields).
    """
    full_text, spans = _build_run_map(paragraph)
    if not full_text or not spans:
        return False

    if regex:
        matches = list(re.finditer(pattern, full_text, flags))
    else:
        if flags & re.IGNORECASE:
            matches = list(re.finditer(re.escape(pattern), full_text, flags))
        else:
            matches = []
            start_search = 0
            while True:
                idx = full_text.find(pattern, start_search)
                if idx == -1:
                    break
                matches.append((idx, idx + len(pattern), pattern))
                start_search = idx + len(pattern)

    if not matches:
        return False

    changed = False
    # Process matches right-to-left so earlier run indices stay valid
    for m in reversed(matches):
        if isinstance(m, tuple):
            m_start, m_end, m_str = m
            rep_text = m_str if replacement is None else replacement
        else:
            m_start, m_end = m.start(), m.end()
            m_str = m.group(0)
            rep_text = m_str if replacement is None else m.expand(replacement)

        if _SENTINEL in m_str:
            continue

        # Re-read run map after prior right-side edits
        _, cur_spans = _build_run_map(paragraph)
        overlapping = [(r, s, e) for (r, s, e) in cur_spans if e > m_start and s < m_end]
        if not overlapping:
            continue

        first_r, first_s, first_e = overlapping[0]
        last_r, last_s, last_e = overlapping[-1]

        prefix = (first_r.text or "")[: max(0, m_start - first_s)]
        suffix = (last_r.text or "")[max(0, m_end - last_s):]

        parent = first_r._r.getparent()
        if parent is None:
            continue

        # Build replacement run(s) preserving exact rPr of first_r / last_r
        new_nodes = []
        if prefix:
            new_nodes.append(_clone_run_with_text(first_r._r, prefix, highlight_yellow=False))
        if rep_text:
            new_nodes.append(_clone_run_with_text(first_r._r, rep_text, highlight_yellow=highlight))
        if suffix:
            new_nodes.append(_clone_run_with_text(last_r._r, suffix, highlight_yellow=False))

        insert_pos = list(parent).index(first_r._r)
        for node in new_nodes:
            parent.insert(insert_pos, node)
            insert_pos += 1

        # Remove original overlapping runs
        for r_obj, _, _ in overlapping:
            if r_obj._r.getparent() is parent:
                parent.remove(r_obj._r)
        changed = True

    return changed


def _highlight_entire_paragraph(paragraph) -> None:
    """Highlight every editable non-empty text run in `paragraph` in bright YELLOW."""
    for run in paragraph.runs:
        if not _is_special_run(run) and (run.text or "").strip():
            run.font.highlight_color = WD_COLOR_INDEX.YELLOW


def _highlight_cell(cell) -> None:
    for p in cell.paragraphs:
        _highlight_entire_paragraph(p)


def _highlight_table_rows(table, row_indices: Sequence[int]) -> None:
    n_rows = len(table.rows)
    for ri in row_indices:
        if 0 <= ri < n_rows:
            seen_tcs = set()
            for cell in table.rows[ri].cells:
                if cell._tc not in seen_tcs:
                    seen_tcs.add(cell._tc)
                    _highlight_cell(cell)


def _set_cell_text_keep_style(cell, text: str, highlight: bool = False) -> None:
    """Replace a cell's visible text while keeping its exact paragraph & run formatting."""
    if not cell.paragraphs:
        p = cell.add_paragraph(text)
        if highlight and p.runs:
            p.runs[0].font.highlight_color = WD_COLOR_INDEX.YELLOW
        return
    p0 = cell.paragraphs[0]
    # Remove extra paragraphs if any
    for extra_p in cell.paragraphs[1:]:
        parent = extra_p._p.getparent()
        if parent is not None:
            parent.remove(extra_p._p)
    # Keep first text run's rPr
    editable_runs = [r for r in p0.runs if not _is_special_run(r)]
    if editable_runs:
        r0 = editable_runs[0]
        _set_run_text(r0._r, text)
        if highlight:
            _apply_yellow_to_r_el(r0._r)
        for r_other in editable_runs[1:]:
            parent = r_other._r.getparent()
            if parent is not None:
                parent.remove(r_other._r)
    else:
        r = p0.add_run(text)
        if highlight:
            r.font.highlight_color = WD_COLOR_INDEX.YELLOW


def _iter_all_paragraphs(doc: Document):
    """Yield every paragraph in headers, footers, body, and table cells (deduplicated by XML element)."""
    seen = set()
    for sec in doc.sections:
        for hf in (sec.header, sec.first_page_header, sec.footer, sec.first_page_footer):
            if hf is None:
                continue
            for p in hf.paragraphs:
                if p._p not in seen:
                    seen.add(p._p)
                    yield p
            for tbl in hf.tables:
                for row in tbl.rows:
                    for cell in row.cells:
                        for p in cell.paragraphs:
                            if p._p not in seen:
                                seen.add(p._p)
                                yield p
    for p in doc.paragraphs:
        if p._p not in seen:
            seen.add(p._p)
            yield p
    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    if p._p not in seen:
                        seen.add(p._p)
                        yield p


def _iter_header_paragraphs(doc: Document):
    seen = set()
    for sec in doc.sections:
        for hf in (sec.header, sec.first_page_header):
            if hf is None:
                continue
            for p in hf.paragraphs:
                if p._p not in seen:
                    seen.add(p._p)
                    yield p


# ---------------------------------------------------------------------------
# Common context extractor from SubstationCAD 3D calculation result
# ---------------------------------------------------------------------------
def _extract_ctx(result: Dict[str, Any]) -> Dict[str, Any]:
    inp = result["inputs"]
    load_s = result["load_summary"]
    elec = result["electrical"]
    struct = result["structural"]
    bom = result["bom"]
    budget_all = result["budget"]

    mba_kva = int(elec["mba_kva"])
    u_hv = float(elec["voltage_hv_kv"])
    u_lv = float(elec["voltage_lv_kv"])
    v_label = (elec.get("voltage_label") or f"{u_hv:g}/{u_lv:g}kV").replace(".", ",")
    is_35kv = u_hv >= 30.0
    hv_max_kv = float(elec.get("voltage_max_kv", 38.5 if is_35kv else 24.0))
    bil_kv = int(elec.get("bil_kv", 170 if is_35kv else 125))

    project_name = (inp.get("project_name") or f"Xây dựng mới TBA {mba_kva}kVA - {v_label}").strip()
    substation_name = (inp.get("substation_name") or f"TBA {mba_kva}kVA").strip()
    investor = (inp.get("investor") or "Tổng Công ty Điện lực miền Trung").strip()
    consultant = (inp.get("consultant") or "Đơn vị tư vấn thiết kế điện").strip()
    location = (inp.get("location") or "Khu vực dự án").strip()
    feeder_name = (inp.get("feeder_name") or "471XT").strip()
    pole_number = (inp.get("pole_number") or "01").strip()
    design_year = str(inp.get("design_year") or datetime.now().year).strip()

    stype = struct["station_type"]
    pole_spec = struct["pole_spec"]
    include_fence = bool(inp.get("include_fence", False))
    g_res = struct["grounding"]
    wind_dan = float(struct.get("wind_pressure_dan", 125.0))
    wind_v_ms = round(math.sqrt(max(wind_dan, 55.0) * 16.0), 1)
    wind_zone = "IV-B" if wind_dan >= 155 else ("III-B" if wind_dan >= 125 else ("II-B" if wind_dan >= 95 else "I-B"))
    soil_rho = float(inp.get("soil_resistivity", 80.0))

    lv_ph_mm2 = int(elec.get("lv_phase_mm2", 240))
    lv_ph_runs = int(elec.get("lv_phase_runs", 1))
    lv_n_mm2 = int(elec.get("lv_neutral_mm2", 120))
    lv_n_runs = int(elec.get("lv_neutral_runs", 1))
    lv_cable_spec = elec.get("lv_cable_spec") or f"3×CXV-{lv_ph_mm2} + 1×CXV-{lv_n_mm2}"

    if lv_ph_runs > 1:
        lv_cable_sentence = (
            f"Dây pha dùng cáp đồng 1 lõi bọc 0,6kV XLPE/PVC {lv_ph_runs}×CXV-{lv_ph_mm2} mm²/pha. "
            f"Dây trung tính dùng cáp đồng 1 lõi bọc 0,6kV XLPE/PVC {lv_n_runs}×CXV-{lv_n_mm2} mm² ({lv_cable_spec})."
        )
    else:
        lv_cable_sentence = (
            f"Dây pha dùng cáp đồng 1 lõi bọc 0,6kV XLPE/PVC CXV-{lv_ph_mm2} mm² (01 sợi/pha). "
            f"Dây trung tính dùng cáp đồng 1 lõi bọc 0,6kV XLPE/PVC CXV-{lv_n_mm2} mm² ({lv_cable_spec})."
        )

    lay = elec.get("cabinet_layout") or {}
    clr = (result.get("geometry") or {}).get("clearances") or struct.get("clearances") or {}
    if lay.get("cab_w_mm"):
        req_total_w = int((lay.get("metering_bay_w_mm") or 0) + (lay.get("total_wall_mm") or 55) + (lay.get("required_dist_bay_w_mm") or 0))
        w_res = f"ĐẠT (dư {abs(round(lay.get('overflow_w_mm') or 0))}mm)" if lay.get("fits_width") else f"THIẾU {round(lay.get('overflow_w_mm') or 0)}mm (khuyến nghị ≥ {lay.get('recommended_cab_w_mm')}mm)"
        h_res = f"ĐẠT (dư {abs(round(lay.get('overflow_h_mm') or 0))}mm)" if lay.get("fits_height") else f"THIẾU {round(lay.get('overflow_h_mm') or 0)}mm (khuyến nghị ≥ {lay.get('recommended_cab_h_mm')}mm)"
        clr_bits = []
        if clr.get("hv_phase_spacing_mm") is not None:
            clr_bits.append(f"khoảng cách pha-pha {clr['hv_phase_spacing_mm']}mm")
        if clr.get("cab_to_mba_mm") is not None:
            clr_bits.append(f"nóc tủ đến đáy xà MBA {clr['cab_to_mba_mm']}mm")
        if clr.get("mba_to_pole_mm") is not None:
            clr_bits.append(f"vỏ MBA đến mặt cột {clr['mba_to_pole_mm']}mm")
        lv_fit_sentence = (
            f" Kiểm tra bố trí 1:1 tủ HT ({elec.get('cabinet_size_mm')}mm): ngăn đo đếm {lay.get('metering_bay_w_mm')}mm, "
            f"ngăn phân phối {lay.get('dist_bay_w_mm')}mm ({lay.get('branch_count')} AT nhánh {lay.get('branch_mccb_a')}A, khe hở {lay.get('actual_gap_mm')}mm); "
            f"bề rộng {lay.get('cab_w_mm')}/{req_total_w}mm — {w_res}; chiều cao {lay.get('cab_h_mm')}/{lay.get('required_h_mm')}mm — {h_res}"
            + (f" ({', '.join(clr_bits)})." if clr_bits else ".")
        )
    else:
        lv_fit_sentence = ""

    return {
        "inp": inp,
        "load_s": load_s,
        "elec": elec,
        "struct": struct,
        "bom": bom,
        "budget_all": budget_all,
        "load_profile": result.get("load_profile") or {},
        "mba_kva": mba_kva,
        "u_hv": u_hv,
        "u_lv": u_lv,
        "v_label": v_label,
        "is_35kv": is_35kv,
        "hv_max_kv": hv_max_kv,
        "bil_kv": bil_kv,
        "project_name": project_name,
        "substation_name": substation_name,
        "investor": investor,
        "consultant": consultant,
        "location": location,
        "feeder_name": feeder_name,
        "pole_number": pole_number,
        "design_year": design_year,
        "stype": stype,
        "pole_spec": pole_spec,
        "include_fence": include_fence,
        "fence_phrase": "có tường rào bảo vệ" if include_fence else "không có tường rào bảo vệ",
        "g_res": g_res,
        "wind_dan": wind_dan,
        "wind_v_ms": wind_v_ms,
        "wind_zone": wind_zone,
        "soil_rho": soil_rho,
        "lv_cable_sentence": lv_cable_sentence,
        "lv_fit_sentence": lv_fit_sentence,
        "core_type": elec.get("core_type", "amorphous"),
    }


def _apply_common_tba_replacements(doc: Document, ctx: Dict[str, Any]) -> None:
    """Apply clean, run-preserving project & TBA technical substitutions across all paragraphs."""
    elec = ctx["elec"]
    project_name = ctx["project_name"]
    substation_name = ctx["substation_name"]
    location = ctx["location"]
    feeder_name = ctx["feeder_name"]
    pole_number = ctx["pole_number"]
    mba_kva = ctx["mba_kva"]
    v_label = ctx["v_label"]
    u_hv_str = f"{ctx['u_hv']:g}kV"
    hv_max_str = f"{ctx['hv_max_kv']:g}kV"

    # 1. Update running headers first
    for hp in _iter_header_paragraphs(doc):
        _replace_span_in_paragraph(
            hp,
            r"Cấp điện Công ty TNHH MTV Thiên Hoàng Thịnh năm 202\d",
            project_name,
            regex=True,
            flags=re.IGNORECASE,
        )

    # 2. Body & table-level clean substitutions (longest phrases first!)
    exact_replacements: List[Tuple[str, str, bool]] = [
        # Project & customer names
        (r"Cấp điện Công ty TNHH MTV Thiên Hoàng Thịnh năm 202\d", project_name, True),
        (r"Cấp điện Công ty TNHH MTV Thiên Hoàng Thịnh", project_name, True),
        (r"Công ty TNHH MTV Thiên Hoàng Thịnh", substation_name, True),
        (r"TNHH MTV Thiên Hoàng Thịnh", substation_name, True),
        # Location full phrases
        (r"[Tt]hôn Quy Thiện,?\s*xã Khánh Cường,?\s*tỉnh Quảng Ngãi", location, True),
        (r"xã Khánh Cường,?\s*tỉnh Quảng Ngãi", location, True),
        # Feeder & pole references
        (r"471ĐPH_53/96/13", f"{feeder_name}_{pole_number}", True),
        (r"471ĐPH_53/96", f"{feeder_name}_{pole_number}", True),
        (r"Cột 53/96 XT 471/ĐPH", f"Cột {pole_number} XT {feeder_name}", True),
        (r"vị trí 53/96/13 TBA 400kVA XDM", f"vị trí {pole_number} {substation_name} ({mba_kva}kVA) XDM", True),
        # MBA rating & voltage in scope / Chapter 4 / Chapter 9 / TM2 Ch.2
        (r"01 TBA 400kVA-22/0,4kV", f"01 TBA {mba_kva}kVA-{v_label}", True),
        (r"01 TBA có công suất 400kVA", f"01 TBA có công suất {mba_kva}kVA", True),
        (
            r"dung lượng 400kVA,\s*cấp điện áp 22/0,4kV",
            f"dung lượng {mba_kva}kVA, cấp điện áp {v_label}",
            True,
        ),
        # Station type & construction solution
        (
            r"Treo trên BTLT ngoài trời,\s*không có tường rào bảo vệ\.",
            f"{_station_type_short(ctx['stype'])}, {ctx['fence_phrase']}.",
            True,
        ),
        (
            r"treo trên cột 2BTLT hình II cao 14m xây dựng mới ngoài trời,\s*không tường rào bảo vệ",
            _station_type_build(ctx["stype"], ctx["pole_spec"], ctx["include_fence"], ctx["struct"].get("pole_cap"), ctx["struct"].get("approach_span")),
            True,
        ),
        # HV protection & drop cable in TBA chapter
        (r"cầu chì tự rơi \(FCO\) 24kV", f"cầu chì tự rơi ({elec['fco_code']}, dây chảy {elec['fuse_code']})", True),
        (r"chống sét van \(LA\) 18kV", f"chống sét van ({elec['la_code']})", True),
        (r"cáp đồng bọc PVC/XLPE 12,7/24kV M50 mm2", elec["hv_cable_spec"], True),
        # LV cabinet, MCCB, CT, and authentic EVNCPC single-core CXV drop cable
        (r"Áptômát lộ tổng là loại 630A - 600V\.", f"Áptômát lộ tổng là loại AT-{elec['mccb_a']}A - 600V.{ctx.get('lv_fit_sentence', '')}", True),
        (r"biến dòng điện hạ áp 600/5A", f"biến dòng điện hạ áp {elec['ti_ratio']}", True),
        (
            r"Dây pha dùng cáp đồng bọc 0,6kV XLPE/PVC 240 mm2\.\s*Dây trung tính dùng cáp đồng bọc 0,6kV XLPE/PVC 120 mm2\.",
            ctx["lv_cable_sentence"],
            True,
        ),
        # Grounding summary line in Ch.4 TM1 & Ch.2 TM2
        (
            r"Sử dụng hệ thống tiếp địa cọc tia đảm bảo điện trở nối đất theo quy định hiện hành\.",
            f"Sử dụng hệ thống tiếp địa {ctx['g_res']['type']} ({ctx['g_res']['note']}).",
            True,
        ),
    ]

    for p in _iter_all_paragraphs(doc):
        txt = p.text or ""
        if not txt.strip():
            continue
        for pat, rep, is_re in exact_replacements:
            _replace_span_in_paragraph(p, pat, rep, regex=is_re)

        # Update investor / consultant ONLY in project-ownership / management clauses
        # (never alter official EVNCPC/QNPC regulatory standard citations!)
        txt_now = p.text or ""
        if (
            "biên chế thành" in txt_now
            or "tăng sản lượng điện thương phẩm" in txt_now
            or txt_now.strip().startswith("- Chủ đầu tư:")
            or txt_now.strip().startswith("- Đơn vị quản lý dự án:")
            or "quản lý điều hành, sau khi xây dựng hoàn thành" in txt_now
        ):
            _replace_span_in_paragraph(p, "Công ty Điện lực Quảng Ngãi", ctx["consultant"], regex=False)

        if (
            "kế hoạch vốn ĐTXD năm" in txt_now.lower()
            or txt_now.strip().startswith("- Cơ quan chủ quản:")
        ):
            _replace_span_in_paragraph(p, r"năm 202\d", f"năm {ctx['design_year']}", regex=True)
            _replace_span_in_paragraph(
                p,
                r"Tổng [Cc]ông ty Điện lực miền Trung",
                ctx["investor"],
                regex=True,
            )

        # If 35kV system, update primary system voltage lines in Ch.3/Ch.6 header specs
        if ctx["is_35kv"]:
            if "chỉ có một cấp điện áp 22kV" in txt_now:
                _replace_span_in_paragraph(p, "22kV", u_hv_str, regex=False, highlight=True)
            elif txt_now.strip().startswith("- Điện áp danh định") and "22 kV" in txt_now:
                _replace_span_in_paragraph(p, "22 kV", f"{ctx['u_hv']:g} kV", regex=False, highlight=True)
            elif txt_now.strip().startswith("- Điện áp làm việc lớn nhất") and "24 kV" in txt_now:
                _replace_span_in_paragraph(p, "24 kV", f"{ctx['hv_max_kv']:g} kV", regex=False, highlight=True)
            elif "mức điện áp 22kV" in txt_now or "cấp điện áp là cấp điện áp 22kV" in txt_now:
                _replace_span_in_paragraph(p, "22kV", hv_max_str if "24" in txt_now else u_hv_str, regex=False, highlight=True)


# ---------------------------------------------------------------------------
# TM1: Table updates + Yellow-Highlight site-specific audit marks
# ---------------------------------------------------------------------------
def _update_tm1_tables(doc: Document, ctx: Dict[str, Any]) -> None:
    elec = ctx["elec"]
    load_s = ctx["load_s"]
    g_res = ctx["g_res"]
    bom = ctx["bom"]
    tables = doc.tables

    # TBL[00]: Bảng đăng ký phụ tải (Ch.2)
    if len(tables) > 0 and len(tables[0].rows) >= 3:
        t0 = tables[0]
        p_max_kw = float(load_s.get("p_max_kw", 268))
        # Prefer calculated 24h load-profile monthly energy if available
        lp_stats = (ctx.get("load_profile") or {}).get("stats_main") or {}
        pt_base = (ctx["budget_all"].get("ptkttc") or {}).get("base") or {}
        if lp_stats.get("e_month_kwh", 0) > 0:
            monthly_kwh = round(float(lp_stats["e_month_kwh"]))
        else:
            monthly_kwh = round((pt_base.get("annual_kwh") or (p_max_kw * 3120.0)) / 12.0)
        _set_cell_text_keep_style(t0.rows[1].cells[3], _fmt_vn(p_max_kw, 1 if p_max_kw % 1 else 0), highlight=False)
        # Highlight monthly kWh in yellow so user verifies against customer registration form
        _set_cell_text_keep_style(t0.rows[2].cells[3], _fmt_vn(monthly_kwh, 0), highlight=True)

    # TBL[01]: Bảng phân vùng gió (Ch.3)
    if len(tables) > 1 and len(tables[1].rows) >= 3:
        t1 = tables[1]
        _set_cell_text_keep_style(t1.rows[2].cells[0], ctx["location"], highlight=False)
        _set_cell_text_keep_style(t1.rows[2].cells[1], ctx["wind_zone"], highlight=False)
        _set_cell_text_keep_style(t1.rows[2].cells[2], _fmt_vn(ctx["wind_dan"], 0), highlight=False)
        _set_cell_text_keep_style(t1.rows[2].cells[3], _fmt_vn(ctx["wind_v_ms"], 1 if ctx["wind_v_ms"] % 1 else 0), highlight=False)

    # TBL[02]: Bảng mật độ sét (Ch.3) — update location, yellow-highlight sample lightning density 8,2
    if len(tables) > 2 and len(tables[2].rows) >= 2:
        t2 = tables[2]
        _set_cell_text_keep_style(t2.rows[1].cells[0], ctx["location"], highlight=False)
        _highlight_cell(t2.rows[1].cells[1])

    # TBL[30]: Bảng tiêu chuẩn tổn hao không tải Po, có tải Pk, Uk% của MBA (Ch.6)
    if len(tables) > 30 and len(tables[30].rows) >= 2:
        t30 = tables[30]
        _set_cell_text_keep_style(t30.rows[1].cells[0], str(ctx["mba_kva"]), highlight=False)
        _set_cell_text_keep_style(t30.rows[1].cells[1], _fmt_vn(elec["po_w"], 0), highlight=False)
        _set_cell_text_keep_style(t30.rows[1].cells[2], _fmt_vn(elec["pk_w"], 0), highlight=False)
        _set_cell_text_keep_style(t30.rows[1].cells[3], _fmt_vn(elec["uk_pct"], 1), highlight=False)

    # If 35kV, highlight sample 22kV insulation / BIL / insulator tables in Ch.6 so engineer updates to 35kV
    if ctx["is_35kv"]:
        for ti in (9, 10, 25, 28):
            if ti < len(tables):
                _highlight_table_rows(tables[ti], list(range(1, len(tables[ti].rows))))

    # Highlight MV line sample spec tables in Ch.6 (AC-70/11 cable, clamps, preformed grips, 14m poles)
    for ti in (3, 6, 11, 12, 13, 15, 16, 17, 20, 23):
        if ti < len(tables):
            # Highlight specific spec rows carrying sample 70/11 or PC.I-14-190 sizes
            tbl = tables[ti]
            for ri, row in enumerate(tbl.rows):
                rtxt = " ".join(c.text for c in row.cells)
                if any(k in rtxt for k in ("70/11", "AC-XLPE-70", "AC-XLPE-240", "PC.I-14-190", "70mm2", "70 mm2", "403mm", "190mm", "240/32")):
                    _highlight_table_rows(tbl, [ri])

    # TBL[32]: Bảng liệt kê VTTB (Ch.7)
    #   - Rows 1..38 (PHẦN ĐƯỜNG DÂY 22kV): keep intact & YELLOW-HIGHLIGHT for user's MV line edits
    #   - Rows 41..end (PHẦN TRẠM BIẾN ÁP): replace with real calculated SubstationCAD 3D TBA BOM!
    if len(tables) > 32 and len(tables[32].rows) >= 42:
        t32 = tables[32]
        tba_hdr_idx = None
        for ri, row in enumerate(t32.rows):
            if "PHẦN TRẠM BIẾN ÁP" in row.cells[0].text.upper():
                tba_hdr_idx = ri
                break
        if tba_hdr_idx is not None and tba_hdr_idx + 2 < len(t32.rows):
            # Yellow-highlight MV line rows (rows 1 .. tba_hdr_idx - 1)
            _highlight_table_rows(t32, list(range(1, tba_hdr_idx)))

            # Clone data row template (row tba_hdr_idx + 2) before removing old TBA data rows
            data_start = tba_hdr_idx + 2
            tpl_tr = copy.deepcopy(t32.rows[data_start]._tr)
            tbl_el = t32._tbl
            for old_row in list(t32.rows[data_start:]):
                tbl_el.remove(old_row._tr)

            # Insert real calculated TBA BOM items classified per Tờ trình 273/QLĐT ngày 23/11/2026
            elec_items = list(bom.get("electrical") or [])
            tb_bom = [x for x in elec_items if x.get("category") == "TB"]
            vl_bom = [x for x in elec_items if x.get("category") != "TB"] + list(bom.get("civil") or [])

            def _append_bom_header(hdr_text: str):
                h_tr = copy.deepcopy(tpl_tr)
                tbl_el.append(h_tr)
                h_row = t32.rows[-1]
                _set_cell_text_keep_style(h_row.cells[0], hdr_text, highlight=False)
                for p in h_row.cells[0].paragraphs:
                    for run in p.runs:
                        run.bold = True
                for ci in range(1, min(4, len(h_row.cells))):
                    _set_cell_text_keep_style(h_row.cells[ci], "", highlight=False)

            def _append_bom_item(item: Dict[str, Any]):
                new_tr = copy.deepcopy(tpl_tr)
                tbl_el.append(new_tr)
                new_row = t32.rows[-1]
                name = str(item.get("name", ""))
                unit = str(item.get("unit", ""))
                code = str(item.get("code", ""))
                qty_val = float(item.get("qty", 0))
                qty_str = _fmt_vn(qty_val, 0) if abs(qty_val - round(qty_val)) < 1e-6 else _fmt_vn(qty_val, 2)
                is_mba = item.get("id") == "elec_mba"
                if is_mba:
                    _set_cell_text_keep_style(new_row.cells[0], f"{name} [Số chế tạo]", highlight=False)
                    _replace_span_in_paragraph(new_row.cells[0].paragraphs[0], "[Số chế tạo]", None, highlight=True)
                else:
                    _set_cell_text_keep_style(new_row.cells[0], name, highlight=False)
                _set_cell_text_keep_style(new_row.cells[1], unit, highlight=False)
                _set_cell_text_keep_style(new_row.cells[2], code, highlight=False)
                _set_cell_text_keep_style(new_row.cells[3], qty_str, highlight=False)

            _append_bom_header("PHẦN A: THIẾT BỊ (Tờ trình 273/QLĐT ngày 23/11/2026 — gồm MBA, TU/TI, FCO/ATM, chống sét, dây dẫn điện, cáp điện, cách điện, phụ kiện đường dây/TBA gồm đầu cốt, tủ trọn bộ)")
            for item in tb_bom:
                _append_bom_item(item)
            _append_bom_header("PHẦN B: VẬT TƯ (Tờ trình 273/QLĐT ngày 23/11/2026 — gồm cột, xà, dây néo, tiếp địa, vỏ tủ riêng, đai thép/nắp chụp, ống HDPE, vật liệu khác)")
            for item in vl_bom:
                _append_bom_item(item)

    # TBL[33]: Phụ lục 1 Chương 8 — BẢNG TÍNH TOÁN TIẾP ĐỊA (26 rows)
    if len(tables) > 33 and len(tables[33].rows) >= 26:
        t33 = tables[33]
        g_type = str(g_res.get("type", "LR-6"))
        rho = float(ctx["soil_rho"])
        k_mua = 1.3
        rho_tt = rho * k_mua
        _set_cell_text_keep_style(t33.rows[0].cells[0], f"BẢNG TÍNH TOÁN TIẾP ĐỊA {g_type}", highlight=False)
        _set_cell_text_keep_style(t33.rows[1].cells[1], _fmt_vn(rho, 1 if rho % 1 else 0), highlight=False)
        _set_cell_text_keep_style(t33.rows[2].cells[1], _fmt_vn(rho_tt, 1 if rho_tt % 1 else 0), highlight=False)
        _set_cell_text_keep_style(t33.rows[3].cells[1], _fmt_vn(k_mua, 1), highlight=False)

        if g_type == "SHARED":
            _set_cell_text_keep_style(t33.rows[5].cells[1], "Dùng chung", highlight=True)
            _set_cell_text_keep_style(t33.rows[14].cells[1], "Dùng chung", highlight=True)
            _set_cell_text_keep_style(t33.rows[20].cells[1], _fmt_vn(float(g_res.get("r_total_ohm", 2.85)), 2), highlight=True)
            _set_cell_text_keep_style(t33.rows[24].cells[1], "0 (Liên kết)", highlight=True)
            _set_cell_text_keep_style(t33.rows[25].cells[1], "-", highlight=True)
        else:
            n_rods = int(g_res.get("rod_count", 6))
            L_rod = float(g_res.get("rod_len_m", 2.5))
            t1 = 0.8
            t_mid = t1 + L_rod / 2.0
            d_eq = 0.060
            r_1d = float(g_res.get("r_single_rod", 0.0)) * k_mua
            if r_1d <= 0:
                r_1d = (rho_tt / (2.0 * math.pi * L_rod)) * (
                    math.log((2.0 * L_rod) / d_eq) + 0.5 * math.log((4.0 * t_mid + L_rod) / (4.0 * t_mid - L_rod))
                )
            L_wire = max(float(g_res.get("wire_len_m", 18.0)), 5.0)
            b_wire = 0.012
            r_ng = (rho_tt / (2.0 * math.pi * L_wire)) * math.log((2.0 * L_wire * L_wire) / (b_wire * t1))
            r_tot = float(g_res.get("r_total_ohm", 3.5))
            spacing = float(g_res.get("rod_spacing_m", 5.0))
            eta_ng = 0.65
            eta_d = 0.80 if n_rods <= 6 else (0.75 if n_rods <= 8 else 0.70)

            _set_cell_text_keep_style(t33.rows[5].cells[1], _fmt_vn(r_1d, 3), highlight=False)
            _set_cell_text_keep_style(t33.rows[7].cells[1], _fmt_vn(t_mid, 2), highlight=False)
            _set_cell_text_keep_style(t33.rows[8].cells[1], _fmt_vn(t1, 1), highlight=False)
            _set_cell_text_keep_style(t33.rows[9].cells[1], _fmt_vn(L_rod, 1), highlight=False)
            _set_cell_text_keep_style(t33.rows[10].cells[1], "0,060", highlight=False)
            _set_cell_text_keep_style(t33.rows[11].cells[1], "0,060", highlight=False)
            _set_cell_text_keep_style(t33.rows[12].cells[1], "0,063", highlight=False)
            _set_cell_text_keep_style(t33.rows[14].cells[1], _fmt_vn(r_ng, 3), highlight=False)
            _set_cell_text_keep_style(t33.rows[16].cells[1], _fmt_vn(L_wire, 0), highlight=False)
            _set_cell_text_keep_style(t33.rows[17].cells[1], "0,012", highlight=False)
            _set_cell_text_keep_style(t33.rows[18].cells[1], _fmt_vn(t1, 1), highlight=False)
            _set_cell_text_keep_style(t33.rows[20].cells[1], _fmt_vn(r_tot, 3), highlight=False)
            _set_cell_text_keep_style(t33.rows[22].cells[1], _fmt_vn(eta_ng, 2), highlight=False)
            _set_cell_text_keep_style(t33.rows[23].cells[1], _fmt_vn(eta_d, 2), highlight=False)
            _set_cell_text_keep_style(t33.rows[24].cells[1], str(n_rods), highlight=False)
            _set_cell_text_keep_style(t33.rows[25].cells[1], _fmt_vn(spacing, 1 if spacing % 1 else 0), highlight=False)

    # TBL[38]: Phân chia gói thầu (Ch.10) — yellow-highlight package names so user aligns with actual KHLCNT
    if len(tables) > 38:
        _highlight_table_rows(tables[38], [2, 3, 4, 6, 8, 9])


def _apply_tm1_yellow_highlights(doc: Document, ctx: Dict[str, Any]) -> None:
    """
    Highlight in YELLOW all remaining sample-specific / site-specific / MV-line-specific clauses
    in TM1 so the engineer immediately sees every spot to adapt to real field conditions.
    """
    # Update Appendix 1 title for grounding type
    for p in doc.paragraphs:
        txt = p.text or ""
        if not txt.strip():
            continue

        # Update Appendix 1 grounding label cleanly
        if "Bảng tính toán điện trở nối đất cọc tia nối đất nhân tạo LR-4" in txt:
            _replace_span_in_paragraph(
                p,
                "cọc tia nối đất nhân tạo LR-4",
                f"hệ thống nối đất {ctx['g_res']['type']} ({ctx['g_res']['note']})",
            )
            continue

        # 1. Local provincial / QNPC decisions in Ch.1 (highlight decision number/date/issuer)
        if any(tok in txt for tok in ("4895/SXD-KTVL", "6211/QĐ-EVNCPC", "6718/QĐ-QNPC", "6964/QĐ-QNPC", "7041/QĐ-QNPC")):
            _highlight_entire_paragraph(p)
            continue

        # 2. MV spur line scope & site-specific route descriptions (Ch.1, Ch.2, Ch.3, Ch.9)
        if any(
            tok in txt
            for tok in (
                "Đường dây trung áp XDM: 0,608 km",
                "Chiều dài tuyến: 608 mét",
                "ven biển Dung Quất – Sa Huỳnh",
                "xã Khánh Cường là một xã ven biển",
                "Phía Bắc giáp với phường Đức Phổ",
                "Phía Đông giáp với Biển Đông",
                "Phía Đông Nam giáp với phường Sa Huỳnh",
                "Phía Tây Nam giáp với phường Hoài Nhơn Bắc",
                "Phía Tây giáp với xã Đặng Thùy Trâm",
                "1677/NQ-UBTVQH15",
                "Địa hình tương đối bằng phẳng, ít địa vật che khuất",
                "Phổ Khánh 23",
                "TBA 110kV Đức Phổ",
                "Dây dẫn: AC-50 mm",
                "Cột: bê tông ly tâm 12m",
                "Nhiệt độ trung bình năm trong nhiều năm",
                "Nhiệt độ thấp nhất tuyệt đối trong năm",
                "Nhiệt độ cao nhất tuyệt đối trong năm",
                "Độ ẩm tương đối của không khí trung bình tháng cao nhất",
                "Lượng mưa trung bình tháng cao nhất",
                "Lượng mưa trung bình tháng thấp nhất",
                "Lượng mưa trung bình năm",
                "mức độ nhiễm bẩn không khí là:",
                "Mô tả tuyến đường dây trung áp đấu nối",
                "Cột cuối đường dây đặt tại vị trí",
                "Đấu nối vào lưới điện hiện có tại vị trí",
                "AC 70 mm2",
                "qua vùng ven biển nên chọn",
                "tuyến đi ven biển",
                "Tuyến đường dây trung thế đi ven biển",
                "PC.I-14-190-11,0",
                "Móng sử dụng cho dự án: MT-2",
                "Móng sử dụng cho dự án: MTĐ-2",
                "Móng cột: sử dụng mới MT-2",
                "đất là đất đồi khả năng ăn mòn bê tông",
                "địa hình đồi thấp, sườn thoải",
                "Chủ yếu dùng cột bê tông ly tâm (BTLT) cao 14m",
                "Đường dây trung áp XDM:",
            )
        ):
            _highlight_entire_paragraph(p)
            continue

        # 3. Uncomputed MV-line appendices in Ch.8
        if any(
            tok in txt
            for tok in (
                "Phụ lục 2: Tính toán tổn thất điện năng",
                "Phụ lục 5: Bảng tổng hợp chỉ tiêu ĐTCCCĐ",
                "Phụ lục 1: Phụ lục tính toán chọn cột",
                "Phụ lục 2: Tính tải trọng gió tác dụng lên các loại cột",
                "Phụ lục 3: Bảng tính lực gió của dây dẫn vào cột",
                "Phụ lục 4: Bảng tính lực căng của dây dẫn vào cột",
                "Phụ lục 5: Bảng kiểm tra móng theo khả năng chống lật",
                "Phụ lục 6: Bảng kết quả tính toán chọn cột và móng đường dây trung áp",
                "Bảng 1: Liệt kê chi tiết các vị trí cột",
            )
        ):
            _highlight_entire_paragraph(p)
            continue

        # 4. Specific milestone dates in Ch.10 (22/6/2026, 30/6/2026, 15/7/2026, 31/7/2026)
        if re.search(r"không muộn hơn (?:ngày )?\d{1,2}/\d{1,2}/202\d", txt):
            _replace_span_in_paragraph(
                p,
                r"không muộn hơn (?:ngày )?\d{1,2}/\d{1,2}/202\d",
                None,
                regex=True,
                highlight=True,
            )
            continue

        # 5. Core type mismatch note (template Ch.6 describes silicon steel; highlight if Amorphous selected)
        if ctx["core_type"] == "amorphous" and "thép silic cán nguội đẳng hướng" in txt:
            _replace_span_in_paragraph(
                p,
                "lá thép kỹ thuật điện (thép silic cán nguội đẳng hướng)",
                None,
                highlight=True,
            )

        # 6. If 35kV selected, highlight remaining 22kV/24kV specs in Ch.3/Ch.6 narrative
        if ctx["is_35kv"] and any(k in txt for k in ("22kV", "24kV", "22/0,4 (kV)", "22 kV", "24 kV")):
            _replace_span_in_paragraph(
                p,
                r"(?:22/0,4\s*\(kV\)|12,7/24\s*kV|22\s*kV|24\s*kV)",
                None,
                regex=True,
                highlight=True,
            )


# ---------------------------------------------------------------------------
# TM2: Table updates + Yellow-Highlight site-specific audit marks
# ---------------------------------------------------------------------------
def _apply_tm2_yellow_highlights(doc: Document, ctx: Dict[str, Any]) -> None:
    """Highlight in YELLOW all site-specific / schedule / transport / local-decision items in TM2."""
    for p in doc.paragraphs:
        txt = p.text or ""
        if not txt.strip():
            continue

        # 1. Local decisions (Ch.1)
        if any(tok in txt for tok in ("4895/SXD-KTVL", "6211/QĐ-EVNCPC", "6718/QĐ-QNPC", "6964/QĐ-QNPC", "7041/QĐ-QNPC")):
            _highlight_entire_paragraph(p)
            continue

        # 2. MV line specs, terrain, geology, groundwater (Ch.2)
        if any(
            tok in txt
            for tok in (
                "0,608 km",
                "Chiều dài tuyến: 608m",
                "AC 70 mm2",
                "Đi dọc theo đường giao thông nông thôn",
                "Địa hình xây dựng đường dây bằng phẳng",
                "Điều kiện giao thông thi công: thuận lợi",
                "thành phần địa chất chủ yếu là đất cát",
                "chiều sâu 6m  chưa thấy mực nước ngầm",
                "chiều sâu 6m chưa thấy mực nước ngầm",
            )
        ):
            _highlight_entire_paragraph(p)
            continue

        # 3. Construction crew, duration, temp road, material supply sources, water/power (Ch.3)
        if any(
            tok in txt
            for tok in (
                "Trực tiếp sản xuất",
                "Gián tiếp sản xuất",
                "Ban chỉ huy công trường",
                "Đội xây lắp được chia thành",
                "Tiến độ thực hiện thi công là 25 ngày",
                "Dự án nằm sát đường giao thông, không cần làm đường tạm",
                "Lấy tại Quảng Ngãi",
                "lấy tại Quảng Ngãi",
                "máy phát điện diesel di động",
                "mương nước dọc đường",
            )
        ):
            _highlight_entire_paragraph(p)
            continue

        # 4. Leftover sample note in Ch.4 ("vỉa hè KCN VSIP")
        if "vỉa hè KCN VSIP" in txt:
            _replace_span_in_paragraph(
                p,
                r"\(vị trí lắp đặt nằm ở vỉa hè KCN VSIP[^)]*\)",
                None,
                regex=True,
                highlight=True,
            )
            continue

        # 5. Legacy safety decision in Ch.7 ("Quyết định 279/QĐ-EVN")
        if "279/QĐ-EVN" in txt:
            _replace_span_in_paragraph(p, "Quyết định 279/QĐ-EVN", None, highlight=True)
            continue

    # Tables in TM2: highlight site-specific warehouse areas, transport distances, schedule, manpower, vehicles
    tables = doc.tables
    if len(tables) > 0:
        _highlight_table_rows(tables[0], [1])  # TBL[00]: Kho bãi 40 / 80 / 100 m2
    if len(tables) > 1:
        _highlight_table_rows(tables[1], list(range(1, len(tables[1].rows))))  # TBL[01]: Vận chuyển Quảng Ngãi 48/182km
    if len(tables) > 3:
        _highlight_table_rows(tables[3], list(range(2, len(tables[3].rows))))  # TBL[03]: Tiến độ tuần
    if len(tables) > 4:
        _highlight_table_rows(tables[4], list(range(2, len(tables[4].rows))))  # TBL[04]: Biểu đồ nhân lực
    if len(tables) > 5:
        _highlight_table_rows(tables[5], list(range(2, len(tables[5].rows))))  # TBL[05]: Xe máy thi công


# ---------------------------------------------------------------------------
# Public entry points
# ---------------------------------------------------------------------------
def build_tm1_docx_bytes(result: Dict[str, Any]) -> bytes:
    """Generate QUYỂN I.1 (Thuyết minh các giải pháp kỹ thuật) preserving 100% original Word template format."""
    if not TEMPLATE_TM1_PATH.exists():
        raise FileNotFoundError(f"Không tìm thấy file mẫu Quyển I.1 tại: {TEMPLATE_TM1_PATH}")
    doc = Document(str(TEMPLATE_TM1_PATH))
    _dedup_vml_shape_ids(doc)
    ctx = _extract_ctx(result)
    _apply_common_tba_replacements(doc, ctx)
    _update_tm1_tables(doc, ctx)
    _apply_tm1_yellow_highlights(doc, ctx)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def build_tm2_docx_bytes(result: Dict[str, Any]) -> bytes:
    """Generate QUYỂN I.2 (Tổ chức xây dựng) preserving 100% original Word template format."""
    if not TEMPLATE_TM2_PATH.exists():
        raise FileNotFoundError(f"Không tìm thấy file mẫu Quyển I.2 tại: {TEMPLATE_TM2_PATH}")
    doc = Document(str(TEMPLATE_TM2_PATH))
    _dedup_vml_shape_ids(doc)
    ctx = _extract_ctx(result)
    _apply_common_tba_replacements(doc, ctx)
    _apply_tm2_yellow_highlights(doc, ctx)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def build_bcktkt_zip_bytes(result: Dict[str, Any]) -> bytes:
    """Bundle BOTH lossless template-based Word files (TM1 + TM2) into one clean ZIP archive."""
    mba_kva = int(result["electrical"]["mba_kva"])
    tm1 = build_tm1_docx_bytes(result)
    tm2 = build_tm2_docx_bytes(result)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(f"Thuyet_minh_1-Giai_phap_ky_thuat_TBA_{mba_kva}kVA.docx", tm1)
        zf.writestr(f"Thuyet_minh_2-TCXD_TBA_{mba_kva}kVA.docx", tm2)
    return buf.getvalue()


def build_bcktkt_docx_bytes(result: Dict[str, Any], part: str = "tm1") -> bytes:
    """Unified entry point supporting part='tm1' (default), 'tm2', or 'zip'."""
    p = (part or "tm1").lower().strip()
    if p == "tm2":
        return build_tm2_docx_bytes(result)
    if p == "zip":
        return build_bcktkt_zip_bytes(result)
    return build_tm1_docx_bytes(result)
