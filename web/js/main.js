/**
 * SubstationCAD 3D — Main Application Controller
 * Connects parametric UI inputs, FastAPI engineering engine, Three.js 3D viewport,
 * 2D CAD SVG drawings, BOM/Budget tables, and real file importers/exporters.
 */

import { SubstationScene3D } from './scene3d.js';
import { renderLoadProfileTab } from './loadProfile.js';
import { icon, hydrateIcons } from './icons.js';
import {
  animateTabEnter,
  resetPaneInlineStyles,
  animatePanelWidth,
  stopPanelAnimation,
  animatePopoverIn,
  animateToastIn,
  animateToastOut,
  animateCounter,
  flashChangedRows,
  installTapFeedback,
} from './motionUi.js';
import {
  initSparkleFX,
  moveTabIndicator,
  toggleSparkle,
  emitCelebrationBurst,
} from './fxSparkle.js';
import { initInputSpotlight } from './inputSpotlight.js';
import { initEvnBackdrop } from './evnBackdrop.js';
import {
  apiGetCatalog,
  apiCalculate,
  apiExportBinary,
  apiExportDxfDrawings,
  apiExportPdfDrawings,
  apiExportLoadProfileDocx,
  apiImportFile,
  apiExportNormTemplate,
  apiPreviewNormExcel,
  apiCommitNormPack,
  apiValidateExport,
  apiPreviewExcel,
  apiPreviewDocx,
  apiGetLegalRegistry,
  apiGetDm38Reference,
  apiDownloadWageExcelTemplate,
  apiPreviewWageExcel,
} from './apiBridge.js';
import {
  seedChangeLogBaseline,
  recordChangeIfAny,
  getChangeLogEntries,
  clearChangeLog,
} from './changeLog.js';
import {
  showPreflightModal,
  showChangeLogModal,
  showLegalModal,
  showPreviewModal,
  showWageExcelImportModal,
} from './qualityPanels.js?v=20261221_v2242';
import {
  getDrawingSheetList,
  renderDrawingSheetByKey,
  renderAllActiveSvgs,
} from './drawings2d.js';
import {
  getCachedSampleSvg,
  fetchSampleSvg,
  prefetchSampleSheets,
} from './sampleSvgLoader.js';
import {
  preloadTitleBlockManifest,
  applyTitleBlockOverlay,
} from './sampleTitleBlockOverlay.js';
import { initHelpAssistant } from './helpAssistant.js';

// Unified EVNCPC PC Quảng Ngãi Branded Loader (rotating EVN star + electric arcs + real progress)
const EvnLoader = (() => {
  let depth = 0;
  function getEls() {
    return {
      root: document.getElementById('evnGlobalLoader'),
      title: document.getElementById('evnLoaderTitle'),
      detail: document.getElementById('evnLoaderDetail'),
      progWrap: document.getElementById('evnLoaderProgressWrap'),
      progBar: document.getElementById('evnLoaderProgressBar'),
      progPct: document.getElementById('evnLoaderProgressPct'),
    };
  }
  function show(title = 'Đang xử lý dữ liệu điện lực...', detail = '', pct = null) {
    depth += 1;
    update(title, detail, pct);
    const { root } = getEls();
    if (root) root.classList.remove('hidden');
  }
  function update(title, detail, pct = null) {
    const { title: tEl, detail: dEl, progWrap, progBar, progPct } = getEls();
    if (tEl && title !== undefined && title !== null) tEl.textContent = title;
    if (dEl && detail !== undefined && detail !== null) dEl.textContent = detail;
    if (progWrap && progBar && progPct) {
      if (typeof pct === 'number' && Number.isFinite(pct)) {
        const clamped = Math.max(0, Math.min(100, Math.round(pct)));
        progWrap.classList.remove('hidden');
        progBar.style.width = `${clamped}%`;
        progPct.textContent = `${clamped}%`;
      } else {
        progWrap.classList.add('hidden');
      }
    }
  }
  function hide(force = false) {
    depth = force ? 0 : Math.max(0, depth - 1);
    if (depth === 0) {
      const { root } = getEls();
      if (root) root.classList.add('hidden');
    }
  }
  return { show, update, hide };
})();
if (typeof window !== 'undefined') window.EvnLoader = EvnLoader;

const fmtVnd = (n) => Math.round(Number(n) || 0).toLocaleString('vi-VN') + ' đ';
const fmtNum = (n, d = 1) => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: d });
const fmtVndRaw = (n) => Math.round(Number(n) || 0).toLocaleString('vi-VN');

function parseDec(val, fallback = 0) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  const raw = String(val ?? '').trim().replace(/\s+/g, '');
  if (!raw) return fallback;
  let norm = raw;
  if (raw.includes(',') && raw.includes('.')) {
    norm = raw.lastIndexOf(',') > raw.lastIndexOf('.')
      ? raw.replace(/\./g, '').replace(',', '.')
      : raw.replace(/,/g, '');
  } else if (raw.includes(',')) {
    norm = raw.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3}){2,}$/.test(raw)) {
    norm = raw.replace(/\./g, '');
  }
  const n = Number(norm);
  return Number.isFinite(n) ? n : fallback;
}

function parseIntPrice(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Math.max(0, parseInt(digits, 10) || 0) : 0;
}

function roundDec(v, d = 3) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  const p = 10 ** d;
  return Math.round(n * p) / p;
}

function fmtDecClean(v, maxDec = 3) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  return String(roundDec(n, maxDec));
}

const AUTOSAVE_KEY = 'scad_autosave_v1';
const INPUT_CONSTRAINTS = {
  ksd: { min: 0.1, max: 1.0, label: 'Ksd' },
  kdt: { min: 0.1, max: 1.0, label: 'Kđt' },
  cos_phi: { min: 0.6, max: 1.0, label: 'Cosφ' },
  overload_factor: { min: 1.0, max: 1.6, label: 'Hệ số quá tải k_qt' },
  pole_custom_length_m: { min: 0, max: 24, label: 'Cao cột riêng (m)' },
  pole_cap_height_m: { min: 0.4, max: 5.0, label: 'Chiều cao chụp (m)' },
  approach_span_m: { min: 3, max: 500, label: 'Khoảng vượt (m)' },
  approach_intermediate_poles: { min: 0, max: 10, int: true, label: 'Cột trung gian' },
  elevation_mba_m: { min: 0.5, max: 7.0, label: 'Cao trình MBA (m)' },
  elevation_fco_m: { min: 5.0, max: 14.0, label: 'Cao trình FCO (m)' },
  elevation_la_m: { min: 6.0, max: 14.0, label: 'Cao trình CSV (m)' },
  elevation_cabinet_m: { min: 0.5, max: 3.0, label: 'Cao trình Tủ hạ áp (m)' },
  outgoing_feeders: { min: 2, max: 6, int: true, label: 'Số lộ hạ áp' },
  lv_cable_length_m: { min: 4, max: 50, label: 'Dài cáp hạ áp (m)' },
  cabinet_width_mm: { min: 0, max: 2400, label: 'Rộng tủ (mm)' },
  cabinet_height_mm: { min: 0, max: 2000, label: 'Cao tủ (mm)' },
  cabinet_depth_mm: { min: 0, max: 1000, label: 'Sâu tủ (mm)' },
  soil_resistivity: { min: 15, max: 800, label: 'Điện trở suất ρ' },
  wind_pressure_dan: { min: 65, max: 200, label: 'Áp lực gió W₀' },
  haul_distance_km: { min: 0, max: 500, label: 'Cự ly đường dài (km)' },
  vctc_distance_m: { min: 0, max: 5000, label: 'Cự ly VCTC (m)' },
  vc_road_coeff: { min: 0.5, max: 5.0, label: 'Hệ số loại đường' },
  vc_underload_coeff: { min: 0.5, max: 3.0, label: 'Hệ số non tải' },
};

const SECTION_FIELDS = {
  1: ['substation_name', 'project_name', 'feeder_name', 'pole_number', 'project_code', 'location', 'hotline_phone', 'investor', 'consultant', 'sign_director', 'sign_project_lead', 'sign_design_lead', 'sign_designer', 'design_year'],
  2: ['loads', 'ksd', 'kdt', 'cos_phi', 'auto_select_mba', 'voltage_hv_kv', 'mba_kva', 'dual_voltage', 'core_type', 'overload_factor'],
  3: ['station_type', 'la_mount', 'pole_type', 'pole_custom_length_m', 'top_crossarm', 'pole_cap_enabled', 'pole_cap_height_m', 'pole_cap_type', 'has_approach_span', 'approach_span_m', 'approach_intermediate_poles', 'approach_wire_type', 'approach_tap_crossarm', 'elevation_mba_m', 'elevation_fco_m', 'elevation_la_m', 'elevation_cabinet_m', 'outgoing_feeders', 'lv_cable_length_m', 'cabinet_width_mm', 'branch_mccb_w_mm', 'cabinet_height_mm', 'cabinet_depth_mm', 'use_existing_poles', 'show_existing_tba', 'include_fence'],
  4: ['foundation_auto', 'foundation_type', 'foundation_method', 'include_dzta_supplements', 'haul_distance_km', 'haul_distance_tb_km', 'vctc_distance_m', 'vc_road_coeff', 'vc_underload_coeff', 'grounding_type', 'soil_resistivity', 'wind_pressure_dan', 'use_inventory_stock', 'hotline_construction'],
};

let catalogData = null;
let currentParams = null;
let currentResult = null;
let activeSheet2D = 'pl_cover';
let cadPaperTheme = 'paper'; // 'paper' (nền trắng màu) | 'bw' (in đen trắng A3) | 'dark'
let cadZoom = 1.0;
let cadZoomMode = 'fit'; // 'fit' | 'manual'
let lastBudgetRowVals = new Map();
let lastBigKpiVals = { active: null, allNew: null, save: null };
let scene3d = null;
let calcTimer = null;

// --- UNDO / REDO / AUTO-SAVE STATE ---
const MAX_HISTORY = 30;
let undoStack = [];
let redoStack = [];
let lastCommittedSnap = null;
let savedCheckpointSnap = null;
let activePresetKey = '';
let isRestoringHistory = false;

function formatClockTime(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function saveDraftToLocal(params, explicit = false) {
  try {
    const snap = JSON.stringify(params);
    const ts = formatClockTime();
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({
      presetId: activePresetKey || params?.preset_id || '',
      savedAt: ts,
      explicitSaved: explicit || snap === savedCheckpointSnap,
      params,
    }));
    const st = document.getElementById('saveStatus');
    const dot = document.getElementById('saveDot');
    if (explicit) {
      savedCheckpointSnap = snap;
      if (st) {
        st.textContent = `Đã lưu lúc ${ts}`;
        st.classList.remove('dirty');
      }
      dot?.classList.remove('dirty');
    } else if (st) {
      const dirty = savedCheckpointSnap && snap !== savedCheckpointSnap;
      st.textContent = dirty ? `Tự lưu nháp ${ts}` : `Đã lưu lúc ${ts}`;
      st.classList.toggle('dirty', Boolean(dirty));
      dot?.classList.toggle('dirty', Boolean(dirty));
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function isProjectDirty() {
  if (!currentParams || !savedCheckpointSnap) return false;
  return JSON.stringify(currentParams) !== savedCheckpointSnap;
}

function quickSaveNow() {
  const valRes = validateAllInputs();
  if (!valRes.valid) {
    showToast('Sửa ô thông số đang báo đỏ trước khi Lưu!');
    return false;
  }
  const params = readFormToParams();
  saveDraftToLocal(params, true);
  showToast(`Đã lưu dự án lúc ${formatClockTime()}`);
  emitCelebrationBurst('#btnQuickSave');
  return true;
}

function setFieldError(el, msg) {
  if (!el) return;
  const wrap = el.closest('.field') || el.closest('.load-mini');
  el.classList.toggle('input-invalid', Boolean(msg));
  if (!wrap) return;
  let errEl = wrap.querySelector('.field-error');
  if (msg) {
    if (!errEl) {
      errEl = document.createElement('div');
      errEl.className = 'field-error';
      wrap.appendChild(errEl);
    }
    errEl.textContent = msg;
  } else if (errEl) {
    errEl.remove();
  }
}

function validateAllInputs() {
  const errors = [];
  const capOn = Boolean(document.getElementById('inp_pole_cap_enabled')?.checked);
  const appOn = Boolean(document.getElementById('inp_has_approach_span')?.checked);

  Object.entries(INPUT_CONSTRAINTS).forEach(([k, rule]) => {
    const el = document.getElementById(`inp_${k}`);
    if (!el) return;
    if (k === 'pole_cap_height_m' && !capOn) {
      setFieldError(el, '');
      return;
    }
    if ((k === 'approach_span_m' || k === 'approach_intermediate_poles') && !appOn) {
      setFieldError(el, '');
      return;
    }
    const raw = String(el.value ?? '').trim().replace(',', '.');
    const num = parseDec(raw, NaN);
    let err = '';
    if (!raw || !Number.isFinite(num)) {
      err = `${rule.label}: phải là số hợp lệ`;
    } else if (rule.int && Math.abs(num - Math.round(num)) > 1e-6) {
      err = `${rule.label}: phải là số nguyên (${rule.min}–${rule.max})`;
    } else if (num < rule.min || num > rule.max) {
      err = `${rule.label}: ngoài khoảng ${rule.min}–${rule.max} (nhập: ${el.value})`;
    }
    setFieldError(el, err);
    if (err) errors.push(err);
  });

  document.querySelectorAll('#loadTableBody .load-card').forEach((card, idx) => {
    const qtyEl = card.querySelector('.l-qty');
    const pEl = card.querySelector('.l-pdm');
    const q = parseDec(qtyEl?.value, NaN);
    const p = parseDec(pEl?.value, NaN);
    const qErr = (!Number.isFinite(q) || q < 0) ? 'SL ≥ 0' : '';
    const pErr = (!Number.isFinite(p) || p < 0) ? 'P ≥ 0' : '';
    setFieldError(qtyEl, qErr);
    setFieldError(pEl, pErr);
    if (qErr) errors.push(`Phụ tải #${idx + 1}: ${qErr}`);
    if (pErr) errors.push(`Phụ tải #${idx + 1}: ${pErr}`);
  });

  return { valid: errors.length === 0, errors };
}

function showConfirmDialog({ title, message, okText = 'Đồng ý', altText = '', onOk, onAlt }) {
  const modal = document.getElementById('confirmModal');
  if (!modal) {
    onOk?.();
    return;
  }
  const titleEl = document.getElementById('confirmModalTitle');
  if (titleEl) titleEl.innerHTML = `${icon('alert-triangle', 16)}<span>${title || 'Xác nhận'}</span>`;
  document.getElementById('confirmModalMsg').textContent = message || '';
  const okBtn = document.getElementById('btnConfirmOk');
  const altBtn = document.getElementById('btnConfirmAlt');
  okBtn.textContent = okText;
  if (altText) {
    altBtn.innerHTML = `${icon('save', 13)}<span>${altText}</span>`;
    altBtn.style.display = 'inline-flex';
  } else {
    altBtn.style.display = 'none';
  }

  const cleanup = () => modal.classList.add('hidden');
  okBtn.onclick = () => { cleanup(); onOk?.(); };
  altBtn.onclick = () => { cleanup(); onAlt?.(); };
  document.getElementById('btnConfirmCancel').onclick = cleanup;
  document.getElementById('btnCloseConfirmModal').onclick = cleanup;
  modal.classList.remove('hidden');
  animatePopoverIn(modal.querySelector('.modal-box'));
}

function updateUndoButtons() {
  const bU = document.getElementById('btnUndo');
  const bR = document.getElementById('btnRedo');
  if (bU) bU.disabled = undoStack.length === 0;
  if (bR) bR.disabled = redoStack.length === 0;
}

function commitHistorySnapshot(params) {
  if (isRestoringHistory || !params) return;
  const snap = JSON.stringify(params);
  if (!lastCommittedSnap) {
    lastCommittedSnap = snap;
    updateUndoButtons();
    return;
  }
  if (snap !== lastCommittedSnap) {
    undoStack.push(lastCommittedSnap);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    lastCommittedSnap = snap;
    updateUndoButtons();
  }
}

async function applyHistorySnapshot(snapStr) {
  isRestoringHistory = true;
  try {
    const restored = JSON.parse(snapStr);
    populateForm(restored);
    lastCommittedSnap = snapStr;
    updateUndoButtons();
    const res = await apiCalculate(restored);
    applyResult(res);
  } catch (err) {
    console.error(err);
    showToast('Lỗi khôi phục thao tác: ' + err.message);
  } finally {
    isRestoringHistory = false;
  }
}

async function undoChange() {
  if (!undoStack.length) return;
  const prevSnap = undoStack.pop();
  if (lastCommittedSnap) redoStack.push(lastCommittedSnap);
  await applyHistorySnapshot(prevSnap);
  showToast('Đã hoàn tác thay đổi gần nhất');
}

async function redoChange() {
  if (!redoStack.length) return;
  const nextSnap = redoStack.pop();
  if (lastCommittedSnap) undoStack.push(lastCommittedSnap);
  await applyHistorySnapshot(nextSnap);
  showToast('Đã làm lại thao tác vừa hoàn tác');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  const txt = document.getElementById('toastText');
  if (txt) txt.textContent = msg;
  else el.textContent = msg;
  clearTimeout(el._t);
  el.classList.add('show');
  animateToastIn(el);
  el._t = setTimeout(() => {
    animateToastOut(el, () => el.classList.remove('show'));
  }, 2800);
}

// --- FORM BINDING ---
const TEXT_FIELDS = [
  'substation_name', 'project_name', 'feeder_name', 'pole_number',
  'project_code', 'location', 'hotline_phone',
  'investor', 'consultant', 'sign_director', 'sign_project_lead',
  'sign_design_lead', 'sign_designer', 'design_year',
];
const NUM_FIELDS = [
  'ksd', 'kdt', 'cos_phi', 'overload_factor',
  'pole_custom_length_m', 'pole_cap_height_m', 'approach_span_m', 'approach_intermediate_poles',
  'elevation_mba_m', 'elevation_fco_m', 'elevation_la_m', 'elevation_cabinet_m',
  'outgoing_feeders', 'lv_cable_length_m', 'soil_resistivity', 'wind_pressure_dan',
  'cabinet_width_mm', 'cabinet_height_mm', 'cabinet_depth_mm',
  'haul_distance_km', 'vctc_distance_m', 'vc_road_coeff', 'vc_underload_coeff',
];
const SELECT_FIELDS = [
  'voltage_hv_kv', 'mba_kva', 'core_type', 'station_type', 'la_mount',
  'pole_type', 'pole_cap_type', 'approach_wire_type', 'top_crossarm',
  'foundation_type', 'foundation_method', 'grounding_type', 'branch_mccb_w_mm',
];
const CHECK_FIELDS = [
  'auto_select_mba', 'dual_voltage', 'use_existing_poles', 'pole_cap_enabled',
  'has_approach_span', 'approach_tap_crossarm',
  'foundation_auto', 'include_dzta_supplements',
  'show_existing_tba', 'include_fence', 'use_inventory_stock', 'hotline_construction',
];

function recommendFoundationClient(stationType, poleType, customLenM = 0) {
  if (stationType === 'bet_kiosk') return 'BE-TRAM-KIOSK';
  if (stationType === 'treo_cot_sat') return 'MONG-COT-SAT';
  const m = String(poleType || 'BTLT-12').match(/([\d.]+)/);
  const h = (customLenM >= 6 && customLenM <= 24) ? customLenM : (m ? parseFloat(m[1]) : 12);
  if (stationType === 'treo_cot_doi_ngang_16m' || stationType === 'treo_cot_doi_doc') {
    if (h <= 12.5) return 'MTD-1';
    if (h <= 14.5) return 'MTD-2';
    return 'MTDB-3A';
  }
  if (h <= 10.5) return 'MT-0';
  if (h <= 12.5) return 'MT-1';
  if (h <= 14.5) return 'MT-2';
  return 'MT-3';
}

function syncConditionalSubBoxes() {
  const capChk = document.getElementById('inp_pole_cap_enabled');
  const capBox = document.getElementById('poleCapOptions');
  const capH = document.getElementById('inp_pole_cap_height_m');
  const capPreset = document.getElementById('inp_pole_cap_preset');
  if (capChk && capBox) capBox.classList.toggle('hidden', !capChk.checked);
  if (capH && capPreset) {
    const val = parseFloat(capH.value);
    const std = ['0.8', '1.0', '1.5', '2.0', '2.5', '3.0', '4.0'];
    const match = std.find((s) => Math.abs(parseFloat(s) - val) < 0.01);
    capPreset.value = match || 'custom';
  }
  const appChk = document.getElementById('inp_has_approach_span');
  const appBox = document.getElementById('approachSpanOptions');
  if (appChk && appBox) appBox.classList.toggle('hidden', !appChk.checked);
}

function syncStationPoleControls(isUserSwitch = false) {
  const stSel = document.getElementById('inp_station_type');
  const poleSel = document.getElementById('inp_pole_type');
  const fndSel = document.getElementById('inp_foundation_type');
  const poleLbl = document.getElementById('lbl_pole_type');
  const grpBtlt = document.getElementById('optgrp_pole_btlt');
  const grpSteel = document.getElementById('optgrp_pole_steel');
  if (!stSel || !poleSel) return;
  const isSteel = stSel.value === 'treo_cot_sat';
  if (poleLbl) poleLbl.textContent = isSteel ? 'Loại trụ sắt hình (m)' : 'Loại cột BTLT';
  if (grpBtlt) grpBtlt.disabled = isSteel;
  if (grpSteel) grpSteel.disabled = !isSteel;

  const curPole = poleSel.value || '';
  if (isSteel && !curPole.startsWith('CS-')) {
    const m = curPole.match(/([\d.]+)/);
    const len = m ? parseFloat(m[1]) : 12;
    poleSel.value = len <= 10.5 ? 'CS-10' : (len <= 12.5 ? 'CS-12' : (len <= 14.5 ? 'CS-14' : 'CS-16'));
  } else if (!isSteel && curPole.startsWith('CS-')) {
    const m = curPole.match(/([\d.]+)/);
    const len = m ? parseFloat(m[1]) : 12;
    poleSel.value = len <= 10.2 ? 'BTLT-10' : (len <= 12.5 ? 'BTLT-12' : (len <= 14.5 ? 'BTLT-14' : 'BTLT-16'));
  }

  if (fndSel) {
    const optMcs = fndSel.querySelector('option[value="MONG-COT-SAT"]');
    if (optMcs) optMcs.disabled = !isSteel;
    const fndAutoChk = document.getElementById('inp_foundation_auto');
    const customLen = parseDec(document.getElementById('inp_pole_custom_length_m')?.value, 0);
    const recKey = recommendFoundationClient(stSel.value, poleSel.value, customLen);
    if (stSel.value === 'bet_kiosk') {
      fndSel.value = 'BE-TRAM-KIOSK';
    } else if (isSteel) {
      fndSel.value = 'MONG-COT-SAT';
    } else if ((fndAutoChk && fndAutoChk.checked) || fndSel.value === 'MONG-COT-SAT' || fndSel.value === 'BE-TRAM-KIOSK' || !fndSel.value) {
      fndSel.value = recKey;
    }
  }

  // Khi người dùng vừa chuyển sang trụ sắt hoặc đổi chiều cao trụ sắt -> đồng bộ cao trình chuẩn TBA-127
  if (isUserSwitch && isSteel) {
    const m = (poleSel.value || 'CS-12').match(/([\d.]+)/);
    const h = m ? parseFloat(m[1]) : 12;
    const fcoEl = document.getElementById('inp_elevation_fco_m');
    const laEl = document.getElementById('inp_elevation_la_m');
    const mbaEl = document.getElementById('inp_elevation_mba_m');
    const cabEl = document.getElementById('inp_elevation_cabinet_m');
    if (fcoEl) fcoEl.value = fmtDecClean(Math.max(7.5, h - 1.0), 2);
    if (laEl) laEl.value = fmtDecClean(Math.max(6.0, h - 2.5), 2);
    if (mbaEl && (!parseDec(mbaEl.value, 0) || parseDec(mbaEl.value, 4) > 5.0)) mbaEl.value = '4';
    if (cabEl && !parseDec(cabEl.value, 0)) cabEl.value = '1.5';
  }
}

function parseNonNegNumberOrNull(raw) {
  if (raw === undefined || raw === null || typeof raw === 'boolean') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : null;
  const s = String(raw).trim();
  if (!s) return null;
  const n = parseDec(s, NaN);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// Tương thích ngược file nháp / localStorage cũ: ánh xạ vctmk_rate_4970 -> vctmk_rate_km (ưu tiên khóa mới; luôn xóa khóa cũ khi lưu/xuất)
function migrateLegacyParams(raw) {
  const out = structuredClone(raw || {});
  const legacyRaw = out.vctmk_rate_4970;
  delete out.vctmk_rate_4970;
  const curVal = parseNonNegNumberOrNull(out.vctmk_rate_km);
  if (curVal !== null) {
    out.vctmk_rate_km = curVal;
  } else {
    const legVal = parseNonNegNumberOrNull(legacyRaw);
    if (legVal !== null) {
      out.vctmk_rate_km = legVal;
    } else {
      delete out.vctmk_rate_km;
    }
  }
  return out;
}

function populateForm(params) {
  const clean = migrateLegacyParams(params);
  currentParams = clean;
  params = clean;
  TEXT_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (el) el.value = params[k] ?? '';
  });
  NUM_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (!el) return;
    const numDefs = { haul_distance_km: 60, vctc_distance_m: 0, vc_road_coeff: 1, vc_underload_coeff: 1 };
    const v = (params[k] !== undefined && params[k] !== null && params[k] !== '') ? params[k] : (numDefs[k] ?? 0);
    el.value = fmtDecClean(v, 3);
  });
  SELECT_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (!el) return;
    const defaults = {
      branch_mccb_w_mm: '0',
      pole_cap_type: 'pipe_d219',
      approach_wire_type: 'M-XLPE-50',
      la_mount: 'crossarm',
      foundation_method: 'CG',
      foundation_type: recommendFoundationClient(params.station_type, params.pole_type, Number(params.pole_custom_length_m || 0)),
    };
    const rawVal = params[k] === 'MTD-5' ? 'MTDB-3A' : params[k];
    el.value = String(rawVal || defaults[k] || '');
  });
  CHECK_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (el) {
      const defChk = ((k === 'approach_tap_crossarm' || k === 'foundation_auto') && params[k] === undefined) ? true : Boolean(params[k]);
      el.checked = defChk;
    }
  });
  const capHInp = document.getElementById('inp_pole_cap_height_m');
  if (capHInp && (!params.pole_cap_height_m || Number(params.pole_cap_height_m) <= 0)) capHInp.value = '1.5';
  const appSpanInp = document.getElementById('inp_approach_span_m');
  if (appSpanInp && (!params.approach_span_m || Number(params.approach_span_m) <= 0)) appSpanInp.value = '25';
  syncStationPoleControls(false);
  syncConditionalSubBoxes();
  renderLoadEditor(params.loads || []);
}

function readFormToParams() {
  const p = migrateLegacyParams(currentParams || {});
  TEXT_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (el) p[k] = el.value;
  });
  NUM_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (!el) return;
    const raw = String(el.value ?? '').trim();
    if (raw === '' && (k === 'haul_distance_km' || k === 'vctc_distance_m')) {
      p[k] = '';
    } else {
      const parsed = parseDec(raw, NaN);
      p[k] = Number.isFinite(parsed) ? roundDec(parsed, 3) : raw;
    }
  });
  SELECT_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (!el) return;
    if (k === 'voltage_hv_kv') p[k] = parseFloat(el.value);
    else if (k === 'mba_kva' || k === 'branch_mccb_w_mm') p[k] = parseInt(el.value, 10) || 0;
    else p[k] = el.value;
  });
  CHECK_FIELDS.forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (el) p[k] = el.checked;
  });

  // Read load rows (preserving hourly schedules & per-item % rated power)
  const rows = [];
  const prevLoads = Array.isArray(p.loads) ? p.loads : [];
  document.querySelectorAll('#loadTableBody .load-card').forEach((card, idx) => {
    const prev = prevLoads[idx] || {};
    const hMainEl = card.querySelector('.l-hours');
    const qRaw = card.querySelector('.l-qty').value.trim();
    const pRaw = card.querySelector('.l-pdm').value.trim();
    const qNum = parseDec(qRaw, NaN);
    const pNum = parseDec(pRaw, NaN);
    rows.push({
      ...prev,
      name: card.querySelector('.l-name').value.trim() || 'Phụ tải',
      unit: card.dataset.unit || prev.unit || 'Máy',
      qty: qRaw === '' ? '' : (Number.isFinite(qNum) ? roundDec(qNum, 2) : qRaw),
      p_dm_kw: pRaw === '' ? '' : (Number.isFinite(pNum) ? roundDec(pNum, 2) : pRaw),
      hours_main: hMainEl ? hMainEl.value.trim() : (card.dataset.hoursMain || prev.hours_main || '7-11, 13-17'),
      hours_trial: card.dataset.hoursTrial !== undefined ? card.dataset.hoursTrial : (prev.hours_trial ?? ''),
      purpose: card.dataset.purpose || prev.purpose || '',
      main_pct: card.dataset.mainPct !== undefined && card.dataset.mainPct !== '' ? roundDec(parseDec(card.dataset.mainPct, 0), 1) : (prev.main_pct ?? ''),
      trial_pct: card.dataset.trialPct !== undefined && card.dataset.trialPct !== '' ? roundDec(parseDec(card.dataset.trialPct, 0), 1) : (prev.trial_pct ?? ''),
    });
  });
  p.loads = rows;
  currentParams = p;
  return p;
}

function renderLoadEditor(loads) {
  const host = document.getElementById('loadTableBody');
  host.innerHTML = '';
  loads.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'load-card';
    card.dataset.unit = item.unit || 'Máy';
    card.dataset.hoursMain = item.hours_main || '7-11, 13-17';
    card.dataset.hoursTrial = item.hours_trial ?? '';
    card.dataset.purpose = item.purpose || '';
    card.dataset.mainPct = item.main_pct !== undefined && item.main_pct !== null ? String(item.main_pct) : '';
    card.dataset.trialPct = item.trial_pct !== undefined && item.trial_pct !== null ? String(item.trial_pct) : '';
    const safeName = (item.name || '').replace(/"/g, '&quot;');
    const safeHours = (item.hours_main || '7-11, 13-17').replace(/"/g, '&quot;');
    card.innerHTML = `
      <div class="load-card-top">
        <input class="l-name" type="text" value="${safeName}" placeholder="Tên thiết bị phụ tải..." title="${safeName}" />
        <button type="button" class="del-btn" title="Xóa phụ tải này" aria-label="Xóa phụ tải">${icon('trash-2', 14)}</button>
      </div>
      <div class="load-card-bot">
        <label class="load-mini"><span>SL</span><input class="l-qty" type="text" inputmode="decimal" value="${fmtDecClean(item.qty ?? 1, 2)}" /></label>
        <label class="load-mini"><span>P (kW)</span><input class="l-pdm" type="text" inputmode="decimal" value="${fmtDecClean(item.p_dm_kw ?? 10, 2)}" /></label>
        <label class="load-mini"><span>Giờ chạy SX chính (VD: 7-11, 13-17)</span><input class="l-hours" type="text" value="${safeHours}" placeholder="VD: 6-8, 12-15" title="Nhập khung giờ chạy: VD 0-6, 7-11, 13-17 hoặc 0-24" /></label>
      </div>
    `;
    card.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', scheduleRecalc));
    card.querySelector('.del-btn').addEventListener('click', () => {
      card.remove();
      scheduleRecalc();
    });
    host.appendChild(card);
  });
}

function scheduleRecalc() {
  validateAllInputs();
  clearTimeout(calcTimer);
  calcTimer = setTimeout(runCalculation, 160);
}

async function runCalculation(skipHistory = false) {
  const valRes = validateAllInputs();
  const topBanner = document.getElementById('topAlertBanner');
  const spinBadge = document.getElementById('calcSpinnerBadge');
  if (!valRes.valid) {
    if (spinBadge) spinBadge.style.display = 'none';
    if (topBanner) {
      topBanner.className = 'top-alert-banner';
      topBanner.innerHTML = `${icon('alert-octagon', 15)}<span>Giá trị nhập sai giới hạn — chưa cập nhật: ${valRes.errors[0]}</span>`;
    }
    return;
  }

  const params = readFormToParams();
  if (!skipHistory) commitHistorySnapshot(params);
  if (spinBadge) spinBadge.style.display = 'inline-flex';
  try {
    const result = await apiCalculate(params);
    saveDraftToLocal(params, false);
    applyResult(result);
  } catch (err) {
    console.error(err);
    showToast('Lỗi tính toán: ' + err.message);
  } finally {
    if (spinBadge) spinBadge.style.display = 'none';
  }
}

function applyResult(result) {
  currentResult = result;

  // If auto_select_mba snapped kVA, sync dropdown
  const kvaSel = document.getElementById('inp_mba_kva');
  if (kvaSel && result.electrical.mba_kva) {
    kvaSel.value = String(result.electrical.mba_kva);
  }

  // Update 3D Scene
  if (scene3d) scene3d.updateSubstation(result);

  // Update HUD
  const inp = result.inputs;
  const elec = result.electrical;
  const ls = result.load_summary;
  const st = result.structural;
  const bg = result.budget;

  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  document.getElementById('hudTitle').textContent =
    `${inp.substation_name} — ${elec.mba_kva}kVA (${vLabel})`;
  const capInfoTxt = st.pole_cap?.enabled ? ` + Chụp +${st.pole_cap.height_m}m` : '';
  const appInfoTxt = st.approach_span?.enabled ? ` • Nhánh rẽ ${st.approach_span.span_m}m` : '';
  document.getElementById('hudSub').textContent =
    `XT ${inp.feeder_name} • Cột ${inp.pole_number} (${st.pole_spec?.code || inp.pole_type}${capInfoTxt})${appInfoTxt} • Mang tải ${fmtNum(ls.load_pct, 1)}% • R_tđ = ${fmtNum(st.grounding.r_total_ohm, 2)} Ω`;

  // Right Telemetry Cards
  const pFormula = ls.p_max_formula_kw ?? ls.p_max_kw;
  const p24Main = ls.p_max_profile_main_kw ?? pFormula;
  const p24Trial = ls.p_max_profile_trial_kw ?? 0;
  const usingProfilePmax = ls.pmax_source === 'profile';

  document.getElementById('kpiPld').textContent = `${fmtNum(ls.sum_pld_kw)} kW`;
  const kpiPmaxEl = document.getElementById('kpiPmax');
  kpiPmaxEl.textContent = `${fmtNum(pFormula)} kW`;
  kpiPmaxEl.title = `Pmax tính chọn MBA = ΣPlđ (${ls.sum_pld_kw} kW) × Ksd (${ls.ksd}) × Kđt (${ls.kdt}) = ${pFormula} kW`;

  const kpi24El = document.getElementById('kpiPmax24h');
  if (kpi24El) {
    kpi24El.textContent = `${fmtNum(p24Main)} / ${fmtNum(p24Trial)} kW`;
    kpi24El.title = `Đỉnh phụ tải đồng thời 24h: SX Chính = ${p24Main} kW | SX Thử = ${p24Trial} kW`;
  }

  // Highlight active MBA sizing Pmax row & warn when >10% divergence
  const rowF = document.getElementById('rowPmaxFormula');
  const rowP = document.getElementById('rowPmaxProfile');
  const bF = document.getElementById('badgePmaxFormula');
  const bP = document.getElementById('badgePmaxProfile');
  rowF?.classList.toggle('kpi-row-active', !usingProfilePmax);
  rowP?.classList.toggle('kpi-row-active', usingProfilePmax);
  if (bF) bF.style.display = usingProfilePmax ? 'none' : 'inline';
  if (bP) bP.style.display = usingProfilePmax ? 'inline' : 'none';
  const lblP = document.getElementById('lblPmaxProfileTitle');
  if (lblP) lblP.textContent = usingProfilePmax ? 'Đỉnh 24h (chọn MBA)' : 'Đỉnh 24h (tham chiếu)';

  const diffEl = document.getElementById('pmaxDiffWarn');
  if (diffEl) {
    const pctDiff = pFormula > 0 ? ((p24Main - pFormula) / pFormula) * 100 : 0;
    if (Math.abs(pctDiff) > 10) {
      diffEl.style.display = 'flex';
      diffEl.innerHTML = `${icon('alert-triangle', 14)}<span>Chênh ${pctDiff > 0 ? '+' : ''}${fmtNum(pctDiff, 1)}% giữa Pmax tính (${fmtNum(pFormula)} kW) và Đỉnh 24h (${fmtNum(p24Main)} kW) — rà lại Ksd/Kđt.</span>`;
    } else {
      diffEl.style.display = 'none';
    }
  }

  document.getElementById('kpiStt').textContent = `${fmtNum(ls.s_tt_kva)} kVA`;
  document.getElementById('kpiMba').textContent = `${elec.mba_kva} kVA (ĐX: ${ls.recommended_kva})`;
  document.getElementById('kpiLoadPct').textContent = `${fmtNum(ls.load_pct, 1)}%`;

  const meter = document.getElementById('loadMeter');
  meter.style.width = `${Math.min(100, ls.load_pct)}%`;
  meter.style.background = ls.load_pct > 90 ? '#ef4444' : (ls.load_pct > 75 ? '#f59e0b' : '#10b981');

  // Top pinned critical alert banner at the very top of Right Panel
  const topBanner = document.getElementById('topAlertBanner');
  if (topBanner) {
    const crit = (result.warnings || []).find((w) => w.level === 'error');
    const warn = (result.warnings || []).find((w) => w.level === 'warn');
    if (crit) {
      topBanner.className = 'top-alert-banner';
      topBanner.innerHTML = `${icon('alert-octagon', 15)}<span>${crit.msg}</span>`;
    } else if (warn) {
      topBanner.className = 'top-alert-banner warn';
      topBanner.innerHTML = `${icon('alert-triangle', 15)}<span>${warn.msg}</span>`;
    } else {
      topBanner.className = 'top-alert-banner hidden';
      topBanner.textContent = '';
    }
  }

  // Hide 3D initial skeleton loader once rendered
  requestAnimationFrame(() => {
    document.getElementById('viewportLoader')?.classList.add('hidden');
  });

  document.getElementById('kpiI1').textContent = `${fmtNum(elec.i1_dm_a, 1)} A`;
  document.getElementById('kpiI2').textContent = `${fmtNum(elec.i2_dm_a, 1)} A`;
  const kpiImaxEl = document.getElementById('kpiImax');
  kpiImaxEl.textContent = `${fmtNum(elec.i2_max_overload_a, 1)} A`;
  kpiImaxEl.title = `Imax = I2đm (${elec.i2_dm_a}A) × k_qt (${elec.overload_factor ?? 1.4}) tại ${elec.voltage_lv_kv}kV (kiểm tra cáp ${elec.lv_cable_spec}, Icp=${elec.lv_cable_amp_total_a}A)`;
  document.getElementById('kpiIsc').textContent = `${fmtNum(elec.i_sc_lv_ka, 2)} kA`;
  document.getElementById('kpiFco').textContent = `${elec.fco_code.split(' ')[0]} / ${elec.fuse_code}`;
  const kpiMccbEl = document.getElementById('kpiMccb');
  kpiMccbEl.textContent = `AT-${elec.mccb_a}A / ${elec.ti_ratio}`;
  if (elec.mccb_imax_note) kpiMccbEl.title = elec.mccb_imax_note;
  const kpiLvCableEl = document.getElementById('kpiLvCable');
  kpiLvCableEl.textContent = String(elec.lv_cable_spec || '').replace(/-/g, '\u2011');
  kpiLvCableEl.title = elec.lv_cable_spec;
  document.getElementById('kpiLoss').textContent = `${elec.po_w}W / ${elec.pk_w}W`;
  document.getElementById('kpiEff').textContent = `${fmtNum(elec.efficiency_pct, 2)}% / ${fmtNum(elec.oil_temp_c, 1)}°C`;

  const gndEl = document.getElementById('kpiGnd');
  gndEl.textContent = `${fmtNum(st.grounding.r_total_ohm, 2)} Ω (${st.grounding.passed ? 'ĐẠT' : 'LỖI'})`;
  gndEl.style.color = st.grounding.passed ? '#047857' : '#dc2626';

  const kpiSteelEl = document.getElementById('kpiSteel');
  kpiSteelEl.textContent = `${fmtNum(st.total_steel_galv_kg, 1)} kg`;
  kpiSteelEl.title = `Thép xà/giá đỡ: ${fmtNum(st.crossarm_steel_kg ?? st.total_steel_galv_kg, 2)} kg + Tiếp địa mạ kẽm: ${fmtNum(st.grounding_steel_kg ?? 0, 2)} kg (chưa gồm ${fmtNum(st.rebar_fnd_kg ?? 0, 2)} kg cốt thép móng CB300)`;
  const fndSp = st.foundation_spec || {};
  const fndRec = st.foundation_recommended || {};
  document.getElementById('kpiConc').textContent = `${fmtNum(st.total_concrete_m3, 3)} m³ (${fndSp.display_code || fndSp.code || ''})`;
  const kpiWindEl = document.getElementById('kpiWind');
  kpiWindEl.textContent = `${fmtNum(st.f_wind_mba_dan, 1)}\u00A0daN (${fmtNum(st.moment_mba_danm, 1)}\u00A0daN·m)`;
  kpiWindEl.title = `F_gió = Cx(${st.wind_drag_coeff ?? 1.2}) × W₀(${st.wind_pressure_dan} daN/m²) × S_thùng(${st.mba_wind_area_m2 ?? '-'} m²)`;
  animateCounter(document.getElementById('kpiBudget'), bg.active.total_after_tax, ' đ');
  animateCounter(document.getElementById('kpiSave'), bg.stock_savings, ' đ');

  // Sync Section 4 Foundation live summary & auto-selected dropdown
  const fndSelSync = document.getElementById('inp_foundation_type');
  if (fndSelSync && st.foundation_auto && fndSp.key && fndSelSync.value !== fndSp.key) {
    fndSelSync.value = fndSp.key;
  }
  const btnRecFnd = document.getElementById('btnUseRecFoundation');
  if (btnRecFnd) {
    const isDiff = Boolean(fndRec.key && fndSp.key && fndRec.key !== fndSp.key && st.station_type !== 'bet_kiosk');
    btnRecFnd.classList.toggle('hidden', !isDiff);
    if (isDiff) btnRecFnd.textContent = `Theo đề xuất (${fndRec.code})`;
  }
  const fndBox = document.getElementById('fndSummaryBox');
  if (fndBox && fndSp.code) {
    const dztaId = fndSp.sample_sheet_id || result.sample_drawings?.foundation_sheet_id;
    fndBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:3px;">
        <span class="fnd-badge">${fndSp.display_code || fndSp.code} (${st.foundation_qty || 0} móng)</span>
        <span style="font-size:10.3px;color:#475569;">Đề xuất: <strong>${fndRec.code || fndSp.code}</strong></span>
        ${dztaId ? `<span class="fnd-badge" style="background:#dcfce7;color:#047857;">Mẫu ${dztaId}</span>` : ''}
      </div>
      <div>KT: <strong>${fmtNum((fndSp.length_mm || 0) / 1000, 2)}×${fmtNum((fndSp.width_mm || 0) / 1000, 2)}×${fmtNum((fndSp.depth_mm || 0) / 1000, 2)} m</strong> · Đào: <strong>${fmtNum(fndSp.excavation_m3 || 0, 3)} m³</strong></div>
      <div>Lót M100: <strong>${fmtNum(fndSp.bt_lot_m3 || 0, 3)}</strong> · Móng M150: <strong>${fmtNum(fndSp.bt_mong_m3 || 0, 3)}</strong> · Chèn M200: <strong>${fmtNum(fndSp.bt_chen_m3 || 0, 3)} m³</strong></div>
      <div>Cốt thép: <strong>${fmtNum(fndSp.rebar_kg || 0, 2)} kg</strong> · Ván khuôn: <strong>${fmtNum(fndSp.formwork_m2 || 0, 2)} m²</strong></div>
      ${fndSp.missing_ddat_note ? `<div style="color:#b45309;margin-top:2px;">⚠ ${fndSp.missing_ddat_note}</div>` : ''}
      <div style="color:#64748b;font-size:9.8px;margin-top:2px;">Lưu ý: MTĐH-1, TN-1,8-10, móng néo MN12-4/15-5/18-6 chưa có bảng KT/KL trong bản chắt lọc (không tự bịa số).</div>
    `;
  }
  const vcMini = document.getElementById('vcMiniHint');
  const tcfgMini = bg.transport_cfg || {};
  if (vcMini && tcfgMini.codes_active) {
    const pc = tcfgMini.codes_active.pole || {};
    const vcb = tcfgMini.codes_active.vctc || {};
    vcMini.innerHTML = `
      <div>Cự ly <strong>${fmtNum(tcfgMini.haul_distance_km ?? 60, 1)} km</strong> → Mã: <strong>${pc.haul_code || 'AM.33016'}</strong> (${pc.load_code || 'D1.3061/62'}) · VCTC: <strong>${vcb.bracket || '0 m'}</strong></div>
      <div>Tổng cước VC: <strong style="color:#7e22ce;">${fmtVnd(bg.install_summary?.total_vc || 0)}</strong> (XD ${fmtVnd(bg.install_summary?.total_vc_xd || 0)} · TB ${fmtVnd(bg.install_summary?.total_vc_tb || 0)}${(bg.install_summary?.total_vc_hotline || 0) > 0 ? ` · HL ${fmtVnd(bg.install_summary.total_vc_hotline)}` : ''})</div>
    `;
  }

  // DRC Alerts
  const drc = document.getElementById('drcContainer');
  drc.innerHTML = result.warnings.map((w) => `
    <div class="alert-item alert-${w.level}">${w.msg}</div>
  `).join('');

  // Render 2D, 24h Load Profile, BOM, Budget, Spec views
  render2DSheet();
  renderLoadProfileView(result);
  renderBOMView(result);
  renderBudgetView(result);
  renderSpecView(result);

  // Mục 3: Ghi nhận nhật ký thay đổi phiên (chỉ ghi khi thực sự có thay đổi sau khi đã khởi tạo baseline)
  if (!window._scadChangeLogSeeded) {
    seedChangeLogBaseline(currentParams, result);
    window._scadChangeLogSeeded = true;
  } else {
    const extraCause = window._pendingWageImportCause || '';
    window._pendingWageImportCause = '';
    recordChangeIfAny(currentParams, result, extraCause ? { explicitWageImportCause: extraCause } : {});
  }
  syncQualityBadges(result);
}

let _cachedLegalDocs = null;
function syncQualityBadges(result) {
  const entries = getChangeLogEntries();
  const mBadge = document.getElementById('changeLogMenuBadge');
  if (mBadge) mBadge.textContent = String(entries.length);
  const bCount = document.getElementById('budgetChangeLogCount');
  if (bCount) bCount.textContent = String(entries.length);

  const ls = result?.legal_status || {};
  const alCnt = Array.isArray(ls.alerts) ? ls.alerts.length : 0;
  const lgBadge = document.getElementById('legalMenuBadge');
  if (lgBadge) {
    lgBadge.textContent = alCnt > 0 ? `${alCnt} CB` : `${(ls.documents || []).length || 28}`;
    lgBadge.style.background = alCnt > 0 ? '#fef3c7' : '';
    lgBadge.style.color = alCnt > 0 ? '#92400e' : '';
  }
}

function jumpToField({ tab, selector, scope } = {}) {
  const targetTab = tab || (scope === 'sidebar' ? '' : 'viewBudget');
  if (targetTab) {
    const tabBtn = document.querySelector(`.nav-tab[data-tab="${targetTab}"]`);
    tabBtn?.click();
  }
  if (scope === 'sidebar') {
    const leftPanel = document.querySelector('.panel-left');
    if (leftPanel?.classList.contains('collapsed')) {
      document.getElementById('btnToggleLeft')?.click();
    }
  }
  setTimeout(() => {
    let target = selector ? document.querySelector(selector) : null;
    if (!target && selector === '#selWageWard') {
      target = document.getElementById('inpWageWardCustom');
    }
    if (!target) {
      showToast('Đã chuyển tới mục cần sửa.');
      return;
    }
    // Mở tất cả thẻ <details> bao quanh ô mục tiêu
    let parent = target.parentElement;
    while (parent) {
      if (parent.tagName === 'DETAILS' && !parent.open) parent.open = true;
      parent = parent.parentElement;
    }
    try {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (_) {
      target.scrollIntoView();
    }
    try { target.focus?.({ preventScroll: true }); } catch (_) {}
    const prevOutline = target.style.outline;
    const prevShadow = target.style.boxShadow;
    target.style.outline = '2.5px solid #dc2626';
    target.style.boxShadow = '0 0 0 5px rgba(239,68,68,0.28)';
    setTimeout(() => {
      target.style.outline = prevOutline;
      target.style.boxShadow = prevShadow;
    }, 2800);
  }, 120);
}

async function openChangeLogPanel() {
  showChangeLogModal(getChangeLogEntries(), {
    onClear: () => {
      showConfirmDialog({
        title: 'Xóa nhật ký thay đổi phiên',
        message: 'Bạn có chắc muốn xóa toàn bộ lịch sử thay đổi dự toán trong phiên này? Thao tác này không làm mất dữ liệu công trình.',
        okText: 'Xóa nhật ký',
        onOk: () => {
          clearChangeLog();
          syncQualityBadges(currentResult);
          showToast('Đã xóa nhật ký thay đổi phiên.');
          openChangeLogPanel();
        },
      });
    },
  });
}

async function openLegalPanel() {
  let docs = _cachedLegalDocs;
  if (!docs) {
    try {
      const reg = await apiGetLegalRegistry();
      docs = reg?.documents || [];
      _cachedLegalDocs = docs;
    } catch (_) {
      docs = currentResult?.legal_status?.documents || [];
    }
  }
  let dm38 = null;
  try {
    dm38 = await apiGetDm38Reference();
  } catch (_) {
    dm38 = null;
  }
  showLegalModal(currentResult?.legal_status || {}, docs, { onJump: jumpToField, dm38 });
}

async function ensurePreflightOk(exportKind = 'excel', { proceedOnWarn = true } = {}) {
  const params = readFormToParams();
  let report;
  try {
    report = await apiValidateExport(params, exportKind);
  } catch (err) {
    console.error(err);
    showToast('Không thể kiểm tra dữ liệu trước xuất: ' + (err.message || err));
    return { ok: false, params, report: null };
  }
  if (!report?.ok) {
    showPreflightModal(report, { onJump: jumpToField });
    return { ok: false, params, report };
  }
  if (Array.isArray(report.warnings) && report.warnings.length > 0 && proceedOnWarn) {
    showToast(`Lưu ý: có ${report.warnings.length} cảnh báo không chặn (xem mục Căn cứ pháp lý).`);
  }
  return { ok: true, params, report };
}

function renderLoadProfileView(result) {
  const el = document.getElementById('loadProfileContainer');
  if (!el) return;
  renderLoadProfileTab(el, result, {
    onUpdateCfg(patch, opts = {}) {
      const p = readFormToParams();
      p.load_profile_cfg = { ...(p.load_profile_cfg || {}), ...patch };
      if (opts.resetPerItemMainPct && Array.isArray(p.loads)) {
        p.loads = p.loads.map((it) => ({ ...it, main_pct: '' }));
        renderLoadEditor(p.loads);
      }
      if (opts.resetPerItemTrialPct && Array.isArray(p.loads)) {
        p.loads = p.loads.map((it) => ({ ...it, trial_pct: '' }));
        renderLoadEditor(p.loads);
      }
      currentParams = p;
      runCalculation();
    },
    onUpdateLoadRow(rowIdx, patch) {
      const p = readFormToParams();
      if (!p.loads || !p.loads[rowIdx]) return;
      p.loads[rowIdx] = { ...p.loads[rowIdx], ...patch };
      currentParams = p;
      renderLoadEditor(p.loads);
      runCalculation();
    },
    onApplyShiftPreset(preset) {
      const p = readFormToParams();
      const out = preset.apply(p.loads || [], p.load_profile_cfg || {});
      p.loads = out.loads;
      p.load_profile_cfg = out.cfg;
      currentParams = p;
      renderLoadEditor(p.loads);
      runCalculation();
      showToast('Đã áp mẫu phân bố giờ: ' + preset.label);
    },
    async onExportWord(svgMain, svgTrial, filename) {
      const chk = await ensurePreflightOk('word_load_profile');
      if (!chk.ok) return;
      showToast('Đang xuất Word Mẫu M-04, Bảng kê thiết bị & Biểu đồ phụ tải 24h...');
      try {
        const blob = await apiExportLoadProfileDocx(chk.params, svgMain, svgTrial, showToast);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Đã tải xuống: ' + filename);
      } catch (err) {
        console.error(err);
        showToast('Lỗi xuất file Word Biểu đồ phụ tải: ' + (err.message || err));
      }
    },
    async onExportPdf(svgs, filename, title) {
      const chk = await ensurePreflightOk('pdf_load_profile');
      if (!chk.ok) return;
      showToast('Đang xuất PDF Đồ thị phụ tải (A4 ngang)...');
      try {
        const blob = await apiExportPdfDrawings(svgs, filename, title, showToast, 'a4', null, chk.params);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Đã tải xuống: ' + filename);
      } catch (err) {
        console.error(err);
        showToast('Lỗi xuất PDF đồ thị: ' + (err.message || err));
      }
    },
    onToast: showToast,
  });
}

function applyCadZoomUI() {
  const inner = document.getElementById('cadSvgInner') || document.getElementById('cadSvgWrap');
  const svg = inner?.querySelector('svg');
  const wrap = document.getElementById('cadSvgWrap');
  const btnFit = document.getElementById('btnCadZoomFit');
  const btnReset = document.getElementById('btnCadZoomReset');
  if (!svg || !wrap) return;
  const vb = (svg.getAttribute('viewBox') || '0 0 1320 840').trim().split(/[\s,]+/).map(Number);
  const natW = vb[2] > 0 ? vb[2] : 1320;
  const natH = vb[3] > 0 ? vb[3] : 840;
  if (cadZoomMode === 'fit') {
    const availW = Math.max(320, wrap.clientWidth - 28);
    const availH = Math.max(240, wrap.clientHeight - 28);
    // Fit entire A3 sheet cleanly inside viewport — never shrink below legible threshold needlessly
    const fitScale = Math.min(availW / natW, availH / natH);
    cadZoom = Math.max(0.45, Math.min(1.35, +fitScale.toFixed(2)));
  }
  svg.style.width = `${Math.round(natW * cadZoom)}px`;
  svg.style.maxWidth = 'none';
  svg.style.height = 'auto';
  svg.style.transform = '';
  if (btnReset) {
    btnReset.textContent = `${Math.round(cadZoom * 100)}%`;
    btnReset.classList.toggle('btn-primary', cadZoomMode === 'manual' && Math.abs(cadZoom - 1.0) < 0.01);
  }
  if (btnFit) btnFit.classList.toggle('btn-primary', cadZoomMode === 'fit');
}

let _lastSheetSig = '';

function getActiveSheetList() {
  return currentResult ? getDrawingSheetList(currentResult) : [];
}

function rebuildCadSheetStrip() {
  const strip = document.getElementById('cadSheetStrip');
  const warnBanner = document.getElementById('cadSampleWarnBanner');
  if (!strip || !currentResult) return;

  const sheets = getActiveSheetList();
  const sig = sheets.map((s) => `${s.key}:${s.no}`).join('|');
  if (sig !== _lastSheetSig) {
    _lastSheetSig = sig;
    let html = '';
    let prevGroup = null;
    sheets.forEach((s) => {
      if (prevGroup && prevGroup !== s.group) {
        html += '<span class="cad-sheet-sep" aria-hidden="true"></span>';
      }
      prevGroup = s.group;
      const kindCls = s.kind === 'sample'
        ? 'cad-sheet-btn-sample'
        : (s.kind === 'warning' ? 'cad-sheet-btn-warn' : 'cad-sheet-btn-supp');
      const tip = s.kind === 'sample'
        ? `${s.no} — ${s.title}${s.symbol ? ` (${s.symbol})` : ''} [Bản vẽ mẫu 2026, tr. ${s.pdf_page}]`
        : `${s.no} — ${s.title}`;
      html += `<button type="button" class="btn btn-sm ${kindCls}" data-sheet="${escHtml(s.key)}" title="${escHtml(tip)}">${escHtml(s.short)}</button>`;
    });
    strip.innerHTML = html;
  }

  // Update sample warnings banner (e.g. >400kVA cabinet or gian_2cot/bet_kiosk)
  if (warnBanner) {
    const warns = currentResult.sample_drawings?.warnings || [];
    if (warns.length > 0) {
      warnBanner.hidden = false;
      warnBanner.innerHTML = warns.map((w) => `<div class="cad-warn-line">⚠ ${escHtml(w.msg)}</div>`).join('');
    } else {
      warnBanner.hidden = true;
      warnBanner.innerHTML = '';
    }
  }
}

function updateCadSheetStripActive() {
  const sheets = getActiveSheetList();
  const btns = [...document.querySelectorAll('#cadSheetStrip [data-sheet]')];
  btns.forEach((b) => b.classList.toggle('btn-primary', b.dataset.sheet === activeSheet2D));
  const activeBtn = btns.find((b) => b.dataset.sheet === activeSheet2D);
  activeBtn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  const counter = document.getElementById('cadSheetCounter');
  const idx = Math.max(0, sheets.findIndex((s) => s.key === activeSheet2D));
  const cur = sheets[idx];
  if (counter) {
    counter.textContent = cur ? `Tờ ${idx + 1}/${sheets.length} (${cur.no})` : `Tờ 0/${sheets.length}`;
  }
}

let _cadRenderSeq = 0;

const TITLEBLOCK_INPUT_FIELDS = [
  'investor',
  'consultant',
  'sign_director',
  'sign_project_lead',
  'sign_design_lead',
  'sign_designer',
  'design_year',
];

function getLiveTitleBlockInputs() {
  const base = currentResult?.inputs || currentParams || {};
  const out = {};
  for (const field of TITLEBLOCK_INPUT_FIELDS) {
    const el = document.getElementById(`inp_${field}`);
    out[field] = el ? String(el.value ?? '') : String(base[field] ?? '');
  }
  return out;
}

function syncLiveTitleBlockToState(saveDraft = false) {
  const liveTb = getLiveTitleBlockInputs();
  if (currentParams && typeof currentParams === 'object') {
    Object.assign(currentParams, liveTb);
  }
  if (currentResult && currentResult.inputs && typeof currentResult.inputs === 'object') {
    Object.assign(currentResult.inputs, liveTb);
  }
  if (saveDraft) {
    saveDraftToLocal(readFormToParams(), false);
  }
  return liveTb;
}

function refreshActive2DTitleBlock() {
  const liveTb = syncLiveTitleBlockToState(true);
  const host = document.getElementById('cadSvgInner') || document.getElementById('cadSvgWrap');
  if (!host) return;
  if (String(activeSheet2D || '').startsWith('sample:')) {
    const sheetId = activeSheet2D.slice('sample:'.length);
    const svgEl = host.querySelector('svg');
    if (svgEl) {
      applyTitleBlockOverlay(svgEl, sheetId, liveTb);
    }
    return;
  }
  const view2dEl = document.getElementById('view2d');
  if (currentResult && view2dEl && view2dEl.classList.contains('active')) {
    host.innerHTML = renderDrawingSheetByKey(activeSheet2D, currentResult, cadPaperTheme);
    requestAnimationFrame(applyCadZoomUI);
  }
}

function render2DSheet() {
  if (!currentResult) return;
  rebuildCadSheetStrip();
  const sheets = getActiveSheetList();
  if (sheets.length > 0 && !sheets.some((s) => s.key === activeSheet2D)) {
    const firstSample = sheets.find((s) => s.kind === 'sample');
    activeSheet2D = firstSample ? firstSample.key : sheets[0].key;
  }
  updateCadSheetStripActive();

  const host = document.getElementById('cadSvgInner') || document.getElementById('cadSvgWrap');
  if (!host) return;

  // Authentic 2026 sample sheets: lazy-load exact extracted PDF vector SVG on demand + dynamic title-block overlay
  if (String(activeSheet2D || '').startsWith('sample:')) {
    const view2dEl = document.getElementById('view2d');
    const is2dVisible = Boolean(view2dEl && view2dEl.classList.contains('active'));
    const sheetId = activeSheet2D.slice('sample:'.length);
    const curIdx = sheets.findIndex((s) => s.key === activeSheet2D);
    const adjSampleIds = [sheets[curIdx + 1], sheets[curIdx - 1]]
      .filter((s) => s && s.kind === 'sample' && s.no)
      .map((s) => s.no);

    // True lazy-loading: do not fetch SVG bytes while user is still on 3D/other tabs
    if (!is2dVisible && !getCachedSampleSvg(sheetId)) {
      return;
    }

    const mountExactSample = (svgMarkup) => {
      host.innerHTML = svgMarkup;
      const svgEl = host.querySelector('svg');
      if (svgEl) {
        applyTitleBlockOverlay(svgEl, sheetId, getLiveTitleBlockInputs());
      }
      requestAnimationFrame(applyCadZoomUI);
      prefetchSampleSheets(adjSampleIds);
    };

    const cached = getCachedSampleSvg(sheetId);
    if (cached) {
      mountExactSample(cached);
      return;
    }

    const seq = ++_cadRenderSeq;
    host.innerHTML = `
      <div class="cad-svg-loading" role="status" aria-live="polite">
        <img src="/assets/brand/evncpc-star.png" alt="" class="evn-mini-star" width="24" height="24" />
        <span>Đang tải bản vẽ vector mẫu <strong>${escHtml(sheetId)}</strong>...</span>
      </div>`;

    fetchSampleSvg(sheetId)
      .then((svgMarkup) => {
        if (seq !== _cadRenderSeq) return;
        mountExactSample(svgMarkup);
      })
      .catch((err) => {
        if (seq !== _cadRenderSeq) return;
        console.warn(`[SampleSVG] Fallback parametric renderer for ${sheetId}:`, err);
        host.innerHTML = renderDrawingSheetByKey(activeSheet2D, currentResult, cadPaperTheme);
        requestAnimationFrame(applyCadZoomUI);
      });
    return;
  }

  _cadRenderSeq += 1;
  syncLiveTitleBlockToState(false);
  host.innerHTML = renderDrawingSheetByKey(activeSheet2D, currentResult, cadPaperTheme);
  requestAnimationFrame(applyCadZoomUI);
}

async function exportDrawingsDxf() {
  if (!currentResult) return;
  const chk = await ensurePreflightOk('dxf');
  if (!chk.ok) return;
  syncLiveTitleBlockToState(false);
  const liveParams = chk.params;
  if (currentResult.inputs && typeof currentResult.inputs === 'object') {
    Object.assign(currentResult.inputs, liveParams);
  }
  const sheets = getActiveSheetList();
  const isBw = Boolean(document.getElementById('chkPdfBw')?.checked);
  const btnExp = document.getElementById('btnExportMenu');
  btnExp?.classList.add('is-loading');
  EvnLoader.show('Đang xuất bản vẽ AutoCAD (.dxf)', `Đóng gói ${sheets.length} tờ A3 tỉ lệ 1:1 mm (sinh tham số)...`, 35);
  showToast(`Đang xuất trọn bộ ${sheets.length} bản vẽ AutoCAD (.dxf) tỉ lệ 1:1 mm (sinh tham số)...`);
  const svgs = renderAllActiveSvgs(currentResult, isBw ? 'bw' : 'paper');
  EvnLoader.update('Đang xuất bản vẽ AutoCAD (.dxf)', 'Đang chuyển đổi vector sang định dạng DXF R2010...', 72);
  const kva = currentResult.electrical?.mba_kva || 400;
  const stCode = currentResult.inputs?.station_type || 'TBA';
  const fname = `BoBanVe_${stCode}_${kva}kVA_${sheets.length}To_A3.dxf`;
  try {
    const blob = await apiExportDxfDrawings(svgs, liveParams, fname, showToast);
    EvnLoader.update('Hoàn tất xuất DXF', fname, 100);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất bản vẽ CAD AutoCAD (.dxf) ${sheets.length} tờ A3 (sinh tham số 1:1 mm): ${fname}`);
    emitCelebrationBurst('#btnExportMenu');
  } catch (err) {
    console.error(err);
    showToast('Lỗi xuất file DXF: ' + (err.message || err));
  } finally {
    btnExp?.classList.remove('is-loading');
    EvnLoader.hide();
  }
}

async function exportDrawingsPdf() {
  if (!currentResult) return;
  const chk = await ensurePreflightOk('pdf');
  if (!chk.ok) return;
  const liveParams = chk.params;
  const liveTb = syncLiveTitleBlockToState(false);
  const sheets = getActiveSheetList();
  const isBw = document.getElementById('chkPdfBw')?.checked ?? true;
  const modeLabel = isBw ? 'Vector Mẫu 2026' : 'Màu vector';
  const btnExp = document.getElementById('btnExportMenu');
  btnExp?.classList.add('is-loading');
  EvnLoader.show('Đang xuất bộ bản vẽ A3 Vector (.pdf)', `Kết xuất ${sheets.length} tờ (${modeLabel})...`, 30);
  showToast(`Đang kết xuất trọn bộ ${sheets.length} bản vẽ A3 (${modeLabel}) PDF...`);
  // Send lightweight sample_id refs + live titleblock_inputs (keeps payload <180KB on Vercel!)
  const svgs = sheets.map((s) => {
    if (s.kind === 'sample' && s.no) {
      return { sample_id: s.no, sheet_title: s.title || '' };
    }
    return renderDrawingSheetByKey(s.key, currentResult, isBw ? 'bw' : 'paper');
  });
  EvnLoader.update('Đang xuất bộ bản vẽ A3 Vector (.pdf)', 'Đang biên dịch PDF vector A3 chuẩn in ấn EVNCPC...', 70);
  const kva = currentResult.electrical?.mba_kva || 400;
  const stCode = currentResult.inputs?.station_type || 'TBA';
  const fname = `BoBanVe_${stCode}_${kva}kVA_${sheets.length}To_A3${isBw ? '_DT' : ''}.pdf`;
  try {
    const blob = await apiExportPdfDrawings(
      svgs,
      fname,
      `Ho so Ban ve Thiet ke TBA ${kva}kVA (${sheets.length} to A3 theo mau 2026) - ${currentResult.inputs?.substation_name || ''}`,
      showToast,
      'a3',
      liveTb,
      liveParams
    );
    EvnLoader.update('Hoàn tất xuất PDF A3', fname, 100);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất trọn bộ ${sheets.length} tờ bản vẽ A3 (${modeLabel}): ${fname}`);
    emitCelebrationBurst('#btnExportMenu');
  } catch (err) {
    console.error(err);
    if (err.preflightReport) {
      showPreflightModal(err.preflightReport, { onJump: jumpToField });
    } else {
      showToast('Lỗi xuất file PDF bản vẽ: ' + (err.message || err));
    }
  } finally {
    btnExp?.classList.remove('is-loading');
    EvnLoader.hide();
  }
}

function setItemOverride(itemId, patch) {
  if (!currentParams.item_overrides) currentParams.item_overrides = {};
  currentParams.item_overrides[itemId] = {
    ...(currentParams.item_overrides[itemId] || {}),
    ...patch,
  };
  runCalculation();
}

function renderBOMView(result) {
  const bom = result.bom;
  const el = document.getElementById('bomContainer');
  const sumElec = bom.electrical.reduce((a, b) => a + b.total, 0);
  const sumElecNew = bom.electrical.reduce((a, b) => a + b.total_new, 0);
  const sumCivil = bom.civil.reduce((a, b) => a + b.total, 0);
  const sumCivilNew = bom.civil.reduce((a, b) => a + (b.total_new ?? b.total), 0);
  const stockCount = [...bom.electrical, ...bom.civil].filter((x) => x.is_stock).length;
  const totalCount = bom.electrical.length + bom.civil.length;

  const sb = bom.steel_breakdown || {};
  const rec = result.budget?.reconciliation || {};
  const steelCross = sb.crossarm_kg ?? result.structural?.crossarm_steel_kg ?? bom.total_steel_kg;
  const steelGnd = sb.grounding_kg ?? result.structural?.grounding_steel_kg ?? 0;
  const steelRebar = sb.rebar_fnd_kg ?? result.structural?.rebar_fnd_kg ?? 0;

  const renderRows = (items, isCivil = false) => items.map((x) => `
    <tr>
      <td class="num" style="color:var(--text-dim);width:32px">${x.stt}</td>
      <td>
        <div class="bom-item-head">
          <strong>${x.name}</strong>
          ${!isCivil ? `<span class="badge ${x.category === 'TB' ? 'badge-new' : 'badge-stock'}" title="${x.category === 'TB' ? 'Hạch toán vào Chi phí Thiết bị (Sheet TB)' : 'Vật liệu điện lắp đặt — hạch toán vào Chi phí Xây dựng (Sheet XD)'}">${x.category === 'TB' ? 'TB' : 'VL→XD'}</span>` : ''}
        </div>
        ${x.note ? `<span class="bom-item-note">${x.note}</span>` : ''}
      </td>
      <td class="bom-code-cell" style="color:${isCivil ? '#b45309' : '#1d4ed8'}">${x.code}</td>
      <td style="white-space:nowrap;color:var(--text-secondary)">${x.unit}</td>
      <td class="num">
        <input type="text" inputmode="decimal" class="bom-num-inp bom-qty-inp" data-id="${x.id}" value="${fmtDecClean(x.qty, 3)}" style="width:56px" title="Chỉnh sửa khối lượng" />
      </td>
      <td class="num">
        <input type="text" inputmode="numeric" class="bom-num-inp bom-price-inp" data-id="${x.id}" value="${fmtVndRaw(x.catalog_price ?? x.unit_price)}" style="width:96px" title="Đơn giá mua mới (VNĐ — tự thêm dấu phân cách nghìn)" />
      </td>
      <td class="num" style="white-space:nowrap">
        <strong style="color:${x.is_stock ? '#047857' : '#0f172a'}">${fmtVnd(x.total)}</strong>
        ${x.is_stock ? `<br><small style="color:var(--text-dim);text-decoration:line-through">${fmtVnd(x.total_new ?? 0)}</small>` : ''}
      </td>
      <td style="white-space:nowrap">
        <label class="bom-stock-wrap" title="Tích ô để chuyển sang VTTB Tồn kho (đơn giá = 0 đ); bỏ tích để Mua mới">
          <input type="checkbox" class="bom-stock-cb" data-id="${x.id}" ${x.is_stock ? 'checked' : ''} />
          <span class="badge ${x.is_stock ? 'badge-stock' : 'badge-new'}">${x.is_stock ? 'Tồn kho' : 'Mua mới'}</span>
        </label>
      </td>
    </tr>
  `).join('');

  el.innerHTML = `
    <div class="view-page-header">
      <div>
        <h2 class="view-page-title">${icon('package', 16)}BẢNG LIỆT KÊ VẬT TƯ - THIẾT BỊ TRẠM BIẾN ÁP (CHƯƠNG 5)</h2>
        <p class="view-page-sub">
          Chọn trực tiếp từng vật tư <strong style="color:#047857">Tồn kho</strong> hay <strong style="color:#1d4ed8">Mua mới</strong>, chỉnh sửa số lượng &amp; đơn giá — Dự toán, VAT và Excel/Word tự động cập nhật.
          Tồn kho: <strong style="color:#047857">${stockCount}/${totalCount}</strong> · Thép mạ kẽm: <strong style="color:#0f172a">${fmtNum(bom.total_steel_kg, 1)} kg</strong> · Bê tông: <strong style="color:#0f172a">${fmtNum(bom.total_concrete_m3, 3)} m³</strong>
        </p>
      </div>
    </div>

    <div class="bom-toolbar">
      <button id="btnBomStockPreset" class="btn btn-sm btn-success">${icon('check-circle-2', 13)}Tồn kho EVNCPC</button>
      <button id="btnBomAllStockElec" class="btn btn-sm">${icon('square-check', 13)}Tồn kho Phần Điện</button>
      <button id="btnBomAllNew" class="btn btn-sm btn-primary">${icon('shopping-cart', 13)}Mua mới 100%</button>
      <button id="btnBomResetAll" class="btn btn-sm">${icon('rotate-ccw', 13)}Khôi phục mặc định</button>
    </div>

    <h3 class="budget-sec-title" style="color:#b45309;margin-top:8px;">I. PHẦN THIẾT BỊ VÀ VẬT TƯ ĐIỆN (PHÂN LOẠI THEO TỜ TRÌNH 273/QLĐT NGÀY 23/11/2026)</h3>
    <div class="table-scroll">
      <table class="data-table bom-table">
        <thead>
          <tr>
            <th class="num">STT</th><th>Vật tư - Thiết bị</th><th>Mã hiệu</th><th>ĐVT</th>
            <th class="num">SL</th><th class="num">Đơn giá (đ)</th><th class="num">Thực chi</th><th>Nguồn</th>
          </tr>
        </thead>
        <tbody>
          ${(() => {
            const tbList = bom.electrical.filter((x) => x.category === 'TB');
            const vlList = bom.electrical.filter((x) => x.category !== 'TB');
            const tbSum = tbList.reduce((s, x) => s + x.total, 0);
            const vlSum = vlList.reduce((s, x) => s + x.total, 0);
            return `
              <tr class="bom-group-row" data-bomgroup="TB"><td colspan="6">A. THIẾT BỊ — Tờ trình 273/QLĐT (MBA, TU/TI, RC/LBS/FCO/ATM, chống sét, rơ le, DÂY DẪN ĐIỆN, CÁP ĐIỆN, cách điện, phụ kiện đường dây/TBA gồm ĐẦU CỐT, tủ trọn bộ)</td><td class="num">${fmtVnd(tbSum)}</td><td></td></tr>
              ${renderRows(tbList, false)}
              <tr class="bom-group-row is-vl" data-bomgroup="VL"><td colspan="6">B. VẬT TƯ — Tờ trình 273/QLĐT (nắp chụp, ống HDPE/Φ105 + đai thép, tiếp địa, biển báo)</td><td class="num">${fmtVnd(vlSum)}</td><td></td></tr>
              ${renderRows(vlList, false)}
            `;
          })()}
          <tr class="tot-row">
            <td colspan="6">TỔNG PHẦN ĐIỆN (Mua mới 100%: ${fmtVnd(sumElecNew)})<br><small style="font-weight:500;color:var(--text-dim)">Thiết bị [TB]: ${fmtVnd(rec.bom_elec_tb ?? 0)} · Vật tư [VL→XD]: ${fmtVnd(rec.bom_elec_vl ?? 0)} (theo Tờ trình 273/QLĐT 23/11/2026)</small></td>
            <td class="num" style="color:#047857">${fmtVnd(sumElec)}</td><td></td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="budget-sec-title" style="color:#b45309;">II. PHẦN XÂY DỰNG (CỘT BTLT, XÀ MẠ KẼM, MÓNG, TIẾP ĐỊA)</h3>
    <div class="table-scroll">
      <table class="data-table bom-table">
        <thead>
          <tr>
            <th class="num">STT</th><th>Hạng mục xây dựng</th><th>Mã hiệu</th><th>ĐVT</th>
            <th class="num">KL</th><th class="num">Đơn giá (đ)</th><th class="num">Thực chi</th><th>Nguồn</th>
          </tr>
        </thead>
        <tbody>
          ${renderRows(bom.civil, true)}
          <tr class="tot-row">
            <td colspan="6">TỔNG PHẦN XÂY DỰNG (Mua mới 100%: ${fmtVnd(sumCivilNew)})</td>
            <td class="num" style="color:#047857">${fmtVnd(sumCivil)}</td><td></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pt-cfg-card info-card" style="margin-top:14px;">
      <strong style="color:#1d4ed8;font-size:12.2px;display:inline-flex;align-items:center;gap:6px;">${icon('scale', 14)}GIẢI TRÌNH THÀNH PHẦN KHỐI LƯỢNG THÉP &amp; ĐỐI CHIẾU GIÁ TRỊ VTTB SANG DỰ TOÁN (KHỚP 100%)</strong>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin-top:8px;font-size:11.8px;line-height:1.52;">
        <div style="background:#f8fbff;padding:9px 11px;border-radius:7px;border:1px solid var(--border);">
          <div style="color:#b45309;font-weight:700;margin-bottom:4px;">1. Cơ cấu tổng khối lượng thép mạ kẽm (${fmtNum(bom.total_steel_kg, 2)} kg):</div>
          <div>• Thép hình xà, giá đỡ, chụp đầu cột (các dòng ĐVT = <code>Kg</code>): <strong>${fmtNum(steelCross, 2)} kg</strong></div>
          <div>• Thép cọc &amp; dây tiếp địa (dòng ĐVT = <code>Bộ</code>): <strong>${fmtNum(steelGnd, 2)} kg</strong></div>
          <div style="color:#047857;font-weight:700;border-top:1px solid var(--border);margin-top:5px;padding-top:5px;">
            → Cộng thép mạ kẽm: ${fmtNum(steelCross, 2)} + ${fmtNum(steelGnd, 2)} = <strong>${fmtNum(bom.total_steel_kg, 2)} kg</strong>
          </div>
          <div style="color:var(--text-dim);font-size:10.8px;margin-top:3px;">• Tham chiếu: Cốt thép xây dựng móng cột (CB300): ${fmtNum(steelRebar, 2)} kg (đã gồm trong đơn giá móng Bê tông).</div>
        </div>
        <div style="background:#f8fbff;padding:9px 11px;border-radius:7px;border:1px solid var(--border);">
          <div style="color:#1d4ed8;font-weight:700;margin-bottom:4px;">2. Phân bổ VTTB Bảng kê (${fmtVnd(sumElec + sumCivil)}) → Dự toán:</div>
          <div>• Nhóm <strong>Thiết bị chính [TB]</strong> (Bảng I): <strong>${fmtVnd(rec.bom_elec_tb ?? 0)}</strong> → Vào mục <strong>Chi phí Thiết bị</strong></div>
          <div>• Nhóm <strong>Vật liệu điện [VL→XD]</strong> (Bảng I): <strong>${fmtVnd(rec.bom_elec_vl ?? 0)}</strong> + Phần XD (Bảng II): <strong>${fmtVnd(sumCivil)}</strong> = <strong>${fmtVnd(rec.xd_materials_total ?? 0)}</strong> → Vào mục <strong>Chi phí Xây dựng</strong></div>
          <div style="color:#047857;font-weight:700;border-top:1px solid var(--border);margin-top:5px;padding-top:5px;">
            → Khớp 100% trước lắp đặt/thí nghiệm/vận chuyển (chênh 0 đ).
          </div>
        </div>
      </div>
    </div>
  `;

  // Wire per-item stock toggles
  el.querySelectorAll('.bom-stock-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      setItemOverride(cb.dataset.id, { is_stock: cb.checked });
      showToast(cb.checked ? 'Đã chuyển hạng mục sang Tồn kho (0 đ)' : 'Đã chuyển hạng mục sang Mua mới');
    });
  });

  // Wire per-item quantity & live formatted VNĐ unit price edits (giữ nguyên giá trị âm/trống để Mục 1 chặn xuất rõ ràng)
  el.querySelectorAll('.bom-qty-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const raw = String(inp.value ?? '').trim();
      if (raw === '') {
        setItemOverride(inp.dataset.id, { qty: '' });
        return;
      }
      const parsed = parseDec(raw, NaN);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setItemOverride(inp.dataset.id, { qty: Number.isFinite(parsed) ? roundDec(parsed, 3) : raw });
        return;
      }
      const q = roundDec(parsed, 3);
      inp.value = fmtDecClean(q, 3);
      setItemOverride(inp.dataset.id, { qty: q });
    });
  });
  el.querySelectorAll('.bom-price-inp').forEach((inp) => {
    inp.addEventListener('input', () => {
      const val = inp.value;
      const caret = inp.selectionStart ?? val.length;
      const digitsAfter = val.slice(caret).replace(/\D/g, '').length;
      const digits = val.replace(/\D/g, '');
      const formatted = digits ? Number(digits).toLocaleString('vi-VN') : '';
      inp.value = formatted;
      if (document.activeElement === inp) {
        let pos = formatted.length;
        let seen = 0;
        for (let i = formatted.length - 1; i >= 0; i--) {
          if (seen >= digitsAfter) { pos = i + 1; break; }
          if (/\d/.test(formatted[i])) seen++;
          if (i === 0 && seen >= digitsAfter) pos = 0;
        }
        inp.setSelectionRange(pos, pos);
      }
    });
    inp.addEventListener('change', () => {
      const raw = String(inp.value ?? '').trim();
      if (raw === '') {
        setItemOverride(inp.dataset.id, { catalog_price: '' });
        return;
      }
      const pr = parseIntPrice(raw);
      inp.value = fmtVndRaw(pr);
      setItemOverride(inp.dataset.id, { catalog_price: pr });
    });
  });

  // Quick bulk buttons
  document.getElementById('btnBomStockPreset').addEventListener('click', () => {
    currentParams.use_inventory_stock = true;
    document.getElementById('inp_use_inventory_stock').checked = true;
    currentParams.item_overrides = {};
    runCalculation();
    showToast('Đã áp dụng danh mục tồn kho chuẩn hồ sơ EVNCPC');
  });
  document.getElementById('btnBomAllStockElec').addEventListener('click', () => {
    if (!currentParams.item_overrides) currentParams.item_overrides = {};
    bom.electrical.forEach((x) => {
      currentParams.item_overrides[x.id] = { ...(currentParams.item_overrides[x.id] || {}), is_stock: true };
    });
    runCalculation();
    showToast('Đã chọn Tồn kho cho toàn bộ Phần Điện');
  });
  document.getElementById('btnBomAllNew').addEventListener('click', () => {
    currentParams.use_inventory_stock = false;
    document.getElementById('inp_use_inventory_stock').checked = false;
    if (!currentParams.item_overrides) currentParams.item_overrides = {};
    [...bom.electrical, ...bom.civil].forEach((x) => {
      currentParams.item_overrides[x.id] = { ...(currentParams.item_overrides[x.id] || {}), is_stock: false };
    });
    runCalculation();
    showToast('Đã chuyển toàn bộ VTTB sang Mua mới 100%');
  });
  document.getElementById('btnBomResetAll').addEventListener('click', () => {
    currentParams.item_overrides = {};
    runCalculation();
    showToast('Đã khôi phục số lượng & đơn giá chuẩn EVNCPC 2024');
  });
}

function renderBudgetView(result) {
  const a = result.budget.active;
  const n = result.budget.all_new;
  const pt = result.budget.ptkttc || {};
  const rates = a.rates || { qlda: 3.557, bcktkt: 6.7, tttk: 0.29, ttdt: 0.282, gs_xd: 3.508, gs_tb: 1.147, gs_ks: 4.072, qt: 0.57, kt: 0.96, bh: 0.389, nt_tba: 1.45 };
  const qf = a.qlda_factors || { k_self: 0.8, k_tb: 0.8, k_area: 1.0, k_total: 0.64, self_managed: true, special_region: false, multi_province: false };
  const opts = a.options || {};
  const tvd = a.tv_detail || {};
  const khd = a.khac_detail || {};
  const el = document.getElementById('budgetContainer');

  const tvVat = a.tuvan_vat ?? Math.round(a.tuvan * 0.08);
  const tvVatNew = n.tuvan_vat ?? Math.round(n.tuvan * 0.08);
  const khVat = a.khac_vat ?? Math.round(a.khac * 0.03);
  const khVatNew = n.khac_vat ?? Math.round(n.khac * 0.03);
  const dpVat = a.duphong_vat ?? Math.round(a.duphong * 0.06);
  const dpVatNew = n.duphong_vat ?? Math.round(n.duphong * 0.06);

  const qldaKDesc = `${fmtNum(qf.k_self ?? 0.8, 1)} × ${fmtNum(qf.k_tb ?? 1, 1)}${(qf.k_area ?? 1) !== 1 ? ` × ${fmtNum(qf.k_area, 3)}` : ''}`;
  const ntXdBt = Math.round(a.nt_xd || 0);
  const ntXdVat = Math.round(ntXdBt * 0.1);
  const ntTbBt = Math.round(a.nt_tb || 0);
  const ntTbVat = Math.round(ntTbBt * 0.1);
  const ksIsCustom = Boolean(a.ks_is_custom);
  const ksAutoEst = Math.round(a.ks_auto_estimate || 12000000);
  const nm = result.norm_meta || result.budget?.norm_meta || {};
  const nmShort = nm.short_doc || 'TT38/2026/TT-BXD';
  const nmUpd = nm.updated_date_vn || '16/12/2026';
  const nmAppVer = nm.app_version || '2.4.0';
  const nmVid = nm.version_id || 'tt38_2026_v1';
  const nmEff = nm.effective_date_vn || '01/07/2026';
  const nmIsStale = Boolean(nm.is_stale);
  const nmIsLatest = nm.is_latest !== false;
  const nmAgeMonths = Math.floor((nm.age_days || 0) / 30);
  const nmVersions = Array.isArray(nm.available_versions) ? nm.available_versions : [];
  const nmSources = Array.isArray(nm.sources) ? nm.sources : [];
  const nmChangelog = Array.isArray(nm.changelog) ? nm.changelog : [];
  const nmWorkflow = Array.isArray(nm.update_workflow) ? nm.update_workflow : [];
  const qldaNormTag = nmVid === 'tt38_2026_v1' ? 'TT38/2026 PL VIII' : nmShort;
  const rows = [
    { key: 'xd', cls: '', stt: '1', label: 'Chi phí Xây dựng (Vật liệu + ĐM36 + TT38/2026 + TT05 + Hotline + Nhà tạm 1,1%)', bt: a.xd_before_tax, vat: a.xd_after_tax - a.xd_before_tax, at: a.xd_after_tax, nw: n.xd_after_tax },
    { key: 'nt_xd', cls: 'sub-row', stt: '1.6', label: '↳ Trong đó: Nhà tạm để ở & điều hành thi công — phần XD (1,1% × TT, tách để trừ cơ sở QLDA/GS/HSMT)', bt: ntXdBt, vat: ntXdVat, at: ntXdBt + ntXdVat, nw: ntXdBt + ntXdVat },
    { key: 'tb', cls: '', stt: '2', label: 'Chi phí Thiết bị (Mua sắm + Lắp đặt ĐM36 + Thí nghiệm TT05 + Nhà tạm 1,1%)', bt: a.tb_before_tax, vat: a.tb_after_tax - a.tb_before_tax, at: a.tb_after_tax, nw: n.tb_after_tax },
    { key: 'nt_tb', cls: 'sub-row', stt: '2.4', label: '↳ Trong đó: Nhà tạm để ở & điều hành thi công — phần TB (1,1% × TT, tách để trừ cơ sở QLDA/GS/HSMT)', bt: ntTbBt, vat: ntTbVat, at: ntTbBt + ntTbVat, nw: ntTbBt + ntTbVat },
    { key: 'kxd_note', cls: 'note-row', stt: 'HM', label: `Ghi chú hạng mục chung: CP công tác không XĐ KL từ thiết kế (2% × TT: XD ${fmtVnd(a.kxd_xd || 0)} | TB ${fmtVnd(a.kxd_tb || 0)}) đã gồm trong mục 1 & 2 — không cộng trùng`, bt: null, vat: null, at: null, nw: null },
    { key: 'qlda', cls: '', stt: '3', label: `Chi phí Quản lý dự án (${qldaNormTag}: ${fmtNum(rates.qlda, 3)}% × ${qldaKDesc})`, bt: a.qlda, vat: 0, at: a.qlda, nw: n.qlda },
    { key: 'tv', cls: '', stt: '4', label: `Chi phí Tư vấn ĐTXD (KS, BCKTKT ${fmtNum(rates.bcktkt, 3)}%, TĐ TK/DT, HSMT NĐ 214/2025, GS XD ${fmtNum(rates.gs_xd ?? rates.gs, 3)}% / TB ${fmtNum(rates.gs_tb ?? 1.147, 3)}% / KS ${fmtNum(rates.gs_ks ?? 4.072, 3)}%)`, bt: a.tuvan, vat: tvVat, at: a.tuvan + tvVat, nw: n.tuvan + tvVatNew },
    { key: 'khac', cls: '', stt: '5', label: `Chi phí Khác (BH ${opts.include_insurance ? fmtNum(rates.bh, 3) + '%' : 'TẮT'}, QT NĐ 193/2026, Kiểm toán, NT đóng điện TBA ${fmtNum(rates.nt_tba ?? 1.45, 2)}%, Lãi vay)`, bt: a.khac, vat: khVat, at: a.khac + khVat, nw: n.khac + khVatNew },
    { key: 'dp', cls: '', stt: '6', label: `Chi phí Dự phòng (${fmtNum(opts.contingency_pct ?? 5, 0)}% theo TT38/2026/TT-BXD)`, bt: a.duphong, vat: dpVat, at: a.duphong + dpVat, nw: n.duphong + dpVatNew },
  ];

  const ptRows = [
    ['Phương án Cơ sở (Base Case)', pt.base],
    ['Độ nhạy 1: Vốn đầu tư tăng +10%', pt.capex_up_10],
    ['Độ nhạy 2: Sản lượng điện giảm -10%', pt.kwh_down_10],
    ['Độ nhạy 3: VĐT +10% & Sản lượng -10%', pt.both_stress],
  ].filter((x) => x[1]);

  const installTasks = result.budget.install_tasks || [];
  const instSum = result.budget.install_summary || {};
  const transportItems = result.budget.transport_items || [];
  const secDefs = [
    ['TT38', 'PHẦN I: XÂY DỰNG MÓNG CỘT, ĐẤT & RÃNH TIẾP ĐỊA (ĐM TT38/2026/TT-BXD)'],
    ['TT36', 'PHẦN II: DỰNG CỘT, LẮP XÀ, CỌC TIẾP ĐỊA, SỨ, DÂY, TỦ HẠ THẾ & CÁP LỰC (ĐM36 — TT36/2022/TT-BCT)'],
    ['TT05', 'PHẦN III: THÍ NGHIỆM VẬT LIỆU ĐIỆN & ĐO ĐIỆN TRỞ TIẾP ĐỊA (ĐM TT05)'],
    ['HOTLINE', 'PHẦN IV: THI CÔNG ĐẤU NỐI HOTLINE MANG ĐIỆN 22/35kV (ĐM 203)'],
    ['TB_LD', 'PHẦN V: LẮP ĐẶT THIẾT BỊ ĐIỆN CHÍNH — MBA, FCO, CSV, TI (ĐM36)'],
    ['TB_TN', 'PHẦN VI: THÍ NGHIỆM HIỆU CHỈNH THIẾT BỊ ĐIỆN CHÍNH (ĐM TT05)'],
  ];

  let taskNo = 1;
  const installTableRows = secDefs.map(([secKey, secTitle]) => {
    const items = installTasks.filter((t) => t.section === secKey);
    if (!items.length) return '';
    const sVlp = items.reduce((acc, t) => acc + t.total_vlp, 0);
    const sNc = items.reduce((acc, t) => acc + t.total_nc, 0);
    const sMtc = items.reduce((acc, t) => acc + t.total_mtc, 0);
    const sDir = items.reduce((acc, t) => acc + t.total_direct, 0);
    const sMd = items.reduce((acc, t) => acc + t.mandays, 0);
    return `
      <tr style="background:#e8f1fd;color:#1e3a8a;font-weight:700">
        <td colspan="10">${secTitle}</td>
      </tr>
      ${items.map((t) => `
        <tr>
          <td>${taskNo++}</td>
          <td><code>${t.code}</code></td>
          <td>${t.name}</td>
          <td>${t.unit}</td>
          <td class="num">${fmtNum(t.qty, 2)}</td>
          <td class="num" style="color:#b45309">${fmtNum(t.mandays, 2)}</td>
          <td class="num">${fmtVnd(t.total_vlp)}</td>
          <td class="num" style="color:#047857"><strong>${fmtVnd(t.total_nc)}</strong></td>
          <td class="num">${fmtVnd(t.total_mtc)}</td>
          <td class="num"><strong>${fmtVnd(t.total_direct)}</strong></td>
        </tr>
      `).join('')}
      <tr style="background:#edf4ff;font-weight:700">
        <td colspan="5" style="text-align:right;color:#475569">Cộng ${secTitle.split(':')[0]}:</td>
        <td class="num" style="color:#b45309">${fmtNum(sMd, 2)}</td>
        <td class="num">${fmtVnd(sVlp)}</td>
        <td class="num" style="color:#047857">${fmtVnd(sNc)}</td>
        <td class="num">${fmtVnd(sMtc)}</td>
        <td class="num">${fmtVnd(sDir)}</td>
      </tr>
    `;
  }).join('');

  el.innerHTML = `
    <div class="view-page-header">
      <div>
        <h2 class="view-page-title">${icon('bar-chart-3', 16)}BẢNG TỔNG HỢP DỰ TOÁN ĐẦU TƯ XÂY DỰNG (${nmShort})</h2>
        <p class="view-page-sub">
          Nhấn <strong style="color:#047857">Xuất hồ sơ → Xem trước / Tải Excel (21 sheet)</strong> để xem trước hoặc tải bộ dự toán công thức sống (DM_HaoPhi_ChiTiet + 3 sheet Data gốc + SUMIFS/INDEX/MATCH) đầy đủ <strong>15 bảng nội suy ${nmShort}</strong>.
        </p>
      </div>
      <div class="qf-quick-bar">
        <button type="button" id="btnOpenChangeLogBudget" class="btn btn-sm" title="Xem nhật ký thay đổi dự toán trong phiên hiện tại">${icon('history', 13)}Nhật ký (<span id="budgetChangeLogCount">${getChangeLogEntries().length}</span>)</button>
        <button type="button" id="btnOpenLegalBudget" class="btn btn-sm" title="Xem danh mục căn cứ pháp lý &amp; trạng thái hiệu lực">${icon('scale', 13)}Căn cứ pháp lý</button>
      </div>
    </div>
    ${(() => {
      const lgAlerts = Array.isArray(result.legal_status?.alerts) ? result.legal_status.alerts : [];
      if (!lgAlerts.length) return '';
      const hasErr = lgAlerts.some((x) => x.severity === 'error');
      const escL = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `
        <div id="legalAlertBanner" class="qf-legal-banner ${hasErr ? 'is-err' : ''}" role="alert">
          <div>
            <strong>${hasErr ? '⚠ CẢNH BÁO PHÁP LÝ (CHẶN XUẤT):' : '⚠ LƯU Ý CĂN CỨ PHÁP LÝ:'}</strong>
            ${lgAlerts.map((x) => escL(x.title)).join(' · ')}
          </div>
          <button type="button" id="btnLegalBannerView" class="btn btn-sm">Chi tiết căn cứ</button>
        </div>
      `;
    })()}

    <details class="budget-collapsible">
      <summary>
        <div class="norm-bar-title">
          ${icon('scale', 14)}
          <span>Định mức <strong>${nmShort}</strong> · cập nhật <strong>${nmUpd}</strong></span>
          <span class="norm-pill ${nmIsLatest ? 'norm-pill-ok' : 'norm-pill-arch'}">v${nmAppVer} · ${nmVid}</span>
        </div>
        <span class="collapsible-caret">${icon('chevron-down', 13)}Phiên bản &amp; Cập nhật Excel mẫu</span>
      </summary>
      <div class="budget-collapsible-body">
        <div class="norm-bar-top">
          ${nmVersions.length ? `
            <label class="norm-ver-wrap">
              <span>Phiên bản định mức:</span>
              <select id="selNormVersion" class="cam-select" title="Chọn bộ định mức (giữ bản cũ để tính lại hồ sơ đã phê duyệt)">
                ${nmVersions.map((v) => `<option value="${v.id}" ${v.id === nmVid ? 'selected' : ''}>${v.label}</option>`).join('')}
              </select>
            </label>
          ` : ''}
          <div class="norm-actions-row">
            <button type="button" id="btnExportNormTpl" class="btn btn-sm" title="Xuất toàn bộ định mức của phiên bản đang chọn ra file Excel mẫu chuẩn">
              ${icon('download', 13)}Xuất định mức mẫu (.xlsx)
            </button>
            <button type="button" id="btnImportNormExcel" class="btn btn-sm btn-primary" title="Chỉ nhận đúng file định mức mẫu chuẩn để đối chiếu và lưu thành phiên bản mới">
              ${icon('upload', 13)}Nhập định mức (.xlsx)
            </button>
          </div>
        </div>
        <span class="norm-actions-hint">Chỉ nhận đúng file định mức mẫu chuẩn (từ chối file dự toán tự do).</span>
        ${nmIsStale || !nmIsLatest ? `
          <div class="norm-stale-banner">
            ${icon('alert-triangle', 14)}
            <span>${!nmIsLatest ? `Đang dùng <strong>bản lưu trữ cũ (${nmShort})</strong> — chỉ dùng để tính lại hồ sơ đã phê duyệt trước 01/07/2026.` : ''} ${nmIsStale ? `Dữ liệu định mức đã cập nhật cách đây <strong>${nmAgeMonths} tháng (&gt;12 tháng)</strong>. Vui lòng kiểm tra lại căn cứ pháp lý trước khi xuất hồ sơ.` : ''}</span>
          </div>
        ` : ''}
        <details class="norm-details">
          <summary>Căn cứ từng nhóm (${nmSources.length} văn bản · HL ${nmEff}), nhật ký thay đổi &amp; quy trình cập nhật</summary>
          <div class="norm-details-body">
            <div class="table-scroll table-auto-h" style="margin-top:6px;">
              <table class="data-table" style="font-size:11.8px;">
                <thead><tr><th>Nhóm định mức / đơn giá</th><th>Số hiệu văn bản</th><th>Ban hành</th><th>Hiệu lực</th></tr></thead>
                <tbody>
                  ${nmSources.map((s) => `<tr><td>${s.group}</td><td><strong>${s.doc_no}</strong></td><td>${s.issued_date}</td><td>${s.effective_date}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
            <div class="norm-meta-grid">
              <div>
                <strong style="color:#1d4ed8;">Nhật ký phiên bản (${nmVid}):</strong>
                <ul>${nmChangelog.map((c) => `<li>${c}</li>`).join('')}</ul>
              </div>
              <div>
                <strong style="color:#047857;">Quy trình khi có Thông tư mới:</strong>
                <ul>${nmWorkflow.map((w) => `<li>${w}</li>`).join('')}</ul>
              </div>
            </div>
          </div>
        </details>
      </div>
    </details>

    <div class="budget-summary-grid">
      <div class="big-kpi kpi-primary">
        <label>Tổng mức đầu tư áp dụng (Sau VAT)</label>
        <div id="bigKpiActive" class="val">${fmtVnd(a.total_after_tax)}</div>
        <div class="sub" style="color:#047857">${result.budget.use_inventory_stock ? 'Đang áp dụng tận dụng VTTB tồn kho' : 'Phương án mua sắm mới 100%'}</div>
      </div>
      <div class="big-kpi kpi-secondary">
        <label>Tổng mức đầu tư mua mới 100%</label>
        <div id="bigKpiNew" class="val">${fmtVnd(n.total_after_tax)}</div>
        <div class="sub">Gồm MBA, FCO, CSV, Tủ hạ thế, Cáp mới</div>
      </div>
      <div class="big-kpi kpi-amber">
        <label>Tiết kiệm từ VTTB tồn kho</label>
        <div id="bigKpiSave" class="val">${fmtVnd(result.budget.stock_savings)}</div>
        <div class="sub">Tổn thất MBA: ${fmtNum(result.electrical.annual_loss_kwh, 0)} kWh/năm</div>
      </div>
    </div>

    ${(() => {
      const wc = result.budget.wage_context || {};
      const wcat = catalogData?.wage_catalog || {};
      const provs = Array.isArray(wcat.provinces) && wcat.provinces.length
        ? wcat.provinces
        : [{ id: 'quang_ngai', name: 'Quảng Ngãi', has_published_table: true, default_region: 'III', default_ward: 'Nghĩa Lộ' }];
      const qnWards = wcat.quang_ngai_wards || {};
      const col4Wards = qnWards.col4 || [];
      const col5Wards = qnWards.col5 || [];
      const col6Wards = qnWards.col6 || [];
      const col7Wards = qnWards.col7 || [];
      const allKnownQnWards = new Set([...col4Wards, ...col5Wards, ...col6Wards, ...col7Wards]);
      const curProvId = wc.province_id || 'quang_ngai';
      const curWard = wc.ward || '';
      const curRegion = wc.region || 'III';
      const curCol = wc.col_number || '';
      const curCoeff = Number(wc.special_coeff || 1);
      const curYear = wc.year || 2026;
      const isQn = curProvId === 'quang_ngai';
      const isCustomQnWard = isQn && curWard && !allKnownQnWards.has(curWard);
      const pubSt = wc.published_status || 'published';
      const isPublished = pubSt === 'published';
      const laborRows = Array.isArray(wc.labor_rows) ? wc.labor_rows : [];
      const auditRows = Array.isArray(wc.price_sources_audit) ? wc.price_sources_audit : [];
      const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const coeffTxt = curCoeff !== 1 ? ` ×${String(curCoeff).replace('.', ',')}` : '';
      const customWageTablesObj = (currentParams && typeof currentParams.custom_wage_tables === 'object' && currentParams.custom_wage_tables) ? currentParams.custom_wage_tables : {};
      const customWageKeys = Object.keys(customWageTablesObj);
      const availTables = Array.isArray(wc.available_tables) ? wc.available_tables : [];
      const loadedYearsSet = new Set(Array.isArray(wc.loaded_years) ? wc.loaded_years : [2026]);
      const baseYears = [2026, 2027, ...loadedYearsSet];
      const yearOptions = [...new Set(baseYears)].sort((a, b) => a - b);
      const statusPill = isPublished
        ? `<span class="wage-pill wage-pill-ok">${escAttr(wc.published_short || 'CV 4895/SXD-KTVL (01/07/2026)')}${curCol ? ` · Cột ${escAttr(curCol)}` : ''}${coeffTxt}</span>`
        : (pubSt === 'pending_year'
          ? `<span class="wage-pill wage-pill-warn">Chưa có bảng lương năm ${curYear} — cảnh báo</span>`
          : `<span class="wage-pill wage-pill-warn">Chưa có bảng giá công bố — nhập tay</span>`);
      const overridePill = wc.has_user_overrides
        ? `<span class="wage-pill wage-pill-override">Đã sửa tay ${wc.user_override_count || 1} nhóm NC</span>`
        : '';
      const coeffPill = curCoeff !== 1
        ? `<span class="wage-pill wage-pill-override" id="wageCoeffPill">Hệ số: ×${String(curCoeff).replace('.', ',')}</span>`
        : '';
      const yearLoadedPill = `<span class="wage-pill wage-pill-loc" id="wageYearSourcePill">Năm áp dụng: ${curYear} · Bảng đã nạp: ${[...loadedYearsSet].sort((a, b) => a - b).join(', ')}</span>`;
      return `
        <section id="budgetLocationWageSec" class="wage-cfg-card" aria-label="Địa điểm xây dựng và bảng đơn giá nhân công">
          <div class="wage-cfg-head">
            <div class="wage-cfg-title">${icon('map-pin', 15)}ĐỊA ĐIỂM XÂY DỰNG &amp; ĐƠN GIÁ NHÂN CÔNG (CẬP NHẬT HẰNG NĂM · TT37/2026)</div>
            <div class="wage-head-pills">
              <span class="wage-pill wage-pill-loc" id="wageActiveLocPill">${escAttr(wc.province_name || 'Quảng Ngãi')}${curWard ? ` · ${escAttr(curWard)}` : ''} · Vùng ${escAttr(curRegion)}${curCol ? ` · Cột ${escAttr(curCol)}` : ''} · Năm ${curYear}</span>
              ${yearLoadedPill}
              ${statusPill}
              ${coeffPill}
              ${overridePill}
            </div>
          </div>

          <div class="wage-cfg-grid">
            <div class="field">
              <label for="selWageProvince">Tỉnh / Thành phố xây dựng</label>
              <select id="selWageProvince">
                ${provs.map((p) => `<option value="${escAttr(p.id)}" ${p.id === curProvId ? 'selected' : ''}>${escAttr(p.name)}${p.has_published_table ? ' (CV 4895 · 4 cột)' : ' (chưa có bảng giá)'}</option>`).join('')}
              </select>
              <div class="wage-field-sub">Mặc định: Quảng Ngãi (96 địa bàn). Đổi tỉnh → dự toán &amp; Excel cập nhật ngay.</div>
            </div>

            <div class="field">
              <label for="${isQn ? 'selWageWard' : 'inpWageWardCustom'}">Xã / Phường / Đặc khu</label>
              ${isQn ? `
                <select id="selWageWard">
                  <optgroup label="Cột [4] — Vùng III Quảng Ngãi cũ (${col4Wards.length} địa bàn)">
                    ${col4Wards.map((w) => `<option value="${escAttr(w)}" ${w === curWard ? 'selected' : ''}>${escAttr(w)} [4]</option>`).join('')}
                  </optgroup>
                  <optgroup label="Cột [5] — Vùng III Kon Tum cũ (${col5Wards.length} địa bàn)">
                    ${col5Wards.map((w) => `<option value="${escAttr(w)}" ${w === curWard ? 'selected' : ''}>${escAttr(w)} [5]</option>`).join('')}
                  </optgroup>
                  <optgroup label="Cột [6] — Vùng IV Quảng Ngãi cũ (${col6Wards.length} địa bàn)">
                    ${col6Wards.map((w) => {
                      const sp = (w === 'Tây Trà' || w === 'Tây Trà Bồng' || w === 'Thanh Bồng') ? ' ×1,1' : (w === 'Đặc khu Lý Sơn' ? ' ×1,17' : '');
                      return `<option value="${escAttr(w)}" ${w === curWard ? 'selected' : ''}>${escAttr(w)} [6]${sp}</option>`;
                    }).join('')}
                  </optgroup>
                  <optgroup label="Cột [7] — Vùng IV Kon Tum cũ (${col7Wards.length} địa bàn)">
                    ${col7Wards.map((w) => `<option value="${escAttr(w)}" ${w === curWard ? 'selected' : ''}>${escAttr(w)} [7]</option>`).join('')}
                  </optgroup>
                  <option value="__custom__" ${isCustomQnWard ? 'selected' : ''}>✎ Nhập tên xã/phường khác (tự suy Vùng III / IV)...</option>
                </select>
                <input type="text" id="inpWageWardCustom" placeholder="Gõ tên xã/phường thuộc Quảng Ngãi rồi nhấn Enter..." value="${escAttr(isCustomQnWard ? curWard : '')}" style="margin-top:5px;display:${isCustomQnWard ? 'block' : 'none'};" />
              ` : `
                <input type="text" id="inpWageWardCustom" placeholder="Nhập xã/phường, quận/huyện..." value="${escAttr(curWard)}" />
              `}
              <div class="wage-field-sub" id="wageRegionReason">${escAttr(wc.region_note || '')}</div>
            </div>

            <div class="field">
              <label for="selWageRegion">Vùng / Cột giá (🔒 tự nhận &amp; khóa)</label>
              <select id="selWageRegion" disabled aria-disabled="true" title="Tự động nhận và khóa theo xã/phường đã chọn — không cho đổi tay">
                <option value="I" ${curRegion === 'I' ? 'selected' : ''}>Vùng I</option>
                <option value="II" ${curRegion === 'II' ? 'selected' : ''}>Vùng II</option>
                <option value="III" ${curRegion === 'III' ? 'selected' : ''}>Vùng III${curCol ? ` · Cột ${escAttr(curCol)}` : ''}</option>
                <option value="IV" ${curRegion === 'IV' ? 'selected' : ''}>Vùng IV${curCol ? ` · Cột ${escAttr(curCol)}` : ''}</option>
              </select>
              <div class="wage-field-sub" id="wageRegionLockNote">
                ${isQn
                  ? `🔒 Đã khóa: <strong>Vùng ${escAttr(curRegion)}${curCol ? ` · Cột ${escAttr(curCol)}` : ''}</strong> tự nhận theo xã/phường (đổi xã/phường để đổi vùng/cột).`
                  : `🔒 Đã khóa theo địa bàn: <strong>Vùng ${escAttr(curRegion)}</strong>.`}
              </div>
            </div>

            <div class="field">
              <label for="selWageYear">Thời điểm áp dụng (Năm)</label>
              <select id="selWageYear">
                ${yearOptions.map((yr) => {
                  const foundTbl = availTables.find((t) => Number(t.year) === Number(yr));
                  const lbl = foundTbl
                    ? `Năm ${yr} — ${foundTbl.short_doc}${foundTbl.is_custom ? ' [Đã nạp]' : ''}`
                    : `Năm ${yr} — Chưa có bảng lương đã nạp`;
                  return `<option value="${yr}" ${Number(curYear) === Number(yr) ? 'selected' : ''}>${escAttr(lbl)}</option>`;
                }).join('')}
              </select>
              <div class="wage-field-sub">Cơ chế cập nhật 01 lần/năm: chọn năm vượt bảng đã nạp sẽ cảnh báo rõ (không lặng lẽ dùng giá năm cũ).</div>
            </div>
          </div>

          <div class="wage-distinction-grid">
            <div class="wage-info-box wage-info-minwage" id="wageMinWageBox">
              <div class="wage-info-box-title">(a) Lương tối thiểu vùng ${escAttr(curRegion)} — Chỉ tham chiếu</div>
              <div class="wage-info-big" id="wageMinWageVal">${fmtVnd(wc.min_wage_monthly || 4140000)}/tháng <span style="font-size:11.5px;font-weight:600;color:#475569;">(${fmtVnd(wc.min_wage_hourly || 20000)}/giờ)</span></div>
              <div style="margin-top:3px;color:#334155;">
                Căn cứ: <strong>${escAttr(wc.min_wage_doc || 'Nghị định 293/2025/NĐ-CP')}</strong> (hiệu lực ${escAttr(wc.min_wage_effective || '01/01/2026')}).<br/>
                <em>Lưu ý: KHÔNG dùng thay đơn giá nhân công dự toán và KHÔNG tự tăng giá 2027 theo tỷ lệ lương tối thiểu.</em>
              </div>
            </div>

            <div class="wage-info-box wage-info-published ${isPublished ? '' : 'is-warn'}" id="wagePublishedBox">
              <div class="wage-info-box-title">(b) Đơn giá nhân công dự toán theo NHÓM (TT37/2026/TT-BXD)</div>
              <div style="font-weight:700;color:#0f172a;">${escAttr(wc.published_source || '')}</div>
              <div style="margin-top:3px;color:#334155;">
                Cột/Địa bàn: <strong>${escAttr(wc.published_zone_label || `${wc.province_name || 'Quảng Ngãi'} — Vùng ${curRegion}`)}</strong> · Công bố: <strong>${escAttr(wc.published_date || '')}</strong><br/>
                <span style="color:#475569;">${escAttr(wc.tt37_transition_note || '')}</span>
              </div>
            </div>
          </div>

          ${wc.warning_message ? `
            <div id="wageWarningBanner" class="wage-warn-banner" role="alert">
              <span style="flex-shrink:0;margin-top:1px;">${icon('alert-triangle', 15)}</span>
              <span>${escAttr(wc.warning_message)}</span>
            </div>
          ` : ''}

          <div class="wage-table-headbar">
            <strong style="font-size:12px;color:#1e3a8a;">Bảng đơn giá nhân công theo NHÓM — 14 nhóm (Năm ${curYear} · ${escAttr(wc.published_short || 'CV 4895/SXD-KTVL')} — ô vàng sửa tay)</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" id="btnExportWageExcelTpl" class="btn btn-sm" title="Tải file Excel mẫu chuẩn (.xlsx) — ô vàng sửa được, có sheet hướng dẫn &amp; ví dụ">
                ${icon('download', 13)}Tải mẫu bảng lương (.xlsx)
              </button>
              <button type="button" id="btnImportWageExcel" class="btn btn-sm btn-primary" title="Nạp bảng lương năm mới từ file Excel (.xlsx) — kiểm tra lỗi từng ô">
                ${icon('upload', 13)}Nạp bảng lương Excel (.xlsx)
              </button>
              ${customWageKeys.length ? `
                <button type="button" id="btnClearCustomWages" class="btn btn-sm" title="Xóa các bảng lương năm mới đã nạp tạm, quay về bảng chính thức trong repo">
                  Xóa bảng nạp (${customWageKeys.length})
                </button>
              ` : ''}
              <button type="button" id="btnResetLocalWages" class="btn btn-sm" ${wc.has_user_overrides ? '' : 'disabled'} title="Đưa toàn bộ đơn giá nhân công về mặc định địa phương (không ghi đè dữ liệu gốc)">
                ${icon('rotate-ccw', 13)}Khôi phục mặc định địa phương
              </button>
            </div>
          </div>
          <div style="font-size:10.9px;color:#475569;margin:3px 0 6px;">
            💡 Bảng lương nạp thêm được lưu cục bộ trên trình duyệt này (<code>localStorage</code>) — <strong>KHÔNG lưu theo tài khoản/server</strong>; xóa cache hoặc đổi máy cần nạp lại.
          </div>
          <details class="wage-adv-json">
            <summary>Nâng cao / Kỹ thuật (JSON)</summary>
            <div class="wage-adv-json-body">
              <button type="button" id="btnExportWageTpl" class="btn btn-sm">Tải mẫu JSON</button>
              <button type="button" id="btnImportWageJson" class="btn btn-sm">Nạp JSON</button>
              <input type="file" id="inpWageJsonFile" accept=".json,application/json" style="display:none;" />
            </div>
          </details>

          <div class="table-scroll table-auto-h">
            <table class="data-table" id="wageLaborTable" style="font-size:12px;">
              <thead>
                <tr>
                  <th>Mã nhóm NC</th>
                  <th>Nhóm nhân công (CV 4895 / TT37/2026 — không dùng bậc thợ)</th>
                  <th style="text-align:center;">ĐVT</th>
                  <th class="num">Mặc định ${curCol ? `cột ${escAttr(curCol)}` : 'ĐP'}</th>
                  <th class="num">Đơn giá áp dụng (ô vàng)</th>
                  <th>Nguồn / Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                ${laborRows.map((r) => {
                  const isNA = Boolean(r.not_applicable || r.applied_rate === null || r.applied_rate === undefined);
                  return `
                  <tr data-nccode="${escAttr(r.code)}">
                    <td><code>${escAttr(r.code)}</code></td>
                    <td>${escAttr(r.name)}${r.coeff_applied && r.coeff_applied !== 1 && r.raw_col_rate !== null ? ` <small style="color:#b45309;font-weight:700;">(${fmtVnd(r.raw_col_rate)} × ${String(r.coeff_applied).replace('.', ',')})</small>` : ''}</td>
                    <td style="text-align:center;">${escAttr(r.unit)}</td>
                    <td class="num" style="color:#475569;">${r.local_default_rate !== null && r.local_default_rate !== undefined ? fmtVnd(r.local_default_rate) : '—'}</td>
                    <td class="num">
                      ${isNA
                        ? `<input type="text" inputmode="numeric" class="wage-rate-inp" data-nccode="${escAttr(r.code)}" value="" placeholder="—" aria-label="Đơn giá ${escAttr(r.code)}" />`
                        : `<input type="text" inputmode="numeric" class="wage-rate-inp ${r.is_user_override ? 'is-override' : ''}" data-nccode="${escAttr(r.code)}" value="${fmtDecClean(r.applied_rate, 0)}" aria-label="Đơn giá ${escAttr(r.code)}" />`}
                    </td>
                    <td>
                      <span class="wage-pill ${r.is_user_override ? 'wage-pill-override' : (isNA ? 'wage-pill-loc' : (isPublished ? 'wage-pill-ok' : 'wage-pill-warn'))}" style="font-size:10.5px;">
                        ${escAttr(r.source_tag)}
                      </span>
                    </td>
                  </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          ${auditRows.length ? `
            <details class="wage-audit-details" id="priceAuditDetails">
              <summary>
                <span>Rà soát phạm vi tự đổi theo địa bàn của toàn bộ nhóm đơn giá (Nhân công · Ca máy · VTTB · Vận chuyển)</span>
                <span style="font-size:10.8px;color:#1d4ed8;">Xem chi tiết ▾</span>
              </summary>
              <div class="wage-audit-body">
                <div class="table-scroll table-auto-h">
                  <table class="data-table" style="font-size:11.5px;">
                    <thead>
                      <tr>
                        <th>Nhóm đơn giá / định mức</th>
                        <th>Nguồn &amp; thời điểm áp dụng</th>
                        <th>Tự đổi theo địa điểm?</th>
                        <th>Lưu ý / Cách chỉnh tay</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${auditRows.map((ar) => `
                        <tr>
                          <td><strong>${escAttr(ar.group)}</strong></td>
                          <td>${escAttr(ar.source)}<br/><small style="color:#64748b;">${escAttr(ar.location_scope)} · ${escAttr(ar.effective_time)}</small></td>
                          <td>
                            ${ar.status === 'norm_only'
                              ? '<span class="wage-pill wage-pill-loc" style="font-size:10px;">Định mức toàn quốc</span>'
                              : (ar.auto_by_location
                                ? '<span class="wage-pill wage-pill-ok" style="font-size:10px;">Có (QNg 2026)</span>'
                                : (ar.status === 'partial'
                                  ? '<span class="wage-pill wage-pill-warn" style="font-size:10px;">Một phần (lương lái)</span>'
                                  : '<span class="wage-pill wage-pill-warn" style="font-size:10px;">Chưa tự đổi — nhập tay</span>'))}
                          </td>
                          <td style="color:#475569;">${escAttr(ar.note)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          ` : ''}
        </section>
      `;
    })()}

    <div class="table-scroll table-auto-h">
      <table class="data-table">
        <thead>
          <tr><th class="num" style="width:36px">STT</th><th>Khoản mục chi phí</th><th class="num">Trước thuế</th><th class="num">Thuế VAT</th><th class="num">Sau thuế</th><th class="num">Mua mới 100%</th></tr>
        </thead>
        <tbody>
          ${rows.map((r) => r.bt === null ? `
            <tr class="${r.cls}" data-bkey="${r.key}">
              <td class="num">${r.stt}</td>
              <td colspan="5">${r.label}</td>
            </tr>
          ` : `
            <tr class="${r.cls}" data-bkey="${r.key}">
              <td class="num">${r.stt}</td>
              <td>${r.label}</td>
              <td class="num">${fmtVnd(r.bt)}</td>
              <td class="num">${fmtVnd(r.vat)}</td>
              <td class="num"><strong>${fmtVnd(r.at)}</strong></td>
              <td class="num" style="color:var(--text-dim)">${fmtVnd(r.nw)}</td>
            </tr>
          `).join('')}
          <tr class="tot-row" data-bkey="total">
            <td></td>
            <td>TỔNG CỘNG TỔNG DỰ TOÁN</td>
            <td class="num">${fmtVnd(a.total_before_tax)}</td>
            <td class="num">${fmtVnd(a.vat)}</td>
            <td class="num" style="color:#047857">${fmtVnd(a.total_after_tax)}</td>
            <td class="num" style="color:#1d4ed8">${fmtVnd(n.total_after_tax)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pt-cfg-card info-card" style="margin-top:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <strong style="color:#1d4ed8;font-size:12.2px;display:inline-flex;align-items:center;gap:6px;">${icon('scale', 14)}Tùy chọn hệ số &amp; chi phí (TT38/2026 · NĐ 214/2025 · NĐ 193/2026 · VB 9225)</strong>
        <span style="font-size:11.6px;color:#b45309;font-family:var(--font-mono);">TB/(XD+TB) = <strong>${fmtNum(a.tb_ratio_pct ?? 0, 2)}%</strong> → k_TB = <strong>${fmtNum(qf.k_tb ?? 1, 1)}</strong></span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px 16px;font-size:11.8px;color:var(--text-main);margin-bottom:10px;">
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="qlda_self_managed" ${opts.qlda_self_managed !== false ? 'checked' : ''} /> CĐT tự QLDA (×0,8)</label>
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="qlda_special_region" ${opts.qlda_special_region ? 'checked' : ''} /> Địa bàn ĐBKK (×1,35)</label>
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="qlda_multi_province" ${opts.qlda_multi_province ? 'checked' : ''} /> ≥ 2 tỉnh (×1,1)</label>
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="td_no_consultant_check" ${opts.td_no_consultant_check !== false ? 'checked' : ''} /> Không thuê TV thẩm tra (×0,8)</label>
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="include_hsmt_tuvan" ${opts.include_hsmt_tuvan !== false ? 'checked' : ''} /> HSMT gói tư vấn (NĐ 214/2025)</label>
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="include_audit" ${opts.include_audit !== false ? 'checked' : ''} /> Kiểm toán độc lập (NĐ 193/2026)</label>
        <label class="check-row" style="margin:0;"><input type="checkbox" class="tt38-opt-chk" data-ttkey="include_insurance" ${opts.include_insurance ? 'checked' : ''} /> Bảo hiểm CT (CV 1000/VN-ĐL3)</label>
      </div>
      <div style="margin-bottom:9px;">
        ${(() => {
          const sc = result.budget?.survey_cost || {};
          const scItems = Array.isArray(sc.items) ? sc.items : [];
          const scLoc = sc.location_label || 'Nghĩa Lộ · Quảng Ngãi';
          const escS = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          return `
            <section id="budgetSurveyCostSec" class="ks-card" aria-label="Bảng nhập liệu chi phí khảo sát Phụ lục 02">
              <div class="ks-head">
                <div class="ks-title">${icon('clipboard-list', 15)}CHI PHÍ KHẢO SÁT — PHỤ LỤC 02 (NHẬP TRỰC TIẾP · CHẢY VÀO TMĐT &amp; EXCEL)</div>
                <div class="ks-actions">
                  <span class="wage-pill wage-pill-loc" id="ksTotBtPill">Trước thuế: <strong>${fmtVnd(sc.total_before_tax || 0)}</strong></span>
                  <span class="wage-pill wage-pill-override" id="ksTotVatPill">VAT: <strong>${fmtVnd(sc.total_vat || 0)}</strong></span>
                  <span class="wage-pill wage-pill-ok" id="ksTotAtPill">Sau thuế: <strong>${fmtVnd(sc.total_after_tax || 0)}</strong></span>
                  <button type="button" id="btnAddKsRow" class="btn btn-sm">+ Thêm dòng</button>
                  <button type="button" id="btnResetKsDefault" class="btn btn-sm" title="Khôi phục 5 dòng mẫu Phụ lục 02 (739.975 / 63.997 / 803.972 đ)">Mặc định PL 02</button>
                </div>
              </div>
              <div class="table-scroll table-auto-h">
                <table class="data-table" id="surveyCostTable" style="font-size:11.8px;">
                  <thead>
                    <tr>
                      <th style="width:36px;text-align:center;">STT</th>
                      <th>Hạng mục</th>
                      <th class="num" style="width:76px;">Số người</th>
                      <th class="num" style="width:76px;">Số ngày</th>
                      <th class="num" style="width:104px;">Đơn giá</th>
                      <th class="num" style="width:106px;">Thành tiền</th>
                      <th class="num" style="width:118px;">VAT</th>
                      <th class="num" style="width:108px;">Sau thuế</th>
                      <th style="width:42px;text-align:center;">Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${scItems.map((it, idx) => {
                      const kind = it.kind || 'person_day';
                      let qtyPeopleCell = '';
                      let qtyDaysCell = '';
                      let extraSub = '';
                      if (kind === 'fuel') {
                        qtyPeopleCell = `<span style="color:#64748b;font-size:10.5px;">${fmtDecClean(it.trips ?? 1, 2)} ch.</span>`;
                        qtyDaysCell = `<span style="color:#64748b;font-size:10.5px;">${fmtDecClean(it.legs ?? 2, 2)} lượt</span>`;
                        extraSub = `
                          <div class="ks-sub-grid">
                            <label class="ks-sub-field">Chuyến<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="trips" value="${fmtDecClean(it.trips ?? 1, 2)}" /></label>
                            <label class="ks-sub-field">Lượt<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="legs" value="${fmtDecClean(it.legs ?? 2, 2)}" /></label>
                            <label class="ks-sub-field">Km<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="km" value="${fmtDecClean(it.km ?? 26, 2)}" /></label>
                            <label class="ks-sub-field">Lít/100km<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="lit_per_100" value="${fmtDecClean(it.lit_per_100 ?? 15, 2)}" /></label>
                          </div>
                          <div style="font-size:10.3px;color:#047857;margin-top:3px;">Địa danh: <strong id="ksFuelLoc">${escS(it.location_label || scLoc)}</strong> · Tiêu hao: ${fmtNum(it.liters ?? 0, 2)} lít · Đơn giá chưa VAT (19.740 ÷ 1,1 ≈ 17.945,45 đ/lít)</div>
                        `;
                      } else if (kind === 'toll') {
                        qtyPeopleCell = `<span style="color:#64748b;font-size:10.5px;">${fmtDecClean(it.trips ?? 0, 2)} ch.</span>`;
                        qtyDaysCell = `<span style="color:#64748b;font-size:10.5px;">${fmtDecClean(it.stations ?? 0, 2)} trạm</span>`;
                        extraSub = `
                          <div class="ks-sub-grid">
                            <label class="ks-sub-field">Chuyến<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="trips" value="${fmtDecClean(it.trips ?? 0, 2)}" /></label>
                            <label class="ks-sub-field">Lượt<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="legs" value="${fmtDecClean(it.legs ?? 0, 2)}" /></label>
                            <label class="ks-sub-field">Số trạm<input type="text" inputmode="decimal" class="ks-inp" data-ksidx="${idx}" data-ksfield="stations" value="${fmtDecClean(it.stations ?? 0, 2)}" /></label>
                          </div>
                        `;
                      } else {
                        qtyPeopleCell = `<input type="text" inputmode="decimal" class="ks-num-inp ks-inp" data-ksidx="${idx}" data-ksfield="people" value="${fmtDecClean(it.people ?? 0, 2)}" aria-label="Số người dòng ${idx + 1}" />`;
                        qtyDaysCell = `<input type="text" inputmode="decimal" class="ks-num-inp ks-inp" data-ksidx="${idx}" data-ksfield="days" value="${fmtDecClean(it.days ?? 0, 2)}" aria-label="Số ngày dòng ${idx + 1}" />`;
                      }
                      const priceDisp = kind === 'fuel' ? fmtDecClean(it.unit_price ?? 0, 2) : fmtDecClean(it.unit_price ?? 0, 0);
                      return `
                        <tr data-ksid="${escS(it.id || '')}" data-kskind="${escS(kind)}">
                          <td style="text-align:center;">${idx + 1}</td>
                          <td>
                            <input type="text" class="ks-name-inp ks-inp" data-ksidx="${idx}" data-ksfield="name" value="${escS(it.name || '')}" aria-label="Tên hạng mục ${idx + 1}" />
                            ${extraSub}
                          </td>
                          <td class="num">${qtyPeopleCell}</td>
                          <td class="num">${qtyDaysCell}</td>
                          <td class="num"><input type="text" inputmode="decimal" class="ks-num-inp ks-price-inp ks-inp" data-ksidx="${idx}" data-ksfield="unit_price" value="${priceDisp}" aria-label="Đơn giá dòng ${idx + 1}" /></td>
                          <td class="num"><strong>${fmtVnd(it.before_tax || 0)}</strong></td>
                          <td class="num" style="white-space:nowrap;">
                            <input type="text" inputmode="decimal" class="ks-num-inp ks-vat-inp ks-inp" data-ksidx="${idx}" data-ksfield="vat_pct" value="${fmtDecClean(it.vat_pct ?? 0, 1)}" title="Thuế suất VAT (%)" aria-label="VAT % dòng ${idx + 1}" />%
                            <div style="font-size:10.8px;color:#475569;">${fmtVnd(it.vat || 0)}</div>
                          </td>
                          <td class="num"><strong style="color:#047857;">${fmtVnd(it.after_tax || 0)}</strong></td>
                          <td style="text-align:center;"><button type="button" class="ks-del-btn" data-ksdel="${idx}" title="Xóa dòng này" aria-label="Xóa dòng ${idx + 1}">✕</button></td>
                        </tr>
                      `;
                    }).join('')}
                    <tr style="background:#dbeafe;font-weight:800;" id="ksTotalRow">
                      <td colspan="5" style="text-align:right;">TỔNG CỘNG CHI PHÍ KHẢO SÁT (PHỤ LỤC 02):</td>
                      <td class="num" id="ksSumBeforeTax">${fmtVnd(sc.total_before_tax || 0)}</td>
                      <td class="num" id="ksSumVat">${fmtVnd(sc.total_vat || 0)}</td>
                      <td class="num" style="color:#047857;" id="ksSumAfterTax">${fmtVnd(sc.total_after_tax || 0)}</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <small style="display:block;font-size:10.6px;color:var(--text-dim);margin-top:5px;">
                Lưu ý: Thành tiền làm tròn 0 số lẻ; Thuế VAT tính bằng <code>INT(Thành tiền × VAT%/100)</code> khớp Phụ lục 02 (139.975 × 10% = 13.997 đ; tổng mẫu = 739.975 / 63.997 / 803.972 đ). Xuất Excel nằm tại Sheet <strong>TV (Phụ lục 02)</strong> với công thức sống &amp; ô vàng mở khóa.
              </small>
            </section>
          `;
        })()}
      </div>
      <div class="pt-cfg-grid-even">
        <div class="field"><label>Tỷ lệ bảo hiểm (%)</label><input type="text" inputmode="decimal" class="tt38-opt-inp" data-ttkey="insurance_rate_pct" data-dec="3" value="${fmtDecClean(opts.insurance_rate_pct ?? 0.389, 3)}" /></div>
        <div class="field"><label>NT đóng điện TBA (%)</label><input type="text" inputmode="decimal" class="tt38-opt-inp" data-ttkey="nt_tba_rate_pct" data-dec="2" value="${fmtDecClean(opts.nt_tba_rate_pct ?? 1.45, 2)}" /></div>
        <div class="field"><label>Tỷ lệ vốn vay (%)</label><input type="text" inputmode="decimal" class="tt38-opt-inp" data-ttkey="loan_ratio_pct" data-dec="1" value="${fmtDecClean(opts.loan_ratio_pct ?? 70, 1)}" /></div>
        <div class="field"><label>Lãi suất vay (%/năm)</label><input type="text" inputmode="decimal" class="tt38-opt-inp" data-ttkey="loan_rate_yr_pct" data-dec="2" value="${fmtDecClean(opts.loan_rate_yr_pct ?? 8.5, 2)}" /></div>
        <div class="field"><label>Thời gian vay (tháng)</label><input type="text" inputmode="decimal" class="tt38-opt-inp" data-ttkey="loan_months" data-dec="1" value="${fmtDecClean(opts.loan_months ?? 8, 1)}" /></div>
        <div class="field"><label>Dự phòng khối lượng (%)</label><input type="text" inputmode="decimal" class="tt38-opt-inp" data-ttkey="contingency_pct" data-dec="1" value="${fmtDecClean(opts.contingency_pct ?? 5, 1)}" /></div>
      </div>
    </div>

    <h3 class="budget-sec-title" style="color:#1e3a8a;">CHI TIẾT TƯ VẤN ĐTXD &amp; CHI PHÍ KHÁC (TT38/2026 · NĐ 214/2025 · NĐ 193/2026 · VB 9225)</h3>
    <div class="table-scroll table-auto-h">
      <table class="data-table">
        <thead>
          <tr><th>Mục</th><th>Khoản mục chi tiết</th><th>Căn cứ / Công thức</th><th class="num">Tỷ lệ</th><th class="num">Trước thuế (VNĐ)</th></tr>
        </thead>
        <tbody>
          <tr><td>1.6 / 2.4</td><td>Nhà tạm để ở &amp; điều hành thi công (tách riêng)</td><td class="basis-col">1,1% × TT (đã trừ khỏi cơ sở QLDA/GS/HSMT)</td><td class="num">1,1%</td><td class="num">XD ${fmtVnd(a.nt_xd || 0)} | TB ${fmtVnd(a.nt_tb || 0)}</td></tr>
          <tr><td>Ghi chú</td><td>CP công tác không XĐ KL từ thiết kế</td><td class="basis-col">2,0% × TT (ĐÃ GỒM trong khối XD/TB, không cộng thêm)</td><td class="num">2,0%</td><td class="num">XD ${fmtVnd(a.kxd_xd || 0)} | TB ${fmtVnd(a.kxd_tb || 0)}</td></tr>
          <tr data-bkey="det_ks"><td>4.1</td><td>Khảo sát địa hình / hiện trạng (Phụ lục 02)</td><td class="basis-col">Lấy trực tiếp từ bảng Chi phí khảo sát Phụ lục 02 (VAT: ${fmtVnd(tvd.ks_vat ?? 0)} · sau thuế: ${fmtVnd(tvd.ks_after_tax ?? ((tvd.ks || 0) + (tvd.ks_vat || 0)))})</td><td class="num">—</td><td class="num">${fmtVnd(tvd.ks || 0)}</td></tr>
          <tr data-bkey="det_bcktkt"><td>4.2</td><td>Lập Báo cáo KTKT</td><td class="basis-col">TT38/2026 Bảng 2 × (XD+TB-NT)</td><td class="num">${fmtNum(rates.bcktkt ?? 0, 3)}%</td><td class="num">${fmtVnd(tvd.bcktkt || 0)}</td></tr>
          <tr data-bkey="det_tttk"><td>4.3</td><td>Thẩm định thiết kế xây dựng</td><td class="basis-col">TT38 Bảng 3 × (Gxd-NT) × 1,2 × ${fmtNum(opts.td_no_consultant_check !== false ? 0.8 : 1.0, 1)}${opts.td_no_consultant_check !== false ? ` (tối thiểu ${fmtVnd(a.solver?.td_min_nott ?? opts.td_min_nott ?? 1600000)})` : ' (chưa chốt min khi thuê TV)'}</td><td class="num">${fmtNum(rates.tttk ?? 0, 3)}%</td><td class="num">${fmtVnd(tvd.tttk || 0)}</td></tr>
          <tr data-bkey="det_ttdt"><td>4.4</td><td>Thẩm định dự toán xây dựng</td><td class="basis-col">TT38 Bảng 4 × (Gxd-NT) × 1,2 × ${fmtNum(opts.td_no_consultant_check !== false ? 0.8 : 1.0, 1)} × 1,2${opts.td_no_consultant_check !== false ? ` (tối thiểu ${fmtVnd(a.solver?.td_min_nott ?? opts.td_min_nott ?? 1600000)})` : ' (chưa chốt min khi thuê TV)'}</td><td class="num">${fmtNum(rates.ttdt ?? 0, 3)}%</td><td class="num">${fmtVnd(tvd.ttdt || 0)}</td></tr>
          <tr data-bkey="det_hsmt_tv"><td>4.5</td><td>HSMT / HSDT — Gói tư vấn (GS + KT)</td><td class="basis-col">NĐ 214/2025 (45%/55%, TĐ 0,1%, min 2–3tr)</td><td class="num">${fmtNum(rates.hsmt_tv ?? 0.816, 3)}%</td><td class="num">${fmtVnd(tvd.hsmt_tv?.total || 0)}</td></tr>
          <tr data-bkey="det_hsmt_xl"><td>4.6</td><td>HSMT / HSDT — Gói xây lắp</td><td class="basis-col">TT38 Bảng 5 &amp; NĐ 214/2025 (45%/55%, min 2–3tr)</td><td class="num">${fmtNum(rates.hsmt_xl ?? 0.549, 3)}%</td><td class="num">${fmtVnd(tvd.hsmt_xl?.total || 0)}</td></tr>
          <tr data-bkey="det_hsmt_tb"><td>4.7</td><td>HSMT / HSDT — Gói mua sắm VTTB</td><td class="basis-col">TT38 Bảng 6 &amp; NĐ 214/2025 (45%/55%, min 2–3tr)</td><td class="num">${fmtNum(rates.hsmt_tb ?? 0.549, 3)}%</td><td class="num">${fmtVnd(tvd.hsmt_tb?.total || 0)}</td></tr>
          <tr data-bkey="det_gs_xd"><td>4.8.1</td><td>Giám sát thi công xây dựng</td><td class="basis-col">TT38 Bảng 7 × (Gxd-NT)</td><td class="num">${fmtNum(rates.gs_xd ?? 3.508, 3)}%</td><td class="num">${fmtVnd(tvd.gs_xd || 0)}</td></tr>
          <tr data-bkey="det_gs_tb"><td>4.8.2</td><td>Giám sát lắp đặt thiết bị</td><td class="basis-col">TT38 Bảng 8 × (Gtb-TN-NT)</td><td class="num">${fmtNum(rates.gs_tb ?? 1.147, 3)}%</td><td class="num">${fmtVnd(tvd.gs_tb || 0)}</td></tr>
          <tr data-bkey="det_gs_ks"><td>4.8.3</td><td>Giám sát khảo sát xây dựng</td><td class="basis-col">TT38 Bảng 15 × CPKS</td><td class="num">${fmtNum(rates.gs_ks ?? 4.072, 3)}%</td><td class="num">${fmtVnd(tvd.gs_ks || 0)}</td></tr>
          <tr data-bkey="det_bh"><td>5.1</td><td>Bảo hiểm công trình trong TGXD</td><td class="basis-col">CV 1000/VN-ĐL3 (${opts.include_insurance ? 'BẬT' : 'TẮT — mặc định mẫu Măng Đen'})</td><td class="num">${fmtNum(rates.bh ?? 0.389, 3)}%</td><td class="num">${fmtVnd(khd.bh || 0)}</td></tr>
          <tr data-bkey="det_qt"><td>5.2</td><td>Thẩm tra, phê duyệt quyết toán vốn ĐT</td><td class="basis-col">NĐ 193/2026 Bảng 13 × X × 0,5 × 0,7</td><td class="num">${fmtNum(rates.qt ?? 0, 3)}%</td><td class="num">${fmtVnd(khd.qt || 0)}</td></tr>
          <tr data-bkey="det_kt"><td>5.3</td><td>Kiểm toán độc lập</td><td class="basis-col">NĐ 193/2026 Bảng 14 × X${a.solver?.audit_k_tb_applied ? ` × ${fmtNum(a.solver?.audit_k_tb ?? 0.7, 1)}` : ''} (${opts.include_audit !== false ? 'BẬT' : 'TẮT'} · Gtb/(TMĐT-DP)ước = <strong>${fmtNum(a.solver?.audit_tb_ratio_pct ?? 0, 2)}%</strong> ${a.solver?.audit_k_tb_applied ? `&gt; ${fmtNum(a.solver?.audit_threshold_pct ?? 50, 0)}% → áp ×${fmtNum(a.solver?.audit_k_tb ?? 0.7, 1)}` : `≤ ${fmtNum(a.solver?.audit_threshold_pct ?? 50, 0)}% → không áp`})</td><td class="num">${fmtNum(rates.kt ?? 0, 3)}%</td><td class="num">${fmtVnd(khd.kt || 0)}</td></tr>
          <tr data-bkey="det_nt"><td>5.4</td><td>Nghiệm thu, đóng điện bàn giao TBA</td><td class="basis-col">VB 9225/BCT-TCNL × Gxd</td><td class="num">${fmtNum(rates.nt_tba ?? 1.45, 2)}%</td><td class="num">${fmtVnd(khd.nt || 0)}</td></tr>
          <tr data-bkey="det_lv"><td>5.5</td><td>Lãi vay ngân hàng trong TGXD</td><td class="basis-col">${fmtNum(opts.loan_ratio_pct ?? 70, 0)}% × X_bt × ${fmtNum(opts.loan_rate_yr_pct ?? 8.5, 2)}%/năm × ${fmtNum(opts.loan_months ?? 8, 1)} tháng</td><td class="num">${fmtNum((rates.k_lv ?? 0) * 100, 3)}%</td><td class="num">${fmtVnd(khd.laivay || 0)}</td></tr>
        </tbody>
      </table>
    </div>

    ${result.budget?.reconciliation ? (() => {
      const r = result.budget.reconciliation;
      return `
        <h3 class="budget-sec-title" style="color:#1d4ed8;">BẢNG ĐỐI CHIẾU PHÂN LOẠI TỪ BẢNG KÊ VTTB SANG DỰ TOÁN XD &amp; TB (TỜ TRÌNH 273/QLĐT 23/11/2026)</h3>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Khoản mục đối chiếu</th>
                <th>Nguồn từ Bảng kê VTTB</th>
                <th class="num">Giá trị VTTB Bảng kê</th>
                <th class="num">CP Lắp đặt / XD / TN / VC</th>
                <th class="num">Tổng hợp trong Dự toán</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Chi phí Xây dựng (XD)</strong></td>
                <td>Vật liệu điện [VL→XD] (${fmtVnd(r.bom_elec_vl)}) + Vật liệu XD Bảng II (${fmtVnd(r.bom_civil_total)})</td>
                <td class="num">${fmtVnd(r.xd_materials_total)}</td>
                <td class="num">${fmtVnd(r.xd_install_and_vc)}</td>
                <td class="num" style="color:#047857"><strong>${fmtVnd(r.xd_before_tax)}</strong></td>
              </tr>
              <tr>
                <td><strong>2. Chi phí Thiết bị (TB)</strong></td>
                <td>Thiết bị điện chính [TB] trong Bảng I (MBA, CSV, FCO, Tủ, AT, TI, Công tơ)</td>
                <td class="num">${fmtVnd(r.tb_materials_total)}</td>
                <td class="num">${fmtVnd(r.tb_install_test_vc)}</td>
                <td class="num" style="color:#1d4ed8"><strong>${fmtVnd(r.tb_before_tax)}</strong></td>
              </tr>
              <tr style="background:#dbeafe;font-weight:700">
                <td colspan="2">CỘNG ĐỐI CHIẾU (Bảng kê Điện ${fmtVnd(r.bom_elec_total)} + XD ${fmtVnd(r.bom_civil_total)})</td>
                <td class="num" style="color:#b45309">${fmtVnd(r.bom_grand_total)}</td>
                <td class="num">${fmtVnd(r.xd_install_and_vc + r.tb_install_test_vc)}</td>
                <td class="num" style="color:#047857">${fmtVnd(r.xd_before_tax + r.tb_before_tax)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    })() : ''}

    ${installTasks.length ? `
      <h3 class="budget-sec-title">BẢNG DỰ TOÁN CHI TIẾT NHÂN CÔNG LẮP ĐẶT, XÂY DỰNG, THÍ NGHIỆM &amp; MÁY THI CÔNG (TT37 / TT38/2026 / ĐM36 / TT05)</h3>
      <div class="budget-summary-grid" style="grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));margin-bottom:10px;">
        <div class="big-kpi">
          <label>Tổng ngày công lắp đặt &amp; XD</label>
          <div class="val" style="color:#b45309;font-size:18px">${fmtNum(instSum.total_mandays || 0, 2)} công</div>
          <div class="sub">${instSum.total_tasks || 0} đầu việc định mức EVNCPC</div>
        </div>
        <div class="big-kpi">
          <label>Chi phí Nhân công trực tiếp (NC)</label>
          <div class="val" style="color:#047857;font-size:18px">${fmtVnd(instSum.total_nc || 0)}</div>
          <div class="sub">Đơn giá TT37 (Nhóm 1–4 &amp; Kỹ sư TN)</div>
        </div>
        <div class="big-kpi">
          <label>Chi phí Máy thi công (MTC)</label>
          <div class="val" style="color:#1d4ed8;font-size:18px">${fmtVnd(instSum.total_mtc || 0)}</div>
          <div class="sub">Tổng ${fmtNum(instSum.total_shifts || 0, 2)} ca máy + thiết bị TN</div>
        </div>
        <div class="big-kpi">
          <label>Cước vận chuyển VTTB (TT38)</label>
          <div class="val" style="color:#7e22ce;font-size:18px">${fmtVnd(instSum.total_vc || 0)}</div>
          <div class="sub">XD: ${fmtVnd(instSum.total_vc_xd || 0)} | TB: ${fmtVnd(instSum.total_vc_tb || 0)}</div>
        </div>
      </div>

      <div class="table-scroll sticky-first">
        <table class="data-table">
          <thead>
            <tr>
              <th>STT</th>
              <th>Mã ĐM</th>
              <th>Nội dung công tác lắp đặt / xây dựng / thí nghiệm</th>
              <th>ĐVT</th>
              <th class="num">Khối lượng</th>
              <th class="num">Ngày công</th>
              <th class="num">Vật liệu phụ</th>
              <th class="num">Nhân công (NC)</th>
              <th class="num">Máy TC (MTC)</th>
              <th class="num">Tổng trực tiếp</th>
            </tr>
          </thead>
          <tbody>
            ${installTableRows}
            <tr style="background:#dbeafe;font-weight:800;font-size:12.5px">
              <td colspan="5">TỔNG CỘNG CHI PHÍ TRỰC TIẾP LẮP ĐẶT, XÂY DỰNG &amp; THÍ NGHIỆM (CHƯA GỒM GIÁN TIẾP 65% NC + 6% TNCT)</td>
              <td class="num" style="color:#b45309">${fmtNum(instSum.total_mandays || 0, 2)}</td>
              <td class="num">${fmtVnd(instSum.total_vlp || 0)}</td>
              <td class="num" style="color:#047857">${fmtVnd(instSum.total_nc || 0)}</td>
              <td class="num" style="color:#1d4ed8">${fmtVnd(instSum.total_mtc || 0)}</td>
              <td class="num" style="color:#047857">${fmtVnd(instSum.total_direct || 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    ` : ''}

    ${(() => {
      const tcfg = result.budget.transport_cfg || {};
      const vctcItems = result.budget.transport_vctc_items || [];
      const ca = tcfg.codes_active || {};
      const poleC = ca.pole || { haul_code: 'AM.33016', load_code: 'D1.3061/62', bracket: '>20 km' };
      const steelC = ca.steel || { haul_code: 'AM.23116', load_code: 'D1.3021/22', bracket: '>20 km' };
      const wireC = ca.wire || { haul_code: 'AM.23216', load_code: 'D1.3041/42', bracket: '>20 km' };
      const vctcC = ca.vctc || { code: 'VCTC-0', bracket: '0 m (không phát sinh)', active: false };
      return `
        <h3 id="budgetTransportSec" class="budget-sec-title" style="color:#7e22ce;">VẬN CHUYỂN VTTB — THÔNG SỐ ĐIỀU CHỈNH &amp; BẢNG TÍNH CƯỚC (VC-BD · VCtmk · VCTC · ĐẤT THỪA · HOTLINE)</h3>
        <div class="vc-cfg-card">
          <div class="vc-cfg-head">
            <strong style="color:#6d28d9;font-size:12.5px;display:inline-flex;align-items:center;gap:6px;">${icon('truck', 15)}Nhập thông số Vận chuyển (sửa là tính lại ngay Dự toán / TMĐT / lưu nháp / Excel ô vàng khớp 100%)</strong>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <span class="vc-code-pill" title="Mã ô tô AM đối chiếu TT36/2022/TT-BCT + TT38/2026/TT-BXD &amp; ĐG ĐP; bốc dỡ cột BT D1.3061/62 (TT36/2022/TT-BCT)">Cột: ${poleC.haul_code} (${poleC.load_code})</span>
              <span class="vc-code-pill" title="Mã ô tô AM đối chiếu TT36/2022/TT-BCT + TT38/2026/TT-BXD &amp; ĐG ĐP; bốc dỡ thép D1.3021/22 (TT36/2022/TT-BCT)">Thép/VCtmk: ${steelC.haul_code} (${steelC.load_code})</span>
              <span class="vc-code-pill" title="Mã ô tô AM đối chiếu TT36/2022/TT-BCT + TT38/2026/TT-BXD &amp; ĐG ĐP; bốc dỡ dây dẫn D1.3041/42 (TT36/2022/TT-BCT)">Dây: ${wireC.haul_code} (${wireC.load_code})</span>
              <span class="vc-code-pill" style="background:#fef3c7;color:#b45309;border-color:rgba(180,83,9,0.25);" title="Vận chuyển thủ công nhóm D1.1000 — Thông tư 36/2022/TT-BCT">VCTC: ${vctcC.bracket}</span>
            </div>
          </div>

          <div class="vc-cfg-section">
            <div class="vc-cfg-section-title">
              <span>1. Vận chuyển đường dài cơ giới (sheet VC-BD — mặc định 60 km; mã AM.* đối chiếu TT36/2022/TT-BCT + TT38/2026/TT-BXD &amp; bảng cước ĐP, bốc dỡ D1.30xx theo Thông tư 36/2022/TT-BCT)</span>
              <span style="font-size:11px;color:#475569;">Mốc hiện tại: <strong>${poleC.bracket}</strong></span>
            </div>
            <div class="vc-cfg-grid">
              <div class="field">
                <label>Cự ly đường dài XD (km)</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="haul_distance_km" data-dec="1" value="${fmtDecClean(tcfg.haul_distance_km ?? 60, 1)}" />
                <small>Ảnh hưởng mã AM.33011–16 / 23111–16 / 23211–16 &amp; cước XD, BT 3 mác.</small>
              </div>
              <div class="field">
                <label>Cự ly đường dài Thiết bị TB (km)</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="haul_distance_tb_km" data-dec="1" value="${fmtDecClean(tcfg.haul_distance_tb_km ?? 60, 1)}" />
                <small>Ảnh hưởng cước vận chuyển MBA, tủ hạ thế, FCO, CSV (sheet TB).</small>
              </div>
              <div class="field">
                <label>Loại đường (1–6)</label>
                <select class="vc-opt-sel" data-vckey="vc_road_type">
                  ${['1', '2', '3', '4', '5', '6'].map((rt) => `<option value="${rt}" ${String(tcfg.vc_road_type || '3') === rt ? 'selected' : ''}>Đường loại ${rt}</option>`).join('')}
                </select>
                <small>Ghi nhãn loại đường tuyến VC; hệ số nhân chỉnh ở ô kế bên.</small>
              </div>
              <div class="field">
                <label>Hệ số loại đường</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vc_road_coeff" data-dec="2" value="${fmtDecClean(tcfg.vc_road_coeff ?? 1, 2)}" />
                <small>Nhân trực tiếp cước vận chuyển cơ giới theo địa hình tuyến.</small>
              </div>
              <div class="field">
                <label>Hệ số non tải</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vc_underload_coeff" data-dec="2" value="${fmtDecClean(tcfg.vc_underload_coeff ?? 1, 2)}" />
                <small>Điều chỉnh cước khi xe không chở đủ tải trọng định mức.</small>
              </div>
              <div class="field">
                <label>Nơi đi (Kho / Bãi)</label>
                <input type="text" class="vc-opt-txt" data-vckey="vc_origin" value="${String(tcfg.vc_origin || 'Kho VTTB / Bãi cung ứng').replace(/"/g, '&quot;')}" />
                <small>Hiển thị trên bảng cước &amp; sheet Van_Chuyen Excel.</small>
              </div>
              <div class="field">
                <label>Nơi đến (Hiện trường)</label>
                <input type="text" class="vc-opt-txt" data-vckey="vc_destination" value="${String(tcfg.vc_destination || '').replace(/"/g, '&quot;')}" />
                <small>Mặc định theo địa điểm công trình, có thể nhập tên tuyến/thôn.</small>
              </div>
              <div class="field">
                <label>ĐG cước cột (đ/T·km) / Bốc dỡ</label>
                <div style="display:flex;gap:4px;">
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vc_pole_rate_km" data-dec="0" value="${fmtDecClean(tcfg.vc_pole_rate_km ?? 3800, 0)}" title="Đơn giá cước cột (đ/tấn·km)" />
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vc_pole_load_rate" data-dec="0" value="${fmtDecClean(tcfg.vc_pole_load_rate ?? 185000, 0)}" title="Phí bốc dỡ cột / cấu kiện BT D1.3061/62 (TT36/2022/TT-BCT) hoặc cẩu địa phương (đ/tấn)" />
                </div>
                <small class="vc-warn-hint">Mặc định app (chỉnh theo bảng cước địa phương / TT38/2026/TT-BXD).</small>
              </div>
            </div>
          </div>

          <div id="vcSecVctmk" class="vc-cfg-section">
            <div class="vc-cfg-section-title">
              <span>2. Giá cấu kiện thép mạ kẽm đến chân hiện trường (sheet VCtmk — định mức vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT)</span>
              <span style="font-size:11px;color:#047857;">Giá đến HTXL = <strong>${fmtVnd(tcfg.vctmk_unit_htxl || 0)}/tấn</strong> → Thành tiền: <strong>${fmtVnd(tcfg.vctmk_total || 0)}</strong></span>
            </div>
            <div class="vc-cfg-grid">
              <div class="field">
                <label>Cự ly VCtmk (km)</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vctmk_distance_km" data-dec="1" value="${fmtDecClean(tcfg.vctmk_distance_km ?? 60, 1)}" />
                <small>Cự ly vận chuyển xà thép mạ kẽm &amp; tiếp địa đến HTXL.</small>
              </div>
              <div class="field">
                <label>Đơn giá vận chuyển (đ/T·km)</label>
                <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vctmk_rate_km" data-dec="0" value="${fmtDecClean(tcfg.vctmk_rate_km ?? 2650, 0)}" />
                <small class="vc-warn-hint">Định mức vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT (định mức dự toán chuyên ngành lắp đặt đường dây tải điện và lắp đặt trạm biến áp); đơn giá tiền nhập/chỉnh theo địa phương/thực tế (mặc định 2.650).</small>
              </div>
              <div class="field">
                <label>Hệ số loại đường VCtmk</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vctmk_coeff" data-dec="2" value="${fmtDecClean(tcfg.vctmk_coeff ?? 1, 2)}" />
                <small>Hệ số tuyến đường trong công thức: Bốc dỡ + Cự ly × ĐG × Hệ số.</small>
              </div>
              <div class="field">
                <label>Phí bốc dỡ VCtmk (đ/tấn)</label>
                <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vctmk_load_fee" data-dec="0" value="${fmtDecClean(tcfg.vctmk_load_fee ?? 145000, 0)}" />
                <small>Bốc dỡ cấu kiện thép D1.3021/22 (Thông tư 36/2022/TT-BCT), đơn giá tiền chỉnh theo địa phương (mặc định 145.000).</small>
              </div>
            </div>
          </div>

          <div class="vc-cfg-section">
            <div class="vc-cfg-section-title">
              <span>3. Vận chuyển thủ công (sheet VCTC — nhóm D1.1000 Thông tư 36/2022/TT-BCT, mốc ≤100 / ≤300 / ≤500 / &gt;500 m) &amp; Đất đào thừa (AB.41433 / AB.42133 — TT38/2026/TT-BXD)</span>
              <span style="font-size:11px;color:#475569;">Đất thừa = đào − đắp = <strong>${fmtNum(tcfg.excess_soil_m3 || 0, 3)} m³</strong></span>
            </div>
            <div class="vc-cfg-grid">
              <div class="field">
                <label>Nhập cự ly VCTC (m)</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vctc_distance_m" data-dec="1" value="${fmtDecClean(tcfg.vctc_distance_m ?? 0, 1)}" />
                <small>Nhập &gt;0m để tính VCTC 12 nhóm VTTB; tự nhảy mốc ≤100/≤300/≤500/&gt;500m.</small>
              </div>
              <div class="field">
                <label>ĐG NC bốc dỡ VCTC (đ/tấn)</label>
                <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vctc_load_rate" data-dec="0" value="${fmtDecClean(tcfg.vctc_load_rate ?? 0, 0)}" />
                <small class="vc-warn-hint">Chưa có trong bản chắt lọc (mặc định 0 — nhập theo ĐG địa phương).</small>
              </div>
              <div class="field">
                <label>ĐG NC VCTC (đ/tấn·km)</label>
                <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vctc_haul_rate_km" data-dec="0" value="${fmtDecClean(tcfg.vctc_haul_rate_km ?? 0, 0)}" />
                <small class="vc-warn-hint">Chưa có trong bản chắt lọc (mặc định 0 — nhập để tính thành tiền VCTC).</small>
              </div>
              <div class="field">
                <label>Hao hụt VL / BT khi VCTC (%)</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vctc_loss_pct" data-dec="2" value="${fmtDecClean(tcfg.vctc_loss_pct ?? 0, 2)}" />
                <small class="vc-warn-hint">Nhân khối lượng VCTC × (1 + % hao hụt); chờ bổ sung tỷ lệ nguồn.</small>
              </div>
              <div class="field">
                <label>Cự ly đổ đất đào thừa (km)</label>
                <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="vc_soil_distance_km" data-dec="1" value="${fmtDecClean(tcfg.vc_soil_distance_km ?? 1, 1)}" />
                <small>Tự tách ≤1km mã AB.41433 &amp; tiếp &gt;1km (≤5km) mã AB.42133.</small>
              </div>
              <div class="field">
                <label>ĐG đất thừa AB.41433 (đ/m³)</label>
                <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vc_soil_rate_1km" data-dec="0" value="${fmtDecClean(tcfg.vc_soil_rate_1km ?? 0, 0)}" />
                <small class="vc-warn-hint">Ô tô 10T phạm vi ≤1000m — chưa có ĐG trong bản chắt lọc (nhập tay).</small>
              </div>
              <div class="field">
                <label>ĐG đất thừa AB.42133 (đ/m³·km)</label>
                <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vc_soil_rate_extra_km" data-dec="0" value="${fmtDecClean(tcfg.vc_soil_rate_extra_km ?? 0, 0)}" />
                <small class="vc-warn-hint">Tiếp cự ly ≤5km — chưa có ĐG trong bản chắt lọc (nhập tay).</small>
              </div>
              <div class="field">
                <label>ĐG VC VL bê tông (đ/T·km / Bốc dỡ)</label>
                <div style="display:flex;gap:4px;">
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vc_conc_rate_km" data-dec="0" value="${fmtDecClean(tcfg.vc_conc_rate_km ?? 2350, 0)}" title="Đơn giá VC vật liệu bê tông (đ/tấn·km)" />
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="vc_conc_load_rate" data-dec="0" value="${fmtDecClean(tcfg.vc_conc_load_rate ?? 110000, 0)}" title="Phí bốc dỡ vật liệu bê tông (đ/tấn)" />
                </div>
                <small>Áp cho vcbtl-100-4x6, vcbtm-150-2x4, vcbtm-200-1x2 theo KL móng.</small>
              </div>
            </div>
          </div>

          ${tcfg.hotline_enabled ? `
            <div class="vc-cfg-section" style="margin-bottom:0;">
              <div class="vc-cfg-section-title">
                <span>4. Di chuyển đội thi công Hotline (sheet VC hotline — ĐM dầu xe gàu 0,22 / xe chở người 0,155 lít/km)</span>
                <span style="font-size:11px;color:#047857;">Tổng dầu: <strong>${fmtNum(tcfg.hotline_diesel_liters || 0, 2)} lít</strong> · Thành tiền: <strong>${fmtVnd(tcfg.hotline_vc_total || 0)}</strong></span>
              </div>
              <div class="vc-cfg-grid">
                <div class="field">
                  <label>Cự ly di chuyển Hotline (km)</label>
                  <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="hotline_distance_km" data-dec="1" value="${fmtDecClean(tcfg.hotline_distance_km ?? 60, 1)}" />
                  <small>Quãng đường 1 chiều từ đội Hotline đến công trình.</small>
                </div>
                <div class="field">
                  <label>Số chiều (1 hoặc 2)</label>
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="hotline_trips" data-dec="0" value="${fmtDecClean(tcfg.hotline_trips ?? 2, 0)}" />
                  <small>Mặc định 2 chiều (đi &amp; về); tính vào khối A.5 Hotline.</small>
                </div>
                <div class="field">
                  <label>ĐM diesel xe gàu / xe người (lít/km)</label>
                  <div style="display:flex;gap:4px;">
                    <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="hotline_bucket_diesel_l_km" data-dec="3" value="${fmtDecClean(tcfg.hotline_bucket_diesel_l_km ?? 0.22, 3)}" title="Định mức diesel xe gàu (lít/km)" />
                    <input type="text" inputmode="decimal" class="vc-opt-inp" data-vckey="hotline_crew_diesel_l_km" data-dec="3" value="${fmtDecClean(tcfg.hotline_crew_diesel_l_km ?? 0.155, 3)}" title="Định mức diesel xe chở người (lít/km)" />
                  </div>
                  <small>Mặc định 0,22 &amp; 0,155 lít/km (chuẩn sheet VC hotline).</small>
                </div>
                <div class="field">
                  <label>Giá dầu diesel (đ/lít)</label>
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="hotline_diesel_price" data-dec="0" value="${fmtDecClean(tcfg.hotline_diesel_price ?? 0, 0)}" />
                  <small class="vc-warn-hint">Chưa có trong bản chắt lọc (mặc định 0 — nhập giá dầu hiện hành).</small>
                </div>
                <div class="field">
                  <label>Lệ phí cầu đường (VNĐ)</label>
                  <input type="text" inputmode="numeric" class="vc-opt-inp" data-vckey="hotline_toll_fee" data-dec="0" value="${fmtDecClean(tcfg.hotline_toll_fee ?? 0, 0)}" />
                  <small>Cộng trực tiếp vào chi phí di chuyển Hotline (XD!A.5).</small>
                </div>
              </div>
            </div>
          ` : ''}
        </div>

        ${transportItems.length ? `
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nhóm</th>
                  <th>Mã ĐM / Bốc dỡ</th>
                  <th>Nội dung vận chuyển</th>
                  <th>ĐVT</th>
                  <th class="num">Khối lượng</th>
                  <th class="num">Cự ly (km)</th>
                  <th class="num">Hệ số</th>
                  <th class="num">ĐG cước</th>
                  <th class="num">Bốc dỡ / Phí</th>
                  <th class="num">Thành tiền (VNĐ)</th>
                </tr>
              </thead>
              <tbody>
                ${transportItems.map((vc) => `
                  <tr>
                    <td><span class="badge ${vc.group === 'TB' ? 'badge-new' : (vc.group === 'HOTLINE' ? 'badge-warn' : 'badge-stock')}">${vc.group}</span></td>
                    <td style="font-family:var(--font-mono);font-size:11px;white-space:nowrap;"><strong>${vc.norm_code || '—'}</strong>${vc.load_code ? `<br/><small style="color:#64748b;">${vc.load_code}</small>` : ''}</td>
                    <td>${vc.name}${vc.note ? `<br/><small style="color:#64748b;">${vc.note}</small>` : ''}</td>
                    <td>${vc.unit || 'Tấn'}</td>
                    <td class="num">${fmtNum(vc.tons, 3)}</td>
                    <td class="num">${fmtNum(vc.km, vc.id === 'VC_THU_CONG' ? 3 : 1)}</td>
                    <td class="num">${fmtNum(vc.coeff ?? 1, 2)}</td>
                    <td class="num">${fmtVnd(vc.rate_km)}</td>
                    <td class="num">${fmtVnd(vc.load_unload)}</td>
                    <td class="num"><strong>${fmtVnd(vc.total)}</strong></td>
                  </tr>
                `).join('')}
                <tr style="background:#dbeafe;font-weight:800">
                  <td colspan="9">TỔNG CỘNG CƯỚC VẬN CHUYỂN TOÀN TRẠM (XD: ${fmtVnd(instSum.total_vc_xd || 0)} · TB: ${fmtVnd(instSum.total_vc_tb || 0)} · Hotline: ${fmtVnd(instSum.total_vc_hotline || 0)})</td>
                  <td class="num" style="color:#7e22ce">${fmtVnd(instSum.total_vc || 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ` : ''}

        ${vctcItems.length ? `
          <details class="budget-collapsible" style="margin-top:8px;" ${vctcC.active ? 'open' : ''}>
            <summary>
              <div class="norm-bar-title">
                <span>Chi tiết 12 nhóm Vận chuyển thủ công (VCTC) — Cự ly <strong>${fmtNum(tcfg.vctc_distance_m ?? 0, 1)} m</strong> (${vctcC.bracket})</span>
                <span class="norm-pill ${vctcC.active ? 'norm-pill-ok' : 'norm-pill-arch'}">Tổng KL: ${fmtNum(tcfg.vctc_total_tons || 0, 3)} T · ${fmtVnd(tcfg.vctc_total_cost || 0)}</span>
              </div>
              <span class="collapsible-caret">${icon('chevron-down', 13)}Xem bảng 12 nhóm</span>
            </summary>
            <div class="budget-collapsible-body">
              <div class="table-scroll table-auto-h">
                <table class="data-table" style="font-size:11.6px;">
                  <thead>
                    <tr><th>STT</th><th>Mốc</th><th>Nhóm vật liệu / cấu kiện VCTC</th><th class="num">KL gốc (T)</th><th class="num">KL + hao hụt</th><th class="num">Thành tiền</th><th>Nguồn khối lượng</th></tr>
                  </thead>
                  <tbody>
                    ${vctcItems.map((vi, idx) => `
                      <tr>
                        <td class="num">${idx + 1}</td>
                        <td style="font-family:var(--font-mono);">${vi.bracket}</td>
                        <td>${vi.name}</td>
                        <td class="num">${fmtNum(vi.tons, 3)}</td>
                        <td class="num">${fmtNum(vi.tons_with_loss, 3)}</td>
                        <td class="num"><strong>${fmtVnd(vi.total)}</strong></td>
                        <td style="color:#64748b;">${vi.source}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        ` : ''}
      `;
    })()}

    ${ptRows.length ? (() => {
      const ptBase = pt.base || {};
      const ptAsm = ptBase.assumptions || {};
      const cfs = Array.isArray(ptBase.cashflows) ? ptBase.cashflows : [];
      const waccVal = ptAsm.wacc_pct ?? 9.2;
      const yrsVal = ptAsm.years ?? 15;
      return `
        <h3 class="budget-sec-title" style="color:#b45309;">PHÂN TÍCH HIỆU QUẢ KINH TẾ - TÀI CHÍNH &amp; ĐỘ NHẠY DỰ ÁN (PTKTTC — ${yrsVal} NĂM, WACC = ${fmtNum(waccVal, 1)}%)</h3>
        <div class="pt-cfg-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong style="color:#b45309;font-size:12.5px;display:inline-flex;align-items:center;gap:6px;">${icon('settings', 14)}Giả thiết dòng tiền phân phối điện TBA (Chỉnh trực tiếp để cập nhật NPV / IRR / Excel PTKTTC)</strong>
            <span style="font-size:11.5px;color:#047857;">${ptAsm.kwh_source || ''}</span>
          </div>
          <div style="font-size:11.5px;color:#475569;margin-top:4px;line-height:1.55;">
            • <strong>Tổn thất điện năng MBA/năm:</strong> <strong style="color:#1e293b">${fmtNum(ptAsm.loss_kwh_yr || 0, 0)} kWh/năm</strong> (${fmtNum(ptAsm.loss_cost_yr_m || 0, 2)} Tr.đ/năm) |
            <strong>Biên phân phối gộp:</strong> <strong style="color:#1d4ed8">${fmtNum(ptAsm.margin_vnd_kwh || 190, 0)} đ/kWh</strong><br/>
            • <strong>Cơ sở Vốn ĐT:</strong> ${ptAsm.capex_basis || 'Tổng mức đầu tư TRƯỚC thuế VAT'} (<strong>${fmtNum(ptBase.capex_m || 0, 2)} Tr.đ</strong> trước VAT so với ${fmtNum((a.total_after_tax || 0) / 1e6, 2)} Tr.đ sau VAT).<br/>
            • <strong>Định nghĩa Tỷ số B/C:</strong> <code>${ptAsm.bc_definition || 'B/C = PV(Doanh thu) / [VĐT + PV(Chi phí)]'}</code>${ptBase.pv_benefits_m ? ` (= ${fmtNum(ptBase.pv_benefits_m, 1)} / ${fmtNum(ptBase.pv_costs_m, 1)} = <strong>${fmtNum(ptBase.bc_ratio, 3)}</strong>; lưu ý khác công thức <code>(NPV+VĐT)/VĐT</code> chỉ quy trên VĐT ròng).` : ''}<br/>
            • <strong>Nguồn giá điện:</strong> ${ptAsm.price_source || 'Giả định tham khảo; cập nhật theo biểu giá thực tế khu vực.'}
          </div>
          <div class="pt-cfg-grid">
            <div class="field"><label>Giá bán lẻ TB (đ/kWh)</label><input type="text" inputmode="decimal" class="pt-asm-inp" data-ptkey="ptkttc_sell_price" data-dec="0" value="${fmtDecClean(ptAsm.sell_price ?? 2150, 0)}" /></div>
            <div class="field"><label>Giá mua sỉ đầu TBA (đ/kWh)</label><input type="text" inputmode="decimal" class="pt-asm-inp" data-ptkey="ptkttc_buy_price" data-dec="0" value="${fmtDecClean(ptAsm.buy_price ?? 1960, 0)}" /></div>
            <div class="field"><label>Tăng trưởng SL (%/năm)</label><input type="text" inputmode="decimal" class="pt-asm-inp" data-ptkey="ptkttc_growth_pct" data-dec="2" value="${fmtDecClean(ptAsm.growth_pct ?? 2.8, 2)}" /></div>
            <div class="field"><label>Suất chiết khấu WACC (%)</label><input type="text" inputmode="decimal" class="pt-asm-inp" data-ptkey="ptkttc_wacc_pct" data-dec="2" value="${fmtDecClean(waccVal, 2)}" /></div>
            <div class="field"><label>Chi phí O&amp;M (% VĐT/năm)</label><input type="text" inputmode="decimal" class="pt-asm-inp" data-ptkey="ptkttc_om_pct" data-dec="2" value="${fmtDecClean(ptAsm.om_pct ?? 2.5, 2)}" /></div>
            <div class="field"><label>Vòng đời dự án (năm)</label><input type="text" inputmode="numeric" class="pt-asm-inp" data-ptkey="ptkttc_years" data-dec="0" value="${fmtDecClean(yrsVal, 0)}" /></div>
          </div>
        </div>

        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kịch bản phân tích (PTKTTC)</th>
                <th class="num">Vốn ĐT (Tr.đ)</th>
                <th class="num">Sản lượng năm 1 (kWh)</th>
                <th class="num">NPV (Tr.đ)</th>
                <th class="num">IRR (%)</th>
                <th class="num">Tỷ số B/C</th>
                <th class="num">Hoàn vốn (Thv)</th>
                <th>Đánh giá</th>
              </tr>
            </thead>
            <tbody>
              ${ptRows.map(([lbl, d], idx) => `
                <tr style="${idx === 0 ? 'background:#edf4ff;font-weight:700' : ''}">
                  <td>${lbl}</td>
                  <td class="num">${fmtNum(d.capex_m, 2)}</td>
                  <td class="num">${fmtNum(d.annual_kwh, 0)}</td>
                  <td class="num" style="color:${d.npv_m >= 0 ? '#047857' : '#dc2626'};font-weight:700">${fmtNum(d.npv_m, 1)}</td>
                  <td class="num">${fmtNum(d.irr_pct, 2)}%</td>
                  <td class="num">${fmtNum(d.bc_ratio, 3)}</td>
                  <td class="num">${d.payback_str}</td>
                  <td><span class="badge ${d.feasible ? 'badge-stock' : 'badge-new'}">${d.feasible ? 'KHẢ THI' : 'CẦN XEM XÉT'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        ${cfs.length ? `
          <h4 style="color:#1d4ed8;font-size:12.5px;margin:14px 0 6px;">BẢNG DÒNG TIỀN CHI TIẾT THEO NĂM — PHƯƠNG ÁN CƠ SỞ (Đơn vị: Triệu đồng)</h4>
          <div class="table-scroll sticky-first">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Năm</th>
                  <th class="num">VĐT (Tr.đ)</th>
                  <th class="num">Doanh thu bán điện</th>
                  <th class="num">Mua điện đầu vào</th>
                  <th class="num">Tổn thất MBA</th>
                  <th class="num">Vận hành O&amp;M</th>
                  <th class="num">Dòng tiền thuần (NCF)</th>
                  <th class="num">Lũy kế chưa CK</th>
                </tr>
              </thead>
              <tbody>
                ${cfs.map((cf) => `
                  <tr>
                    <td>${cf.year === 0 ? 'Năm 0' : `Năm ${cf.year}`}</td>
                    <td class="num">${fmtNum(cf.capex_m, 2)}</td>
                    <td class="num">${fmtNum(cf.revenue_m, 2)}</td>
                    <td class="num">${fmtNum(cf.buy_m, 2)}</td>
                    <td class="num">${fmtNum(cf.loss_m, 2)}</td>
                    <td class="num">${fmtNum(cf.om_m, 2)}</td>
                    <td class="num" style="color:${cf.ncf_m >= 0 ? '#047857' : '#dc2626'};font-weight:700">${fmtNum(cf.ncf_m, 2)}</td>
                    <td class="num" style="color:${cf.cum_m >= 0 ? '#047857' : '#b45309'}">${fmtNum(cf.cum_m, 2)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}
      `;
    })() : ''}
  `;

  // Wire Location & Wage Table controls (v2.13.0)
  el.querySelector('#selWageProvince')?.addEventListener('change', (e) => {
    if (!currentParams) currentParams = {};
    const nextProv = e.target.value;
    const provInfo = (catalogData?.wage_catalog?.provinces || []).find((p) => p.id === nextProv);
    currentParams.location_province = nextProv;
    currentParams.location_ward = provInfo?.default_ward || '';
    currentParams.location_subzone = 'east';
    currentParams.wage_region_manual = false;
    currentParams.wage_region = provInfo?.default_region || 'III';
    currentParams.labor_rate_overrides = {};
    runCalculation();
    showToast(`Đã đổi địa điểm xây dựng sang: ${provInfo?.name || nextProv}`);
  });

  el.querySelector('#selWageWard')?.addEventListener('change', (e) => {
    if (!currentParams) currentParams = {};
    const val = e.target.value;
    const customInp = el.querySelector('#inpWageWardCustom');
    if (val === '__custom__') {
      if (customInp) {
        customInp.style.display = 'block';
        customInp.focus();
      }
      return;
    }
    if (customInp) customInp.style.display = 'none';
    currentParams.location_ward = val;
    currentParams.wage_region_manual = false;
    runCalculation();
    showToast(`Đã cập nhật địa bàn: ${val}`);
  });

  const customWardInp = el.querySelector('#inpWageWardCustom');
  if (customWardInp) {
    const commitCustomWard = () => {
      if (!currentParams) currentParams = {};
      currentParams.location_ward = customWardInp.value.trim();
      if ((currentParams.location_province || 'quang_ngai') === 'quang_ngai') {
        currentParams.wage_region_manual = false;
      }
      runCalculation();
    };
    customWardInp.addEventListener('change', commitCustomWard);
    customWardInp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        commitCustomWard();
      }
    });
  }

  // v2.15.0: Vùng/Cột giá đã KHÓA theo xã/phường — đã bỏ hoàn toàn handler đổi tay #selWageRegion & #btnAutoWageRegion.

  el.querySelector('#selWageYear')?.addEventListener('change', (e) => {
    if (!currentParams) currentParams = {};
    currentParams.wage_year = parseInt(e.target.value, 10) || 2026;
    runCalculation();
    showToast(`Đã chuyển thời điểm áp dụng sang năm ${currentParams.wage_year}`);
  });

  el.querySelectorAll('.wage-rate-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      if (!currentParams) currentParams = {};
      const code = inp.dataset.nccode;
      if (!code) return;
      const rawStr = String(inp.value ?? '').trim();
      const ov = { ...(currentParams.labor_rate_overrides || {}) };
      if (!rawStr) {
        delete ov[code];
      } else {
        ov[code] = Math.max(0, Math.round(parseDec(rawStr, 0)));
      }
      currentParams.labor_rate_overrides = ov;
      runCalculation();
      showToast(rawStr ? `Đã sửa tay đơn giá ${code} = ${fmtVnd(ov[code])}/công` : `Đã bỏ sửa tay đơn giá ${code}`);
    });
  });

  el.querySelector('#btnResetLocalWages')?.addEventListener('click', () => {
    if (!currentParams) currentParams = {};
    currentParams.labor_rate_overrides = {};
    runCalculation();
    showToast('Đã khôi phục toàn bộ đơn giá nhân công về mặc định địa phương');
  });

  // Wire Mục 3 / Mục 4 quick buttons in Budget header
  el.querySelector('#btnOpenChangeLogBudget')?.addEventListener('click', openChangeLogPanel);
  el.querySelector('#btnOpenLegalBudget')?.addEventListener('click', openLegalPanel);
  el.querySelector('#btnLegalBannerView')?.addEventListener('click', openLegalPanel);

  // Wire annual wage table EXCEL export / import (primary UX for non-coders)
  el.querySelector('#btnExportWageExcelTpl')?.addEventListener('click', async () => {
    const yr = parseInt(currentParams?.wage_year, 10) || 2026;
    try {
      showToast('Đang tạo file Excel mẫu bảng lương (.xlsx)...');
      const blob = await apiDownloadWageExcelTemplate(yr, showToast);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Mau_BangLuong_QuangNgai_${yr}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Đã tải mẫu bảng lương Excel (.xlsx) — mở sửa ô vàng rồi bấm "Nạp bảng lương Excel (.xlsx)".`);
    } catch (err) {
      console.error(err);
      showToast('Lỗi tải mẫu bảng lương Excel: ' + (err.message || err));
    }
  });

  el.querySelector('#btnImportWageExcel')?.addEventListener('click', () => {
    const inp = document.getElementById('inpWageExcelFile');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });

  // Wire annual wage table JSON export / import / clear (advanced/technical)
  el.querySelector('#btnExportWageTpl')?.addEventListener('click', () => {
    const tpl = catalogData?.wage_catalog?.template_pack;
    if (!tpl) {
      showToast('Không tìm thấy dữ liệu mẫu bảng lương');
      return;
    }
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BangLuong_Mau_${tpl.meta?.province_id || 'quang_ngai'}_${tpl.meta?.year || 2026}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải file mẫu bảng lương (.json) — sửa meta.year, meta.doc_no & đơn giá rồi nạp lại khi có công bố năm mới!');
  });

  el.querySelector('#btnImportWageJson')?.addEventListener('click', () => {
    const inp = el.querySelector('#inpWageJsonFile');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });

  el.querySelector('#inpWageJsonFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const pack = JSON.parse(txt);
      if (!pack || typeof pack !== 'object' || !pack.meta || !pack.columns) {
        throw new Error('File JSON không đúng cấu trúc bảng lương (thiếu meta hoặc columns).');
      }
      const pYr = parseInt(pack.meta.year, 10);
      const pId = String(pack.meta.province_id || '').trim().toLowerCase();
      if (!pId || !Number.isFinite(pYr) || pYr < 2020 || pYr > 2100) {
        throw new Error('meta.province_id hoặc meta.year không hợp lệ.');
      }
      if (!String(pack.meta.doc_no || '').trim()) {
        throw new Error('Thiếu meta.doc_no (số hiệu văn bản công bố bảng lương).');
      }
      if (!currentParams) currentParams = {};
      const nextMap = { ...(currentParams.custom_wage_tables || {}) };
      const key = `${pId}_${pYr}`;
      nextMap[key] = pack;
      currentParams.custom_wage_tables = nextMap;
      try { localStorage.setItem('scad_custom_wage_tables_v1', JSON.stringify(nextMap)); } catch (_) {}
      currentParams.location_province = pId;
      currentParams.wage_year = pYr;
      currentParams.labor_rate_overrides = {};
      window._pendingWageImportCause = `Nạp bảng lương JSON năm ${pYr} theo ${pack.meta.short_doc || pack.meta.doc_no}`;
      runCalculation();
      showToast(`Đã nạp bảng lương năm ${pYr}: ${pack.meta.short_doc || pack.meta.doc_no}`);
    } catch (err) {
      console.error(err);
      showToast('Lỗi nạp bảng lương JSON: ' + (err.message || err));
    }
  });

  el.querySelector('#btnClearCustomWages')?.addEventListener('click', () => {
    if (!currentParams) currentParams = {};
    delete currentParams.custom_wage_tables;
    try { localStorage.removeItem('scad_custom_wage_tables_v1'); } catch (_) {}
    currentParams.wage_year = 2026;
    currentParams.labor_rate_overrides = {};
    runCalculation();
    showToast('Đã xóa bảng lương nạp tạm và quay về bảng chính thức năm 2026 (CV 4895/SXD-KTVL)');
  });

  // Wire norm version selector (B.3)
  el.querySelector('#selNormVersion')?.addEventListener('change', (e) => {
    if (!currentParams) currentParams = {};
    currentParams.norm_version = e.target.value;
    runCalculation();
    showToast(`Đã chuyển bộ định mức sang: ${e.target.selectedOptions?.[0]?.textContent || e.target.value}`);
  });

  // Wire Export / Import standardized Norm Template Excel (.xlsx)
  el.querySelector('#btnExportNormTpl')?.addEventListener('click', async () => {
    const vid = nmVid || 'tt38_2026_v1';
    try {
      showToast('Đang xuất file định mức mẫu chuẩn (.xlsx)...');
      const blob = await apiExportNormTemplate(vid, showToast);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DinhMuc_Mau_SubstationCAD3D_${vid}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Đã tải mẫu định mức: DinhMuc_Mau_SubstationCAD3D_${vid}.xlsx`);
      emitCelebrationBurst('#btnExportNormTpl');
    } catch (err) {
      console.error(err);
      showToast('Lỗi xuất mẫu định mức: ' + (err.message || err));
    }
  });
  el.querySelector('#btnImportNormExcel')?.addEventListener('click', () => {
    const inp = document.getElementById('normExcelInput');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });

  // Wire Chi phí khảo sát Phụ lục 02 live editable table (v2.15.0)
  const ensureSurveyItemsMutable = () => {
    if (!currentParams) currentParams = {};
    if (!Array.isArray(currentParams.survey_items) || !currentParams.survey_items.length) {
      const curItems = result.budget?.survey_cost?.items || [];
      currentParams.survey_items = structuredClone(curItems);
    }
    return currentParams.survey_items;
  };
  // Wire Chi phí khảo sát Phụ lục 02 live editable table (giữ giá trị âm/trống để Mục 1 chặn xuất rõ ràng)
  el.querySelectorAll('.ks-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const idx = parseInt(inp.dataset.ksidx, 10);
      const field = inp.dataset.ksfield;
      if (Number.isNaN(idx) || !field) return;
      const items = ensureSurveyItemsMutable();
      if (!items[idx]) return;
      if (field === 'name') {
        items[idx].name = inp.value.trim() || 'Hạng mục khảo sát';
      } else {
        const raw = String(inp.value ?? '').trim();
        if (raw === '') {
          items[idx][field] = '';
        } else {
          const parsed = parseDec(raw, NaN);
          items[idx][field] = Number.isFinite(parsed) ? parsed : raw;
        }
      }
      runCalculation();
    });
  });
  el.querySelectorAll('.ks-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.ksdel, 10);
      if (Number.isNaN(idx)) return;
      const items = ensureSurveyItemsMutable();
      items.splice(idx, 1);
      runCalculation();
      showToast('Đã xóa dòng chi phí khảo sát');
    });
  });
  el.querySelector('#btnAddKsRow')?.addEventListener('click', () => {
    const items = ensureSurveyItemsMutable();
    items.push({
      id: `ks_custom_${Date.now()}`,
      kind: 'person_day',
      name: 'Chi phí khảo sát bổ sung',
      people: 1,
      days: 1,
      unit_price: 0,
      vat_pct: 10,
      locked_kind: false,
    });
    runCalculation();
    showToast('Đã thêm dòng chi phí khảo sát mới');
  });
  el.querySelector('#btnResetKsDefault')?.addEventListener('click', () => {
    if (!currentParams) currentParams = {};
    delete currentParams.survey_items;
    runCalculation();
    showToast('Đã khôi phục 5 dòng chi phí khảo sát mặc định Phụ lục 02');
  });

  // Animate big KPI counters cleanly to exact target integer (Section D)
  const bigAct = el.querySelector('#bigKpiActive');
  const bigNew = el.querySelector('#bigKpiNew');
  const bigSav = el.querySelector('#bigKpiSave');
  if (bigAct && lastBigKpiVals.active !== null) bigAct.dataset.animVal = String(lastBigKpiVals.active);
  if (bigNew && lastBigKpiVals.allNew !== null) bigNew.dataset.animVal = String(lastBigKpiVals.allNew);
  if (bigSav && lastBigKpiVals.save !== null) bigSav.dataset.animVal = String(lastBigKpiVals.save);
  animateCounter(bigAct, a.total_after_tax, ' đ');
  animateCounter(bigNew, n.total_after_tax, ' đ');
  animateCounter(bigSav, result.budget.stock_savings, ' đ');
  lastBigKpiVals = { active: a.total_after_tax, allNew: n.total_after_tax, save: result.budget.stock_savings };

  // Flash pale-yellow (0.6s) on budget rows whose value just changed
  const nextVals = new Map();
  rows.forEach((r) => { if (r.bt !== null) nextVals.set(r.key, Math.round(r.at || 0)); });
  nextVals.set('total', Math.round(a.total_after_tax || 0));
  const detailCheck = {
    det_ks: tvd.ks, det_bcktkt: tvd.bcktkt, det_tttk: tvd.tttk, det_ttdt: tvd.ttdt,
    det_hsmt_tv: tvd.hsmt_tv?.total, det_hsmt_xl: tvd.hsmt_xl?.total, det_hsmt_tb: tvd.hsmt_tb?.total,
    det_gs_xd: tvd.gs_xd, det_gs_tb: tvd.gs_tb, det_gs_ks: tvd.gs_ks,
    det_bh: khd.bh, det_qt: khd.qt, det_kt: khd.kt, det_nt: khd.nt, det_lv: khd.laivay,
  };
  Object.entries(detailCheck).forEach(([k, v]) => nextVals.set(k, Math.round(v || 0)));
  if (lastBudgetRowVals.size > 0) {
    const changedEls = [];
    nextVals.forEach((val, key) => {
      if (lastBudgetRowVals.has(key) && lastBudgetRowVals.get(key) !== val) {
        const tr = el.querySelector(`tr[data-bkey="${key}"]`);
        if (tr) changedEls.push(tr);
      }
    });
    flashChangedRows(changedEls);
  }
  lastBudgetRowVals = nextVals;

  el.querySelectorAll('.tt38-opt-chk').forEach((chk) => {
    chk.addEventListener('change', () => {
      if (!currentParams) currentParams = {};
      currentParams[chk.dataset.ttkey] = chk.checked;
      runCalculation();
    });
  });

  el.querySelectorAll('.tt38-opt-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const key = inp.dataset.ttkey;
      const dec = Number(inp.dataset.dec || 2);
      const val = roundDec(Math.max(0, parseDec(inp.value, 0)), dec);
      inp.value = fmtDecClean(val, dec);
      if (!currentParams) currentParams = {};
      currentParams[key] = val;
      runCalculation();
    });
  });

  // Wire editable Transport (Vận chuyển) inputs in Budget tab -> sync sidebar + live recalc + draft save
  el.querySelectorAll('.vc-opt-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const key = inp.dataset.vckey;
      const dec = Number(inp.dataset.dec || 2);
      let val = roundDec(Math.max(0, parseDec(inp.value, 0)), dec);
      if (key === 'vc_road_coeff' || key === 'vc_underload_coeff' || key === 'vctmk_coeff') val = Math.max(0.1, val);
      if (key === 'hotline_trips') val = Math.max(1, Math.min(10, Math.round(val)));
      inp.value = fmtDecClean(val, dec);
      if (!currentParams) currentParams = {};
      currentParams[key] = val;
      // Sync matching quick sidebar inputs when edited from Budget tab
      const sideEl = document.getElementById(`inp_${key}`);
      if (sideEl) sideEl.value = fmtDecClean(val, dec);
      // If user edits main XD haul distance and VCtmk/TB distance previously matched, keep TB/VCtmk convenient? Only keep exact user edits; sync sidebar!
      runCalculation();
    });
  });
  el.querySelectorAll('.vc-opt-txt').forEach((inp) => {
    inp.addEventListener('change', () => {
      const key = inp.dataset.vckey;
      if (!currentParams) currentParams = {};
      currentParams[key] = inp.value.trim();
      runCalculation();
    });
  });
  el.querySelectorAll('.vc-opt-sel').forEach((sel) => {
    sel.addEventListener('change', () => {
      const key = sel.dataset.vckey;
      if (!currentParams) currentParams = {};
      currentParams[key] = sel.value;
      if (key === 'vc_road_type') currentParams.vctmk_road_type = sel.value;
      runCalculation();
    });
  });

  el.querySelectorAll('.pt-asm-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const key = inp.dataset.ptkey;
      const dec = Number(inp.dataset.dec || 2);
      let val = roundDec(Math.max(0, parseDec(inp.value, 0)), dec);
      if (key === 'ptkttc_years') val = Math.max(1, Math.min(40, Math.round(val)));
      if (key === 'ptkttc_wacc_pct') val = Math.max(0.5, Math.min(50, val));
      inp.value = fmtDecClean(val, dec);
      if (!currentParams) currentParams = {};
      currentParams[key] = val;
      runCalculation();
    });
  });
}

function renderSpecView(result) {
  const inp = result.inputs;
  const ls = result.load_summary;
  const e = result.electrical;
  const s = result.structural;
  const ptBase = result.budget?.ptkttc?.base;
  const instSum = result.budget?.install_summary || {};
  const vLabel = e.voltage_label || `${e.voltage_hv_kv}/${e.voltage_lv_kv}kV`;
  const el = document.getElementById('specContainer');

  const nm = result.norm_meta || result.budget?.norm_meta || {};
  el.innerHTML = `
    <div class="spec-doc">
      <h2>NỘI DUNG BIÊN CHẾ & THUYẾT MINH BCKTKT (GIỮ NGUYÊN ĐỊNH DẠNG FILE MẪU EVNCPC 2026)</h2>
      <div class="norm-spec-pill ${nm.is_stale || nm.is_latest === false ? 'warn' : ''}">
        ${icon('scale', 14)}
        <span>Định mức theo <strong>${nm.short_doc || 'TT38/2026/TT-BXD'}</strong> — dữ liệu cập nhật đến ngày <strong>${nm.updated_date_vn || '16/12/2026'}</strong> · Phiên bản: <strong>v${nm.app_version || '2.4.0'} / ${nm.version_id || 'tt38_2026_v1'}</strong>${nm.is_stale ? ' · Cảnh báo: quá 12 tháng chưa cập nhật!' : ''}</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 12px 0;padding:10px 12px;background:#fffbeb;border:1px solid rgba(250,204,21,0.35);border-radius:8px;">
        <div style="flex:1;min-width:260px;font-size:12.5px;color:var(--text-main);line-height:1.48;">
          ${icon('check-circle-2', 14)} <strong>Giữ nguyên 100% bố cục, font, bảng biểu, hình ảnh &amp; công thức của 02 file Word mẫu</strong> (Quyển I.1 — 70 trang &amp; Quyển I.2 — 11 trang).
          Các thông số TBA đã tính được tự động cập nhật; <mark style="background:#facc15;color:#111;padding:0 4px;border-radius:2px;font-weight:600;">các mục đặc thù thực tế (số quyết định, tuyến đường dây, địa hình/khí hậu, tiến độ, vận chuyển...)</mark> được <strong>bôi vàng sẵn</strong> để bạn kiểm tra và chỉnh sửa ngay trong Word.
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" onclick="window._dlDocx('tm1')">${icon('file-text', 13)}Tải TM1 — Giải pháp KT (.docx)</button>
          <button type="button" class="btn" onclick="window._dlDocx('tm2')">${icon('file-text', 13)}Tải TM2 — TCXD (.docx)</button>
          <button type="button" class="btn btn-success" onclick="window._dlDocx('zip')">${icon('package', 13)}Tải trọn bộ TM1 + TM2 (.zip)</button>
        </div>
      </div>
      <p><strong>Công trình:</strong> ${inp.project_name}</p>
      <p><strong>Tên trạm:</strong> ${inp.substation_name} | <strong>Số hiệu:</strong> ${inp.project_code} | <strong>Địa điểm:</strong> ${inp.location} | <strong>Năm:</strong> ${inp.design_year || 2026}</p>

      <h3>BIÊN CHẾ HỒ SƠ BÁO CÁO KINH TẾ – KỸ THUẬT (03 TẬP)</h3>
      <ul>
        <li><strong>TẬP I: THUYẾT MINH – TỔ CHỨC XÂY DỰNG</strong> (Quyển I.1: Thuyết minh các giải pháp kỹ thuật [11 Chương] &amp; Quyển I.2: Tổ chức xây dựng [7 Chương]).</li>
        <li><strong>TẬP II: CÁC BẢN VẼ</strong> (Bộ ${getActiveSheetList().length} tờ bản vẽ khổ A3 theo bộ 51 bản vẽ mẫu EVNCPC / PC Quảng Ngãi 1/2026: TBA-101..TBA-139D &amp; tờ bổ sung PL-xx).</li>
        <li><strong>TẬP III: DỰ TOÁN &amp; PHÂN TÍCH KINH TẾ – TÀI CHÍNH</strong> (Bộ dự toán Excel 21 sheet liên kết công thức sống + DM_HaoPhi_ChiTiet + 3 sheet Data gốc + PTKTTC).</li>
      </ul>

      <h3>QUYỂN I.1 — CHƯƠNG 1 &amp; 2: CƠ SỞ PHÁP LÝ 2025–2026, QUY MÔ &amp; DỰ BÁO PHỤ TẢI</h3>
      <ul>
        <li><strong>Cơ sở pháp lý (theo Hồ sơ mẫu EVNCPC/QNPC 2026):</strong> Luật Điện lực 61/2024/QH15, Luật Xây dựng 135/2025/QH15, NĐ 206–207–217/2026/NĐ-CP, NĐ 62/2025/NĐ-CP, <strong>NĐ 214/2025/NĐ-CP (04/8/2025)</strong>, <strong>NĐ 193/2026/NĐ-CP (01/6/2026)</strong>, <strong>TT 36–38/2026/TT-BXD (26/6/2026, hiệu lực 01/7/2026 — phương pháp chi phí, giá NC theo nhóm/ca máy PL IV &amp; định mức XD)</strong>, <strong>NĐ 206/2026/NĐ-CP</strong>, <strong>CV 4895/SXD-KTVL (01/7/2026, Quảng Ngãi — đơn giá nhân công theo NHÓM)</strong>, TT 36/2022/TT-BCT, TT 05/2023/TT-BCT, QCVN 26:2025/BCT (TT 51/2025/TT-BCT), VB 9225/BCT-TCNL (05/10/2011), CV 1000/VN-ĐL3 (02/3/2005), QĐ 178/QĐ-HĐTV EVNCPC, TCCS 01:2023/EVN, QĐ 2816/QĐ-EVNCPC (ATĐ). <em style="color:#b45309;">(Lưu ý: Khi lập hồ sơ cho địa phương/giai đoạn khác, cần rà lại bộ văn bản đơn giá xây dựng tương ứng đang có hiệu lực tại địa phương).</em></li>
        <li>Quy mô xây dựng: 01 TBA <strong>${e.mba_kva} kVA – ${vLabel}</strong> đấu nối tại cột ${inp.pole_number}, xuất tuyến ${inp.feeder_name}.</li>
        <li>Phụ tải tính toán: <strong>ΣPlđ = ${ls.sum_pld_kw} kW</strong> (Ksd=${ls.ksd}, Kđt=${ls.kdt}, Cosφ=${ls.cos_phi}) → <strong>Pmax Thiết kế = ${ls.p_max_formula_kw ?? ls.p_max_kw} kW</strong> (Đỉnh đồ thị 24h: SX Chính ${ls.p_max_profile_main_kw ?? '-'} kW / SX Thử ${ls.p_max_profile_trial_kw ?? '-'} kW) → <strong>Stt = ${ls.s_tt_kva} kVA</strong> → Chọn MBA ${e.mba_kva} kVA (mang tải <strong>${ls.load_pct}%</strong>).</li>
      </ul>

      <h3>QUYỂN I.1 — CHƯƠNG 3, 4, 5 &amp; 6: GIẢI PHÁP KỸ THUẬT, ĐẶC TÍNH VTTB (QĐ 178)</h3>
      <ul>
        <li><strong>Điều kiện tự nhiên (QCVN 02:2022/BXD):</strong> Áp lực gió W₀ = ${s.wind_pressure_dan} daN/m², hệ số khí động Cx = ${s.wind_drag_coeff ?? 1.2}, diện tích chắn gió thùng MBA = ${s.mba_wind_area_m2 ?? '-'} m², nhiệt độ thiết kế ${inp.ambient_temp_c || 45}°C, đường rò cách điện ≥ 31 mm/kV.</li>
        <li><strong>Phía trung áp (${vLabel}):</strong> Cầu chì tự rơi ${e.fco_code} (dây chảy ${e.fuse_code}), chống sét van ${e.la_code} (${e.la_mount === 'mba_lid' ? 'lắp trên nắp MBA qua giá TĐ-CSV L50x50x5' : 'lắp trên xà XSĐ-CSV'}), dây đồng bọc ${e.hv_cable_spec}, đấu nối ${inp.hotline_construction ? 'Hotline bằng cụm đấu rẽ CĐRB-50' : 'cắt điện công tác'}${s.approach_span?.enabled ? ` từ trụ gần nhất dài <strong>${s.approach_span.span_m}m</strong> (3×${s.approach_span.wire_code} = ${s.approach_span.wire_total_m}m, 06 chuỗi néo)` : ''}.</li>
        <li><strong>Phía hạ áp (${e.voltage_lv_kv}kV):</strong> I2đm = ${e.i2_dm_a}A (400V), dòng quá tải ngắn hạn MBA (×${e.overload_factor ?? 1.4}) Imax = ${e.i2_max_overload_a}A, Isc = ${e.i_sc_lv_ka}kA. Cáp đồng đơn lõi CXV 0,6kV: <strong>${e.lv_cable_spec}</strong> (tổng ${e.lv_total_cores || 4} sợi đơn, Icp = ${e.lv_cable_amp_total_a}A &gt; Imax). Tủ hạ thế KT (${e.cabinet_size_mm})mm IP55, <strong>AT-${e.mccb_a}A</strong> (≥ I2đm bảo vệ dòng làm việc liên tục định mức), 03 TI ${e.ti_ratio} cấp 0,5, thanh cái đồng ${e.busbar_spec}.</li>
        ${(() => {
          const lay = e.cabinet_layout || {};
          const clr = result.structural?.clearances || result.geometry?.clearances || {};
          if (!lay.cab_w_mm) return '';
          const reqTotalW = (lay.metering_bay_w_mm || 0) + (lay.total_wall_mm ?? 55) + (lay.required_dist_bay_w_mm || 0);
          const wCheck = lay.fits_width
            ? `<span style="color:var(--green,#10b981);font-weight:700">ĐẠT</span> (dư ${Math.abs(Math.round(lay.overflow_w_mm || 0))} mm)`
            : `<span style="color:var(--red,#ef4444);font-weight:700">THIẾU ${Math.ceil(lay.overflow_w_mm || 0)} mm</span> (đề xuất W ≥ ${lay.recommended_cab_w_mm} mm)`;
          const hCheck = lay.fits_height
            ? `<span style="color:var(--green,#10b981);font-weight:700">ĐẠT</span> (dư ${Math.abs(Math.round(lay.overflow_h_mm || 0))} mm)`
            : `<span style="color:var(--red,#ef4444);font-weight:700">THIẾU ${Math.ceil(lay.overflow_h_mm || 0)} mm</span> (đề xuất H ≥ ${lay.recommended_cab_h_mm} mm)`;
          const clrParts = [
            clr.hv_phase_spacing_mm != null ? `khoảng cách pha-pha ${clr.hv_phase_spacing_mm}mm (≥ ${clr.hv_phase_min_mm || 350}mm)` : null,
            clr.fco_to_mba_top_mm != null ? `FCO đến đỉnh sứ MBA ${clr.fco_to_mba_top_mm}mm` : null,
            clr.mba_to_pole_mm != null ? `vỏ MBA đến mặt cột ${clr.mba_to_pole_mm}mm` : null,
            clr.cab_to_mba_mm != null ? `nóc tủ HT đến đáy xà MBA ${clr.cab_to_mba_mm}mm` : null,
            clr.pole_to_footing_edge_mm != null ? `mép cột đến mép móng ${clr.pole_to_footing_edge_mm}mm` : null,
          ].filter(Boolean).join('; ');
          return `<li><strong>Kiểm tra lắp đặt Tủ hạ thế 1:1 &amp; Khoảng cách an toàn:</strong> Ngăn đo đếm W_đo = ${lay.metering_bay_w_mm}mm, ngăn phân phối W_pp = ${lay.dist_bay_w_mm}mm (tổng vách ${lay.total_wall_mm ?? 55}mm); AT tổng ${e.mccb_a}A (${lay.main_mccb_w_mm}×${lay.main_mccb_h_mm}mm) &amp; ${lay.branch_count} AT nhánh ${lay.branch_mccb_a}A (${lay.branch_mccb_w_mm}×${lay.branch_mccb_h_mm}mm, khe hở ${lay.actual_gap_mm}mm). Kiểm tra bề rộng (${lay.cab_w_mm}mm / yêu cầu ${reqTotalW}mm): ${wCheck}; chiều cao (${lay.cab_h_mm}mm / yêu cầu ${lay.required_h_mm}mm): ${hCheck}.${clrParts ? ` Khoảng cách an toàn lắp dựng: ${clrParts}.` : ''}</li>`;
        })()}
        <li><strong>Tổn hao MBA (TCCS 01:2023/EVN):</strong> Po = ${e.po_w}W, Pk = ${e.pk_w}W, Uk = ${e.uk_pct}%, độ ồn ≤ ${e.noise_db}dB, hiệu suất = ${e.efficiency_pct}%, tổn thất năm ${fmtNum(e.annual_loss_kwh, 0)} kWh/năm.</li>
      </ul>

      <h3>QUYỂN I.1 — CHƯƠNG 7, 8, 9, 10 &amp; 11: VTTB, PHỤ LỤC TÍNH TOÁN, BVMT &amp; ĐẤU THẦU</h3>
      <ul>
        <li><strong>Kết cấu &amp; Phụ lục Tiếp địa:</strong> Cột ${s.pole_spec.code} (cao ${s.pole_spec.length_m}m${s.pole_cap?.enabled ? ` + chụp đầu cột +${s.pole_cap.height_m}m` : ''}), thép mạ kẽm ${s.total_steel_galv_kg} kg (xà &amp; giá đỡ: ${s.crossarm_steel_kg ?? s.total_steel_galv_kg} kg + tiếp địa: ${s.grounding_steel_kg ?? 0} kg; chưa gồm ${s.rebar_fnd_kg ?? 0} kg cốt thép móng CB300), bê tông móng ${s.total_concrete_m3} m³, F_gió = ${s.f_wind_mba_dan} daN. Tiếp địa: <strong>${s.grounding.note}</strong>.</li>
        <li><strong>Bảo vệ môi trường &amp; Điện từ trường:</strong> Tuân thủ Luật BVMT 72/2020/QH14, NĐ 62/2025/NĐ-CP và TT 05/2021/TT-BCT (E ≤ 5 kV/m).</li>
        ${ptBase ? `<li><strong>Tổng mức đầu tư &amp; PTKTTC:</strong> TMĐT sau VAT <strong>${fmtVnd(result.budget.active.total_after_tax)}</strong> (Trước VAT dùng tính PTKTTC: <strong>${fmtNum(ptBase.capex_m, 2)} Tr.đ</strong> | Mua mới 100% sau VAT: ${fmtVnd(result.budget.all_new.total_after_tax)}) | Sản lượng năm 1: <strong>${fmtNum(ptBase.annual_kwh, 0)} kWh/năm</strong> (${ptBase.assumptions?.kwh_source || 'từ đồ thị 24h'}) | NPV = <strong>${fmtNum(ptBase.npv_m, 1)} Tr.đ</strong> | IRR = <strong>${fmtNum(ptBase.irr_pct, 2)}%</strong> | B/C (PV Lợi ích/PV Chi phí) = <strong>${fmtNum(ptBase.bc_ratio, 3)}</strong> | Thv = <strong>${ptBase.payback_str}</strong> → <strong>${ptBase.feasible ? 'KHẢ THI' : 'CẦN XEM XÉT'}</strong>.</li>` : ''}
      </ul>

      <h3>QUYỂN I.2 — TỔ CHỨC XÂY DỰNG (7 CHƯƠNG)</h3>
      <ul>
        <li><strong>Nhân lực &amp; Tiến độ:</strong> 01 tổ xây lắp (12 người), tổng định mức <strong>${fmtNum(instSum.total_mandays || 0, 2)} công</strong> &amp; <strong>${fmtNum(instSum.total_shifts || 0, 2)} ca máy</strong>, tiến độ hoàn thành trong 03 tuần (21 ngày).</li>
        <li><strong>Kho bãi, Vận chuyển &amp; An toàn điện:</strong> Kho kín 40m² / kho hở 80m² / bãi 100m² (TCXD 50/72); biện pháp đào móng theo cấp đất, dựng cột bằng cẩu 10T và tuân thủ Quy trình ATĐ QĐ 2816/QĐ-EVNCPC.</li>
      </ul>
    </div>
  `;
}

// --- EXPORTS & PREVIEWS (Mục 1 & Mục 5) ---
async function downloadBackendFile(endpoint, fallbackName, exportKind = 'excel') {
  const chk = await ensurePreflightOk(exportKind);
  if (!chk.ok) return;
  const params = chk.params;
  const btnExp = document.getElementById('btnExportMenu');
  btnExp?.classList.add('is-loading');
  EvnLoader.show('Đang xuất hồ sơ kỹ thuật EVNCPC', `Đang tạo tệp ${fallbackName}...`, 40);
  showToast('Đang xuất hồ sơ kỹ thuật...');
  try {
    const blob = await apiExportBinary(endpoint, params, showToast);
    EvnLoader.update('Hoàn tất tạo hồ sơ', fallbackName, 100);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackName;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống: ' + fallbackName);
    emitCelebrationBurst('#btnExportMenu');
  } catch (err) {
    console.error(err);
    if (err.preflightReport) {
      showPreflightModal(err.preflightReport, { onJump: jumpToField });
    } else {
      showToast('Lỗi xuất file: ' + (err.message || err));
    }
  } finally {
    btnExp?.classList.remove('is-loading');
    EvnLoader.hide();
  }
}

async function openExcelPreview() {
  const chk = await ensurePreflightOk('excel');
  if (!chk.ok) return;
  EvnLoader.show('Đang tạo xem trước Excel (21 sheet)', 'Đọc dữ liệu thực &amp; công thức từ workbook chuẩn...', 45);
  try {
    const pv = await apiPreviewExcel(chk.params, showToast);
    showPreviewModal(pv, {
      onDownload: () => downloadBackendFile('/api/export/excel', pv.filename || `DuToan_TBA_${currentResult?.electrical?.mba_kva || 400}kVA.xlsx`, 'excel'),
    });
  } catch (err) {
    console.error(err);
    if (err.preflightReport) {
      showPreflightModal(err.preflightReport, { onJump: jumpToField });
    } else {
      showToast('Lỗi xem trước Excel: ' + (err.message || err));
    }
  } finally {
    EvnLoader.hide();
  }
}

async function openDocxPreview(part = 'tm1') {
  const pCode = (part || 'tm1').toLowerCase();
  const chk = await ensurePreflightOk(`word_${pCode}`);
  if (!chk.ok) return;
  EvnLoader.show('Đang tạo xem trước Word', pCode === 'tm2' ? 'Đọc nội dung Thuyết minh 2 (TCXD)...' : 'Đọc nội dung Thuyết minh 1 (Giải pháp KT)...', 45);
  try {
    const pv = await apiPreviewDocx(chk.params, pCode, showToast);
    showPreviewModal(pv, {
      onDownload: () => window._dlDocx(pCode),
    });
  } catch (err) {
    console.error(err);
    if (err.preflightReport) {
      showPreflightModal(err.preflightReport, { onJump: jumpToField });
    } else {
      showToast('Lỗi xem trước Word: ' + (err.message || err));
    }
  } finally {
    EvnLoader.hide();
  }
}

let _toggleRightPanelFn = null;
let _budgetCounterTimer = null;
let _pendingNormToken = null;

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function initPanelResizers() {
  const ws = document.querySelector('.workspace');
  const leftPanel = document.querySelector('.panel-left');
  const rightPanel = document.querySelector('.panel-right');
  const resLeft = document.getElementById('resizerLeft');
  const resRight = document.getElementById('resizerRight');
  const btnLeft = document.getElementById('btnToggleLeft');
  const btnRight = document.getElementById('btnToggleRight');
  const btnHeaderRight = document.getElementById('btnToggleRightPanel');
  if (!ws || !leftPanel || !rightPanel || !resLeft || !resRight) return;

  const syncHeaderRightBtn = () => {
    if (!btnHeaderRight) return;
    const isOpen = window.innerWidth <= 1280
      ? rightPanel.classList.contains('drawer-open')
      : !rightPanel.classList.contains('collapsed');
    btnHeaderRight.classList.toggle('is-active', isOpen);
    btnHeaderRight.setAttribute('aria-expanded', String(isOpen));
    btnHeaderRight.title = isOpen ? 'Thu gọn bảng Kết quả bên phải' : 'Mở lại bảng Kết quả bên phải';
  };

  const DEFAULT_LEFT = window.innerWidth <= 1280 ? 308 : 346;
  const DEFAULT_RIGHT = 304;
  let lastLeftW = parseInt(localStorage.getItem('scad_left_w_v5') || String(DEFAULT_LEFT), 10) || DEFAULT_LEFT;
  let lastRightW = parseInt(localStorage.getItem('scad_right_w_v5') || String(DEFAULT_RIGHT), 10) || DEFAULT_RIGHT;
  let rafId = null;

  const notifyResize = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      if (scene3d) scene3d.resize();
      if (cadZoomMode === 'fit' && document.getElementById('view2d')?.classList.contains('active')) {
        applyCadZoomUI();
      }
    });
  };

  const getVarPx = (cssVar, fallback) => {
    const raw = ws.style.getPropertyValue(cssVar) || getComputedStyle(ws).getPropertyValue(cssVar);
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : fallback;
  };

  const setLeftWidth = (w, save = true, animated = false) => {
    const collapsed = w <= 10;
    const maxAllowed = window.innerWidth <= 1280 ? 320 : 680;
    const clamped = collapsed ? 0 : Math.max(250, Math.min(maxAllowed, Math.round(w)));
    const curW = leftPanel.classList.contains('collapsed') ? 0 : getVarPx('--left-w', DEFAULT_LEFT);
    if (!collapsed) {
      leftPanel.classList.remove('collapsed');
      lastLeftW = clamped;
      if (save) localStorage.setItem('scad_left_w_v5', String(clamped));
    }
    if (btnLeft) btnLeft.innerHTML = icon(collapsed ? 'chevron-right' : 'chevron-left', 13);
    if (animated) {
      animatePanelWidth(
        ws, '--left-w', curW, clamped,
        () => {
          leftPanel.classList.toggle('collapsed', collapsed);
          notifyResize();
        }
      );
    } else {
      stopPanelAnimation('--left-w');
      ws.style.setProperty('--left-w', `${clamped}px`);
      leftPanel.classList.toggle('collapsed', collapsed);
      notifyResize();
    }
  };

  const setRightWidth = (w, save = true, animated = false) => {
    const collapsed = w <= 10;
    const clamped = collapsed ? 0 : Math.max(260, Math.min(500, Math.round(w)));
    const curW = rightPanel.classList.contains('collapsed') ? 0 : getVarPx('--right-w', DEFAULT_RIGHT);
    if (!collapsed) {
      rightPanel.classList.remove('collapsed');
      lastRightW = clamped;
      if (save) localStorage.setItem('scad_right_w_v5', String(clamped));
    }
    if (btnRight) btnRight.innerHTML = icon(collapsed ? 'chevron-left' : 'chevron-right', 13);
    if (animated && window.innerWidth > 1280) {
      animatePanelWidth(
        ws, '--right-w', curW, clamped,
        () => {
          rightPanel.classList.toggle('collapsed', collapsed);
          syncHeaderRightBtn();
          notifyResize();
        }
      );
      if (!collapsed) syncHeaderRightBtn();
    } else {
      stopPanelAnimation('--right-w');
      ws.style.setProperty('--right-w', `${clamped}px`);
      rightPanel.classList.toggle('collapsed', collapsed);
      syncHeaderRightBtn();
      notifyResize();
    }
  };

  _toggleRightPanelFn = () => {
    if (window.innerWidth <= 1280) {
      const opening = !rightPanel.classList.contains('drawer-open');
      if (opening) rightPanel.classList.remove('collapsed');
      rightPanel.classList.toggle('drawer-open', opening);
      syncHeaderRightBtn();
      return;
    }
    const isCollapsed = rightPanel.classList.contains('collapsed') || getVarPx('--right-w', DEFAULT_RIGHT) <= 10;
    rightPanel.classList.remove('drawer-open');
    setRightWidth(isCollapsed ? (lastRightW || DEFAULT_RIGHT) : 0, false, true);
  };
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1280 && rightPanel.classList.contains('drawer-open')) {
      rightPanel.classList.remove('drawer-open');
    }
    syncHeaderRightBtn();
  });

  // Restore saved widths (instant on boot)
  setLeftWidth(lastLeftW, false, false);
  setRightWidth(lastRightW, false, false);

  const attachDrag = (handle, side) => {
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.resizer-toggle')) return;
      e.preventDefault();
      stopPanelAnimation(side === 'left' ? '--left-w' : '--right-w');
      handle.setPointerCapture(e.pointerId);
      handle.classList.add('dragging');
      document.body.classList.add('is-resizing');

      const onMove = (ev) => {
        if (side === 'left') {
          const newW = ev.clientX;
          setLeftWidth(newW < 110 ? 0 : newW, true, false);
        } else {
          const newW = window.innerWidth - ev.clientX;
          setRightWidth(newW < 110 ? 0 : newW, true, false);
        }
      };
      const onUp = () => {
        handle.classList.remove('dragging');
        document.body.classList.remove('is-resizing');
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });

    handle.addEventListener('dblclick', (e) => {
      if (e.target.closest('.resizer-toggle')) return;
      if (side === 'left') {
        const isCol = leftPanel.classList.contains('collapsed') || getVarPx('--left-w', DEFAULT_LEFT) <= 10;
        setLeftWidth(isCol ? (lastLeftW || DEFAULT_LEFT) : 0, false, true);
      } else {
        const isCol = rightPanel.classList.contains('collapsed') || getVarPx('--right-w', DEFAULT_RIGHT) <= 10;
        setRightWidth(isCol ? (lastRightW || DEFAULT_RIGHT) : 0, false, true);
      }
    });
  };

  attachDrag(resLeft, 'left');
  attachDrag(resRight, 'right');

  btnLeft?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLeftWidth(leftPanel.classList.contains('collapsed') ? (lastLeftW || DEFAULT_LEFT) : 0, false, true);
  });
  btnRight?.addEventListener('click', (e) => {
    e.stopPropagation();
    setRightWidth(rightPanel.classList.contains('collapsed') ? (lastRightW || DEFAULT_RIGHT) : 0, false, true);
  });
}

// --- INIT ---
async function initApp() {
  hydrateIcons();
  installTapFeedback();
  initSparkleFX();
  initInputSpotlight();
  initEvnBackdrop();
  initPanelResizers();
  // Init 3D viewport
  const canvasHost = document.getElementById('canvas3d');
  scene3d = new SubstationScene3D(canvasHost, (partInfo) => {
    const card = document.getElementById('inspectCard');
    if (!partInfo) {
      card.classList.remove('show');
      return;
    }
    document.getElementById('insCat').textContent = partInfo.category || 'CHI TIẾT 3D';
    document.getElementById('insTitle').textContent = partInfo.title || '';
    document.getElementById('insCode').textContent = partInfo.code || '';
    document.getElementById('insSpecs').textContent = partInfo.specs || '';
    card.classList.add('show');
  });

  // Load EVN catalog & presets (auto-switches to Pyodide WASM on static Netlify deploy)
  EvnLoader.show('Đang khởi tạo dữ liệu Trạm Biến Áp', 'Tải danh mục thiết bị & bộ định mức EVNCPC...', 28);
  try {
    catalogData = await apiGetCatalog();
    EvnLoader.update('Đang dựng mô hình & tính toán', 'Áp dụng thông số chuẩn EVNCPC...', 68);
  } catch (err) {
    EvnLoader.hide(true);
    throw err;
  }

  const kvaSel = document.getElementById('inp_mba_kva');
  catalogData.mba_kvas.forEach((k) => {
    const opt = document.createElement('option');
    opt.value = String(k);
    opt.textContent = `${k} kVA`;
    kvaSel.appendChild(opt);
  });

  const presetSel = document.getElementById('presetSelect');
  const presetBtn = document.getElementById('presetPickerBtn');
  const presetText = document.getElementById('presetPickerText');
  const presetMenu = document.getElementById('presetPickerMenu');
  const presetHintEl = document.getElementById('presetFullHint');
  const updatePresetHint = (key) => {
    const pr = catalogData.presets[key];
    if (!pr) return;
    if (presetText) presetText.textContent = pr.preset_label;
    if (presetBtn) presetBtn.title = pr.preset_label;
    if (presetHintEl) {
      presetHintEl.textContent = `${pr.substation_name} · ${pr.mba_kva}kVA-${pr.voltage_hv_kv}/0,4kV · ${pr.pole_type}`;
    }
    presetMenu?.querySelectorAll('.preset-opt').forEach((optBtn) => {
      const isAct = optBtn.dataset.presetKey === key;
      optBtn.classList.toggle('active', isAct);
      const chk = optBtn.querySelector('.preset-chk');
      if (chk) chk.style.visibility = isAct ? 'visible' : 'hidden';
    });
  };
  const closePresetMenu = () => {
    if (!presetMenu) return;
    presetMenu.classList.add('hidden');
    presetBtn?.setAttribute('aria-expanded', 'false');
  };
  const requestSwitchPreset = (nextKey) => {
    if (!nextKey || nextKey === activePresetKey) {
      closePresetMenu();
      return;
    }
    closePresetMenu();
    if (isProjectDirty()) {
      const prevKey = activePresetKey || Object.keys(catalogData.presets)[0];
      presetSel.value = prevKey;
      showConfirmDialog({
        title: 'Có thay đổi chưa nhấn Lưu',
        message: 'Bạn đã sửa thông số so với lần Lưu gần nhất. Đổi cấu hình mẫu sẽ ghi đè cấu hình hiện tại.',
        okText: 'Đổi mẫu (bỏ sửa đổi)',
        altText: 'Lưu JSON & Đổi mẫu',
        onAlt: () => {
          document.getElementById('btnSaveJson')?.click();
          loadPresetByKey(nextKey);
        },
        onOk: () => loadPresetByKey(nextKey),
      });
    } else {
      loadPresetByKey(nextKey);
    }
  };
  Object.values(catalogData.presets).forEach((pr) => {
    const opt = document.createElement('option');
    opt.value = pr.preset_id;
    opt.textContent = pr.preset_label;
    opt.title = pr.preset_label;
    presetSel.appendChild(opt);
    if (presetMenu) {
      const item = document.createElement('button');
      item.type = 'button';
      item.role = 'option';
      item.className = 'preset-opt';
      item.dataset.presetKey = pr.preset_id;
      item.innerHTML = `<span style="flex:1;min-width:0;">${pr.preset_label}</span><span class="preset-chk" style="color:#1d4ed8;visibility:hidden;">${icon('check', 14)}</span>`;
      item.addEventListener('click', () => requestSwitchPreset(pr.preset_id));
      presetMenu.appendChild(item);
    }
  });
  presetBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = presetMenu?.classList.contains('hidden');
    if (willOpen && presetMenu) {
      presetMenu.classList.remove('hidden');
      presetBtn.setAttribute('aria-expanded', 'true');
      animatePopoverIn(presetMenu);
    } else {
      closePresetMenu();
    }
  });
  document.addEventListener('click', (e) => {
    if (presetMenu && !e.target.closest('.preset-picker')) closePresetMenu();
  });
  const loadPresetByKey = async (key) => {
    const pr = catalogData.presets[key];
    if (!pr) return;
    activePresetKey = key;
    presetSel.value = key;
    presetSel.title = pr.preset_label;
    updatePresetHint(key);
    document.getElementById('inspectCard').classList.remove('show');
    populateForm(pr);
    savedCheckpointSnap = JSON.stringify(readFormToParams());
    await runCalculation();
    saveDraftToLocal(readFormToParams(), true);
    showToast('Đã nạp cấu hình: ' + pr.substation_name);
  };
  presetSel.addEventListener('change', () => requestSwitchPreset(presetSel.value));

  // Bind input listeners
  [...TEXT_FIELDS, ...NUM_FIELDS, ...SELECT_FIELDS, ...CHECK_FIELDS].forEach((k) => {
    const el = document.getElementById(`inp_${k}`);
    if (!el) return;
    el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
      if (k === 'use_inventory_stock' && currentParams?.item_overrides) {
        // Khi người dùng bật/tắt công tắc tổng tồn kho bên trái -> xóa cờ override is_stock lẻ để đồng bộ
        Object.keys(currentParams.item_overrides).forEach((id) => {
          delete currentParams.item_overrides[id].is_stock;
        });
      }
      if (k === 'station_type' || k === 'pole_type' || k === 'pole_custom_length_m' || k === 'foundation_auto') {
        syncStationPoleControls(k === 'station_type' || (k === 'pole_type' && document.getElementById('inp_station_type')?.value === 'treo_cot_sat'));
      }
      if (k === 'foundation_type') {
        // Khi người dùng đổi chủng loại móng thủ công -> tắt tự động đề xuất để giữ lựa chọn tay
        const autoChk = document.getElementById('inp_foundation_auto');
        if (autoChk) autoChk.checked = false;
      }
      if (k === 'haul_distance_km') {
        // Khi sửa nhanh cự ly đường dài ở sidebar, đồng bộ cả TB & VCtmk nếu chưa tách riêng
        const newKm = roundDec(Math.max(0, parseDec(el.value, 60)), 1);
        if (currentParams) {
          const prevKm = Number(currentParams.haul_distance_km ?? 60);
          if (currentParams.haul_distance_tb_km === undefined || Math.abs(Number(currentParams.haul_distance_tb_km) - prevKm) < 0.01) {
            currentParams.haul_distance_tb_km = newKm;
          }
          if (currentParams.vctmk_distance_km === undefined || Math.abs(Number(currentParams.vctmk_distance_km) - prevKm) < 0.01) {
            currentParams.vctmk_distance_km = newKm;
          }
        }
      }
      if (k === 'pole_cap_enabled' || k === 'has_approach_span' || k === 'pole_cap_height_m') {
        syncConditionalSubBoxes();
      }
      scheduleRecalc();
    });
  });
  const capPresetEl = document.getElementById('inp_pole_cap_preset');
  const capHeightEl = document.getElementById('inp_pole_cap_height_m');
  if (capPresetEl && capHeightEl) {
    capPresetEl.addEventListener('change', () => {
      if (capPresetEl.value !== 'custom') {
        capHeightEl.value = capPresetEl.value;
        scheduleRecalc();
      } else {
        capHeightEl.focus();
      }
    });
  }

  document.getElementById('btnAddLoad').addEventListener('click', () => {
    const params = readFormToParams();
    params.loads.push({ name: 'Động cơ / Phụ tải mới', unit: 'Máy', qty: 1, p_dm_kw: 25, hours_main: '7-11, 13-17', hours_trial: '7-10, 13-16' });
    renderLoadEditor(params.loads);
    scheduleRecalc();
  });

  document.getElementById('btnOpenLoadProfile')?.addEventListener('click', () => {
    const tabBtn = document.querySelector('.nav-tab[data-tab="viewLoadProfile"]');
    if (tabBtn) tabBtn.click();
  });

  document.getElementById('btnUseRecFoundation')?.addEventListener('click', () => {
    const autoChk = document.getElementById('inp_foundation_auto');
    if (autoChk) autoChk.checked = true;
    syncStationPoleControls(false);
    scheduleRecalc();
    showToast('Đã đặt lại đúng chủng loại móng đề xuất theo chiều cao & kiểu cột');
  });

  document.getElementById('btnJumpTransport')?.addEventListener('click', () => {
    const tabBtn = document.querySelector('.nav-tab[data-tab="viewBudget"]');
    if (tabBtn) tabBtn.click();
    setTimeout(() => {
      document.getElementById('budgetTransportSec')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  });

  // Navigation Tabs with Motion transitions (3D keeps canvas mounted, opacity only!)
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      const pane = document.getElementById(targetId);
      if (!pane || btn.classList.contains('active')) return;
      document.querySelectorAll('.nav-tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.view-pane').forEach((v) => {
        resetPaneInlineStyles(v);
        v.classList.remove('active');
      });
      btn.classList.add('active');
      btn.blur();
      moveTabIndicator(btn);
      pane.classList.add('active');
      if (scene3d) scene3d.setActive(targetId === 'view3d');
      animateTabEnter(pane, targetId === 'view3d');
      if (targetId === 'view3d' && scene3d) scene3d.resize();
      if (targetId === 'view2d') {
        render2DSheet();
        requestAnimationFrame(applyCadZoomUI);
      }
      if (targetId === 'viewBudget' && currentResult?.budget) {
        clearTimeout(_budgetCounterTimer);
        _budgetCounterTimer = setTimeout(() => {
          const bg = currentResult?.budget;
          if (!bg || !document.getElementById('viewBudget')?.classList.contains('active')) return;
          animateCounter(document.getElementById('bigKpiActive'), bg.active.total_after_tax, ' đ', 0, 0.72);
          animateCounter(document.getElementById('bigKpiNew'), bg.all_new.total_after_tax, ' đ', 0, 0.72);
          animateCounter(document.getElementById('bigKpiSave'), bg.stock_savings, ' đ', 0, 0.72);
        }, 130);
      }
    });
  });

  // 2D Sub-tabs (event delegation for dynamic 2026 sample sheets) + Paper Theme + Vector Zoom
  document.getElementById('cadSheetStrip')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-sheet]');
    if (!btn) return;
    activeSheet2D = btn.dataset.sheet;
    render2DSheet();
  });
  document.getElementById('btnCadPrevSheet')?.addEventListener('click', () => {
    const sheets = getActiveSheetList();
    if (!sheets.length) return;
    const i = Math.max(0, sheets.findIndex((s) => s.key === activeSheet2D));
    activeSheet2D = sheets[(i - 1 + sheets.length) % sheets.length].key;
    render2DSheet();
  });
  document.getElementById('btnCadNextSheet')?.addEventListener('click', () => {
    const sheets = getActiveSheetList();
    if (!sheets.length) return;
    const i = Math.max(0, sheets.findIndex((s) => s.key === activeSheet2D));
    activeSheet2D = sheets[(i + 1) % sheets.length].key;
    render2DSheet();
  });
  document.getElementById('btnCadPaper').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const cycle = { paper: 'bw', bw: 'dark', dark: 'paper' };
    cadPaperTheme = cycle[cadPaperTheme] || 'paper';
    if (cadPaperTheme === 'paper') {
      btn.innerHTML = `${icon('file', 13)}<span>Nền giấy A3</span>`;
    } else if (cadPaperTheme === 'bw') {
      btn.innerHTML = `${icon('printer', 13)}<span>In đen trắng</span>`;
    } else {
      btn.innerHTML = `${icon('moon', 13)}<span>Nền tối CAD</span>`;
    }
    render2DSheet();
  });
  document.getElementById('btnCadZoomIn').addEventListener('click', () => {
    cadZoomMode = 'manual';
    cadZoom = Math.min(2.0, +(cadZoom + 0.15).toFixed(2));
    applyCadZoomUI();
  });
  document.getElementById('btnCadZoomOut').addEventListener('click', () => {
    cadZoomMode = 'manual';
    cadZoom = Math.max(0.45, +(cadZoom - 0.15).toFixed(2));
    applyCadZoomUI();
  });
  document.getElementById('btnCadZoomFit')?.addEventListener('click', () => {
    cadZoomMode = 'fit';
    applyCadZoomUI();
  });
  document.getElementById('btnCadZoomReset').addEventListener('click', () => {
    cadZoomMode = 'manual';
    cadZoom = 1.0;
    applyCadZoomUI();
  });
  window.addEventListener('resize', () => {
    if (cadZoomMode === 'fit' && document.getElementById('view2d')?.classList.contains('active')) {
      applyCadZoomUI();
    }
  });

  // 2D Fullscreen Toggle
  const btnCadFs = document.getElementById('btnCadFullscreen');
  const pane2d = document.getElementById('view2d');
  btnCadFs?.addEventListener('click', () => {
    pane2d?.classList.toggle('is-fullscreen');
    const isFs = pane2d?.classList.contains('is-fullscreen');
    btnCadFs.innerHTML = isFs
      ? `${icon('minimize-2', 13)}<span>Thoát MH</span>`
      : `${icon('maximize-2', 13)}<span>Toàn MH</span>`;
    if (cadZoomMode === 'fit') requestAnimationFrame(applyCadZoomUI);
  });

  // Camera Preset Select, Reset & 3D Screenshot Toolbar
  const camSel = document.getElementById('camPresetSelect');
  const applyCamPreset = (preset) => {
    if (camSel) camSel.value = preset;
    scene3d?.setCameraPreset(preset);
    if (preset === 'subsurface') document.getElementById('togXray')?.classList.add('on');
    if (preset === 'cabinet') document.getElementById('togDoor')?.classList.add('on');
  };
  camSel?.addEventListener('change', () => applyCamPreset(camSel.value));
  document.getElementById('btnResetCamera3d')?.addEventListener('click', () => applyCamPreset('iso'));
  document.getElementById('btnCapturePngTop')?.addEventListener('click', () => {
    scene3d.capturePNG(`TBA_${currentResult?.electrical?.mba_kva || 400}kVA_3D.png`);
    showToast('Đã chụp ảnh góc nhìn 3D (.png)!');
  });
  document.getElementById('btnCapturePngMenu')?.addEventListener('click', () => {
    scene3d.capturePNG(`TBA_${currentResult?.electrical?.mba_kva || 400}kVA_3D.png`);
    showToast('Đã chụp ảnh góc nhìn 3D (.png)!');
  });

  // Quick Save, Export Dropdown, More Dropdown, Right Drawer Toggle
  document.getElementById('toastClose')?.addEventListener('click', () => {
    const t = document.getElementById('toast');
    if (t) {
      clearTimeout(t._t);
      animateToastOut(t, () => t.classList.remove('show'));
    }
  });
  document.getElementById('btnQuickSave')?.addEventListener('click', quickSaveNow);

  const btnExpMenu = document.getElementById('btnExportMenu');
  const expDropdown = document.getElementById('exportDropdown');
  const btnMoreMenu = document.getElementById('btnMoreMenu');
  const moreDropdown = document.getElementById('moreDropdown');

  btnExpMenu?.addEventListener('click', (e) => {
    e.stopPropagation();
    moreDropdown?.classList.add('hidden');
    const willOpen = expDropdown?.classList.contains('hidden');
    expDropdown?.classList.toggle('hidden');
    if (willOpen && expDropdown) animatePopoverIn(expDropdown);
  });
  btnMoreMenu?.addEventListener('click', (e) => {
    e.stopPropagation();
    expDropdown?.classList.add('hidden');
    const willOpen = moreDropdown?.classList.contains('hidden');
    moreDropdown?.classList.toggle('hidden');
    if (willOpen && moreDropdown) animatePopoverIn(moreDropdown);
  });
  document.addEventListener('click', (e) => {
    if (expDropdown && !e.target.closest('.export-menu-wrap')) {
      expDropdown.classList.add('hidden');
    }
    if (moreDropdown && !e.target.closest('.more-menu-wrap')) {
      moreDropdown.classList.add('hidden');
    }
  });
  expDropdown?.querySelectorAll('.exp-item').forEach((b) => {
    b.addEventListener('click', () => expDropdown.classList.add('hidden'));
  });
  moreDropdown?.querySelectorAll('.exp-item').forEach((b) => {
    if (b.id === 'btnToggleSparkleFx') return;
    b.addEventListener('click', () => moreDropdown.classList.add('hidden'));
  });
  document.getElementById('btnToggleSparkleFx')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const active = toggleSparkle();
    showToast(active ? 'Đã bật hiệu ứng nút & con chuột lung linh!' : 'Đã tắt hiệu ứng lung linh (giữ giao diện tĩnh)');
    if (active) emitCelebrationBurst('#btnMoreMenu');
  });

  const rightPanelEl = document.querySelector('.panel-right');
  document.getElementById('btnToggleRightPanel')?.addEventListener('click', () => {
    if (_toggleRightPanelFn) {
      _toggleRightPanelFn();
      return;
    }
    if (!rightPanelEl) return;
    const opening = !rightPanelEl.classList.contains('drawer-open');
    if (opening) rightPanelEl.classList.remove('collapsed');
    rightPanelEl.classList.toggle('drawer-open', opening);
  });
  document.getElementById('btnCloseRightDrawer')?.addEventListener('click', () => {
    rightPanelEl?.classList.remove('drawer-open');
    const hdrBtn = document.getElementById('btnToggleRightPanel');
    if (hdrBtn) {
      hdrBtn.classList.remove('is-active');
      hdrBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // Norm Template Excel Import / Validation / Diff Preview Modal
  const normModal = document.getElementById('normDiffModal');
  const normModalBox = normModal?.querySelector('.modal-box');
  const normBody = document.getElementById('normDiffModalBody');
  const normFootNote = document.getElementById('normDiffFootNote');
  const btnConfirmNorm = document.getElementById('btnConfirmNormDiff');
  const closeNormModal = () => {
    normModal?.classList.add('hidden');
    _pendingNormToken = null;
  };
  document.getElementById('btnCloseNormDiffModal')?.addEventListener('click', closeNormModal);
  document.getElementById('btnCancelNormDiff')?.addEventListener('click', closeNormModal);
  normModal?.addEventListener('click', (e) => {
    if (e.target === normModal) closeNormModal();
  });

  document.getElementById('normExcelInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file || !normModal || !normBody) return;
    showToast(`Đang kiểm tra cấu trúc & đối chiếu file ${file.name}...`);
    try {
      const baseVid = currentResult?.norm_meta?.version_id || '';
      const res = await apiPreviewNormExcel(file, baseVid, showToast);
      if (!res.ok) {
        _pendingNormToken = null;
        if (btnConfirmNorm) btnConfirmNorm.style.display = 'none';
        if (normFootNote) normFootNote.textContent = 'File không hợp lệ — chưa có thay đổi nào được áp dụng.';
        const errs = res.errors || ['File không đúng định mức mẫu chuẩn.'];
        normBody.innerHTML = `
          <div class="norm-err-box">
            <strong style="display:inline-flex;align-items:center;gap:6px;">${icon('alert-octagon', 15)}Từ chối nhập file: phát hiện ${errs.length} lỗi</strong>
            <ul>${errs.map((msg) => `<li>${escHtml(msg)}</li>`).join('')}</ul>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);">
            Hãy bấm <strong>Xuất file định mức mẫu (.xlsx)</strong> để tải file chuẩn, chỉ chỉnh sửa các ô nền vàng nhạt (đã mở khóa) rồi nhập lại.
          </div>
        `;
      } else {
        _pendingNormToken = res.commit_token;
        if (btnConfirmNorm) {
          btnConfirmNorm.style.display = 'inline-flex';
          btnConfirmNorm.disabled = false;
        }
        const sum = res.summary || {};
        const diffs = Array.isArray(res.diff) ? res.diff : [];
        if (normFootNote) {
          normFootNote.textContent = `Giữ nguyên phiên bản cũ (${escHtml(res.base_version_id)}) để quay lui bất kỳ lúc nào.`;
        }
        const diffHtml = diffs.length > 0 ? `
          <div class="table-scroll" style="max-height:46vh;margin-top:4px;">
            <table class="data-table norm-diff-table" style="font-size:12px;">
              <thead>
                <tr>
                  <th style="width:17%;">Sheet</th>
                  <th style="width:23%;">Mục / Khóa thay đổi</th>
                  <th style="width:30%;">Giá trị cũ (${escHtml(res.base_version_id)})</th>
                  <th style="width:30%;">Giá trị mới (${escHtml(res.new_version_id)})</th>
                </tr>
              </thead>
              <tbody>
                ${diffs.map((d) => `
                  <tr>
                    <td><code>${escHtml(d.sheet)}</code></td>
                    <td><strong>${escHtml(d.label)}</strong><br/><small style="color:var(--text-dim);">${escHtml(d.key)}</small></td>
                    <td class="diff-old">${escHtml(d.old_val)}</td>
                    <td class="diff-new">${escHtml(d.new_val)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="norm-ok-note">${icon('info', 15)}Không có ô số liệu hay căn cứ nào khác biệt so với bản gốc (${escHtml(res.base_version_id)}). Bạn vẫn có thể xác nhận để lưu thành bản sao phiên bản mới.</div>
        `;
        normBody.innerHTML = `
          <div class="norm-diff-meta">
            <div><small>Mã phiên bản mới</small><strong>${escHtml(sum.version_id)}</strong></div>
            <div><small>Số hiệu văn bản</small><strong>${escHtml(sum.short_doc)}</strong></div>
            <div><small>Ban hành / Hiệu lực</small><strong>${escHtml(sum.issued_date)} · ${escHtml(sum.effective_date)}</strong></div>
            <div><small>Ngày cập nhật dữ liệu</small><strong>${escHtml(sum.updated_date)}</strong></div>
            <div><small>Số ô thay đổi</small><strong style="color:#047857;">${diffs.length} ô</strong></div>
          </div>
          <div class="norm-ok-note">${icon('check-circle-2', 15)}Đã kiểm tra đạt đủ 5 sheet chuẩn, mã mẫu hợp lệ, mốc tăng dần, số không âm và căn cứ đầy đủ.</div>
          ${diffHtml}
        `;
      }
      normModal.classList.remove('hidden');
      if (normModalBox) animatePopoverIn(normModalBox);
    } catch (err) {
      console.error(err);
      showToast('Lỗi đọc file Excel định mức: ' + (err.message || err));
    }
  });

  btnConfirmNorm?.addEventListener('click', async () => {
    if (!_pendingNormToken) return;
    btnConfirmNorm.disabled = true;
    try {
      const committed = await apiCommitNormPack(_pendingNormToken, showToast);
      const newVid = committed.norm_meta?.version_id;
      const newShort = committed.norm_meta?.short_doc || newVid;
      const whereTxt = committed.storage === 'disk'
        ? 'đã ghi vào engine/norms/ & CHANGELOG.md'
        : 'đã lưu vào bộ nhớ trình duyệt (localStorage)';
      closeNormModal();
      if (!currentParams) currentParams = {};
      if (newVid) currentParams.norm_version = newVid;
      await runCalculation();
      saveDraftToLocal(readFormToParams(), true);
      showToast(`Đã áp dụng định mức mới ${newShort} (${newVid}) — ${whereTxt}!`);
      emitCelebrationBurst('#toast');
    } catch (err) {
      btnConfirmNorm.disabled = false;
      console.error(err);
      showToast('Lỗi lưu phiên bản định mức: ' + (err.message || err));
    }
  });

  // Sidebar Param Search + Jump Pills + Collapse All + Per-Section / All Defaults Reset
  const searchInp = document.getElementById('paramSearch');
  const normSearch = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  searchInp?.addEventListener('input', () => {
    const q = normSearch(searchInp.value.trim());
    document.querySelectorAll('.panel-left-scroll details.section').forEach((sec) => {
      const items = sec.querySelectorAll('.field, .check-row');
      let anyMatch = false;
      items.forEach((it) => {
        if (!q) {
          it.classList.remove('field-hidden');
          anyMatch = true;
        } else {
          const hit = normSearch(it.textContent).includes(q);
          it.classList.toggle('field-hidden', !hit);
          if (hit) anyMatch = true;
        }
      });
      if (q && anyMatch) sec.open = true;
      sec.style.display = (!q || anyMatch || normSearch(sec.querySelector('summary')?.textContent).includes(q)) ? '' : 'none';
    });
  });

  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = document.getElementById(btn.dataset.jump);
      if (!sec) return;
      sec.open = true;
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  const btnToggleAll = document.getElementById('btnToggleAllSecs');
  btnToggleAll?.addEventListener('click', () => {
    const secs = [...document.querySelectorAll('.panel-left-scroll details.section')];
    const allOpen = secs.every((s) => s.open);
    secs.forEach((s) => { s.open = !allOpen; });
    btnToggleAll.innerHTML = `${icon('chevrons-up-down', 12)}${allOpen ? 'Mở hết' : 'Thu gọn'}`;
  });

  document.querySelectorAll('[data-reset-sec]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const secNum = Number(btn.dataset.resetSec);
      const basePreset = catalogData?.presets?.[activePresetKey || Object.keys(catalogData.presets)[0]];
      if (!basePreset) return;
      showConfirmDialog({
        title: `Khôi phục mặc định Mục ${secNum}`,
        message: `Khôi phục toàn bộ thông số trong Mục ${secNum} về giá trị mặc định của "${basePreset.substation_name}"?`,
        okText: 'Khôi phục mục này',
        onOk: () => {
          const merged = readFormToParams();
          (SECTION_FIELDS[secNum] || []).forEach((f) => {
            if (f in basePreset) merged[f] = structuredClone(basePreset[f]);
          });
          populateForm(merged);
          runCalculation();
          showToast(`Đã khôi phục mặc định Mục ${secNum}`);
        },
      });
    });
  });

  document.getElementById('btnResetAllDefaults')?.addEventListener('click', () => {
    const key = activePresetKey || Object.keys(catalogData.presets)[0];
    const basePreset = catalogData?.presets?.[key];
    if (!basePreset) return;
    showConfirmDialog({
      title: 'Khôi phục mặc định toàn bộ cấu hình',
      message: `Đưa toàn bộ thông số về cấu hình gốc của "${basePreset.substation_name}" và xóa thay đổi nháp trên máy?`,
      okText: 'Khôi phục tất cả',
      onOk: () => {
        localStorage.removeItem(AUTOSAVE_KEY);
        loadPresetByKey(key);
      },
    });
  });

  window.addEventListener('beforeunload', (e) => {
    if (isProjectDirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  document.getElementById('btnCloseInspect').addEventListener('click', () => {
    document.getElementById('inspectCard').classList.remove('show');
  });

  // 3D Simulation Toggles (Lucide Icons)
  document.getElementById('togTheme').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = scene3d.state.theme === 'day' ? 'studio' : 'day';
    scene3d.setState({ theme: next });
    btn.classList.toggle('on', next === 'studio');
    btn.innerHTML = next === 'studio'
      ? `${icon('moon', 13)}<span>CAD Tối</span>`
      : `${icon('sun', 13)}<span>Nền Ngày</span>`;
  });
  document.getElementById('togXray').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.xray;
    scene3d.setState({ xray: next });
    btn.classList.toggle('on', next);
  });
  document.getElementById('togDoor').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.doorOpen;
    scene3d.setState({ doorOpen: next });
    btn.classList.toggle('on', next);
  });
  document.getElementById('togFco').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.fcoClosed;
    scene3d.setState({ fcoClosed: next });
    btn.classList.toggle('on', next);
    btn.classList.toggle('danger-off', !next);
    btn.innerHTML = next
      ? `${icon('zap', 13)}<span>FCO: ĐÓNG</span>`
      : `${icon('unlock', 13)}<span>FCO: CẮT</span>`;
    showToast(next ? 'Đã đóng cầu chì tự rơi FCO — Có điện xuống MBA' : 'Đã cắt FCO bằng sào cách điện — Ngừng cấp điện MBA');
  });
  document.getElementById('togFlow').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.powerFlow;
    scene3d.setState({ powerFlow: next });
    btn.classList.toggle('on', next);
  });
  document.getElementById('togThermal').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.thermalMode;
    scene3d.setState({ thermalMode: next });
    btn.classList.toggle('on', next);
  });
  document.getElementById('togDims').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.showDimensions;
    scene3d.setState({ showDimensions: next });
    btn.classList.toggle('on', next);
  });
  document.getElementById('togSafety').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.showSafetyZone;
    scene3d.setState({ showSafetyZone: next });
    btn.classList.toggle('on', next);
  });
  document.getElementById('togContext').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = !scene3d.state.showContext;
    scene3d.setState({ showContext: next });
    btn.classList.toggle('on', next);
  });

  // Undo / Redo, Save (Ctrl+S), 3D Camera Views (1-8, R)
  document.getElementById('btnUndo')?.addEventListener('click', undoChange);
  document.getElementById('btnRedo')?.addEventListener('click', redoChange);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      quickSaveNow();
      return;
    }
    if (e.key === 'Escape') {
      document.getElementById('importModal')?.classList.add('hidden');
      document.getElementById('helpModal')?.classList.add('hidden');
      document.getElementById('confirmModal')?.classList.add('hidden');
      document.getElementById('normDiffModal')?.classList.add('hidden');
      _pendingNormToken = null;
      document.getElementById('exportDropdown')?.classList.add('hidden');
      document.getElementById('moreDropdown')?.classList.add('hidden');
      document.getElementById('presetPickerMenu')?.classList.add('hidden');
      document.getElementById('presetPickerBtn')?.setAttribute('aria-expanded', 'false');
      document.getElementById('view2d')?.classList.remove('is-fullscreen');
      document.getElementById('viewLoadProfile')?.classList.remove('is-fullscreen');
      const b2 = document.getElementById('btnCadFullscreen');
      if (b2) b2.innerHTML = `${icon('maximize-2', 13)}<span>Toàn MH</span>`;
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoChange();
    } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      redoChange();
    } else if (document.getElementById('view3d')?.classList.contains('active')) {
      const camOrder = ['iso', 'front', 'side', 'top', 'hv_top', 'mba', 'cabinet', 'subsurface'];
      if (e.key >= '1' && e.key <= '8') {
        const p = camOrder[Number(e.key) - 1];
        const sel = document.getElementById('camPresetSelect');
        if (sel) sel.value = p;
        scene3d?.setCameraPreset(p);
      } else if (e.key.toLowerCase() === 'r') {
        const sel = document.getElementById('camPresetSelect');
        if (sel) sel.value = 'iso';
        scene3d?.setCameraPreset('iso');
      }
    }
  });

  // Help Modal (with Motion scale 0.96 -> 1 + fade)
  const helpModal = document.getElementById('helpModal');
  document.getElementById('btnHelp')?.addEventListener('click', () => {
    helpModal?.classList.remove('hidden');
    if (helpModal) animatePopoverIn(helpModal.querySelector('.modal-box'));
  });
  document.getElementById('btnCloseHelpModal')?.addEventListener('click', () => helpModal?.classList.add('hidden'));
  helpModal?.addEventListener('click', (e) => { if (e.target === helpModal) helpModal.classList.add('hidden'); });

  // File Importer Modal & Samples
  const fileInput = document.getElementById('fileInput');
  const importModal = document.getElementById('importModal');
  const importDropzone = document.getElementById('importDropzone');
  const importLog = document.getElementById('importResultLog');

  const handleImportedFile = async (f) => {
    if (!f) return;
    if (importLog) {
      importLog.innerHTML = `${icon('loader-2', 13, 'spin-icon')} Đang phân tích file <strong>${f.name}</strong> (${Math.max(1, Math.round(f.size / 1024))} KB)...`;
    }
    showToast('Đang phân tích file: ' + f.name);
    try {
      const data = await apiImportFile(f, (msg) => {
        if (importLog) importLog.textContent = msg;
        showToast(msg);
      });
      populateForm(data.inputs);
      commitHistorySnapshot(readFormToParams());
      applyResult(data);
      const msg = `Nhập thành công "${f.name}": ${data.inputs.substation_name} — ${data.electrical.mba_kva} kVA (${data.load_summary?.rows?.length || 0} nhóm phụ tải, ΣPlđ = ${data.load_summary?.sum_pld_kw || 0} kW).`;
      if (importLog) importLog.innerHTML = `<span style="color:#047857;display:inline-flex;align-items:center;gap:6px;">${icon('check-circle-2', 14)}${msg}</span>`;
      showToast('Nhập dữ liệu thiết kế thành công!');
    } catch (err) {
      console.error(err);
      if (importLog) importLog.innerHTML = `<span style="color:#b91c1c;display:inline-flex;align-items:center;gap:6px;">${icon('alert-octagon', 14)}Lỗi đọc file "${f.name}": ${err.message || err}</span>`;
      showToast(err.message || 'Lỗi đọc file');
    }
  };

  document.getElementById('btnImportFile')?.addEventListener('click', () => {
    importModal?.classList.remove('hidden');
    if (importModal) animatePopoverIn(importModal.querySelector('.modal-box'));
  });
  document.getElementById('btnCloseImportModal')?.addEventListener('click', () => {
    importModal?.classList.add('hidden');
  });
  importModal?.addEventListener('click', (e) => {
    if (e.target === importModal) importModal.classList.add('hidden');
  });

  if (importDropzone) {
    ['dragenter', 'dragover'].forEach((evt) => {
      importDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        importDropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      importDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        importDropzone.classList.remove('dragover');
      });
    });
    importDropzone.addEventListener('drop', (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (f) handleImportedFile(f);
    });
  }

  fileInput?.addEventListener('change', async () => {
    if (!fileInput.files.length) return;
    await handleImportedFile(fileInput.files[0]);
    fileInput.value = '';
  });

  document.getElementById('btnDownloadSampleJson')?.addEventListener('click', () => {
    const sample = readFormToParams();
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Mau_HoSo_TBA_${currentResult?.electrical?.mba_kva || 400}kVA.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (importLog) importLog.innerHTML = `<span style="color:#1d4ed8;display:inline-flex;align-items:center;gap:6px;">${icon('file-text', 14)}Đã tải file mẫu .JSON — bạn có thể chỉnh sửa và kéo thả lại vào đây để kiểm tra.</span>`;
  });

  document.getElementById('btnTestDemoImport')?.addEventListener('click', async () => {
    const demo = structuredClone(readFormToParams());
    demo.substation_name = 'TBA TEST IMPORT 560KVA';
    demo.project_name = 'Xây dựng mới TBA 560kVA-22/0,4kV Nhà máy Vật liệu mẫu (Kiểm thử Import)';
    demo.mba_kva = 560;
    demo.auto_select_mba = false;
    demo.loads = [
      { name: 'Máy ép gạch thủy lực', unit: 'Máy', qty: 3, p_dm_kw: 90, hours_main: '6-11, 13-17', hours_trial: '7-10, 13-16', purpose: 'SX', main_pct: 85, trial_pct: 55 },
      { name: 'Trạm trộn & băng tải', unit: 'Hệ', qty: 1, p_dm_kw: 140, hours_main: '6-10, 13-16', hours_trial: '7-9, 13-15', purpose: 'SX', main_pct: 85, trial_pct: 55 },
      { name: 'Chiếu sáng & văn phòng', unit: 'Hệ', qty: 1, p_dm_kw: 25, hours_main: '0-6, 18-24', hours_trial: '0-6, 22-24', purpose: 'SH', main_pct: 85, trial_pct: 55 },
    ];
    const demoFile = new File([JSON.stringify(demo, null, 2)], 'Mau_TBA_560kVA_Demo.json', { type: 'application/json' });
    await handleImportedFile(demoFile);
  });

  // Exporters & Previews (Mục 1 & Mục 5)
  document.getElementById('btnPreviewExcel')?.addEventListener('click', openExcelPreview);
  document.getElementById('btnPreviewDocx1')?.addEventListener('click', () => openDocxPreview('tm1'));
  document.getElementById('btnPreviewDocx2')?.addEventListener('click', () => openDocxPreview('tm2'));
  document.getElementById('btnOpenChangeLogMenu')?.addEventListener('click', openChangeLogPanel);
  document.getElementById('btnOpenLegalMenu')?.addEventListener('click', openLegalPanel);

  // Wage Excel file input handler (global hidden input #inpWageExcelFile)
  document.getElementById('inpWageExcelFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    EvnLoader.show('Đang kiểm tra file Excel bảng lương', `Phân tích từng ô của ${file.name}...`, 40);
    try {
      const res = await apiPreviewWageExcel(file, showToast);
      EvnLoader.hide();
      showWageExcelImportModal(res, {
        onApply: (pack, summary) => {
          if (!currentParams) currentParams = {};
          const pId = String(pack?.meta?.province_id || 'quang_ngai').toLowerCase();
          const pYr = parseInt(pack?.meta?.year, 10) || 2027;
          const nextMap = { ...(currentParams.custom_wage_tables || {}) };
          nextMap[`${pId}_${pYr}`] = pack;
          currentParams.custom_wage_tables = nextMap;
          try { localStorage.setItem('scad_custom_wage_tables_v1', JSON.stringify(nextMap)); } catch (_) {}
          currentParams.location_province = pId;
          currentParams.wage_year = pYr;
          currentParams.labor_rate_overrides = {};
          window._pendingWageImportCause = `Nạp bảng lương Excel năm ${pYr} theo ${summary?.doc_no || pack?.meta?.doc_no || ''}`;
          runCalculation();
          showToast(`Đã nạp bảng lương Excel năm ${pYr}: ${summary?.short_doc || summary?.doc_no}`);
        },
      });
    } catch (err) {
      EvnLoader.hide();
      console.error(err);
      showToast('Lỗi kiểm tra bảng lương Excel: ' + (err.message || err));
    }
  });

  document.getElementById('btnExportExcel').addEventListener('click', () =>
    downloadBackendFile('/api/export/excel', `DuToan_TBA_${currentResult?.electrical?.mba_kva || 400}kVA.xlsx`, 'excel')
  );
  document.getElementById('btnExportPdfDrawings').addEventListener('click', exportDrawingsPdf);
  document.getElementById('btnExportPdfDrawings2').addEventListener('click', exportDrawingsPdf);
  window._dlDocx = (part) => {
    const kva = currentResult?.electrical?.mba_kva || 400;
    if (part === 'tm2') {
      return downloadBackendFile('/api/export/docx?part=tm2', `Thuyet_minh_2-TCXD_TBA_${kva}kVA.docx`, 'word_tm2');
    }
    if (part === 'zip') {
      return downloadBackendFile('/api/export/docx?part=zip', `HoSo_ThuyetMinh_BCKTKT_TBA_${kva}kVA.zip`, 'word_zip');
    }
    return downloadBackendFile('/api/export/docx?part=tm1', `Thuyet_minh_1-Giai_phap_ky_thuat_TBA_${kva}kVA.docx`, 'word_tm1');
  };
  document.getElementById('btnExportDocx').addEventListener('click', () => window._dlDocx('tm1'));
  const btnTcxd = document.getElementById('btnExportDocxTcxd');
  if (btnTcxd) btnTcxd.addEventListener('click', () => window._dlDocx('tm2'));
  document.getElementById('btnExportDxf').addEventListener('click', exportDrawingsDxf);
  document.getElementById('btnDownloadDxf2').addEventListener('click', exportDrawingsDxf);

  document.getElementById('btnExportGlb').addEventListener('click', () => {
    scene3d.exportGLB(`TBA_${currentResult?.electrical?.mba_kva || 400}kVA_3D.glb`);
    showToast('Đã xuất mô hình 3D (.glb) chuẩn công nghiệp!');
    emitCelebrationBurst('#btnExportMenu');
  });
  document.getElementById('btnCapturePng').addEventListener('click', () => {
    scene3d.capturePNG(`TBA_${currentResult?.electrical?.mba_kva || 400}kVA_3D.png`);
    showToast('Đã chụp ảnh góc nhìn 3D!');
  });
  const triggerJsonDownload = () => {
    const blob = new Blob([JSON.stringify(readFormToParams(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DuAn_TBA_${currentResult?.electrical?.mba_kva || 400}kVA.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã lưu file dự án JSON!');
    emitCelebrationBurst('#btnExportMenu');
  };
  document.getElementById('btnSaveJson')?.addEventListener('click', triggerJsonDownload);
  document.getElementById('btnSaveJsonTop')?.addEventListener('click', triggerJsonDownload);
  document.getElementById('btnDownloadSvg').addEventListener('click', () => {
    const svg = document.querySelector('#cadSvgWrap svg');
    if (!svg) return;
    const sheets = getActiveSheetList();
    const cur = sheets.find((s) => s.key === activeSheet2D);
    const noSlug = (cur?.no || activeSheet2D).replace(/\s+/g, '');
    const titleSlug = (cur?.title || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 44);
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${noSlug}${titleSlug ? '_' + titleSlug : ''}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Instant zero-lag title-block overlay binding on all 7 title-block inputs + manifest preload
  preloadTitleBlockManifest();
  TITLEBLOCK_INPUT_FIELDS.forEach((field) => {
    const el = document.getElementById(`inp_${field}`);
    if (el) {
      el.addEventListener('input', () => refreshActive2DTitleBlock());
    }
  });

  // Populate build version badge from window.__SCAD_BUILD__ or /version.json
  (async () => {
    try {
      let info = window.__SCAD_BUILD__ || null;
      if (!info) {
        const resp = await fetch('/version.json', { cache: 'no-store' });
        if (resp.ok) info = await resp.json();
      }
      if (info && info.commit) {
        const lbl = `v${info.app_version || '2.24.2'} · ${info.commit}`;
        const b1 = document.getElementById('buildVersionBadge');
        const b2 = document.getElementById('helpBuildVersion');
        if (b1) b1.textContent = lbl;
        if (b2) b2.textContent = info.built_at ? `${lbl} (${info.built_at})` : lbl;
      }
    } catch { /* ignore */ }
  })();

  // Boot: restore auto-saved localStorage draft if available, else default EVN preset
  const firstPresetKey = Object.keys(catalogData.presets)[0];
  let restoredDraft = null;
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.params && typeof parsed.params === 'object') restoredDraft = parsed;
    }
  } catch {
    restoredDraft = null;
  }

  if (restoredDraft) {
    try {
      const savedWt = localStorage.getItem('scad_custom_wage_tables_v1');
      if (savedWt && (!restoredDraft.params.custom_wage_tables || Object.keys(restoredDraft.params.custom_wage_tables).length === 0)) {
        const parsedWt = JSON.parse(savedWt);
        if (parsedWt && typeof parsedWt === 'object') restoredDraft.params.custom_wage_tables = parsedWt;
      }
    } catch (_) {}
    const key = restoredDraft.presetId && catalogData.presets[restoredDraft.presetId] ? restoredDraft.presetId : firstPresetKey;
    activePresetKey = key;
    presetSel.value = key;
    presetSel.title = catalogData.presets[key].preset_label;
    updatePresetHint(key);
    populateForm(restoredDraft.params);
    const migratedNow = readFormToParams();
    savedCheckpointSnap = restoredDraft.explicitSaved ? JSON.stringify(migratedNow) : JSON.stringify(catalogData.presets[key]);
    await runCalculation();
    if ('vctmk_rate_4970' in (restoredDraft.params || {})) {
      saveDraftToLocal(migratedNow, Boolean(restoredDraft.explicitSaved));
    }
    const stPill = document.getElementById('saveStatus');
    if (stPill && restoredDraft.savedAt) {
      stPill.textContent = restoredDraft.explicitSaved ? `Đã lưu lúc ${restoredDraft.savedAt}` : `Tự lưu nháp ${restoredDraft.savedAt}`;
      stPill.classList.toggle('dirty', !restoredDraft.explicitSaved);
    }
    showToast(`Đã khôi phục cấu hình tự lưu (${restoredDraft.savedAt || 'trên máy'})!`);
  } else {
    activePresetKey = firstPresetKey;
    presetSel.value = firstPresetKey;
    presetSel.title = catalogData.presets[firstPresetKey].preset_label;
    updatePresetHint(firstPresetKey);
    const baseInitParams = structuredClone(catalogData.presets[firstPresetKey]);
    try {
      const savedWt = localStorage.getItem('scad_custom_wage_tables_v1');
      if (savedWt) {
        const parsedWt = JSON.parse(savedWt);
        if (parsedWt && typeof parsedWt === 'object') baseInitParams.custom_wage_tables = parsedWt;
      }
    } catch (_) {}
    populateForm(baseInitParams);
    savedCheckpointSnap = JSON.stringify(readFormToParams());
    await runCalculation();
    saveDraftToLocal(readFormToParams(), true);
    showToast('Sẵn sàng! Đã tải cấu hình: ' + catalogData.presets[firstPresetKey].substation_name);
  }
  // Mount offline SubstationCAD 3D Help Assistant with live app context
  initHelpAssistant({
    showToast,
    getContext: () => {
      const activeTab = document.querySelector('.nav-tab.active')?.dataset?.tab || 'view3d';
      const stEl = document.getElementById('inp_station_type');
      const poleEl = document.getElementById('inp_pole_type');
      const fndEl = document.getElementById('inp_foundation_type');
      const fndAutoEl = document.getElementById('inp_foundation_auto');
      const fndMethodEl = document.getElementById('inp_foundation_method');
      const gndEl = document.getElementById('inp_grounding_type');
      const haulEl = document.getElementById('inp_haul_distance_km');
      const vctcEl = document.getElementById('inp_vctc_distance_m');
      const roadEl = document.getElementById('inp_vc_road_coeff');
      const underEl = document.getElementById('inp_vc_underload_coeff');

      const str = currentResult?.structural || {};
      const geom = currentResult?.geometry || {};
      const elec = currentResult?.electrical || {};
      const vcCfg = currentResult?.budget?.transport_cfg || {};
      const fndSpec = str.foundation_spec || {};
      const sheets = typeof getActiveSheetList === 'function' ? getActiveSheetList() : [];
      const curSheet = sheets.find((s) => s.key === activeSheet2D);

      const poleCode = poleEl?.value || currentParams?.pole_type || '';
      const rawLen = geom.pole_length_m || str.pole_length_m || 0;
      const poleLen = rawLen ? `${fmtDecClean(rawLen, 1)}m` : '';
      const poleDisplay = poleCode && poleLen ? `${poleCode} (${poleLen})` : (poleCode || poleLen);

      const haulVal = haulEl?.value !== '' && haulEl?.value !== undefined
        ? parseDec(haulEl.value, vcCfg.haul_distance_km ?? 60)
        : (vcCfg.haul_distance_km ?? currentParams?.haul_distance_km);
      const vctcVal = vctcEl?.value !== '' && vctcEl?.value !== undefined
        ? parseDec(vctcEl.value, vcCfg.vctc_distance_m ?? 0)
        : (vcCfg.vctc_distance_m ?? currentParams?.vctc_distance_m ?? 0);

      const tmdtTxt = document.getElementById('kpiBudget')?.textContent?.trim();
      const rTdTxt = document.getElementById('kpiGnd')?.textContent?.trim();
      const wageCtx = currentResult?.budget?.wage_context || {};

      return {
        activeTab,
        stationType: stEl?.value || currentParams?.station_type || '',
        poleDisplay,
        mbaKva: elec.mba_kva || Number(document.getElementById('inp_mba_kva')?.value) || undefined,
        voltageHv: elec.voltage_hv_kv || Number(document.getElementById('inp_voltage_hv_kv')?.value) || undefined,
        foundationCode: fndSpec.code || fndEl?.value || '',
        foundationAuto: fndAutoEl ? Boolean(fndAutoEl.checked) : undefined,
        foundationRec: str.foundation_recommended_code || str.foundation_recommended_key || '',
        foundationMethod: fndMethodEl?.value || currentParams?.foundation_method || 'CG',
        haulKm: Number.isFinite(haulVal) ? fmtDecClean(haulVal, 1) : undefined,
        vctcM: Number.isFinite(vctcVal) ? fmtDecClean(vctcVal, 0) : 0,
        vcRoadCoeff: roadEl?.value ? fmtDecClean(parseDec(roadEl.value, 1), 2) : (vcCfg.vc_road_coeff ?? 1),
        vcUnderloadCoeff: underEl?.value ? fmtDecClean(parseDec(underEl.value, 1), 2) : (vcCfg.vc_underload_coeff ?? 1),
        vcCode: vcCfg.codes_active?.pole?.haul_code || '',
        groundingLabel: gndEl?.selectedOptions?.[0]?.textContent?.trim() || '',
        rTd: rTdTxt && rTdTxt !== '-' ? rTdTxt : '',
        sheetCount: sheets.length || 0,
        activeSheetLabel: curSheet ? (curSheet.short_label || curSheet.no || curSheet.key) : '',
        tmdtText: tmdtTxt && tmdtTxt !== '-' && !tmdtTxt.includes('Đang tính') ? tmdtTxt : '',
        wageProvince: wageCtx.province_name || 'Quảng Ngãi',
        wageWard: wageCtx.ward || '',
        wageRegion: wageCtx.region || 'III',
        wageCol: wageCtx.col_number || '',
        wageCoeff: wageCtx.special_coeff || 1,
        wageYear: wageCtx.year || 2026,
        wageMinMonthly: wageCtx.min_wage_monthly ? fmtVnd(wageCtx.min_wage_monthly) : '',
        wageStatus: wageCtx.published_status || 'published',
        wageSource: wageCtx.published_source || '',
      };
    },
  });

  EvnLoader.update('Sẵn sàng thiết kế TBA 3D', 'Hoàn tất khởi tạo dữ liệu EVNCPC', 100);
  EvnLoader.hide(true);
}

initApp();
