"""
Versioned Norm Data Loader — SubstationCAD 3D
Loads external JSON norm packs from `engine/norms/` so updates to future Circulars/Decrees
require ONLY adding a new JSON file and updating `registry.json` (zero calculation-logic edits).
"""

import copy
import json
import re
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Dict, List, Optional

NORMS_DIR = Path(__file__).resolve().parent / "norms"
REGISTRY_PATH = NORMS_DIR / "registry.json"

_CACHE_REGISTRY: Optional[Dict[str, Any]] = None
_CACHE_PACKS: Dict[str, Dict[str, Any]] = {}


def _excel_round(val: float, ndigits: int = 0):
    d = Decimal(str(val))
    if ndigits <= 0:
        return int(d.quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    fmt = "1." + ("0" * ndigits)
    return float(d.quantize(Decimal(fmt), rounding=ROUND_HALF_UP))


def load_norm_registry(force_reload: bool = False) -> Dict[str, Any]:
    global _CACHE_REGISTRY
    if _CACHE_REGISTRY is not None and not force_reload:
        return _CACHE_REGISTRY
    data = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    _CACHE_REGISTRY = data
    return data


def list_norm_versions() -> List[Dict[str, Any]]:
    reg = load_norm_registry()
    return copy.deepcopy(reg.get("versions", []))


def load_norm_pack(version_id: Optional[str] = None, force_reload: bool = False) -> Dict[str, Any]:
    reg = load_norm_registry(force_reload=force_reload)
    default_id = reg["default_version"]
    versions = {v["id"]: v for v in reg.get("versions", [])}
    vid = version_id if (version_id and version_id in versions) else default_id

    if vid in _CACHE_PACKS and not force_reload:
        return _CACHE_PACKS[vid]

    meta_entry = versions[vid]
    pack_path = NORMS_DIR / meta_entry["file"]
    pack = json.loads(pack_path.read_text(encoding="utf-8"))
    _CACHE_PACKS[vid] = pack
    return pack


def build_norm_meta(pack: Dict[str, Any], today: Optional[date] = None) -> Dict[str, Any]:
    reg = load_norm_registry()
    meta = pack.get("meta", {})
    stale_after = int(reg.get("stale_after_days", 365))
    ref_today = today or date.today()
    upd_str = str(meta.get("updated_date") or "")
    age_days = 0
    is_stale = False
    if upd_str:
        try:
            upd_dt = date.fromisoformat(upd_str)
            age_days = max(0, (ref_today - upd_dt).days)
            is_stale = age_days >= stale_after
        except ValueError:
            age_days = 0
            is_stale = False

    def _fmt_vn_date(iso_str: str) -> str:
        try:
            dt = date.fromisoformat(iso_str)
            return dt.strftime("%d/%m/%Y")
        except Exception:
            return iso_str

    return {
        "version_id": meta.get("id", reg["default_version"]),
        "app_version": reg.get("app_version", "2.4.0"),
        "default_version": reg["default_version"],
        "label": meta.get("label", ""),
        "short_doc": meta.get("short_doc", meta.get("doc_no", "")),
        "doc_no": meta.get("doc_no", ""),
        "issued_date": meta.get("issued_date", ""),
        "issued_date_vn": _fmt_vn_date(meta.get("issued_date", "")),
        "effective_date": meta.get("effective_date", ""),
        "effective_date_vn": _fmt_vn_date(meta.get("effective_date", "")),
        "updated_date": upd_str,
        "updated_date_vn": _fmt_vn_date(upd_str),
        "status": meta.get("status", "active"),
        "is_latest": bool(meta.get("is_latest", False)),
        "is_stale": is_stale,
        "age_days": age_days,
        "stale_after_days": stale_after,
        "summary": meta.get("summary", ""),
        "sources": copy.deepcopy(meta.get("sources", [])),
        "changelog": copy.deepcopy(meta.get("changelog", [])),
        "available_versions": [
            {
                "id": v["id"],
                "label": v["label"],
                "short_doc": v.get("short_doc", v["doc_no"]),
                "status": v.get("status", "active"),
                "is_latest": bool(v.get("is_latest", False)),
                "updated_date": v.get("updated_date", ""),
                "updated_date_vn": _fmt_vn_date(v.get("updated_date", "")),
                "effective_date_vn": _fmt_vn_date(v.get("effective_date", "")),
            }
            for v in reg.get("versions", [])
        ],
        "update_workflow": list(reg.get("update_workflow", [])),
        "cost_coefficients": copy.deepcopy(pack.get("cost_coefficients", {})),
    }


def interp_norm_rate(val_ty: float, thresholds: List[float], rates: List[float]) -> float:
    """Nội suy tuyến tính định mức tỷ lệ (%) theo mốc bảng tra (ROUND 3 chữ số thập phân)."""
    if val_ty <= thresholds[0]:
        return rates[0]
    if val_ty >= thresholds[-1]:
        return rates[-1]
    for i in range(len(thresholds) - 1):
        x0, x1 = thresholds[i], thresholds[i + 1]
        y0, y1 = rates[i], rates[i + 1]
        if x0 <= val_ty <= x1:
            return _excel_round(y0 - (y0 - y1) / (x1 - x0) * (val_ty - x0), 3)
    return rates[-1]


def save_norm_pack_to_disk(pack: Dict[str, Any], diff_count: int = 0) -> Dict[str, Any]:
    """
    Persist a validated candidate norm pack as a NEW versioned JSON file on disk,
    mark it as default/latest in registry.json (keeping ALL prior versions intact for rollback),
    and append an entry to CHANGELOG.md.
    """
    meta = pack["meta"]
    vid = str(meta.get("id") or "").strip()
    if not re.match(r"^[a-zA-Z0-9_-]{3,40}$", vid):
        raise ValueError(f"Mã phiên bản không hợp lệ: '{vid}'")
    pack_filename = f"{vid}.json"
    pack_path = (NORMS_DIR / pack_filename).resolve()
    if pack_path.parent != NORMS_DIR.resolve():
        raise ValueError("Đường dẫn phiên bản định mức không hợp lệ.")

    reg = load_norm_registry(force_reload=True)
    existing_ids = {v["id"] for v in reg.get("versions", [])}
    if vid in existing_ids or pack_path.exists():
        raise ValueError(f"Phiên bản '{vid}' đã tồn tại — không ghi đè để bảo toàn lịch sử quay lui.")
    # Mark existing versions as non-latest (preserve archived/old versions completely)
    for v in reg.get("versions", []):
        v["is_latest"] = False
        if v["id"] == reg.get("default_version") and v.get("status") == "active":
            v["status"] = "previous"

    # Write new JSON pack
    pack_path.write_text(json.dumps(pack, ensure_ascii=False, indent=2), encoding="utf-8")

    # Prepend new version to registry so newest appears first in selector
    new_entry = {
        "id": vid,
        "label": meta["label"],
        "short_doc": meta["short_doc"],
        "doc_no": meta["doc_no"],
        "issued_date": meta["issued_date"],
        "effective_date": meta["effective_date"],
        "updated_date": meta["updated_date"],
        "status": "active",
        "is_latest": True,
        "file": pack_filename,
    }
    reg["versions"] = [new_entry] + [v for v in reg.get("versions", []) if v["id"] != vid]
    reg["default_version"] = vid
    REGISTRY_PATH.write_text(json.dumps(reg, ensure_ascii=False, indent=2), encoding="utf-8")

    # Append to CHANGELOG.md
    cl_path = NORMS_DIR / "CHANGELOG.md"
    if cl_path.exists():
        import_dt = date.today().strftime("%d/%m/%Y")
        note_line = (
            f"\n- **{vid}** *(Nhập từ Excel mẫu ngày {import_dt}, {diff_count} ô thay đổi, cập nhật {meta['updated_date']})*:\n"
            f"  - Căn cứ: {meta['doc_no']} (BH {meta['issued_date']}, HL {meta['effective_date']}).\n"
            f"  - {meta.get('summary', '')}\n"
        )
        txt = cl_path.read_text(encoding="utf-8")
        marker = "## Lịch sử phiên bản\n"
        if marker in txt:
            txt = txt.replace(marker, marker + note_line, 1)
        else:
            txt += "\n" + note_line
        cl_path.write_text(txt, encoding="utf-8")

    # Refresh cache cleanly
    global _CACHE_REGISTRY
    _CACHE_REGISTRY = None
    _CACHE_PACKS.clear()
    fresh_pack = load_norm_pack(vid, force_reload=True)
    return build_norm_meta(fresh_pack)

