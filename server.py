"""
SubstationCAD 3D — FastAPI Backend Server
Phần mềm thiết kế Trạm Biến Áp 3D trực quan chuẩn EVN / EVNCPC.
"""

import os
import sys
import copy
from pathlib import Path
from typing import Dict, Any
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import Response, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

BASE_DIR = Path(__file__).resolve().parent
WORKSPACE_DIR = BASE_DIR.parent
WEB_DIR = BASE_DIR / "web"

sys.path.insert(0, str(BASE_DIR))
_PYLIBS_DIR = BASE_DIR / ".pylibs"
if _PYLIBS_DIR.exists() and str(_PYLIBS_DIR) not in sys.path:
    sys.path.insert(0, str(_PYLIBS_DIR))

from engine.catalog import (
    PROJECT_PRESETS,
    MBA_CATALOG,
    POLE_SPECS,
    POLE_CAP_CATALOG,
    APPROACH_WIRE_CATALOG,
    CROSSARM_CATALOG,
    FOUNDATION_CATALOG,
    GROUNDING_CATALOG,
)
from engine.calculator import calculate_substation
from engine.parsers import (
    parse_pdf_bytes,
    parse_xlsx_bytes,
    parse_xls_bytes,
    parse_docx_bytes,
    parse_json_bytes,
)
from engine.exporters import (
    export_excel_bytes,
    export_docx_bytes,
    export_load_profile_docx_bytes,
    export_dxf_bytes,
    export_drawings_pdf_bytes,
)

app = FastAPI(title="SubstationCAD 3D — EVN Engineering Studio", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/catalog")
def get_catalog() -> Dict[str, Any]:
    return {
        "presets": PROJECT_PRESETS,
        "mba_kvas": sorted(MBA_CATALOG.keys()),
        "pole_specs": POLE_SPECS,
        "pole_caps": POLE_CAP_CATALOG,
        "approach_wires": APPROACH_WIRE_CATALOG,
        "crossarms": CROSSARM_CATALOG,
        "foundations": FOUNDATION_CATALOG,
        "groundings": GROUNDING_CATALOG,
    }


@app.post("/api/calculate")
def api_calculate(params: Dict[str, Any]) -> Dict[str, Any]:
    return calculate_substation(params)


@app.post("/api/import-file")
async def api_import_file(file: UploadFile = File(...)) -> Dict[str, Any]:
    data = await file.read()
    name = (file.filename or "file").lower()
    try:
        if name.endswith(".pdf"):
            params = parse_pdf_bytes(data, file.filename or "uploaded.pdf")
        elif name.endswith(".xlsx"):
            params = parse_xlsx_bytes(data, file.filename or "uploaded.xlsx")
        elif name.endswith(".xls"):
            params = parse_xls_bytes(data, file.filename or "uploaded.xls")
        elif name.endswith(".docx"):
            params = parse_docx_bytes(data, file.filename or "uploaded.docx")
        elif name.endswith(".json"):
            params = parse_json_bytes(data)
        else:
            raise HTTPException(status_code=400, detail="Chỉ hỗ trợ định dạng .pdf, .xlsx, .xls, .docx hoặc .json")
        return calculate_substation(params)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Lỗi đọc file thiết kế: {exc}")


@app.post("/api/export/excel")
def api_export_excel(params: Dict[str, Any]):
    result = calculate_substation(params)
    content = export_excel_bytes(result)
    fname = f"DuToan_TBA_{result['electrical']['mba_kva']}kVA.xlsx"
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/export/docx")
def api_export_docx(params: Dict[str, Any], part: str = "tm1"):
    result = calculate_substation(params)
    kva = result["electrical"]["mba_kva"]
    p = (part or "tm1").lower().strip()
    content = export_docx_bytes(result, part=p)
    if p == "zip":
        fname = f"HoSo_ThuyetMinh_BCKTKT_TBA_{kva}kVA.zip"
        return Response(
            content=content,
            media_type="application/zip",
            headers={"Content-Disposition": f'attachment; filename="{fname}"'},
        )
    fname = (
        f"Thuyet_minh_2-TCXD_TBA_{kva}kVA.docx"
        if p == "tm2"
        else f"Thuyet_minh_1-Giai_phap_ky_thuat_TBA_{kva}kVA.docx"
    )
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/export/load-profile-docx")
def api_export_load_profile_docx(payload: Dict[str, Any]):
    import base64
    params = payload.get("params") or payload
    result = calculate_substation(params)
    kva = result["electrical"]["mba_kva"]
    b64_main = payload.get("chart_main_png_b64") or ""
    b64_trial = payload.get("chart_trial_png_b64") or ""
    png_main = base64.b64decode(b64_main.split(",")[-1]) if b64_main else None
    png_trial = base64.b64decode(b64_trial.split(",")[-1]) if b64_trial else None
    content = export_load_profile_docx_bytes(result, chart_main_png=png_main, chart_trial_png=png_trial)
    fname = f"HoSo_BieuDoPhuTai_M04_TBA_{kva}kVA.docx"
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/export/dxf")
def api_export_dxf(payload: Dict[str, Any]):
    params = payload.get("params") if (isinstance(payload, dict) and isinstance(payload.get("params"), dict)) else payload
    svgs = payload.get("svgs") if isinstance(payload, dict) else None
    result = calculate_substation(params)
    content = export_dxf_bytes(result, svg_pages=svgs)
    fname = (payload.get("filename") if isinstance(payload, dict) else None) or f"BanVe_TBA_{result['electrical']['mba_kva']}kVA.dxf"
    return Response(
        content=content,
        media_type="application/dxf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/export/pdf-drawings")
def api_export_pdf_drawings(payload: Dict[str, Any]):
    svgs = payload.get("svgs") or []
    if not svgs:
        raise HTTPException(status_code=400, detail="Không có trang bản vẽ SVG để xuất PDF")
    fname = payload.get("filename") or "BoBanVe_TBA_A3.pdf"
    title = payload.get("title") or "Bo Ban Ve Thiet Ke Tram Bien Ap (EVNCPC)"
    page_size = payload.get("page_size") or "a3"
    content = export_drawings_pdf_bytes(svgs, title=title, page_size=page_size)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.get("/")
def serve_index():
    return FileResponse(WEB_DIR / "index.html")


app.mount("/", StaticFiles(directory=str(WEB_DIR), html=True), name="web")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", "8765"))
    print(f"[SubstationCAD 3D] Running at http://127.0.0.1:{port}")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
