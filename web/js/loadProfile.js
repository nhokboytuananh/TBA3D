/**
 * SubstationCAD 3D — EVN 24-Hour Load Distribution & Step Load Curve Engine
 * Renders publication-grade EVN step load curves matching official Vietnamese BCKTKT PDF style:
 *   - ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ (chạy thử máy: thường 50–60% định mức)
 *   - ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH (sản xuất chính thức: thường 80–90% định mức)
 * Supports interactive 24h equipment scheduling, EVN shift presets, A4 Landscape PDF & 300 DPI PNG export.
 */

import { icon } from './icons.js';

function escXml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function fmtVnNum(v) {
  const n = Math.round((Number(v) || 0) * 100) / 100;
  if (Math.abs(n) < 1e-9) return '0';
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return s.replace('.', ',');
}

function fmtVnInt(v) {
  return Math.round(Number(v) || 0).toLocaleString('vi-VN');
}

function parseCleanDec(v, fallback = 0) {
  const s = String(v ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : fallback;
}

/**
 * Compute nice Y-axis upper bound & step (never clipping below actual peak load!).
 */
function computeYScale(maxVal, customMax) {
  const minSafe = Math.max(maxVal * 1.15, 50);
  const target = customMax > 0 ? Math.max(customMax, maxVal * 1.08) : minSafe;
  let step = 50;
  if (target <= 60) step = 10;
  else if (target <= 140) step = 20;
  else if (target <= 850) step = 50;
  else if (target <= 1600) step = 100;
  else step = 200;

  const minSafeRounded = Math.ceil((maxVal * 1.08) / step) * step;
  const yMax = customMax > 0
    ? Math.max(customMax, minSafeRounded, step)
    : Math.max(Math.ceil(target / step) * step, step);
  return { yMax, step, clampedUp: customMax > 0 && customMax < minSafeRounded };
}

/**
 * Build orthogonal step SVG identical in publication typography & visual craft to official EVN BCKTKT PDF:
 *  - Crisp white card frame with thin gray border
 *  - Times New Roman serif typography
 *  - 50 kW horizontal gridlines + hourly vertical gridlines (1..24)
 *  - Bold 3.2px solid black orthogonal step curve
 *  - Clean non-overlapping Vietnamese comma labels above each plateau
 */
export function renderLoadCurveSVG(hourlyKw, title, opts = {}) {
  const data = Array.isArray(hourlyKw) && hourlyKw.length === 24 ? hourlyKw.map((v) => Math.max(0, Number(v) || 0)) : new Array(24).fill(0);
  const W = 1060;
  const H = 620;
  const padL = 96;
  const padR = 46;
  const padT = 82;
  const padB = 82;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxVal = Math.max(...data, 0);
  const { yMax, step } = computeYScale(maxVal, Number(opts.yMax) || 0);

  const xOf = (hr) => padL + (hr / 24) * plotW;
  const yOf = (val) => padT + plotH - (Math.min(val, yMax) / yMax) * plotH;

  // Coalesce adjacent equal-value hours into plateaus [{x0, x1, val}]
  const plateaus = [];
  let i = 0;
  while (i < 24) {
    const val = Math.round(data[i] * 100) / 100;
    const x0 = i;
    while (i < 24 && Math.abs((Math.round(data[i] * 100) / 100) - val) < 1e-6) {
      i++;
    }
    plateaus.push({ x0, x1: i, val });
  }

  // Orthogonal step polyline path
  let pathD = '';
  plateaus.forEach((pl, idx) => {
    const px0 = xOf(pl.x0).toFixed(2);
    const px1 = xOf(pl.x1).toFixed(2);
    const py = yOf(pl.val).toFixed(2);
    if (idx === 0) {
      pathD += `M ${px0} ${py} L ${px1} ${py}`;
    } else {
      pathD += ` L ${px0} ${py} L ${px1} ${py}`;
    }
  });

  // Gridlines & ticks
  const hGridLines = [];
  for (let yv = 0; yv <= yMax + 1e-6; yv += step) {
    const yy = yOf(yv).toFixed(2);
    const stroke = yv === 0 ? '#bfbfbf' : '#d9d9d9';
    hGridLines.push(`<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="${stroke}" stroke-width="1"/>`);
    hGridLines.push(`<text x="${padL - 12}" y="${(Number(yy) + 6).toFixed(2)}" text-anchor="end" font-family="'Times New Roman', Times, serif" font-size="19" fill="#000000">${fmtVnInt(yv)}</text>`);
  }

  const vGridLines = [];
  for (let hr = 0; hr <= 24; hr++) {
    const xx = xOf(hr).toFixed(2);
    vGridLines.push(`<line x1="${xx}" y1="${padT}" x2="${xx}" y2="${padT + plotH}" stroke="#d9d9d9" stroke-width="1"/>`);
    vGridLines.push(`<text x="${xx}" y="${padT + plotH + 28}" text-anchor="middle" font-family="'Times New Roman', Times, serif" font-size="18.5" fill="#000000">${hr}</text>`);
  }

  // Optional subtle shading of EVN Peak Tariff hours (9-11h, 17-20h) if showPeakBand=true
  let peakBands = '';
  if (opts.showPeakBand) {
    const bands = [[9, 11], [17, 20]];
    peakBands = bands
      .map(([a, b]) => {
        const bx = xOf(a).toFixed(2);
        const bw = (xOf(b) - xOf(a)).toFixed(2);
        return `<rect x="${bx}" y="${padT}" width="${bw}" height="${plotH}" fill="#fef3c7" opacity="0.45"/>`;
      })
      .join('\n    ');
  }

  // Crisp non-overlapping value labels above each plateau
  const labelsSvg = [];
  plateaus.forEach((pl, idx) => {
    const span = pl.x1 - pl.x0;
    const midX = xOf((pl.x0 + pl.x1) / 2);
    const baseY = yOf(pl.val);
    const txt = fmtVnNum(pl.val);

    // Avoid colliding with adjacent tall vertical step lines on 1-hour narrow plateaus
    const prevHigher = idx > 0 && plateaus[idx - 1].val > pl.val;
    const nextHigher = idx < plateaus.length - 1 && plateaus[idx + 1].val > pl.val;
    let labelY = baseY - 12;
    if (pl.val === 0) {
      labelY = padT + plotH - 10;
    } else if (labelY < padT + 18) {
      labelY = baseY + 20;
    }

    // Small white halo behind text so gridlines never cut through digits
    const fSize = span === 1 && (prevHigher || nextHigher) && txt.length >= 5 ? 16 : 18.5;
    labelsSvg.push(
      `<text x="${midX.toFixed(2)}" y="${labelY.toFixed(2)}" text-anchor="middle" font-family="'Times New Roman', Times, serif" font-size="${fSize}" font-weight="400" fill="#000000" stroke="#ffffff" stroke-width="3.5" paint-order="stroke">${escXml(txt)}</text>`
    );
  });

  const subtitle = opts.subtitle
    ? `<text x="${W / 2}" y="68" text-anchor="middle" font-family="'Times New Roman', Times, serif" font-size="15.5" font-style="italic" fill="#334155">${escXml(opts.subtitle)}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#ffffff;display:block;width:100%;height:auto;">
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#ffffff" stroke="#d4d4d8" stroke-width="1.5"/>
  <text x="${W / 2}" y="42" text-anchor="middle" font-family="'Times New Roman', Times, serif" font-size="24" font-weight="600" letter-spacing="0.4" fill="#000000">${escXml(title)}</text>
  ${subtitle}
  <g>
    ${peakBands}
    ${hGridLines.join('\n    ')}
    ${vGridLines.join('\n    ')}
  </g>
  <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#bfbfbf" stroke-width="1.2"/>
  <path d="${pathD}" fill="none" stroke="#000000" stroke-width="3.4" stroke-linejoin="miter" stroke-linecap="square"/>
  <g>
    ${labelsSvg.join('\n    ')}
  </g>
  <text x="32" y="${padT + plotH / 2}" text-anchor="middle" font-family="'Times New Roman', Times, serif" font-size="19.5" font-weight="600" fill="#000000" transform="rotate(-90 32 ${padT + plotH / 2})">KW</text>
  <text x="${padL + plotW / 2}" y="${H - 18}" text-anchor="middle" font-family="'Times New Roman', Times, serif" font-size="19.5" font-weight="600" fill="#000000">Thời gian (Giờ)</text>
</svg>`;
}

export function formatMaskToRanges(mask) {
  if (!Array.isArray(mask) || mask.length !== 24) return '';
  if (mask.every(Boolean)) return '0-24';
  const segs = [];
  let i = 0;
  while (i < 24) {
    if (mask[i]) {
      const start = i;
      while (i < 24 && mask[i]) i++;
      segs.push(`${start}-${i}`);
    } else {
      i++;
    }
  }
  return segs.join(', ');
}

/**
 * Built-in 1-click EVN shift templates (including exact PDF sample off-peak schedule).
 */
export const SHIFT_PRESETS = {
  evn_pdf_sample: {
    label: 'Mẫu PDF EVN (Tránh giờ cao điểm: 0–6h, 6–8h, 12–15h, 22–24h)',
    apply(currentLoads, currentCfg) {
      return {
        loads: [
          { name: 'Chiếu sáng & Phụ tải nền ban đêm', unit: 'Hệ thống', qty: 1, p_dm_kw: 20.7, hours_main: '0-6, 23-24', hours_trial: '0-6, 22-24', main_pct: 85, trial_pct: 55 },
          { name: 'Dây chuyền sản xuất chính ca sáng', unit: 'Dây chuyền', qty: 1, p_dm_kw: 374.0, hours_main: '6-7', hours_trial: '6-8', main_pct: 85, trial_pct: 55 },
          { name: 'Hệ thống sàng tuyển / phụ trợ sáng', unit: 'Cụm', qty: 1, p_dm_kw: 86.8, hours_main: '7-8', hours_trial: '8-9', main_pct: 85, trial_pct: 55 },
          { name: 'Dây chuyền sản xuất chính ca trưa', unit: 'Dây chuyền', qty: 1, p_dm_kw: 409.6, hours_main: '12-15', hours_trial: '12-14', main_pct: 85, trial_pct: 55 },
          { name: 'Hệ thống đóng gói & phụ trợ chiều', unit: 'Cụm', qty: 1, p_dm_kw: 68.6, hours_main: '15-17', hours_trial: '14-17', main_pct: 85, trial_pct: 55 },
        ],
        cfg: {
          ...currentCfg,
          main_pct: 85,
          trial_pct: 55,
          title_main: 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH',
          title_trial: 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ',
        },
      };
    },
  },
  office_1shift: {
    label: 'Ca hành chính (7–11h, 13–17h)',
    apply(currentLoads, currentCfg) {
      const loads = currentLoads.map((it, idx) => ({
        ...it,
        hours_main: idx === currentLoads.length - 1 ? '6-18' : '7-11, 13-17',
        hours_trial: idx === currentLoads.length - 1 ? '7-17' : '7-10, 13-16',
        main_pct: '',
        trial_pct: '',
      }));
      return { loads, cfg: { ...currentCfg, main_pct: 85, trial_pct: 55 } };
    },
  },
  two_shifts: {
    label: '2 Ca sản xuất (6–14h, 14–22h)',
    apply(currentLoads, currentCfg) {
      const loads = currentLoads.map((it, idx) => ({
        ...it,
        hours_main: idx === currentLoads.length - 1 ? '0-24' : '6-14, 14-22',
        hours_trial: idx === currentLoads.length - 1 ? '6-22' : '6-11, 14-17',
        main_pct: '',
        trial_pct: '',
      }));
      return { loads, cfg: { ...currentCfg, main_pct: 85, trial_pct: 55 } };
    },
  },
  continuous_24h: {
    label: '3 Ca liên tục (0–24h)',
    apply(currentLoads, currentCfg) {
      const loads = currentLoads.map((it) => ({
        ...it,
        hours_main: '0-24',
        hours_trial: '6-18',
        main_pct: '',
        trial_pct: '',
      }));
      return { loads, cfg: { ...currentCfg, main_pct: 85, trial_pct: 55 } };
    },
  },
};

let activeChartView = 'both'; // 'both' | 'main' | 'trial'
let activeEditSchedule = 'main'; // 'main' | 'trial'
let showPeakBand = false;

export function downloadSvgAsPng(svgStr, filename, widthPx = 2120, heightPx = 1240) {
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);
    URL.revokeObjectURL(url);
    canvas.toBlob((pngBlob) => {
      const pngUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(pngUrl);
    }, 'image/png');
  };
  img.src = url;
}

/**
 * Render the complete interactive "Đồ thị phụ tải" tab.
 */
export function renderLoadProfileTab(container, result, callbacks) {
  const lp = result?.load_profile;
  if (!lp) {
    container.innerHTML = '<div class="spec-doc"><p>Chưa có dữ liệu đồ thị phụ tải.</p></div>';
    return;
  }

  const cfg = lp.cfg || {};
  const sm = lp.stats_main || {};
  const st = lp.stats_trial || {};
  const rows = lp.rows || [];
  const kva = result.electrical?.mba_kva || 400;

  const mainSubtitle = `Hệ số tải ${cfg.main_pct ?? 85}% Pđm | Pmax = ${fmtVnNum(sm.p_max_kw)} kW | Ptb = ${fmtVnNum(sm.p_avg_kw)} kW | Điện năng = ${fmtVnNum(sm.e_day_kwh)} kWh/ngày (${fmtVnInt(sm.e_month_kwh)} kWh/tháng)`;
  const trialSubtitle = `Hệ số tải ${cfg.trial_pct ?? 55}% Pđm | Pmax = ${fmtVnNum(st.p_max_kw)} kW | Ptb = ${fmtVnNum(st.p_avg_kw)} kW | Điện năng = ${fmtVnNum(st.e_day_kwh)} kWh/ngày (${fmtVnInt(st.e_month_kwh)} kWh/tháng)`;

  const svgMainClean = renderLoadCurveSVG(lp.main_24h, cfg.title_main || 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH', {
    yMax: cfg.y_max_main || 0,
    showPeakBand,
  });
  const svgTrialClean = renderLoadCurveSVG(lp.trial_24h, cfg.title_trial || 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ', {
    yMax: cfg.y_max_trial || 0,
    showPeakBand,
  });

  const isEditingMain = activeEditSchedule === 'main';
  const activeHourly = isEditingMain ? lp.main_24h : lp.trial_24h;

  // Build 24-hour clickable matrix HTML
  const hourHeaderCells = Array.from({ length: 24 }, (_, h) => {
    const isPeak = [9, 10, 17, 18, 19].includes(h);
    const isOff = [0, 1, 2, 3, 22, 23].includes(h);
    const cls = isPeak ? 'lp-hr-peak' : isOff ? 'lp-hr-off' : '';
    return `<th class="${cls}" title="${h}:00–${h + 1}:00 (${isPeak ? 'Giờ cao điểm EVN' : isOff ? 'Giờ thấp điểm EVN' : 'Giờ bình thường'})">${h}</th>`;
  }).join('');

  const matrixRowsHtml = rows
    .map((r, rIdx) => {
      const mask = isEditingMain ? r.mask_main : r.mask_trial;
      const pctVal = isEditingMain ? r.main_pct : r.trial_pct;
      const pEff = isEditingMain ? r.p_eff_main_kw : r.p_eff_trial_kw;
      const rangeStr = isEditingMain ? r.hours_main : r.hours_trial;

      const cells = Array.from({ length: 24 }, (_, h) => {
        const on = Boolean(mask && mask[h]);
        return `<td class="lp-cell ${on ? (isEditingMain ? 'on-main' : 'on-trial') : ''}" data-r="${rIdx}" data-h="${h}" title="${escXml(r.name)} (${h}:00–${h + 1}:00): ${on ? fmtVnNum(pEff) + ' kW' : 'Nghỉ'}">${on ? '●' : ''}</td>`;
      }).join('');

      const purpose = r.purpose || 'SX';
      return `
        <tr>
          <td class="lp-sticky-name" title="${escXml(r.name)}"><strong>${rIdx + 1}.</strong> ${escXml(r.name)}</td>
          <td>
            <select class="lp-purp-sel" data-r="${rIdx}" title="Phân nhóm áp giá theo Mẫu M-04">
              <option value="SX" ${purpose === 'SX' ? 'selected' : ''}>SX</option>
              <option value="SH" ${purpose === 'SH' ? 'selected' : ''}>SH</option>
              <option value="KD" ${purpose === 'KD' ? 'selected' : ''}>KD</option>
              <option value="KHAC" ${purpose === 'KHAC' ? 'selected' : ''}>Khác</option>
            </select>
          </td>
          <td class="num">${r.qty}</td>
          <td class="num">${fmtVnNum(r.p_dm_kw)}</td>
          <td class="num"><input type="text" inputmode="decimal" class="lp-pct-inp" data-r="${rIdx}" value="${pctVal}" title="Hệ số tải % Pđm của thiết bị này (5–120%)" /></td>
          <td class="num" style="color:${isEditingMain ? '#38bdf8' : '#fbbf24'};font-weight:700;">${fmtVnNum(pEff)}</td>
          <td><input type="text" class="lp-range-inp" data-r="${rIdx}" value="${escXml(rangeStr)}" placeholder="VD: 6-8, 12-15" title="Nhập khung giờ chạy cách nhau bằng dấu phẩy (VD: 0-6, 12-15, 22-24)" /></td>
          ${cells}
        </tr>`;
    })
    .join('');

  const totalRowCells = activeHourly
    .map((v) => `<td class="num lp-tot-hr ${v > 0 ? 'has-val' : ''}">${v > 0 ? fmtVnNum(v) : '0'}</td>`)
    .join('');

  container.innerHTML = `
    <div class="lp-wrap">
      <!-- SLIM TOP BAR + FULLSCREEN TOGGLE (Keeps Charts Above-The-Fold!) -->
      <div class="lp-toolbar" style="padding:8px 12px;">
        <div class="lp-toolbar-row">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:#7dd3fc;font-size:14px;display:inline-flex;align-items:center;gap:6px;">${icon('trending-up', 15)}ĐỒ THỊ PHỤ TẢI 24 GIỜ</strong>
            <div class="lp-seg">
              <button type="button" class="btn btn-sm ${activeChartView === 'both' ? 'btn-primary' : ''}" data-lp-view="both">Cả 2 đồ thị</button>
              <button type="button" class="btn btn-sm ${activeChartView === 'trial' ? 'btn-primary' : ''}" data-lp-view="trial">SX Thử (${cfg.trial_pct ?? 55}%)</button>
              <button type="button" class="btn btn-sm ${activeChartView === 'main' ? 'btn-primary' : ''}" data-lp-view="main">SX Chính (${cfg.main_pct ?? 85}%)</button>
            </div>
            <label class="check-row" style="margin:0;font-size:11.5px;">
              <input type="checkbox" id="lpShowPeakBand" ${showPeakBand ? 'checked' : ''} /> Cao điểm EVN
            </label>
            <label class="check-row" style="margin:0;font-size:11.5px;color:#fbbf24;" title="Khi bật, công suất MBA và Stt sẽ tính theo Đỉnh đồ thị 24h thay vì ΣPlđ×Ksd×Kđt">
              <input type="checkbox" id="lp_use_profile_pmax" ${cfg.use_profile_pmax ? 'checked' : ''} /> Lấy Pmax 24h chọn MBA
            </label>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" id="btnLpFullscreen" class="btn btn-sm" title="Mở rộng toàn màn hình xem rõ đồ thị">${icon('maximize-2', 13)}Toàn màn hình</button>
            <button type="button" id="btnExportLoadWord" class="btn btn-primary btn-sm" title="Xuất file Word (.docx) Mẫu M-04 + Biểu đồ 24h">${icon('file-text', 13)}Word M-04</button>
            <button type="button" id="btnExportLoadPdf" class="btn btn-success btn-sm" title="Xuất PDF A4 ngang (SX Thử & SX Chính)">${icon('file-output', 13)}PDF (A4)</button>
            <button type="button" id="btnExportPngTrial" class="btn btn-sm">${icon('image', 13)}PNG Thử</button>
            <button type="button" id="btnExportPngMain" class="btn btn-sm">${icon('image', 13)}PNG Chính</button>
          </div>
        </div>
      </div>

      <!-- EVN STEP LOAD CHARTS RIGHT ABOVE THE FOLD! -->
      <div class="lp-charts-grid ${activeChartView === 'both' ? 'two-col' : 'one-col'}">
        ${
          activeChartView === 'both' || activeChartView === 'trial'
            ? `<div class="lp-chart-card">
                <div class="lp-chart-meta">${trialSubtitle}</div>
                ${svgTrialClean}
              </div>`
            : ''
        }
        ${
          activeChartView === 'both' || activeChartView === 'main'
            ? `<div class="lp-chart-card">
                <div class="lp-chart-meta">${mainSubtitle}</div>
                ${svgMainClean}
              </div>`
            : ''
        }
      </div>

      <!-- COMPACT KPI TELEMETRY + RECONCILIATION STRIP -->
      <div class="lp-kpi-grid">
        <div class="big-kpi" style="padding:10px 12px;">
          <label>Đỉnh SX Chính (24h)</label>
          <div class="val" style="font-size:18px;">${fmtVnNum(sm.p_max_kw)} kW</div>
          <div class="sub">Ptb = ${fmtVnNum(sm.p_avg_kw)} kW | Kđk = ${fmtVnNum(sm.k_dk)}</div>
        </div>
        <div class="big-kpi" style="padding:10px 12px;">
          <label>Đỉnh Chạy thử / SX Thử</label>
          <div class="val" style="font-size:18px;color:#fbbf24;">${fmtVnNum(st.p_max_kw)} kW</div>
          <div class="sub">Ptb = ${fmtVnNum(st.p_avg_kw)} kW | Kđk = ${fmtVnNum(st.k_dk)}</div>
        </div>
        <div class="big-kpi" style="padding:10px 12px;">
          <label>Sản lượng năm SX Chính</label>
          <div class="val" style="font-size:18px;color:#4ade80;">${fmtVnInt(sm.e_year_kwh)} kWh/năm</div>
          <div class="sub">${fmtVnNum(sm.e_day_kwh)} × ${cfg.working_days_month ?? 26} ng × 12 th (${fmtVnInt(sm.e_month_kwh)}/th)</div>
        </div>
        <div class="big-kpi" style="padding:10px 12px;">
          <label>Biểu giá EVN (SX Chính)</label>
          <div class="val" style="font-size:12.5px;color:#e2e8f0;line-height:1.4;">
            Cao điểm: <span style="color:#f87171;">${fmtVnNum(sm.e_peak_kwh)} kWh</span> | Thấp điểm: <span style="color:#4ade80;">${fmtVnNum(sm.e_offpeak_kwh)} kWh</span>
          </div>
          <div class="sub">Giờ bình thường: ${fmtVnNum(sm.e_normal_kwh)} kWh/ngày</div>
        </div>
      </div>

      <div style="background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.28);border-radius:8px;padding:7px 11px;font-size:12px;color:#cbd5e1;line-height:1.45;">
        <strong style="color:#38bdf8;">ℹ️ Đối chiếu số liệu:</strong>
        <strong>Pmax tính chọn MBA</strong> = <code>ΣPlđ × Ksd × Kđt</code> = <strong>${fmtVnNum(result.load_summary?.p_max_formula_kw)} kW</strong> (${kva}kVA) |
        <strong>Đỉnh 24h tham chiếu</strong>: Chính <strong>${fmtVnNum(sm.p_max_kw)} kW</strong>, Thử <strong>${fmtVnNum(st.p_max_kw)} kW</strong> |
        <strong>Sản lượng PTKTTC</strong>: <strong>${fmtVnInt(sm.e_year_kwh)} kWh/năm</strong>.
      </div>

      <!-- COLLAPSIBLE ADVANCED CURVE SETTINGS -->
      <details class="section">
        <summary style="padding:8px 12px;"><span class="sec-sum-title">${icon('settings', 13)}Tùy chỉnh % tải, Số ngày/tháng, Trục Y &amp; Mẫu ca làm việc</span></summary>
        <div class="section-body" style="padding:10px 12px;">
          <div class="lp-cfg-grid">
            <div class="field">
              <label>HS tải SX Chính thức (% Pđm — 80–90%)</label>
              <div style="display:flex;gap:4px;align-items:center;">
                <input type="text" inputmode="decimal" id="lp_main_pct" value="${cfg.main_pct ?? 85}" style="width:68px;" />
                <button type="button" class="btn btn-sm lp-quick-main" data-v="80">80%</button>
                <button type="button" class="btn btn-sm lp-quick-main" data-v="85">85%</button>
                <button type="button" class="btn btn-sm lp-quick-main" data-v="90">90%</button>
              </div>
            </div>
            <div class="field">
              <label>HS tải Chạy thử / SX Thử (% Pđm — 50–60%)</label>
              <div style="display:flex;gap:4px;align-items:center;">
                <input type="text" inputmode="decimal" id="lp_trial_pct" value="${cfg.trial_pct ?? 55}" style="width:68px;" />
                <button type="button" class="btn btn-sm lp-quick-trial" data-v="50">50%</button>
                <button type="button" class="btn btn-sm lp-quick-trial" data-v="55">55%</button>
                <button type="button" class="btn btn-sm lp-quick-trial" data-v="60">60%</button>
              </div>
            </div>
            <div class="field">
              <label>Ngày làm việc / tháng (1–31)</label>
              <input type="text" inputmode="numeric" id="lp_working_days" value="${cfg.working_days_month ?? 26}" />
            </div>
            <div class="field">
              <label>Trục Y tối đa SX Chính / Thử (0=Tự động)</label>
              <div style="display:flex;gap:4px;">
                <input type="text" inputmode="decimal" id="lp_ymax_main" value="${cfg.y_max_main || 0}" placeholder="Chính" title="Trục Y tối đa SX Chính (kW, 0 = tự động mở rộng tránh cắt đỉnh)" />
                <input type="text" inputmode="decimal" id="lp_ymax_trial" value="${cfg.y_max_trial || 0}" placeholder="Thử" title="Trục Y tối đa SX Thử (kW, 0 = tự động mở rộng tránh cắt đỉnh)" />
              </div>
            </div>
            <div class="field">
              <label>Tiêu đề đồ thị SX Chính</label>
              <input type="text" id="lp_title_main" value="${escXml(cfg.title_main || 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH')}" />
            </div>
            <div class="field">
              <label>Tiêu đề đồ thị SX Thử</label>
              <input type="text" id="lp_title_trial" value="${escXml(cfg.title_trial || 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ')}" />
            </div>
          </div>

          <div class="lp-presets-bar">
            <span style="font-size:11px;color:#94a3b8;font-weight:700;">Áp nhanh mẫu ca làm việc:</span>
            ${Object.entries(SHIFT_PRESETS)
              .map(([key, pr]) => `<button type="button" class="btn btn-sm lp-shift-btn" data-shift="${key}">${pr.label}</button>`)
              .join('')}
          </div>
        </div>
      </details>

      <!-- INTERACTIVE 24H EQUIPMENT DISTRIBUTION MATRIX -->
      <div class="lp-matrix-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div>
            <strong style="color:#7dd3fc;font-size:13px;display:inline-flex;align-items:center;gap:6px;">${icon('calendar', 14)}MA TRẬN PHÂN BỐ PHỤ TẢI THEO 24 GIỜ (CLICK Ô GIỜ ĐỂ BẬT / TẮT TRỰC TIẾP)</strong>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px;">
              Màu cột giờ: <span style="color:#fca5a5;">■ Cao điểm EVN (9–11h, 17–20h)</span> • <span style="color:#86efac;">■ Thấp điểm (22–4h)</span> • Mỗi ô giờ <code>h</code> đại diện cho khung <code>h:00–(h+1):00</code>.
            </div>
          </div>
          <div class="lp-seg">
            <button type="button" class="btn btn-sm ${isEditingMain ? 'btn-primary' : ''}" data-lp-edit="main">Đang chỉnh: SX Chính (${cfg.main_pct ?? 85}%)</button>
            <button type="button" class="btn btn-sm ${!isEditingMain ? 'btn-primary' : ''}" data-lp-edit="trial">Đang chỉnh: Chạy thử / SX Thử (${cfg.trial_pct ?? 55}%)</button>
          </div>
        </div>
        <div class="lp-matrix-scroll">
          <table class="lp-matrix-table">
            <thead>
              <tr>
                <th class="lp-sticky-name" style="min-width:170px;">Thiết bị phụ tải</th>
                <th title="Mục đích sử dụng điện (Mẫu M-04)">Mục đích</th>
                <th>SL</th>
                <th>Pđm</th>
                <th>%ĐM</th>
                <th>P(kW)</th>
                <th style="min-width:110px;">Khung giờ</th>
                ${hourHeaderCells}
              </tr>
            </thead>
            <tbody>
              ${matrixRowsHtml}
              <tr class="lp-total-row">
                <td class="lp-sticky-name" colspan="6"><strong>TỔNG CÔNG SUẤT GIỜ P(t) (kW)</strong></td>
                <td style="text-align:center;color:#94a3b8;font-size:10.5px;">Pmax=${fmtVnNum(isEditingMain ? sm.p_max_kw : st.p_max_kw)}</td>
                ${totalRowCells}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  // Bind chart view switches
  container.querySelectorAll('[data-lp-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChartView = btn.dataset.lpView;
      renderLoadProfileTab(container, result, callbacks);
    });
  });

  // Bind schedule edit mode switch (Main vs Trial)
  container.querySelectorAll('[data-lp-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeEditSchedule = btn.dataset.lpEdit;
      renderLoadProfileTab(container, result, callbacks);
    });
  });

  // Peak band highlight & fullscreen toggle
  container.querySelector('#lpShowPeakBand')?.addEventListener('change', (e) => {
    showPeakBand = e.target.checked;
    renderLoadProfileTab(container, result, callbacks);
  });
  const lpBtnFs = container.querySelector('#btnLpFullscreen');
  const paneLp = document.getElementById('viewLoadProfile');
  if (lpBtnFs && paneLp) {
    lpBtnFs.innerHTML = paneLp.classList.contains('is-fullscreen')
      ? `${icon('minimize-2', 13)}Thoát toàn MH`
      : `${icon('maximize-2', 13)}Toàn màn hình`;
    lpBtnFs.addEventListener('click', () => {
      paneLp.classList.toggle('is-fullscreen');
      lpBtnFs.innerHTML = paneLp.classList.contains('is-fullscreen')
        ? `${icon('minimize-2', 13)}Thoát toàn MH`
        : `${icon('maximize-2', 13)}Toàn màn hình`;
    });
  }

  // Config inputs -> update load_profile_cfg
  const pushCfgUpdate = () => {
    callbacks.onUpdateCfg({
      main_pct: Math.max(5, Math.min(120, parseCleanDec(container.querySelector('#lp_main_pct')?.value, 85))),
      trial_pct: Math.max(5, Math.min(120, parseCleanDec(container.querySelector('#lp_trial_pct')?.value, 55))),
      working_days_month: Math.max(1, Math.min(31, Math.round(parseCleanDec(container.querySelector('#lp_working_days')?.value, 26)))),
      y_max_main: Math.max(0, parseCleanDec(container.querySelector('#lp_ymax_main')?.value, 0)),
      y_max_trial: Math.max(0, parseCleanDec(container.querySelector('#lp_ymax_trial')?.value, 0)),
      title_main: container.querySelector('#lp_title_main')?.value || 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT CHÍNH',
      title_trial: container.querySelector('#lp_title_trial')?.value || 'ĐỒ THỊ PHỤ TẢI SẢN XUẤT THỬ',
      use_profile_pmax: Boolean(container.querySelector('#lp_use_profile_pmax')?.checked),
    });
  };
  ['#lp_main_pct', '#lp_trial_pct', '#lp_working_days', '#lp_ymax_main', '#lp_ymax_trial', '#lp_title_main', '#lp_title_trial', '#lp_use_profile_pmax'].forEach((sel) => {
    container.querySelector(sel)?.addEventListener('change', pushCfgUpdate);
  });

  // Quick 80/85/90% and 50/55/60% buttons
  container.querySelectorAll('.lp-quick-main').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = parseFloat(btn.dataset.v);
      container.querySelector('#lp_main_pct').value = v;
      callbacks.onUpdateCfg({ main_pct: v }, { resetPerItemMainPct: true });
    });
  });
  container.querySelectorAll('.lp-quick-trial').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = parseFloat(btn.dataset.v);
      container.querySelector('#lp_trial_pct').value = v;
      callbacks.onUpdateCfg({ trial_pct: v }, { resetPerItemTrialPct: true });
    });
  });

  // Shift presets
  container.querySelectorAll('.lp-shift-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = SHIFT_PRESETS[btn.dataset.shift];
      if (!preset) return;
      callbacks.onApplyShiftPreset(preset);
    });
  });

  // Clickable 24-hour cells
  container.querySelectorAll('.lp-cell').forEach((td) => {
    td.addEventListener('click', () => {
      const rIdx = parseInt(td.dataset.r, 10);
      const hr = parseInt(td.dataset.h, 10);
      const row = rows[rIdx];
      if (!row) return;
      const mask = [...(isEditingMain ? row.mask_main : row.mask_trial)];
      mask[hr] = mask[hr] ? 0 : 1;
      const rangeStr = formatMaskToRanges(mask);
      callbacks.onUpdateLoadRow(rIdx, isEditingMain ? { hours_main: rangeStr } : { hours_trial: rangeStr });
    });
  });

  // Range text inputs & per-item % inputs
  container.querySelectorAll('.lp-range-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const rIdx = parseInt(inp.dataset.r, 10);
      callbacks.onUpdateLoadRow(rIdx, isEditingMain ? { hours_main: inp.value } : { hours_trial: inp.value });
    });
  });
  container.querySelectorAll('.lp-pct-inp').forEach((inp) => {
    inp.addEventListener('change', () => {
      const rIdx = parseInt(inp.dataset.r, 10);
      const v = parseCleanDec(inp.value, -1);
      if (v > 0) {
        callbacks.onUpdateLoadRow(rIdx, isEditingMain ? { main_pct: v } : { trial_pct: v });
      }
    });
  });

  container.querySelectorAll('.lp-purp-sel').forEach((sel) => {
    sel.addEventListener('change', () => {
      const rIdx = parseInt(sel.dataset.r, 10);
      callbacks.onUpdateLoadRow(rIdx, { purpose: sel.value });
    });
  });

  // Export Word EVN Registration Pack (Mẫu M-04 + Bảng kê 10 cột + Bản đăng ký Biểu đồ 24h)
  container.querySelector('#btnExportLoadWord')?.addEventListener('click', () => {
    callbacks.onExportWord?.(
      svgMainClean,
      svgTrialClean,
      `HoSo_BieuDoPhuTai_M04_TBA_${kva}kVA.docx`
    );
  });

  // Export PDF (A4 Landscape: Page 1 Trial + Page 2 Main — exact EVN sample PDF style!)
  container.querySelector('#btnExportLoadPdf')?.addEventListener('click', () => {
    const pages = [];
    if (activeChartView === 'both' || activeChartView === 'trial') pages.push(svgTrialClean);
    if (activeChartView === 'both' || activeChartView === 'main') pages.push(svgMainClean);
    callbacks.onExportPdf(
      pages,
      `DoThiPhuTai_TBA_${kva}kVA.pdf`,
      `Do thi phu tai 24h TBA ${kva}kVA - ${result.inputs?.substation_name || ''}`
    );
  });

  // Export PNG 300 DPI
  container.querySelector('#btnExportPngTrial')?.addEventListener('click', () => {
    downloadSvgAsPng(svgTrialClean, `DoThiPhuTai_SXThu_TBA_${kva}kVA.png`);
    callbacks.onToast?.('Đã xuất ảnh PNG Đồ thị phụ tải Sản xuất thử!');
  });
  container.querySelector('#btnExportPngMain')?.addEventListener('click', () => {
    downloadSvgAsPng(svgMainClean, `DoThiPhuTai_SXChinh_TBA_${kva}kVA.png`);
    callbacks.onToast?.('Đã xuất ảnh PNG Đồ thị phụ tải Sản xuất chính!');
  });
}
