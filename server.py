"""
SubstationCAD 3D — FastAPI Backend Server
Phần mềm thiết kế Trạm Biến Áp 3D trực quan chuẩn EVN / EVNCPC.
"""

import os
import sys
import copy
import uuid
import re
from pathlib import Path
from typing import Dict, Any, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import Response, FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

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
from engine.wage_data import get_wage_catalog_payload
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
from engine.norms_excel import (
    export_norm_template_bytes,
    parse_and_validate_norm_excel,
)
from engine.norms_loader import (
    load_norm_registry,
    save_norm_pack_to_disk,
)
from engine.legal_registry import evaluate_legal_status, get_legal_registry
from engine.preflight_validator import validate_before_export
from engine.preview_builder import build_excel_preview, build_docx_preview
from engine.wages_excel import (
    export_wage_template_excel_bytes,
    parse_and_validate_wage_excel,
)

app = FastAPI(title="SubstationCAD 3D — EVN Engineering Studio", version="1.0.0")
_PENDING_NORM_IMPORTS: Dict[str, Dict[str, Any]] = {}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1024)

SAMPLES_SVG_DIR = WEB_DIR / "assets" / "samples"


@app.get("/api/sample-svg/{sheet_id}")
def api_get_sample_svg(sheet_id: str, request: Request):
    """Serve pre-compressed authentic 2026 vector sample SVG with immutable caching."""
    import gzip

    sid = str(sheet_id or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9-]+", sid):
        raise HTTPException(status_code=400, detail="Mã tờ bản vẽ mẫu không hợp lệ")
    gz_path = SAMPLES_SVG_DIR / f"{sid}.svg.gz"
    if not gz_path.is_file():
        raise HTTPException(status_code=404, detail=f"Không tìm thấy tờ bản vẽ mẫu {sid}")

    gz_bytes = gz_path.read_bytes()
    accept_enc = (request.headers.get("accept-encoding") or "").lower()
    base_headers = {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Vary": "Accept-Encoding",
        "X-Sample-Sheet": sid,
    }
    if "gzip" in accept_enc:
        base_headers["Content-Encoding"] = "gzip"
        return Response(content=gz_bytes, media_type="image/svg+xml; charset=utf-8", headers=base_headers)
    return Response(
        content=gzip.decompress(gz_bytes),
        media_type="image/svg+xml; charset=utf-8",
        headers=base_headers,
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
        "wage_catalog": get_wage_catalog_payload(),
    }


@app.post("/api/calculate")
def api_calculate(params: Dict[str, Any]) -> Dict[str, Any]:
    return calculate_substation(params)


@app.get("/api/norms/export-template")
def api_export_norm_template(version_id: Optional[str] = None):
    reg = load_norm_registry()
    valid_ids = {v["id"] for v in reg.get("versions", [])}
    vid = version_id if (version_id and version_id in valid_ids) else reg["default_version"]
    content = export_norm_template_bytes(vid)
    fname = f"DinhMuc_Mau_SubstationCAD3D_{vid}.xlsx"
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/norms/preview-excel")
async def api_preview_norm_excel(
    file: UploadFile = File(...),
    base_version_id: Optional[str] = Form(None),
) -> Dict[str, Any]:
    name = (file.filename or "").lower()
    if not name.endswith(".xlsx"):
        return {
            "ok": False,
            "errors": ["Chỉ chấp nhận file định mức mẫu chuẩn định dạng .xlsx."],
        }
    raw = await file.read()
    res = parse_and_validate_norm_excel(raw, base_version_id=base_version_id)
    if not res.get("ok"):
        return {
            "ok": False,
            "errors": res.get("errors", ["File không hợp lệ."]),
            "base_version_id": res.get("base_version_id"),
        }
    token = uuid.uuid4().hex
    if len(_PENDING_NORM_IMPORTS) > 16:
        _PENDING_NORM_IMPORTS.pop(next(iter(_PENDING_NORM_IMPORTS)))
    _PENDING_NORM_IMPORTS[token] = {
        "pack": res["candidate_pack"],
        "diff_count": int(res.get("diff_count", 0)),
    }
    return {
        "ok": True,
        "errors": [],
        "commit_token": token,
        "base_version_id": res["base_version_id"],
        "new_version_id": res["new_version_id"],
        "diff": res["diff"],
        "diff_count": res["diff_count"],
        "summary": res["summary"],
    }


@app.post("/api/norms/commit")
def api_commit_norm_pack(payload: Dict[str, Any]) -> Dict[str, Any]:
    token = str(payload.get("commit_token") or "").strip()
    pending = _PENDING_NORM_IMPORTS.get(token) if token else None
    if pending:
        pack = pending["pack"]
        diff_count = pending["diff_count"]
    else:
        raise HTTPException(status_code=400, detail="Phiên đối chiếu định mức đã hết hạn hoặc không hợp lệ. Vui lòng chọn lại file Excel mẫu.")
    vid = str((pack.get("meta") or {}).get("id") or "").strip()
    if not re.match(r"^[a-zA-Z0-9_-]{3,40}$", vid):
        raise HTTPException(status_code=400, detail="Mã phiên bản định mức không hợp lệ.")
    try:
        norm_meta = save_norm_pack_to_disk(pack, diff_count=diff_count)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    _PENDING_NORM_IMPORTS.pop(token, None)
    return {"ok": True, "norm_meta": norm_meta, "storage": "disk"}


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


@app.get("/api/legal/registry")
def api_legal_registry():
    return {"ok": True, "documents": get_legal_registry()}


@app.get("/api/dm38/reference")
def api_dm38_reference():
    from engine.data_dm38_loader import load_dm38_reference_payload
    return load_dm38_reference_payload()


@app.post("/api/validate-export")
def api_validate_export(payload: Dict[str, Any]):
    params = payload.get("params") if (isinstance(payload, dict) and isinstance(payload.get("params"), dict)) else payload
    export_kind = str(payload.get("export_kind") or "excel") if isinstance(payload, dict) else "excel"
    result = calculate_substation(params)
    report = validate_before_export(params, result, export_kind=export_kind)
    return report


@app.get("/api/wages/export-template")
def api_export_wage_excel_template(year: Optional[int] = None):
    content = export_wage_template_excel_bytes(year_hint=year)
    y_tag = f"_{year}" if year else "_2026"
    fname = f"Mau_BangLuong_QuangNgai{y_tag}.xlsx"
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/wages/preview-excel")
async def api_preview_wage_excel(file: UploadFile = File(...)):
    raw = await file.read()
    res = parse_and_validate_wage_excel(raw, filename=file.filename or "")
    # Trả HTTP 200 kèm ok=false (giống /api/norms/preview-excel) để trình duyệt không log lỗi console 422
    # khi người dùng nạp nhầm file Excel lỗi ô; tuyệt đối không nạp nửa vời vì res['ok'] = False.
    return JSONResponse(status_code=200, content=res)


@app.post("/api/export/excel")
def api_export_excel(params: Dict[str, Any]):
    result = calculate_substation(params)
    report = validate_before_export(params, result, export_kind="excel")
    if not report["ok"]:
        return JSONResponse(status_code=422, content=report)
    content = export_excel_bytes(result)
    fname = f"DuToan_TBA_{result['electrical']['mba_kva']}kVA.xlsx"
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/preview/excel")
def api_preview_excel(params: Dict[str, Any]):
    result = calculate_substation(params)
    report = validate_before_export(params, result, export_kind="excel")
    if not report["ok"]:
        return JSONResponse(status_code=422, content=report)
    content = export_excel_bytes(result)
    prev = build_excel_preview(result, content)
    prev["warnings"] = report["warnings"]
    prev["legal_status"] = report["legal_status"]
    return JSONResponse(content=prev)


@app.post("/api/export/docx")
def api_export_docx(params: Dict[str, Any], part: str = "tm1"):
    result = calculate_substation(params)
    p = (part or "tm1").lower().strip()
    report = validate_before_export(params, result, export_kind=f"word_{p}")
    if not report["ok"]:
        return JSONResponse(status_code=422, content=report)
    kva = result["electrical"]["mba_kva"]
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


@app.post("/api/preview/docx")
def api_preview_docx(params: Dict[str, Any], part: str = "tm1"):
    result = calculate_substation(params)
    p = (part or "tm1").lower().strip()
    report = validate_before_export(params, result, export_kind=f"word_{p}")
    if not report["ok"]:
        return JSONResponse(status_code=422, content=report)
    content = export_docx_bytes(result, part=p)
    prev = build_docx_preview(result, content, part=p)
    prev["warnings"] = report["warnings"]
    prev["legal_status"] = report["legal_status"]
    return JSONResponse(content=prev)


@app.post("/api/export/load-profile-docx")
def api_export_load_profile_docx(payload: Dict[str, Any]):
    import base64
    params = payload.get("params") or payload
    result = calculate_substation(params)
    report = validate_before_export(params, result, export_kind="word_load_profile")
    if not report["ok"]:
        return JSONResponse(status_code=422, content=report)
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
    report = validate_before_export(params, result, export_kind="dxf")
    if not report["ok"]:
        return JSONResponse(status_code=422, content=report)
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
    if isinstance(payload.get("params"), dict):
        p_check = payload["params"]
        res_check = calculate_substation(p_check)
        report = validate_before_export(p_check, res_check, export_kind="pdf")
        if not report["ok"]:
            return JSONResponse(status_code=422, content=report)
    fname = payload.get("filename") or "BoBanVe_TBA_A3.pdf"
    title = payload.get("title") or "Bo Ban Ve Thiet Ke Tram Bien Ap (EVNCPC)"
    page_size = payload.get("page_size") or "a3"
    titleblock_inputs = payload.get("titleblock_inputs") if isinstance(payload.get("titleblock_inputs"), dict) else None
    content = export_drawings_pdf_bytes(svgs, title=title, page_size=page_size, titleblock_inputs=titleblock_inputs)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


def _read_local_git_sha(root: Path) -> str:
    git_dir = root / ".git"
    head_file = git_dir / "HEAD"
    if not head_file.is_file():
        return ""
    head = head_file.read_text(encoding="utf-8").strip()
    if not head.startswith("ref:"):
        return head if len(head) >= 7 else ""
    ref_rel = head.split(":", 1)[1].strip()
    ref_file = git_dir / ref_rel
    if ref_file.is_file():
        return ref_file.read_text(encoding="utf-8").strip()
    packed = git_dir / "packed-refs"
    if packed.is_file():
        for line in packed.read_text(encoding="utf-8").splitlines():
            if not line or line.startswith("#") or line.startswith("^"):
                continue
            parts = line.split(" ", 1)
            if len(parts) == 2 and parts[1].strip() == ref_rel:
                return parts[0].strip()
    return ""


def _resolve_runtime_version() -> Dict[str, Any]:
    import subprocess
    for env_key, plat in (
        ("VERCEL_GIT_COMMIT_SHA", "vercel-fastapi"),
        ("COMMIT_REF", "netlify-fastapi"),
        ("GITHUB_SHA", "github-fastapi"),
    ):
        val = (os.environ.get(env_key) or "").strip()
        if val:
            return {
                "app_version": "2.24.0",
                "commit": val[:7],
                "commit_full": val,
                "platform": plat,
                "drawings_standard": "EVNCPC/QNPC 2026 (TBA-101..TBA-139D + BS 9/2026 DZTA)",
            }
    commit_short, commit_full = "local", "local"
    try:
        commit_full = subprocess.check_output(
            ["git", "-C", str(BASE_DIR), "rev-parse", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        commit_short = commit_full[:7]
    except Exception:
        try:
            full = _read_local_git_sha(BASE_DIR)
            if full:
                commit_full = full
                commit_short = full[:7]
        except Exception:
            pass
    return {
        "app_version": "2.24.0",
        "commit": commit_short,
        "commit_full": commit_full,
        "platform": "fastapi-local",
        "drawings_standard": "EVNCPC/QNPC 2026 (TBA-101..TBA-139D + BS 9/2026 DZTA)",
    }


@app.get("/version.json")
def serve_version_json():
    return JSONResponse(
        content=_resolve_runtime_version(),
        headers={"Cache-Control": "public, max-age=0, must-revalidate"},
    )


@app.get("/")
@app.get("/index.html")
def serve_index():
    import json as _json
    ver = _resolve_runtime_version()
    short_sha = ver["commit"]
    badge_txt = f"v{ver['app_version']} · {short_sha}"
    html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'/styles\.css(?:\?v=[^"]*)?', f"/styles.css?v={short_sha}", html)
    html = re.sub(r'/js/main\.js(?:\?v=[^"]*)?', f"/js/main.js?v={short_sha}", html)
    html = re.sub(
        r'(<span id="buildVersionBadge"[^>]*>)[^<]*(</span>)',
        rf"\g<1>{badge_txt}\g<2>",
        html,
    )
    html = re.sub(
        r'(<strong id="helpBuildVersion"[^>]*>)[^<]*(</strong>)',
        rf"\g<1>{badge_txt}\g<2>",
        html,
    )
    build_script = f"<script>window.__SCAD_BUILD__={_json.dumps(ver, ensure_ascii=False)};</script>"
    html = html.replace("</head>", f"  {build_script}\n</head>", 1)
    return HTMLResponse(
        content=html,
        headers={"Cache-Control": "public, max-age=0, must-revalidate"},
    )


app.mount("/", StaticFiles(directory=str(WEB_DIR), html=True), name="web")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", "8765"))
    print(f"[SubstationCAD 3D] Running at http://127.0.0.1:{port}")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
