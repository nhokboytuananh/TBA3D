/**
 * SubstationCAD 3D — EVNCPC / QNPC Construction Fabrication & Site Plan Sheets
 * Modeled directly on the 51-sheet standard set (TBA-101 -> TBA-139D):
 *   - BV-02: Mặt bằng tổng thể bố trí trạm biến áp (1:50)
 *   - BV-08: Chi tiết chế tạo Vỏ tủ hạ thế & Bảng kê tôn 2mm (1:10)
 *   - BV-09: Xà đỡ MBA & Thanh chống MBA (1:20)
 *   - BV-10: Xà cầu chì tự rơi XCC / FCO (1:20)
 *   - BV-11: Xà sứ đỡ - Chống sét van XSĐ-CSV + TĐ-CSV (1:20)
 *   - BV-12: Xà đỡ sứ đỉnh cột ĐT-10T / NG / XTG (1:20)
 *   - BV-13: Xà đỡ tủ điện hạ thế XTĐ (1:20)
 *   - BV-14: Cổ dê ghép cột, Cùm giữ MBA & Tăng đơ CDGC + TĐMBA (1:10)
 */

import {
  SHEET_W,
  SHEET_H,
  LW,
  esc,
  fmtVn,
  getCadPalette,
  svgSheetFrame,
  cadTitleBlock,
  svgNotesBox,
  svgWrappedTable,
  svgWeldSymbol,
  svgDimH,
  svgDimV,
  poleDiaAt,
  getCrossarmMassKg,
  getCrossarmItem,
  buildEvnSteelBomTable,
  STD_NOTES_STEEL,
  STD_NOTES_CABINET,
} from './cadCore.js';

// Helper: Draw a clean U-channel or L-angle steel cross-section inset
function svgSteelSection(x, y, type, label, p) {
  if (type === 'U') {
    return `
      <g transform="translate(${x}, ${y})">
        <path d="M0,0 L28,0 L28,7 L7,7 L7,39 L28,39 L28,46 L0,46 Z" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <text x="14" y="60" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="middle">${esc(label)}</text>
      </g>`;
  }
  return `
    <g transform="translate(${x}, ${y})">
      <path d="M0,0 L7,0 L7,35 L42,35 L42,42 L0,42 Z" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="21" y="56" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="middle">${esc(label)}</text>
    </g>`;
}

// Helper: Draw a horizontal fabricated steel bar with holes + continuous pitch dim chain
function svgFlatBarDetail(x, y, totalLenPx, barHpx, holeSpecs, title, sectionSpec, p) {
  // holeSpecs: [{ frac, label, slot? }]
  const barY = y + 26;
  const holes = holeSpecs.map((h) => {
    const hx = x + h.frac * totalLenPx;
    if (h.slot) {
      return `<rect x="${hx - 6}" y="${barY + barHpx / 2 - 3.5}" width="12" height="7" rx="3.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <line x1="${hx}" y1="${barY - 5}" x2="${hx}" y2="${barY + barHpx + 5}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="6,2,1.5,2"/>`;
    }
    return `<circle cx="${hx}" cy="${barY + barHpx / 2}" r="4.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="${hx}" y1="${barY - 5}" x2="${hx}" y2="${barY + barHpx + 5}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="6,2,1.5,2"/>`;
  }).join('');

  // Continuous pitch dim chain
  const pts = [0, ...holeSpecs.map((h) => h.frac), 1];
  const dimY = barY + barHpx + 18;
  let pitchSvgs = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const x1 = x + pts[i] * totalLenPx;
    const x2 = x + pts[i + 1] * totalLenPx;
    if (x2 - x1 < 8) continue;
    const lbl = holeSpecs[i]?.segLabel || (i === pts.length - 2 ? holeSpecs[i - 1]?.endLabel : '');
    pitchSvgs += `<line x1="${x1}" y1="${barY + barHpx}" x2="${x1}" y2="${dimY + 4}" stroke="${p.inkMuted}" stroke-width="0.45"/>`;
    if (i === pts.length - 2) {
      pitchSvgs += `<line x1="${x2}" y1="${barY + barHpx}" x2="${x2}" y2="${dimY + 4}" stroke="${p.inkMuted}" stroke-width="0.45"/>`;
    }
    if (lbl) pitchSvgs += svgDimH(x1, x2, dimY, lbl, p, 11, p.dimCyan, 7.9);
  }
  return `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${x}" y="${y + 10}" fill="${p.ink}" font-size="9.4" font-weight="800">${esc(title)}</text>
      <text x="${x + totalLenPx}" y="${y + 10}" fill="${p.inkMuted}" font-size="8.2" font-weight="600" text-anchor="end">${esc(sectionSpec)}</text>
      <rect x="${x}" y="${barY}" width="${totalLenPx}" height="${barHpx}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${x - 10}" y1="${barY + barHpx / 2}" x2="${x + totalLenPx + 10}" y2="${barY + barHpx / 2}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="12,3,2,3"/>
      ${holes}
      ${pitchSvgs}
    </g>`;
}

// =========================================================================
// BV-02: MẶT BẰNG TỔNG THỂ BỐ TRÍ TRẠM BIẾN ÁP (1:50)
// =========================================================================
export function renderSitePlanSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs || {};
  const g = result.geometry || {};
  const st = result.structural || {};
  const elec = result.electrical || {};
  const W = SHEET_W, H = SHEET_H;

  const isDual = g.station_type === 'treo_2cot_hinh2' || g.station_type === 'gian_2cot' || g.station_type === 'treo_cot_doi_ngang_16m';
  const isKiosk = g.station_type === 'bet_kiosk';
  const poleSpMm = Math.round((g.pole_spacing_m || (isDual ? 2.2 : 0)) * 1000);
  const botDiaMm = st.pole_spec?.bot_dia_mm || 350;
  const fnd = st.foundation_spec || { code: 'MT-5', length_mm: 2200, width_mm: 1600 };
  const mbaLmm = Math.round((g.mba_dims_m?.l || 1.35) * 1000);
  const mbaWmm = Math.round((g.mba_dims_m?.w || 0.92) * 1000);
  const [cabWmm, , cabDmm] = String(elec.cabinet_size_mm || '1050×1150×400').split('×').map((v) => parseInt(v, 10) || 1050);

  // Clean 1:50 site plan coordinate space centered on (460, 390)
  const cx = 445, cy = 385;
  const pxPerMm = 0.068; // ~1:50 visual proportion on A3 sheet
  const halfSp = (poleSpMm / 2) * pxPerMm;
  const poleR = Math.max(9, (botDiaMm / 2) * pxPerMm);
  const fndW = fnd.length_mm * pxPerMm;
  const fndH = fnd.width_mm * pxPerMm;
  const mW = Math.max(60, mbaLmm * pxPerMm);
  const mD = Math.max(42, mbaWmm * pxPerMm);
  const cW = Math.max(48, cabWmm * pxPerMm);
  const cD = Math.max(20, cabDmm * pxPerMm);

  const p1x = isDual ? cx - halfSp : cx;
  const p2x = isDual ? cx + halfSp : cx;

  // Fence boundary (optional or safety corridor box)
  const hasFence = Boolean(inp.include_fence || isKiosk);
  const safeW = Math.max(480, poleSpMm * pxPerMm + 320);
  const safeH = 310;

  // Road & neighboring structure clearances
  const roadY = cy + 205;
  const bldgX = 56, bldgY = cy - 165, bldgW = 105, bldgH = 260;

  // Grounding preview nodes
  const gr = st.grounding || { type: 'LR-6', rod_count: 6, r_total_ohm: 3.96, rod_spacing_m: 5 };
  const rodPts = isDual
    ? [[cx - 190, cy + 95], [cx - 95, cy + 95], [cx, cy + 95], [cx + 95, cy + 95], [cx + 190, cy + 95], [cx + 190, cy - 95]].slice(0, Math.min(8, gr.rod_count || 6))
    : [[cx - 150, cy + 95], [cx - 50, cy + 95], [cx + 50, cy + 95], [cx + 150, cy + 95], [cx + 150, cy - 95], [cx - 150, cy - 95]].slice(0, Math.min(8, gr.rod_count || 6));

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${svgSheetFrame(p, `MẶT BẰNG TỔNG THỂ BỐ TRÍ TRẠM BIẾN ÁP ${elec.mba_kva}kVA (${elec.voltage_label || '22/0.4kV'})`, 'PL-02', W, H)}

    <!-- North Arrow (top-left of plan) -->
    <g transform="translate(88, 112)" font-family="'Segoe UI', Arial, sans-serif">
      <circle cx="0" cy="0" r="24" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.2"/>
      <polygon points="0,-21 7,4 0,-2 -7,4" fill="${p.ink}"/>
      <polygon points="0,21 7,-2 0,4 -7,-2" fill="none" stroke="${p.ink}" stroke-width="1"/>
      <text x="0" y="-29" fill="${p.ink}" font-size="11.5" font-weight="800" text-anchor="middle">B</text>
      <text x="0" y="38" fill="${p.inkMuted}" font-size="8.0" font-weight="700" text-anchor="middle">HƯỚNG BẮC</text>
    </g>

    <!-- Neighboring structure (Công trình lân cận) -->
    <rect x="${bldgX}" y="${bldgY}" width="${bldgW}" height="${bldgH}" fill="url(#leanHatch)" stroke="${p.ink}" stroke-width="${LW.visible}"/>
    <text x="${bldgX + bldgW / 2}" y="${bldgY + bldgH / 2 - 6}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">CÔNG TRÌNH</text>
    <text x="${bldgX + bldgW / 2}" y="${bldgY + bldgH / 2 + 8}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">LÂN CẬN</text>
    <text x="${bldgX + bldgW / 2}" y="${bldgY + bldgH / 2 + 24}" fill="${p.inkMuted}" font-size="8.0" text-anchor="middle">(Xưởng / Nhà ở)</text>

    <!-- Road / Access corridor -->
    <rect x="48" y="${roadY}" width="770" height="58" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="${LW.visible}"/>
    <line x1="56" y1="${roadY + 29}" x2="810" y2="${roadY + 29}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="18,8"/>
    <text x="435" y="${roadY + 46}" fill="${p.inkMid}" font-size="9.4" font-weight="700" text-anchor="middle">ĐƯỜNG GIAO THÔNG / LỐI VẬN CHUYỂN MBA (XE CẨU 10T)</text>

    <!-- Safety Clearance Corridor / Optional B40 Fence -->
    <rect x="${cx - safeW / 2}" y="${cy - safeH / 2}" width="${safeW}" height="${safeH}" fill="none" stroke="${p.hvRed}" stroke-width="${hasFence ? 1.5 : 1.0}" stroke-dasharray="${hasFence ? 'none' : '8,4'}"/>
    <text x="${cx}" y="${cy - safeH / 2 - 6}" fill="${p.hvRed}" font-size="8.8" font-weight="700" text-anchor="middle">${hasFence ? 'HÀNG RÀO BẢO VỆ B40 + BIỂN CẢNH BÁO NGUY HIỂM' : 'RANH GIỚI HÀNH LANG AN TOÀN TRẠM BIẾN ÁP (QCVN 26:2025/BCT)'}</text>

    <!-- HV Line Direction (Left -> TBA -> Right) -->
    <line x1="168" y1="${cy}" x2="778" y2="${cy}" stroke="${p.hvRed}" stroke-width="${LW.outline}"/>
    <line x1="168" y1="${cy - 22}" x2="778" y2="${cy - 22}" stroke="${p.hvRed}" stroke-width="${LW.visible}" opacity="0.75"/>
    <line x1="168" y1="${cy + 22}" x2="778" y2="${cy + 22}" stroke="${p.hvRed}" stroke-width="${LW.visible}" opacity="0.75"/>
    <text x="208" y="${cy - 30}" fill="${p.hvRed}" font-size="8.8" font-weight="800">← ĐZ ${elec.voltage_hv_kv}kV HIỆN HỮU (${esc(inp.feeder_name || 'XT 477')})</text>
    <rect x="642" y="${cy - 41}" width="114" height="13" rx="2" fill="${p.bg}" opacity="0.95"/>
    <text x="699" y="${cy - 31}" fill="${p.hvRed}" font-size="8.6" font-weight="800" text-anchor="middle">ĐZ ${elec.voltage_hv_kv}kV TIẾP TỤC →</text>

    <!-- Grounding ring preview -->
    <polyline points="${rodPts.map((pt) => pt.join(',')).join(' ')}" fill="none" stroke="${p.gndGreen}" stroke-width="1.3" stroke-dasharray="6,3"/>
    ${rodPts.map(([rx, ry]) => `<circle cx="${rx}" cy="${ry}" r="4" fill="${p.bg}" stroke="${p.gndGreen}" stroke-width="1.4"/><circle cx="${rx}" cy="${ry}" r="1.2" fill="${p.gndGreen}"/>`).join('')}
    <text x="${cx + 190}" y="${cy + 114}" fill="${p.gndGreen}" font-size="8.2" font-weight="700" text-anchor="middle">Mạch TĐ ${esc(gr.type)} (${gr.rod_count} cọc)</text>

    <!-- Foundation hidden dashed outlines -->
    ${isKiosk ? `
      <rect x="${cx - fndW / 2}" y="${cy - fndH / 2}" width="${fndW}" height="${fndH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="${cx - fndW / 2}" y="${cy - fndH / 2}" width="${fndW}" height="${fndH}" fill="url(#concHatch)"/>
      <text x="${cx}" y="${cy - 8}" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">TRẠM KIOSK ${elec.mba_kva}kVA</text>
      <text x="${cx}" y="${cy + 10}" fill="${p.inkMid}" font-size="8.6" text-anchor="middle">3 Ngăn (Trung thế - MBA - Hạ thế)</text>
    ` : `
      ${isDual ? `
        <rect x="${p1x - fndW / 2}" y="${cy - fndH / 2}" width="${fndW}" height="${fndH}" fill="none" stroke="${p.inkMuted}" stroke-width="${LW.hidden}" stroke-dasharray="6,3"/>
        <rect x="${p2x - fndW / 2}" y="${cy - fndH / 2}" width="${fndW}" height="${fndH}" fill="none" stroke="${p.inkMuted}" stroke-width="${LW.hidden}" stroke-dasharray="6,3"/>
      ` : `
        <rect x="${cx - fndW / 2}" y="${cy - fndH / 2}" width="${fndW}" height="${fndH}" fill="none" stroke="${p.inkMuted}" stroke-width="${LW.hidden}" stroke-dasharray="6,3"/>
      `}
      <!-- Pole Centerlines -->
      <line x1="${p1x - 24}" y1="${cy}" x2="${p2x + 24}" y2="${cy}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="14,3,2,3"/>
      <line x1="${p1x}" y1="${cy - 108}" x2="${p1x}" y2="${cy + 112}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="14,3,2,3"/>
      ${isDual ? `<line x1="${p2x}" y1="${cy - 108}" x2="${p2x}" y2="${cy + 112}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="14,3,2,3"/>` : ''}

      <!-- BTLT Poles footprint -->
      <circle cx="${p1x}" cy="${cy}" r="${poleR}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="${p1x}" y="${cy + 3.5}" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">C1</text>
      ${isDual ? `
        <circle cx="${p2x}" cy="${cy}" r="${poleR}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
        <text x="${p2x}" y="${cy + 3.5}" fill="${p.ink}" font-size="7.8" font-weight="800" text-anchor="middle">C2</text>
      ` : ''}

      <!-- MBA footprint -->
      <rect x="${(isDual ? (p1x + p2x) / 2 : cx + 38) - mW / 2}" y="${cy + poleR + 12}" width="${mW}" height="${mD}" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="${isDual ? (p1x + p2x) / 2 : cx + 38}" y="${cy + poleR + 12 + mD / 2 + 3.5}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">MBA ${elec.mba_kva}kVA</text>

      <!-- LV Cabinet footprint (on rear side / front-right) -->
      <rect x="${cx - cW / 2}" y="${cy - poleR - cD - 10}" width="${cW}" height="${cD}" fill="${p.cabFill}" stroke="${p.lvBlue}" stroke-width="${LW.outline}"/>
      <text x="${cx}" y="${cy - poleR - cD / 2 - 7}" fill="${p.lvBlue}" font-size="8.2" font-weight="800" text-anchor="middle">TỦ HT</text>
    `}

    <!-- Outgoing LV Feeder Arrows -->
    <polyline points="${cx + 12},${cy + poleR + 12 + mD} ${cx + 12},${roadY - 2}" fill="none" stroke="${p.lvBlue}" stroke-width="1.8" marker-end="url(#arrowEnd)"/>
    <polyline points="${cx - 14},${cy + poleR + 12 + mD} ${cx - 14},${roadY - 2}" fill="none" stroke="${p.lvBlue}" stroke-width="1.8" marker-end="url(#arrowEnd)"/>
    <text x="${cx + 22}" y="${roadY - 12}" fill="${p.lvBlue}" font-size="8.5" font-weight="800">↓ ${inp.outgoing_feeders || 4} lộ XT 0,4kV (cáp ngầm / ABC)</text>

    <!-- Continuous Dimension Chains -->
    ${isDual ? svgDimH(p1x, p2x, cy - 118, `Tim cột ${poleSpMm} mm`, p, -6, p.dimCyan, 8.8) : ''}
    ${svgDimH(bldgX + bldgW, cx - safeW / 2, cy - 82, '', p, -5, p.warnAmber, 8.6)}
    <rect x="${(bldgX + bldgW + cx - safeW / 2) / 2 - 28}" y="${cy - 98}" width="56" height="12" rx="2" fill="${p.bg}" opacity="0.95"/>
    <text x="${(bldgX + bldgW + cx - safeW / 2) / 2}" y="${cy - 88.5}" fill="${p.warnAmber}" font-size="8.0" font-weight="800" text-anchor="middle">≥ 3.000 mm</text>
    ${svgDimV(cx - safeW / 2 - 22, cy, roadY, '≥ 5.000 mm', p, -8, p.warnAmber, 8.5)}
    ${svgDimH(cx - safeW / 2, cx + safeW / 2, cy + safeH / 2 + 18, '', p, 12, p.dimCyan, 8.5)}
    <rect x="${cx - 140}" y="${cy + safeH / 2 + 21}" width="112" height="13" rx="2" fill="${p.bg}" opacity="0.96"/>
    <text x="${cx - 84}" y="${cy + safeH / 2 + 30.5}" fill="${p.dimCyan}" font-size="8.2" font-weight="800" text-anchor="middle">Ranh giới AT ${Math.round(safeW / pxPerMm)} mm</text>

    <!-- Right-side Legend, Key Parameters & Construction Notes -->
    ${svgWrappedTable(856, 76, 'THÔNG SỐ MẶT BẰNG & KHOẢNG CÁCH AN TOÀN', [
      { label: 'Hạng mục', w: 215, align: 'left', bold: true },
      { label: 'Giá trị thiết kế', w: 215, align: 'left' },
    ], [
      ['Kiểu trạm / Cột', `${st.pole_spec?.code || 'BTLT-12'} (${isDual ? '2 cột' : isKiosk ? 'Bệt/Kiosk' : '1 cột đơn'})`],
      ['Khoảng cách tim cột', isDual ? `${poleSpMm} mm` : '— (1 cột / bệt)'],
      ['Kích thước móng', `${fnd.code}: ${fnd.length_mm}×${fnd.width_mm} mm`],
      ['Kích thước tủ hạ thế', `${elec.cabinet_size_mm} mm (IP55)`],
      ['Mạch tiếp địa / R_tđ', `${gr.type} (${gr.rod_count} cọc) · ${gr.r_total_ohm} Ω`],
      ['Khoảng cách tới công trình', '≥ 3,0 m (chống cháy lan / ATĐ)'],
      ['Khoảng cách tới mép đường', '≥ 5,0 m (tiếp cận xe cẩu 10T)'],
      ['Đường dây đấu nối / Số cột', `${inp.feeder_name || 'XT 477'} · Cột ${inp.pole_number || '24/1'}`],
      ['Hướng tuyến xuất tuyến 0,4kV', `${inp.outgoing_feeders || 4} lộ (cáp ${elec.lv_cable_spec || 'CXV'})`],
    ], p, { fontSize: 8.5, minRowH: 21 }).svg}

    ${svgNotesBox(856, 366, 430, 'GHI CHÚ THI CÔNG MẶT BẰNG TỔNG THỂ:', [
      '1. Định vị tim cột bằng máy kinh vĩ/toàn đạc theo tọa độ thực địa; sai số vị trí tim cột ≤ ±10 mm.',
      '2. Đảm bảo khoảng cách an toàn điện pha–đất, khoảng cách tới công trình lân cận theo QCVN 26:2025/BCT & NĐ 62/2025/NĐ-CP.',
      '3. Bố trí lối vào bảo trì cửa tủ hạ thế quay về phía đường giao thông/hành lang thao tác an toàn.',
      '4. Ranh giới đào rãnh tiếp địa tránh cắt ngang đường cáp hạ thế và công trình ngầm hiện hữu.',
      '5. Sau thi công phải lắp đủ biển tên trạm, biển cấm trèo, biển báo điện áp cao và vạch mốc an toàn.',
    ], p, 62, 8.3).svg}

    ${cadTitleBlock(inp, `MẶT BẰNG TỔNG THỂ TBA ${elec.mba_kva}kVA (BỔ SUNG CT)`, 'PL-02', '1:50', p, W, H)}
  </svg>`;
}

// =========================================================================
// BV-08: CHI TIẾT CHẾ TẠO VỎ TỦ ĐIỆN HẠ THẾ (modeled on TBA-139 / 139D!)
// =========================================================================
export function renderCabinetShellSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs || {};
  const elec = result.electrical || {};
  const W = SHEET_W, H = SHEET_H;
  const [cw, ch, cd] = String(elec.cabinet_size_mm || '1050×1150×400').split('×').map((v) => parseInt(v, 10) || 1050);
  const metW = elec.cabinet_layout?.metering_bay_w_mm || Math.round(cw * 0.36);
  const distW = cw - metW - 55;
  const sc = Math.min(0.245, 290 / ch, 480 / (cw + cd + 180));
  const wP = cw * sc, hP = ch * sc, dP = cd * sc, mP = metW * sc;

  const xF = 66, yF = 112;
  const xS = xF + wP + 74;
  const xB = xF;
  const yB = yF + hP + 66;

  // Dynamic steel shell mass scaled to enclosure dimensions vs EVNCPC 400kVA ref (1200x1400x400 ≈ 144.2 kg)
  const areaScale = (cw * ch + 2 * cd * ch + 2 * cw * cd) / (1200 * 1400 + 2 * 400 * 1400 + 2 * 1200 * 400);
  const shellPieces = [
    ['1', 'Hông tủ (sau + 2 bên)', 'Tôn 2mm', `${cw + 2 * cd}×${ch}`, 'Tấm', '01', fmtVn(45.72 * areaScale, 2)],
    ['2', 'Nóc tủ vát dốc (kèm gờ mưa)', 'Tôn 2mm', `${cw + 100}×${cd + 110}`, 'Bộ', '01', fmtVn(14.76 * areaScale, 2)],
    ['3', 'Đáy tủ (khoét lỗ luồn cáp)', 'Tôn 2mm', `${cw + 40}×${cd + 40}`, 'Cái', '01', fmtVn(8.57 * areaScale, 2)],
    ['4', 'Vách ngăn khoang đo đếm', 'Tôn 2mm', `${cd + 30}×${ch - 45}`, 'Cái', '01', fmtVn(9.15 * areaScale, 2)],
    ['5', 'Cửa ngoài trái (ngăn công tơ)', 'Tôn 2mm', `${metW - 10}×${ch - 130}`, 'Cái', '01', fmtVn(7.78 * areaScale, 2)],
    ['6', 'Cửa ngoài phải (ngăn phân phối)', 'Tôn 2mm', `${cw - metW - 10}×${ch - 130}`, 'Cái', '01', fmtVn(15.75 * areaScale, 2)],
    ['7', 'Cửa trong trái & phải (che kín)', 'Tôn 2mm', `${metW - 40} / ${distW - 20}`, 'Bộ', '02', fmtVn(21.45 * areaScale, 2)],
    ['8', 'Gân tăng cứng cửa & nóc', 'Tôn 2mm', `-2×80×${Math.round(ch * 0.55)}`, 'Thanh', '02', fmtVn(1.83 * areaScale, 2)],
    ['9', 'Bách treo tủ lên xà XTĐ', 'Thép -4×200', '240', 'Cái', '04', '6,03'],
    ['10', 'Thanh lắp áptômát (L25×3)', 'L25×3', `${Math.max(400, distW)}`, 'Thanh', '04', '3,52'],
    ['11', 'Bản lề + chốt + khóa tay nắm + lỗ chì', 'Inox/Mạ kẽm', 'IP55', 'Bộ', '12/02', '—'],
    ['12', 'Tấm gỗ ép / phíp bắt công tơ & TI', 'Gỗ/Phíp 15mm', `${metW - 20}×500`, 'Tấm', '02', '—'],
    ['13', 'Roăng cao su EPDM + bột sơn tĩnh điện', 'Ngoài trời', 'Ghi xám', 'Bộ', '01', '—'],
  ];

  const totShellKg = (134.56 * areaScale + 9.55).toFixed(2).replace('.', ',');
  shellPieces.push({ _summary: true, cells: ['', 'Tổng khối lượng vỏ tủ (ước tính)', 'Tôn 2mm', 'SS400', 'kg', '', totShellKg] });

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${svgSheetFrame(p, `CHI TIẾT CHẾ TẠO VỎ TỦ ĐIỆN HẠ THẾ ${elec.mba_kva}kVA (${cw}×${ch}×${cd} mm)`, 'BV-08', W, H)}

    <!-- 1. FRONT ELEVATION: Outer doors, rain hood, hinges, handle locks, seal holes, louver -->
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${xF + wP / 2}" y="${yF - 30}" fill="${p.ink}" font-size="9.6" font-weight="800" text-anchor="middle">1. MẶT TRƯỚC (CỬA TRÁI / PHẢI + NÓC TỦ)</text>
      <!-- Rain hood roof -->
      <polygon points="${xF - 12},${yF - 4} ${xF + wP + 12},${yF - 4} ${xF + wP + 8},${yF - 20} ${xF - 8},${yF - 20}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="${xF + wP / 2}" y="${yF - 9}" fill="${p.inkMuted}" font-size="7.6" font-weight="700" text-anchor="middle">Nóc tủ tôn 2mm vát dốc</text>
      <!-- Main body -->
      <rect x="${xF}" y="${yF}" width="${wP}" height="${hP}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <!-- Left door (metering) -->
      <rect x="${xF + 4}" y="${yF + 6}" width="${mP - 4}" height="${hP - 12}" fill="none" stroke="${p.ink}" stroke-width="${LW.visible}"/>
      <!-- Glass inspection window + seal holes -->
      <rect x="${xF + mP * 0.25}" y="${yF + 38}" width="${mP * 0.5}" height="28" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.2"/>
      <text x="${xF + mP * 0.5}" y="${yF + 56}" fill="${p.lvBlue}" font-size="7.6" font-weight="700" text-anchor="middle">Kính CT</text>
      <circle cx="${xF + mP - 10}" cy="${yF + hP * 0.5}" r="4" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="1.2"/>
      <text x="${xF + mP / 2}" y="${yF + hP - 24}" fill="${p.inkMid}" font-size="7.6" text-anchor="middle">Cửa trái</text>
      <text x="${xF + mP / 2}" y="${yF + hP - 14}" fill="${p.warnAmber}" font-size="7.3" text-anchor="middle">Lỗ niêm chì</text>
      <!-- Right door (distribution) + stiffener ribs dashed -->
      <rect x="${xF + mP + 4}" y="${yF + 6}" width="${wP - mP - 8}" height="${hP - 12}" fill="none" stroke="${p.ink}" stroke-width="${LW.visible}"/>
      <line x1="${xF + mP + 16}" y1="${yF + 26}" x2="${xF + wP - 16}" y2="${yF + 26}" stroke="${p.inkMuted}" stroke-width="${LW.hidden}" stroke-dasharray="6,3"/>
      <line x1="${xF + mP + 16}" y1="${yF + hP - 26}" x2="${xF + wP - 16}" y2="${yF + hP - 26}" stroke="${p.inkMuted}" stroke-width="${LW.hidden}" stroke-dasharray="6,3"/>
      <!-- Handle lock -->
      <rect x="${xF + mP + 10}" y="${yF + hP * 0.44}" width="6" height="28" rx="2" fill="${p.ink}"/>
      <!-- Hinges -->
      ${[0.18, 0.5, 0.82].map((f) => `
        <rect x="${xF - 2}" y="${yF + hP * f - 6}" width="5" height="12" fill="${p.ink}"/>
        <rect x="${xF + wP - 3}" y="${yF + hP * f - 6}" width="5" height="12" fill="${p.ink}"/>
      `).join('')}
      <!-- Warning plate -->
      <polygon points="${xF + wP * 0.72},${yF + 70} ${xF + wP * 0.72 - 12},${yF + 90} ${xF + wP * 0.72 + 12},${yF + 90}" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.2"/>
      <text x="${xF + wP * 0.72}" y="${yF + 87}" fill="${p.hvRed}" font-size="9.5" font-weight="800" text-anchor="middle">!</text>
      <text x="${xF + mP + (wP - mP) / 2}" y="${yF + hP - 18}" fill="${p.inkMid}" font-size="7.6" text-anchor="middle">Gân tăng cứng &amp; khóa tay nắm</text>

      ${svgDimH(xF, xF + wP, yF + hP + 20, `${cw}`, p, 11, p.dimCyan, 8.8)}
      ${svgDimH(xF, xF + mP, yF + hP + 36, `${metW}`, p, 11, p.dimCyan, 8.2)}
      ${svgDimH(xF + mP, xF + wP, yF + hP + 36, `${cw - metW}`, p, 11, p.dimCyan, 8.2)}
      ${svgDimV(xF - 22, yF, yF + hP, `${ch}`, p, -8, p.dimCyan, 8.8)}
    </g>

    <!-- 2. SIDE SECTION: Sloped roof, louvers, inner dead-front, wooden meter board, mounting brackets -->
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${xS + dP / 2}" y="${yF - 30}" fill="${p.ink}" font-size="9.6" font-weight="800" text-anchor="middle">2. MẶT CẮT CẠNH</text>
      <!-- Sloped hood -->
      <polygon points="${xS - 10},${yF - 4} ${xS + dP + 12},${yF - 14} ${xS + dP + 12},${yF - 4}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="${xS}" y="${yF}" width="${dP}" height="${hP}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <!-- Mounting brackets (4× bách treo) at rear -->
      <rect x="${xS - 14}" y="${yF + 28}" width="14" height="32" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${xS - 14}" y="${yF + hP - 60}" width="14" height="32" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="${xS - 18}" y="${yF + 48}" fill="${p.inkMid}" font-size="7.6" text-anchor="end">Bách treo</text>
      <!-- Wooden board inside (tấm gỗ bắt CT/TI) -->
      <rect x="${xS + 10}" y="${yF + 24}" width="8" height="${hP * 0.52}" fill="url(#woodHatch)" stroke="${p.ink}" stroke-width="1.0"/>
      <text x="${xS + 22}" y="${yF + 56}" fill="${p.inkMid}" font-size="7.5">Tấm gỗ 15mm</text>
      <!-- L-bar breaker rail -->
      <path d="M${xS + 10},${yF + hP * 0.72} L${xS + 26},${yF + hP * 0.72} L${xS + 26},${yF + hP * 0.76}" fill="none" stroke="${p.ink}" stroke-width="2.0"/>
      <text x="${xS + 30}" y="${yF + hP * 0.74}" fill="${p.inkMid}" font-size="7.5">Thanh L25×3</text>
      <!-- Inner dead-front door -->
      <line x1="${xS + dP - 12}" y1="${yF + 10}" x2="${xS + dP - 12}" y2="${yF + hP - 10}" stroke="${p.ink}" stroke-width="${LW.visible}" stroke-dasharray="6,2"/>
      <text x="${xS + dP - 16}" y="${yF + 28}" fill="${p.inkMuted}" font-size="7.4" text-anchor="end">Cửa trong</text>
      <!-- Louver vents -->
      ${[0, 1, 2].map((i) => `<line x1="${xS + 14}" y1="${yF + hP - 28 + i * 6}" x2="${xS + 36}" y2="${yF + hP - 24 + i * 6}" stroke="${p.ink}" stroke-width="1.1"/>`).join('')}
      ${svgDimH(xS, xS + dP, yF + hP + 20, `${cd}`, p, 11, p.dimCyan, 8.8)}
      ${svgDimV(xS + dP + 18, yF, yF + hP, `${ch}`, p, 13, p.dimCyan, 8.2)}
    </g>

    <!-- 3. BOTTOM CABLE ENTRY PLATE (Tọa độ lỗ luồn cáp!) -->
    <g transform="translate(0, 14)" font-family="'Segoe UI', Arial, sans-serif">
      <text x="${xB + wP / 2}" y="${yB - 8}" fill="${p.ink}" font-size="9.2" font-weight="800" text-anchor="middle">3. ĐÁY TỦ &amp; TỌA ĐỘ LỖ LUỒN CÁP (Ø35 / Ø60)</text>
      <rect x="${xB}" y="${yB}" width="${wP}" height="${dP}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${xB + mP}" y1="${yB}" x2="${xB + mP}" y2="${yB + dP}" stroke="${p.ink}" stroke-width="1.1"/>
      <!-- Incoming gland holes (left) -->
      ${[0.28, 0.52, 0.76].map((f) => `<circle cx="${xB + mP * f}" cy="${yB + dP * 0.52}" r="7.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>`).join('')}
      <text x="${xB + mP / 2}" y="${yB + dP * 0.25}" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">3×Ø35 (tổng/N)</text>
      <!-- Outgoing feeder holes (right) -->
      ${[0.2, 0.4, 0.6, 0.8].map((f) => `<circle cx="${xB + mP + (wP - mP) * f}" cy="${yB + dP * 0.52}" r="9.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>`).join('')}
      <text x="${xB + mP + (wP - mP) / 2}" y="${yB + dP * 0.25}" fill="${p.ink}" font-size="7.6" font-weight="700" text-anchor="middle">${inp.outgoing_feeders || 4}×Ø60 (xuất tuyến)</text>
      ${svgDimH(xB, xB + wP, yB + dP + 16, `${cw}`, p, 11, p.dimCyan, 8.6)}
      ${svgDimV(xB - 18, yB, yB + dP, `${cd}`, p, -8, p.dimCyan, 8.2)}
    </g>

    <!-- 4. BOM Table (right side, ZERO truncation!) -->
    ${(() => {
      const tbl = svgWrappedTable(610, 74, 'BẢNG KÊ NGUYÊN VẬT LIỆU VỎ TỦ ĐIỆN HẠ THẾ (TÔN 2MM)', [
        { label: 'TT', w: 28, align: 'center' },
        { label: 'Tên chi tiết', w: 244, align: 'left' },
        { label: 'Quy cách', w: 108, align: 'center' },
        { label: 'Kích thước', w: 102, align: 'center' },
        { label: 'ĐVT', w: 48, align: 'center' },
        { label: 'SL', w: 50, align: 'center' },
        { label: 'KL (kg)', w: 72, align: 'right', bold: true },
      ], shellPieces, p, { fontSize: 8.3, headFs: 8.1, minRowH: 19, headH: 25 });
      return tbl.svg;
    })()}

    ${svgNotesBox(44, 650, 686, 'GHI CHÚ CHẾ TẠO VỎ TỦ ĐIỆN HẠ THẾ:', STD_NOTES_CABINET, p, 98, 8.2).svg}

    ${cadTitleBlock(inp, `CHI TIẾT CHẾ TẠO VỎ TỦ HẠ THẾ ${elec.mba_kva}kVA`, 'BV-08', '1:10', p, W, H)}
  </svg>`;
}

// =========================================================================
// REUSABLE TEMPLATE FOR INDIVIDUAL CROSSARM FABRICATION SHEETS (BV-09..14)
// =========================================================================
function renderCrossarmSheet(result, paperTheme, cfg) {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs || {};
  const st = result.structural || {};
  const W = SHEET_W, H = SHEET_H;
  const diaMm = poleDiaAt(st, cfg.elevM);
  const totalMassKg = cfg.massKg;

  const tbl = buildEvnSteelBomTable(
    678,
    78,
    `BẢNG KÊ VẬT LIỆU — ${cfg.code} (Ø cột ≈ ${diaMm} mm)`,
    cfg.pieces,
    totalMassKg,
    p,
    1.07
  );

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${svgSheetFrame(p, cfg.title, cfg.sheetNo, W, H)}

    <!-- Assembly View (Top-left) -->
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="342" y="78" fill="${p.ink}" font-size="10.2" font-weight="800" text-anchor="middle">1. HÌNH LẮP GHÉP ${esc(cfg.code)} (Ø cột tại cao trình +${Number(cfg.elevM).toFixed(2)}m ≈ ${diaMm} mm)</text>
      ${cfg.assemblySvg(p, diaMm)}
      ${svgWeldSymbol(cfg.weldX ?? 380, cfg.weldY ?? 200, 'h=6 E42', p, 1)}
      ${svgSteelSection(578, 120, cfg.secType || 'L', cfg.secLabel || 'L70×70×7', p)}
    </g>

    <!-- Piece Fabrication Details (Bottom-left) -->
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="342" y="346" fill="${p.ink}" font-size="10.0" font-weight="800" text-anchor="middle">2. KHAI TRIỂN CHI TIẾT THANH THÉP (DUNG SAI LỖ ±1 mm)</text>
      ${cfg.detailsSvg(p, diaMm)}
    </g>

    <!-- EVNCPC Steel Material BOM Table (Top-right) -->
    ${tbl.svg}

    <!-- Standard TCVN 5408:2007 Notes Box (Bottom-left, clear of Title Block!) -->
    ${svgNotesBox(42, 628, 690, 'GHI CHÚ CHẾ TẠO & NGHIỆM THU XÀ THÉP:', STD_NOTES_STEEL, p, 98, 8.2).svg}

    ${cadTitleBlock(inp, cfg.titleShort, cfg.sheetNo, cfg.scale || '1:20', p, W, H)}
  </svg>`;
}

// BV-09: XÀ ĐỠ MBA + THANH CHỐNG MBA (XĐ-MBA + TC-MBA)
export function renderArmMbaSVG(result, paperTheme = 'paper') {
  const st = result.structural || {};
  const g = result.geometry || {};
  const mbaMass = getCrossarmMassKg(st, ['XĐ-MBA', 'XDMBA'], 132.41);
  const tcMass = getCrossarmMassKg(st, ['TC-MBA'], 130.18);
  const spMm = Math.round((g.pole_spacing_m || 2.2) * 1000);
  const mainItem = getCrossarmItem(st, ['XĐ-MBA', 'XDMBA']);

  return renderCrossarmSheet(result, paperTheme, {
    sheetNo: 'BV-09',
    scale: '1:20',
    code: mainItem?.code || 'XĐ-MBA + TC-MBA',
    title: 'CHI TIẾT CHẾ TẠO XÀ ĐỠ MBA & THANH CHỐNG MBA (XĐ-MBA + TC-MBA)',
    titleShort: 'XÀ ĐỠ MBA & THANH CHỐNG MBA',
    elevM: g.elev_mba_m || 4.0,
    massKg: +(mbaMass + tcMass).toFixed(2),
    secType: 'U',
    secLabel: 'U140×62',
    weldX: 332,
    weldY: 162,
    assemblySvg: (p, diaMm) => `
      <rect x="78" y="156" width="460" height="22" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="78" y="184" width="460" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.visible}"/>
      <!-- Poles cross-section -->
      <circle cx="136" cy="176" r="18" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <circle cx="478" cy="176" r="18" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="136" y="180" font-size="8" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMm}</text>
      <text x="478" y="180" font-size="8" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMm}</text>
      <!-- MBA Skid pads -->
      <rect x="210" y="142" width="38" height="14" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="372" y="142" width="38" height="14" fill="url(#steelCutHatch)" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="308" y="136" font-size="8.4" font-weight="700" fill="${p.inkMid}" text-anchor="middle">Chân đế MBA (1)</text>
      <!-- TC-MBA Strut truss legs -->
      <line x1="168" y1="194" x2="128" y2="276" stroke="${p.ink}" stroke-width="3.0"/>
      <line x1="448" y1="194" x2="488" y2="276" stroke="${p.ink}" stroke-width="3.0"/>
      <line x1="158" y1="218" x2="458" y2="218" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="142" y1="252" x2="474" y2="252" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="168" y1="194" x2="220" y2="252" stroke="${p.inkMid}" stroke-width="1.0"/>
      <line x1="448" y1="194" x2="396" y2="252" stroke="${p.inkMid}" stroke-width="1.0"/>
      <text x="308" y="242" font-size="8.4" font-weight="700" fill="${p.ink}" text-anchor="middle">Thanh chống TC-MBA (2×U100 + giằng L50×5)</text>
      ${svgDimH(78, 538, 114, 'L = 3.000 (hoặc 2.600) mm', p, -5, p.dimCyan, 8.8)}
      ${svgDimH(136, 478, 294, `Tim cột ${spMm} mm`, p, 12, p.dimCyan, 8.6)}
    `,
    detailsSvg: (p) => `
      ${svgFlatBarDetail(56, 366, 510, 22, [
        { frac: 0.04, segLabel: '50' },
        { frac: 0.14, segLabel: '300' },
        { frac: 0.34, segLabel: '615', slot: true },
        { frac: 0.66, segLabel: '1.070', slot: true },
        { frac: 0.86, segLabel: '615' },
        { frac: 0.96, segLabel: '300', endLabel: '50' },
      ], 'Chi tiết 1: Thanh xà chính đỡ MBA (10 lỗ Ø20 / oval Ø20×35)', '2×U140×62×4,9', p)}
      ${svgFlatBarDetail(56, 458, 300, 18, [
        { frac: 0.12, segLabel: '60' },
        { frac: 0.80, segLabel: '480', slot: true },
        { frac: 0.90, segLabel: '40', endLabel: '60' },
      ], 'Chi tiết 2: Thanh cùm đỡ MBA (lỗ oval bắt đế máy)', 'L70×70×7, L=600', p)}
      ${svgFlatBarDetail(390, 458, 210, 18, [
        { frac: 0.14, segLabel: '50' },
        { frac: 0.38, segLabel: '80' },
        { frac: 0.62, segLabel: '80' },
        { frac: 0.86, segLabel: '50', endLabel: '50' },
      ], 'Chi tiết 3: Thanh cùm xà', 'L70×70×7, L=460', p)}
    `,
    pieces: [
      { name: 'Thanh xà chính đỡ MBA', spec: 'U140×62×4,9', dimMm: '3000', unit: 'Thanh', qty: 2, unitKg: 46.51 },
      { name: 'Thanh cùm đỡ xà MBA', spec: 'L70×70×7', dimMm: '460', unit: 'Thanh', qty: 4, unitKg: 3.40 },
      { name: 'Thanh cùm giữ chân đế MBA', spec: 'L70×70×7', dimMm: '600', unit: 'Thanh', qty: 2, unitKg: 4.44 },
      { name: 'Thanh chống chính TC-MBA', spec: 'U100×50×4,8', dimMm: '4400', unit: 'Thanh', qty: 2, unitKg: 48.20 },
      { name: 'Thanh giằng ngang / chéo TC-MBA', spec: 'L50×50×5', dimMm: '750', unit: 'Thanh', qty: 10, unitKg: 2.85 },
      { name: 'Bu lông, ê cu, vòng đệm (5.6)', spec: 'M18×350', dimMm: '350', unit: 'Bộ', qty: 12, unitKg: 0.89 },
    ],
  });
}

// BV-10: XÀ CẦU CHÌ TỰ RƠI (XCC / FCO)
export function renderArmFcoSVG(result, paperTheme = 'paper') {
  const st = result.structural || {};
  const g = result.geometry || {};
  const item = getCrossarmItem(st, ['XCC']);
  const massKg = item ? Number(item.mass_kg || 29.82) : 29.82;

  return renderCrossarmSheet(result, paperTheme, {
    sheetNo: 'BV-10',
    scale: '1:20',
    code: item?.code || 'XCC-LT(2.0)',
    title: 'CHI TIẾT CHẾ TẠO XÀ CẦU CHÌ TỰ RƠI (XCC / FCO 24kV)',
    titleShort: 'XÀ CẦU CHÌ TỰ RƠI (XCC / FCO)',
    elevM: g.elev_fco_m || 8.0,
    massKg,
    secType: 'L',
    secLabel: 'L80×80×8',
    weldX: 318,
    weldY: 162,
    assemblySvg: (p, diaMm) => `
      <rect x="92" y="156" width="430" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <circle cx="307" cy="176" r="16" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="307" y="180" font-size="7.6" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMm}</text>
      <!-- 3 FCO mounting brackets -->
      ${[146, 307, 468].map((fx) => `
        <rect x="${fx - 12}" y="138" width="24" height="18" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <circle cx="${fx}" cy="147" r="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
      `).join('')}
      <!-- Brace struts -->
      <line x1="176" y1="174" x2="294" y2="250" stroke="${p.ink}" stroke-width="2.2"/>
      <line x1="438" y1="174" x2="320" y2="250" stroke="${p.ink}" stroke-width="2.2"/>
      <text x="307" y="274" font-size="8.4" font-weight="700" fill="${p.inkMid}" text-anchor="middle">Thanh chống chéo L50×5 + Cổ dê ôm cột Ø${diaMm}</text>
      ${svgDimH(92, 522, 114, 'L = 1.430 mm (hoặc 1.850 mm cột đôi)', p, -5, p.dimCyan, 8.8)}
      ${svgDimH(146, 307, 130, '500', p, -4, p.dimCyan, 8.2)}
      ${svgDimH(307, 468, 130, '500', p, -4, p.dimCyan, 8.2)}
    `,
    detailsSvg: (p) => `
      ${svgFlatBarDetail(56, 376, 510, 20, [
        { frac: 0.05, segLabel: '40' },
        { frac: 0.14, segLabel: '165' },
        { frac: 0.42, segLabel: '500' },
        { frac: 0.50, segLabel: '100' },
        { frac: 0.58, segLabel: '100' },
        { frac: 0.86, segLabel: '500' },
        { frac: 0.95, segLabel: '165', endLabel: '40' },
      ], 'Chi tiết 1: Thanh xà chính lắp 03 bộ FCO (7 lỗ Ø18)', 'L80×80×8, L=1.430', p)}
      ${svgFlatBarDetail(56, 472, 260, 16, [
        { frac: 0.12, segLabel: '40' },
        { frac: 0.88, segLabel: '426', endLabel: '40' },
      ], 'Chi tiết 2: Thanh giằng chéo (2 lỗ Ø18)', 'L50×50×5, L=506', p)}
      ${svgFlatBarDetail(356, 472, 210, 16, [
        { frac: 0.18, segLabel: '30', slot: true },
        { frac: 0.82, segLabel: '242', endLabel: '30', slot: true },
      ], 'Chi tiết 3: Tấm ốp bắt FCO (2 lỗ oval)', '-6×60, L=302', p)}
    `,
    pieces: [
      { name: 'Thanh xà chính bắt FCO', spec: 'L80×80×8', dimMm: '1430', unit: 'Thanh', qty: 1, unitKg: 13.73 },
      { name: 'Thanh giằng chống xà', spec: 'L50×50×5', dimMm: '506', unit: 'Thanh', qty: 2, unitKg: 1.91 },
      { name: 'Tấm ốp bắt FCO + bản mã', spec: '-6×60', dimMm: '302', unit: 'Tấm', qty: 3, unitKg: 0.85 },
      { name: 'Cổ dê / cùm ghép cột Ø cột', spec: '-6×60', dimMm: '520', unit: 'Bộ', qty: 2, unitKg: 2.38 },
      { name: 'Bu lông, ê cu, vòng đệm (5.6)', spec: 'M16×60', dimMm: '60', unit: 'Bộ', qty: 10, unitKg: 0.25 },
    ],
  });
}

// BV-11: XÀ SỨ ĐỠ - CHỐNG SÉT VAN (XSĐ-CSV + TĐ-CSV)
export function renderArmCsvSVG(result, paperTheme = 'paper') {
  const st = result.structural || {};
  const g = result.geometry || {};
  const item = getCrossarmItem(st, ['XSĐ-CSV', 'XSD-CSV']);
  const massKg = item ? Number(item.mass_kg || 31.08) : 31.08;
  const isLid = g.la_mount === 'mba_lid';

  return renderCrossarmSheet(result, paperTheme, {
    sheetNo: 'BV-11',
    scale: '1:20',
    code: isLid ? 'TĐ-CSV (trên nắp MBA)' : (item?.code || 'XSĐ-CSV-LT(1.0)'),
    title: isLid ? 'CHI TIẾT THANH ĐỠ CHỐNG SÉT VAN TRÊN NẮP MBA (TĐ-CSV)' : 'CHI TIẾT CHẾ TẠO XÀ SỨ ĐỠ - CHỐNG SÉT VAN (XSĐ-CSV)',
    titleShort: isLid ? 'THANH ĐỠ CSV TRÊN NẮP MBA' : 'XÀ SỨ ĐỠ - CHỐNG SÉT VAN',
    elevM: g.elev_la_m || 9.0,
    massKg,
    secType: 'L',
    secLabel: isLid ? 'L50×50×5' : 'L70×70×7',
    weldX: 300,
    weldY: 164,
    assemblySvg: (p, diaMm) => `
      <rect x="86" y="158" width="440" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="86" y="182" width="440" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.visible}"/>
      <circle cx="306" cy="175" r="15" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="306" y="179" font-size="7.5" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMm}</text>
      <!-- 3 LA + 3 Pin insulators -->
      ${[138, 306, 474].map((lx) => `
        <rect x="${lx - 8}" y="128" width="16" height="30" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <text x="${lx}" y="122" font-size="7.6" font-weight="700" fill="${p.inkMid}" text-anchor="middle">CSV / SĐ</text>
      `).join('')}
      <line x1="170" y1="192" x2="292" y2="256" stroke="${p.ink}" stroke-width="2.0"/>
      <line x1="442" y1="192" x2="320" y2="256" stroke="${p.ink}" stroke-width="2.0"/>
      <text x="306" y="276" font-size="8.2" font-weight="700" fill="${p.inkMid}" text-anchor="middle">${isLid ? 'Bắt trực tiếp trên tai bu lông nắp MBA + dây nối đất M35' : `Đấu nối 3 pha + 3 CSV → dây tiếp địa M35 về cờ nối đất cột Ø${diaMm}`}</text>
      ${svgDimH(86, 526, 102, isLid ? 'L = 1.050 mm (TĐ-CSV)' : 'L = 1.660 mm', p, -5, p.dimCyan, 8.8)}
    `,
    detailsSvg: (p) => `
      ${svgFlatBarDetail(56, 376, 510, 18, [
        { frac: 0.05, segLabel: '50' },
        { frac: 0.16, segLabel: '240' },
        { frac: 0.44, segLabel: '500' },
        { frac: 0.56, segLabel: '160' },
        { frac: 0.84, segLabel: '500' },
        { frac: 0.95, segLabel: '240', endLabel: '50' },
      ], 'Chi tiết 1: Thanh xà chính đỡ sứ & chống sét van (6 lỗ Ø22 / Ø18)', isLid ? 'L50×50×5' : '2×L70×70×7, L=1.660', p)}
      ${svgFlatBarDetail(56, 472, 260, 16, [
        { frac: 0.12, segLabel: '35' },
        { frac: 0.88, segLabel: '280', endLabel: '35' },
      ], 'Chi tiết 2: Thanh đỡ CSV (kèm lỗ tiếp địa Ø14)', 'L50×50×5, L=350', p)}
      ${svgFlatBarDetail(356, 472, 210, 16, [
        { frac: 0.18, segLabel: '40' },
        { frac: 0.82, segLabel: '200', endLabel: '40' },
      ], 'Chi tiết 3: Tấm kẹp liên kết xà - cột', '-6×60, L=280', p)}
    `,
    pieces: [
      { name: 'Thanh xà chính XSĐ-CSV', spec: 'L70×70×7', dimMm: '1660', unit: 'Thanh', qty: 2, unitKg: 12.28 },
      { name: 'Thanh đỡ chống sét van', spec: 'L50×50×5', dimMm: '350', unit: 'Thanh', qty: 3, unitKg: 1.32 },
      { name: 'Tấm ốp & bản mã bắt sứ đứng', spec: '-6×60', dimMm: '280', unit: 'Tấm', qty: 2, unitKg: 0.80 },
      { name: 'Bu lông, ê cu, vòng đệm (5.6)', spec: 'M16×60', dimMm: '60', unit: 'Bộ', qty: 8, unitKg: 0.24 },
    ],
  });
}

// BV-12: XÀ ĐỠ SỨ ĐỈNH CỘT (ĐT-10T / NG / XTG)
export function renderArmTopSVG(result, paperTheme = 'paper') {
  const st = result.structural || {};
  const g = result.geometry || {};
  const topCode = g.top_crossarm || result.inputs?.top_crossarm || 'ĐT-10T';
  const item = getCrossarmItem(st, [topCode, 'ĐT-10T', 'NG', 'XTG']);
  const massKg = item ? Number(item.mass_kg || 23.35) : 23.35;

  return renderCrossarmSheet(result, paperTheme, {
    sheetNo: 'BV-12',
    scale: '1:20',
    code: item?.code || topCode,
    title: `CHI TIẾT CHẾ TẠO XÀ ĐỠ SỨ ĐỈNH CỘT ĐƯỜNG DÂY (${topCode})`,
    titleShort: `XÀ ĐỠ SỨ ĐỈNH CỘT (${topCode})`,
    elevM: g.pole_above_m - 0.35 || 9.65,
    massKg,
    secType: 'L',
    secLabel: 'L70×70×7',
    weldX: 314,
    weldY: 162,
    assemblySvg: (p, diaMm) => `
      <rect x="86" y="158" width="440" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <circle cx="306" cy="176" r="14" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="306" y="180" font-size="7.4" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMm}</text>
      <!-- Top & Side pin insulators -->
      <line x1="126" y1="158" x2="126" y2="122" stroke="${p.hvRed}" stroke-width="3"/>
      <line x1="486" y1="158" x2="486" y2="122" stroke="${p.hvRed}" stroke-width="3"/>
      <line x1="306" y1="158" x2="306" y2="108" stroke="${p.hvRed}" stroke-width="3"/>
      <line x1="186" y1="174" x2="294" y2="244" stroke="${p.ink}" stroke-width="2.0"/>
      <line x1="426" y1="174" x2="318" y2="244" stroke="${p.ink}" stroke-width="2.0"/>
      <text x="306" y="274" font-size="8.3" font-weight="700" fill="${p.inkMid}" text-anchor="middle">Bố trí 03 sứ đứng Pinpost 24kV/35kV (khoảng cách pha 700 mm)</text>
      ${svgDimH(86, 526, 98, 'L = 1.530 mm (hoặc 1.800 mm XTG)', p, -5, p.dimCyan, 8.8)}
      ${svgDimH(126, 306, 134, '700', p, -4, p.dimCyan, 8.2)}
      ${svgDimH(306, 486, 134, '700', p, -4, p.dimCyan, 8.2)}
    `,
    detailsSvg: (p) => `
      ${svgFlatBarDetail(56, 376, 510, 18, [
        { frac: 0.05, segLabel: '65' },
        { frac: 0.44, segLabel: '610' },
        { frac: 0.56, segLabel: '180' },
        { frac: 0.95, segLabel: '610', endLabel: '65' },
      ], 'Chi tiết 1: Thanh xà đỡ thẳng (2 lỗ Ø22 bắt sứ + 2 lỗ Ø18)', 'L70×70×7, L=1.530', p)}
      ${svgFlatBarDetail(56, 472, 260, 16, [
        { frac: 0.14, segLabel: '40' },
        { frac: 0.86, segLabel: '480', endLabel: '40' },
      ], 'Chi tiết 2: Thanh chống chéo xà đỉnh', 'L50×50×5, L=560', p)}
      ${svgFlatBarDetail(356, 472, 210, 16, [
        { frac: 0.25, segLabel: '50' },
        { frac: 0.75, segLabel: '200', endLabel: '50' },
      ], 'Chi tiết 3: Giá bắt sứ đỉnh cột', 'L70×70×7, L=300', p)}
    `,
    pieces: [
      { name: 'Thanh xà đỡ sứ đỉnh chính', spec: 'L70×70×7', dimMm: '1530', unit: 'Thanh', qty: 1, unitKg: 11.32 },
      { name: 'Thanh giằng chống xà', spec: 'L50×50×5', dimMm: '560', unit: 'Thanh', qty: 2, unitKg: 2.11 },
      { name: 'Giá đỡ sứ pha giữa đỉnh cột', spec: 'L70×70×7', dimMm: '300', unit: 'Cái', qty: 1, unitKg: 2.22 },
      { name: 'Cổ dê / tấm ốp cột ngọn Ø', spec: '-6×60', dimMm: '440', unit: 'Bộ', qty: 1, unitKg: 3.12 },
      { name: 'Bu lông, ê cu, vòng đệm (5.6)', spec: 'M16×60', dimMm: '60', unit: 'Bộ', qty: 8, unitKg: 0.24 },
    ],
  });
}

// BV-13: XÀ ĐỠ TỦ ĐIỆN HẠ THẾ (XTĐ)
export function renderArmCabSVG(result, paperTheme = 'paper') {
  const st = result.structural || {};
  const g = result.geometry || {};
  const item = getCrossarmItem(st, ['XTĐ', 'XTD']);
  const massKg = item ? Number(item.mass_kg || 19.6) : 19.6;

  return renderCrossarmSheet(result, paperTheme, {
    sheetNo: 'BV-13',
    scale: '1:20',
    code: item?.code || 'XTĐ-II',
    title: 'CHI TIẾT CHẾ TẠO XÀ ĐỠ TỦ ĐIỆN HẠ THẾ (XTĐ)',
    titleShort: 'XÀ ĐỠ TỦ ĐIỆN HẠ THẾ (XTĐ)',
    elevM: g.elev_cab_m || 1.4,
    massKg,
    secType: 'L',
    secLabel: 'L63×63×6',
    weldX: 300,
    weldY: 164,
    assemblySvg: (p, diaMm) => `
      <rect x="116" y="148" width="380" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="116" y="216" width="380" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="156" y1="164" x2="156" y2="216" stroke="${p.ink}" stroke-width="2.0"/>
      <line x1="456" y1="164" x2="456" y2="216" stroke="${p.ink}" stroke-width="2.0"/>
      <circle cx="306" cy="190" r="19" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="306" y="194" font-size="7.6" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMm}</text>
      <text x="306" y="256" font-size="8.3" font-weight="700" fill="${p.inkMid}" text-anchor="middle">2 tầng thanh xà L63×63×6 bắt 4 bách treo tủ hạ thế (cao độ +${Number(g.elev_cab_m || 1.4).toFixed(2)}m)</text>
      ${svgDimH(116, 496, 114, 'L = 840 (hoặc 1.300 mm)', p, -5, p.dimCyan, 8.8)}
      ${svgDimV(92, 148, 232, '620', p, -8, p.dimCyan, 8.4)}
    `,
    detailsSvg: (p) => `
      ${svgFlatBarDetail(56, 376, 460, 18, [
        { frac: 0.08, segLabel: '70' },
        { frac: 0.24, segLabel: '160' },
        { frac: 0.76, segLabel: '380' },
        { frac: 0.92, segLabel: '160', endLabel: '70' },
      ], 'Chi tiết 1: Thanh xà đỡ tủ trên/dưới (4 lỗ Ø16 bắt bách tủ)', '2×L63×63×6, L=840', p)}
      ${svgFlatBarDetail(56, 472, 260, 18, [
        { frac: 0.14, segLabel: '50' },
        { frac: 0.86, segLabel: '520', endLabel: '50' },
      ], 'Chi tiết 2: Thanh đứng liên kết / cổ dê XTĐ', 'L63×63×6, L=620', p)}
      ${svgFlatBarDetail(356, 472, 210, 16, [
        { frac: 0.2, segLabel: '30' },
        { frac: 0.8, segLabel: '190', endLabel: '30' },
      ], 'Chi tiết 3: Tấm ốp cổ dê ôm cột', '-6×60, L=250', p)}
    `,
    pieces: [
      { name: 'Thanh xà đỡ tủ điện (trên & dưới)', spec: 'L63×63×6', dimMm: '840', unit: 'Thanh', qty: 2, unitKg: 4.80 },
      { name: 'Thanh cùm sau cột XTĐ', spec: 'L63×63×6', dimMm: '620', unit: 'Thanh', qty: 2, unitKg: 3.55 },
      { name: 'Tấm ốp cổ dê ôm cột', spec: '-6×60', dimMm: '250', unit: 'Tấm', qty: 2, unitKg: 0.71 },
      { name: 'Bu lông, ê cu, vòng đệm (5.6)', spec: 'M16×220', dimMm: '220', unit: 'Bộ', qty: 6, unitKg: 0.25 },
    ],
  });
}

// BV-14: CỔ DÊ GHÉP CỘT, CÙM GIỮ MBA & TĂNG ĐƠ (CDGC + TĐMBA)
export function renderArmClampSVG(result, paperTheme = 'paper') {
  const st = result.structural || {};
  const g = result.geometry || {};
  const cdMass = getCrossarmMassKg(st, ['CDGC'], 10.5);
  const tdMass = getCrossarmMassKg(st, ['TĐMBA', 'TDMBA'], 9.08);
  const diaTop = poleDiaAt(st, g.elev_mba_m + 1.1);
  const diaMid = poleDiaAt(st, g.elev_mba_m);

  return renderCrossarmSheet(result, paperTheme, {
    sheetNo: 'BV-14',
    scale: '1:10',
    code: 'CDGC + TĐMBA',
    title: 'CHI TIẾT CỔ DÊ GHÉP CỘT, CÙM GIỮ MBA & TĂNG ĐƠ (CDGC + TĐMBA)',
    titleShort: 'CỔ DÊ GHÉP CỘT & TĂNG ĐƠ MBA',
    elevM: g.elev_mba_m || 4.0,
    massKg: +(cdMass + tdMass).toFixed(2),
    secType: 'L',
    secLabel: 'L63×63×6',
    weldX: 280,
    weldY: 162,
    assemblySvg: (p) => `
      <!-- Two half-collar clamps embracing tapered BTLT pole -->
      <path d="M126,184 L174,184 A36,36 0 0,1 246,184 L294,184" fill="none" stroke="${p.ink}" stroke-width="5"/>
      <path d="M126,196 L174,196 A36,36 0 0,0 246,196 L294,196" fill="none" stroke="${p.ink}" stroke-width="5"/>
      <circle cx="210" cy="190" r="30" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <text x="210" y="194" font-size="8.2" font-weight="700" fill="${p.ink}" text-anchor="middle">Ø${diaMid}</text>
      <!-- Bolts through wings -->
      <line x1="146" y1="170" x2="146" y2="210" stroke="${p.ink}" stroke-width="2.2"/>
      <line x1="274" y1="170" x2="274" y2="210" stroke="${p.ink}" stroke-width="2.2"/>
      <text x="210" y="250" font-size="8.2" font-weight="700" fill="${p.inkMid}" text-anchor="middle">Cổ dê ghép cột CDGC (R = ${Math.round(diaMid / 2)} mm)</text>

      <!-- Turnbuckle TĐMBA assembly on right -->
      <rect x="358" y="178" width="160" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <circle cx="380" cy="185" r="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
      <circle cx="496" cy="185" r="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
      <text x="438" y="218" font-size="8.2" font-weight="700" fill="${p.inkMid}" text-anchor="middle">Tăng đơ giữ MBA (TĐMBA-LT, R=${Math.round(diaTop / 2)} mm)</text>
      ${svgDimH(126, 294, 128, '560', p, -5, p.dimCyan, 8.6)}
      ${svgDimH(358, 518, 152, '700', p, -5, p.dimCyan, 8.6)}
    `,
    detailsSvg: (p) => `
      ${svgFlatBarDetail(56, 376, 460, 18, [
        { frac: 0.08, segLabel: '40' },
        { frac: 0.22, segLabel: '100' },
        { frac: 0.78, segLabel: '360' },
        { frac: 0.92, segLabel: '100', endLabel: '40' },
      ], 'Chi tiết 1: Khai triển đai cổ dê ghép cột (4 lỗ Ø18)', '-8×60, L=640', p)}
      ${svgFlatBarDetail(56, 472, 460, 18, [
        { frac: 0.08, segLabel: '50' },
        { frac: 0.50, segLabel: '300' },
        { frac: 0.92, segLabel: '300', endLabel: '50' },
      ], 'Chi tiết 2: Thanh tăng đơ giữ MBA (3 lỗ Ø18 / oval Ø18×32)', 'L63×63×6, L=700', p)}
    `,
    pieces: [
      { name: 'Bán nguyệt cổ dê ghép cột (CDGC)', spec: '-8×60', dimMm: '640', unit: 'Chiếc', qty: 4, unitKg: 2.15 },
      { name: 'Thanh tăng đơ giữ MBA (TĐMBA)', spec: 'L63×63×6', dimMm: '700', unit: 'Thanh', qty: 2, unitKg: 3.92 },
      { name: 'Tấm ốp cổ dê ôm cột trên', spec: '-6×60', dimMm: '220', unit: 'Tấm', qty: 2, unitKg: 0.62 },
      { name: 'Bu lông, ê cu, vòng đệm (5.6)', spec: 'M16×100', dimMm: '100', unit: 'Bộ', qty: 10, unitKg: 0.19 },
    ],
  });
}
