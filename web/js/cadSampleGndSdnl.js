/**
 * SubstationCAD 3D — Exact EVNCPC / PC Quảng Ngãi 2026 Grounding & SĐNL Sample Sheets
 * Strictly monochrome black-on-white matching the 51-page reference PDF (ban ve TBA 2026.pdf):
 * - TBA-118 / TBA-119 / TBA-119A (PDF p.24-26): 3 separate Φ12 risers + HDPE Fi20 + boxed Khuy + CSV diagram + Ghi chú above BOM
 * - TBA-120 / 120A / 121 / 122 (PDF p.27-30): Centered-pole deep-well plan + 400x800 trench + pipe + weld/root + BOM bottom-right + Ghi chú bottom-left
 * - TBA-122A (PDF p.31): Along-line 2-pole earthing plan + Details A/B/M-M + 5 monochrome stacked tables
 * - TBA-123 .. TBA-127 (PDF p.32-36): Pure monochrome Elevation + Section A-A + Exact sample SĐNL (ZERO realistic louvers/signs/colors!)
 */

import {
  SHEET_W,
  SHEET_H,
  LW,
  esc,
  fmtVn,
  svgSheetFrame,
  cadSampleTitleBlock,
  svgSampleBomTable,
  svgSampleNotes,
  svgLeaderCallout,
  svgSectionCutArrow,
  svgDimH,
  svgDimV,
  svgWeldSymbol,
  wrapSheetSvg,
} from './cadCore.js';
import { drawRealisticSteelTower } from './cadEquipment.js';

function gndEarthSymbol(cx, cy, p) {
  return `
    <line x1="${cx}" y1="${cy - 8}" x2="${cx}" y2="${cy}" stroke="${p.ink}" stroke-width="1.2"/>
    <line x1="${cx - 9}" y1="${cy}" x2="${cx + 9}" y2="${cy}" stroke="${p.ink}" stroke-width="1.35"/>
    <line x1="${cx - 6}" y1="${cy + 3.5}" x2="${cx + 6}" y2="${cy + 3.5}" stroke="${p.ink}" stroke-width="1.15"/>
    <line x1="${cx - 3}" y1="${cy + 7}" x2="${cx + 3}" y2="${cy + 7}" stroke="${p.ink}" stroke-width="0.95"/>
  `;
}

/** Simple monochrome CSV arrester silhouette matching PDF p.24 */
function drawSampleArrester(cx, yBot, h, p) {
  const yTop = yBot - h;
  let ribs = '';
  for (let i = 1; i <= 5; i++) {
    const ry = yTop + (h * i) / 6;
    ribs += `<line x1="${(cx - 8).toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(cx + 8).toFixed(1)}" y2="${ry.toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>`;
  }
  return `
    <rect x="${(cx - 3.8).toFixed(1)}" y="${yTop.toFixed(1)}" width="7.6" height="${h.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
    ${ribs}
    <line x1="${cx}" y1="${(yTop - 6).toFixed(1)}" x2="${cx}" y2="${yTop.toFixed(1)}" stroke="${p.ink}" stroke-width="1.2"/>
  `;
}

/** Simple monochrome tapered BTLT pole matching PDF p.32-35 (NO climbing warning signs!) */
function drawSamplePole(cx, yTop, yBot, rTop, rBot, p) {
  return `
    <polygon points="${(cx - rTop).toFixed(1)},${yTop} ${(cx + rTop).toFixed(1)},${yTop} ${(cx + rBot).toFixed(1)},${yBot} ${(cx - rBot).toFixed(1)},${yBot}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
    <line x1="${cx}" y1="${yTop - 8}" x2="${cx}" y2="${yBot + 8}" stroke="${p.ink}" stroke-width="0.5" stroke-dasharray="10,3,2,3"/>
  `;
}

/** Simple monochrome ribbed MBA rectangle matching PDF p.32-36 (NO conservator, NO kVA badge box!) */
function drawSampleMba(cx, yBase, w, h, p, sideView = false) {
  const x0 = cx - w / 2;
  const y0 = yBase - h;
  const nLines = sideView ? 7 : 13;
  let fins = '';
  for (let i = 1; i < nLines; i++) {
    const lx = x0 + (w * i) / nLines;
    fins += `<line x1="${lx.toFixed(1)}" y1="${y0 + 5}" x2="${lx.toFixed(1)}" y2="${yBase - 6}" stroke="${p.ink}" stroke-width="0.65"/>`;
  }
  const bXs = sideView ? [cx - w * 0.16, cx + w * 0.18] : [cx - w * 0.24, cx, cx + w * 0.24];
  const bushings = bXs.map((bx) => `
    <line x1="${bx.toFixed(1)}" y1="${y0 - 2}" x2="${bx.toFixed(1)}" y2="${y0 - 17}" stroke="${p.ink}" stroke-width="1.4"/>
    <line x1="${(bx - 3.5).toFixed(1)}" y1="${y0 - 6}" x2="${(bx + 3.5).toFixed(1)}" y2="${y0 - 6}" stroke="${p.ink}" stroke-width="0.9"/>
    <line x1="${(bx - 3.5).toFixed(1)}" y1="${y0 - 10}" x2="${(bx + 3.5).toFixed(1)}" y2="${y0 - 10}" stroke="${p.ink}" stroke-width="0.9"/>
    <line x1="${(bx - 3).toFixed(1)}" y1="${y0 - 14}" x2="${(bx + 3).toFixed(1)}" y2="${y0 - 14}" stroke="${p.ink}" stroke-width="0.9"/>
  `).join('');
  return `
    <g>
      <rect x="${(x0 + 4).toFixed(1)}" y="${(yBase - 5).toFixed(1)}" width="${(w - 8).toFixed(1)}" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${w.toFixed(1)}" height="${(h - 5).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${(x0 - 3).toFixed(1)}" y="${(y0 - 3).toFixed(1)}" width="${(w + 6).toFixed(1)}" height="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${fins}
      ${bushings}
    </g>
  `;
}

/** Simple monochrome LV Cabinet box matching PDF p.32-36 (ZERO louvers, ZERO warning triangle, ZERO meter window!) */
function drawSampleCabinet(x, y, w, h, p, opts = {}) {
  const showLabel = opts.showLabel !== false;
  const splitDoor = Boolean(opts.splitDoor);
  return `
    <g>
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      ${splitDoor ? `
        <rect x="${(x + 2.5).toFixed(1)}" y="${(y + 2.5).toFixed(1)}" width="${(w - 5).toFixed(1)}" height="${(h - 5).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.7"/>
        <line x1="${(x + w * 0.42).toFixed(1)}" y1="${(y + 2.5).toFixed(1)}" x2="${(x + w * 0.42).toFixed(1)}" y2="${(y + h - 2.5).toFixed(1)}" stroke="${p.ink}" stroke-width="0.85"/>
        <rect x="${(x + w * 0.56).toFixed(1)}" y="${(y + 11).toFixed(1)}" width="${(w * 0.24).toFixed(1)}" height="3.2" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      ` : ''}
      ${showLabel ? `
        <text x="${(x + w / 2).toFixed(1)}" y="${(y + h * 0.46).toFixed(1)}" fill="${p.ink}" font-size="6.8" font-weight="600" text-anchor="middle">TỦ ĐIỆN</text>
        <text x="${(x + w / 2).toFixed(1)}" y="${(y + h * 0.62).toFixed(1)}" fill="${p.ink}" font-size="6.8" font-weight="600" text-anchor="middle">HẠ THẾ</text>
      ` : ''}
    </g>
  `;
}

function drawSampleFco(cx, yArm, p, dir = 1) {
  const dx = dir * 8;
  return `
    <line x1="${cx}" y1="${yArm}" x2="${cx + dx * 0.3}" y2="${yArm - 6}" stroke="${p.ink}" stroke-width="1.2"/>
    <line x1="${cx + dx * 0.3}" y1="${yArm - 4}" x2="${cx + dx}" y2="${yArm - 22}" stroke="${p.ink}" stroke-width="1.9"/>
    <line x1="${cx + dx * 0.2 - 3}" y1="${yArm - 9}" x2="${cx + dx * 0.2 + 4}" y2="${yArm - 11}" stroke="${p.ink}" stroke-width="0.95"/>
    <line x1="${cx + dx * 0.5 - 3}" y1="${yArm - 14}" x2="${cx + dx * 0.5 + 4}" y2="${yArm - 16}" stroke="${p.ink}" stroke-width="0.95"/>
  `;
}

function drawSamplePinInsulator(cx, yArm, p) {
  return `
    <line x1="${cx}" y1="${yArm}" x2="${cx}" y2="${yArm - 12}" stroke="${p.ink}" stroke-width="1.35"/>
    <ellipse cx="${cx}" cy="${yArm - 6}" rx="4.2" ry="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
    <ellipse cx="${cx}" cy="${yArm - 10}" rx="3.5" ry="1.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
  `;
}

// =========================================================================
// TBA-118 (12m), TBA-119 (14m), TBA-119A (16m) — HỆ DÂY NỐI TIẾP ĐỊA TRỤ (PDF p.24-26 EXACT LAYOUT!)
// =========================================================================
export function renderGndWireSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const rawElevs = Array.isArray(g.elevs_mm) ? g.elevs_mm.map(Number) : [10200, 8700, 6000, 4000, 3000, 0];
  const elevsDesc = [...rawElevs].sort((a, b) => b - a);
  const maxElev = Math.max(10000, elevsDesc[0] || 10200);

  const yTop = 128, yGnd = 640;
  const yAtMm = (mm) => yGnd - (mm / maxElev) * (yGnd - yTop);
  const xR1 = 186, xR2 = 398, xR3 = 650;
  const yPipeTop = yAtMm(3000);

  const r1Flags = elevsDesc.filter((m) => m > 0).map((mm) => {
    const ey = yAtMm(mm);
    return `
      <line x1="${xR1 - 100}" y1="${ey.toFixed(1)}" x2="${xR1 - 24}" y2="${ey.toFixed(1)}" stroke="${p.ink}" stroke-width="0.75"/>
      <line x1="${xR1 - 56}" y1="${ey.toFixed(1)}" x2="${xR1 - 56}" y2="${(ey - 12).toFixed(1)}" stroke="${p.ink}" stroke-width="0.75"/>
      <polygon points="${xR1 - 56},${(ey - 13).toFixed(1)} ${xR1 - 58.5},${(ey - 8).toFixed(1)} ${xR1 - 53.5},${(ey - 8).toFixed(1)}" fill="${p.ink}"/>
      <text x="${xR1 - 62}" y="${(ey - 8).toFixed(1)}" fill="${p.ink}" font-size="8.2" font-weight="600" text-anchor="end">${mm}</text>
      <polyline points="${xR1},${ey.toFixed(1)} ${xR1 + 26},${(ey - 12).toFixed(1)} ${xR1 + 88},${(ey - 12).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="${xR1 + 19}" cy="${(ey - 5).toFixed(1)}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${xR1 + 36}" y="${(ey - 16).toFixed(1)}" fill="${p.ink}" font-size="8.0">cờ nối đất</text>
    `;
  }).join('');

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. DÂY NỐI TIẾP ĐỊA CHỐNG SÉT (Φ12 mạ kẽm) -->
      <text x="${xR1}" y="68" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle">DÂY NỐI TIẾP</text>
      <text x="${xR1}" y="81" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle" text-decoration="underline">ĐỊA CHỐNG SÉT</text>
      <line x1="${xR1}" y1="${yTop}" x2="${xR1}" y2="${yGnd + 38}" stroke="${p.ink}" stroke-width="1.35"/>
      <rect x="${xR1 - 2.5}" y="${yPipeTop.toFixed(1)}" width="5" height="${(yGnd - yPipeTop).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${r1Flags}
      ${svgLeaderCallout(xR1 - 14, yAtMm(5200), xR1 - 1, yAtMm(5200) + 18, 'Dây nối tiếp địa Φ', p, { dir: -1, fontSize: 8.0, bold: false, shelfW: 86, subText: '12 mạ kẽm' })}
      ${svgLeaderCallout(xR1 - 14, yPipeTop + 44, xR1 - 3, yPipeTop + 62, 'Ống nhựa', p, { dir: -1, fontSize: 8.0, bold: false, shelfW: 76, subText: 'HPDE Fi20' })}
      <line x1="${xR1 - 92}" y1="${yGnd}" x2="${xR1 - 14}" y2="${yGnd}" stroke="${p.ink}" stroke-width="0.8"/>
      <text x="${xR1 - 58}" y="${yGnd - 10}" fill="${p.ink}" font-size="8.0" text-anchor="end">0.00</text>
      <rect x="${xR1 - 3.5}" y="${yGnd + 16}" width="7" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      ${svgLeaderCallout(xR1 + 26, yGnd - 4, xR1 + 3, yGnd + 22, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 80 })}
      ${gndEarthSymbol(xR1, yGnd + 46, p)}
      ${svgLeaderCallout(xR1 - 44, yGnd + 66, xR1 - 4, yGnd + 42, 'Nối vào hệ thống', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 86, subText: 'tiếp địa chống sét' })}

      <!-- 2. CHI TIẾT CỜ NỐI ĐẤT (TOP CENTER BOX matching PDF p.24!) -->
      <g transform="translate(450, 72)">
        <rect x="0" y="0" width="276" height="180" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.05"/>
        <text x="138" y="24" fill="${p.ink}" font-size="9.0" font-weight="700" text-anchor="middle" text-decoration="underline">CHI TIẾT CỜ NỐI ĐẤT</text>
        <rect x="68" y="106" width="52" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="82" cy="117" r="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        <circle cx="101" cy="117" r="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <rect x="102" y="114.5" width="146" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgLeaderCallout(74, 82, 86, 106, 'Khuy nối đất', p, { dir: -1, fontSize: 8.0, bold: false, shelfW: 54 })}
        ${svgLeaderCallout(156, 78, 174, 114, 'Dây nối', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 46 })}
        ${svgLeaderCallout(58, 158, 80, 122, 'lỗ φ 20', p, { dir: -1, fontSize: 8.0, bold: false, shelfW: 38 })}
        ${svgLeaderCallout(92, 158, 101, 121, 'lỗ φ 10', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 38 })}
        ${svgDimH(68, 120, 96, '100', p, -3, p.dimCyan, 7.2)}
        ${svgDimV(56, 106, 128, '40', p, -5, p.dimCyan, 7.2)}
        ${svgDimH(102, 248, 144, '200', p, 10, p.dimCyan, 7.6)}
      </g>

      <!-- 3. DÂY NỐI TIẾP ĐỊA LÀM VIỆC (Φ12 mạ kẽm) -->
      <g>
        <text x="${xR2}" y="310" fill="${p.ink}" font-size="8.6" font-weight="700" text-anchor="middle" text-decoration="underline">DÂY NỐI TIẾP ĐỊA LÀM VIỆC</text>
        <line x1="${xR2}" y1="350" x2="${xR2}" y2="${yGnd + 38}" stroke="${p.ink}" stroke-width="1.35"/>
        <rect x="${xR2 - 2.5}" y="${yPipeTop.toFixed(1)}" width="5" height="${(yGnd - yPipeTop).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        <polyline points="${xR2 - 26},336 ${xR2},352" fill="none" stroke="${p.ink}" stroke-width="1.05"/>
        <circle cx="${xR2 - 26}" cy="336" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(xR2 - 24, 372, xR2 - 8, 356, 'Nối trung tính', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 66 })}
        ${svgLeaderCallout(xR2 + 26, 388, xR2 + 2, 354, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}
        <polyline points="${xR2 - 26},500 ${xR2},514" fill="none" stroke="${p.ink}" stroke-width="1.05"/>
        <circle cx="${xR2 - 26}" cy="500" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(xR2 - 24, 530, xR2 - 8, 514, 'Nối trung tính', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 66 })}
        ${svgLeaderCallout(xR2 + 26, 534, xR2 + 2, 514, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}
        ${svgLeaderCallout(xR2 + 24, 466, xR2 + 1, 456, 'Dây nối tiếp địa Φ', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 84, subText: '12 mạ kẽm' })}
        ${svgLeaderCallout(xR2 - 14, yPipeTop + 44, xR2 - 3, yPipeTop + 62, 'Ống nhựa', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 76, subText: 'HPDE Fi20' })}
        <line x1="${xR2 - 74}" y1="${yGnd}" x2="${xR2 - 10}" y2="${yGnd}" stroke="${p.ink}" stroke-width="0.8"/>
        <text x="${xR2 - 48}" y="${yGnd - 10}" fill="${p.ink}" font-size="8.0" text-anchor="end">0.00</text>
        <rect x="${xR2 - 3.5}" y="${yGnd + 16}" width="7" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(xR2 + 26, yGnd + 24, xR2 + 3, yGnd + 22, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}
        ${gndEarthSymbol(xR2, yGnd + 46, p)}
        ${svgLeaderCallout(xR2 - 36, yGnd + 66, xR2 - 4, yGnd + 42, 'Nối vào hệ thống', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 84, subText: 'tiếp địa làm việc' })}
      </g>

      <!-- 4. DÂY NỐI TIẾP ĐỊA CSV (Φ12 mạ kẽm) -->
      <g>
        <text x="${xR3}" y="302" fill="${p.ink}" font-size="8.6" font-weight="700" text-anchor="middle" text-decoration="underline">DÂY NỐI TIẾP ĐỊA CSV</text>
        <line x1="${xR3}" y1="350" x2="${xR3}" y2="${yGnd + 38}" stroke="${p.ink}" stroke-width="1.35"/>
        <rect x="${xR3 - 2.5}" y="${yPipeTop.toFixed(1)}" width="5" height="${(yGnd - yPipeTop).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        <polyline points="${xR3 - 26},336 ${xR3},352" fill="none" stroke="${p.ink}" stroke-width="1.05"/>
        <circle cx="${xR3 - 26}" cy="336" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(xR3 - 24, 372, xR3 - 8, 356, 'Nối đất CSV', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 62 })}
        ${svgLeaderCallout(xR3 + 26, 388, xR3 + 2, 354, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}
        ${svgLeaderCallout(xR3 + 24, 466, xR3 + 1, 456, 'Dây nối tiếp địa Φ', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 84, subText: '12 mạ kẽm' })}
        ${svgLeaderCallout(xR3 - 14, yPipeTop + 44, xR3 - 3, yPipeTop + 62, 'Ống nhựa', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 76, subText: 'HPDE Fi20' })}
        <line x1="${xR3 - 74}" y1="${yGnd}" x2="${xR3 - 10}" y2="${yGnd}" stroke="${p.ink}" stroke-width="0.8"/>
        <text x="${xR3 - 48}" y="${yGnd - 10}" fill="${p.ink}" font-size="8.0" text-anchor="end">0.00</text>
        <rect x="${xR3 - 3.5}" y="${yGnd + 16}" width="7" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(xR3 + 26, yGnd + 24, xR3 + 3, yGnd + 22, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}
        ${gndEarthSymbol(xR3, yGnd + 46, p)}
        ${svgLeaderCallout(xR3 - 36, yGnd + 66, xR3 - 4, yGnd + 42, 'Nối vào hệ thống', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 84, subText: 'tiếp địa làm việc' })}
      </g>

      <!-- 5. TOP-RIGHT: SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CSV (exact PDF p.24 position!) -->
      <g transform="translate(866, 70)">
        <text x="156" y="10" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CSV</text>
        ${[88, 156, 224].map((cx) => drawSampleArrester(cx, 88, 48, p)).join('')}
        ${svgLeaderCallout(64, 68, 84, 68, 'CSV', p, { dir: -1, fontSize: 7.8, bold: true, shelfW: 24 })}
        <path d="M 88,88 L 88,166 L 156,188" fill="none" stroke="${p.ink}" stroke-width="1.35"/>
        <line x1="156" y1="88" x2="156" y2="274" stroke="${p.ink}" stroke-width="1.45"/>
        <path d="M 224,88 L 224,166 L 156,188" fill="none" stroke="${p.ink}" stroke-width="1.35"/>
        <circle cx="156" cy="188" r="3.6" fill="${p.ink}"/>
        <rect x="152" y="272" width="8" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgLeaderCallout(74, 126, 87, 114, 'Dây đồng mềm M35', p, { dir: -1, fontSize: 7.6, bold: true, shelfW: 82 })}
        ${svgLeaderCallout(258, 122, 224, 92, 'Chiều dài >=60cm', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 76, tx2: 224, ty2: 164 })}
        ${svgLeaderCallout(126, 200, 152, 188, 'Dùng 4 đầu cốt bắt', p, { dir: -1, fontSize: 7.6, bold: true, shelfW: 82 })}
        ${svgLeaderCallout(176, 202, 157, 210, 'Dây nối tiếp địa từ', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 82, subText: 'CSV đến tiếp địa gốc' })}
        ${svgLeaderCallout(144, 282, 152, 278, 'đầu cốt bắt vào tiếp địa gốc', p, { dir: -1, fontSize: 7.6, bold: true, shelfW: 112 })}
      </g>
    </g>
  `;

  // EXACT PDF p.24 order on right side: Ghi chú (mid-right) ABOVE BOM Table (lower-right above Title Block)!
  const notesRes = svgSampleNotes(824, 368, 456, sheet.notes || [], p, 8.2);
  const bomRes = svgSampleBomTable(788, 506, sheet.bom, p, { colWScale: 0.96, fontSize: 7.3, headFs: 7.2, minRowH: 14.5 });

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + notesRes.svg + bomRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// TBA-120 (TĐG-3C), TBA-120A (TĐG-1C), TBA-121 (TĐG-6C), TBA-122 (TĐG-9C), TBA-122A (TĐ-24..60)
// =========================================================================
export function renderGndPlanSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};

  // ---- TBA-122A: TIẾP ĐỊA TRẠM (TĐ-24 / TĐ-32 / TĐ-38 / TĐ-48 / TĐ-60 — PDF p.31 exact monochrome!) ----
  if (sheet.id === 'TBA-122A' || g.type === 'station_rods') {
    const activeCode = result?.sample_drawings?.grounding_active_code || 'TĐ-24';
    const variants = Array.isArray(sheet.variants_bom) ? sheet.variants_bom : [];

    let tablesSvg = '';
    let ty = 36;
    const tx = 708;
    const tw = 582;
    const colXs = [0, 24, 194, 250, 286, 348, 418, 488];
    variants.forEach((v) => {
      const isAct = v.code === activeCode;
      const capKg = +(v.rods * 0.572).toFixed(2);
      const rH = 14.0;
      const rows3 = [
        ['1', 'Cọc thép L63x63x6', '2000', String(v.rods), '11,440', fmtVn(v.rod_kg, 2)],
        ['2', 'Thanh liên kết dùng thép tròn fi 12', String(v.wire_mm), '1', fmtVn(v.wire_kg, 2), fmtVn(v.wire_kg, 2)],
        ['3', 'Bịt đầu cọc L63x63x6', '100', String(v.rods), '0,572', fmtVn(capKg, 2)],
      ];
      tablesSvg += `
        <g transform="translate(${tx}, ${ty})" font-family="'Segoe UI', Arial, sans-serif" font-size="6.7">
          <rect x="0" y="0" width="${tw}" height="15" fill="${p.bg}" stroke="${p.frame}" stroke-width="${isAct ? 1.25 : 0.85}"/>
          <text x="${tw / 2}" y="10.5" fill="${p.ink}" font-weight="800" text-anchor="middle">HỆ TIẾP ĐỊA ${v.rods} CỌC: ${v.code}${isAct ? ' (CẤU HÌNH ĐANG CHỌN)' : ''}</text>
          <rect x="0" y="15" width="${tw}" height="14" fill="${p.bg}" stroke="${p.frame}" stroke-width="0.75"/>
          <text x="12" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">STT</text>
          <text x="109" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Tên vật liệu</text>
          <text x="222" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">KT (mm)</text>
          <text x="268" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">SL</text>
          <text x="317" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Đ.vị (kg)</text>
          <text x="383" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">T.bộ (kg)</text>
          <text x="500" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Tổng hợp KL (chưa mạ / đã mạ)</text>
          ${rows3.map((r, ri) => {
            const ry = 29 + ri * rH;
            return `
              <rect x="0" y="${ry}" width="${tw}" height="${rH}" fill="${p.bg}" stroke="${p.frame}" stroke-width="0.55"/>
              <line x1="${colXs[1]}" y1="${ry}" x2="${colXs[1]}" y2="${ry + rH}" stroke="${p.frame}" stroke-width="0.5"/>
              <line x1="${colXs[2]}" y1="${ry}" x2="${colXs[2]}" y2="${ry + rH}" stroke="${p.frame}" stroke-width="0.5"/>
              <line x1="${colXs[3]}" y1="${ry}" x2="${colXs[3]}" y2="${ry + rH}" stroke="${p.frame}" stroke-width="0.5"/>
              <line x1="${colXs[4]}" y1="${ry}" x2="${colXs[4]}" y2="${ry + rH}" stroke="${p.frame}" stroke-width="0.5"/>
              <line x1="${colXs[5]}" y1="${ry}" x2="${colXs[5]}" y2="${ry + rH}" stroke="${p.frame}" stroke-width="0.5"/>
              <line x1="${colXs[6]}" y1="${ry}" x2="${colXs[6]}" y2="${ry + rH}" stroke="${p.frame}" stroke-width="0.5"/>
              <text x="12" y="${ry + 10}" fill="${p.ink}" text-anchor="middle">${r[0]}</text>
              <text x="28" y="${ry + 10}" fill="${p.ink}">${esc(r[1])}</text>
              <text x="222" y="${ry + 10}" fill="${p.ink}" text-anchor="middle">${r[2]}</text>
              <text x="268" y="${ry + 10}" fill="${p.ink}" text-anchor="middle">${r[3]}</text>
              <text x="344" y="${ry + 10}" fill="${p.ink}" text-anchor="end">${r[4]}</text>
              <text x="414" y="${ry + 10}" fill="${p.ink}" font-weight="700" text-anchor="end">${r[5]}</text>
            `;
          }).join('')}
          <text x="424" y="39" fill="${p.ink}">Chưa mạ: <tspan font-weight="700">${fmtVn(v.bare_kg, 2)}</tspan> | Đã mạ: <tspan font-weight="700">${fmtVn(v.galv_kg, 2)}</tspan></text>
          <text x="424" y="53" fill="${p.ink}">Cắt vát + đục lỗ: <tspan font-weight="700">${fmtVn(v.cut_kg, 2)} kg</tspan></text>
          <text x="424" y="67" fill="${p.ink}" font-weight="800">Sau trừ: ${fmtVn(v.net_galv_kg, 2)} kg (chưa mạ ${fmtVn(v.net_bare_kg ?? (v.bare_kg - v.cut_kg), 2)})</text>
        </g>
      `;
      ty += 82;
    });

    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- 1. Along-line 2-pole plan matching PDF p.31 -->
        <g transform="translate(56, 54)">
          <line x1="20" y1="14" x2="210" y2="14" stroke="${p.ink}" stroke-width="0.95" marker-end="url(#arrowInk)"/>
          <text x="115" y="10" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Hướng tuyến đường dây</text>
          <line x1="350" y1="14" x2="540" y2="14" stroke="${p.ink}" stroke-width="0.95" marker-end="url(#arrowInk)"/>
          <text x="445" y="10" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Hướng tuyến đường dây</text>
          <rect x="242" y="24" width="76" height="54" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="264" cy="51" r="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="296" cy="51" r="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
          ${svgDimH(264, 296, 20, '2400', p, -3, p.dimCyan, 6.8)}
          ${svgDimV(332, 24, 78, '4000', p, 8, p.dimCyan, 6.8)}
          <line x1="20" y1="51" x2="242" y2="51" stroke="${p.ink}" stroke-width="1.5"/>
          <line x1="318" y1="51" x2="540" y2="51" stroke="${p.ink}" stroke-width="1.5"/>
          ${[34, 102, 170, 238, 322, 390, 458, 526].map((rx) => `<rect x="${rx - 3}" y="48" width="6" height="6" fill="${p.ink}"/>`).join('')}
          ${svgDimH(34, 102, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(102, 170, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(170, 238, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(238, 280, 92, '2000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(280, 322, 92, '2000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(322, 390, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(390, 458, 92, '4000', p, 10, p.dimCyan, 6.6)}
        </g>

        <!-- 2. SƠ ĐỒ BỐ TRÍ TIẾP ĐỊA TRẠM TBA -->
        <g transform="translate(56, 188)">
          <text x="135" y="10" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle" text-decoration="underline">SƠ ĐỒ BỐ TRÍ TIẾP ĐỊA TRẠM TBA</text>
          <rect x="82" y="20" width="16" height="86" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
          <line x1="100" y1="22" x2="100" y2="128" stroke="${p.ink}" stroke-width="1.4"/>
          <text x="76" y="42" fill="${p.ink}" font-size="7.2" text-anchor="end">Dây nối đất Φ10</text>
          <line x1="18" y1="106" x2="256" y2="106" stroke="${p.ink}" stroke-width="1.3"/>
          <rect x="18" y="106" width="238" height="9" fill="url(#soilHatch)"/>
          <line x1="24" y1="128" x2="248" y2="128" stroke="${p.ink}" stroke-width="1.8"/>
          <rect x="100" y="128" width="6" height="72" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="202" y="128" width="6" height="72" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          <circle cx="103" cy="128" r="9" fill="none" stroke="${p.ink}" stroke-width="0.9" stroke-dasharray="3,2"/>
          <text x="86" y="120" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="end">Chi tiết A</text>
          <text x="214" y="156" fill="${p.ink}" font-size="7.2">L63x63x6</text>
          <text x="214" y="167" fill="${p.ink}" font-size="7.2">L=2000</text>
        </g>

        <!-- 3. CHI TIẾT A & CẮT M-M -->
        <g transform="translate(362, 188)">
          <text x="90" y="10" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle" text-decoration="underline">CHI TIẾT A</text>
          <line x1="10" y1="36" x2="180" y2="36" stroke="${p.ink}" stroke-width="1.15"/>
          <rect x="10" y="36" width="170" height="8" fill="url(#soilHatch)"/>
          <text x="95" y="30" fill="${p.ink}" font-size="6.8" text-anchor="middle">Mặt đất tự nhiên</text>
          <rect x="64" y="64" width="10" height="72" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="61" y="58" width="16" height="6" fill="${p.ink}"/>
          <line x1="40" y1="74" x2="96" y2="74" stroke="${p.ink}" stroke-width="1.8"/>
          <text x="12" y="58" fill="${p.ink}" font-size="7.0">③ Bịt đầu cọc</text>
          <text x="12" y="76" fill="${p.ink}" font-size="7.0">② Φ12</text>
          <text x="12" y="96" fill="${p.ink}" font-size="7.0">Hàn điện h=6mm</text>
          <text x="12" y="114" fill="${p.ink}" font-size="7.0">① L63x63x6</text>
          <path d="M 128,62 L 135,62 L 135,108 L 178,108 L 178,115 L 128,115 Z" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="144" cy="96" r="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
          <text x="154" y="132" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">CẮT M-M</text>
        </g>

        <!-- 4. RÃNH ĐÀO (400 x 700) + CHI TIẾT B + NỐI DÂY NỐI ĐẤT -->
        <g transform="translate(56, 408)">
          <text x="72" y="10" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">Rãnh đào (400×700)</text>
          <line x1="16" y1="30" x2="136" y2="30" stroke="${p.ink}" stroke-width="1.25"/>
          <rect x="16" y="30" width="120" height="8" fill="url(#soilHatch)"/>
          <rect x="46" y="30" width="52" height="62" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95" stroke-dasharray="4,2"/>
          <rect x="69" y="88" width="6" height="88" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          <circle cx="72" cy="90" r="3" fill="${p.ink}"/>
          ${svgDimH(46, 98, 22, '400', p, -3, p.dimCyan, 6.8)}
          ${svgDimV(30, 30, 92, '700', p, -6, p.dimCyan, 6.8)}
          ${svgDimV(112, 88, 176, '2000', p, 9, p.dimCyan, 6.8)}

          <g transform="translate(184, 0)">
            <text x="108" y="10" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle" text-decoration="underline">CHI TIẾT B (100 | 150 | 50)</text>
            <rect x="28" y="30" width="10" height="72" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
            <polyline points="8,48 38,48 38,80" fill="none" stroke="${p.ink}" stroke-width="1.8"/>
            <text x="34" y="116" fill="${p.ink}" font-size="7.2" text-anchor="middle">Cho cọc cuối</text>
            <rect x="148" y="30" width="10" height="72" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
            <line x1="116" y1="48" x2="190" y2="48" stroke="${p.ink}" stroke-width="1.8"/>
            <text x="154" y="116" fill="${p.ink}" font-size="7.2" text-anchor="middle">Cho cọc giữa</text>
            ${svgDimV(76, 30, 48, '50', p, 8, p.dimCyan, 6.4)}
            ${svgDimV(76, 48, 86, '150', p, 8, p.dimCyan, 6.4)}
          </g>

          <g transform="translate(184, 144)">
            <text x="108" y="8" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle" text-decoration="underline">NỐI DÂY NỐI ĐẤT</text>
            <line x1="20" y1="30" x2="128" y2="30" stroke="${p.ink}" stroke-width="1.9"/>
            <line x1="82" y1="35" x2="196" y2="35" stroke="${p.ink}" stroke-width="1.9"/>
            ${svgDimH(82, 128, 48, '100', p, 9, p.dimCyan, 6.8)}
            ${svgWeldSymbol(105, 30, 'h=6mm', p, -1)}
          </g>
        </g>
      </g>
    `;

    const notesRes = svgSampleNotes(56, 682, 620, sheet.notes || [], p, 7.6);

    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + tablesSvg + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
    );
  }

  // ---- DEEP-WELL GROUNDING: TBA-120 (TĐG-3C), TBA-120A (TĐG-1C), TBA-121 (TĐG-6C), TBA-122 (TĐG-9C) — PDF p.27-30 EXACT LAYOUT! ----
  const wells = Number(g.wells || 3);
  const auxRods = Number(g.aux_rods || 0);
  const is1C = wells === 1;

  const planSvg = is1C ? `
    <g transform="translate(360, 74)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="240" y="14" fill="${p.ink}" font-size="10.2" font-weight="700" text-anchor="middle">MẶT BẰNG BỐ TRÍ TIẾP ĐỊA CỘT TĐG-1C</text>
      <text x="240" y="42" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">VỊ TRÍ LẮP ĐẶT (1,0m)</text>
      <circle cx="222" cy="76" r="8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="228" y1="70" x2="254" y2="54" stroke="${p.ink}" stroke-width="1.5"/>
      <circle cx="254" cy="54" r="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <circle cx="254" cy="54" r="2" fill="${p.ink}"/>
      <line x1="60" y1="102" x2="420" y2="102" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="60" y1="142" x2="420" y2="142" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="240" y="126" fill="${p.ink}" font-size="8.4" font-weight="600" text-anchor="middle">Đường giao thông</text>
    </g>
  ` : `
    <g transform="translate(370, 74)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="230" y="14" fill="${p.ink}" font-size="10.2" font-weight="700" text-anchor="middle">MẶT BẰNG BỐ TRÍ TIẾP ĐỊA TRẠM BIẾN ÁP</text>
      <line x1="144" y1="102" x2="314" y2="102" stroke="${p.ink}" stroke-width="1.25"/>
      <!-- Centered Trụ TBA (2 circles) -->
      <circle cx="216" cy="84" r="7.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <circle cx="234" cy="84" r="7.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <line x1="216" y1="91.5" x2="229" y2="102" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="234" y1="91.5" x2="229" y2="102" stroke="${p.ink}" stroke-width="1.0"/>
      <text x="225" y="68" fill="${p.ink}" font-size="8.2" font-weight="600" text-anchor="middle">Trụ TBA</text>
      <!-- Wells symmetrically distributed left & right at 10m -->
      ${Array.from({ length: Math.min(wells, 9) }, (_, i) => {
        const wx = wells <= 3 ? [146, 229, 312][i] : (132 + (194 * i) / (Math.min(wells, 9) - 1));
        return `
          <circle cx="${wx.toFixed(1)}" cy="102" r="4.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
          <circle cx="${wx.toFixed(1)}" cy="102" r="1.6" fill="${p.ink}"/>
        `;
      }).join('')}
      <!-- 4 aux rods in center at 3m|3m|3m|3m -->
      ${auxRods > 0 ? [174, 202, 256, 284].map((rx) => `<line x1="${rx}" y1="102" x2="${rx}" y2="112" stroke="${p.ink}" stroke-width="1.2"/>`).join('') : ''}
      ${svgDimH(146, 229, 94, '10m', p, -3, p.dimCyan, 7.6)}
      ${svgDimH(229, 312, 94, '10m', p, -3, p.dimCyan, 7.6)}
      ${auxRods > 0 ? svgDimH(174, 202, 118, '3m', p, -3, p.dimCyan, 6.8) + svgDimH(202, 229, 118, '3m', p, -3, p.dimCyan, 6.8) + svgDimH(229, 256, 118, '3m', p, -3, p.dimCyan, 6.8) + svgDimH(256, 284, 118, '3m', p, -3, p.dimCyan, 6.8) : ''}
      ${svgLeaderCallout(266, 74, 250, 102, 'Dây liên kết cọc', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 86, subText: 'tiếp địa φ12' })}
      ${auxRods > 0 ? svgLeaderCallout(304, 140, 284, 106, `${auxRods} cọc tiếp địa`, p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 82, subText: 'L63x63x6-2m' }) : ''}
    </g>
  `;

  const wellSection = `
    <g transform="translate(166, 256)" font-family="'Segoe UI', Arial, sans-serif">
      ${svgLeaderCallout(74, 10, 92, 32, 'Rãnh tiếp địa', p, { dir: -1, fontSize: 8.4, bold: false, shelfW: 66 })}
      <line x1="18" y1="34" x2="138" y2="34" stroke="${p.ink}" stroke-width="1.15"/>
      <rect x="18" y="34" width="60" height="7" fill="url(#soilHatch)"/>
      <rect x="108" y="34" width="30" height="7" fill="url(#soilHatch)"/>
      <rect x="78" y="34" width="30" height="56" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <line x1="93" y1="88" x2="93" y2="176" stroke="${p.ink}" stroke-width="1.35"/>
      <rect x="90" y="172" width="6" height="142" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <polygon points="90,314 96,314 93,322" fill="${p.ink}"/>
      ${svgDimH(78, 108, 40, '400', p, -3, p.dimCyan, 6.8)}
      ${svgDimV(26, 34, 90, '800', p, -6, p.dimCyan, 7.0)}
      ${svgDimV(26, 90, 174, '4.000', p, -6, p.dimCyan, 7.0)}
      ${svgDimV(26, 174, 318, '6.000', p, -6, p.dimCyan, 7.0)}
      ${svgLeaderCallout(122, 114, 94, 134, 'Dây nối cọc tiếp', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 86, subText: 'địa φ12' })}
      ${svgLeaderCallout(122, 178, 97, 198, 'Lỗ khoan sâu 10m', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 88 })}
    </g>
  `;

  const pipeDetail = `
    <g transform="translate(420, 306)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="58" y="0" fill="${p.ink}" font-size="8.4" font-weight="700" text-anchor="middle" text-decoration="underline">Cọc tiếp địa</text>
      <text x="58" y="12" fill="${p.ink}" font-size="8.4" font-weight="700" text-anchor="middle" text-decoration="underline">ống thép tráng kẽm</text>
      <line x1="60" y1="36" x2="60" y2="108" stroke="${p.ink}" stroke-width="1.35"/>
      <rect x="55" y="76" width="8" height="176" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <polygon points="55,252 63,252 59,262" fill="${p.ink}"/>
      ${svgDimV(82, 46, 76, '200', p, 7, p.dimCyan, 6.8)}
      ${svgDimV(82, 76, 108, '200', p, 7, p.dimCyan, 6.8)}
      ${svgDimV(42, 76, 256, '6000', p, -6, p.dimCyan, 6.8)}
      ${svgLeaderCallout(92, 34, 61, 52, 'Dây nối cọc tiếp', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 84, subText: 'địa φ12' })}
      ${svgLeaderCallout(44, 76, 56, 84, 'Mối hàn', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 44, subText: 'h=6mm' })}
      ${svgLeaderCallout(96, 148, 64, 134, 'Ống thép', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 96, subText: 'tráng kẽm φ42-2.3mm' })}
    </g>
  `;

  const weldAndRoot = `
    <g transform="translate(734, 308)" font-family="'Segoe UI', Arial, sans-serif">
      <!-- Hàn nối tiếp địa (left) + Dây nối tiếp địa gốc (right, side-by-side matching PDF p.27!) -->
      <text x="44" y="4" fill="${p.ink}" font-size="8.4" font-weight="700" text-anchor="middle" text-decoration="underline">Hàn nối tiếp địa</text>
      <line x1="12" y1="36" x2="72" y2="36" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="42" y1="40" x2="112" y2="40" stroke="${p.ink}" stroke-width="1.6"/>
      ${svgDimH(42, 72, 26, '100', p, -3, p.dimCyan, 6.8)}
      ${svgLeaderCallout(34, 70, 56, 40, 'Hàn nối h=6mm', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 72 })}

      <g transform="translate(154, 0)">
        <text x="158" y="4" fill="${p.ink}" font-size="8.4" font-weight="700" text-anchor="middle" text-decoration="underline">Dây nối tiếp địa gốc</text>
        <rect x="40" y="38" width="52" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        <circle cx="52" cy="49" r="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <rect x="74" y="46.5" width="194" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgLeaderCallout(50, 20, 62, 38, 'Khuy nối đất', p, { dir: -1, fontSize: 7.8, bold: false, shelfW: 54 })}
        ${svgLeaderCallout(176, 22, 154, 46, 'Dây nối φ12', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 62 })}
        ${svgLeaderCallout(32, 92, 50, 55, 'lỗ φ 20', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 36 })}
        ${svgDimH(40, 92, 30, '100', p, -3, p.dimCyan, 6.8)}
        ${svgDimH(74, 268, 70, '3000', p, 9, p.dimCyan, 7.0)}
      </g>
    </g>
  `;

  // EXACT PDF p.27 layout: BOM bottom-right (y=438), Ghi chú bottom-left (x=122, y=644)!
  const bomRes = svgSampleBomTable(690, 438, sheet.bom, p, { colWScale: 1.02, fontSize: 7.8, headFs: 7.6, minRowH: 15.5 });
  const notesRes = svgSampleNotes(122, 646, 512, sheet.notes || [], p, 8.2);

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + planSvg + wellSection + pipeDetail + weldAndRoot + bomRes.svg + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// TBA-123, TBA-124, TBA-125, TBA-126, TBA-127 — MẶT CẮT & SƠ ĐỒ NGUYÊN LÝ (PDF p.32-36 EXACT MONOCHROME MATCH!)
// =========================================================================
export function renderSdnlSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const isHinh2 = variant === 'hinh2';
  const isSteel = variant === 'steel';
  const isDual = variant === 'dual' || variant === 'dual_long' || variant === 'dual_doc';
  const elevs = Array.isArray(g.elevs) ? g.elevs : ['9.000 (10.200)', '7.500 (8.700)', '4.000', '1.500', '00'];

  const yTop = 86;
  const yGnd = 688;
  let elevMap;
  if (isHinh2) {
    elevMap = [
      { y: 94, lbl: elevs[0] || '12.200 (10.200)', role: 'top' },
      { y: 214, lbl: elevs[1] || '10.700 (8.700)', role: 'fco' },
      { y: 318, lbl: elevs[2] || '9.200 (7.200)', role: 'stg' },
      { y: 506, lbl: elevs[3] || '4.000', role: 'mba' },
      { y: 604, lbl: elevs[4] || '1.500', role: 'cab' },
      { y: yGnd, lbl: elevs[5] || '00', role: 'gnd' },
    ];
  } else if (isSteel) {
    elevMap = [
      { y: 156, lbl: elevs[0] || '10000', role: 'top' },
      { y: 234, lbl: elevs[1] || '9000', role: 'fco' },
      { y: 318, lbl: elevs[2] || '7500', role: 'stg' },
      { y: 462, lbl: elevs[3] || '4000', role: 'mba' },
      { y: yGnd, lbl: elevs[4] || '0.00', role: 'gnd' },
    ];
  } else {
    elevMap = [
      { y: 120, lbl: elevs[0] || '9.000 (10.200)', role: 'fco' },
      { y: 226, lbl: elevs[1] || '7.500 (8.700)', role: 'stg' },
      { y: 472, lbl: elevs[2] || '4.000', role: 'mba' },
      { y: 588, lbl: elevs[3] || '1.500', role: 'cab' },
      { y: yGnd, lbl: elevs[4] || '00', role: 'gnd' },
    ];
  }

  const yRole = (r, fb) => (elevMap.find((e) => e.role === r)?.y ?? fb);
  const yArmTop = yRole('top', yTop + 16);
  const yFco = yRole('fco', 214);
  const yStg = yRole('stg', 318);
  const yMba = yRole('mba', 488);
  const yCab = yRole('cab', 604);

  const cx1 = isSteel ? 426 : (isHinh2 ? 224 : 236);
  const cx2 = isSteel ? 662 : (isHinh2 ? 648 : 576);

  let frontStructure = '';
  let sideStructure = '';
  const drawUndergroundFnd = (cx, w) => `
    <rect x="${cx - w / 2}" y="${yGnd + 36}" width="${w}" height="22" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="1.0"/>
    <rect x="${cx - 9}" y="${yGnd}" width="18" height="36" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9" stroke-dasharray="4,2"/>
  `;

  if (isHinh2) {
    // TBA-125 (PDF p.34 exact monochrome match!)
    const pL = cx1 - 102, pR = cx1 + 102;
    frontStructure = `
      ${drawSamplePole(pL, 64, yGnd, 5.5, 10.5, p)}
      ${drawSamplePole(pR, 64, yGnd, 5.5, 10.5, p)}
      <rect x="${pL - 18}" y="${yArmTop - 4}" width="${pR - pL + 36}" height="8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[pL + 26, cx1, pR - 26].map((ix) => `<circle cx="${ix}" cy="${yArmTop}" r="4.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>`).join('')}
      <rect x="${pL - 18}" y="${yFco - 4}" width="${pR - pL + 36}" height="8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[pL + 58, cx1, pR - 58].map((fx) => `<rect x="${fx - 3}" y="${yFco - 10}" width="6" height="24" fill="${p.ink}"/>`).join('')}
      <rect x="${pL - 18}" y="${yStg - 4}" width="${pR - pL + 36}" height="8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[pL + 58, cx1, pR - 58].map((ix) => `<circle cx="${ix}" cy="${yStg}" r="4.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>`).join('')}
      <!-- MBA beam & simple monochrome MBA -->
      <rect x="${pL - 18}" y="${yMba - 6}" width="${pR - pL + 36}" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      ${drawSampleMba(cx1, yMba - 6, 86, 68, p, false)}
      <!-- Cabinet support bars & simple 2-door cabinet (PDF p.34!) -->
      <rect x="${pL - 18}" y="${yCab - 42}" width="${pR - pL + 36}" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${pL - 18}" y="${yCab + 2}" width="${pR - pL + 36}" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${drawSampleCabinet(cx1 - 34, yCab - 48, 68, 60, p, { showLabel: false, splitDoor: true })}
      <!-- HV & LV cable drops strapped along poles -->
      <path d="M ${pL + 26},${yArmTop} L ${pL + 58},${yFco} L ${pL + 58},${yStg} L ${cx1 - 20},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1},${yArmTop} L ${cx1},${yFco} L ${cx1},${yStg} L ${cx1},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${pR - 26},${yArmTop} L ${pR - 58},${yFco} L ${pR - 58},${yStg} L ${cx1 + 20},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1 - 24},${yMba - 76} Q ${pL + 6},${yMba - 70} ${pL + 6},${yCab + 18} Q ${pL + 24},${yCab + 34} ${cx1 - 18},${yCab + 12}" fill="none" stroke="${p.ink}" stroke-width="1.6"/>
      <path d="M ${cx1 + 24},${yMba - 76} Q ${pR - 6},${yMba - 70} ${pR - 6},${yCab + 18} Q ${pR - 24},${yCab + 34} ${cx1 + 18},${yCab + 12}" fill="none" stroke="${p.ink}" stroke-width="1.6"/>
      ${svgLeaderCallout(pR + 34, yMba - 56, pR - 2, yMba - 74, 'Đai thép', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 54, subText: 'giữ cáp' })}
      ${svgLeaderCallout(pR + 54, yCab - 56, pR + 12, yCab - 40, 'Xà đỡ tủ điện cột', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 88, subText: 'Pi 2,6', tx2: pR + 12, ty2: yCab + 4 })}
    `;
    sideStructure = `
      ${drawSamplePole(cx2, 64, yGnd, 5.5, 10.5, p)}
      <line x1="${cx2 - 148}" y1="${yArmTop - 22}" x2="${cx2 + 18}" y2="${yArmTop - 22}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${cx2 - 116}" y="${yArmTop - 26}" fill="${p.ink}" font-size="11.6" font-weight="700" text-anchor="middle">A-A</text>
      <rect x="${cx2 - 16}" y="${yArmTop - 4}" width="32" height="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 16}" y="${yFco - 4}" width="32" height="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${drawSampleFco(cx2 - 12, yFco + 4, p, -1)}
      <rect x="${cx2 - 16}" y="${yStg - 4}" width="32" height="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 28}" y="${yMba - 6}" width="56" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      ${drawSampleMba(cx2, yMba - 6, 74, 68, p, true)}
      ${drawSampleCabinet(cx2 - 12, yCab - 48, 34, 60, p, { showLabel: false })}
      <path d="M ${cx2 - 58},${yArmTop - 22} L ${cx2 - 24},${yFco} L ${cx2 - 18},${yStg} L ${cx2 - 6},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2 + 12},${yMba - 76} L ${cx2 + 12},${yCab + 20} L ${cx2 + 2},${yCab + 12}" fill="none" stroke="${p.ink}" stroke-width="1.35"/>
    `;
  } else if (isSteel) {
    // TBA-127 (PDF p.36 exact monochrome match!)
    frontStructure = `
      ${drawRealisticSteelTower(cx1, yArmTop - 8, yGnd, 22, 62, p, 11)}
      <line x1="${cx1 - 108}" y1="${yArmTop}" x2="${cx1 + 122}" y2="${yArmTop}" stroke="${p.ink}" stroke-width="0.95"/>
      <text x="${cx1 + 80}" y="${yArmTop - 4}" fill="${p.ink}" font-size="7.8" text-anchor="middle">ĐZ22kV</text>
      <rect x="${cx1 - 68}" y="${yFco}" width="136" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <text x="${cx1 + 88}" y="${yFco + 5}" fill="${p.ink}" font-size="8.0">Xà FCO-CS</text>
      <rect x="${cx1 - 54}" y="${yStg}" width="108" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <text x="${cx1 + 80}" y="${yStg + 5}" fill="${p.ink}" font-size="8.0">Xà XĐSTG-CS</text>
      <rect x="${cx1 - 56}" y="${yMba}" width="112" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      ${drawSampleMba(cx1, yMba, 88, 62, p, false)}
      <text x="${cx1 + 78}" y="${yMba + 8}" fill="${p.ink}" font-size="8.0">Xà XĐMBA-CS</text>
      <!-- HV jumper wires -->
      <path d="M ${cx1 - 58},${yArmTop} Q ${cx1 - 62},${yFco} ${cx1 - 44},${yStg} L ${cx1 - 22},${yMba - 78}" fill="none" stroke="${p.ink}" stroke-width="0.85"/>
      <path d="M ${cx1},${yArmTop} L ${cx1},${yFco} L ${cx1},${yStg} L ${cx1},${yMba - 78}" fill="none" stroke="${p.ink}" stroke-width="0.85"/>
      <path d="M ${cx1 + 58},${yArmTop} Q ${cx1 + 62},${yFco} ${cx1 + 44},${yStg} L ${cx1 + 22},${yMba - 78}" fill="none" stroke="${p.ink}" stroke-width="0.85"/>
      <!-- Clean plain LV Cabinet rectangle labeled TỦ ĐIỆN HẠ THẾ (exact PDF p.36!) -->
      ${drawSampleCabinet(cx1 - 42, yMba + 62, 84, 78, p, { showLabel: true })}
      ${svgLeaderCallout(cx1 - 42, yGnd - 18, cx1 - 28, yGnd - 4, 'Dây nối t. địa', p, { dir: -1, fontSize: 7.4, bold: false, shelfW: 54, subText: 'chống sét' })}
    `;
    sideStructure = `
      ${drawRealisticSteelTower(cx2, yArmTop - 8, yGnd, 22, 62, p, 11)}
      <rect x="${cx2 - 58}" y="${yArmTop}" width="116" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 30}" y="${yFco}" width="54" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${drawSampleFco(cx2 - 28, yFco + 4, p, -1)}
      <rect x="${cx2 - 22}" y="${yStg}" width="52" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 14}" y="${yMba}" width="104" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <line x1="${cx2 + 20}" y1="${yMba + 58}" x2="${cx2 + 68}" y2="${yMba + 9}" stroke="${p.ink}" stroke-width="2.4"/>
      ${drawSampleMba(cx2 + 60, yMba, 56, 62, p, true)}
      ${drawSampleCabinet(cx2 + 32, yMba + 62, 34, 78, p, { showLabel: false })}
      <path d="M ${cx2 - 48},${yArmTop} Q ${cx2 - 36},${yFco} ${cx2 - 14},${yStg} L ${cx2 + 60},${yMba - 78}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2 + 44},${yMba - 60} L ${cx2 + 44},${yMba + 62}" fill="none" stroke="${p.ink}" stroke-width="1.15"/>
      ${svgLeaderCallout(cx2 - 24, yStg - 14, cx2 - 10, yStg, 'XT 0,4kV cáp', p, { dir: -1, fontSize: 7.4, bold: false, shelfW: 58, subText: 'ABC-A(4x...)' })}
    `;
  } else {
    // TBA-123 (Cột đơn), TBA-124 (Cột đôi), TBA-126 (Cột đôi dọc) — pure monochrome match!
    const drawFrontPoles = isDual
      ? drawSamplePole(cx1 - 12, yTop, yGnd, 5.5, 9, p) + drawSamplePole(cx1 + 12, yTop, yGnd, 5.5, 9, p) + drawUndergroundFnd(cx1, 64)
      : drawSamplePole(cx1, yTop, yGnd, 6.5, 11, p) + drawUndergroundFnd(cx1, 44);
    const drawSidePoles = (variant === 'dual_long' || variant === 'dual_doc')
      ? drawSamplePole(cx2 - 10, yTop, yGnd, 5.5, 9, p) + drawSamplePole(cx2 + 10, yTop, yGnd, 5.5, 9, p) + drawUndergroundFnd(cx2, 58)
      : drawSamplePole(cx2, yTop, yGnd, 6.5, 11, p) + drawUndergroundFnd(cx2, 44);

    frontStructure = `
      ${drawFrontPoles}
      <rect x="${cx1 - 36}" y="${yFco - 18}" width="72" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <text x="${cx1 + 42}" y="${yFco - 12}" fill="${p.ink}" font-size="7.8" font-weight="700">${esc(g.top_arm_label || 'XNG')}</text>
      <rect x="${cx1 - 16}" y="${yFco}" width="84" height="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <line x1="${cx1 + 10}" y1="${yFco + 34}" x2="${cx1 + 48}" y2="${yFco + 7}" stroke="${p.ink}" stroke-width="1.8"/>
      ${[cx1 + 26, cx1 + 44, cx1 + 62].map((fx) => drawSampleFco(fx, yFco, p, 1)).join('')}
      <rect x="${cx1 - 16}" y="${yStg}" width="78" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${[cx1 + 24, cx1 + 42, cx1 + 60].map((ix) => drawSamplePinInsulator(ix, yStg, p)).join('')}
      <rect x="${cx1 - 16}" y="${yMba}" width="104" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="${cx1 + 8}" y1="${yMba + 72}" x2="${cx1 + 68}" y2="${yMba + 10}" stroke="${p.ink}" stroke-width="2.4"/>
      ${drawSampleMba(cx1 + 50, yMba, 70, 64, p, false)}
      ${drawSampleCabinet(cx1 - 28, yCab - 48, 56, 62, p, { showLabel: true })}
      <path d="M ${cx1 + 26},${yFco} L ${cx1 + 26},${yStg} L ${cx1 + 32},${yMba - 82}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1 + 44},${yFco} L ${cx1 + 44},${yStg} L ${cx1 + 50},${yMba - 82}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1 + 62},${yFco} L ${cx1 + 62},${yStg} L ${cx1 + 66},${yMba - 82}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
    `;
    sideStructure = `
      ${drawSidePoles}
      <rect x="${cx2 - 48}" y="${yFco - 18}" width="96" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 42}" y="${yFco}" width="84" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${[cx2 - 30, cx2, cx2 + 30].map((fx) => drawSampleFco(fx, yFco, p, 1)).join('')}
      <rect x="${cx2 - 38}" y="${yStg}" width="76" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 38}" y="${yMba}" width="76" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      ${drawSampleMba(cx2, yMba, 62, 64, p, true)}
      ${drawSampleCabinet(cx2 + 6, yCab - 48, 28, 62, p, { showLabel: false })}
      <path d="M ${cx2 - 30},${yFco} L ${cx2 - 22},${yStg} L ${cx2 - 14},${yMba - 80}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2},${yFco} L ${cx2},${yStg} L ${cx2},${yMba - 80}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2 + 30},${yFco} L ${cx2 + 22},${yStg} L ${cx2 + 14},${yMba - 80}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2 + 20},${yMba - 60} L ${cx2 + 20},${yCab - 48}" fill="none" stroke="${p.ink}" stroke-width="1.2"/>
    `;
  }

  // Elevation markers on left matching PDF p.32-36
  const elevX = isSteel ? 302 : (isHinh2 ? 96 : 114);
  const elevSvg = elevMap.map((em) => `
    <line x1="${elevX - 42}" y1="${em.y}" x2="${elevX + 6}" y2="${em.y}" stroke="${p.ink}" stroke-width="0.75"/>
    <polygon points="${elevX - 10},${em.y} ${elevX - 13.5},${em.y - 6} ${elevX - 6.5},${em.y - 6}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
    <text x="${elevX - 16}" y="${em.y - 4}" fill="${p.ink}" font-size="8.0" font-weight="600" text-anchor="end">${esc(em.lbl)}</text>
  `).join('');

  const groundSvg = `
    <line x1="${cx1 - 150}" y1="${yGnd}" x2="${cx1 + 150}" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.2"/>
    <rect x="${cx1 - 150}" y="${yGnd}" width="300" height="11" fill="url(#soilHatch)"/>
    <line x1="${cx2 - 86}" y1="${yGnd}" x2="${cx2 + 86}" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.2"/>
    <rect x="${cx2 - 86}" y="${yGnd}" width="172" height="11" fill="url(#soilHatch)"/>
    ${!isHinh2 ? `
      ${svgSectionCutArrow(cx1, isSteel ? yArmTop - 22 : yTop - 14, yGnd + 24, 'A', p, 1)}
      <text x="${cx2}" y="${isSteel ? 140 : 66}" fill="${p.ink}" font-size="9.0" font-weight="700" text-anchor="middle" text-decoration="underline">MẶT CẮT A-A:</text>
    ` : ''}
    ${g.note ? `<text x="${isHinh2 ? 96 : 330}" y="762" fill="${p.ink}" font-size="8.4" font-weight="700">GHI CHÚ: <tspan font-weight="400">${esc(g.note)}</tspan></text>` : ''}
  `;

  // RIGHT HALF: PURE MONOCHROME SĐNL matching PDF p.34 (dashed grid, no title) & PDF p.32/33/35/36 (solid table + title)!
  const sX = isHinh2 ? 798 : (isSteel ? 776 : 756);
  const sY = isHinh2 ? 36 : 114;
  const diagX = isHinh2 ? 128 : 88;
  const tblX = isHinh2 ? 260 : 196;
  const tblW = isHinh2 ? 216 : 154;

  const sldBands = isHinh2
    ? [
        { y0: 0, h: 64, lbl: 'Cụm đấu rẽ (loại 2 kẹp răng) + kẹp', lbl2: 'đấu rẽ' },
        { y0: 64, h: 64, lbl: 'Cáp bọc trung áp:', lbl2: 'XLPE-12,7/24kV (tiết diện phù hợp)' },
        { y0: 128, h: 72, lbl: 'Cầu chì tự rơi : FCO 22 kV' },
        { y0: 200, h: 126, lbl: 'Cáp bọc trung áp:', lbl2: 'XLPE-12,7/24kV (tiết diện phù hợp)' },
        { y0: 326, h: 56, lbl: 'Chống sét van trung áp', lbl2: '(loại phân phối)' },
        { y0: 382, h: 74, lbl: 'Máy biến áp 3 pha' },
        { y0: 456, h: 34, lbl: 'Cáp tổng hạ thế: CVV(3x....+1x...)' },
        { y0: 490, h: 46, lbl: '1 Công tơ 3 pha: 400V/5A', lbl2: '3 biến dòng' },
        { y0: 536, h: 32, lbl: 'ATM TỔNG' },
        { y0: 568, h: 30, lbl: 'ATM NHÁNH' },
        { y0: 598, h: 32, lbl: 'Cáp nhánh hạ thế (nếu có)', lbl2: '(Cách điện kép)' },
      ]
    : [
        { y0: 26, h: 38, lbl: 'Đầu nối trung thế' },
        { y0: 64, h: 38, lbl: 'Cáp bọc trung áp:', lbl2: 'XLPE-12,7/24kV' },
        { y0: 102, h: 38, lbl: 'Cầu chì tự rơi : FCO-24 kV' },
        { y0: 140, h: 34, lbl: 'Chống sét van LA-18' },
        { y0: 174, h: 50, lbl: 'Máy biến áp 3 pha' },
        { y0: 224, h: 38, lbl: 'Cáp tổng hạ thế: XLPE/PVC', lbl2: '-0.6 kV-M(1x....)' },
        { y0: 262, h: 52, lbl: '1 Công tơ 3 pha: 400V/5A', lbl2: '3 biến dòng' },
        { y0: 314, h: 78, lbl: 'ATM TỔNG' },
        { y0: 392, h: 64, lbl: 'ATM NHÁNH' },
        { y0: 456, h: 66, lbl: 'Cáp xuất tuyến hạ áp' },
      ];

  const totalH = isHinh2 ? 630 : 522;
  const fcoY = isHinh2 ? 156 : 112;
  const laY = isHinh2 ? 352 : 156;
  const mbaY1 = isHinh2 ? 404 : 188;
  const mbaY2 = isHinh2 ? 430 : 210;
  const ctY = isHinh2 ? 506 : 272;
  const atmY = isHinh2 ? 544 : 352;
  const busY = isHinh2 ? 566 : 390;

  const sdnlSvg = `
    <g transform="translate(${sX}, ${sY})" font-family="'Segoe UI', Arial, sans-serif">
      ${!isHinh2 ? `<text x="64" y="-10" fill="${p.ink}" font-size="13.0" font-weight="500" text-anchor="middle" font-family="'Times New Roman', serif">SƠ ĐỒ NGUYÊN LÝ TBA</text>` : ''}
      ${isHinh2
        ? `<rect x="4" y="0" width="${tblX + tblW - 4}" height="${totalH}" fill="none" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="4,2"/>
           <line x1="${tblX}" y1="0" x2="${tblX}" y2="${totalH}" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="4,2"/>
           ${sldBands.map((b) => `
             <line x1="4" y1="${b.y0}" x2="${tblX + tblW}" y2="${b.y0}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
             <text x="${tblX + tblW / 2}" y="${b.lbl2 ? b.y0 + b.h / 2 - 2 : b.y0 + b.h / 2 + 3}" fill="${p.ink}" font-size="7.8" font-style="italic" text-anchor="middle">${esc(b.lbl)}</text>
             ${b.lbl2 ? `<text x="${tblX + tblW / 2}" y="${b.y0 + b.h / 2 + 9}" fill="${p.ink}" font-size="7.6" font-style="italic" text-anchor="middle">${esc(b.lbl2)}</text>` : ''}
           `).join('')}`
        : `${sldBands.map((b) => `
             <rect x="${tblX}" y="${b.y0}" width="${tblW}" height="${b.h}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>
             <text x="${tblX + tblW / 2}" y="${b.lbl2 ? b.y0 + b.h / 2 - 2 : b.y0 + b.h / 2 + 3}" fill="${p.ink}" font-size="7.6" text-anchor="middle">${esc(b.lbl)}</text>
             ${b.lbl2 ? `<text x="${tblX + tblW / 2}" y="${b.y0 + b.h / 2 + 8}" fill="${p.ink}" font-size="7.4" text-anchor="middle">${esc(b.lbl2)}</text>` : ''}
           `).join('')}`}

      <!-- Pure monochrome HV Busbar + Tap + FCO + LA + Transformer + CT/Wh + MCCB + Branch Feeders -->
      <line x1="${diagX - 66}" y1="${isHinh2 ? 36 : 32}" x2="${diagX + 86}" y2="${isHinh2 ? 36 : 32}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="${diagX - 5}" y="${isHinh2 ? 36 : 32}" width="10" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      <line x1="${diagX}" y1="${isHinh2 ? 41 : 37}" x2="${diagX}" y2="${fcoY - 8}" stroke="${p.ink}" stroke-width="1.05"/>

      <!-- FCO symbol -->
      <line x1="${diagX - 10}" y1="${fcoY - 12}" x2="${diagX}" y2="${fcoY + 14}" stroke="${p.ink}" stroke-width="1.15"/>
      <rect x="${diagX - 10}" y="${fcoY - 4}" width="8" height="14" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95" transform="rotate(-24 ${diagX - 6} ${fcoY + 3})"/>
      <line x1="${diagX}" y1="${fcoY + 14}" x2="${diagX}" y2="${mbaY1 - 15}" stroke="${p.ink}" stroke-width="1.05"/>

      <!-- LA Surge Arrester Branch -->
      <line x1="${diagX}" y1="${laY}" x2="${diagX + 34}" y2="${laY}" stroke="${p.ink}" stroke-width="0.95"/>
      <rect x="${diagX + 34}" y="${laY - 5}" width="22" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${diagX + 39}" y1="${laY - 5}" x2="${diagX + 51}" y2="${laY + 5}" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="${diagX + 51}" y1="${laY - 5}" x2="${diagX + 39}" y2="${laY + 5}" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="${diagX + 56}" y1="${laY}" x2="${diagX + 68}" y2="${laY}" stroke="${p.ink}" stroke-width="0.95"/>
      <line x1="${diagX + 68}" y1="${laY - 7}" x2="${diagX + 68}" y2="${laY + 7}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${diagX + 71}" y1="${laY - 5}" x2="${diagX + 71}" y2="${laY + 5}" stroke="${p.ink}" stroke-width="0.9"/>
      <line x1="${diagX + 74}" y1="${laY - 3}" x2="${diagX + 74}" y2="${laY + 3}" stroke="${p.ink}" stroke-width="0.75"/>

      <!-- 3-Phase Transformer Symbol (pure monochrome 2 circles matching PDF!) -->
      <circle cx="${diagX}" cy="${mbaY1}" r="16" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <circle cx="${diagX}" cy="${mbaY2}" r="16" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>

      <!-- LV Drop + 3xCT + Electronic Meter Wh -->
      <line x1="${diagX}" y1="${mbaY2 + 16}" x2="${diagX}" y2="${atmY - 12}" stroke="${p.ink}" stroke-width="1.05"/>
      ${[-16, 0, 16].map((dx) => `
        <path d="M ${diagX + dx},${ctY - 6} A 4.5,5.5 0 1,0 ${diagX + dx},${ctY + 6}" fill="none" stroke="${p.ink}" stroke-width="0.95"/>
        <line x1="${diagX + dx}" y1="${ctY - 9}" x2="${diagX + dx}" y2="${ctY + 9}" stroke="${p.ink}" stroke-width="0.8"/>
      `).join('')}
      <line x1="${diagX - 16}" y1="${ctY}" x2="${diagX + 46}" y2="${ctY}" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="${diagX + 46}" y1="${ctY}" x2="${diagX + 46}" y2="${ctY + 14}" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="${diagX + 37}" y="${ctY + 14}" width="18" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${diagX + 46}" y="${ctY + 22.5}" fill="${p.ink}" font-size="6.8" font-weight="700" text-anchor="middle">Wh</text>

      <!-- Main MCCB + LV Busbar + 2 schematic branch arrows (matching PDF p.34 & p.36!) -->
      <line x1="${diagX - 8}" y1="${atmY - 10}" x2="${diagX}" y2="${atmY + 6}" stroke="${p.ink}" stroke-width="1.15"/>
      <line x1="${diagX}" y1="${atmY + 6}" x2="${diagX}" y2="${busY}" stroke="${p.ink}" stroke-width="1.05"/>
      <line x1="${diagX - 38}" y1="${busY}" x2="${diagX + 38}" y2="${busY}" stroke="${p.ink}" stroke-width="1.2"/>
      ${[-22, 22].map((dx) => `
        <line x1="${diagX + dx}" y1="${busY}" x2="${diagX + dx}" y2="${busY + 12}" stroke="${p.ink}" stroke-width="0.95"/>
        <line x1="${diagX + dx - 6}" y1="${busY + 12}" x2="${diagX + dx}" y2="${busY + 26}" stroke="${p.ink}" stroke-width="1.1"/>
        <line x1="${diagX + dx}" y1="${busY + 26}" x2="${diagX + dx}" y2="${totalH - 12}" stroke="${p.ink}" stroke-width="1.0" marker-end="url(#arrowInk)"/>
      `).join('')}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + frontStructure + sideStructure + elevSvg + groundSvg + sdnlSvg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}
