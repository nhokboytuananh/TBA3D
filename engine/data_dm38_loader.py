"""
Khung nạp & truy vết nguồn dữ liệu cho DATA-DM38-2026.xlsx / TT38-2026 (Giai đoạn 1).

Mục đích:
- Chuẩn hóa sẵn metadata nguồn (source_doc, effective_date, source_sheet, source_row, mã hiệu)
  tại `engine/norms/dm38_sources_meta.json`.
- TUYỆT ĐỐI KHÔNG chứa số liệu giả/ước lượng khi chưa nhận được dữ liệu thật từ file.
- Khi Giai đoạn 2 nhận được dữ liệu JSON/CSV đã chắt lọc từ Muse, có thể kiểm tra cấu trúc
  bằng `validate_dm38_records()` và đối chiếu/nạp mà không cần sửa kiến trúc app.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Tuple

META_PATH = Path(__file__).resolve().parent / "norms" / "dm38_sources_meta.json"
REF_PATH = Path(__file__).resolve().parent / "norms" / "dm38_reference_data.json"


def load_dm38_reference_payload() -> Dict[str, Any]:
    """Trả về payload đầy đủ metadata 30 sheet + dữ liệu đối chiếu DATA-DM38-2026."""
    meta = load_dm38_meta()
    ref = json.loads(REF_PATH.read_text(encoding="utf-8")) if REF_PATH.is_file() else {}
    return {
        "ok": True,
        "meta": meta,
        "reference": ref,
    }


def load_dm38_meta() -> Dict[str, Any]:
    if not META_PATH.is_file():
        return {"status": "missing_meta", "datasets": {}}
    return json.loads(META_PATH.read_text(encoding="utf-8"))


def validate_dm38_records(dataset_key: str, records: List[Dict[str, Any]]) -> Tuple[bool, List[str]]:
    """
    Kiểm tra dữ liệu chắt lọc từ một sheet trước khi đưa vào đối chiếu Giai đoạn 2.
    Mọi bản ghi BẮT BUỘC phải có truy vết nguồn (source_sheet, source_row, source_doc)
    để không bao giờ lẫn số không rõ nguồn vào app.
    """
    meta = load_dm38_meta()
    ds = (meta.get("datasets") or {}).get(dataset_key)
    if not ds:
        return False, [f"Không tìm thấy khai báo dataset '{dataset_key}' trong dm38_sources_meta.json."]
    if not isinstance(records, list) or len(records) == 0:
        return False, ["Danh sách bản ghi rỗng hoặc sai định dạng list."]

    errors: List[str] = []
    req_trace = ("source_sheet", "source_row")
    for idx, rec in enumerate(records, 1):
        if not isinstance(rec, dict):
            errors.append(f"Dòng #{idx}: bản ghi phải là object/dict.")
            continue
        for rk in req_trace:
            if rec.get(rk) in (None, ""):
                errors.append(f"Dòng #{idx}: thiếu trường truy vết nguồn bắt buộc '{rk}'.")
        if not str(rec.get("source_doc") or ds.get("source_doc") or "").strip():
            errors.append(f"Dòng #{idx}: thiếu 'source_doc' (số hiệu văn bản căn cứ).")
    return len(errors) == 0, errors


def build_trace_tag(rec: Dict[str, Any], fallback_doc: str = "TT38/2026/TT-BXD") -> str:
    doc = str(rec.get("source_doc") or fallback_doc).strip()
    eff = str(rec.get("effective_date") or "").strip()
    sh = str(rec.get("source_sheet") or "").strip()
    row = str(rec.get("source_row") or "").strip()
    loc = f"{sh}!R{row}" if sh and row else sh
    parts = [p for p in (doc, f"HL {eff}" if eff else "", loc) if p]
    return " · ".join(parts)
