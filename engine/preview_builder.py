"""
Bộ dựng dữ liệu XEM TRƯỚC (Preview) 1:1 từ CHÍNH file Excel (.xlsx) & Word (.docx) sẽ tải (Mục 5).

Đảm bảo tuyệt đối:
- KHÔNG dựng số liệu giả: đọc trực tiếp từ workbook/document sinh bởi export_excel_bytes / export_docx_bytes.
- Có kiểm tra hiệu năng: giới hạn số dòng hiển thị mỗi sheet/bảng (ghi rõ tổng số dòng và phần rút gọn).
- Đính kèm các thông tin then chốt để đối chiếu (tên công trình, địa điểm, vùng/cột, năm áp dụng,
  căn cứ pháp lý, TMĐT sau VAT, đơn giá nhân công Nhóm 1).
"""

from __future__ import annotations

import io
from typing import Any, Dict, List


def _fmt_cell_value(val: Any) -> str:
    if val is None:
        return ""
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, float):
        if abs(val - round(val)) < 1e-6:
            return f"{int(round(val)):,}".replace(",", ".")
        return f"{val:,.3f}".rstrip("0").rstrip(".").replace(",", "_").replace(".", ",").replace("_", ".")
    if isinstance(val, int):
        return f"{val:,}".replace(",", ".")
    s = str(val)
    if s.startswith("="):
        return s
    return s


def _build_meta_summary(result: Dict[str, Any]) -> Dict[str, Any]:
    inp = result.get("inputs") or {}
    elec = result.get("electrical") or {}
    bg = result.get("budget") or {}
    act = bg.get("active") or {}
    wc = bg.get("wage_context") or {}
    nm = result.get("norm_meta") or bg.get("norm_meta") or {}
    n1_rate = None
    for row in wc.get("labor_rows") or []:
        if isinstance(row, dict) and row.get("code") == "NCXD-N01-TT37":
            n1_rate = row.get("applied_rate") if row.get("applied_rate") is not None else row.get("local_default_rate")
            break
    return {
        "project_name": str(inp.get("project_name") or ""),
        "substation_name": str(inp.get("substation_name") or ""),
        "mba_kva": elec.get("mba_kva"),
        "voltage_label": str(elec.get("voltage_label") or ""),
        "location_province": str(wc.get("province_name") or inp.get("location_province") or ""),
        "location_ward": str(wc.get("ward") or inp.get("location_ward") or ""),
        "wage_region": str(wc.get("region") or ""),
        "wage_col": wc.get("col_number"),
        "wage_coeff": wc.get("special_coeff"),
        "wage_year": wc.get("year"),
        "wage_source": str(wc.get("published_short") or wc.get("published_source") or ""),
        "norm_doc": str(nm.get("short_doc") or "TT38/2026/TT-BXD"),
        "n1_labor_rate": n1_rate,
        "tmdt_after_tax": int(round(act.get("total_after_tax") or 0)),
        "tmdt_before_tax": int(round(act.get("total_before_tax") or 0)),
        "tmdt_vat": int(round(act.get("vat") or 0)),
        "survey_after_tax": int(round((bg.get("survey_cost") or {}).get("total_after_tax") or 0)),
    }


def build_excel_preview(
    result: Dict[str, Any],
    xlsx_bytes: bytes,
    max_rows_per_sheet: int = 65,
    max_cols: int = 14,
) -> Dict[str, Any]:
    """Đọc workbook đã sinh (song song data_only=True & data_only=False) để hiển thị giá trị + công thức gốc + phân loại ô."""
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=True, read_only=True)
    wb_f = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=False, read_only=False)
    sheets_out: List[Dict[str, Any]] = []
    truncated_sheets: List[str] = []

    try:
        for sname in wb.sheetnames:
            ws = wb[sname]
            ws_f = wb_f[sname]
            # DM_HaoPhi_ChiTiet (sheet 21) holds full per-code VL/NC/MTC breakdown (~295 rows): show ALL rows in preview!
            eff_max_rows = max(max_rows_per_sheet, 400) if sname == "DM_HaoPhi_ChiTiet" else max_rows_per_sheet
            all_rows: List[List[str]] = []
            all_formulas: List[List[str]] = []
            all_kinds: List[List[str]] = []
            all_row_nums: List[int] = []
            total_nonempty = 0
            max_seen_cols = 0
            for r_idx, row in enumerate(ws.iter_rows(values_only=True), 1):
                if not row:
                    continue
                if not any(v is not None and str(v).strip() != "" for v in row):
                    continue
                total_nonempty += 1
                if r_idx <= eff_max_rows + 5 and len(all_rows) < eff_max_rows:
                    trimmed = list(row[:max_cols])
                    while trimmed and (trimmed[-1] is None or str(trimmed[-1]).strip() == ""):
                        trimmed.pop()
                    if trimmed:
                        max_seen_cols = max(max_seen_cols, len(trimmed))
                        vals_row: List[str] = []
                        frms_row: List[str] = []
                        knd_row: List[str] = []
                        for c_idx, v in enumerate(trimmed, 1):
                            vals_row.append(_fmt_cell_value(v))
                            cf = ws_f.cell(r_idx, c_idx)
                            fv = cf.value
                            if isinstance(fv, str) and fv.startswith("="):
                                frms_row.append(fv)
                                knd_row.append("link" if "!" in fv else "formula")
                            else:
                                frms_row.append("")
                                fg = cf.fill.fgColor if (cf.fill and cf.fill.fill_type == "solid") else None
                                hx = (fg.rgb[-6:].upper() if (fg and fg.type == "rgb" and fg.rgb) else "")
                                knd_row.append("input" if hx == "FFF9C4" else "")
                        all_rows.append(vals_row)
                        all_formulas.append(frms_row)
                        all_kinds.append(knd_row)
                        all_row_nums.append(r_idx)
            # Pad rows to same col width for crisp table rendering
            cols_w = max(1, min(max_cols, max_seen_cols))
            rows_padded = [r + [""] * max(0, cols_w - len(r)) for r in all_rows]
            frms_padded = [r + [""] * max(0, cols_w - len(r)) for r in all_formulas]
            knds_padded = [r + [""] * max(0, cols_w - len(r)) for r in all_kinds]
            is_truncated = total_nonempty > len(rows_padded) or (ws.max_column or 0) > max_cols
            if is_truncated:
                truncated_sheets.append(sname)
            sheets_out.append({
                "name": sname,
                "total_rows": total_nonempty,
                "shown_rows": len(rows_padded),
                "total_cols": int(ws.max_column or cols_w),
                "shown_cols": cols_w,
                "truncated": is_truncated,
                "rows": rows_padded,
                "formulas": frms_padded,
                "kinds": knds_padded,
                "row_nums": all_row_nums,
            })
    finally:
        wb.close()
        wb_f.close()

    return {
        "ok": True,
        "kind": "excel",
        "filename": f"DuToan_TBA_{(result.get('electrical') or {}).get('mba_kva', 400)}kVA.xlsx",
        "file_size_bytes": len(xlsx_bytes),
        "sheet_count": len(sheets_out),
        "sheet_names": [s["name"] for s in sheets_out],
        "truncated_sheets": truncated_sheets,
        "summary": _build_meta_summary(result),
        "sheets": sheets_out,
    }


def build_docx_preview(
    result: Dict[str, Any],
    docx_bytes: bytes,
    part: str = "tm1",
    max_paragraphs: int = 120,
    max_tables: int = 12,
    max_table_rows: int = 45,
) -> Dict[str, Any]:
    """Đọc file Word (.docx) vừa sinh để hiển thị bản xem trước các đoạn & bảng chính."""
    from docx import Document

    doc = Document(io.BytesIO(docx_bytes))
    p_code = (part or "tm1").lower().strip()
    title = (
        "Thuyết minh 2 — Tổ chức xây dựng (TCXD)"
        if p_code == "tm2"
        else "Thuyết minh 1 — Giải pháp kỹ thuật & Dự toán"
    )
    fname = (
        f"Thuyet_minh_2-TCXD_TBA_{(result.get('electrical') or {}).get('mba_kva', 400)}kVA.docx"
        if p_code == "tm2"
        else f"Thuyet_minh_1-Giai_phap_ky_thuat_TBA_{(result.get('electrical') or {}).get('mba_kva', 400)}kVA.docx"
    )

    nonempty_paras = []
    total_paras = 0
    for para in doc.paragraphs:
        txt = (para.text or "").strip()
        if not txt:
            continue
        total_paras += 1
        if len(nonempty_paras) < max_paragraphs:
            style_name = str(para.style.name or "") if para.style else ""
            is_heading = (
                "heading" in style_name.lower()
                or (len(txt) < 110 and txt.isupper() and any(ch.isalpha() for ch in txt))
            )
            nonempty_paras.append({"text": txt, "is_heading": is_heading, "style": style_name})

    tables_out: List[Dict[str, Any]] = []
    total_tables = len(doc.tables)
    for t_idx, tbl in enumerate(doc.tables[:max_tables], 1):
        t_rows: List[List[str]] = []
        tot_r = len(tbl.rows)
        for row in tbl.rows[:max_table_rows]:
            cells = [" ".join((c.text or "").split()) for c in row.cells[:10]]
            if any(cells):
                t_rows.append(cells)
        if t_rows:
            tables_out.append({
                "index": t_idx,
                "total_rows": tot_r,
                "shown_rows": len(t_rows),
                "truncated": tot_r > max_table_rows,
                "rows": t_rows,
            })

    return {
        "ok": True,
        "kind": "docx",
        "part": p_code,
        "title": title,
        "filename": fname,
        "file_size_bytes": len(docx_bytes),
        "total_paragraphs": total_paras,
        "shown_paragraphs": len(nonempty_paras),
        "paragraphs_truncated": total_paras > len(nonempty_paras),
        "total_tables": total_tables,
        "shown_tables": len(tables_out),
        "tables_truncated": total_tables > len(tables_out),
        "summary": _build_meta_summary(result),
        "paragraphs": nonempty_paras,
        "tables": tables_out,
    }
