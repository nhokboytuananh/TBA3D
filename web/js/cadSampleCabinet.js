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
// TBA-139A: CÁC CHI TIẾT VỎ TỦ ĐẾN 400KVA (PDF p.48 EXACT FULL SUB-HOLE DIMENSIONS!)
// =========================================================================
function renderTba139A(sheet, catalogMeta, inp, p) {
  const scD = 0.275;
  const xL = 166, yTop = 86;
  const wDL = 360 * scD, wDR = 760 * scD, hDoor = 1240 * scD;
  const xR = xL + wDL + 20;

  const winW = 80 * scD, winH = 40 * scD, winY = yTop + 90 * scD;
  const winX1 = xL + 55 * scD, winX2 = xL + (360 - 55 - 80) * scD;
  const lockY = yTop + hDoor * 0.42;
  const outerDoors = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- CỬA TRÁI (exact PDF p.48: 90/40, 70|80|80|80|70, lock 90/30/5, 1240, 360) -->
      <text x="${(xL + wDL / 2).toFixed(1)}" y="${yTop - 22}" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">CỬA TRÁI</text>
      <text x="${(xL + wDL / 2).toFixed(1)}" y="${yTop - 10}" fill="${p.ink}" font-size="7.2" text-anchor="middle">(-2x390x1270 : 1cánh/tủ)</text>
      <rect x="${xL}" y="${yTop}" width="${wDL.toFixed(1)}" height="${hDoor.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${winX1.toFixed(1)}" y="${winY.toFixed(1)}" width="${winW.toFixed(1)}" height="${winH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <rect x="${winX2.toFixed(1)}" y="${winY.toFixed(1)}" width="${winW.toFixed(1)}" height="${winH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${svgDimV(xL + 10, yTop, winY, '90', p, -4, p.dimCyan, 6.2)}
      ${svgDimV(xL + 10, winY, winY + winH, '40', p, -4, p.dimCyan, 6.2)}
      ${svgDimChainH(xL, [70, 80, 80, 80, 70], wDL / 380, winY + winH + 15, p, { showTotal: false, extFromY: winY + winH, labelDir: -1, fontSize: 6.0 })}
      <circle cx="${(xL + wDL - 10).toFixed(1)}" cy="${lockY.toFixed(1)}" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${(xL + wDL - 16).toFixed(1)}" y1="${lockY.toFixed(1)}" x2="${(xL + wDL - 4).toFixed(1)}" y2="${lockY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <line x1="${(xL + wDL - 10).toFixed(1)}" y1="${(lockY - 6).toFixed(1)}" x2="${(xL + wDL - 10).toFixed(1)}" y2="${(lockY + 6).toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      ${svgDimV(xL + wDL - 22, lockY, lockY + 25, '90', p, -5, p.dimCyan, 6.2)}
      ${svgDimV(xL + wDL + 8, lockY + 25, lockY + 42, '30', p, 6, p.dimCyan, 6.0)}
      ${svgDimH(xL + wDL - 16, xL + wDL, lockY + 44, '5', p, -3, p.dimCyan, 6.0)}
      <text x="${(xL + wDL / 2 - 4).toFixed(1)}" y="${(lockY - 26).toFixed(1)}" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="middle">Lỗ lắp khóa tay nắm</text>
      <polyline points="${(xL + 4).toFixed(1)},${(lockY - 22).toFixed(1)} ${(xL + wDL + 14).toFixed(1)},${(lockY - 22).toFixed(1)} ${(xR + 10).toFixed(1)},${(lockY - 4).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="${(xL + wDL - 18).toFixed(1)}" y1="${(lockY - 22).toFixed(1)}" x2="${(xL + wDL - 10).toFixed(1)}" y2="${(lockY - 4).toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="${xL}" y="${(yTop + hDoor + 24).toFixed(1)}" width="${wDL.toFixed(1)}" height="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimV(xL - 18, yTop, yTop + hDoor, '1240', p, -8, p.dimCyan, 7.8, xL)}
      ${svgDimH(xL, xL + wDL, yTop + hDoor + 14, '360', p, 9, p.dimCyan, 7.6, yTop + hDoor)}

      <!-- CỬA PHẢI (exact PDF p.48: Gân tăng cường, 760, thickness strip 15) -->
      <text x="${(xR + wDR / 2).toFixed(1)}" y="${yTop - 22}" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">CỬA PHẢI</text>
      <text x="${(xR + wDR / 2).toFixed(1)}" y="${yTop - 10}" fill="${p.ink}" font-size="7.2" text-anchor="middle">(-2x790x1270 : 1cánh/tủ)</text>
      <rect x="${xR.toFixed(1)}" y="${yTop}" width="${wDR.toFixed(1)}" height="${hDoor.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${(xR + 6).toFixed(1)}" y="${(yTop + 56).toFixed(1)}" width="${(wDR - 12).toFixed(1)}" height="21" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xR + 6).toFixed(1)}" y1="${(yTop + 60).toFixed(1)}" x2="${(xR + wDR - 6).toFixed(1)}" y2="${(yTop + 60).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="3,2"/>
      <line x1="${(xR + 6).toFixed(1)}" y1="${(yTop + 73).toFixed(1)}" x2="${(xR + wDR - 6).toFixed(1)}" y2="${(yTop + 73).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="3,2"/>
      <rect x="${(xR + 6).toFixed(1)}" y="${(yTop + hDoor - 86).toFixed(1)}" width="${(wDR - 12).toFixed(1)}" height="21" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xR + 6).toFixed(1)}" y1="${(yTop + hDoor - 82).toFixed(1)}" x2="${(xR + wDR - 6).toFixed(1)}" y2="${(yTop + hDoor - 82).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="3,2"/>
      <line x1="${(xR + 6).toFixed(1)}" y1="${(yTop + hDoor - 69).toFixed(1)}" x2="${(xR + wDR - 6).toFixed(1)}" y2="${(yTop + hDoor - 69).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65" stroke-dasharray="3,2"/>
      <polyline points="${(xR + 50).toFixed(1)},${(yTop + 66).toFixed(1)} ${(xR + 74).toFixed(1)},${(yTop + 104).toFixed(1)} ${(xR + wDR - 48).toFixed(1)},${(yTop + 104).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>
      <text x="${(xR + 78).toFixed(1)}" y="${(yTop + 100).toFixed(1)}" fill="${p.ink}" font-size="7.4" font-weight="600" text-anchor="start">Gân tăng cường</text>
      <circle cx="${(xR + 10).toFixed(1)}" cy="${lockY.toFixed(1)}" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${(xR + 4).toFixed(1)}" y1="${lockY.toFixed(1)}" x2="${(xR + 16).toFixed(1)}" y2="${lockY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <line x1="${(xR + 10).toFixed(1)}" y1="${(lockY - 6).toFixed(1)}" x2="${(xR + 10).toFixed(1)}" y2="${(lockY + 6).toFixed(1)}" stroke="${p.ink}" stroke-width="0.55"/>
      <rect x="${xR.toFixed(1)}" y="${(yTop + hDoor + 24).toFixed(1)}" width="${wDR.toFixed(1)}" height="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimH(xR, xR + wDR, yTop + hDoor + 14, '760', p, 9, p.dimCyan, 7.6, yTop + hDoor)}
      ${svgDimV(xR + wDR + 12, yTop + hDoor + 24, yTop + hDoor + 29.5, '15', p, 6, p.dimCyan, 6.2, xR + wDR)}
    </g>
  `;

  const xIR = 682, yIR = 98;
  const wIR = 730 * scD, hIR = 1200 * scD;
  const yH1 = yIR + 143 * scD;
  const yMid = yIR + (143 + 457) * scD;
  const yH2 = yIR + (1200 - 143) * scD;
  const innerRightDoor = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xIR + wIR / 2).toFixed(1)}" y="${yIR - 24}" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">CỬA TRONG PHẢI</text>
      <text x="${(xIR + wIR / 2).toFixed(1)}" y="${yIR - 12}" fill="${p.ink}" font-size="7.2" text-anchor="middle">(-2x760x1220 : 1cánh/tủ)</text>
      <rect x="${xIR}" y="${yIR}" width="${wIR.toFixed(1)}" height="${hIR.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <circle cx="${(xIR + 8).toFixed(1)}" cy="${yH1.toFixed(1)}" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <line x1="${xIR + 3}" y1="${yH1.toFixed(1)}" x2="${xIR + 13}" y2="${yH1.toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
      <line x1="${xIR + 8}" y1="${(yH1 - 5).toFixed(1)}" x2="${xIR + 8}" y2="${(yH1 + 5).toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
      ${svgDimH(xIR, xIR + 14, yIR + 14, '50', p, -3, p.dimCyan, 6.2)}
      ${svgDimH(xIR + 8, xIR + 14, yIR + 26, '23', p, -3, p.dimCyan, 6.2)}
      <circle cx="${(xIR + 8).toFixed(1)}" cy="${yH2.toFixed(1)}" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <line x1="${xIR + 3}" y1="${yH2.toFixed(1)}" x2="${xIR + 13}" y2="${yH2.toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
      <line x1="${xIR + 8}" y1="${(yH2 - 5).toFixed(1)}" x2="${xIR + 8}" y2="${(yH2 + 5).toFixed(1)}" stroke="${p.ink}" stroke-width="0.5"/>
      ${svgDimV(xIR + 26, yH2 - 12, yH2, '25', p, 5, p.dimCyan, 6.2)}
      ${svgDimV(xIR + 26, yH2, yH2 + 12, '25', p, 5, p.dimCyan, 6.2)}
      ${svgDimH(xIR, xIR + wIR, yH1 + 10, '730', p, -3, p.dimCyan, 6.6)}
      ${svgDimH(xIR, xIR + wIR / 2, yH1 + 24, '365', p, -3, p.dimCyan, 6.6)}
      ${svgDimH(xIR + wIR / 2, xIR + wIR, yH1 + 24, '365', p, -3, p.dimCyan, 6.6)}
      <rect x="${(xIR + wIR / 2 - 11).toFixed(1)}" y="${(yIR + 74).toFixed(1)}" width="22" height="36" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <rect x="${(xIR + wIR / 2 - 6).toFixed(1)}" y="${(yIR + 84).toFixed(1)}" width="12" height="14" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
      ${svgLeaderCallout(xIR + wIR / 2 + 24, yIR + 132, xIR + wIR / 2 + 4, yIR + 104, 'Lỗ Theo kích thước', p, { dir: -1, fontSize: 7.0, bold: false, shelfW: 84, subText: 'Aptamat tổng' })}
      <line x1="${xIR + 18}" y1="${(yMid - 28).toFixed(1)}" x2="${xIR + 18}" y2="${(yMid + 24).toFixed(1)}" stroke="${p.ink}" stroke-width="1.0"/>
      <circle cx="${(xIR + 4).toFixed(1)}" cy="${yMid.toFixed(1)}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimH(xIR, xIR + 18, yMid - 34, '60', p, -3, p.dimCyan, 6.2)}
      ${svgDimH(xIR, xIR + 5, yMid + 12, '10', p, -3, p.dimCyan, 6.0)}
      ${svgLeaderCallout(xIR + 20, yMid + 10, xIR + 5, yMid + 2, 'Khoan lỗ lắp niêm chì Φ3', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 94 })}
      ${[0, 1, 2, 3].map((k) => {
        const cx = xIR + 24 + k * (183 * scD);
        return `<rect x="${(cx - 6).toFixed(1)}" y="${(yIR + 232).toFixed(1)}" width="12" height="18" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>`;
      }).join('')}
      ${svgDimChainH(xIR + 24, [183, 183, 183], scD, yIR + 218, p, { showTotal: false, extFromY: yIR + 232, labelDir: -1, fontSize: 6.4 })}
      ${svgLeaderCallout(xIR + wIR - 50, yIR + 272, xIR + 24 + 3 * (183 * scD), yIR + 248, '4Lỗ Theo kích thước', p, { dir: -1, fontSize: 7.0, bold: false, shelfW: 92, subText: 'Aptamat xuất tuyến' })}
      ${[yH1, yMid, yH2].map((hy) => `<rect x="${(xIR + wIR - 5).toFixed(1)}" y="${(hy - 8).toFixed(1)}" width="5" height="16" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>`).join('')}
      ${svgDimH(xIR, xIR + wIR, yIR + hIR + 16, '730', p, 10, p.dimCyan, 7.6, yIR + hIR)}
      ${svgDimV(xIR - 36, yIR, yIR + hIR, '1200', p, -7, p.dimCyan, 7.6, xIR)}
      ${svgDimV(xIR - 18, yIR, yH1, '143', p, -6, p.dimCyan, 6.8, xIR)}
      ${svgDimV(xIR - 18, yH1, yH2, '914', p, -6, p.dimCyan, 7.2, xIR)}
      ${svgDimV(xIR - 18, yH2, yIR + hIR, '143', p, -6, p.dimCyan, 6.8, xIR)}
      ${svgDimV(xIR + wIR + 16, yIR, yH1, '143', p, 8, p.dimCyan, 6.8, xIR + wIR)}
      ${svgDimV(xIR + wIR + 16, yH1, yMid, '457', p, 8, p.dimCyan, 7.0, xIR + wIR)}
      ${svgDimV(xIR + wIR + 16, yMid, yH2, '457', p, 8, p.dimCyan, 7.0, xIR + wIR)}
      ${svgDimV(xIR + wIR + 16, yH2, yIR + hIR, '143', p, 8, p.dimCyan, 6.8, xIR + wIR)}
    </g>
  `;

  const xN = 972, yN = 96;
  const scN = 0.285;
  const wN = 510 * scN, hN = 1300 * scN;
  const xPeak1 = xN + 255 * scN * 0.94;
  const xPeak2 = xPeak1 + 150 * scN * 0.94;
  const roofDetail = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xN + wN / 2).toFixed(1)}" y="${yN - 34}" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle" text-decoration="underline">NÓC TỦ</text>
      <text x="${(xN + wN / 2).toFixed(1)}" y="${yN - 22}" fill="${p.ink}" font-size="7.2" text-anchor="middle">(Tôn 2mm : 1cái/tủ)</text>
      <polygon points="${xN},${yN + 29} ${xN},${yN + 14} ${xPeak1.toFixed(1)},${yN} ${xPeak2.toFixed(1)},${yN} ${(xN + wN).toFixed(1)},${yN + 14} ${(xN + wN).toFixed(1)},${yN + 29}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.35"/>
      <line x1="${(xN + wN - 17).toFixed(1)}" y1="${yN + 7}" x2="${(xN + wN - 17).toFixed(1)}" y2="${yN + 29}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${((xN + xPeak1) / 2 - 4).toFixed(1)}" y="${yN + 2}" fill="${p.dimCyan}" font-size="6.4" font-weight="600" text-anchor="middle" transform="rotate(-12 ${((xN + xPeak1) / 2).toFixed(1)} ${yN + 2})">255</text>
      ${svgDimH(xPeak1, xPeak2, yN - 8, '150', p, -3, p.dimCyan, 6.4, yN)}
      <text x="${((xPeak2 + xN + wN) / 2 + 6).toFixed(1)}" y="${yN + 2}" fill="${p.dimCyan}" font-size="6.4" font-weight="600" text-anchor="middle" transform="rotate(24 ${((xPeak2 + xN + wN) / 2 + 6).toFixed(1)} ${yN + 2})">121</text>
      ${svgDimV(xN - 14, yN + 14, yN + 29, '50', p, -5, p.dimCyan, 6.4, xN)}
      ${svgDimV(xN + wN - 24, yN + 7, yN + 29, '77', p, -4, p.dimCyan, 6.2)}
      ${svgDimH(xN + wN - 17, xN + wN, yN + 41, '60', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(xN + wN + 14, yN + 14, yN + 29, '50', p, 6, p.dimCyan, 6.4, xN + wN)}
      ${svgDimV(xN + wN + 28, yN, yN + 29, '100', p, 7, p.dimCyan, 6.6, xN + wN)}
      ${svgLeaderCallout(xN + 56, yN + 40, xN + wN - 17, yN + 18, 'Gân tăng cường', p, { dir: -1, fontSize: 7.0, bold: false, shelfW: 54 })}
      ${svgDimH(xN, xN + wN, yN + 54, '510', p, -3, p.dimCyan, 7.2, yN + 29)}
      <rect x="${xN}" y="${yN + 70}" width="${wN.toFixed(1)}" height="${hN.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="${xPeak1.toFixed(1)}" y1="${yN + 70}" x2="${xPeak1.toFixed(1)}" y2="${(yN + 70 + hN).toFixed(1)}" stroke="${p.ink}" stroke-width="0.95"/>
      <line x1="${xPeak2.toFixed(1)}" y1="${yN + 70}" x2="${xPeak2.toFixed(1)}" y2="${(yN + 70 + hN).toFixed(1)}" stroke="${p.ink}" stroke-width="0.95"/>
      ${[350, 650, 950].map((m) => `<line x1="${xN}" y1="${(yN + 70 + m * scN).toFixed(1)}" x2="${(xN + wN).toFixed(1)}" y2="${(yN + 70 + m * scN).toFixed(1)}" stroke="${p.ink}" stroke-width="0.85" stroke-dasharray="4,2"/>`).join('')}
      ${svgDimV(xN - 18, yN + 70, yN + 70 + hN, '1300', p, -7, p.dimCyan, 7.6, xN)}
      ${svgDimV(xN + wN + 16, yN + 70, yN + 70 + 350 * scN, '350', p, 8, p.dimCyan, 7.0, xN + wN)}
      ${svgDimV(xN + wN + 16, yN + 70 + 350 * scN, yN + 70 + 650 * scN, '300', p, 8, p.dimCyan, 7.0, xN + wN)}
      ${svgDimV(xN + wN + 16, yN + 70 + 650 * scN, yN + 70 + 950 * scN, '300', p, 8, p.dimCyan, 7.0, xN + wN)}
      ${svgDimV(xN + wN + 16, yN + 70 + 950 * scN, yN + 70 + hN, '350', p, 8, p.dimCyan, 7.0, xN + wN)}
    </g>
  `;

  const hwDetails = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <g transform="translate(72, 488)">
        <text x="58" y="0" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle" text-decoration="underline">Bách treo tủ</text>
        <text x="58" y="10" fill="${p.ink}" font-size="6.8" text-anchor="middle">(-4x200x225: 4cái/tủ)</text>
        <rect x="14" y="28" width="64" height="36" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="14" y1="35" x2="78" y2="35" stroke="${p.ink}" stroke-width="0.7"/>
        <line x1="14" y1="57" x2="78" y2="57" stroke="${p.ink}" stroke-width="0.7"/>
        <path d="M 32,46 A 4,4 0 0,1 36,42 L 42,42 A 5,5 0 0,1 50,42 L 56,42 A 4,4 0 0,1 60,46 A 4,4 0 0,1 56,50 L 50,50 A 5,5 0 0,1 42,50 L 36,50 A 4,4 0 0,1 32,46 Z" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(58, 22, 48, 43, 'Φ40', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 20 })}
        ${svgDimV(4, 41, 51, '22', p, -5, p.dimCyan, 6.2, 14)}
        ${svgDimH(14, 78, 76, '200', p, -3, p.dimCyan, 6.8, 64)}
        <polyline points="104,22 104,35 124,35 124,57 104,57 104,70" fill="none" stroke="${p.ink}" stroke-width="2.0"/>
        ${svgDimH(102, 106, 18, '4', p, -3, p.dimCyan, 6.0)}
        ${svgDimV(132, 22, 35, '20', p, 5, p.dimCyan, 6.0)}
        ${svgDimV(96, 35, 57, '80', p, -5, p.dimCyan, 6.2)}
        ${svgDimH(104, 124, 76, '60', p, -3, p.dimCyan, 6.4, 70)}
      </g>

      <g transform="translate(246, 488)">
        <text x="54" y="0" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle" text-decoration="underline">Tấm phíp định vị thanh cái</text>
        <text x="54" y="10" fill="${p.ink}" font-size="6.8" text-anchor="middle">(-15x150x200: 2Tấm/tủ)</text>
        <rect x="20" y="24" width="60" height="80" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="26" y="76" width="5" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <rect x="44" y="54" width="5" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <rect x="62" y="30" width="5" height="22" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <polyline points="26,38 26,31 33,31" fill="none" stroke="${p.ink}" stroke-width="1.4"/>
        <polyline points="66,86 66,93 59,93" fill="none" stroke="${p.ink}" stroke-width="1.4"/>
        ${svgDimH(44, 49, 18, '12', p, -3, p.dimCyan, 6.0, 24)}
        ${svgDimV(38, 54, 76, '62', p, -4, p.dimCyan, 6.0)}
        ${svgDimV(90, 24, 38, '35', p, 6, p.dimCyan, 6.0, 80)}
        ${svgDimV(90, 38, 64, '65', p, 6, p.dimCyan, 6.0, 80)}
        ${svgDimV(90, 64, 90, '65', p, 6, p.dimCyan, 6.0, 80)}
        ${svgDimV(90, 90, 104, '35', p, 6, p.dimCyan, 6.0, 80)}
        ${svgDimChainH(20, [22, 53, 53, 22], 60 / 150, 114, p, { showTotal: false, extFromY: 104, labelDir: -1, fontSize: 5.8 })}
      </g>

      <g transform="translate(414, 488)">
        <text x="64" y="0" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle" text-decoration="underline">Tấm gỗ lắp đồng hồ, công tơ</text>
        <text x="64" y="10" fill="${p.ink}" font-size="6.8" text-anchor="middle">(-15x394x500: 1Tấm/tủ)</text>
        <rect x="12" y="34" width="104" height="128" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        ${[[31, 60], [97, 60], [31, 130], [97, 130]].map(([hx, hy]) => `
          <circle cx="${hx}" cy="${hy}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
          <line x1="${hx - 6}" y1="${hy}" x2="${hx + 6}" y2="${hy}" stroke="${p.ink}" stroke-width="0.5"/>
          <line x1="${hx}" y1="${hy - 6}" x2="${hx}" y2="${hy + 6}" stroke="${p.ink}" stroke-width="0.5"/>
        `).join('')}
        ${svgDimChainH(12, [72, 250, 72], 104 / 394, 24, p, { showTotal: false, extFromY: 34, labelDir: -1, fontSize: 6.4 })}
        ${svgDimV(126, 34, 60, '100', p, 7, p.dimCyan, 6.4, 116)}
        ${svgDimV(126, 60, 130, '250', p, 7, p.dimCyan, 6.4, 116)}
        ${svgDimV(126, 130, 162, '100', p, 7, p.dimCyan, 6.4, 116)}
      </g>

      <g transform="translate(612, 488)">
        <text x="58" y="0" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle" text-decoration="underline">Tấm gỗ lắp TI</text>
        <text x="58" y="10" fill="${p.ink}" font-size="6.8" text-anchor="middle">(-15x394x190: 1Tấm/tủ)</text>
        <rect x="8" y="26" width="102" height="50" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        ${[[14, 32], [104, 32], [14, 70], [104, 70]].map(([hx, hy]) => `
          <circle cx="${hx}" cy="${hy}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
          <line x1="${hx - 4.5}" y1="${hy}" x2="${hx + 4.5}" y2="${hy}" stroke="${p.ink}" stroke-width="0.45"/>
          <line x1="${hx}" y1="${hy - 4.5}" x2="${hx}" y2="${hy + 4.5}" stroke="${p.ink}" stroke-width="0.45"/>
        `).join('')}
        ${svgLeaderCallout(34, 52, 16, 68, '4Φ10', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 24 })}
        ${svgDimH(14, 104, 86, '350', p, -3, p.dimCyan, 6.6, 76)}
        ${svgDimH(8, 110, 99, '394', p, -3, p.dimCyan, 6.6, 76)}
        ${svgDimV(118, 32, 70, '150', p, 6, p.dimCyan, 6.4, 110)}
        ${svgDimV(132, 26, 76, '190', p, 6, p.dimCyan, 6.4, 110)}
      </g>

      <g transform="translate(72, 608)">
        <text x="34" y="0" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle" text-decoration="underline">Lề tủ</text>
        <text x="34" y="10" fill="${p.ink}" font-size="6.6" text-anchor="middle">(4bộ/tủ)</text>
        <polyline points="20,24 20,44 30,44 30,66 48,66 48,24" fill="none" stroke="${p.ink}" stroke-width="1.3"/>
        <circle cx="28" cy="52" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgDimH(20, 48, 20, '38', p, -3, p.dimCyan, 6.4, 24)}
        ${svgDimV(10, 24, 44, '20', p, -5, p.dimCyan, 6.2, 20)}
        ${svgDimV(56, 24, 66, '56', p, 6, p.dimCyan, 6.2, 48)}
        ${svgDimH(30, 48, 76, '16', p, -3, p.dimCyan, 6.2, 66)}
        <text x="51" y="42" fill="${p.dimCyan}" font-size="6.0">4</text>

        <text x="128" y="14" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle" text-decoration="underline">Chốt lề tủ</text>
        <text x="128" y="24" fill="${p.ink}" font-size="6.6" text-anchor="middle">(4cái/tủ)</text>
        <polyline points="104,44 138,44 138,54 148,54" fill="none" stroke="${p.ink}" stroke-width="2.0"/>
        ${svgDimH(104, 138, 38, '110', p, -3, p.dimCyan, 6.4, 44)}
        <text x="112" y="57" fill="${p.dimCyan}" font-size="6.4">Φ8</text>
        ${svgDimV(154, 44, 54, '25', p, 6, p.dimCyan, 6.2, 148)}

        <text x="38" y="96" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle" text-decoration="underline">Lề tủ cửa trong</text>
        <text x="38" y="106" fill="${p.ink}" font-size="6.6" text-anchor="middle">(2bộ/tủ)</text>
        <polyline points="24,120 24,138 38,138 38,128 60,128" fill="none" stroke="${p.ink}" stroke-width="1.4"/>
        <circle cx="34" cy="144" r="3.4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        ${svgDimH(28, 52, 118, '35', p, -3, p.dimCyan, 6.2)}
        ${svgDimV(14, 120, 138, '20', p, -5, p.dimCyan, 6.2, 24)}
      </g>

      <g transform="translate(212, 686)">
        <text x="148" y="0" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle" text-decoration="underline">Thanh lắp ATN</text>
        <text x="148" y="11" fill="${p.ink}" font-size="6.8" text-anchor="middle">(L25x3x786 : 4thanh/tủ)</text>
        <rect x="20" y="34" width="244" height="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        <line x1="20" y1="37" x2="264" y2="37" stroke="${p.ink}" stroke-width="0.6"/>
        <circle cx="26" cy="40" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <circle cx="258" cy="40" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgLeaderCallout(44, 24, 26, 39, '2Φ8', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 22 })}
        ${svgDimV(10, 34, 44, '15', p, -5, p.dimCyan, 6.2, 20)}
        ${svgDimH(26, 258, 58, '764', p, -3, p.dimCyan, 6.8, 44)}
        ${svgDimH(20, 264, 72, '786', p, -3, p.dimCyan, 7.0, 44)}

        <g transform="translate(310, 12)">
          <rect x="20" y="12" width="10" height="58" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
          <rect x="16" y="24" width="18" height="34" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
          <rect x="34" y="24" width="28" height="34" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
          <line x1="16" y1="41" x2="62" y2="41" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="3,2"/>
          ${svgDimH(20, 30, 6, 'Φ8.2', p, -3, p.dimCyan, 6.2, 12)}
          <text x="10" y="42" fill="${p.dimCyan}" font-size="6.4" text-anchor="end">Φ14</text>
          ${svgDimH(16, 34, 80, 'Φ16', p, -3, p.dimCyan, 6.2, 70)}
          ${svgDimV(70, 12, 24, '15', p, 6, p.dimCyan, 6.0, 62)}
          ${svgDimV(70, 24, 58, '40', p, 6, p.dimCyan, 6.0, 62)}
          ${svgDimV(70, 58, 70, '15', p, 6, p.dimCyan, 6.0, 62)}
        </g>
      </g>
    </g>
  `;

  const notesRes = svgSampleNotes(
    836, 566, 376,
    (sheet.notes && sheet.notes.length) ? sheet.notes : [
      '1. Cửa trước, cửa trong, nóc đều được làm bằng tole dày 2mm.',
      '2. Toàn bộ vỏ tủ được sơn tĩnh điện.',
      '3. Lỗ lắp niêm chì khoan trên nắp trong của tủ phải phù hợp với lỗ khoan trên thân tủ.',
    ],
    p, 8.0, { heading: 'GHI CHÚ :', italic: false }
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
// TBA-139B: THÂN TỦ, ĐÁY, VÁCH NGĂN, CỬA TRONG BÊN TRÁI (PDF p.49 EXACT FULL SUB-HOLE DIMENSIONS!)
// =========================================================================
function renderTba139B(sheet, catalogMeta, inp, p) {
  const sc = 0.285;
  const x0 = 132, y0 = 148;
  const wBody = 1204 * sc;
  const hBody = 1255 * sc;
  const wLeft = 360 * sc;
  const partW = 40 * sc;
  const wRight = 760 * sc;
  const hTopBand = 102 * sc;

  let ventHoles = '';
  for (let i = 0; i < 23; i++) {
    const hx = x0 + 14 + i * ((wBody - 28) / 22);
    ventHoles += `<circle cx="${hx.toFixed(1)}" cy="${(y0 + 10).toFixed(1)}" r="2.1" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>`;
    if (i < 22) {
      const hx2 = hx + (wBody - 28) / 44;
      ventHoles += `<circle cx="${hx2.toFixed(1)}" cy="${(y0 + 18.5).toFixed(1)}" r="2.1" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>`;
    }
  }
  const slotWallY = [110, 126, 142, 158, 174, 190, 206, 250, 266, 282, 298, 314];
  const wallSlots = slotWallY.map((dy) => `
    <rect x="${(x0 + wLeft + partW + 8).toFixed(1)}" y="${(y0 + dy).toFixed(1)}" width="4" height="8" rx="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>
    <rect x="${(x0 + wBody - 10).toFixed(1)}" y="${(y0 + dy).toFixed(1)}" width="4" height="8" rx="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>
  `).join('');

  const botSlotsL = [0, 1, 2, 3, 4, 5].map((k) => {
    const sx = x0 + 14 + k * ((wLeft - 24) / 5);
    return `<rect x="${(sx - 2.8).toFixed(1)}" y="${(y0 + hBody - 37).toFixed(1)}" width="5.6" height="2.8" rx="1.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>`;
  }).join('');
  const botSlotsR = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const sx = x0 + wLeft + partW + 26 + k * ((wRight - 46) / 7);
    return `<rect x="${(sx - 2.8).toFixed(1)}" y="${(y0 + hBody - 31).toFixed(1)}" width="5.6" height="2.8" rx="1.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>`;
  }).join('');

  const bodyFront = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <line x1="${(x0 + wLeft * 0.5).toFixed(1)}" y1="${y0 - 54}" x2="${(x0 + wLeft * 0.5).toFixed(1)}" y2="${y0 - 40}" stroke="${p.ink}" stroke-width="1.35"/>
      <text x="${(x0 + wLeft * 0.5 - 6).toFixed(1)}" y="${y0 - 44}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="end">A</text>
      <line x1="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y1="${y0 - 54}" x2="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y2="${y0 - 40}" stroke="${p.ink}" stroke-width="1.35"/>
      <text x="${(x0 + wLeft + partW + wRight * 0.5 - 6).toFixed(1)}" y="${y0 - 44}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="end">B</text>

      ${svgDimH(x0 + 14, x0 + wBody - 14, y0 - 52, '22x50=1100', p, -3, p.dimCyan, 7.0, y0)}
      ${svgDimH(x0 + 21, x0 + wBody - 21, y0 - 34, '21x50=1050', p, -3, p.dimCyan, 7.0, y0)}
      ${svgDimH(x0 + 14, x0 + 21, y0 - 20, '25', p, -3, p.dimCyan, 5.8)}
      ${svgDimH(x0 + wBody * 0.56, x0 + wBody * 0.56 + 14, y0 - 12, '50', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(x0 - 14, y0 - 7, y0, '23', p, -5, p.dimCyan, 6.2, x0)}
      ${svgDimV(x0 - 26, y0, y0 + hTopBand, '102', p, -5, p.dimCyan, 6.6, x0)}
      ${svgDimV(x0 + wBody + 12, y0, y0 + 12, '35', p, 6, p.dimCyan, 6.2, x0 + wBody)}

      <rect x="${x0}" y="${y0}" width="${wBody.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="${x0}" y="${y0}" width="${wBody.toFixed(1)}" height="${hTopBand.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      ${ventHoles}
      ${svgLeaderCallout(x0 + 78, y0 - 10, x0 + 60, y0 + 10, '45LỗΦ14', p, { dir: 1, fontSize: 7.0, bold: false, shelfW: 40 })}
      ${svgLeaderCallout(x0 + wBody * 0.64, y0 + 46, x0 + wBody * 0.58, y0 + hTopBand, 'Gờ trên', p, { dir: 1, fontSize: 7.0, bold: false, shelfW: 38 })}
      ${svgDimH(x0 + wBody * 0.50, x0 + wBody * 0.50 + 14, y0 + 42, '50', p, -3, p.dimCyan, 6.2)}

      <rect x="${(x0 + wLeft + 5).toFixed(1)}" y="${(y0 + hTopBand).toFixed(1)}" width="${partW.toFixed(1)}" height="${(hBody - hTopBand).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      ${svgLeaderCallout(x0 + wLeft + partW + 18, y0 + 216, x0 + wLeft + partW, y0 + 190, 'Vách ngăn', p, { dir: 1, fontSize: 7.0, bold: false, shelfW: 44 })}
      ${wallSlots}
      ${svgLeaderCallout(x0 + wBody - 52, y0 + 138, x0 + wBody - 8, y0 + 120, 'LỗΦ8x25', p, { dir: -1, fontSize: 6.8, bold: false, shelfW: 38 })}
      ${svgDimH(x0 + wBody - 10, x0 + wBody, y0 + 162, '17', p, -3, p.dimCyan, 6.0)}
      ${svgDimV(x0 + wBody - 18, y0 + 174, y0 + 190, '35', p, -4, p.dimCyan, 6.0)}
      ${svgDimH(x0 + wLeft + partW + 8, x0 + wBody - 8, y0 + 234, '764', p, -3, p.dimCyan, 7.0)}

      <rect x="${x0 + 5}" y="${(y0 + 106).toFixed(1)}" width="${wLeft.toFixed(1)}" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <circle cx="${(x0 + 20).toFixed(1)}" cy="${(y0 + 108.5).toFixed(1)}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
      <circle cx="${(x0 + wLeft - 10).toFixed(1)}" cy="${(y0 + 108.5).toFixed(1)}" r="1.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
      ${svgLeaderCallout(x0 + 30, y0 + 124, x0 + 20, y0 + 110, '4Φ10', p, { dir: 1, fontSize: 6.6, bold: false, shelfW: 24 })}
      ${svgDimH(x0 + 20, x0 + wLeft - 10, y0 + 138, '250', p, -3, p.dimCyan, 6.6)}

      <rect x="${x0 + 5}" y="${(y0 + 190).toFixed(1)}" width="${wLeft.toFixed(1)}" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      ${svgLeaderCallout(x0 + 44, y0 + 204, x0 + 36, y0 + 195, 'L25x3x398', p, { dir: 1, fontSize: 6.6, bold: false, shelfW: 44 })}
      ${svgDimH(x0 + 10, x0 + wLeft, y0 + 220, '350', p, -3, p.dimCyan, 6.6)}

      ${[y0 + 234, y0 + 276].map((by) => `
        <rect x="${x0 + 5}" y="${by.toFixed(1)}" width="8" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
        <circle cx="${x0 + 9}" cy="${(by + 4.5).toFixed(1)}" r="1.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>
        <rect x="${(x0 + wLeft - 3).toFixed(1)}" y="${by.toFixed(1)}" width="8" height="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
        <circle cx="${(x0 + wLeft + 1).toFixed(1)}" cy="${(by + 4.5).toFixed(1)}" r="1.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.75"/>
      `).join('')}
      ${svgLeaderCallout(x0 + wLeft - 4, y0 + 258, x0 + wLeft + 1, y0 + 240, 'Lỗ M8', p, { dir: -1, fontSize: 6.4, bold: false, shelfW: 28 })}
      ${svgLeaderCallout(x0 + wLeft - 12, y0 + 298, x0 + wLeft + 1, y0 + 282, 'Bách lắp tấm gỗ', p, { dir: -1, fontSize: 6.6, bold: false, shelfW: 62 })}

      <rect x="${x0 + 5}" y="${(y0 + hBody - 40).toFixed(1)}" width="${wLeft.toFixed(1)}" height="6.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      ${botSlotsL}
      ${svgDimChainH(x0 + 8, [60, 45, 60, 45, 60], (wLeft - 8) / 270, y0 + hBody - 48, p, { showTotal: false, extFromY: y0 + hBody - 40, labelDir: -1, fontSize: 5.6 })}
      ${svgLeaderCallout(x0 + 44, y0 + hBody - 16, x0 + 36, y0 + hBody - 36, '6Φ8x20', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 36 })}

      ${svgLeaderCallout(x0 + wLeft + partW + 20, y0 + 286, x0 + wLeft + partW + 6, y0 + 298, 'Gờ giữa', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 34 })}
      <rect x="${(x0 + wLeft + partW + 5).toFixed(1)}" y="${(y0 + hBody - 34).toFixed(1)}" width="${(wRight - 8).toFixed(1)}" height="6.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      ${botSlotsR}
      ${svgDimChainH(x0 + wLeft + partW + 5, [140, 80, 70, 80, 70, 80, 70, 80], (wRight - 14) / 670, y0 + hBody - 42, p, { showTotal: false, extFromY: y0 + hBody - 34, labelDir: -1, fontSize: 5.4 })}
      ${svgLeaderCallout(x0 + wBody - 32, y0 + hBody - 56, x0 + wBody - 16, y0 + hBody - 34, 'L25x3x798', p, { dir: -1, fontSize: 6.8, bold: false, shelfW: 48 })}
      ${svgLeaderCallout(x0 + wLeft + partW + 30, y0 + hBody - 14, x0 + wLeft + partW + 44, y0 + hBody - 28, 'Gờ dưới', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 36 })}
      ${svgLeaderCallout(x0 + wLeft + partW + 132, y0 + hBody - 12, x0 + wLeft + partW + 116, y0 + hBody - 29, '8Φ8x20', p, { dir: 1, fontSize: 6.8, bold: false, shelfW: 36 })}

      ${svgDimV(x0 - 40, y0, y0 + hBody, '1255', p, -7, p.dimCyan, 7.6, x0)}
      ${svgDimV(x0 - 22, y0 + 106, y0 + 190, '300', p, -6, p.dimCyan, 6.6, x0)}
      ${svgDimV(x0 - 22, y0 + 190, y0 + hBody - 40, '575', p, -6, p.dimCyan, 6.6, x0)}
      ${svgDimV(x0 - 10, y0 + 234, y0 + 276, '150', p, -4, p.dimCyan, 6.0, x0)}
      ${svgDimV(x0 - 10, y0 + 276, y0 + hBody - 40, '255', p, -4, p.dimCyan, 6.0, x0)}
      ${svgDimV(x0 - 22, y0 + hBody - 40, y0 + hBody - 6, '130', p, -6, p.dimCyan, 6.4, x0)}
      ${svgDimV(x0 - 38, y0 + hBody - 6, y0 + hBody, '20', p, -5, p.dimCyan, 6.0, x0)}

      ${svgDimH(x0 + 5, x0 + wLeft + 5, y0 + hBody + 15, '360', p, 9, p.dimCyan, 7.4, y0 + hBody)}
      ${svgDimH(x0 + wLeft + 5, x0 + wLeft + partW + 5, y0 + hBody + 15, '40', p, 9, p.dimCyan, 6.8, y0 + hBody)}
      ${svgDimH(x0 + wLeft + partW + 5, x0 + wBody - 5, y0 + hBody + 15, '760', p, 9, p.dimCyan, 7.4, y0 + hBody)}
      <line x1="${(x0 + wLeft * 0.5).toFixed(1)}" y1="${(y0 + hBody + 30).toFixed(1)}" x2="${(x0 + wLeft * 0.5).toFixed(1)}" y2="${(y0 + hBody + 42).toFixed(1)}" stroke="${p.ink}" stroke-width="1.35"/>
      <text x="${(x0 + wLeft * 0.5 - 6).toFixed(1)}" y="${(y0 + hBody + 38).toFixed(1)}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="end">A</text>
      <line x1="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y1="${(y0 + hBody + 30).toFixed(1)}" x2="${(x0 + wLeft + partW + wRight * 0.5).toFixed(1)}" y2="${(y0 + hBody + 42).toFixed(1)}" stroke="${p.ink}" stroke-width="1.35"/>
      <text x="${(x0 + wLeft + partW + wRight * 0.5 - 6).toFixed(1)}" y="${(y0 + hBody + 38).toFixed(1)}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="end">B</text>
    </g>
  `;

  const yBP = 602;
  const botPlanBase = drawBottomGlandPlan(x0, yBP, sc, p, { topLenLabel: '1204' });
  const botPlanExtras = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <circle cx="${(x0 + 440 * sc).toFixed(1)}" cy="${(yBP + 80 * sc).toFixed(1)}" r="4.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <circle cx="${(x0 + 960 * sc).toFixed(1)}" cy="${(yBP + 80 * sc).toFixed(1)}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <circle cx="${(x0 + 1160 * sc).toFixed(1)}" cy="${(yBP + 80 * sc).toFixed(1)}" r="4.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimH(x0 + 440 * sc, x0 + 580 * sc, yBP + 38 * sc, '140', p, -3, p.dimCyan, 6.2)}
      ${svgDimH(x0 + 1020 * sc, x0 + 1160 * sc, yBP + 38 * sc, '140', p, -3, p.dimCyan, 6.2)}
      ${svgLeaderCallout(x0 + 468 * sc, yBP + 150 * sc, x0 + 442 * sc, yBP + 85 * sc, 'Φ35', p, { dir: 1, fontSize: 6.4, bold: false, shelfW: 20 })}
      ${svgLeaderCallout(x0 + 912 * sc, yBP + 44 * sc, x0 + 958 * sc, yBP + 78 * sc, 'Φ14', p, { dir: -1, fontSize: 6.4, bold: false, shelfW: 20 })}
      ${svgLeaderCallout(x0 + 1118 * sc, yBP + 150 * sc, x0 + 1158 * sc, yBP + 85 * sc, 'Φ35', p, { dir: -1, fontSize: 6.4, bold: false, shelfW: 20 })}
      ${svgDimH(x0 + 380 * sc, x0 + 402 * sc, yBP - 8, '12', p, -3, p.dimCyan, 5.8)}
      ${svgDimH(x0 + 4 * sc, x0 + 399 * sc, yBP + 400 * sc - 10, '399', p, -3, p.dimCyan, 6.2)}
      ${svgDimH(x0 + 401 * sc, x0 + 1200 * sc, yBP + 400 * sc - 10, '799', p, -3, p.dimCyan, 6.2)}
    </g>
  `;

  const xIL = 566, yIL = 152;
  const wIL = 340 * sc, hIL = 1200 * sc;
  const yIL1 = yIL + 143 * sc;
  const yILm = yIL + (143 + 457) * sc;
  const yIL2 = yIL + (1200 - 143) * sc;
  const innerLeftDoor = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xIL + wIL / 2).toFixed(1)}" y="${yIL - 24}" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">CỬA TRONG TRÁI</text>
      <text x="${(xIL + wIL / 2).toFixed(1)}" y="${yIL - 12}" fill="${p.ink}" font-size="7.0" text-anchor="middle">(-2x360x1220 : 1cánh/tủ)</text>
      <rect x="${xIL}" y="${yIL}" width="${wIL.toFixed(1)}" height="${hIL.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${(xIL + 16).toFixed(1)}" y="${(yIL + 24).toFixed(1)}" width="22" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${(xIL + 58).toFixed(1)}" y="${(yIL + 24).toFixed(1)}" width="22" height="12" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimV(xIL + 10, yIL, yIL + 24, '90', p, -4, p.dimCyan, 5.8)}
      ${svgDimV(xIL + 10, yIL + 24, yIL + 36, '40', p, -4, p.dimCyan, 5.8)}
      ${svgDimChainH(xIL, [55, 80, 80, 80, 55], wIL / 350, yIL + 48, p, { showTotal: false, extFromY: yIL + 36, labelDir: -1, fontSize: 5.6 })}
      <circle cx="${(xIL + wIL - 8).toFixed(1)}" cy="${yIL1.toFixed(1)}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      ${svgDimH(xIL + wIL - 14, xIL + wIL, yIL + 10, '50', p, -3, p.dimCyan, 5.8)}
      ${svgDimH(xIL + wIL - 14, xIL + wIL - 8, yIL + 20, '23', p, -3, p.dimCyan, 5.8)}
      <circle cx="${(xIL + wIL - 8).toFixed(1)}" cy="${yIL2.toFixed(1)}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      ${svgDimV(xIL + wIL - 18, yIL2 - 10, yIL2, '25', p, -4, p.dimCyan, 5.8)}
      ${svgDimV(xIL + wIL - 18, yIL2, yIL2 + 10, '25', p, -4, p.dimCyan, 5.8)}
      <circle cx="${(xIL + wIL - 5).toFixed(1)}" cy="${yILm.toFixed(1)}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      ${svgDimH(xIL + wIL - 16, xIL + wIL, yILm - 26, '60', p, -3, p.dimCyan, 6.0)}
      <text x="${(xIL + wIL - 8).toFixed(1)}" y="${(yILm + 14).toFixed(1)}" fill="${p.dimCyan}" font-size="5.8">10</text>
      <text x="${(xIL + wIL / 2).toFixed(1)}" y="${(yILm + 4).toFixed(1)}" fill="${p.ink}" font-size="6.4" font-weight="600" text-anchor="middle">Khoan lỗ lắp niêm chì Φ3</text>
      ${svgDimV(xIL - 28, yIL, yIL + hIL, '1200', p, -7, p.dimCyan, 7.2, xIL)}
      ${svgDimV(xIL - 14, yIL, yIL1, '143', p, -5, p.dimCyan, 6.2, xIL)}
      ${svgDimV(xIL - 14, yIL1, yILm, '457', p, -5, p.dimCyan, 6.4, xIL)}
      ${svgDimV(xIL - 14, yILm, yIL2, '457', p, -5, p.dimCyan, 6.4, xIL)}
      ${svgDimV(xIL - 14, yIL2, yIL + hIL, '143', p, -5, p.dimCyan, 6.2, xIL)}
      ${svgDimV(xIL + wIL + 14, yIL, yIL1, '143', p, 6, p.dimCyan, 6.0, xIL + wIL)}
      ${svgDimV(xIL + wIL + 14, yIL1, yIL2, '914', p, 6, p.dimCyan, 6.4, xIL + wIL)}
      ${svgDimV(xIL + wIL + 14, yIL2, yIL + hIL, '143', p, 6, p.dimCyan, 6.0, xIL + wIL)}
      ${svgDimV(xIL + wIL + 28, yIL, yIL + 333 * sc, '333', p, 6, p.dimCyan, 6.2)}
      ${svgDimV(xIL + wIL + 28, yIL + 333 * sc, yIL + (333 + 565) * sc, '565', p, 6, p.dimCyan, 6.2)}
      ${svgDimH(xIL, xIL + wIL, yIL + hIL + 15, '340', p, 9, p.dimCyan, 7.4, yIL + hIL)}

      <rect x="${(xIL + wIL + 48).toFixed(1)}" y="${yIL}" width="4" height="${hIL.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <path d="M ${(xIL + wIL + 52).toFixed(1)},${(yIL + 510 * sc).toFixed(1)} l 10,12 l 0,28 l -10,12" fill="none" stroke="${p.ink}" stroke-width="1.15"/>
      ${svgDimH(xIL + wIL + 48, xIL + wIL + 52, yIL - 8, '10', p, -3, p.dimCyan, 6.0)}
      ${svgDimV(xIL + wIL + 68, yIL, yIL + 510 * sc, '510', p, 6, p.dimCyan, 6.2)}
      ${svgDimV(xIL + wIL + 68, yIL + 510 * sc, yIL + 550 * sc, '40', p, 6, p.dimCyan, 5.8)}
      ${svgDimV(xIL + wIL + 68, yIL + 550 * sc, yIL + 650 * sc, '100', p, 6, p.dimCyan, 6.0)}
      ${svgDimV(xIL + wIL + 68, yIL + 650 * sc, yIL + 690 * sc, '40', p, 6, p.dimCyan, 5.8)}
      ${svgDimV(xIL + wIL + 84, yIL, yIL + hIL, '1200', p, 6, p.dimCyan, 6.8)}
      <text x="${(xIL + wIL + 62).toFixed(1)}" y="${(yIL + hIL * 0.80).toFixed(1)}" fill="${p.ink}" font-size="6.8" transform="rotate(-90 ${(xIL + wIL + 62).toFixed(1)} ${(yIL + hIL * 0.80).toFixed(1)})">Hàn điện h=6mm</text>

      <g transform="translate(${xIL + 132}, 548)">
        <rect x="0" y="10" width="22" height="18" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        <circle cx="11" cy="19" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgDimH(0, 22, 4, '65', p, -3, p.dimCyan, 6.4, 10)}
        <rect x="52" y="10" width="16" height="18" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        ${svgDimH(44, 68, 4, '40', p, -3, p.dimCyan, 6.4, 10)}
        ${svgDimV(76, 10, 28, '50', p, 6, p.dimCyan, 6.4, 68)}
        ${svgLeaderCallout(34, 46, 52, 26, 'Đai ốc M6, hàn điện h=6mm', p, { dir: -1, fontSize: 6.8, bold: false, shelfW: 112 })}
        <circle cx="28" cy="64" r="11" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <text x="28" y="67.5" fill="${p.ink}" font-size="8.0" font-weight="600" text-anchor="middle">9d</text>
      </g>
    </g>
  `;

  const xA = 812, xB = 1052, ySec = 114;
  const dB = 400 * sc;
  const hRoofS = 102 * sc;
  const yBS = ySec + hRoofS;
  const yBotS = yBS + hBody;
  const sections139B = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${(xA + dB / 2).toFixed(1)}" y="${ySec - 32}" fill="${p.ink}" font-size="9.4" font-weight="800" text-anchor="middle" text-decoration="underline">A-A</text>
      <polygon points="${xA},${yBS} ${xA},${ySec + 10} ${(xA + 200 * sc).toFixed(1)},${ySec} ${(xA + 350 * sc).toFixed(1)},${ySec} ${(xA + dB).toFixed(1)},${ySec + 10} ${(xA + dB).toFixed(1)},${yBS}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.3"/>
      <rect x="${xA}" y="${yBS.toFixed(1)}" width="${dB.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${xA - 16}" y="${(yBS + 54).toFixed(1)}" width="16" height="24" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${xA - 16}" y="${(yBotS - 72).toFixed(1)}" width="16" height="24" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${(xA + 8).toFixed(1)}" y="${(yBS + 8).toFixed(1)}" width="32" height="24" rx="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${(xA + dB - 28).toFixed(1)}" y1="${(yBS + 24).toFixed(1)}" x2="${(xA + dB - 28).toFixed(1)}" y2="${(yBotS - 6).toFixed(1)}" stroke="${p.ink}" stroke-width="1.05"/>
      <path d="M ${(xA + dB - 28).toFixed(1)},${(yBS + 178).toFixed(1)} l 14,10 l 0,24 l -14,10" fill="none" stroke="${p.ink}" stroke-width="1.1"/>
      <polyline points="${xA + 52},${yBS + 100} ${xA + 60},${yBS + 100} ${xA + 60},${yBS + 92}" fill="none" stroke="${p.ink}" stroke-width="1.2"/>
      <polyline points="${xA + 52},${yBS + 190} ${xA + 60},${yBS + 190} ${xA + 60},${yBS + 182}" fill="none" stroke="${p.ink}" stroke-width="1.2"/>
      ${svgDimChainH(xA, [200, 150, 50], sc, ySec - 12, p, { showTotal: false, extFromY: ySec + 10, labelDir: -1, fontSize: 6.4 })}
      ${svgDimH(xA + 8, xA + 40, yBS + 4, '120', p, -3, p.dimCyan, 6.0)}
      ${svgDimV(xA + 46, yBS + 8, yBS + 32, '100', p, 5, p.dimCyan, 6.0)}
      ${svgDimV(xA - 22, yBS + 54, yBS + 78, '88', p, -5, p.dimCyan, 6.0)}
      ${svgDimH(xA - 16, xA, yBS + 88, '60', p, -3, p.dimCyan, 6.2)}
      ${svgDimH(xA, xA + 60, yBS + 114, '220', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(xA + 48, yBS + 100, yBS + 190, '360', p, -5, p.dimCyan, 6.2)}
      ${svgDimV(xA + 48, yBS + 190, yBS + 248, '210', p, -5, p.dimCyan, 6.2)}
      ${svgDimV(xA + 48, yBS + 248, yBotS - 36, '290', p, -5, p.dimCyan, 6.2)}
      ${svgDimH(xA + dB - 28, xA + dB - 14, yBS + 174, '45', p, -3, p.dimCyan, 6.0)}
      ${svgDimV(xA + dB - 6, yBS + 188, yBS + 212, '100', p, 4, p.dimCyan, 5.8)}
      ${svgDimH(xA, xA + 28, yBotS - 18, '95', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(xA + 38, yBotS - 36, yBotS, '135', p, 5, p.dimCyan, 6.0)}
      ${svgDimH(xA + dB - 24, xA + dB, yBotS - 18, '75', p, -3, p.dimCyan, 6.0)}
      ${svgDimV(xA + dB + 14, ySec, yBS, '102', p, 6, p.dimCyan, 6.2, xA + dB)}
      ${svgDimV(xA + dB + 14, yBS, yBotS, '1255', p, 6, p.dimCyan, 7.0, xA + dB)}
      ${svgLeaderCallout(xA + 40, yBotS + 20, xA + 52, yBotS, 'Đáy tủ', p, { dir: -1, fontSize: 7.0, bold: false, shelfW: 32 })}

      <text x="${(xB + dB / 2).toFixed(1)}" y="${ySec - 32}" fill="${p.ink}" font-size="9.4" font-weight="800" text-anchor="middle" text-decoration="underline">B-B</text>
      <polygon points="${xB},${yBS} ${xB},${ySec + 10} ${(xB + 200 * sc).toFixed(1)},${ySec} ${(xB + 350 * sc).toFixed(1)},${ySec} ${(xB + dB).toFixed(1)},${ySec + 10} ${(xB + dB).toFixed(1)},${yBS}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.3"/>
      <rect x="${xB}" y="${yBS.toFixed(1)}" width="${dB.toFixed(1)}" height="${hBody.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${xB - 16}" y="${(yBS + 54).toFixed(1)}" width="16" height="24" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${xB - 16}" y="${(yBotS - 72).toFixed(1)}" width="16" height="24" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${(xB + 50).toFixed(1)}" y="${(yBS + 62).toFixed(1)}" width="10" height="82" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <rect x="${(xB + 58).toFixed(1)}" y="${(yBS + 210).toFixed(1)}" width="10" height="82" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
      <line x1="${(xB + dB - 28).toFixed(1)}" y1="${(yBS + 24).toFixed(1)}" x2="${(xB + dB - 28).toFixed(1)}" y2="${(yBotS - 6).toFixed(1)}" stroke="${p.ink}" stroke-width="1.05"/>
      <path d="M ${(xB + dB - 28).toFixed(1)},${(yBS + 178).toFixed(1)} l 14,10 l 0,24 l -14,10" fill="none" stroke="${p.ink}" stroke-width="1.1"/>
      ${svgDimChainH(xB, [200, 150, 50], sc, ySec - 12, p, { showTotal: false, extFromY: ySec + 10, labelDir: -1, fontSize: 6.4 })}
      <text x="${(xB + 46).toFixed(1)}" y="${(yBS + 30).toFixed(1)}" fill="${p.ink}" font-size="6.4" text-anchor="middle">Thanh gá</text>
      <text x="${(xB + 46).toFixed(1)}" y="${(yBS + 39).toFixed(1)}" fill="${p.ink}" font-size="6.4" text-anchor="middle">Thanh lắp</text>
      <text x="${(xB + 46).toFixed(1)}" y="${(yBS + 48).toFixed(1)}" fill="${p.ink}" font-size="6.4" text-anchor="middle">ATM tổng</text>
      ${svgDimH(xB, xB + 55, yBS + 78, '208', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(xB + 70, yBS + 62, yBS + 144, '290', p, 5, p.dimCyan, 6.2)}
      ${svgDimV(xB + 70, yBS + 144, yBS + 210, '235', p, 5, p.dimCyan, 6.2)}
      ${svgDimH(xB, xB + 63, yBS + 224, '238', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(xB + 78, yBS + 210, yBS + 292, '290', p, 5, p.dimCyan, 6.2)}
      ${svgDimV(xB - 34, ySec, yBotS, '1400', p, -7, p.dimCyan, 7.2, xB)}
      ${svgDimV(xB - 20, yBS + 66, yBotS - 60, '760', p, -6, p.dimCyan, 6.8, xB - 16)}
      ${svgDimV(xB - 20, yBotS - 60, yBotS, '200', p, -6, p.dimCyan, 6.6, xB - 16)}
      ${svgDimH(xB, xB + 40, yBotS - 18, '140', p, -3, p.dimCyan, 6.2)}
      ${svgDimV(xB + 50, yBotS - 30, yBotS, '100', p, 4, p.dimCyan, 5.8)}
      ${svgDimV(xB + 64, yBotS - 52, yBotS, '185', p, 4, p.dimCyan, 5.8)}
      ${svgDimH(xB + dB - 28, xB + dB, yBotS - 18, '92', p, -3, p.dimCyan, 6.2)}
      ${svgDimH(xB, xB + dB, yBotS + 16, '400', p, 9, p.dimCyan, 7.4, yBotS)}
      ${svgDimV(xB + dB + 14, ySec, yBS, '100', p, 6, p.dimCyan, 6.2, xB + dB)}
      ${svgDimV(xB + dB + 14, yBS, yBotS, '1057', p, 6, p.dimCyan, 7.0, xB + dB)}
      ${svgDimH(xB + dB, xB + dB + 8, yBotS + 16, '15', p, 9, p.dimCyan, 6.0, yBotS)}
    </g>
  `;

  const notesRes = svgSampleNotes(
    836, 566, 376,
    (sheet.notes && sheet.notes.length) ? sheet.notes : ['1. Vỏ tủ được làm bằng tole dày 2mm.', '2. Toàn bộ vỏ tủ được sơn tĩnh điện.'],
    p, 8.2, { heading: 'GHI CHÚ :', italic: false }
  );

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + bodyFront + botPlanBase + botPlanExtras + innerLeftDoor + sections139B + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p),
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
