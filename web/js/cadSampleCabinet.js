/**
 * SubstationCAD 3D — Exact EVNCPC / PC Quảng Ngãi 2026 Cabinet Sample Sheets (TBA-139 .. TBA-139D, PDF p.47-51)
 * 100% pure monochrome black-on-white technical A3 drawings aligned to the 51-page reference PDF:
 * - ZERO invented interior text labels on TBA-139
 * - ZERO non-sample louvers, warning triangles, meter windows, or cable stubs on TBA-139C
 * - ZERO gray note boxes or red accents
 * - Exact single continuous 43-row BOM table A+B on TBA-139D
 */

import {
  SHEET_W,
  SHEET_H,
  LW,
  esc,
  fmtVn,
  svgSheetFrame,
  cadSampleTitleBlock,
  svgSampleNotes,
  svgLeaderCallout,
  svgDimH,
  svgDimV,
  svgDimChainH,
  wrapSheetSvg,
} from './cadCore.js';

function drawBottomGlandPlan(x, y, sc, p, opts = {}) {
  const wBody = 1200 * sc;
  const dBody = 400 * sc;
  const wLeft = 400 * sc;
  const partW = 40 * sc;
  const holeR35 = Math.max(3.6, 17.5 * sc);
  const holeR60 = Math.max(5.5, 30 * sc);
  const xs35 = [92, 197, 302].map((m) => x + m * sc);
  const ys35 = [110, 190].map((m) => y + m * sc);
  const xs60 = [400 + 180, 400 + 330, 400 + 480, 400 + 630].map((m) => x + m * sc);
  const y60 = y + 190 * sc;
  const innerY = y + dBody - 68 * sc;

  return `
  <g font-family="'Segoe UI', Arial, sans-serif">
    <!-- Rear mounting bracket lugs (200 | 200) -->
    <rect x="${(x + 200 * sc - 16).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="32" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <rect x="${(x + 1000 * sc - 16).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="32" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <!-- Outer cabinet bottom frame -->
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${wBody.toFixed(1)}" height="${dBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
    <!-- Partition wall (40mm) -->
    <rect x="${(x + wLeft - partW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${partW.toFixed(1)}" height="${dBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
    <!-- Inner door lip ("Nắp trong tủ") -->
    <line x1="${x.toFixed(1)}" y1="${innerY.toFixed(1)}" x2="${(x + wBody).toFixed(1)}" y2="${innerY.toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>
    <line x1="${x.toFixed(1)}" y1="${(y + dBody - 15 * sc).toFixed(1)}" x2="${(x + wBody).toFixed(1)}" y2="${(y + dBody - 15 * sc).toFixed(1)}" stroke="${p.ink}" stroke-width="0.8" stroke-dasharray="4,2"/>
    <text x="${(x + wLeft + 360 * sc).toFixed(1)}" y="${(innerY + 13).toFixed(1)}" fill="${p.ink}" font-size="7.8" font-weight="600" text-anchor="middle">Nắp trong tủ</text>
    <!-- 6Φ35 holes (2x3) -->
    ${ys35.map((hy) => xs35.map((hx) => `
      <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${holeR35.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${(hx - holeR35 - 3).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(hx + holeR35 + 3).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
      <line x1="${hx.toFixed(1)}" y1="${(hy - holeR35 - 3).toFixed(1)}" x2="${hx.toFixed(1)}" y2="${(hy + holeR35 + 3).toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
    `).join('')).join('')}
    <text x="${(x + 197 * sc).toFixed(1)}" y="${(y + 62 * sc).toFixed(1)}" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="middle">6Φ35</text>
    <!-- 4Φ60 holes -->
    ${xs60.map((hx) => `
      <circle cx="${hx.toFixed(1)}" cy="${y60.toFixed(1)}" r="${holeR60.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <line x1="${(hx - holeR60 - 3.5).toFixed(1)}" y1="${y60.toFixed(1)}" x2="${(hx + holeR60 + 3.5).toFixed(1)}" y2="${y60.toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
      <line x1="${hx.toFixed(1)}" y1="${(y60 - holeR60 - 3.5).toFixed(1)}" x2="${hx.toFixed(1)}" y2="${(y60 + holeR60 + 3.5).toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
    `).join('')}
    <text x="${(x + 400 * sc + 330 * sc).toFixed(1)}" y="${(y + 72 * sc).toFixed(1)}" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="middle">4Φ60</text>
    <!-- Exact dimensions from PDF p.47 / p.50 -->
    ${svgDimH(x, x + 200 * sc, y - 14, '200', p, -4, p.dimCyan, 7.2, y)}
    ${svgDimH(x + wBody - 200 * sc, x + wBody, y - 14, '200', p, -4, p.dimCyan, 7.2, y)}
    ${svgDimH(x, x + wBody, y - 32, opts.topLenLabel || '1200', p, -4, p.dimCyan, 8.0, y)}
    ${svgDimChainH(x, [92, 105, 105, 92], sc, innerY - 5, p, { showTotal: false, labelDir: -1, fontSize: 7.0 })}
    ${svgDimChainH(x + wLeft, [180, 150, 150, 150, 170], sc, innerY - 5, p, { showTotal: false, labelDir: -1, fontSize: 7.0 })}
    ${svgDimH(x, x + wLeft - 10 * sc, y + dBody + 16, '380', p, 10, p.dimCyan, 7.8, y + dBody)}
    ${svgDimH(x + wLeft + 10 * sc, x + wBody, y + dBody + 16, '780', p, 10, p.dimCyan, 7.8, y + dBody)}
    ${svgDimV(x + wBody + 16, y, y + 110 * sc, '110', p, 9, p.dimCyan, 7.0, x + wBody)}
    ${svgDimV(x + wBody + 16, y + 110 * sc, y + 190 * sc, '80', p, 9, p.dimCyan, 7.0, x + wBody)}
    ${svgDimV(x + wBody + 34, y, y + dBody, '400', p, 10, p.dimCyan, 8.0, x + wBody)}
    ${svgDimV(x - 16, y, ys35[0], '110', p, -7, p.dimCyan, 7.0, x)}
    ${svgDimV(x - 16, ys35[0], ys35[1], '80', p, -7, p.dimCyan, 7.0, x)}
    ${svgDimV(x - 34, y, y + 220 * sc, '220', p, -7, p.dimCyan, 7.2, x)}
  </g>`;
}

/**
 * Detailed Monochrome Side Sections matching PDF p.47 (TBA-139) & PDF p.50 (TBA-139C)
 */
function drawCabinetSideSections(xA, xB, yTop, sc, p, opts = {}) {
  const isShell = Boolean(opts.isShell); // TBA-139C shows rail dimensions (230/465/887 & 110/360/200/290)
  const hRoof = 102 * sc;
  const hBody = 1255 * sc;
  const dBody = 400 * sc;
  const roofOverFront = 65 * sc;
  const roofOverRear = 45 * sc;
  const yBody = yTop + hRoof;
  const yBot = yBody + hBody;

  const drawHoodProfile = (sx) => `
    <polygon points="${(sx - roofOverRear).toFixed(1)},${yBody.toFixed(1)} ${(sx - roofOverRear).toFixed(1)},${(yTop + 26 * sc).toFixed(1)} ${(sx + 160 * sc).toFixed(1)},${yTop.toFixed(1)} ${(sx + dBody + roofOverFront).toFixed(1)},${(yTop + 34 * sc).toFixed(1)} ${(sx + dBody + roofOverFront).toFixed(1)},${yBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.35"/>
  `;
  const drawRearBrackets = (sx) => `
    <rect x="${(sx - 12).toFixed(1)}" y="${(yBot - 200 * sc - 10).toFixed(1)}" width="12" height="20" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <rect x="${(sx - 12).toFixed(1)}" y="${(yBot - 960 * sc - 10).toFixed(1)}" width="12" height="20" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
  `;

  // Section 1: Left Bay (400mm)
  const secMeter = `
    <g>
      ${drawHoodProfile(xA)}
      ${drawRearBrackets(xA)}
      <rect x="${xA.toFixed(1)}" y="${yBody.toFixed(1)}" width="${dBody.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <line x1="${(xA + 20 * sc).toFixed(1)}" y1="${(yBody + 26 * sc).toFixed(1)}" x2="${(xA + 20 * sc).toFixed(1)}" y2="${(yBot - 26 * sc).toFixed(1)}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${(xA + 30 * sc).toFixed(1)}" y="${(yBody + 95 * sc).toFixed(1)}" width="${(110 * sc).toFixed(1)}" height="${(240 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <path d="M ${(xA + 55 * sc).toFixed(1)},${(yBody + 22 * sc).toFixed(1)} L ${(xA + 100 * sc).toFixed(1)},${(yBody + 580 * sc).toFixed(1)} L ${(xA + 100 * sc).toFixed(1)},${(yBot + 16).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.25"/>
      <path d="M ${(xA + 72 * sc).toFixed(1)},${(yBody + 22 * sc).toFixed(1)} L ${(xA + 118 * sc).toFixed(1)},${(yBody + 580 * sc).toFixed(1)} L ${(xA + 118 * sc).toFixed(1)},${(yBot + 16).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="${(xA + 40 * sc).toFixed(1)}" y="${(yBody + 620 * sc).toFixed(1)}" width="${(115 * sc).toFixed(1)}" height="${(76 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${(xA + 40 * sc).toFixed(1)}" y="${(yBody + 730 * sc).toFixed(1)}" width="${(115 * sc).toFixed(1)}" height="${(76 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xA + dBody - 93 * sc).toFixed(1)}" y1="${(yBody + 18 * sc).toFixed(1)}" x2="${(xA + dBody - 93 * sc).toFixed(1)}" y2="${(yBot - 18 * sc).toFixed(1)}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xA + dBody - 10 * sc).toFixed(1)}" y1="${yBody.toFixed(1)}" x2="${(xA + dBody - 10 * sc).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.5"/>
      <path d="M ${(xA + dBody).toFixed(1)},${(yBody + hBody * 0.44).toFixed(1)} l 9,0 l 0,32 l -9,0" fill="none" stroke="${p.ink}" stroke-width="1.05"/>
      <!-- Complete dimensions matching PDF p.47 / p.50 -->
      ${svgDimChainH(xA - roofOverRear, [250, 150, 110], sc, yTop - 16, p, { showTotal: false, extFromY: yTop + 14, labelDir: -1, fontSize: 7.4 })}
      ${svgDimH(xA, xA + 120 * sc, yTop + 26 * sc, '120', p, -3, p.dimCyan, 6.6)}
      ${svgDimH(xA + dBody - 93 * sc, xA + dBody - 48 * sc, yBody + hBody * 0.42, '45', p, -3, p.dimCyan, 6.6)}
      ${svgDimV(xA + dBody + roofOverFront + 12, yTop + 34 * sc, yBody, '50', p, 8, p.dimCyan, 6.8, xA + dBody + roofOverFront)}
      ${svgDimH(xA, xA + 140 * sc, yBot - 165 * sc, '140', p, -3, p.dimCyan, 6.8)}
      ${svgDimH(xA, xA + 110 * sc, yBot + 18, '110', p, 10, p.dimCyan, 7.2, yBot)}
      ${svgDimH(xA + 110 * sc, xA + 190 * sc, yBot + 18, '80', p, 10, p.dimCyan, 7.2, yBot)}
      ${svgDimH(xA + dBody - 93 * sc, xA + dBody, yBot + 18, '93', p, 10, p.dimCyan, 7.2, yBot)}
      ${svgDimV(xA + dBody + 26, yBody + 15 * sc, yBot - 15 * sc, '1240', p, 10, p.dimCyan, 7.8, xA + dBody)}
      ${isShell ? `
        ${svgDimV(xA + dBody + 46, yBot - 465 * sc, yBot, '465', p, 9, p.dimCyan, 7.0)}
        ${svgDimV(xA + dBody + 64, yBot - 887 * sc, yBot, '887', p, 9, p.dimCyan, 7.0)}
      ` : ''}
    </g>
  `;

  // Section 2: Right Bay (800mm)
  const secDist = `
    <g>
      ${drawHoodProfile(xB)}
      ${drawRearBrackets(xB)}
      <rect x="${xB.toFixed(1)}" y="${yBody.toFixed(1)}" width="${dBody.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      ${isShell ? `
        <!-- Clean empty rail structure matching PDF p.50 right section -->
        <line x1="${(xB + 85 * sc).toFixed(1)}" y1="${(yBody + 110 * sc).toFixed(1)}" x2="${(xB + 85 * sc).toFixed(1)}" y2="${(yBot - 110 * sc).toFixed(1)}" stroke="${p.ink}" stroke-width="1.05"/>
        <rect x="${(xB + 40 * sc).toFixed(1)}" y="${(yBody + 450 * sc).toFixed(1)}" width="${(160 * sc).toFixed(1)}" height="${(190 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        ${[0, 1, 2].map((k) => `<rect x="${(xB + 62 * sc).toFixed(1)}" y="${(yBody + (485 + k * 55) * sc).toFixed(1)}" width="${(12 * sc).toFixed(1)}" height="${(26 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>`).join('')}
        ${svgDimV(xB + dBody - 108 * sc, yBody + 110 * sc, yBody + 470 * sc, '360', p, -6, p.dimCyan, 6.8)}
        ${svgDimV(xB + dBody - 108 * sc, yBody + 470 * sc, yBody + 670 * sc, '200', p, -6, p.dimCyan, 6.8)}
        ${svgDimV(xB + dBody - 108 * sc, yBody + 670 * sc, yBody + 960 * sc, '290', p, -6, p.dimCyan, 6.8)}
      ` : `
        <!-- Equipment side profile matching PDF p.47 -->
        <rect x="${(xB + 28 * sc).toFixed(1)}" y="${(yBody + 140 * sc).toFixed(1)}" width="${(165 * sc).toFixed(1)}" height="${(245 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="${(xB + 193 * sc).toFixed(1)}" y="${(yBody + 235 * sc).toFixed(1)}" width="${(26 * sc).toFixed(1)}" height="${(42 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgDimH(xB, xB + 208 * sc, yBody + 112 * sc, '208', p, -4, p.dimCyan, 7.0)}
        ${[0, 1, 2, 3].map((k) => {
          const by = yBody + (450 + k * 42) * sc;
          return `
            <rect x="${(xB + 20 * sc).toFixed(1)}" y="${(by - 5).toFixed(1)}" width="${(48 * sc).toFixed(1)}" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
            <rect x="${(xB + 68 * sc).toFixed(1)}" y="${(by - 4).toFixed(1)}" width="${(14 * sc).toFixed(1)}" height="8" fill="${p.ink}"/>
          `;
        }).join('')}
        <rect x="${(xB + 28 * sc).toFixed(1)}" y="${(yBody + 680 * sc).toFixed(1)}" width="${(138 * sc).toFixed(1)}" height="${(210 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="${(xB + 166 * sc).toFixed(1)}" y="${(yBody + 765 * sc).toFixed(1)}" width="${(22 * sc).toFixed(1)}" height="${(34 * sc).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgDimH(xB, xB + 238 * sc, yBody + 654 * sc, '238', p, -4, p.dimCyan, 7.0)}
        <path d="M ${(xB + 95 * sc).toFixed(1)},${(yBody + 890 * sc).toFixed(1)} L ${(xB + 160 * sc).toFixed(1)},${(yBot + 16).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.45"/>
      `}
      <line x1="${(xB + dBody - 92 * sc).toFixed(1)}" y1="${(yBody + 18 * sc).toFixed(1)}" x2="${(xB + dBody - 92 * sc).toFixed(1)}" y2="${(yBot - 18 * sc).toFixed(1)}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xB + dBody - 10 * sc).toFixed(1)}" y1="${yBody.toFixed(1)}" x2="${(xB + dBody - 10 * sc).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.5"/>
      <path d="M ${(xB + dBody).toFixed(1)},${(yBody + hBody * 0.44).toFixed(1)} l 9,0 l 0,32 l -9,0" fill="none" stroke="${p.ink}" stroke-width="1.05"/>
      <!-- Bracket pitch 760 + 200, inner-door 92, 140, 1080 -->
      ${svgDimV(xB - 26, yBot - 960 * sc, yBot - 200 * sc, '760', p, -8, p.dimCyan, 7.8, xB - 12)}
      ${svgDimV(xB - 26, yBot - 200 * sc, yBot, '200', p, -8, p.dimCyan, 7.8, xB - 12)}
      ${svgDimV(xB + dBody + roofOverFront + 12, yTop + 34 * sc, yBody, '50', p, 8, p.dimCyan, 6.8, xB + dBody + roofOverFront)}
      ${svgDimV(xB + dBody + 26, yBody + 100 * sc, yBot - 75 * sc, '1080', p, 10, p.dimCyan, 7.8, xB + dBody)}
      ${svgDimH(xB, xB + 140 * sc, yBot - 26 * sc, '140', p, -4, p.dimCyan, 6.8)}
      ${svgDimH(xB + dBody - 92 * sc, xB + dBody, yBot - 26 * sc, '92', p, -4, p.dimCyan, 6.8)}
    </g>
  `;

  return secMeter + secDist;
}

// =========================================================================
// TBA-139: BỐ TRÍ THIẾT BỊ TRONG TỦ ĐIỆN ĐẾN 400 KVA (PDF p.47 EXACT MATCH — ZERO INVENTED TEXT!)
// =========================================================================
function renderTba139(sheet, catalogMeta, inp, result, p) {
  const sc = 0.308;
  const x0 = 196, y0 = 86;
  const wBody = 1200 * sc;
  const hRoof = 102 * sc;
  const hBody = 1255 * sc;
  const wLeft = 400 * sc;
  const wRight = 800 * sc;
  const over = 50 * sc;
  const yBody = y0 + hRoof;
  const yBot = yBody + hBody;

  const hoodCorrugations = [0.22, 0.42, 0.62, 0.80].map((f) => {
    const hy = y0 + hRoof * f;
    return `<line x1="${(x0 - over + 2).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(x0 + wBody + over - 2).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${p.ink}" stroke-width="0.75"/>`;
  }).join('');

  // Simple clean breaker block matching PDF p.47 (rectangle + central toggle rectangle — NO invented labels!)
  const drawSampleBreaker = (bx, by, bw, bh) => `
    <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
    <rect x="${(bx + bw * 0.34).toFixed(1)}" y="${(by + bh * 0.34).toFixed(1)}" width="${(bw * 0.32).toFixed(1)}" height="${(bh * 0.28).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
    <line x1="${(bx + bw * 0.34).toFixed(1)}" y1="${(by + bh * 0.48).toFixed(1)}" x2="${(bx + bw * 0.66).toFixed(1)}" y2="${(by + bh * 0.48).toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>
  `;

  const frontView = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- Corrugated overhanging roof (1300 x 102) -->
      <rect x="${(x0 - over).toFixed(1)}" y="${y0.toFixed(1)}" width="${(wBody + over * 2).toFixed(1)}" height="${hRoof.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      ${hoodCorrugations}
      <!-- Outer & inner shell body (1200 x 1255) -->
      <rect x="${x0}" y="${yBody}" width="${wBody.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${x0 + 5}" y="${yBody + 5}" width="${(wBody - 10).toFixed(1)}" height="${(hBody - 10).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <!-- Center partition wall (400 | 800) -->
      <rect x="${(x0 + wLeft - 5).toFixed(1)}" y="${yBody}" width="10" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <!-- 4 corner inner-door fastening lugs -->
      ${[[x0 + wLeft - 14, yBody + 34], [x0 + wLeft + 14, yBody + 34], [x0 + wLeft - 14, yBot - 34], [x0 + wLeft + 14, yBot - 34]].map(([lx, ly]) => `
        <rect x="${(lx - 4.5).toFixed(1)}" y="${(ly - 4.5).toFixed(1)}" width="9" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="1.6" fill="none" stroke="${p.ink}" stroke-width="0.7"/>
      `).join('')}

      <!-- 3 arched inter-bay feeder cables across top -->
      ${[0, 1, 2].map((k) => {
        const yArch = yBody + 14 + k * 6.5;
        const xLeftC = x0 + 26 + k * 28;
        const xRightC = x0 + wLeft + wRight * 0.5 - 16 + k * 16;
        return `<path d="M ${xLeftC.toFixed(1)},${(yBody + 40).toFixed(1)} L ${xLeftC.toFixed(1)},${yArch.toFixed(1)} L ${xRightC.toFixed(1)},${yArch.toFixed(1)} L ${xRightC.toFixed(1)},${(yBody + 42).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.1"/>`;
      }).join('')}

      <!-- LEFT BAY (400mm): 2 clean meter/box rectangles on wood board + 3 staggered window CTs + vertical cable bars (ZERO invented text!) -->
      <rect x="${x0 + 10}" y="${yBody + 38}" width="${(wLeft - 22).toFixed(1)}" height="122" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${x0 + 14}" y="${yBody + 46}" width="46" height="86" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${x0 + 20}" y="${yBody + 56}" width="34" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="${x0 + 64}" y="${yBody + 46}" width="44" height="86" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${x0 + 70}" y="${yBody + 56}" width="32" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="${x0 + 14}" y1="${yBody + 114}" x2="${x0 + 108}" y2="${yBody + 114}" stroke="${p.ink}" stroke-width="0.8"/>

      <!-- 3 staggered CTs + vertical cables exiting bottom -->
      ${[0, 1, 2].map((i) => {
        const cx = x0 + 26 + i * 32;
        const cy = yBody + (i === 1 ? 216 : 238);
        return `
          <rect x="${(cx - 2.0).toFixed(1)}" y="${(yBody + 160).toFixed(1)}" width="4.0" height="${(yBot - yBody - 150).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          <rect x="${(cx - 14).toFixed(1)}" y="${(cy - 6).toFixed(1)}" width="28" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
          <rect x="${(cx - 3.5).toFixed(1)}" y="${yBot.toFixed(1)}" width="7.0" height="14" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        `;
      }).join('')}
      <rect x="${x0 + 10}" y="${yBot - 24}" width="${(wLeft - 22).toFixed(1)}" height="8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>

      <!-- RIGHT BAY (800mm): Main MCCB + Horizontal Busbars + 4 Branch MCCBs + Bottom Cables (ZERO invented text!) -->
      <line x1="${(x0 + wLeft + 10).toFixed(1)}" y1="${yBody + 58}" x2="${(x0 + wBody - 10).toFixed(1)}" y2="${yBody + 58}" stroke="${p.ink}" stroke-width="0.85"/>
      <line x1="${(x0 + wLeft + 10).toFixed(1)}" y1="${yBody + 112}" x2="${(x0 + wBody - 10).toFixed(1)}" y2="${yBody + 112}" stroke="${p.ink}" stroke-width="0.85"/>
      ${drawSampleBreaker(x0 + wLeft + wRight * 0.5 - 32, yBody + 42, 64, 82)}

      <!-- 3 drops from Main MCCB to horizontal busbars -->
      ${[-16, 0, 16].map((dx, i) => `
        <rect x="${(x0 + wLeft + wRight * 0.5 + dx - 2.0).toFixed(1)}" y="${yBody + 124}" width="4.0" height="${(34 + i * 15).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      `).join('')}

      <!-- 4 Horizontal Busbars (pure monochrome lines) -->
      ${[0, 1, 2, 3].map((bi) => {
        const by = yBody + 158 + bi * 15;
        return `<rect x="${(x0 + wLeft + 12).toFixed(1)}" y="${(by - 2.2).toFixed(1)}" width="${(wRight - 24).toFixed(1)}" height="4.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>`;
      }).join('')}

      <!-- 4 Branch MCCBs + Vertical drops + Outgoing cable glands -->
      ${[0, 1, 2, 3].map((bi) => {
        const bx = x0 + wLeft + 18 + bi * 56;
        const bcx = bx + 20;
        return `
          <line x1="${(bcx - 10).toFixed(1)}" y1="${yBody + 158}" x2="${(bcx - 10).toFixed(1)}" y2="${yBody + 244}" stroke="${p.ink}" stroke-width="1.15"/>
          <line x1="${bcx.toFixed(1)}" y1="${yBody + 173}" x2="${bcx.toFixed(1)}" y2="${yBody + 244}" stroke="${p.ink}" stroke-width="1.15"/>
          <line x1="${(bcx + 10).toFixed(1)}" y1="${yBody + 188}" x2="${(bcx + 10).toFixed(1)}" y2="${yBody + 244}" stroke="${p.ink}" stroke-width="1.15"/>
          ${drawSampleBreaker(bx, yBody + 244, 40, 60)}
          <line x1="${(bcx - 10).toFixed(1)}" y1="${yBody + 304}" x2="${(bcx - 4).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>
          <line x1="${bcx.toFixed(1)}" y1="${yBody + 304}" x2="${bcx.toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>
          <line x1="${(bcx + 10).toFixed(1)}" y1="${yBody + 304}" x2="${(bcx + 4).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>
          <rect x="${(bcx - 5).toFixed(1)}" y="${yBot.toFixed(1)}" width="10" height="14" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        `;
      }).join('')}
      <!-- Bottom terminal bar -->
      <rect x="${(x0 + wLeft + 12).toFixed(1)}" y="${yBot - 20}" width="${(wRight - 24).toFixed(1)}" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>

      <!-- Overall Dimensions matching PDF p.47 -->
      ${svgDimH(x0 - over, x0 + wBody + over, y0 - 16, '1300', p, -4, p.dimCyan, 8.2, y0)}
      ${svgDimV(x0 - 22, y0, yBody, '102', p, -7, p.dimCyan, 7.6, x0 - over)}
      ${svgDimV(x0 - 44, y0, yBot, '1400', p, -8, p.dimCyan, 8.2, x0)}
      ${svgDimV(x0 + wBody + 18, yBody, yBody + 163 * sc, '163', p, 10, p.dimCyan, 7.4, x0 + wBody)}
      ${svgDimV(x0 + wBody + 18, yBody + 163 * sc, yBot - 163 * sc, '914', p, 10, p.dimCyan, 7.6, x0 + wBody)}
      ${svgDimV(x0 + wBody + 18, yBot - 163 * sc, yBot, '163', p, 10, p.dimCyan, 7.4, x0 + wBody)}
      ${svgDimH(x0, x0 + wLeft, yBot + 22, '400', p, 10, p.dimCyan, 8.0, yBot)}
      ${svgDimH(x0 + wLeft, x0 + wBody, yBot + 22, '800', p, 10, p.dimCyan, 8.0, yBot)}
    </g>
  `;

  const sections = drawCabinetSideSections(756, 1066, y0, sc, p, { isShell: false });
  const bottomPlan = drawBottomGlandPlan(x0, 616, sc, p, { topLenLabel: '1200' });
  const notesRes = svgSampleNotes(
    884, 536, 400,
    (sheet.notes && sheet.notes.length) ? sheet.notes : ['1. Vỏ tủ được làm bằng tole dày 2mm .', '2. Toàn bộ vỏ tủ được sơn tĩnh điện.'],
    p, 8.4, { heading: 'GHI CHÚ :', italic: false }
  );

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + frontView + sections + bottomPlan + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p),
    SHEET_W,
    SHEET_H,
    `data-cad-mm-per-px="${(1 / sc).toFixed(8)}"`
  );
}

// =========================================================================
// TBA-139A: CÁC CHI TIẾT VỎ TỦ ĐẾN 400KVA (PDF p.48 EXACT MONOCHROME!)
// =========================================================================
function renderTba139A(sheet, catalogMeta, inp, p) {
  const scD = 0.265;
  const xL = 78, yTop = 80;
  const wDL = 360 * scD, wDR = 760 * scD, hDoor = 1240 * scD;
  const xR = xL + wDL + 16;

  const winW = 80 * scD, winH = 40 * scD, winY = yTop + 90 * scD;
  const winX1 = xL + 55 * scD, winX2 = xL + (360 - 55 - 80) * scD;
  const lockY = yTop + hDoor * 0.44;
  const outerDoors = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xL + wDL / 2).toFixed(1)}" y="${yTop - 24}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">CỬA TRÁI</text>
      <text x="${(xL + wDL / 2).toFixed(1)}" y="${yTop - 12}" fill="${p.ink}" font-size="7.6" text-anchor="middle">(-2x390x1270 : 1 cánh/tủ)</text>
      <rect x="${xL}" y="${yTop}" width="${wDL.toFixed(1)}" height="${hDoor.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${winX1.toFixed(1)}" y="${winY.toFixed(1)}" width="${winW.toFixed(1)}" height="${winH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="${winX2.toFixed(1)}" y="${winY.toFixed(1)}" width="${winW.toFixed(1)}" height="${winH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${(xL + wDL / 2).toFixed(1)}" y="${(winY + winH + 12).toFixed(1)}" fill="${p.ink}" font-size="7.0" text-anchor="middle">70 | 80 | 80 | 80 | 70</text>
      <circle cx="${(xL + wDL - 11).toFixed(1)}" cy="${lockY.toFixed(1)}" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${(xL + wDL - 17).toFixed(1)}" y1="${lockY.toFixed(1)}" x2="${(xL + wDL - 5).toFixed(1)}" y2="${lockY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <line x1="${(xL + wDL - 11).toFixed(1)}" y1="${(lockY - 6).toFixed(1)}" x2="${(xL + wDL - 11).toFixed(1)}" y2="${(lockY + 6).toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <text x="${(xL + wDL / 2).toFixed(1)}" y="${(lockY - 26).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700" text-anchor="middle">Lỗ lắp khóa tay nắm</text>
      <polyline points="${(xL + 10).toFixed(1)},${(lockY - 22).toFixed(1)} ${(xL + wDL - 2).toFixed(1)},${(lockY - 22).toFixed(1)} ${(xL + wDL - 11).toFixed(1)},${(lockY - 4).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      <polyline points="${(xL + wDL - 2).toFixed(1)},${(lockY - 22).toFixed(1)} ${(xR + 11).toFixed(1)},${(lockY - 4).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="${xL}" y="${(yTop + hDoor + 26).toFixed(1)}" width="${wDL.toFixed(1)}" height="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimV(xL - 20, yTop, yTop + hDoor, '1240', p, -8, p.dimCyan, 8.0, xL)}
      ${svgDimH(xL, xL + wDL, yTop + hDoor + 15, '360', p, 10, p.dimCyan, 7.8, yTop + hDoor)}

      <text x="${(xR + wDR / 2).toFixed(1)}" y="${yTop - 24}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">CỬA PHẢI</text>
      <text x="${(xR + wDR / 2).toFixed(1)}" y="${yTop - 12}" fill="${p.ink}" font-size="7.6" text-anchor="middle">(-2x790x1270 : 1 cánh/tủ)</text>
      <rect x="${xR.toFixed(1)}" y="${yTop}" width="${wDR.toFixed(1)}" height="${hDoor.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${(xR + 8).toFixed(1)}" y="${(yTop + 56).toFixed(1)}" width="${(wDR - 16).toFixed(1)}" height="20" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <line x1="${(xR + 8).toFixed(1)}" y1="${(yTop + 60).toFixed(1)}" x2="${(xR + wDR - 8).toFixed(1)}" y2="${(yTop + 60).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
      <line x1="${(xR + 8).toFixed(1)}" y1="${(yTop + 72).toFixed(1)}" x2="${(xR + wDR - 8).toFixed(1)}" y2="${(yTop + 72).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
      <rect x="${(xR + 8).toFixed(1)}" y="${(yTop + hDoor - 86).toFixed(1)}" width="${(wDR - 16).toFixed(1)}" height="20" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <line x1="${(xR + 8).toFixed(1)}" y1="${(yTop + hDoor - 82).toFixed(1)}" x2="${(xR + wDR - 8).toFixed(1)}" y2="${(yTop + hDoor - 82).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
      <line x1="${(xR + 8).toFixed(1)}" y1="${(yTop + hDoor - 70).toFixed(1)}" x2="${(xR + wDR - 8).toFixed(1)}" y2="${(yTop + hDoor - 70).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="4,2"/>
      <polyline points="${(xR + 42).toFixed(1)},${(yTop + 66).toFixed(1)} ${(xR + 58).toFixed(1)},${(yTop + 98).toFixed(1)} ${(xR + wDR - 16).toFixed(1)},${(yTop + 98).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      <text x="${(xR + 62).toFixed(1)}" y="${(yTop + 94).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700" text-anchor="start">Gân tăng cường (-2x80x730)</text>
      <circle cx="${(xR + 11).toFixed(1)}" cy="${lockY.toFixed(1)}" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${(xR + 5).toFixed(1)}" y1="${lockY.toFixed(1)}" x2="${(xR + 17).toFixed(1)}" y2="${lockY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <line x1="${(xR + 11).toFixed(1)}" y1="${(lockY - 6).toFixed(1)}" x2="${(xR + 11).toFixed(1)}" y2="${(lockY + 6).toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <rect x="${xR.toFixed(1)}" y="${(yTop + hDoor + 26).toFixed(1)}" width="${wDR.toFixed(1)}" height="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimH(xR, xR + wDR, yTop + hDoor + 15, '760', p, 10, p.dimCyan, 7.8, yTop + hDoor)}
    </g>
  `;

  const xIR = 454, yIR = 90;
  const wIR = 730 * scD, hIR = 1200 * scD;
  const innerRightDoor = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xIR + wIR / 2).toFixed(1)}" y="${yIR - 32}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">CỬA TRONG PHẢI</text>
      <text x="${(xIR + wIR / 2).toFixed(1)}" y="${yIR - 21}" fill="${p.ink}" font-size="7.6" text-anchor="middle">(-2x760x1220 : 1 cánh/tủ)</text>
      <rect x="${xIR}" y="${yIR}" width="${wIR.toFixed(1)}" height="${hIR.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${(xIR + 8).toFixed(1)}" y="${(yIR + 8).toFixed(1)}" width="${(wIR - 16).toFixed(1)}" height="${(hIR - 16).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="${(xIR + wIR / 2 - 12).toFixed(1)}" y="${(yIR + 60).toFixed(1)}" width="24" height="34" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="${(xIR + wIR / 2).toFixed(1)}" y="${(yIR + 112).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700" text-anchor="middle">Lỗ theo kích thước Aptomat tổng</text>
      <circle cx="${(xIR + 16).toFixed(1)}" cy="${(yIR + hIR * 0.5).toFixed(1)}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${(xIR + 24).toFixed(1)}" y="${(yIR + hIR * 0.5 + 3).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700">Khoan lỗ lắp niêm chì Φ3</text>
      ${[0, 1, 2, 3].map((k) => {
        const cx = xIR + 24 + k * (183 * scD);
        return `<rect x="${(cx - 8.5).toFixed(1)}" y="${(yIR + 202).toFixed(1)}" width="17" height="26" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>`;
      }).join('')}
      ${svgDimChainH(xIR + 24, [183, 183, 183], scD, yIR + 190, p, { showTotal: false, extFromY: yIR + 202, labelDir: -1, fontSize: 7.2 })}
      <text x="${(xIR + wIR / 2).toFixed(1)}" y="${(yIR + 248).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700" text-anchor="middle">4 Lỗ theo kích thước Aptomat xuất tuyến</text>
      ${svgDimH(xIR, xIR + wIR, yIR - 8, '730', p, -4, p.dimCyan, 7.8, yIR)}
      ${svgDimH(xIR, xIR + wIR, yIR + hIR + 17, '730', p, 11, p.dimCyan, 7.8, yIR + hIR)}
      ${svgDimV(xIR - 20, yIR, yIR + hIR, '1200', p, -8, p.dimCyan, 8.0, xIR)}
      ${svgDimV(xIR + wIR + 18, yIR, yIR + 38, '143', p, 10, p.dimCyan, 7.4, xIR + wIR)}
      ${svgDimV(xIR + wIR + 18, yIR + 38, yIR + hIR - 38, '914', p, 10, p.dimCyan, 7.8, xIR + wIR)}
      ${svgDimV(xIR + wIR + 18, yIR + hIR - 38, yIR + hIR, '143', p, 10, p.dimCyan, 7.4, xIR + wIR)}
    </g>
  `;

  const xN = 782, yN = 96;
  const scN = 0.285;
  const wN = 510 * scN, hN = 1300 * scN;
  const roofDetail = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xN + wN / 2).toFixed(1)}" y="${yN - 34}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">NÓC TỦ (Tôn 2mm : 1 cái/tủ)</text>
      <polygon points="${xN},${yN + 28} ${xN},${yN + 12} ${(xN + 68).toFixed(1)},${yN} ${(xN + 110).toFixed(1)},${yN} ${(xN + wN).toFixed(1)},${yN + 12} ${(xN + wN).toFixed(1)},${yN + 28}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.35"/>
      <line x1="${xN}" y1="${yN + 22}" x2="${(xN + wN).toFixed(1)}" y2="${yN + 22}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${(xN + wN / 2).toFixed(1)}" y="${yN + 19}" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="middle">Gân tăng cường</text>
      ${svgDimH(xN, xN + wN, yN + 42, '510', p, 10, p.dimCyan, 7.8, yN + 28)}
      ${svgDimV(xN + wN + 16, yN, yN + 28, '100', p, 10, p.dimCyan, 7.4, xN + wN)}
      <rect x="${xN}" y="${yN + 66}" width="${wN.toFixed(1)}" height="${hN.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="${(xN + 68).toFixed(1)}" y1="${yN + 66}" x2="${(xN + 68).toFixed(1)}" y2="${(yN + 66 + hN).toFixed(1)}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xN + 110).toFixed(1)}" y1="${yN + 66}" x2="${(xN + 110).toFixed(1)}" y2="${(yN + 66 + hN).toFixed(1)}" stroke="${p.ink}" stroke-width="1.0"/>
      ${[350, 650, 950].map((m) => `<line x1="${xN}" y1="${(yN + 66 + m * scN).toFixed(1)}" x2="${(xN + wN).toFixed(1)}" y2="${(yN + 66 + m * scN).toFixed(1)}" stroke="${p.ink}" stroke-width="0.9" stroke-dasharray="5,2"/>`).join('')}
      ${svgDimV(xN - 18, yN + 66, yN + 66 + hN, '1300', p, -8, p.dimCyan, 8.0, xN)}
      ${svgDimV(xN + wN + 16, yN + 66, yN + 66 + 350 * scN, '350', p, 10, p.dimCyan, 7.4, xN + wN)}
      ${svgDimV(xN + wN + 16, yN + 66 + 350 * scN, yN + 66 + 650 * scN, '300', p, 10, p.dimCyan, 7.4, xN + wN)}
      ${svgDimV(xN + wN + 16, yN + 66 + 650 * scN, yN + 66 + 950 * scN, '300', p, 10, p.dimCyan, 7.4, xN + wN)}
      ${svgDimV(xN + wN + 16, yN + 66 + 950 * scN, yN + 66 + hN, '350', p, 10, p.dimCyan, 7.4, xN + wN)}
    </g>
  `;

  const hwDetails = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <g transform="translate(52, 474)">
        <text x="64" y="0" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">Bách treo tủ (-4x200x225: 4 cái)</text>
        <rect x="14" y="16" width="76" height="44" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <circle cx="52" cy="38" r="10.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
        <text x="52" y="13" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="middle">Φ40</text>
        ${svgDimH(14, 90, 74, '200', p, 10, p.dimCyan, 7.4, 60)}
        ${svgDimV(4, 16, 60, '80', p, -6, p.dimCyan, 7.2, 14)}
        <polyline points="106,16 106,60 134,60 134,38" fill="none" stroke="${p.ink}" stroke-width="2.1"/>
        ${svgDimH(106, 134, 74, '60', p, 10, p.dimCyan, 7.2, 60)}
      </g>

      <g transform="translate(212, 474)">
        <text x="64" y="0" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">Tấm phíp định vị thanh cái</text>
        <text x="64" y="11" fill="${p.ink}" font-size="7.0" text-anchor="middle">(-15x150x200 : 2 tấm/tủ)</text>
        <rect x="26" y="20" width="76" height="92" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        ${[0, 1, 2].map((k) => `<rect x="44" y="${30 + k * 24}" width="40" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>`).join('')}
        ${svgDimH(26, 102, 126, '150', p, 10, p.dimCyan, 7.4, 112)}
        ${svgDimV(14, 20, 112, '200', p, -7, p.dimCyan, 7.4, 26)}
      </g>

      <g transform="translate(362, 474)">
        <text x="66" y="0" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">Tấm gỗ lắp đồng hồ, công tơ</text>
        <text x="66" y="11" fill="${p.ink}" font-size="7.0" text-anchor="middle">(-15x394x500 : 1 tấm/tủ)</text>
        <rect x="14" y="20" width="104" height="128" fill="url(#woodHatch)" stroke="${p.ink}" stroke-width="1.2"/>
        ${[[36, 48], [96, 48], [36, 120], [96, 120]].map(([hx, hy]) => `<circle cx="${hx}" cy="${hy}" r="3.0" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>`).join('')}
        ${svgDimH(14, 118, 162, '394', p, 10, p.dimCyan, 7.4, 148)}
        ${svgDimV(130, 20, 148, '500', p, 10, p.dimCyan, 7.4, 118)}
      </g>

      <g transform="translate(540, 474)">
        <text x="66" y="0" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">Tấm gỗ lắp TI</text>
        <text x="66" y="11" fill="${p.ink}" font-size="7.0" text-anchor="middle">(-15x394x190 : 1 tấm/tủ)</text>
        <rect x="14" y="22" width="104" height="54" fill="url(#woodHatch)" stroke="${p.ink}" stroke-width="1.2"/>
        ${[[28, 36], [104, 36], [28, 62], [104, 62]].map(([hx, hy]) => `<circle cx="${hx}" cy="${hy}" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>`).join('')}
        <text x="66" y="51" fill="${p.ink}" font-size="7.4" font-weight="700" text-anchor="middle">4Φ10</text>
        ${svgDimH(14, 118, 90, '394', p, 10, p.dimCyan, 7.4, 76)}
        ${svgDimV(130, 22, 76, '190', p, 10, p.dimCyan, 7.4, 118)}
      </g>

      <g transform="translate(52, 606)">
        <text x="32" y="0" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle">Lề tủ (4 bộ)</text>
        <rect x="8" y="10" width="44" height="36" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="20" cy="20" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <circle cx="40" cy="36" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        ${svgDimH(8, 52, 58, '38', p, 10, p.dimCyan, 7.2, 46)}

        <text x="114" y="0" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle">Chốt lề tủ (4 cái)</text>
        <rect x="82" y="22" width="60" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <rect x="76" y="18" width="6" height="17" fill="${p.ink}"/>
        ${svgDimH(76, 142, 48, '110 (Φ8)', p, 10, p.dimCyan, 7.2, 35)}

        <text x="34" y="88" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle">Lề cửa trong (2 bộ)</text>
        <rect x="12" y="96" width="38" height="24" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        ${svgDimH(12, 50, 132, '35', p, 10, p.dimCyan, 7.2, 120)}
      </g>

      <g transform="translate(226, 668)">
        <text x="150" y="0" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">Thanh lắp ATN (L25x3x786 : 4 thanh/tủ)</text>
        <rect x="16" y="18" width="268" height="15" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <line x1="16" y1="22.5" x2="284" y2="22.5" stroke="${p.ink}" stroke-width="0.8"/>
        <circle cx="28" cy="25.5" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        <circle cx="272" cy="25.5" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        <text x="48" y="14" fill="${p.ink}" font-size="7.2" font-weight="700">2Φ8</text>
        ${svgDimH(28, 272, 46, '764', p, 10, p.dimCyan, 7.4, 33)}
        ${svgDimH(16, 284, 66, '786', p, 10, p.dimCyan, 7.6, 33)}
      </g>
    </g>
  `;

  const notesRes = svgSampleNotes(
    968, 536, 326,
    (sheet.notes && sheet.notes.length) ? sheet.notes : [
      '1. Cửa trước, cửa trong, nóc đều được làm bằng tole dày 2mm.',
      '2. Toàn bộ vỏ tủ được sơn tĩnh điện.',
      '3. Lỗ lắp niêm chì khoan trên nắp trong của tủ phải phù hợp với lỗ khoan trên thân tủ.',
    ],
    p, 8.2, { heading: 'GHI CHÚ :', italic: false }
  );

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + outerDoors + innerRightDoor + roofDetail + hwDetails + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p),
    SHEET_W,
    SHEET_H,
    `data-cad-mm-per-px="${(1 / scD).toFixed(8)}"`
  );
}

// =========================================================================
// TBA-139B: THÂN TỦ, ĐÁY, VÁCH NGĂN, CỬA TRONG BÊN TRÁI (PDF p.49 EXACT MONOCHROME!)
// =========================================================================
function renderTba139B(sheet, catalogMeta, inp, p) {
  const sc = 0.265;
  const x0 = 84, y0 = 96;
  const wBody = 1204 * sc;
  const hBody = 1255 * sc;
  const wLeft = 360 * sc;
  const partW = 40 * sc;
  const wRight = 760 * sc;

  let ventHoles = '';
  for (let i = 0; i < 23; i++) {
    const hx = x0 + 16 + i * ((wBody - 32) / 22);
    ventHoles += `<circle cx="${hx.toFixed(1)}" cy="${(y0 + 11).toFixed(1)}" r="2.0" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>`;
    if (i < 22) {
      const hx2 = hx + (wBody - 32) / 44;
      ventHoles += `<circle cx="${hx2.toFixed(1)}" cy="${(y0 + 19.5).toFixed(1)}" r="2.0" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>`;
    }
  }
  const slotWallY = [90, 108, 126, 144, 162, 224, 242, 260, 278];
  const wallSlots = slotWallY.map((dy) => `
    <rect x="${(x0 + wLeft + partW + 7).toFixed(1)}" y="${(y0 + dy).toFixed(1)}" width="4.5" height="9" rx="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
    <rect x="${(x0 + wBody - 11.5).toFixed(1)}" y="${(y0 + dy).toFixed(1)}" width="4.5" height="9" rx="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
  `).join('');

  const botSlotsL = [0, 1, 2, 3, 4, 5].map((k) => {
    const sx = x0 + 14 + k * ((wLeft - 24) / 5);
    return `<rect x="${(sx - 3).toFixed(1)}" y="${(y0 + hBody - 48).toFixed(1)}" width="6" height="3.2" rx="1.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>`;
  }).join('');
  const botSlotsR = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const sx = x0 + wLeft + partW + 22 + k * ((wRight - 36) / 7);
    return `<rect x="${(sx - 3.5).toFixed(1)}" y="${(y0 + hBody - 48).toFixed(1)}" width="7" height="3.2" rx="1.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>`;
  }).join('');

  const bodyFront = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <line x1="${(x0 + wLeft * 0.5).toFixed(1)}" y1="${y0 - 30}" x2="${(x0 + wLeft * 0.5).toFixed(1)}" y2="${y0 - 16}" stroke="${p.ink}" stroke-width="1.5"/>
      <text x="${(x0 + wLeft * 0.5 - 8).toFixed(1)}" y="${y0 - 20}" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="end">A</text>
      <line x1="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y1="${y0 - 30}" x2="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y2="${y0 - 16}" stroke="${p.ink}" stroke-width="1.5"/>
      <text x="${(x0 + wLeft + partW + wRight * 0.5 - 8).toFixed(1)}" y="${y0 - 20}" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="end">B</text>

      <rect x="${x0}" y="${y0}" width="${wBody.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${x0}" y="${y0}" width="${wBody.toFixed(1)}" height="28" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${ventHoles}
      <text x="${(x0 + 82).toFixed(1)}" y="${y0 - 5}" fill="${p.ink}" font-size="7.8" font-weight="700">45 Lỗ Φ14</text>
      <text x="${(x0 + wBody * 0.62).toFixed(1)}" y="${(y0 + 40).toFixed(1)}" fill="${p.ink}" font-size="7.6" font-weight="700">Gờ trên</text>
      ${svgDimH(x0 + 16, x0 + wBody - 16, y0 - 20, '22×50 = 1100', p, -5, p.dimCyan, 7.6, y0)}

      <rect x="${(x0 + wLeft + 5).toFixed(1)}" y="${y0 + 28}" width="${partW.toFixed(1)}" height="${(hBody - 28).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <text x="${(x0 + wLeft + partW + 18).toFixed(1)}" y="${(y0 + 150).toFixed(1)}" fill="${p.ink}" font-size="7.6" font-weight="700">Vách ngăn (40)</text>
      ${wallSlots}
      <text x="${(x0 + wBody - 18).toFixed(1)}" y="${(y0 + 82).toFixed(1)}" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="end">Lỗ Φ8×25</text>

      <rect x="${x0 + 5}" y="${y0 + 84}" width="${wLeft.toFixed(1)}" height="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <text x="${(x0 + wLeft / 2 + 4).toFixed(1)}" y="${y0 + 79}" fill="${p.ink}" font-size="7.2" text-anchor="middle">4Φ10 (250)</text>
      <rect x="${x0 + 5}" y="${y0 + 160}" width="${wLeft.toFixed(1)}" height="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <text x="${(x0 + wLeft / 2 + 4).toFixed(1)}" y="${y0 + 155}" fill="${p.ink}" font-size="7.2" text-anchor="middle">L25x3x398 (350)</text>
      ${[y0 + 200, y0 + 240].map((by) => `
        <rect x="${x0 + 5}" y="${by}" width="10" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="${x0 + 10}" cy="${by + 5}" r="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
        <rect x="${(x0 + wLeft - 5).toFixed(1)}" y="${by}" width="10" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="${(x0 + wLeft).toFixed(1)}" cy="${by + 5}" r="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
      `).join('')}
      <text x="${(x0 + wLeft / 2 + 4).toFixed(1)}" y="${y0 + 228}" fill="${p.ink}" font-size="7.0" text-anchor="middle">Bách gỗ (Lỗ M8)</text>
      <rect x="${x0 + 5}" y="${y0 + hBody - 50}" width="${wLeft.toFixed(1)}" height="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${botSlotsL}
      <text x="${(x0 + wLeft / 2 + 4).toFixed(1)}" y="${y0 + hBody - 28}" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="middle">6Φ8×20</text>

      <rect x="${(x0 + wLeft + partW + 5).toFixed(1)}" y="${y0 + 174}" width="${(wRight - 10).toFixed(1)}" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <text x="${(x0 + wLeft + partW + 18).toFixed(1)}" y="${y0 + 194}" fill="${p.ink}" font-size="7.2">Gờ giữa</text>
      <rect x="${(x0 + wLeft + partW + 5).toFixed(1)}" y="${y0 + hBody - 50}" width="${(wRight - 10).toFixed(1)}" height="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${botSlotsR}
      <text x="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y="${y0 + hBody - 56}" fill="${p.ink}" font-size="7.4" font-weight="700" text-anchor="middle">L25x3x798 — 8Φ8×20 (Gờ dưới)</text>

      ${svgDimV(x0 - 24, y0, y0 + hBody, '1255', p, -8, p.dimCyan, 8.0, x0)}
      ${svgDimH(x0 + 5, x0 + wLeft + 5, y0 + hBody + 17, '360', p, 11, p.dimCyan, 7.8, y0 + hBody)}
      ${svgDimH(x0 + wLeft + partW + 5, x0 + wBody - 5, y0 + hBody + 17, '760', p, 11, p.dimCyan, 7.8, y0 + hBody)}
    </g>
  `;

  const botPlan = drawBottomGlandPlan(x0, 566, sc, p, { topLenLabel: '1204' });

  const xIL = 478, yIL = 112;
  const wIL = 340 * sc, hIL = 1200 * sc;
  const innerLeftDoor = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xIL + wIL / 2).toFixed(1)}" y="${yIL - 28}" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">CỬA TRONG TRÁI</text>
      <text x="${(xIL + wIL / 2).toFixed(1)}" y="${yIL - 16}" fill="${p.ink}" font-size="7.4" text-anchor="middle">(-2x360x1220 : 1 cánh/tủ)</text>
      <rect x="${xIL}" y="${yIL}" width="${wIL.toFixed(1)}" height="${hIL.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      ${[12, 36, 60].map((ox) => `<rect x="${(xIL + ox).toFixed(1)}" y="${(yIL + 24).toFixed(1)}" width="18" height="24" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>`).join('')}
      <circle cx="${(xIL + wIL - 12).toFixed(1)}" cy="${(yIL + hIL * 0.5).toFixed(1)}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${(xIL + wIL / 2).toFixed(1)}" y="${(yIL + hIL * 0.5 - 7).toFixed(1)}" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="middle">Lỗ niêm chì Φ3</text>
      <rect x="${(xIL + wIL + 20).toFixed(1)}" y="${yIL}" width="7.5" height="${hIL.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <text x="${(xIL + wIL + 36).toFixed(1)}" y="${(yIL + hIL * 0.55).toFixed(1)}" fill="${p.ink}" font-size="7.2" transform="rotate(-90 ${(xIL + wIL + 36).toFixed(1)} ${(yIL + hIL * 0.55).toFixed(1)})">Hàn điện h=6mm</text>
      ${svgDimV(xIL - 18, yIL, yIL + hIL, '1200', p, -7, p.dimCyan, 7.8, xIL)}
      ${svgDimH(xIL, xIL + wIL, yIL + hIL + 17, '340', p, 11, p.dimCyan, 7.8, yIL + hIL)}

      <g transform="translate(${xIL}, 484)">
        <rect x="0" y="0" width="46" height="26" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="23" cy="13" r="4.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        <text x="54" y="11" fill="${p.ink}" font-size="7.6" font-weight="700">Chi tiết 9d: Bách cố định</text>
        <text x="54" y="23" fill="${p.ink}" font-size="7.2">Đai ốc M6, hàn điện h=6mm</text>
      </g>
    </g>
  `;

  const secTitle = `
    <text x="772" y="60" fill="${p.ink}" font-size="9.2" font-weight="800" text-anchor="middle">MẶT CẮT A-A</text>
    <text x="1046" y="60" fill="${p.ink}" font-size="9.2" font-weight="800" text-anchor="middle">MẶT CẮT B-B</text>
  `;
  const sections = drawCabinetSideSections(710, 984, 102, sc, p, { isShell: true });
  const notesRes = svgSampleNotes(
    710, 566, 560,
    (sheet.notes && sheet.notes.length) ? sheet.notes : ['1. Vỏ tủ được làm bằng tole dày 2mm.', '2. Toàn bộ vỏ tủ được sơn tĩnh điện.'],
    p, 8.4, { heading: 'GHI CHÚ :', italic: false }
  );

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + bodyFront + botPlan + innerLeftDoor + secTitle + sections + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p),
    SHEET_W,
    SHEET_H,
    `data-cad-mm-per-px="${(1 / sc).toFixed(8)}"`
  );
}

// =========================================================================
// TBA-139C: BẢN VẼ TỔNG THỂ VỎ TỦ ĐẾN 400KVA (PDF p.50 EXACT MATCH — ZERO LOUVERS / WARNING TRIANGLE / WINDOW / CABLE STUBS!)
// =========================================================================
function renderTba139C(sheet, catalogMeta, inp, p) {
  const sc = 0.308;
  const x0 = 196, y0 = 86;
  const wBody = 1200 * sc;
  const hRoof = 102 * sc;
  const hBody = 1255 * sc;
  const wLeft = 400 * sc;
  const over = 50 * sc;
  const yBody = y0 + hRoof;
  const yBot = yBody + hBody;

  const hoodCorrugations = [0.22, 0.42, 0.62, 0.80].map((f) => {
    const hy = y0 + hRoof * f;
    return `<line x1="${(x0 - over + 2).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(x0 + wBody + over - 2).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${p.ink}" stroke-width="0.75"/>`;
  }).join('');

  // Keyhole T-handle matching PDF p.50 (round lock escutcheon + vertical handle drop)
  const drawKeyholeHandle = (hx, hy) => `
    <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="7.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
    <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
    <rect x="${(hx - 2.6).toFixed(1)}" y="${(hy + 7.5).toFixed(1)}" width="5.2" height="28" rx="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
  `;

  const exteriorFront = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- Corrugated overhanging roof (1300 x 102) -->
      <rect x="${(x0 - over).toFixed(1)}" y="${y0.toFixed(1)}" width="${(wBody + over * 2).toFixed(1)}" height="${hRoof.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      ${hoodCorrugations}
      <!-- Left door (400) & Right door (800) — CLEAN FLAT DOORS matching PDF p.50! -->
      <rect x="${x0}" y="${yBody}" width="${(wLeft - 2.5).toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${x0 + 5}" y="${yBody + 5}" width="${(wLeft - 12.5).toFixed(1)}" height="${(hBody - 10).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.85"/>
      <rect x="${(x0 + wLeft + 2.5).toFixed(1)}" y="${yBody}" width="${(wBody - wLeft - 2.5).toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${(x0 + wLeft + 7.5).toFixed(1)}" y="${yBody + 5}" width="${(wBody - wLeft - 12.5).toFixed(1)}" height="${(hBody - 10).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.85"/>

      <!-- Internal mounting rail reference lines matching PDF p.50 (NO louvers, NO meter window, NO warning sign!) -->
      ${[76, 158, 304].map((dy) => `<line x1="${x0 + 5}" y1="${(yBody + dy).toFixed(1)}" x2="${(x0 + wLeft - 7.5).toFixed(1)}" y2="${(yBody + dy).toFixed(1)}" stroke="${p.ink}" stroke-width="0.85"/>`).join('')}
      ${[82, 146, 250, 290, 326].map((dy) => `<line x1="${(x0 + wLeft + 7.5).toFixed(1)}" y1="${(yBody + dy).toFixed(1)}" x2="${(x0 + wBody - 5).toFixed(1)}" y2="${(yBody + dy).toFixed(1)}" stroke="${p.ink}" stroke-width="0.85"/>`).join('')}

      <!-- Twin keyhole T-handles flanking the center seam -->
      ${drawKeyholeHandle(x0 + wLeft - 19, yBody + 186)}
      ${drawKeyholeHandle(x0 + wLeft + 20, yBody + 186)}

      <!-- Exact two rail leaders matching PDF p.50 -->
      ${svgLeaderCallout(x0 + 30, yBody + 138, x0 + 18, yBody + 158, 'Thanh L25x3x399', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}
      ${svgLeaderCallout(x0 + wLeft + 98, yBody + 122, x0 + wLeft + 84, yBody + 146, 'Thanh L25x3x786', p, { dir: 1, fontSize: 7.8, bold: false, shelfW: 78 })}

      <!-- Exact dimensions matching PDF p.50 -->
      ${svgDimH(x0 - over, x0 + wBody + over, y0 - 16, '1300', p, -4, p.dimCyan, 8.2, y0)}
      ${svgDimV(x0 - 22, y0, yBody, '102', p, -7, p.dimCyan, 7.6, x0 - over)}
      ${svgDimV(x0 - 44, y0, yBot, '1400', p, -8, p.dimCyan, 8.2, x0)}
      ${svgDimH(x0, x0 + wLeft, yBot + 22, '400', p, 10, p.dimCyan, 8.0, yBot)}
      ${svgDimH(x0 + wLeft, x0 + wBody, yBot + 22, '800', p, 10, p.dimCyan, 8.0, yBot)}
    </g>
  `;

  const sections = drawCabinetSideSections(756, 1066, y0, sc, p, { isShell: true });
  const bottomPlan = drawBottomGlandPlan(x0, 616, sc, p, { topLenLabel: '1200' });
  const notesRes = svgSampleNotes(
    922, 524, 360,
    (sheet.notes && sheet.notes.length) ? sheet.notes : ['1. Vỏ tủ được làm bằng tole dày 2mm .', '2. Toàn bộ vỏ tủ được sơn tĩnh điện.'],
    p, 8.4, { heading: 'GHI CHÚ :', italic: false }
  );

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + exteriorFront + sections + bottomPlan + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p),
    SHEET_W,
    SHEET_H,
    `data-cad-mm-per-px="${(1 / sc).toFixed(8)}"`
  );
}

// =========================================================================
// TBA-139D: BẢNG TỔNG KÊ VỎ TỦ ĐẾN 400KVA (PDF p.51 EXACT SINGLE CONTINUOUS MONOCHROME TABLE A+B!)
// =========================================================================
function renderTba139D(sheet, catalogMeta, inp, p) {
  const bom = sheet.bom || {};
  const rowsA = Array.isArray(bom.rows_a) ? bom.rows_a : [];
  const rowsB = Array.isArray(bom.rows_b) ? bom.rows_b : [];

  const tx = 224, ty = 72;
  const colDefs = [
    { w: 28, align: 'center' },
    { w: 174, align: 'left' },
    { w: 86, align: 'center' },
    { w: 56, align: 'center' },
    { w: 40, align: 'center' },
    { w: 34, align: 'center' },
    { w: 56, align: 'right' },
    { w: 58, align: 'right', bold: true },
  ];
  const totalW = colDefs.reduce((s, c) => s + c.w, 0); // 532px (x=224..756, matching PDF p.51 table zone!)
  const colX = [];
  let accX = 0;
  colDefs.forEach((c) => { colX.push(accX); accX += c.w; });

  const headH = 28;
  const rowH = 14.8;
  const fs = 7.2;

  const allRows = [
    { _section: true, cells: ['A', 'VỎ TỦ', '', '', '', '', '', fmtVn(bom.section_a_kg || 144.171, 3)] },
    ...rowsA.map((r) => ({ cells: Array.isArray(r) ? r : (r.cells || []) })),
    { _section: true, cells: ['B', 'CÁC CHI TIẾT KHÁC', '', '', '', '', '', fmtVn(bom.section_b_kg || 8.71, 2)] },
    ...rowsB.map((r) => ({ cells: Array.isArray(r) ? r : (r.cells || []) })),
  ];

  const hdrSvg = `
    <text x="${tx + totalW / 2}" y="${ty - 8}" fill="${p.ink}" font-size="11.0" font-weight="800" text-anchor="middle">BẢNG KÊ NGUYÊN VẬT LIỆU</text>
    <rect x="${tx}" y="${ty}" width="${totalW}" height="${headH}" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.0"/>
    ${colX.slice(1, 6).map((cx) => `<line x1="${tx + cx}" y1="${ty}" x2="${tx + cx}" y2="${ty + headH}" stroke="${p.frame}" stroke-width="0.65"/>`).join('')}
    <line x1="${tx + colX[6]}" y1="${ty}" x2="${tx + colX[6]}" y2="${ty + headH}" stroke="${p.frame}" stroke-width="0.65"/>
    <line x1="${tx + colX[6]}" y1="${ty + 14}" x2="${tx + totalW}" y2="${ty + 14}" stroke="${p.frame}" stroke-width="0.65"/>
    <line x1="${tx + colX[7]}" y1="${ty + 14}" x2="${tx + colX[7]}" y2="${ty + headH}" stroke="${p.frame}" stroke-width="0.65"/>
    <text x="${tx + colX[0] + colDefs[0].w / 2}" y="${ty + 12}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Số</text>
    <text x="${tx + colX[0] + colDefs[0].w / 2}" y="${ty + 23}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">TT</text>
    <text x="${tx + colX[1] + colDefs[1].w / 2}" y="${ty + 18}" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">Tên gọi</text>
    <text x="${tx + colX[2] + colDefs[2].w / 2}" y="${ty + 12}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Quy cách</text>
    <text x="${tx + colX[2] + colDefs[2].w / 2}" y="${ty + 23}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">&amp; vật liệu</text>
    <text x="${tx + colX[3] + colDefs[3].w / 2}" y="${ty + 12}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Kích thước</text>
    <text x="${tx + colX[3] + colDefs[3].w / 2}" y="${ty + 23}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">(mm)</text>
    <text x="${tx + colX[4] + colDefs[4].w / 2}" y="${ty + 12}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Đơn vị</text>
    <text x="${tx + colX[4] + colDefs[4].w / 2}" y="${ty + 23}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">tính</text>
    <text x="${tx + colX[5] + colDefs[5].w / 2}" y="${ty + 12}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Số</text>
    <text x="${tx + colX[5] + colDefs[5].w / 2}" y="${ty + 23}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Lg</text>
    <text x="${tx + colX[6] + (colDefs[6].w + colDefs[7].w) / 2}" y="${ty + 10.5}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Khối lượng (Kg)</text>
    <text x="${tx + colX[6] + colDefs[6].w / 2}" y="${ty + 24.5}" fill="${p.ink}" font-size="7.3" font-weight="800" text-anchor="middle">Đơn vị</text>
    <text x="${tx + colX[7] + colDefs[7].w / 2}" y="${ty + 24.5}" fill="${p.ink}" font-size="7.3" font-weight="800" text-anchor="middle">Toàn bộ</text>
  `;

  const bodyY0 = ty + headH;
  const bodyH = allRows.length * rowH;
  const bgSvg = `<rect x="${tx}" y="${bodyY0}" width="${totalW}" height="${bodyH}" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.0"/>`;
  let gridSvg = '';
  let textSvg = '';

  allRows.forEach((row, idx) => {
    const ry = bodyY0 + idx * rowH;
    const cells = row.cells || [];
    const isSec = Boolean(row._section);
    const isSubMerged = !isSec && !String(cells[0] || '').trim() && !String(cells[1] || '').trim();

    if (idx > 0) {
      const xStart = isSubMerged ? tx + colX[2] : tx;
      gridSvg += `<line x1="${xStart}" y1="${ry}" x2="${tx + totalW}" y2="${ry}" stroke="${p.frame}" stroke-width="${isSec ? 0.95 : 0.5}"/>`;
    }

    cells.forEach((val, ci) => {
      const txt = String(val ?? '');
      if (!txt) return;
      const cd = colDefs[ci];
      const cx0 = tx + colX[ci];
      const anchor = cd.align === 'right' ? 'end' : (cd.align === 'center' ? 'middle' : 'start');
      const txPos = cd.align === 'right' ? (cx0 + cd.w - 5) : (cd.align === 'center' ? (cx0 + cd.w / 2) : (cx0 + 4.5));
      const fw = (isSec || cd.bold) ? '800' : '400';
      let tyPos = ry + rowH * 0.72;
      if (!isSec && ci <= 1 && idx + 2 < allRows.length) {
        const n1 = allRows[idx + 1].cells || [];
        const n2 = allRows[idx + 2].cells || [];
        if (!String(n1[0] || '').trim() && !String(n1[1] || '').trim() && !String(n2[0] || '').trim() && !String(n2[1] || '').trim()) {
          tyPos = ry + rowH * 1.5 + fs * 0.35;
        }
      }
      textSvg += `<text x="${txPos.toFixed(1)}" y="${tyPos.toFixed(1)}" fill="${p.ink}" font-size="${fs}" font-weight="${fw}" text-anchor="${anchor}">${esc(txt)}</text>`;
    });
  });

  colX.slice(1).forEach((cx) => {
    gridSvg += `<line x1="${tx + cx}" y1="${bodyY0}" x2="${tx + cx}" y2="${bodyY0 + bodyH}" stroke="${p.frame}" stroke-width="0.55"/>`;
  });

  const tblSvg = `<g font-family="'Segoe UI', Arial, sans-serif">${hdrSvg}${bgSvg}${gridSvg}${textSvg}</g>`;
  const nRes = (Array.isArray(sheet.notes) && sheet.notes.length)
    ? svgSampleNotes(824, 560, 456, sheet.notes, p, 8.2, { heading: 'GHI CHÚ :', italic: false })
    : { svg: '' };

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + tblSvg + nRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

export function renderCabinetSampleSheet(sheet, catalogMeta, inp, result, p) {
  if (sheet.id === 'TBA-139D') return renderTba139D(sheet, catalogMeta, inp, p);
  if (sheet.id === 'TBA-139') return renderTba139(sheet, catalogMeta, inp, result, p);
  if (sheet.id === 'TBA-139A') return renderTba139A(sheet, catalogMeta, inp, p);
  if (sheet.id === 'TBA-139B') return renderTba139B(sheet, catalogMeta, inp, p);
  if (sheet.id === 'TBA-139C') return renderTba139C(sheet, catalogMeta, inp, p);
  return renderTba139(sheet, catalogMeta, inp, result, p);
}
