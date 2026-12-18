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
  drawRealisticMbaFront,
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
  const colWScale = opts.colWScale ?? 1.07;
  const bomY = opts.bomY ?? 46;
  let bomHtml = '';
  let nextY = bomY;
  if (sheet.bom && Array.isArray(sheet.bom.rows)) {
    const res = svgSampleBomTable(rightX, bomY, sheet.bom, p, { colWScale, fontSize: opts.bomFs ?? 7.8, minRowH: opts.minRowH ?? 16 });
    bomHtml = res.svg;
    nextY = bomY + res.height + 10;
  }
  const tbTop = SHEET_H - 16 - 144;
  let notesHtml = '';
  if (Array.isArray(sheet.notes) && sheet.notes.length) {
    const nW = SHEET_W - 16 - rightX;
    const availH = tbTop - nextY - 8;
    const nFs = availH < 95 ? 7.8 : 8.5;
    const nRes = svgSampleNotes(rightX, nextY, nW, sheet.notes, p, nFs);
    notesHtml = nRes.svg;
  }
  const tbHtml = cadSampleTitleBlock(sheet, catalogMeta, inp, p);
  return `${bomHtml}${notesHtml}${tbHtml}`;
}

// =========================================================================
// 1. TBA-101: THANH CHỐNG MBA (TC-MBA — PDF p.1: Pole + MBA Arm + Strut + Foundation + Front View + 2-view Details 2/3 + U-bolt)
// =========================================================================
function renderTcMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const topP = g.top_plate || {};
  const botP = g.bot_plate || {};
  const yArm = 186, yGnd = 640;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Left Assembly View: Pole + Xà đỡ MBA + TC-MBA Strut (1) + Top Plate (2) + Bottom Plate (3) + Móng xà chống MBA -->
      <rect x="86" y="102" width="24" height="${yGnd - 102}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="98" y1="88" x2="98" y2="${yGnd + 16}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
      <!-- Xà đỡ MBA cantilever -->
      <rect x="74" y="${yArm}" width="146" height="22" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <circle cx="82" cy="${yArm + 6}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="82" cy="${yArm + 16}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="114" cy="${yArm + 6}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      <circle cx="114" cy="${yArm + 16}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      ${svgLeaderCallout(156, yArm - 26, 140, yArm, 'Xà đỡ MBA', p, { dir: 1, fontSize: 8.6, bold: true, shelfW: 62 })}
      <!-- Vertical Strut (1) U160x68x5 -->
      <rect x="192" y="${yArm + 28}" width="14" height="${yGnd - (yArm + 28) - 8}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <!-- Top Plate (2) & Bottom Plate (3) -->
      <rect x="184" y="${yArm + 22}" width="30" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="184" y="${yGnd - 8}" width="30" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${svgCalloutBalloon(236, yArm + 24, 212, yArm + 25, '2', p, { r: 8.0 })}
      ${svgCalloutBalloon(236, yArm + 98, 206, yArm + 98, '1', p, { r: 8.0 })}
      ${svgCalloutBalloon(236, yGnd - 22, 212, yGnd - 5, '3', p, { r: 8.0 })}
      <!-- Ground line & Móng xà chống MBA (concrete hatch) -->
      <line x1="48" y1="${yGnd}" x2="254" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="48" y="${yGnd}" width="206" height="10" fill="url(#soilHatch)"/>
      <rect x="166" y="${yGnd}" width="66" height="44" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="1.3"/>
      ${svgLeaderCallout(226, yGnd + 66, 208, yGnd + 42, 'Móng xà chống MBA', p, { dir: 1, fontSize: 8.3, bold: true, shelfW: 94 })}

      <!-- 2. Adjacent Front Elevation of TC-MBA (225|160|225 top 610, 220|160|220 bot 600, H=4000) -->
      <g transform="translate(274, 0)">
        <rect x="30" y="${yArm + 22}" width="26" height="${yGnd - (yArm + 22)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="35" y1="${yArm + 22}" x2="35" y2="${yGnd}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
        <line x1="51" y1="${yArm + 22}" x2="51" y2="${yGnd}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
        <rect x="0" y="${yArm + 14}" width="86" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <rect x="1" y="${yGnd - 10}" width="84" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        ${svgDimChainH(0, topP.top_segs || [225, 160, 225], 86 / 610, yArm + 6, p, { showTotal: false, labelDir: -1, fontSize: 6.4 })}
        ${svgDimChainH(1, botP.bot_segs || [220, 160, 220], 84 / 600, yGnd + 14, p, { totalMm: 600, labelDir: 1, fontSize: 6.4 })}
        ${svgDimV(104, yArm + 14, yGnd, String(g.height_mm || 4000), p, 10, p.dimCyan, 7.6)}
      </g>

      <!-- 3. CHI TIẾT 3 (Thanh lắp vào móng L70x70x7 L=600, 2 views + 2 lỗ Φ22 with crisp leader!) -->
      <g transform="translate(420, 74)">
        ${secTitle(120, 0, 'Chi tiết 3 (L70x70x7, L=600)', p, 8.5)}
        ${svgCalloutBalloon(6, 48, 30, 34, '3', p, { r: 7.8 })}
        <!-- Top L-flange view -->
        <rect x="30" y="24" width="180" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="30" y1="28" x2="210" y2="28" stroke="${p.ink}" stroke-width="0.65"/>
        <circle cx="60" cy="34" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        <circle cx="180" cy="34" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgLeaderCallout(222, 16, 182, 32, '2 lỗ Φ22', p, { dir: 1, fontSize: 7.8, bold: true, shelfW: 48 })}
        ${svgDimV(218, 24, 42, '70', p, 8, p.dimCyan, 6.8)}
        <!-- Side flange view -->
        <rect x="30" y="54" width="180" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="30" y1="66" x2="210" y2="66" stroke="${p.ink}" stroke-width="0.65"/>
        ${svgDimChainH(30, botP.segs || [100, 400, 100], 180 / 600, 82, p, { totalMm: 600, labelDir: 1, fontSize: 7.0 })}
      </g>

      <!-- 4. CHI TIẾT 2 (Thanh lắp vào xà L70x70x7 L=610, 2 views + 4 lỗ Φ16-30 oval slots with leader!) -->
      <g transform="translate(420, 244)">
        ${secTitle(120, 0, 'Chi tiết 2 (L70x70x7, L=610)', p, 8.5)}
        ${svgCalloutBalloon(6, 48, 30, 34, '2', p, { r: 7.8 })}
        <rect x="30" y="24" width="183" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="30" y1="28" x2="213" y2="28" stroke="${p.ink}" stroke-width="0.65"/>
        ${[40, 130, 480, 570].map((m) => drawSlottedHole(30 + m * (183 / 610), 34, 7.5, 3.8, p)).join('')}
        ${svgLeaderCallout(222, 16, 200, 32, '4 lỗ Φ16-30', p, { dir: 1, fontSize: 7.8, bold: true, shelfW: 58 })}
        <rect x="30" y="54" width="183" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="30" y1="66" x2="213" y2="66" stroke="${p.ink}" stroke-width="0.65"/>
        ${svgDimChainH(30, topP.segs || [40, 90, 350, 90, 40], 183 / 610, 82, p, { totalMm: 610, labelDir: 1, fontSize: 6.8 })}
      </g>

      <!-- 5. Bulong U 14-200-90 (Chi tiết 4) -->
      <g transform="translate(454, 424)">
        ${secTitle(76, 0, esc(g.ubolt || 'Bulong U 14-200-90'), p, 8.5)}
        ${svgCalloutBalloon(6, 62, 44, 62, '4', p, { r: 7.8 })}
        <path d="M 46,112 L 46,52 A 30,30 0 0,1 106,52 L 106,112" fill="none" stroke="${p.ink}" stroke-width="4.4"/>
        <path d="M 46,112 L 46,52 A 30,30 0 0,1 106,52 L 106,112" fill="none" stroke="${p.steelFill}" stroke-width="2.0"/>
        <rect x="41" y="96" width="10" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
        <rect x="101" y="96" width="10" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgDimH(46, 106, 126, '90', p, 10, p.dimCyan, 7.2)}
        ${svgDimV(124, 22, 112, '200', p, 10, p.dimCyan, 7.2)}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 2. ARM FCO — TBA-102, 103, 103A, 104 (Cột II), 133 (Cột sắt), 137 (Đôi dọc)
// =========================================================================
function renderArmFcoSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 1850);

  // ---- SPECIAL CASE: TBA-104 (Cột hình II — 2 poles at BOTH ENDS 2600 apart, NO diagonal brace!) ----
  if (variant === 'hinh2') {
    const ax0 = 84, aw = 540, ay = 104;
    const pL = ax0 + 44, pR = ax0 + aw - 44;
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- Front Elevation: 2 poles at ends (2600) + bar L=3000 (1) + plates (2) -->
        ${drawPoleVariant(pL, ay - 36, ay + 54, 'single', p)}
        ${drawPoleVariant(pR, ay - 36, ay + 54, 'single', p)}
        <rect x="${ax0}" y="${ay}" width="${aw}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="${ax0}" y1="${ay + 3.5}" x2="${ax0 + aw}" y2="${ay + 3.5}" stroke="${p.ink}" stroke-width="0.65"/>
        ${[ax0 + aw * (800 / 3000), ax0 + aw * (1500 / 3000), ax0 + aw * (2200 / 3000)].map((px) => `
          <rect x="${(px - 6).toFixed(1)}" y="${ay - 4}" width="12" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
          <circle cx="${px.toFixed(1)}" cy="${ay + 6}" r="2.0" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
        `).join('')}
        ${svgCalloutBalloon(ax0 + aw * 0.36, ay - 26, ax0 + aw * 0.33, ay + 2, '1', p, { r: 7.8 })}
        ${svgCalloutBalloon(ax0 + aw * 0.56, ay - 26, ax0 + aw * (1500 / 3000) + 4, ay - 2, '2', p, { r: 7.8 })}
        ${svgDimH(pL, pR, ay + 66, '2600', p, 10, p.dimCyan, 7.6)}

        <!-- Top-Down Plan View: 2 round BTLT hollow poles + twin L70x70x7 bars (800|700|700|800 = 3000) -->
        <g transform="translate(0, 128)">
          ${drawPlanPoleBtlt(pL, ay + 18, 16, p)}
          ${drawPlanPoleBtlt(pR, ay + 18, 16, p)}
          <rect x="${ax0}" y="${ay}" width="${aw}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <rect x="${ax0}" y="${ay + 28}" width="${aw}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          ${svgDimChainH(ax0, g.plan_segs || [800, 700, 700, 800], aw / 3000, ay + 50, p, { totalMm: 3000, labelDir: 1, fontSize: 7.2 })}
        </g>

        <!-- Detail (1) THANH XÀ 1: Top face (60|280|810|700|810|280|60) + Side face (800|700|700|800, 3 lỗ φ22) -->
        ${drawSteelBarDetail(68, 378, 560, 16, 3000, g.bar_top_segs || [60, 280, 810, 700, 810, 280, 60], g.bar_top_holes || '16 lỗ φ18 + 2 lỗ φ18', 'THANH XÀ ① (MẶT TRÊN — L70x70x7, L = 3000)', '1', p)}
        ${drawSteelBarDetail(68, 488, 560, 16, 3000, g.bar_side_segs || [800, 700, 700, 800], g.bar_side_holes || '3 lỗ φ22', 'THANH XÀ ① (MẶT BÊN — L = 3000)', null, p)}

        <!-- Detail (2) TẤM ỐP BẮT SỨ 2 (L70x70x7, L=100 — compact true-proportion L-angle!) -->
        <g transform="translate(260, 622)">
          ${secTitle(90, 0, 'TẤM ỐP BẮT SỨ ② (L70x70x7, L=100)', p, 8.4)}
          <rect x="26" y="18" width="54" height="36" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="53" cy="36" r="4.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          ${svgLeaderCallout(84, 14, 56, 33, 'lỗ Φ22', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 36 })}
          ${svgDimH(26, 80, 66, '100', p, 9, p.dimCyan, 7.0)}
          ${drawAngleSection(118, 18, 36, 7, p)}
          ${svgDimV(106, 18, 54, '70', p, -5, p.dimCyan, 6.8)}
          ${svgDimH(118, 154, 66, '70', p, 9, p.dimCyan, 6.8)}
        </g>
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
    );
  }

  // ---- CANTILEVER VARIANTS: TBA-102 (Cột đôi), TBA-103/103A (Cột đơn), TBA-137 (Đôi dọc) ----
  // Authentic EVNCPC orientation: bar cantilevers to the LEFT with diagonal brace on LEFT + top-down plan below!
  const ax0 = 78, aw = 340, ay = 104, braceH = 92;
  const topSpans = Array.isArray(g.top_spans) && g.top_spans.length ? g.top_spans : [750, 420, 420];
  const poleCx = ax0 + aw - 76;
  const scA = aw / barLen;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Left Assembly Elevation (Cantilever LEFT matching PDF p.2, p.3, p.45!) -->
      ${drawPoleVariant(poleCx, ay - 26, ay + braceH + 28, variant, p, 24)}
      <!-- Main FCO bar (1) -->
      <rect x="${ax0}" y="${ay}" width="${aw}" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${ax0}" y1="${ay + 3.5}" x2="${ax0 + aw}" y2="${ay + 3.5}" stroke="${p.ink}" stroke-width="0.65"/>
      ${svgCalloutBalloon(ax0 + 22, ay + 32, ax0 + 38, ay + 11, '1', p, { r: 7.8 })}
      <!-- Diagonal brace (2) sloping down-right from bar to lower pole collar -->
      ${variant !== 'steel' ? `
        <line x1="${ax0 + aw * 0.38}" y1="${ay + 11}" x2="${poleCx - 12}" y2="${ay + braceH}" stroke="${p.ink}" stroke-width="4.6"/>
        <line x1="${ax0 + aw * 0.38}" y1="${ay + 11}" x2="${poleCx - 12}" y2="${ay + braceH}" stroke="${p.steelFill}" stroke-width="2.0"/>
        <rect x="${poleCx - 24}" y="${ay + braceH - 5}" width="48" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgCalloutBalloon(ax0 + aw * 0.60, ay + braceH * 0.34, ax0 + aw * 0.52, ay + braceH * 0.48, '2', p, { r: 7.8 })}
        ${svgCalloutBalloon(poleCx - 38, ay + braceH + 14, poleCx - 18, ay + braceH + 2, '4', p, { r: 7.4 })}
        ${svgDimV(poleCx + 36, ay, ay + braceH, String(g.brace_h_mm || 400), p, 9, p.dimCyan, 7.2)}
      ` : ''}
      ${svgDimChainH(ax0, topSpans, scA, ay - 36, p, { showTotal: false, extFromY: ay, labelDir: -1, fontSize: 7.0 })}

      <!-- 2. Top-Down Plan View directly below elevation (showing 2 twin L70x70x7 bars + hollow BTLT pole(s) + 3 horizontal FCO plates (3)) -->
      <g transform="translate(0, 148)">
        ${(variant === 'dual' || variant === 'dual_long') ? `
          ${drawPlanPoleBtlt(poleCx, ay + 6, 14, p)}
          ${drawPlanPoleBtlt(poleCx, ay + 38, 14, p)}
        ` : `
          ${drawPlanPoleBtlt(poleCx, ay + 22, 15, p)}
        `}
        <!-- Twin bars clamping poles -->
        <rect x="${ax0}" y="${ay - 12}" width="${aw}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <rect x="${ax0}" y="${ay + 49}" width="${aw}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <!-- 3 transverse FCO plates (3) spanning twin bars -->
        ${[ax0 + 24, ax0 + 132, ax0 + 206].map((fx, i) => `
          <rect x="${fx - 6}" y="${ay - 20}" width="12" height="84" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <circle cx="${fx}" cy="${ay - 15}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
          <circle cx="${fx}" cy="${ay + 58}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
          ${i === 0 ? svgCalloutBalloon(fx - 22, ay + 22, fx - 5, ay + 22, '3', p, { r: 7.8 }) : ''}
        `).join('')}
      </g>

      <!-- 3. CHI TIẾT 2 (Bent Diagonal Brace L50x50x5: outer 637 / inner 602 + foot 302/532) -->
      ${g.brace_diag_mm ? drawBentStrutDetail(448, 56, 120, 126, 'CHI TIẾT 2', '2', null, null, `${g.brace_diag_mm} (${g.brace_inner_mm || ''})`, g.brace_base_mm || 302, p) : ''}

      <!-- 4. CHI TIẾT 3 (15°-bent FCO Plate -8x80: 2 views with 2Φ22 bắt sứ chuỗi & Φ16-30 leaders!) -->
      <g transform="translate(442, 224)">
        ${secTitle(126, 0, `CHI TIẾT 3 (-8x80, L=${esc(g.fco_plate_mm || 726)})`, p, 8.3)}
        ${svgCalloutBalloon(6, 28, 26, 28, '3', p, { r: 7.8 })}
        <!-- Plan face -->
        <rect x="26" y="20" width="196" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="38" cy="28" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${drawSlottedHole(56, 28, 7, 3.4, p)}
        ${drawSlottedHole(192, 28, 7, 3.4, p)}
        <circle cx="210" cy="28" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(50, 12, 38, 26, '2Φ22 bắt sứ chuỗi', p, { dir: 1, fontSize: 7.0, bold: true, shelfW: 78 })}
        ${svgLeaderCallout(182, 12, 192, 26, 'Φ16-30', p, { dir: 1, fontSize: 7.0, bold: true, shelfW: 36 })}
        <!-- Bent side elevation showing 15° angled ends! -->
        <polyline points="26,56 44,48 204,48 222,56" fill="none" stroke="${p.ink}" stroke-width="2.6"/>
        <text x="228" y="57" fill="${p.dimCyan}" font-size="6.8" font-weight="700">15°</text>
        ${svgDimChainH(26, g.fco_plate_segs || [40, 70, 506, 70, 40], 196 / (g.fco_plate_mm || 726), 72, p, { totalMm: g.fco_plate_mm || 726, labelDir: 1, fontSize: 6.4 })}
      </g>

      <!-- 5. CHI TIẾT 4 (Separate Thanh bắt chống xà L50x50x5 L=302/532 with 2Φ18-30!) -->
      ${g.brace_base_mm ? `
      <g transform="translate(466, 356)">
        ${secTitle(92, 0, `CHI TIẾT 4 (L=${g.brace_base_mm})`, p, 8.0)}
        ${drawSteelBarDetail(18, 12, 148, 14, g.brace_base_mm, g.brace_base_segs || [30, g.brace_base_mm - 60, 30], '2Φ18-30', '', '4', p, { slotted: true })}
      </g>` : ''}

      <!-- 6. CHI TIẾT 1 (Thanh xà L70x70x7 — Top face & Side face with exact segments!) -->
      <line x1="36" y1="454" x2="696" y2="454" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
      ${drawSteelBarDetail(68, 474, 590, 16, barLen, g.bar_top_segs || [barLen], g.bar_top_holes || '5φ18', `CHI TIẾT 1 (MẶT TRÊN — ${g.profile || 'L70x70x7'}, L=${barLen})`, '1', p)}
      ${g.bar_side_segs ? drawSteelBarDetail(68, 592, 590, 16, barLen, g.bar_side_segs, g.bar_side_holes || 'φ16 + 2φ18-30', `CHI TIẾT 1 (MẶT BÊN — L=${barLen})`, null, p) : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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
        <rect x="${ax0}" y="${ay}" width="${aw}" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        ${[ax0 + aw * (800 / 3000), ax0 + aw * (1500 / 3000), ax0 + aw * (2200 / 3000)].map((px) => drawRealisticPinInsulator(px, ay, 0.72, p)).join('')}
        ${svgCalloutBalloon(ax0 + aw * 0.36, ay - 28, ax0 + aw * 0.34, ay + 2, '1', p, { r: 7.8 })}
        ${svgDimH(pL, pR, ay + 62, '2600', p, 10, p.dimCyan, 7.6)}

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

        <!-- Detail (3): CÔ LI Ê (Curved U-strap R=120, W=200, H=50 + Side view 540 hàn điện + Bolt 4) -->
        <g transform="translate(68, 344)">
          ${secTitle(165, 0, 'CÔ LI Ê ③ (-6x60, L=400, R=120) & BU LÔNG ④', p, 8.4)}
          ${svgCalloutBalloon(12, 52, 46, 52, '3', p, { r: 7.8 })}
          <!-- Curved U-arc R=120 -->
          <path d="M 46,84 L 46,48 A 34,34 0 0,1 114,48 L 114,84" fill="none" stroke="${p.ink}" stroke-width="4.2"/>
          <path d="M 46,84 L 46,48 A 34,34 0 0,1 114,48 L 114,84" fill="none" stroke="${p.steelFill}" stroke-width="1.8"/>
          <text x="80" y="54" fill="${p.dimCyan}" font-size="7.2" font-weight="700" text-anchor="middle">R=120</text>
          ${svgWeldSymbol(80, 18, 'Hàn điện h=6', p, 1)}
          ${svgDimV(132, 16, 84, '200', p, 9, p.dimCyan, 7.0)}
          <!-- Side view of Cô li ê + threaded M16 ends (540) -->
          <line x1="184" y1="54" x2="328" y2="54" stroke="${p.ink}" stroke-width="2.0"/>
          <rect x="218" y="46" width="76" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          ${svgCalloutBalloon(196, 30, 202, 53, '4', p, { r: 7.8 })}
          ${svgDimH(184, 328, 78, '540', p, 9, p.dimCyan, 7.2)}
        </g>

        <!-- Detail (2): TẤM ỐP BẮT SỨ (L70x70x7, L=100 + 70x70 angle section) -->
        <g transform="translate(462, 344)">
          ${secTitle(96, 0, 'TẤM ỐP BẮT SỨ ② (100)', p, 8.4)}
          <rect x="24" y="24" width="52" height="34" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
          <circle cx="50" cy="41" r="4.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          ${svgLeaderCallout(76, 16, 53, 38, 'lỗ Φ22', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 36 })}
          ${svgDimH(24, 76, 70, '100', p, 9, p.dimCyan, 6.8)}
          ${drawAngleSection(112, 24, 34, 7, p)}
          ${svgDimV(100, 24, 58, '70', p, -5, p.dimCyan, 6.6)}
          ${svgDimH(112, 146, 70, '70', p, 9, p.dimCyan, 6.6)}
        </g>

        <!-- Detail (1): THANH XÀ ① (L70x70x7, L=3000 — FULL hole chain 30|280|460|700|700|460|280|30!) -->
        ${drawSteelBarDetail(
          68, 514, 580, 18, 3000,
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
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
    );
  }

  // ---- CANTILEVER MBA ARMS: TBA-108/108A (Đôi), TBA-109/110A (Đơn), TBA-130 (Cột sắt), TBA-134 (Đôi dọc) ----
  const isDual108 = variant === 'dual' || variant === 'dual_16m';
  const isSteel130 = variant === 'steel';
  // True BOM item numbers per sheet!
  const numStrut = (isDual108 || isSteel130) ? '3' : '2';
  const numSeat = (isDual108 || isSteel130) ? '2' : '6';
  const numClampArm = isDual108 ? '4' : (isSteel130 ? '4' : '3');
  const numClampMba = isDual108 ? '5' : (isSteel130 ? '5' : '4');
  const numStep = isDual108 ? '6' : (isSteel130 ? '6' : '5');

  const ax0 = 92, aw = 226, ay = 136, braceH = 148;
  const poleCx = ax0 + 44;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. Left Assembly Elevation (Realistic Pole/Steel Tower + U160 Beam + Realistic MBA + True Diagonal Strut — NO fake TC-MBA!) -->
      ${drawPoleVariant(poleCx, ay - 56, ay + braceH + 54, variant, p, 24)}
      <!-- Twin U160 Beam (1) -->
      <rect x="${ax0}" y="${ay}" width="${aw}" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${ax0}" y1="${ay + 4}" x2="${ax0 + aw}" y2="${ay + 4}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
      <line x1="${ax0}" y1="${ay + 14}" x2="${ax0 + aw}" y2="${ay + 14}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
      <!-- MBA seat channels & clamps -->
      <rect x="${ax0 + aw * 0.44}" y="${ay - 7}" width="10" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
      <rect x="${ax0 + aw * 0.86}" y="${ay - 7}" width="10" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
      <!-- Complete numbered callout balloons matching BOM items (1..10!) -->
      ${svgCalloutBalloon(ax0 + aw + 22, ay + 9, ax0 + aw - 2, ay + 9, '1', p, { r: 7.8 })}
      ${svgCalloutBalloon(ax0 + aw * 0.52, ay + 36, ax0 + aw * 0.49, ay - 2, numSeat, p, { r: 7.5 })}
      ${svgCalloutBalloon(ax0 + aw + 22, ay - 14, ax0 + aw * 0.90, ay - 4, numClampMba, p, { r: 7.5 })}
      ${svgCalloutBalloon(poleCx + 36, ay - 22, poleCx + 16, ay + 2, numStep, p, { r: 7.5 })}
      <!-- Realistic MBA tank resting on U160 beam -->
      ${drawRealisticMbaFront(ax0 + aw * 0.68, ay, 86, 62, p, { hideLvBushings: true })}
      <text x="${ax0 + aw * 0.68}" y="${ay - 89}" fill="${p.ink}" font-size="8.2" font-weight="800" text-anchor="middle">MBA</text>
      <!-- True Diagonal Strut from lower pole clamp up to beam -->
      <line x1="${poleCx + 14}" y1="${ay + braceH}" x2="${ax0 + aw - 22}" y2="${ay + 18}" stroke="${p.ink}" stroke-width="5.2"/>
      <line x1="${poleCx + 14}" y1="${ay + braceH}" x2="${ax0 + aw - 22}" y2="${ay + 18}" stroke="${p.steelFill}" stroke-width="2.4"/>
      <rect x="${poleCx - 22}" y="${ay + braceH - 6}" width="44" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${svgCalloutBalloon(poleCx + 96, ay + braceH * 0.66, poleCx + 68, ay + braceH * 0.60, numStrut, p, { r: 7.8 })}
      ${svgCalloutBalloon(poleCx - 36, ay + braceH + 8, poleCx - 20, ay + braceH, numClampArm, p, { r: 7.5 })}
      ${isDual108 ? svgCalloutBalloon(poleCx + 34, ay + 48, poleCx + 16, ay + 20, '7', p, { r: 7.2 }) : ''}
      ${isDual108 ? svgCalloutBalloon(poleCx + 42, ay + braceH + 22, poleCx + 16, ay + braceH + 4, '9', p, { r: 7.2 }) : ''}
      ${svgDimV(ax0 - 20, ay, ay + braceH, String(g.brace_h_mm || 1225), p, -7, p.dimCyan, 7.4)}

      <!-- Plan footprint below assembly (Chân đế MBA / 950 steel tower) -->
      ${(isDual108 || isSteel130) ? `
        <g transform="translate(${ax0}, ${ay + braceH + 62})">
          <rect x="0" y="0" width="${aw}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="0" y="34" width="${aw}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
          ${isSteel130
            ? `<rect x="24" y="6" width="44" height="32" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.15"/>
               <line x1="24" y1="6" x2="68" y2="38" stroke="${p.inkMuted}" stroke-width="0.65" stroke-dasharray="3,2"/>
               <line x1="68" y1="6" x2="24" y2="38" stroke="${p.inkMuted}" stroke-width="0.65" stroke-dasharray="3,2"/>
               ${svgCalloutBalloon(112, 22, 92, 10, '1', p, { r: 7.2 })}
               ${svgDimH(24, 68, 54, '950', p, 9, p.dimCyan, 7.0)}`
            : `${drawPlanPoleBtlt(32, 22, 13, p)}
               ${drawPlanPoleBtlt(58, 22, 13, p)}
               ${svgCalloutBalloon(94, 22, 74, 22, '10', p, { r: 7.2 })}
               <text x="${aw * 0.72}" y="25" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Chân đế MBA</text>`}
        </g>
      ` : ''}

      <!-- 2. TRUE BENT DIAGONAL STRUT DETAIL (Chi tiết 2 or 3!) -->
      ${drawBentStrutDetail(
        372, 54, 146, 152,
        `CHI TIẾT ${numStrut}: THANH CHỐNG (L=${g.brace_len_mm || 1986})`,
        numStrut,
        g.brace_h_mm || 1225,
        g.brace_span_mm || null,
        g.brace_diag_mm || 1786,
        g.brace_base_mm || 391,
        p
      )}

      <!-- 3. ALL NUMBERED PIECE DETAILS MATCHING BOM (Chi tiết 2/3/4/5/6/7!) -->
      <!-- Seat beam (Chi tiết 2 on 108/130, Chi tiết 6 on 109/134) -->
      ${drawSteelBarDetail(
        546, 62, 156, 15, g.mba_seat_mm || 850,
        g.mba_seat_segs || [100, 151, 348, 151, 100],
        `U100 (L=${g.mba_seat_mm || 850})`,
        `CHI TIẾT ${numSeat}: THANH ĐỠ MBA`,
        numSeat, p, { isChannel: true }
      )}
      <!-- Clamp Arm (Chi tiết 3 on 109/134, Chi tiết 4 on 108/130) -->
      ${drawSteelBarDetail(
        546, 162, 156, 14, g.clamp_arm_mm || 460,
        [45, Math.max(80, (g.clamp_arm_mm || 460) - 90), 45],
        `L70 (L=${g.clamp_arm_mm || 460})`,
        `CHI TIẾT ${numClampArm}: CÙM XÀ ĐỠ`,
        numClampArm, p
      )}
      <!-- Clamp MBA (Chi tiết 4 on 109/134, Chi tiết 5 on 108/130) -->
      ${drawSteelBarDetail(
        546, 260, 156, 14, g.clamp_mba_mm || 600,
        [60, Math.max(100, (g.clamp_mba_mm || 600) - 120), 60],
        `L70 (L=${g.clamp_mba_mm || 600})`,
        `CHI TIẾT ${numClampMba}: CÙM MBA`,
        numClampMba, p, { slotted: true }
      )}
      <!-- Step / Operation bracket (Chi tiết 5 on 109/134, Chi tiết 6 on 108/130) -->
      ${drawSteelBarDetail(
        372, 260, 146, 14, g.step_mm || 492,
        [45, Math.max(80, (g.step_mm || 492) - 90), 45],
        `L=${g.step_mm || 492}`,
        `CHI TIẾT ${numStep}: GIÁ THAO TÁC`,
        numStep, p
      )}
      <!-- Item 7 (Stiffener U100 L=500 on TBA-108, or Welded anti-rotation plate L50x5 L=150 on TBA-109/134) -->
      ${isDual108 ? drawSteelBarDetail(
        372, 356, 146, 14, g.stiffener_mm || 500,
        [100, 300, 100], `U100 (L=${g.stiffener_mm || 500})`, 'CHI TIẾT 7: TĂNG CƯỜNG', '7', p, { isChannel: true }
      ) : (!isSteel130 ? `
        <g transform="translate(384, 368)">
          <rect x="0" y="14" width="68" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
          ${svgCalloutCircle(82, 21, '7', p, 7.0)}
          <text x="96" y="24" fill="${p.ink}" font-size="7.2" font-weight="700">Ốp chống xoay L50x5 (L=150, hàn vào ①)</text>
        </g>` : '')}

      <!-- 4. CHI TIẾT 1: DẦM CHÍNH U160 (Top flange & Bottom flange/web) -->
      <line x1="36" y1="454" x2="696" y2="454" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
      ${drawSteelBarDetail(68, 474, 590, 18, barLen, g.bar1_top_segs || [barLen], g.bar1_top_holes || '', `CHI TIẾT 1 (CÁNH TRÊN — ${g.profile || 'U160'}, L=${barLen})`, '1', p, { isChannel: true })}
      ${g.bar1_bot_segs ? drawSteelBarDetail(68, 592, 590, 18, barLen, g.bar1_bot_segs, g.bar1_bot_holes || '', `CHI TIẾT 1 (CÁNH DƯỚI / BỤNG — L=${barLen})`, null, p, { isChannel: true }) : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, { minRowH: 14.2, bomFs: 7.5 })
  );
}

// =========================================================================
// 5. CLAMP MBA — TBA-111, 112, 112A, 113, 138 (FULL ASSEMBLY + R=138 FAN STIFFENER + SLOTTED Φ18-52 + U-HOOK ④ + TURNBUCKLE ⑤!)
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
      <g transform="translate(54, 72)">
        ${secTitle(96, 0, 'HÌNH LẮP RÁP', p, 8.6)}
        <!-- Elevation: pole + collar (1) + stiffener (2) + U-hook (4) + angled turnbuckle (5) + tension bar (3) -->
        ${drawPoleVariant(76, 18, 176, 'single', p)}
        <rect x="52" y="78" width="48" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.25"/>
        <line x1="100" y1="85" x2="178" y2="132" stroke="${p.ink}" stroke-width="2.4"/>
        <rect x="128" y="96" width="24" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05" transform="rotate(31 140 101)"/>
        ${svgCalloutBalloon(112, 48, 86, 78, '1', p, { r: 7.4 })}
        ${svgCalloutBalloon(132, 64, 98, 84, '2', p, { r: 7.4 })}
        ${svgCalloutBalloon(152, 78, 114, 92, '4', p, { r: 7.4 })}
        ${svgCalloutBalloon(174, 94, 144, 106, '5', p, { r: 7.4 })}
        ${svgCalloutBalloon(188, 146, 174, 132, '3', p, { r: 7.4 })}

        <!-- Top-Down Plan below elevation (1 or 2 hollow BTLT poles + symmetric turnbuckles) -->
        <g transform="translate(0, 224)">
          ${isDual ? `
            ${drawPlanPoleBtlt(76, 36, 26, p)}
            ${drawPlanPoleBtlt(76, 100, 26, p)}
            <path d="M 46,36 A 30,30 0 0,1 106,36" fill="none" stroke="${p.ink}" stroke-width="2.6"/>
            <path d="M 46,100 A 30,30 0 0,0 106,100" fill="none" stroke="${p.ink}" stroke-width="2.6"/>
            <line x1="56" y1="126" x2="46" y2="210" stroke="${p.ink}" stroke-width="2.0"/>
            <line x1="96" y1="126" x2="106" y2="210" stroke="${p.ink}" stroke-width="2.0"/>
          ` : `
            ${drawPlanPoleBtlt(76, 68, 28, p)}
            <circle cx="76" cy="68" r="32" fill="none" stroke="${p.ink}" stroke-width="2.4"/>
            <line x1="52" y1="96" x2="46" y2="188" stroke="${p.ink}" stroke-width="2.0"/>
            <line x1="100" y1="96" x2="106" y2="188" stroke="${p.ink}" stroke-width="2.0"/>
          `}
          ${svgCalloutBalloon(128, 168, 103, 168, '6', p, { r: 7.4 })}
          ${svgCalloutBalloon(128, 200, 105, 196, '3', p, { r: 7.4 })}
        </g>
      </g>

      <!-- 2. CHI TIẾT ①: CÔLIE ÔM CỘT (Curved Arc R + Plan Hàn điện + Developed Flat 430/460 with 2Φ20 leaders) -->
      <g transform="translate(274, 68)">
        ${secTitle(96, 0, `CHI TIẾT ①: CÔLIE (-8x80, R=${rColie})`, p, 8.4)}
        ${svgCalloutBalloon(6, 50, 32, 62, '1', p, { r: 7.8 })}
        <path d="M 28,64 L 50,64 A 46,46 0 0,1 142,64 L 164,64" fill="none" stroke="${p.ink}" stroke-width="4.5"/>
        <path d="M 28,64 L 50,64 A 46,46 0 0,1 142,64 L 164,64" fill="none" stroke="${p.steelFill}" stroke-width="2.0"/>
        <line x1="96" y1="64" x2="128" y2="32" stroke="${p.dimCyan}" stroke-width="0.95" marker-end="url(#arrowEnd)"/>
        <text x="114" y="54" fill="${p.dimCyan}" font-size="7.4" font-weight="700">R=${rColie}</text>
        <!-- Plan with Hàn điện weld symbol -->
        <rect x="28" y="96" width="136" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="38" cy="104" r="2.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="154" cy="104" r="2.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgWeldSymbol(68, 96, 'Hàn điện h=6', p, 1)}
        <!-- Khai triển with dual-hole leader -->
        <rect x="28" y="146" width="136" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="38" cy="154" r="2.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="154" cy="154" r="2.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(58, 134, 38, 152, 'Khai triển: 2 Ø20', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 78 })}
        ${svgDimH(28, 164, 176, String(devMm), p, 9, p.dimCyan, 7.2)}
      </g>

      <!-- 3. CHI TIẾT ②: TẤM TĂNG CƯỜNG (TRUE CURVED FAN SHAPE R=138, 100x80) -->
      <g transform="translate(494, 72)">
        ${secTitle(88, 0, 'CHI TIẾT ②: TẤM TĂNG CƯỜNG', p, 8.2)}
        ${svgCalloutBalloon(12, 62, 54, 52, '2', p, { r: 7.8 })}
        <!-- True curved fan gusset plate (straight back 100, straight bottom 80, concave arc R=138) -->
        <path d="M 46,32 L 126,32 L 126,96 Q 80,92 46,32 Z" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <text x="88" y="78" fill="${p.dimCyan}" font-size="7.4" font-weight="700" text-anchor="middle">R=${g.stiffener_r_mm || 138}</text>
        ${svgDimH(46, 126, 22, String(g.stiffener_mm || 100), p, -3, p.dimCyan, 7.0)}
        ${svgDimV(138, 32, 96, '80', p, 8, p.dimCyan, 7.0)}
      </g>

      <!-- 4. CHI TIẾT ③: TẤM ỐP THANH GIỮ MÁY (-6x40, L=500, SLOTTED HOLE Lỗ Φ18-52 with leader!) -->
      <g transform="translate(274, 286)">
        ${secTitle(196, 0, `CHI TIẾT ③: TẤM ỐP THANH GIỮ MÁY (-6x40, L=${barMm})`, p, 8.2)}
        ${svgCalloutBalloon(8, 31, 34, 31, '3', p, { r: 7.8 })}
        <rect x="34" y="20" width="320" height="22" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <!-- Center slotted oval hole Lỗ Φ18-52 + end mounting holes -->
        <circle cx="54" cy="31" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${drawSlottedHole(134, 31, 24, 6.2, p)}
        <circle cx="334" cy="31" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(166, 13, 138, 28, g.bar_holes || 'Lỗ Φ18-52', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 54 })}
        ${svgDimH(34, 134, 54, '124', p, 9, p.dimCyan, 7.0)}
        ${svgDimH(34, 354, 70, String(barMm), p, 9, p.dimCyan, 7.4)}
        ${svgDimV(366, 20, 42, '40', p, 8, p.dimCyan, 7.0)}
      </g>

      <!-- 5. CHI TIẾT ④: MÓC TREO U (MT6, L=60) -->
      <g transform="translate(284, 412)">
        ${secTitle(76, 0, 'CHI TIẾT ④: MÓC TREO U (MT6)', p, 8.2)}
        ${svgCalloutBalloon(8, 46, 46, 46, '4', p, { r: 7.8 })}
        <path d="M 48,68 L 48,38 A 22,22 0 0,1 92,38 L 92,68" fill="none" stroke="${p.ink}" stroke-width="3.6"/>
        <path d="M 48,68 L 48,38 A 22,22 0 0,1 92,38 L 92,68" fill="none" stroke="${p.steelFill}" stroke-width="1.6"/>
        ${svgDimH(48, 92, 82, '60', p, 9, p.dimCyan, 7.2)}
      </g>

      <!-- 6. CHI TIẾT ⑤: TĂNG ĐƠ (φ18, thân 220, L=640 — CORRECT NUMBER 5!) -->
      <g transform="translate(284, 536)">
        ${secTitle(180, 0, `CHI TIẾT ⑤: TĂNG ĐƠ (${esc(g.turnbuckle_spec || 'φ18')}, L=${tbLen})`, p, 8.4)}
        ${svgCalloutBalloon(8, 44, 38, 44, '5', p, { r: 7.8 })}
        <circle cx="48" cy="44" r="10" fill="none" stroke="${p.ink}" stroke-width="2.2"/>
        <line x1="58" y1="44" x2="146" y2="44" stroke="${p.ink}" stroke-width="3.0"/>
        <rect x="146" y="34" width="112" height="20" rx="4" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <rect x="160" y="39" width="84" height="10" rx="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <line x1="258" y1="44" x2="346" y2="44" stroke="${p.ink}" stroke-width="3.0"/>
        <circle cx="356" cy="44" r="10" fill="none" stroke="${p.ink}" stroke-width="2.2"/>
        ${svgDimH(146, 258, 22, String(g.turnbuckle_body_mm || 220), p, -3, p.dimCyan, 7.0)}
        ${svgDimH(38, 366, 76, String(tbLen), p, 9, p.dimCyan, 7.4)}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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
      svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
    );
  }

  // For TBA-114 (6 holes Φ20 = two 3-hole clusters at ends: 40|30|30 + 640 + 30|30|40)
  const holeFracs114 = sheet.id === 'TBA-114'
    ? [40 / 840, 70 / 840, 100 / 840, 740 / 840, 770 / 840, 800 / 840]
    : null;

  const poleCx = isHinh2 ? 342 : 210;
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

      <line x1="36" y1="382" x2="696" y2="382" stroke="${p.frame}" stroke-width="0.6" stroke-dasharray="4,3"/>
      <!-- Detail (1): THANH XÀ 1 (Exact hole pattern — 6 holes on TBA-114!) -->
      ${drawSteelBarDetail(
        68, 412, 560, 18, bar1Len,
        g.bar1_segs || [bar1Len],
        g.bar1_holes || '',
        `THANH XÀ 1 (${g.profile || 'L70x70x7'}, L = ${bar1Len} mm)`,
        '1', p, holeFracs114 ? { customHoleFracs: holeFracs114 } : {}
      )}
      <!-- Detail (2): ONLY rendered when sheet actually has a second steel bar in BOM! -->
      ${hasBar2 ? drawSteelBarDetail(
        68, 548, Math.max(280, Math.min(560, Math.round(560 * (bar2Len / Math.max(bar1Len, bar2Len))))), 16, bar2Len,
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
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 7. TBA-117: THANH ĐỠ CHỐNG SÉT VAN TBA (TĐ-CSV — PDF p.23: Zoomed Upper MBA Lid + Bushings + Upper Fins + Clear TĐ-CSV & 3 Ribbed CSV!)
// =========================================================================
function renderArmCsvSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const barLen = Number(g.bar_len_mm || 350);
  const segs = g.segs || [25, 300, 25];

  // Zoomed upper MBA section (lid + upper corrugated radiator fins + CAD cut-off break line + clear ribbed HV/LV bushings + TĐ-CSV + 3 ribbed CSVs + earth lead)
  const drawTallBushing = (cx, yBase, h, shedCount, stemW, shedW) => {
    let sheds = '';
    for (let i = 1; i <= shedCount; i++) {
      const sy = yBase - (h * i) / (shedCount + 0.7);
      const half = shedW * (1 - (i / (shedCount + 3)) * 0.18);
      sheds += `
        <path d="M ${(cx - half).toFixed(1)},${(sy + 2.5).toFixed(1)} Q ${cx},${(sy - 3.2).toFixed(1)} ${(cx + half).toFixed(1)},${(sy + 2.5).toFixed(1)} Z" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      `;
    }
    return `
      <!-- Mounting flange collar on MBA lid -->
      <rect x="${(cx - stemW * 1.45).toFixed(1)}" y="${(yBase - 6).toFixed(1)}" width="${(stemW * 2.9).toFixed(1)}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <!-- Porcelain core body -->
      <rect x="${(cx - stemW / 2).toFixed(1)}" y="${(yBase - h).toFixed(1)}" width="${stemW}" height="${(h - 6).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      ${sheds}
      <!-- Top brass terminal stem & clamp nut -->
      <rect x="${(cx - 2.6).toFixed(1)}" y="${(yBase - h - 10).toFixed(1)}" width="5.2" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${(cx - 5.5).toFixed(1)}" y="${(yBase - h - 7).toFixed(1)}" width="11" height="3.5" fill="${p.ink}"/>
    `;
  };

  // Large ribbed surge arrester (CSV) mounted vertically on Thanh đỡ CSV
  const drawDetailCsv = (cx, yMount) => {
    const h = 66;
    let ribs = '';
    for (let i = 1; i <= 6; i++) {
      const ry = yMount - 8 - (h - 14) * (i / 6.6);
      ribs += `<ellipse cx="${cx}" cy="${ry.toFixed(1)}" rx="9.5" ry="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>`;
    }
    return `
      <!-- Mounting bracket bolt onto Thanh đỡ CSV -->
      <rect x="${cx - 4.5}" y="${yMount - 4}" width="9" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
      <rect x="${cx - 3.5}" y="${yMount + 6}" width="7" height="4" fill="${p.ink}"/>
      <!-- Ribbed cylindrical body -->
      <rect x="${cx - 5.2}" y="${yMount - h}" width="10.4" height="${h - 4}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      ${ribs}
      <!-- Top HV terminal cap & connector stud -->
      <rect x="${cx - 6.5}" y="${yMount - h - 4}" width="13" height="5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${cx}" y1="${yMount - h - 4}" x2="${cx}" y2="${yMount - h - 13}" stroke="${p.ink}" stroke-width="1.6"/>
      <circle cx="${cx}" cy="${yMount - h - 13}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <!-- Bottom earth terminal lug -->
      <circle cx="${cx}" cy="${yMount + 14}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    `;
  };

  // Upper corrugated cooling fins (vertical ribbed wall panels below MBA lid)
  const finXs = [108, 122, 136, 150, 164, 178, 192, 206, 220, 234, 248, 262, 276];
  const finsSvg = finXs.map((fx) => `
    <rect x="${fx}" y="230" width="7" height="122" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
    <line x1="${fx + 3.5}" y1="230" x2="${fx + 3.5}" y2="352" stroke="${p.inkMuted}" stroke-width="0.5"/>
  `).join('');

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- Zoomed Upper MBA Section (Nắp máy biến áp + Sứ xuyên + Cánh tản nhiệt phía trên + Thanh đỡ CSV + 3 CSV rõ nét) -->
      <g transform="translate(0, 0)">
        <!-- Upper oil tank wall & vertical corrugated cooling fins -->
        <rect x="102" y="228" width="186" height="124" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        ${finsSvg}
        <!-- Left & right side radiator fin bank projections (upper cropped section) -->
        <rect x="86" y="242" width="16" height="106" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${[0, 1, 2, 3, 4, 5, 6].map((k) => `<line x1="86" y1="${252 + k * 14}" x2="102" y2="${252 + k * 14}" stroke="${p.ink}" stroke-width="0.75"/>`).join('')}
        <!-- CAD horizontal break line cutting off lower MBA tank (matches PDF p.23!) -->
        <path d="M 74,352 L 166,352 L 172,344 L 180,360 L 186,352 L 302,352" fill="none" stroke="${p.ink}" stroke-width="1.2"/>

        <!-- Heavy Bolted MBA Lid Rim ("Nắp máy biến áp") -->
        <rect x="92" y="216" width="206" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="92" y1="222" x2="298" y2="222" stroke="${p.ink}" stroke-width="0.75"/>
        ${[100, 134, 174, 214, 254, 290].map((bx) => `<rect x="${bx - 2}" y="212" width="4" height="4" fill="${p.ink}"/>`).join('')}
        <!-- Lifting lug on lid -->
        <path d="M 106,216 L 106,204 A 5,5 0 0,1 116,204 L 116,216" fill="none" stroke="${p.ink}" stroke-width="1.2"/>

        <!-- LV Bushing (left) & Tall Ribbed HV Bushing (right-center) on MBA Lid -->
        ${drawTallBushing(154, 216, 44, 3, 7, 10.5)}
        ${drawTallBushing(236, 216, 86, 5, 9, 14.5)}
        <text x="154" y="152" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Sứ hạ áp</text>
        <text x="236" y="104" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Sứ cao áp</text>

        <!-- Leader: Nắp máy biến áp -->
        ${svgLeaderCallout(102, 191, 116, 216, 'Nắp máy biến áp', p, { dir: -1, fontSize: 8.3, bold: true, shelfW: 78 })}

        <!-- Thanh đỡ CSV (L50x50x5, L=350) bolted cleanly to right side of MBA lid -->
        <rect x="276" y="216" width="128" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="276" y1="220" x2="404" y2="220" stroke="${p.ink}" stroke-width="0.65"/>
        <!-- Bolting flange onto lid -->
        <rect x="282" y="212" width="12" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
        ${svgCalloutBalloon(406, 246, 394, 226, '1', p, { r: 7.8 })}

        <!-- 3 Prominent Ribbed Surge Arresters (CSV — LA-18kV) mounted along Thanh đỡ CSV -->
        ${drawDetailCsv(318, 216)}
        ${drawDetailCsv(350, 216)}
        ${drawDetailCsv(382, 216)}

        <!-- HV lead jumper from HV Bushing top to CSV top terminals -->
        <path d="M 236,120 Q 278,108 318,137" fill="none" stroke="${p.ink}" stroke-width="1.35"/>
        <line x1="318" y1="137" x2="382" y2="137" stroke="${p.ink}" stroke-width="1.0" stroke-dasharray="3,2"/>

        <!-- Grounding wire linking bottom earth terminals of 3 CSVs & dropping cleanly -->
        <polyline points="318,230 382,230" fill="none" stroke="${p.gndGreen}" stroke-width="1.6"/>
        <path d="M 350,230 L 350,268 L 318,286 L 318,334" fill="none" stroke="${p.gndGreen}" stroke-width="1.6"/>
        <line x1="310" y1="334" x2="326" y2="334" stroke="${p.gndGreen}" stroke-width="1.5"/>
        <line x1="313" y1="338" x2="323" y2="338" stroke="${p.gndGreen}" stroke-width="1.2"/>
        <line x1="316" y1="342" x2="320" y2="342" stroke="${p.gndGreen}" stroke-width="1.0"/>

        <!-- Crisp callouts: 3x CSV, Thanh đỡ CSV, Dây nối đất -->
        <text x="350" y="116" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">3×CSV (LA-18kV)</text>
        ${svgLeaderCallout(414, 176, 396, 216, 'Thanh đỡ CSV', p, { dir: 1, fontSize: 8.3, bold: true, shelfW: 72 })}
        ${svgLeaderCallout(336, 294, 319, 304, 'Dây nối đất CSV', p, { dir: 1, fontSize: 7.8, bold: true, shelfW: 84, subText: '(M35 → tiếp địa gốc)' })}
      </g>

      <!-- Detail of Thanh đỡ CSV (L50x50x5, L=350, 25|300|25, 2 lỗ Φ20 — exact existing region!) -->
      <g transform="translate(436, 208)">
        ${drawSteelBarDetail(20, 14, 240, 22, barLen, segs, g.holes || '2 lỗ Φ20', `THANH ĐỠ CSV ① (${g.profile || 'L50x50x5'}, L=${barLen})`, '1', p)}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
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
      <!-- 1. Left Column: Elevation of Thanh chống xà MBA erected on 600x500 Concrete Block + Aligned 600x600 Plan below -->
      <g transform="translate(154, 86)">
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

      <!-- 2. Middle Column: Bố trí bulong vào móng (Ground line + 50|250|100 bolt embed + aligned plan) -->
      <g transform="translate(492, 104)">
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
      <g transform="translate(768, 286)" font-size="9.4">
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
