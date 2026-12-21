"""
Bộ nạp & kiểm định bảng đơn giá nhân công theo NĂM / VĂN BẢN (cập nhật hằng năm).

Kiến trúc:
- Bảng chính thức lưu tách biệt tại `engine/wages/`:
    • `registry.json`        — danh mục bảng lương theo (province_id, year, doc_no, effective_date)
    • `qn_2026_cv4895.json`  — bảng CV 4895/SXD-KTVL ngày 01/07/2026 (14 nhóm × 4 cột [4]/[5]/[6]/[7])
- Khi Sở Xây dựng ban hành bảng lương năm mới (vd 2027), KHÔNG cần sửa logic tính:
    • Nạp file JSON bảng lương năm mới trực tiếp trên giao diện (lưu phiên/localStorage, gửi kèm
      `custom_wage_tables` xuống backend/Excel/Word), HOẶC
    • Thêm file JSON mới vào `engine/wages/` và khai báo trong `engine/wages/registry.json`.
"""

from __future__ import annotations

import copy
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

WAGES_DIR = Path(__file__).resolve().parent / "wages"
REGISTRY_PATH = WAGES_DIR / "registry.json"

_CACHE_REGISTRY: Optional[Dict[str, Any]] = None
_CACHE_PACKS: Dict[str, Dict[str, Any]] = {}


def load_wage_registry(force_reload: bool = False) -> Dict[str, Any]:
    global _CACHE_REGISTRY
    if _CACHE_REGISTRY is not None and not force_reload:
        return copy.deepcopy(_CACHE_REGISTRY)
    if not REGISTRY_PATH.exists():
        return {"update_cycle": "annual", "tables": []}
    with REGISTRY_PATH.open("r", encoding="utf-8") as f:
        data = json.load(f)
    _CACHE_REGISTRY = data
    return copy.deepcopy(data)


def load_wage_pack_by_id(pack_id: str) -> Optional[Dict[str, Any]]:
    if pack_id in _CACHE_PACKS:
        return copy.deepcopy(_CACHE_PACKS[pack_id])
    reg = load_wage_registry()
    for entry in reg.get("tables", []):
        if entry.get("id") == pack_id:
            fpath = WAGES_DIR / str(entry.get("file") or "")
            if fpath.exists():
                with fpath.open("r", encoding="utf-8") as f:
                    pack = json.load(f)
                _CACHE_PACKS[pack_id] = pack
                return copy.deepcopy(pack)
    return None


def validate_custom_wage_pack(pack: Any) -> Tuple[bool, List[str], Optional[Dict[str, Any]]]:
    """Kiểm định schema tối thiểu của file JSON bảng lương năm mới do người dùng nạp."""
    errs: List[str] = []
    if not isinstance(pack, dict):
        return False, ["File JSON bảng lương phải là object {...}."], None
    meta = pack.get("meta")
    if not isinstance(meta, dict):
        return False, ["Thiếu mục 'meta' (province_id, year, doc_no, effective_date)."], None
    prov_id = str(meta.get("province_id") or "").strip().lower()
    if not prov_id:
        errs.append("Thiếu meta.province_id (ví dụ: 'quang_ngai').")
    try:
        year = int(meta.get("year"))
        if year < 2020 or year > 2100:
            errs.append(f"meta.year không hợp lệ: {year} (phải nằm trong 2020..2100).")
    except Exception:
        errs.append("Thiếu hoặc sai định dạng meta.year (số nguyên, ví dụ: 2027).")
        year = 0
    doc_no = str(meta.get("doc_no") or "").strip()
    if not doc_no:
        errs.append("Thiếu meta.doc_no (số hiệu văn bản công bố bảng lương).")
    eff = str(meta.get("effective_date") or "").strip()
    if not eff:
        errs.append("Thiếu meta.effective_date (ngày hiệu lực, ví dụ: 01/01/2027).")

    cols = pack.get("columns")
    if not isinstance(cols, dict) or not cols:
        errs.append("Thiếu mục 'columns' chứa các cột giá đơn giá nhân công.")
    else:
        for ck, cobj in cols.items():
            if not isinstance(cobj, dict) or not isinstance(cobj.get("rates"), dict):
                errs.append(f"Cột '{ck}' thiếu trường 'rates'.")
                continue
            for code, val in cobj["rates"].items():
                if val is None:
                    continue
                if isinstance(val, bool) or not isinstance(val, (int, float)) or not math.isfinite(val) or val < 0:
                    errs.append(f"Đơn giá không hợp lệ tại {ck}.rates.{code}: {val!r}.")

    if errs:
        return False, errs, None

    norm_pack = copy.deepcopy(pack)
    norm_pack["meta"]["province_id"] = prov_id
    norm_pack["meta"]["year"] = year
    norm_pack["meta"]["doc_no"] = doc_no
    norm_pack["meta"]["effective_date"] = eff
    if not norm_pack["meta"].get("short_doc"):
        norm_pack["meta"]["short_doc"] = doc_no
    if not norm_pack["meta"].get("id"):
        norm_pack["meta"]["id"] = f"{prov_id}_{year}_custom"
    norm_pack["meta"]["is_custom_loaded"] = True
    return True, [], norm_pack


def resolve_annual_wage_pack(
    province_id: str,
    year: int,
    custom_wage_tables: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Tìm bảng lương đúng theo `(province_id, year)`:
      1. Ưu tiên bảng do người dùng nạp qua `custom_wage_tables` nếu khớp tỉnh & năm.
      2. Tiếp theo tìm trong `engine/wages/registry.json`.
      3. Nếu năm chọn vượt/khác năm đã nạp: trả về bảng gần nhất trước đó để làm tham chiếu
         tạm, đồng thời đặt `exact_year_match = False` để engine/UI/Excel CẢNH BÁO RÕ.
    """
    prov = str(province_id or "quang_ngai").strip().lower()
    yr = int(year or 2026)

    available_for_prov: List[Dict[str, Any]] = []
    reg = load_wage_registry()
    for entry in reg.get("tables", []):
        if str(entry.get("province_id") or "").lower() == prov:
            available_for_prov.append({
                "id": entry.get("id"),
                "year": int(entry.get("year") or 0),
                "doc_no": entry.get("doc_no") or "",
                "short_doc": entry.get("short_doc") or entry.get("doc_no") or "",
                "effective_date": entry.get("effective_date") or "",
                "is_custom": False,
                "source": "registry",
            })

    # Merge validated custom tables (overwrite same year if user imported an updated table for that year)
    custom_by_year: Dict[int, Dict[str, Any]] = {}
    if isinstance(custom_wage_tables, dict):
        for raw_key, raw_pack in custom_wage_tables.items():
            ok, _errs, norm_pack = validate_custom_wage_pack(raw_pack)
            if not ok or norm_pack is None:
                continue
            m = norm_pack["meta"]
            if m["province_id"] == prov:
                custom_by_year[m["year"]] = norm_pack
                available_for_prov = [a for a in available_for_prov if not (a["year"] == m["year"] and a["is_custom"])]
                # Replace display entry for that year
                available_for_prov = [a for a in available_for_prov if a["year"] != m["year"]]
                available_for_prov.append({
                    "id": m["id"],
                    "year": m["year"],
                    "doc_no": m["doc_no"],
                    "short_doc": m["short_doc"],
                    "effective_date": m["effective_date"],
                    "is_custom": True,
                    "source": "user_loaded",
                })

    available_for_prov.sort(key=lambda x: x["year"])
    loaded_years = [a["year"] for a in available_for_prov]

    # Exact match: custom first, then registry
    if yr in custom_by_year:
        p = custom_by_year[yr]
        return {
            "exact_year_match": True,
            "is_custom_loaded": True,
            "pack": p,
            "latest_loaded_year": max(loaded_years) if loaded_years else None,
            "loaded_years": loaded_years,
            "available_tables": available_for_prov,
        }

    for entry in reg.get("tables", []):
        if str(entry.get("province_id") or "").lower() == prov and int(entry.get("year") or 0) == yr:
            p = load_wage_pack_by_id(entry["id"])
            if p is not None:
                return {
                    "exact_year_match": True,
                    "is_custom_loaded": False,
                    "pack": p,
                    "latest_loaded_year": max(loaded_years) if loaded_years else None,
                    "loaded_years": loaded_years,
                    "available_tables": available_for_prov,
                }

    # No exact year table: return newest loaded <= yr (or newest overall) as reference ONLY
    fallback_pack = None
    if available_for_prov:
        le_candidates = [a for a in available_for_prov if a["year"] <= yr]
        chosen = le_candidates[-1] if le_candidates else available_for_prov[-1]
        if chosen["is_custom"]:
            fallback_pack = custom_by_year.get(chosen["year"])
        else:
            fallback_pack = load_wage_pack_by_id(chosen["id"])

    return {
        "exact_year_match": False,
        "is_custom_loaded": False,
        "pack": fallback_pack,
        "latest_loaded_year": max(loaded_years) if loaded_years else None,
        "loaded_years": loaded_years,
        "available_tables": available_for_prov,
    }
