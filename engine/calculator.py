"""
EVN / EVNCPC Substation Engineering Calculation Engine.
Performs electrical, thermal, grounding, structural, BOM, and cost estimate calculations.
"""

import math
import re
from typing import Dict, Any, List, Tuple
from .catalog import (
    MBA_CATALOG,
    POLE_SPECS,
    POLE_CAP_CATALOG,
    APPROACH_WIRE_CATALOG,
    CROSSARM_CATALOG,
    FOUNDATION_CATALOG,
    FOUNDATION_LEGACY_ALIASES,
    GROUNDING_CATALOG,
    UNIT_PRICES_VND,
    LABOR_RATES_TT37,
    MACHINE_RATES_VND,
    INSTALL_NORMS_CATALOG,
    TT38_2026_TABLES,
    TT38_DEFAULTS,
    TRANSPORT_DEFAULTS,
    VCTC_ITEM_GROUPS,
    recommend_foundation_type,
    resolve_foundation_spec,
    resolve_vc_bd_code,
    resolve_vctc_bracket,
    migrate_legacy_transport_params,
    interp_tt38,
    excel_round,
)
from .norms_loader import load_norm_pack, build_norm_meta
from .sample_drawings import select_sample_drawings
from .wage_data import resolve_wage_and_labor
from .survey_cost import compute_survey_cost


def extract_tt38_options(params: Dict[str, Any], default_opts: Dict[str, Any] | None = None) -> Dict[str, Any]:
    """Chuẩn hóa các tham số tùy chọn theo bộ định mức đang chọn."""
    defs = default_opts if default_opts is not None else TT38_DEFAULTS
    def _bool(k: str) -> bool:
        v = params.get(k)
        return defs[k] if v is None else bool(v)

    def _float(k: str, min_v: float = 0.0) -> float:
        v = params.get(k)
        if v is None or v == "":
            return float(defs[k])
        try:
            return max(min_v, float(v))
        except (TypeError, ValueError):
            return float(defs[k])

    return {
        "qlda_self_managed": _bool("qlda_self_managed"),
        "qlda_special_region": _bool("qlda_special_region"),
        "qlda_multi_province": _bool("qlda_multi_province"),
        "td_no_consultant_check": _bool("td_no_consultant_check"),
        "td_min_nott": int(round(float(params.get("td_min_nott", defs.get("td_min_nott", 1_600_000))))),
        "bcktkt_renovation": _bool("bcktkt_renovation"),
        "hsmt_tv_rate_pct": _float("hsmt_tv_rate_pct"),
        "hsmt_td_rate_pct": _float("hsmt_td_rate_pct"),
        "hsmt_lap_share": float(defs["hsmt_lap_share"]),
        "hsmt_dg_share": float(defs["hsmt_dg_share"]),
        "hsmt_lap_min": int(defs["hsmt_lap_min"]),
        "hsmt_dg_min": int(defs["hsmt_dg_min"]),
        "hsmt_td_hsmt_min": int(defs["hsmt_td_hsmt_min"]),
        "hsmt_td_kq_min": int(defs["hsmt_td_kq_min"]),
        "include_hsmt_tuvan": _bool("include_hsmt_tuvan"),
        "include_audit": _bool("include_audit"),
        "audit_k_tb_high": float(params.get("audit_k_tb_high", defs.get("audit_k_tb_high", 0.7))),
        "audit_tb_ratio_threshold_pct": float(params.get("audit_tb_ratio_threshold_pct", defs.get("audit_tb_ratio_threshold_pct", 50.0))),
        "qt_k_audited": float(defs["qt_k_audited"]),
        "qt_k_approval": float(defs["qt_k_approval"]),
        "include_insurance": _bool("include_insurance"),
        "insurance_rate_pct": _float("insurance_rate_pct"),
        "nt_tba_rate_pct": _float("nt_tba_rate_pct"),
        "loan_ratio_pct": _float("loan_ratio_pct"),
        "loan_rate_yr_pct": _float("loan_rate_yr_pct"),
        "loan_months": _float("loan_months"),
        "contingency_pct": _float("contingency_pct"),
        "cp_ks_custom": max(0.0, _float("cp_ks_custom")),
    }


def calc_tt38_budget(
    xd_bt: float,
    tb_bt: float,
    xd_vat: float,
    tb_vat: float,
    nt_xd: float = 0.0,
    nt_tb: float = 0.0,
    tn_tb: float = 0.0,
    gpmb_bt: float = 0.0,
    gpmb_vat: float = 0.0,
    cp_ks: float | None = None,
    cp_ks_vat: float | None = None,
    nt_override_bt: float | None = None,
    opts: Dict[str, Any] | None = None,
    rate_tables: Dict[str, Any] | None = None,
    default_opts: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """
    Tính tổng hợp dự toán theo bộ định mức JSON đang chọn (mặc định: TT38/2026/TT-BXD PL VIII).
    Giải đồng thời khép kín (không vòng lặp) cho Quyết toán, Kiểm toán, Lãi vay và HSMT TV.
    """
    tbls = rate_tables if rate_tables is not None else TT38_2026_TABLES
    defs = default_opts if default_opts is not None else TT38_DEFAULTS
    o = {**defs, **(opts or {})}

    base_xl = max(0.0, xd_bt - nt_xd)
    base_tb = max(0.0, tb_bt - tn_tb - nt_tb)
    base_qlda = max(0.0, xd_bt + tb_bt - nt_xd - nt_tb)
    g_xd_tb = xd_bt + tb_bt
    tb_ratio = (tb_bt / g_xd_tb) if g_xd_tb > 0 else 0.0

    # --- III. Chi phí quản lý dự án ---
    r_qlda = interp_tt38(base_qlda / 1e9, tbls["qlda"]["thresholds"], tbls["qlda"]["rates"])
    k_qlda_self = 0.8 if o["qlda_self_managed"] else 1.0
    k_qlda_tb = 0.8 if tb_ratio >= 0.5 else 1.0
    k_qlda_special = 1.35 if o["qlda_special_region"] else 1.0
    k_qlda_multi = 1.1 if o["qlda_multi_province"] else 1.0
    k_qlda_area = k_qlda_special * k_qlda_multi
    k_qlda_total = k_qlda_self * k_qlda_tb * k_qlda_area
    qlda = excel_round((r_qlda / 100.0) * base_qlda * k_qlda_total)

    # --- IV. Chi phí tư vấn ĐTXD ---
    ks_auto_est = excel_round(max(12_000_000, 0.018 * g_xd_tb))
    ks_custom_val = float(o.get("cp_ks_custom") or 0.0)
    ks_override = cp_ks if cp_ks is not None else (ks_custom_val if ks_custom_val > 0 else None)
    ks_is_custom = ks_override is not None
    tv_ks = excel_round(ks_override if ks_is_custom else ks_auto_est)
    tv_ks_vat = excel_round(cp_ks_vat) if cp_ks_vat is not None else excel_round(0.10 * tv_ks)
    r_bcktkt = interp_tt38(base_qlda / 1e9, tbls["bcktkt"]["thresholds"], tbls["bcktkt"]["rates"])
    k_bcktkt = 1.15 if o["bcktkt_renovation"] else 1.0
    tv_bcktkt = excel_round((r_bcktkt / 100.0) * base_qlda * k_bcktkt)

    # Thẩm định thiết kế & dự toán: MAX(% × (Gxd - NT) × 1,2 × k_nott [× 1,2] ; min_nott)
    # Lưu ý: min 1.600.000 = 80% × 2.000.000 áp cho trường hợp không thuê TV thẩm tra (k_nott=0,8).
    # Trường hợp thuê TV thẩm tra (k_nott=1,0) chưa chốt cứng mức min riêng → tạm để 0 chờ xác nhận.
    r_tttk = interp_tt38(base_xl / 1e9, tbls["tttk"]["thresholds"], tbls["tttk"]["rates"])
    r_ttdt = interp_tt38(base_xl / 1e9, tbls["ttdt"]["thresholds"], tbls["ttdt"]["rates"])
    k_td_nott = 0.8 if o["td_no_consultant_check"] else 1.0
    td_min_nott_cfg = int(round(float(o.get("td_min_nott", 1_600_000))))
    td_min_eff = td_min_nott_cfg if o["td_no_consultant_check"] else 0
    tv_tttk_raw = excel_round((r_tttk / 100.0) * base_xl * 1.2 * k_td_nott)
    tv_ttdt_raw = excel_round((r_ttdt / 100.0) * base_xl * 1.2 * k_td_nott * 1.2)
    tv_tttk = max(td_min_eff, tv_tttk_raw)
    tv_ttdt = max(td_min_eff, tv_ttdt_raw)

    # Giám sát (3 dòng theo mẫu Măng Đen)
    r_gs_xd = interp_tt38(base_xl / 1e9, tbls["gs_xd"]["thresholds"], tbls["gs_xd"]["rates"])
    r_gs_tb = interp_tt38(base_tb / 1e9, tbls["gs_tb"]["thresholds"], tbls["gs_tb"]["rates"])
    r_gs_ks = interp_tt38(tv_ks / 1e9, tbls["gs_ks"]["thresholds"], tbls["gs_ks"]["rates"])
    tv_gs_xd = excel_round((r_gs_xd / 100.0) * base_xl)
    tv_gs_tb = excel_round((r_gs_tb / 100.0) * base_tb)
    tv_gs_ks = excel_round((r_gs_ks / 100.0) * tv_ks)
    tv_gs_total = tv_gs_xd + tv_gs_tb + tv_gs_ks

    # HSMT / HSDT (Bảng 5, 6 & NĐ 214/2025/NĐ-CP — không tính VAT)
    r_hsmt_xl = interp_tt38(base_xl / 1e9, tbls["hsmt_xl"]["thresholds"], tbls["hsmt_xl"]["rates"])
    r_hsmt_tb = interp_tt38(base_tb / 1e9, tbls["hsmt_tb"]["thresholds"], tbls["hsmt_tb"]["rates"])
    r_hsmt_tv = float(o["hsmt_tv_rate_pct"])
    r_hsmt_td = float(o["hsmt_td_rate_pct"]) / 100.0

    def _calc_hsmt_pkg(base_val: float, rate_pct: float, enabled: bool = True) -> Dict[str, int]:
        if not enabled or base_val <= 0:
            return {"base": 0, "lap": 0, "dg": 0, "td_hsmt": 0, "td_kq": 0, "total": 0}
        lap = excel_round(max(o["hsmt_lap_min"], (rate_pct / 100.0) * base_val * o["hsmt_lap_share"]))
        dg = excel_round(max(o["hsmt_dg_min"], (rate_pct / 100.0) * base_val * o["hsmt_dg_share"]))
        td_hsmt = excel_round(max(o["hsmt_td_hsmt_min"], r_hsmt_td * base_val))
        td_kq = excel_round(max(o["hsmt_td_kq_min"], r_hsmt_td * base_val))
        return {
            "base": excel_round(base_val),
            "lap": lap, "dg": dg, "td_hsmt": td_hsmt, "td_kq": td_kq,
            "total": lap + dg + td_hsmt + td_kq,
        }

    hsmt_xl = _calc_hsmt_pkg(base_xl, r_hsmt_xl, True)
    hsmt_tb = _calc_hsmt_pkg(base_tb, r_hsmt_tb, True)

    # --- V. Chi phí khác (phần cố định trước QT/KT/Lãi vay) ---
    khac_bh = excel_round((o["insurance_rate_pct"] / 100.0) * g_xd_tb) if o["include_insurance"] else 0
    khac_nt = excel_round(nt_override_bt if nt_override_bt is not None else (o["nt_tba_rate_pct"] / 100.0) * xd_bt)
    gpmb_at = gpmb_bt + gpmb_vat

    # Giải hệ tuyến tính khép kín cho Quyết toán (NĐ 193/2026), Kiểm toán (NĐ 193/2026),
    # Lãi vay (p_loan × r_yr × months/12 × TMĐT_bt_noDP) và HSMT gói tư vấn (GS + KT)
    k_lv = (o["loan_ratio_pct"] / 100.0) * (o["loan_rate_yr_pct"] / 100.0) * (o["loan_months"] / 12.0)
    tv_vat_fixed = tv_ks_vat + sum(excel_round(0.10 * x) for x in (tv_bcktkt, tv_tttk, tv_ttdt, tv_gs_xd, tv_gs_tb, tv_gs_ks))
    khac_vat_fixed = excel_round(0.10 * khac_bh) + excel_round(0.10 * khac_nt)
    a_bt = gpmb_bt + xd_bt + tb_bt + qlda + tv_ks + tv_bcktkt + tv_tttk + tv_ttdt + hsmt_xl["total"] + hsmt_tb["total"] + tv_gs_total + khac_bh + khac_nt
    a_vat = gpmb_vat + xd_vat + tb_vat + tv_vat_fixed + khac_vat_fixed
    a_at = a_bt + a_vat

    # Hội tụ nhanh cho tỷ lệ Bảng 13/14 (phụ thuộc TMĐT_noDP), hệ số kiểm toán TB>50% & HSMT gói TV (phụ thuộc KT)
    audit_k_tb_high_cfg = float(o.get("audit_k_tb_high", 0.7))
    audit_thr_pct_cfg = float(o.get("audit_tb_ratio_threshold_pct", 50.0))
    tmdt_nodp_est = a_at / max(0.2, 1.0 - k_lv - 0.015)
    kt_est = 0.0
    hsmt_tv = _calc_hsmt_pkg(tv_gs_total, r_hsmt_tv, o["include_hsmt_tuvan"])
    r_qt = interp_tt38(max(0.0, tmdt_nodp_est - 0.5 * gpmb_at) / 1e9, tbls["quyet_toan"]["thresholds"], tbls["quyet_toan"]["rates"])
    r_kt = interp_tt38(max(0.0, tmdt_nodp_est - 0.5 * gpmb_at) / 1e9, tbls["kiem_toan"]["thresholds"], tbls["kiem_toan"]["rates"])
    x_base = tmdt_nodp_est - 0.5 * gpmb_at
    tmdt_bt_nodp = a_bt / max(0.2, 1.0 - k_lv)
    audit_tb_ratio = (tb_bt / tmdt_bt_nodp) if tmdt_bt_nodp > 0 else 0.0
    audit_k_tb_applied = audit_tb_ratio > (audit_thr_pct_cfg / 100.0)
    k_kt_tb = audit_k_tb_high_cfg if audit_k_tb_applied else 1.0

    for _ in range(10):
        audit_tb_ratio = (tb_bt / tmdt_bt_nodp) if tmdt_bt_nodp > 0 else 0.0
        audit_k_tb_applied = audit_tb_ratio > (audit_thr_pct_cfg / 100.0)
        k_kt_tb = audit_k_tb_high_cfg if audit_k_tb_applied else 1.0
        k_qt = (r_qt / 100.0) * o["qt_k_audited"] * o["qt_k_approval"]
        k_kt = (r_kt / 100.0) * k_kt_tb if o["include_audit"] else 0.0
        den = 1.0 - k_lv - k_qt - 1.10 * k_kt + 0.10 * k_lv * k_kt
        num = (a_at - 0.5 * gpmb_at) * (1.0 - k_lv) + k_lv * a_bt + hsmt_tv["total"]
        x_base = max(0.0, num / den) if den > 0.05 else max(0.0, a_at - 0.5 * gpmb_at)
        tmdt_bt_nodp = (a_bt + hsmt_tv["total"] + (k_qt + k_kt) * x_base) / max(0.05, 1.0 - k_lv)
        new_r_qt = interp_tt38(x_base / 1e9, tbls["quyet_toan"]["thresholds"], tbls["quyet_toan"]["rates"])
        new_r_kt = interp_tt38(x_base / 1e9, tbls["kiem_toan"]["thresholds"], tbls["kiem_toan"]["rates"])
        new_ratio = (tb_bt / tmdt_bt_nodp) if tmdt_bt_nodp > 0 else 0.0
        new_applied = new_ratio > (audit_thr_pct_cfg / 100.0)
        new_kt_est = excel_round(k_kt * x_base)
        new_hsmt_tv = _calc_hsmt_pkg(tv_gs_total + new_kt_est, r_hsmt_tv, o["include_hsmt_tuvan"])
        if new_r_qt == r_qt and new_r_kt == r_kt and new_applied == audit_k_tb_applied and new_hsmt_tv["total"] == hsmt_tv["total"]:
            kt_est = new_kt_est
            audit_tb_ratio = new_ratio
            break
        r_qt, r_kt, kt_est, hsmt_tv = new_r_qt, new_r_kt, new_kt_est, new_hsmt_tv
        audit_tb_ratio, audit_k_tb_applied = new_ratio, new_applied
        k_kt_tb = audit_k_tb_high_cfg if audit_k_tb_applied else 1.0

    khac_qt = excel_round((r_qt / 100.0) * x_base * o["qt_k_audited"] * o["qt_k_approval"])
    khac_kt = excel_round((r_kt / 100.0) * x_base * k_kt_tb) if o["include_audit"] else 0
    khac_laivay = excel_round(k_lv * tmdt_bt_nodp)

    tv_hsmt = hsmt_tv["total"] + hsmt_xl["total"] + hsmt_tb["total"]
    tuvan = tv_ks + tv_bcktkt + tv_tttk + tv_ttdt + tv_hsmt + tv_gs_total
    tuvan_vat = tv_vat_fixed

    khac = khac_bh + khac_qt + khac_kt + khac_nt + khac_laivay
    khac_vat = khac_vat_fixed + excel_round(0.10 * khac_kt)

    subtotal = gpmb_bt + xd_bt + tb_bt + qlda + tuvan + khac
    dp_rate = float(o["contingency_pct"]) / 100.0
    duphong = excel_round(dp_rate * subtotal)
    duphong_vat = excel_round(dp_rate * (gpmb_vat + xd_vat + tb_vat + tuvan_vat + khac_vat))
    before_tax = subtotal + duphong
    vat = gpmb_vat + xd_vat + tb_vat + tuvan_vat + khac_vat + duphong_vat
    after_tax = before_tax + vat

    return {
        "gpmb_before_tax": excel_round(gpmb_bt),
        "gpmb_after_tax": excel_round(gpmb_at),
        "xd_before_tax": excel_round(xd_bt),
        "xd_after_tax": excel_round(xd_bt) + excel_round(xd_vat),
        "tb_before_tax": excel_round(tb_bt),
        "tb_after_tax": excel_round(tb_bt) + excel_round(tb_vat),
        "nt_xd": excel_round(nt_xd),
        "nt_tb": excel_round(nt_tb),
        "tn_tb": excel_round(tn_tb),
        "tb_ratio_pct": round(tb_ratio * 100.0, 2),
        "qlda": qlda,
        "qlda_factors": {
            "self_managed": o["qlda_self_managed"],
            "k_self": k_qlda_self,
            "k_tb": k_qlda_tb,
            "special_region": o["qlda_special_region"],
            "multi_province": o["qlda_multi_province"],
            "k_area": round(k_qlda_area, 4),
            "k_total": round(k_qlda_total, 4),
        },
        "tuvan": tuvan,
        "tuvan_vat": tuvan_vat,
        "khac": khac,
        "khac_vat": khac_vat,
        "duphong": duphong,
        "duphong_vat": duphong_vat,
        "total_before_tax": excel_round(before_tax),
        "vat": excel_round(vat),
        "total_after_tax": excel_round(after_tax),
        "rates": {
            "qlda": r_qlda,
            "bcktkt": r_bcktkt,
            "tttk": r_tttk,
            "ttdt": r_ttdt,
            "hsmt_tv": r_hsmt_tv,
            "hsmt_xl": r_hsmt_xl,
            "hsmt_tb": r_hsmt_tb,
            "gs": r_gs_xd,
            "gs_xd": r_gs_xd,
            "gs_tb": r_gs_tb,
            "gs_ks": r_gs_ks,
            "qt": r_qt,
            "kt": r_kt,
            "bh": o["insurance_rate_pct"],
            "nt_tba": o["nt_tba_rate_pct"],
            "k_lv": round(k_lv, 6),
        },
        "tv_detail": {
            "ks": tv_ks,
            "ks_vat": tv_ks_vat,
            "ks_after_tax": tv_ks + tv_ks_vat,
            "bcktkt": tv_bcktkt,
            "tttk": tv_tttk,
            "ttdt": tv_ttdt,
            "hsmt": tv_hsmt,
            "hsmt_tv": hsmt_tv,
            "hsmt_xl": hsmt_xl,
            "hsmt_tb": hsmt_tb,
            "gs": tv_gs_total,
            "gs_xd": tv_gs_xd,
            "gs_tb": tv_gs_tb,
            "gs_ks": tv_gs_ks,
        },
        "khac_detail": {
            "bh": khac_bh,
            "qt": khac_qt,
            "kt": khac_kt,
            "nt": khac_nt,
            "laivay": khac_laivay,
        },
        "ks_is_custom": ks_is_custom,
        "ks_auto_estimate": ks_auto_est,
        "solver": {
            "x_qt_kt_base": excel_round(x_base),
            "tmdt_bt_nodp": excel_round(tmdt_bt_nodp),
            "k_lv": round(k_lv, 6),
            "td_min_nott": td_min_nott_cfg,
            "td_min_eff": td_min_eff,
            "tttk_raw": tv_tttk_raw,
            "ttdt_raw": tv_ttdt_raw,
            "audit_tb_ratio_pct": round(audit_tb_ratio * 100.0, 2),
            "audit_threshold_pct": audit_thr_pct_cfg,
            "audit_k_tb_high_cfg": audit_k_tb_high_cfg,
            "audit_k_tb": k_kt_tb,
            "audit_k_tb_applied": audit_k_tb_applied,
            "audit_threshold_val_bt": excel_round((audit_thr_pct_cfg / 100.0) * tmdt_bt_nodp),
        },
        "options": o,
    }


STANDARD_KVA_LIST = sorted(MBA_CATALOG.keys())


def select_recommended_kva(s_tt: float, target_load_ratio: float = 0.80) -> int:
    """Chọn gam công suất MBA chuẩn EVN sao cho hệ số mang tải tối ưu (~65-80%)."""
    required = s_tt / max(target_load_ratio, 0.5)
    for kva in STANDARD_KVA_LIST:
        if kva >= required:
            return kva
    return STANDARD_KVA_LIST[-1]


def calculate_grounding_resistance(grounding_type: str, rho: float) -> Dict[str, Any]:
    """
    Tính điện trở nối đất hệ thống cọc L63x6 dài 2.5m + thanh ngang Φ12 chôn sâu 0.8m.
    Công thức tiêu chuẩn thiết kế lưới điện phân phối EVN (TCVN 9358 / QĐ 1299).
    """
    g = GROUNDING_CATALOG.get(grounding_type, GROUNDING_CATALOG["LR-6"])
    if grounding_type == "SHARED":
        # Dùng chung lưới tiếp địa TBA hiện hữu (đạt quy chuẩn <= 4 Ohm)
        return {
            "type": "SHARED",
            "rod_count": 0,
            "rod_len_m": 2.5,
            "rod_spacing_m": 5.0,
            "wire_len_m": 0.0,
            "steel_kg": 0.0,
            "excavation_m3": 0.0,
            "r_single_rod": 0.0,
            "r_total_ohm": 2.85,
            "limit_ohm": 4.0,
            "passed": True,
            "note": "Liên kết với hệ thống nối đất TBA hiện hữu (đo kiểm thực tế ≤ 4 Ω)",
        }

    n = g["rod_count"]
    L = g["rod_len_m"]
    if g.get("is_well"):
        # Tiếp địa giếng khoan sâu 10m (ống thép mạ kẽm Ø42 dài 6m thả dưới đáy giếng) — TBA-120..122
        wells = max(1, int(g.get("wells", 1)))
        d_eq = 0.042
        t = max(L / 2.0 + 1.0, float(g.get("well_depth_m", 10.0)) - L / 2.0)
        r_1c = (rho / (2.0 * math.pi * L)) * (
            math.log((2.0 * L) / d_eq) + 0.5 * math.log((4.0 * t + L) / (4.0 * t - L))
        )
        eta_c = g["util_factor"]
        r_coc_group = r_1c / (wells * eta_c)
    else:
        t = 0.8 + L / 2.0   # Độ sâu trung tâm cọc
        # Đường kính tương đương thép góc L63x6: d_eq = 0.95 * b = 0.95 * 0.063 ≈ 0.060m
        d_eq = 0.060
        r_1c = (rho / (2.0 * math.pi * L)) * (
            math.log((2.0 * L) / d_eq) + 0.5 * math.log((4.0 * t + L) / (4.0 * t - L))
        )
        eta_c = g["util_factor"]
        r_coc_group = r_1c / (max(1, n) * eta_c)

    # Điện trở thanh nối ngang Φ12 chôn sâu h = 0.7..0.8m
    Lt = max(g["wire_len_m"], 5.0)
    h = 0.7 if g.get("sample_sheet_id") else 0.8
    d_wire = 0.012
    r_wire = (rho / (2.0 * math.pi * Lt)) * math.log((2.0 * Lt * Lt) / (d_wire * h))
    eta_t = 0.65
    r_wire_eff = r_wire / eta_t

    r_total = (r_coc_group * r_wire_eff) / (r_coc_group + r_wire_eff)
    # Hệ số mùa K_mua = 1.3 (đất khu vực miền Trung mùa khô)
    r_design = r_total * 1.3
    return {
        "type": grounding_type,
        "code": g.get("code", grounding_type),
        "sample_sheet_id": g.get("sample_sheet_id"),
        "is_well": bool(g.get("is_well", False)),
        "wells": int(g.get("wells", 0)),
        "rod_count": n,
        "rod_len_m": L,
        "rod_spacing_m": g["rod_spacing_m"],
        "wire_len_m": g["wire_len_m"],
        "steel_kg": g["steel_kg"],
        "excavation_m3": g["excavation_m3"],
        "r_single_rod": round(r_1c, 2),
        "r_total_ohm": round(r_design, 2),
        "limit_ohm": 4.0,
        "passed": r_design <= 4.0,
        "note": (
            f"ĐẠT tiêu chuẩn QCVN (R_tđ = {r_design:.2f} Ω ≤ 4,0 Ω, K_mùa=1,3)"
            if r_design <= 4.0
            else f"KHÔNG ĐẠT ({r_design:.2f} Ω > 4,0 Ω) — Cần tăng số cọc tiếp địa hoặc xử lý hóa chất GEM"
        ),
    }


def parse_hour_ranges(spec: Any, default_spec: str = "7-11, 13-17") -> List[int]:
    """
    Parse hourly operating schedule into a 24-element 0/1 mask (slot h = interval [h, h+1)).
    Accepts:
      - list/tuple of 24 bools/ints
      - string like "6-8, 12-14", "0-6, 22-24", "22-6" (wrap-around), "0-24"
    """
    if isinstance(spec, (list, tuple)) and len(spec) == 24:
        return [1 if bool(x) else 0 for x in spec]
    text = str(spec if spec is not None else "").strip()
    if not text:
        text = default_spec
    mask = [0] * 24
    for part in re.split(r"[,;+]+", text):
        p = part.strip().lower().replace("h", "").replace(" ", "")
        if not p:
            continue
        m = re.match(r"^(\d{1,2})(?::\d{2})?[\-–~](\d{1,2})(?::\d{2})?$", p)
        if m:
            a, b = int(m.group(1)), int(m.group(2))
            a = max(0, min(24, a))
            b = max(0, min(24, b))
            if a == 0 and b == 24:
                return [1] * 24
            if a < b:
                for h in range(a, min(b, 24)):
                    mask[h] = 1
            elif a > b:
                # Overnight wrap-around e.g. 22-6
                for h in range(a, 24):
                    mask[h] = 1
                for h in range(0, min(b, 24)):
                    mask[h] = 1
        else:
            m1 = re.match(r"^(\d{1,2})$", p)
            if m1:
                h = int(m1.group(1))
                if 0 <= h < 24:
                    mask[h] = 1
                elif h == 24:
                    mask[23] = 1
    return mask


def format_hour_ranges(mask: List[int]) -> str:
    """Convert a 24-element 0/1 mask back into compact human-readable ranges like '0-6, 22-24'."""
    if not mask or len(mask) != 24:
        return ""
    if all(mask):
        return "0-24"
    segs: List[str] = []
    i = 0
    while i < 24:
        if mask[i]:
            start = i
            while i < 24 and mask[i]:
                i += 1
            segs.append(f"{start}-{i}")
        else:
            i += 1
    return ", ".join(segs)


def _summarize_24h_curve(hourly_kw: List[float], working_days: int) -> Dict[str, Any]:
    """Compute EVN load-curve telemetry & tariff-band energy breakdown (Cao điểm / Bình thường / Thấp điểm)."""
    p_max = max(hourly_kw) if hourly_kw else 0.0
    p_min = min(hourly_kw) if hourly_kw else 0.0
    e_day = sum(hourly_kw)
    p_avg = e_day / 24.0 if hourly_kw else 0.0
    k_dk = (p_avg / p_max) if p_max > 1e-6 else 0.0
    # EVN 3-tier TOU hours (TT 16/2014/TT-BCT): Peak 9-11 & 17-20, Off-peak 22-24 & 0-4, Normal remaining
    peak_slots = {9, 10, 17, 18, 19}
    offpeak_slots = {0, 1, 2, 3, 22, 23}
    e_peak = sum(hourly_kw[h] for h in peak_slots)
    e_offpeak = sum(hourly_kw[h] for h in offpeak_slots)
    e_normal = e_day - e_peak - e_offpeak
    p_peak_morning = max(hourly_kw[9], hourly_kw[10], hourly_kw[11]) if len(hourly_kw) >= 12 else 0.0
    p_peak_evening = max(hourly_kw[17], hourly_kw[18], hourly_kw[19]) if len(hourly_kw) >= 20 else 0.0
    e_month = e_day * max(1, working_days)
    operating_days_yr = max(1, working_days) * 12
    e_year = e_day * operating_days_yr

    # Orthogonal step points for Excel XY ScatterChart & SVG (0..24)
    step_points: List[List[float]] = []
    for h, val in enumerate(hourly_kw):
        v = round(val, 2)
        step_points.append([h, v])
        step_points.append([h + 1, v])

    return {
        "p_max_kw": round(p_max, 2),
        "p_avg_kw": round(p_avg, 2),
        "p_min_kw": round(p_min, 2),
        "p_peak_morning_kw": round(p_peak_morning, 2),
        "p_peak_evening_kw": round(p_peak_evening, 2),
        "k_dk": round(k_dk, 3),
        "working_days_month": max(1, working_days),
        "operating_days_yr": operating_days_yr,
        "e_day_kwh": round(e_day, 2),
        "e_month_kwh": round(e_month, 0),
        "e_year_kwh": round(e_year, 0),
        "e_peak_kwh": round(e_peak, 2),
        "e_normal_kwh": round(e_normal, 2),
        "e_offpeak_kwh": round(e_offpeak, 2),
        "step_points": step_points,
    }


def _infer_load_purpose(name: str, explicit: Any = None) -> str:
    """Classify equipment into EVN Mẫu M-04 tariff categories: SH | SX | KD | KHAC."""
    val = str(explicit or "").strip().upper()
    if val in ("SH", "SX", "KD", "KHAC"):
        return val
    low = (name or "").lower()
    if any(k in low for k in ("kinh doanh", "thương mại", "siêu thị", "nhà hàng", "khách sạn", "showroom", "cửa hàng")):
        return "KD"
    if any(k in low for k in ("chiếu sáng", "sinh hoạt", "văn phòng", "điều hòa", "bếp ăn", "hộ dân", "nhà văn hóa", "đèn", "máy bơm nước")):
        return "SH"
    return "SX"


def _compute_cabinet_layout(
    mba_kva: int,
    mccb_a: int,
    i2_dm: float,
    cab_w: int,
    cab_h: int,
    cab_d: int,
    out_n: int,
    branch_w_ov: int = 0,
) -> Dict[str, Any]:
    """Compute true 1:1 millimeter internal layout, device sizes & fit checks for 2-bay LV cabinet."""
    # Physical 3P MCCB frame dimensions (W x H x D mm) per standard EVNCPC/Schneider/Mitsubishi frames
    if mccb_a <= 125:
        main_w, main_h, main_d = 90, 155, 86
    elif mccb_a <= 250:
        main_w, main_h, main_d = 105, 165, 86
    elif mccb_a <= 630:
        main_w, main_h, main_d = 140, 255, 110
    elif mccb_a <= 1250:
        main_w, main_h, main_d = 210, 327, 110
    else:
        main_w, main_h, main_d = 320, 406, 180

    frame_map = {
        75: (75, 130, 100),
        90: (90, 155, 125),
        105: (105, 165, 250),
        140: (140, 255, 400),
    }
    i_branch_est = (i2_dm / max(1, out_n)) * 1.08
    if branch_w_ov > 0:
        if branch_w_ov in frame_map:
            branch_w, branch_h, branch_a = frame_map[branch_w_ov]
        else:
            branch_w = max(54, min(210, branch_w_ov))
            branch_h = 130 if branch_w <= 80 else (155 if branch_w <= 95 else (165 if branch_w <= 120 else 255))
            branch_a = 100 if branch_w <= 80 else (125 if branch_w <= 95 else (250 if branch_w <= 120 else 400))
    else:
        if i_branch_est <= 85:
            branch_w, branch_h, branch_a = 75, 130, 100
        elif i_branch_est <= 115:
            branch_w, branch_h, branch_a = 90, 155, 125
        elif i_branch_est <= 255:
            branch_w, branch_h, branch_a = 105, 165, 250
        else:
            branch_w, branch_h, branch_a = 140, 255, 400

    # Structural shell walls & divider allowances (mm)
    left_wall_mm = 20
    partition_mm = 15
    right_wall_mm = 20
    total_wall_mm = left_wall_mm + partition_mm + right_wall_mm  # 55 mm

    # Metering bay (Left): 3P meter (175mm) + RF modem (90mm) + PVC duct (40mm) + 3xTI (3x90 + gaps) >= 380-400 mm
    min_meter_bay_mm = 380 if cab_w < 1000 else 400
    metering_bay_w_mm = max(min_meter_bay_mm, min(450, int(round(cab_w * 0.36 / 10.0) * 10)))
    dist_bay_w_mm = cab_w - metering_bay_w_mm - total_wall_mm

    side_margin_mm = 35
    min_gap_mm = 25
    req_breakers_w = out_n * branch_w + max(0, out_n - 1) * min_gap_mm + 2 * side_margin_mm
    min_main_req_w = main_w + 2 * 55
    required_dist_bay_w_mm = max(req_breakers_w, min_main_req_w)
    overflow_w_mm = required_dist_bay_w_mm - dist_bay_w_mm
    fits_width = overflow_w_mm <= 0

    recommended_cab_w_mm = max(
        cab_w,
        int(math.ceil((metering_bay_w_mm + total_wall_mm + required_dist_bay_w_mm) / 50.0) * 50),
    )
    if fits_width:
        spare_w = dist_bay_w_mm - (out_n * branch_w + 2 * side_margin_mm)
        actual_gap_mm = round(spare_w / max(1, out_n - 1), 1) if out_n > 1 else round(spare_w, 1)
    else:
        actual_gap_mm = float(min_gap_mm)

    # Vertical stack budget inside right distribution bay (mm)
    top_flange_mm = 20
    top_duct_bend_mm = 55
    riser_gap_mm = 75
    busbar_zone_mm = 180 if mba_kva <= 400 else 175
    drop_gap_mm = 65
    bot_gland_mm = 155
    bot_flange_mm = 20
    required_h_mm = (
        top_flange_mm + top_duct_bend_mm + main_h + riser_gap_mm
        + busbar_zone_mm + drop_gap_mm + branch_h + bot_gland_mm + bot_flange_mm
    )
    overflow_h_mm = required_h_mm - cab_h
    fits_height = overflow_h_mm <= 0
    recommended_cab_h_mm = max(cab_h, int(math.ceil(required_h_mm / 50.0) * 50))

    return {
        "cab_w_mm": cab_w,
        "cab_h_mm": cab_h,
        "cab_d_mm": cab_d,
        "left_wall_mm": left_wall_mm,
        "partition_mm": partition_mm,
        "right_wall_mm": right_wall_mm,
        "total_wall_mm": total_wall_mm,
        "metering_bay_w_mm": metering_bay_w_mm,
        "dist_bay_w_mm": dist_bay_w_mm,
        "meter_w_mm": 175,
        "meter_h_mm": 280,
        "modem_w_mm": 90,
        "modem_h_mm": 130,
        "test_blk_w_mm": 165,
        "test_blk_h_mm": 65,
        "ti_dia_mm": 90,
        "main_mccb_w_mm": main_w,
        "main_mccb_h_mm": main_h,
        "main_mccb_d_mm": main_d,
        "branch_count": out_n,
        "branch_mccb_a": branch_a,
        "branch_mccb_w_mm": branch_w,
        "branch_mccb_h_mm": branch_h,
        "branch_side_margin_mm": side_margin_mm,
        "branch_gap_min_mm": min_gap_mm,
        "actual_gap_mm": actual_gap_mm,
        "req_breakers_w_mm": req_breakers_w,
        "required_dist_bay_w_mm": required_dist_bay_w_mm,
        "overflow_w_mm": overflow_w_mm,
        "fits_width": fits_width,
        "recommended_cab_w_mm": recommended_cab_w_mm,
        "required_h_mm": required_h_mm,
        "overflow_h_mm": overflow_h_mm,
        "fits_height": fits_height,
        "recommended_cab_h_mm": recommended_cab_h_mm,
        "busbar_zone_mm": busbar_zone_mm,
        "riser_gap_mm": riser_gap_mm,
        "drop_gap_mm": drop_gap_mm,
        "bot_gland_mm": bot_gland_mm,
    }


def calculate_substation(params: Dict[str, Any]) -> Dict[str, Any]:
    """Chạy toàn bộ bài toán thiết kế trạm biến áp từ thông số đầu vào."""
    params = migrate_legacy_transport_params(params)
    for _fk in (
        "ksd", "kdt", "cos_phi", "overload_factor", "elevation_mba_m", "elevation_fco_m",
        "elevation_la_m", "elevation_cabinet_m", "lv_cable_length_m", "hv_cable_length_m",
        "pole_custom_length_m", "pole_cap_height_m", "approach_span_m",
        "soil_resistivity", "wind_pressure_dan", "ambient_temp_c",
    ):
        if _fk in params and params[_fk] is not None and params[_fk] != "":
            params[_fk] = round(float(params[_fk]), 3)
    params.setdefault("investor", "TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG")
    params.setdefault("consultant", "CÔNG TY ĐIỆN LỰC / ĐƠN VỊ TƯ VẤN")
    params.setdefault("sign_director", "")
    params.setdefault("sign_project_lead", "")
    params.setdefault("sign_design_lead", "")
    params.setdefault("sign_designer", "")
    params.setdefault("design_year", "2026")
    # 1. Phụ tải & Phân bố phụ tải theo giờ (0–24h)
    loads = params.get("loads") or []
    ksd = float(params.get("ksd", 0.9))
    kdt = float(params.get("kdt", 0.9))
    cos_phi = max(0.5, min(1.0, float(params.get("cos_phi", 0.9))))

    lp_cfg = dict(params.get("load_profile_cfg") or {})
    # EVN standard operating factors vs rated power (P_đm):
    #   - Main production (Sản xuất chính thức): typically 80-90% rated power (default 85%)
    #   - Trial / commissioning (Chạy thử máy / SX thử): typically 50-60% rated power (default 55%)
    main_pct_default = float(lp_cfg.get("main_pct", 85.0) or 85.0)
    trial_pct_default = float(lp_cfg.get("trial_pct", 55.0) or 55.0)
    working_days = int(lp_cfg.get("working_days_month", 26) or 26)
    use_profile_pmax = bool(lp_cfg.get("use_profile_pmax", False))
    title_main = str(lp_cfg.get("title_main") or "ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH")
    title_trial = str(lp_cfg.get("title_trial") or "ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ")
    y_max_main = float(lp_cfg.get("y_max_main", 0) or 0)
    y_max_trial = float(lp_cfg.get("y_max_trial", 0) or 0)

    load_rows = []
    sum_pld = 0.0
    hourly_main = [0.0] * 24
    hourly_trial = [0.0] * 24

    for idx, item in enumerate(loads, 1):
        qty = float(item.get("qty", 1) or 0)
        p_dm = float(item.get("p_dm_kw", 0) or 0)
        p_ld = qty * p_dm
        sum_pld += p_ld

        # Per-item % of rated power (optional override; defaults to main_pct 80-90% & trial_pct 50-60%)
        raw_mp = item.get("main_pct")
        item_main_pct = float(raw_mp) if (raw_mp is not None and str(raw_mp).strip() != "") else main_pct_default
        raw_tp = item.get("trial_pct")
        item_trial_pct = float(raw_tp) if (raw_tp is not None and str(raw_tp).strip() != "") else trial_pct_default

        mask_main = parse_hour_ranges(item.get("hours_main"), default_spec="7-11, 13-17")
        raw_ht = item.get("hours_trial")
        mask_trial = parse_hour_ranges(raw_ht, default_spec=format_hour_ranges(mask_main)) if (raw_ht is not None and raw_ht != "") else list(mask_main)

        p_eff_main = round(p_ld * (item_main_pct / 100.0), 2)
        p_eff_trial = round(p_ld * (item_trial_pct / 100.0), 2)

        for h in range(24):
            if mask_main[h]:
                hourly_main[h] += p_eff_main
            if mask_trial[h]:
                hourly_trial[h] += p_eff_trial

        hrs_main = sum(mask_main)
        hrs_trial = sum(mask_trial)
        purpose = _infer_load_purpose(item.get("name", ""), item.get("purpose"))

        load_rows.append({
            "stt": idx,
            "name": item.get("name", f"Thiết bị {idx}"),
            "unit": item.get("unit", "Máy"),
            "purpose": purpose,
            "qty": qty,
            "p_dm_kw": round(p_dm, 2),
            "p_ld_kw": round(p_ld, 2),
            "main_pct": round(item_main_pct, 2),
            "trial_pct": round(item_trial_pct, 2),
            "k_main": round(item_main_pct / 100.0, 4),
            "k_trial": round(item_trial_pct / 100.0, 4),
            "hours_main": format_hour_ranges(mask_main),
            "hours_trial": format_hour_ranges(mask_trial),
            "hours_count_main": hrs_main,
            "hours_count_trial": hrs_trial,
            "mask_main": mask_main,
            "mask_trial": mask_trial,
            "p_eff_main_kw": p_eff_main,
            "p_eff_trial_kw": p_eff_trial,
            "e_day_main_kwh": round(p_eff_main * hrs_main, 2),
            "e_day_trial_kwh": round(p_eff_trial * hrs_trial, 2),
        })

    hourly_main = [round(v, 2) for v in hourly_main]
    hourly_trial = [round(v, 2) for v in hourly_trial]
    stats_main = _summarize_24h_curve(hourly_main, working_days)
    stats_trial = _summarize_24h_curve(hourly_trial, working_days)

    load_profile = {
        "cfg": {
            "title_main": title_main,
            "title_trial": title_trial,
            "main_pct": round(main_pct_default, 1),
            "trial_pct": round(trial_pct_default, 1),
            "working_days_month": working_days,
            "y_max_main": y_max_main,
            "y_max_trial": y_max_trial,
            "use_profile_pmax": use_profile_pmax,
        },
        "main_24h": hourly_main,
        "trial_24h": hourly_trial,
        "stats_main": stats_main,
        "stats_trial": stats_trial,
        "rows": load_rows,
    }

    p_max_formula = sum_pld * ksd * kdt
    p_max = stats_main["p_max_kw"] if (use_profile_pmax and stats_main["p_max_kw"] > 0) else p_max_formula
    s_tt = p_max / cos_phi if sum_pld > 0 else 0.0
    rec_kva = select_recommended_kva(s_tt) if s_tt > 0 else 250

    auto_select = bool(params.get("auto_select_mba", False))
    requested_kva = int(params.get("mba_kva", 400))
    if auto_select and s_tt > 0:
        mba_kva = rec_kva
    else:
        # Snap to nearest valid standard kVA if needed
        mba_kva = requested_kva if requested_kva in MBA_CATALOG else min(
            STANDARD_KVA_LIST, key=lambda x: abs(x - requested_kva)
        )

    mba = MBA_CATALOG[mba_kva]
    load_pct = (s_tt / mba_kva * 100.0) if mba_kva > 0 else 0.0

    # 2. Thông số điện (thống nhất cùng cấp điện áp danh định thứ cấp U2đm = 0,4 kV / 400V)
    u_hv = float(params.get("voltage_hv_kv", 22.0))
    u_lv = float(params.get("voltage_lv_kv", 0.4))
    k_overload = float(params.get("overload_factor", 1.4))

    i1_dm = mba_kva / (math.sqrt(3.0) * u_hv)
    i2_dm = mba_kva / (math.sqrt(3.0) * u_lv)
    i2_max_overload = i2_dm * k_overload
    i_sc_lv_ka = (i2_dm / (mba["uk_pct"] / 100.0)) / 1000.0

    # Chọn cáp đồng đơn lõi hạ áp CXV 0,6kV (1 lõi) & kiểm tra dòng cho phép
    lv_phase_mm2 = mba["lv_phase_mm2"]
    lv_phase_runs = mba["lv_phase_runs"]
    lv_neutral_mm2 = mba["lv_neutral_mm2"]
    lv_neutral_runs = mba["lv_neutral_runs"]
    lv_runs = lv_phase_runs
    lv_total_cores = 3 * lv_phase_runs + lv_neutral_runs
    lv_amp_total = mba["lv_cable_amp"]
    lv_cable_ok = lv_amp_total >= i2_max_overload

    # Tổn hao & hiệu suất MBA
    core_type = params.get("core_type", "amorphous")
    po_w = mba["po_amorph"] if core_type == "amorphous" else mba["po_silicon"]
    pk_w = mba["pk_w"]
    beta = min(load_pct / 100.0, 1.4) if s_tt > 0 else 0.70
    delta_p_w = po_w + (beta ** 2) * pk_w
    p_out_w = max(mba_kva * beta * cos_phi * 1000.0, 1.0)
    efficiency_pct = (p_out_w / (p_out_w + delta_p_w)) * 100.0
    # Tổn thất điện năng năm (T_max ~ 4500h, tau ~ 3000h)
    annual_loss_kwh = (po_w * 8760.0 + (beta ** 2) * pk_w * 3000.0) / 1000.0
    # Nhiệt độ dầu ước tính lớp trên cùng
    ambient_c = float(params.get("ambient_temp_c", 45.0))
    oil_temp_c = ambient_c + 15.0 + 42.0 * (beta ** 1.6)

    # Thiết bị đóng cắt & bảo vệ
    is_35kv = u_hv >= 30.0
    dual_voltage = bool(params.get("dual_voltage", False))
    voltage_label = f"35(22)/{u_lv:g}kV" if (is_35kv and dual_voltage) else f"{u_hv:g}/{u_lv:g}kV"
    la_mount = params.get("la_mount", "mba_lid" if params.get("station_type") == "treo_cot_doi_ngang_16m" else "crossarm")
    fco_code = "FCO 35kV - 100A" if is_35kv else "FCO 24kV - 100A"
    la_code = ("LA-48kV (35kV cách ly)" if dual_voltage else "LA-30 (35kV)") if is_35kv else "LA-18 (22kV)"
    insulator_code = "SĐ-35kV-P" if is_35kv else "SĐ-22kV-P"
    fuse_code = mba["fuse_35kv"] if is_35kv else mba["fuse_22kv"]
    hv_cable_spec = "M-XLPE-BP-35 (35kV)" if is_35kv else "M/XLPE-35 (12,7/24kV)"
    hv_max_kv = 38.5 if is_35kv else 24.0
    bil_kv = 170 if is_35kv else 125
    safety_clearance_m = 1.5 if is_35kv else 1.0  # Khoảng cách an toàn điện theo TT39/2020/TT-BCT

    # 3. Kết cấu & Tiếp địa
    station_type = params.get("station_type", "treo_2cot_hinh2")
    pole_type = params.get("pole_type", "CS-12" if station_type == "treo_cot_sat" else "BTLT-12")
    if station_type == "treo_cot_sat":
        if pole_type in POLE_SPECS and POLE_SPECS[pole_type].get("is_steel"):
            base_pole_spec = POLE_SPECS[pole_type]
        else:
            ref_len = float(POLE_SPECS.get(pole_type, POLE_SPECS["BTLT-12"])["length_m"])
            cs_key = "CS-10" if ref_len <= 10.5 else ("CS-12" if ref_len <= 12.5 else ("CS-14" if ref_len <= 14.5 else "CS-16"))
            base_pole_spec = POLE_SPECS[cs_key]
    else:
        if pole_type in POLE_SPECS and not POLE_SPECS[pole_type].get("is_steel"):
            base_pole_spec = POLE_SPECS[pole_type]
        else:
            ref_len = float(POLE_SPECS.get(pole_type, POLE_SPECS["BTLT-12"])["length_m"])
            bt_key = "BTLT-10" if ref_len <= 10.2 else ("BTLT-12" if ref_len <= 12.5 else ("BTLT-14" if ref_len <= 14.5 else "BTLT-16"))
            base_pole_spec = POLE_SPECS[bt_key]

    pole_custom_len = float(params.get("pole_custom_length_m") or 0.0)
    if 6.0 <= pole_custom_len <= 24.0:
        if station_type == "treo_cot_sat":
            above_c = round(pole_custom_len, 2)
            top_d = max(360, round(500 - pole_custom_len * 6.0))
            bot_d = 950
            mass_cs = round(pole_custom_len * 88.0)
            pole_spec = {
                "code": f"CS-{pole_custom_len:g}",
                "length_m": above_c,
                "buried_m": 0.0,
                "above_m": above_c,
                "top_dia_mm": top_d,
                "bot_dia_mm": bot_d,
                "mass_kg": mass_cs,
                "price": round(mass_cs * 45_000),
                "is_steel": True,
                "profile": f"Giàn thép hình 4 góc mạ kẽm cao {above_c:g}m (bản mã chân 950mm)",
            }
        else:
            buried_c = round(max(1.5, min(3.2, pole_custom_len * 0.165)), 2)
            above_c = round(pole_custom_len - buried_c, 2)
            top_d = 210 if pole_custom_len >= 16.0 else 190
            bot_d = round(top_d + pole_custom_len * 13.3)
            pole_spec = {
                "code": f"BTLT-{pole_custom_len:g}",
                "length_m": round(pole_custom_len, 2),
                "buried_m": buried_c,
                "above_m": above_c,
                "top_dia_mm": top_d,
                "bot_dia_mm": bot_d,
                "mass_kg": round(pole_custom_len * 112.0),
                "price": round(pole_custom_len * 820_000),
            }
    else:
        pole_spec = dict(base_pole_spec)

    # Chụp đầu cột (dùng khi trụ BTLT hơi thấp cần nâng cao đỉnh đỡ dây/FCO/LA)
    pole_cap_enabled = bool(params.get("pole_cap_enabled", False))
    pole_cap_type = params.get("pole_cap_type", "pipe_d219")
    cap_spec = POLE_CAP_CATALOG.get(pole_cap_type, POLE_CAP_CATALOG["pipe_d219"])
    pole_cap_height_m = round(max(0.4, min(5.0, float(params.get("pole_cap_height_m") or 1.5))), 2) if pole_cap_enabled else 0.0

    # Đấu nối dây từ trụ điện hiện hữu gần nhất đến TBA (trường hợp dựng trụ mới)
    has_approach_span = bool(params.get("has_approach_span", False))
    approach_span_m = round(max(3.0, min(500.0, float(params.get("approach_span_m") or 25.0))), 1) if has_approach_span else 0.0
    default_app_wire = "M-XLPE-50"
    approach_wire_type = params.get("approach_wire_type") or default_app_wire
    if approach_wire_type not in APPROACH_WIRE_CATALOG:
        approach_wire_type = default_app_wire
    approach_wire_spec = APPROACH_WIRE_CATALOG[approach_wire_type]
    approach_intermediate_poles = max(0, min(10, int(params.get("approach_intermediate_poles") or 0))) if has_approach_span else 0
    approach_tap_crossarm = bool(params.get("approach_tap_crossarm", True)) if has_approach_span else False

    use_existing_poles = bool(params.get("use_existing_poles", True))
    top_crossarm = params.get("top_crossarm", "DT-10T")
    grounding_type = params.get("grounding_type", "SHARED")
    soil_rho = float(params.get("soil_resistivity", 80.0))
    grounding_res = calculate_grounding_resistance(grounding_type, soil_rho)

    # Quy cách tủ điện hạ áp & kiểm tra lắp đặt thực tế 1:1 (mm)
    outgoing_feeders = max(2, min(12, int(params.get("outgoing_feeders", 4))))
    cab_w_def, cab_h_def, cab_d_def = mba["cabinet_size"]
    cab_w_ov = int(float(params.get("cabinet_width_mm") or 0))
    cab_h_ov = int(float(params.get("cabinet_height_mm") or 0))
    cab_d_ov = int(float(params.get("cabinet_depth_mm") or 0))
    cab_w = cab_w_ov if cab_w_ov > 0 else cab_w_def
    cab_h = cab_h_ov if cab_h_ov > 0 else cab_h_def
    cab_d = cab_d_ov if cab_d_ov > 0 else cab_d_def
    branch_w_ov = int(float(params.get("branch_mccb_w_mm") or 0))
    cab_layout = _compute_cabinet_layout(
        mba_kva, mba["mccb_a"], i2_dm, cab_w, cab_h, cab_d, outgoing_feeders, branch_w_ov
    )

    # Giải quyết chủng loại móng (tự đề xuất theo chiều cao/kiểu cột, cho phép đổi thủ công + chọn CG/TC)
    fnd_recommended_key = recommend_foundation_type(station_type, pole_spec["length_m"])
    fnd_auto = bool(params.get("foundation_auto", False))
    raw_fnd_type = str(params.get("foundation_type") or "").strip()
    raw_fnd_norm = FOUNDATION_LEGACY_ALIASES.get(raw_fnd_type, raw_fnd_type)
    if station_type == "bet_kiosk":
        fnd_key_resolved = "BE-TRAM-KIOSK"
    elif station_type == "treo_cot_sat":
        fnd_key_resolved = raw_fnd_norm if (not fnd_auto and raw_fnd_norm in FOUNDATION_CATALOG) else "MONG-COT-SAT"
    elif fnd_auto or not raw_fnd_norm or raw_fnd_norm not in FOUNDATION_CATALOG:
        fnd_key_resolved = fnd_recommended_key
    else:
        fnd_key_resolved = raw_fnd_norm

    fnd_method = "TC" if str(params.get("foundation_method", "CG")).upper() == "TC" else "CG"
    fnd_spec_resolved = resolve_foundation_spec(fnd_key_resolved, pole_spec["length_m"], fnd_method)
    fnd_recommended_spec = resolve_foundation_spec(fnd_recommended_key, pole_spec["length_m"], fnd_method)
    include_dzta_supplements = bool(params.get("include_dzta_supplements", False))

    # Chọn danh mục bản vẽ mẫu 2026 + tờ móng DZTA 9/2026 (nguồn dữ liệu duy nhất từ engine/sample_drawings_catalog.json)
    sample_drawings = select_sample_drawings(
        station_type=station_type,
        pole_length_m=pole_spec["length_m"],
        grounding_type=grounding_type,
        mba_kva=mba_kva,
        la_mount=la_mount,
        foundation_type=fnd_key_resolved,
        foundation_code=fnd_spec_resolved["display_code"],
        include_dzta_supplements=include_dzta_supplements,
    )

    # Cao trình & khoảng cách an toàn 3D/2D thực tế (cộng thêm chiều cao chụp đầu cột nếu có)
    pole_above_base = pole_spec["above_m"]
    pole_above = round(pole_above_base + pole_cap_height_m, 2)
    pole_buried = (
        round(fnd_spec_resolved["depth_mm"] / 1000.0, 2)
        if (station_type not in ("bet_kiosk", "treo_cot_sat") and fnd_spec_resolved.get("depth_mm"))
        else pole_spec["buried_m"]
    )
    if station_type == "gian_2cot":
        elev_fco = min(float(params.get("elevation_fco_m", pole_above - 1.9)), pole_above - 1.55)
        elev_la = min(float(params.get("elevation_la_m", elev_fco - 1.5)), elev_fco - 1.20)
        elev_mba_clamped = min(float(params.get("elevation_mba_m", 4.2)), elev_la - 2.6)
    elif station_type in ("treo_cot_doi_ngang_16m", "treo_cot_doi_doc"):
        elev_fco = min(float(params.get("elevation_fco_m", pole_above - 2.8)), pole_above - 2.0)
        elev_la = min(float(params.get("elevation_la_m", 7.5)), elev_fco - 1.8)
        elev_mba_clamped = min(float(params.get("elevation_mba_m", 4.0)), elev_la - 2.2)
    elif station_type == "treo_cot_sat":
        # Theo đúng cao trình bản vẽ mẫu TBA-127: Đỉnh ĐZ22kV (10m..16m) > Xà FCO-CS (-1,0m) > Xà XĐSTG-CS (-2,5m) > Xà XĐMBA-CS (+4,0m) > Tủ (+1,5m)
        elev_fco = min(float(params.get("elevation_fco_m", pole_above - 1.0)), pole_above - 0.90)
        elev_la = min(float(params.get("elevation_la_m", elev_fco - 1.5)), elev_fco - 1.20)
        elev_mba_clamped = min(float(params.get("elevation_mba_m", 4.0)), elev_la - 2.2)
    else:
        elev_la = min(float(params.get("elevation_la_m", pole_above - 1.0)), pole_above - 0.95)
        elev_fco = min(float(params.get("elevation_fco_m", elev_la - 1.0)), elev_la - 0.95)
        elev_mba_clamped = 0.55 if station_type == "bet_kiosk" else min(float(params.get("elevation_mba_m", 4.0)), elev_fco - 2.4)
    elev_cab = 0.55 if station_type == "bet_kiosk" else float(params.get("elevation_cabinet_m", 1.5))
    pole_spacing_m = (
        0.96 if station_type in ("treo_cot_doi_ngang_16m", "treo_cot_doi_doc") else
        2.6 if station_type == "treo_2cot_hinh2" else
        (2.8 if station_type == "gian_2cot" else 0.0)
    )

    frac_pole = min(1.0, max(0.0, (pole_above - elev_mba_clamped) / max(0.1, pole_spec["length_m"])))
    pole_r_at_mba_mm = (pole_spec["top_dia_mm"] / 2.0) + frac_pole * ((pole_spec["bot_dia_mm"] - pole_spec["top_dia_mm"]) / 2.0)
    if station_type == "treo_1cot":
        mba_to_pole_mm = round(920.0 - pole_r_at_mba_mm - mba["tank_l"] / 2.0)
    elif station_type == "treo_cot_sat":
        mba_to_pole_mm = round(1180.0 - pole_r_at_mba_mm - mba["tank_l"] / 2.0)
    elif station_type == "treo_2cot_hinh2":
        mba_to_pole_mm = round(960.0 - pole_r_at_mba_mm - mba["tank_l"] / 2.0)
    elif station_type in ("treo_cot_doi_ngang_16m", "treo_cot_doi_doc"):
        mba_to_pole_mm = round(1020.0 - pole_r_at_mba_mm - mba["tank_l"] / 2.0)
    elif station_type == "gian_2cot":
        mba_to_pole_mm = round((pole_spacing_m * 1000.0) / 2.0 - pole_r_at_mba_mm - mba["tank_l"] / 2.0)
    else:
        mba_to_pole_mm = None

    cab_to_mba_mm = (
        round((elev_mba_clamped - (elev_cab + cab_h / 1000.0)) * 1000.0)
        if station_type in ("treo_1cot", "treo_2cot_hinh2", "gian_2cot", "treo_cot_sat") else None
    )
    fco_to_mba_top_mm = (
        round((elev_fco - (elev_mba_clamped + mba["total_h"] / 1000.0)) * 1000.0)
        if station_type != "bet_kiosk" else None
    )
    if station_type == "bet_kiosk":
        pole_to_footing_edge_mm = None
    elif fnd_spec_resolved.get("is_double"):
        fnd_eff_l = fnd_spec_resolved.get("body_l_mm") or fnd_spec_resolved["length_mm"]
        fnd_eff_w = fnd_spec_resolved.get("body_w_mm") or fnd_spec_resolved["width_mm"]
        # Cột đôi ghép (DZTA-36/36A/46C/46D) khoảng cách tim 500-600mm; trạm 2 cột hình II dùng 2 móng đơn riêng
        eff_sp_mm = (
            600.0 if fnd_key_resolved in ("MTDB-2A", "MTDB-3A") else
            (500.0 if fnd_key_resolved in ("MTD-1", "MTD-2") else pole_spacing_m * 1000.0)
        ) if station_type in ("treo_cot_doi_ngang_16m", "treo_cot_doi_doc") else pole_spacing_m * 1000.0
        pole_to_footing_edge_mm = round(min(
            (fnd_eff_l - (eff_sp_mm + pole_spec["bot_dia_mm"])) / 2.0,
            (fnd_eff_w - pole_spec["bot_dia_mm"]) / 2.0,
        ))
    else:
        pole_to_footing_edge_mm = round(min(
            (fnd_spec_resolved["length_mm"] - pole_spec["bot_dia_mm"]) / 2.0,
            (fnd_spec_resolved["width_mm"] - pole_spec["bot_dia_mm"]) / 2.0,
        ))

    clearances = {
        "hv_phase_spacing_mm": 750 if is_35kv else 500,
        "hv_phase_min_mm": 450 if is_35kv else 320,
        "fco_to_mba_top_mm": fco_to_mba_top_mm,
        "cab_to_mba_mm": cab_to_mba_mm,
        "mba_to_pole_mm": mba_to_pole_mm,
        "pole_r_at_mba_mm": round(pole_r_at_mba_mm, 1),
        "pole_to_footing_edge_mm": pole_to_footing_edge_mm,
    }

    # Kiểm tra cơ khí lực gió tác dụng lên MBA + cột (đơn giản theo áp lực gió chuẩn QCVN)
    wind_dan = float(params.get("wind_pressure_dan", 125.0))
    mba_area_m2 = (mba["tank_l"] / 1000.0) * (mba["tank_h"] / 1000.0)
    f_wind_mba_dan = 1.2 * wind_dan * mba_area_m2
    elev_mba = float(params.get("elevation_mba_m", 4.0))
    moment_mba_danm = f_wind_mba_dan * elev_mba

    # Cảnh báo kỹ thuật tự động (Design Rule Checks - DRC)
    warnings: List[Dict[str, str]] = []
    warnings.extend(sample_drawings["warnings"])
    if s_tt > 0 and load_pct > 90.0:
        warnings.append({
            "level": "error",
            "code": "OVERLOAD",
            "msg": f"MBA mang tải {load_pct:.1f}% (> 90%). Khuyến nghị nâng công suất lên {rec_kva} kVA."
        })
    elif s_tt > 0 and load_pct < 35.0:
        warnings.append({
            "level": "warn",
            "code": "UNDERLOAD",
            "msg": f"MBA mang tải thấp ({load_pct:.1f}% < 35%), gây tăng tổn hao không tải. Có thể cân nhắc {rec_kva} kVA."
        })
    if not lv_cable_ok:
        warnings.append({
            "level": "error",
            "code": "CABLE_AMP",
            "msg": f"Dòng quá tải {i2_max_overload:.0f}A vượt khả năng mang tải cáp hạ áp ({lv_amp_total}A)."
        })
    if not grounding_res["passed"]:
        warnings.append({
            "level": "error",
            "code": "GROUNDING",
            "msg": grounding_res["note"]
        })
    if station_type == "treo_1cot" and mba_kva > 250:
        warnings.append({
            "level": "warn",
            "code": "STRUCT_1POLE",
            "msg": f"MBA {mba_kva} kVA (khối lượng {mba['mass_kg']} kg) đặt trên 1 cột đơn cần thanh chống TC-MBA hoặc chuyển sang trạm 2 cột / trạm giàn."
        })
    if station_type in ("treo_1cot", "treo_2cot_hinh2", "treo_cot_doi_ngang_16m", "treo_cot_doi_doc", "treo_cot_sat") and mba_kva > 630:
        warnings.append({
            "level": "error",
            "code": "STRUCT_OVERWEIGHT",
            "msg": f"MBA {mba_kva} kVA ({mba['mass_kg']} kg) vượt tải trọng trạm treo trên cột. Khuyến nghị dùng Trạm giàn hoặc Trạm bệt/Kiosk."
        })
    if not cab_layout["fits_width"]:
        warnings.append({
            "level": "error",
            "code": "CAB_WIDTH_OVERFLOW",
            "msg": (
                f"Tủ hạ áp W={cab_w}mm không đủ chỗ lắp {outgoing_feeders} MCCB nhánh ({cab_layout['branch_mccb_w_mm']}mm/cái + khe {cab_layout['branch_gap_min_mm']}mm): "
                f"Ngăn PP thực có {cab_layout['dist_bay_w_mm']}mm, yêu cầu tối thiểu {cab_layout['required_dist_bay_w_mm']}mm "
                f"(THIẾU {cab_layout['overflow_w_mm']}mm). Nâng chiều rộng tủ lên ≥ {cab_layout['recommended_cab_w_mm']}mm."
            ),
        })
    if not cab_layout["fits_height"]:
        warnings.append({
            "level": "error",
            "code": "CAB_HEIGHT_OVERFLOW",
            "msg": (
                f"Tủ hạ áp H={cab_h}mm thiếu chiều cao lắp AT tổng ({cab_layout['main_mccb_h_mm']}mm) + thanh cái + AT nhánh ({cab_layout['branch_mccb_h_mm']}mm): "
                f"cần ≥ {cab_layout['required_h_mm']}mm (thiếu {cab_layout['overflow_h_mm']}mm)."
            ),
        })
    if cab_to_mba_mm is not None and cab_to_mba_mm < 400:
        warnings.append({
            "level": "error" if cab_to_mba_mm < 200 else "warn",
            "code": "CAB_MBA_CLASH",
            "msg": f"Khoảng hở Đỉnh Tủ hạ áp → Đáy MBA chỉ còn {cab_to_mba_mm}mm (< 400mm). Cần hạ cao trình tủ hoặc nâng cao trình MBA.",
        })
    if mba_to_pole_mm is not None and mba_to_pole_mm < 70:
        warnings.append({
            "level": "error" if mba_to_pole_mm < 0 else "warn",
            "code": "MBA_POLE_CLASH",
            "msg": f"Khe hở thân MBA → bề mặt cột BTLT chỉ còn {mba_to_pole_mm}mm (< 70mm). Cần tăng vươn xà đỡ MBA.",
        })
    if pole_to_footing_edge_mm is not None and pole_to_footing_edge_mm < 200:
        warnings.append({
            "level": "warn",
            "code": "POLE_FOOTING_COVER",
            "msg": f"Lớp bê tông bảo vệ từ mép cột đến mép móng chỉ còn {pole_to_footing_edge_mm}mm (< 200mm) với khoảng cách tim cột {pole_spacing_m:.2f}m.",
        })
    req_pole_above_m = 12.2 if station_type in ("treo_cot_doi_ngang_16m", "treo_cot_doi_doc") else (11.0 if is_35kv else 9.4)
    if station_type != "bet_kiosk" and pole_above < req_pole_above_m:
        warnings.append({
            "level": "warn",
            "code": "LOW_POLE_HEIGHT",
            "msg": (
                f"Cột {pole_spec['code']} (nổi {pole_above_base:.2f}m"
                + (f" + chụp {pole_cap_height_m:.2f}m = {pole_above:.2f}m" if pole_cap_enabled else "")
                + f") hơi thấp so với mức khuyến nghị ≥ {req_pole_above_m:.1f}m cho TBA {u_hv:g}kV. "
                "Nên chọn cột cao hơn hoặc bật 'Lắp chụp đầu cột' nối dài ngọn."
            ),
        })
    if fco_to_mba_top_mm is not None and fco_to_mba_top_mm < 900:
        warnings.append({
            "level": "warn",
            "code": "LOW_FCO_MBA_CLEARANCE",
            "msg": f"Khoảng hở từ đáy FCO đến đỉnh sứ MBA chỉ còn {fco_to_mba_top_mm}mm (< 900mm) do trụ thấp. Khuyến nghị lắp chụp đầu cột để nâng FCO/LA.",
        })
    if has_approach_span and approach_span_m > 75.0 and approach_intermediate_poles == 0:
        warnings.append({
            "level": "warn",
            "code": "LONG_APPROACH_SPAN",
            "msg": f"Khoảng vượt từ trụ gần nhất đến TBA là {approach_span_m:g}m (> 75m) chưa bố trí cột trung gian — nên thêm ≥ 1 cột BTLT trung gian để đảm bảo độ võng dây.",
        })
    if fnd_spec_resolved.get("missing_ddat_note"):
        warnings.append({
            "level": "warn",
            "code": "FND_MISSING_DDAT",
            "msg": f"Móng {fnd_spec_resolved['code']}: {fnd_spec_resolved['missing_ddat_note']}",
        })
    if fnd_key_resolved != fnd_recommended_key and station_type != "bet_kiosk":
        warnings.append({
            "level": "warn",
            "code": "FND_MANUAL_OVERRIDE",
            "msg": f"Đang chọn thủ công móng {fnd_spec_resolved['display_code']} (đề xuất mặc định theo cột {pole_spec['code']} là {fnd_recommended_spec['code']}).",
        })
    if not warnings:
        warnings.append({
            "level": "ok",
            "code": "DRC_PASS",
            "msg": "Tất cả thông số điện, cơ khí, tiếp địa, lắp đặt tủ hạ áp 1:1 và khoảng cách an toàn đều ĐẠT chuẩn EVN (QĐ 1299 / QĐ 178)."
        })

    # 4. Bảng liệt kê vật tư - thiết bị (BOM) & Dự toán chi phí chuẩn EVNCPC
    use_stock = bool(params.get("use_inventory_stock", True))
    item_overrides: Dict[str, Dict[str, Any]] = params.get("item_overrides") or {}
    hotline = bool(params.get("hotline_construction", True))
    include_fence = bool(params.get("include_fence", False))
    hv_cable_len = float(params.get("hv_cable_length_m", 21.0))
    lv_cable_len = float(params.get("lv_cable_length_m", 16.0))

    bom_electrical: List[Dict[str, Any]] = []
    bom_civil: List[Dict[str, Any]] = []

    def _safe_float_ov(raw_val: Any, fallback: float) -> float:
        if raw_val is None or isinstance(raw_val, bool):
            return fallback
        if isinstance(raw_val, (int, float)):
            return float(raw_val) if math.isfinite(float(raw_val)) else fallback
        s = str(raw_val).strip().replace(",", ".")
        if not s:
            return fallback
        try:
            f = float(s)
            return f if math.isfinite(f) else fallback
        except ValueError:
            return fallback

    def add_elec(item_id: str, name: str, code: str, unit: str, qty: float, price: float, stock_eligible: bool = False, category: str = "VL", note: str = ""):
        ov = item_overrides.get(item_id) or {}
        eff_qty = _safe_float_ov(ov.get("qty"), qty) if "qty" in ov else qty
        eff_cat_price = _safe_float_ov(ov.get("catalog_price"), price) if "catalog_price" in ov else price
        if "is_stock" in ov and ov["is_stock"] is not None:
            is_stock = bool(ov["is_stock"])
        else:
            is_stock = use_stock and stock_eligible
        eff_price = 0.0 if is_stock else eff_cat_price
        bom_electrical.append({
            "id": item_id,
            "stt": len(bom_electrical) + 1,
            "name": name,
            "code": code,
            "unit": unit,
            "qty": excel_round(eff_qty, 2),
            "catalog_price": excel_round(eff_cat_price),
            "unit_price": excel_round(eff_price),
            "total": excel_round(excel_round(eff_qty, 2) * excel_round(eff_price)),
            "total_new": excel_round(excel_round(eff_qty, 2) * excel_round(eff_cat_price)),
            "is_stock": is_stock,
            "default_stock": stock_eligible,
            "category": category,  # TB (Thiết bị) | VL (Vật liệu điện)
            "note": "Sử dụng VTTB tồn kho" if is_stock else note,
        })

    def add_civil(item_id: str, name: str, code: str, unit: str, qty: float, price: float, mass_kg: float = 0.0, note: str = ""):
        ov = item_overrides.get(item_id) or {}
        eff_qty = _safe_float_ov(ov.get("qty"), qty) if "qty" in ov else qty
        eff_cat_price = _safe_float_ov(ov.get("catalog_price"), price) if "catalog_price" in ov else price
        is_stock = bool(ov["is_stock"]) if ("is_stock" in ov and ov["is_stock"] is not None) else False
        eff_price = 0.0 if is_stock else eff_cat_price
        bom_civil.append({
            "id": item_id,
            "stt": len(bom_civil) + 1,
            "name": name,
            "code": code,
            "unit": unit,
            "qty": excel_round(eff_qty, 2),
            "mass_kg": excel_round(mass_kg, 2),
            "catalog_price": excel_round(eff_cat_price),
            "unit_price": excel_round(eff_price),
            "total": excel_round(excel_round(eff_qty, 2) * excel_round(eff_price)),
            "total_new": excel_round(excel_round(eff_qty, 2) * excel_round(eff_cat_price)),
            "is_stock": is_stock,
            "default_stock": False,
            "note": "Sử dụng VTTB tồn kho" if is_stock else note,
        })

    # --- PHẦN THIẾT BỊ & VẬT LIỆU ĐIỆN ---
    mba_price = mba["price_amorph"] if core_type == "amorphous" else mba["price_silicon"]
    core_label = "Amorphous" if core_type == "amorphous" else "Tôn silic tổn hao thấp"
    add_elec(
        "elec_mba",
        f"Máy biến áp 3 pha {core_label} {u_hv:g}/{u_lv:g}kV - {mba_kva}kVA",
        f"{u_hv:g}/{u_lv:g}kV-{mba_kva}kVA", "Máy", 1, mba_price,
        stock_eligible=True, category="TB", note=f"Po={po_w}W, Pk={pk_w}W, Uk={mba['uk_pct']}%"
    )
    add_elec(
        "elec_la",
        f"Chống sét van không khe hở {la_code}, đường rò ≥31mm/kV",
        la_code, "Cái", 3, UNIT_PRICES_VND["la_30kv" if is_35kv else "la_18kv"],
        stock_eligible=True, category="TB"
    )
    if station_type == "bet_kiosk":
        add_elec(
            "elec_rmu",
            f"Tủ trung thế RMU {hv_max_kv:g}kV 630A (2 ngăn LBS + 1 ngăn cầu chì bảo vệ MBA)",
            f"RMU-{hv_max_kv:g}kV", "Tủ", 1, UNIT_PRICES_VND["rmu_24kv"],
            stock_eligible=False, category="TB"
        )
        add_elec(
            "elec_kiosk",
            "Vỏ trạm Kiosk hợp bộ 3 ngăn (Trung áp - MBA - Hạ áp) sơn tĩnh điện ngoài trời",
            f"KIOSK-{mba_kva}", "Bộ", 1, UNIT_PRICES_VND["kiosk_enclosure"],
            stock_eligible=False, category="TB"
        )
    else:
        add_elec(
            "elec_fco",
            f"Cầu chì tự rơi {fco_code} cách điện Polymer, đường rò ≥31mm/kV",
            fco_code, "Cái", 3, UNIT_PRICES_VND["fco_35kv" if is_35kv else "fco_24kv"],
            stock_eligible=True, category="TB"
        )
        add_elec("elec_fuse", f"Dây chảy bằng chì {fuse_code}", fuse_code, "Dây", 3, UNIT_PRICES_VND["fuse_link"], stock_eligible=True, category="TB", note="Phụ kiện FCO — phân loại Thiết bị theo Tờ trình 273/QLĐT")

    # Tủ điện hạ áp + MCCB + TI + Công tơ + Thanh cái (dùng cab_w, cab_h, cab_d đã xử lý ở trên)
    cab_price = UNIT_PRICES_VND["cabinet_steel_large"] if mba_kva >= 630 else UNIT_PRICES_VND["cabinet_composite"]
    add_elec(
        "elec_cabinet",
        f"Vỏ tủ điện hạ thế 3 pha {mba_kva}kVA KT ({cab_w}x{cab_h}x{cab_d})mm kèm thanh cái đồng {mba['busbar_spec']}",
        f"TĐHT-{mba_kva}kVA", "Tủ", 1, cab_price, stock_eligible=True, category="TB"
    )
    mccb_price = (
        UNIT_PRICES_VND["acb_1600"] if mba["mccb_a"] >= 1250 else
        UNIT_PRICES_VND["mccb_1000"] if mba["mccb_a"] >= 800 else
        UNIT_PRICES_VND["mccb_630"] if mba["mccb_a"] >= 630 else
        UNIT_PRICES_VND["mccb_400"] if mba["mccb_a"] >= 300 else
        UNIT_PRICES_VND["mccb_250"]
    )
    add_elec("elec_mccb", f"Áptômát tổng 3 pha {mba['mccb_a']}A", f"AT-{mba['mccb_a']}", "Cái", 1, mccb_price, stock_eligible=True, category="TB")
    add_elec("elec_ti", f"Biến dòng điện đo đếm hạ áp {mba['ti_ratio']} cấp 0,5", f"TI-{mba['ti_ratio']}", "Cái", 3, UNIT_PRICES_VND["ti_ct"], stock_eligible=False, category="TB")
    add_elec("elec_meter", "Công tơ điện tử 3 pha đo đếm gián tiếp", "Wh-3P", "Cái", 1, UNIT_PRICES_VND["meter_3ph"], stock_eligible=False, category="TB")

    if station_type != "bet_kiosk" or (has_approach_span and approach_intermediate_poles > 0):
        ins_qty = (6 if station_type != "bet_kiosk" else 0) + (3 * approach_intermediate_poles)
        add_elec(
            "elec_insulator",
            f"Sứ đứng Pinpost kèm ty {hv_max_kv:g}kV" + (f" (gồm {approach_intermediate_poles} cột trung gian)" if approach_intermediate_poles > 0 else ""),
            insulator_code, "Bộ", ins_qty, UNIT_PRICES_VND["pin_insulator_35kv" if is_35kv else "pin_insulator_24kv"],
            stock_eligible=True, category="TB", note="Cách điện — Thiết bị theo Tờ trình 273/QLĐT"
        )
    if has_approach_span:
        single_phase_wire_m = round(approach_span_m * 1.04 + 3.0 + approach_intermediate_poles * 1.2, 1)
        approach_wire_total_m = round(3.0 * single_phase_wire_m, 1)
        add_elec(
            "elec_approach_wire",
            f"{approach_wire_spec['name']} từ trụ gần nhất → TBA (L={approach_span_m:g}m × 3 pha)",
            approach_wire_spec["code"], "Mét", approach_wire_total_m, approach_wire_spec["price_m"],
            stock_eligible=True, category="TB",
            note=f"Dây dẫn điện (Thiết bị — Tờ trình 273/QLĐT); 3 pha × {single_phase_wire_m}m (kể cả độ võng 4% & lèo đấu nối)"
        )
        add_elec(
            "elec_tension_insulator",
            f"Chuỗi cách điện néo Polymer {hv_max_kv:g}kV kèm móc treo & khóa néo dây (2 đầu khoảng vượt)",
            f"CĐN-{hv_max_kv:g}kV", "Chuỗi", 6,
            UNIT_PRICES_VND["tension_insulator_35kv" if is_35kv else "tension_insulator_24kv"],
            stock_eligible=True, category="TB",
            note="Cách điện & phụ kiện đường dây (Thiết bị — Tờ trình 273/QLĐT)"
        )
        add_elec(
            "elec_approach_clamp",
            "Kẹp đấu rẽ nhánh trung thế & bọc cách điện tại trụ hiện hữu gần nhất",
            "KĐR-NR", "Cái", 3, UNIT_PRICES_VND["tap_clamp_kdrb35"],
            stock_eligible=False, category="TB", note="Phụ kiện đường dây — Thiết bị theo Tờ trình 273/QLĐT"
        )
    else:
        approach_wire_total_m = 0.0
    add_elec(
        "elec_hv_cable",
        f"Cáp đồng bọc PVC/XLPE trung áp {hv_cable_spec}",
        "M/XLPE-35" if not is_35kv else "M/XLPE-50", "Mét", hv_cable_len,
        UNIT_PRICES_VND["xlpe_35kv_m50_m" if is_35kv else "xlpe_24kv_m35_m"],
        stock_eligible=True, category="TB", note="Dây dẫn / Cáp điện — Thiết bị theo Tờ trình 273/QLĐT"
    )
    ph_unit_price = UNIT_PRICES_VND.get(f"cxv_{lv_phase_mm2}_m", UNIT_PRICES_VND["cxv_240_m"])
    n_unit_price = UNIT_PRICES_VND.get(f"cxv_{lv_neutral_mm2}_m", UNIT_PRICES_VND["cxv_120_m"])
    if lv_phase_mm2 == lv_neutral_mm2:
        add_elec(
            "elec_lv_cable",
            f"Cáp đồng đơn lõi bọc XLPE/PVC 0,6kV CXV-1×{lv_phase_mm2}mm² ({lv_total_cores} sợi đơn × {lv_cable_len:g}m)",
            f"CXV-{lv_phase_mm2}", "Mét", round(lv_total_cores * lv_cable_len, 2), ph_unit_price,
            stock_eligible=True, category="TB",
            note=f"Cáp điện (Thiết bị — Tờ trình 273/QLĐT); {mba['lv_cable_spec']} ({lv_total_cores} sợi đơn, Icp={lv_amp_total}A)"
        )
    else:
        add_elec(
            "elec_lv_cable",
            f"Cáp đồng đơn lõi pha XLPE/PVC 0,6kV CXV-1×{lv_phase_mm2}mm² ({3 * lv_phase_runs} sợi pha × {lv_cable_len:g}m)",
            f"CXV-{lv_phase_mm2}", "Mét", round(3 * lv_phase_runs * lv_cable_len, 2), ph_unit_price,
            stock_eligible=True, category="TB",
            note=f"Cáp điện (Thiết bị — Tờ trình 273/QLĐT); 3 pha × {lv_phase_runs} sợi/pha, Icp={lv_amp_total}A"
        )
        add_elec(
            "elec_lv_neutral",
            f"Cáp đồng đơn lõi trung tính XLPE/PVC 0,6kV CXV-1×{lv_neutral_mm2}mm² ({lv_neutral_runs} sợi N × {lv_cable_len:g}m)",
            f"CXV-{lv_neutral_mm2}", "Mét", round(lv_neutral_runs * lv_cable_len, 2), n_unit_price,
            stock_eligible=True, category="TB",
            note=f"Cáp điện (Thiết bị — Tờ trình 273/QLĐT); trung tính {lv_neutral_runs}×CXV-{lv_neutral_mm2}"
        )
    add_elec("elec_cdrb", "Cụm đấu rẽ dây bọc trung thế 50-95mm2 (Hotline)", "CĐRB-50", "Cái", 3, UNIT_PRICES_VND["tap_clamp_cdrb50"], stock_eligible=False, category="TB", note="Phụ kiện đường dây/TBA — Thiết bị theo Tờ trình 273/QLĐT")
    add_elec("elec_kr", "Kẹp đấu rẽ + kẹp răng trung thế 16-120mm2", "KR-16-120", "Cái", 6, UNIT_PRICES_VND["tooth_clamp_kr"], stock_eligible=True, category="TB", note="Phụ kiện đường dây/TBA — Thiết bị theo Tờ trình 273/QLĐT")
    lug_qty = lv_total_cores * 2 + 6
    lug_price = UNIT_PRICES_VND["lug_240"] if lv_phase_mm2 >= 185 else UNIT_PRICES_VND["lug_120"]
    add_elec("elec_lugs", f"Đầu cốt ép đồng 1 lỗ các loại (M{lv_phase_mm2} / M{lv_neutral_mm2} / M35)", f"ĐCB-M{lv_phase_mm2}", "Cái", lug_qty, lug_price, stock_eligible=True, category="TB", note="Đầu cốt — phân loại Thiết bị theo Tờ trình 273/QLĐT")
    add_elec("elec_caps", "Bộ nắp chụp cách điện silicon (CSV, FCO trên/dưới, sứ MBA)", "NC-24kV", "Bộ", 3,
             UNIT_PRICES_VND["cap_la"] + UNIT_PRICES_VND["cap_fco_top"] + UNIT_PRICES_VND["cap_fco_bot"] + UNIT_PRICES_VND["cap_hv_bushing"] + UNIT_PRICES_VND["cap_lv_bushing"],
             stock_eligible=False, category="VL")
    conduit_runs = 2 if lv_total_cores >= 10 else 1
    add_elec("elec_conduit", f"Ống nhựa xoắn luồn cáp bảo vệ Φ105 dày 5mm + đai thép ({conduit_runs} ống)", "Φ105", "Mét", round(lv_cable_len * conduit_runs, 2),
             UNIT_PRICES_VND["conduit_105_m"] + 4_000, stock_eligible=False, category="VL")
    add_elec("elec_ct_tba", "Chi tiết tiếp địa trên cột TBA (CT-TBA: 60m đồng M35, ống Φ22/18)", "CT-TBA", "Bộ", 1,
             UNIT_PRICES_VND["ct_tba_set"], stock_eligible=False, category="VL")
    add_elec("elec_signs", "Biển tên trạm biến áp + biển cấm trèo + biển tên cột (EVNCPC)", "BT-TBA", "Bộ", 1,
             UNIT_PRICES_VND["sign_tba"] + UNIT_PRICES_VND["sign_danger"] * 2, stock_eligible=False, category="VL")

    # --- PHẦN XÂY DỰNG (CỘT, XÀ MẠ KẼM, MÓNG, TIẾP ĐỊA NGẦM) ---
    steel_price = UNIT_PRICES_VND["steel_galv_kg"]
    total_steel_kg = 0.0
    total_concrete_m3 = 0.0

    # Cột BTLT / Cột sắt
    pole_count = 0
    if station_type in ("treo_1cot", "treo_cot_sat"):
        pole_count = 0 if use_existing_poles else 1
    elif station_type in ("treo_2cot_hinh2", "gian_2cot", "treo_cot_doi_ngang_16m", "treo_cot_doi_doc"):
        pole_count = 0 if use_existing_poles else 2
    elif station_type == "bet_kiosk":
        pole_count = 1  # 1 cột đầu vào cáp ngầm trung thế

    if pole_count > 0:
        pole_label = (
            f"Cột thép hình / giàn thép mạ kẽm nhúng nóng {pole_spec['code']} (cao {pole_spec['length_m']:g}m, {pole_spec['mass_kg']:g} kg)"
            if station_type == "treo_cot_sat"
            else f"Cột bê tông ly tâm dự ứng lực {pole_spec['code']} (cao {pole_spec['length_m']:g}m)"
        )
        add_civil(
            "civil_poles",
            pole_label,
            pole_spec["code"], "Cột", pole_count, pole_spec["price"],
            mass_kg=pole_count * pole_spec["mass_kg"],
            note=pole_spec.get("profile", "")
        )
    if has_approach_span and approach_intermediate_poles > 0:
        add_civil(
            "civil_approach_poles",
            f"Cột BTLT trung gian nhánh rẽ từ trụ gần nhất ({pole_spec['code']})",
            pole_spec["code"], "Cột", approach_intermediate_poles, pole_spec["price"],
            mass_kg=approach_intermediate_poles * pole_spec["mass_kg"],
            note=f"Bổ sung cho khoảng vượt L={approach_span_m:g}m"
        )

    # Chụp đầu cột thép mạ kẽm nối dài ngọn (khi trụ BTLT thấp)
    pole_cap_count = 0
    pole_cap_mass_kg = 0.0
    if pole_cap_enabled and pole_cap_height_m > 0:
        pole_cap_count = 2 if station_type in ("treo_2cot_hinh2", "gian_2cot", "treo_cot_doi_ngang_16m", "treo_cot_doi_doc") else 1
        cap_each_kg = excel_round(
            (cap_spec["base_clamp_kg"] + (pole_cap_height_m + cap_spec["sleeve_m"]) * cap_spec["steel_kg_per_m"]) * 1.04,
            2,
        )
        pole_cap_mass_kg = excel_round(cap_each_kg * pole_cap_count, 2)
        total_steel_kg += pole_cap_mass_kg
        add_civil(
            "civil_pole_cap",
            f"{cap_spec['name']} (nối cao +{pole_cap_height_m:g}m × {pole_cap_count} cột)",
            f"{cap_spec['code']}-{pole_cap_height_m:g}M", "Kg", pole_cap_mass_kg, steel_price,
            mass_kg=pole_cap_mass_kg,
            note=f"{pole_cap_count} bộ chụp ({cap_each_kg} kg/bộ, đoạn lồng {cap_spec['sleeve_m']}m + nối {pole_cap_height_m:g}m)"
        )

    # Xà thép mạ kẽm: lấy TRỰC TIẾP từ catalog bản vẽ mẫu 2026 (nguồn dữ liệu duy nhất) cho 5 kiểu trạm treo mẫu
    if sample_drawings["station_has_sample"]:
        for item in sample_drawings["steel_items"]:
            m = float(item["net_galv_kg"])
            total_steel_kg += m
            sid = item["sheet_id"]
            sym = item["symbol"]
            add_civil(
                f"civil_sample_{sid}",
                f"{item['title']} ({sym})",
                item["drawing_no"],
                "Kg",
                m,
                steel_price,
                mass_kg=m,
                note=f"Bản vẽ mẫu {item['drawing_no']} (tr. {item['pdf_page']}): {item['profile_summary']} — KL mạ kẽm sau trừ {m:g} kg",
            )
        if not use_existing_poles and top_crossarm in CROSSARM_CATALOG:
            arm = CROSSARM_CATALOG[top_crossarm]
            m = arm["mass_galv_kg"]
            total_steel_kg += m
            add_civil(f"civil_top_{top_crossarm}", arm["name"], arm["code"], "Kg", m, steel_price, mass_kg=m, note=arm["profile"])
        if station_type == "treo_2cot_hinh2" and not use_existing_poles:
            arm = CROSSARM_CATALOG["CDGC"]
            m = arm["mass_galv_kg"] * 2
            total_steel_kg += m
            add_civil("civil_cdgc", "Cổ dê ghép cột BTLT hình II (2 bộ)", arm["code"], "Kg", m, steel_price, mass_kg=m)
    elif station_type == "gian_2cot":
        for arm_key in (["XCC-LT(2.0)", "TD-CSV"] if la_mount == "mba_lid" else ["XSD-CSV-LT(1.0)", "XCC-LT(2.0)"]):
            arm = CROSSARM_CATALOG[arm_key]
            m = arm["mass_galv_kg"]
            total_steel_kg += m
            add_civil(f"civil_{arm_key}", arm["name"], arm["code"], "Kg", m, steel_price, mass_kg=m, note=arm["profile"])
        arm = CROSSARM_CATALOG["X-GIAN-2COT"]
        m = arm["mass_galv_kg"]
        total_steel_kg += m
        add_civil("civil_gian_2cot", arm["name"], arm["code"], "Kg", m, steel_price, mass_kg=m, note=arm["profile"])
        if not use_existing_poles and top_crossarm in CROSSARM_CATALOG:
            arm = CROSSARM_CATALOG[top_crossarm]
            m = arm["mass_galv_kg"]
            total_steel_kg += m
            add_civil(f"civil_top_{top_crossarm}", arm["name"], arm["code"], "Kg", m, steel_price, mass_kg=m, note=arm["profile"])
    else:
        arm = CROSSARM_CATALOG["XSD-CSV-LT(1.0)"]
        total_steel_kg += arm["mass_galv_kg"]
        add_civil("civil_kiosk_arm", "Xà đỡ đầu cáp ngầm & chống sét van cột đầu vào", arm["code"], "Kg", arm["mass_galv_kg"], steel_price, mass_kg=arm["mass_galv_kg"])

    # Xà néo nhánh rẽ tại trụ điện hiện hữu gần nhất & xà cột trung gian (nếu có)
    if has_approach_span and approach_tap_crossarm:
        arm = CROSSARM_CATALOG["XA-NEO-NR"]
        m = arm["mass_galv_kg"]
        total_steel_kg += m
        add_civil("civil_approach_arm", arm["name"], arm["code"], "Kg", m, steel_price, mass_kg=m, note=arm["profile"])
    if has_approach_span and approach_intermediate_poles > 0:
        arm = CROSSARM_CATALOG["DT-10T"]
        m = excel_round(arm["mass_galv_kg"] * approach_intermediate_poles, 2)
        total_steel_kg += m
        add_civil("civil_approach_inter_arm", f"Xà đỡ thẳng ĐT-10T cột trung gian ({approach_intermediate_poles} bộ)", arm["code"], "Kg", m, steel_price, mass_kg=m, note=arm["profile"])

    # Ghi nhận riêng trọng lượng thép xà & giá đỡ (trước khi cộng thép tiếp địa) để tính định mức lắp xà TT36
    crossarm_steel_only_kg = total_steel_kg

    # Móng bê tông (theo dõi chi tiết đào đất, bê tông lót M100, bê tông móng M150, chèn M200, cốt thép, ván khuôn cho TT38/2026)
    exc_fnd_m3 = 0.0
    bt_lot_m3 = 0.0
    bt_mong_m3 = 0.0
    bt_chen_m3 = 0.0
    rebar_fnd_kg = 0.0
    formwork_fnd_m2 = 0.0
    fnd_qty_main = 0
    if station_type == "bet_kiosk":
        fnd = fnd_spec_resolved
        vol = fnd["bt_mong_m3"] + fnd["bt_lot_m3"]
        total_concrete_m3 += vol
        exc_fnd_m3 += fnd["excavation_m3"]
        bt_lot_m3 += fnd["bt_lot_m3"]
        bt_mong_m3 += fnd["bt_mong_m3"]
        rebar_fnd_kg += fnd["rebar_kg"]
        formwork_fnd_m2 += float(fnd.get("formwork_m2", 0.0))
        fnd_qty_main = 1
        add_civil("civil_fnd_kiosk", fnd["name"], fnd["code"], "m3", vol, UNIT_PRICES_VND["concrete_m150_m3"] * 1.45,
                  note=f"BT móng {fnd['bt_mong_m3']}m³, lót {fnd['bt_lot_m3']}m³, cốt thép {fnd['rebar_kg']}kg")
    else:
        if "TBA-129" in sample_drawings.get("selected_sample_ids", []):
            fnd_tc = FOUNDATION_CATALOG["MONG-TC"]
            vol_tc = fnd_tc["bt_mong_m3"] + fnd_tc["bt_lot_m3"]  # 0.18 m³ chính xác theo TBA-129
            total_concrete_m3 += vol_tc
            exc_fnd_m3 += fnd_tc["excavation_m3"]
            bt_lot_m3 += fnd_tc["bt_lot_m3"]
            bt_mong_m3 += fnd_tc["bt_mong_m3"]
            add_civil("civil_fnd_tc", fnd_tc["name"], fnd_tc["code"], "Móng", 1, excel_round(vol_tc * UNIT_PRICES_VND["concrete_m150_m3"] + 450_000),
                      note=f"Bản vẽ mẫu TBA-129: KT {fnd_tc['length_mm']}×{fnd_tc['width_mm']}×{fnd_tc['depth_mm']}mm, BT M150 đá 2x4 = {vol_tc:.2f}m³, {fnd_tc.get('bolt_qty', 2)}×{fnd_tc.get('bolt_spec', 'M18x300')}")
        extra_poles = approach_intermediate_poles if has_approach_span else 0
        if pole_count + extra_poles > 0:
            fnd = fnd_spec_resolved
            fnd_qty = (1 if (pole_count > 0 and fnd.get("is_double")) else pole_count)
            fnd_qty_main = fnd_qty
            if fnd_qty > 0:
                vol = (fnd["bt_mong_m3"] + fnd["bt_lot_m3"] + fnd["bt_chen_m3"]) * fnd_qty
                total_concrete_m3 += vol
                exc_fnd_m3 += fnd["excavation_m3"] * fnd_qty
                bt_lot_m3 += fnd["bt_lot_m3"] * fnd_qty
                bt_mong_m3 += fnd["bt_mong_m3"] * fnd_qty
                bt_chen_m3 += fnd["bt_chen_m3"] * fnd_qty
                rebar_fnd_kg += fnd["rebar_kg"] * fnd_qty
                formwork_fnd_m2 += float(fnd.get("formwork_m2", 0.0)) * fnd_qty
                anchor_bolt_extra = 2_400_000 if fnd_key_resolved == "MONG-COT-SAT" else 0
                fnd_unit_cost = (
                    fnd["bt_mong_m3"] * UNIT_PRICES_VND["concrete_m150_m3"]
                    + fnd["bt_lot_m3"] * UNIT_PRICES_VND["concrete_m100_m3"]
                    + fnd["rebar_kg"] * UNIT_PRICES_VND["rebar_kg"]
                    + anchor_bolt_extra
                )
                fnd_note = (
                    f"KT {fnd['length_mm']/1000:g}×{fnd['width_mm']/1000:g}×{fnd['depth_mm']/1000:g}m | "
                    f"Lót M100: {fnd['bt_lot_m3']:g}, Móng M150: {fnd['bt_mong_m3']:g}, Chèn M200: {fnd['bt_chen_m3']:g} m³ | "
                    f"Thép: {fnd['rebar_kg']:g}kg, VK: {fnd.get('formwork_m2', 0):g}m²"
                    + (f" | {fnd['bolt_spec']}" if fnd.get("bolt_spec") else "")
                )
                add_civil(
                    "civil_fnd_pole",
                    f"{fnd['name']} [{fnd['display_code']}] (Lót M100 + Móng M150 + Chèn M200 + Thép {fnd['rebar_kg']:g}kg)",
                    fnd["display_code"], "Móng", fnd_qty, fnd_unit_cost,
                    note=fnd_note,
                )
            if extra_poles > 0:
                inter_fnd_key = recommend_foundation_type("treo_1cot", pole_spec["length_m"])
                fnd_i = resolve_foundation_spec(inter_fnd_key, pole_spec["length_m"], fnd_method)
                vol_i = (fnd_i["bt_mong_m3"] + fnd_i["bt_lot_m3"] + fnd_i["bt_chen_m3"]) * extra_poles
                total_concrete_m3 += vol_i
                exc_fnd_m3 += fnd_i["excavation_m3"] * extra_poles
                bt_lot_m3 += fnd_i["bt_lot_m3"] * extra_poles
                bt_mong_m3 += fnd_i["bt_mong_m3"] * extra_poles
                bt_chen_m3 += fnd_i["bt_chen_m3"] * extra_poles
                rebar_fnd_kg += fnd_i["rebar_kg"] * extra_poles
                formwork_fnd_m2 += float(fnd_i.get("formwork_m2", 0.0)) * extra_poles
                fnd_i_cost = (
                    fnd_i["bt_mong_m3"] * UNIT_PRICES_VND["concrete_m150_m3"]
                    + fnd_i["bt_lot_m3"] * UNIT_PRICES_VND["concrete_m100_m3"]
                    + fnd_i["rebar_kg"] * UNIT_PRICES_VND["rebar_kg"]
                )
                add_civil(
                    "civil_approach_fnd",
                    f"Móng cột trung gian nhánh rẽ {fnd_i['display_code']} ({extra_poles} móng)",
                    fnd_i["display_code"], "Móng", extra_poles, fnd_i_cost,
                    note=f"Tổng BT: {vol_i:.3f} m³ | VK: {fnd_i.get('formwork_m2', 0) * extra_poles:g} m²",
                )
    bt_main_m3 = bt_mong_m3  # Alias tường minh (đã tách riêng bt_chen_m3 sang AF.11213)

    # Tiếp địa ngầm (đồng bộ trực tiếp khối lượng từ catalog mẫu TBA-120..122A hoặc công thức mã cũ)
    g_spec = GROUNDING_CATALOG.get(grounding_type, GROUNDING_CATALOG["SHARED"])
    grounding_steel_kg = 0.0
    if grounding_type != "SHARED":
        if g_spec.get("is_well") or g_spec.get("exact_net_galv_kg") is not None:
            g_steel = excel_round(float(g_spec["steel_kg"]), 2)
            g_note = (
                f"Bản vẽ mẫu {g_spec.get('sample_sheet_id', '')}: {g_spec['code']} — "
                f"KL thép mạ kẽm {g_steel:.2f} kg"
                + (f" ({g_spec['aux_desc']})" if g_spec.get("aux_desc") else "")
            )
        else:
            g_rod_kg = excel_round(g_spec["rod_count"] * g_spec["rod_len_m"] * g_spec.get("rod_kg_m", 5.72) * g_spec.get("rod_galv_factor", 1.04), 2)
            g_wire_kg = excel_round(g_spec["wire_len_m"] * g_spec.get("wire_kg_m", 0.89) * g_spec.get("wire_galv_factor", 1.0), 2)
            g_aux_kg = excel_round(g_spec.get("aux_steel_kg", 0.0), 2)
            g_steel = excel_round(g_rod_kg + g_wire_kg + g_aux_kg, 2)
            g_note = f"Thép mạ kẽm: {g_steel:.2f} kg (CT: {g_rod_kg:.2f} kg cọc + {g_wire_kg:.2f} kg dây Φ12" + (f" + {g_aux_kg:.2f} kg PK" if g_aux_kg > 0 else "") + " → TL_xa)"
        grounding_steel_kg = g_steel
        total_steel_kg += g_steel
        add_civil("civil_grounding", g_spec["name"], g_spec["code"], "Bộ", 1, excel_round(g_steel * steel_price + g_spec["rod_count"] * 45_000),
                  mass_kg=g_steel, note=g_note)

    # Hàng rào bảo vệ (nếu có)
    fence_len = 0.0
    if include_fence:
        fence_len = 16.0 if station_type == "bet_kiosk" else 14.0
        add_civil("civil_fence", "Hàng rào lưới B40 khung thép bảo vệ trạm biến áp + cửa khóa", "HR-TBA", "Mét", fence_len, UNIT_PRICES_VND["fence_m"])

    # 5. Tổng hợp dự toán chi tiết Nhân công lắp đặt, Máy thi công & Vận chuyển chuẩn EVNCPC (TT37 + TT38/2026 + ĐM36 + TT05 + Hotline)
    cost_tb_buy = sum(x["total"] for x in bom_electrical if x["category"] == "TB")
    cost_tb_buy_new = sum(x["total_new"] for x in bom_electrical if x["category"] == "TB")
    cost_vl_elec = sum(x["total"] for x in bom_electrical if x["category"] == "VL")
    cost_vl_elec_new = sum(x["total_new"] for x in bom_electrical if x["category"] == "VL")
    cost_civil_mat = sum(x["total"] for x in bom_civil)
    cost_civil_mat_new = sum(x["total_new"] for x in bom_civil)

    elec_by_id = {x["id"]: x for x in bom_electrical}
    civil_by_id = {x["id"]: x for x in bom_civil}
    # Tham số vận chuyển chỉnh được (mặc định 60 km theo sheet VC-BD Kon Plong)
    def _tfloat(k: str, min_v: float = 0.0) -> float:
        raw = params.get(k)
        if raw is None or str(raw).strip() == "":
            return float(TRANSPORT_DEFAULTS[k])
        try:
            return max(min_v, float(raw))
        except (TypeError, ValueError):
            return float(TRANSPORT_DEFAULTS[k])

    haul_km_xd = _tfloat("haul_distance_km", 0.0)
    haul_km_tb = (
        _tfloat("haul_distance_tb_km", 0.0)
        if (params.get("haul_distance_tb_km") is not None and str(params.get("haul_distance_tb_km")).strip() != "")
        else haul_km_xd
    )
    vc_origin = str(params.get("vc_origin") or TRANSPORT_DEFAULTS["vc_origin"]).strip()
    vc_destination = str(params.get("vc_destination") or params.get("location") or "Hiện trường công trình").strip()
    vc_road_type = str(params.get("vc_road_type") or TRANSPORT_DEFAULTS["vc_road_type"]).strip()
    vc_road_coeff = _tfloat("vc_road_coeff", 0.1)
    vc_underload_coeff = _tfloat("vc_underload_coeff", 0.1)
    vc_pole_rate_km = _tfloat("vc_pole_rate_km", 0.0)
    vc_pole_load_rate = _tfloat("vc_pole_load_rate", 0.0)
    vc_wire_rate_km = _tfloat("vc_wire_rate_km", 0.0)
    vc_wire_load_rate = _tfloat("vc_wire_load_rate", 0.0)
    vc_conc_density = _tfloat("vc_conc_density", 0.1)
    vc_conc_rate_km = _tfloat("vc_conc_rate_km", 0.0)
    vc_conc_load_rate = _tfloat("vc_conc_load_rate", 0.0)
    vc_mba_rate_km = _tfloat("vc_mba_rate_km", 0.0)
    vc_mba_load_rate = _tfloat("vc_mba_load_rate", 0.0)
    vc_tb_aux_rate_km = _tfloat("vc_tb_aux_rate_km", 0.0)
    vc_tb_aux_load_rate = _tfloat("vc_tb_aux_load_rate", 0.0)

    # Sheet VCtmk (thép mạ kẽm đến chân hiện trường — ĐM vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT)
    vctmk_km = (
        _tfloat("vctmk_distance_km", 0.0)
        if (params.get("vctmk_distance_km") is not None and str(params.get("vctmk_distance_km")).strip() != "")
        else haul_km_xd
    )
    vctmk_road_type = str(params.get("vctmk_road_type") or vc_road_type).strip()
    vctmk_rate_km = _tfloat("vctmk_rate_km", 0.0)
    vctmk_coeff = _tfloat("vctmk_coeff", 0.1)
    vctmk_load_fee = _tfloat("vctmk_load_fee", 0.0)

    # Sheet VCTC (vận chuyển thủ công)
    vctc_distance_m = _tfloat("vctc_distance_m", 0.0)
    vctc_load_rate = _tfloat("vctc_load_rate", 0.0)
    vctc_haul_rate_km = _tfloat("vctc_haul_rate_km", 0.0)
    vctc_loss_pct = _tfloat("vctc_loss_pct", 0.0)

    # Vận chuyển đất đào thừa (AB.41433 ≤1000m + AB.42133 tiếp ≤5km)
    vc_soil_distance_km = _tfloat("vc_soil_distance_km", 0.0)
    vc_soil_rate_1km = _tfloat("vc_soil_rate_1km", 0.0)
    vc_soil_rate_extra_km = _tfloat("vc_soil_rate_extra_km", 0.0)

    # Di chuyển Hotline (sheet VC hotline: xe gàu 0,22 / xe chở người 0,155 lít/km)
    hotline_distance_km = (
        _tfloat("hotline_distance_km", 0.0)
        if (params.get("hotline_distance_km") is not None and str(params.get("hotline_distance_km")).strip() != "")
        else haul_km_xd
    )
    hotline_trips = max(1, min(10, int(round(_tfloat("hotline_trips", 1.0)))))
    hotline_bucket_diesel = _tfloat("hotline_bucket_diesel_l_km", 0.0)
    hotline_crew_diesel = _tfloat("hotline_crew_diesel_l_km", 0.0)
    hotline_diesel_price = _tfloat("hotline_diesel_price", 0.0)
    hotline_toll_fee = _tfloat("hotline_toll_fee", 0.0)

    install_tasks: List[Dict[str, Any]] = []

    # Load selected versioned norm pack from engine/norms/*.json (default: newest active)
    norm_pack = load_norm_pack(params.get("norm_version"))
    norm_meta = build_norm_meta(norm_pack)
    wage_resolved = resolve_wage_and_labor(params, norm_pack["labor_rates"], norm_pack["machine_rates"])
    wage_context = wage_resolved["wage_context"]
    active_labor = wage_resolved["effective_labor"]
    active_machines = wage_resolved["effective_machines"]
    # Ghi chuẩn hóa thông số địa điểm/bảng lương vào params để đồng bộ JSON/lưu nháp
    params["location_province"] = wage_context["province_id"]
    params["location_ward"] = wage_context["ward"]
    params["location_subzone"] = wage_context["subzone"]
    params["wage_region"] = wage_context["region"]
    params["wage_region_manual"] = wage_context["region_manual"]
    params["wage_year"] = wage_context["year"]
    params["labor_rate_overrides"] = wage_context["labor_rate_overrides"]
    active_install = norm_pack["install_norms"]
    active_tables = norm_pack["rate_tables"]
    active_defaults = norm_pack["defaults"]
    active_coeffs = norm_pack["cost_coefficients"]

    def add_install_task(norm_key: str, qty: float, link_source: str = "input", link_ref: str = "", link_mult: float = 1.0):
        if qty <= 0:
            return
        n = active_install[norm_key]
        nc1_rate = active_labor[n["nc1"]]["base_rate"] if n["nc1"] else 0.0
        nc2_rate = active_labor[n["nc2"]]["base_rate"] if n["nc2"] else 0.0
        mtc_rate = active_machines[n["mtc"]]["shift_rate"] if n["mtc"] else 0.0
        unit_vlp = float(n["vlp"])
        unit_nc = excel_round(n["nc1_q"] * nc1_rate + n["nc2_q"] * nc2_rate)
        unit_mtc = excel_round(n["mtc_q"] * mtc_rate)
        qty_r = excel_round(float(qty), 3)
        tot_vlp = excel_round(qty_r * unit_vlp)
        tot_nc = excel_round(qty_r * unit_nc)
        tot_mtc = excel_round(qty_r * unit_mtc)
        mandays = excel_round(qty_r * (n["nc1_q"] + n["nc2_q"]), 2)
        shifts = excel_round(qty_r * n["mtc_q"], 3)
        install_tasks.append({
            "norm_key": norm_key,
            "section": n["section"],
            "code": n["code"],
            "name": n["name"],
            "unit": n["unit"],
            "qty": qty_r,
            "unit_vlp": excel_round(unit_vlp),
            "unit_nc": unit_nc,
            "unit_mtc": unit_mtc,
            "total_vlp": tot_vlp,
            "total_nc": tot_nc,
            "total_mtc": tot_mtc,
            "total_direct": tot_vlp + tot_nc + tot_mtc,
            "mandays": mandays,
            "shifts": shifts,
            "nc1": n["nc1"],
            "nc1_q": n["nc1_q"],
            "nc2": n["nc2"],
            "nc2_q": n["nc2_q"],
            "mtc": n["mtc"],
            "mtc_q": n["mtc_q"],
            "link_source": link_source,
            "link_ref": link_ref,
            "link_mult": link_mult,
        })

    # --- PHẦN I: TT38/2026 (Xây dựng móng cột, móng TC, đào/đắp đất, BT lót/móng/chèn, thép, ván khuôn & rãnh tiếp địa) ---
    dao_norm_key = "XD_DAO_MONG_TC" if (fnd_method == "TC" and "XD_DAO_MONG_TC" in active_install) else "XD_DAO_MONG"
    add_install_task(dao_norm_key, exc_fnd_m3)
    add_install_task("XD_BT_LOT", bt_lot_m3)
    add_install_task("XD_BT_MONG", bt_mong_m3)
    if bt_chen_m3 > 0 and "XD_BT_CHEN" in active_install:
        add_install_task("XD_BT_CHEN", bt_chen_m3)
    add_install_task("XD_COT_THEP", rebar_fnd_kg)
    if formwork_fnd_m2 > 0 and "XD_VAN_KHUON" in active_install:
        add_install_task("XD_VAN_KHUON", formwork_fnd_m2)
    gnd_exc_m3 = g_spec["excavation_m3"] if grounding_type != "SHARED" else 0.0
    total_conc_displaced_m3 = bt_lot_m3 + bt_mong_m3 + bt_chen_m3
    dap_dat_m3 = excel_round(max(0.0, exc_fnd_m3 - total_conc_displaced_m3) + gnd_exc_m3, 3)
    excess_soil_m3 = excel_round(max(0.0, (exc_fnd_m3 + gnd_exc_m3) - dap_dat_m3), 3)
    add_install_task("XD_DAP_DAT", dap_dat_m3)
    if grounding_type != "SHARED":
        add_install_task("XD_RANH_TD", g_spec["excavation_m3"])

    # --- PHẦN II: ĐM36 / TT36 (Dựng cột BTLT, Lắp xà, Đóng cọc tiếp địa, Sứ, Dây TA, Tủ hạ thế, Cáp, Cốt, CT-TBA, Hàng rào) ---
    if grounding_type != "SHARED":
        add_install_task("XD_COC_TD", g_spec["rod_count"])
    main_poles_qty = civil_by_id["civil_poles"]["qty"] if "civil_poles" in civil_by_id else 0
    approach_poles_qty = civil_by_id["civil_approach_poles"]["qty"] if "civil_approach_poles" in civil_by_id else 0
    if station_type == "treo_cot_sat":
        if main_poles_qty > 0:
            steel_pole_tons = excel_round(main_poles_qty * pole_spec["mass_kg"] / 1000.0, 3)
            if "LD_COT_THEP" in active_install:
                add_install_task("LD_COT_THEP", steel_pole_tons, link_source="civil_steel_pole_tons")
            else:
                add_install_task("LD_COT_BTLT", main_poles_qty, link_source="civil", link_ref="civil_poles")
        if approach_poles_qty > 0:
            add_install_task("LD_COT_BTLT", approach_poles_qty, link_source="civil", link_ref="civil_approach_poles")
    else:
        total_new_poles = main_poles_qty + approach_poles_qty
        if total_new_poles > 0:
            add_install_task("LD_COT_BTLT", total_new_poles, link_source="civil_poles_sum")
    if crossarm_steel_only_kg > 0:
        add_install_task("LD_XA_THEP", crossarm_steel_only_kg / 100.0, link_source="civil_steel_100kg")
    if "elec_insulator" in elec_by_id:
        add_install_task("LD_SU_CACH", elec_by_id["elec_insulator"]["qty"], link_source="msld", link_ref="elec_insulator")
    if "elec_tension_insulator" in elec_by_id:
        add_install_task("LD_CHUOI_NEO", elec_by_id["elec_tension_insulator"]["qty"], link_source="msld", link_ref="elec_tension_insulator")
    if "elec_approach_wire" in elec_by_id:
        add_install_task("LD_DAY_NHANH", elec_by_id["elec_approach_wire"]["qty"], link_source="msld", link_ref="elec_approach_wire")
    if "elec_hv_cable" in elec_by_id:
        add_install_task("LD_DAY_TA", elec_by_id["elec_hv_cable"]["qty"], link_source="msld", link_ref="elec_hv_cable")
    if "elec_cabinet" in elec_by_id:
        add_install_task("LD_TU_HA_THE", elec_by_id["elec_cabinet"]["qty"], link_source="msld", link_ref="elec_cabinet")
    if "elec_lv_cable" in elec_by_id:
        lv_total_m = elec_by_id["elec_lv_cable"]["qty"] + (elec_by_id["elec_lv_neutral"]["qty"] if "elec_lv_neutral" in elec_by_id else 0.0)
        add_install_task("LD_CAP_HA_THE", lv_total_m, link_source="msld_lv_sum")
    if "elec_lugs" in elec_by_id:
        add_install_task("LD_DAU_COT", elec_by_id["elec_lugs"]["qty"], link_source="msld", link_ref="elec_lugs")
    if "elec_ct_tba" in elec_by_id:
        add_install_task("LD_CT_TBA", elec_by_id["elec_ct_tba"]["qty"], link_source="msld", link_ref="elec_ct_tba")
    if include_fence and "civil_fence" in civil_by_id:
        add_install_task("LD_HANG_RAO", civil_by_id["civil_fence"]["qty"], link_source="civil", link_ref="civil_fence")

    # --- PHẦN III: TT05 (Thí nghiệm vật liệu điện & đo điện trở tiếp địa) ---
    add_install_task("TN_TIEP_DIA", 1.0)
    if "elec_mccb" in elec_by_id:
        add_install_task("TN_MCCB_TONG", elec_by_id["elec_mccb"]["qty"], link_source="msld", link_ref="elec_mccb")
    add_install_task("TN_MCCB_NHANH", max(1, outgoing_feeders))
    add_install_task("TN_CAP_LUC", 3 + lv_total_cores)
    if "elec_insulator" in elec_by_id:
        add_install_task("TN_SU_CACH", elec_by_id["elec_insulator"]["qty"], link_source="msld", link_ref="elec_insulator")
    if "elec_tension_insulator" in elec_by_id:
        add_install_task("TN_CHUOI_NEO", elec_by_id["elec_tension_insulator"]["qty"], link_source="msld", link_ref="elec_tension_insulator")

    # --- PHẦN IV: THI CÔNG HOTLINE (ĐM 203 / TT39/2020/TT-BCT) ---
    if hotline:
        add_install_task("HOTLINE_DAU", 1.0)

    # --- PHẦN V: LẮP ĐẶT THIẾT BỊ CHÍNH (TT36 — PHẦN THIẾT BỊ) ---
    mba_norm_key = (
        "TB_LD_MBA_180" if mba_kva <= 180 else
        "TB_LD_MBA_320" if mba_kva <= 320 else
        "TB_LD_MBA_560" if mba_kva <= 560 else
        "TB_LD_MBA_BIG"
    )
    if "elec_mba" in elec_by_id:
        add_install_task(mba_norm_key, elec_by_id["elec_mba"]["qty"], link_source="msld", link_ref="elec_mba")
    if "elec_fco" in elec_by_id:
        add_install_task("TB_LD_FCO", round(elec_by_id["elec_fco"]["qty"] / 3.0, 2), link_source="msld", link_ref="elec_fco", link_mult=1.0 / 3.0)
    if "elec_la" in elec_by_id:
        add_install_task("TB_LD_CSV", elec_by_id["elec_la"]["qty"], link_source="msld", link_ref="elec_la")
    if "elec_meter" in elec_by_id:
        add_install_task("TB_LD_TI_KWH", elec_by_id["elec_meter"]["qty"], link_source="msld", link_ref="elec_meter")

    # --- PHẦN VI: THÍ NGHIỆM HIỆU CHỈNH THIẾT BỊ CHÍNH (TT05 — PHẦN THIẾT BỊ) ---
    if "elec_mba" in elec_by_id:
        add_install_task("TB_TN_MBA", elec_by_id["elec_mba"]["qty"], link_source="msld", link_ref="elec_mba")
    if "elec_la" in elec_by_id:
        add_install_task("TB_TN_CSV", elec_by_id["elec_la"]["qty"], link_source="msld", link_ref="elec_la")
    if "elec_fco" in elec_by_id:
        add_install_task("TB_TN_FCO", round(elec_by_id["elec_fco"]["qty"] / 3.0, 2), link_source="msld", link_ref="elec_fco", link_mult=1.0 / 3.0)

    # --- BẢNG CƯỚC VẬN CHUYỂN VTTB (VC-BD · VCtmk · BT 3 mác · Đất thừa · VCTC · Hotline) ---
    transport_items: List[Dict[str, Any]] = []
    vc_mult_total = excel_round(vc_road_coeff * vc_underload_coeff, 4)

    def add_vc(
        vc_id: str,
        group: str,
        name: str,
        vehicle: str,
        tons: float,
        km: float,
        rate_km: float,
        load_unload: float,
        link_kind: str = "input",
        norm_code: str = "",
        load_code: str = "",
        coeff: float = 1.0,
        unit: str = "Tấn",
        sub_section: str = "VC-BD",
        note: str = "",
    ):
        if tons <= 0:
            return
        t_r = excel_round(float(tons), 3)
        km_r = excel_round(float(km), 2)
        rk = excel_round(rate_km)
        lu = excel_round(load_unload)
        cf = excel_round(float(coeff), 4)
        tot = excel_round(t_r * km_r * rk * cf + t_r * lu)
        transport_items.append({
            "id": vc_id,
            "group": group,  # XD | TB | HOTLINE
            "sub_section": sub_section,
            "norm_code": norm_code,
            "load_code": load_code,
            "name": name,
            "vehicle": vehicle,
            "unit": unit,
            "tons": t_r,
            "km": km_r,
            "coeff": cf,
            "rate_km": rk,
            "load_unload": lu,
            "total": tot,
            "link_kind": link_kind,
            "note": note,
        })

    # 1) VC-BD: Vận chuyển đường dài cơ giới (AM.33011-16/23111-16/23211-16 đối chiếu TT36/2022/TT-BCT chuyên ngành + TT38/2026/TT-BXD & ĐG ĐP; bốc dỡ D1.3021-62 theo Thông tư 36/2022/TT-BCT)
    vc_code_pole = resolve_vc_bd_code("pole", haul_km_xd)
    vc_code_steel = resolve_vc_bd_code("steel", vctmk_km)
    vc_code_wire = resolve_vc_bd_code("wire", haul_km_xd)
    vc_code_tb = resolve_vc_bd_code("accessory", haul_km_tb)

    total_pole_vc_cnt = pole_count + (approach_intermediate_poles if has_approach_span else 0)
    pole_vc_tons = excel_round(total_pole_vc_cnt * pole_spec["mass_kg"] / 1000.0, 3) if total_pole_vc_cnt > 0 else 0.0
    if pole_vc_tons > 0:
        vc_pole_lbl = (
            f"Vận chuyển cột thép hình {pole_spec['code']} ({pole_count} cột, {pole_spec['mass_kg']:g} kg/cột)"
            if station_type == "treo_cot_sat"
            else f"Vận chuyển cột BTLT {pole_spec['code']} ({total_pole_vc_cnt} cột)"
        )
        add_vc(
            "VC_COT", "XD", vc_pole_lbl, "Xe rơ-moóc chuyên dùng + cẩu",
            pole_vc_tons, haul_km_xd, vc_pole_rate_km, vc_pole_load_rate,
            link_kind="pole_tons",
            norm_code=vc_code_pole["haul_code"],
            load_code=vc_code_pole["load_code"],
            coeff=vc_mult_total,
            sub_section="VC-BD",
            note=f"Mốc {vc_code_pole['bracket']} | Đường loại {vc_road_type} (HS {vc_road_coeff:g} × non tải {vc_underload_coeff:g})",
        )

    # 2) VCtmk: Giá cấu kiện thép mạ kẽm đến chân hiện trường (ĐM vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT; ĐG tiền theo địa phương/thực tế)
    steel_vc_tons = excel_round(total_steel_kg / 1000.0, 3) if total_steel_kg > 0 else 0.0
    vctmk_unit_htxl = excel_round(vctmk_load_fee + vctmk_km * vctmk_rate_km * vctmk_coeff)
    vctmk_total = excel_round(steel_vc_tons * vctmk_unit_htxl) if steel_vc_tons > 0 else 0
    if steel_vc_tons > 0:
        transport_items.append({
            "id": "VC_XA_TD",
            "group": "XD",
            "sub_section": "VCtmk",
            "norm_code": vc_code_steel["haul_code"],
            "load_code": vc_code_steel["load_code"],
            "name": "Cấu kiện thép mạ kẽm & tiếp địa đến HTXL (sheet VCtmk — định mức vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT)",
            "vehicle": f"Ô tô tải thùng (Đường loại {vctmk_road_type})",
            "unit": "Tấn",
            "tons": steel_vc_tons,
            "km": excel_round(vctmk_km, 2),
            "coeff": excel_round(vctmk_coeff, 4),
            "rate_km": excel_round(vctmk_rate_km),
            "load_unload": excel_round(vctmk_load_fee),
            "unit_htxl": vctmk_unit_htxl,
            "total": vctmk_total,
            "link_kind": "steel_tons",
            "note": f"Giá đến HTXL = {excel_round(vctmk_load_fee):,} + {vctmk_km:g} × {excel_round(vctmk_rate_km):,} × {vctmk_coeff:g} = {vctmk_unit_htxl:,} đ/tấn (bốc dỡ D1.3021/22 TT36/2022/TT-BCT; ĐG tiền theo địa phương)",
        })

    # 3) Vận chuyển bê tông 3 loại mác theo khối lượng móng (mã quy ước bảng tính gốc: vcbtl-100-4x6, vcbtm-150-2x4, vcbtm-200-1x2 — không thuộc TT36) + cốt thép móng
    if bt_lot_m3 > 0:
        add_vc(
            "VC_BT_LOT", "XD",
            f"Vận chuyển VL bê tông lót M100 đá 4×6 ({bt_lot_m3:.3f} m³ × {vc_conc_density:g} T/m³)",
            "Ô tô tự đổ 7–10 tấn",
            bt_lot_m3 * vc_conc_density, haul_km_xd, vc_conc_rate_km, vc_conc_load_rate,
            link_kind="bt_lot_tons", norm_code="vcbtl-100-4x6", load_code="Theo ĐG ĐP",
            coeff=vc_mult_total, sub_section="VC-BT",
            note=f"BT lót M100 = {bt_lot_m3:.3f} m³ (mã quy ước theo ĐG địa phương)",
        )
    if bt_mong_m3 > 0:
        add_vc(
            "VC_BT_MONG", "XD",
            f"Vận chuyển VL bê tông móng M150 đá 2×4 ({bt_mong_m3:.3f} m³ × {vc_conc_density:g} T/m³)",
            "Ô tô tự đổ 7–10 tấn",
            bt_mong_m3 * vc_conc_density, haul_km_xd, vc_conc_rate_km, vc_conc_load_rate,
            link_kind="bt_mong_tons", norm_code="vcbtm-150-2x4", load_code="Theo ĐG ĐP",
            coeff=vc_mult_total, sub_section="VC-BT",
            note=f"BT móng M150 = {bt_mong_m3:.3f} m³ (mã quy ước theo ĐG địa phương)",
        )
    if bt_chen_m3 > 0:
        add_vc(
            "VC_BT_CHEN", "XD",
            f"Vận chuyển VL bê tông chèn M200 đá 1×2 ({bt_chen_m3:.3f} m³ × {vc_conc_density:g} T/m³)",
            "Ô tô tự đổ 7–10 tấn",
            bt_chen_m3 * vc_conc_density, haul_km_xd, vc_conc_rate_km, vc_conc_load_rate,
            link_kind="bt_chen_tons", norm_code="vcbtm-200-1x2", load_code="Theo ĐG ĐP",
            coeff=vc_mult_total, sub_section="VC-BT",
            note=f"BT chèn M200 = {bt_chen_m3:.3f} m³ (mã quy ước theo ĐG địa phương)",
        )
    if rebar_fnd_kg > 0:
        add_vc(
            "VC_THEP_MONG", "XD",
            f"Vận chuyển cốt thép móng ({rebar_fnd_kg:g} kg)",
            "Ô tô tải thùng 5–7 tấn",
            rebar_fnd_kg / 1000.0, haul_km_xd, vc_conc_rate_km, vc_conc_load_rate,
            link_kind="rebar_tons", norm_code=vc_code_steel["haul_code"], load_code="D1.3021/22",
            coeff=vc_mult_total, sub_section="VC-BT",
        )

    # Dây dẫn, cáp lực & phụ kiện điện
    app_wire_tons = (approach_wire_total_m * approach_wire_spec["mass_kg_m"] / 1000.0) if has_approach_span else 0.0
    wire_vc_tons = excel_round(max(0.25, hv_cable_len * 0.002 + lv_cable_len * lv_total_cores * 0.0024 + app_wire_tons + (0.04 if has_approach_span else 0.0) + 0.18), 3)
    add_vc(
        "VC_VLD", "XD", "Vận chuyển cáp lực, dây bọc/trần trung áp, sứ, chuỗi néo & phụ kiện", "Ô tô tải 3,5–5 tấn",
        wire_vc_tons, haul_km_xd, vc_wire_rate_km, vc_wire_load_rate,
        norm_code=vc_code_wire["haul_code"], load_code=vc_code_wire["load_code"],
        coeff=vc_mult_total, sub_section="VC-BD",
        note=f"Mốc {vc_code_wire['bracket']}",
    )

    # 4) Vận chuyển đất đào thừa (AB.41433 ≤1000m + AB.42133 tiếp ≤5km, KL = đào − đắp)
    soil_1km_total = excel_round(excess_soil_m3 * vc_soil_rate_1km) if (excess_soil_m3 > 0 and vc_soil_distance_km > 0) else 0
    soil_extra_km = excel_round(max(0.0, vc_soil_distance_km - 1.0), 2)
    soil_extra_total = excel_round(excess_soil_m3 * soil_extra_km * vc_soil_rate_extra_km) if (excess_soil_m3 > 0 and soil_extra_km > 0) else 0
    if excess_soil_m3 > 0 and vc_soil_distance_km > 0:
        transport_items.append({
            "id": "VC_DAT_THUA_1KM",
            "group": "XD",
            "sub_section": "VC-DAT",
            "norm_code": "AB.41433",
            "load_code": "",
            "name": f"Vận chuyển đất đào thừa bằng ô tô 10T phạm vi ≤1000m (KL = đào − đắp = {excess_soil_m3:.3f} m³)",
            "vehicle": "Ô tô tự đổ 10T",
            "unit": "m³",
            "tons": excess_soil_m3,
            "km": min(1.0, excel_round(vc_soil_distance_km, 2)),
            "coeff": 1.0,
            "rate_km": 0,
            "load_unload": excel_round(vc_soil_rate_1km),
            "total": soil_1km_total,
            "link_kind": "excess_soil_m3",
            "note": "Đơn giá AB.41433 chưa có trong bản chắt lọc — nhập tay (đ/m³)" if vc_soil_rate_1km == 0 else "Đã áp đơn giá nhập tay",
        })
        if soil_extra_km > 0:
            transport_items.append({
                "id": "VC_DAT_THUA_TIEP",
                "group": "XD",
                "sub_section": "VC-DAT",
                "norm_code": "AB.42133",
                "load_code": "",
                "name": f"Vận chuyển đất đào thừa tiếp cự ly ≤5km (+{soil_extra_km:g} km, ô tô 10T)",
                "vehicle": "Ô tô tự đổ 10T",
                "unit": "m³",
                "tons": excess_soil_m3,
                "km": soil_extra_km,
                "coeff": 1.0,
                "rate_km": excel_round(vc_soil_rate_extra_km),
                "load_unload": 0,
                "total": soil_extra_total,
                "link_kind": "excess_soil_m3",
                "note": ("Cự ly tiếp vượt 5km cần kiểm tra mã bổ sung | " if soil_extra_km > 5.0 else "") + ("Đơn giá AB.42133 chưa có trong bản chắt lọc — nhập tay (đ/m³·km)" if vc_soil_rate_extra_km == 0 else "Đã áp đơn giá nhập tay"),
            })

    # 5) VCTC: Vận chuyển thủ công (12 nhóm vật liệu, mốc ≤100/≤300/≤500/>500 m, hao hụt & NC bốc dỡ + NC VCTC đ/km)
    vctc_meta = resolve_vctc_bracket(vctc_distance_m)
    vctc_loss_factor = excel_round(1.0 + vctc_loss_pct / 100.0, 4)
    vctc_tons_map = {
        "vctc_cat_dat": 0.0,
        "vctc_da_soi": 0.0,
        "vctc_xi_mang": 0.0,
        "vctc_cop_pha": 0.0,
        "vctc_cot_thep": excel_round(rebar_fnd_kg / 1000.0, 3),
        "vctc_bulong_td": excel_round(grounding_steel_kg / 1000.0, 3),
        "vctc_bt_duc_san": 0.0,
        "vctc_cot_bt": pole_vc_tons,
        "vctc_day_cap": excel_round(max(0.0, hv_cable_len * 0.002 + lv_cable_len * lv_total_cores * 0.0024 + app_wire_tons), 3),
        "vctc_phu_kien": 0.10,
        "vctc_cach_dien": 0.08 + (0.04 if has_approach_span else 0.0),
        "vctc_sat_thep_go": excel_round(crossarm_steel_only_kg / 1000.0, 3),
    }
    vctc_items: List[Dict[str, Any]] = []
    vctc_total_tons = 0.0
    for grp_def in VCTC_ITEM_GROUPS:
        gid = grp_def["id"]
        t_val = excel_round(float(vctc_tons_map.get(gid, 0.0)), 3)
        vctc_total_tons += t_val
        t_eff = excel_round(t_val * vctc_loss_factor, 3)
        row_tot = (
            excel_round(t_eff * (vctc_load_rate + (vctc_distance_m / 1000.0) * vctc_haul_rate_km))
            if vctc_meta["active"] and t_eff > 0
            else 0
        )
        vctc_items.append({
            "id": gid,
            "code": f"{vctc_meta['code']}",
            "bracket": vctc_meta["bracket"],
            "name": grp_def["name"],
            "unit": grp_def["unit"],
            "tons": t_val,
            "tons_with_loss": t_eff,
            "dist_m": excel_round(vctc_distance_m, 1),
            "load_rate": excel_round(vctc_load_rate),
            "haul_rate_km": excel_round(vctc_haul_rate_km),
            "total": row_tot,
            "source": grp_def["source"],
        })
    vctc_total_tons = excel_round(vctc_total_tons, 3)
    vctc_total_cost = sum(x["total"] for x in vctc_items) if vctc_meta["active"] else 0
    if vctc_meta["active"]:
        transport_items.append({
            "id": "VC_THU_CONG",
            "group": "XD",
            "sub_section": "VCTC",
            "norm_code": vctc_meta["code"],
            "load_code": "NC-VCTC",
            "name": f"Vận chuyển thủ công 12 nhóm VTTB — mốc {vctc_meta['bracket']} ({vctc_distance_m:g} m, hao hụt {vctc_loss_pct:g}%)",
            "vehicle": "Thủ công / phương tiện thô sơ",
            "unit": "Tấn",
            "tons": excel_round(vctc_total_tons * vctc_loss_factor, 3),
            "km": excel_round(vctc_distance_m / 1000.0, 3),
            "coeff": 1.0,
            "rate_km": excel_round(vctc_haul_rate_km),
            "load_unload": excel_round(vctc_load_rate),
            "total": vctc_total_cost,
            "link_kind": "vctc_sum",
            "note": "Đơn giá NC bốc dỡ / NC VCTC chưa có trong bản chắt lọc — nhập tay" if (vctc_load_rate == 0 and vctc_haul_rate_km == 0) else f"Đã tính theo mốc {vctc_meta['bracket']}",
        })

    # 6) Phần Thiết bị (TB): MBA + Tủ hạ thế/FCO/CSV/TI
    mba_vc_tons = excel_round((mba["mass_kg"] / 1000.0) + (1.20 if station_type == "bet_kiosk" else 0.0), 3)
    add_vc(
        "VC_MBA", "TB", f"Vận chuyển Máy biến áp {mba_kva}kVA" + (" + vỏ trạm Kiosk" if station_type == "bet_kiosk" else ""),
        "Xe tải gắn cẩu tự hành 5–10 tấn", mba_vc_tons, haul_km_tb, vc_mba_rate_km, vc_mba_load_rate,
        norm_code=vc_code_tb["haul_code"], load_code=vc_code_tb["load_code"],
        coeff=vc_mult_total, sub_section="VC-BD",
        note=f"Mốc {vc_code_tb['bracket']}",
    )
    tb_aux_tons = excel_round(0.35 + (0.45 if mba_kva >= 630 else 0.0) + (0.95 if station_type == "bet_kiosk" else 0.0), 3)
    add_vc(
        "VC_TB_PHU", "TB", "Vận chuyển Tủ hạ thế, FCO, CSV, TI & công tơ đo đếm", "Ô tô tải 3,5 tấn",
        tb_aux_tons, haul_km_tb, vc_tb_aux_rate_km, vc_tb_aux_load_rate,
        norm_code=vc_code_tb["haul_code"], load_code=vc_code_tb["load_code"],
        coeff=vc_mult_total, sub_section="VC-BD",
        note=f"Mốc {vc_code_tb['bracket']}",
    )

    # 7) Di chuyển Hotline (sheet VC hotline — xe gàu 0,22 lít/km + xe chở người 0,155 lít/km)
    hotline_diesel_liters = excel_round(
        hotline_distance_km * hotline_trips * (hotline_bucket_diesel + hotline_crew_diesel), 2
    ) if hotline else 0.0
    hotline_fuel_cost = excel_round(hotline_diesel_liters * hotline_diesel_price) if hotline else 0
    hotline_vc_total = excel_round(hotline_fuel_cost + (hotline_toll_fee if hotline else 0.0)) if hotline else 0
    if hotline:
        transport_items.append({
            "id": "VC_HOTLINE",
            "group": "HOTLINE",
            "sub_section": "VC-HOTLINE",
            "norm_code": "VC-HOTLINE",
            "load_code": "0,22+0,155",
            "name": f"Di chuyển đội thi công Hotline ({hotline_distance_km:g} km × {hotline_trips} chiều: xe gàu {hotline_bucket_diesel:g} + xe chở người {hotline_crew_diesel:g} lít/km = {hotline_diesel_liters:g} lít)",
            "vehicle": "Xe gàu cách điện + Xe chở người",
            "unit": "Lít dầu",
            "tons": hotline_diesel_liters,
            "km": excel_round(hotline_distance_km, 2),
            "coeff": float(hotline_trips),
            "rate_km": excel_round(hotline_diesel_price),
            "load_unload": excel_round(hotline_toll_fee),
            "total": hotline_vc_total,
            "link_kind": "hotline_vc",
            "note": "Giá dầu diesel & lệ phí cầu đường chưa có trong bản chắt lọc — nhập tay" if (hotline_diesel_price == 0 and hotline_toll_fee == 0) else f"Dầu: {hotline_fuel_cost:,} đ + Cầu đường: {excel_round(hotline_toll_fee):,} đ",
        })

    vc_xd_total = sum(x["total"] for x in transport_items if x["group"] == "XD")
    vc_tb_total = sum(x["total"] for x in transport_items if x["group"] == "TB")
    vc_hotline_total = sum(x["total"] for x in transport_items if x["group"] == "HOTLINE")

    transport_cfg = {
        "haul_distance_km": excel_round(haul_km_xd, 2),
        "haul_distance_tb_km": excel_round(haul_km_tb, 2),
        "vc_origin": vc_origin,
        "vc_destination": vc_destination,
        "vc_road_type": vc_road_type,
        "vc_road_coeff": excel_round(vc_road_coeff, 4),
        "vc_underload_coeff": excel_round(vc_underload_coeff, 4),
        "vc_pole_rate_km": excel_round(vc_pole_rate_km),
        "vc_pole_load_rate": excel_round(vc_pole_load_rate),
        "vc_wire_rate_km": excel_round(vc_wire_rate_km),
        "vc_wire_load_rate": excel_round(vc_wire_load_rate),
        "vc_conc_density": excel_round(vc_conc_density, 3),
        "vc_conc_rate_km": excel_round(vc_conc_rate_km),
        "vc_conc_load_rate": excel_round(vc_conc_load_rate),
        "vc_mba_rate_km": excel_round(vc_mba_rate_km),
        "vc_mba_load_rate": excel_round(vc_mba_load_rate),
        "vc_tb_aux_rate_km": excel_round(vc_tb_aux_rate_km),
        "vc_tb_aux_load_rate": excel_round(vc_tb_aux_load_rate),
        "vctmk_distance_km": excel_round(vctmk_km, 2),
        "vctmk_road_type": vctmk_road_type,
        "vctmk_rate_km": excel_round(vctmk_rate_km),
        "vctmk_coeff": excel_round(vctmk_coeff, 4),
        "vctmk_load_fee": excel_round(vctmk_load_fee),
        "vctmk_unit_htxl": vctmk_unit_htxl,
        "vctmk_total": vctmk_total,
        "vctc_distance_m": excel_round(vctc_distance_m, 1),
        "vctc_bracket": vctc_meta["bracket"],
        "vctc_code": vctc_meta["code"],
        "vctc_load_rate": excel_round(vctc_load_rate),
        "vctc_haul_rate_km": excel_round(vctc_haul_rate_km),
        "vctc_loss_pct": excel_round(vctc_loss_pct, 2),
        "vctc_total_tons": vctc_total_tons,
        "vctc_total_cost": vctc_total_cost,
        "vc_soil_distance_km": excel_round(vc_soil_distance_km, 2),
        "vc_soil_rate_1km": excel_round(vc_soil_rate_1km),
        "vc_soil_rate_extra_km": excel_round(vc_soil_rate_extra_km),
        "excess_soil_m3": excess_soil_m3,
        "soil_total_cost": soil_1km_total + soil_extra_total,
        "hotline_enabled": hotline,
        "hotline_distance_km": excel_round(hotline_distance_km, 2),
        "hotline_trips": hotline_trips,
        "hotline_bucket_diesel_l_km": excel_round(hotline_bucket_diesel, 4),
        "hotline_crew_diesel_l_km": excel_round(hotline_crew_diesel, 4),
        "hotline_diesel_liters": hotline_diesel_liters,
        "hotline_diesel_price": excel_round(hotline_diesel_price),
        "hotline_toll_fee": excel_round(hotline_toll_fee),
        "hotline_vc_total": hotline_vc_total,
        "codes_active": {
            "pole": vc_code_pole,
            "steel": vc_code_steel,
            "wire": vc_code_wire,
            "tb": vc_code_tb,
            "vctc": vctc_meta,
        },
    }

    def sum_sec(sec: str) -> Tuple[float, float, float]:
        s_vlp = sum(t["total_vlp"] for t in install_tasks if t["section"] == sec)
        s_nc = sum(t["total_nc"] for t in install_tasks if t["section"] == sec)
        s_mtc = sum(t["total_mtc"] for t in install_tasks if t["section"] == sec)
        return s_vlp, s_nc, s_mtc

    def calc_install_block(vl: float, nc: float, mtc: float, vc: float = 0.0) -> Dict[str, Any]:
        vl_r = excel_round(vl)
        nc_r = excel_round(nc)
        mtc_r = excel_round(mtc)
        vc_r = excel_round(vc)
        tt = vl_r + nc_r + mtc_r
        cpc = excel_round(float(active_coeffs.get("cpc_on_nc", 0.65)) * nc_r)
        nt = excel_round(float(active_coeffs.get("nt_on_tt", 0.011)) * tt)
        kxd = excel_round(float(active_coeffs.get("kxd_on_tt", 0.02)) * tt)
        gt = cpc + kxd
        tnct = excel_round(float(active_coeffs.get("tnct_on_tt_gt", 0.06)) * (tt + gt))
        bt = tt + gt + tnct + vc_r
        vat_b = excel_round(bt * float(active_coeffs.get("vat_rate", 0.10)))
        return {
            "vl": vl_r, "nc": nc_r, "mtc": mtc_r, "tt": tt,
            "cpc": cpc, "nt": nt, "kxd": kxd, "gt": gt,
            "tnct": tnct, "vc": vc_r, "before_tax": bt,
            "vat": vat_b, "after_tax": bt + vat_b,
        }

    xd_tt36 = calc_install_block(*sum_sec("TT36"), vc=vc_xd_total)
    xd_tt38 = calc_install_block(*sum_sec("TT38"), vc=0.0)
    xd_tt05 = calc_install_block(*sum_sec("TT05"), vc=0.0)
    xd_hotline = calc_install_block(*sum_sec("HOTLINE"), vc=vc_hotline_total)

    tb_install = calc_install_block(*sum_sec("TB_LD"), vc=vc_tb_total)
    tb_test = calc_install_block(*sum_sec("TB_TN"), vc=0.0)

    install_summary = {
        "total_tasks": len(install_tasks),
        "total_mandays": round(sum(t["mandays"] for t in install_tasks), 2),
        "total_shifts": round(sum(t["shifts"] for t in install_tasks), 2),
        "total_vlp": sum(t["total_vlp"] for t in install_tasks),
        "total_nc": sum(t["total_nc"] for t in install_tasks),
        "total_mtc": sum(t["total_mtc"] for t in install_tasks),
        "total_direct": sum(t["total_direct"] for t in install_tasks),
        "total_vc_xd": vc_xd_total,
        "total_vc_tb": vc_tb_total,
        "total_vc_hotline": vc_hotline_total,
        "total_vc": vc_xd_total + vc_tb_total + vc_hotline_total,
    }

    nt_xd_total = xd_tt36["nt"] + xd_tt38["nt"] + xd_tt05["nt"] + xd_hotline["nt"]
    kxd_xd_total = xd_tt36["kxd"] + xd_tt38["kxd"] + xd_tt05["kxd"] + xd_hotline["kxd"]
    nt_tb_total = tb_install["nt"] + tb_test["nt"]
    kxd_tb_total = tb_install["kxd"] + tb_test["kxd"]
    tn_tb_total = tb_test["before_tax"]

    xd_before_tax = excel_round(cost_vl_elec + cost_civil_mat + xd_tt36["before_tax"] + xd_tt38["before_tax"] + xd_tt05["before_tax"] + xd_hotline["before_tax"] + nt_xd_total)
    tb_before_tax = excel_round(cost_tb_buy + tb_install["before_tax"] + tb_test["before_tax"] + nt_tb_total)
    xd_before_tax_new = excel_round(cost_vl_elec_new + cost_civil_mat_new + xd_tt36["before_tax"] + xd_tt38["before_tax"] + xd_tt05["before_tax"] + xd_hotline["before_tax"] + nt_xd_total)
    tb_before_tax_new = excel_round(cost_tb_buy_new + tb_install["before_tax"] + tb_test["before_tax"] + nt_tb_total)

    tt38_opts = extract_tt38_options(params, active_defaults)
    _loc_lbl = " · ".join(x for x in (wage_context.get("ward"), wage_context.get("province_name")) if x)
    survey_cost = compute_survey_cost(params, location_label=_loc_lbl)
    params["survey_items"] = survey_cost["items"]

    # Always use Phu luc 02 survey cost unless caller passed explicit legacy cp_ks_custom without survey_items
    _ks_bt = survey_cost["total_before_tax"]
    _ks_vat = survey_cost["total_vat"]

    def summarize_budget(xd_bt: float, tb_bt: float, xd_mat_bt: float, tb_mat_bt: float) -> Dict[str, Any]:
        # Match Tong hop!G8 & Tong hop!G16 per-row 10% VAT rounding (bao gồm dòng riêng Nhà tạm 1,1%)
        v_r = float(active_coeffs.get("vat_rate", 0.10))
        xd_vat = sum(excel_round(v_r * x) for x in (
            xd_mat_bt, xd_tt36["before_tax"], xd_tt38["before_tax"], xd_tt05["before_tax"], xd_hotline["before_tax"], nt_xd_total
        ))
        tb_vat = sum(excel_round(v_r * x) for x in (
            tb_mat_bt, tb_install["before_tax"], tb_test["before_tax"], nt_tb_total
        ))
        res_b = calc_tt38_budget(
            xd_bt=xd_bt, tb_bt=tb_bt, xd_vat=xd_vat, tb_vat=tb_vat,
            nt_xd=nt_xd_total, nt_tb=nt_tb_total, tn_tb=tn_tb_total,
            cp_ks=_ks_bt, cp_ks_vat=_ks_vat,
            opts=tt38_opts, rate_tables=active_tables, default_opts=active_defaults,
        )
        res_b["kxd_xd"] = excel_round(kxd_xd_total)
        res_b["kxd_tb"] = excel_round(kxd_tb_total)
        return res_b

    budget_active = summarize_budget(xd_before_tax, tb_before_tax, cost_vl_elec + cost_civil_mat, cost_tb_buy)
    budget_all_new = summarize_budget(xd_before_tax_new, tb_before_tax_new, cost_vl_elec_new + cost_civil_mat_new, cost_tb_buy_new)
    stock_savings = max(0, budget_all_new["total_after_tax"] - budget_active["total_after_tax"])

    # 5b. Phân tích Kinh tế - Tài chính (PTKTTC — liên kết trực tiếp Sản lượng năm từ Đồ thị phụ tải 24h)
    sell_price = float(params.get("ptkttc_sell_price") or 2150.0)
    buy_price = float(params.get("ptkttc_buy_price") or 1960.0)
    growth_pct = float(params.get("ptkttc_growth_pct") if params.get("ptkttc_growth_pct") is not None else 2.8)
    wacc_pct = float(params.get("ptkttc_wacc_pct") if params.get("ptkttc_wacc_pct") is not None else 9.2)
    om_pct = float(params.get("ptkttc_om_pct") if params.get("ptkttc_om_pct") is not None else 2.5)
    pt_years = max(5, min(25, int(params.get("ptkttc_years") or 15)))
    operating_days_yr = max(1, working_days) * 12

    if stats_main["e_year_kwh"] > 0:
        base_annual_kwh = stats_main["e_year_kwh"]
        kwh_source_label = (
            f"Từ đồ thị phụ tải 24h SX Chính: {stats_main['e_day_kwh']:g} kWh/ngày × "
            f"{working_days} ngày/tháng × 12 tháng = {base_annual_kwh:,.0f} kWh/năm"
        )
    else:
        base_annual_kwh = max(p_max, mba_kva * 0.45) * 3120.0
        kwh_source_label = f"Ước tính Tmax 3.120h × {max(p_max, mba_kva * 0.45):.1f} kW"

    def run_ptkttc(vdt_vnd: float, vdt_mult: float = 1.0, rev_mult: float = 1.0, include_cf: bool = False) -> Dict[str, Any]:
        capex_m = (vdt_vnd * vdt_mult) / 1e6  # Triệu đồng
        annual_kwh = base_annual_kwh * rev_mult
        om_m = capex_m * (om_pct / 100.0)
        loss_cost_m = (annual_loss_kwh * buy_price) / 1e6
        discount = max(0.005, wacc_pct / 100.0)
        g_rate = growth_pct / 100.0
        cfs = [-capex_m]
        cum = -capex_m
        payback_y = None
        pv_ben = 0.0
        pv_cost = capex_m
        cf_rows = [{
            "year": 0, "capex_m": round(capex_m, 2), "revenue_m": 0.0,
            "buy_m": 0.0, "loss_m": 0.0, "om_m": 0.0,
            "ncf_m": round(-capex_m, 2), "cum_m": round(-capex_m, 2),
        }] if include_cf else []

        for yr in range(1, pt_years + 1):
            growth = (1.0 + g_rate) ** (yr - 1)
            rev_m = (annual_kwh * growth * sell_price) / 1e6
            buy_m = (annual_kwh * growth * buy_price) / 1e6
            cost_yr_m = buy_m + loss_cost_m + om_m
            net_m = rev_m - cost_yr_m
            cfs.append(net_m)
            df = (1.0 + discount) ** yr
            pv_ben += rev_m / df
            pv_cost += cost_yr_m / df
            prev_cum = cum
            cum += net_m
            if payback_y is None and cum >= 0 and net_m > 0:
                payback_y = (yr - 1) + (-prev_cum / net_m)
            if include_cf:
                cf_rows.append({
                    "year": yr,
                    "capex_m": 0.0,
                    "revenue_m": round(rev_m, 2),
                    "buy_m": round(buy_m, 2),
                    "loss_m": round(loss_cost_m, 2),
                    "om_m": round(om_m, 2),
                    "ncf_m": round(net_m, 2),
                    "cum_m": round(cum, 2),
                })

        npv_m = sum(cf / ((1.0 + discount) ** t) for t, cf in enumerate(cfs))
        bc = pv_ben / max(pv_cost, 1e-6)
        lo, hi = -0.5, 5.0
        for _ in range(45):
            mid = (lo + hi) / 2.0
            val = sum(cf / ((1.0 + mid) ** t) for t, cf in enumerate(cfs))
            if val > 0:
                lo = mid
            else:
                hi = mid
        irr_pct = ((lo + hi) / 2.0) * 100.0 if sum(cfs) > 0 else -10.0
        if payback_y is None:
            thv_str = f"> {pt_years} năm"
        else:
            y_int = int(payback_y)
            m_int = int(round((payback_y - y_int) * 12))
            if m_int == 12:
                y_int += 1
                m_int = 0
            thv_str = f"{y_int} năm {m_int} tháng"
        out_pt = {
            "capex_m": round(capex_m, 2),
            "annual_kwh": round(annual_kwh, 0),
            "e_day_kwh": stats_main["e_day_kwh"],
            "operating_days_yr": operating_days_yr,
            "npv_m": round(npv_m, 1),
            "irr_pct": round(irr_pct, 2),
            "bc_ratio": round(bc, 3),
            "pv_benefits_m": round(pv_ben, 2),
            "pv_costs_m": round(pv_cost, 2),
            "payback_str": thv_str,
            "feasible": npv_m > 0 and bc >= 1.0,
        }
        if include_cf:
            out_pt["assumptions"] = {
                "sell_price": round(sell_price),
                "buy_price": round(buy_price),
                "margin_vnd_kwh": round(sell_price - buy_price),
                "growth_pct": round(growth_pct, 2),
                "wacc_pct": round(wacc_pct, 2),
                "om_pct": round(om_pct, 2),
                "years": pt_years,
                "loss_kwh_yr": round(annual_loss_kwh, 0),
                "loss_cost_yr_m": round(loss_cost_m, 2),
                "operating_days_yr": operating_days_yr,
                "kwh_source": kwh_source_label,
                "capex_basis": "Tổng mức đầu tư TRƯỚC thuế VAT (VAT được khấu trừ trong dòng tiền EVN)",
                "bc_definition": "B/C = PV(Doanh thu) / [VĐT trước VAT + PV(Mua điện + Tổn thất MBA + O&M)]",
                "price_source": "Giả định tham khảo theo khung giá bán lẻ ĐTBQ & biên phân phối lưới (~190 đ/kWh); cần cập nhật theo biểu giá thực tế khu vực.",
            }
            out_pt["cashflows"] = cf_rows
        return out_pt

    ptkttc = {
        "base": run_ptkttc(budget_active["total_before_tax"], 1.0, 1.0, include_cf=True),
        "capex_up_10": run_ptkttc(budget_active["total_before_tax"], 1.10, 1.0),
        "kwh_down_10": run_ptkttc(budget_active["total_before_tax"], 1.0, 0.90),
        "both_stress": run_ptkttc(budget_active["total_before_tax"], 1.10, 0.90),
    }

    # 6. Tham số hình học 3D chuẩn cho Three.js Builder (đơn vị: mét)
    geometry = {
        "station_type": station_type,
        "pole_code": pole_spec["code"],
        "pole_is_steel": bool(pole_spec.get("is_steel", False)),
        "pole_length_m": pole_spec["length_m"],
        "pole_above_base_m": pole_above_base,
        "pole_above_m": pole_above,
        "pole_buried_m": pole_buried,
        "pole_top_r_m": pole_spec["top_dia_mm"] / 2000.0,
        "pole_bot_r_m": pole_spec["bot_dia_mm"] / 2000.0,
        "pole_spacing_m": pole_spacing_m,
        "pole_cap_enabled": pole_cap_enabled,
        "pole_cap_type": pole_cap_type,
        "pole_cap_height_m": pole_cap_height_m,
        "pole_cap_sleeve_m": cap_spec["sleeve_m"] if pole_cap_enabled else 0.0,
        "pole_cap_dia_m": cap_spec["dia_mm"] / 1000.0,
        "has_approach_span": has_approach_span,
        "approach_span_m": approach_span_m,
        "approach_wire_type": approach_wire_type,
        "approach_wire_code": approach_wire_spec["code"],
        "approach_wire_insulated": approach_wire_spec["insulated"],
        "approach_wire_total_m": approach_wire_total_m,
        "approach_intermediate_poles": approach_intermediate_poles,
        "approach_tap_crossarm": approach_tap_crossarm,
        "elev_mba_m": round(elev_mba_clamped, 2),
        "elev_fco_m": round(elev_fco, 2),
        "elev_la_m": round(elev_la, 2),
        "elev_cab_m": round(elev_cab, 2),
        "la_mount": la_mount,
        "mba_dims_m": {
            "l": mba["tank_l"] / 1000.0,
            "w": mba["tank_w"] / 1000.0,
            "h": mba["tank_h"] / 1000.0,
            "total_h": mba["total_h"] / 1000.0,
            "fin_depth": mba["fin_depth"] / 1000.0,
            "fin_count": mba["fin_count"],
        },
        "cabinet_dims_m": {
            "w": cab_w / 1000.0,
            "h": cab_h / 1000.0,
            "d": cab_d / 1000.0,
        },
        "top_crossarm": top_crossarm,
        "foundation_type": fnd_key_resolved,
        "foundation_code": fnd_spec_resolved["display_code"],
        "foundation_is_double": bool(fnd_spec_resolved.get("is_double", False)),
        "foundation_dims_m": {
            "l": round((fnd_spec_resolved.get("body_l_mm") or fnd_spec_resolved["length_mm"]) / 1000.0, 3),
            "w": round((fnd_spec_resolved.get("body_w_mm") or fnd_spec_resolved["width_mm"]) / 1000.0, 3),
            "h": round(fnd_spec_resolved["depth_mm"] / 1000.0, 3),
            "pit_l": round(fnd_spec_resolved["length_mm"] / 1000.0, 3),
            "pit_w": round(fnd_spec_resolved["width_mm"] / 1000.0, 3),
        },
        "grounding_type": grounding_type,
        "grounding_rods": g_spec["rod_count"],
        "show_existing_tba": bool(params.get("show_existing_tba", False)),
        "include_fence": include_fence,
        "safety_clearance_m": safety_clearance_m,
        "outgoing_feeders": outgoing_feeders,
        "clearances": clearances,
    }

    _res_out = {
        "inputs": params,
        "load_summary": {
            "rows": load_rows,
            "sum_pld_kw": round(sum_pld, 2),
            "ksd": round(ksd, 3),
            "kdt": round(kdt, 3),
            "cos_phi": round(cos_phi, 3),
            "p_max_formula_kw": round(p_max_formula, 2),
            "p_max_profile_main_kw": round(stats_main["p_max_kw"], 2),
            "p_max_profile_trial_kw": round(stats_trial["p_max_kw"], 2),
            "pmax_source": "profile" if (use_profile_pmax and stats_main["p_max_kw"] > 0) else "formula",
            "p_max_kw": round(p_max, 2),
            "s_tt_kva": round(s_tt, 2),
            "recommended_kva": rec_kva,
            "selected_kva": mba_kva,
            "load_pct": round(load_pct, 1),
        },
        "electrical": {
            "voltage_hv_kv": u_hv,
            "voltage_lv_kv": u_lv,
            "dual_voltage": dual_voltage,
            "voltage_label": voltage_label,
            "la_mount": la_mount,
            "voltage_max_kv": hv_max_kv,
            "bil_kv": bil_kv,
            "mba_kva": mba_kva,
            "core_type": core_type,
            "vector_group": "Dyn11 (Δ/Yo-11)",
            "tap_changer": "±2×2,5% (5 nấc)",
            "i1_dm_a": round(i1_dm, 2),
            "i2_dm_a": round(i2_dm, 1),
            "overload_factor": round(k_overload, 2),
            "i2_max_overload_a": round(i2_max_overload, 1),
            "i_sc_lv_ka": round(i_sc_lv_ka, 2),
            "fco_code": fco_code,
            "fuse_code": fuse_code,
            "la_code": la_code,
            "insulator_code": insulator_code,
            "hv_cable_spec": hv_cable_spec,
            "lv_cable_spec": mba["lv_cable_spec"],
            "lv_cable_runs": lv_runs,
            "lv_total_cores": lv_total_cores,
            "lv_phase_mm2": lv_phase_mm2,
            "lv_neutral_mm2": lv_neutral_mm2,
            "lv_cable_amp_total_a": lv_amp_total,
            "lv_cable_ok": lv_cable_ok,
            "mccb_a": mba["mccb_a"],
            "mccb_imax_note": (
                f"AT-{mba['mccb_a']}A ≥ I2đm ({round(i2_dm, 1)}A) bảo vệ làm việc liên tục định mức; "
                f"Imax = {round(i2_max_overload, 1)}A là dòng quá tải ngắn hạn MBA (k_qt={k_overload:g} ở {u_lv:g}kV) "
                f"dùng kiểm tra độ bền nhiệt cáp lực hạ áp (Icp={lv_amp_total}A)."
            ),
            "ti_ratio": mba["ti_ratio"],
            "busbar_spec": mba["busbar_spec"],
            "cabinet_size_mm": f"{cab_w}×{cab_h}×{cab_d}",
            "po_w": po_w,
            "pk_w": pk_w,
            "uk_pct": mba["uk_pct"],
            "delta_p_w": round(delta_p_w, 1),
            "efficiency_pct": round(efficiency_pct, 2),
            "annual_loss_kwh": round(annual_loss_kwh, 0),
            "oil_temp_c": round(oil_temp_c, 1),
            "noise_db": mba["noise_db"],
            "mba_mass_kg": mba["mass_kg"],
            "oil_volume_l": mba["oil_l"],
            "safety_clearance_m": safety_clearance_m,
            "cabinet_layout": cab_layout,
            "clearances": clearances,
        },
        "structural": {
            "station_type": station_type,
            "pole_spec": pole_spec,
            "pole_is_steel": bool(pole_spec.get("is_steel", False)),
            "pole_count_new": pole_count,
            "use_existing_poles": use_existing_poles,
            "pole_cap": {
                "enabled": pole_cap_enabled,
                "type": pole_cap_type,
                "code": f"{cap_spec['code']}-{pole_cap_height_m:g}m" if pole_cap_enabled else "",
                "name": cap_spec["name"],
                "height_m": pole_cap_height_m,
                "count": pole_cap_count,
                "mass_total_kg": pole_cap_mass_kg,
            },
            "approach_span": {
                "enabled": has_approach_span,
                "span_m": approach_span_m,
                "wire_type": approach_wire_type,
                "wire_code": approach_wire_spec["code"],
                "wire_name": approach_wire_spec["name"],
                "wire_total_m": approach_wire_total_m,
                "tension_strings": 6 if has_approach_span else 0,
                "intermediate_poles": approach_intermediate_poles,
                "tap_crossarm": approach_tap_crossarm,
            },
            "total_steel_galv_kg": excel_round(total_steel_kg, 2),
            "crossarm_steel_kg": excel_round(crossarm_steel_only_kg, 2),
            "grounding_steel_kg": excel_round(grounding_steel_kg, 2),
            "rebar_fnd_kg": excel_round(rebar_fnd_kg, 2),
            "total_concrete_m3": excel_round(total_concrete_m3, 3),
            "wind_pressure_dan": wind_dan,
            "wind_drag_coeff": 1.2,
            "mba_wind_area_m2": round(mba_area_m2, 3),
            "f_wind_mba_dan": round(f_wind_mba_dan, 1),
            "moment_mba_danm": round(moment_mba_danm, 1),
            "grounding": grounding_res,
            "foundation_spec": fnd_spec_resolved,
            "foundation_recommended": {
                "key": fnd_recommended_key,
                "code": fnd_recommended_spec["code"],
                "name": fnd_recommended_spec["name"],
            },
            "foundation_auto": fnd_auto,
            "foundation_method": fnd_method,
            "foundation_qty": fnd_qty_main,
            "foundation_volumes": {
                "exc_fnd_m3": excel_round(exc_fnd_m3, 3),
                "bt_lot_m3": excel_round(bt_lot_m3, 3),
                "bt_mong_m3": excel_round(bt_mong_m3, 3),
                "bt_chen_m3": excel_round(bt_chen_m3, 3),
                "rebar_fnd_kg": excel_round(rebar_fnd_kg, 2),
                "formwork_fnd_m2": excel_round(formwork_fnd_m2, 2),
                "dap_dat_m3": dap_dat_m3,
                "excess_soil_m3": excess_soil_m3,
            },
            "clearances": clearances,
            "tc_foundation_spec": FOUNDATION_CATALOG["MONG-TC"],
            "crossarm_items": [
                {
                    "code": x["code"],
                    "name": x["name"],
                    "mass_kg": x.get("mass_kg", x["qty"]),
                    "note": x.get("note", ""),
                }
                for x in bom_civil
                if x["unit"] == "Kg" or x.get("mass_kg", 0) > 0
            ],
        },
        "warnings": warnings,
        "bom": {
            "electrical": bom_electrical,
            "civil": bom_civil,
            "total_steel_kg": excel_round(total_steel_kg, 2),
            "steel_breakdown": {
                "crossarm_kg": excel_round(crossarm_steel_only_kg, 2),
                "grounding_kg": excel_round(grounding_steel_kg, 2),
                "total_galv_kg": excel_round(total_steel_kg, 2),
                "rebar_fnd_kg": excel_round(rebar_fnd_kg, 2),
            },
            "total_concrete_m3": excel_round(total_concrete_m3, 3),
        },
        "budget": {
            "active": budget_active,
            "all_new": budget_all_new,
            "stock_savings": stock_savings,
            "use_inventory_stock": use_stock,
            "reconciliation": {
                "bom_elec_tb": cost_tb_buy,
                "bom_elec_tb_new": cost_tb_buy_new,
                "bom_elec_vl": cost_vl_elec,
                "bom_elec_vl_new": cost_vl_elec_new,
                "bom_elec_total": cost_tb_buy + cost_vl_elec,
                "bom_civil_total": cost_civil_mat,
                "bom_grand_total": cost_tb_buy + cost_vl_elec + cost_civil_mat,
                "xd_materials_total": cost_vl_elec + cost_civil_mat,
                "xd_install_and_vc": xd_tt36["before_tax"] + xd_tt38["before_tax"] + xd_tt05["before_tax"] + xd_hotline["before_tax"] + nt_xd_total,
                "xd_before_tax": xd_before_tax,
                "tb_materials_total": cost_tb_buy,
                "tb_install_test_vc": tb_install["before_tax"] + tb_test["before_tax"] + nt_tb_total,
                "tb_before_tax": tb_before_tax,
                "nt_xd": nt_xd_total,
                "nt_tb": nt_tb_total,
                "kxd_xd": kxd_xd_total,
                "kxd_tb": kxd_tb_total,
            },
            "xd_blocks": {"tt36": xd_tt36, "tt38": xd_tt38, "tt05": xd_tt05, "hotline": xd_hotline},
            "tb_blocks": {"install": tb_install, "test": tb_test},
            "install_tasks": install_tasks,
            "install_summary": install_summary,
            "transport_items": transport_items,
            "transport_cfg": transport_cfg,
            "transport_vctc_items": vctc_items,
            "labor_rates": list(active_labor.values()),
            "machine_rates": list(active_machines.values()),
            "wage_context": wage_context,
            "survey_cost": survey_cost,
            "classification_standard": "Tờ trình 273/QLĐT ngày 23/11/2026",
            "norm_meta": norm_meta,
            "ptkttc": ptkttc,
        },
        "norm_meta": norm_meta,
        "geometry": geometry,
        "load_profile": load_profile,
        "sample_drawings": sample_drawings,
    }
    try:
        from .legal_registry import evaluate_legal_status
        _res_out["legal_status"] = evaluate_legal_status(_res_out)
    except Exception:
        pass
    return _res_out
