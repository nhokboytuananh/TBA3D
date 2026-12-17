/**
 * SubstationCAD 3D — 2026 EVNCPC / PC Quảng Ngãi 51-Sheet Sample Drawing Renderers
 * Single Source of Truth: Every title, symbol, drawing number, geometry dimension,
 * BOM row, mass summary, and technical note is read directly from `result.sample_drawings`
 * (originating from `engine/sample_drawings_catalog.json`).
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
  svgDimH,
  svgDimV,
  svgDimChainH,
  svgWeldSymbol,
  svgWrappedTable,
  wrapSheetSvg,
} from './cadCore.js';

// Helper: draw clean section box header inside a sheet
function boxTitle(x, y, txt, p, fs = 10.2) {
  return `<text x="${x}" y="${y}" fill="${p.ink}" font-size="${fs}" font-weight="800" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" text-decoration="underline">${esc(txt)}</text>`;
}

// Helper: draw a punched steel bar detail (plan + holes + chained dims + label)
function drawSteelBarDetail(x, y, wPx, hPx, totalMm, segsMm, holeLabel, titleLabel, numCircle, p, opts = {}) {
  const segs = Array.isArray(segsMm) && segsMm.length ? segsMm.map(Number) : [Number(totalMm || 1000)];
  const sumSeg = segs.reduce((a, b) => a + b, 0) || Number(totalMm || 1000);
  const scale = wPx / sumSeg;
  const barY = y + 44;
  let holesSvg = '';
  let acc = 0;
  for (let i = 0; i < segs.length - 1; i++) {
    acc += segs[i];
    const hx = x + acc * scale;
    holesSvg += `
      <circle cx="${hx.toFixed(1)}" cy="${(barY + hPx / 2).toFixed(1)}" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${hx.toFixed(1)}" y1="${barY - 3}" x2="${hx.toFixed(1)}" y2="${barY + hPx + 3}" stroke="${p.hvRed}" stroke-width="0.45" stroke-dasharray="3,2"/>
    `;
  }
  const flangeLine = opts.isChannel
    ? `<line x1="${x}" y1="${barY + 3.5}" x2="${x + wPx}" y2="${barY + 3.5}" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="4,2"/>
       <line x1="${x}" y1="${barY + hPx - 3.5}" x2="${x + wPx}" y2="${barY + hPx - 3.5}" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="4,2"/>`
    : `<line x1="${x}" y1="${barY + 3.5}" x2="${x + wPx}" y2="${barY + 3.5}" stroke="${p.ink}" stroke-width="0.7"/>`;

  return `
  <g font-family="'Segoe UI', Arial, sans-serif">
    ${numCircle ? svgCalloutCircle(x - 14, barY + hPx / 2, numCircle, p, 8) : ''}
    <text x="${x + wPx / 2}" y="${y - 2}" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">${esc(titleLabel)}</text>
    ${svgDimChainH(x, segs, scale, barY - 9, p, { totalMm: totalMm || sumSeg, extFromY: barY, labelDir: -1, fontSize: 7.4 })}
    <rect x="${x}" y="${barY}" width="${wPx}" height="${hPx}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
    ${flangeLine}
    ${holesSvg}
    ${holeLabel ? `<text x="${x + wPx / 2}" y="${barY + hPx + 13}" fill="${p.inkMid}" font-size="7.8" font-weight="700" text-anchor="middle">${esc(holeLabel)}</text>` : ''}
  </g>`;
}

// Helper: draw pole cross-section(s) according to variant
function drawPoleVariant(cx, yTop, yBot, variant, p) {
  if (variant === 'dual' || variant === 'dual_16m' || variant === 'dual_doc') {
    const gap = 36;
    return `
      <rect x="${cx - gap / 2 - 12}" y="${yTop}" width="24" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <rect x="${cx + gap / 2 - 12}" y="${yTop}" width="24" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <line x1="${cx - gap / 2}" y1="${yTop - 8}" x2="${cx - gap / 2}" y2="${yBot + 8}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
      <line x1="${cx + gap / 2}" y1="${yTop - 8}" x2="${cx + gap / 2}" y2="${yBot + 8}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
    `;
  }
  if (variant === 'hinh2') {
    const gap = 160;
    return `
      <rect x="${cx - gap / 2 - 11}" y="${yTop}" width="22" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <rect x="${cx + gap / 2 - 11}" y="${yTop}" width="22" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <line x1="${cx - gap / 2}" y1="${yTop - 8}" x2="${cx - gap / 2}" y2="${yBot + 8}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
      <line x1="${cx + gap / 2}" y1="${yTop - 8}" x2="${cx + gap / 2}" y2="${yBot + 8}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
    `;
  }
  if (variant === 'steel') {
    return `
      <rect x="${cx - 18}" y="${yTop}" width="36" height="${yBot - yTop}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <line x1="${cx - 12}" y1="${yTop}" x2="${cx - 12}" y2="${yBot}" stroke="${p.inkMid}" stroke-width="0.8"/>
      <line x1="${cx + 12}" y1="${yTop}" x2="${cx + 12}" y2="${yBot}" stroke="${p.inkMid}" stroke-width="0.8"/>
      <line x1="${cx}" y1="${yTop - 8}" x2="${cx}" y2="${yBot + 8}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
    `;
  }
  // single pole
  return `
    <rect x="${cx - 13}" y="${yTop}" width="26" height="${yBot - yTop}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
    <line x1="${cx}" y1="${yTop - 8}" x2="${cx}" y2="${yBot + 8}" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
  `;
}

// Helper: common right-column layout (BOM Table + Exact Sample Notes + Sample Title Block)
function renderRightColumn(sheet, catalogMeta, inp, p, opts = {}) {
  const rightX = opts.rightX ?? 726;
  const colWScale = opts.colWScale ?? 1.07;
  const bomY = opts.bomY ?? 46;
  let bomHtml = '';
  let nextY = bomY;
  if (sheet.bom && Array.isArray(sheet.bom.rows)) {
    const res = svgSampleBomTable(rightX, bomY, sheet.bom, p, { colWScale, fontSize: opts.bomFs ?? 7.9, minRowH: opts.minRowH ?? 16 });
    bomHtml = res.svg;
    nextY = bomY + res.height + 10;
  }
  const tbTop = SHEET_H - 16 - 144;
  let notesHtml = '';
  if (Array.isArray(sheet.notes) && sheet.notes.length) {
    const nW = SHEET_W - 16 - rightX;
    const availH = tbTop - nextY - 8;
    const nFs = availH < 95 ? 7.3 : 7.9;
    const nRes = svgSampleNotes(rightX, nextY, nW, sheet.notes, p, nFs);
    notesHtml = nRes.svg;
  }
  const tbHtml = cadSampleTitleBlock(sheet, catalogMeta, inp, p);
  return `${bomHtml}${notesHtml}${tbHtml}`;
}

// =========================================================================
// 1. TBA-101: THANH CHỐNG MBA (TC-MBA)
// =========================================================================
function renderTcMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const topP = g.top_plate || {};
  const botP = g.bot_plate || {};

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(168, 56, 'HÌNH CHIẾU ĐỨNG & MẶT CẮT THANH CHỐNG TC-MBA', p, 10.0)}
      <!-- Main vertical U160x68x5 column H=4000 -->
      <rect x="136" y="102" width="32" height="585" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="142" y1="102" x2="142" y2="687" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="5,3"/>
      <line x1="162" y1="102" x2="162" y2="687" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="5,3"/>
      <line x1="152" y1="88" x2="152" y2="706" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="14,3,2,3"/>

      <!-- Detail (2) top L70x70x7 L=610 -->
      <rect x="78" y="92" width="148" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="78" y1="96" x2="226" y2="96" stroke="${p.ink}" stroke-width="0.7"/>
      ${svgCalloutCircle(244, 99, '2', p)}
      ${svgWeldSymbol(168, 106, 'h=6 E42', p, 1)}

      <!-- Detail (3) bottom L70x70x7 L=600 -->
      <rect x="80" y="683" width="144" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="80" y1="693" x2="224" y2="693" stroke="${p.ink}" stroke-width="0.7"/>
      ${svgCalloutCircle(244, 690, '3', p)}

      <!-- Detail (1) callout -->
      <line x1="168" y1="380" x2="216" y2="380" stroke="${p.ink}" stroke-width="0.9"/>
      ${svgCalloutCircle(226, 380, '1', p)}
      <text x="242" y="377" fill="${p.ink}" font-size="8.6" font-weight="700">${esc(g.column_profile || 'U160x68x5')}</text>
      <text x="242" y="390" fill="${p.inkMid}" font-size="8.0">L = ${esc(g.height_mm || 4000)} mm</text>

      <!-- Dimension 4000 -->
      ${svgDimV(62, 92, 697, String(g.height_mm || 4000), p, -8)}
      ${svgDimH(78, 226, 78, String(topP.len_mm || 610), p, -4)}
      ${svgDimH(80, 224, 718, String(botP.len_mm || 600), p, 11)}

      <!-- Center: Enlarged Fabrication Details -->
      ${boxTitle(495, 56, 'CHI TIẾT GIA CÔNG CÁC BỘ PHẬN (ĐVT: mm)', p, 10.0)}

      <!-- Detail (2) Top Plate L70x70x7 L=610 -->
      ${drawSteelBarDetail(326, 92, 340, 22, topP.len_mm || 610, topP.segs || [40, 90, 350, 90, 40], `${topP.profile || 'L70x70x7'} — ${topP.holes || '4 lỗ Ø16-30'}`, 'CHI TIẾT ②: THANH LẮP VÀO XÀ (L=610)', '2', p)}
      ${svgDimChainH(326, topP.top_segs || [225, 160, 225], 340 / 610, 184, p, { totalMm: 610, labelDir: 1, fontSize: 7.4, showTotal: false })}

      <!-- Detail (3) Bottom Plate L70x70x7 L=600 -->
      ${drawSteelBarDetail(326, 252, 340, 22, botP.len_mm || 600, botP.segs || [100, 400, 100], `${botP.profile || 'L70x70x7'} — ${botP.holes || '2 lỗ Ø22'}`, 'CHI TIẾT ③: THANH LẮP VÀO MÓNG (L=600)', '3', p)}
      ${svgDimChainH(326, botP.bot_segs || [220, 160, 220], 340 / 600, 344, p, { totalMm: 600, labelDir: 1, fontSize: 7.4, showTotal: false })}

      <!-- Detail (4) U-bolt 14-200-90 -->
      <g transform="translate(360, 418)">
        <text x="130" y="0" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">CHI TIẾT ④: ${esc(g.ubolt || 'Bulong U 14-200-90')} (L=490)</text>
        ${svgCalloutCircle(20, 70, '4', p)}
        <path d="M 80,120 L 80,55 A 46,46 0 0,1 172,55 L 172,120" fill="none" stroke="${p.ink}" stroke-width="5.2" stroke-linecap="butt"/>
        <path d="M 80,120 L 80,55 A 46,46 0 0,1 172,55 L 172,120" fill="none" stroke="${p.steelFill}" stroke-width="2.6"/>
        <!-- Threads + nuts -->
        <rect x="74" y="102" width="12" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
        <rect x="166" y="102" width="12" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
        ${svgDimH(80, 172, 138, '90', p, 11)}
        ${svgDimV(194, 9, 120, '200', p, 12)}
        <text x="126" y="48" fill="${p.dimCyan}" font-size="8.0" font-weight="700" text-anchor="middle">R45</text>
      </g>

      <!-- Section U160x68x5 -->
      <g transform="translate(360, 610)">
        <text x="130" y="0" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">MẶT CẮT NGANG THANH CHỐNG ① (${esc(g.column_profile || 'U160x68x5')})</text>
        <path d="M 80,20 L 180,20 L 180,32 L 94,32 L 94,88 L 180,88 L 180,100 L 80,100 Z" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="1.5"/>
        ${svgDimV(64, 20, 100, '160', p, -7)}
        ${svgDimH(80, 180, 114, '68', p, 11)}
        <text x="196" y="64" fill="${p.inkMid}" font-size="8.2" font-weight="700">t = 5 mm</text>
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
// 2. ARM FCO (TBA-102, TBA-103, TBA-103A, TBA-104, TBA-133, TBA-137)
// =========================================================================
function renderArmFcoSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 1850);
  const topSpans = Array.isArray(g.top_spans) && g.top_spans.length ? g.top_spans : [750, 420, 420];
  const spanSum = topSpans.reduce((a, b) => a + Number(b), 0) || barLen;

  const ax0 = 96;
  const aw = 510;
  const ay = 136;
  const braceH = 122;
  const poleCx = variant === 'hinh2' ? ax0 + aw * 0.5 : ax0 + 96;

  // FCO bracket positions along bar
  let fcoXs = [];
  if (topSpans.length >= 3) {
    let acc = 0;
    const sc = aw / Math.max(barLen, spanSum);
    topSpans.forEach((sp, i) => {
      acc += Number(sp);
      if (i < 3) fcoXs.push(ax0 + acc * sc);
    });
  } else {
    fcoXs = [ax0 + aw * 0.45, ax0 + aw * 0.68, ax0 + aw * 0.90];
  }

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 52, `LẮP RÁP ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 10.2)}
      <!-- Pole(s) -->
      ${drawPoleVariant(poleCx, ay - 38, ay + braceH + 46, variant, p)}
      <!-- Main FCO Horizontal Bar (1) -->
      <rect x="${ax0}" y="${ay}" width="${aw}" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${ax0}" y1="${ay + 4}" x2="${ax0 + aw}" y2="${ay + 4}" stroke="${p.ink}" stroke-width="0.7"/>
      ${svgCalloutCircle(ax0 + aw + 16, ay + 7, '1', p)}

      <!-- Diagonal Brace (2) -->
      <line x1="${poleCx + 14}" y1="${ay + braceH}" x2="${ax0 + aw * 0.62}" y2="${ay + 14}" stroke="${p.ink}" stroke-width="5.5"/>
      <line x1="${poleCx + 14}" y1="${ay + braceH}" x2="${ax0 + aw * 0.62}" y2="${ay + 14}" stroke="${p.steelFill}" stroke-width="2.8"/>
      ${svgCalloutCircle((poleCx + ax0 + aw * 0.62) / 2 + 12, ay + braceH * 0.58, '2', p)}

      <!-- 3x FCO Mounting Plates (3) -->
      ${fcoXs.map((fx, i) => `
        <rect x="${(fx - 7).toFixed(1)}" y="${ay - 22}" width="14" height="26" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <circle cx="${fx.toFixed(1)}" cy="${ay - 12}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        ${i === 2 ? svgCalloutCircle(fx + 18, ay - 14, '3', p, 7.5) : ''}
      `).join('')}

      <!-- Collar clamp (4) -->
      <rect x="${poleCx - 18}" y="${ay + braceH - 6}" width="36" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      ${svgCalloutCircle(poleCx - 30, ay + braceH, '4', p, 7.5)}

      <!-- Top span chain dimensions & brace height -->
      ${svgDimChainH(ax0, topSpans, aw / Math.max(barLen, spanSum), ay - 36, p, { totalMm: barLen, extFromY: ay, labelDir: -1, fontSize: 7.8 })}
      ${g.brace_h_mm ? svgDimV(ax0 - 24, ay, ay + braceH, String(g.brace_h_mm), p, -8) : ''}
      <text x="${ax0 + aw * 0.5}" y="${ay + braceH + 56}" fill="${p.inkMid}" font-size="8.2" font-weight="700" text-anchor="middle">Thép hình chính: ${esc(g.profile || 'L70x70x7')} (SL: ${esc(g.qty_bars || 2)} thanh, L = ${barLen} mm)</text>

      <!-- Divider -->
      <line x1="36" y1="330" x2="696" y2="330" stroke="${p.frame}" stroke-width="0.7" stroke-dasharray="5,3" opacity="0.6"/>
      ${boxTitle(352, 348, 'CHI TIẾT GIA CÔNG TỪNG THANH & BẢN MÃ (ĐVT: mm)', p, 10.0)}

      <!-- Detail (1) Top face holes -->
      ${drawSteelBarDetail(
        68, 368, 580, 18, barLen,
        g.bar_top_segs || [barLen],
        `Mặt trên chi tiết ① (${g.profile || 'L70x70x7'}): ${g.bar_top_holes || ''}`,
        `CHI TIẾT ① (MẶT TRÊN) — ${g.profile || 'L70x70x7'}, L = ${barLen} mm`,
        '1', p
      )}

      <!-- Detail (1) Side face holes -->
      ${g.bar_side_segs ? drawSteelBarDetail(
        68, 470, 580, 18, barLen,
        g.bar_side_segs,
        `Mặt bên chi tiết ①: ${g.bar_side_holes || ''}`,
        'CHI TIẾT ① (MẶT BÊN — LỖ BẮT XÀ & THANH CHỐNG)',
        null, p
      ) : ''}

      <!-- Detail (2) Diagonal brace OR Tấm ốp sứ (TBA-104) -->
      ${(g.brace_diag_mm || g.brace_base_mm) ? drawSteelBarDetail(
        68, 582, 320, 16, g.brace_diag_mm || g.brace_base_mm,
        g.brace_base_segs || [30, (g.brace_diag_mm || g.brace_base_mm) - 60, 30],
        `Thanh chống xiên ②: L = ${g.brace_diag_mm || g.brace_base_mm} mm${g.brace_inner_mm ? ` (đoạn trong ${g.brace_inner_mm})` : ''}`,
        'CHI TIẾT ②: THANH CHỐNG XIÊN',
        '2', p
      ) : drawSteelBarDetail(
        68, 582, 320, 18, 100,
        [50, 50],
        `Chi tiết ②: ${esc(sheet.bom?.rows?.[1]?.[1] || 'Tấm ốp sứ')} (${esc(sheet.bom?.rows?.[1]?.[2] || 'L70x70x7')}, L = ${esc(sheet.bom?.rows?.[1]?.[3] || '100')} mm)`,
        'CHI TIẾT ②: TẤM ỐP SỨ / BẢN MÃ',
        '2', p
      )}

      <!-- Detail (3) FCO Mounting Plate (when applicable) -->
      ${(g.fco_plate_mm || g.fco_plate_segs) ? `
      <g transform="translate(432, 580)">
        <text x="115" y="0" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">CHI TIẾT ③: TẤM BẮT FCO${g.fco_plate_angle ? ` (góc ${esc(String(g.fco_plate_angle).replace(/°+$/, ''))}°)` : ''}</text>
        ${svgCalloutCircle(16, 56, '3', p, 8)}
        <rect x="44" y="34" width="144" height="44" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <circle cx="68" cy="56" r="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
        <circle cx="116" cy="56" r="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
        <circle cx="164" cy="56" r="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
        ${g.fco_plate_segs
          ? svgDimChainH(44, g.fco_plate_segs, 144 / (g.fco_plate_segs.reduce((a, b) => a + Number(b), 0) || 1), 94, p, { labelDir: 1, fontSize: 7.4 })
          : `<text x="116" y="96" fill="${p.dimCyan}" font-size="8.2" font-weight="700" text-anchor="middle">L = ${esc(g.fco_plate_mm)} mm</text>`}
      </g>` : ''}

      ${sheet.anomaly ? `
      <rect x="36" y="756" width="666" height="46" rx="4" fill="${p.tblAltBg}" stroke="${p.warnAmber}" stroke-width="1.0" stroke-dasharray="4,2"/>
      <text x="48" y="775" fill="${p.warnAmber}" font-size="8.2" font-weight="800">GHI NHẬN ĐẶC ĐIỂM BẢN VẼ MẪU GỐC (GIỮ NGUYÊN VĂN):</text>
      <text x="48" y="791" fill="${p.inkMid}" font-size="8.0">${esc(sheet.anomaly)}</text>
      ` : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 3. ARM STG — XÀ ĐỠ SỨ TRUNG GIAN (DZTA-105, DZTA-106, TBA-107, TBA-132, TBA-136)
// =========================================================================
function renderArmStgSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 1700);
  const insLen = Number(g.ins_bar_len_mm || 1400);
  const ax0 = 96, aw = 490, ay = 138, braceH = 110;
  const poleCx = variant === 'hinh2' ? ax0 + aw * 0.5 : ax0 + 96;
  const insXs = [ax0 + aw * 0.40, ax0 + aw * 0.65, ax0 + aw * 0.90];

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 52, `LẮP RÁP ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 10.2)}
      ${drawPoleVariant(poleCx, ay - 44, ay + braceH + 44, variant, p)}
      <!-- Main arm (1) -->
      <rect x="${ax0}" y="${ay}" width="${aw}" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      ${svgCalloutCircle(ax0 + aw + 16, ay + 7, '1', p)}
      <!-- Diagonal brace (2) -->
      <line x1="${poleCx + 14}" y1="${ay + braceH}" x2="${ax0 + aw * 0.58}" y2="${ay + 14}" stroke="${p.ink}" stroke-width="5"/>
      <line x1="${poleCx + 14}" y1="${ay + braceH}" x2="${ax0 + aw * 0.58}" y2="${ay + 14}" stroke="${p.steelFill}" stroke-width="2.4"/>
      ${svgCalloutCircle((poleCx + ax0 + aw * 0.58) / 2 + 12, ay + braceH * 0.58, '2', p)}
      <!-- 3x Pin Insulators on bar (3) -->
      ${insXs.map((ix, i) => `
        <line x1="${ix}" y1="${ay}" x2="${ix}" y2="${ay - 28}" stroke="${p.hvRed}" stroke-width="2.5"/>
        <line x1="${ix - 7}" y1="${ay - 10}" x2="${ix + 7}" y2="${ay - 10}" stroke="${p.hvRed}" stroke-width="1.5"/>
        <line x1="${ix - 7}" y1="${ay - 17}" x2="${ix + 7}" y2="${ay - 17}" stroke="${p.hvRed}" stroke-width="1.5"/>
        <line x1="${ix - 6}" y1="${ay - 24}" x2="${ix + 6}" y2="${ay - 24}" stroke="${p.hvRed}" stroke-width="1.5"/>
        ${i === 2 ? svgCalloutCircle(ix + 18, ay - 16, '3', p, 7.5) : ''}
      `).join('')}

      ${svgDimH(ax0, ax0 + aw, ay - 46, `L = ${barLen}`, p, -4)}
      ${svgDimV(ax0 - 24, ay, ay + braceH, String(g.bar2_h_mm || g.brace_h_mm || 725), p, -8)}
      <text x="${ax0 + aw / 2}" y="${ay + braceH + 34}" fill="${p.inkMid}" font-size="8.2" font-weight="700" text-anchor="middle">Thép hình: ${esc(g.profile || 'L70x70x7')} | Xà chính L=${barLen} mm | Thanh bắt sứ L=${insLen} mm</text>

      <line x1="36" y1="322" x2="696" y2="322" stroke="${p.frame}" stroke-width="0.7" stroke-dasharray="5,3" opacity="0.6"/>
      ${boxTitle(352, 342, 'CHI TIẾT GIA CÔNG CÁC THANH XÀ SỨ TRUNG GIAN (ĐVT: mm)', p, 10.0)}

      ${drawSteelBarDetail(68, 360, 580, 18, barLen, g.bar1_segs || [barLen], g.bar1_holes || '', `CHI TIẾT ①: THANH CHÍNH (${g.profile || 'L70x70x7'}, L=${barLen} mm)`, '1', p)}
      ${drawSteelBarDetail(68, 464, 540, 18, insLen, g.bar3_top_segs || g.bar3_side_segs || [insLen], `${g.bar3_top_holes || ''} ${g.bar3_side_holes || ''}`.trim(), `CHI TIẾT ③: THANH BẮT SỨ TRUNG GIAN (L=${insLen} mm)`, '3', p)}
      ${drawSteelBarDetail(68, 570, 340, 16, g.bar2_diag_mm || 1000, g.bar2_base_segs || [30, (g.bar2_diag_mm || 1000) - 60, 30], `Thanh chống xiên ②: L = ${g.bar2_diag_mm || '—'} mm${g.plate_mm ? ` | Bản mã ④: ${g.plate_mm}` : ''}`, 'CHI TIẾT ②: THANH CHỐNG XIÊN', '2', p)}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 4. ARM MBA — XÀ ĐỠ MBA (TBA-108, 108A, 109, 110, 110A, 130, 134)
// =========================================================================
function renderArmMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const barLen = Number(g.bar_len_mm || 2000);
  const ax0 = 92, aw = 510, ay = 140, braceH = 126;
  const poleCx = variant === 'hinh2' ? ax0 + aw * 0.5 : ax0 + 102;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 52, `LẮP RÁP ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 10.2)}
      ${drawPoleVariant(poleCx, ay - 38, ay + braceH + 54, variant, p)}

      <!-- Twin U160 Main Beams (1) -->
      <rect x="${ax0}" y="${ay}" width="${aw}" height="24" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${ax0}" y1="${ay + 4.5}" x2="${ax0 + aw}" y2="${ay + 4.5}" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="5,3"/>
      <line x1="${ax0}" y1="${ay + 19.5}" x2="${ax0 + aw}" y2="${ay + 19.5}" stroke="${p.ink}" stroke-width="0.7" stroke-dasharray="5,3"/>
      ${svgCalloutCircle(ax0 + aw + 16, ay + 12, '1', p)}

      <!-- MBA Tank dashed footprint resting on beam -->
      <rect x="${ax0 + aw * 0.42}" y="${ay - 44}" width="${aw * 0.46}" height="44" fill="none" stroke="${p.inkMid}" stroke-width="1.0" stroke-dasharray="6,3"/>
      <text x="${ax0 + aw * 0.65}" y="${ay - 18}" fill="${p.inkMid}" font-size="8.5" font-weight="700" text-anchor="middle">VỊ TRÍ ĐẶT MBA (TC-MBA ĐỠ ĐẦU NGOÀI)</text>

      <!-- Diagonal Braces (5) -->
      <line x1="${poleCx + 16}" y1="${ay + braceH}" x2="${ax0 + aw * 0.60}" y2="${ay + 24}" stroke="${p.ink}" stroke-width="6"/>
      <line x1="${poleCx + 16}" y1="${ay + braceH}" x2="${ax0 + aw * 0.60}" y2="${ay + 24}" stroke="${p.steelFill}" stroke-width="3"/>
      ${svgCalloutCircle((poleCx + ax0 + aw * 0.60) / 2 + 16, ay + braceH * 0.62, '5', p)}

      <!-- Strut connection indicator at outer end -->
      <line x1="${ax0 + aw - 36}" y1="${ay + 24}" x2="${ax0 + aw - 36}" y2="${ay + braceH + 34}" stroke="${p.inkMid}" stroke-width="1.2" stroke-dasharray="6,3"/>
      <text x="${ax0 + aw - 36}" y="${ay + braceH + 46}" fill="${p.inkMid}" font-size="7.8" font-weight="700" text-anchor="middle">Liên kết TC-MBA (TBA-101)</text>

      ${svgDimH(ax0, ax0 + aw, ay - 56, `L = ${barLen}`, p, -4)}
      ${svgDimV(ax0 - 24, ay, ay + braceH, String(g.brace_h_mm || 725), p, -8)}
      <text x="${ax0 + aw / 2}" y="${ay + braceH + 22}" fill="${p.inkMid}" font-size="8.2" font-weight="700" text-anchor="middle">Dầm chính: 2×${esc(g.profile || 'U160x64x5,5')} (L=${barLen} mm)${g.mba_seat_mm ? ` | Đế đỡ MBA: L=${g.mba_seat_mm} mm` : ''}</text>

      <line x1="36" y1="336" x2="696" y2="336" stroke="${p.frame}" stroke-width="0.7" stroke-dasharray="5,3" opacity="0.6"/>
      ${boxTitle(352, 356, 'CHI TIẾT GIA CÔNG DẦM U160 & THANH CHỐNG (ĐVT: mm)', p, 10.0)}

      ${drawSteelBarDetail(68, 374, 580, 22, barLen, g.bar1_top_segs || [barLen], `Cánh trên dầm ①: ${g.bar1_top_holes || ''}`, `CHI TIẾT ① (CÁNH TRÊN) — ${g.profile || 'U160'}, L = ${barLen} mm`, '1', p, { isChannel: true })}
      ${g.bar1_bot_segs ? drawSteelBarDetail(68, 476, 580, 22, barLen, g.bar1_bot_segs, `Cánh dưới / bụng dầm ①: ${g.bar1_bot_holes || ''}`, 'CHI TIẾT ① (CÁNH DƯỚI — LỖ BẮT CỘT & THANH CHỐNG)', null, p, { isChannel: true }) : ''}

      <!-- Detail MBA seat + Diagonal brace -->
      ${g.mba_seat_segs ? drawSteelBarDetail(68, 582, 270, 16, g.mba_seat_mm || 800, g.mba_seat_segs, `Tấm gối đỡ chân MBA (L=${g.mba_seat_mm || 800} mm)`, 'CHI TIẾT ②: GỐI ĐỠ MBA', '2', p) : ''}
      ${drawSteelBarDetail(376, 582, 272, 16, g.brace_len_mm || g.brace_diag_mm || 1100, [35, (g.brace_len_mm || g.brace_diag_mm || 1100) - 70, 35], `Thanh chống xiên (L=${g.brace_len_mm || g.brace_diag_mm || '—'} mm${g.stiffener_mm ? `, bản mã ${g.stiffener_mm}` : ''})`, 'CHI TIẾT THANH CHỐNG & BẢN MÃ', '5', p)}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p, { minRowH: 14.5, bomFs: 7.6 })
  );
}

// =========================================================================
// 5. CLAMP MBA — CÙM GIỮ / TREO MBA (TBA-111, 112, 112A, 113, 138)
// =========================================================================
function renderClampMbaSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const rColie = g.colie_r_mm || 135;
  const tbLen = g.turnbuckle_mm || 500;
  const barMm = g.bar_mm || 430;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 54, `CHI TIẾT CHẾ TẠO ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 10.4)}

      <!-- Detail (1): Pole Collar Arc -->
      <g transform="translate(80, 108)">
        <text x="130" y="-8" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">CHI TIẾT ①: CỔ DÊ ÔM CỘT (R = ${esc(rColie)} mm)</text>
        ${svgCalloutCircle(20, 96, '1', p)}
        <path d="M 54,96 L 82,96 A 54,54 0 0,1 190,96 L 218,96" fill="none" stroke="${p.ink}" stroke-width="6"/>
        <path d="M 54,96 L 82,96 A 54,54 0 0,1 190,96 L 218,96" fill="none" stroke="${p.steelFill}" stroke-width="3"/>
        <circle cx="136" cy="96" r="50" fill="none" stroke="${p.inkMuted}" stroke-width="0.9" stroke-dasharray="5,3"/>
        <line x1="136" y1="96" x2="174" y2="58" stroke="${p.dimCyan}" stroke-width="0.9" marker-end="url(#arrowEnd)"/>
        <text x="148" y="80" fill="${p.dimCyan}" font-size="8.4" font-weight="700">R${esc(rColie)}</text>
        ${svgDimH(54, 218, 128, `Khai triển L = ${esc(g.colie_dev_mm || '—')} mm`, p, 11)}
        <text x="136" y="158" fill="${p.inkMid}" font-size="8.2" text-anchor="middle">Thép dẹt ${esc(g.colie_w_mm || 80)}×${esc(g.colie_t_mm || 8)} mm</text>
      </g>

      <!-- Detail (2): Stiffener / Lug Plate -->
      <g transform="translate(390, 108)">
        <text x="135" y="-8" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">CHI TIẾT ②: TẤM TAI BẮT TĂNG ĐƠ</text>
        ${svgCalloutCircle(20, 76, '2', p)}
        <rect x="64" y="42" width="146" height="64" rx="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <circle cx="96" cy="74" r="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <circle cx="176" cy="74" r="7" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        ${svgDimH(64, 210, 126, String(g.stiffener_mm || '160×80'), p, 11)}
        <text x="136" y="152" fill="${p.inkMid}" font-size="8.2" text-anchor="middle">${g.stiffener_r_mm ? `Bo tròn R = ${g.stiffener_r_mm} mm` : 'Khoan lỗ lắp bu lông M16'}</text>
      </g>

      <line x1="36" y1="308" x2="696" y2="308" stroke="${p.frame}" stroke-width="0.7" stroke-dasharray="5,3" opacity="0.6"/>

      <!-- Detail (3): Tension Bar -->
      ${drawSteelBarDetail(
        82, 344, 540, 20, Number(barMm) || 430,
        [35, Math.max(100, (Number(barMm) || 430) - 70), 35],
        `${g.bar_holes || '2 lỗ Ø18'} — L = ${barMm} mm`,
        `CHI TIẾT ③: THANH KẸP / THANH GIỮ MBA (L = ${barMm} mm)`,
        '3', p
      )}

      <!-- Detail (4): Turnbuckle -->
      <g transform="translate(82, 492)">
        <text x="270" y="0" fill="${p.ink}" font-size="9.2" font-weight="800" text-anchor="middle">CHI TIẾT ④: TĂNG ĐƠ GIỮ MBA (${esc(g.turnbuckle_spec || 'M16')}, L = ${esc(tbLen)} mm)</text>
        ${svgCalloutCircle(10, 62, '4', p)}
        <!-- Left eye + rod -->
        <circle cx="62" cy="62" r="14" fill="none" stroke="${p.ink}" stroke-width="2.5"/>
        <line x1="76" y1="62" x2="196" y2="62" stroke="${p.ink}" stroke-width="4"/>
        <!-- Center body -->
        <rect x="196" y="46" width="150" height="32" rx="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <rect x="218" y="54" width="106" height="16" rx="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
        <!-- Right rod + hook/eye -->
        <line x1="346" y1="62" x2="466" y2="62" stroke="${p.ink}" stroke-width="4"/>
        <circle cx="480" cy="62" r="14" fill="none" stroke="${p.ink}" stroke-width="2.5"/>
        ${svgDimH(48, 494, 108, `L = ${tbLen}`, p, 11)}
        ${g.turnbuckle_body_mm ? svgDimH(196, 346, 32, `Thân ${g.turnbuckle_body_mm}`, p, -5) : ''}
      </g>

      ${sheet.anomaly ? `
      <rect x="36" y="688" width="666" height="54" rx="4" fill="${p.tblAltBg}" stroke="${p.warnAmber}" stroke-width="1.0" stroke-dasharray="4,2"/>
      <text x="48" y="707" fill="${p.warnAmber}" font-size="8.2" font-weight="800">GHI NHẬN ĐẶC ĐIỂM BẢN VẼ MẪU GỐC (GIỮ NGUYÊN VĂN):</text>
      <text x="48" y="724" fill="${p.inkMid}" font-size="8.0">${esc(sheet.anomaly)}</text>
      ` : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 6. ARM CABINET — XÀ ĐỠ TỦ ĐIỆN (TBA-114, 115, DZTA-115A, 116, 131, 135)
// =========================================================================
function renderArmCabSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const variant = g.variant || 'single';
  const tierSp = g.tier_spacing_mm || 760;
  const bar1Len = Number(g.bar1_len_mm || 1200);
  const bar2Len = Number(g.bar2_len_mm || 500);
  const poleCx = variant === 'hinh2' ? 350 : 210;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 52, `LẮP RÁP ${sheet.title} (${sheet.symbol || sheet.drawing_no})`, p, 10.2)}
      ${drawPoleVariant(poleCx, 88, 346, variant, p)}

      <!-- Upper & Lower Bracket Tiers (spacing 760mm matching TBA-139!) -->
      <rect x="116" y="136" width="468" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="116" y="274" width="468" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      ${svgCalloutCircle(600, 143, '1', p)}
      ${svgCalloutCircle(600, 281, '2', p)}

      <!-- Dashed LV Cabinet outline -->
      <rect x="160" y="96" width="380" height="230" fill="none" stroke="${p.lvBlue}" stroke-width="1.2" stroke-dasharray="6,3"/>
      <text x="350" y="214" fill="${p.lvBlue}" font-size="9.5" font-weight="800" text-anchor="middle">VỊ TRÍ LẮP VỎ TỦ ĐIỆN HẠ THẾ (TBA-139)</text>

      ${svgDimV(74, 143, 281, `${tierSp}`, p, -8)}
      ${svgDimH(116, 584, 78, `L1 = ${bar1Len}`, p, -4)}

      <line x1="36" y1="364" x2="696" y2="364" stroke="${p.frame}" stroke-width="0.7" stroke-dasharray="5,3" opacity="0.6"/>
      ${boxTitle(352, 384, 'CHI TIẾT GIA CÔNG CÁC THANH XÀ ĐỠ TỦ ĐIỆN (ĐVT: mm)', p, 10.0)}

      ${drawSteelBarDetail(68, 408, 570, 20, bar1Len, g.bar1_segs || [bar1Len], g.bar1_holes || '', `CHI TIẾT ①: THANH ĐỠ TỦ CHÍNH (${g.profile || 'L70x70x7'}, L = ${bar1Len} mm)`, '1', p)}
      ${drawSteelBarDetail(68, 534, 380, 18, bar2Len, [40, Math.max(80, bar2Len - 80), 40], `Thanh ốp / giữ sau cột (${g.profile || 'L70x70x7'}, L = ${bar2Len} mm)`, 'CHI TIẾT ②: THANH KẸP SAU CỘT', '2', p)}

      ${sheet.anomaly ? `
      <rect x="36" y="688" width="666" height="54" rx="4" fill="${p.tblAltBg}" stroke="${p.warnAmber}" stroke-width="1.0" stroke-dasharray="4,2"/>
      <text x="48" y="707" fill="${p.warnAmber}" font-size="8.2" font-weight="800">GHI NHẬN ĐẶC ĐIỂM BẢN VẼ MẪU GỐC (GIỮ NGUYÊN VĂN):</text>
      <text x="48" y="724" fill="${p.inkMid}" font-size="8.0">${esc(sheet.anomaly)}</text>
      ` : ''}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + renderRightColumn(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 7. TBA-117: THANH ĐỠ CSV (TĐ-CSV)
// =========================================================================
function renderArmCsvSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const barLen = Number(g.bar_len_mm || 350);
  const segs = g.segs || [25, 300, 25];

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 54, 'BỐ TRÍ THANH ĐỠ CHỐNG SÉT VAN TRÊN NẮP MBA (TĐ-CSV)', p, 10.4)}

      <!-- MBA Lid Top Plan + 3x TĐ-CSV Bars -->
      <rect x="110" y="96" width="460" height="176" rx="8" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="340" y="256" fill="${p.inkMid}" font-size="9.0" font-weight="700" text-anchor="middle">MẶT BẰNG NẮP MÁY BIẾN ÁP (BỐ TRÍ 3 THANH ĐỠ CSV)</text>
      ${[190, 340, 490].map((cx, i) => `
        <!-- HV Bushing -->
        <circle cx="${cx}" cy="156" r="14" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.8"/>
        <circle cx="${cx}" cy="156" r="5" fill="${p.hvRed}"/>
        <text x="${cx}" y="182" fill="${p.hvRed}" font-size="8.0" font-weight="700" text-anchor="middle">Sứ CA Pha ${['A', 'B', 'C'][i]}</text>
        <!-- TĐ-CSV Steel Bar L=350 -->
        <rect x="${cx - 10}" y="82" width="20" height="58" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <!-- LA Surge Arrester -->
        <circle cx="${cx}" cy="92" r="9" fill="${p.warnAmber}" fill-opacity="0.22" stroke="${p.warnAmber}" stroke-width="1.6"/>
        <text x="${cx}" y="72" fill="${p.ink}" font-size="8.2" font-weight="800" text-anchor="middle">CSV-${['A', 'B', 'C'][i]}</text>
      `).join('')}
      ${svgCalloutCircle(526, 108, '1', p)}

      <line x1="36" y1="316" x2="696" y2="316" stroke="${p.frame}" stroke-width="0.7" stroke-dasharray="5,3" opacity="0.6"/>
      ${boxTitle(352, 344, 'CHI TIẾT GIA CÔNG THANH ĐỠ CSV ① (TỶ LỆ 1:2 — ĐVT: mm)', p, 10.2)}

      <!-- Enlarged Detail (1): L50x50x5 L=350 (25 + 300 + 25), 2 holes Ø20 -->
      ${drawSteelBarDetail(112, 386, 480, 36, barLen, segs, `${g.profile || 'L50x50x5'} — ${g.holes || '2 lỗ Ø20'}`, `CHI TIẾT ①: THANH ĐỠ CSV (${g.profile || 'L50x50x5'}, L = ${barLen} mm)`, '1', p)}

      <!-- Cross-section L50x50x5 -->
      <g transform="translate(278, 536)">
        <text x="64" y="0" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">MẶT CẮT ${esc(g.profile || 'L50x50x5')}</text>
        <path d="M 30,22 L 42,22 L 42,88 L 108,88 L 108,100 L 30,100 Z" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="1.6"/>
        ${svgDimV(14, 22, 100, '50', p, -7)}
        ${svgDimH(30, 108, 118, '50', p, 11)}
        <text x="122" y="96" fill="${p.inkMid}" font-size="8.2" font-weight="700">t = 5 mm</text>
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
// 8. GND WIRE — DÂY NỐI TIẾP ĐỊA CỘT 12m / 14m / 16m (TBA-118, 119, 119A)
// =========================================================================
function renderGndWireSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const poleM = g.pole_m || 12;
  const elevs = Array.isArray(g.elevs_mm) ? g.elevs_mm : ['+0.00', '+1.50', '+4.00', '+7.50', '+9.00', '+10.20'];

  const px = 148, yTop = 94, yBot = 678;
  const stepY = (yBot - yTop) / Math.max(1, elevs.length - 1);

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(248, 52, `BỐ TRÍ DÂY TIẾP ĐỊA TRÊN CỘT ${poleM}m (${sheet.drawing_no})`, p, 10.0)}

      <!-- Pole -->
      <polygon points="${px - 10},${yTop} ${px + 10},${yTop} ${px + 18},${yBot} ${px - 18},${yBot}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <!-- Ground line -->
      <line x1="68" y1="${yBot}" x2="310" y2="${yBot}" stroke="${p.ink}" stroke-width="1.8"/>
      <rect x="68" y="${yBot}" width="242" height="20" fill="url(#soilHatch)" stroke="none"/>

      <!-- Lightning down-wire (left) & Working grounding wire (right) -->
      <line x1="${px - 16}" y1="${yTop + 20}" x2="${px - 24}" y2="${yBot + 24}" stroke="${p.gndGreen}" stroke-width="2.2"/>
      <line x1="${px + 16}" y1="${yTop + 140}" x2="${px + 24}" y2="${yBot + 24}" stroke="${p.gndGreen}" stroke-width="2.2" stroke-dasharray="6,2"/>
      ${svgCalloutCircle(px - 42, yTop + 190, '1', p, 8)}
      <text x="${px - 56}" y="${yTop + 194}" fill="${p.gndGreen}" font-size="7.8" font-weight="700" text-anchor="end">Dây TĐ sét Ø10</text>
      ${svgCalloutCircle(px + 42, yTop + 260, '2', p, 8)}
      <text x="${px + 54}" y="${yTop + 264}" fill="${p.gndGreen}" font-size="7.8" font-weight="700">Dây TĐ làm việc Ø10</text>

      <!-- Elevation ticks from exact PDF elevs_mm -->
      ${elevs.map((ev, i) => {
        const ey = yBot - i * stepY;
        return `
          <line x1="${px + 18}" y1="${ey.toFixed(1)}" x2="${px + 110}" y2="${ey.toFixed(1)}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="4,2"/>
          <polygon points="${px + 110},${ey.toFixed(1)} ${px + 105},${(ey - 6).toFixed(1)} ${px + 115},${(ey - 6).toFixed(1)}" fill="none" stroke="${p.dimCyan}" stroke-width="1.0"/>
          <text x="${px + 120}" y="${(ey + 3).toFixed(1)}" fill="${p.dimCyan}" font-size="8.6" font-weight="700">${esc(String(ev))}</text>
        `;
      }).join('')}

      <!-- Center: Detail Cờ nối đất + CSV Wiring -->
      <g transform="translate(366, 94)">
        ${boxTitle(164, 0, 'CHI TIẾT CỜ NỐI ĐẤT (KHUY TIẾP ĐỊA)', p, 9.6)}
        <rect x="64" y="34" width="180" height="44" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <circle cx="96" cy="56" r="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <circle cx="212" cy="56" r="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <line x1="244" y1="56" x2="292" y2="56" stroke="${p.gndGreen}" stroke-width="3.2"/>
        ${svgDimH(64, 244, 96, 'L = 100 ÷ 150 mm (thép dẹt -40x4)', p, 11)}
        <text x="164" y="128" fill="${p.inkMid}" font-size="8.2" font-weight="700" text-anchor="middle">Số lượng cờ nối đất: ${esc(g.flag_qty || '—')} cái — Bu lông M12</text>
      </g>

      <g transform="translate(366, 280)">
        ${boxTitle(164, 0, 'SƠ ĐỒ ĐẤU TIẾP ĐỊA CHỐNG SÉT VAN & VỎ MBA', p, 9.4)}
        <rect x="34" y="24" width="260" height="170" rx="6" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.0"/>
        ${[92, 164, 236].map((cx, i) => `
          <rect x="${cx - 12}" y="44" width="24" height="36" fill="${p.warnAmber}" fill-opacity="0.18" stroke="${p.warnAmber}" stroke-width="1.4"/>
          <text x="${cx}" y="66" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">CSV ${['A', 'B', 'C'][i]}</text>
          <line x1="${cx}" y1="80" x2="${cx}" y2="112" stroke="${p.gndGreen}" stroke-width="2.0"/>
        `).join('')}
        <line x1="92" y1="112" x2="236" y2="112" stroke="${p.gndGreen}" stroke-width="2.4"/>
        <line x1="164" y1="112" x2="164" y2="168" stroke="${p.gndGreen}" stroke-width="2.4"/>
        <text x="164" y="184" fill="${p.gndGreen}" font-size="8.3" font-weight="800" text-anchor="middle">Nối chung hệ tiếp địa cột & vỏ MBA / vỏ tủ</text>
      </g>

      <g transform="translate(366, 514)">
        <rect x="24" y="0" width="286" height="126" rx="5" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="0.9"/>
        <text x="167" y="20" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">THÔNG SỐ CHÍNH CỘT ${poleM}m</text>
        <text x="38" y="42" fill="${p.inkMid}" font-size="8.4">• Dây tiếp địa chống sét: L = ${esc(g.lightning_wire_mm || '—')} mm</text>
        <text x="38" y="62" fill="${p.inkMid}" font-size="8.4">• Dây tiếp địa làm việc: L = ${esc(g.work_wire_mm || '—')} mm</text>
        <text x="38" y="82" fill="${p.inkMid}" font-size="8.4">• Dây nối CSV — thân cột: L = ${esc(g.csv_wire_mm || '—')} mm</text>
        <text x="38" y="102" fill="${p.inkMid}" font-size="8.4">• Ống nhựa luồn dây bảo vệ dọc thân cột</text>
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
// 9. GND PLAN — TIẾP ĐỊA GIẾNG (TBA-120..122) & TIẾP ĐỊA TRẠM (TBA-122A)
// =========================================================================
function renderGndPlanSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};
  if (sheet.id === 'TBA-122A' || g.type === 'station_rods') {
    const activeCode = result?.sample_drawings?.grounding_active_code || 'TĐ-24';
    const variants = Array.isArray(sheet.variants_bom) ? sheet.variants_bom : [];
    const cols = [
      { label: 'Mã hệ TĐ', w: 68, align: 'center', bold: true },
      { label: 'Số cọc L63×6 (2m)', w: 74, align: 'center' },
      { label: 'Dây Ø12 (mm)', w: 80, align: 'right' },
      { label: 'KL cọc (kg)', w: 68, align: 'right' },
      { label: 'KL dây Ø12', w: 66, align: 'right' },
      { label: 'Chưa mạ', w: 66, align: 'right' },
      { label: 'Đã mạ', w: 66, align: 'right' },
      { label: 'Trừ lỗ', w: 52, align: 'right' },
      { label: 'Sau trừ (mạ)', w: 74, align: 'right', bold: true },
    ];
    const rows = variants.map((v) => ({
      _summary: v.code === activeCode,
      cells: [
        v.code === activeCode ? `${v.code} ★` : v.code,
        String(v.rods),
        fmtVn(v.wire_mm, 0),
        fmtVn(v.rod_kg, 2),
        fmtVn(v.wire_kg, 2),
        fmtVn(v.bare_kg, 2),
        fmtVn(v.galv_kg, 2),
        fmtVn(v.cut_kg, 2),
        fmtVn(v.net_galv_kg, 2),
      ],
    }));
    const tbl = svgWrappedTable(678, 48, 'BẢNG KÊ NGUYÊN VẬT LIỆU 5 CẤU HÌNH TIẾP ĐỊA TRẠM (TBA-122A)', cols, rows, p, { fontSize: 7.9, headFs: 7.8, minRowH: 21, headH: 28 });
    const nRes = svgSampleNotes(678, 48 + tbl.height + 12, 614, sheet.notes || [], p, 7.6);

    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        ${boxTitle(340, 54, `MẶT BẰNG & MẶT CẮT HỆ TIẾP ĐỊA TRẠM (${activeCode} — TBA-122A)`, p, 10.4)}
        <!-- Plan of 2-row rod grid -->
        <rect x="64" y="92" width="552" height="230" fill="${p.soilBg}" stroke="${p.frame}" stroke-width="0.9"/>
        <!-- Trench lines -->
        <line x1="108" y1="152" x2="572" y2="152" stroke="${p.gndGreen}" stroke-width="2.6"/>
        <line x1="108" y1="262" x2="572" y2="262" stroke="${p.gndGreen}" stroke-width="2.6"/>
        <line x1="108" y1="152" x2="108" y2="262" stroke="${p.gndGreen}" stroke-width="2.6"/>
        <line x1="572" y1="152" x2="572" y2="262" stroke="${p.gndGreen}" stroke-width="2.6"/>
        <!-- Pole anchor -->
        <circle cx="108" cy="207" r="14" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
        <text x="108" y="210" fill="${p.ink}" font-size="7.5" font-weight="800" text-anchor="middle">CỘT</text>
        <!-- Rods L63x63x6 spacing 4000mm -->
        ${[160, 240, 320, 400, 480, 560].map((rx) => `
          <circle cx="${rx}" cy="152" r="5" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="1"/>
          <circle cx="${rx}" cy="262" r="5" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="1"/>
        `).join('')}
        ${svgDimH(160, 240, 124, '4000', p, -4)}
        ${svgDimH(240, 320, 124, '4000', p, -4)}
        ${svgDimV(596, 152, 262, '4000', p, 12)}
        <text x="340" y="304" fill="${p.inkMid}" font-size="8.4" font-weight="700" text-anchor="middle">Cọc tiếp địa ${esc(g.rod_profile || 'L63x63x6')} dài ${esc(g.rod_len_mm || 2000)} mm | Dây liên kết ${esc(g.tie_wire || 'Φ12')} | Dây lên cột ${esc(g.down_wire || 'Φ10')}</text>

        <!-- Cross-section of Trench 400x700 + Rod 2000 -->
        <g transform="translate(64, 360)">
          ${boxTitle(276, 10, 'MẶT CẮT RÃNH TIẾP ĐỊA (400×700) & CỌC L63×63×6 DÀI 2000', p, 9.6)}
          <line x1="36" y1="68" x2="516" y2="68" stroke="${p.ink}" stroke-width="1.6"/>
          <rect x="36" y="68" width="480" height="22" fill="url(#soilHatch)" stroke="none"/>
          <!-- Trench 400x700 -->
          <rect x="224" y="68" width="104" height="86" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.2" stroke-dasharray="5,3"/>
          <!-- Horizontal tie bar Φ12 -->
          <circle cx="276" cy="154" r="5" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="1.1"/>
          <!-- Driven rod L63x63x6 L=2000 -->
          <rect x="272" y="148" width="8" height="196" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
          <polygon points="272,344 280,344 276,356" fill="${p.ink}"/>
          ${svgDimH(224, 328, 48, `${g.trench_w_mm || 400}`, p, -4)}
          ${svgDimV(194, 68, 154, `${g.trench_d_mm || 700}`, p, -8)}
          ${svgDimV(352, 148, 356, `${g.rod_len_mm || 2000}`, p, 12)}
          <text x="430" y="158" fill="${p.gndGreen}" font-size="8.2" font-weight="700">Mối hàn E42 h=6mm</text>
          <text x="430" y="172" fill="${p.inkMid}" font-size="7.8">L≥100mm, sơn chống rỉ</text>
        </g>
      </g>
    `;
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + tbl.svg + nRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
    );
  }

  // Deep-well grounding (TBA-120A TĐG-1C, TBA-120 TĐG-3C, TBA-121 TĐG-6C, TBA-122 TĐG-9C)
  const wells = Number(g.wells || 3);
  const auxRods = Number(g.aux_rods || 0);
  const wellSp = g.well_spacing_m || 10;
  const colsW = wells <= 3 ? wells : (wells <= 6 ? 3 : 3);
  const rowsW = Math.ceil(wells / colsW);
  const wx0 = 156, wy0 = 138;
  const wStepX = colsW > 1 ? Math.min(180, 380 / (colsW - 1)) : 0;
  const wStepY = rowsW > 1 ? Math.min(82, 160 / (rowsW - 1)) : 0;

  let wellNodes = [];
  for (let i = 0; i < wells; i++) {
    const r = Math.floor(i / colsW), c = i % colsW;
    wellNodes.push([wx0 + c * wStepX, wy0 + r * wStepY]);
  }
  const wellLinks = wellNodes.map((pt, i) => i > 0 ? `<line x1="${wellNodes[i - 1][0]}" y1="${wellNodes[i - 1][1]}" x2="${pt[0]}" y2="${pt[1]}" stroke="${p.gndGreen}" stroke-width="2.4"/>` : '').join('');

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(352, 52, `MẶT BẰNG TIẾP ĐỊA GIẾNG ${sheet.symbol || ''} (${wells} GIẾNG SÂU ${g.well_depth_m || 10}m)`, p, 10.2)}
      <rect x="48" y="80" width="632" height="270" fill="${p.soilBg}" stroke="${p.frame}" stroke-width="0.9"/>

      <!-- Pole -->
      <circle cx="92" cy="${wy0}" r="14" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <text x="92" y="${wy0 + 3}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">TRỤ</text>
      <line x1="106" y1="${wy0}" x2="${wx0}" y2="${wy0}" stroke="${p.gndGreen}" stroke-width="2.4"/>

      <!-- Auxiliary rods L63 if present -->
      ${auxRods > 0 ? [0, 1, 2, 3].slice(0, auxRods).map((k) => {
        const ax = 72 + (k % 2) * 40;
        const ay = wy0 + 48 + Math.floor(k / 2) * 40;
        return `<line x1="92" y1="${wy0 + 14}" x2="${ax}" y2="${ay}" stroke="${p.gndGreen}" stroke-width="1.5" stroke-dasharray="4,2"/>
                <rect x="${ax - 4}" y="${ay - 4}" width="8" height="8" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="0.9"/>`;
      }).join('') : ''}

      <!-- Well Nodes -->
      ${wellLinks}
      ${wellNodes.map(([wx, wy], i) => `
        <circle cx="${wx}" cy="${wy}" r="11" fill="${p.bg}" stroke="${p.gndGreen}" stroke-width="2.2"/>
        <circle cx="${wx}" cy="${wy}" r="4.5" fill="${p.gndGreen}"/>
        <text x="${wx}" y="${wy - 15}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">G${i + 1}</text>
      `).join('')}

      ${wellNodes.length >= 2 ? svgDimH(wellNodes[0][0], wellNodes[1][0], wy0 - 34, `${wellSp} m`, p, -4) : ''}
      <text x="364" y="336" fill="${p.inkMid}" font-size="8.2" font-weight="700" text-anchor="middle">Khoan ${wells} giếng sâu ${g.well_depth_m || 10}m (ống thép mạ kẽm ${esc(g.pipe_spec || 'Φ42-6m dày 2,3mm')})${auxRods ? ` + ${auxRods} cọc phụ L63 (a=${g.aux_rod_spacing_m || 3}m)` : ''}</text>

      <!-- Bottom: Deep-Well Vertical Section -->
      <g transform="translate(48, 380)">
        ${boxTitle(316, 12, 'MẶT CẮT GIẾNG KHOAN TIẾP ĐỊA SÂU 10m (ỐNG Ø42-6m)', p, 9.8)}
        <line x1="40" y1="62" x2="590" y2="62" stroke="${p.ink}" stroke-width="1.6"/>
        <rect x="40" y="62" width="550" height="22" fill="url(#soilHatch)" stroke="none"/>
        <!-- Trench 400x700 -->
        <rect x="268" y="62" width="96" height="54" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.1" stroke-dasharray="5,3"/>
        <!-- Drilled shaft 10m -->
        <rect x="298" y="116" width="36" height="248" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2" stroke-dasharray="4,2"/>
        <!-- Galvanized Steel Pipe Ø42-6m inside lower 6m -->
        <rect x="311" y="210" width="10" height="150" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.5"/>
        <!-- Connecting Rod Φ12 -->
        <line x1="316" y1="108" x2="316" y2="210" stroke="${p.gndGreen}" stroke-width="2.8"/>
        <line x1="120" y1="108" x2="510" y2="108" stroke="${p.gndGreen}" stroke-width="2.6"/>

        ${svgDimV(240, 62, 116, '700', p, -7)}
        ${svgDimV(194, 62, 364, '10.000 (10m)', p, -8)}
        ${svgDimV(370, 210, 360, 'Ống Ø42 L=6000', p, 12)}
        <text x="480" y="156" fill="${p.inkMid}" font-size="8.2">• Lấp đất đầm chặt lớp 20cm</text>
        <text x="480" y="174" fill="${p.inkMid}" font-size="8.2">• Dây nối ống Ø12 hàn E42</text>
        <text x="480" y="192" fill="${p.inkMid}" font-size="8.2">• Hóa chất giảm điện trở / đất mịn</text>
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
// 10. SĐNL & MẶT CẮT — TBA-123, TBA-124, TBA-125, TBA-126, TBA-127
// =========================================================================
function renderSdnlSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};
  const elec = result?.electrical || {};
  const variant = g.variant || 'single';
  const elevs = Array.isArray(g.elevs) ? g.elevs : ['9.000', '7.500', '4.000', '1.500', '00'];
  const sd = result?.sample_drawings || {};
  const activeMap = sd.sheet_data || {};

  // Find active arm labels for callouts
  const findSym = (cat) => {
    const found = Object.values(activeMap).find((s) => s.category === cat);
    return found ? `${found.symbol || found.drawing_no} (${found.drawing_no})` : '';
  };

  const px = 240, yTop = 94, yGnd = 686;
  const yFco = 200, yStg = 290, yMba = 456, yCab = 594;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(284, 52, `${sheet.title} (${sheet.drawing_no})`, p, 10.2)}

      <!-- Pole(s) -->
      ${drawPoleVariant(px, yTop, yGnd, variant === 'dual_doc' ? 'dual' : variant, p)}
      <line x1="96" y1="${yGnd}" x2="508" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.8"/>
      <rect x="96" y="${yGnd}" width="412" height="18" fill="url(#soilHatch)" stroke="none"/>

      <!-- Top arm -->
      <rect x="${px - 58}" y="${yTop + 14}" width="116" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="${px + 72}" y="${yTop + 21}" fill="${p.ink}" font-size="8.0" font-weight="700">${esc(g.top_arm_label || 'Xà đỉnh cột')}</text>

      <!-- FCO arm -->
      <rect x="${px - 22}" y="${yFco}" width="154" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      ${[px + 48, px + 84, px + 120].map((fx) => `<line x1="${fx}" y1="${yFco}" x2="${fx + 7}" y2="${yFco - 24}" stroke="${p.hvRed}" stroke-width="2.4"/>`).join('')}
      <text x="${px + 142}" y="${yFco + 4}" fill="${p.hvRed}" font-size="8.0" font-weight="700">FCO — ${esc(findSym('arm_fco'))}</text>

      <!-- STG arm -->
      <rect x="${px - 22}" y="${yStg}" width="144" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      ${[px + 48, px + 84, px + 120].map((sx) => `<line x1="${sx}" y1="${yStg}" x2="${sx}" y2="${yStg - 18}" stroke="${p.hvRed}" stroke-width="2.0"/>`).join('')}
      <text x="${px + 134}" y="${yStg + 4}" fill="${p.ink}" font-size="8.0" font-weight="700">Sứ TG — ${esc(findSym('arm_stg'))}</text>

      <!-- MBA arm + MBA + TC-MBA + TBA-129 -->
      <rect x="${px - 18}" y="${yMba}" width="176" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="${px + 46}" y="${yMba - 76}" width="92" height="76" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <text x="${px + 92}" y="${yMba - 34}" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">MBA</text>
      <text x="${px + 92}" y="${yMba - 20}" fill="${p.hvRed}" font-size="8.2" font-weight="800" text-anchor="middle">${esc(elec.mba_kva || 400)} kVA</text>
      <!-- TC-MBA vertical strut -->
      <rect x="${px + 132}" y="${yMba + 14}" width="14" height="${yGnd - (yMba + 14)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <!-- TBA-129 Foundation 600x600x500 -->
      <rect x="${px + 114}" y="${yGnd}" width="50" height="28" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="1.3"/>
      <text x="${px + 168}" y="${yMba + 8}" fill="${p.ink}" font-size="8.0" font-weight="700">${esc(findSym('arm_mba'))}</text>
      <text x="${px + 168}" y="${yMba + 76}" fill="${p.inkMid}" font-size="7.8" font-weight="700">TC-MBA (TBA-101)</text>
      <text x="${px + 172}" y="${yGnd + 20}" fill="${p.inkMid}" font-size="7.8" font-weight="700">Móng TBA-129</text>

      <!-- LV Cabinet at +1.500 -->
      <rect x="${px - 98}" y="${yCab - 70}" width="66" height="70" fill="${p.cabFill}" stroke="${p.lvBlue}" stroke-width="1.5"/>
      <text x="${px - 65}" y="${yCab - 32}" fill="${p.lvBlue}" font-size="8.2" font-weight="800" text-anchor="middle">TỦ HT</text>
      <text x="${px - 65}" y="${yCab - 18}" fill="${p.inkMid}" font-size="7.4" text-anchor="middle">${esc(findSym('arm_cab').split(' ')[0] || 'XĐTD')}</text>

      <!-- Exact Sample Elevation Callouts on Left (generous border clearance) -->
      ${[yFco, yStg, yMba, yCab, yGnd].map((ey, i) => {
        const lbl = elevs[i] || '';
        return lbl ? `
          <line x1="112" y1="${ey}" x2="${px - 26}" y2="${ey}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="3,2"/>
          <text x="108" y="${ey + 3}" fill="${p.dimCyan}" font-size="8.0" font-weight="800" text-anchor="end">${esc(lbl)}</text>
        ` : '';
      }).join('')}

      ${g.note ? `<text x="284" y="742" fill="${p.inkMid}" font-size="8.4" font-weight="700" text-anchor="middle">Lưu ý mẫu: ${esc(g.note)}</text>` : ''}

      <!-- RIGHT TOP: SƠ ĐỒ NGUYÊN LÝ (Single-Line Diagram) -->
      <g transform="translate(566, 52)">
        <rect x="0" y="14" width="716" height="588" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.0"/>
        ${boxTitle(358, 36, `SƠ ĐỒ NGUYÊN LÝ TRẠM BIẾN ÁP ${elec.mba_kva || 400}kVA — ${elec.voltage_label || '22/0,4kV'}`, p, 10.6)}

        <!-- 22/35kV Overhead Bus -->
        <line x1="120" y1="84" x2="596" y2="84" stroke="${p.hvRed}" stroke-width="3.0"/>
        <text x="358" y="72" fill="${p.hvRed}" font-size="9.4" font-weight="800" text-anchor="middle">ĐƯỜNG DÂY TRUNG ÁP ${esc(elec.voltage_hv_kv || 22)} kV${inp?.feeder_name ? ` — XT ${esc(inp.feeder_name)}` : ''}${inp?.pole_number ? ` (VỊ TRÍ ${esc(inp.pole_number)})` : ''}</text>
        <line x1="358" y1="84" x2="358" y2="128" stroke="${p.hvRed}" stroke-width="2.2"/>

        <!-- FCO -->
        <line x1="358" y1="128" x2="374" y2="162" stroke="${p.hvRed}" stroke-width="2.4"/>
        <rect x="354" y="136" width="16" height="18" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.3" transform="rotate(-24 362 145)"/>
        <circle cx="358" cy="128" r="2.8" fill="${p.hvRed}"/>
        <circle cx="358" cy="166" r="2.8" fill="${p.hvRed}"/>
        <text x="394" y="146" fill="${p.ink}" font-size="8.8" font-weight="800">3×${esc(elec.fco_code || 'FCO 24kV-100A')}</text>
        <text x="394" y="160" fill="${p.inkMid}" font-size="8.0">Dây chảy: ${esc(elec.fuse_code || '15K')}</text>

        <!-- LA branch -->
        <line x1="358" y1="166" x2="358" y2="236" stroke="${p.hvRed}" stroke-width="2.2"/>
        <line x1="358" y1="196" x2="220" y2="196" stroke="${p.hvRed}" stroke-width="1.8"/>
        <rect x="206" y="196" width="28" height="36" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="1.6"/>
        <line x1="220" y1="232" x2="220" y2="256" stroke="${p.gndGreen}" stroke-width="2.0"/>
        <line x1="208" y1="256" x2="232" y2="256" stroke="${p.gndGreen}" stroke-width="1.8"/>
        <line x1="212" y1="261" x2="228" y2="261" stroke="${p.gndGreen}" stroke-width="1.5"/>
        <line x1="216" y1="266" x2="224" y2="266" stroke="${p.gndGreen}" stroke-width="1.2"/>
        <text x="196" y="212" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="end">3×${esc(elec.la_code || 'LA-18kV')}</text>
        <text x="196" y="226" fill="${p.inkMid}" font-size="7.8" text-anchor="end">Lắp trên TĐ-CSV (TBA-117)</text>

        <!-- MBA Symbol -->
        <circle cx="358" cy="260" r="24" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="2.2"/>
        <circle cx="358" cy="292" r="24" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="2.2"/>
        <text x="358" y="264" fill="${p.hvRed}" font-size="11" font-weight="800" text-anchor="middle">Δ</text>
        <text x="358" y="298" fill="${p.lvBlue}" font-size="11" font-weight="800" text-anchor="middle">Yo</text>
        <text x="398" y="262" fill="${p.ink}" font-size="9.2" font-weight="800">MBA 3 PHA ${esc(elec.mba_kva || 400)} kVA — ${esc(elec.voltage_label || '22/0,4kV')}</text>
        <text x="398" y="278" fill="${p.inkMid}" font-size="8.1">Tổ nối dây: Dyn11 | Po=${esc(elec.po_w)}W | Pk=${esc(elec.pk_w)}W | Uk=${esc(elec.uk_pct)}%</text>
        <text x="398" y="294" fill="${p.inkMid}" font-size="8.1">I1đm=${esc(elec.i1_dm_a)}A | I2đm=${esc(elec.i2_dm_a)}A</text>

        <!-- LV Cable down to Cabinet -->
        <line x1="358" y1="316" x2="358" y2="394" stroke="${p.lvBlue}" stroke-width="2.8"/>
        <text x="374" y="352" fill="${p.lvBlue}" font-size="8.4" font-weight="700">Cáp hạ áp: ${esc(elec.lv_cable_spec || '')}</text>

        <!-- Dashed Cabinet Box -->
        <rect x="116" y="380" width="484" height="196" fill="none" stroke="${p.lvBlue}" stroke-width="1.3" stroke-dasharray="6,3"/>
        <text x="128" y="396" fill="${p.lvBlue}" font-size="8.0" font-weight="800">TỦ ĐIỆN HẠ THẾ 0,4 kV (${esc(elec.cabinet_size_mm || '')})</text>
        <text x="590" y="396" fill="${p.inkMid}" font-size="7.8" font-weight="700" text-anchor="end">${(elec.mba_kva || 400) <= 400 ? 'Mẫu TBA-139' : 'Ngoài mẫu 400kVA'}</text>

        <!-- Main MCCB + 3xTI + Meter -->
        <rect x="342" y="406" width="32" height="32" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.8"/>
        <text x="358" y="426" fill="${p.lvBlue}" font-size="8.4" font-weight="800" text-anchor="middle">AT</text>
        <text x="386" y="422" fill="${p.ink}" font-size="8.6" font-weight="800">MCCB tổng ${esc(elec.mccb_a || 630)}A — 3P</text>
        <text x="386" y="436" fill="${p.inkMid}" font-size="8.0">3×TI ${esc(elec.ti_ratio || '600/5A')} + Công tơ điện tử 3 pha</text>

        <!-- LV Busbar -->
        <line x1="168" y1="472" x2="548" y2="472" stroke="${p.lvBlue}" stroke-width="3.4"/>
        <line x1="358" y1="438" x2="358" y2="472" stroke="${p.lvBlue}" stroke-width="2.4"/>
        <text x="548" y="464" fill="${p.lvBlue}" font-size="8.0" font-weight="700" text-anchor="end">Thanh cái đồng ${esc(elec.busbar_spec || '50x5')}</text>

        <!-- Outgoing feeders -->
        ${Array.from({ length: Math.min(6, Number(inp?.outgoing_feeders || 4)) }).map((_, idx, arr) => {
          const fx = 200 + (316 / Math.max(1, arr.length - 1)) * idx;
          return `
            <line x1="${fx}" y1="472" x2="${fx}" y2="546" stroke="${p.lvBlue}" stroke-width="1.8" marker-end="url(#arrowEnd)"/>
            <rect x="${fx - 10}" y="494" width="20" height="22" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.3"/>
            <text x="${fx}" y="508" fill="${p.lvBlue}" font-size="7.2" font-weight="700" text-anchor="middle">F${idx + 1}</text>
            <text x="${fx}" y="562" fill="${p.inkMid}" font-size="7.6" font-weight="700" text-anchor="middle">Lộ ${idx + 1}</text>
          `;
        }).join('')}
      </g>
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 11. TBA-129: MÓNG THANH CHỐNG MBA (600x600x500 mm, BT M150 = 0,18 m³)
// =========================================================================
function renderFndTcSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  const L = g.length_mm || 600, W = g.width_mm || 600, D = g.depth_mm || 500;

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${boxTitle(240, 56, 'MẶT BẰNG MÓNG THANH CHỐNG MBA (TBA-129)', p, 10.4)}
      <!-- Plan 600x600 -->
      <rect x="116" y="132" width="248" height="248" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="240" y1="112" x2="240" y2="400" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
      <line x1="96" y1="256" x2="384" y2="256" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
      <!-- 2x Anchor Bolts M18x300 at 100 + 400 + 100 -->
      <circle cx="240" cy="173.3" r="6.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.6"/>
      <circle cx="240" cy="338.7" r="6.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.6"/>
      <text x="260" y="176" fill="${p.ink}" font-size="8.2" font-weight="700">2×${esc(g.bolt_spec || 'M18x300')}</text>

      ${svgDimChainH(116, g.plan_x_segs || [300, 300], 248 / L, 114, p, { totalMm: L, extFromY: 132, labelDir: -1 })}
      ${svgDimV(84, 132, 173.3, '100', p, -7)}
      ${svgDimV(84, 173.3, 338.7, '400', p, -7)}
      ${svgDimV(84, 338.7, 380, '100', p, -7)}
      ${svgDimV(52, 132, 380, String(W), p, -7)}

      <!-- Section A-A -->
      ${boxTitle(546, 56, 'MẶT CẮT A-A (600×500 mm)', p, 10.4)}
      <line x1="408" y1="168" x2="684" y2="168" stroke="${p.ink}" stroke-width="1.6"/>
      <rect x="408" y="168" width="276" height="22" fill="url(#soilHatch)" stroke="none"/>
      <rect x="422" y="168" width="248" height="206" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <!-- Anchor bolts M18x300 (50 protrude + 250 embed) -->
      ${[463.3, 628.7].map((bx) => `
        <line x1="${bx}" y1="146" x2="${bx}" y2="270" stroke="${p.ink}" stroke-width="3.2"/>
        <line x1="${bx}" y1="270" x2="${bx + 14}" y2="270" stroke="${p.ink}" stroke-width="3.2"/>
        <rect x="${bx - 5}" y="156" width="10" height="5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
      `).join('')}
      ${svgDimH(422, 670, 396, String(L), p, 11)}
      ${svgDimV(694, 146, 168, String(g.bolt_protrude_mm || 50), p, 11)}
      ${svgDimV(694, 168, 270, String(g.bolt_embed_mm || 250), p, 11)}
      ${svgDimV(722, 168, 374, String(D), p, 11)}

      <!-- Material Summary Box (Right Top) -->
      <g transform="translate(768, 92)">
        <rect x="0" y="0" width="512" height="174" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.1"/>
        <rect x="0" y="0" width="512" height="28" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.0"/>
        <text x="256" y="18.5" fill="${p.ink}" font-size="10.0" font-weight="800" text-anchor="middle">THỐNG KÊ KHỐI LƯỢNG MÓNG THANH CHỐNG MBA</text>
        <text x="18" y="56" fill="${p.ink}" font-size="9.4" font-weight="700">1. Kích thước khối móng bê tông: ${L} × ${W} × ${D} mm</text>
        <text x="18" y="82" fill="${p.ink}" font-size="9.4" font-weight="700">2. Thể tích bê tông (${esc(g.concrete_grade || 'Bê tông M150 đá 2x4')}): ${fmtVn(g.concrete_m3 || 0.18, 2)} m³</text>
        <text x="18" y="108" fill="${p.ink}" font-size="9.4" font-weight="700">3. Bu lông neo móng: ${esc(g.bolt_qty || 2)} bộ ${esc(g.bolt_spec || 'Bulong, đai ốc M18x300')}</text>
        <text x="18" y="134" fill="${p.inkMid}" font-size="8.6">   (Khoảng cách tim 2 bu lông = ${esc(g.bolt_spacing_mm || 400)} mm; phần ren nhô trên mặt móng ${esc(g.bolt_protrude_mm || 50)} mm)</text>
        <text x="18" y="158" fill="${p.warnAmber}" font-size="8.2" font-style="italic">${esc(sheet.anomaly || '')}</text>
      </g>
    </g>
  `;

  const nRes = svgSampleNotes(768, 290, 512, sheet.notes || [], p, 8.6);
  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + nRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 12. CABINET <= 400 kVA — TBA-139, 139A, 139B, 139C, 139D (ALL STYLE B)
// =========================================================================
function renderCabinetSampleSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};
  const elec = result?.electrical || {};

  // TBA-139D: Full A3 Material Summary Table (Section A 144,171 kg + Section B 8,71 kg)
  if (sheet.id === 'TBA-139D') {
    const bom = sheet.bom || {};
    const rowsA = Array.isArray(bom.rows_a) ? bom.rows_a : [];
    const rowsB = Array.isArray(bom.rows_b) ? bom.rows_b : [];
    const cols = [
      { label: 'TT', w: 26, align: 'center' },
      { label: 'Tên chi tiết', w: 182, align: 'left' },
      { label: 'Quy cách', w: 96, align: 'center' },
      { label: 'Dài/KT', w: 54, align: 'center' },
      { label: 'ĐVT', w: 38, align: 'center' },
      { label: 'SL', w: 40, align: 'center' },
      { label: 'KL ĐV', w: 54, align: 'right' },
      { label: 'KL TB', w: 58, align: 'right', bold: true },
    ];
    const half = Math.ceil(rowsA.length / 2);
    const leftRows = rowsA.slice(0, half);
    const rightRows = [
      ...rowsA.slice(half),
      { _summary: true, cells: ['', 'TỔNG CỘNG PHẦN A (VỎ TỦ)', '', '', '', '', 'kg', fmtVn(bom.section_a_kg || 144.171, 3)] },
      { _summary: true, cells: ['B', 'PHẦN B: VẬT TƯ & PHỤ KIỆN KHÁC', '', '', '', '', '', ''] },
      ...rowsB,
      { _summary: true, cells: ['', 'TỔNG CỘNG PHẦN B (KHÁC)', '', '', '', '', 'kg', fmtVn(bom.section_b_kg || 8.71, 2)] },
    ];
    const tL = svgWrappedTable(34, 48, 'PHẦN A: CÁC CHI TIẾT TÔN VỎ TỦ ĐẾN 400KVA (TÔN DÀY 2mm)', cols, leftRows, p, { fontSize: 7.4, headFs: 7.5, minRowH: 17.5, headH: 24 });
    const tR = svgWrappedTable(602, 48, 'PHẦN A (TIẾP) & PHẦN B: VẬT TƯ KHÁC — TBA-139D', cols, rightRows, p, { fontSize: 7.4, headFs: 7.5, minRowH: 17.5, headH: 24 });
    const nRes = svgSampleNotes(34, 48 + tL.height + 12, 548, sheet.notes || [], p, 8.2);
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + tL.svg + tR.svg + nRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
    );
  }

  // TBA-139: Equipment Layout inside Cabinet <= 400 kVA (roof 1300, body 1200=400+800, H=1400, D=400)
  if (sheet.id === 'TBA-139') {
    const x0 = 90, y0 = 116, sc = 0.28;
    const wBody = 1200 * sc, hBody = 1255 * sc, hRoof = 102 * sc, wRoof = 1300 * sc;
    const wLeft = 400 * sc, wRight = 800 * sc, dSide = 400 * sc;
    const sx = x0 + wBody + 116;

    const svgBody = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        ${boxTitle(260, 56, 'MẶT TRƯỚC — BỐ TRÍ THIẾT BỊ TRONG TỦ ĐẾN 400 KVA', p, 10.4)}
        <!-- Roof 1300 -->
        <polygon points="${x0 - (wRoof - wBody) / 2},${y0 + hRoof} ${x0 + wBody / 2},${y0} ${x0 + wBody + (wRoof - wBody) / 2},${y0 + hRoof}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <!-- Body 1200x1255 -->
        <rect x="${x0}" y="${y0 + hRoof}" width="${wBody}" height="${hBody}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <!-- Center divider 400 | 800 -->
        <line x1="${x0 + wLeft}" y1="${y0 + hRoof}" x2="${x0 + wLeft}" y2="${y0 + hRoof + hBody}" stroke="${p.ink}" stroke-width="1.5"/>

        <!-- Left Bay (400mm): Meter + 3x TI -->
        <rect x="${x0 + 18}" y="${y0 + hRoof + 32}" width="${wLeft - 36}" height="74" fill="url(#woodHatch)" stroke="${p.ink}" stroke-width="1.1"/>
        <text x="${x0 + wLeft / 2}" y="${y0 + hRoof + 72}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">CÔNG TƠ 3P</text>
        <rect x="${x0 + 18}" y="${y0 + hRoof + 136}" width="${wLeft - 36}" height="68" fill="url(#woodHatch)" stroke="${p.ink}" stroke-width="1.1"/>
        <text x="${x0 + wLeft / 2}" y="${y0 + hRoof + 174}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">3×TI ${esc(elec.ti_ratio || '600/5A')}</text>
        <text x="${x0 + wLeft / 2}" y="${y0 + hRoof + hBody - 18}" fill="${p.inkMid}" font-size="7.6" font-weight="700" text-anchor="middle">NGĂN ĐO ĐẾM (400)</text>

        <!-- Right Bay (800mm): Main MCCB + Busbars + Branch MCCBs -->
        <rect x="${x0 + wLeft + 56}" y="${y0 + hRoof + 34}" width="112" height="72" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.6"/>
        <text x="${x0 + wLeft + 112}" y="${y0 + hRoof + 66}" fill="${p.lvBlue}" font-size="8.8" font-weight="800" text-anchor="middle">MCCB TỔNG</text>
        <text x="${x0 + wLeft + 112}" y="${y0 + hRoof + 82}" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">${esc(elec.mccb_a || 630)}A — 3P</text>
        <!-- Copper busbars A/B/C/N -->
        ${[0, 1, 2, 3].map((bi) => {
          const by = y0 + hRoof + 132 + bi * 14;
          const col = [p.phaseA, p.phaseB, p.phaseC, p.phaseN][bi];
          return `<line x1="${x0 + wLeft + 24}" y1="${by}" x2="${x0 + wBody - 24}" y2="${by}" stroke="${col}" stroke-width="3.2"/>`;
        }).join('')}
        <!-- Branch MCCBs -->
        ${[0, 1, 2, 3].map((bi) => {
          const bx = x0 + wLeft + 22 + bi * 46;
          return `<rect x="${bx}" y="${y0 + hRoof + 210}" width="38" height="58" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.3"/>
                  <text x="${bx + 19}" y="${y0 + hRoof + 242}" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">AT${bi + 1}</text>`;
        }).join('')}
        <text x="${x0 + wLeft + wRight / 2}" y="${y0 + hRoof + hBody - 18}" fill="${p.inkMid}" font-size="7.6" font-weight="700" text-anchor="middle">NGĂN PHÂN PHỐI (800)</text>

        <!-- Exact Dimensions -->
        ${svgDimH(x0 - (wRoof - wBody) / 2, x0 + wBody + (wRoof - wBody) / 2, y0 - 16, '1300 (nóc)', p, -4)}
        ${svgDimH(x0, x0 + wLeft, y0 + hRoof + hBody + 20, '400', p, 11)}
        ${svgDimH(x0 + wLeft, x0 + wBody, y0 + hRoof + hBody + 20, '800', p, 11)}
        ${svgDimH(x0, x0 + wBody, y0 + hRoof + hBody + 40, '1200 (thân tủ)', p, 11)}
        ${svgDimV(x0 - 28, y0, y0 + hRoof + hBody, '1400', p, -8)}

        <!-- Side View (depth 400 + rear bracket pitch 200 + 760) -->
        ${boxTitle(sx + dSide / 2, 56, 'MẶT BÊN (SÂU 400, BÁT TREO 760)', p, 9.8)}
        <rect x="${sx - 15}" y="${y0}" width="${dSide + 30}" height="${hRoof}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <rect x="${sx}" y="${y0 + hRoof}" width="${dSide}" height="${hBody}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <!-- Rear mounting brackets at 200 & +760 -->
        <rect x="${sx + dSide}" y="${y0 + hRoof + hBody - 200 * sc - 8}" width="16" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="${sx + dSide}" y="${y0 + hRoof + hBody - 960 * sc - 8}" width="16" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        ${svgDimV(sx + dSide + 34, y0 + hRoof + hBody - 960 * sc, y0 + hRoof + hBody - 200 * sc, '760', p, 12)}
        ${svgDimV(sx + dSide + 34, y0 + hRoof + hBody - 200 * sc, y0 + hRoof + hBody, '200', p, 12)}
        ${svgDimH(sx, sx + dSide, y0 + hRoof + hBody + 20, '400', p, 11)}
        ${svgDimH(sx - 15, sx + dSide + 15, y0 - 16, '510 (nóc)', p, -4)}

        <!-- Bottom Plan (Cable entry holes) -->
        <g transform="translate(90, 562)">
          ${boxTitle(wBody / 2, 0, 'MẶT ĐÁY TỦ (LỖ LUỒN CÁP)', p, 9.6)}
          <rect x="0" y="18" width="${wBody}" height="${dSide}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
          <line x1="${wLeft}" y1="18" x2="${wLeft}" y2="${18 + dSide}" stroke="${p.ink}" stroke-width="1.2"/>
          <circle cx="${wLeft * 0.5}" cy="${18 + dSide * 0.5}" r="11" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
          ${[0.25, 0.5, 0.75].map((f) => `<circle cx="${wLeft + wRight * f}" cy="${18 + dSide * 0.5}" r="13" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>`).join('')}
          ${svgDimH(0, wBody, 18 + dSide + 18, '1200', p, 11)}
          ${svgDimV(-22, 18, 18 + dSide, '400', p, -7)}
        </g>

        <!-- Right Spec Summary -->
        <g transform="translate(740, 86)">
          <rect x="0" y="0" width="540" height="226" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.0"/>
          <rect x="0" y="0" width="540" height="26" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.0"/>
          <text x="270" y="17.5" fill="${p.ink}" font-size="9.6" font-weight="800" text-anchor="middle">THÔNG SỐ VỎ TỦ MẪU ĐẾN 400 KVA (${esc(sheet.drawing_no)})</text>
          <text x="16" y="50" fill="${p.ink}" font-size="9.0" font-weight="700">• Kích thước nóc tủ: 1300 × 510 mm (cao nóc 102 mm)</text>
          <text x="16" y="74" fill="${p.ink}" font-size="9.0" font-weight="700">• Kích thước thân tủ: Rộng 1200 (400 + 800) × Cao 1400 × Sâu 400 mm</text>
          <text x="16" y="98" fill="${p.ink}" font-size="9.0" font-weight="700">• Khoảng cách 2 bát treo tủ mặt sau: 760 mm (khớp xà đỡ tủ XĐTD)</text>
          <text x="16" y="122" fill="${p.ink}" font-size="9.0" font-weight="700">• Vật liệu: Tole dày 2,0 mm, sơn tĩnh điện toàn bộ vỏ tủ</text>
          <text x="16" y="146" fill="${p.inkMid}" font-size="8.6">• Tổng khối lượng vỏ tủ (TBA-139D): Phần A = 144,171 kg | Phần B = 8,71 kg</text>
          <text x="16" y="170" fill="${p.inkMid}" font-size="8.6">• Phạm vi áp dụng mẫu: Trạm biến áp đến 400 kVA (đang chọn: ${esc(elec.mba_kva || 400)} kVA)</text>
          <text x="16" y="198" fill="${p.gndGreen}" font-size="8.6" font-weight="700">✓ Cấu hình hiện tại ≤ 400 kVA — Áp dụng đầy đủ 5 tờ mẫu TBA-139..139D</text>
        </g>
      </g>
    `;
    const nRes = svgSampleNotes(740, 336, 540, sheet.notes || [], p, 8.4);
    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + svgBody + nRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
    );
  }

  // TBA-139A, TBA-139B, TBA-139C: Fabrication detail sheets driven by sheet.geom
  const entries = Object.entries(g).filter(([k]) => k !== 'max_kva');
  const panels = entries.slice(0, 6);
  const gridSvg = panels.map(([k, val], idx) => {
    const col = idx % 3, row = Math.floor(idx / 3);
    const px0 = 48 + col * 412;
    const py0 = 84 + row * 280;
    const valStr = typeof val === 'object' ? JSON.stringify(val) : String(val);
    const titleMap = {
      left_door: 'CỬA NGOÀI BÊN TRÁI',
      right_door: 'CỬA NGOÀI BÊN PHẢI',
      inner_right_door: 'CỬA TRONG BÊN PHẢI',
      roof_mm: 'NÓC TỦ (TOLE 2mm)',
      bracket: 'BÁT TREO TỦ MẶT SAU',
      wood_ct: 'TẤM GỖ LẮP CÔNG TƠ',
      wood_ti: 'TẤM GỖ LẮP TI',
      atn_rail: 'THANH BẮT AT NHÁNH',
      body_h_mm: 'CHIỀU CAO THÂN TỦ',
      body_w_mm: 'CHIỀU RỘNG THÂN TỦ',
      depth_mm: 'CHIỀU SÂU THÂN TỦ',
      top_vent_holes: 'LỖ THÔNG GIÓ ĐỈNH TỦ',
      inner_left_door: 'CỬA TRONG BÊN TRÁI (NIÊM CHÌ)',
      left_bay_mm: 'NGĂN TRÁI (ĐO ĐẾM)',
      divider_mm: 'VÁCH NGĂN GIỮA',
      right_bay_mm: 'NGĂN PHẢI (PHÂN PHỐI)',
      roof_w_mm: 'CHIỀU RỘNG NÓC TỦ',
      total_h_mm: 'CHIỀU CAO TỔNG THỂ',
      left_w_mm: 'NGĂN TRÁI (400)',
      right_w_mm: 'NGĂN PHẢI (800)',
      rail_left: 'THANH ĐỠ NGĂN TRÁI',
      rail_right: 'THANH ĐỠ NGĂN PHẢI',
      bracket_pitch_mm: 'KHOẢNG CÁCH BÁT TREO',
    };
    const lbl = titleMap[k] || k.toUpperCase();
    return `
      <g transform="translate(${px0}, ${py0})" font-family="'Segoe UI', Arial, sans-serif">
        <rect x="0" y="0" width="388" height="252" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.0"/>
        <rect x="0" y="0" width="388" height="24" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="0.9"/>
        <text x="194" y="16" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">${esc(lbl)}</text>
        <rect x="74" y="54" width="240" height="128" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <line x1="74" y1="118" x2="314" y2="118" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="10,3,2,3"/>
        <line x1="194" y1="44" x2="194" y2="192" stroke="${p.hvRed}" stroke-width="${LW.center}" stroke-dasharray="10,3,2,3"/>
        <text x="194" y="216" fill="${p.dimCyan}" font-size="8.8" font-weight="800" text-anchor="middle">${esc(valStr.slice(0, 56))}</text>
        <text x="194" y="236" fill="${p.inkMid}" font-size="7.8" text-anchor="middle">Vỏ tủ đến 400kVA — Tole 2mm sơn tĩnh điện (${esc(sheet.drawing_no)})</text>
      </g>
    `;
  }).join('');

  const nRes = svgSampleNotes(48, 666, 650, sheet.notes || [], p, 8.2);
  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, `${sheet.title} — ${sheet.drawing_no}`, '') + gridSvg + nRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// 13. WARNING SHEETS (No sample for >400kVA cabinet or gian_2cot / bet_kiosk)
// =========================================================================
export function renderWarningSheetSVG(sheetKey, result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const elec = result?.electrical || {};
  const inp = result?.inputs || {};
  const isCab = sheetKey === 'warn_cabinet';
  const no = isCab ? 'CB-02' : 'CB-01';
  const title = isCab
    ? `CẢNH BÁO: CHƯA CÓ BẢN VẼ MẪU VỎ TỦ > 400 kVA (ĐANG CHỌN ${elec.mba_kva} kVA)`
    : `CẢNH BÁO: CHƯA CÓ BẢN VẼ MẪU CHO KIỂU TRẠM "${inp.station_type}"`;

  const lines = isCab
    ? [
        `• Công suất MBA hiện chọn: ${elec.mba_kva} kVA (> 400 kVA).`,
        '• Bộ 51 bản vẽ mẫu 2026 (EVNCPC / PC Quảng Ngãi) CHỈ CÓ thiết kế vỏ tủ đến 400 kVA (TBA-139 đến TBA-139D: thân 1200×1400×400, nóc 1300).',
        '• Chương trình TUYỆT ĐỐI KHÔNG mượn kích thước vỏ tủ 400 kVA cho cấu hình > 400 kVA để tránh sai kích thước lắp đặt MCCB/thanh cái/cáp lực.',
        `• Kích thước tủ tham khảo theo bảng tính điện hiện tại: ${elec.cabinet_size_mm} mm (MCCB tổng ${elec.mccb_a}A, thanh cái ${elec.busbar_spec}).`,
        '• Khuyến nghị: Thiết kế riêng bản vẽ chế tạo vỏ tủ hạ thế theo thực tế mặt bằng hoặc chuyển công suất ≤ 400 kVA để dùng bộ 5 tờ mẫu TBA-139..139D.',
      ]
    : [
        `• Kiểu kết cấu trạm hiện chọn: ${inp.station_type === 'gian_2cot' ? 'Trạm giàn 2 cột (có sàn thao tác)' : 'Trạm bệt / Kiosk hợp bộ'}.`,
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
