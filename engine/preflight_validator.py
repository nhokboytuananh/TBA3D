"""
Kiểm tra dữ liệu trước khi xuất hồ sơ & xem trước (Mục 1).

Áp dụng đồng nhất cho cả:
- Frontend (trước khi mở Xem trước hoặc gọi xuất Excel/Word/PDF/DXF)
- FastAPI server (/api/export/* và /api/preview/* -> HTTP 422 khi có lỗi chặn)
- Pyodide WASM bridge (chế độ static/Netlify)

QUY TẮC PHÂN LOẠI (ghi rõ trong báo cáo & hiển thị cho người dùng):
  * LỖI CHẶN (severity='error' -> KHÔNG sinh file, KHÔNG mở preview):
    (a) Khối lượng âm hoặc trống/không hợp lệ ở hạng mục đang dùng (phụ tải, BOM, khảo sát PL02, cự ly VC).
    (b) Đơn giá <= 0 hoặc trống ở hạng mục đang dùng có khối lượng > 0:
        - BOM: chỉ chặn khi KHÔNG đánh dấu tồn kho (is_stock=False và use_inventory_stock=False).
               Ô tồn kho EVN hợp lệ có giá mua = 0 (không chặn).
        - Đơn giá nhân công người dùng ghi đè: <= 0 hoặc trống.
        - Khảo sát PL02: dòng có khối lượng hiệu dụng > 0 mà đơn giá <= 0.
        - VC thép mạ kẽm (vctmk_rate_km) / VC bê tông (vc_conc_rate_km): <= 0 khi cự ly > 0 & có KL.
    (c) Địa điểm chưa chọn (tỉnh trống/không hợp lệ, xã/phường Quảng Ngãi trống, hoặc vùng không thuộc I–IV).
    (d) Năm áp dụng vượt bảng lương đã nạp (VD chọn 2027 khi chỉ có bảng 2026) — đồng bộ Mục 4.
    (e) Tên công trình (project_name) trống.

  * CẢNH BÁO KHÔNG CHẶN (severity='warning' -> vẫn cho xuất nhưng hiển thị rõ ràng):
    - Tỉnh/thành ngoài Quảng Ngãi chưa có bảng giá công bố (đang nhập tay).
    - Dùng gói định mức lưu trữ cũ (TT12/2021) hoặc định mức quá 12 tháng.
    - Một số đơn giá vận chuyển chưa có nguồn mặc định = 0 (VCTC, đất thừa, dầu Hotline) khi cự ly > 0.
    - Kiểu trạm giàn / kiosk chưa có tờ bản vẽ mẫu 2026.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from .legal_registry import evaluate_legal_status
from .wage_data import resolve_wage_and_labor


def _safe_wage_ctx(p: Dict[str, Any]) -> Dict[str, Any]:
    res = resolve_wage_and_labor(
        province_id=p.get("location_province") or "quang_ngai",
        ward_name=p.get("location_ward") or "",
        subzone=p.get("location_subzone") or "east",
        region=p.get("wage_region"),
        region_manual=bool(p.get("wage_region_manual", False)),
        year=p.get("wage_year") or 2026,
        user_overrides=p.get("labor_rate_overrides"),
        custom_wage_tables=p.get("custom_wage_tables"),
    )
    return res.get("wage_context") if isinstance(res, dict) and "wage_context" in res else res


def _parse_num_strict(val: Any) -> Tuple[bool, Optional[float]]:
    """
    Trả về (is_valid_finite_number, float_value).
    Trả (False, None) nếu trống, None, bool, NaN, Inf hoặc chuỗi không phải số.
    """
    if val is None or isinstance(val, bool):
        return False, None
    if isinstance(val, (int, float)):
        f = float(val)
        return (True, f) if math.isfinite(f) else (False, None)
    s = str(val).strip()
    if s == "":
        return False, None
    # Hỗ trợ dấu phẩy thập phân kiểu VN (vd "12,5")
    s_norm = s.replace(" ", "")
    if "," in s_norm and "." in s_norm:
        s_norm = s_norm.replace(".", "").replace(",", ".")
    elif "," in s_norm:
        s_norm = s_norm.replace(",", ".")
    try:
        f = float(s_norm)
        return (True, f) if math.isfinite(f) else (False, None)
    except ValueError:
        return False, None


def _fmt_raw(val: Any) -> str:
    if val is None or (isinstance(val, str) and val.strip() == ""):
        return "(trống)"
    return str(val)


def validate_before_export(
    params: Dict[str, Any],
    result: Optional[Dict[str, Any]] = None,
    export_kind: str = "excel",
) -> Dict[str, Any]:
    """
    Chạy kiểm tra toàn diện trước khi xuất/xem trước.
    Trả về dict JSON-serializable với:
      ok: bool (True nếu blocking_errors rỗng)
      blocking_errors: list[dict]
      warnings: list[dict]
      legal_status: dict (từ engine.legal_registry.evaluate_legal_status)
    """
    p = params if isinstance(params, dict) else {}
    res = result if isinstance(result, dict) else {}
    errors: List[Dict[str, Any]] = []
    warnings: List[Dict[str, Any]] = []

    def add_issue(
        severity: str,
        code: str,
        tab: str,
        location: str,
        field_label: str,
        selector: str,
        current_value: Any,
        message: str,
        how_to_fix: str,
        scope: str = "tab",
    ) -> None:
        item = {
            "id": f"{code}_{len(errors) + len(warnings) + 1}",
            "code": code,
            "severity": severity,
            "scope": scope,
            "tab": tab,
            "location": location,
            "field_label": field_label,
            "selector": selector,
            "current_value": _fmt_raw(current_value),
            "message": message,
            "how_to_fix": how_to_fix,
        }
        if severity == "error":
            errors.append(item)
        else:
            warnings.append(item)

    # ------------------------------------------------------------------
    # (e) Tên công trình trống
    # ------------------------------------------------------------------
    proj_name = p.get("project_name")
    if proj_name is None or not str(proj_name).strip():
        add_issue(
            "error",
            "EMPTY_PROJECT_NAME",
            "view3d",
            "Cột trái → 1. Thông tin Công trình",
            "Tên công trình",
            "#inp_project_name",
            proj_name,
            "Tên công trình đang bị để trống.",
            "Nhập đầy đủ tên công trình tại ô 'Tên công trình' (Mục 1 cột trái).",
            scope="sidebar",
        )

    # ------------------------------------------------------------------
    # (c) Địa điểm chưa chọn (tỉnh / xã-phường / vùng lương)
    # ------------------------------------------------------------------
    raw_prov = p.get("location_province")
    prov_str = str(raw_prov or "").strip()
    raw_ward = p.get("location_ward")
    ward_str = str(raw_ward or "").strip()
    raw_region = p.get("wage_region")

    if not prov_str:
        add_issue(
            "error",
            "MISSING_PROVINCE",
            "viewBudget",
            "Dự toán & Kinh tế → Địa điểm xây dựng & bảng lương",
            "Tỉnh / Thành phố",
            "#selWageProvince",
            raw_prov,
            "Chưa chọn Tỉnh/Thành phố xây dựng.",
            "Chọn Tỉnh/Thành phố (mặc định Quảng Ngãi) để xác định vùng & đơn giá nhân công.",
        )

    # Tính wage_context trực tiếp từ params (đảm bảo API gọi thiếu/sai vẫn kiểm tra đúng)
    try:
        wc = (res.get("budget") or {}).get("wage_context") or _safe_wage_ctx(p)
    except Exception:
        wc = {}

    if prov_str == "quang_ngai" and not ward_str:
        add_issue(
            "error",
            "MISSING_WARD",
            "viewBudget",
            "Dự toán & Kinh tế → Địa điểm xây dựng & bảng lương",
            "Xã / Phường / Đặc khu",
            "#selWageWard",
            raw_ward,
            "Chưa chọn Xã/Phường/Đặc khu của tỉnh Quảng Ngãi (không xác định được cột [4]/[5]/[6]/[7]).",
            "Chọn đúng xã/phường/đặc khu thuộc Quảng Ngãi trong danh sách.",
        )

    eff_region = str(wc.get("region") or raw_region or "").strip().upper()
    if eff_region not in ("I", "II", "III", "IV"):
        add_issue(
            "error",
            "INVALID_WAGE_REGION",
            "viewBudget",
            "Dự toán & Kinh tế → Địa điểm xây dựng & bảng lương",
            "Vùng lương",
            "#selWageProvince",
            raw_region or eff_region,
            "Chưa xác định được vùng lương hợp lệ (I / II / III / IV).",
            "Chọn lại tỉnh và xã/phường để hệ thống tự gán vùng lương.",
        )

    # ------------------------------------------------------------------
    # (d) Năm áp dụng vượt bảng lương đã nạp (nhất quán với Mục 4!)
    # ------------------------------------------------------------------
    legal_res = res
    if not legal_res.get("budget"):
        legal_res = {"budget": {"wage_context": wc}, "norm_meta": res.get("norm_meta") or {}}
    legal_status = evaluate_legal_status(legal_res)

    if wc.get("published_status") == "pending_year" or (wc.get("published_status") == "published" and not wc.get("exact_year_match", True)):
        w_year = wc.get("year")
        latest_yr = wc.get("latest_loaded_year", 2026)
        add_issue(
            "error",
            "WAGE_YEAR_UNLOADED",
            "viewBudget",
            "Dự toán & Kinh tế → Địa điểm xây dựng & bảng lương",
            "Năm áp dụng bảng lương",
            "#selWageYear",
            f"Năm {w_year} (mới nạp đến {latest_yr})",
            f"Chưa có bảng đơn giá nhân công công bố năm {w_year} cho {wc.get('province_name', 'Quảng Ngãi')} (hệ thống mới nạp đến năm {latest_yr}). Không được lặng lẽ dùng giá cũ.",
            f"Chuyển về năm {latest_yr} hoặc bấm 'Nạp bảng lương Excel (.xlsx)' khi Sở Xây dựng công bố bảng {w_year}.",
        )

    # ------------------------------------------------------------------
    # (a) Phụ tải (loads): SL hoặc P_đm âm / trống
    # ------------------------------------------------------------------
    loads = p.get("loads")
    if isinstance(loads, list):
        for idx, ld in enumerate(loads):
            if not isinstance(ld, dict):
                continue
            ld_name = str(ld.get("name") or f"Phụ tải #{idx + 1}").strip()
            ok_q, q_val = _parse_num_strict(ld.get("qty"))
            if not ok_q or q_val is None or q_val < 0:
                add_issue(
                    "error",
                    "INVALID_LOAD_QTY",
                    "view3d",
                    f"Cột trái → 2. Phụ tải → {ld_name}",
                    "Số lượng (SL)",
                    f"#loadTableBody .load-card:nth-child({idx + 1}) .l-qty",
                    ld.get("qty"),
                    f"Số lượng phụ tải '{ld_name}' bị âm hoặc để trống.",
                    "Nhập số lượng ≥ 0 (chấp nhận số thập phân).",
                    scope="sidebar",
                )
            ok_p, p_val = _parse_num_strict(ld.get("p_dm_kw"))
            if not ok_p or p_val is None or p_val < 0:
                add_issue(
                    "error",
                    "INVALID_LOAD_POWER",
                    "view3d",
                    f"Cột trái → 2. Phụ tải → {ld_name}",
                    "Công suất P (kW)",
                    f"#loadTableBody .load-card:nth-child({idx + 1}) .l-pdm",
                    ld.get("p_dm_kw"),
                    f"Công suất phụ tải '{ld_name}' bị âm hoặc để trống.",
                    "Nhập công suất Pđm ≥ 0 (kW).",
                    scope="sidebar",
                )

    # ------------------------------------------------------------------
    # (a) & (b) Bảng kê VTTB (item_overrides + bom items từ kết quả tính)
    # ------------------------------------------------------------------
    bom = res.get("bom") or {}
    bom_map: Dict[str, Dict[str, Any]] = {}
    for grp_name, arr in (("Phần Điện (Bảng I)", bom.get("electrical") or []), ("Phần XD (Bảng II)", bom.get("civil") or [])):
        for it in arr:
            if isinstance(it, dict) and it.get("id"):
                bom_map[str(it["id"])] = {**it, "_group": grp_name}

    item_overrides = p.get("item_overrides") or {}
    use_stock_all = bool(p.get("use_inventory_stock", False))

    if isinstance(item_overrides, dict):
        for item_id, ov in item_overrides.items():
            if not isinstance(ov, dict):
                continue
            meta = bom_map.get(str(item_id), {})
            item_name = str(meta.get("name") or item_id)
            grp_label = str(meta.get("_group") or "Bảng kê VTTB")
            is_stock = bool(ov["is_stock"]) if ("is_stock" in ov and ov["is_stock"] is not None) else bool(meta.get("is_stock", False))
            if "qty" in ov:
                ok_q, q_val = _parse_num_strict(ov.get("qty"))
                if not ok_q or q_val is None or q_val < 0:
                    add_issue(
                        "error",
                        "INVALID_BOM_QTY",
                        "viewBom",
                        f"Bảng kê VTTB → {grp_label} → {item_name}",
                        "Khối lượng (SL)",
                        f'.bom-qty-inp[data-id="{item_id}"]',
                        ov.get("qty"),
                        f"Khối lượng hạng mục '{item_name}' bị âm hoặc để trống.",
                        "Nhập khối lượng là số ≥ 0 hoặc bấm 'Khôi phục mặc định' trong tab Bảng kê VTTB.",
                    )
            if "catalog_price" in ov:
                ok_pr, pr_val = _parse_num_strict(ov.get("catalog_price"))
                eff_qty_raw = ov.get("qty") if "qty" in ov else meta.get("qty", 0)
                ok_eq, eq_val = _parse_num_strict(eff_qty_raw)
                has_pos_qty = ok_eq and eq_val is not None and eq_val > 0
                if not ok_pr or pr_val is None or pr_val < 0:
                    add_issue(
                        "error",
                        "INVALID_BOM_PRICE",
                        "viewBom",
                        f"Bảng kê VTTB → {grp_label} → {item_name}",
                        "Đơn giá mua mới",
                        f'.bom-price-inp[data-id="{item_id}"]',
                        ov.get("catalog_price"),
                        f"Đơn giá hạng mục '{item_name}' bị âm hoặc để trống.",
                        "Nhập đơn giá hợp lệ > 0 (hoặc đánh dấu 'Tồn kho' nếu tận dụng VTTB EVN giá mua = 0).",
                    )
                elif pr_val == 0 and has_pos_qty and not is_stock and not use_stock_all:
                    add_issue(
                        "error",
                        "ZERO_BOM_PRICE",
                        "viewBom",
                        f"Bảng kê VTTB → {grp_label} → {item_name}",
                        "Đơn giá mua mới (= 0)",
                        f'.bom-price-inp[data-id="{item_id}"]',
                        "0 đ",
                        f"Hạng mục mua mới '{item_name}' có khối lượng ({eq_val:g}) > 0 nhưng đơn giá = 0 đ.",
                        "Nhập đơn giá > 0 đ, hoặc tích ô 'Tồn kho' nếu đây là VTTB tận dụng (quy tắc: tồn kho mới hợp lệ giá mua = 0).",
                    )

    # Kiểm tra các dòng BOM tính ra có qty < 0 hoặc (không tồn kho, qty > 0, catalog_price <= 0)
    checked_ids = set(item_overrides.keys()) if isinstance(item_overrides, dict) else set()
    for item_id, it in bom_map.items():
        if item_id in checked_ids:
            continue
        q_val = float(it.get("qty") or 0)
        cat_pr = float(it.get("catalog_price") or 0)
        is_stock = bool(it.get("is_stock", False))
        if q_val < 0:
            add_issue(
                "error",
                "INVALID_BOM_QTY",
                "viewBom",
                f"Bảng kê VTTB → {it['_group']} → {it.get('name', item_id)}",
                "Khối lượng (SL)",
                f'.bom-qty-inp[data-id="{item_id}"]',
                q_val,
                f"Khối lượng '{it.get('name', item_id)}' bị âm ({q_val:g}).",
                "Sửa lại khối lượng ≥ 0 trong tab Bảng kê VTTB.",
            )
        elif q_val > 0 and cat_pr <= 0 and not is_stock and not use_stock_all:
            add_issue(
                "error",
                "ZERO_BOM_PRICE",
                "viewBom",
                f"Bảng kê VTTB → {it['_group']} → {it.get('name', item_id)}",
                "Đơn giá mua mới (= 0)",
                f'.bom-price-inp[data-id="{item_id}"]',
                f"{cat_pr:g} đ",
                f"Hạng mục '{it.get('name', item_id)}' đang mua mới (KL={q_val:g}) nhưng đơn giá = 0 đ.",
                "Nhập đơn giá > 0 đ hoặc đánh dấu tồn kho.",
            )

    # ------------------------------------------------------------------
    # (b) Đơn giá nhân công ghi đè
    # ------------------------------------------------------------------
    lr_ov = p.get("labor_rate_overrides") or {}
    labor_rows = {r.get("code"): r for r in (wc.get("labor_rows") or []) if isinstance(r, dict)}
    if isinstance(lr_ov, dict):
        for code, val in lr_ov.items():
            row_info = labor_rows.get(code) or {}
            label = str(row_info.get("name") or code)
            ok_v, num_v = _parse_num_strict(val)
            if not ok_v or num_v is None or num_v <= 0:
                add_issue(
                    "error",
                    "INVALID_LABOR_RATE",
                    "viewBudget",
                    f"Dự toán & Kinh tế → Bảng lương nhân công → {label}",
                    f"Đơn giá nhóm {code}",
                    f'.wage-rate-inp[data-nccode="{code}"]',
                    val,
                    f"Đơn giá nhân công '{label}' không hợp lệ ({_fmt_raw(val)}).",
                    "Nhập đơn giá > 0 đ/công hoặc bấm 'Khôi phục mặc định địa phương'.",
                )

    # ------------------------------------------------------------------
    # (a) & (b) Chi phí khảo sát Phụ lục 02 (survey_items)
    # ------------------------------------------------------------------
    survey_items = p.get("survey_items")
    if isinstance(survey_items, list):
        for idx, it in enumerate(survey_items):
            if not isinstance(it, dict):
                continue
            name = str(it.get("name") or f"Dòng #{idx + 1}")
            kind = str(it.get("kind") or "person_day")
            qty_fields = (
                ("trips", "Chuyến"), ("legs", "Lượt"), ("km", "Km"), ("lit_per_100", "Lít/100km")
            ) if kind == "fuel" else (
                ("trips", "Chuyến"), ("legs", "Lượt"), ("stations", "Số trạm")
            ) if kind == "toll" else (
                ("people", "Số người"), ("days", "Số ngày")
            )
            eff_qty = 1.0
            for fkey, flabel in qty_fields:
                ok_f, f_val = _parse_num_strict(it.get(fkey))
                if not ok_f or f_val is None or f_val < 0:
                    eff_qty = 0.0
                    add_issue(
                        "error",
                        "INVALID_SURVEY_QTY",
                        "viewBudget",
                        f"Dự toán & Kinh tế → Chi phí khảo sát PL 02 → {name}",
                        flabel,
                        f'#surveyCostTable .ks-inp[data-ksidx="{idx}"][data-ksfield="{fkey}"]',
                        it.get(fkey),
                        f"Trường '{flabel}' ở dòng khảo sát '{name}' bị âm hoặc để trống.",
                        f"Nhập '{flabel}' là số ≥ 0.",
                    )
                else:
                    eff_qty *= f_val
            ok_pr, pr_val = _parse_num_strict(it.get("unit_price"))
            if not ok_pr or pr_val is None or pr_val < 0:
                add_issue(
                    "error",
                    "INVALID_SURVEY_PRICE",
                    "viewBudget",
                    f"Dự toán & Kinh tế → Chi phí khảo sát PL 02 → {name}",
                    "Đơn giá",
                    f'#surveyCostTable .ks-inp[data-ksidx="{idx}"][data-ksfield="unit_price"]',
                    it.get("unit_price"),
                    f"Đơn giá khảo sát '{name}' bị âm hoặc để trống.",
                    "Nhập đơn giá ≥ 0 (hoặc > 0 nếu dòng có khối lượng > 0).",
                )
            elif pr_val == 0 and eff_qty > 0:
                add_issue(
                    "error",
                    "ZERO_SURVEY_PRICE",
                    "viewBudget",
                    f"Dự toán & Kinh tế → Chi phí khảo sát PL 02 → {name}",
                    "Đơn giá (= 0)",
                    f'#surveyCostTable .ks-inp[data-ksidx="{idx}"][data-ksfield="unit_price"]',
                    "0 đ",
                    f"Dòng khảo sát '{name}' đang có khối lượng > 0 nhưng đơn giá = 0 đ.",
                    "Nhập đơn giá > 0 đ, hoặc đưa số người/ngày/chuyến về 0 nếu không sử dụng dòng này.",
                )

    # ------------------------------------------------------------------
    # (a) & (b) Thông số Vận chuyển (cự ly & đơn giá chính)
    # ------------------------------------------------------------------
    dist_checks = (
        ("haul_distance_km", "Cự ly đường dài (km)", "#inp_haul_distance_km", "sidebar"),
        ("vctc_distance_m", "Cự ly thủ công VCTC (m)", "#inp_vctc_distance_m", "sidebar"),
        ("vc_soil_distance_km", "Cự ly đổ đất thừa (km)", '.vc-opt-inp[data-vckey="vc_soil_distance_km"]', "tab"),
        ("hotline_distance_km", "Cự ly di chuyển Hotline (km)", '.vc-opt-inp[data-vckey="hotline_distance_km"]', "tab"),
    )
    for key, lbl, sel, sc in dist_checks:
        if key in p:
            ok_d, d_val = _parse_num_strict(p.get(key))
            if not ok_d or d_val is None or d_val < 0:
                add_issue(
                    "error",
                    "INVALID_TRANSPORT_DIST",
                    "view3d" if sc == "sidebar" else "viewBudget",
                    f"Vận chuyển → {lbl}",
                    lbl,
                    sel,
                    p.get(key),
                    f"{lbl} bị âm hoặc để trống.",
                    f"Nhập {lbl} là số ≥ 0.",
                    scope=sc,
                )

    tcfg = (res.get("budget") or {}).get("transport_cfg") or {}
    haul_km = float(p.get("haul_distance_km") if _parse_num_strict(p.get("haul_distance_km"))[0] else (tcfg.get("haul_distance_km") or 60))
    for rkey, rlbl in (
        ("vctmk_rate_km", "Đơn giá vận chuyển thép mạ kẽm (đ/T·km)"),
        ("vc_conc_rate_km", "Đơn giá vận chuyển VL bê tông (đ/T·km)"),
    ):
        if rkey in p:
            ok_r, r_val = _parse_num_strict(p.get(rkey))
            if not ok_r or r_val is None or r_val < 0:
                add_issue(
                    "error",
                    "INVALID_TRANSPORT_RATE",
                    "viewBudget",
                    f"Dự toán & Kinh tế → Vận chuyển → {rlbl}",
                    rlbl,
                    f'.vc-opt-inp[data-vckey="{rkey}"]',
                    p.get(rkey),
                    f"{rlbl} bị âm hoặc để trống.",
                    "Nhập đơn giá > 0 đ/T·km theo địa phương/thực tế.",
                )
            elif r_val == 0 and haul_km > 0:
                add_issue(
                    "error",
                    "ZERO_TRANSPORT_RATE",
                    "viewBudget",
                    f"Dự toán & Kinh tế → Vận chuyển → {rlbl}",
                    rlbl,
                    f'.vc-opt-inp[data-vckey="{rkey}"]',
                    "0 đ",
                    f"Cự ly vận chuyển > 0 ({haul_km:g} km) nhưng {rlbl} đang = 0.",
                    "Nhập đơn giá > 0 (mặc định tham khảo: thép mạ kẽm 2.650 đ/T·km, BT 2.350 đ/T·km).",
                )

    # Cảnh báo KHÔNG CHẶN: các đơn giá vận chuyển mặc định = 0 (chưa có nguồn trong bản chắt lọc)
    vctc_m = _parse_num_strict(p.get("vctc_distance_m"))[1] or 0.0
    if vctc_m > 0:
        vctc_r = _parse_num_strict(p.get("vctc_haul_rate_km"))[1] or float(tcfg.get("vctc_haul_rate_km") or 0)
        if vctc_r == 0:
            add_issue(
                "warning",
                "WARN_VCTC_RATE_ZERO",
                "viewBudget",
                "Dự toán & Kinh tế → Vận chuyển thủ công (VCTC)",
                "ĐG NC VCTC (đ/tấn·km)",
                '.vc-opt-inp[data-vckey="vctc_haul_rate_km"]',
                "0 đ",
                f"Đang có cự ly VCTC = {vctc_m:g} m nhưng ĐG NC VCTC = 0 (chưa có trong bản chắt lọc).",
                "Nhập đơn giá VCTC địa phương nếu cần tính thành tiền VCTC.",
            )

    # Cảnh báo KHÔNG CHẶN từ hệ thống pháp lý (Mục 4): tỉnh ngoài QNg, gói TT12 cũ, định mức >12 tháng
    for al in legal_status.get("alerts") or []:
        if al.get("severity") == "warning":
            add_issue(
                "warning",
                f"LEGAL_{str(al.get('id') or '').upper()}",
                str(al.get("tab") or "viewBudget"),
                "Căn cứ pháp lý",
                str(al.get("doc_no") or "Căn cứ pháp lý"),
                str(al.get("selector") or "#selWageProvince"),
                str(al.get("title") or ""),
                str(al.get("message") or ""),
                str(al.get("action") or "Mở danh mục Căn cứ pháp lý để kiểm tra."),
            )

    # Cảnh báo KHÔNG CHẶN: kiểu trạm chưa có bản vẽ mẫu 2026
    st_type = str(p.get("station_type") or "")
    if st_type in ("gian_2cot", "bet_kiosk"):
        add_issue(
            "warning",
            "WARN_NO_SAMPLE_DRAWINGS",
            "view2d",
            "Bản vẽ 2D CAD",
            "Kiểu trạm",
            "#inp_station_type",
            st_type,
            f"Kiểu trạm '{st_type}' chưa có tờ bản vẽ mẫu 2026 (sẽ dùng bộ bản vẽ tham số).",
            "Kiểm tra lại bản vẽ ở tab 2D CAD trước khi in ấn.",
            scope="sidebar",
        )

    return {
        "ok": len(errors) == 0,
        "export_kind": export_kind,
        "blocking_count": len(errors),
        "warning_count": len(warnings),
        "blocking_errors": errors,
        "warnings": warnings,
        "detail": (
            f"Không thể xuất {export_kind.upper()}: phát hiện {len(errors)} lỗi dữ liệu cần sửa trước."
            if errors
            else "Dữ liệu hợp lệ để xuất."
        ),
        "legal_status": {
            "ok": legal_status["ok"],
            "active_norm_doc": legal_status["active_norm_doc"],
            "wage_year": legal_status["wage_year"],
            "latest_loaded_year": legal_status["latest_loaded_year"],
            "wage_source_doc": legal_status["wage_source_doc"],
            "alerts": legal_status["alerts"],
        },
        "rules_note": (
            "Lỗi chặn: tên công trình trống, chưa chọn địa điểm/vùng, năm vượt bảng lương đã nạp, "
            "khối lượng âm/trống, đơn giá ≤ 0 khi mua mới có KL > 0 (riêng hạng mục tích 'Tồn kho' "
            "hoặc dòng khảo sát KL=0 có giá 0 là hợp lệ). Cảnh báo không chặn: tỉnh ngoài bảng giá "
            "công bố, gói lưu trữ cũ, đơn giá VC chưa có nguồn = 0."
        ),
    }
