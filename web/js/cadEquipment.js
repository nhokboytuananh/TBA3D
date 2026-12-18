/**
 * SubstationCAD 3D — Authentic Technical CAD Equipment & Hardware Drawing Primitives
 * Renders real field-equipment geometry (3-phase oil-immersed MBA, outdoor pillar LV cabinet,
 * FCO cutout, ribbed LA/CSV surge arrester, ceramic pin/suspension insulators, tapered BTLT pole,
 * lattice steel tower, MCCB, window CT, 3-phase electronic meter, slotted steel holes)
 * using crisp TCVN line-weight hierarchy — 100% legible in B&W A3 technical printouts.
 */

import { LW, esc } from './cadCore.js';

/**
 * Realistic 3-Phase Oil-Immersed Distribution Transformer (MBA dầu 3 pha) — Front Elevation.
 * Features: corrugated/finned radiator walls on both sides, bolted tank lid, 3 tall ribbed HV bushings
 * + 4 shorter LV bushings with sheds & terminal clamps, off-circuit tap changer knob, lifting lugs,
 * nameplate, oil drain valve, and steel base channels (optional conservator tank only when opts.conservator).
 */
export function drawRealisticMbaFront(cx, botY, w, h, p, opts = {}) {
  const tankW = w * 0.72;
  const finW = w * 0.14;
  const baseH = Math.max(4.5, h * 0.08);
  const lidH = Math.max(4, h * 0.075);
  const tankH = h - baseH - lidH;
  const tankTopY = botY - baseH - tankH;
  const lidTopY = tankTopY - lidH;
  const xL = cx - tankW / 2;
  const xR = cx + tankW / 2;
  const finCount = Math.max(4, Math.min(8, Math.round(tankH / 7.5)));
  const finStep = (tankH - 8) / finCount;

  // Corrugated / finned radiator banks (left & right)
  let fins = '';
  for (let i = 0; i < finCount; i++) {
    const fy = tankTopY + 4 + i * finStep;
    const fh = Math.max(2.4, finStep * 0.56);
    fins += `
      <rect x="${(xL - finW).toFixed(1)}" y="${fy.toFixed(1)}" width="${finW.toFixed(1)}" height="${fh.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <rect x="${xR.toFixed(1)}" y="${fy.toFixed(1)}" width="${finW.toFixed(1)}" height="${fh.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
    `;
  }
  // Vertical cooling rib lines across main front face (subtle corrugated wall look)
  const ribN = Math.max(5, Math.round(tankW / 10));
  let ribs = '';
  for (let i = 1; i < ribN; i++) {
    const rx = xL + (tankW * i) / ribN;
    ribs += `<line x1="${rx.toFixed(1)}" y1="${(tankTopY + 2).toFixed(1)}" x2="${rx.toFixed(1)}" y2="${(botY - baseH - 2).toFixed(1)}" stroke="${p.inkMid}" stroke-width="0.72"/>`;
  }

  // 3 Tall Ribbed HV Bushings (Pha A, B, C)
  const hvH = Math.max(18, h * 0.36);
  const hvXs = [cx - tankW * 0.28, cx, cx + tankW * 0.28];
  const hvBushings = hvXs.map((bx) => {
    const sheds = [0.22, 0.42, 0.62, 0.80].map((f) => {
      const sy = lidTopY - hvH * f;
      return `<line x1="${(bx - 4.8).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(bx + 4.8).toFixed(1)}" y2="${sy.toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>`;
    }).join('');
    return `
      <rect x="${(bx - 3.6).toFixed(1)}" y="${(lidTopY - 3).toFixed(1)}" width="7.2" height="3" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="${(bx - 2.3).toFixed(1)}" y="${(lidTopY - hvH).toFixed(1)}" width="4.6" height="${(hvH - 3).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      ${sheds}
      <line x1="${bx.toFixed(1)}" y1="${(lidTopY - hvH).toFixed(1)}" x2="${bx.toFixed(1)}" y2="${(lidTopY - hvH - 5).toFixed(1)}" stroke="${p.ink}" stroke-width="1.4"/>
      <circle cx="${bx.toFixed(1)}" cy="${(lidTopY - hvH - 5).toFixed(1)}" r="1.8" fill="${p.ink}"/>
    `;
  }).join('');

  // 4 Shorter Ribbed LV Bushings (a, b, c, n) slightly offset behind/between HV
  const lvH = Math.max(9, h * 0.16);
  const lvXs = [cx - tankW * 0.37, cx - tankW * 0.14, cx + tankW * 0.14, cx + tankW * 0.37];
  const lvBushings = opts.hideLvBushings ? '' : lvXs.map((bx) => `
    <rect x="${(bx - 1.7).toFixed(1)}" y="${(lidTopY - lvH).toFixed(1)}" width="3.4" height="${lvH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.8"/>
    <line x1="${(bx - 3.2).toFixed(1)}" y1="${(lidTopY - lvH * 0.45).toFixed(1)}" x2="${(bx + 3.2).toFixed(1)}" y2="${(lidTopY - lvH * 0.45).toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>
    <line x1="${(bx - 3.2).toFixed(1)}" y1="${(lidTopY - lvH * 0.78).toFixed(1)}" x2="${(bx + 3.2).toFixed(1)}" y2="${(lidTopY - lvH * 0.78).toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>
    <circle cx="${bx.toFixed(1)}" cy="${(lidTopY - lvH - 1.5).toFixed(1)}" r="1.2" fill="${p.ink}"/>
  `).join('');

  // Lifting lugs on lid corners + tap changer knob + drain valve + nameplate
  const lugs = `
    <path d="M ${(xL + 4).toFixed(1)},${lidTopY.toFixed(1)} L ${(xL + 6).toFixed(1)},${(lidTopY - 5).toFixed(1)} L ${(xL + 10).toFixed(1)},${lidTopY.toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
    <path d="M ${(xR - 10).toFixed(1)},${lidTopY.toFixed(1)} L ${(xR - 6).toFixed(1)},${(lidTopY - 5).toFixed(1)} L ${(xR - 4).toFixed(1)},${lidTopY.toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
    <!-- Tap changer knob -->
    <rect x="${(cx + tankW * 0.14 - 3).toFixed(1)}" y="${(lidTopY - 6).toFixed(1)}" width="6" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.75"/>
    <!-- Oil drain valve bottom right -->
    <rect x="${(xR - 1).toFixed(1)}" y="${(botY - baseH - 7).toFixed(1)}" width="6.5" height="4" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.75"/>
    <line x1="${(xR + 5.5).toFixed(1)}" y1="${(botY - baseH - 9).toFixed(1)}" x2="${(xR + 5.5).toFixed(1)}" y2="${(botY - baseH - 1).toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>
  `;

  // Optional conservator tank (ONLY when opts.conservator === true, e.g. open-type >= 630kVA)
  const cons = opts.conservator ? `
    <rect x="${(xL + 6).toFixed(1)}" y="${(lidTopY - hvH * 0.72).toFixed(1)}" width="${(tankW * 0.56).toFixed(1)}" height="11" rx="5.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <line x1="${(xL + 14).toFixed(1)}" y1="${(lidTopY - hvH * 0.72 + 11).toFixed(1)}" x2="${(xL + 14).toFixed(1)}" y2="${lidTopY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>
    <line x1="${(xL + tankW * 0.48).toFixed(1)}" y1="${(lidTopY - hvH * 0.72 + 11).toFixed(1)}" x2="${(xL + tankW * 0.48).toFixed(1)}" y2="${lidTopY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>
  ` : '';

  const labelSvg = opts.label ? `
    <rect x="${(cx - Math.min(tankW * 0.42, 26)).toFixed(1)}" y="${(tankTopY + tankH * 0.30).toFixed(1)}" width="${Math.min(tankW * 0.84, 52).toFixed(1)}" height="17" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.65"/>
    <text x="${cx.toFixed(1)}" y="${(tankTopY + tankH * 0.30 + 11.5).toFixed(1)}" fill="${p.ink}" font-size="6.8" font-weight="800" text-anchor="middle">${esc(opts.label)}</text>
  ` : '';

  return `
  <g>
    ${fins}
    <!-- Main oil tank -->
    <rect x="${xL.toFixed(1)}" y="${tankTopY.toFixed(1)}" width="${tankW.toFixed(1)}" height="${tankH.toFixed(1)}" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    ${ribs}
    <!-- Bolted lid flange -->
    <rect x="${(xL - 3.5).toFixed(1)}" y="${lidTopY.toFixed(1)}" width="${(tankW + 7).toFixed(1)}" height="${lidH.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
    <!-- Base channels / skids -->
    <rect x="${(xL - 4).toFixed(1)}" y="${(botY - baseH).toFixed(1)}" width="${(tankW + 8).toFixed(1)}" height="${baseH.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
    <line x1="${(xL + 8).toFixed(1)}" y1="${(botY - baseH).toFixed(1)}" x2="${(xL + 8).toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>
    <line x1="${(xR - 8).toFixed(1)}" y1="${(botY - baseH).toFixed(1)}" x2="${(xR - 8).toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>
    ${lvBushings}
    ${hvBushings}
    ${lugs}
    ${cons}
    ${labelSvg}
  </g>`;
}

/**
 * Realistic 3-Phase Oil-Immersed MBA — Side Elevation (shows HV bushing on one side, LV bushing on opposite side).
 */
export function drawRealisticMbaSide(cx, botY, d, h, p, opts = {}) {
  const tankD = d * 0.78;
  const baseH = Math.max(4.5, h * 0.08);
  const lidH = Math.max(4, h * 0.075);
  const tankH = h - baseH - lidH;
  const tankTopY = botY - baseH - tankH;
  const lidTopY = tankTopY - lidH;
  const xL = cx - tankD / 2;
  const xR = cx + tankD / 2;
  const hvSide = opts.hvOnLeft ? -1 : 1;
  const hvX = cx + hvSide * tankD * 0.24;
  const lvX = cx - hvSide * tankD * 0.26;
  const hvH = Math.max(18, h * 0.36);
  const lvH = Math.max(10, h * 0.17);

  // Radiator fins visible across side face
  const ribN = Math.max(5, Math.round(tankD / 8));
  let ribs = '';
  for (let i = 1; i < ribN; i++) {
    const rx = xL + (tankD * i) / ribN;
    ribs += `<line x1="${rx.toFixed(1)}" y1="${(tankTopY + 3).toFixed(1)}" x2="${rx.toFixed(1)}" y2="${(botY - baseH - 3).toFixed(1)}" stroke="${p.ink}" stroke-width="0.65"/>`;
  }

  return `
  <g>
    <rect x="${xL.toFixed(1)}" y="${tankTopY.toFixed(1)}" width="${tankD.toFixed(1)}" height="${tankH.toFixed(1)}" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    ${ribs}
    <rect x="${(xL - 3.5).toFixed(1)}" y="${lidTopY.toFixed(1)}" width="${(tankD + 7).toFixed(1)}" height="${lidH.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
    <rect x="${(xL - 4).toFixed(1)}" y="${(botY - baseH).toFixed(1)}" width="${(tankD + 8).toFixed(1)}" height="${baseH.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
    <!-- HV Bushing -->
    <rect x="${(hvX - 2.3).toFixed(1)}" y="${(lidTopY - hvH).toFixed(1)}" width="4.6" height="${hvH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
    ${[0.24, 0.45, 0.66, 0.84].map((f) => `<line x1="${(hvX - 4.8).toFixed(1)}" y1="${(lidTopY - hvH * f).toFixed(1)}" x2="${(hvX + 4.8).toFixed(1)}" y2="${(lidTopY - hvH * f).toFixed(1)}" stroke="${p.ink}" stroke-width="1.15"/>`).join('')}
    <line x1="${hvX.toFixed(1)}" y1="${(lidTopY - hvH).toFixed(1)}" x2="${hvX.toFixed(1)}" y2="${(lidTopY - hvH - 5).toFixed(1)}" stroke="${p.ink}" stroke-width="1.4"/>
    <!-- LV Bushing -->
    <rect x="${(lvX - 1.8).toFixed(1)}" y="${(lidTopY - lvH).toFixed(1)}" width="3.6" height="${lvH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.85"/>
    <line x1="${(lvX - 3.4).toFixed(1)}" y1="${(lidTopY - lvH * 0.45).toFixed(1)}" x2="${(lvX + 3.4).toFixed(1)}" y2="${(lidTopY - lvH * 0.45).toFixed(1)}" stroke="${p.ink}" stroke-width="0.95"/>
    <line x1="${(lvX - 3.4).toFixed(1)}" y1="${(lidTopY - lvH * 0.78).toFixed(1)}" x2="${(lvX + 3.4).toFixed(1)}" y2="${(lidTopY - lvH * 0.78).toFixed(1)}" stroke="${p.ink}" stroke-width="0.95"/>
    <!-- Lifting lug & drain valve -->
    <rect x="${(xR - 1).toFixed(1)}" y="${(botY - baseH - 7).toFixed(1)}" width="5.5" height="3.8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.75"/>
  </g>`;
}

/**
 * Realistic Outdoor LV Pillar Cabinet — Side View (for MẶT CẮT A-A on TBA-123..127).
 * Shows overhanging sloped rain hood, side panel with downward ventilation louvers,
 * front door edge + handle projection, rear mounting brackets, and bottom cable entry.
 */
export function drawRealisticCabinetSide(x, y, d, h, p, opts = {}) {
  const hoodH = Math.max(5.5, h * 0.078);
  const frontDir = opts.doorOnLeft ? -1 : 1; // +1 = door faces right, -1 = door faces left
  const bodyY = y + hoodH;
  const bodyH = h - hoodH;
  const overF = Math.max(3.5, d * 0.14);
  const overB = Math.max(2.0, d * 0.08);
  const xDoor = frontDir > 0 ? x + d : x;
  const xBack = frontDir > 0 ? x : x + d;
  const hoodPts = frontDir > 0
    ? `${(x - overB).toFixed(1)},${bodyY.toFixed(1)} ${(x - overB).toFixed(1)},${(y + hoodH * 0.35).toFixed(1)} ${(x + d * 0.45).toFixed(1)},${y.toFixed(1)} ${(x + d + overF).toFixed(1)},${(y + hoodH * 0.45).toFixed(1)} ${(x + d + overF).toFixed(1)},${bodyY.toFixed(1)}`
    : `${(x - overF).toFixed(1)},${bodyY.toFixed(1)} ${(x - overF).toFixed(1)},${(y + hoodH * 0.45).toFixed(1)} ${(x + d * 0.55).toFixed(1)},${y.toFixed(1)} ${(x + d + overB).toFixed(1)},${(y + hoodH * 0.35).toFixed(1)} ${(x + d + overB).toFixed(1)},${bodyY.toFixed(1)}`;

  const louverY = bodyY + bodyH * 0.70;
  const louverH = bodyH * 0.16;
  let louvers = '';
  for (let i = 0; i < 4; i++) {
    const ly = louverY + (louverH * (i + 0.5)) / 4;
    louvers += `<line x1="${(x + 3.5).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(x + d - 3.5).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${p.ink}" stroke-width="0.65"/>`;
  }
  const brkX = frontDir > 0 ? xBack - 3.5 : xBack;
  const handleX = frontDir > 0 ? xDoor : xDoor - 3.5;

  return `
  <g>
    <!-- Sloped overhanging rain hood (side profile) -->
    <polygon points="${hoodPts}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    <!-- Side body panel -->
    <rect x="${x.toFixed(1)}" y="${bodyY.toFixed(1)}" width="${d.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    <!-- Front door seam & protruding handle -->
    <line x1="${(xDoor - frontDir * 2.5).toFixed(1)}" y1="${(bodyY + 2).toFixed(1)}" x2="${(xDoor - frontDir * 2.5).toFixed(1)}" y2="${(y + h - 2).toFixed(1)}" stroke="${p.ink}" stroke-width="0.85"/>
    <rect x="${handleX.toFixed(1)}" y="${(bodyY + bodyH * 0.44).toFixed(1)}" width="3.5" height="${Math.max(6, bodyH * 0.14).toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.8"/>
    <!-- Side ventilation louver -->
    <rect x="${(x + 3).toFixed(1)}" y="${louverY.toFixed(1)}" width="${(d - 6).toFixed(1)}" height="${louverH.toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.6"/>
    ${louvers}
    <!-- Rear mounting brackets (bách treo) -->
    <rect x="${brkX.toFixed(1)}" y="${(bodyY + bodyH * 0.16).toFixed(1)}" width="3.5" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.75"/>
    <rect x="${brkX.toFixed(1)}" y="${(bodyY + bodyH * 0.78).toFixed(1)}" width="3.5" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.75"/>
    <!-- Bottom cable glands -->
    <line x1="${(x + d * 0.38).toFixed(1)}" y1="${(y + h).toFixed(1)}" x2="${(x + d * 0.38).toFixed(1)}" y2="${(y + h + 9).toFixed(1)}" stroke="${p.ink}" stroke-width="1.3"/>
    <line x1="${(x + d * 0.62).toFixed(1)}" y1="${(y + h).toFixed(1)}" x2="${(x + d * 0.62).toFixed(1)}" y2="${(y + h + 9).toFixed(1)}" stroke="${p.ink}" stroke-width="1.3"/>
  </g>`;
}

/**
 * Realistic Outdoor LV Pillar Cabinet Exterior (Tủ điện hạ thế ngoài trời) — Front View.
 * Features: overhanging sloped rain hood (NOT pointed triangle!), 2-door gap + inner gasket frame,
 * hinges, T-handles + weatherproof locks, downward-angled louver vents with mesh, metering inspection window,
 * electrical danger triangle plate, rear mounting brackets/plinth, and bottom cable entry glands.
 */
export function drawRealisticCabinetExterior(x, y, w, h, p, opts = {}) {
  const hoodH = Math.max(6.5, h * (102 / 1400));
  const overhang = Math.max(4.0, w * (50 / 1200));
  const bodyY = y + hoodH;
  const bodyH = h - hoodH;
  const splitX = x + w * (opts.leftRatio ?? (400 / 1200));
  const inset = Math.max(2.5, w * 0.022);
  const compact = w < 85;
  const large = w >= 220;

  // Corrugated rain-drip horizontal fold lines across overhanging sloped hood (matching TBA-139C p.50!)
  const hoodLines = large
    ? [0.22, 0.42, 0.62, 0.80].map((f) => {
        const hy = y + hoodH * f;
        const dx = overhang * (1 - f) * 0.35;
        return `<line x1="${(x - overhang + dx).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(x + w + overhang - dx).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>`;
      }).join('')
    : `<line x1="${(x - overhang + 1.5).toFixed(1)}" y1="${(bodyY - hoodH * 0.34).toFixed(1)}" x2="${(x + w + overhang - 1.5).toFixed(1)}" y2="${(bodyY - hoodH * 0.34).toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>`;

  // Downward-angled rainproof ventilation louvers with inner fine vertical mesh screen
  const drawLouvers = (lx, ly, lw, lh, count = 6) => {
    const step = lh / count;
    let out = `<rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${large ? 1.15 : 0.85}"/>`;
    if (large) {
      // Subtle vertical fine insect mesh lines behind louver slats
      const meshN = Math.max(6, Math.round(lw / 9));
      for (let m = 1; m < meshN; m++) {
        const mx = lx + (lw * m) / meshN;
        out += `<line x1="${mx.toFixed(1)}" y1="${(ly + 1).toFixed(1)}" x2="${mx.toFixed(1)}" y2="${(ly + lh - 1).toFixed(1)}" stroke="${p.inkMuted}" stroke-width="0.45"/>`;
      }
    }
    for (let i = 1; i < count; i++) {
      const sy = ly + i * step;
      out += `<line x1="${(lx + 2.5).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(lx + lw - 2.5).toFixed(1)}" y2="${sy.toFixed(1)}" stroke="${p.ink}" stroke-width="${large ? 1.15 : 0.85}"/>`;
      if (large) {
        out += `<line x1="${(lx + 3.5).toFixed(1)}" y1="${(sy + 2.0).toFixed(1)}" x2="${(lx + lw - 3.5).toFixed(1)}" y2="${(sy + 2.0).toFixed(1)}" stroke="${p.inkMid}" stroke-width="0.55"/>`;
      }
    }
    return out;
  };

  // Prominent external cylindrical pin hinges (3 per side)
  const hingeYs = [bodyY + bodyH * 0.14, bodyY + bodyH * 0.50, bodyY + bodyH * 0.86];
  const hw = large ? 5.2 : 3.4;
  const hh = large ? 13 : 6.5;
  const hinges = hingeYs.map((hy) => `
    <rect x="${(x - hw * 0.72).toFixed(1)}" y="${(hy - hh / 2).toFixed(1)}" width="${hw.toFixed(1)}" height="${hh.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${large ? 1.1 : 0.8}"/>
    ${large ? `<line x1="${(x - hw * 0.72).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(x + hw * 0.28).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>` : ''}
    <rect x="${(x + w - hw * 0.28).toFixed(1)}" y="${(hy - hh / 2).toFixed(1)}" width="${hw.toFixed(1)}" height="${hh.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${large ? 1.1 : 0.8}"/>
    ${large ? `<line x1="${(x + w - hw * 0.28).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(x + w + hw * 0.72).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>` : ''}
  `).join('');

  // Prominent Rotary Lever T-Handles + Keyhole Cylinder Escutcheons (matching PDF p.50!)
  const lockY = bodyY + bodyH * 0.44;
  const locks = large ? `
    ${[-18, 18].map((dx) => {
      const lx = splitX + dx;
      return `
        <!-- Circular lock escutcheon & keyhole cylinder -->
        <circle cx="${lx.toFixed(1)}" cy="${lockY.toFixed(1)}" r="7.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.35"/>
        <circle cx="${lx.toFixed(1)}" cy="${lockY.toFixed(1)}" r="4.0" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
        <line x1="${lx.toFixed(1)}" y1="${(lockY - 2.2).toFixed(1)}" x2="${lx.toFixed(1)}" y2="${(lockY + 2.2).toFixed(1)}" stroke="${p.ink}" stroke-width="1.2"/>
        <!-- Vertical lever handle -->
        <path d="M ${(lx - 3.6).toFixed(1)},${(lockY + 6.5).toFixed(1)} L ${(lx - 2.4).toFixed(1)},${(lockY + 34).toFixed(1)} A 2.4,2.4 0 0,0 ${(lx + 2.4).toFixed(1)},${(lockY + 34).toFixed(1)} L ${(lx + 3.6).toFixed(1)},${(lockY + 6.5).toFixed(1)} Z" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.25"/>
        <circle cx="${lx.toFixed(1)}" cy="${(lockY + 33).toFixed(1)}" r="1.4" fill="${p.ink}"/>
      `;
    }).join('')}
  ` : `
    <rect x="${(splitX - 6.5).toFixed(1)}" y="${(lockY - 6).toFixed(1)}" width="4.4" height="12" rx="1" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <circle cx="${(splitX - 4.3).toFixed(1)}" cy="${lockY.toFixed(1)}" r="1.3" fill="${p.ink}"/>
    <rect x="${(splitX + 2.1).toFixed(1)}" y="${(lockY - 6).toFixed(1)}" width="4.4" height="12" rx="1" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <circle cx="${(splitX + 4.3).toFixed(1)}" cy="${lockY.toFixed(1)}" r="1.3" fill="${p.ink}"/>
  `;

  // Framed Metering Inspection Glass Window with EPDM rubber gasket border & diagonal glass gleam
  const winW = Math.max(9, (splitX - x) * 0.56);
  const winH = Math.max(8, bodyH * 0.135);
  const winX = x + ((splitX - x) - winW) / 2;
  const winY = bodyY + bodyH * 0.12;
  const meterWin = `
    <rect x="${(winX - (large ? 3.5 : 0)).toFixed(1)}" y="${(winY - (large ? 3.5 : 0)).toFixed(1)}" width="${(winW + (large ? 7 : 0)).toFixed(1)}" height="${(winH + (large ? 7 : 0)).toFixed(1)}" rx="${large ? 2.5 : 0}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${large ? 1.25 : 0.95}"/>
    <rect x="${winX.toFixed(1)}" y="${winY.toFixed(1)}" width="${winW.toFixed(1)}" height="${winH.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${large ? 1.0 : 0.8}"/>
    <line x1="${(winX + 4).toFixed(1)}" y1="${(winY + winH - 4).toFixed(1)}" x2="${(winX + winW * 0.45).toFixed(1)}" y2="${(winY + 4).toFixed(1)}" stroke="${p.inkMid}" stroke-width="0.75"/>
    <line x1="${(winX + 12).toFixed(1)}" y1="${(winY + winH - 4).toFixed(1)}" x2="${(winX + winW * 0.65).toFixed(1)}" y2="${(winY + 4).toFixed(1)}" stroke="${p.inkMuted}" stroke-width="0.6"/>
    ${large ? `<text x="${(winX + winW / 2).toFixed(1)}" y="${(winY + winH + 14).toFixed(1)}" fill="${p.inkMid}" font-size="7.2" font-weight="700" text-anchor="middle">Ô kính KT công tơ</text>` : ''}
  `;

  // Electrical Danger Warning Sign Triangle (⚡) + Bolted Cabinet Nameplate on Right Door
  const triCx = splitX + (x + w - splitX) * 0.5;
  const triCy = bodyY + bodyH * 0.21;
  const triR = compact ? 6.0 : (large ? 14.5 : 9.0);
  const dangerSign = `
    <polygon points="${triCx.toFixed(1)},${(triCy - triR).toFixed(1)} ${(triCx - triR).toFixed(1)},${(triCy + triR * 0.78).toFixed(1)} ${(triCx + triR).toFixed(1)},${(triCy + triR * 0.78).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${large ? 1.45 : 1.0}"/>
    <polyline points="${(triCx + 1.0).toFixed(1)},${(triCy - triR * 0.48).toFixed(1)} ${(triCx - 2.6).toFixed(1)},${(triCy + 1.2).toFixed(1)} ${(triCx + 2.0).toFixed(1)},${(triCy + 1.2).toFixed(1)} ${(triCx - 1.4).toFixed(1)},${(triCy + triR * 0.54).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="${large ? 1.45 : 0.95}"/>
    ${large ? `
      <rect x="${(triCx - 48).toFixed(1)}" y="${(triCy + triR + 8).toFixed(1)}" width="96" height="17" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <circle cx="${(triCx - 44).toFixed(1)}" cy="${(triCy + triR + 16.5).toFixed(1)}" r="1.1" fill="${p.ink}"/>
      <circle cx="${(triCx + 44).toFixed(1)}" cy="${(triCy + triR + 16.5).toFixed(1)}" r="1.1" fill="${p.ink}"/>
      <text x="${triCx.toFixed(1)}" y="${(triCy + triR + 19.2).toFixed(1)}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">TỦ ĐIỆN HẠ THẾ 0,4kV</text>
    ` : ''}
  `;

  // Louver vents on lower door areas
  const louvers = !compact ? (
    drawLouvers(x + inset * 2.2, bodyY + bodyH * 0.77, (splitX - x) - inset * 4.4, bodyH * 0.125, large ? 6 : 4) +
    drawLouvers(splitX + inset * 3.5, bodyY + bodyH * 0.77, (x + w - splitX) - inset * 7.0, bodyH * 0.125, large ? 6 : 4)
  ) : '';

  // Rear mounting brackets (bách treo) subtly protruding on top/bottom rear when large
  const brackets = large ? `
    <rect x="${(x + 42).toFixed(1)}" y="${(y + h).toFixed(1)}" width="34" height="5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
    <rect x="${(x + w - 76).toFixed(1)}" y="${(y + h).toFixed(1)}" width="34" height="5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
  ` : '';

  // Bottom cable glands + incoming/outgoing cables
  const glands = opts.showCables ? `
    ${[0.18, 0.28, 0.54, 0.68, 0.80, 0.90].map((f) => {
      const gx = x + w * f;
      return `<rect x="${(gx - (large ? 3.5 : 2.2)).toFixed(1)}" y="${(y + h).toFixed(1)}" width="${large ? 7 : 4.4}" height="${large ? 5.5 : 4}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${large ? 1.0 : 0.8}"/>
              <line x1="${gx.toFixed(1)}" y1="${(y + h + (large ? 5.5 : 4)).toFixed(1)}" x2="${gx.toFixed(1)}" y2="${(y + h + (large ? 18 : 13)).toFixed(1)}" stroke="${p.ink}" stroke-width="${large ? 1.8 : 1.35}"/>`;
    }).join('')}
  ` : '';

  return `
  <g>
    <!-- Overhanging sloped rain hood (trapezoid roof lip, NOT pointed triangle!) -->
    <polygon points="${(x - overhang).toFixed(1)},${bodyY.toFixed(1)} ${(x - overhang + 5).toFixed(1)},${y.toFixed(1)} ${(x + w + overhang - 5).toFixed(1)},${y.toFixed(1)} ${(x + w + overhang).toFixed(1)},${bodyY.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    ${hoodLines}
    <!-- Cabinet outer body (bold primary outline) -->
    <rect x="${x.toFixed(1)}" y="${bodyY.toFixed(1)}" width="${w.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    <!-- Left & right outer door leaves + inner EPDM gasket seal reveal -->
    <rect x="${(x + inset).toFixed(1)}" y="${(bodyY + inset).toFixed(1)}" width="${(splitX - x - inset * 1.45).toFixed(1)}" height="${(bodyH - inset * 2).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${large ? 1.4 : 1.05}"/>
    <rect x="${(splitX + inset * 0.45).toFixed(1)}" y="${(bodyY + inset).toFixed(1)}" width="${(x + w - splitX - inset * 1.45).toFixed(1)}" height="${(bodyH - inset * 2).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${large ? 1.4 : 1.05}"/>
    ${large ? `
      <rect x="${(x + inset + 3.2).toFixed(1)}" y="${(bodyY + inset + 3.2).toFixed(1)}" width="${(splitX - x - inset * 1.45 - 6.4).toFixed(1)}" height="${(bodyH - inset * 2 - 6.4).toFixed(1)}" fill="none" stroke="${p.inkMid}" stroke-width="0.65" stroke-dasharray="5,2"/>
      <rect x="${(splitX + inset * 0.45 + 3.2).toFixed(1)}" y="${(bodyY + inset + 3.2).toFixed(1)}" width="${(x + w - splitX - inset * 1.45 - 6.4).toFixed(1)}" height="${(bodyH - inset * 2 - 6.4).toFixed(1)}" fill="none" stroke="${p.inkMid}" stroke-width="0.65" stroke-dasharray="5,2"/>
      <!-- Center vertical door gap & rubber gasket line -->
      <line x1="${splitX.toFixed(1)}" y1="${(bodyY + 2).toFixed(1)}" x2="${splitX.toFixed(1)}" y2="${(y + h - 2).toFixed(1)}" stroke="${p.ink}" stroke-width="1.2"/>
    ` : ''}
    ${hinges}
    ${locks}
    ${meterWin}
    ${dangerSign}
    ${louvers}
    ${brackets}
    ${glands}
    ${opts.label ? `<text x="${(splitX + (x + w - splitX) / 2).toFixed(1)}" y="${(bodyY + bodyH * 0.54).toFixed(1)}" fill="${p.ink}" font-size="${compact ? 6.8 : 8.2}" font-weight="800" text-anchor="middle">${esc(opts.label)}</text>` : ''}
  </g>`;
}

/**
 * Realistic Dropout Fuse Cutout (Cầu chì tự rơi FCO 24/35kV).
 * Features: porcelain shed insulator, top & bottom contact jaws, angled fuse barrel tube, pull-ring.
 */
export function drawRealisticFco(x, y, scale = 1, p, dir = 1) {
  const s = scale;
  const dx = dir;
  return `
  <g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
    <!-- Mounting steel bracket -->
    <line x1="0" y1="0" x2="0" y2="${(-8 * s).toFixed(1)}" stroke="${p.ink}" stroke-width="1.4"/>
    <!-- Ribbed porcelain support insulator -->
    <line x1="0" y1="${(-8 * s).toFixed(1)}" x2="${(dx * 10 * s).toFixed(1)}" y2="${(-14 * s).toFixed(1)}" stroke="${p.ink}" stroke-width="2.0"/>
    <line x1="${(dx * 2.5 * s).toFixed(1)}" y1="${(-12 * s).toFixed(1)}" x2="${(dx * 5.5 * s).toFixed(1)}" y2="${(-6.5 * s).toFixed(1)}" stroke="${p.ink}" stroke-width="1.1"/>
    <line x1="${(dx * 6 * s).toFixed(1)}" y1="${(-14.5 * s).toFixed(1)}" x2="${(dx * 9 * s).toFixed(1)}" y2="${(-9 * s).toFixed(1)}" stroke="${p.ink}" stroke-width="1.1"/>
    <!-- Top & bottom contact arms -->
    <polyline points="${(dx * 10 * s).toFixed(1)},${(-14 * s).toFixed(1)} ${(dx * 15 * s).toFixed(1)},${(-24 * s).toFixed(1)} ${(dx * 19 * s).toFixed(1)},${(-24 * s).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.1"/>
    <polyline points="${(dx * 10 * s).toFixed(1)},${(-14 * s).toFixed(1)} ${(dx * 11 * s).toFixed(1)},${(-6 * s).toFixed(1)} ${(dx * 14 * s).toFixed(1)},${(-6 * s).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.1"/>
    <!-- Angled fuse tube barrel + pull ring -->
    <line x1="${(dx * 18.5 * s).toFixed(1)}" y1="${(-24 * s).toFixed(1)}" x2="${(dx * 12.5 * s).toFixed(1)}" y2="${(-6 * s).toFixed(1)}" stroke="${p.hvRed}" stroke-width="2.2"/>
    <circle cx="${(dx * 18.5 * s).toFixed(1)}" cy="${(-25 * s).toFixed(1)}" r="${(2.1 * s).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
    <circle cx="${(dx * 12.5 * s).toFixed(1)}" cy="${(-6 * s).toFixed(1)}" r="${(1.5 * s).toFixed(1)}" fill="${p.ink}"/>
  </g>`;
}

/**
 * Realistic Surge Arrester (Chống sét van LA / CSV 18kV / 24kV / 42kV).
 * Features: cylindrical core, multi-shed polymer/ceramic skirts, top HV stud, bottom mount + ground lug.
 */
export function drawRealisticArrester(cx, botY, h = 28, p, opts = {}) {
  const coreW = Math.max(4.5, h * 0.22);
  const shedW = Math.max(9.5, h * 0.44);
  const shedN = Math.max(4, Math.min(7, Math.round(h / 5.2)));
  let sheds = '';
  for (let i = 1; i <= shedN; i++) {
    const sy = botY - 4 - ((h - 8) * i) / (shedN + 0.5);
    sheds += `<line x1="${(cx - shedW / 2).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(cx + shedW / 2).toFixed(1)}" y2="${sy.toFixed(1)}" stroke="${p.ink}" stroke-width="1.25"/>`;
  }
  return `
  <g>
    <rect x="${(cx - coreW / 2).toFixed(1)}" y="${(botY - h).toFixed(1)}" width="${coreW.toFixed(1)}" height="${(h - 3).toFixed(1)}" rx="1" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    ${sheds}
    <!-- Top HV terminal + bottom base flange -->
    <line x1="${cx.toFixed(1)}" y1="${(botY - h).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(botY - h - 5).toFixed(1)}" stroke="${p.ink}" stroke-width="1.3"/>
    <circle cx="${cx.toFixed(1)}" cy="${(botY - h - 5).toFixed(1)}" r="1.7" fill="${p.ink}"/>
    <rect x="${(cx - coreW * 0.85).toFixed(1)}" y="${(botY - 3.5).toFixed(1)}" width="${(coreW * 1.7).toFixed(1)}" height="3.5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
    ${opts.showGroundLead ? `<path d="M ${(cx + coreW * 0.85).toFixed(1)},${(botY - 1.5).toFixed(1)} Q ${(cx + 10).toFixed(1)},${(botY + 5).toFixed(1)} ${cx.toFixed(1)},${(botY + 12).toFixed(1)}" fill="none" stroke="${p.gndGreen}" stroke-width="1.2"/>` : ''}
  </g>`;
}

/**
 * Realistic Pin Insulator (Sứ đứng trung áp 24/35kV): steel spindle + multi-shed ceramic bell + conductor clamp.
 */
export function drawRealisticPinInsulator(cx, baseY, scale = 1, p) {
  const s = scale;
  return `
  <g transform="translate(${cx.toFixed(1)}, ${baseY.toFixed(1)})">
    <!-- Spindle pin -->
    <line x1="0" y1="0" x2="0" y2="${(-18 * s).toFixed(1)}" stroke="${p.ink}" stroke-width="1.6"/>
    <!-- Stacked ceramic sheds -->
    <ellipse cx="0" cy="${(-7 * s).toFixed(1)}" rx="${(6.5 * s).toFixed(1)}" ry="${(2.0 * s).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <ellipse cx="0" cy="${(-11.5 * s).toFixed(1)}" rx="${(5.8 * s).toFixed(1)}" ry="${(2.0 * s).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <ellipse cx="0" cy="${(-16 * s).toFixed(1)}" rx="${(4.5 * s).toFixed(1)}" ry="${(1.8 * s).toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
    <!-- Conductor tie cap -->
    <circle cx="0" cy="${(-19 * s).toFixed(1)}" r="${(2.0 * s).toFixed(1)}" fill="${p.hvRed}"/>
  </g>`;
}

/**
 * Realistic Tapered BTLT Concrete Pole (Cột BTLT ly tâm) with subtle climbing holes & pole nameplate/warning sign.
 */
export function drawRealisticPoleBtlt(cx, yTop, yBot, topR, botR, p, opts = {}) {
  const h = yBot - yTop;
  let holes = '';
  const step = Math.max(26, h / 14);
  for (let y = yTop + 18; y < yBot - 40; y += step) {
    holes += `<circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="1.2" fill="${p.bg}" stroke="${p.inkMuted}" stroke-width="0.55"/>`;
  }
  const signY = yBot - Math.min(72, h * 0.16);
  const signSvg = opts.showSigns ? `
    <rect x="${(cx - botR * 0.72).toFixed(1)}" y="${signY.toFixed(1)}" width="${(botR * 1.44).toFixed(1)}" height="11" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.7"/>
    <line x1="${(cx - botR * 0.45).toFixed(1)}" y1="${(signY + 4).toFixed(1)}" x2="${(cx + botR * 0.45).toFixed(1)}" y2="${(signY + 4).toFixed(1)}" stroke="${p.ink}" stroke-width="0.6"/>
    <line x1="${(cx - botR * 0.45).toFixed(1)}" y1="${(signY + 7.5).toFixed(1)}" x2="${(cx + botR * 0.45).toFixed(1)}" y2="${(signY + 7.5).toFixed(1)}" stroke="${p.ink}" stroke-width="0.6"/>
  ` : '';

  return `
  <g>
    <polygon points="${(cx - topR).toFixed(1)},${yTop.toFixed(1)} ${(cx + topR).toFixed(1)},${yTop.toFixed(1)} ${(cx + botR).toFixed(1)},${yBot.toFixed(1)} ${(cx - botR).toFixed(1)},${yBot.toFixed(1)}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    <line x1="${cx.toFixed(1)}" y1="${(yTop - 8).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(yBot + 8).toFixed(1)}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
    ${holes}
    ${signSvg}
  </g>`;
}

/**
 * Realistic Tapered Lattice Steel Tower (Cột sắt giàn thép hình không gian — TBA-127, TBA-130..133).
 */
export function drawRealisticSteelTower(cx, yTop, yBot, topW, botW, p, bays = 12) {
  const h = yBot - yTop;
  const xAt = (t, side) => cx + side * ((topW / 2) + t * ((botW - topW) / 2));
  let bracing = '';
  for (let i = 0; i < bays; i++) {
    const t0 = i / bays;
    const t1 = (i + 1) / bays;
    const y0 = yTop + t0 * h;
    const y1 = yTop + t1 * h;
    const l0 = xAt(t0, -1), r0 = xAt(t0, 1);
    const l1 = xAt(t1, -1), r1 = xAt(t1, 1);
    bracing += `
      <line x1="${l0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${r0.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="${l0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${r1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${p.ink}" stroke-width="0.75"/>
      <line x1="${r0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${l1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${p.ink}" stroke-width="0.75"/>
    `;
  }
  return `
  <g>
    <!-- Main tapered outer angle chords -->
    <line x1="${(cx - topW / 2).toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${(cx - botW / 2).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.8"/>
    <line x1="${(cx + topW / 2).toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${(cx + botW / 2).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="1.8"/>
    <line x1="${(cx - botW / 2 - 4).toFixed(1)}" y1="${yBot.toFixed(1)}" x2="${(cx + botW / 2 + 4).toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${p.ink}" stroke-width="2.0"/>
    ${bracing}
    <line x1="${cx.toFixed(1)}" y1="${(yTop - 8).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(yBot + 8).toFixed(1)}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
  </g>`;
}

/**
 * Realistic Molded-Case Circuit Breaker (MCCB / Áptômát 3P) — Technical Monochrome Outline.
 */
export function drawRealisticMccb(x, y, w, h, label, p) {
  const cx = x + w / 2;
  const lugW = Math.max(3, w * 0.14);
  const lugOff = w * 0.28;
  const lugs = [-lugOff, 0, lugOff].map((dx) => `
    <rect x="${(cx + dx - lugW / 2).toFixed(1)}" y="${(y - 5.0).toFixed(1)}" width="${lugW.toFixed(1)}" height="5.0" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
    <rect x="${(cx + dx - lugW / 2).toFixed(1)}" y="${(y + h).toFixed(1)}" width="${lugW.toFixed(1)}" height="5.0" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
  `).join('');
  const togW = Math.max(6, w * 0.25);
  const togH = Math.max(9, h * 0.22);
  return `
  <g>
    ${lugs}
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.55"/>
    <!-- Inner faceplate & phase barriers -->
    <rect x="${(x + 3.5).toFixed(1)}" y="${(y + 4.5).toFixed(1)}" width="${(w - 7).toFixed(1)}" height="${(h - 9).toFixed(1)}" fill="none" stroke="${p.inkMid}" stroke-width="0.8"/>
    <!-- Operating toggle pocket & lever -->
    <rect x="${(cx - togW / 2).toFixed(1)}" y="${(y + h * 0.30).toFixed(1)}" width="${togW.toFixed(1)}" height="${togH.toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
    <line x1="${(cx - togW / 2 + 1).toFixed(1)}" y1="${(y + h * 0.30 + togH * 0.48).toFixed(1)}" x2="${(cx + togW / 2 - 1).toFixed(1)}" y2="${(y + h * 0.30 + togH * 0.48).toFixed(1)}" stroke="${p.ink}" stroke-width="1.8"/>
    <!-- Push-to-trip dot -->
    <circle cx="${(cx + togW * 0.72).toFixed(1)}" cy="${(y + h * 0.45).toFixed(1)}" r="1.6" fill="${p.ink}"/>
    ${label ? `<text x="${cx.toFixed(1)}" y="${(y + h - 5.5).toFixed(1)}" fill="${p.ink}" font-size="${w < 46 ? 7.8 : 8.6}" font-weight="800" text-anchor="middle">${esc(label)}</text>` : ''}
  </g>`;
}

/**
 * Realistic Window Current Transformer (Biến dòng điện hạ áp TI 3 pha).
 */
export function drawRealisticCt(cx, cy, r = 12, p) {
  return `
  <g>
    <rect x="${(cx - r).toFixed(1)}" y="${(cy - r * 0.92).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 1.84).toFixed(1)}" rx="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 0.45).toFixed(1)}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.05"/>
    <!-- Secondary S1/S2 terminal cap -->
    <rect x="${(cx - r * 0.58).toFixed(1)}" y="${(cy - r * 0.92 - 4).toFixed(1)}" width="${(r * 1.16).toFixed(1)}" height="4" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.95"/>
  </g>`;
}

/**
 * Realistic Electronic 3-Phase Energy Meter (Công tơ điện tử 3 pha) with LCD window & terminal cover.
 */
export function drawRealisticMeter(x, y, w, h, p) {
  return `
  <g>
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.45"/>
    <!-- LCD Screen -->
    <rect x="${(x + w * 0.12).toFixed(1)}" y="${(y + h * 0.13).toFixed(1)}" width="${(w * 0.76).toFixed(1)}" height="${(h * 0.25).toFixed(1)}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.0"/>
    <text x="${(x + w / 2).toFixed(1)}" y="${(y + h * 0.30).toFixed(1)}" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">Wh 3P</text>
    <!-- Optical port & buttons -->
    <circle cx="${(x + w * 0.76).toFixed(1)}" cy="${(y + h * 0.53).toFixed(1)}" r="3.0" fill="none" stroke="${p.ink}" stroke-width="1.0"/>
    <rect x="${(x + w * 0.14).toFixed(1)}" y="${(y + h * 0.48).toFixed(1)}" width="${(w * 0.44).toFixed(1)}" height="6" fill="none" stroke="${p.inkMid}" stroke-width="0.8"/>
    <!-- Sealed bottom terminal block cover -->
    <line x1="${x.toFixed(1)}" y1="${(y + h * 0.73).toFixed(1)}" x2="${(x + w).toFixed(1)}" y2="${(y + h * 0.73).toFixed(1)}" stroke="${p.ink}" stroke-width="1.1"/>
    <circle cx="${(x + w * 0.26).toFixed(1)}" cy="${(y + h * 0.87).toFixed(1)}" r="1.6" fill="${p.ink}"/>
    <circle cx="${(x + w * 0.74).toFixed(1)}" cy="${(y + h * 0.87).toFixed(1)}" r="1.6" fill="${p.ink}"/>
  </g>`;
}

/**
 * Draw an oval slotted bolt hole (e.g. Φ16-30, Φ18-30, Φ18-52, Φ20-35) with cross centerlines.
 */
export function drawSlottedHole(cx, cy, lenPx = 10, diaPx = 4.6, p) {
  const rx = diaPx / 2;
  const x = cx - lenPx / 2;
  const y = cy - rx;
  return `
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${lenPx.toFixed(1)}" height="${diaPx.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
    <line x1="${cx.toFixed(1)}" y1="${(y - 2.5).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(y + diaPx + 2.5).toFixed(1)}" stroke="${p.hvRed}" stroke-width="0.45" stroke-dasharray="2.5,1.5"/>
  `;
}

/**
 * Draw a true L-angle profile cross-section with legs & thickness.
 */
export function drawAngleSection(x, y, legPx, tPx, p) {
  return `<path d="M ${x},${y} L ${x + tPx},${y} L ${x + tPx},${y + legPx - tPx} L ${x + legPx},${y + legPx - tPx} L ${x + legPx},${y + legPx} L ${x},${y + legPx} Z" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="1.2"/>`;
}
