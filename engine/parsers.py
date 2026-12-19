"""
Parsers to import substation design parameters directly from:
1. EVN/EVNCPC BCKTKT PDF files (PyMuPDF + pdfplumber)
2. EVN/EVNCPC Excel Estimate workbooks (.xlsx via openpyxl/calamine, legacy .xls via xlrd)
3. EVN/EVNCPC Word BCKTKT specifications (.docx via python-docx)
4. Saved SubstationCAD 3D JSON project files
"""

import copy
import io
import json
import re
import sys
from pathlib import Path
from typing import Dict, Any, List

_PYLIBS_DIR = Path(__file__).resolve().parent.parent / ".pylibs"
if _PYLIBS_DIR.exists() and str(_PYLIBS_DIR) not in sys.path:
    sys.path.insert(0, str(_PYLIBS_DIR))

try:
    import fitz
except Exception:
    fitz = None

try:
    import openpyxl
except Exception:
    openpyxl = None

from .catalog import PROJECT_PRESETS, MBA_CATALOG, migrate_legacy_transport_params

try:
    import xlrd  # Installed on Drive D (.pylibs)
except Exception:
    xlrd = None

try:
    from docx import Document as DocxDocument
except Exception:
    DocxDocument = None


def _base_template() -> Dict[str, Any]:
    return copy.deepcopy(PROJECT_PRESETS["tram_treo_1cot_160"])


def _extract_params_from_text(front_text: str, full_text: str, filename: str, source_tag: str) -> Dict[str, Any]:
    """Unified EVN / EVNCPC technical parameter extractor across PDF, XLSX, XLS, DOCX."""
    params = _base_template()
    params["preset_id"] = f"imported_{source_tag}"
    params["preset_label"] = f"Nhập từ {source_tag.upper()}: {filename}"

    # Project code
    m_code = re.search(r"SỐ\s*HIỆU\s*[:\-]?\s*([0-9A-Za-z\-/\.]+)", front_text, re.IGNORECASE)
    if m_code:
        params["project_code"] = m_code.group(1).strip()

    # Project name
    m_proj = re.search(r"CÔNG\s+TRÌNH\s*[:\-]?\s*[“\"]?([^\n\|”\"]{8,140})[”\"]?", front_text, re.IGNORECASE)
    if m_proj:
        cand_proj = re.sub(r"\s+", " ", m_proj.group(1)).strip(" .:-")
        if len(cand_proj) >= 8:
            params["project_name"] = cand_proj

    # Substation name (ignore Vietnamese prose like "TBA với công suất...", "TBA mới...")
    _prose_stops = {"VỚI", "MỚI", "HIỆN", "XÂY", "LẮP", "CÔNG", "SUẤT", "PHÂN", "PHỐI", "ĐƯỢC", "LÀ", "CÓ", "GỒM", "KIỂU", "TREO", "GIÀN", "BỆT", "TẠI", "CỦA", "THEO", "ĐẤU", "TRÊN", "TRONG"}
    for m_tba in re.finditer(r"TBA\s+([A-ZÀ-Ỹa-zà-ỹ0-9\s\-]{3,42})", front_text):
        cand = m_tba.group(1).strip().split("\n")[0].split("|")[0].split(",")[0].strip(".,;:- ")
        words = cand.upper().split()
        if len(cand) >= 3 and not cand[0].isdigit() and words and words[0] not in _prose_stops:
            params["substation_name"] = f"TBA {' '.join(words[:5])}"
            break

    # Dual voltage 35(22)/0,4kV or single voltage 22/0,4kV / 35/0,4kV
    if re.search(r"35\s*\(\s*22\s*\)\s*/\s*0[,\.]4\s*kV|LA[\-\s]*48\s*kV", full_text, re.IGNORECASE):
        params["voltage_hv_kv"] = 35.0
        params["dual_voltage"] = True
    else:
        m_v = re.search(r"(22|35)\s*/\s*0[,\.]4\s*kV", full_text, re.IGNORECASE)
        if m_v:
            params["voltage_hv_kv"] = float(m_v.group(1))
            params["dual_voltage"] = False

    # kVA rating (handles "320kVA", "-320kVA", "- 320 kVA", "35 (22)/0,4 kV -320kVA")
    m_kva = re.search(
        r"(?:^|[\s\-/])(50|75|100|160|180|250|320|400|560|630|750|1000|1250|1600)\s*kVA\b",
        full_text,
        re.IGNORECASE,
    )
    if m_kva:
        kva_val = int(m_kva.group(1))
        if kva_val in MBA_CATALOG:
            params["mba_kva"] = kva_val
            params["auto_select_mba"] = False

    # Core type
    if re.search(r"amophous|amorphous|vô\s*định\s*hình", full_text, re.IGNORECASE):
        params["core_type"] = "amorphous"
    elif re.search(r"tôn\s*silic", full_text, re.IGNORECASE):
        params["core_type"] = "silicon"

    # Feeder & pole number
    m_xt = re.search(r"xuất\s*tuyến\s*([0-9]{3}\s*/?\s*[A-ZÀ-Ỹ]{2,8})", full_text, re.IGNORECASE)
    if m_xt:
        params["feeder_name"] = m_xt.group(1).replace("/", "").replace(" ", "").upper()
    m_pole_num = re.search(r"cột\s*số\s*([0-9A-Za-z\-/]+)", full_text, re.IGNORECASE)
    if m_pole_num:
        params["pole_number"] = m_pole_num.group(1).strip(".,;:")

    # Pole height
    m_btlt = re.search(r"BTLT[\-\s]*(8[,\.]5|10[,\.]5|10|12|14|16|18|20)", full_text, re.IGNORECASE)
    if m_btlt:
        h = m_btlt.group(1).replace(",", ".")
        params["pole_type"] = f"BTLT-{h}"

    # Station structural type (including 2026 16m double transverse pole!)
    if re.search(r"kiosk|trạm\s*bệt|hợp\s*bộ", front_text, re.IGNORECASE):
        params["station_type"] = "bet_kiosk"
        params["foundation_type"] = "BE-TRAM-KIOSK"
    elif re.search(r"XĐMBA[\-\s]*2|XD[\-\s]*FCO[\-\s]*16|cột\s*đôi\s*ngang|BTLT[\-\s]*16.*cột\s*đôi", full_text, re.IGNORECASE):
        params["station_type"] = "treo_cot_doi_ngang_16m"
        params["pole_type"] = "BTLT-16"
        params["foundation_type"] = "MTD-5"
        params["elevation_mba_m"] = 4.0
        params["elevation_fco_m"] = 10.7
        params["elevation_la_m"] = 7.5
        params["elevation_cabinet_m"] = 1.5
    elif re.search(r"trạm\s*giàn|sàn\s*thao\s*tác", front_text, re.IGNORECASE):
        params["station_type"] = "gian_2cot"
        params["foundation_type"] = "MTD-5"
    elif re.search(r"2\s*cột|hình\s*II|cột\s*đôi", full_text, re.IGNORECASE):
        if params.get("pole_type") == "BTLT-16":
            params["station_type"] = "treo_cot_doi_ngang_16m"
            params["elevation_fco_m"] = 10.7
            params["elevation_la_m"] = 7.5
        else:
            params["station_type"] = "treo_2cot_hinh2"
        params["foundation_type"] = "MTD-5"
    elif re.search(r"1\s*cột|cột\s*đơn", full_text, re.IGNORECASE):
        params["station_type"] = "treo_1cot"

    # LA mounting: direct on MBA lid via TĐ-CSV bracket vs separate crossarm
    if re.search(r"TĐ[\-\s]*CSV|TD[\-\s]*CSV|gắn\s*trên\s*nắp\s*(máy|MBA)|bắt\s*trực\s*tiếp.*MBA", full_text, re.IGNORECASE):
        params["la_mount"] = "mba_lid"
    elif params["station_type"] == "treo_cot_doi_ngang_16m":
        params["la_mount"] = "mba_lid"

    # Ksd, Kdt, Cos phi
    m_ksd = re.search(r"Ksd\s*[:=]?\s*(0[,\.]\d+)", full_text, re.IGNORECASE)
    if m_ksd:
        params["ksd"] = float(m_ksd.group(1).replace(",", "."))
    m_kdt = re.search(r"Kđt\s*[:=]?\s*(0[,\.]\d+)", full_text, re.IGNORECASE)
    if m_kdt:
        params["kdt"] = float(m_kdt.group(1).replace(",", "."))
    m_cos = re.search(r"Cos\s*[φϕ]\s*[:=]?\s*(0[,\.]\d+)", full_text, re.IGNORECASE)
    if m_cos:
        params["cos_phi"] = float(m_cos.group(1).replace(",", "."))

    # Wind pressure
    m_wind = re.search(r"(\d{2,3})\s*daN\s*/\s*m2", full_text, re.IGNORECASE)
    if m_wind:
        params["wind_pressure_dan"] = float(m_wind.group(1))

    # Grounding (including RL-40, RL-4C, LR-6/8/10/12, SHARED)
    if re.search(r"\bRL[\-\s]*40\b|40\s*cọc", full_text, re.IGNORECASE):
        params["grounding_type"] = "RL-40"
        params["soil_resistivity"] = 250.0
    elif re.search(r"\bRL[\-\s]*4C?\b|4\s*cọc", full_text, re.IGNORECASE):
        params["grounding_type"] = "RL-4C"
    elif re.search(r"dùng\s*chung\s*hệ\s*thống\s*nối\s*đất", full_text, re.IGNORECASE):
        params["grounding_type"] = "SHARED"
    else:
        m_lr = re.search(r"LR[\-\s]*(6|8|10|12)", full_text, re.IGNORECASE)
        if m_lr:
            params["grounding_type"] = f"LR-{m_lr.group(1)}"

    # Hotline, inventory stock, pole cap & approach span
    params["hotline_construction"] = bool(re.search(r"hotline", full_text, re.IGNORECASE))
    params["use_inventory_stock"] = bool(re.search(r"vật\s*tư\s*tồn\s*kho|tận\s*dụng\s*vttb\s*tồn\s*kho", full_text, re.IGNORECASE))
    if re.search(r"chụp\s*đầu\s*cột|nối\s*dài\s*(đầu|ngọn)\s*cột", full_text, re.IGNORECASE):
        params["pole_cap_enabled"] = True
        m_cap = re.search(r"chụp\s*đầu\s*cột[^0-9]{0,20}(\d+(?:[,\.]\d+)?)\s*m", full_text, re.IGNORECASE)
        if m_cap:
            params["pole_cap_height_m"] = float(m_cap.group(1).replace(",", "."))
    if re.search(r"trụ\s*(điện\s*)?gần\s*nhất|nhánh\s*rẽ\s*trung\s*áp", full_text, re.IGNORECASE):
        params["has_approach_span"] = True

    # Scale default loads reasonably when kVA was detected but no load table parsed
    target_pld = round(params["mba_kva"] * 0.72 / max(0.5, params["ksd"] * params["kdt"]), 0)
    params["loads"] = [
        {"name": "Phụ tải tổng hợp từ hồ sơ nhập", "unit": "Nhóm", "qty": 1, "p_dm_kw": max(40.0, target_pld)}
    ]
    return params


def parse_pdf_text(front_text: str, tail_text: str = "", filename: str = "uploaded.pdf") -> Dict[str, Any]:
    """Extract substation parameters and load table from already-extracted PDF text (works in Pyodide/browser too)."""
    combined = (front_text or "") + "\n" + (tail_text or "")
    params = _extract_params_from_text(front_text or combined, combined, filename, "pdf")

    # Extract explicit load rows if recognizable pattern exists
    extracted_loads: List[Dict[str, Any]] = []
    lines = [l.strip() for l in (front_text or "").splitlines() if l.strip()]
    for i in range(len(lines) - 5):
        if lines[i].isdigit() and 1 <= int(lines[i]) <= 20:
            unit_cand = lines[i + 2].lower()
            if unit_cand in ("máy", "bộ", "cụm", "hệ thống", "dây chuyền", "cái"):
                try:
                    qty = float(lines[i + 3].replace(",", "."))
                    pdm = float(lines[i + 4].replace(",", "."))
                    pld = float(lines[i + 5].replace(",", "."))
                    if abs(qty * pdm - pld) <= max(1.0, pld * 0.05) and pdm > 0:
                        extracted_loads.append({
                            "name": lines[i + 1],
                            "unit": lines[i + 2],
                            "qty": qty,
                            "p_dm_kw": pdm,
                        })
                except ValueError:
                    pass
    if extracted_loads:
        params["loads"] = extracted_loads
    return params


def parse_pdf_bytes(data: bytes, filename: str = "uploaded.pdf") -> Dict[str, Any]:
    """Extract substation parameters and load table from an EVN BCKTKT PDF."""
    try:
        import fitz as _fitz
    except Exception as exc:
        raise RuntimeError("Thiếu thư viện PyMuPDF (fitz) để đọc PDF phía server") from exc
    doc = _fitz.open(stream=data, filetype="pdf")
    front_text = "\n".join(doc[i].get_text("text") for i in range(min(len(doc), 30)))
    tail_text = "\n".join(doc[i].get_text("text") for i in range(max(0, len(doc) - 30), len(doc)))
    doc.close()
    return parse_pdf_text(front_text, tail_text, filename)


def parse_xlsx_bytes(data: bytes, filename: str = "uploaded.xlsx") -> Dict[str, Any]:
    """Extract substation parameters from an EVNCPC Excel estimate workbook (.xlsx)."""
    try:
        import openpyxl as _openpyxl
    except Exception as exc:
        raise RuntimeError("Thiếu thư viện openpyxl để đọc file .xlsx") from exc
    wb = _openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    priority_sheets = [
        "TDT", "Tong hop", "TB", "XD", "MS-LD", "Gia VTTB", "Gia_VTTB",
        "TL xa", "TL_xa", "ctiet mong-tdia", "Thong_so_thiet_ke", "Bang_phu_tai",
    ]
    front_chunks: List[str] = []
    all_chunks: List[str] = []

    target_names = [s for s in wb.sheetnames if s in priority_sheets] or wb.sheetnames[:10]
    for sname in target_names:
        ws = wb[sname]
        for r_idx, row in enumerate(ws.iter_rows(values_only=True), 1):
            vals = [str(v).strip() for v in row[:12] if v is not None and str(v).strip()]
            if vals:
                line = " | ".join(vals)
                all_chunks.append(line)
                if sname in ("TDT", "Tong hop", "Thong_so_thiet_ke") and r_idx <= 45:
                    front_chunks.append(line)
            if r_idx > 450:
                break

    wb.close()
    front_text = "\n".join(front_chunks) or "\n".join(all_chunks[:40])
    full_text = "\n".join(all_chunks)
    return _extract_params_from_text(front_text, full_text, filename, "xlsx")


def parse_xls_bytes(data: bytes, filename: str = "uploaded.xls") -> Dict[str, Any]:
    """Extract substation / PTKTTC parameters from a legacy Excel 97-2003 (.xls) file via xlrd."""
    try:
        import xlrd as _xlrd
    except Exception as exc:
        raise RuntimeError("Thiếu thư viện xlrd để đọc file .xls") from exc
    book = _xlrd.open_workbook(file_contents=data)
    front_chunks: List[str] = []
    all_chunks: List[str] = []
    for s_idx in range(min(book.nsheets, 12)):
        sh = book.sheet_by_index(s_idx)
        for r in range(min(sh.nrows, 140)):
            vals = [str(sh.cell_value(r, c)).strip() for c in range(min(sh.ncols, 12))]
            vals = [v for v in vals if v]
            if vals:
                line = " | ".join(vals)
                all_chunks.append(line)
                if s_idx <= 1 and r <= 35:
                    front_chunks.append(line)
    front_text = "\n".join(front_chunks) or "\n".join(all_chunks[:35])
    return _extract_params_from_text(front_text, "\n".join(all_chunks), filename, "xls")


def parse_docx_bytes(data: bytes, filename: str = "uploaded.docx") -> Dict[str, Any]:
    """Extract substation design parameters from a Word BCKTKT (.docx) file."""
    try:
        from docx import Document as _DocxDocument
    except Exception as exc:
        raise RuntimeError("Thiếu thư viện python-docx để đọc file .docx") from exc
    doc = _DocxDocument(io.BytesIO(data))
    chunks: List[str] = []
    for p in doc.paragraphs:
        if p.text and p.text.strip():
            chunks.append(p.text.strip())
    for tbl in doc.tables[:20]:
        for row in tbl.rows[:60]:
            vals = [c.text.strip().replace("\n", " ") for c in row.cells if c.text and c.text.strip()]
            if vals:
                chunks.append(" | ".join(vals))
    front_text = "\n".join(chunks[:60])
    full_text = "\n".join(chunks)
    return _extract_params_from_text(front_text, full_text, filename, "docx")


def parse_json_bytes(data: bytes) -> Dict[str, Any]:
    raw = json.loads(data.decode("utf-8"))
    params = _base_template()
    if isinstance(raw, dict):
        if "inputs" in raw and isinstance(raw["inputs"], dict):
            payload = raw["inputs"]
        elif "params" in raw and isinstance(raw["params"], dict):
            payload = raw["params"]
        else:
            payload = raw
        params.update(migrate_legacy_transport_params(payload))
    return migrate_legacy_transport_params(params)
