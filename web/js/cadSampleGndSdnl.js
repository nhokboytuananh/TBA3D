/**
 * SubstationCAD 3D — Authentic EVNCPC 2026 Grounding & SĐNL Sample Sheets
 * - TBA-118 / TBA-119 / TBA-119A (PDF p.24-26): 3 separate Φ12 risers + HDPE Fi20 + Khuy + M35 CSV diagram
 * - TBA-120 / 120A / 121 / 122 (PDF p.27-30): Centered-pole deep-well plan + 400x800 trench + 3 weld/pipe/root details
 * - TBA-122A (PDF p.31): Along-line 2-pole earthing plan + Details A/B/M-M + 5 full tables (incl. Bịt đầu cọc)
 * - TBA-123 .. TBA-127 (PDF p.32-36): 2-view Elevation + MẶT CẮT A-A with realistic equipment + aligned elevations + SĐNL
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
  svgCalloutBalloon,
  svgLeaderCallout,
  svgSectionCutArrow,
  svgDimH,
  svgDimV,
  svgWeldSymbol,
  wrapSheetSvg,
} from './cadCore.js';
import {
  drawRealisticMbaFront,
  drawRealisticMbaSide,
  drawRealisticCabinetExterior,
  drawRealisticCabinetSide,
  drawRealisticFco,
  drawRealisticArrester,
  drawRealisticPinInsulator,
  drawRealisticPoleBtlt,
  drawRealisticSteelTower,
} from './cadEquipment.js';

function gndEarthSymbol(cx, cy, p) {
  return `
    <line x1="${cx}" y1="${cy - 8}" x2="${cx}" y2="${cy}" stroke="${p.gndGreen}" stroke-width="1.4"/>
    <line x1="${cx - 10}" y1="${cy}" x2="${cx + 10}" y2="${cy}" stroke="${p.gndGreen}" stroke-width="1.6"/>
    <line x1="${cx - 6.5}" y1="${cy + 4}" x2="${cx + 6.5}" y2="${cy + 4}" stroke="${p.gndGreen}" stroke-width="1.3"/>
    <line x1="${cx - 3}" y1="${cy + 8}" x2="${cx + 3}" y2="${cy + 8}" stroke="${p.gndGreen}" stroke-width="1.1"/>
  `;
}

// =========================================================================
// TBA-118 (12m), TBA-119 (14m), TBA-119A (16m) — HỆ DÂY NỐI TIẾP ĐỊA TRỤ
// =========================================================================
export function renderGndWireSheet(sheet, catalogMeta, inp, p) {
  const g = sheet.geom || {};
  // Elevations sorted DESCENDING (highest at top -> 0 at bottom!)
  const rawElevs = Array.isArray(g.elevs_mm) ? g.elevs_mm.map(Number) : [10200, 8700, 6000, 4000, 3000, 0];
  const elevsDesc = [...rawElevs].sort((a, b) => b - a);
  const maxElev = Math.max(10000, elevsDesc[0] || 10200);

  const yTop = 104, yGnd = 640;
  const yAtMm = (mm) => yGnd - (mm / maxElev) * (yGnd - yTop);
  const xR1 = 122, xR2 = 278, xR3 = 418;
  const yPipeTop = yAtMm(3000);

  const r1Flags = elevsDesc.filter((m) => m > 0).map((mm) => {
    const ey = yAtMm(mm);
    return `
      <line x1="${xR1 - 48}" y1="${ey.toFixed(1)}" x2="${xR1}" y2="${ey.toFixed(1)}" stroke="${p.dimCyan}" stroke-width="0.75"/>
      <polygon points="${xR1 - 36},${ey.toFixed(1)} ${xR1 - 40},${(ey - 5).toFixed(1)} ${xR1 - 32},${(ey - 5).toFixed(1)}" fill="none" stroke="${p.dimCyan}" stroke-width="0.8"/>
      <text x="${xR1 - 52}" y="${(ey + 3).toFixed(1)}" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="end">${mm}</text>
      <polyline points="${xR1},${ey.toFixed(1)} ${xR1 + 14},${(ey - 8).toFixed(1)} ${xR1 + 26},${(ey - 8).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="1.15"/>
      <circle cx="${xR1 + 18}" cy="${(ey - 8).toFixed(1)}" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
      <text x="${xR1 + 30}" y="${(ey - 5).toFixed(1)}" fill="${p.ink}" font-size="7.8" font-weight="600">cờ nối đất</text>
    `;
  }).join('');

  const leftSvg = `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <!-- 1. DÂY NỐI TIẾP ĐỊA CHỐNG SÉT (Φ12 mạ kẽm) -->
      <text x="${xR1}" y="68" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA</text>
      <text x="${xR1}" y="80" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle">CHỐNG SÉT</text>
      <line x1="${xR1}" y1="${yTop}" x2="${xR1}" y2="${yGnd + 56}" stroke="${p.ink}" stroke-width="2.1"/>
      <!-- Ống nhựa HDPE Fi20 (+3000 -> -300) -->
      <rect x="${xR1 - 4}" y="${yPipeTop.toFixed(1)}" width="8" height="${(yGnd - yPipeTop + 18).toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
      ${r1Flags}
      ${svgLeaderCallout(xR1 - 16, yAtMm(5000), xR1 - 1, yAtMm(5000) + 12, 'Dây nối tiếp địa Φ12', p, { dir: -1, fontSize: 7.7, bold: true, shelfW: 84, subText: `mạ kẽm (L=${esc(g.lightning_wire_mm || 10500)})` })}
      ${svgLeaderCallout(xR1 - 16, yPipeTop + 44, xR1 - 4, yPipeTop + 56, 'Ống nhựa HDPE Fi20', p, { dir: -1, fontSize: 7.7, bold: true, shelfW: 82 })}
      <!-- 0.00 Ground + Weld + Earth Symbol -->
      <line x1="${xR1 - 44}" y1="${yGnd}" x2="${xR1 - 5}" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${xR1 - 28}" y="${yGnd - 4}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">0.00</text>
      <circle cx="${xR1}" cy="${yGnd + 30}" r="3" fill="${p.ink}"/>
      ${svgLeaderCallout(xR1 + 14, yGnd + 24, xR1 + 2, yGnd + 30, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 72 })}
      ${gndEarthSymbol(xR1, yGnd + 64, p)}
      <text x="${xR1}" y="${yGnd + 88}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">Nối vào hệ thống</text>
      <text x="${xR1}" y="${yGnd + 99}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">tiếp địa chống sét</text>

      <!-- 2. CHI TIẾT CỜ NỐI ĐẤT (TOP CENTER BOX: Khuy 100x40 + lỗ Φ20 + lỗ Φ10 + Dây nối Φ6 L=200 with crisp leaders!) -->
      <g transform="translate(232, 62)">
        <rect x="0" y="0" width="234" height="154" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.05"/>
        <text x="117" y="18" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle" text-decoration="underline">CHI TIẾT CỜ NỐI ĐẤT</text>
        <!-- Khuy 100x40 -->
        <rect x="26" y="68" width="56" height="22" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.25"/>
        <circle cx="42" cy="79" r="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
        <circle cx="68" cy="79" r="2.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.0"/>
        <!-- Dây nối Φ6 L=200 -->
        <rect x="68" y="76.5" width="132" height="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        ${svgLeaderCallout(58, 36, 48, 67, 'Khuy nối đất', p, { dir: -1, fontSize: 7.5, bold: true, shelfW: 52 })}
        ${svgLeaderCallout(126, 42, 146, 76, 'Dây nối Φ6', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 52 })}
        ${svgLeaderCallout(34, 114, 42, 84, 'lỗ Φ20', p, { dir: -1, fontSize: 7.5, bold: true, shelfW: 30 })}
        ${svgLeaderCallout(84, 114, 68, 83, 'lỗ Φ10', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 30 })}
        ${svgDimH(26, 82, 60, '100', p, -3, p.dimCyan, 7.0)}
        ${svgDimV(15, 68, 90, '40', p, -5, p.dimCyan, 7.0)}
        ${svgDimH(68, 200, 134, '200', p, 10, p.dimCyan, 7.4)}
      </g>

      <!-- 3. DÂY NỐI TIẾP ĐỊA LÀM VIỆC (Φ12 mạ kẽm, L=5000) -->
      <g>
        <text x="${xR2}" y="278" fill="${p.ink}" font-size="8.2" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA LÀM VIỆC</text>
        <line x1="${xR2}" y1="312" x2="${xR2}" y2="${yGnd + 56}" stroke="${p.ink}" stroke-width="2.1"/>
        <rect x="${xR2 - 4}" y="${yPipeTop.toFixed(1)}" width="8" height="${(yGnd - yPipeTop + 18).toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <!-- Upper neutral (MBA) + Lower neutral (Cabinet) -->
        <polyline points="${xR2 - 38},312 ${xR2},312" fill="none" stroke="${p.ink}" stroke-width="1.25"/>
        <circle cx="${xR2 - 14}" cy="306" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <text x="${xR2 - 42}" y="325" fill="${p.ink}" font-size="7.5" font-weight="600">Nối trung tính</text>
        ${svgLeaderCallout(xR2 + 12, 326, xR2 + 1, 313, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.2, bold: true, shelfW: 68 })}
        <polyline points="${xR2 - 38},472 ${xR2},472" fill="none" stroke="${p.ink}" stroke-width="1.25"/>
        <text x="${xR2 - 42}" y="485" fill="${p.ink}" font-size="7.5" font-weight="600">Nối trung tính</text>
        ${svgLeaderCallout(xR2 + 12, 486, xR2 + 1, 473, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.2, bold: true, shelfW: 68 })}
        <text x="${xR2 + 8}" y="408" fill="${p.ink}" font-size="7.6" font-weight="700">Dây nối tiếp địa Φ12</text>
        <text x="${xR2 + 8}" y="419" fill="${p.ink}" font-size="7.2">mạ kẽm (L=${esc(g.work_wire_mm || 5000)})</text>
        <text x="${xR2 - 8}" y="${(yPipeTop + 44).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700" text-anchor="end">HDPE Fi20</text>
        <line x1="${xR2 - 36}" y1="${yGnd}" x2="${xR2 - 5}" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.1"/>
        <text x="${xR2 - 22}" y="${yGnd - 4}" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">0.00</text>
        <circle cx="${xR2}" cy="${yGnd + 30}" r="3" fill="${p.ink}"/>
        ${svgLeaderCallout(xR2 + 12, yGnd + 24, xR2 + 2, yGnd + 30, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.3, bold: true, shelfW: 68 })}
        ${gndEarthSymbol(xR2, yGnd + 64, p)}
        <text x="${xR2}" y="${yGnd + 88}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">Nối vào hệ thống</text>
        <text x="${xR2}" y="${yGnd + 99}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">tiếp địa làm việc</text>
      </g>

      <!-- 4. DÂY NỐI TIẾP ĐỊA CSV (Φ12 mạ kẽm, L=5000) -->
      <g>
        <text x="${xR3}" y="278" fill="${p.ink}" font-size="8.2" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA CSV</text>
        <line x1="${xR3}" y1="312" x2="${xR3}" y2="${yGnd + 56}" stroke="${p.ink}" stroke-width="2.1"/>
        <rect x="${xR3 - 4}" y="${yPipeTop.toFixed(1)}" width="8" height="${(yGnd - yPipeTop + 18).toFixed(1)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <polyline points="${xR3 - 34},312 ${xR3},312" fill="none" stroke="${p.ink}" stroke-width="1.25"/>
        <circle cx="${xR3 - 14}" cy="306" r="2.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <text x="${xR3 - 38}" y="325" fill="${p.ink}" font-size="7.5" font-weight="600">Nối đất CSV</text>
        ${svgLeaderCallout(xR3 + 12, 326, xR3 + 1, 313, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.2, bold: true, shelfW: 68 })}
        <text x="${xR3 + 8}" y="408" fill="${p.ink}" font-size="7.6" font-weight="700">Dây nối tiếp địa Φ12</text>
        <text x="${xR3 + 8}" y="419" fill="${p.ink}" font-size="7.2">mạ kẽm (L=${esc(g.csv_wire_mm || 5000)})</text>
        <text x="${xR3 - 8}" y="${(yPipeTop + 44).toFixed(1)}" fill="${p.ink}" font-size="7.5" font-weight="700" text-anchor="end">HDPE Fi20</text>
        <line x1="${xR3 - 34}" y1="${yGnd}" x2="${xR3 - 5}" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.1"/>
        <text x="${xR3 - 20}" y="${yGnd - 4}" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">0.00</text>
        <circle cx="${xR3}" cy="${yGnd + 30}" r="3" fill="${p.ink}"/>
        ${svgLeaderCallout(xR3 + 12, yGnd + 24, xR3 + 2, yGnd + 30, 'Hàn bằng que hàn', p, { dir: 1, fontSize: 7.3, bold: true, shelfW: 68 })}
        ${gndEarthSymbol(xR3, yGnd + 64, p)}
        <text x="${xR3}" y="${yGnd + 88}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">Nối vào hệ thống</text>
        <text x="${xR3}" y="${yGnd + 99}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">tiếp địa chống sét</text>
      </g>

      <!-- 5. SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CSV (3 Realistic Ribbed Arresters + M35 + >=60cm + 4 đầu cốt bắt with crisp leaders!) -->
      <g transform="translate(490, 62)">
        <text x="98" y="14" fill="${p.ink}" font-size="8.6" font-weight="800" text-anchor="middle" text-decoration="underline">SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CSV</text>
        ${[36, 98, 160].map((cx) => drawRealisticArrester(cx, 82, 42, p)).join('')}
        ${svgLeaderCallout(14, 52, 31, 60, 'CSV', p, { dir: -1, fontSize: 7.8, bold: true, shelfW: 24 })}
        <!-- Flexible M35 copper leads converging into 4-lug clamp -->
        <path d="M 36,82 L 36,130 L 98,158" fill="none" stroke="${p.ink}" stroke-width="1.65"/>
        <line x1="98" y1="82" x2="98" y2="218" stroke="${p.ink}" stroke-width="1.85"/>
        <path d="M 160,82 L 160,130 L 98,158" fill="none" stroke="${p.ink}" stroke-width="1.65"/>
        <!-- 4-lug clamp -->
        <rect x="92" y="152" width="12" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="98" cy="158" r="2.2" fill="${p.ink}"/>
        <!-- Bottom lug -->
        <rect x="93" y="216" width="10" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.05"/>
        <circle cx="98" cy="223" r="2.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.95"/>
        <!-- Exact EVNCPC labels WITH crisp leaders -->
        ${svgLeaderCallout(22, 108, 35, 114, 'Dây đồng mềm M35', p, { dir: -1, fontSize: 7.4, bold: true, shelfW: 78 })}
        ${svgLeaderCallout(172, 108, 161, 114, 'Chiều dài ≥60cm', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 66 })}
        ${svgLeaderCallout(82, 174, 92, 160, 'Dùng 4 đầu cốt bắt', p, { dir: -1, fontSize: 7.4, bold: true, shelfW: 78 })}
        ${svgLeaderCallout(114, 184, 99, 176, 'Dây nối tiếp địa từ', p, { dir: 1, fontSize: 7.2, bold: true, shelfW: 78, subText: 'CSV đến tiếp địa gốc' })}
        ${svgLeaderCallout(84, 232, 93, 224, 'đầu cốt bắt vào tiếp địa gốc', p, { dir: -1, fontSize: 7.4, bold: true, shelfW: 108 })}
      </g>
    </g>
  `;

  // Right column: BOM Table + Notes + Title Block (exact sample layout)
  const rightX = 740;
  const bomRes = svgSampleBomTable(rightX, 46, sheet.bom, p, { colWScale: 1.03, fontSize: 7.8, minRowH: 17 });
  const notesRes = svgSampleNotes(rightX, 46 + bomRes.height + 12, SHEET_W - 16 - rightX, sheet.notes || [], p, 7.8);

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + leftSvg + bomRes.svg + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// TBA-120 (TĐG-3C), TBA-120A (TĐG-1C), TBA-121 (TĐG-6C), TBA-122 (TĐG-9C), TBA-122A (TĐ-24..60)
// =========================================================================
export function renderGndPlanSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};

  // ---- TBA-122A: TIẾP ĐỊA TRẠM (TĐ-24 / TĐ-32 / TĐ-38 / TĐ-48 / TĐ-60) ----
  if (sheet.id === 'TBA-122A' || g.type === 'station_rods') {
    const activeCode = result?.sample_drawings?.grounding_active_code || 'TĐ-24';
    const variants = Array.isArray(sheet.variants_bom) ? sheet.variants_bom : [];

    // Authentic 5 separate tables (matching PDF p.31) WITH all 3 items including "Bịt đầu cọc L63x63x6"!
    let tablesSvg = '';
    let ty = 44;
    const tx = 656;
    const tw = 638;
    const colXs = [0, 26, 212, 272, 314, 384, 462, 540]; // STT, Tên vật liệu, KT, SL, ĐV, TB, Ghi chú (summary spans)
    variants.forEach((v) => {
      const isAct = v.code === activeCode;
      const capKg = +(v.rods * 0.572).toFixed(2);
      const rH = 14.5;
      const rows3 = [
        ['1', 'Cọc thép L63x63x6', '2000', String(v.rods), '11,440', fmtVn(v.rod_kg, 2)],
        ['2', 'Thanh liên kết dùng thép tròn fi 12', String(v.wire_mm), '1', fmtVn(v.wire_kg, 2), fmtVn(v.wire_kg, 2)],
        ['3', 'Bịt đầu cọc L63x63x6', '100', String(v.rods), '0,572', fmtVn(capKg, 2)],
      ];
      const hdrBg = isAct ? p.tblHeadBg : p.tblAltBg;
      tablesSvg += `
        <g transform="translate(${tx}, ${ty})" font-family="'Segoe UI', Arial, sans-serif" font-size="6.8">
          <rect x="0" y="0" width="${tw}" height="15" fill="${hdrBg}" stroke="${p.frame}" stroke-width="${isAct ? 1.2 : 0.8}"/>
          <text x="${tw / 2}" y="10.5" fill="${isAct ? p.hvRed : p.ink}" font-weight="800" text-anchor="middle">HỆ TIẾP ĐỊA ${v.rods} CỌC: ${v.code}${isAct ? ' (ĐANG CHỌN)' : ''}</text>
          <rect x="0" y="15" width="${tw}" height="14" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="0.7"/>
          <text x="13" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">STT</text>
          <text x="119" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Tên vật liệu</text>
          <text x="242" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">KT (mm)</text>
          <text x="293" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">SL</text>
          <text x="349" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Đơn vị (kg)</text>
          <text x="423" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Toàn bộ (kg)</text>
          <text x="550" y="24.5" fill="${p.ink}" font-weight="800" text-anchor="middle">Tổng hợp khối lượng (chưa mạ / đã mạ)</text>
          ${rows3.map((r, ri) => {
            const ry = 29 + ri * rH;
            return `
              <rect x="0" y="${ry}" width="${tw}" height="${rH}" fill="${ri % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <line x1="${colXs[1]}" y1="${ry}" x2="${colXs[1]}" y2="${ry + rH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <line x1="${colXs[2]}" y1="${ry}" x2="${colXs[2]}" y2="${ry + rH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <line x1="${colXs[3]}" y1="${ry}" x2="${colXs[3]}" y2="${ry + rH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <line x1="${colXs[4]}" y1="${ry}" x2="${colXs[4]}" y2="${ry + rH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <line x1="${colXs[5]}" y1="${ry}" x2="${colXs[5]}" y2="${ry + rH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <line x1="${colXs[6]}" y1="${ry}" x2="${colXs[6]}" y2="${ry + rH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
              <text x="13" y="${ry + 10}" fill="${p.ink}" text-anchor="middle">${r[0]}</text>
              <text x="30" y="${ry + 10}" fill="${p.ink}">${esc(r[1])}</text>
              <text x="242" y="${ry + 10}" fill="${p.ink}" text-anchor="middle">${r[2]}</text>
              <text x="293" y="${ry + 10}" fill="${p.ink}" text-anchor="middle">${r[3]}</text>
              <text x="380" y="${ry + 10}" fill="${p.ink}" text-anchor="end">${r[4]}</text>
              <text x="458" y="${ry + 10}" fill="${p.ink}" font-weight="700" text-anchor="end">${r[5]}</text>
            `;
          }).join('')}
          <!-- Right summary box for this variant -->
          <text x="468" y="39" fill="${p.inkMid}">Chưa mạ: <tspan fill="${p.ink}" font-weight="700">${fmtVn(v.bare_kg, 2)}</tspan> | Đã mạ: <tspan fill="${p.ink}" font-weight="700">${fmtVn(v.galv_kg, 2)}</tspan></text>
          <text x="468" y="53" fill="${p.inkMid}">Cắt vát + đục lỗ: <tspan fill="${p.ink}" font-weight="700">${fmtVn(v.cut_kg, 2)} kg</tspan></text>
          <text x="468" y="68" fill="${p.ink}" font-weight="800">Sau trừ: <tspan fill="${p.hvRed}">${fmtVn(v.net_galv_kg, 2)} kg</tspan> (chưa mạ ${fmtVn(v.net_bare_kg ?? (v.bare_kg - v.cut_kg), 2)})</text>
        </g>
      `;
      ty += 82;
    });

    // Left Half: Along-line 2-pole plan + Sơ đồ bố trí + Chi tiết A + Cắt M-M + Chi tiết B (cọc cuối/giữa) + Nối dây nối đất
    const leftSvg = `
      <g font-family="'Segoe UI', Arial, sans-serif">
        <!-- 1. Along-line 2-pole plan matching PDF p.31 (Hướng tuyến đường dây <-> 2 poles 2400 <-> 4000|4000|4000|2000|2000|4000|4000) -->
        <g transform="translate(46, 54)">
          <line x1="20" y1="14" x2="210" y2="14" stroke="${p.ink}" stroke-width="1.0" marker-end="url(#arrowEnd)"/>
          <text x="115" y="10" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Hướng tuyến đường dây</text>
          <line x1="350" y1="14" x2="540" y2="14" stroke="${p.ink}" stroke-width="1.0" marker-end="url(#arrowEnd)"/>
          <text x="445" y="10" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">Hướng tuyến đường dây</text>
          <!-- Central 2-pole station box (2400 x 4000) -->
          <rect x="242" y="24" width="76" height="54" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.2"/>
          <circle cx="264" cy="51" r="6" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
          <circle cx="296" cy="51" r="6" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
          ${svgDimH(264, 296, 20, '2400', p, -3, p.dimCyan, 6.8)}
          ${svgDimV(332, 24, 78, '4000', p, 8, p.dimCyan, 6.8)}
          <!-- Left & right earthing rays along line direction -->
          <line x1="20" y1="51" x2="242" y2="51" stroke="${p.ink}" stroke-width="1.8"/>
          <line x1="318" y1="51" x2="540" y2="51" stroke="${p.ink}" stroke-width="1.8"/>
          ${[34, 102, 170, 238, 322, 390, 458, 526].map((rx) => `<rect x="${rx - 3}" y="48" width="6" height="6" fill="${p.ink}"/>`).join('')}
          ${svgDimH(34, 102, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(102, 170, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(170, 238, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(238, 280, 92, '2000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(280, 322, 92, '2000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(322, 390, 92, '4000', p, 10, p.dimCyan, 6.6)}
          ${svgDimH(390, 458, 92, '4000', p, 10, p.dimCyan, 6.6)}
        </g>

        <!-- 2. SƠ ĐỒ BỐ TRÍ TIẾP ĐỊA TRẠM TBA (Pole + Trench + Rod L63x63x6 L=2000) -->
        <g transform="translate(46, 184)">
          <text x="135" y="10" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle" text-decoration="underline">SƠ ĐỒ BỐ TRÍ TIẾP ĐỊA TRẠM TBA</text>
          <rect x="82" y="20" width="16" height="86" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
          <line x1="100" y1="22" x2="100" y2="128" stroke="${p.ink}" stroke-width="1.6"/>
          <text x="76" y="42" fill="${p.ink}" font-size="7.2" text-anchor="end">Dây nối đất Φ10</text>
          <line x1="18" y1="106" x2="256" y2="106" stroke="${p.ink}" stroke-width="1.5"/>
          <rect x="18" y="106" width="238" height="10" fill="url(#soilHatch)"/>
          <!-- Horizontal Φ12 tie wire + 2 rods L63x63x6 L=2000 -->
          <line x1="24" y1="128" x2="248" y2="128" stroke="${p.ink}" stroke-width="2.0"/>
          <rect x="100" y="128" width="6" height="72" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          <rect x="202" y="128" width="6" height="72" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          <circle cx="103" cy="128" r="9" fill="none" stroke="${p.hvRed}" stroke-width="0.9" stroke-dasharray="3,2"/>
          <text x="86" y="120" fill="${p.hvRed}" font-size="7.0" font-weight="700" text-anchor="end">Chi tiết A</text>
          <text x="214" y="156" fill="${p.ink}" font-size="7.2">L63x63x6</text>
          <text x="214" y="167" fill="${p.ink}" font-size="7.2">L=2000</text>
        </g>

        <!-- 3. CHI TIẾT A (Top right of left zone: Bịt đầu cọc ③ + Hàn điện h=6mm + Cắt M-M) -->
        <g transform="translate(340, 184)">
          <text x="90" y="10" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle" text-decoration="underline">CHI TIẾT A</text>
          <line x1="10" y1="36" x2="180" y2="36" stroke="${p.ink}" stroke-width="1.2"/>
          <rect x="10" y="36" width="170" height="8" fill="url(#soilHatch)"/>
          <text x="95" y="30" fill="${p.inkMid}" font-size="6.8" text-anchor="middle">Mặt đất tự nhiên</text>
          <!-- Rod ① + cap ③ + tie ② -->
          <rect x="64" y="64" width="10" height="72" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          <rect x="61" y="58" width="16" height="6" fill="${p.ink}"/>
          <line x1="40" y1="74" x2="96" y2="74" stroke="${p.ink}" stroke-width="2.0"/>
          <text x="12" y="58" fill="${p.ink}" font-size="7.0">③ Bịt đầu cọc</text>
          <text x="12" y="76" fill="${p.ink}" font-size="7.0">② Φ12</text>
          <text x="12" y="96" fill="${p.ink}" font-size="7.0">Hàn điện h=6mm</text>
          <text x="12" y="114" fill="${p.ink}" font-size="7.0">① L63x63x6</text>
          <!-- Cắt M-M -->
          <path d="M 128,62 L 135,62 L 135,108 L 178,108 L 178,115 L 128,115 Z" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
          <circle cx="144" cy="96" r="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
          <text x="154" y="132" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">CẮT M-M</text>
        </g>

        <!-- 4. RÃNH ĐÀO (400 x 700) + CHI TIẾT B (Cho cọc cuối / Cho cọc giữa) + NỐI DÂY NỐI ĐẤT -->
        <g transform="translate(46, 404)">
          <text x="72" y="10" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">Rãnh đào (400×700)</text>
          <line x1="16" y1="30" x2="136" y2="30" stroke="${p.ink}" stroke-width="1.4"/>
          <rect x="16" y="30" width="120" height="8" fill="url(#soilHatch)"/>
          <rect x="46" y="30" width="52" height="62" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.0" stroke-dasharray="4,2"/>
          <rect x="69" y="88" width="6" height="88" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
          <circle cx="72" cy="90" r="3" fill="${p.ink}"/>
          ${svgDimH(46, 98, 22, '400', p, -3, p.dimCyan, 6.8)}
          ${svgDimV(30, 30, 92, '700', p, -6, p.dimCyan, 6.8)}
          ${svgDimV(112, 88, 176, '2000', p, 9, p.dimCyan, 6.8)}

          <!-- CHI TIẾT B: Cho cọc cuối & Cho cọc giữa -->
          <g transform="translate(174, 0)">
            <text x="108" y="10" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle" text-decoration="underline">CHI TIẾT B (100 | 150 | 50)</text>
            <!-- Cho cọc cuối -->
            <rect x="28" y="30" width="10" height="72" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
            <polyline points="8,48 38,48 38,80" fill="none" stroke="${p.ink}" stroke-width="2.0"/>
            <text x="34" y="116" fill="${p.ink}" font-size="7.2" text-anchor="middle">Cho cọc cuối</text>
            <!-- Cho cọc giữa -->
            <rect x="148" y="30" width="10" height="72" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
            <line x1="116" y1="48" x2="190" y2="48" stroke="${p.ink}" stroke-width="2.0"/>
            <text x="154" y="116" fill="${p.ink}" font-size="7.2" text-anchor="middle">Cho cọc giữa</text>
            ${svgDimV(76, 30, 48, '50', p, 8, p.dimCyan, 6.4)}
            ${svgDimV(76, 48, 86, '150', p, 8, p.dimCyan, 6.4)}
          </g>

          <!-- NỐI DÂY NỐI ĐẤT (100mm, hàn điện h=6mm) -->
          <g transform="translate(174, 144)">
            <text x="108" y="8" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle" text-decoration="underline">NỐI DÂY NỐI ĐẤT</text>
            <line x1="20" y1="30" x2="128" y2="30" stroke="${p.ink}" stroke-width="2.2"/>
            <line x1="82" y1="35" x2="196" y2="35" stroke="${p.ink}" stroke-width="2.2"/>
            ${svgDimH(82, 128, 48, '100', p, 9, p.dimCyan, 6.8)}
            ${svgWeldSymbol(105, 30, 'h=6mm', p, -1)}
          </g>
        </g>
      </g>
    `;

    // Notes anchored bottom-left cleanly above border
    const notesRes = svgSampleNotes(46, 650, 588, sheet.notes || [], p, 7.3);

    return wrapSheetSvg(
      sheet.drawing_no,
      sheet.title,
      svgSheetFrame(p, '', '') + leftSvg + tablesSvg + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
    );
  }

  // ---- DEEP-WELL GROUNDING: TBA-120 (TĐG-3C), TBA-120A (TĐG-1C), TBA-121 (TĐG-6C), TBA-122 (TĐG-9C) ----
  const wells = Number(g.wells || 3);
  const auxRods = Number(g.aux_rods || 0);
  const is1C = wells === 1;

  // 1. Authentic Top Plan matching PDF p.27 (TBA-120 centered pole + 2 side wells at 10m + 4 middle rods at 3m) & p.28 (TBA-120A road + 1.0m)
  const planSvg = is1C ? `
    <g transform="translate(96, 56)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="240" y="12" fill="${p.ink}" font-size="9.4" font-weight="800" text-anchor="middle">MẶT BẰNG BỐ TRÍ TIẾP ĐỊA CỘT TĐG-1C</text>
      <text x="240" y="42" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">VỊ TRÍ LẮP ĐẶT (1,0m)</text>
      <circle cx="222" cy="76" r="8" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <line x1="228" y1="70" x2="254" y2="54" stroke="${p.ink}" stroke-width="1.8"/>
      <circle cx="254" cy="54" r="5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.3"/>
      <circle cx="254" cy="54" r="2" fill="${p.ink}"/>
      <line x1="40" y1="102" x2="440" y2="102" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="40" y1="142" x2="440" y2="142" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="240" y="126" fill="${p.inkMid}" font-size="8.4" font-weight="700" text-anchor="middle">Đường giao thông</text>
    </g>
  ` : `
    <g transform="translate(64, 54)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="280" y="12" fill="${p.ink}" font-size="9.4" font-weight="800" text-anchor="middle">MẶT BẰNG BỐ TRÍ TIẾP ĐỊA TRẠM BIẾN ÁP (${esc(sheet.symbol || 'TĐG')})</text>
      <!-- Centered Trụ TBA (2 circles) + wells symmetrically distributed left & right at 10m + 4 aux rods at 3m|3m|3m in middle -->
      <line x1="70" y1="84" x2="490" y2="84" stroke="${p.ink}" stroke-width="1.8"/>
      <!-- Trụ TBA at center -->
      <circle cx="268" cy="60" r="8" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <circle cx="292" cy="60" r="8" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="268" y1="68" x2="268" y2="84" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="292" y1="68" x2="292" y2="84" stroke="${p.ink}" stroke-width="1.4"/>
      <text x="280" y="44" fill="${p.ink}" font-size="7.6" font-weight="800" text-anchor="middle">Trụ TBA</text>
      <!-- Wells (G1..Gn at 10m spacing) -->
      ${Array.from({ length: Math.min(wells, 9) }, (_, i) => {
        const wx = wells <= 3 ? [110, 280, 450][i] : (70 + (420 * i) / (Math.min(wells, 9) - 1));
        return `
          <circle cx="${wx.toFixed(1)}" cy="84" r="6.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
          <circle cx="${wx.toFixed(1)}" cy="84" r="2.2" fill="${p.ink}"/>
        `;
      }).join('')}
      <!-- 4 auxiliary L63x63x6-2m rods in center at 3m|3m|3m -->
      ${auxRods > 0 ? [220, 260, 300, 340].map((rx) => `<rect x="${rx - 3}" y="81" width="6" height="6" fill="${p.ink}"/>`).join('') : ''}
      ${svgDimH(110, 280, 68, '10m', p, -3, p.dimCyan, 7.2)}
      ${svgDimH(280, 450, 68, '10m', p, -3, p.dimCyan, 7.2)}
      ${auxRods > 0 ? svgDimH(220, 260, 102, '3m', p, 10, p.dimCyan, 7.0) + svgDimH(260, 300, 102, '3m', p, 10, p.dimCyan, 7.0) + svgDimH(300, 340, 102, '3m', p, 10, p.dimCyan, 7.0) : ''}
      ${svgLeaderCallout(346, 48, 316, 82, 'Dây liên kết cọc tiếp địa Φ12', p, { dir: 1, fontSize: 7.7, bold: true, shelfW: 118 })}
      ${auxRods > 0 ? svgLeaderCallout(376, 126, 340, 86, `${auxRods} cọc tiếp địa`, p, { dir: 1, fontSize: 7.7, bold: true, shelfW: 96, subText: 'L63x63x6-2m' }) : ''}
    </g>
  `;

  // 2. Left Vertical Section: Rãnh tiếp địa (400 x 800!) + 4.000 + 6.000 (Lỗ khoan sâu 10m)
  const wellSection = `
    <g transform="translate(76, 250)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="58" y="0" fill="${p.ink}" font-size="8.5" font-weight="800" text-anchor="middle" text-decoration="underline">Rãnh tiếp địa</text>
      <line x1="16" y1="22" x2="108" y2="22" stroke="${p.ink}" stroke-width="1.45"/>
      <rect x="16" y="22" width="92" height="9" fill="url(#soilHatch)"/>
      <!-- Trench 400 x 800 -->
      <rect x="40" y="22" width="38" height="42" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.05" stroke-dasharray="4,2"/>
      <!-- Borehole 10m: upper 4.000 Φ12 + lower 6.000 pipe Φ42-2.3mm -->
      <line x1="59" y1="58" x2="59" y2="210" stroke="${p.ink}" stroke-width="1.9"/>
      <rect x="55" y="210" width="8" height="196" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.35"/>
      <polygon points="55,406 63,406 59,416" fill="${p.ink}"/>
      <!-- Borehole dashed walls -->
      <line x1="50" y1="64" x2="50" y2="416" stroke="${p.inkMuted}" stroke-width="0.85" stroke-dasharray="4,3"/>
      <line x1="68" y1="64" x2="68" y2="416" stroke="${p.inkMuted}" stroke-width="0.85" stroke-dasharray="4,3"/>
      ${svgDimH(40, 78, 16, '400', p, -3, p.dimCyan, 7.0)}
      ${svgDimV(20, 22, 64, '800', p, -6, p.dimCyan, 7.2)}
      ${svgDimV(20, 64, 210, '4.000', p, -6, p.dimCyan, 7.2)}
      ${svgDimV(20, 210, 412, '6.000', p, -6, p.dimCyan, 7.2)}
      ${svgLeaderCallout(84, 114, 61, 134, 'Dây nối cọc tiếp địa Φ12', p, { dir: 1, fontSize: 7.7, bold: true, shelfW: 96 })}
      ${svgLeaderCallout(84, 188, 66, 228, 'Lỗ khoan sâu 10m', p, { dir: 1, fontSize: 7.8, bold: true, shelfW: 80 })}
    </g>
  `;

  // 3. Detail 2: Cọc tiếp địa ống thép tráng kẽm Φ42-2.3mm (Mối hàn h=6mm, 200 | 200)
  const pipeDetail = `
    <g transform="translate(274, 286)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="44" y="0" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">Cọc tiếp địa</text>
      <text x="44" y="11" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle" text-decoration="underline">ống thép tráng kẽm</text>
      <!-- Top Φ12 lead + 200 overlap weld h=6mm + pipe Φ42-2.3mm -->
      <line x1="48" y1="30" x2="48" y2="112" stroke="${p.ink}" stroke-width="1.9"/>
      <rect x="40" y="68" width="12" height="278" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.35"/>
      <polygon points="40,346 52,346 46,358" fill="${p.ink}"/>
      ${svgDimV(68, 30, 68, '200', p, 8, p.dimCyan, 7.0)}
      ${svgDimV(68, 68, 112, '200', p, 8, p.dimCyan, 7.0)}
      ${svgDimV(24, 68, 354, '6000', p, -6, p.dimCyan, 7.2)}
      ${svgLeaderCallout(74, 34, 49, 46, 'Dây nối cọc tiếp địa Φ12', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 94 })}
      ${svgWeldSymbol(44, 86, 'Mối hàn h=6mm', p, -1)}
      ${svgLeaderCallout(72, 224, 52, 238, 'Ống thép tráng kẽm', p, { dir: 1, fontSize: 7.7, bold: true, shelfW: 84, subText: 'Φ42-2,3mm' })}
    </g>
  `;

  // 4. Detail 3: Hàn nối tiếp địa (100mm, h=6mm) + Detail 4: Dây nối tiếp địa gốc (Khuy 100x40 lỗ Φ20 + dây Φ12 L=3000)
  const weldAndRoot = `
    <g transform="translate(466, 290)" font-family="'Segoe UI', Arial, sans-serif">
      <!-- Hàn nối tiếp địa -->
      <text x="54" y="0" fill="${p.ink}" font-size="8.3" font-weight="800" text-anchor="middle" text-decoration="underline">Hàn nối tiếp địa</text>
      <line x1="8" y1="32" x2="72" y2="32" stroke="${p.ink}" stroke-width="2.1"/>
      <line x1="40" y1="36" x2="108" y2="36" stroke="${p.ink}" stroke-width="2.1"/>
      ${svgDimH(40, 72, 20, '100', p, -3, p.dimCyan, 7.0)}
      ${svgLeaderCallout(66, 60, 56, 37, 'Hàn nối h=6mm', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 66 })}

      <!-- Dây nối tiếp địa gốc -->
      <g transform="translate(0, 102)">
        <text x="110" y="0" fill="${p.ink}" font-size="8.3" font-weight="800" text-anchor="middle" text-decoration="underline">Dây nối tiếp địa gốc</text>
        <rect x="8" y="30" width="44" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.15"/>
        <circle cx="22" cy="39" r="4.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.05"/>
        <rect x="52" y="36" width="166" height="6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
        ${svgLeaderCallout(44, 16, 30, 30, 'Khuy nối đất', p, { dir: -1, fontSize: 7.4, bold: true, shelfW: 50 })}
        ${svgLeaderCallout(118, 20, 134, 35, 'Dây nối Φ12', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 56 })}
        ${svgLeaderCallout(34, 68, 23, 44, 'lỗ Φ20', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 32 })}
        ${svgDimH(8, 52, 82, '100', p, 9, p.dimCyan, 7.0)}
        ${svgDimH(52, 218, 82, '3000', p, 9, p.dimCyan, 7.4)}
      </g>
    </g>
  `;

  // Right column: Exact 7-column BOM + Notes + Title Block
  const rightX = 726;
  const bomRes = svgSampleBomTable(rightX, 46, sheet.bom, p, { colWScale: 1.07, fontSize: 7.8, minRowH: 17 });
  const notesRes = svgSampleNotes(rightX, 46 + bomRes.height + 12, SHEET_W - 16 - rightX, sheet.notes || [], p, 7.8);

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + planSvg + wellSection + pipeDetail + weldAndRoot + bomRes.svg + notesRes.svg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}

// =========================================================================
// TBA-123, TBA-124, TBA-125, TBA-126, TBA-127 — MẶT CẮT & SƠ ĐỒ NGUYÊN LÝ
// True 2-View (Front Elevation + MẶT CẮT A-A) with realistic equipment + aligned elevations + boxed EVNCPC SĐNL!
// =========================================================================
export function renderSdnlSheet(sheet, catalogMeta, inp, result, p) {
  const g = sheet.geom || {};
  const elec = result?.electrical || {};
  const variant = g.variant || 'single';
  const isHinh2 = variant === 'hinh2';
  const isSteel = variant === 'steel';
  const isDual = variant === 'dual' || variant === 'dual_long' || variant === 'dual_doc';
  const elevs = Array.isArray(g.elevs) ? g.elevs : ['9.000 (10.200)', '7.500 (8.700)', '4.000', '1.500', '00'];
  const sd = result?.sample_drawings || {};
  const activeMap = sd.sheet_data || {};
  const findSym = (cat) => {
    const found = Object.values(activeMap).find((s) => s.category === cat);
    return found ? `${found.symbol || found.drawing_no}` : '';
  };

  // Exact elevation Y-coordinates matched 1-to-1 to EVERY sheet's elevation count!
  const yTop = 86;
  const yGnd = 640;
  let elevMap;
  if (isHinh2) {
    // TBA-125 (6 elevations): 12.200 (top arm), 10.700 (FCO), 9.200 (STG), 4.000 (MBA), 1.500 (Cab), 00 (Ground)
    elevMap = [
      { y: 98, lbl: elevs[0] || '12.200 (10.200)', role: 'top' },
      { y: 184, lbl: elevs[1] || '10.700 (8.700)', role: 'fco' },
      { y: 270, lbl: elevs[2] || '9.200 (7.200)', role: 'stg' },
      { y: 454, lbl: elevs[3] || '4.000', role: 'mba' },
      { y: 562, lbl: elevs[4] || '1.500', role: 'cab' },
      { y: yGnd, lbl: elevs[5] || '00', role: 'gnd' },
    ];
  } else if (isSteel) {
    // TBA-127 (5 elevations): 10000 (ĐZ22kV top), 9000 (FCO-CS), 7500 (STG-CS), 4000 (MBA-CS), 0,00 (Ground)
    elevMap = [
      { y: 98, lbl: elevs[0] || '10000', role: 'top' },
      { y: 174, lbl: elevs[1] || '9000', role: 'fco' },
      { y: 266, lbl: elevs[2] || '7500', role: 'stg' },
      { y: 446, lbl: elevs[3] || '4000', role: 'mba' },
      { y: yGnd, lbl: elevs[4] || '0,00', role: 'gnd' },
    ];
  } else {
    // TBA-123 / TBA-124 / TBA-126 (5 elevations): Top/FCO, STG, MBA (4.000), Cab (1.500), Ground (00)
    elevMap = [
      { y: 112, lbl: elevs[0] || '9.000 (10.200)', role: 'fco' },
      { y: 214, lbl: elevs[1] || '7.500 (8.700)', role: 'stg' },
      { y: 446, lbl: elevs[2] || '4.000', role: 'mba' },
      { y: 562, lbl: elevs[3] || '1.500', role: 'cab' },
      { y: yGnd, lbl: elevs[4] || '00', role: 'gnd' },
    ];
  }

  const yRole = (r, fb) => (elevMap.find((e) => e.role === r)?.y ?? fb);
  const yArmTop = yRole('top', yTop + 14);
  const yFco = yRole('fco', 184);
  const yStg = yRole('stg', 266);
  const yMba = yRole('mba', 446);
  const yCab = yRole('cab', 562);

  // View 1 (Front Elevation cx=218) + View 2 (MẶT CẮT A-A cx=466) — crisp, generous spacing!
  const cx1 = 218;
  const cx2 = 468;
  const fndBot = yGnd + 66;

  // Pole(s) + Underground foundation for Front View
  let frontStructure = '';
  let sideStructure = '';
  const drawUndergroundFnd = (cx, w) => `
    <rect x="${cx - w / 2}" y="${yGnd + 42}" width="${w}" height="24" fill="url(#concHatch)" stroke="${p.ink}" stroke-width="1.1"/>
    <rect x="${cx - 10}" y="${yGnd}" width="20" height="42" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.0" stroke-dasharray="4,2"/>
  `;

  if (isHinh2) {
    // 2 poles wide apart (Pi 2,6) on Front View, single aligned pole on Section A-A — NO TC-MBA!
    const pL = cx1 - 68, pR = cx1 + 68;
    frontStructure = `
      ${drawRealisticPoleBtlt(pL, yTop, yGnd, 5.5, 9.5, p, { showSigns: true })}
      ${drawRealisticPoleBtlt(pR, yTop, yGnd, 5.5, 9.5, p)}
      <!-- Top crossarm, FCO crossarm, STG crossarm spanning both poles -->
      <rect x="${pL - 16}" y="${yArmTop}" width="${pR - pL + 32}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[pL + 22, cx1, pR - 22].map((ix) => drawRealisticPinInsulator(ix, yArmTop, 0.72, p)).join('')}
      <rect x="${pL - 16}" y="${yFco}" width="${pR - pL + 32}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[pL + 26, cx1, pR - 26].map((fx) => drawRealisticFco(fx, yFco, 0.78, p, 1)).join('')}
      <rect x="${pL - 16}" y="${yStg}" width="${pR - pL + 32}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[pL + 26, cx1, pR - 26].map((ix) => drawRealisticPinInsulator(ix, yStg, 0.72, p)).join('')}
      <!-- MBA Twin U160 Beam spanning both poles + Centered Realistic Finned MBA (NO TC-MBA!) -->
      <rect x="${pL - 18}" y="${yMba}" width="${pR - pL + 36}" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      ${drawRealisticMbaFront(cx1, yMba, 76, 68, p, { label: `${elec.mba_kva || 400}kVA`, conservator: (elec.mba_kva || 400) >= 630 })}
      <!-- LV Cabinet centered between 2 poles on XTĐ-II (Pi 2,6) -->
      <rect x="${pL - 12}" y="${yCab - 36}" width="${pR - pL + 24}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${pL - 12}" y="${yCab + 10}" width="${pR - pL + 24}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      ${drawRealisticCabinetExterior(cx1 - 28, yCab - 48, 56, 64, p, { showCables: true })}
      <!-- HV & LV cable drops strapped along poles + authentic EVNCPC callout leaders (Đai thép giữ cáp, Xà đỡ tủ điện cột Pi 2,6) -->
      <path d="M ${pL + 26},${yFco} L ${pL + 26},${yStg} L ${cx1 - 18},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.95"/>
      <path d="M ${cx1},${yFco} L ${cx1},${yStg} L ${cx1},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.95"/>
      <path d="M ${pR - 26},${yFco} L ${pR - 26},${yStg} L ${cx1 + 18},${yMba - 90}" fill="none" stroke="${p.ink}" stroke-width="0.95"/>
      <path d="M ${cx1 - 26},${yMba - 68} Q ${pL + 10},${yMba - 64} ${pL + 10},${yCab + 20} L ${cx1 - 16},${yCab + 20}" fill="none" stroke="${p.ink}" stroke-width="1.6"/>
      <path d="M ${cx1 + 26},${yMba - 68} Q ${pR - 10},${yMba - 64} ${pR - 10},${yCab + 20} L ${cx1 + 16},${yCab + 20}" fill="none" stroke="${p.ink}" stroke-width="1.6"/>
      ${[yMba - 40, yMba + 20, yMba + 68].map((sy) => `<line x1="${pR - 14}" y1="${sy}" x2="${pR + 8}" y2="${sy}" stroke="${p.ink}" stroke-width="1.4"/>`).join('')}
      ${svgLeaderCallout(pR + 18, yMba - 46, pR - 2, yMba - 40, 'Đai thép giữ cáp', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 70 })}
      ${svgLeaderCallout(pR + 18, yCab - 16, pR + 4, yCab - 33, 'Xà đỡ tủ điện cột', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 72, subText: 'Pi 2,6' })}
    `;
    sideStructure = `
      ${drawRealisticPoleBtlt(cx2, yTop, yGnd, 5.5, 9.5, p)}
      <rect x="${cx2 - 14}" y="${yArmTop}" width="28" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 14}" y="${yFco}" width="28" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      ${drawRealisticFco(cx2 - 8, yFco, 0.75, p, -1)}
      <rect x="${cx2 - 14}" y="${yStg}" width="28" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 22}" y="${yMba}" width="44" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      ${drawRealisticMbaSide(cx2, yMba, 54, 68, p)}
      ${drawRealisticCabinetSide(cx2 - 14, yCab - 48, 28, 64, p, { doorOnLeft: true })}
      <!-- HV jumper & LV cable drop on MẶT CẮT A-A matching PDF p.34 -->
      <path d="M ${cx2 - 10},${yArmTop} Q ${cx2 - 24},${(yArmTop + yFco) / 2} ${cx2 - 16},${yFco - 4} L ${cx2 - 16},${yStg} L ${cx2 - 6},${yMba - 88}" fill="none" stroke="${p.ink}" stroke-width="1.0"/>
      <path d="M ${cx2 + 12},${yMba - 68} L ${cx2 + 12},${yCab + 20} L ${cx2},${yCab + 20}" fill="none" stroke="${p.ink}" stroke-width="1.5"/>
    `;
  } else if (isSteel) {
    // TBA-127: Lattice Steel Tower (Front + Section A-A) — NO TC-MBA!
    frontStructure = `
      ${drawRealisticSteelTower(cx1, yTop, yGnd, 24, 54, p, 12)}
      <!-- Top ĐZ22kV arm -->
      <rect x="${cx1 - 56}" y="${yArmTop}" width="112" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[cx1 - 44, cx1, cx1 + 44].map((ix) => drawRealisticPinInsulator(ix, yArmTop, 0.72, p)).join('')}
      ${svgLeaderCallout(cx1 + 60, yArmTop - 4, cx1 + 46, yArmTop, 'ĐZ 22kV', p, { dir: 1, fontSize: 7.5, bold: true, shelfW: 40 })}
      <!-- Xà FCO-CS -->
      <rect x="${cx1 - 52}" y="${yFco}" width="104" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[cx1 - 38, cx1, cx1 + 38].map((fx) => drawRealisticFco(fx, yFco, 0.76, p, 1)).join('')}
      ${svgLeaderCallout(cx1 + 58, yFco + 2, cx1 + 48, yFco + 4, 'Xà FCO-CS', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 48 })}
      <!-- Xà XĐSTG-CS -->
      <rect x="${cx1 - 48}" y="${yStg}" width="96" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[cx1 - 34, cx1, cx1 + 34].map((ix) => drawRealisticPinInsulator(ix, yStg, 0.72, p)).join('')}
      ${svgLeaderCallout(cx1 + 56, yStg + 2, cx1 + 44, yStg + 4, 'Xà XĐSTG-CS', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 54 })}
      <!-- Xà XĐMBA-CS + Realistic MBA + Diagonal Braces into Steel Tower -->
      <rect x="${cx1 - 48}" y="${yMba}" width="96" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      ${drawRealisticMbaFront(cx1, yMba, 76, 66, p, { label: `${elec.mba_kva || 400}kVA`, conservator: (elec.mba_kva || 400) >= 630 })}
      ${svgLeaderCallout(cx1 + 56, yMba + 4, cx1 + 44, yMba + 6, 'Xà XĐMBA-CS', p, { dir: 1, fontSize: 7.6, bold: true, shelfW: 56 })}
      <!-- HV jumper drops on front view -->
      <path d="M ${cx1 - 38},${yFco} L ${cx1 - 34},${yStg} L ${cx1 - 18},${yMba - 86}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1},${yFco} L ${cx1},${yStg} L ${cx1},${yMba - 86}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1 + 38},${yFco} L ${cx1 + 34},${yStg} L ${cx1 + 18},${yMba - 86}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <!-- LV Cabinet centered on steel tower front -->
      ${drawRealisticCabinetExterior(cx1 - 28, yCab - 48, 56, 64, p, { showCables: true })}
      <!-- Grounding lead callout matching PDF p.36 -->
      <line x1="${cx1 - 24}" y1="${yMba + 12}" x2="${cx1 - 24}" y2="${yGnd + 16}" stroke="${p.gndGreen}" stroke-width="1.3"/>
      ${svgLeaderCallout(cx1 - 42, yGnd - 18, cx1 - 24, yGnd - 8, 'Dây nối t.địa', p, { dir: -1, fontSize: 7.2, bold: true, shelfW: 54, subText: 'chống sét' })}
    `;
    sideStructure = `
      ${drawRealisticSteelTower(cx2, yTop, yGnd, 20, 46, p, 12)}
      <rect x="${cx2 - 30}" y="${yArmTop}" width="60" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 22}" y="${yFco}" width="58" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      ${drawRealisticFco(cx2 + 24, yFco, 0.75, p, 1)}
      <rect x="${cx2 - 22}" y="${yStg}" width="56" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <!-- Cantilever MBA beam on side view with diagonal brace into tower (NO vertical TC-MBA!) -->
      <rect x="${cx2 - 14}" y="${yMba}" width="84" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="${cx2 + 18}" y1="${yMba + 62}" x2="${cx2 + 56}" y2="${yMba + 11}" stroke="${p.ink}" stroke-width="3.0"/>
      ${drawRealisticMbaSide(cx2 + 42, yMba, 48, 66, p)}
      ${drawRealisticCabinetSide(cx2 + 12, yCab - 48, 26, 64, p, { doorOnLeft: false })}
      <!-- HV jumper & LV cable drop on MẶT CẮT A-A + XT 0,4kV callout matching PDF p.36 -->
      <path d="M ${cx2 + 24},${yArmTop} L ${cx2 + 28},${yFco} L ${cx2 + 28},${yStg} L ${cx2 + 42},${yMba - 84}" fill="none" stroke="${p.ink}" stroke-width="0.95"/>
      <path d="M ${cx2 + 30},${yMba - 64} L ${cx2 + 26},${yCab - 48}" fill="none" stroke="${p.ink}" stroke-width="1.4"/>
      ${svgLeaderCallout(cx2 - 26, yStg - 18, cx2 - 10, yStg, 'XT 0,4kV cáp', p, { dir: -1, fontSize: 7.2, bold: true, shelfW: 58, subText: 'ABC-A(4x...)' })}
    `;
  } else {
    // TBA-123 (Cột đơn), TBA-124 (Cột đôi), TBA-126 (Cột đôi dọc)
    const drawFrontPoles = isDual
      ? drawRealisticPoleBtlt(cx1 - 12, yTop, yGnd, 5.5, 9, p, { showSigns: true }) + drawRealisticPoleBtlt(cx1 + 12, yTop, yGnd, 5.5, 9, p) + drawUndergroundFnd(cx1, 64)
      : drawRealisticPoleBtlt(cx1, yTop, yGnd, 6.5, 11, p, { showSigns: true }) + drawUndergroundFnd(cx1, 44);
    const drawSidePoles = (variant === 'dual_long' || variant === 'dual_doc')
      ? drawRealisticPoleBtlt(cx2 - 10, yTop, yGnd, 5.5, 9, p) + drawRealisticPoleBtlt(cx2 + 10, yTop, yGnd, 5.5, 9, p) + drawUndergroundFnd(cx2, 58)
      : drawRealisticPoleBtlt(cx2, yTop, yGnd, 6.5, 11, p) + drawUndergroundFnd(cx2, 44);

    frontStructure = `
      ${drawFrontPoles}
      <!-- Top XNG / XNGD -->
      <rect x="${cx1 - 36}" y="${yFco - 16}" width="72" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${cx1 + 42}" y="${yFco - 10}" fill="${p.ink}" font-size="7.6" font-weight="800">${esc(g.top_arm_label || 'XNG')}</text>
      <!-- FCO arm -->
      <rect x="${cx1 - 16}" y="${yFco}" width="84" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${cx1 + 10}" y1="${yFco + 36}" x2="${cx1 + 48}" y2="${yFco + 8}" stroke="${p.ink}" stroke-width="2.0"/>
      ${[cx1 + 26, cx1 + 44, cx1 + 62].map((fx) => drawRealisticFco(fx, yFco, 0.72, p, 1)).join('')}
      <!-- STG arm -->
      <rect x="${cx1 - 16}" y="${yStg}" width="78" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${[cx1 + 24, cx1 + 42, cx1 + 60].map((ix) => drawRealisticPinInsulator(ix, yStg, 0.70, p)).join('')}
      <!-- MBA beam + diagonal brace + realistic MBA (NO vertical TC-MBA on SĐNL matching PDF p.32/33/35!) -->
      <rect x="${cx1 - 16}" y="${yMba}" width="100" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${cx1 + 8}" y1="${yMba + 72}" x2="${cx1 + 68}" y2="${yMba + 11}" stroke="${p.ink}" stroke-width="2.8"/>
      ${drawRealisticMbaFront(cx1 + 48, yMba, 68, 66, p, { label: `${elec.mba_kva || 400}kVA`, conservator: (elec.mba_kva || 400) >= 630 })}
      <!-- Realistic Outdoor LV Cabinet mounted on pole at +1.500 -->
      ${drawRealisticCabinetExterior(cx1 - 28, yCab - 48, 56, 64, p, { showCables: true })}
      ${svgLeaderCallout(cx1 + 48, yCab - 16, cx1 + 28, yCab - 16, 'TỦ ĐIỆN HẠ THẾ', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 70 })}
      ${svgLeaderCallout(cx1 + 38, yGnd + 54, cx1 + 20, yGnd + 54, 'MÓNG CỘT', p, { dir: 1, fontSize: 7.4, bold: true, shelfW: 50 })}
      <!-- HV conductor drops -->
      <path d="M ${cx1 + 26},${yFco} L ${cx1 + 26},${yStg} L ${cx1 + 32},${yMba - 88}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1 + 44},${yFco} L ${cx1 + 44},${yStg} L ${cx1 + 48},${yMba - 88}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx1 + 62},${yFco} L ${cx1 + 62},${yStg} L ${cx1 + 64},${yMba - 88}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
    `;
    sideStructure = `
      ${drawSidePoles}
      <rect x="${cx2 - 48}" y="${yFco - 16}" width="96" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 42}" y="${yFco}" width="84" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      ${[cx2 - 30, cx2, cx2 + 30].map((fx) => drawRealisticFco(fx, yFco, 0.70, p, 1)).join('')}
      <rect x="${cx2 - 38}" y="${yStg}" width="76" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${cx2 - 38}" y="${yMba}" width="76" height="11" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      ${drawRealisticMbaSide(cx2, yMba, 62, 66, p)}
      ${drawRealisticCabinetSide(cx2 + 6, yCab - 48, 26, 64, p, { doorOnLeft: false })}
      <!-- HV jumper & LV cable drop on MẶT CẮT A-A matching PDF p.32/33/35 -->
      <path d="M ${cx2 - 30},${yFco} L ${cx2 - 22},${yStg} L ${cx2 - 14},${yMba - 84}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2},${yFco} L ${cx2},${yStg} L ${cx2},${yMba - 84}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2 + 30},${yFco} L ${cx2 + 22},${yStg} L ${cx2 + 14},${yMba - 84}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <path d="M ${cx2 + 20},${yMba - 64} L ${cx2 + 20},${yCab - 48}" fill="none" stroke="${p.ink}" stroke-width="1.4"/>
    `;
  }

  // Exact aligned elevation callouts on left edge
  const elevSvg = elevMap.map((em) => `
    <line x1="106" y1="${em.y}" x2="${isHinh2 ? cx1 - 80 : cx1 - 24}" y2="${em.y}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="3,2"/>
    <polygon points="108,${em.y} 104,${em.y - 5} 112,${em.y - 5}" fill="none" stroke="${p.dimCyan}" stroke-width="0.85"/>
    <text x="102" y="${em.y === yGnd ? em.y - 4 : em.y + 3}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="end">${esc(em.lbl)}</text>
  `).join('');

  // Ground line for both views + Section Cut A-A arrows on Elevation!
  const groundSvg = `
    <line x1="94" y1="${yGnd}" x2="348" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.5"/>
    <rect x="94" y="${yGnd}" width="254" height="14" fill="url(#soilHatch)"/>
    <line x1="382" y1="${yGnd}" x2="556" y2="${yGnd}" stroke="${p.ink}" stroke-width="1.5"/>
    <rect x="382" y="${yGnd}" width="174" height="14" fill="url(#soilHatch)"/>
    ${svgSectionCutArrow(cx1, yTop - 16, yGnd + 36, 'A', p, 1)}
    <text x="${cx2}" y="68" fill="${p.ink}" font-size="9.4" font-weight="800" text-anchor="middle" text-decoration="underline">MẶT CẮT A-A</text>
    ${g.note ? `<text x="106" y="752" fill="${p.ink}" font-size="8.8" font-weight="800">GHI CHÚ: <tspan font-weight="500">${esc(g.note)}</tspan></text>` : ''}
  `;

  // RIGHT HALF: Authentic EVNCPC SĐNL + Right-side Boxed Schedule matching PDF p.32-36!
  const sX = 592, sY = 58;
  const diagX = 112; // vertical centerline of SLD
  const tblX = 236, tblW = 432;
  const sldBands = [
    { y0: 26, h: 42, lbl: `Đầu nối trung thế ${elec.voltage_hv_kv || 22}kV${inp?.feeder_name ? ` — XT ${inp.feeder_name}` : ''}` },
    { y0: 68, h: 46, lbl: `Cáp bọc trung áp: ${elec.hv_cable_spec || 'XLPE-12,7/24kV'}` },
    { y0: 114, h: 52, lbl: `Cầu chì tự rơi: 3×${elec.fco_code || 'FCO-24kV'} (Dây chảy ${elec.fuse_code || '15K'})` },
    { y0: 166, h: 52, lbl: `Chống sét van: 3×${elec.la_code || 'LA-18kV'} (${inp?.la_mount === 'crossarm' ? 'lắp trên xà' : 'lắp trên TĐ-CSV'})` },
    { y0: 218, h: 66, lbl: `Máy biến áp 3 pha ${elec.mba_kva || 400}kVA — ${elec.voltage_label || '22/0,4kV'} (Dyn11)` },
    { y0: 284, h: 54, lbl: `Cáp tổng hạ thế: ${elec.lv_cable_spec || 'XLPE/PVC 0,6kV'}` },
    { y0: 338, h: 60, lbl: `1 Công tơ 3 pha 400V/5A + 3 biến dòng ${elec.ti_ratio || '600/5A'}` },
    { y0: 398, h: 56, lbl: `ATM TỔNG: MCCB ${elec.mccb_a || 630}A — 3P (Thanh cái ${elec.busbar_spec || '50x5'})` },
    { y0: 454, h: 58, lbl: `ATM NHÁNH (${Math.min(6, Number(inp?.outgoing_feeders || 4))} lộ xuất tuyến hạ áp)` },
    { y0: 512, h: 54, lbl: `Cáp xuất tuyến hạ áp (Tủ ${elec.cabinet_size_mm || '1200×1400×400'})` },
  ];
  const outN = Math.min(6, Math.max(2, Number(inp?.outgoing_feeders || 4)));

  const sdnlSvg = `
    <g transform="translate(${sX}, ${sY})" font-family="'Segoe UI', Arial, sans-serif">
      <text x="330" y="14" fill="${p.ink}" font-size="9.8" font-weight="800" text-anchor="middle" text-decoration="underline">SƠ ĐỒ NGUYÊN LÝ TBA</text>
      <!-- Right boxed schedule + horizontal dashed alignment guides -->
      ${sldBands.map((b) => `
        <line x1="20" y1="${b.y0}" x2="${tblX}" y2="${b.y0}" stroke="${p.inkMuted}" stroke-width="0.6" stroke-dasharray="4,3"/>
        <rect x="${tblX}" y="${b.y0}" width="${tblW}" height="${b.h}" fill="${p.bg}" stroke="${p.frame}" stroke-width="0.85"/>
        <text x="${tblX + tblW / 2}" y="${b.y0 + b.h / 2 + 3.5}" fill="${p.ink}" font-size="8.2" font-weight="700" text-anchor="middle">${esc(b.lbl)}</text>
      `).join('')}
      <line x1="20" y1="566" x2="${tblX}" y2="566" stroke="${p.inkMuted}" stroke-width="0.6" stroke-dasharray="4,3"/>

      <!-- Overhead HV busbar & tap (Phase A/B/C) -->
      <line x1="36" y1="42" x2="188" y2="42" stroke="${p.hvRed}" stroke-width="2.4"/>
      <text x="40" y="36" fill="${p.hvRed}" font-size="7.2" font-weight="800">A, B, C (${elec.voltage_hv_kv || 22}kV)</text>
      <rect x="${diagX - 5}" y="42" width="10" height="6" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.2"/>
      <line x1="${diagX}" y1="48" x2="${diagX}" y2="124" stroke="${p.hvRed}" stroke-width="1.8"/>

      <!-- FCO Symbol -->
      <line x1="${diagX}" y1="124" x2="${diagX + 12}" y2="152" stroke="${p.hvRed}" stroke-width="2.0"/>
      <rect x="${diagX - 3}" y="131" width="12" height="14" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1" transform="rotate(-22 ${diagX + 3} 138)"/>
      <circle cx="${diagX}" cy="124" r="2.2" fill="${p.hvRed}"/>
      <circle cx="${diagX}" cy="156" r="2.2" fill="${p.hvRed}"/>
      <line x1="${diagX}" y1="156" x2="${diagX}" y2="226" stroke="${p.hvRed}" stroke-width="1.8"/>

      <!-- LA Surge Arrester Branch -->
      <line x1="${diagX}" y1="192" x2="${diagX + 34}" y2="192" stroke="${p.hvRed}" stroke-width="1.4"/>
      <rect x="${diagX + 34}" y="185" width="24" height="14" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="${diagX + 42}" y1="189" x2="${diagX + 50}" y2="195" stroke="${p.ink}" stroke-width="1.0"/>
      <line x1="${diagX + 58}" y1="192" x2="${diagX + 74}" y2="192" stroke="${p.gndGreen}" stroke-width="1.4"/>
      <line x1="${diagX + 74}" y1="184" x2="${diagX + 74}" y2="200" stroke="${p.gndGreen}" stroke-width="1.5"/>
      <line x1="${diagX + 78}" y1="187" x2="${diagX + 78}" y2="197" stroke="${p.gndGreen}" stroke-width="1.2"/>
      <line x1="${diagX + 82}" y1="190" x2="${diagX + 82}" y2="194" stroke="${p.gndGreen}" stroke-width="1.0"/>

      <!-- 3-Phase Transformer Symbol + Neutral Earthing (PE/N) -->
      <circle cx="${diagX}" cy="242" r="16" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.8"/>
      <circle cx="${diagX}" cy="264" r="16" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.8"/>
      <text x="${diagX}" y="246" fill="${p.hvRed}" font-size="9.0" font-weight="800" text-anchor="middle">Δ</text>
      <text x="${diagX}" y="268" fill="${p.lvBlue}" font-size="9.0" font-weight="800" text-anchor="middle">Yo</text>
      <line x1="${diagX + 16}" y1="264" x2="${diagX + 38}" y2="264" stroke="${p.gndGreen}" stroke-width="1.3"/>
      <line x1="${diagX + 38}" y1="258" x2="${diagX + 38}" y2="270" stroke="${p.gndGreen}" stroke-width="1.4"/>
      <line x1="${diagX + 41.5}" y1="260" x2="${diagX + 41.5}" y2="268" stroke="${p.gndGreen}" stroke-width="1.1"/>
      <line x1="${diagX + 44.5}" y1="262" x2="${diagX + 44.5}" y2="266" stroke="${p.gndGreen}" stroke-width="0.9"/>
      <text x="${diagX + 48}" y="267" fill="${p.gndGreen}" font-size="6.8" font-weight="800">N (TĐLV)</text>

      <!-- LV Drop Cable + 3xCT + Electronic Meter Wh -->
      <line x1="${diagX}" y1="280" x2="${diagX}" y2="412" stroke="${p.lvBlue}" stroke-width="2.0"/>
      ${[0, 1, 2].map((k) => `<circle cx="${diagX - 18 + k * 18}" cy="364" r="4.5" fill="none" stroke="${p.ink}" stroke-width="1.1"/>`).join('')}
      <line x1="${diagX + 18}" y1="364" x2="${diagX + 54}" y2="364" stroke="${p.ink}" stroke-width="1.0"/>
      <rect x="${diagX + 54}" y="355" width="24" height="18" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${diagX + 66}" y="367" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">Wh</text>

      <!-- Main MCCB + LV Busbar -->
      <line x1="${diagX}" y1="412" x2="${diagX - 10}" y2="438" stroke="${p.lvBlue}" stroke-width="2.0"/>
      <circle cx="${diagX}" cy="412" r="2.2" fill="${p.lvBlue}"/>
      <circle cx="${diagX}" cy="442" r="2.2" fill="${p.lvBlue}"/>
      <line x1="${diagX}" y1="442" x2="${diagX}" y2="462" stroke="${p.lvBlue}" stroke-width="2.0"/>
      <line x1="40" y1="462" x2="188" y2="462" stroke="${p.lvBlue}" stroke-width="2.8"/>
      <text x="188" y="456" fill="${p.lvBlue}" font-size="7.2" font-weight="800" text-anchor="end">A, B, C, N (0,4kV)</text>

      <!-- Outgoing Branch Breakers & Feeders -->
      ${Array.from({ length: outN }, (_, i) => {
        const fx = 54 + (120 * i) / Math.max(1, outN - 1);
        return `
          <line x1="${fx.toFixed(1)}" y1="462" x2="${fx.toFixed(1)}" y2="480" stroke="${p.lvBlue}" stroke-width="1.4"/>
          <line x1="${fx.toFixed(1)}" y1="480" x2="${(fx - 7).toFixed(1)}" y2="500" stroke="${p.lvBlue}" stroke-width="1.5"/>
          <line x1="${fx.toFixed(1)}" y1="504" x2="${fx.toFixed(1)}" y2="554" stroke="${p.lvBlue}" stroke-width="1.4" marker-end="url(#arrowEnd)"/>
        `;
      }).join('')}
    </g>
  `;

  return wrapSheetSvg(
    sheet.drawing_no,
    sheet.title,
    svgSheetFrame(p, '', '') + frontStructure + sideStructure + elevSvg + groundSvg + sdnlSvg + cadSampleTitleBlock(sheet, catalogMeta, inp, p)
  );
}
