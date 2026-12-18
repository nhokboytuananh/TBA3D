/**
 * SubstationCAD 3D — 2026 EVNCPC / PC Quảng Ngãi 51-Sheet Sample Drawing Renderers
 * Single Source of Truth: Every title, symbol, drawing number, geometry dimension,
 * BOM row, mass summary, and technical note is read directly from `result.sample_drawings`
 * (`engine/sample_drawings_catalog.json`).
 *
 * Delegates Cabinet sheets (TBA-139..139D) to `cadSampleCabinet.js` and
 * Grounding/SĐNL sheets (TBA-118..127) to `cadSampleGndSdnl.js`.
 */

import {
  SHEET_W,
  SHEET_H,
  LW,
  esc,
  fmtVn,
  wrapTextLines,
  getCadPalette,
  svgSheetFrame,
  cadSampleTitleBlock,
  svgSampleBomTable,
  svgSampleNotes,
  svgCalloutCircle,
  svgCalloutBalloon,
  svgLeaderCallout,
  svgDimH,
  svgDimV,
  svgDimChainH,
  svgWeldSymbol,
  wrapSheetSvg,
} from './cadCore.js';
import {
  drawRealisticPinInsulator,
  drawRealisticSteelTower,
  drawSlottedHole,
  drawAngleSection,
} from './cadEquipment.js';
import { renderCabinetSampleSheet } from './cadSampleCabinet.js';
import { renderGndWireSheet, renderGndPlanSheet, renderSdnlSheet } from './cadSampleGndSdnl.js';

function secTitle(x, y, txt, p, fs = 8.8) {
  return `<text x="${x}" y="${y}" fill="${p.ink}" font-size="${fs}" font-weight="800" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" text-decoration="underline">${esc(txt)}</text>`;
}

/**
 * Authentic hollow spun-concrete BTLT pole cross-section for plan views (outer rim + concrete hatch + inner core + centerlines).
 */
function drawPlanPoleBtlt(cx, cy, r, p) {
  const rIn = Math.max(4, r * 0.56);
  return `
    <g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="1.25"/>
      <circle cx="${cx}" cy="${cy}" r="${rIn.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      <line x1="${cx - r - 4}" y1="${cy}" x2="${cx + r + 4}" y2="${cy}" stroke="${p.hvRed}" stroke-width="0.45" stroke-dasharray="6,2,1.5,2"/>
      <line x1="${cx}" y1="${cy - r - 4}" x2="${cx}" y2="${cy + r + 4}" stroke="${p.hvRed}" stroke-width="0.45" stroke-dasharray="6,2,1.5,2"/>
    </g>`;
}

/**
 * Draw a punched steel bar detail (supports slotted holes, multi-hole clusters, L-angle / U-channel flanges + crisp hole leader arrows!).
 */
function drawSteelBarDetail(x, y, wPx, hPx, totalMm, segsMm, holeLabel, titleLabel, numCircle, p, opts = {}) {
  const segs = Array.isArray(segsMm) && segsMm.length ? segsMm.map(Number) : [Number(totalMm || 1000)];
  const sumSeg = segs.reduce((a, b) => a + b, 0) || Number(totalMm || 1000);
  const scale = wPx / sumSeg;
  const barY = y + 36;
  const isSlot = Boolean(opts.slotted) || /-\d+|x\d+/i.test(String(holeLabel || ''));

  let holesSvg = '';
  const holeXs = [];
  if (Array.isArray(opts.customHoleFracs)) {
    opts.customHoleFracs.forEach((f) => {
      const hx = x + f * wPx;
      holeXs.push(hx);
      holesSvg += isSlot
        ? drawSlottedHole(hx, barY + hPx / 2, 7.5, 4.0, p)
        : `<circle cx="${hx.toFixed(1)}" cy="${(barY + hPx / 2).toFixed(1)}" r="2.3" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>`;
    });
  } else {
    let acc = 0;
    for (let i = 0; i < segs.length - 1; i++) {
      acc += segs[i];
      const hx = x + acc * scale;
      holeXs.push(hx);
      holesSvg += isSlot
        ? drawSlottedHole(hx, barY + hPx / 2, 7.5, 4.0, p)
        : `<circle cx="${hx.toFixed(1)}" cy="${(barY + hPx / 2).toFixed(1)}" r="2.3" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>`;
    }
  }

  const flangeLine = opts.isChannel
    ? `<line x1="${x}" y1="${barY + 3}" x2="${x + wPx}" y2="${barY + 3}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
       <line x1="${x}" y1="${barY + hPx - 3}" x2="${x + wPx}" y2="${barY + hPx - 3}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>`
    : `<line x1="${x}" y1="${barY + 3}" x2="${x + wPx}" y2="${barY + 3}" stroke="${p.ink}" stroke-width="0.65"/>`;

  // Crisp angled leader arrow pointing directly to the first punched hole (matching reference PDF!)
  let holeCalloutSvg = '';
  if (holeLabel) {
    if (holeXs.length > 0 && opts.noHoleLeader !== true) {
      const tx = holeXs[Math.min(holeXs.length - 1, holeXs.length > 2 ? 1 : 0)];
      const ty = barY + hPx / 2 + 2;
      const goRight = tx < x + wPx * 0.68;
      const lx = goRight ? Math.min(x + wPx - 58, tx + 16) : Math.max(x + 58, tx - 16);
      const ly = barY + hPx + 15;
      holeCalloutSvg = svgLeaderCallout(lx, ly, tx, ty, holeLabel, p, {
        dir: goRight ? 1 : -1,
        fontSize: 7.7,
        bold: true,
        shelfW: Math.min(135, Math.max(38, String(holeLabel).length * 4.5 + 8)),
      });
    } else {
      holeCalloutSvg = `<text x="${x + wPx / 2}" y="${barY + hPx + 12}" fill="${p.ink}" font-size="7.7" font-weight="700" text-anchor="middle">${esc(holeLabel)}</text>`;
    }
  }

  return `
  <g font-family="'Segoe UI', Arial, sans-serif">
    ${numCircle ? svgCalloutBalloon(x - 18, barY + hPx / 2, x + 2, barY + hPx / 2, numCircle, p, { r: 7.8 }) : ''}
    ${titleLabel ? `<text x="${x + wPx / 2}" y="${y - 8}" fill="${p.ink}" font-size="8.3" font-weight="800" text-anchor="middle">${esc(titleLabel)}</text>` : ''}
    ${svgDimChainH(x, segs, scale, barY - 8, p, { totalMm: totalMm || sumSeg, extFromY: barY, labelDir: -1, fontSize: 7.1 })}
    <rect x="${x}" y="${barY}" width="${wPx}" height="${hPx}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    ${flangeLine}
    ${holesSvg}
    ${holeCalloutSvg}
  </g>`;
}

/**
 * Draw a realistic bent angle-iron diagonal strut (Thanh chống xiên gập dạng chữ L/Z) with hole & item leaders.
 */
function drawBentStrutDetail(x, y, wPx, hPx, label, numCircle, dimH, dimW, dimDiag, dimBase, p, opts = {}) {
  const xTopR = x + wPx;
  const yTop = y + 32;
  const yBot = y + hPx;
  const xFootL = x + 16;
  const xFootR = xFootL + Math.min(92, wPx * 0.44);
  const topHoleLabel = opts.topHoleLabel || 'Φ16';
  const botHoleLabel = opts.botHoleLabel || '2Φ18-30';
  return `
  <g font-family="'Segoe UI', Arial, sans-serif">
    ${secTitle(x + wPx * 0.5, y + 2, label, p, 8.3)}
    ${numCircle ? svgCalloutBalloon(x + wPx * 0.36, y + hPx * 0.50, (xFootR + xTopR) / 2 - 4, (yBot + yTop) / 2, numCircle, p, { r: 7.8 }) : ''}
    <!-- Horizontal foot + slanted diagonal leg (true bent angle profile!) -->
    <polygon points="${xFootL},${yBot} ${xFootR},${yBot} ${xTopR},${yTop} ${xTopR - 12},${yTop} ${xFootR - 8},${yBot - 9} ${xFootL},${yBot - 9}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    <!-- Bolt holes at top & foot -->
    <circle cx="${xTopR - 9}" cy="${yTop + 8}" r="2.3" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
    ${drawSlottedHole(xFootL + 20, yBot - 4.5, 8, 3.6, p)}
    ${drawSlottedHole(xFootR - 20, yBot - 4.5, 8, 3.6, p)}
    <!-- Crisp hole leader arrows matching reference PDF -->
    ${svgLeaderCallout(xTopR - 26, yTop - 6, xTopR - 9, yTop + 6, topHoleLabel, p, { dir: -1, fontSize: 7.4, bold: true, shelfW: 28 })}
    ${svgLeaderCallout(xFootL - 2, yBot - 22, xFootL + 18, yBot - 6, botHoleLabel, p, { dir: -1, fontSize: 7.2, bold: true, shelfW: 40 })}
    <!-- Dimensions -->
    ${dimH ? svgDimV(x - 8, yTop, yBot, String(dimH), p, -6, p.dimCyan, 7.2) : ''}
    ${dimW ? svgDimH(xFootL, xTopR, yTop - 16, String(dimW), p, -3, p.dimCyan, 7.0) : ''}
    ${dimBase ? svgDimH(xFootL, xFootR, yBot + 14, String(dimBase), p, 9, p.dimCyan, 7.0) : ''}
    ${dimDiag ? `<text x="${(xFootR + xTopR) / 2 + 14}" y="${(yBot + yTop) / 2 + 8}" fill="${p.dimCyan}" font-size="7.4" font-weight="700" transform="rotate(-50 ${((xFootR + xTopR) / 2 + 14).toFixed(1)} ${((yBot + yTop) / 2 + 8).toFixed(1)})">${esc(String(dimDiag))}</text>` : ''}
  </g>`;
}

function drawPoleVariant(cx, yTop, yBot, variant, p, poleGapPx = 30) {
  if (variant === 'dual' || variant === 'dual_16m' || variant === 'dual_doc' || variant === 'dual_long') {
    const gap = poleGapPx;
    return `
      <rect x="${cx - gap / 2 - 10}" y="${yTop}" width="20" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${cx + gap / 2 - 10}" y="${yTop}" width="20" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="${cx - gap / 2}" y1="${yTop - 6}" x2="${cx - gap / 2}" y2="${yBot + 6}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="10,3,2,3"/>
      <line x1="${cx + gap / 2}" y1="${yTop - 6}" x2="${cx + gap / 2}" y2="${yBot + 6}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="10,3,2,3"/>
    `;
  }
  if (variant === 'steel') {
    return drawRealisticSteelTower(cx, yTop, yBot, 28, 42, p, 6);
  }
  return `
    <rect x="${cx - 11}" y="${yTop}" width="22" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
    <line x1="${cx}" y1="${yTop - 6}" x2="${cx}" y2="${yBot + 6}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="10,3,2,3"/>
  `;
}

function renderRightColumn(sheet, catalogMeta, inp, p, opts = {}) {
  const rightX = opts.rightX ?? 724;
  const colWScale = opts.colWScale ?? 1.05;
  const bomY = opts.bomY ?? 46;
  let bomHtml = '';
  let nextY = bomY;
  if (sheet.bom && Array.isArray(sheet.bom.rows)) {
    const res = svgSampleBomTable(rightX, bomY, sheet.bom, p, { colWScale, fontSize: opts.bomFs ?? 7.7, minRowH: opts.minRowH ?? 15.5 });
    bomHtml = res.svg;
    nextY = bomY + res.height + 14;
  }
  const tbTop = SHEET_H - 16 - 122;
  let notesHtml = '';
  if (opts.noNotes !== true && Array.isArray(sheet.notes) && sheet.notes.length) {
    const notesX = opts.notesX ?? rightX;
    const notesY = opts.notesY ?? nextY;
    const nW = opts.notesW ?? (SHEET_W - 24 - notesX);
    const availH = (opts.notesY !== undefined ? (SHEET_H - 22 - notesY) : (tbTop - notesY - 8));
    const nFs = opts.notesFs ?? (availH < 95 ? 7.8 : 8.5);
    const nRes = svgSampleNotes(notesX, notesY, nW, sheet.notes, p, nFs);
    notesHtml = nRes.svg;
  }
  const tbHtml = cadSampleTitleBlock(sheet, catalogMeta, inp, p);
  return `${bomHtml}${notesHtml}${tbHtml}`;
}

// =========================================================================
// 1. TBA-101: THANH CHỐNG MBA (TC-MBA — PDF p.1 exact overlay layout!)
// =========================================================================
function renderTcMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const topP = g.top_plate || {};
  const botP = g.bot_plate || {};
  const yArm = 190, yGnd = 614;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Left Assembly View: Pole + Xà đỡ MBA + TC-MBA Strut (1) + Top Plate (2) + Bottom Plate (3) + Móng xà chống MBA -->
      <rect x="168" y="136" width="54" height="${yGnd - 136}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.25"/>
      <line x1="195" y1="122" x2="195" y2="${yGnd + 16}" stroke="${p.ink}" stroke-width="${LW.center}" stroke-dasharray="14,3,2,3"/>
      <!-- Xà đỡ MBA cantilever -->
      <rect x="148" y="${yArm}" width="252" height="20" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.35"/>
      <circle cx="164" cy="${yArm + 6}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="164" cy="${yArm + 14}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="226" cy="${yArm + 6}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="226" cy="${yArm + 14}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      ${svgLeaderCallout(294, yArm - 46, 246, yArm, 'Xà đỡ MBA', p, { dir: 1, fontSize: 8.8, bold: false, shelfW: 62 })}
      <!-- Vertical Strut (1) U160x68x5 -->
      <rect x="376" y="${yArm + 22}" width="12" height="${yGnd - (yArm + 22) - 6}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.25"/>
      <!-- Top Plate (2) & Bottom Plate (3) -->
      <rect x="368" y="${yArm + 20}" width="28" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
      <rect x="368" y="${yGnd - 6}" width="28" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
      ${svgCalloutBalloon(430, yArm + 24, 392, yArm + 22, '2', p, { r: 7.5 })}
      ${svgCalloutBalloon(420, yArm + 74, 388, yArm + 78, '1', p, { r: 7.5 })}
      ${svgCalloutBalloon(432, yGnd - 34, 390, yGnd - 5, '3', p, { r: 7.5 })}
      <!-- Ground line & Móng xà chống MBA (concrete hatch) -->
      <line x1="66" y1="${yGnd}" x2="430" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="66" y="${yGnd}" width="272" height="9" fill="url(#soilHatch)"/>
      <rect x="338" y="${yGnd}" width="92" height="34" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="1.15"/>
      <line x1="382" y1="${yGnd - 6}" x2="382" y2="${yGnd + 24}" stroke="${p.ink}" stroke-width="1.35"/>
      ${svgLeaderCallout(432, yGnd + 72, 398, yGnd + 34, 'Móng xà chống MBA', p, { dir: 1, fontSize: 8.6, bold: false, shelfW: 112 })}

      <!-- 2. Adjacent Front Elevation of TC-MBA (225|160|225 top 610, 220|160|220 bot 600, H=4000) -->
      <g transform="translate(464, 0)">
        <rect x="42" y="${yArm + 20}" width="30" height="${yGnd - (yArm + 20) - 10}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.25"/>
        <line x1="47" y1="${yArm + 20}" x2="47" y2="${yGnd - 10}" stroke="${p.ink}" stroke-width="0.6" stroke-dasharray="4,2"/>
        <line x1="67" y1="${yArm + 20}" x2="67" y2="${yGnd - 10}" stroke="${p.ink}" stroke-width="0.6" stroke-dasharray="4,2"/>
        <rect x="0" y="${yArm + 14}" width="114" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <rect x="1" y="${yGnd - 12}" width="112" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        ${svgDimChainH(0, topP.top_segs || [225, 160, 225], 114 / 610, yArm + 6, p, { showTotal: false, labelDir: -1, fontSize: 6.8 })}
        ${svgDimChainH(1, botP.bot_segs || [220, 160, 220], 112 / 600, yGnd + 16, p, { totalMm: 600, labelDir: 1, fontSize: 6.8 })}
        ${svgDimV(132, yArm + 14, yGnd, String(g.height_mm || 4000), p, 9, p.dimCyan, 7.6)}
      </g>

      <!-- 3. TOP-RIGHT HORIZONTAL ROW matching PDF p.1: Chi tiết 3 | Chi tiết 2 | Bulong U 14-200-90 -->
      <g transform="translate(668, 166)">
        ${secTitle(66, 0, 'Chi tiết 3', p, 8.6)}
        <rect x="12" y="26" width="116" height="13" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <line x1="12" y1="29.5" x2="128" y2="29.5" stroke="${p.ink}" stroke-width="0.6"/>
        ${svgDimH(12, 128, 49, '600', p, -3, p.dimCyan, 6.8, 39)}
        ${svgDimV(138, 26, 39, '80', p, 7, p.dimCyan, 6.6, 128)}
        <rect x="12" y="68" width="116" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="31" cy="75" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="109" cy="75" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(156, 46, 110, 74, '2 lỗ Φ 22', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 52 })}
        ${svgDimChainH(12, botP.segs || [100, 400, 100], 116 / 600, 96, p, { showTotal: false, labelDir: -1, fontSize: 6.6 })}
      </g>

      <g transform="translate(904, 166)">
        ${secTitle(68, 0, 'Chi tiết 2', p, 8.6)}
        <rect x="12" y="26" width="118" height="13" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <line x1="12" y1="29.5" x2="130" y2="29.5" stroke="${p.ink}" stroke-width="0.6"/>
        ${svgDimH(12, 130, 50, '610', p, -3, p.dimCyan, 6.8, 39)}
        <rect x="12" y="68" width="118" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        ${[40, 130, 480, 570].map((m) => `<circle cx="${(12 + m * (118 / 610)).toFixed(1)}" cy="75" r="2.0" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>`).join('')}
        ${svgLeaderCallout(158, 46, 122, 74, '4 lỗ Φ 16-30', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 66 })}
        ${svgDimV(138, 68, 82, '80', p, 7, p.dimCyan, 6.6, 130)}
        ${svgDimChainH(12, topP.segs || [40, 90, 350, 90, 40], 118 / 610, 96, p, { showTotal: false, labelDir: -1, fontSize: 6.2 })}
      </g>

      <g transform="translate(1152, 174)">
        <text x="58" y="4" fill="${p.ink}" font-size="8.4" font-weight="600" text-anchor="middle">${esc(g.ubolt || 'Bulong U 14-200-90')}</text>
        <line x1="2" y1="8" x2="114" y2="8" stroke="${p.ink}" stroke-width="0.8"/>
        <path d="M 42,64 L 42,32 A 11,11 0 0,1 64,32 L 64,64" fill="none" stroke="${p.ink}" stroke-width="2.4"/>
        <rect x="38" y="54" width="8" height="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        <rect x="60" y="54" width="8" height="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        ${svgDimH(42, 64, 72, '90', p, -3, p.dimCyan, 6.6)}
        ${svgDimV(78, 22, 64, '200', p, 7, p.dimCyan, 6.6)}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
      rightX: 712, bomY: 296, colWScale: 1.01, bomFs: 7.7, minRowH: 15.5,
      notesX: 696, notesY: 506, notesW: 580, notesFs: 8.6,
    })
  );
}

// =========================================================================
// 2. ARM FCO — TBA-102, 103, 103A, 104 (Cột II), 133 (Cột sắt), 137 (Đôi dọc)
// =========================================================================
function renderArmFcoSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 1850);

  // ---- SPECIAL CASE: TBA-104 (Cột hình II — PDF p.5 exact overlay layout!) ----
  if (variant === 'hinh2') {
    const ax0 = 46, aw = 580, ay = 148;
    const pL = ax0 + 38, pR = ax0 + aw - 38;
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- Front Elevation: 2 poles at ends (2600) + bar L=3000 (1) + plates (2) -->
        ${drawPoleVariant(pL, ay - 38, ay + 54, 'single', p)}
        ${drawPoleVariant(pR, ay - 38, ay + 54, 'single', p)}
        <rect x="${ax0}" y="${ay}" width="${aw}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.35"/>
        <line x1="${ax0}" y1="${ay + 3.5}" x2="${ax0 + aw}" y2="${ay + 3.5}" stroke="${p.ink}" stroke-width="0.6"/>
        ${[ax0 + aw * (800 / 3000), ax0 + aw * (1500 / 3000), ax0 + aw * (2200 / 3000)].map((px) => `
          <rect x="${(px - 5).toFixed(1)}" y="${ay - 2}" width="10" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
          <circle cx="${px.toFixed(1)}" cy="${ay + 6}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        `).join('')}
        ${svgCalloutBalloon(ax0 + aw * 0.38, ay - 22, ax0 + aw * 0.34, ay + 2, '1', p, { r: 7.4 })}
        ${svgCalloutBalloon(ax0 + aw * 0.56, ay - 22, ax0 + aw * (1500 / 3000) + 4, ay - 1, '2', p, { r: 7.4 })}
        ${svgDimH(pL, pR, ay + 68, '2600', p, -4, p.dimCyan, 7.6, ay + 54)}

        <!-- Top-Down Plan View: 2 round BTLT hollow poles + twin L70x70x7 bars (800|700|700|800 = 3000) -->
        <g transform="translate(0, 178)">
          ${drawPlanPoleBtlt(pL, ay + 18, 17, p)}
          ${drawPlanPoleBtlt(pR, ay + 18, 17, p)}
          <rect x="${ax0}" y="${ay - 4}" width="${aw}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          <rect x="${ax0}" y="${ay + 32}" width="${aw}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          ${svgDimChainH(ax0, g.plan_segs || [800, 700, 700, 800], aw / 3000, ay + 58, p, { totalMm: 3000, labelDir: 1, fontSize: 7.4 })}
        </g>

        <!-- Detail (1) THANH XÀ 1: Top face + Side face matching PDF p.5 bottom-left! -->
        ${drawSteelBarDetail(46, 488, 580, 14, 3000, g.bar_top_segs || [60, 280, 810, 700, 810, 280, 60], g.bar_top_holes || '16 lỗ φ18 + 2 lỗ φ18', 'THANH XÀ 1:', null, p)}
        ${drawSteelBarDetail(46, 598, 580, 14, 3000, g.bar_side_segs || [800, 700, 700, 800], g.bar_side_holes || '3 lỗ φ22', '', null, p)}

        <!-- Detail (2) TẤM ỐP BẮT SỨ 2 placed TOP-RIGHT matching PDF p.5! -->
        <g transform="translate(838, 134)">
          ${secTitle(88, 0, 'TẤM ỐP BẮT SỨ 2:', p, 8.6)}
          <rect x="44" y="34" width="38" height="24" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="63" cy="46" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          ${svgLeaderCallout(84, 24, 65, 44, 'lỗ φ22', p, { dir: 1, fontSize: 7.6, bold: false, shelfW: 36 })}
          ${svgDimH(44, 82, 72, '100', p, -3, p.dimCyan, 7.0, 58)}
          ${drawAngleSection(110, 34, 24, 5, p)}
          ${svgDimV(96, 34, 58, '70', p, -5, p.dimCyan, 6.8)}
        </g>
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
        rightX: 734, bomY: 280, colWScale: 1.04, bomFs: 7.7, minRowH: 15.5,
        notesX: 726, notesY: 486, notesW: 556, notesFs: 8.6,
      })
    );
  }

  // ---- SPECIAL CASE: TBA-133 (XÀ FCO TBA CỘT SẮT — PDF p.41: Square Steel Tower 660mm + Twin L70 L=2500 (1) + 3×-80x8 L=950 FCO-CSV Plates (2) + Twin L70 L=780 Clamps (3)!) ----
  if (variant === 'steel') {
    const ax0 = 84, aw = 520, ay = 104;
    const tCx = ax0 + aw / 2;
    const tw = 64; // Square steel tower width (~660mm at FCO elevation)
    const scA = aw / barLen;
    const plateXs = [ax0 + aw * (560 / barLen), ax0 + aw * ((560 + 650) / barLen), ax0 + aw * ((560 + 650 + 650) / barLen)];
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- 1. Front Elevation: Square Lattice Steel Tower + Twin L70x70x7 L=2500 (1) + 3 Plates (2) + Clamps (3) -->
        ${drawRealisticSteelTower(tCx, ay - 34, ay + 58, tw - 6, tw + 6, p, 4)}
        <rect x="${ax0}" y="${ay}" width="${aw}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="${ax0}" y1="${ay + 3.5}" x2="${ax0 + aw}" y2="${ay + 3.5}" stroke="${p.ink}" stroke-width="0.65"/>
        <!-- Rear clamp bar (3) & bolts (4) straddling tower legs -->
        <rect x="${tCx - tw / 2 - 12}" y="${ay - 3}" width="12" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        <rect x="${tCx + tw / 2}" y="${ay - 3}" width="12" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        <!-- 3 FCO-CSV mounting plates (2) -->
        ${plateXs.map((fx, i) => `
          <rect x="${(fx - 7).toFixed(1)}" y="${ay - 5}" width="14" height="20" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <circle cx="${fx.toFixed(1)}" cy="${ay + 5}" r="2.0" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
          ${i === 0 ? svgCalloutBalloon(fx - 26, ay - 20, fx - 4, ay - 2, '2', p, { r: 7.8 }) : ''}
        `).join('')}
        ${svgCalloutBalloon(ax0 + 26, ay + 32, ax0 + 40, ay + 12, '1', p, { r: 7.8 })}
        ${svgCalloutBalloon(tCx + tw / 2 + 28, ay + 32, tCx + tw / 2 + 6, ay + 14, '3', p, { r: 7.8 })}
        ${svgDimChainH(ax0, g.top_spans || [560, 650, 1210], scA, ay - 28, p, { totalMm: barLen, extFromY: ay, labelDir: -1, fontSize: 7.0 })}

        <!-- 2. Top-Down Plan View: Square Steel Tower (660x660) + Twin L=2500 (1) + Twin L=780 Clamps (3) + 3×-80x8 L=950 Plates (2) -->
        <g transform="translate(0, 102)">
          <rect x="${tCx - tw / 2}" y="${ay - 12}" width="${tw}" height="${tw}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.3"/>
          <line x1="${tCx - tw / 2}" y1="${ay - 12}" x2="${tCx + tw / 2}" y2="${ay - 12 + tw}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <line x1="${tCx + tw / 2}" y1="${ay - 12}" x2="${tCx - tw / 2}" y2="${ay - 12 + tw}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <!-- Twin L70 L=2500 clamping front & back of tower -->
          <rect x="${ax0}" y="${ay - 20}" width="${aw}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <rect x="${ax0}" y="${ay - 12 + tw}" width="${aw}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <!-- Twin transverse clamping bars L=780 (3) -->
          <rect x="${tCx - tw / 2 - 10}" y="${ay - 28}" width="8" height="${tw + 32}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="${tCx + tw / 2 + 2}" y="${ay - 28}" width="8" height="${tw + 32}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <!-- 3×-80x8 L=950 FCO-CSV plates (2) spanning both L70 bars -->
          ${plateXs.map((fx) => `
            <rect x="${(fx - 6).toFixed(1)}" y="${ay - 30}" width="12" height="${tw + 36}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
            <circle cx="${fx.toFixed(1)}" cy="${ay - 24}" r="1.9" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
            <circle cx="${fx.toFixed(1)}" cy="${ay + tw}" r="1.9" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
          `).join('')}
          ${svgCalloutBalloon(tCx + tw / 2 + 28, ay + 20, tCx + tw / 2 + 6, ay + 20, '4', p, { r: 7.5 })}
          ${svgDimH(tCx - tw / 2, tCx + tw / 2, ay + tw + 18, '660 (Cột sắt)', p, 9, p.dimCyan, 7.0)}
        </g>

        <!-- 3. CHI TIẾT ②: TẤM BẮT FCO-CSV (-80x8, L=950) & CHI TIẾT ③: THANH CÙM XÀ (L70x70x7, L=780) -->
        <line x1="36" y1="322" x2="696" y2="322" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
        <g transform="translate(56, 338)">
          ${secTitle(156, 0, `CHI TIẾT ②: TẤM BẮT FCO-CSV (-80x8, L=${g.fco_plate_mm || 950})`, p, 8.3)}
          ${svgCalloutBalloon(6, 34, 28, 34, '2', p, { r: 7.8 })}
          <rect x="28" y="26" width="268" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
          <circle cx="40" cy="34" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
          ${drawSlottedHole(64, 34, 8, 3.6, p)}
          ${drawSlottedHole(260, 34, 8, 3.6, p)}
          <circle cx="284" cy="34" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
          ${svgLeaderCallout(54, 15, 40, 32, '2 lỗ Φ22', p, { dir: 1, fontSize: 7.3, bold: true, shelfW: 44 })}
          ${svgLeaderCallout(226, 15, 260, 32, '2 lỗ Φ18-30', p, { dir: -1, fontSize: 7.3, bold: true, shelfW: 54 })}
          <polyline points="28,60 46,52 278,52 296,60" fill="none" stroke="${p.ink}" stroke-width="2.6"/>
          <text x="303" y="61" fill="${p.dimCyan}" font-size="6.8" font-weight="700">15°</text>
          ${svgDimChainH(28, g.fco_plate_segs || [25, 65, 730, 65, 25], 268 / (g.fco_plate_mm || 950), 76, p, { totalMm: g.fco_plate_mm || 950, labelDir: 1, fontSize: 6.4 })}
        </g>

        <g transform="translate(414, 336)">
          ${drawSteelBarDetail(
            24, 16, 232, 16, g.clamp_len_mm || 780,
            [60, Math.max(200, (g.clamp_len_mm || 780) - 120), 60],
            '2 lỗ φ20 (cùm cột sắt)',
            `CHI TIẾT ③: THANH CÙM XÀ (L=${g.clamp_len_mm || 780})`,
            '3', p
          )}
        </g>

        <!-- 4. CHI TIẾT ①: THANH XÀ (L70x70x7, L=2500 — Top face & Side face!) -->
        <line x1="36" y1="454" x2="696" y2="454" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
        ${drawSteelBarDetail(68, 474, 590, 16, barLen, g.bar_top_segs || [910, 680, 910], g.bar_top_holes || '4 lỗ φ20 + 3 lỗ φ18', `CHI TIẾT ① (MẶT TRÊN — ${g.profile || 'L70x70x7'}, L=${barLen})`, '1', p)}
        ${drawSteelBarDetail(68, 592, 590, 16, barLen, g.bar_side_segs || [600, 650, 1250], g.bar_side_holes || '3 lỗ φ18', `CHI TIẾT ① (MẶT BÊN — L=${barLen})`, null, p)}
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
        rightX: 676, bomY: 312, colWScale: 1.04, bomFs: 7.5, minRowH: 14.8,
        notesX: 676, notesY: 514, notesW: 590, notesFs: 8.4,
      })
    );
  }

  // ---- CANTILEVER VARIANTS: TBA-102 (Cột đôi), TBA-103/103A (Cột đơn), TBA-137 (Đôi dọc) — PDF p.2 exact overlay layout! ----
  const ax0 = 236, aw = 356, ay = 196, braceH = 86;
  const topSpans = Array.isArray(g.top_spans) && g.top_spans.length ? g.top_spans : [750, 420, 420];
  const poleCx = ax0 + aw - 122;
  const scA = aw / barLen;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Top-Left Assembly Elevation (matching PDF p.2, p.3, p.45!) -->
      ${drawPoleVariant(poleCx, ay - 62, ay + braceH + 22, variant, p, 24)}
      <rect x="${ax0}" y="${ay}" width="${aw}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <line x1="${ax0}" y1="${ay + 3.2}" x2="${ax0 + aw}" y2="${ay + 3.2}" stroke="${p.ink}" stroke-width="0.6"/>
      ${svgCalloutBalloon(ax0 + 44, ay + 34, ax0 + 20, ay + 10, '1', p, { r: 7.4 })}
      ${variant !== 'steel' ? `
        <line x1="${ax0 + aw * 0.34}" y1="${ay + 10}" x2="${poleCx - 12}" y2="${ay + braceH}" stroke="${p.ink}" stroke-width="3.6"/>
        <line x1="${ax0 + aw * 0.34}" y1="${ay + 10}" x2="${poleCx - 12}" y2="${ay + braceH}" stroke="${p.bg}" stroke-width="1.4"/>
        <rect x="${poleCx - 22}" y="${ay + braceH - 5}" width="44" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgCalloutBalloon(ax0 + aw * 0.56, ay + braceH * 0.44, ax0 + aw * 0.46, ay + braceH * 0.54, '2', p, { r: 7.4 })}
        ${svgDimV(poleCx + 34, ay, ay + braceH, String(g.brace_h_mm || 400), p, 9, p.dimCyan, 7.0)}
      ` : ''}
      ${svgDimChainH(ax0, topSpans, scA, ay - 16, p, { showTotal: false, extFromY: ay, labelDir: -1, fontSize: 6.8 })}

      <!-- 2. Mid-Left Top-Down Plan View directly below elevation -->
      <g transform="translate(0, 178)">
        ${(variant === 'dual' || variant === 'dual_long') ? `
          ${drawPlanPoleBtlt(poleCx, ay + 10, 15, p)}
          ${drawPlanPoleBtlt(poleCx, ay + 44, 15, p)}
        ` : `
          ${drawPlanPoleBtlt(poleCx, ay + 27, 16, p)}
        `}
        <rect x="${ax0}" y="${ay - 8}" width="${aw}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <rect x="${ax0}" y="${ay + 55}" width="${aw}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        ${[ax0 + 14, ax0 + 150, ax0 + aw - 14].map((fx, i) => `
          <rect x="${fx - 6}" y="${ay - 20}" width="12" height="94" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
          <circle cx="${fx}" cy="${ay - 14}" r="1.7" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
          <circle cx="${fx}" cy="${ay + 66}" r="1.7" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
          ${i === 0 ? svgCalloutBalloon(fx + 44, ay + 24, fx + 5, ay + 24, '3', p, { r: 7.4 }) : ''}
        `).join('')}
        ${svgCalloutBalloon(ax0 + 72, ay + 40, ax0 + 42, ay + 55, '1', p, { r: 7.4 })}
      </g>

      <!-- 3. Bottom-Left CHI TIẾT 1 (Thanh xà L70x70x7 — Top face & Side face matching PDF p.2!) -->
      ${drawSteelBarDetail(236, 496, 356, 12, barLen, g.bar_top_segs || [barLen], g.bar_top_holes || '5φ18', 'CHI TIẾT 1:', null, p)}
      ${g.bar_side_segs ? drawSteelBarDetail(236, 566, 356, 12, barLen, g.bar_side_segs, g.bar_side_holes || 'φ16 + 2φ18-30', '', null, p) : ''}

      <!-- 4. TOP-RIGHT DETAILS matching PDF p.2: CHI TIẾT 2 (mid-right) + CHI TIẾT 3 & 4 (far-right) -->
      ${g.brace_diag_mm ? drawBentStrutDetail(656, 152, 134, 118, 'CHI TIẾT 2:', null, null, null, `${g.brace_diag_mm} (${g.brace_inner_mm || ''})`, g.brace_base_mm || 302, p) : ''}

      <g transform="translate(894, 162)">
        ${secTitle(96, 0, 'CHI TIẾT 3:', p, 8.4)}
        <rect x="26" y="42" width="152" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="35" cy="49" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${drawSlottedHole(50, 49, 6, 3.0, p)}
        ${drawSlottedHole(154, 49, 6, 3.0, p)}
        <circle cx="169" cy="49" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(38, 22, 35, 47, '2φ22 bắt sứ chuỗi', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 72 })}
        ${svgLeaderCallout(102, 22, 154, 47, 'φ16 - 30', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 36 })}
        <polyline points="26,96 42,88 162,88 178,96" fill="none" stroke="${p.ink}" stroke-width="2.0"/>
        <text x="184" y="96" fill="${p.dimCyan}" font-size="6.6" font-weight="600">15°</text>
        ${svgDimChainH(26, g.fco_plate_segs || [40, 70, 506, 70, 40], 152 / (g.fco_plate_mm || 726), 70, p, { totalMm: g.fco_plate_mm || 726, labelDir: 1, fontSize: 6.0 })}
      </g>

      ${g.brace_base_mm ? `
      <g transform="translate(932, 286)">
        ${secTitle(66, 0, 'CHI TIẾT 4:', p, 8.0)}
        ${drawSteelBarDetail(20, 4, 92, 10, g.brace_base_mm, g.brace_base_segs || [30, g.brace_base_mm - 60, 30], '2φ18-30', '', null, p, { slotted: true })}
      </g>` : ''}
    </g>
  `;

  const isSingleFco = variant === 'single' || variant === 'single_16m';
  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, isSingleFco ? {
      rightX: 618, bomY: 266, colWScale: 0.98, bomFs: 7.4, minRowH: 14.4,
      notesX: 74, notesY: 604, notesW: 510, notesFs: 8.4,
    } : {
      rightX: 686, bomY: 374, colWScale: 0.96, bomFs: 7.4, minRowH: 14.5,
      notesX: 676, notesY: 544, notesW: 590, notesFs: 8.5,
    })
  );
}

// =========================================================================
// 3. ARM STG — DZTA-105, DZTA-106, TBA-107 (Cột II), TBA-132 (Cột sắt), TBA-136 (Đôi dọc)
// =========================================================================
function renderArmStgSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 1700);

  // ---- SPECIAL CASE: TBA-107 (Cột hình II — 2 poles at ends 2600, NO brace, real Cô li ê (3) + Tấm ốp (2) + L=3000 holes!) ----
  if (variant === 'hinh2') {
    const ax0 = 84, aw = 540, ay = 104;
    const pL = ax0 + 44, pR = ax0 + aw - 44;
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- Front Elevation: 2 poles at ends (2600) + single L70x70x7 L=3000 (1) -->
        ${drawPoleVariant(pL, ay - 36, ay + 50, 'single', p)}
        ${drawPoleVariant(pR, ay - 36, ay + 50, 'single', p)}
        <rect x="${ax0}" y="${ay}" width="${aw}" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        ${[ax0 + aw * (800 / 3000), ax0 + aw * (1500 / 3000), ax0 + aw * (2200 / 3000)].map((px) => `
          <rect x="${(px - 5).toFixed(1)}" y="${ay - 2}" width="10" height="14" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          <circle cx="${px.toFixed(1)}" cy="${ay + 5.5}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        `).join('')}
        ${svgCalloutBalloon(ax0 + aw * 0.36, ay - 26, ax0 + aw * 0.34, ay + 2, '1', p, { r: 7.4 })}
        ${svgDimH(pL, pR, ay + 62, '2600', p, -4, p.dimCyan, 7.6, ay + 50)}

        <!-- Top-down Plan View: 2 hollow BTLT poles + single bar + 3 plates (2) (800|700|700|800 = 3000) -->
        <g transform="translate(0, 122)">
          ${drawPlanPoleBtlt(pL, ay + 12, 15, p)}
          ${drawPlanPoleBtlt(pR, ay + 12, 15, p)}
          <rect x="${ax0}" y="${ay + 26}" width="${aw}" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          ${[ax0 + aw * (800 / 3000), ax0 + aw * (1500 / 3000), ax0 + aw * (2200 / 3000)].map((px, i) => `
            <rect x="${(px - 10).toFixed(1)}" y="${ay + 22}" width="20" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
            ${i === 0 ? svgCalloutBalloon(px - 28, ay + 6, px - 6, ay + 23, '2', p, { r: 7.8 }) : ''}
          `).join('')}
          ${svgDimChainH(ax0, g.plan_segs || [800, 700, 700, 800], aw / 3000, ay + 48, p, { totalMm: 3000, labelDir: 1, fontSize: 7.2 })}
        </g>

        <!-- Detail (3): CÔ LI Ê placed TOP-RIGHT matching PDF p.8! -->
        <g transform="translate(716, 102)">
          ${secTitle(165, 0, 'CÔ LI Ê ③ (-6x60, L=400, R=120) & BU LÔNG ④', p, 8.2)}
          ${svgCalloutBalloon(12, 52, 46, 52, '3', p, { r: 7.6 })}
          <path d="M 46,84 L 46,48 A 34,34 0 0,1 114,48 L 114,84" fill="none" stroke="${p.ink}" stroke-width="4.0"/>
          <path d="M 46,84 L 46,48 A 34,34 0 0,1 114,48 L 114,84" fill="none" stroke="${p.bg}" stroke-width="1.8"/>
          <text x="80" y="54" fill="${p.dimCyan}" font-size="7.0" font-weight="700" text-anchor="middle">R=120</text>
          ${svgWeldSymbol(80, 18, 'Hàn điện h=6', p, 1)}
          ${svgDimV(132, 16, 84, '200', p, 9, p.dimCyan, 7.0)}
          <line x1="176" y1="54" x2="306" y2="54" stroke="${p.ink}" stroke-width="2.0"/>
          <rect x="208" y="46" width="68" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          ${svgCalloutBalloon(188, 30, 194, 53, '4', p, { r: 7.4 })}
          ${svgDimH(176, 306, 78, '540', p, 9, p.dimCyan, 7.2)}
        </g>

        <!-- Detail (2): TẤM ỐP BẮT SỨ placed FAR TOP-RIGHT matching PDF p.8! -->
        <g transform="translate(1078, 102)">
          ${secTitle(76, 0, 'TẤM ỐP BẮT SỨ ② (100)', p, 8.2)}
          <rect x="18" y="24" width="48" height="34" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="42" cy="41" r="4.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
          ${svgLeaderCallout(68, 16, 45, 38, 'lỗ Φ22', p, { dir: 1, fontSize: 7.2, bold: true, shelfW: 36 })}
          ${svgDimH(18, 66, 70, '100', p, 9, p.dimCyan, 6.8)}
          ${drawAngleSection(100, 24, 34, 7, p)}
          ${svgDimV(88, 24, 58, '70', p, -5, p.dimCyan, 6.6)}
          ${svgDimH(100, 134, 70, '70', p, 9, p.dimCyan, 6.6)}
        </g>

        <!-- Detail (1): THANH XÀ ① (L70x70x7, L=3000 — FULL hole chain 30|280|460|700|700|460|280|30!) -->
        ${drawSteelBarDetail(
          68, 434, 580, 18, 3000,
          g.bar_segs || [30, 280, 460, 700, 700, 460, 280, 30],
          g.bar_holes || '3 lỗ Φ22 + 12 lỗ Φ18',
          'THANH XÀ ① (L70x70x7, L = 3000 — 3 lỗ Φ22 + 12 lỗ Φ18)',
          '1', p
        )}
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
        rightX: 724, bomY: 306, colWScale: 1.04, bomFs: 7.7, minRowH: 15.5,
        notesX: 74, notesY: 604, notesW: 560, notesFs: 8.5,
      })
    );
  }

  // ---- SPECIAL CASE: TBA-132 (XÀ ĐỠ SỨ TRUNG GIAN TBA CỘT SẮT — PDF p.40: Square Tower 660mm + L=2000 (1) + Clamp L=940 (2) + 6×L50 L=70 (3) + 3×L50 L=300 (4)!) ----
  if (variant === 'steel') {
    const ax0 = 94, aw = 500, ay = 108;
    const tCx = ax0 + aw / 2;
    const tw = 66;
    const clampLen = Number(g.clamp_len_mm || 940);
    const insXs = [ax0 + aw * 0.14, ax0 + aw * 0.50, ax0 + aw * 0.86];
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- 1. Front Elevation: Square Steel Tower + Bar (1) L=2000 + Clamp (2) L=940 + 3 Stand-off Insulator Brackets (3)+(4) -->
        ${drawRealisticSteelTower(tCx, ay - 38, ay + 54, tw - 6, tw + 6, p, 4)}
        <rect x="${ax0}" y="${ay}" width="${aw}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="${ax0}" y1="${ay + 3.5}" x2="${ax0 + aw}" y2="${ay + 3.5}" stroke="${p.ink}" stroke-width="0.65"/>
        ${insXs.map((ix, i) => `
          <rect x="${(ix - 8).toFixed(1)}" y="${ay - 6}" width="16" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
          ${drawRealisticPinInsulator(ix, ay - 6, 0.72, p)}
          ${i === 0 ? svgCalloutBalloon(ix - 24, ay - 24, ix - 4, ay - 6, '4', p, { r: 7.5 }) : ''}
          ${i === 2 ? svgCalloutBalloon(ix + 26, ay + 24, ix + 6, ay + 6, '3', p, { r: 7.5 }) : ''}
        `).join('')}
        ${svgCalloutBalloon(ax0 + 26, ay + 30, ax0 + 40, ay + 12, '1', p, { r: 7.8 })}
        ${svgDimH(ax0, ax0 + aw, ay - 36, `L = ${barLen}`, p, -4, p.dimCyan, 7.4)}

        <!-- 2. Top-Down Plan View: Square Tower (660) + Main Bar (1) L=2000 + Rear Clamp (2) L=940 + 3×L=300 Brackets (4) -->
        <g transform="translate(0, 108)">
          <rect x="${tCx - tw / 2}" y="${ay - 8}" width="${tw}" height="${tw}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.3"/>
          <line x1="${tCx - tw / 2}" y1="${ay - 8}" x2="${tCx + tw / 2}" y2="${ay - 8 + tw}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <line x1="${tCx + tw / 2}" y1="${ay - 8}" x2="${tCx - tw / 2}" y2="${ay - 8 + tw}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <!-- Main bar (1) on front face -->
          <rect x="${ax0}" y="${ay - 8 + tw}" width="${aw}" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <!-- Rear clamp bar (2) L=940 on back face -->
          <rect x="${tCx - 118}" y="${ay - 17}" width="236" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <!-- 4 clamping bolts M16x200 (5) -->
          ${[tCx - 54, tCx - 38, tCx + 38, tCx + 54].map((bx) => `
            <line x1="${bx}" y1="${ay - 22}" x2="${bx}" y2="${ay + tw + 6}" stroke="${p.ink}" stroke-width="1.1" stroke-dasharray="5,2"/>
          `).join('')}
          <!-- 3 protruding insulator bars (4) L=300 + plates (3) -->
          ${insXs.map((ix) => `
            <rect x="${(ix - 5).toFixed(1)}" y="${ay - 8 + tw}" width="10" height="34" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
            <circle cx="${ix.toFixed(1)}" cy="${ay + tw + 18}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
          `).join('')}
          ${svgCalloutBalloon(tCx - 138, ay - 14, tCx - 116, ay - 12, '2', p, { r: 7.5 })}
          ${svgCalloutBalloon(tCx + 76, ay + 24, tCx + 54, ay + 24, '5', p, { r: 7.5 })}
          ${svgDimH(tCx - tw / 2, tCx + tw / 2, ay - 26, '660 (Cột sắt)', p, -4, p.dimCyan, 7.0)}
        </g>

        <!-- 3. CHI TIẾT ③ (Tấm ốp bắt sứ L50x50x5, L=70) & CHI TIẾT ④ (Thanh bắt sứ đứng L50x50x5, L=300) -->
        <line x1="36" y1="336" x2="696" y2="336" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
        <g transform="translate(68, 354)">
          ${secTitle(96, 0, `CHI TIẾT ③: TẤM ỐP BẮT SỨ (L50x5, L=${g.plate_mm || 70})`, p, 8.2)}
          ${svgCalloutBalloon(6, 38, 28, 38, '3', p, { r: 7.8 })}
          <rect x="28" y="20" width="46" height="34" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
          <circle cx="51" cy="37" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          ${svgLeaderCallout(74, 14, 53, 34, 'lỗ Φ18', p, { dir: 1, fontSize: 7.3, bold: true, shelfW: 36 })}
          ${svgDimH(28, 74, 66, String(g.plate_mm || 70), p, 9, p.dimCyan, 6.8)}
          ${drawAngleSection(108, 20, 34, 6, p)}
          ${svgDimV(96, 20, 54, '50', p, -5, p.dimCyan, 6.6)}
          ${svgDimH(108, 142, 66, '50', p, 9, p.dimCyan, 6.6)}
        </g>

        <g transform="translate(316, 354)">
          ${drawSteelBarDetail(
            24, 14, 310, 16, g.ins_bar_mm || 300,
            [40, 110, 110, 40],
            '1 lỗ Φ22 (bắt sứ đứng) + 2 lỗ Φ18',
            `CHI TIẾT ④: THANH BẮT SỨ ĐỨNG (L50x50x5, L=${g.ins_bar_mm || 300})`,
            '4', p
          )}
        </g>

        <!-- 4. CHI TIẾT ①: THANH XÀ (L70x70x7, L=2000) & CHI TIẾT ②: THANH CÙM XÀ (L70x70x7, L=940) -->
        <line x1="36" y1="466" x2="696" y2="466" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
        ${drawSteelBarDetail(68, 484, 580, 17, barLen, g.bar1_segs || [1000, 1000], g.bar1_holes || '10 lỗ φ18', `CHI TIẾT ①: THANH XÀ (${g.profile || 'L70x70x7'}, L=${barLen})`, '1', p)}
        ${drawSteelBarDetail(68, 598, 430, 17, clampLen, g.bar2_segs || [30, 170, 540, 170, 30], g.bar2_holes || '10 lỗ φ18', `CHI TIẾT ②: THANH CÙM XÀ (${g.profile || 'L70x70x7'}, L=${clampLen})`, '2', p)}
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
        rightX: 676, bomY: 316, colWScale: 1.03, bomFs: 7.5, minRowH: 14.8,
        notesX: 90, notesY: 674, notesW: 540, notesFs: 8.2,
      })
    );
  }

  // ---- OTHER STG VARIANTS (DZTA-105, DZTA-106, TBA-136 Đôi dọc) ----
  const insLen = Number(g.ins_bar_len_mm || g.ins_bar_mm || 1700);
  const ax0 = 84, aw = 340, ay = 114, braceH = 96;
  const poleCx = ax0 + aw - 76;
  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${secTitle(254, 54, `LẮP RÁP ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 9.2)}
      ${drawPoleVariant(poleCx, ay - 36, ay + braceH + 34, variant, p, 24)}
      <rect x="${ax0}" y="${ay}" width="${aw}" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      ${svgCalloutBalloon(ax0 - 18, ay + 24, ax0 + 8, ay + 8, '1', p, { r: 7.8 })}
      ${variant !== 'steel' ? `
        <line x1="${ax0 + aw * 0.34}" y1="${ay + 11}" x2="${poleCx - 12}" y2="${ay + braceH}" stroke="${p.ink}" stroke-width="4.4"/>
        <line x1="${ax0 + aw * 0.34}" y1="${ay + 11}" x2="${poleCx - 12}" y2="${ay + braceH}" stroke="${p.steelFill}" stroke-width="2.0"/>
        ${svgCalloutBalloon(ax0 + aw * 0.56, ay + braceH * 0.42, ax0 + aw * 0.48, ay + braceH * 0.52, '2', p, { r: 7.8 })}
      ` : ''}
      ${[ax0 + 36, ax0 + 132, ax0 + 228].map((ix) => drawRealisticPinInsulator(ix, ay, 0.78, p)).join('')}
      ${svgDimH(ax0, ax0 + aw, ay - 26, `L = ${barLen}`, p, -4, p.dimCyan, 7.4)}
      ${g.bar2_h_mm ? svgDimV(poleCx + 36, ay, ay + braceH, String(g.bar2_h_mm), p, 9, p.dimCyan, 7.0) : ''}

      ${g.bar2_diag_mm ? drawBentStrutDetail(470, 62, 134, 146, 'CHI TIẾT ②: THANH CHỐNG XIÊN', '2', g.bar2_h_mm || 450, g.bar2_span_mm || null, g.bar2_diag_mm, g.bar2_base_mm || null, p) : ''}

      <line x1="36" y1="300" x2="696" y2="300" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
      ${drawSteelBarDetail(68, 324, 570, 17, barLen, g.bar1_segs || [barLen], g.bar1_holes || '', `CHI TIẾT ①: THANH CHÍNH (${g.profile || 'L70x70x7'}, L=${barLen})`, '1', p)}
      ${drawSteelBarDetail(68, 450, 570, 17, insLen, g.bar3_top_segs || g.bar2_segs || [insLen], `${g.bar3_top_holes || g.bar2_holes || ''}`, `CHI TIẾT ③: THANH BẮT SỨ TRUNG GIAN (L=${insLen})`, '3', p)}
      ${g.bar3_side_segs ? drawSteelBarDetail(68, 576, 570, 17, insLen, g.bar3_side_segs, g.bar3_side_holes || '', `CHI TIẾT ③ (MẶT BÊN — L=${insLen})`, null, p) : ''}
    </g>
  `;

  const isDz106 = sheet.id === 'DZTA-106';
  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, isDz106 ? {
      rightX: 660, bomY: 272, colWScale: 1.04, bomFs: 7.6, minRowH: 15.2,
      notesX: 92, notesY: 612, notesW: 510, notesFs: 8.4,
    } : {
      rightX: 660, bomY: 278, colWScale: 1.04, bomFs: 7.6, minRowH: 15.2,
      notesX: 660, notesY: 504, notesW: 600, notesFs: 8.5,
    })
  );
}

// =========================================================================
// 4. ARM MBA — TBA-108, 108A, 109, 110 (Cột II), 110A, 130 (Cột sắt), 134 (Đôi dọc)
// =========================================================================
function renderArmMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 2000);

  // ---- SPECIAL CASE: TBA-110 (Cột hình II — 2 poles at ends 2600, NO brace, NO TC-MBA, FULL L=3000 holes + Details 2 & 3!) ----
  if (variant === 'hinh2') {
    const ax0 = 84, aw = 540, ay = 104;
    const pL = ax0 + 44, pR = ax0 + aw - 44;
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- Front Elevation: 2 poles at ends (2600) + twin U160x68x5 L=3000 (1) + Chân đế MBA (3) + Cùm đỡ (2) -->
        ${drawPoleVariant(pL, ay - 38, ay + 64, 'single', p)}
        ${drawPoleVariant(pR, ay - 38, ay + 64, 'single', p)}
        <rect x="${ax0}" y="${ay}" width="${aw}" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="${ax0}" y1="${ay + 4}" x2="${ax0 + aw}" y2="${ay + 4}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
        <line x1="${ax0}" y1="${ay + 14}" x2="${ax0 + aw}" y2="${ay + 14}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
        <!-- MBA base clamps centered between poles -->
        <rect x="${ax0 + aw * 0.34}" y="${ay - 10}" width="18" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <rect x="${ax0 + aw * 0.62}" y="${ay - 10}" width="18" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        ${svgLeaderCallout(ax0 + aw * 0.54, ay - 26, ax0 + aw * 0.62, ay - 8, 'Chân đế MBA', p, { dir: 1, fontSize: 8.0, bold: true, shelfW: 66 })}
        ${svgCalloutBalloon(ax0 + aw * 0.24, ay - 26, ax0 + aw * 0.26, ay + 2, '1', p, { r: 7.8 })}
        ${svgCalloutBalloon(pR + 28, ay + 28, pR + 10, ay + 14, '2', p, { r: 7.8 })}
        ${svgCalloutBalloon(ax0 + aw * 0.38, ay + 36, ax0 + aw * 0.36, ay - 2, '3', p, { r: 7.8 })}
        ${svgDimH(pL, pR, ay + 74, '2600', p, 10, p.dimCyan, 7.6)}

        <!-- Top-Down Plan View: 2 hollow BTLT poles + twin U160 + bolts (4) -->
        <g transform="translate(0, 128)">
          ${drawPlanPoleBtlt(pL, ay + 18, 16, p)}
          ${drawPlanPoleBtlt(pR, ay + 18, 16, p)}
          <rect x="${ax0}" y="${ay - 2}" width="${aw}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <rect x="${ax0}" y="${ay + 28}" width="${aw}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          ${svgCalloutBalloon(ax0 + aw * 0.50, ay + 18, ax0 + aw * 0.50, ay + 8, '4', p, { r: 7.8 })}
        </g>

        <!-- Detail (1): THANH XÀ CHÍNH U160x68x5 L=3000 — FULL 10 lỗ φ20 chain 50|300|615|1070|615|300|50! -->
        ${drawSteelBarDetail(
          68, 356, 580, 20, 3000,
          g.bar1_segs || [50, 300, 615, 1070, 615, 300, 50],
          g.bar1_holes || '10 lỗ φ20',
          'CHI TIẾT ①: THANH XÀ CHÍNH (U160x68x5, L = 3000 — 10 lỗ φ20)',
          '1', p, { isChannel: true }
        )}

        <!-- Detail (2): THANH CÙM ĐỠ XÀ MBA (L70x70x7, L=460, 80|300|80, 4 lỗ φ20) -->
        ${drawSteelBarDetail(
          68, 514, 248, 18, g.clamp_arm_mm || 460,
          g.clamp_arm_segs || [80, 300, 80],
          g.clamp_arm_holes || '4 lỗ φ20',
          'CHI TIẾT ②: THANH CÙM ĐỠ XÀ MBA (L=460)',
          '2', p
        )}

        <!-- Detail (3): THANH CÙM MBA (L70x70x7, L=600, 60|440|40|60, lỗ φ20x35 + 2 lỗ φ20) -->
        ${drawSteelBarDetail(
          366, 514, 282, 18, g.clamp_mba_mm || 600,
          g.clamp_mba_segs || [60, 440, 40, 60],
          g.clamp_mba_holes || 'lỗ φ20x35 + 2 lỗ φ20',
          'CHI TIẾT ③: THANH CÙM MBA (L=600)',
          '3', p, { slotted: true }
        )}
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
        rightX: 734, bomY: 256, colWScale: 1.04, bomFs: 7.7, minRowH: 15.5,
        notesX: 74, notesY: 604, notesW: 556, notesFs: 8.5,
      })
    );
  }

  // ---- CANTILEVER MBA ARMS: TBA-108/108A (Đôi), TBA-109/110A (Đơn), TBA-130 (Cột sắt), TBA-134 (Đôi dọc) — PDF p.9 & p.38 exact layout! ----
  const isDual108 = variant === 'dual' || variant === 'dual_16m';
  const isSteel130 = variant === 'steel';
  const numStrut = (isDual108 || isSteel130) ? '3' : '2';
  const numSeat = (isDual108 || isSteel130) ? '2' : '6';
  const numClampArm = isDual108 ? '4' : (isSteel130 ? '4' : '3');
  const numClampMba = isDual108 ? '5' : (isSteel130 ? '5' : '4');
  const numStep = isDual108 ? '6' : (isSteel130 ? '6' : '5');

  const ax0 = 166, aw = 358, ay = 140, braceH = 224;
  const poleCx = ax0 + 78;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Top-Left Assembly Elevation matching PDF p.9 / p.38 (Simple bottom trapezoid MBA — NO realistic fins/bushings! NO MBA on TBA-130!) -->
      ${drawPoleVariant(poleCx, ay - 62, ay + braceH + 74, variant, p, 34)}
      <!-- Twin U160 Beam (1) -->
      <rect x="${ax0}" y="${ay}" width="${aw}" height="24" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.35"/>
      <line x1="${ax0}" y1="${ay + 4.5}" x2="${ax0 + aw}" y2="${ay + 4.5}" stroke="${p.ink}" stroke-width="0.6" stroke-dasharray="4,2"/>
      <line x1="${ax0}" y1="${ay + 19.5}" x2="${ax0 + aw}" y2="${ay + 19.5}" stroke="${p.ink}" stroke-width="0.6" stroke-dasharray="4,2"/>
      <!-- MBA seat channels & clamps -->
      <rect x="${ax0 + aw * 0.56}" y="${ay - 10}" width="12" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${ax0 + aw * 0.88}" y="${ay - 10}" width="12" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <!-- Lower step/operation bar (6) & lower pole clamp -->
      <rect x="${ax0 - 30}" y="${ay + braceH}" width="${poleCx - (ax0 - 30) + 52}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
      <!-- Simple sample MBA bottom trapezoid with broken top line ("MBA" — exact PDF p.9 style; omitted on TBA-130 p.38!) -->
      ${!isSteel130 ? `
        <polygon points="${ax0 + aw * 0.52},${ay - 10} ${ax0 + aw * 0.52},${ay - 52} ${ax0 + aw * 0.72},${ay - 72} ${ax0 + aw * 0.75},${ay - 62} ${ax0 + aw * 0.78},${ay - 80} ${ax0 + aw * 0.96},${ay - 96} ${ax0 + aw * 0.96},${ay - 10}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <text x="${ax0 + aw * 0.76}" y="${ay - 44}" fill="${p.ink}" font-size="10.2" font-weight="700" text-anchor="middle">MBA</text>
      ` : ''}
      <!-- Diagonal Strut (3) sloping cleanly from lower clamp up to outer beam -->
      <line x1="${poleCx + 42}" y1="${ay + braceH}" x2="${ax0 + aw - 36}" y2="${ay + 24}" stroke="${p.ink}" stroke-width="4.4"/>
      <line x1="${poleCx + 42}" y1="${ay + braceH}" x2="${ax0 + aw - 36}" y2="${ay + 24}" stroke="${p.bg}" stroke-width="2.0"/>
      <!-- Callout balloons matching PDF p.9 -->
      ${svgCalloutBalloon(ax0 + aw * 0.52, ay + 40, ax0 + aw * 0.44, ay + 24, '1', p, { r: 7.4 })}
      ${svgCalloutBalloon(ax0 + aw * 0.66, ay + 12, ax0 + aw * 0.60, ay - 4, numSeat, p, { r: 7.4 })}
      ${svgCalloutBalloon(ax0 + aw + 22, ay + 10, ax0 + aw - 2, ay + 10, numClampMba, p, { r: 7.4 })}
      ${svgCalloutBalloon(ax0 + aw * 0.66, ay + 48, ax0 + aw * 0.62, ay + 26, numClampArm, p, { r: 7.4 })}
      ${svgCalloutBalloon(ax0 + aw * 0.56, ay + braceH * 0.52, ax0 + aw * 0.52, ay + braceH * 0.66, numStrut, p, { r: 7.4 })}
      ${svgCalloutBalloon(ax0 - 24, ay + braceH - 28, ax0 - 24, ay + braceH, numStep, p, { r: 7.4 })}
      ${isDual108 ? svgCalloutBalloon(poleCx + 82, ay + 64, poleCx + 52, ay + 34, '7', p, { r: 7.2 }) : ''}
      ${isDual108 ? svgCalloutBalloon(poleCx + 40, ay + braceH + 26, poleCx + 18, ay + braceH + 8, '9', p, { r: 7.2 }) : ''}
      ${svgDimV(ax0 - 12, ay, ay + braceH, String(g.brace_h_mm || 1400), p, -7, p.dimCyan, 7.2)}

      <!-- 2. Mid-Left Plan footprint directly below assembly (Chân đế MBA / 950 steel tower) -->
      <g transform="translate(${ax0 + 18}, ${ay + braceH + 104})">
        <rect x="0" y="0" width="${aw - 24}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <rect x="0" y="54" width="${aw - 24}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <!-- Two transverse MBA seat channels (2) -->
        <rect x="196" y="-8" width="12" height="78" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        <rect x="284" y="-8" width="12" height="78" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        ${isSteel130
          ? `<rect x="26" y="8" width="52" height="46" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
             <line x1="26" y1="8" x2="78" y2="54" stroke="${p.ink}" stroke-width="0.6" stroke-dasharray="3,2"/>
             <line x1="78" y1="8" x2="26" y2="54" stroke="${p.ink}" stroke-width="0.6" stroke-dasharray="3,2"/>
             ${svgDimH(26, 78, 72, '950', p, -3, p.dimCyan, 6.8)}`
          : `${isDual108
              ? drawPlanPoleBtlt(36, 31, 22, p) + drawPlanPoleBtlt(82, 31, 22, p)
              : drawPlanPoleBtlt(58, 31, 23, p)}
             ${svgCalloutBalloon(144, 34, 108, 32, '10', p, { r: 7.0 })}
             ${svgCalloutBalloon(322, 38, 296, 32, numSeat, p, { r: 7.0 })}
             ${svgLeaderCallout(206, -24, 248, -6, 'Chân đế MBA', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 66 })}`}
      </g>

      <!-- 3. Bottom-Left CHI TIẾT 1: Dầm chính U160 (directly above bottom-left Ghi chú!) -->
      ${drawSteelBarDetail(180, 560, 344, 18, barLen, g.bar1_top_segs || [barLen], g.bar1_top_holes || '', 'CHI TIẾT 1:', null, p, { isChannel: true })}
      ${g.bar1_bot_segs ? drawSteelBarDetail(180, 622, 344, 16, barLen, g.bar1_bot_segs, g.bar1_bot_holes || '', '', null, p, { isChannel: true }) : ''}

      <!-- 4. TOP-CENTER: LARGE BENT DIAGONAL STRUT (THANH CHỐNG — CHI TIẾT 3) + CHI TIẾT 6 below -->
      ${drawBentStrutDetail(
        566, 62, 336, 256,
        `THANH CHỐNG (CHI TIẾT ${numStrut})`,
        null,
        g.brace_h_mm || 1400,
        null,
        g.brace_diag_mm || 1786,
        g.brace_base_mm || 924,
        p
      )}
      ${drawSteelBarDetail(
        768, 342, 108, 12, g.step_mm || 445,
        [45, Math.max(80, (g.step_mm || 445) - 90), 45],
        '2lỗ Ø18',
        `CHI TIẾT ${numStep}:`,
        null, p
      )}

      <!-- 5. TOP-RIGHT STACK matching PDF p.9: CHI TIẾT 2, CHI TIẾT 4, CHI TIẾT 5, CHI TIẾT 7 -->
      ${drawSteelBarDetail(
        944, 58, 174, 13, g.mba_seat_mm || 850,
        g.mba_seat_segs || [100, 225, 200, 225, 100],
        '4φ18 + 2φ18-20',
        `CHI TIẾT ${numSeat}:`,
        null, p, { isChannel: true }
      )}
      ${drawSteelBarDetail(
        988, 160, 108, 12, g.clamp_arm_mm || 460,
        [130, 200, 130],
        '2 lỗ φ20',
        `CHI TIẾT ${numClampArm}:`,
        null, p
      )}
      ${drawSteelBarDetail(
        966, 256, 146, 12, g.clamp_mba_mm || 600,
        [60, Math.max(100, (g.clamp_mba_mm || 600) - 160), 40, 60],
        'lỗ φ20x35 + 2 lỗ φ20',
        `CHI TIẾT ${numClampMba}:`,
        null, p, { slotted: true }
      )}
      ${isDual108 ? drawSteelBarDetail(
        988, 344, 96, 12, g.stiffener_mm || 500,
        [100, 300, 100], '4φ20', 'CHI TIẾT 7:', null, p, { isChannel: true }
      ) : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
      rightX: 714, bomY: isSteel130 ? 378 : 408, colWScale: 0.99, minRowH: 13.4, bomFs: 7.3,
      notesX: 100, notesY: 686, notesW: 525, notesFs: 8.3,
    })
  );
}

// =========================================================================
// 5. CLAMP MBA — TBA-111, 112, 112A, 113, 138 (PDF p.14-17, p.46 exact overlay layout!)
// =========================================================================
function renderClampMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'dual';
  const rColie = g.colie_r_mm || 105;
  const tbLen = g.turnbuckle_mm || 640;
  const barMm = g.bar_mm || 500;
  const devMm = g.colie_dev_mm || 430;
  const isDual = variant === 'dual' || variant === 'dual_long' || variant === 'hinh2';

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Left Assembly Elevation + Plan (matching PDF p.14-17, p.46!) -->
      <g transform="translate(274, 152)">
        ${drawPoleVariant(70, 14, 174, 'single', p)}
        <rect x="12" y="88" width="118" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <line x1="130" y1="96" x2="246" y2="152" stroke="${p.ink}" stroke-width="2.0"/>
        <rect x="166" y="112" width="44" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05" transform="rotate(26 188 117)"/>
        ${svgCalloutBalloon(142, 42, 102, 88, '1', p, { r: 7.2 })}
        ${svgCalloutBalloon(142, 64, 118, 94, '2', p, { r: 7.2 })}
        ${svgCalloutBalloon(162, 74, 136, 98, '4', p, { r: 7.2 })}
        ${svgCalloutBalloon(222, 98, 194, 120, '5', p, { r: 7.2 })}
        ${svgCalloutBalloon(274, 142, 246, 152, '3', p, { r: 7.2 })}
        ${svgCalloutBalloon(138, 138, 118, 106, '6', p, { r: 7.2 })}

        <!-- Top-Down Plan below elevation -->
        <g transform="translate(0, 192)">
          ${isDual ? `
            ${drawPlanPoleBtlt(70, 40, 34, p)}
            ${drawPlanPoleBtlt(70, 118, 34, p)}
            <path d="M 32,40 A 38,38 0 0,1 108,40" fill="none" stroke="${p.ink}" stroke-width="2.2"/>
            <path d="M 32,118 A 38,38 0 0,0 108,118" fill="none" stroke="${p.ink}" stroke-width="2.2"/>
            <line x1="36" y1="146" x2="22" y2="232" stroke="${p.ink}" stroke-width="1.8"/>
            <line x1="104" y1="146" x2="118" y2="232" stroke="${p.ink}" stroke-width="1.8"/>
          ` : `
            ${drawPlanPoleBtlt(70, 78, 36, p)}
            <circle cx="70" cy="78" r="40" fill="none" stroke="${p.ink}" stroke-width="2.0"/>
            <line x1="40" y1="112" x2="26" y2="210" stroke="${p.ink}" stroke-width="1.8"/>
            <line x1="100" y1="112" x2="114" y2="210" stroke="${p.ink}" stroke-width="1.8"/>
          `}
          ${svgCalloutBalloon(152, 62, 110, 62, '6', p, { r: 7.2 })}
          ${svgCalloutBalloon(188, 188, 116, 196, '3', p, { r: 7.2 })}
        </g>
      </g>

      <!-- 2. TOP-CENTER: CÔLIE (Curved Arc R + Hàn điện + Khai triển matching PDF p.14!) -->
      <g transform="translate(632, 132)">
        <path d="M 22,64 L 46,64 A 56,56 0 0,1 158,64 L 182,64" fill="none" stroke="${p.ink}" stroke-width="4.0"/>
        <path d="M 22,64 L 46,64 A 56,56 0 0,1 158,64 L 182,64" fill="none" stroke="${p.bg}" stroke-width="1.8"/>
        <line x1="102" y1="64" x2="140" y2="22" stroke="${p.ink}" stroke-width="0.9"/>
        <text x="128" y="42" fill="${p.ink}" font-size="7.6" font-weight="600" transform="rotate(-48 128 42)">R = ${rColie}</text>
        <!-- Hàn điện -->
        <text x="52" y="114" fill="${p.ink}" font-size="8.2" font-weight="600" text-anchor="middle">Hàn điện</text>
        <rect x="18" y="132" width="166" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="32" cy="143" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="170" cy="143" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <!-- Khai triển -->
        <text x="112" y="194" fill="${p.ink}" font-size="8.2" font-weight="600" text-anchor="middle" text-decoration="underline">Khai triển:</text>
        <rect x="18" y="228" width="166" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="32" cy="239" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="170" cy="239" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(48, 208, 32, 236, '2 Ø20', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 36 })}
        ${svgDimH(18, 184, 266, String(devMm), p, -3, p.dimCyan, 7.2, 250)}
      </g>

      <!-- 3. TOP-RIGHT STACK matching PDF p.14: Chi tiết 3 | Chi tiết 2 | Chi tiết 5 -->
      <g transform="translate(932, 134)">
        ${secTitle(68, 0, 'Chi tiết 3:', p, 8.6)}
        <rect x="12" y="42" width="104" height="20" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="24" cy="52" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${drawSlottedHole(50, 52, 10, 4.0, p)}
        <circle cx="104" cy="52" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(64, 28, 52, 48, g.bar_holes || 'Lỗ Ø18-52', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 52 })}
        ${svgDimH(12, 50, 36, '124', p, -3, p.dimCyan, 6.4)}
        ${svgDimH(12, 116, 80, String(barMm), p, -3, p.dimCyan, 7.0, 62)}
        ${svgDimV(132, 42, 62, '40', p, 7, p.dimCyan, 6.8, 116)}
      </g>

      <g transform="translate(946, 254)">
        ${secTitle(60, 0, 'Chi tiết 2:', p, 8.6)}
        <path d="M 38,24 L 84,24 L 84,66 Q 58,64 38,24 Z" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <text x="58" y="64" fill="${p.ink}" font-size="7.2" font-weight="600" text-anchor="middle" transform="rotate(-48 58 64)">R = ${g.stiffener_r_mm || 138}</text>
        ${svgDimH(38, 84, 16, String(g.stiffener_mm || 100), p, -3, p.dimCyan, 6.6)}
        ${svgDimV(28, 24, 66, '60', p, -5, p.dimCyan, 6.6)}
      </g>

      <g transform="translate(914, 354)">
        ${secTitle(94, 0, 'Chi tiết 5:', p, 8.6)}
        <circle cx="24" cy="48" r="6" fill="none" stroke="${p.ink}" stroke-width="1.5"/>
        <line x1="30" y1="48" x2="62" y2="48" stroke="${p.ink}" stroke-width="1.8"/>
        <rect x="62" y="42" width="76" height="12" rx="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <rect x="72" y="45" width="56" height="6" rx="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        <line x1="138" y1="48" x2="170" y2="48" stroke="${p.ink}" stroke-width="1.8"/>
        <circle cx="176" cy="48" r="6" fill="none" stroke="${p.ink}" stroke-width="1.5"/>
        ${svgDimH(62, 138, 34, String(g.turnbuckle_body_mm || 220), p, -3, p.dimCyan, 6.6)}
        ${svgDimH(18, 182, 68, String(tbLen), p, -3, p.dimCyan, 7.0)}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, variant === 'hinh2' ? {
      rightX: 660, bomY: 396, colWScale: 1.08, bomFs: 7.6, minRowH: 15.2,
      notesX: 76, notesY: 616, notesW: 540, notesFs: 8.5,
    } : {
      rightX: 636, bomY: 446, colWScale: 1.15, bomFs: 7.7, minRowH: 15.5,
      notesX: 138, notesY: 644, notesW: 545, notesFs: 8.6,
    })
  );
}

// =========================================================================
// 6. ARM CABINET — TBA-114, 115, DZTA-115A, 116, 131, 135 (NO invented bar 2, FULL 6 holes on TBA-114, Plan View!)
// =========================================================================
function renderArmCabSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const tierSp = g.tier_spacing_mm || 620;
  const bar1Len = Number(g.bar1_len_mm || 840);
  const hasBar2 = g.bar2_len_mm !== null && g.bar2_len_mm !== undefined && Number(g.bar2_len_mm) > 0;
  const bar2Len = hasBar2 ? Number(g.bar2_len_mm) : 0;
  const isHinh2 = variant === 'hinh2';
  const isDual = variant === 'dual' || variant === 'dual_long';

  // ---- SPECIAL CASE: TBA-131 (XÀ ĐỠ TỦ ĐIỆN CỘT SẮT — PDF p.39: Square Lattice Steel Tower + 2×L70 (1) + 2×L70 Clamp (2) + 2×-6x60 L=175 Plate (3)!) ----
  if (variant === 'steel') {
    const tCx = 248, tw = 74;
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        ${secTitle(250, 52, `LẮP RÁP ${sheet.title} (${sheet.drawing_no})`, p, 9.2)}
        <!-- 1. Front Elevation: Square Steel Tower + 2 Tiers of L70x70x7 Cabinet Support Bars (1)+(2) + Welded Plate (3) -->
        ${drawRealisticSteelTower(tCx, 72, 246, tw - 4, tw + 6, p, 5)}
        <rect x="116" y="108" width="264" height="13" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <rect x="116" y="198" width="264" height="13" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <!-- Welded gusset plates (3) -6x60 L=175 -->
        <rect x="132" y="121" width="14" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        <rect x="350" y="121" width="14" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgCalloutBalloon(402, 114, 380, 114, '1', p, { r: 7.8 })}
        ${svgCalloutBalloon(402, 142, 364, 130, '3', p, { r: 7.5 })}
        ${svgCalloutBalloon(94, 204, 116, 204, '2', p, { r: 7.8 })}
        ${svgDimV(74, 114, 204, String(tierSp), p, -7, p.dimCyan, 7.4)}

        <!-- 2. Top-Down Plan View: Square Lattice Steel Tower (NOT round pole!) clamped by Bar (1) & Clamp Bar (2) + M16x300 (4) -->
        <g transform="translate(0, 200)">
          <rect x="${tCx - tw / 2}" y="60" width="${tw}" height="${tw}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.3"/>
          <line x1="${tCx - tw / 2}" y1="60" x2="${tCx + tw / 2}" y2="${60 + tw}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <line x1="${tCx + tw / 2}" y1="60" x2="${tCx - tw / 2}" y2="${60 + tw}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <rect x="116" y="51" width="264" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <rect x="116" y="${60 + tw}" width="264" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          ${[tCx - tw / 2 - 14, tCx + tw / 2 + 14].map((bx) => `
            <line x1="${bx}" y1="44" x2="${bx}" y2="${60 + tw + 16}" stroke="${p.ink}" stroke-width="1.15" stroke-dasharray="5,2"/>
          `).join('')}
          ${svgCalloutBalloon(402, 56, 380, 56, '1', p, { r: 7.5 })}
          ${svgCalloutBalloon(402, 60 + tw + 4, 380, 60 + tw + 4, '2', p, { r: 7.5 })}
          ${svgCalloutBalloon(tCx + tw / 2 + 34, 96, tCx + tw / 2 + 14, 96, '4', p, { r: 7.5 })}
          ${svgDimH(tCx - tw / 2, tCx + tw / 2, 60 + tw + 24, 'Cột sắt (vuông)', p, 9, p.dimCyan, 7.0)}
        </g>

        <!-- 3. CHI TIẾT ③: TẤM ỐP XÀ (-6x60, L=175, hàn vào ①) -->
        <g transform="translate(446, 86)">
          ${secTitle(116, 0, `CHI TIẾT ③: TẤM ỐP XÀ (-6x60, L=${g.plate_mm || 175})`, p, 8.2)}
          ${svgCalloutBalloon(8, 42, 36, 42, '3', p, { r: 7.8 })}
          <rect x="36" y="24" width="160" height="36" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
          <circle cx="64" cy="42" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          <circle cx="168" cy="42" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          ${svgLeaderCallout(84, 15, 66, 39, '2 lỗ Ø20 (hàn vào ①)', p, { dir: 1, fontSize: 7.3, bold: true, shelfW: 88, tx2: 166, ty2: 39 })}
          ${svgDimH(36, 196, 74, String(g.plate_mm || 175), p, 9, p.dimCyan, 7.2)}
          ${svgDimV(210, 24, 60, '60', p, 8, p.dimCyan, 7.0)}
          ${svgWeldSymbol(116, 60, 'h=6 E42', p, 1)}
        </g>

        <line x1="36" y1="388" x2="696" y2="388" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
        <!-- 4. CHI TIẾT ①: THANH XÀ ĐỠ TỦ ĐIỆN (L70x70x7, hình 1300 / BK 1500, 10 lỗ Ø20) -->
        ${drawSteelBarDetail(
          68, 412, 570, 18, bar1Len,
          g.bar1_segs || [50, 50, 160, 50, 50, 580, 50, 50, 160, 50, 50],
          g.bar1_holes || '10 lỗ Ø20',
          `CHI TIẾT ①: THANH XÀ ĐỠ TỦ ĐIỆN (${g.profile || 'L70x70x7'}, L = ${bar1Len} mm — BK: ${g.bar1_bom_mm || 1500})`,
          '1', p
        )}
        <!-- 5. CHI TIẾT ②: THANH CÙM XÀ ĐỠ TỦ ĐIỆN (L70x70x7, hình 1300 / BK 1500, 8 lỗ Ø20) -->
        ${drawSteelBarDetail(
          68, 548, 570, 18, bar2Len || bar1Len,
          g.bar2_segs || [50, 50, 160, 50, 680, 50, 160, 50, 50],
          g.bar2_holes || '8 lỗ Ø20',
          `CHI TIẾT ②: THANH CÙM XÀ ĐỠ TỦ ĐIỆN (${g.profile || 'L70x70x7'}, L = ${bar2Len || bar1Len} mm — BK: ${g.bar2_bom_mm || 1500})`,
          '2', p
        )}
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, {
        rightX: 656, bomY: 282, colWScale: 1.04, bomFs: 7.5, minRowH: 15.0,
        notesX: 656, notesY: 506, notesW: 600, notesFs: 8.4,
      })
    );
  }

  // For TBA-114 (6 holes Φ20 = two 3-hole clusters at ends: 40|30|30 + 640 + 30|30|40)
  const holeFracs114 = sheet.id === 'TBA-114'
    ? [40 / 840, 70 / 840, 100 / 840, 740 / 840, 770 / 840, 800 / 840]
    : null;

  const poleCx = isHinh2 ? 342 : 210;
  const isCabSingleMid = sheet.id === 'TBA-115' || sheet.id === 'DZTA-115A';
  const barDrawW = isCabSingleMid ? 380 : 560;
  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${secTitle(280, 52, `LẮP RÁP ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 9.2)}
      <!-- Elevation: Pole(s) + 2 tiers of cabinet crossarm (NO fake dashed cabinet box!) -->
      ${isHinh2
        ? drawPoleVariant(150, 76, 260, 'single', p) + drawPoleVariant(534, 76, 260, 'single', p)
        : drawPoleVariant(poleCx, 76, 260, variant, p, 26)}
      <rect x="${isHinh2 ? 110 : 126}" y="114" width="${isHinh2 ? 464 : 168}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="${isHinh2 ? 110 : 126}" y="206" width="${isHinh2 ? 464 : 168}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      ${svgCalloutBalloon(isHinh2 ? 598 : 316, 120, isHinh2 ? 574 : 294, 120, '1', p, { r: 7.8 })}
      ${hasBar2 ? svgCalloutBalloon(isHinh2 ? 598 : 316, 212, isHinh2 ? 574 : 294, 212, '2', p, { r: 7.8 }) : ''}
      ${svgDimV(isHinh2 ? 84 : 344, 120, 212, String(tierSp), p, isHinh2 ? -7 : 9, p.dimCyan, 7.4)}

      <!-- Top-Down Plan View below elevation -->
      <g transform="translate(0, 214)">
        ${isHinh2 ? `
          ${drawPlanPoleBtlt(150, 108, 16, p)}
          ${drawPlanPoleBtlt(534, 108, 16, p)}
          <rect x="110" y="88" width="464" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="110" y="120" width="464" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        ` : isDual ? `
          ${drawPlanPoleBtlt(poleCx - 16, 108, 15, p)}
          ${drawPlanPoleBtlt(poleCx + 16, 108, 15, p)}
          <rect x="126" y="88" width="168" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="126" y="120" width="168" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        ` : `
          ${drawPlanPoleBtlt(poleCx, 108, 16, p)}
          <rect x="126" y="88" width="168" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          ${hasBar2 ? `<rect x="156" y="120" width="108" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>` : `<rect x="126" y="120" width="168" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>`}
        `}
      </g>

      ${isHinh2 ? `
        <g transform="translate(756, 114)">
          ${secTitle(120, 0, 'KHAI TRIỂN CÔ LI Ê ③ & HÀN ĐIỆN', p, 8.2)}
          <rect x="20" y="24" width="180" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          <circle cx="34" cy="33" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
          <circle cx="186" cy="33" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
          ${svgDimH(20, 200, 56, '555', p, 9, p.dimCyan, 7.2)}
        </g>
      ` : ''}

      <line x1="36" y1="382" x2="${isCabSingleMid ? 492 : 696}" y2="382" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
      <!-- Detail (1): THANH XÀ 1 (Exact hole pattern — 6 holes on TBA-114!) -->
      ${drawSteelBarDetail(
        68, 412, barDrawW, 18, bar1Len,
        g.bar1_segs || [bar1Len],
        g.bar1_holes || '',
        `THANH XÀ 1 (${g.profile || 'L70x70x7'}, L = ${bar1Len} mm)`,
        '1', p, holeFracs114 ? { customHoleFracs: holeFracs114 } : {}
      )}
      <!-- Detail (2): ONLY rendered when sheet actually has a second steel bar in BOM! -->
      ${hasBar2 ? drawSteelBarDetail(
        68, 548, Math.max(220, Math.min(barDrawW, Math.round(barDrawW * (bar2Len / Math.max(bar1Len, bar2Len))))), 16, bar2Len,
        g.bar2_segs || [50, Math.max(80, bar2Len - 100), 50],
        g.bar2_holes || `L = ${bar2Len} mm`,
        `THANH XÀ 2 (${g.profile || 'L70x70x7'}, L = ${bar2Len} mm)`,
        '2', p
      ) : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, isCabSingleMid ? {
      rightX: 520, bomY: 286, colWScale: 1.06, bomFs: 7.6, minRowH: 15.2,
      notesX: 520, notesY: 504, notesW: 640, notesFs: 8.5,
    } : isHinh2 ? {
      rightX: 660, bomY: 292, colWScale: 1.06, bomFs: 7.6, minRowH: 15.4,
      notesX: 74, notesY: 586, notesW: 520, notesFs: 8.5,
    } : {
      rightX: 684, bomY: 118, colWScale: 1.12, bomFs: 7.8, minRowH: 16.0,
      notesX: 676, notesY: 426, notesW: 590, notesFs: 8.6,
    })
  );
}

// =========================================================================
// 7. TBA-117: THANH ĐỠ CHỐNG SÉT VAN TBA (TĐ-CSV — PDF p.23 EXACT MATCH! ZERO extra CSVs/wires/invented labels!)
// =========================================================================
function renderArmCsvSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const barLen = Number(g.bar_len_mm || 350);

  // Simple stepped bushing matching PDF p.23 exactly
  const drawSampleBushing = (cx, yBase, tiers) => {
    let y = yBase;
    let out = '';
    tiers.forEach(([w, h]) => {
      out += `<rect x="${(cx - w / 2).toFixed(1)}" y="${(y - h).toFixed(1)}" width="${w}" height="${h}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>`;
      y -= h;
    });
    return out;
  };

  // Vertical tank radiator lines matching PDF p.23
  const tankX = 392, tankY = 208, tankW = 218, tankH = 120;
  let ribs = '';
  for (let x = tankX + 12; x < tankX + tankW; x += 13.5) {
    ribs += `<line x1="${x.toFixed(1)}" y1="${tankY}" x2="${x.toFixed(1)}" y2="${tankY + tankH}" stroke="${p.ink}" stroke-width="0.75"/>`;
  }

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Top-Left Cropped Upper MBA Lid + 2 Bushings + Plain Thanh đỡ CSV (exact PDF p.23!) -->
      <rect x="${tankX}" y="${tankY}" width="${tankW}" height="${tankH}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${ribs}
      <!-- Bottom CAD cut-off line -->
      <polyline points="${tankX - 54},${tankY + tankH - 8} ${tankX + 116},${tankY + tankH - 8} ${tankX + 108},${tankY + tankH} ${tankX + tankW + 52},${tankY + tankH}" fill="none" stroke="${p.ink}" stroke-width="0.95"/>
      <!-- Bold black MBA Lid ("Nắp máy biến áp") -->
      <line x1="${tankX}" y1="${tankY - 8}" x2="${tankX + tankW}" y2="${tankY - 8}" stroke="${p.ink}" stroke-width="3.2"/>
      <!-- 2 Simple Stepped Bushings (LV left + HV right — NO invented labels!) -->
      ${drawSampleBushing(tankX + 64, tankY - 9, [[14, 9], [16, 6], [12, 6], [10, 6], [6, 6]])}
      ${drawSampleBushing(tankX + 162, tankY - 9, [[18, 12], [22, 12], [18, 12], [20, 12], [16, 12], [14, 12], [8, 7]])}
      <!-- Plain Horizontal Thanh đỡ CSV bolted on right of lid (NO 3 CSV arresters, NO wires!) -->
      <rect x="${tankX + tankW - 10}" y="${tankY - 12}" width="48" height="4.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${tankX + tankW + 28}" y1="${tankY - 16}" x2="${tankX + tankW + 28}" y2="${tankY - 4}" stroke="${p.ink}" stroke-width="0.9"/>
      <!-- EXACTLY the 2 leaders on PDF p.23 -->
      ${svgLeaderCallout(tankX + 14, tankY - 36, tankX + 30, tankY - 10, 'Nắp máy biến áp', p, { dir: -1, fontSize: 8.4, bold: false, shelfW: 80 })}
      ${svgLeaderCallout(tankX + tankW + 34, tankY - 36, tankX + tankW + 18, tankY - 12, 'Thanh đỡ CSV', p, { dir: 1, fontSize: 8.4, bold: false, shelfW: 78 })}

      <!-- 2. Top-Right Detail of Thanh đỡ CSV (L=350, 25 | 300 | 25, 2 lỗ φ 20 — exact PDF p.23!) -->
      <g transform="translate(894, 232)">
        <rect x="6" y="10" width="156" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="6" y1="13" x2="162" y2="13" stroke="${p.ink}" stroke-width="0.65"/>
        <circle cx="17" cy="21" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <circle cx="151" cy="21" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        ${svgLeaderCallout(28, -14, 18, 19, g.holes || '2 lỗ φ 20', p, { dir: 1, fontSize: 8.0, bold: false, shelfW: 48 })}
        ${svgDimH(6, 17, 1, '25', p, -3, p.dimCyan, 7.4)}
        ${svgDimH(151, 162, 1, '25', p, -3, p.dimCyan, 7.4)}
        ${svgDimH(6, 162, 48, String(barLen), p, -4, p.dimCyan, 8.0, 32)}
      </g>
    </g>
  `;

  // Centered BOM table + Bottom-Left Ghi chú matching PDF p.23!
  const bomRes = svgSampleBomTable(310, 392, sheet.bom, p, { colWScale: 1.45, fontSize: 8.8, headFs: 8.6, minRowH: 18 });
  const notesRes = svgSampleNotes(154, 578, 576, sheet.notes || [], p, 8.8);

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + bomRes.svg + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 8. TBA-129: MÓNG THANH CHỐNG MBA (PDF p.37: Strut-on-Footing Elevation + Aligned Plan + Bố trí bulong — ZERO hatch overlap, ZERO orange anomaly!)
// =========================================================================
function renderFndTcSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const L = g.length_mm || 600, W = g.width_mm || 600, D = g.depth_mm || 500;
  const sc = 0.25; // 600mm = 150px, 500mm = 125px (exact real-mm 1:1 proportions!)
  const wPx = L * sc, hPx = D * sc;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Left Column: Elevation of Thanh chống xà MBA erected on 600x500 Concrete Block + Aligned 600x600 Plan below (exact PDF p.37 x=288!) -->
      <g transform="translate(288, 108)">
        <!-- Vertical Thanh chống xà MBA descending to footing + 45° break cut -->
        <rect x="${wPx / 2 - 7}" y="20" width="14" height="170" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.25"/>
        <line x1="${wPx / 2 - 14}" y1="74" x2="${wPx / 2 + 14}" y2="56" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgLeaderCallout(wPx / 2 + 24, 92, wPx / 2 + 7, 112, 'Thanh chống xà MBA', p, { dir: 1, fontSize: 8.4, bold: true, shelfW: 96 })}
        <!-- Anchor bolt protruding from block -->
        <line x1="${wPx / 2}" y1="176" x2="${wPx / 2}" y2="254" stroke="${p.ink}" stroke-width="2.1"/>
        ${svgLeaderCallout(-12, 162, wPx / 2 - 2, 188, 'Bulong M18-300', p, { dir: -1, fontSize: 8.2, bold: true, shelfW: 78, subText: 'chôn vào móng' })}

        <!-- Concrete block 600 x 500 -->
        <rect x="0" y="190" width="${wPx}" height="${hPx}" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        ${svgLeaderCallout(wPx + 18, 178, wPx - 6, 198, 'Móng xà chống MBA', p, { dir: 1, fontSize: 8.2, bold: true, shelfW: 96, subText: 'Bê tông M150 đá 2x4' })}
        ${svgDimV(-22, 190, 190 + hPx, String(D), p, -7, p.dimCyan, 7.6)}
        ${svgDimH(0, wPx, 190 + hPx + 16, String(L), p, 10, p.dimCyan, 7.6)}

        <!-- Aligned Plan 600 x 600 directly below (2 bolts along vertical centerline: 100|400|100, 300|300) -->
        <g transform="translate(0, 388)">
          <rect x="0" y="0" width="${wPx}" height="${wPx}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
          <circle cx="${wPx / 2}" cy="${100 * sc}" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
          <circle cx="${wPx / 2}" cy="${500 * sc}" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
          ${svgDimV(-22, 0, 100 * sc, '100', p, -6, p.dimCyan, 7.2)}
          ${svgDimV(-22, 100 * sc, 500 * sc, '400', p, -6, p.dimCyan, 7.2)}
          ${svgDimV(-22, 500 * sc, wPx, '100', p, -6, p.dimCyan, 7.2)}
          ${svgDimChainH(0, [300, 300], sc, wPx + 16, p, { showTotal: false, labelDir: 1, fontSize: 7.2 })}
        </g>
      </g>

      <!-- 2. Middle Column: Bố trí bulong vào móng (Ground line + 50|250|100 bolt embed + aligned plan — exact PDF p.37 x=626!) -->
      <g transform="translate(626, 86)">
        ${secTitle(wPx / 2, 0, 'Bố trí bulong vào móng', p, 9.2)}
        <line x1="-10" y1="54" x2="${wPx + 10}" y2="54" stroke="${p.ink}" stroke-width="1.3"/>
        <rect x="-10" y="54" width="${wPx + 20}" height="10" fill="url(#soilHatch)"/>
        <!-- Anchor bolt centered in side profile (50 protrude + 250 embed) -->
        <line x1="${wPx / 2}" y1="${54 - 50 * sc}" x2="${wPx / 2}" y2="${54 + 250 * sc}" stroke="${p.ink}" stroke-width="2.4"/>
        <rect x="${wPx / 2 - 6}" y="${54 - 28 * sc}" width="12" height="5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgDimV(-24, 54 - 50 * sc, 54, String(g.bolt_protrude_mm || 50), p, -6, p.dimCyan, 7.0)}
        ${svgDimV(-24, 54, 54 + 250 * sc, String(g.bolt_embed_mm || 250), p, -6, p.dimCyan, 7.0)}
        ${svgDimV(-24, 54 + 250 * sc, 54 + 350 * sc, '100', p, -6, p.dimCyan, 7.0)}

        <!-- Aligned Plan directly below -->
        <g transform="translate(0, 154)">
          <rect x="0" y="0" width="${wPx}" height="${wPx}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
          <circle cx="${wPx / 2}" cy="${100 * sc}" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
          <circle cx="${wPx / 2}" cy="${500 * sc}" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
          ${svgDimV(-24, 0, 100 * sc, '100', p, -6, p.dimCyan, 7.2)}
          ${svgDimV(-24, 100 * sc, 500 * sc, '400', p, -6, p.dimCyan, 7.2)}
          ${svgDimV(-24, 500 * sc, wPx, '100', p, -6, p.dimCyan, 7.2)}
          ${svgDimChainH(0, [300, 300], sc, wPx + 16, p, { showTotal: false, labelDir: 1, fontSize: 7.2 })}
        </g>
      </g>

      <!-- 3. Right Top: Exact Khối lượng & Ghi chú matching PDF p.37 (ZERO orange anomaly text!) -->
      <g transform="translate(866, 260)" font-size="9.4">
        <text x="0" y="0" fill="${p.ink}" font-weight="800" text-decoration="underline">Khối lượng :</text>
        <text x="0" y="20" fill="${p.ink}">- Bê tông móng M150, đá 2x4 : ${fmtVn(g.concrete_m3 || 0.18, 2)} m³</text>
        <text x="0" y="38" fill="${p.ink}">- Bulong, đai ốc M18x300 : 02 con</text>
        <text x="0" y="72" fill="${p.ink}" font-weight="800" text-decoration="underline">Ghi chú:</text>
        ${(sheet.notes || ['- Khi lấp đất phải đầm chặt, từng lớp dày 20cm']).map((ln, idx) => `<text x="0" y="${92 + idx * 18}" fill="${p.ink}">${esc(ln)}</text>`).join('')}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + cadSampleTitleBlock(sheet, catalogMeta, inp, p),
    SHEET_W,
    SHEET_H,
    `data-cad-mm-per-px="${(1 / sc).toFixed(8)}"`
  );
}

// =========================================================================
// 9. WARNING SHEETS (No sample for >400kVA cabinet or gian_2cot / bet_kiosk)
// =========================================================================
const STATION_LABELS_VN = {
  gian_2cot: 'Trạm giàn 2 cột có sàn thao tác',
  bet_kiosk: 'Trạm bệt / Kiosk hợp bộ 3 ngăn',
  treo_1cot: 'Trạm treo cột đơn BTLT',
  treo_cot_doi_ngang_16m: 'Trạm treo cột đôi BTLT',
  treo_2cot_hinh2: 'Trạm treo cột hình II (Pi 2,6m)',
  treo_cot_doi_doc: 'Trạm treo cột đôi dọc BTLT',
  treo_cot_sat: 'Trạm treo cột sắt',
};

export function renderWarningSheetSVG(sheetKey, result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const elec = result?.electrical || {};
  const inp = result?.inputs || {};
  const isCab = sheetKey === 'warn_cabinet';
  const no = isCab ? 'CB-02' : 'CB-01';
  const stLabelVn = STATION_LABELS_VN[inp.station_type] || 'Kiểu trạm mở rộng';
  const title = isCab
    ? `CẢNH BÁO: CHƯA CÓ BẢN VẼ MẪU VỎ TỦ > 400 kVA (ĐANG CHỌN ${elec.mba_kva} kVA)`
    : `CẢNH BÁO: CHƯA CÓ BẢN VẼ MẪU CHO ${stLabelVn.toUpperCase()}`;

  const lines = isCab
    ? [
        `• Công suất MBA hiện chọn: ${elec.mba_kva} kVA (> 400 kVA).`,
        '• Bộ 51 bản vẽ mẫu 2026 (EVNCPC / PC Quảng Ngãi) CHỈ CÓ thiết kế vỏ tủ đến 400 kVA (TBA-139 đến TBA-139D: thân 1200×1400×400, nóc 1300).',
        '• Chương trình TUYỆT ĐỐI KHÔNG mượn kích thước vỏ tủ 400 kVA cho cấu hình > 400 kVA để tránh sai kích thước lắp đặt MCCB/thanh cái/cáp lực.',
        `• Kích thước tủ tham khảo theo bảng tính điện hiện tại: ${elec.cabinet_size_mm} mm (MCCB tổng ${elec.mccb_a}A, thanh cái ${elec.busbar_spec}).`,
        '• Khuyến nghị: Thiết kế riêng bản vẽ chế tạo vỏ tủ hạ thế theo thực tế mặt bằng hoặc chuyển công suất ≤ 400 kVA để dùng bộ 5 tờ mẫu TBA-139..139D.',
      ]
    : [
        `• Kiểu kết cấu trạm hiện chọn: ${stLabelVn}.`,
        '• Bộ 51 bản vẽ mẫu 2026 (EVNCPC / PC Quảng Ngãi) chỉ gồm 5 biến thể trạm treo: Cột đơn, Cột đôi, Cột hình II, Cột đôi dọc và Cột sắt.',
        '• Chương trình KHÔNG tự bịa số hiệu bản vẽ mẫu TBA-xxx hay mượn kích thước xà của biến thể khác.',
        '• Vui lòng xem các tờ bổ sung của chương trình (PL-01..PL-06B) hoặc chọn 1 trong 5 kiểu trạm treo để xuất đầy đủ bộ bản vẽ mẫu TBA-101..TBA-139D.',
      ];

  const body = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <rect x="96" y="136" width="1128" height="476" rx="10" fill="${p.tblAltBg}" stroke="${p.warnAmber}" stroke-width="2.4" stroke-dasharray="10,5"/>
      <text x="660" y="196" fill="${p.warnAmber}" font-size="18" font-weight="800" text-anchor="middle">⚠ THÔNG BÁO ĐỐI CHIẾU BẢN VẼ MẪU 2026</text>
      <text x="660" y="232" fill="${p.ink}" font-size="14" font-weight="800" text-anchor="middle">${esc(title)}</text>
      <line x1="160" y1="256" x2="1160" y2="256" stroke="${p.warnAmber}" stroke-width="1.1"/>
      ${lines.map((ln, idx) => {
        const wrapped = wrapTextLines(ln, 96, 2);
        return wrapped.map((wln, wi) => `<text x="150" y="${302 + idx * 54 + wi * 20}" fill="${p.ink}" font-size="11.5" font-weight="${wi === 0 ? '700' : '400'}">${esc(wln)}</text>`).join('');
      }).join('')}
      <text x="660" y="660" fill="${p.inkMuted}" font-size="10.2" font-style="italic" text-anchor="middle">Tờ thông báo của chương trình — Không thay thế bản vẽ mẫu TBA-101..TBA-139D.</text>
    </g>
  `;
  return wrapSheetSvg(no, title, svgSheetFrame(p, title, no) + body);
}

// =========================================================================
// DISPATCHER: Render any official 2026 sample sheet by sheet_id
// =========================================================================
export function renderSampleSheetSVG(sheetId, result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const sd = result?.sample_drawings || {};
  const sheet = sd.sheet_data?.[sheetId];
  const catalogMeta = sd.meta || {};
  const inp = result?.inputs || {};

  if (!sheet) {
    return renderWarningSheetSVG('warn_station', result, paperTheme);
  }

  switch (sheet.category) {
    case 'tc_mba':
      return renderTcMbaSheet(sheet, catalogMeta, inp, p);
    case 'arm_fco':
      return renderArmFcoSheet(sheet, catalogMeta, inp, p);
    case 'arm_stg':
      return renderArmStgSheet(sheet, catalogMeta, inp, p);
    case 'arm_mba':
      return renderArmMbaSheet(sheet, catalogMeta, inp, p);
    case 'clamp_mba':
      return renderClampMbaSheet(sheet, catalogMeta, inp, p);
    case 'arm_cab':
      return renderArmCabSheet(sheet, catalogMeta, inp, p);
    case 'arm_csv':
      return renderArmCsvSheet(sheet, catalogMeta, inp, p);
    case 'gnd_wire':
      return renderGndWireSheet(sheet, catalogMeta, inp, p);
    case 'gnd_plan':
      return renderGndPlanSheet(sheet, catalogMeta, inp, result, p);
    case 'sdnl':
      return renderSdnlSheet(sheet, catalogMeta, inp, result, p);
    case 'fnd_tc':
      return renderFndTcSheet(sheet, catalogMeta, inp, p);
    case 'cabinet':
      return renderCabinetSampleSheet(sheet, catalogMeta, inp, result, p);
    default:
      return renderWarningSheetSVG('warn_station', result, paperTheme);
  }
}
