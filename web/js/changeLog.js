/**
 * SubstationCAD 3D — Nhật ký thay đổi dự toán trong phiên (Mục 3).
 *
 * - Chỉ lưu trong phiên hiện tại (RAM + sessionStorage, không gắn tài khoản, không gửi server).
 * - Ghi nhận tự động khi so sánh snapshot trước/sau mỗi lần tính toán thành công -> không ghi rác,
 *   không ghi trùng do render lại, tự gộp các thao tác gõ nhanh cùng trường trong 600ms.
 * - Mỗi dòng gồm: thời gian, trường thay đổi, giá trị trước → sau, TMĐT trước → sau,
 *   chênh lệch (+/- đ và +/- %), nguyên nhân suy ra tự động.
 */

const STORAGE_KEY = 'scad_session_changelog_v1';
const MAX_ENTRIES = 200;

let _entries = [];
let _lastSnap = null;

try {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed)) _entries = parsed.slice(0, MAX_ENTRIES);
  }
} catch (_) {
  _entries = [];
}

function _persist() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(_entries.slice(0, MAX_ENTRIES)));
  } catch (_) {
    // ignore storage quota errors
  }
}

function _fmtTime(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function _fmtNum(n, dec = 0) {
  const x = Number(n);
  if (!Number.isFinite(x)) return String(n ?? '');
  return x.toLocaleString('vi-VN', { maximumFractionDigits: dec });
}

function _fmtVnd(n) {
  const x = Math.round(Number(n) || 0);
  return `${x.toLocaleString('vi-VN')} đ`;
}

function _buildSnapshot(params, result) {
  const p = params || {};
  const r = result || {};
  const bg = r.budget || {};
  const act = bg.active || {};
  const wc = bg.wage_context || {};
  const tc = bg.transport_cfg || {};
  const sc = bg.survey_cost || {};
  const bom = r.bom || {};
  const bomNames = {};
  [...(bom.electrical || []), ...(bom.civil || [])].forEach((it) => {
    if (it && it.id) bomNames[it.id] = it.name || it.id;
  });

  const laborNames = {};
  (wc.labor_rows || []).forEach((lr) => {
    if (lr && lr.code) laborNames[lr.code] = lr.name || lr.code;
  });

  const ovClean = {};
  Object.entries(p.item_overrides || {}).forEach(([id, ov]) => {
    if (ov && typeof ov === 'object') {
      ovClean[id] = {
        qty: ov.qty,
        catalog_price: ov.catalog_price,
        is_stock: ov.is_stock,
      };
    }
  });

  const lrOvClean = {};
  Object.entries(p.labor_rate_overrides || {}).forEach(([code, val]) => {
    if (val !== undefined && val !== null && val !== '') lrOvClean[code] = val;
  });

  return {
    tmdt: Math.round(Number(act.total_after_tax) || 0),
    project_name: String(p.project_name || ''),
    location_province: String(wc.province_name || p.location_province || ''),
    location_ward: String(wc.ward || p.location_ward || ''),
    wage_region: String(wc.region || ''),
    wage_col: wc.col_number ? (String(wc.col_number).startsWith('[') ? String(wc.col_number) : `[${wc.col_number}]`) : '',
    wage_coeff: Number(wc.special_coeff || 1),
    wage_year: Number(wc.year || p.wage_year || 2026),
    wage_source: String(wc.published_short || ''),
    custom_wage_count: Object.keys(p.custom_wage_tables || {}).length,
    custom_wage_years: Object.keys(p.custom_wage_tables || {}).sort().join(','),
    haul_distance_km: Number(p.haul_distance_km ?? tc.haul_distance_km ?? 60),
    vctc_distance_m: Number(p.vctc_distance_m ?? tc.vctc_distance_m ?? 0),
    vc_soil_distance_km: Number(p.vc_soil_distance_km ?? tc.vc_soil_distance_km ?? 1),
    vc_road_coeff: Number(p.vc_road_coeff ?? tc.vc_road_coeff ?? 1),
    vc_underload_coeff: Number(p.vc_underload_coeff ?? tc.vc_underload_coeff ?? 1),
    vctmk_rate_km: Number(p.vctmk_rate_km ?? tc.vctmk_rate_km ?? 2650),
    vctmk_load_rate: Number(p.vctmk_load_rate ?? tc.vctmk_load_rate ?? 145000),
    vc_conc_rate_km: Number(p.vc_conc_rate_km ?? tc.vc_conc_rate_km ?? 2350),
    vc_conc_load_rate: Number(p.vc_conc_load_rate ?? tc.vc_conc_load_rate ?? 110000),
    vctc_load_rate: Number(p.vctc_load_rate ?? tc.vctc_load_rate ?? 0),
    vctc_haul_rate_km: Number(p.vctc_haul_rate_km ?? tc.vctc_haul_rate_km ?? 0),
    hotline_distance_km: Number(p.hotline_distance_km ?? tc.hotline_distance_km ?? 60),
    hotline_diesel_price: Number(p.hotline_diesel_price ?? tc.hotline_diesel_price ?? 0),
    station_type: String(p.station_type || ''),
    mba_kva: Number((r.electrical || {}).mba_kva || p.mba_kva || 0),
    voltage_hv_kv: Number(p.voltage_hv_kv || 22),
    pole_type: String(p.pole_type || ''),
    foundation_type: String((r.structural || {}).foundation?.code || p.foundation_type || ''),
    foundation_method: String(p.foundation_method || 'CG'),
    grounding_type: String(p.grounding_type || ''),
    use_inventory_stock: Boolean(p.use_inventory_stock),
    hotline_construction: Boolean(p.hotline_construction),
    include_fence: Boolean(p.include_fence),
    contingency_pct: Number(p.contingency_pct ?? 5),
    include_insurance: Boolean(p.include_insurance),
    include_audit: p.include_audit !== false,
    qlda_self_managed: p.qlda_self_managed !== false,
    norm_version: String((r.norm_meta || {}).version_id || p.norm_version || 'tt38_2026_v1'),
    survey_total: Math.round(Number(sc.total_after_tax) || 0),
    item_overrides: ovClean,
    labor_rate_overrides: lrOvClean,
    _bomNames: bomNames,
    _laborNames: laborNames,
  };
}

function _pushEntry(entry) {
  const nowMs = Date.now();
  const top = _entries[0];
  // Throttle/merge rapid edits to same field key within 600ms while preserving original `before`
  if (top && top.field_key === entry.field_key && (nowMs - (top._ts || 0)) < 600) {
    const newDelta = entry.tmdt_after - top.tmdt_before;
    const newPct = top.tmdt_before > 0 ? (newDelta / top.tmdt_before) * 100 : 0;
    top.after = entry.after;
    top.tmdt_after = entry.tmdt_after;
    top.delta = newDelta;
    top.delta_pct = newPct;
    top.cause = entry.cause;
    top.time = entry.time;
    top._ts = nowMs;
  } else {
    _entries.unshift({ ...entry, id: `chg_${nowMs}_${Math.random().toString(36).slice(2, 6)}`, _ts: nowMs });
    if (_entries.length > MAX_ENTRIES) _entries.length = MAX_ENTRIES;
  }
  _persist();
}

export function seedChangeLogBaseline(params, result) {
  if (!result) return;
  _lastSnap = _buildSnapshot(params, result);
}

export function getChangeLogEntries() {
  return _entries.slice();
}

export function clearChangeLog() {
  _entries = [];
  _persist();
}

export function recordCustomChangeEvent({ field_key, field_label, before, after, tmdt_before, tmdt_after, cause }) {
  const tb = Math.round(Number(tmdt_before) || 0);
  const ta = Math.round(Number(tmdt_after) || 0);
  const delta = ta - tb;
  const pct = tb > 0 ? (delta / tb) * 100 : 0;
  _pushEntry({
    time: _fmtTime(),
    field_key: field_key || 'custom',
    field_label: field_label || 'Thao tác khác',
    before: String(before ?? ''),
    after: String(after ?? ''),
    tmdt_before: tb,
    tmdt_after: ta,
    delta,
    delta_pct: pct,
    cause: cause || field_label || '',
  });
}

export function recordChangeIfAny(params, result, opts = {}) {
  if (!result) return 0;
  const curr = _buildSnapshot(params, result);
  if (!_lastSnap || opts.resetBaseline) {
    _lastSnap = curr;
    return 0;
  }

  const prev = _lastSnap;
  const changes = [];
  const tmdtBefore = prev.tmdt;
  const tmdtAfter = curr.tmdt;

  const pushDiff = (field_key, field_label, before, after, cause) => {
    if (String(before) === String(after)) return;
    changes.push({ field_key, field_label, before: String(before), after: String(after), cause });
  };

  // 1. Địa điểm (gộp thành 1 dòng rõ nghĩa khi đổi tỉnh/xã/vùng/hệ số)
  const locPrev = `${prev.location_ward ? prev.location_ward + ' · ' : ''}${prev.location_province}`;
  const locCurr = `${curr.location_ward ? curr.location_ward + ' · ' : ''}${curr.location_province}`;
  if (locPrev !== locCurr || prev.wage_col !== curr.wage_col || prev.wage_region !== curr.wage_region || prev.wage_coeff !== curr.wage_coeff) {
    const cfTxt = curr.wage_coeff && curr.wage_coeff !== 1 ? `×${String(curr.wage_coeff).replace('.', ',')}` : '';
    const regTxt = `Vùng ${curr.wage_region}${curr.wage_col ? ` · cột ${curr.wage_col}${cfTxt}` : ''}`;
    pushDiff(
      'location',
      'Địa điểm & Vùng/Cột lương',
      `${locPrev} (${prev.wage_col || prev.wage_region})`,
      `${locCurr} (${regTxt})`,
      `Đổi địa điểm ${prev.location_ward || prev.location_province} → ${curr.location_ward || curr.location_province}, áp ${regTxt}`,
    );
  }

  // 2. Nạp bảng lương mới / năm áp dụng
  if (prev.custom_wage_years !== curr.custom_wage_years && opts.explicitWageImportCause) {
    pushDiff(
      'wage_table_import',
      'Nạp bảng lương Excel',
      `${prev.wage_year} (${prev.wage_source})`,
      `${curr.wage_year} (${curr.wage_source})`,
      opts.explicitWageImportCause,
    );
  } else if (prev.wage_year !== curr.wage_year) {
    pushDiff(
      'wage_year',
      'Năm áp dụng bảng lương',
      `Năm ${prev.wage_year}`,
      `Năm ${curr.wage_year}`,
      `Đổi năm áp dụng bảng lương ${prev.wage_year} → ${curr.wage_year} (${curr.wage_source || 'kiểm tra nguồn'})`,
    );
  }

  // 3. Ghi đè đơn giá nhân công
  const lrKeys = new Set([...Object.keys(prev.labor_rate_overrides), ...Object.keys(curr.labor_rate_overrides)]);
  lrKeys.forEach((code) => {
    const b = prev.labor_rate_overrides[code];
    const a = curr.labor_rate_overrides[code];
    if (String(b ?? '') !== String(a ?? '')) {
      const lbl = curr._laborNames[code] || prev._laborNames[code] || code;
      pushDiff(
        `labor_${code}`,
        `ĐG nhân công (${lbl})`,
        b !== undefined ? _fmtVnd(b) : 'Mặc định địa phương',
        a !== undefined ? _fmtVnd(a) : 'Khôi phục mặc định',
        `Sửa tay đơn giá nhân công ${code}`,
      );
    }
  });

  // 4. Vận chuyển
  const vcFields = [
    ['haul_distance_km', 'Cự ly đường dài (km)', 1, 'km'],
    ['vctc_distance_m', 'Cự ly thủ công VCTC (m)', 1, 'm'],
    ['vc_soil_distance_km', 'Cự ly đổ đất thừa (km)', 1, 'km'],
    ['vc_road_coeff', 'HS loại đường VC', 2, ''],
    ['vc_underload_coeff', 'HS non tải VC', 2, ''],
    ['vctmk_rate_km', 'ĐG VC thép mạ kẽm (đ/T·km)', 0, 'đ/T·km'],
    ['vctmk_load_rate', 'Phí bốc dỡ thép mạ kẽm', 0, 'đ/tấn'],
    ['vc_conc_rate_km', 'ĐG VC VL bê tông (đ/T·km)', 0, 'đ/T·km'],
    ['vc_conc_load_rate', 'Phí bốc dỡ VL bê tông', 0, 'đ/tấn'],
    ['vctc_load_rate', 'ĐG NC bốc dỡ VCTC', 0, 'đ/tấn'],
    ['vctc_haul_rate_km', 'ĐG NC VCTC (đ/tấn·km)', 0, 'đ/tấn·km'],
    ['hotline_distance_km', 'Cự ly di chuyển Hotline', 1, 'km'],
    ['hotline_diesel_price', 'Giá dầu diesel Hotline', 0, 'đ/lít'],
  ];
  vcFields.forEach(([k, lbl, dec, unit]) => {
    if (prev[k] !== curr[k]) {
      const bTxt = `${_fmtNum(prev[k], dec)}${unit ? ' ' + unit : ''}`;
      const aTxt = `${_fmtNum(curr[k], dec)}${unit ? ' ' + unit : ''}`;
      pushDiff(k, lbl, bTxt, aTxt, `Đổi ${lbl.toLowerCase()} ${bTxt} → ${aTxt}`);
    }
  });

  // 5. Bảng kê VTTB (số lượng / đơn giá / tồn kho)
  const itemKeys = new Set([...Object.keys(prev.item_overrides), ...Object.keys(curr.item_overrides)]);
  itemKeys.forEach((id) => {
    const pb = prev.item_overrides[id] || {};
    const ca = curr.item_overrides[id] || {};
    const nm = curr._bomNames[id] || prev._bomNames[id] || id;
    if (String(pb.qty ?? '') !== String(ca.qty ?? '')) {
      pushDiff(`bom_qty_${id}`, `KL VTTB: ${nm}`, pb.qty ?? 'Mặc định', ca.qty ?? 'Mặc định', `Đổi khối lượng ${nm}`);
    }
    if (String(pb.catalog_price ?? '') !== String(ca.catalog_price ?? '')) {
      pushDiff(
        `bom_price_${id}`,
        `ĐG VTTB: ${nm}`,
        pb.catalog_price !== undefined ? _fmtVnd(pb.catalog_price) : 'Mặc định',
        ca.catalog_price !== undefined ? _fmtVnd(ca.catalog_price) : 'Mặc định',
        `Đổi đơn giá ${nm}`,
      );
    }
    if (Boolean(pb.is_stock) !== Boolean(ca.is_stock)) {
      pushDiff(`bom_stock_${id}`, `Tồn kho VTTB: ${nm}`, pb.is_stock ? 'Tồn kho' : 'Mua mới', ca.is_stock ? 'Tồn kho' : 'Mua mới', `Đổi cờ tồn kho ${nm}`);
    }
  });

  // 6. Chi phí khảo sát PL 02
  if (prev.survey_total !== curr.survey_total) {
    pushDiff('survey_cost', 'Chi phí khảo sát (PL 02)', _fmtVnd(prev.survey_total), _fmtVnd(curr.survey_total), 'Cập nhật bảng chi phí khảo sát Phụ lục 02');
  }

  // 7. Cấu hình ảnh hưởng dự toán
  const cfgFields = [
    ['station_type', 'Kiểu trạm', (v) => v],
    ['mba_kva', 'Công suất MBA', (v) => `${v} kVA`],
    ['voltage_hv_kv', 'Cấp điện áp', (v) => `${v}/0,4 kV`],
    ['pole_type', 'Loại cột', (v) => v],
    ['foundation_type', 'Chủng loại móng', (v) => v],
    ['foundation_method', 'Biện pháp đào móng', (v) => (v === 'TC' ? 'Thủ công' : 'Cơ giới')],
    ['grounding_type', 'Hệ thống tiếp địa', (v) => v],
    ['use_inventory_stock', 'Tận dụng tồn kho EVN', (v) => (v ? 'BẬT' : 'TẮT')],
    ['hotline_construction', 'Thi công Hotline', (v) => (v ? 'BẬT' : 'TẮT')],
    ['include_fence', 'Hàng rào B40', (v) => (v ? 'BẬT' : 'TẮT')],
    ['contingency_pct', 'Dự phòng (%)', (v) => `${_fmtNum(v, 1)}%`],
    ['include_insurance', 'Bảo hiểm CT', (v) => (v ? 'BẬT' : 'TẮT')],
    ['include_audit', 'Kiểm toán độc lập', (v) => (v ? 'BẬT' : 'TẮT')],
    ['qlda_self_managed', 'CĐT tự QLDA', (v) => (v ? 'BẬT' : 'TẮT')],
    ['norm_version', 'Phiên bản định mức', (v) => v],
    ['project_name', 'Tên công trình', (v) => v || '(trống)'],
  ];
  cfgFields.forEach(([k, lbl, fmt]) => {
    if (prev[k] !== curr[k]) {
      pushDiff(k, lbl, fmt(prev[k]), fmt(curr[k]), `Đổi ${lbl.toLowerCase()} ${fmt(prev[k])} → ${fmt(curr[k])}`);
    }
  });

  // Update baseline snapshot AFTER collecting diffs
  _lastSnap = curr;

  if (changes.length === 0) return 0;

  const delta = tmdtAfter - tmdtBefore;
  const deltaPct = tmdtBefore > 0 ? (delta / tmdtBefore) * 100 : 0;
  const timeStr = _fmtTime();

  changes.forEach((ch) => {
    _pushEntry({
      time: timeStr,
      field_key: ch.field_key,
      field_label: ch.field_label,
      before: ch.before,
      after: ch.after,
      tmdt_before: tmdtBefore,
      tmdt_after: tmdtAfter,
      delta,
      delta_pct: deltaPct,
      cause: delta === 0 ? `${ch.cause} (không đổi TMĐT)` : ch.cause,
    });
  });

  return changes.length;
}
