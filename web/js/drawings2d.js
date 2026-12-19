/**
 * SubstationCAD 3D — Publication-Grade AutoCAD / EVNCPC 17-Sheet A3 Construction Engine
 * Shares TCVN line hierarchy, B&W print palette, wrapped tables, hatch patterns,
 * 4-signer EVNCPC title block & standard notes from cadCore.js + fabrication sheets from cadFabrication.js.
 */
import {
  SHEET_W,
  SHEET_H,
  LW,
  esc,
  fmtVn,
  fmtQty,
  wrapTextLines,
  getCadPalette,
  cadDefs,
  poleDiaAt,
  svgSheetFrame,
  cadTitleBlock,
  svgNotesBox,
  svgWrappedTable,
  svgWeldSymbol,
  svgDimH,
  svgDimV,
  getDrawingSheetList,
  STD_NOTES_STEEL,
  STD_NOTES_GROUND,
  STD_NOTES_FOUNDATION,
  STD_NOTES_CABINET,
} from './cadCore.js';

export { getDrawingSheetList } from './cadCore.js';
export { renderSampleSheetSVG, renderWarningSheetSVG } from './cadSampleSheets.js';
import { renderSampleSheetSVG, renderWarningSheetSVG } from './cadSampleSheets.js';
export {
  renderSitePlanSVG,
  renderCabinetShellSVG,
  renderArmMbaSVG,
  renderArmFcoSVG,
  renderArmCsvSVG,
  renderArmTopSVG,
  renderArmCabSVG,
  renderArmClampSVG,
} from './cadFabrication.js';
import { renderSitePlanSVG } from './cadFabrication.js';

// Local helpers kept lean (shared primitives live in cadCore.js)

// Helper: Detailed CAD Transformer Block (radiator fins, conservator, ribbed HV/LV bushings, optional TĐ-CSV lid LA, skids)
function svgDetailedMBA(cx, baseY, wPx, hPx, p, labelKva, sideView = false, showLidLa = false) {
  const x0 = cx - wPx / 2;
  const y0 = baseY - hPx;
  let fins = '';
  const nFins = sideView ? 7 : 11;
  for (let i = 0; i < nFins; i++) {
    const fx = x0 + 4 + ((wPx - 8) * i) / (nFins - 1);
    fins += `<line x1="${fx.toFixed(1)}" y1="${y0 + 7}" x2="${fx.toFixed(1)}" y2="${baseY - 5}" stroke="${p.inkMid}" stroke-width="1"/>`;
  }
  let bushings = '';
  const bxs = sideView ? [cx - 4] : [cx - wPx * 0.28, cx, cx + wPx * 0.28];
  bxs.forEach((bx) => {
    bushings += `
      <line x1="${bx}" y1="${y0 - 3}" x2="${bx}" y2="${y0 - 25}" stroke="${p.hvRed}" stroke-width="2.4"/>
      <line x1="${bx - 5}" y1="${y0 - 8}" x2="${bx + 5}" y2="${y0 - 8}" stroke="${p.hvRed}" stroke-width="1.3"/>
      <line x1="${bx - 5}" y1="${y0 - 13}" x2="${bx + 5}" y2="${y0 - 13}" stroke="${p.hvRed}" stroke-width="1.3"/>
      <line x1="${bx - 4.5}" y1="${y0 - 18}" x2="${bx + 4.5}" y2="${y0 - 18}" stroke="${p.hvRed}" stroke-width="1.3"/>
      <circle cx="${bx}" cy="${y0 - 25}" r="2.2" fill="${p.hvRed}"/>
    `;
  });
  let lidLaSvg = '';
  if (showLidLa) {
    const laXs = sideView ? [cx + 8] : [cx - wPx * 0.28 + 7, cx + 7, cx + wPx * 0.28 + 7];
    lidLaSvg += `<line x1="${Math.min(...laXs) - 4}" y1="${y0 - 5}" x2="${Math.max(...laXs) + 4}" y2="${y0 - 5}" stroke="${p.ink}" stroke-width="2"/>`;
    laXs.forEach((lx) => {
      lidLaSvg += svgRibbedInsulator(lx, y0 - 5, 18, p.warnAmber, p);
    });
  }
  const cons = sideView
    ? `<circle cx="${cx - wPx * 0.30}" cy="${y0 - 13}" r="7.5" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="1.2"/>
       <line x1="${cx - wPx * 0.30}" y1="${y0 - 5.5}" x2="${cx - wPx * 0.16}" y2="${y0}" stroke="${p.ink}" stroke-width="1.2"/>`
    : `<rect x="${cx - wPx * 0.32}" y="${y0 - 16}" width="${wPx * 0.56}" height="10" rx="4" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="1.1"/>
       <line x1="${cx - wPx * 0.14}" y1="${y0 - 6}" x2="${cx - wPx * 0.14}" y2="${y0}" stroke="${p.ink}" stroke-width="1"/>
       <line x1="${cx + wPx * 0.10}" y1="${y0 - 6}" x2="${cx + wPx * 0.10}" y2="${y0}" stroke="${p.ink}" stroke-width="1"/>`;

  return `
  <g>
    ${cons}
    ${bushings}
    ${lidLaSvg}
    <rect x="${x0 + 3}" y="${baseY - 4}" width="${wPx - 6}" height="4" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
    <rect x="${x0}" y="${y0}" width="${wPx}" height="${hPx - 4}" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="1.6"/>
    <rect x="${x0 - 3}" y="${y0 - 3}" width="${wPx + 6}" height="4" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
    ${fins}
    ${!sideView && labelKva ? `
      <rect x="${cx - 24}" y="${y0 + hPx * 0.36}" width="48" height="16" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${cx}" y="${y0 + hPx * 0.36 + 11.5}" fill="${p.ink}" font-size="9.5" font-weight="800" text-anchor="middle">${labelKva}</text>
    ` : ''}
  </g>`;
}

function svgRibbedInsulator(cx, baseY, h, color, p) {
  return `
    <line x1="${cx}" y1="${baseY}" x2="${cx}" y2="${baseY - h}" stroke="${color}" stroke-width="2.6"/>
    <line x1="${cx - 5}" y1="${baseY - h * 0.25}" x2="${cx + 5}" y2="${baseY - h * 0.25}" stroke="${color}" stroke-width="1.4"/>
    <line x1="${cx - 5}" y1="${baseY - h * 0.50}" x2="${cx + 5}" y2="${baseY - h * 0.50}" stroke="${color}" stroke-width="1.4"/>
    <line x1="${cx - 4.5}" y1="${baseY - h * 0.75}" x2="${cx + 4.5}" y2="${baseY - h * 0.75}" stroke="${color}" stroke-width="1.4"/>
    <circle cx="${cx}" cy="${baseY - h}" r="2.2" fill="${color}"/>
  `;
}

function svgFcoSymbol(cx, yArm, p, tilted = true) {
  const dx = tilted ? 10 : 0;
  return `
    <line x1="${cx}" y1="${yArm}" x2="${cx + dx * 0.3}" y2="${yArm - 6}" stroke="${p.ink}" stroke-width="1.5"/>
    <line x1="${cx + dx * 0.3}" y1="${yArm - 4}" x2="${cx + dx}" y2="${yArm - 26}" stroke="${p.hvRed}" stroke-width="2.4"/>
    <line x1="${cx + dx * 0.3 - 4}" y1="${yArm - 10}" x2="${cx + dx * 0.3 + 5}" y2="${yArm - 12}" stroke="${p.hvRed}" stroke-width="1.2"/>
    <line x1="${cx + dx * 0.6 - 4}" y1="${yArm - 16}" x2="${cx + dx * 0.6 + 5}" y2="${yArm - 18}" stroke="${p.hvRed}" stroke-width="1.2"/>
    <circle cx="${cx + dx}" cy="${yArm - 26}" r="2.2" fill="${p.hvRed}"/>
    <circle cx="${cx + dx * 0.2}" cy="${yArm + 5}" r="2" fill="${p.hvRed}"/>
  `;
}

function svgElevMarker(xLineEnd, yGeom, yLabel, text, color, p) {
  const xTri = xLineEnd;
  return `
    <polyline points="${xLineEnd - 155},${yGeom} ${xLineEnd - 28},${yGeom} ${xTri},${yLabel}" fill="none" stroke="${color}" stroke-width="0.85" stroke-dasharray="4,2"/>
    <polygon points="${xTri},${yLabel} ${xTri - 5},${yLabel - 8} ${xTri + 5},${yLabel - 8}" fill="none" stroke="${color}" stroke-width="1.2"/>
    <line x1="${xTri - 8}" y1="${yLabel}" x2="${xTri + 175}" y2="${yLabel}" stroke="${color}" stroke-width="0.9"/>
    <text x="${xTri + 10}" y="${yLabel - 4}" fill="${color}" font-size="10.2" font-weight="700">${esc(text)}</text>
  `;
}

// =========================================================================
// SHEET PL-01: BÌA & DANH MỤC HỒ SƠ BẢN VẼ (TỜ BỔ SUNG CHƯƠNG TRÌNH — ĐỘNG)
// =========================================================================
export function renderCoverSheetSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const elec = result.electrical;
  const st = result.structural;
  const sd = result.sample_drawings || {};
  const W = SHEET_W, H = SHEET_H;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  const sheets = getDrawingSheetList(result);
  const sampleCount = sheets.filter((s) => s.kind === 'sample').length;
  const suppCount = sheets.filter((s) => s.kind !== 'sample').length;

  const tocRows = sheets.map((s, i) => {
    const isDztaSupp = s.kind === 'sample' && String(s.sheet_id || '').startsWith('DZTA-') && ['DZTA-36', 'DZTA-36A', 'DZTA-46C', 'DZTA-46D', 'DZTA-275', 'DZTA-183', 'DZTA-276', 'DZTA-277', 'DZTA-278', 'DZTA-279', 'DZTA-280'].includes(s.sheet_id);
    const srcTag = s.kind === 'sample'
      ? (isDztaSupp ? `Mẫu BS 9/2026 (tr. ${s.pdf_page})` : `Mẫu 2026 (tr. ${s.pdf_page})`)
      : (s.kind === 'warning' ? 'Cảnh báo thiếu mẫu' : 'Tờ bổ sung CT');
    const titleDisp = s.symbol ? `${s.title} (${s.symbol})` : s.title;
    return [String(i + 1).padStart(2, '0'), s.no, titleDisp, srcTag, s.scale || 'KTL'];
  });

  const compact = tocRows.length > 18;
  const tocTbl = svgWrappedTable(
    42,
    182,
    `DANH MỤC HỒ SƠ BẢN VẼ THEO CẤU HÌNH (${sheets.length} TỜ A3: ${sampleCount} TỜ MẪU 2026 + ${suppCount} TỜ BỔ SUNG / CẢNH BÁO)`,
    [
      { label: 'STT', w: 40, align: 'center' },
      { label: 'SỐ BẢN VẼ', w: 102, align: 'center', bold: true, color: (pl) => pl.hvRed },
      { label: 'TÊN BẢN VẼ & KÝ HIỆU', w: 800, align: 'left', bold: true },
      { label: 'PHÂN LOẠI / NGUỒN', w: 196, align: 'center', color: (pl, v) => (String(v).startsWith('Mẫu') ? pl.gndGreen : (String(v).startsWith('Cảnh') ? pl.warnAmber : pl.inkMuted)) },
      { label: 'TỶ LỆ', w: 98, align: 'center' },
    ],
    tocRows,
    p,
    { fontSize: compact ? 7.8 : 8.4, headFs: 8.2, minRowH: compact ? 16.5 : 19.5, headH: 22 }
  );

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-sheet-no="PL-01" data-sheet-title="BÌA &amp; DANH MỤC BẢN VẼ (TỜ BỔ SUNG CHƯƠNG TRÌNH)" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="${LW.border}"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.9"/>

    <text x="${W / 2}" y="46" fill="${p.ink}" font-size="14.5" font-weight="800" text-anchor="middle">${esc((inp.investor || 'TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG').toUpperCase())}</text>
    <text x="${W / 2}" y="66" fill="${p.inkMid}" font-size="12.5" font-weight="700" text-anchor="middle">${esc((inp.consultant || 'CÔNG TY ĐIỆN LỰC QUẢNG NGÃI').toUpperCase())}</text>
    <line x1="440" y1="74" x2="880" y2="74" stroke="${p.frame}" stroke-width="1.2"/>

    <text x="${W / 2}" y="102" fill="${p.hvRed}" font-size="17" font-weight="800" text-anchor="middle">BÌA &amp; DANH MỤC HỒ SƠ BẢN VẼ (TỜ BỔ SUNG CHƯƠNG TRÌNH — PL-01)</text>
    <text x="${W / 2}" y="125" fill="${p.lvBlue}" font-size="13" font-weight="800" text-anchor="middle">CÔNG TRÌNH: ${esc((inp.project_name || '').toUpperCase())}</text>
    <text x="${W / 2}" y="147" fill="${p.ink}" font-size="10.8" font-weight="700" text-anchor="middle">
      Trạm: ${esc(inp.substation_name)} | ${elec.mba_kva}kVA - ${esc(vLabel)} | Cột: ${esc(inp.pole_type)} (Nhóm ${esc(sd.pole_bucket || '12m')}) | Tiếp địa: ${esc(st.grounding?.code || st.grounding?.type || '')}
    </text>
    <text x="${W / 2}" y="166" fill="${p.inkMuted}" font-size="9.6" text-anchor="middle">
      Các tờ đánh số TBA-101..TBA-139D trích theo bộ 51 bản vẽ định hướng EVNCPC / PC Quảng Ngãi (Tháng 1/2026). Các tờ PL-xx là tờ bổ sung của chương trình.
    </text>

    ${tocTbl.svg}

    <g transform="translate(42, 686)" font-size="9.0" fill="${p.inkMid}">
      <rect x="0" y="0" width="690" height="122" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.0"/>
      <text x="14" y="19" fill="${p.ink}" font-weight="800">THÔNG SỐ KỸ THUẬT CHỦ YẾU &amp; ĐỐI CHIẾU BỘ BẢN VẼ MẪU 2026:</text>
      <text x="14" y="38">• Máy biến áp: ${elec.mba_kva} kVA - ${esc(vLabel)}, ${esc(elec.vector_group)} | FCO: ${esc(elec.fco_code)} (${esc(elec.fuse_code)}) | CSV: ${esc(elec.la_code)}.</text>
      <text x="14" y="56">• Vỏ tủ hạ thế: ${elec.mba_kva <= 400 ? `KT mẫu TBA-139 (thân 1200×1400×400, nóc 1300)` : `KT tính toán ${esc(elec.cabinet_size_mm)} mm — CHƯA CÓ BẢN VẼ MẪU > 400kVA`} | R_tđ = ${st.grounding.r_total_ohm} Ω.</text>
      <text x="14" y="74">• Kết cấu thép mạ kẽm: Tổng ${st.total_steel_galv_kg} kg (Xà &amp; dây TĐ cột: ${st.crossarm_steel_kg} kg + TĐ ngầm: ${st.grounding_steel_kg} kg), BT móng ${st.total_concrete_m3} m³.</text>
      <text x="14" y="92">• Tiêu chuẩn gia công mẫu: TCVN 5408:2007 (mạ ≥80µm), Que hàn E42 h=6mm, Thép SS400 JIS G3101, Bu lông ≥5.6 TCVN 1916:1995.</text>
      <text x="14" y="110">• Lưu ý: Tờ PL-01..PL-06B là tờ bổ sung hỗ trợ quản lý dự án của chương trình, không đội tên/số của bộ bản vẽ mẫu TBA-101..TBA-139D.</text>
    </g>

    ${cadTitleBlock(inp, 'BÌA & DANH MỤC BẢN VẼ (TỜ BỔ SUNG CT)', 'PL-01', 'KTL', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET PL-03: MẶT ĐỨNG CHÍNH + MẶT ĐỨNG CẠNH BỐ TRÍ TBA (TỜ BỔ SUNG CT)
// =========================================================================
export function renderElevationSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const g = result.geometry;
  const elec = result.electrical;
  const inp = result.inputs;

  const W = 1320, H = 840;
  const sc = g.pole_above_m > 12 ? 34 : 41;
  const gY = 580; // Cleared nicely above 128px EVNCPC title block!
  const toY = (m) => gY - m * sc;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  const isLidLa = (g.la_mount || 'crossarm') === 'mba_lid';

  const hasCap = Boolean(g.pole_cap_enabled && (g.pole_cap_height_m || 0) > 0);
  const poleAboveBaseM = g.pole_above_base_m ?? g.pole_above_m;
  const poleBaseTopY = toY(poleAboveBaseM);
  const poleTopY = toY(g.pole_above_m);
  const poleBotY = toY(-g.pole_buried_m);
  const yLa = toY(g.elev_la_m);
  const yFco = toY(g.elev_fco_m);
  const yMba = toY(g.elev_mba_m);
  const yCab = toY(g.elev_cab_m);
  const poleLabelCode = g.pole_code || inp.pole_type;

  const mbaW = g.mba_dims_m.l * sc;
  const mbaD = g.mba_dims_m.w * sc;
  const mbaH = g.mba_dims_m.h * sc;
  const cabW = g.cabinet_dims_m.w * sc;
  const cabH = g.cabinet_dims_m.h * sc;
  const cabD = g.cabinet_dims_m.d * sc;

  const cxFront = 340;
  const isDual = g.station_type === 'treo_2cot_hinh2' || g.station_type === 'gian_2cot' || g.station_type === 'treo_cot_doi_ngang_16m' || g.station_type === 'treo_cot_doi_doc';
  const spPx = g.pole_spacing_m * sc;
  const p1X = isDual ? cxFront - spPx / 2 : cxFront;
  const p2X = isDual ? cxFront + spPx / 2 : cxFront;
  const mbaX =
    (g.station_type === 'treo_cot_doi_ngang_16m' || g.station_type === 'treo_cot_doi_doc') ? p2X + 1.02 * sc :
    g.station_type === 'treo_2cot_hinh2' ? p2X + 0.96 * sc :
    ((g.station_type === 'treo_1cot' || g.station_type === 'treo_cot_sat') ? cxFront + 0.92 * sc : cxFront);
  const sidePoleX = 1075;

  const st = result.structural || {};
  const clr = g.clearances || elec.clearances || {};
  const fndSpec = st.foundation_spec || { length_mm: 2200, width_mm: 1600 };
  const poleTopR = Math.max(3.2, (g.pole_top_r_m || 0.095) * sc);
  const poleBotR = Math.max(5.5, (g.pole_bot_r_m || 0.175) * sc);
  const poleFndW = isDual && Boolean(st.foundation_spec?.is_double)
    ? ((fndSpec.length_mm / 1000) * sc)
    : ((fndSpec.width_mm || 1400) / 1000) * sc;
  const fndBlockH = Math.max(16, 0.45 * sc);
  const hvPhaseGapPx = Math.max(16, ((clr.hv_phase_spacing_mm || 500) / 1000) * sc);

  const drawPole = (px, drawSingleFnd = true) => {
    const baseRatio = (poleBotY - poleBaseTopY) / Math.max(1, poleBotY - poleTopY);
    const sleeveHpx = Math.max(8, (g.pole_cap_sleeve_m || 0.55) * sc);
    const capW = Math.max(poleTopR + 1.5, ((g.pole_cap_dia_m || 0.219) * sc) / 2);
    return `
      <polygon points="${px - poleTopR},${poleBaseTopY} ${px + poleTopR},${poleBaseTopY} ${px + poleBotR},${poleBotY} ${px - poleBotR},${poleBotY}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
      ${hasCap ? `
        <rect x="${px - capW * 1.15}" y="${poleBaseTopY}" width="${capW * 2.3}" height="${sleeveHpx}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="${px - capW}" y="${poleTopY}" width="${capW * 2}" height="${Math.max(4, poleBaseTopY - poleTopY)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <line x1="${px - capW * 1.25}" y1="${poleBaseTopY}" x2="${px + capW * 1.25}" y2="${poleBaseTopY}" stroke="${p.hvRed}" stroke-width="1.4"/>
        <line x1="${px - capW * 1.25}" y1="${poleTopY}" x2="${px + capW * 1.25}" y2="${poleTopY}" stroke="${p.ink}" stroke-width="1.6"/>
      ` : ''}
      <line x1="${px}" y1="${poleTopY - 12}" x2="${px}" y2="${poleBotY + 14}" stroke="${p.hvRed}" stroke-width="0.6" stroke-dasharray="10,3,2,3" opacity="0.6"/>
      ${drawSingleFnd ? `
        <rect x="${px - Math.min(34, poleFndW / 2)}" y="${poleBotY - fndBlockH + 2}" width="${Math.min(68, poleFndW)}" height="${fndBlockH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="${px - Math.min(34, poleFndW / 2)}" y="${poleBotY - fndBlockH + 2}" width="${Math.min(68, poleFndW)}" height="${fndBlockH}" fill="url(#concHatch)"/>
        <rect x="${px - Math.min(34, poleFndW / 2) - 4}" y="${poleBotY + 2}" width="${Math.min(76, poleFndW + 8)}" height="6" fill="url(#leanHatch)" stroke="${p.inkMid}" stroke-width="0.9"/>
      ` : ''}
    `;
  };

  let frontEquipSvg = '';
  let sideEquipSvg = '';

  if (g.station_type === 'gian_2cot') {
    const topArmY = toY(g.pole_above_m - 0.35);
    const phXs = [cxFront - hvPhaseGapPx, cxFront, cxFront + hvPhaseGapPx];
    frontEquipSvg += `
      <rect x="${p1X - 16}" y="${topArmY - 4}" width="${spPx + 32}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${p1X - 16}" y="${yFco - 4}" width="${spPx + 32}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${p1X - 16}" y="${yLa - 4}" width="${spPx + 32}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${p1X - 20}" y="${yMba}" width="${spPx + 40}" height="10" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <line x1="${p1X - 18}" y1="${yMba - 44}" x2="${p2X + 18}" y2="${yMba - 44}" stroke="${p.inkMid}" stroke-width="1.1"/>
      <line x1="${p1X - 18}" y1="${yMba - 22}" x2="${p2X + 18}" y2="${yMba - 22}" stroke="${p.inkMid}" stroke-width="0.9"/>
      <line x1="${p1X - 18}" y1="${yMba - 44}" x2="${p1X - 18}" y2="${yMba}" stroke="${p.inkMid}" stroke-width="1.1"/>
      <line x1="${p2X + 18}" y1="${yMba - 44}" x2="${p2X + 18}" y2="${yMba}" stroke="${p.inkMid}" stroke-width="1.1"/>
      <line x1="${p2X + 12}" y1="${yMba}" x2="${p2X + 12}" y2="${gY}" stroke="${p.inkMid}" stroke-width="1.2"/>
      <line x1="${p2X + 24}" y1="${yMba}" x2="${p2X + 24}" y2="${gY}" stroke="${p.inkMid}" stroke-width="1.2"/>
      ${Array.from({ length: 11 }, (_, k) => `<line x1="${p2X + 12}" y1="${yMba + 14 + k * 14}" x2="${p2X + 24}" y2="${yMba + 14 + k * 14}" stroke="${p.inkMid}" stroke-width="0.9"/>`).join('')}
    `;
    phXs.forEach((px, i) => {
      const mbaBx = mbaX + (i - 1) * (mbaW * 0.28);
      frontEquipSvg += svgRibbedInsulator(px, topArmY - 4, 22, p.ink, p);
      frontEquipSvg += svgFcoSymbol(px, yFco - 4, p, false);
      frontEquipSvg += svgRibbedInsulator(px, yLa - 4, 18, isLidLa ? p.ink : p.warnAmber, p);
      frontEquipSvg += `
        <line x1="${px}" y1="${topArmY - 26}" x2="${px}" y2="${yFco - 30}" stroke="${p.hvRed}" stroke-width="1.4"/>
        <line x1="${px}" y1="${yFco + 1}" x2="${px}" y2="${yLa - 22}" stroke="${p.hvRed}" stroke-width="1.4"/>
        <path d="M${px},${yLa - 22} C${px},${(yLa + yMba) / 2} ${mbaBx},${yMba - mbaH - 42} ${mbaBx},${yMba - mbaH - 25}" fill="none" stroke="${p.hvRed}" stroke-width="1.5"/>
      `;
    });
    frontEquipSvg += svgDetailedMBA(mbaX, yMba, mbaW, mbaH, p, `${elec.mba_kva}kVA`, false, isLidLa);
    const cabX = p1X - 18;
    const cabY = toY(Math.max(g.elev_cab_m, 2.2));
    frontEquipSvg += `
      <rect x="${cabX - cabW / 2}" y="${cabY - cabH}" width="${cabW}" height="${cabH}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <line x1="${cabX}" y1="${cabY - cabH}" x2="${cabX}" y2="${cabY}" stroke="${p.inkMid}" stroke-width="1"/>
      <rect x="${cabX - cabW * 0.36}" y="${cabY - cabH * 0.78}" width="${cabW * 0.24}" height="${cabH * 0.2}" fill="none" stroke="${p.lvBlue}" stroke-width="1"/>
      <path d="M${mbaX - 12},${yMba - mbaH + 4} Q${mbaX - 30},${yMba + 22} ${cabX + 8},${cabY}" fill="none" stroke="${p.lvBlue}" stroke-width="2.2"/>
    `;
  } else if (g.station_type === 'treo_cot_doi_ngang_16m') {
    const phXs = [mbaX - hvPhaseGapPx, mbaX, mbaX + hvPhaseGapPx];
    const yUpPin = toY(Math.min(g.pole_above_m - 1.25, g.elev_fco_m + 1.45));
    const cabX = p1X - 0.62 * sc;

    frontEquipSvg += svgRibbedInsulator(p1X, poleTopY, 20, p.ink, p);
    frontEquipSvg += svgRibbedInsulator(p2X, poleTopY, 20, p.ink, p);
    frontEquipSvg += `<line x1="90" y1="${poleTopY - 20}" x2="${mbaX + 85}" y2="${poleTopY - 20}" stroke="${p.hvRed}" stroke-width="1.8"/>`;

    frontEquipSvg += `
      <rect x="${p1X - 12}" y="${yUpPin - 3}" width="${mbaX - p1X + 34}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="${p1X - 12}" y="${yFco - 4}" width="${mbaX - p1X + 34}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${p1X - 12}" y="${yLa - 3}" width="${mbaX - p1X + 34}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="${p1X - 12}" y="${yMba}" width="${mbaX - p1X + mbaW / 2 + 12}" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="${p2X + 6}" y1="${yMba + 28}" x2="${p2X + 36}" y2="${yMba + 8}" stroke="${p.ink}" stroke-width="2.4"/>
      <line x1="${p2X + 6}" y1="${yMba - mbaH * 0.72}" x2="${mbaX - mbaW / 2}" y2="${yMba - mbaH * 0.72}" stroke="${p.ink}" stroke-width="1.8"/>
      <rect x="${mbaX - 5}" y="${yMba + 9}" width="10" height="${gY - yMba + 20}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${mbaX - 20}" y="${gY}" width="40" height="30" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${mbaX - 20}" y="${gY}" width="40" height="30" fill="url(#concHatch)"/>
    `;
    phXs.forEach((px, i) => {
      const mbaBx = mbaX + (i - 1) * (mbaW * 0.28);
      frontEquipSvg += svgRibbedInsulator(px, yUpPin - 3, 14, p.ink, p);
      frontEquipSvg += svgFcoSymbol(px, yFco - 4, p, true);
      frontEquipSvg += svgRibbedInsulator(px, yLa - 3, 15, isLidLa ? p.ink : p.warnAmber, p);
      frontEquipSvg += `
        <circle cx="${px}" cy="${poleTopY - 20}" r="2.4" fill="${p.hvRed}"/>
        <line x1="${px}" y1="${poleTopY - 20}" x2="${px}" y2="${yUpPin - 17}" stroke="${p.hvRed}" stroke-width="1.2"/>
        <line x1="${px}" y1="${yUpPin - 17}" x2="${px + 10}" y2="${yFco - 30}" stroke="${p.hvRed}" stroke-width="1.2"/>
        <line x1="${px + 2}" y1="${yFco + 1}" x2="${px}" y2="${yLa - 18}" stroke="${p.hvRed}" stroke-width="1.3"/>
        <path d="M${px},${yLa - 18} Q${(px + mbaBx) / 2},${(yLa + yMba - mbaH) / 2} ${mbaBx},${yMba - mbaH - 25}" fill="none" stroke="${p.hvRed}" stroke-width="1.4"/>
      `;
    });

    frontEquipSvg += svgDetailedMBA(mbaX, yMba, mbaW, mbaH, p, `${elec.mba_kva}kVA`, false, isLidLa);
    frontEquipSvg += `
      <rect x="${cabX - cabW / 2}" y="${yCab - cabH}" width="${cabW}" height="${cabH}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <line x1="${cabX}" y1="${yCab - cabH}" x2="${cabX}" y2="${yCab}" stroke="${p.inkMid}" stroke-width="1"/>
      <line x1="${cabX + cabW / 2}" y1="${yCab - cabH * 0.2}" x2="${p1X}" y2="${yCab - cabH * 0.2}" stroke="${p.ink}" stroke-width="2"/>
      <line x1="${cabX + cabW / 2}" y1="${yCab - cabH * 0.8}" x2="${p1X}" y2="${yCab - cabH * 0.8}" stroke="${p.ink}" stroke-width="2"/>
      <path d="M${mbaX - mbaW * 0.28},${yMba - mbaH + 4} L${mbaX - mbaW * 0.35},${yMba + 12} L${cabX + 8},${yMba + 12} L${cabX + 8},${yCab + 8} L${cabX},${yCab}" fill="none" stroke="${p.lvBlue}" stroke-width="2" stroke-dasharray="5,2"/>
    `;
  } else if (g.station_type !== 'bet_kiosk') {
    const phXs = [mbaX - hvPhaseGapPx, mbaX, mbaX + hvPhaseGapPx];
    if (isDual) {
      frontEquipSvg += `
        <rect x="${p1X - 14}" y="${yLa - 3}" width="${spPx + 28}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <rect x="${p1X - 14}" y="${yFco - 3}" width="${spPx + 28}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
        <rect x="${p1X - 14}" y="${yMba}" width="${spPx + 28}" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      `;
      if (g.show_existing_tba) {
        frontEquipSvg += `<g opacity="0.58">${svgDetailedMBA(cxFront, yMba, mbaW * 0.92, mbaH * 0.94, p, 'HIỆN CÓ', false)}</g>`;
      }
    }
    frontEquipSvg += svgRibbedInsulator(p2X, poleTopY, 22, p.ink, p);
    frontEquipSvg += `
      <rect x="${p2X - 12}" y="${yLa - 4}" width="${mbaX - p2X + 38}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${p2X - 12}" y="${yFco - 4}" width="${mbaX - p2X + 36}" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="${p2X - 10}" y="${yMba}" width="${mbaX - p2X + mbaW / 2 + 12}" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="${p2X + 6}" y1="${yMba + 34}" x2="${p2X + 42}" y2="${yMba + 8}" stroke="${p.ink}" stroke-width="2.6"/>
      <line x1="${p2X + 6}" y1="${yMba - mbaH * 0.72}" x2="${mbaX - mbaW / 2}" y2="${yMba - mbaH * 0.72}" stroke="${p.ink}" stroke-width="2"/>
      <rect x="${mbaX - 14}" y="${yMba + 9}" width="28" height="${gY - yMba + 22}" fill="none" stroke="${p.ink}" stroke-width="1.5"/>
      ${Array.from({ length: 5 }, (_, k) => {
        const yy0 = yMba + 12 + (k * (gY - yMba - 16)) / 5;
        const yy1 = yMba + 12 + ((k + 1) * (gY - yMba - 16)) / 5;
        return k % 2 === 0
          ? `<line x1="${mbaX - 14}" y1="${yy0}" x2="${mbaX + 14}" y2="${yy1}" stroke="${p.inkMid}" stroke-width="1.1"/>`
          : `<line x1="${mbaX + 14}" y1="${yy0}" x2="${mbaX - 14}" y2="${yy1}" stroke="${p.inkMid}" stroke-width="1.1"/>`;
      }).join('')}
      <rect x="${mbaX - 24}" y="${gY}" width="48" height="32" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <rect x="${mbaX - 24}" y="${gY}" width="48" height="32" fill="url(#concHatch)"/>
      <rect x="${mbaX - 28}" y="${gY + 32}" width="56" height="6" fill="url(#leanHatch)" stroke="${p.inkMid}" stroke-width="0.9"/>
    `;
    frontEquipSvg += `<line x1="90" y1="${poleTopY - 22}" x2="${mbaX + 95}" y2="${poleTopY - 22}" stroke="${p.hvRed}" stroke-width="1.8"/>`;
    phXs.forEach((px, i) => {
      const mbaBx = mbaX + (i - 1) * (mbaW * 0.28);
      frontEquipSvg += svgRibbedInsulator(px, yLa - 4, 17, isLidLa ? p.ink : p.warnAmber, p);
      frontEquipSvg += svgFcoSymbol(px, yFco - 4, p, true);
      frontEquipSvg += `
        <circle cx="${px}" cy="${poleTopY - 22}" r="2.6" fill="${p.hvRed}"/>
        <line x1="${px}" y1="${poleTopY - 22}" x2="${px}" y2="${yLa - 21}" stroke="${p.hvRed}" stroke-width="1.3"/>
        <line x1="${px}" y1="${yLa - 21}" x2="${px + 10}" y2="${yFco - 30}" stroke="${p.hvRed}" stroke-width="1.3"/>
        <path d="M${px + 2},${yFco + 1} Q${(px + mbaBx) / 2},${(yFco + yMba - mbaH) / 2} ${mbaBx},${yMba - mbaH - 25}" fill="none" stroke="${p.hvRed}" stroke-width="1.4"/>
      `;
    });

    frontEquipSvg += svgDetailedMBA(mbaX, yMba, mbaW, mbaH, p, `${elec.mba_kva}kVA`, false, isLidLa);
    frontEquipSvg += `
      <rect x="${mbaX - cabW / 2}" y="${yCab - cabH}" width="${cabW}" height="${cabH}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <line x1="${mbaX}" y1="${yCab - cabH}" x2="${mbaX}" y2="${yCab}" stroke="${p.inkMid}" stroke-width="1"/>
      <rect x="${mbaX - cabW * 0.36}" y="${yCab - cabH * 0.78}" width="${cabW * 0.25}" height="${cabH * 0.18}" fill="none" stroke="${p.lvBlue}" stroke-width="0.9"/>
      <path d="M${mbaX + mbaW * 0.42},${yMba - mbaH + 4} L${mbaX + mbaW * 0.56},${yMba} L${mbaX + cabW * 0.56},${yCab + 8} L${mbaX + cabW * 0.25},${yCab}" fill="none" stroke="${p.lvBlue}" stroke-width="2" stroke-dasharray="5,2"/>
    `;
  } else {
    frontEquipSvg += `
      <rect x="${cxFront - 92}" y="${gY - 22}" width="184" height="22" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${cxFront - 92}" y="${gY - 22}" width="184" height="22" fill="url(#concHatch)"/>
      <rect x="${cxFront - 82}" y="${gY - 122}" width="164" height="100" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.8"/>
      <rect x="${cxFront - 88}" y="${gY - 130}" width="176" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="${cxFront - 28}" y1="${gY - 122}" x2="${cxFront - 28}" y2="${gY - 22}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="${cxFront + 28}" y1="${gY - 122}" x2="${cxFront + 28}" y2="${gY - 22}" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="${cxFront - 55}" y="${gY - 70}" fill="${p.ink}" font-size="10" font-weight="700" text-anchor="middle">RMU</text>
      <text x="${cxFront}" y="${gY - 70}" fill="${p.lvBlue}" font-size="11" font-weight="800" text-anchor="middle">${elec.mba_kva}kVA</text>
      <text x="${cxFront + 55}" y="${gY - 70}" fill="${p.ink}" font-size="10" font-weight="700" text-anchor="middle">HẠ ÁP</text>
    `;
  }

  sideEquipSvg = `
    ${drawPole(sidePoleX)}
    ${g.station_type !== 'bet_kiosk' ? `
      <rect x="${sidePoleX - 30}" y="${poleTopY + 2}" width="60" height="5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <polygon points="${sidePoleX - 10},${poleTopY + 2} ${sidePoleX},${poleTopY - 24} ${sidePoleX + 10},${poleTopY + 2}" fill="none" stroke="${p.ink}" stroke-width="1.2"/>
      ${svgRibbedInsulator(sidePoleX - 26, poleTopY + 2, 15, p.ink, p)}
      ${svgRibbedInsulator(sidePoleX, poleTopY - 24, 15, p.ink, p)}
      ${svgRibbedInsulator(sidePoleX + 26, poleTopY + 2, 15, p.ink, p)}
      <rect x="${sidePoleX - 10}" y="${yLa - 4}" width="26" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${svgRibbedInsulator(sidePoleX + 9, yLa - 4, 16, isLidLa ? p.ink : p.warnAmber, p)}
      <rect x="${sidePoleX - 10}" y="${yFco - 4}" width="24" height="7" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      ${svgFcoSymbol(sidePoleX + 10, yFco - 4, p, true)}
      <rect x="${sidePoleX - 20}" y="${yMba}" width="${mbaD + 22}" height="9" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      ${svgDetailedMBA(sidePoleX + 4, yMba, mbaD, mbaH, p, '', true, isLidLa)}
      <rect x="${sidePoleX + 8}" y="${yCab - cabH}" width="${cabD}" height="${cabH}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <path d="M${sidePoleX + 9},${yLa - 20} L${sidePoleX + 20},${yFco - 30} M${sidePoleX + 12},${yFco + 1} L${sidePoleX + 4},${yMba - mbaH - 25}" fill="none" stroke="${p.hvRed}" stroke-width="1.3"/>
    ` : ''}
    <text x="${sidePoleX}" y="${gY + 98}" fill="${p.ink}" font-size="11" font-weight="800" text-anchor="middle">MẶT ĐỨNG CẠNH (BÊN)</text>
  `;

  const rawElevs = [
    ...(hasCap ? [
      { y: poleTopY, txt: `+${g.pole_above_m.toFixed(2)}m Đỉnh chụp đầu cột (+${g.pole_cap_height_m.toFixed(2)}m)`, col: p.dimCyan },
      { y: poleBaseTopY, txt: `+${poleAboveBaseM.toFixed(2)}m Đỉnh BTLT (${poleLabelCode})`, col: p.inkMid },
    ] : [
      { y: poleTopY, txt: `+${g.pole_above_m.toFixed(2)}m Đỉnh cột ${poleLabelCode}`, col: p.dimCyan },
    ]),
    ...(g.station_type !== 'bet_kiosk' ? [
      { y: yLa, txt: isLidLa ? `+${g.elev_la_m.toFixed(2)}m Xà sứ trung gian` : `+${g.elev_la_m.toFixed(2)}m Xà CSV (${elec.la_code})`, col: p.warnAmber },
      { y: yFco, txt: `+${g.elev_fco_m.toFixed(2)}m Xà FCO (${elec.fco_code})`, col: p.hvRed },
    ] : []),
    { y: yMba, txt: `+${g.elev_mba_m.toFixed(2)}m MBA ${elec.mba_kva}kVA${isLidLa ? ' (+TĐ-CSV)' : ''}`, col: p.gndGreen },
    { y: yCab, txt: `+${g.elev_cab_m.toFixed(2)}m Đáy Tủ hạ áp (AT-${elec.mccb_a}A)`, col: p.lvBlue },
    { y: gY, txt: `±0.000 Mặt đất tự nhiên`, col: p.ink },
    { y: poleBotY, txt: `-${g.pole_buried_m.toFixed(2)}m Đáy móng ${g.foundation_type}`, col: p.inkMuted },
  ].sort((a, b) => a.y - b.y);
  let lastY = -999;
  const elevSvg = rawElevs.map((e) => {
    const ly = Math.max(e.y, lastY + 26);
    lastY = ly;
    return svgElevMarker(695, e.y, ly, e.txt, e.col, p);
  }).join('');

  const dimChainX = 95;
  const outerDimX = dimChainX - 24;
  const dimChain = `
    <g stroke="${p.dimCyan}" stroke-width="0.9" fill="${p.dimCyan}" font-size="10" font-weight="700">
      ${hasCap ? `
        <line x1="${dimChainX}" y1="${poleTopY}" x2="${dimChainX}" y2="${poleBaseTopY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
        <line x1="${dimChainX}" y1="${poleBaseTopY}" x2="${dimChainX}" y2="${gY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
        <line x1="${dimChainX}" y1="${gY}" x2="${dimChainX}" y2="${poleBotY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
        <line x1="${outerDimX}" y1="${poleTopY}" x2="${outerDimX}" y2="${gY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
        <line x1="${outerDimX - 6}" y1="${poleTopY}" x2="${p1X - 18}" y2="${poleTopY}" stroke-dasharray="3,2" opacity="0.5"/>
        <line x1="${dimChainX - 6}" y1="${poleBaseTopY}" x2="${p1X - 14}" y2="${poleBaseTopY}" stroke-dasharray="3,2" opacity="0.5"/>
        <line x1="${outerDimX - 6}" y1="${gY}" x2="${p1X - 18}" y2="${gY}" stroke-dasharray="3,2" opacity="0.5"/>
        <line x1="${dimChainX - 6}" y1="${poleBotY}" x2="${p1X - 42}" y2="${poleBotY}" stroke-dasharray="3,2" opacity="0.5"/>
        <text x="${dimChainX + 9}" y="${(poleTopY + poleBaseTopY) / 2 + 3}" text-anchor="start" font-size="8.6" stroke="none">Chụp ${(g.pole_cap_height_m * 1000).toFixed(0)} mm</text>
        <text x="${dimChainX - 7}" y="${(poleBaseTopY + gY) / 2}" text-anchor="middle" stroke="none" transform="rotate(-90 ${dimChainX - 7} ${(poleBaseTopY + gY) / 2})">BTLT ${(poleAboveBaseM * 1000).toFixed(0)}</text>
        <text x="${outerDimX - 8}" y="${(poleTopY + gY) / 2}" text-anchor="middle" stroke="none" transform="rotate(-90 ${outerDimX - 8} ${(poleTopY + gY) / 2})">Σ H nổi = ${(g.pole_above_m * 1000).toFixed(0)} mm</text>
        <text x="${dimChainX - 7}" y="${(gY + poleBotY) / 2}" text-anchor="middle" stroke="none" transform="rotate(-90 ${dimChainX - 7} ${(gY + poleBotY) / 2})">Chôn ${(g.pole_buried_m * 1000).toFixed(0)}</text>
      ` : `
        <line x1="${dimChainX}" y1="${poleTopY}" x2="${dimChainX}" y2="${gY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
        <line x1="${dimChainX}" y1="${gY}" x2="${dimChainX}" y2="${poleBotY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
        <line x1="${dimChainX - 8}" y1="${poleTopY}" x2="${p1X - 18}" y2="${poleTopY}" stroke-dasharray="3,2" opacity="0.5"/>
        <line x1="${dimChainX - 8}" y1="${gY}" x2="${p1X - 18}" y2="${gY}" stroke-dasharray="3,2" opacity="0.5"/>
        <line x1="${dimChainX - 8}" y1="${poleBotY}" x2="${p1X - 42}" y2="${poleBotY}" stroke-dasharray="3,2" opacity="0.5"/>
        <text x="${dimChainX - 8}" y="${(poleTopY + gY) / 2}" text-anchor="middle" stroke="none" transform="rotate(-90 ${dimChainX - 8} ${(poleTopY + gY) / 2})">H nổi = ${(g.pole_above_m * 1000).toFixed(0)} mm</text>
        <text x="${dimChainX - 8}" y="${(gY + poleBotY) / 2}" text-anchor="middle" stroke="none" transform="rotate(-90 ${dimChainX - 8} ${(gY + poleBotY) / 2})">Chôn ${(g.pole_buried_m * 1000).toFixed(0)}</text>
      `}
    </g>
  `;

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-cad-mm-per-px="${(1000 / sc).toFixed(8)}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>
    <text x="${W / 2}" y="38" fill="${p.ink}" font-size="14" font-weight="800" text-anchor="middle">MẶT ĐỨNG CHÍNH &amp; MẶT ĐỨNG CẠNH BỐ TRÍ TBA ${elec.mba_kva}kVA (${esc(vLabel)}) — PL-03</text>
    <line x1="32" y1="46" x2="${W - 32}" y2="46" stroke="${p.frame}" stroke-width="0.6" opacity="0.4"/>

    <rect x="65" y="${gY}" width="${W - 130}" height="100" fill="${p.soilBg}" opacity="${p.mode === 'bw' ? '0' : '0.45'}"/>
    <rect x="65" y="${gY}" width="${W - 130}" height="16" fill="url(#soilHatch)"/>
    <line x1="65" y1="${gY}" x2="${W - 65}" y2="${gY}" stroke="${p.frame}" stroke-width="${LW.outline}"/>

    ${g.station_type !== 'bet_kiosk' ? (
      isDual && Boolean(st.foundation_spec?.is_double)
        ? `${drawPole(p1X, false)}${drawPole(p2X, false)}
           <rect x="${cxFront - poleFndW / 2}" y="${poleBotY - fndBlockH + 2}" width="${poleFndW}" height="${fndBlockH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.4" stroke-dasharray="6,3"/>
           <rect x="${cxFront - poleFndW / 2}" y="${poleBotY - fndBlockH + 2}" width="${poleFndW}" height="${fndBlockH}" fill="url(#concHatch)"/>
           <rect x="${cxFront - poleFndW / 2 - 4}" y="${poleBotY + 2}" width="${poleFndW + 8}" height="6" fill="url(#leanHatch)" stroke="${p.inkMid}" stroke-width="0.9"/>`
        : `${drawPole(p1X, true)}${isDual ? drawPole(p2X, true) : ''}`
    ) : ''}
    ${frontEquipSvg}
    ${g.station_type !== 'bet_kiosk' ? `
      <!-- Pole diameter callouts at arm elevations (TCVN construction spec) -->
      <text x="${p1X - 18}" y="${yLa + 3}" fill="${p.inkMuted}" font-size="8.2" font-weight="700" text-anchor="end">Ø${poleDiaAt(st, g.elev_la_m)}</text>
      <text x="${p1X - 18}" y="${yFco + 3}" fill="${p.inkMuted}" font-size="8.2" font-weight="700" text-anchor="end">Ø${poleDiaAt(st, g.elev_fco_m)}</text>
      <text x="${p1X - 18}" y="${yMba + 3}" fill="${p.inkMuted}" font-size="8.2" font-weight="700" text-anchor="end">Ø${poleDiaAt(st, g.elev_mba_m)}</text>
      <!-- HV conductor sag curve -->
      <path d="M${Math.max(85, p1X - 115)},${poleTopY + 6} Q${p1X - 58},${poleTopY + 22} ${p1X},${poleTopY + 8}" fill="none" stroke="${p.hvRed}" stroke-width="1.4"/>
      <path d="M${p2X},${poleTopY + 8} Q${p2X + 58},${poleTopY + 22} ${p2X + 115},${poleTopY + 6}" fill="none" stroke="${p.hvRed}" stroke-width="1.4"/>
    ` : ''}
    ${(() => {
      // Explicit real millimeter clearance dimension chains on BV-02 Elevation
      let clrSvg = '';
      if (isDual && g.pole_spacing_m > 0) {
        clrSvg += svgDimH(p1X, p2X, poleTopY - 34, `Tim cột ${Math.round(g.pole_spacing_m * 1000)}mm`, p, -5, p.dimCyan, 8.8);
      }
      if (g.station_type !== 'bet_kiosk') {
        const refPoleX = isDual ? p2X : p1X;
        const mbaEdgeX = mbaX - mbaW / 2;
        if (clr.mba_to_pole_mm !== null && clr.mba_to_pole_mm !== undefined && g.station_type !== 'gian_2cot') {
          const okPole = clr.mba_to_pole_mm >= 70;
          const dimCol = okPole ? p.gndGreen : p.hvRed;
          const poleSurfaceX = refPoleX + ((clr.pole_r_at_mba_mm || 135) / 1000) * sc;
          const dyPole = yMba - mbaH - 36;
          clrSvg += `<line x1="${poleSurfaceX}" y1="${dyPole}" x2="${mbaEdgeX}" y2="${dyPole}" stroke="${dimCol}" stroke-width="1.2" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>`;
          clrSvg += `<line x1="${mbaEdgeX}" y1="${dyPole}" x2="${mbaEdgeX}" y2="${yMba - mbaH}" stroke="${dimCol}" stroke-width="0.7" stroke-dasharray="3,2"/>`;
          clrSvg += `<rect x="${(poleSurfaceX + mbaEdgeX) / 2 - 17}" y="${dyPole - 14}" width="34" height="11" rx="2" fill="${p.bg}" opacity="0.92"/>`;
          clrSvg += `<text x="${(poleSurfaceX + mbaEdgeX) / 2}" y="${dyPole - 5}" fill="${dimCol}" font-size="8.4" font-weight="800" text-anchor="middle">${clr.mba_to_pole_mm}mm</text>`;
        }
        if (clr.cab_to_mba_mm !== null && clr.cab_to_mba_mm !== undefined) {
          const okCab = clr.cab_to_mba_mm >= 400;
          const dimCol = okCab ? p.lvBlue : p.hvRed;
          const cabTopY = yCab - cabH;
          const dimX = (g.station_type === 'gian_2cot' ? p1X - cabW / 2 - 14 : mbaX + cabW / 2 + 12);
          clrSvg += `<line x1="${dimX}" y1="${yMba}" x2="${dimX}" y2="${cabTopY}" stroke="${dimCol}" stroke-width="1.1" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>`;
          clrSvg += `<text x="${dimX + 6}" y="${(yMba + cabTopY) / 2 + 3}" fill="${dimCol}" font-size="8.6" font-weight="800">${clr.cab_to_mba_mm}mm (${okCab ? 'ĐẠT' : '&lt;400'})</text>`;
        }
        if (clr.fco_to_mba_top_mm !== null && clr.fco_to_mba_top_mm !== undefined) {
          const dxFco = (g.station_type === 'gian_2cot' ? cxFront : mbaX) - hvPhaseGapPx;
          clrSvg += svgDimH(dxFco, dxFco + hvPhaseGapPx, yFco + 18, `Pha ${clr.hv_phase_spacing_mm || 500}mm`, p, 11, p.dimCyan, 8.2);
        }
      }
      return clrSvg;
    })()}

    <line x1="115" y1="${gY + 26}" x2="255" y2="${gY + 26}" stroke="${p.gndGreen}" stroke-width="2"/>
    ${[128, 166, 204, 242].map((rx) => `<line x1="${rx}" y1="${gY + 26}" x2="${rx}" y2="${gY + 70}" stroke="${p.gndGreen}" stroke-width="2.6"/>`).join('')}
    <rect x="112" y="${gY + 75}" width="160" height="13" rx="2" fill="${p.bg}" opacity="0.96"/>
    <text x="115" y="${gY + 85}" fill="${p.gndGreen}" font-size="9" font-weight="700">Tiếp địa ${esc(result.structural.grounding.type)}: R_tđ=${result.structural.grounding.r_total_ohm}Ω</text>

    <text x="${cxFront + 55}" y="${gY + 102}" fill="${p.ink}" font-size="11.5" font-weight="800" text-anchor="middle">MẶT ĐỨNG CHÍNH BỐ TRÍ TRẠM BIẾN ÁP</text>

    ${dimChain}
    ${elevSvg}
    ${sideEquipSvg}

    ${g.has_approach_span ? `
      <g>
        <line x1="90" y1="${poleTopY - 22}" x2="${p1X - 24}" y2="${poleTopY - 22}" stroke="${p.warnAmber}" stroke-width="2" stroke-dasharray="6,2"/>
        <rect x="${p1X - 38}" y="${poleTopY - 27}" width="24" height="10" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="1.3"/>
        <line x1="102" y1="${poleTopY - 22}" x2="112" y2="${poleTopY - 27}" stroke="${p.warnAmber}" stroke-width="1.2"/>
        <line x1="102" y1="${poleTopY - 22}" x2="112" y2="${poleTopY - 17}" stroke="${p.warnAmber}" stroke-width="1.2"/>
        <rect x="92" y="${poleTopY - 48}" width="256" height="18" rx="3" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="0.9"/>
        <text x="98" y="${poleTopY - 35}" fill="${p.warnAmber}" font-size="8.6" font-weight="800">← Từ trụ gần nhất (L=${g.approach_span_m}m): 3×${esc(g.approach_wire_code)} (${g.approach_wire_total_m}m)</text>
      </g>
    ` : ''}

    <g transform="translate(32, 704)" font-size="8.6" fill="${p.inkMid}">
      <text x="0" y="0" fill="${p.ink}" font-weight="800" font-size="9.4">GHI CHÚ KỸ THUẬT (TCVN 5408:2007 · SS400 · E42 h=6mm · BULÔNG 5.6 TCVN 1916:1995):</text>
      <text x="0" y="16">• Xà &amp; phụ kiện thép SS400 mạ kẽm nhúng nóng ≥80µm (TCVN 5408:2007). Tổng KL thép: <tspan fill="${p.ink}" font-weight="800">${Number(result.structural.total_steel_galv_kg || 0).toFixed(2).replace(/\.?0+$/, '')} kg</tspan> (Xà ${Number(result.structural.crossarm_steel_kg ?? result.structural.total_steel_galv_kg ?? 0).toFixed(2).replace(/\.?0+$/, '')} + Tiếp địa ${Number(result.structural.grounding_steel_kg ?? 0).toFixed(2).replace(/\.?0+$/, '')} kg${hasCap ? `, gồm chụp +${g.pole_cap_height_m}m` : ''}).</text>
      <text x="0" y="31">• Hàn điện que E42 (h=6mm); bulông ≥5.6 (TCVN 1916:1995). Đầu cực MBA/FCO/CSV bọc nắp chụp silicon; khoảng cách ATĐ ≥ ${elec.safety_clearance_m}m.</text>
      <text x="0" y="46">• Cáp hạ thế: ${esc(elec.lv_cable_spec)} luồn Φ105; lắp đủ biển tên trạm, biển cấm trèo &amp; biển số cột.${g.has_approach_span ? ` Nhánh rẽ L=${g.approach_span_m}m: 3×${esc(g.approach_wire_code)} (${g.approach_wire_total_m}m).` : ''}</text>
      <text x="0" y="61">• Phần móng ngầm vẽ bằng nét khuất đứt kết hợp hatch bê tông đá 2×4 &amp; bê tông lót dày 100mm (chi tiết xem tờ PL-04).</text>
    </g>

    ${cadTitleBlock(inp, `MẶT ĐỨNG BỐ TRÍ TBA ${elec.mba_kva}kVA (BỔ SUNG CT)`, 'PL-03', '1:50', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET BV-04: MẶT CẮT A-A & SƠ ĐỒ NGUYÊN LÝ TBA 3 PHA (modeled on TBA-127!)
// =========================================================================
export function renderSingleLineSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const elec = result.electrical;
  const g = result.geometry || {};
  const st = result.structural || {};
  const W = SHEET_W, H = SHEET_H;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  const outN = Math.max(2, Math.min(8, inp.outgoing_feeders || 4));
  const brA = elec.cabinet_layout?.branch_mccb_a || 250;
  const brLenM = Number(inp.lv_cable_length_m || 25);
  const brCable = brA <= 100 ? 'ABC 4×50' : (brA <= 160 ? 'ABC 4×70' : (brA <= 250 ? 'ABC 4×95' : 'CXV 4×150'));

  const outSpacing = 280 / Math.max(1, outN - 1);
  let outgoingLines = '';
  for (let i = 0; i < outN; i++) {
    const ox = 820 + i * outSpacing;
    outgoingLines += `
      <line x1="${ox}" y1="490" x2="${ox}" y2="518" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="${ox}" y1="518" x2="${ox - 10}" y2="546" stroke="${p.lvBlue}" stroke-width="2.2"/>
      <line x1="${ox}" y1="546" x2="${ox}" y2="594" stroke="${p.ink}" stroke-width="1.6"/>
      <polygon points="${ox - 4},588 ${ox + 4},588 ${ox},598" fill="${p.lvBlue}"/>
      <text x="${ox}" y="612" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">XT-${i + 1}</text>
      <text x="${ox}" y="624" fill="${p.lvBlue}" font-size="7.6" font-weight="700" text-anchor="middle">AT-${brA}A</text>
      <text x="${ox}" y="635" fill="${p.inkMuted}" font-size="7.2" text-anchor="middle">${brCable}</text>
      <text x="${ox}" y="646" fill="${p.inkMuted}" font-size="7.2" text-anchor="middle">L=${brLenM}m</text>
    `;
  }

  // Side cross-section A-A schematic (like EVNCPC TBA-127!)
  const sx = 128;
  const gY = 588;
  const sTopY = 120;
  const toSy = (m) => gY - (m / Math.max(8, g.pole_above_m || 10)) * (gY - sTopY);

  const equipTbl = svgWrappedTable(
    252,
    68,
    'BẢNG LIỆT KÊ THIẾT BỊ & THÔNG SỐ CHÍNH',
    [
      { label: 'TT', w: 28, align: 'center' },
      { label: 'Hạng mục thiết bị', w: 146, align: 'left', bold: true },
      { label: 'Mã hiệu / Quy cách', w: 162, align: 'left', color: (pl) => pl.lvBlue },
      { label: 'ĐVT', w: 38, align: 'center' },
      { label: 'SL', w: 34, align: 'center', bold: true },
    ],
    [
      ['1', 'Máy biến áp 3 pha', `${elec.mba_kva}kVA — ${vLabel} (${elec.vector_group})`, 'Máy', '1'],
      ['2', 'Cầu chì tự rơi', `${elec.fco_code} / dây ${elec.fuse_code}`, 'Bộ', '3'],
      ['3', 'Chống sét van TA', `${elec.la_code}${elec.la_mount === 'mba_lid' ? ' (nắp MBA)' : ''}`, 'Cái', '3'],
      ['4', 'Chống sét hạ áp', 'SPD 0,4kV (cấp II, In=20kA)', 'Bộ', '1'],
      ['5', 'Tủ điện hạ thế 3P', `KT (${elec.cabinet_size_mm}) mm, IP55`, 'Tủ', '1'],
      ['6', 'Áptômát tổng 3P', `AT-${elec.mccb_a}A (Isc=${elec.i_sc_lv_ka}kA)`, 'Cái', '1'],
      ['7', 'Biến dòng đo đếm', `TI ${elec.ti_ratio} cấp 0,5`, 'Cái', '3'],
      ['8', 'Công tơ đo đếm', 'Công tơ điện tử 3P + RF-Spider', 'Cái', '1'],
      ['9', 'Cáp trung áp', elec.hv_cable_spec, 'm', '21'],
      ['10', 'Cáp tổng hạ thế', elec.lv_cable_spec, 'm', String((elec.lv_total_cores || 4) * 8)],
      ['11', 'Thanh cái đồng 0,4kV', `${elec.busbar_spec} (Vàng-Xanh-Đỏ-Đen)`, 'Bộ', '1'],
      ['12', 'Áptômát nhánh + Cáp', `AT-${brA}A · ${brCable} (L=${brLenM}m/lộ)`, 'Lộ', String(outN)],
      ['13', 'Dòng I1 / I2 / Imax', `${elec.i1_dm_a}A / ${elec.i2_dm_a}A / ${elec.i2_max_overload_a}A`, '—', '—'],
      ['14', 'Tổn hao QĐ 178', `Po=${elec.po_w}W · Pk=${elec.pk_w}W · Uk=${elec.uk_pct}%`, '—', '—'],
    ],
    p,
    { fontSize: 8.1, headFs: 8.0, minRowH: 19, headH: 24 }
  );

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${svgSheetFrame(p, `MẶT CẮT A-A & SƠ ĐỒ NGUYÊN LÝ TBA 3 PHA ${elec.mba_kva}kVA (${vLabel})`, 'BV-04', W, H)}

    <!-- Left: Substation Cross-Section A-A (matching EVNCPC TBA-127!) -->
    <g font-family="'Segoe UI', Arial, sans-serif">
      <text x="${sx}" y="76" fill="${p.ink}" font-size="9.6" font-weight="800" text-anchor="middle">MẶT CẮT A-A</text>
      <polygon points="${sx - 6},${sTopY} ${sx + 6},${sTopY} ${sx + 13},${gY + 26} ${sx - 13},${gY + 26}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <line x1="${sx}" y1="${sTopY - 12}" x2="${sx}" y2="${gY + 34}" stroke="${p.inkMuted}" stroke-width="${LW.center}" stroke-dasharray="10,3,2,3"/>
      <line x1="56" y1="${gY}" x2="210" y2="${gY}" stroke="${p.frame}" stroke-width="1.8"/>
      <rect x="56" y="${gY}" width="154" height="10" fill="url(#soilHatch)"/>
      <!-- Crossarms & Equipment on section -->
      <line x1="${sx - 26}" y1="${toSy(g.elev_la_m)}" x2="${sx + 26}" y2="${toSy(g.elev_la_m)}" stroke="${p.ink}" stroke-width="3"/>
      <line x1="${sx - 22}" y1="${toSy(g.elev_fco_m)}" x2="${sx + 22}" y2="${toSy(g.elev_fco_m)}" stroke="${p.ink}" stroke-width="3"/>
      <rect x="${sx + 14}" y="${toSy(g.elev_mba_m) - 42}" width="40" height="42" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="${LW.outline}"/>
      <rect x="${sx + 12}" y="${toSy(g.elev_cab_m) - 46}" width="24" height="46" fill="${p.cabFill}" stroke="${p.lvBlue}" stroke-width="${LW.visible}"/>
      <!-- Elevation markers -->
      ${[
        [g.pole_above_m, `${Number(g.pole_above_m || 10).toFixed(2)}`],
        [g.elev_la_m, `CSV ${Number(g.elev_la_m || 9).toFixed(2)}`],
        [g.elev_fco_m, `FCO ${Number(g.elev_fco_m || 8).toFixed(2)}`],
        [g.elev_mba_m, `MBA ${Number(g.elev_mba_m || 4).toFixed(2)}`],
        [g.elev_cab_m, `TỦ ${Number(g.elev_cab_m || 1.4).toFixed(2)}`],
        [0, '±0.00'],
      ].map(([m, txt]) => {
        const yy = toSy(m);
        return `<line x1="46" y1="${yy}" x2="${sx - 14}" y2="${yy}" stroke="${p.dimCyan}" stroke-width="0.6" stroke-dasharray="3,2"/>
          <text x="48" y="${yy - 3}" fill="${p.ink}" font-size="7.8" font-weight="700">${esc(txt)}</text>`;
      }).join('')}
      <!-- Grounding arrow down to earth -->
      <line x1="${sx - 10}" y1="${toSy(g.elev_la_m)}" x2="${sx - 10}" y2="${gY + 18}" stroke="${p.gndGreen}" stroke-width="1.4" stroke-dasharray="4,2"/>
      <text x="${sx}" y="${gY + 46}" fill="${p.inkMuted}" font-size="7.8" font-weight="700" text-anchor="middle">R_tđ = ${st.grounding?.r_total_ohm ?? 3.96} Ω</text>
    </g>

    <!-- Middle: Wrapped Equipment Schedule -->
    ${equipTbl.svg}

    <!-- Right: Crisp 3-Phase IEC Single-Line Diagram -->
    <line x1="780" y1="88" x2="1140" y2="88" stroke="${p.hvRed}" stroke-width="3.6"/>
    <text x="960" y="72" fill="${p.hvRed}" font-size="11.2" font-weight="800" text-anchor="middle">ĐƯỜNG DÂY ${esc(vLabel)} — XT ${esc(inp.feeder_name)}</text>
    <circle cx="960" cy="88" r="4.5" fill="${p.hvRed}"/>
    <line x1="960" y1="88" x2="960" y2="174" stroke="${p.hvRed}" stroke-width="2.2"/>

    <!-- HV Surge Arrester LA -->
    <line x1="960" y1="130" x2="1032" y2="130" stroke="${p.warnAmber}" stroke-width="2.0"/>
    <rect x="1032" y="117" width="46" height="26" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="1.8"/>
    <line x1="1040" y1="130" x2="1070" y2="130" stroke="${p.warnAmber}" stroke-width="1.8"/>
    <line x1="1078" y1="130" x2="1102" y2="130" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <line x1="1102" y1="118" x2="1102" y2="142" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <line x1="1107" y1="122" x2="1107" y2="138" stroke="${p.gndGreen}" stroke-width="1.5"/>
    <text x="1116" y="134" fill="${p.ink}" font-size="9.2" font-weight="700">${esc(elec.la_code)}</text>

    <!-- FCO -->
    <circle cx="960" cy="174" r="3.5" fill="${p.hvRed}"/>
    <line x1="960" y1="174" x2="940" y2="224" stroke="${p.hvRed}" stroke-width="2.6"/>
    <rect x="942" y="187" width="11" height="22" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6" transform="rotate(21 948 198)"/>
    <circle cx="960" cy="224" r="3.5" fill="${p.hvRed}"/>
    <line x1="960" y1="224" x2="960" y2="266" stroke="${p.hvRed}" stroke-width="2.2"/>
    <text x="1010" y="203" fill="${p.ink}" font-size="9.2" font-weight="700">${esc(elec.fco_code)} (${esc(elec.fuse_code)})</text>

    <!-- Transformer + Neutral Grounding -->
    <circle cx="960" cy="296" r="30" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="2.2"/>
    <polygon points="960,275 945,306 975,306" fill="none" stroke="${p.hvRed}" stroke-width="2"/>
    <circle cx="960" cy="336" r="30" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="2.2"/>
    <line x1="960" y1="336" x2="960" y2="354" stroke="${p.lvBlue}" stroke-width="2"/>
    <line x1="960" y1="336" x2="946" y2="324" stroke="${p.lvBlue}" stroke-width="2"/>
    <line x1="960" y1="336" x2="974" y2="324" stroke="${p.lvBlue}" stroke-width="2"/>
    <!-- Neutral earth symbol -->
    <line x1="990" y1="336" x2="1032" y2="336" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <line x1="1032" y1="336" x2="1032" y2="358" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <line x1="1021" y1="358" x2="1043" y2="358" stroke="${p.gndGreen}" stroke-width="2"/>
    <line x1="1025" y1="364" x2="1039" y2="364" stroke="${p.gndGreen}" stroke-width="1.6"/>
    <text x="1050" y="340" fill="${p.gndGreen}" font-size="8.2" font-weight="700">Tiếp địa trung tính N</text>
    <text x="1020" y="294" fill="${p.ink}" font-size="10.2" font-weight="800">MBA ${elec.mba_kva} kVA</text>
    <text x="1020" y="310" fill="${p.inkMid}" font-size="8.6">${esc(vLabel)} · ${esc(elec.vector_group)}</text>

    <!-- LV Cabinet Dashed Scope -->
    <rect x="752" y="382" width="490" height="278" fill="none" stroke="${p.inkMuted}" stroke-dasharray="7,4" stroke-width="1.2"/>
    <text x="764" y="399" fill="${p.inkMuted}" font-size="8.6" font-weight="700">TỦ ĐIỆN HẠ THẾ ${elec.mba_kva}kVA (${esc(elec.cabinet_size_mm)} mm)</text>

    <!-- CT + kWh Metering Circuit -->
    <line x1="960" y1="366" x2="960" y2="444" stroke="${p.lvBlue}" stroke-width="2.4"/>
    <rect x="778" y="416" width="54" height="34" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.8"/>
    <text x="805" y="438" fill="${p.lvBlue}" font-size="12" font-weight="800" text-anchor="middle">Wh</text>
    <line x1="832" y1="433" x2="946" y2="433" stroke="${p.inkMuted}" stroke-dasharray="3,2"/>
    <circle cx="960" cy="424" r="9" fill="none" stroke="${p.warnAmber}" stroke-width="1.8"/>
    <circle cx="960" cy="436" r="9" fill="none" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <text x="980" y="432" fill="${p.ink}" font-size="8.5" font-weight="700">03×TI ${esc(elec.ti_ratio)} + Công tơ 3P (mạch đo đếm)</text>

    <!-- Main MCCB -->
    <line x1="960" y1="444" x2="946" y2="474" stroke="${p.ink}" stroke-width="2.8"/>
    <line x1="960" y1="474" x2="960" y2="490" stroke="${p.lvBlue}" stroke-width="2.4"/>
    <text x="980" y="468" fill="${p.ink}" font-size="9.0" font-weight="800">AT tổng ${elec.mccb_a}A</text>

    <!-- LV SPD Surge Arrester on Busbar -->
    <line x1="1120" y1="490" x2="1120" y2="516" stroke="${p.warnAmber}" stroke-width="1.6"/>
    <rect x="1106" y="516" width="28" height="20" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="1.4"/>
    <text x="1120" y="530" fill="${p.warnAmber}" font-size="7.4" font-weight="800" text-anchor="middle">SPD</text>
    <line x1="1120" y1="536" x2="1120" y2="554" stroke="${p.gndGreen}" stroke-width="1.6"/>
    <line x1="1110" y1="554" x2="1130" y2="554" stroke="${p.gndGreen}" stroke-width="1.6"/>
    <text x="1142" y="532" fill="${p.inkMuted}" font-size="7.6" font-weight="700">Chống sét HT 0,4kV</text>

    <!-- Main Busbar + Outgoing Feeders -->
    <line x1="784" y1="490" x2="1160" y2="490" stroke="${p.lvBlue}" stroke-width="4"/>
    <text x="1168" y="494" fill="${p.lvBlue}" font-size="8.6" font-weight="800">${esc(elec.busbar_spec)}</text>
    ${outgoingLines}

    ${svgNotesBox(42, 682, 682, 'GHI CHÚ SƠ ĐỒ NGUYÊN LÝ & ĐO ĐẾM:', [
      '1. Nối đất trung tính hạ thế (N) của MBA, chống sét van trung/hạ áp và vỏ tủ điện chung vào hệ thống tiếp địa trạm (R_tđ ≤ 4 Ω).',
      '2. Mạch đo đếm gián tiếp 3 pha 4 dây qua 03 TI cấp chính xác 0,5; dây dòng 2,5 mm² & dây áp 1,5 mm² bọc màu pha chuẩn EVN.',
      '3. Các xuất tuyến hạ thế bảo vệ bằng MCCB nhánh đúng dòng định mức từng lộ; lắp đầy đủ biển báo an toàn & sơ đồ cửa tủ.',
      '4. Đảm bảo tiêu chuẩn TCCS 01:2023/EVN, QĐ 178/QĐ-HĐTV EVNCPC và QCVN 26:2025/BCT.',
    ], p, 96, 8.2).svg}

    ${cadTitleBlock(inp, `MẶT CẮT A-A & SƠ ĐỒ NGUYÊN LÝ TBA ${elec.mba_kva}kVA`, 'BV-04', 'KTL', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET BV-04: MẶT BẰNG TIẾP ĐỊA, CHI TIẾT RÃNH/MỐI HÀN/KHUY & BẢNG KÊ KHỐI LƯỢNG
// (EXACT AUTOCAD ENGINEERING DETAIL MATCHING BAN-VE.pdf PAGE 13 — RL-40 / LR / RL-4C!)
// =========================================================================
export function renderGroundingSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const gr = result.structural.grounding;
  const inp = result.inputs;
  const W = 1320, H = 840;

  const isRL40 = gr.type === 'RL-40';
  const isShared = gr.type === 'SHARED';
  const rodCount = isShared ? 6 : Math.max(4, gr.rod_count || 6);
  const rodLenM = gr.rod_len_m || (isRL40 || gr.type === 'RL-4C' ? 2.0 : 2.5);
  const rodLenMm = Math.round(rodLenM * 1000);
  const spacingM = gr.rod_spacing_m || (isRL40 ? 3.0 : (gr.type === 'RL-4C' ? 4.0 : 5.0));
  const wireLenM = isShared ? 25 : (gr.wire_len_m || (rodCount - 1) * spacingM);
  const excM3 = isShared ? 0 : (gr.excavation_m3 || +(rodCount * 1.45).toFixed(2));

  // Real EVNCPC unit weights: L63x63x6 = 5.72 kg/m -> 2.0m = 11.44 kg, 2.5m = 14.30 kg; Φ12 = 0.888 kg/m
  const rodUnitKg = +(5.72 * rodLenM).toFixed(2);
  const rodTotKg = +(rodUnitKg * rodCount).toFixed(2);
  const wireTotKg = +(0.888 * wireLenM).toFixed(2);
  const rootWireTotKg = 5.33; // 2 dây Φ12 dài 3m (2.665 kg/dây)
  const khuyTotKg = 0.26;
  const boltTotKg = 0.14;
  const weldKg = isRL40 ? 4.00 : 1.20;
  const grandTotalKg = isShared ? 0 : (gr.steel_kg || +(rodTotKg + wireTotKg + rootWireTotKg + khuyTotKg + boltTotKg + weldKg).toFixed(2));

  const f2 = (v) => Number(v).toFixed(2).replace('.', ',');

  // Top Plan View Geometry (MẶT BẰNG BỐ TRÍ TIẾP ĐỊA)
  let planSvg = '';
  const planX0 = 128, planX1 = 1228;
  if (isRL40) {
    // 2 parallel rows x 20 L-angle rods (57m x 4m, 3m spacing — exact BAN-VE.pdf p13!)
    const rowCols = 20;
    const dx = (planX1 - planX0) / (rowCols - 1);
    const yRow2 = 126, yRow1 = 216;
    planSvg += `
      <!-- Outer 2-row earthing loop -->
      <rect x="${planX0}" y="${yRow2}" width="${planX1 - planX0}" height="${yRow1 - yRow2}" fill="none" stroke="${p.ink}" stroke-width="1.6"/>
      <!-- Row labels ① and ② -->
      <circle cx="72" cy="${yRow2}" r="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="72" y="${yRow2 + 3.5}" fill="${p.ink}" font-size="10" font-weight="800" text-anchor="middle">2</text>
      <circle cx="72" cy="${yRow1}" r="10" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="72" y="${yRow1 + 3.5}" fill="${p.ink}" font-size="10" font-weight="800" text-anchor="middle">1</text>
      ${svgDimV(104, yRow2, yRow1, '4m', p)}
      ${svgDimH(planX0, planX1, 96, '57m', p, -5)}
      ${svgDimH(planX0 + 9 * dx, planX0 + 10 * dx, 114, '3m', p, -4)}
      <line x1="${planX0}" y1="92" x2="${planX0}" y2="${yRow2}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="3,2"/>
      <line x1="${planX1}" y1="92" x2="${planX1}" y2="${yRow2}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="3,2"/>
    `;
    for (let i = 0; i < rowCols; i++) {
      const rx = planX0 + i * dx;
      // L-angle rod symbol ┌ on both rows + numbered bubble below row 1
      planSvg += `
        <polyline points="${rx},${yRow2 + 12} ${rx},${yRow2} ${rx + 10},${yRow2}" fill="none" stroke="${p.gndGreen}" stroke-width="2.6"/>
        <polyline points="${rx},${yRow1 + 12} ${rx},${yRow1} ${rx + 10},${yRow1}" fill="none" stroke="${p.gndGreen}" stroke-width="2.6"/>
        <circle cx="${rx}" cy="${yRow1 + 32}" r="9.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.9"/>
        <text x="${rx}" y="${yRow1 + 35.5}" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle">${i + 1}</text>
      `;
    }
    // CỘT TBA circle at center + detail callout circle A
    const poleCx = planX0 + 9.5 * dx;
    planSvg += `
      <circle cx="${poleCx}" cy="${yRow1 + 22}" r="14" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="${poleCx}" y1="${yRow1 + 8}" x2="${poleCx}" y2="${yRow1}" stroke="${p.hvRed}" stroke-width="2"/>
      <circle cx="${poleCx + 24}" cy="${yRow1 + 14}" r="9" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
      <text x="${poleCx + 24}" y="${yRow1 + 17.5}" fill="${p.hvRed}" font-size="9.5" font-weight="800" text-anchor="middle">A</text>
      <text x="${poleCx}" y="${yRow1 + 52}" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">CỘT TBA</text>
    `;
  } else {
    // Single-row L63x63x6 earthing grid (LR-6 / LR-8 / LR-10 / LR-12 / RL-4C)
    const nShow = Math.max(4, rodCount);
    const dx = (planX1 - planX0) / (nShow - 1);
    const yRow = 178;
    const totalLenM = ((nShow - 1) * spacingM).toFixed(0);
    planSvg += `
      <line x1="${planX0}" y1="${yRow}" x2="${planX1}" y2="${yRow}" stroke="${p.ink}" stroke-width="2"/>
      ${svgDimH(planX0, planX1, 122, `${totalLenM}m (${nShow} cọc L63×63×6 dài ${rodLenM}m)`, p, -6)}
      ${svgDimH(planX0, planX0 + dx, 148, `${spacingM}m`, p, -5)}
      <line x1="${planX0}" y1="118" x2="${planX0}" y2="${yRow}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="3,2"/>
      <line x1="${planX1}" y1="118" x2="${planX1}" y2="${yRow}" stroke="${p.dimCyan}" stroke-width="0.7" stroke-dasharray="3,2"/>
    `;
    for (let i = 0; i < nShow; i++) {
      const rx = planX0 + i * dx;
      planSvg += `
        <polyline points="${rx},${yRow + 15} ${rx},${yRow} ${rx + 14},${yRow}" fill="none" stroke="${p.gndGreen}" stroke-width="3"/>
        <circle cx="${rx}" cy="${yRow + 36}" r="10.5" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
        <text x="${rx}" y="${yRow + 39.5}" fill="${p.ink}" font-size="9.5" font-weight="800" text-anchor="middle">${i + 1}</text>
      `;
    }
    const poleCx = planX0 + Math.floor(nShow / 2) * dx - dx * 0.45;
    const isDualSt = result.geometry?.station_type === 'treo_2cot_hinh2' || result.geometry?.station_type === 'gian_2cot' || result.geometry?.station_type === 'treo_cot_doi_ngang_16m';
    const isKioskSt = result.geometry?.station_type === 'bet_kiosk';
    const spPlanPx = isDualSt ? Math.min(82, Math.max(46, (result.geometry?.pole_spacing_m || 2.0) * 28)) : 0;
    const pLeftX = isDualSt ? poleCx - spPlanPx / 2 : poleCx;
    const pRightX = isDualSt ? poleCx + spPlanPx / 2 : poleCx;
    planSvg += `
      <!-- Line direction arrow & station equipment footprint matched to BV-02 -->
      <line x1="${pLeftX - 58}" y1="${yRow + 36}" x2="${pRightX + 58}" y2="${yRow + 36}" stroke="${p.hvRed}" stroke-width="0.9" stroke-dasharray="8,3,2,3" opacity="0.75"/>
      <polygon points="${pRightX + 62},${yRow + 36} ${pRightX + 52},${yRow + 32} ${pRightX + 52},${yRow + 40}" fill="${p.hvRed}"/>
      <text x="${pRightX + 68}" y="${yRow + 25}" fill="${p.hvRed}" font-size="8.0" font-weight="700">Hướng tuyến ĐD</text>
      ${isKioskSt ? `
        <rect x="${poleCx - 44}" y="${yRow + 20}" width="88" height="32" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.5"/>
        <text x="${poleCx}" y="${yRow + 39}" fill="${p.ink}" font-size="8.4" font-weight="800" text-anchor="middle">TRẠM KIOSK</text>
        <line x1="${poleCx}" y1="${yRow + 20}" x2="${poleCx}" y2="${yRow}" stroke="${p.hvRed}" stroke-width="2.0"/>
      ` : isDualSt ? `
        <circle cx="${pLeftX}" cy="${yRow + 36}" r="12" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
        <circle cx="${pRightX}" cy="${yRow + 36}" r="12" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
        <rect x="${pRightX + 14}" y="${yRow + 24}" width="26" height="24" rx="2" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <text x="${pRightX + 27}" y="${yRow + 39}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">MBA</text>
        <rect x="${poleCx - 16}" y="${yRow + 51}" width="32" height="10" fill="${p.cabFill}" stroke="${p.lvBlue}" stroke-width="1.1"/>
        <text x="${poleCx}" y="${yRow + 72}" fill="${p.ink}" font-size="9.2" font-weight="800" text-anchor="middle">2 CỘT TBA + MBA + TỦ HT</text>
        <line x1="${pLeftX}" y1="${yRow + 24}" x2="${pLeftX}" y2="${yRow}" stroke="${p.hvRed}" stroke-width="2.0"/>
        <line x1="${pRightX}" y1="${yRow + 24}" x2="${pRightX}" y2="${yRow}" stroke="${p.hvRed}" stroke-width="2.0"/>
      ` : `
        <circle cx="${poleCx}" cy="${yRow + 36}" r="14" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
        <rect x="${poleCx + 16}" y="${yRow + 24}" width="26" height="24" rx="2" fill="${p.mbaFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <text x="${poleCx + 29}" y="${yRow + 39}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">MBA</text>
        <line x1="${poleCx}" y1="${yRow + 22}" x2="${poleCx}" y2="${yRow}" stroke="${p.hvRed}" stroke-width="2.2"/>
        <text x="${poleCx}" y="${yRow + 68}" fill="${p.ink}" font-size="9.5" font-weight="800" text-anchor="middle">CỘT TBA + MBA</text>
      `}
      <circle cx="${pLeftX - 24}" cy="${yRow + 15}" r="9" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
      <text x="${pLeftX - 24}" y="${yRow + 18.5}" fill="${p.hvRed}" font-size="9" font-weight="800" text-anchor="middle">B</text>
      <circle cx="${planX0 + dx + 22}" cy="${yRow + 14}" r="9" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
      <text x="${planX0 + dx + 22}" y="${yRow + 17.5}" fill="${p.hvRed}" font-size="9" font-weight="800" text-anchor="middle">A</text>
    `;
  }

  // Exact 10-row EVNCPC Earthing Material BOM Table (matching BAN-VE.pdf p13!)
  const matRows = [
    ['1', `Cọc tiếp địa mạ kẽm - ${rodLenM}m`, 'L63x63x6', 'Cọc', isShared ? '0' : String(rodCount), f2(rodUnitKg), isShared ? '0,00' : f2(rodTotKg)],
    ['2', 'Dây nối cọc tiếp địa (mạ kẽm)', 'Φ12', 'm', isShared ? '0' : String(wireLenM), '0,888', isShared ? '0,00' : f2(wireTotKg)],
    ['3', 'Dây nối tiếp địa gốc (mạ kẽm)', 'Φ12 - 3000', 'dây', '2', '2,665', f2(rootWireTotKg)],
    ['4', 'Ống nhựa bảo vệ HDPE Φ20', 'Φ20', 'm', '2', '-', '-'],
    ['5', 'Khuy nối đất', '-4x40-100', 'Tấm', '2', '0,13', f2(khuyTotKg)],
    ['6', 'Bu lông, êcu, vòng đệm', 'M16-50', 'Bộ', '1', '0,14', f2(boltTotKg)],
    ['7', 'Que hàn điện E42 (h = 6mm)', 'E42', 'kg', '-', '-', f2(weldKg)],
    ['8', 'Kẹp cáp sắt nối tiếp địa', 'Kẹp sắt', 'Cái', '2', '-', '-'],
    ['9', 'Khối lượng đất đào rãnh tiếp địa', 'Rộng 0,4×0,8m', 'm³', f2(excM3), '-', '-'],
    ['10', 'Khối lượng đất đắp đầm chặt', 'K ≥ 0,85', 'm³', f2(excM3), '-', '-'],
  ];

  const gridTotalMm = isRL40 ? 57000 : ((Math.max(4, rodCount) - 1) * spacingM * 1000);
  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-cad-mm-per-px="${(gridTotalMm / (planX1 - planX0)).toFixed(8)}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <!-- Top Header & Calculation Badge -->
    <text x="${W / 2}" y="52" fill="${p.ink}" font-size="14.5" font-weight="800" text-anchor="middle">MẶT BẰNG BỐ TRÍ TIẾP ĐỊA (${esc(gr.type)}) — CHI TIẾT A/B &amp; BẢNG KÊ VẬT LIỆU (BV-05)</text>
    <text x="${W / 2}" y="72" fill="${gr.passed ? p.gndGreen : p.hvRed}" font-size="11" font-weight="800" text-anchor="middle">
      Tính toán (TCVN 9358): ρ = ${inp.soil_resistivity} Ω·m | K_mùa = 1,3 | R_1 cọc = ${gr.r_single_rod} Ω | R_tđ = ${gr.r_total_ohm} Ω (Yêu cầu ≤ 4,0 Ω — ${gr.passed ? 'ĐẠT' : 'KHÔNG ĐẠT'})
    </text>

    <!-- 1. MẶT BẰNG BỐ TRÍ TIẾP ĐỊA (TOP HALF) -->
    ${planSvg}

    <!-- =============================================================== -->
    <!-- 2. CHI TIẾT CÁCH ĐẤU NỐI TIẾP ĐỊA (BOTTOM LEFT: x=38..580)      -->
    <!-- =============================================================== -->
    <!-- Detail B: Dây nối tiếp địa gốc luồn ống nhựa HDPE Φ20 tại chân cột -->
    <g transform="translate(46, 306)">
      <text x="115" y="12" fill="${p.dimCyan}" font-size="9.8" font-weight="800" text-anchor="middle">CHI TIẾT B: DÂY GỐC LUỒN HDPE Φ20</text>
      <!-- Pole + concrete collar + soil hatch -->
      <rect x="78" y="24" width="26" height="90" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <polygon points="48,114 78,86 104,86 134,114" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <polygon points="48,114 78,86 104,86 134,114" fill="url(#concHatch)"/>
      <line x1="20" y1="114" x2="215" y2="114" stroke="${p.frame}" stroke-width="1.8"/>
      <rect x="20" y="114" width="195" height="10" fill="url(#soilHatch)"/>
      <!-- Vertical ground wire inside HDPE Φ20 pipe along pole down to horizontal tie wire -->
      <rect x="104" y="42" width="6" height="72" fill="${p.lvBlue}" stroke="${p.ink}" stroke-width="0.8"/>
      <line x1="107" y1="26" x2="107" y2="152" stroke="${p.gndGreen}" stroke-width="2.2"/>
      <!-- Buried horizontal Φ12 wire + 3 vertical rods -->
      <line x1="22" y1="152" x2="215" y2="152" stroke="${p.ink}" stroke-width="2.2"/>
      ${[54, 107, 168].map((rx) => `<line x1="${rx}" y1="152" x2="${rx}" y2="192" stroke="${p.gndGreen}" stroke-width="2.6"/>`).join('')}
      <circle cx="107" cy="152" r="4" fill="${p.hvRed}"/>
      <text x="164" y="142" fill="${p.ink}" font-size="8.8" font-weight="700">Dây nối Φ12 mạ kẽm</text>
      <text x="128" y="68" fill="${p.lvBlue}" font-size="8.5" font-weight="700">← Ống HDPE Φ20</text>
    </g>

    <!-- Detail B: Mặt cắt Rãnh tiếp địa (400 x 800mm — TL 1:25 + CAD break for rod) -->
    <g transform="translate(60, 494)">
      ${(() => {
        const sTr = 0.11; // 1 px = 9.09 mm uniform on both X & Y!
        const wTr = Math.round(400 * sTr); // 44 px
        const dTr = Math.round(800 * sTr); // 88 px
        const x0 = 66, y0 = 32;
        const rodTopY = y0 + dTr - 6;
        const rodBotY = y0 + dTr + 56;
        return `
          <text x="86" y="12" fill="${p.dimCyan}" font-size="9.8" font-weight="800" text-anchor="middle">MẶT CẮT RÃNH TIẾP ĐỊA (TL 1:25)</text>
          <line x1="12" y1="${y0}" x2="164" y2="${y0}" stroke="${p.frame}" stroke-width="1.8"/>
          <rect x="12" y="${y0}" width="${x0 - 12}" height="10" fill="url(#soilHatch)"/>
          <rect x="${x0 + wTr}" y="${y0}" width="${164 - (x0 + wTr)}" height="10" fill="url(#soilHatch)"/>
          <!-- Excavated trench 400 x 800 true 1:2 ratio -->
          <polyline points="${x0},${y0} ${x0},${y0 + dTr} ${x0 + wTr},${y0 + dTr} ${x0 + wTr},${y0}" fill="${p.soilBg}" stroke="${p.ink}" stroke-width="1.3"/>
          <!-- Driven L63x63x6 rod with CAD break-line for long length -->
          <rect x="${x0 + wTr / 2 - 3}" y="${rodTopY}" width="6" height="24" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="1"/>
          <polyline points="${x0 + wTr / 2 - 7},${rodTopY + 26} ${x0 + wTr / 2},${rodTopY + 22} ${x0 + wTr / 2 + 7},${rodTopY + 30} ${x0 + wTr / 2 + 11},${rodTopY + 26}" fill="none" stroke="${p.ink}" stroke-width="1"/>
          <rect x="${x0 + wTr / 2 - 3}" y="${rodTopY + 32}" width="6" height="24" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="1"/>
          <polygon points="${x0 + wTr / 2 - 3},${rodBotY} ${x0 + wTr / 2 + 3},${rodBotY} ${x0 + wTr / 2},${rodBotY + 8}" fill="${p.gndGreen}"/>
          <circle cx="${x0 + wTr / 2}" cy="${y0 + dTr}" r="4" fill="${p.hvRed}"/>
          ${svgDimH(x0, x0 + wTr, y0 - 10, '400', p, -4)}
          ${svgDimV(38, y0, y0 + dTr, '800', p)}
          ${svgDimV(38, y0 + dTr, rodBotY, String(rodLenMm), p)}
          <text x="${x0 + wTr / 2 + 14}" y="${rodTopY + 22}" fill="${p.gndGreen}" font-size="8.6" font-weight="700">Cọc L63×63×6</text>
          <text x="${x0 + wTr / 2 + 14}" y="${rodTopY + 35}" fill="${p.inkMuted}" font-size="8.2">dài ${rodLenMm}mm</text>
        `;
      })()}
    </g>

    <!-- Detail C: Mối nối tiếp địa & Khai triển A (Hàn điện h = 6mm, chồng 100mm) -->
    <g transform="translate(314, 306)">
      <text x="125" y="12" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">MỐI NỐI TIẾP ĐỊA (CHỒNG 100mm)</text>
      <!-- Overlap weld of 2 Φ12 horizontal rods -->
      <line x1="45" y1="48" x2="170" y2="48" stroke="${p.ink}" stroke-width="3.2"/>
      <line x1="92" y1="53" x2="215" y2="53" stroke="${p.ink}" stroke-width="3.2"/>
      <rect x="92" y="45" width="78" height="11" fill="none" stroke="${p.hvRed}" stroke-width="1.2" stroke-dasharray="3,2"/>
      ${svgDimH(92, 170, 34, '100', p, -4)}
      ${svgWeldSymbol(131, 50, 'h=6 E42', p, 1)}
      <text x="131" y="74" fill="${p.hvRed}" font-size="8.8" font-weight="700" text-anchor="middle">Hàn điện 2 bên h = 6mm</text>

      <!-- Khai triển A (T-weld rod head + Φ12 tie wire) -->
      <g transform="translate(0, 108)">
        <text x="125" y="12" fill="${p.dimCyan}" font-size="9.8" font-weight="800" text-anchor="middle">CHI TIẾT A (HÀN ĐẦU CỌC L63×6)</text>
        <line x1="34" y1="54" x2="225" y2="54" stroke="${p.ink}" stroke-width="3.2"/>
        <!-- Bent L-rod head welded along 100mm -->
        <polyline points="122,134 122,60 184,60" fill="none" stroke="${p.gndGreen}" stroke-width="4.5"/>
        <rect x="122" y="51" width="62" height="12" fill="none" stroke="${p.hvRed}" stroke-width="1.2"/>
        ${svgDimH(122, 184, 38, '100', p, -4)}
        ${svgWeldSymbol(153, 56, 'h=6 E42', p, 1)}
        <text x="112" y="88" fill="${p.hvRed}" font-size="8.4" font-weight="800" text-anchor="end">Hàn điện h = 6mm</text>
        <text x="112" y="102" fill="${p.inkMuted}" font-size="7.9" text-anchor="end">(Quét bitum chống rỉ)</text>
        <text x="195" y="42" fill="${p.ink}" font-size="8.5" font-weight="700">Dây nối Φ12</text>
      </g>

      <!-- Detail D: Dây nối tiếp địa gốc (Khuy nối đất -4x40-100 + Lỗ Φ18) -->
      <g transform="translate(0, 294)">
        <text x="125" y="12" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA GỐC (KHUY -4×40×100)</text>
        <rect x="64" y="42" width="76" height="28" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <circle cx="84" cy="56" r="6" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
        <line x1="102" y1="56" x2="226" y2="56" stroke="${p.gndGreen}" stroke-width="4"/>
        <text x="56" y="34" fill="${p.hvRed}" font-size="8.5" font-weight="700">Lỗ Φ18</text>
        <text x="184" y="46" fill="${p.ink}" font-size="8.5" font-weight="700" text-anchor="middle">Dây Φ12 mạ kẽm (3m)</text>
        ${svgDimH(64, 140, 86, '100', p, 12)}
        ${svgDimV(46, 42, 70, '40', p)}
      </g>
    </g>

    <!-- 3. BẢNG KÊ VẬT LIỆU TIẾP ĐỊA (RIGHT: x=596..1288, y=300..675) -->
    <g transform="translate(596, 302)" font-size="9.8" fill="${p.ink}">
      <rect x="0" y="0" width="690" height="28" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="345" y="18" font-size="11.5" font-weight="800" text-anchor="middle">BẢNG KÊ VẬT LIỆU & KHỐI LƯỢNG TIẾP ĐỊA (${esc(gr.type)})</text>
      <rect x="0" y="28" width="690" height="32" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.1"/>
      <text x="20" y="48" font-weight="800" text-anchor="middle">STT</text>
      <text x="158" y="48" font-weight="800" text-anchor="middle">Tên chi tiết</text>
      <text x="330" y="48" font-weight="800" text-anchor="middle">Qui cách</text>
      <text x="414" y="48" font-weight="800" text-anchor="middle">ĐVT</text>
      <text x="478" y="48" font-weight="800" text-anchor="middle">S. lượng</text>
      <text x="556" y="42" font-weight="800" text-anchor="middle">KL Đơn vị</text>
      <text x="556" y="54" font-size="8.2" text-anchor="middle">(kg)</text>
      <text x="644" y="42" font-weight="800" text-anchor="middle">KL Toàn bộ</text>
      <text x="644" y="54" font-size="8.2" text-anchor="middle">(kg)</text>

      ${matRows.map((r, idx) => {
        const ry = 60 + idx * 28;
        return `
          <rect x="0" y="${ry}" width="690" height="28" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.7"/>
          <line x1="40" y1="${ry}" x2="40" y2="${ry + 28}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="278" y1="${ry}" x2="278" y2="${ry + 28}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="384" y1="${ry}" x2="384" y2="${ry + 28}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="444" y1="${ry}" x2="444" y2="${ry + 28}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="514" y1="${ry}" x2="514" y2="${ry + 28}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="598" y1="${ry}" x2="598" y2="${ry + 28}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <text x="20" y="${ry + 18}" text-anchor="middle">${r[0]}</text>
          <text x="48" y="${ry + 18}" font-weight="600">${esc(r[1])}</text>
          <text x="331" y="${ry + 18}" fill="${p.lvBlue}" font-weight="700" text-anchor="middle">${esc(r[2])}</text>
          <text x="414" y="${ry + 18}" text-anchor="middle">${esc(r[3])}</text>
          <text x="479" y="${ry + 18}" font-weight="700" text-anchor="middle">${esc(r[4])}</text>
          <text x="588" y="${ry + 18}" text-anchor="end">${esc(r[5])}</text>
          <text x="680" y="${ry + 18}" font-weight="700" text-anchor="end">${esc(r[6])}</text>
        `;
      }).join('')}

      <rect x="0" y="340" width="690" height="30" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="460" y="359" font-size="11" font-weight="800" text-anchor="end">Khối lượng thép tiếp địa tổng cộng:</text>
      <text x="680" y="359" fill="${p.hvRed}" font-size="11.5" font-weight="800" text-anchor="end">${f2(grandTotalKg)} kg</text>
    </g>

    ${svgNotesBox(42, 690, 686, 'GHI CHÚ THI CÔNG TIẾP ĐỊA (CHI TIẾT A/B · R_tđ ≤ 4 Ω):', STD_NOTES_GROUND, p, 98, 8.1).svg}

    ${cadTitleBlock(inp, `TIẾP ĐỊA BỔ SUNG (${gr.type} — BỔ SUNG CT)`, 'PL-05', '1:50', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET BV-05: HỆ DÂY NỐI TIẾP ĐỊA TBA TRÊN CỘT, CỜ NỐI ĐẤT & SƠ ĐỒ ĐẤU NỐI CSV
// (EXACT AUTOCAD ENGINEERING DETAIL MATCHING BAN-VE.pdf PAGE 12!)
// =========================================================================
export function renderGroundingWiringSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const g = result.geometry;
  const elec = result.electrical;
  const inp = result.inputs;
  const W = 1320, H = 840;

  const topMm = Math.round(g.pole_above_m * 1000);
  const fcoMm = Math.round(g.elev_fco_m * 1000);
  const laMm = Math.round(g.elev_la_m * 1000);
  const mbaMm = Math.round(g.elev_mba_m * 1000);
  const cabMm = Math.round(g.elev_cab_m * 1000);

  // Dynamic steel weight of pole grounding risers (Φ12 = 0.888 kg/m)
  const wCs = +(0.888 * g.pole_above_m).toFixed(3);
  const wLv = +(0.888 * 5.0).toFixed(3);
  const wCsv = +(0.888 * (g.la_mount === 'mba_lid' ? 5.0 : g.elev_la_m)).toFixed(3);
  const wFlag = 0.444; // 10 cờ nối đất Φ6-200
  const wKhuy = 1.260; // 10 khuy nối đất 100x40x4
  const wWeld = 0.559;
  const wTotal = +(wCs + wLv + wCsv + wFlag + wKhuy + wWeld).toFixed(3);
  const f3 = (v) => Number(v).toFixed(3).replace('.', ',');

  const flagElevs = [
    { mm: topMm, lbl: 'cờ nối đất (xà đỉnh)' },
    { mm: laMm, lbl: 'cờ nối đất (xà XSĐ-CSV / STG)' },
    { mm: fcoMm, lbl: 'cờ nối đất (xà XCC / FCO)' },
    { mm: mbaMm, lbl: 'cờ nối đất (vỏ & xà MBA)' },
    { mm: cabMm, lbl: 'cờ nối đất (vỏ tủ hạ áp)' },
  ].sort((a, b) => b.mm - a.mm).map((item, idx) => ({
    ...item,
    y: [122, 206, 292, 424, 516][idx] ?? 516,
  }));

  // Helper: Grounding earth symbol ⏚
  const gndSym = (cx, cy) => `
    <line x1="${cx - 14}" y1="${cy}" x2="${cx + 14}" y2="${cy}" stroke="${p.gndGreen}" stroke-width="2"/>
    <line x1="${cx - 9}" y1="${cy + 5}" x2="${cx + 9}" y2="${cy + 5}" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <line x1="${cx - 4}" y1="${cy + 10}" x2="${cx + 4}" y2="${cy + 10}" stroke="${p.gndGreen}" stroke-width="1.6"/>
  `;

  const riserRows = [
    ['1', 'Dây nối tiếp địa chống sét (trên cột)', 'Φ12 mạ kẽm', String(topMm), '1', f3(wCs), f3(wCs)],
    ['2', 'Dây nối tiếp địa làm việc (trung tính)', 'Φ12 mạ kẽm', '5.000', '1', f3(wLv), f3(wLv)],
    ['3', 'Dây nối tiếp địa CSV (3 chống sét van)', 'Φ12 mạ kẽm', String(g.la_mount === 'mba_lid' ? 5000 : laMm), '1', f3(wCsv), f3(wCsv)],
    ['4', 'Dây nối tiếp (cờ nối đất các tầng xà)', 'Φ6', '200', '10', '0,044', f3(wFlag)],
    ['5', 'Khuy nối đất bắt bu lông xà/vỏ TB', '-4x40-100', '100', '10', '0,126', f3(wKhuy)],
    ['6', 'Que hàn điện E42 (h = 6mm)', 'E42', '-', '-', '-', f3(wWeld)],
    ['7', 'Ống nhựa HDPE bảo vệ gốc cột', 'HDPE Φ20-2mm', '3.000', '3', '-', '-'],
  ];

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="38" y="46" fill="${p.ink}" font-size="14" font-weight="800">HỆ DÂY NỐI TIẾP ĐỊA TBA TRÊN CỘT &amp; SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CHỐNG SÉT VAN (BV-06)</text>

    <!-- =============================================================== -->
    <!-- 1. DÂY NỐI TIẾP ĐỊA CHỐNG SÉT (LEFT RISER: x=136)               -->
    <!-- =============================================================== -->
    <g>
      <text x="136" y="72" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA</text>
      <text x="136" y="86" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">CHỐNG SÉT &amp; AN TOÀN VỎ</text>
      <!-- Main vertical Φ12 galvanized riser -->
      <line x1="136" y1="122" x2="136" y2="684" stroke="${p.ink}" stroke-width="2.6"/>
      <!-- Protective HDPE Φ20 pipe near ground (+3.0m -> -0.3m) -->
      <rect x="131" y="544" width="10" height="122" fill="${p.lvBlue}" opacity="0.35" stroke="${p.lvBlue}" stroke-width="1.2"/>
      ${flagElevs.map((fl) => `
        <line x1="58" y1="${fl.y}" x2="136" y2="${fl.y}" stroke="${p.inkMid}" stroke-width="0.9"/>
        <text x="90" y="${fl.y - 4}" fill="${p.ink}" font-size="9" font-weight="700" text-anchor="middle">+${(fl.mm / 1000).toFixed(2)}m</text>
        <polyline points="136,${fl.y} 154,${fl.y - 14} 230,${fl.y - 14}" fill="none" stroke="${p.hvRed}" stroke-width="1.2"/>
        <circle cx="152" cy="${fl.y - 14}" r="3" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.2"/>
        <text x="158" y="${fl.y - 18}" fill="${p.inkMid}" font-size="8.4">${fl.lbl}</text>
      `).join('')}
      <text x="48" y="370" fill="${p.ink}" font-size="9" font-weight="700">Dây nối tiếp địa Φ12</text>
      <text x="48" y="382" fill="${p.inkMuted}" font-size="8.5">mạ kẽm nhúng nóng</text>
      <text x="48" y="582" fill="${p.lvBlue}" font-size="9" font-weight="700">Ống nhựa</text>
      <text x="48" y="594" fill="${p.lvBlue}" font-size="9" font-weight="700">HDPE Φ20</text>
      <!-- ±0.00 Ground + Weld joint -->
      <line x1="60" y1="644" x2="130" y2="644" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="90" y="639" fill="${p.ink}" font-size="9" font-weight="700" text-anchor="middle">±0.00</text>
      <circle cx="136" cy="672" r="4" fill="${p.hvRed}"/>
      <text x="148" y="676" fill="${p.hvRed}" font-size="8.5" font-weight="700">Hàn bằng que hàn</text>
      ${gndSym(136, 704)}
      <text x="136" y="732" fill="${p.gndGreen}" font-size="9" font-weight="800" text-anchor="middle">Nối vào hệ thống</text>
      <text x="136" y="744" fill="${p.gndGreen}" font-size="9" font-weight="800" text-anchor="middle">tiếp địa chống sét</text>
    </g>

    <!-- =============================================================== -->
    <!-- 2. CHI TIẾT CỜ NỐI ĐẤT (TOP CENTER BOX: x=292..575, y=72..220)  -->
    <!-- =============================================================== -->
    <g transform="translate(296, 74)">
      <rect x="0" y="0" width="276" height="148" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.3"/>
      <text x="138" y="22" fill="${p.ink}" font-size="11" font-weight="800" text-anchor="middle">CHI TIẾT CỜ NỐI ĐẤT</text>
      <!-- Khuy nối đất 100x40x4 + Lỗ Φ20 + Lỗ Φ10 + Dây nối Φ6 (200mm) -->
      <rect x="46" y="66" width="66" height="24" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <circle cx="66" cy="78" r="6" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
      <circle cx="94" cy="78" r="3.5" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.3"/>
      <line x1="94" y1="78" x2="236" y2="78" stroke="${p.ink}" stroke-width="4"/>
      <text x="76" y="54" fill="${p.ink}" font-size="8.5" font-weight="700" text-anchor="middle">Khuy nối đất (-4×40×100)</text>
      <text x="184" y="54" fill="${p.ink}" font-size="8.5" font-weight="700" text-anchor="middle">Dây nối Φ6 (200mm)</text>
      <text x="54" y="114" fill="${p.hvRed}" font-size="8.5" font-weight="700" text-anchor="middle">Lỗ Φ20</text>
      <text x="98" y="114" fill="${p.lvBlue}" font-size="8.5" font-weight="700" text-anchor="middle">Lỗ Φ10</text>
      ${svgDimH(94, 236, 126, '200', p, 12)}
    </g>

    <!-- =============================================================== -->
    <!-- 3. DÂY NỐI TIẾP ĐỊA LÀM VIỆC (x=344) & DÂY TIẾP ĐỊA CSV (x=512) -->
    <!-- =============================================================== -->
    <!-- Riser 2: Tiếp địa làm việc (Trung tính MBA + Tủ hạ thế) -->
    <g>
      <text x="344" y="268" fill="${p.dimCyan}" font-size="10" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA LÀM VIỆC</text>
      <line x1="344" y1="316" x2="344" y2="684" stroke="${p.ink}" stroke-width="2.6"/>
      <rect x="339" y="544" width="10" height="122" fill="${p.lvBlue}" opacity="0.35" stroke="${p.lvBlue}" stroke-width="1.2"/>
      <!-- Upper neutral tap (MBA) & Lower neutral tap (LV Cabinet) -->
      <polyline points="282,316 344,316" fill="none" stroke="${p.lvBlue}" stroke-width="1.6"/>
      <circle cx="322" cy="306" r="4" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.3"/>
      <text x="274" y="330" fill="${p.lvBlue}" font-size="8.5" font-weight="700">Nối trung tính MBA</text>
      <text x="354" y="332" fill="${p.hvRed}" font-size="8.2">Hàn que hàn</text>

      <polyline points="282,486 344,486" fill="none" stroke="${p.lvBlue}" stroke-width="1.6"/>
      <text x="274" y="500" fill="${p.lvBlue}" font-size="8.5" font-weight="700">Nối trung tính Tủ</text>
      <text x="354" y="454" fill="${p.ink}" font-size="8.5" font-weight="700">Dây Φ12 mạ kẽm</text>
      <text x="276" y="582" fill="${p.lvBlue}" font-size="8.5" font-weight="700">Ống HDPE Φ20</text>
      <line x1="286" y1="644" x2="338" y2="644" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="308" y="639" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle">±0.00</text>
      <circle cx="344" cy="672" r="4" fill="${p.hvRed}"/>
      ${gndSym(344, 704)}
      <text x="344" y="732" fill="${p.gndGreen}" font-size="9" font-weight="800" text-anchor="middle">Nối vào hệ thống</text>
      <text x="344" y="744" fill="${p.gndGreen}" font-size="9" font-weight="800" text-anchor="middle">tiếp địa làm việc</text>
    </g>

    <!-- Riser 3: Tiếp địa CSV -->
    <g>
      <text x="514" y="268" fill="${p.dimCyan}" font-size="10" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA CSV</text>
      <line x1="514" y1="316" x2="514" y2="684" stroke="${p.ink}" stroke-width="2.6"/>
      <rect x="509" y="544" width="10" height="122" fill="${p.lvBlue}" opacity="0.35" stroke="${p.lvBlue}" stroke-width="1.2"/>
      <polyline points="456,316 514,316" fill="none" stroke="${p.warnAmber}" stroke-width="1.8"/>
      <circle cx="496" cy="306" r="4" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="1.4"/>
      <text x="454" y="330" fill="${p.warnAmber}" font-size="8.5" font-weight="700">Nối đất 03 CSV</text>
      <text x="524" y="454" fill="${p.ink}" font-size="8.5" font-weight="700">Dây Φ12</text>
      <text x="448" y="582" fill="${p.lvBlue}" font-size="8.5" font-weight="700">Ống HDPE Φ20</text>
      <line x1="458" y1="644" x2="508" y2="644" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="480" y="639" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle">±0.00</text>
      <circle cx="514" cy="672" r="4" fill="${p.hvRed}"/>
      ${gndSym(514, 704)}
      <text x="514" y="732" fill="${p.gndGreen}" font-size="9" font-weight="800" text-anchor="middle">Nối vào hệ thống</text>
      <text x="514" y="744" fill="${p.gndGreen}" font-size="9" font-weight="800" text-anchor="middle">tiếp địa chống sét</text>
    </g>

    <!-- =============================================================== -->
    <!-- 4. SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CSV (TOP RIGHT: x=615..1260, y=72..340) -->
    <!-- =============================================================== -->
    <g transform="translate(620, 72)">
      <text x="310" y="6" fill="${p.dimCyan}" font-size="11.6" font-weight="800" text-anchor="middle">SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CHỐNG SÉT VAN (${esc(elec.la_code)})</text>
      <!-- 3 Ribbed Surge Arresters (CSV Pha A, B, C) -->
      ${[185, 295, 405].map((cx, idx) => `
        <g>
          <rect x="${cx - 12}" y="42" width="24" height="58" rx="3" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
          ${[50, 60, 70, 80, 90].map((sy) => `<line x1="${cx - 17}" y1="${sy}" x2="${cx + 17}" y2="${sy}" stroke="${p.warnAmber}" stroke-width="2.2"/>`).join('')}
          <line x1="${cx}" y1="30" x2="${cx}" y2="42" stroke="${p.hvRed}" stroke-width="2.4"/>
          <circle cx="${cx}" cy="30" r="3" fill="${p.hvRed}"/>
          <text x="${cx}" y="22" fill="${p.ink}" font-size="9" font-weight="800" text-anchor="middle">CSV-${['A', 'B', 'C'][idx]}</text>
        </g>
      `).join('')}
      <!-- 3 Flexible Copper Leads M35 converging into 4-lug common clamp -->
      <path d="M185,100 L185,156 Q185,176 295,184" fill="none" stroke="${p.gndGreen}" stroke-width="2.4"/>
      <line x1="295" y1="100" x2="295" y2="254" stroke="${p.gndGreen}" stroke-width="2.6"/>
      <path d="M405,100 L405,156 Q405,176 295,184" fill="none" stroke="${p.gndGreen}" stroke-width="2.4"/>
      <!-- 4-Lug Bolted Junction -->
      <rect x="285" y="177" width="20" height="14" rx="2" fill="${p.warnAmber}" stroke="${p.ink}" stroke-width="1.3"/>
      <circle cx="295" cy="184" r="3" fill="${p.ink}"/>
      <!-- Bottom Ground Lug -->
      <rect x="288" y="250" width="14" height="16" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <circle cx="295" cy="258" r="3.2" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.3"/>

      <!-- Crisp Callouts (ZERO overlap!) -->
      <text x="155" y="138" fill="${p.gndGreen}" font-size="9.5" font-weight="800" text-anchor="end">Dây đồng mềm M35 →</text>
      <text x="424" y="138" fill="${p.ink}" font-size="9.5" font-weight="700">← Chiều dài dây ≥ 60cm</text>
      <text x="272" y="198" fill="${p.hvRed}" font-size="9.5" font-weight="800" text-anchor="end">Dùng 4 đầu cốt bắt →</text>
      <text x="314" y="222" fill="${p.inkMid}" font-size="9.2" font-weight="700">← Dây nối tiếp địa từ CSV đến tiếp địa gốc</text>
      <text x="278" y="262" fill="${p.ink}" font-size="9.2" font-weight="700" text-anchor="end">Đầu cốt bắt vào tiếp địa gốc →</text>
    </g>

    <!-- =============================================================== -->
    <!-- 5. GHI CHÚ & BẢNG KÊ NGUYÊN VẬT LIỆU (MID RIGHT: y=354..675)    -->
    <!-- =============================================================== -->
    <g transform="translate(612, 356)" font-size="9.2" fill="${p.inkMid}">
      <text x="0" y="0" fill="${p.ink}" font-weight="800">GHI CHÚ KỸ THUẬT NỐI ĐẤT TRÊN CỘT:</text>
      <text x="0" y="15">1. Thép tiếp địa có Ra = 2100 kg/cm² theo TCVN 1951-1:2018, mạ kẽm nhúng nóng dày ≥ 80µm theo TCVN 5408-2007.</text>
      <text x="0" y="29">2. Bu lông, đai ốc chế tạo theo TCVN 1916:1995; que hàn E42 chiều cao mối hàn góc h ≥ 6mm; tách riêng 3 nhánh tiếp địa.</text>
    </g>

    <g transform="translate(612, 404)" font-size="9.6" fill="${p.ink}">
      <rect x="0" y="0" width="676" height="26" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="338" y="17" font-size="11" font-weight="800" text-anchor="middle">BẢNG KÊ NGUYÊN VẬT LIỆU HỆ DÂY NỐI TIẾP ĐỊA TRÊN CỘT</text>
      <rect x="0" y="26" width="676" height="30" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.1"/>
      <text x="20" y="45" font-weight="800" text-anchor="middle">STT</text>
      <text x="165" y="45" font-weight="800" text-anchor="middle">Tên chi tiết</text>
      <text x="342" y="45" font-weight="800" text-anchor="middle">Vật liệu / QC</text>
      <text x="432" y="45" font-weight="800" text-anchor="middle">KT (mm)</text>
      <text x="492" y="45" font-weight="800" text-anchor="middle">SL</text>
      <text x="556" y="45" font-weight="800" text-anchor="middle">ĐV (kg)</text>
      <text x="636" y="45" font-weight="800" text-anchor="middle">TB (kg)</text>

      ${riserRows.map((r, idx) => {
        const ry = 56 + idx * 27;
        return `
          <rect x="0" y="${ry}" width="676" height="27" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.7"/>
          <line x1="40" y1="${ry}" x2="40" y2="${ry + 27}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="292" y1="${ry}" x2="292" y2="${ry + 27}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="396" y1="${ry}" x2="396" y2="${ry + 27}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="468" y1="${ry}" x2="468" y2="${ry + 27}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="516" y1="${ry}" x2="516" y2="${ry + 27}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="596" y1="${ry}" x2="596" y2="${ry + 27}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <text x="20" y="${ry + 17}" text-anchor="middle">${r[0]}</text>
          <text x="46" y="${ry + 17}" font-weight="600">${esc(r[1])}</text>
          <text x="344" y="${ry + 17}" fill="${p.lvBlue}" font-weight="700" text-anchor="middle">${esc(r[2])}</text>
          <text x="432" y="${ry + 17}" text-anchor="middle">${esc(r[3])}</text>
          <text x="492" y="${ry + 17}" text-anchor="middle">${esc(r[4])}</text>
          <text x="588" y="${ry + 17}" text-anchor="end">${esc(r[5])}</text>
          <text x="668" y="${ry + 17}" font-weight="700" text-anchor="end">${esc(r[6])}</text>
        `;
      }).join('')}

      <rect x="0" y="245" width="676" height="28" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="540" y="263" font-weight="800" text-anchor="end">Khối lượng tổng cộng (sau giảm trừ cắt vát, đục lỗ):</text>
      <text x="668" y="263" fill="${p.hvRed}" font-size="11" font-weight="800" text-anchor="end">${f3(wTotal)} kg</text>
    </g>

    ${cadTitleBlock(inp, `HỆ DÂY NỐI TIẾP ĐỊA TBA TRỤ ${g.pole_length_m}M & ĐẤU NỐI CSV`, 'BV-06', '1:50', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET Đ-05: TỦ ĐIỆN HẠ THẾ 3 PHA — THỰC TẾ EVNCPC CÓ ĐẦY ĐỦ DÂY LỰC & NHỊ THỨ!
// =========================================================================
export function renderCabinetSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const elec = result.electrical;
  const inp = result.inputs;
  const W = 1320, H = 840;
  const outN = Math.max(2, Math.min(12, inp.outgoing_feeders || 4));
  const [cabWmm, cabHmm, cabDmm] = elec.cabinet_size_mm.split('×').map((v) => parseInt(v, 10) || 1050);

  // Use authoritative 1:1 millimeter layout telemetry from backend (or exact identical fallback)
  const lay = elec.cabinet_layout || (() => {
    const mainW = elec.mccb_a <= 125 ? 90 : (elec.mccb_a <= 250 ? 105 : (elec.mccb_a <= 630 ? 140 : (elec.mccb_a <= 1250 ? 210 : 320)));
    const mainH = elec.mccb_a <= 125 ? 155 : (elec.mccb_a <= 250 ? 165 : (elec.mccb_a <= 630 ? 255 : (elec.mccb_a <= 1250 ? 327 : 406)));
    const iBr = ((elec.i2_dm_a || 200) / outN) * 1.08;
    const brW = iBr <= 85 ? 75 : (iBr <= 115 ? 90 : (iBr <= 255 ? 105 : 140));
    const brH = brW <= 75 ? 130 : (brW <= 90 ? 155 : (brW <= 105 ? 165 : 255));
    const brA = brW <= 75 ? 100 : (brW <= 90 ? 125 : (brW <= 105 ? 250 : 400));
    const leftW = 20, partW = 15, rightW = 20, walls = 55;
    const minMet = cabWmm < 1000 ? 380 : 400;
    const metW = Math.max(minMet, Math.min(450, Math.round((cabWmm * 0.36) / 10) * 10));
    const distW = cabWmm - metW - walls;
    const margin = 35, minGap = 25;
    const reqBr = outN * brW + Math.max(0, outN - 1) * minGap + 2 * margin;
    const reqDist = Math.max(reqBr, mainW + 110);
    const ovW = reqDist - distW;
    const fitsW = ovW <= 0;
    const recW = Math.max(cabWmm, Math.ceil((metW + walls + reqDist) / 50) * 50);
    const gap = fitsW ? +(((distW - (outN * brW + 2 * margin)) / Math.max(1, outN - 1)).toFixed(1)) : minGap;
    const reqH = 20 + 55 + mainH + 75 + 180 + 65 + brH + 155 + 20;
    return {
      left_wall_mm: leftW, partition_mm: partW, right_wall_mm: rightW, total_wall_mm: walls,
      metering_bay_w_mm: metW, dist_bay_w_mm: distW,
      meter_w_mm: 175, meter_h_mm: 280, modem_w_mm: 90, modem_h_mm: 130, test_blk_w_mm: 165, test_blk_h_mm: 65, ti_dia_mm: 90,
      main_mccb_w_mm: mainW, main_mccb_h_mm: mainH,
      branch_count: outN, branch_mccb_a: brA, branch_mccb_w_mm: brW, branch_mccb_h_mm: brH,
      branch_side_margin_mm: margin, branch_gap_min_mm: minGap, actual_gap_mm: gap,
      req_breakers_w_mm: reqBr, required_dist_bay_w_mm: reqDist, overflow_w_mm: ovW, fits_width: fitsW, recommended_cab_w_mm: recW,
      required_h_mm: reqH, overflow_h_mm: reqH - cabHmm, fits_height: reqH <= cabHmm, recommended_cab_h_mm: Math.max(cabHmm, Math.ceil(reqH / 50) * 50),
      busbar_zone_mm: 180, riser_gap_mm: 75, drop_gap_mm: 65, bot_gland_mm: 155,
    };
  })();

  // ONE UNIFORM MILLIMETER SCALE FOR ALL 4 VIEWS (Mặt trước, Bên trong, Mặt cắt, Đáy tủ)
  const ovWmm = Math.max(0, lay.overflow_w_mm || 0);
  const sc = Math.min(
    0.35,
    342 / cabHmm,
    440 / (cabHmm + cabDmm),
    730 / (2 * cabWmm + ovWmm + cabDmm),
  );
  const wPx = cabWmm * sc;
  const hPx = cabHmm * sc;
  const dPx = cabDmm * sc;
  const ovPx = ovWmm * sc;
  const topY = 114;
  const botY = topY + hPx;

  // Aligned horizontal origins
  const v1X = 56;
  const v2X = v1X + wPx + 44;
  const v3X = v2X + wPx + Math.max(46, ovPx + 36);
  const panelX = Math.max(924, v3X + dPx + 34);
  const panelW = W - 26 - panelX;

  // View 2 true millimeter compartment coordinates
  const leftWallPx = lay.left_wall_mm * sc;
  const partPx = lay.partition_mm * sc;
  const rightWallPx = lay.right_wall_mm * sc;
  const metBayPx = lay.metering_bay_w_mm * sc;
  const divCx = v2X + leftWallPx + metBayPx + partPx / 2;
  const distLpx = v2X + leftWallPx + metBayPx + partPx;
  const distRpx = v2X + wPx - rightWallPx;
  const distWpx = Math.max(10, distRpx - distLpx);
  const distCx = (distLpx + distRpx) / 2;

  // Metering bay devices in TRUE millimeter sizes (Công tơ 175×280, Modem 90×130, 3×TI 90mm)
  const meterBayLpx = v2X + leftWallPx;
  const meterBayCx = meterBayLpx + metBayPx / 2;
  const meterWpx = lay.meter_w_mm * sc;
  const meterHpx = lay.meter_h_mm * sc;
  const meterX = meterBayLpx + 54 * sc;
  const meterY = topY + 78 * sc;
  const modemWpx = lay.modem_w_mm * sc;
  const modemHpx = lay.modem_h_mm * sc;
  const modemX = meterX + meterWpx + 20 * sc;
  const modemY = topY + 95 * sc;
  const testY = topY + 408 * sc;
  const tiY = topY + Math.max(580, cabHmm * 0.57) * sc;
  const tiStepMm = Math.min(115, Math.max(92, (lay.metering_bay_w_mm - 90) / 2.2));
  const tiXs = [meterBayCx - tiStepMm * sc, meterBayCx, meterBayCx + tiStepMm * sc];

  // Distribution bay vertical coordinates in TRUE millimeters from topY
  const mainTopMm = 75;
  const mainWpx = lay.main_mccb_w_mm * sc;
  const mainHpx = lay.main_mccb_h_mm * sc;
  const mainX = distCx - mainWpx / 2;
  const mainY = topY + mainTopMm * sc;
  const riserGapMm = lay.riser_gap_mm || 75;
  const busTopMm = mainTopMm + lay.main_mccb_h_mm + riserGapMm;
  const busZoneMm = lay.busbar_zone_mm || 180;
  const busA_Y = topY + (busTopMm + 28) * sc;
  const busB_Y = topY + (busTopMm + busZoneMm * 0.5) * sc;
  const busC_Y = topY + (busTopMm + busZoneMm - 28) * sc;
  const busSpanL = distLpx + 14 * sc;

  const branchTopMm = busTopMm + busZoneMm + (lay.drop_gap_mm || 65);
  const branchWmm = lay.branch_mccb_w_mm;
  const branchHmm = lay.branch_mccb_h_mm;
  const branchWpx = branchWmm * sc;
  const branchHpx = branchHmm * sc;
  const branchY = topY + branchTopMm * sc;
  const gapMm = lay.actual_gap_mm;
  const startBrMm = lay.left_wall_mm + lay.metering_bay_w_mm + lay.partition_mm + lay.branch_side_margin_mm;
  const lastBrRightMm = startBrMm + outN * branchWmm + Math.max(0, outN - 1) * gapMm;
  const busSpanR = Math.max(distRpx - 14 * sc, v2X + lastBrRightMm * sc + 8 * sc);
  const neutralY = Math.min(botY - 125 * sc, branchY + branchHpx + 52 * sc);

  // Branch MCCBs at EXACT true millimeter width — NEVER shrink to fake fit!
  let branchFeedersSvg = '';
  const glandXs = [];
  for (let i = 0; i < outN; i++) {
    const bxMm = startBrMm + i * (branchWmm + gapMm);
    const bxRightMm = bxMm + branchWmm;
    const bx = v2X + bxMm * sc;
    const cx = bx + branchWpx / 2;
    const collidesRight = bxRightMm > (cabWmm - lay.right_wall_mm + 0.5);
    const collidesVert = (branchTopMm + branchHmm + 150) > cabHmm;
    const hasCollision = collidesRight || collidesVert;
    const strokeCol = hasCollision ? p.hvRed : p.ink;
    const pAx = cx - branchWpx * 0.27;
    const pBx = cx;
    const pCx = cx + branchWpx * 0.27;
    const cableEndY = Math.min(botY - lay.right_wall_mm * sc + 8, branchY + branchHpx + 95 * sc);
    glandXs.push({ cx, hasCollision });

    branchFeedersSvg += `
      <!-- 3-phase vertical taps from Busbars to true-scale Branch MCCB -->
      <line x1="${pAx}" y1="${busA_Y}" x2="${pAx}" y2="${branchY}" stroke="${p.phaseA}" stroke-width="2.1"/>
      <circle cx="${pAx}" cy="${busA_Y}" r="2.4" fill="${p.ink}"/>
      <line x1="${pBx}" y1="${busB_Y}" x2="${pBx}" y2="${branchY}" stroke="${p.phaseB}" stroke-width="2.1"/>
      <circle cx="${pBx}" cy="${busB_Y}" r="2.4" fill="${p.ink}"/>
      <line x1="${pCx}" y1="${busC_Y}" x2="${pCx}" y2="${branchY}" stroke="${p.phaseC}" stroke-width="2.1"/>
      <circle cx="${pCx}" cy="${busC_Y}" r="2.4" fill="${p.ink}"/>

      <!-- True-scale Branch MCCB (${branchWmm}×${branchHmm}mm) -->
      <rect x="${bx}" y="${branchY}" width="${branchWpx}" height="${branchHpx}" rx="1.5" fill="${hasCollision ? 'url(#warnHatch)' : p.steelFill}" stroke="${strokeCol}" stroke-width="${hasCollision ? 1.8 : 1.3}" ${hasCollision ? 'stroke-dasharray="4,2"' : ''}/>
      <rect x="${cx - Math.max(3, branchWpx * 0.14)}" y="${branchY + branchHpx * 0.36}" width="${Math.max(6, branchWpx * 0.28)}" height="${Math.max(8, branchHpx * 0.24)}" rx="1" fill="${strokeCol}"/>
      <text x="${cx}" y="${branchY + branchHpx - 4}" fill="${hasCollision ? p.hvRed : p.ink}" font-size="7.6" font-weight="800" text-anchor="middle">XT${i + 1}</text>
      ${hasCollision ? `<text x="${cx}" y="${branchY + 10}" fill="${p.hvRed}" font-size="6.8" font-weight="800" text-anchor="middle">LỐ</text>` : ''}

      <!-- Outgoing 3-phase power cable drops to bottom glands -->
      <line x1="${pAx}" y1="${branchY + branchHpx}" x2="${pAx}" y2="${cableEndY}" stroke="${p.phaseA}" stroke-width="1.8"/>
      <line x1="${pBx}" y1="${branchY + branchHpx}" x2="${pBx}" y2="${cableEndY}" stroke="${p.phaseB}" stroke-width="1.8"/>
      <line x1="${pCx}" y1="${branchY + branchHpx}" x2="${pCx}" y2="${cableEndY}" stroke="${p.phaseC}" stroke-width="1.8"/>
      <rect x="${cx - 25 * sc}" y="${botY - 6}" width="${50 * sc}" height="7" fill="${p.ductFill}" stroke="${strokeCol}" stroke-width="0.9"/>
    `;
  }

  // Front view 1 door split matches internal partition ratio!
  const v1SplitX = v1X + leftWallPx + metBayPx + partPx / 2;
  const v4Y = botY + 62;
  const meterBayLabel = `${lay.metering_bay_w_mm}`;
  const distBayLabel = `${lay.dist_bay_w_mm}`;

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-cad-mm-per-px="${(1 / sc).toFixed(8)}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="34" y="44" fill="${p.ink}" font-size="14" font-weight="800">BẢN VẼ KẾT CẤU, BỐ TRÍ THIẾT BỊ &amp; KIỂM TRA LẮP ĐẶT 1:1 TỦ HẠ THẾ ${elec.mba_kva}kVA (BV-07)</text>
    <text x="34" y="61" fill="${lay.fits_width && lay.fits_height ? p.gndGreen : p.hvRed}" font-size="10.2" font-weight="800">
      Tỉ lệ hình học đồng nhất 100% (1px = ${(1 / sc).toFixed(2)} mm) — KHÔNG thu nhỏ thiết bị: Ngăn ĐĐ=${lay.metering_bay_w_mm}mm | Ngăn PP=${lay.dist_bay_w_mm}mm | ${outN}×MCCB (${branchWmm}×${branchHmm}mm) ${lay.fits_width ? `→ ĐẠT (khe δ=${gapMm}mm)` : `→ THIẾU ${lay.overflow_w_mm}mm!`}
    </text>

    <!-- ================================================================= -->
    <!-- 1. MẶT TRƯỚC VỎ TỦ 2 CÁNH IP54 (Uniform sc)                       -->
    <!-- ================================================================= -->
    <g>
      <polygon points="${v1X - 8},${topY - 11} ${v1X + wPx + 8},${topY - 11} ${v1X + wPx + 11},${topY} ${v1X - 11},${topY}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${v1X}" y="${topY}" width="${wPx}" height="${hPx}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="2"/>
      <line x1="${v1SplitX}" y1="${topY}" x2="${v1SplitX}" y2="${botY}" stroke="${p.ink}" stroke-width="1.5"/>

      <!-- Left Door Mica Reading Window & Seal Lock -->
      <rect x="${v1X + leftWallPx + metBayPx * 0.16}" y="${topY + hPx * 0.13}" width="${metBayPx * 0.68}" height="${hPx * 0.18}" rx="2" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${v1X + leftWallPx + metBayPx * 0.21}" y="${topY + hPx * 0.15}" width="${metBayPx * 0.58}" height="${hPx * 0.14}" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1"/>
      <text x="${v1X + leftWallPx + metBayPx * 0.5}" y="${topY + hPx * 0.23}" fill="${p.lvBlue}" font-size="8" font-weight="800" text-anchor="middle">KÍNH ĐỌC kWh</text>
      <rect x="${v1SplitX - 13}" y="${topY + hPx * 0.46}" width="9" height="28" rx="1.5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
      <circle cx="${v1SplitX - 8.5}" cy="${topY + hPx * 0.52}" r="2.5" fill="${p.hvRed}"/>

      <!-- Right Door Phase Pilot Lamps + 400V Sign -->
      ${[0, 1, 2].map((i) => {
        const lx = v1SplitX + distWpx * (0.28 + i * 0.22);
        const ly = topY + hPx * 0.12;
        return `<circle cx="${lx}" cy="${ly}" r="5" fill="${[p.phaseA, p.phaseB, p.phaseC][i]}" stroke="${p.ink}" stroke-width="0.9"/>`;
      }).join('')}
      <polygon points="${distCx - (v2X - v1X)},${topY + hPx * 0.30} ${distCx - (v2X - v1X) - 20},${topY + hPx * 0.39} ${distCx - (v2X - v1X) + 20},${topY + hPx * 0.39}" fill="${p.phaseA}" stroke="${p.ink}" stroke-width="1.2"/>
      <polygon points="${distCx - (v2X - v1X) + 2},${topY + hPx * 0.32} ${distCx - (v2X - v1X) - 4},${topY + hPx * 0.358} ${distCx - (v2X - v1X) + 1},${topY + hPx * 0.358} ${distCx - (v2X - v1X) - 3},${topY + hPx * 0.386} ${distCx - (v2X - v1X) + 5},${topY + hPx * 0.35} ${distCx - (v2X - v1X)},${topY + hPx * 0.35}" fill="${p.hvRed}"/>
      <text x="${distCx - (v2X - v1X)}" y="${topY + hPx * 0.44}" fill="${p.hvRed}" font-size="7.8" font-weight="800" text-anchor="middle">400V</text>

      ${svgDimH(v1X, v1X + wPx, topY - 24, `W = ${cabWmm} mm`, p, -5)}
      ${svgDimV(v1X - 18, topY, botY, `H = ${cabHmm} mm`, p, -8)}
      <text x="${v1X + wPx / 2}" y="${botY + 20}" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">1. MẶT TRƯỚC VỎ TỦ (IP54)</text>
      <text x="${v1X + wPx / 2}" y="${botY + 34}" fill="${p.inkMuted}" font-size="8.8" text-anchor="middle">Tôn mạ kẽm dày 2mm sơn tĩnh điện</text>
    </g>

    <!-- ================================================================= -->
    <!-- 2. BÊN TRONG TỦ HẠ THẾ — ĐÚNG KÍCH THƯỚC THỰC TẾ 1:1 (mm)         -->
    <!-- ================================================================= -->
    <g>
      <!-- Cabinet Shell Outline & Internal Back Plate -->
      <rect x="${v2X}" y="${topY}" width="${wPx}" height="${hPx}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="2"/>
      <rect x="${v2X + leftWallPx}" y="${topY + 20 * sc}" width="${wPx - leftWallPx - rightWallPx}" height="${hPx - 40 * sc}" fill="${p.bg}" stroke="${p.inkMuted}" stroke-width="0.9"/>

      <!-- Partition Plate between Metering & Distribution (15mm) -->
      <line x1="${divCx}" y1="${topY}" x2="${divCx}" y2="${botY}" stroke="${p.ink}" stroke-width="${Math.max(2, partPx)}"/>

      <!-- Slotted PVC Cable Trunking Ducts (40mm wide) -->
      <rect x="${meterBayLpx}" y="${topY + 20 * sc}" width="${wPx - leftWallPx - rightWallPx}" height="${36 * sc}" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.6"/>
      <rect x="${meterBayLpx}" y="${topY + 56 * sc}" width="${36 * sc}" height="${hPx - 140 * sc}" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.6"/>
      <rect x="${divCx - partPx / 2 - 28 * sc}" y="${topY + 56 * sc}" width="${28 * sc}" height="${hPx - 140 * sc}" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.6"/>

      <!-- Compartment Width Dimensions (Exact sum: 20 + W_đo + 15 + W_pp + 20 = W_tủ!) -->
      ${svgDimH(v2X, v2X + wPx, topY - 30, `W = ${cabWmm} mm (20 + ${meterBayLabel} + 15 + ${distBayLabel} + 20)`, p, -5, p.dimCyan, 9.2)}
      ${svgDimH(meterBayLpx, divCx - partPx / 2, topY - 11, `W_đo=${meterBayLabel}`, p, -4, p.lvBlue, 8.6)}
      ${svgDimH(distLpx, distRpx, topY - 11, `W_pp=${distBayLabel}`, p, -4, lay.fits_width ? p.gndGreen : p.hvRed, 8.6)}

      <!-- === LEFT BAY: METERING AT TRUE MILLIMETER SCALE === -->
      <!-- 3P kWh Meter (175 x 280 mm) -->
      <rect x="${meterX}" y="${meterY}" width="${meterWpx}" height="${meterHpx}" rx="3" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <rect x="${meterX + 12 * sc}" y="${meterY + 24 * sc}" width="${meterWpx - 24 * sc}" height="${68 * sc}" fill="${p.tblHeadBg}" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${meterX + meterWpx / 2}" y="${meterY + 68 * sc}" fill="${p.lvBlue}" font-size="9" font-weight="800" text-anchor="middle">kWh 3P</text>
      <text x="${meterX + meterWpx / 2}" y="${meterY + 125 * sc}" fill="${p.inkMuted}" font-size="7.2" text-anchor="middle">175×280</text>
      <rect x="${meterX + 8 * sc}" y="${meterY + meterHpx - 42 * sc}" width="${meterWpx - 16 * sc}" height="${34 * sc}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.8"/>

      <!-- RF Modem (90 x 130 mm) -->
      <rect x="${modemX}" y="${modemY}" width="${modemWpx}" height="${modemHpx}" rx="2" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${modemX + modemWpx / 2}" y1="${modemY}" x2="${modemX + modemWpx / 2}" y2="${modemY - 28 * sc}" stroke="${p.ink}" stroke-width="1.5"/>
      <text x="${modemX + modemWpx / 2}" y="${modemY + modemHpx * 0.55}" fill="${p.ink}" font-size="7.2" font-weight="800" text-anchor="middle">RF-4G</text>

      <!-- 3×CC Fuses (54x75) + 10-Pole Test Block (165x65) -->
      ${[0, 1, 2].map((i) => `<rect x="${meterBayLpx + (46 + i * 20) * sc}" y="${testY}" width="${16 * sc}" height="${70 * sc}" fill="${p.bg}" stroke="${[p.phaseA, p.phaseB, p.phaseC][i]}" stroke-width="1.1"/>`).join('')}
      <rect x="${meterBayLpx + 124 * sc}" y="${testY}" width="${lay.test_blk_w_mm * sc}" height="${lay.test_blk_h_mm * sc}" rx="1.5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="${meterBayLpx + 206 * sc}" y="${testY + 38 * sc}" fill="${p.ink}" font-size="7.2" font-weight="700" text-anchor="middle">Hộp TN 10C</text>

      <!-- 3×TI Current Transformers (Ø90mm each) + Incoming Phase Conductors -->
      ${tiXs.map((tx, i) => {
        const col = [p.phaseA, p.phaseB, p.phaseC][i];
        const topLugX = mainX + mainWpx * (0.22 + i * 0.28);
        return `
          <path d="M${tx},${botY + 12} L${tx},${tiY - 40 * sc} Q${tx},${tiY - 75 * sc - i * 16 * sc} ${divCx - 8},${tiY - 75 * sc - i * 16 * sc} L${divCx - 8},${mainY - (42 - i * 11) * sc} L${topLugX},${mainY - (42 - i * 11) * sc} L${topLugX},${mainY}" fill="none" stroke="${col}" stroke-width="2.6"/>
          <rect x="${tx - (lay.ti_dia_mm / 2) * sc}" y="${tiY - 45 * sc}" width="${lay.ti_dia_mm * sc}" height="${90 * sc}" rx="3" fill="${p.cabFill}" stroke="${col}" stroke-width="2"/>
          <rect x="${tx - 11}" y="${tiY - 5}" width="22" height="10" rx="2" fill="${p.bg}" opacity="0.92"/>
          <text x="${tx}" y="${tiY + 3}" fill="${p.ink}" font-size="7.4" font-weight="800" text-anchor="middle">TI-${['A', 'B', 'C'][i]}</text>
        `;
      }).join('')}

      <!-- PE Earth Busbar -->
      <rect x="${meterBayLpx + 42 * sc}" y="${botY - 88 * sc}" width="${metBayPx - 80 * sc}" height="${25 * sc}" fill="url(#peStripe)" stroke="${p.ink}" stroke-width="1"/>
      <text x="${meterBayCx}" y="${botY - 44 * sc}" fill="${p.gndGreen}" font-size="7.6" font-weight="800" text-anchor="middle">PE</text>

      <!-- === RIGHT BAY: MAIN MCCB, BUSBARS, BRANCH MCCBs AT 1:1 TRUE MILLIMETER WIDTH === -->
      <!-- Main MCCB (${lay.main_mccb_w_mm}×${lay.main_mccb_h_mm}mm) -->
      <rect x="${mainX}" y="${mainY}" width="${mainWpx}" height="${mainHpx}" rx="2.5" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.7"/>
      <rect x="${distCx - 16 * sc}" y="${mainY + mainHpx * 0.35}" width="${32 * sc}" height="${44 * sc}" rx="1.5" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="1"/>
      <text x="${distCx}" y="${mainY + mainHpx * 0.25}" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">AT-${elec.mccb_a}A</text>
      <text x="${distCx}" y="${mainY + mainHpx - 6}" fill="${p.inkMuted}" font-size="7.2" text-anchor="middle">${lay.main_mccb_w_mm}×${lay.main_mccb_h_mm}</text>

      <!-- Copper Risers Main MCCB -> Phase Busbars -->
      ${[busA_Y, busB_Y, busC_Y].map((by, i) => {
        const rx = mainX + mainWpx * (0.22 + i * 0.28);
        return `<line x1="${rx}" y1="${mainY + mainHpx}" x2="${rx}" y2="${by}" stroke="${[p.phaseA, p.phaseB, p.phaseC][i]}" stroke-width="3.6"/>`;
      }).join('')}

      <!-- SM40 Red Standoffs & 3 Horizontal Phase Busbars -->
      <rect x="${busSpanL}" y="${busA_Y - 12 * sc}" width="${24 * sc}" height="${busC_Y - busA_Y + 24 * sc}" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="0.9"/>
      <rect x="${busSpanR - 24 * sc}" y="${busA_Y - 12 * sc}" width="${24 * sc}" height="${busC_Y - busA_Y + 24 * sc}" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="0.9"/>
      <rect x="${busSpanL - 6 * sc}" y="${busA_Y - 10 * sc}" width="${busSpanR - busSpanL + 12 * sc}" height="${20 * sc}" fill="${p.phaseA}" stroke="${p.ink}" stroke-width="1"/>
      <rect x="${busSpanL - 6 * sc}" y="${busB_Y - 10 * sc}" width="${busSpanR - busSpanL + 12 * sc}" height="${20 * sc}" fill="${p.phaseB}" stroke="${p.ink}" stroke-width="1"/>
      <rect x="${busSpanL - 6 * sc}" y="${busC_Y - 10 * sc}" width="${busSpanR - busSpanL + 12 * sc}" height="${20 * sc}" fill="${p.phaseC}" stroke="${p.ink}" stroke-width="1"/>

      <!-- Outgoing Branch MCCBs (True 1:1 width + collision highlight if overflowing) -->
      ${branchFeedersSvg}

      <!-- Neutral Busbar -->
      <rect x="${distLpx + 25 * sc}" y="${neutralY}" width="${Math.max(60, distWpx - 50 * sc)}" height="${26 * sc}" fill="${p.phaseN}" stroke="${p.ink}" stroke-width="1"/>
      <rect x="${distCx - 24}" y="${neutralY + 26 * sc + 1}" width="48" height="10" rx="2" fill="${p.bg}" opacity="0.92"/>
      <text x="${distCx}" y="${neutralY + 26 * sc + 9}" fill="${p.inkMid}" font-size="7.6" font-weight="800" text-anchor="middle">THANH N</text>

      <!-- Red Overflow Zone Dimension & Alert Banner right on View 2 if overflow > 0 -->
      ${!lay.fits_width ? `
        <rect x="${v2X + wPx}" y="${topY}" width="${ovPx}" height="${hPx}" fill="url(#warnHatch)" stroke="${p.hvRed}" stroke-width="1.4" stroke-dasharray="5,3"/>
        ${svgDimH(v2X + wPx, v2X + wPx + ovPx, botY + 12, `THIẾU ${lay.overflow_w_mm}mm`, p, 12, p.hvRed, 8.6)}
      ` : `
        ${svgDimH(v2X + startBrMm * sc, v2X + (startBrMm + branchWmm) * sc, branchY - 8, `b=${branchWmm}`, p, -4, p.dimCyan, 7.8)}
      `}
      <text x="${v2X + wPx / 2}" y="${botY + 38}" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">2. MẶT TRONG TỦ — BỐ TRÍ THIẾT BỊ 1:1</text>

      <!-- =============================================================== -->
      <!-- 4. MẶT BẰNG ĐÁY TỦ — DÓNG THẲNG TỪ HÌNH CHIẾU 2 (Uniform sc)    -->
      <!-- =============================================================== -->
      <rect x="${v2X}" y="${v4Y}" width="${wPx}" height="${dPx}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.8"/>
      <line x1="${divCx}" y1="${v4Y}" x2="${divCx}" y2="${v4Y + dPx}" stroke="${p.ink}" stroke-dasharray="4,2" stroke-width="1.2"/>
      <!-- Dashed vertical orthographic alignment projectors between View 2 and View 4 -->
      <line x1="${v2X}" y1="${botY}" x2="${v2X}" y2="${v4Y}" stroke="${p.dimCyan}" stroke-width="0.6" stroke-dasharray="3,3" opacity="0.5"/>
      <line x1="${v2X + wPx}" y1="${botY}" x2="${v2X + wPx}" y2="${v4Y}" stroke="${p.dimCyan}" stroke-width="0.6" stroke-dasharray="3,3" opacity="0.5"/>

      <!-- Incoming Ø100 glands aligned directly under TIs -->
      ${tiXs.map((tx) => `
        <circle cx="${tx}" cy="${v4Y + dPx * 0.48}" r="${Math.max(4, 38 * sc)}" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
        <circle cx="${tx}" cy="${v4Y + dPx * 0.48}" r="${Math.max(2, 24 * sc)}" fill="none" stroke="${p.hvRed}" stroke-dasharray="2,2"/>
      `).join('')}

      <!-- ALL outgoing Ø50 glands aligned directly under XT1..XTn -->
      ${glandXs.map((gx, k) => `
        <circle cx="${gx.cx}" cy="${v4Y + dPx * 0.55}" r="${Math.max(4, 25 * sc)}" fill="${p.bg}" stroke="${gx.hasCollision ? p.hvRed : p.lvBlue}" stroke-width="1.6"/>
        <text x="${gx.cx}" y="${v4Y + dPx * 0.55 + 25 * sc + 10}" fill="${gx.hasCollision ? p.hvRed : p.inkMuted}" font-size="7.2" font-weight="700" text-anchor="middle">XT${k + 1}</text>
      `).join('')}
      ${svgDimV(v2X - 18, v4Y, v4Y + dPx, `D = ${cabDmm}`, p, -8)}
      <text x="${v2X + wPx / 2}" y="${v4Y + dPx + 22}" fill="${p.ink}" font-size="10.2" font-weight="800" text-anchor="middle">4. MẶT BẰNG ĐÁY TỦ (${outN}×LỖ Φ50 + LỖ TỔNG Φ100)</text>
    </g>

    <!-- ================================================================= -->
    <!-- 3. MẶT CẮT NGANG BÊN TỦ (Uniform sc, Exact H × D Alignment)       -->
    <!-- ================================================================= -->
    <g>
      <polygon points="${v3X - 5},${topY - 9} ${v3X + dPx + 6},${topY - 2} ${v3X + dPx + 6},${topY} ${v3X - 5},${topY}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      <rect x="${v3X}" y="${topY}" width="${dPx}" height="${hPx}" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.8"/>
      <line x1="${v3X + 20 * sc}" y1="${topY + 20 * sc}" x2="${v3X + 20 * sc}" y2="${botY - 20 * sc}" stroke="${p.ink}" stroke-width="1.8"/>
      <!-- Main MCCB true depth side profile -->
      <rect x="${v3X + 22 * sc}" y="${mainY}" width="${(lay.main_mccb_d_mm || 110) * sc}" height="${mainHpx}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="${v3X + 22 * sc}" y="${busA_Y - 10 * sc}" width="${32 * sc}" height="${busC_Y - busA_Y + 20 * sc}" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="0.9"/>
      <rect x="${v3X + 22 * sc}" y="${branchY}" width="${85 * sc}" height="${branchHpx}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
      ${svgDimH(v3X, v3X + dPx, topY - 16, `D = ${cabDmm}`, p, -5)}
      <text x="${v3X + dPx / 2}" y="${botY + 20}" fill="${p.ink}" font-size="10.2" font-weight="800" text-anchor="middle">3. MẶT CẮT NGANG</text>
    </g>

    <!-- ================================================================= -->
    <!-- RIGHT PANEL: BẢNG THÔNG SỐ & KIỂM TRA KHOẢNG CÁCH LẮP ĐẶT 1:1     -->
    <!-- ================================================================= -->
    <g transform="translate(${panelX}, 82)" font-size="9" fill="${p.ink}">
      <rect x="0" y="0" width="${panelW}" height="596" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <rect x="0" y="0" width="${panelW}" height="28" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1"/>
      <text x="${panelW / 2}" y="18" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">KIỂM TRA LẮP ĐẶT 1:1 (mm)</text>

      <text x="12" y="48" font-weight="800">1. THÔNG SỐ KỸ THUẬT TỦ:</text>
      <text x="18" y="66" fill="${p.inkMid}">• MBA / U_đm: <tspan font-weight="800" fill="${p.lvBlue}">${elec.mba_kva} kVA (0,4kV)</tspan></text>
      <text x="18" y="83" fill="${p.inkMid}">• Kích thước vỏ (W×H×D): <tspan font-weight="800" fill="${p.ink}">${esc(elec.cabinet_size_mm)} mm</tspan></text>
      <text x="18" y="100" fill="${p.inkMid}">• AT tổng 3P: <tspan font-weight="800" fill="${p.hvRed}">AT-${elec.mccb_a}A</tspan> (${lay.main_mccb_w_mm}×${lay.main_mccb_h_mm}mm)</text>
      <text x="18" y="117" fill="${p.inkMid}">• Đo đếm: Công tơ 3P + Modem + 03 TI ${esc(elec.ti_ratio)}</text>
      <text x="18" y="134" fill="${p.inkMid}">• Thanh cái đồng: ${esc(elec.busbar_spec)} (SM40)</text>
      <text x="18" y="151" fill="${p.inkMid}">• Xuất tuyến: <tspan font-weight="800">${outN} × MCCB ${lay.branch_mccb_a}A</tspan> (b=${branchWmm}×${branchHmm}mm)</text>

      <line x1="10" y1="166" x2="${panelW - 10}" y2="166" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <text x="12" y="186" font-weight="800" fill="${p.dimCyan}">2. PHÉP TÍNH BỀ RỘNG THỰC TẾ (TRỤC X):</text>
      <text x="18" y="206" fill="${p.inkMid}">• Thành trái + vách ngăn + thành phải:</text>
      <text x="26" y="222" font-weight="700">20 + 15 + 20 = 55 mm</text>
      <text x="18" y="242" fill="${p.inkMid}">• Ngăn đo đếm kẹp chì (W_đo):</text>
      <text x="26" y="258" font-weight="700">${lay.metering_bay_w_mm} mm <tspan font-weight="400" fill="${p.inkMuted}">(Đủ công tơ 175 + RF 90)</tspan></text>
      <text x="18" y="278" fill="${p.inkMid}">• Bề rộng thông thủy ngăn PP thực có:</text>
      <text x="26" y="295" font-weight="800" fill="${p.lvBlue}">W_pp = ${cabWmm} − 55 − ${lay.metering_bay_w_mm} = ${lay.dist_bay_w_mm} mm</text>
      <text x="18" y="316" fill="${p.inkMid}">• Bề rộng cần để lắp ${outN} MCCB nhánh:</text>
      <text x="26" y="332" font-weight="700">2×${lay.branch_side_margin_mm} (mép) + ${outN}×${branchWmm} + ${outN - 1}×${lay.branch_gap_min_mm} (khe)</text>
      <text x="26" y="349" font-weight="800" fill="${lay.fits_width ? p.gndGreen : p.hvRed}">ΣW_pp,yc = ${lay.req_breakers_w_mm} mm (Min tủ: ${lay.recommended_cab_w_mm}mm)</text>

      <!-- Fit Width Verdict Box -->
      <rect x="12" y="362" width="${panelW - 24}" height="46" rx="4" fill="${lay.fits_width ? '#dcfce7' : '#fee2e2'}" stroke="${lay.fits_width ? p.gndGreen : p.hvRed}" stroke-width="1.4"/>
      <text x="${panelW / 2}" y="381" fill="${lay.fits_width ? '#166534' : '#991b1b'}" font-size="9.5" font-weight="800" text-anchor="middle">
        ${lay.fits_width ? `✓ ĐẠT BỀ RỘNG (${lay.dist_bay_w_mm} ≥ ${lay.required_dist_bay_w_mm} mm)` : `✗ KHÔNG LẮP VỪA! THIẾU ${lay.overflow_w_mm} mm`}
      </text>
      <text x="${panelW / 2}" y="398" fill="${lay.fits_width ? '#166534' : '#991b1b'}" font-size="8.6" font-weight="700" text-anchor="middle">
        ${lay.fits_width ? `Khe hở giữa 2 AT thực tế: δ = ${gapMm} mm (≥ 25mm)` : `Khuyến nghị tăng W_tủ lên ≥ ${lay.recommended_cab_w_mm} mm`}
      </text>

      <line x1="10" y1="422" x2="${panelW - 10}" y2="422" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <text x="12" y="442" font-weight="800" fill="${p.dimCyan}">3. KIỂM TRA CHIỀU CAO (TRỤC Y):</text>
      <text x="18" y="460" fill="${p.inkMid}">• AT tổng (${lay.main_mccb_h_mm}) + Thanh cái (${busZoneMm})</text>
      <text x="18" y="476" fill="${p.inkMid}">  + AT nhánh (${branchHmm}) + Khe uốn cáp (≥155):</text>
      <text x="26" y="494" font-weight="800" fill="${lay.fits_height ? p.gndGreen : p.hvRed}">
        ΣH_yc = ${lay.required_h_mm} mm vs H_tủ = ${cabHmm} mm (${lay.fits_height ? 'ĐẠT' : `THIẾU ${lay.overflow_h_mm}mm`})
      </text>

      <line x1="10" y1="510" x2="${panelW - 10}" y2="510" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <text x="12" y="530" font-weight="800">4. KHOẢNG CÁCH AN TOÀN CÁCH ĐIỆN:</text>
      <text x="18" y="548" fill="${p.inkMid}">• Khe pha-pha hở giữa các AT: ≥ 25 mm</text>
      <text x="18" y="564" fill="${p.inkMid}">• Khoảng cách từ cực ra tới lỗ cáp: ≥ 155 mm</text>
      <text x="18" y="580" fill="${p.inkMid}">• Khả năng chịu ngắn mạch thanh cái: ${elec.i_sc_lv_ka} kA</text>
    </g>

    <!-- Wiring Color Legend Bottom Left (y=696..816) -->
    <g transform="translate(34, 696)" font-size="9.5" fill="${p.ink}">
      <rect x="0" y="0" width="722" height="120" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.1"/>
      <text x="14" y="20" font-weight="800">CHÚ GIẢI ĐI DÂY &amp; TIÊU CHUẨN CHẾ TẠO TỦ HẠ THẾ (QĐ 178/QĐ-HĐTV EVNCPC):</text>
      <line x1="16" y1="38" x2="48" y2="38" stroke="${p.phaseA}" stroke-width="4"/><text x="56" y="42">Pha A (L1 - Vàng)</text>
      <line x1="162" y1="38" x2="194" y2="38" stroke="${p.phaseB}" stroke-width="4"/><text x="202" y="42">Pha B (L2 - Xanh)</text>
      <line x1="312" y1="38" x2="344" y2="38" stroke="${p.phaseC}" stroke-width="4"/><text x="352" y="42">Pha C (L3 - Đỏ)</text>
      <line x1="448" y1="38" x2="480" y2="38" stroke="${p.phaseN}" stroke-width="4"/><text x="488" y="42">Trung tính (N - Đen)</text>
      <rect x="606" y="32" width="26" height="10" fill="url(#peStripe)" stroke="${p.ink}" stroke-width="0.8"/><text x="638" y="42">Tiếp địa PE</text>
      <text x="14" y="64" fill="${p.inkMid}">• Toàn bộ khí cụ trên bản vẽ thể hiện đúng kích thước vật lý theo mm (không thu nhỏ cưỡng bức); khe mép ≥ 35mm, khe giữa MCCB ≥ 25mm.</text>
      <text x="14" y="82" fill="${p.inkMid}">• Dây nhị thứ đo đếm 2,5mm² (mạch dòng TI) &amp; 1,5mm² (mạch áp) đi trong máng nhựa 40×60; thanh cái đồng bọc gen co nhiệt theo màu pha.</text>
      <text x="14" y="100" fill="${p.inkMid}">• Tôn dày 2mm sơn tĩnh điện RAL 7035, có lỗ niêm chì &amp; cánh nối đất PE (chi tiết chế tạo vỏ tủ xem tờ <tspan font-weight="800" fill="${p.ink}">BV-08</tspan>).</text>
    </g>

    ${cadTitleBlock(inp, `TỦ ĐIỆN HẠ THẾ 3 PHA ${elec.mba_kva}kVA (${elec.cabinet_size_mm})`, 'BV-07', cabHmm > 1400 ? '1:20' : '1:10', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET Đ-06: CHI TIẾT CHẾ TẠO XÀ THÉP MẠ KẼM & BẢNG KÊ NGUYÊN VẬT LIỆU
// (MATCHING REAL BAN-VE.pdf XÀ ĐỠ MBA / XÀ FCO / XÀ CSV FORMAT!)
// =========================================================================
export function renderCrossarmDetailSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const g = result.geometry;
  const st = result.structural;
  const W = 1320, H = 840;
  const is16m = g.station_type === 'treo_cot_doi_ngang_16m';
  const isGian = g.station_type === 'gian_2cot';

  // Primary crossarm fabrication table & geometry matched to active station type
  const mainArmCode = is16m ? 'XĐMBA-2 & XD-FCO-16m' : (isGian ? 'XĐ-GIAN-2C & XCC-2C' : 'XĐ-MBA-LT(4.0) & XCC-LT(2.0)');
  const beamProfile = is16m ? 'U160x68x5' : (isGian ? 'U160x68x5' : 'U140x62x4.9');
  const beamLenMm = is16m ? 2350 : (isGian ? 3400 : 1690);
  const fcoLenMm = is16m ? 1850 : 1430;
  const braceProfile = is16m ? 'L75x75x7' : 'L80x80x8';
  const braceLenMm = is16m ? 1120 : 1090;

  // True 1:1 uniform millimeter coordinate system aligned vertically across View 1, Plan View & Chi tiết ①②
  const sArm = 492 / beamLenMm;
  const armX0 = 36;
  const toArmX = (mm) => +(armX0 + mm * sArm).toFixed(1);
  const beamWpx = +(beamLenMm * sArm).toFixed(1);
  const fcoWpx = +(fcoLenMm * sArm).toFixed(1);
  const poleRmm = Math.round((g.pole_bot_r_m || 0.14) * 1000 * 0.8);

  // Exact hole coordinates & dimension segments summing strictly to beamLenMm / fcoLenMm!
  const beamSpec = isGian
    ? { polesMm: [300, 3100], feetMm: [1275, 2125], tcMm: 1700, holesMm: [300, 1275, 1700, 2125, 3100], segs: [300, 975, 425, 425, 975, 300] }
    : is16m
      ? { polesMm: [180, 1140], feetMm: [1320, 2170], tcMm: 1745, holesMm: [180, 1140, 1320, 1745, 2170], segs: [180, 960, 180, 425, 425, 180] }
      : { polesMm: [180], feetMm: [720, 1570], tcMm: 1145, holesMm: [60, 180, 350, 600, 720, 1145, 1570], segs: [350, 370, 425, 425, 120] };

  const fcoSpec = fcoLenMm === 1850
    ? { holesMm: [425, 925, 1425], segs: [425, 500, 500, 425] }
    : { holesMm: [215, 715, 1215], segs: [215, 500, 500, 215] };

  let beamSegDims = '';
  let accMm = 0;
  beamSpec.segs.forEach((seg) => {
    beamSegDims += svgDimH(toArmX(accMm), toArmX(accMm + seg), 96, String(seg), p, 12, p.dimCyan, 9.2);
    accMm += seg;
  });

  let fcoSegDims = '';
  let fAccMm = 0;
  fcoSpec.segs.forEach((seg) => {
    fcoSegDims += svgDimH(toArmX(fAccMm), toArmX(fAccMm + seg), 184, String(seg), p, 12, p.dimCyan, 9.2);
    fAccMm += seg;
  });

  // Build itemized steel fabrication table (like BAN-VE.pdf cs_04_09.png!)
  const steelMembers = is16m ? [
    ['1', 'Thanh xà đỡ MBA chính (XĐMBA-2)', 'U160x68x5', '2350', '2', '32,45', '64,90'],
    ['2', 'Trụ chống đứng MBA', 'U160x68x5', '4000', '1', '55,20', '55,20'],
    ['3', 'Thanh đỡ đáy máy + bản mã', 'U120 / -10x200', '980', '4', '14,85', '59,40'],
    ['4', 'Thanh xà FCO cột 16m (XD-FCO)', 'L70x70x7', '1850', '2', '13,65', '27,30'],
    ['5', 'Thanh chống xiên & bắt FCO', 'L50x50x5 / -8x80', '949', '4', '4,12', '16,48'],
    ['6', 'Xà sứ trung gian (STG_MBA + FCO)', 'L70x70x7', '1700', '4', '13,20', '52,80'],
    ['7', 'Cùm treo MBA & Giá tủ (CMBA + XTD)', 'L70x7 / -8x80', '800', '4', '11,45', '45,80'],
    ['8', 'Giá lắp CSV trên nắp MBA (TĐ-CSV)', 'L50x50x5', '1100', '1', '4,06', '4,06'],
    ['9', 'Bu lông, đai ốc, vòng đệm M16/M18', 'M16-M18', '50–420', '36', '0,38', '13,68'],
    ['10', 'Que hàn điện E42 (h = 6mm)', 'E42', '-', '-', '-', '3,80'],
  ] : [
    ['1', 'Thanh xà đỡ MBA chính (XĐ-MBA)', beamProfile, String(beamLenMm), '2', '24,80', '49,60'],
    ['2', 'Thanh chống xiên đỡ xà MBA', braceProfile, String(braceLenMm), '2', '10,55', '21,10'],
    ['3', 'Thanh đỡ đáy MBA + bản mã gân', 'U120 / -10x160', '920', '4', '14,15', '56,60'],
    ['4', 'Thanh xà cầu chì tự rơi (XCC)', 'L80x80x8', String(fcoLenMm), '2', '13,80', '27,60'],
    ['5', 'Thanh xà sứ đỡ & CSV (XSĐ-CSV)', 'L70x70x7', '1660', '2', '12,24', '24,48'],
    ['6', 'Khung thanh chống MBA (TC-MBA)', '2×U100 + L50x5', '4400', '1', '125,17', '125,17'],
    ['7', 'Tăng đơ giữ MBA + Cổ dê ôm cột', 'Φ18 / -8x80', '460–600', '4', '4,65', '18,60'],
    ['8', 'Giá lắp tủ điện hạ thế', 'L63x63x6', '950', '2', '6,10', '12,20'],
    ['9', 'Bu lông, đai ốc, vòng đệm M16/M18', 'M16-M18', '50–400', '32', '0,36', '11,52'],
    ['10', 'Que hàn điện E42 (h = 6mm)', 'E42', '-', '-', '-', '3,20'],
  ];

  const totalRawKg = steelMembers.reduce((acc, r) => acc + parseFloat(r[6].replace(',', '.')), 0);
  const totalGalvKg = +(totalRawKg * 1.04).toFixed(2);

  // Number bubble helper ① ② ③
  const bubble = (cx, cy, num, px, py) => `
    <line x1="${px}" y1="${py}" x2="${cx}" y2="${cy}" stroke="${p.ink}" stroke-width="0.9"/>
    <circle cx="${cx}" cy="${cy}" r="9" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>
    <text x="${cx}" y="${cy + 3.5}" fill="${p.ink}" font-size="9.5" font-weight="800" text-anchor="middle">${num}</text>
  `;

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-cad-mm-per-px="${(1 / sArm).toFixed(8)}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="38" y="48" fill="${p.ink}" font-size="14.5" font-weight="800">CHI TIẾT CHẾ TẠO XÀ THÉP MẠ KẼM NHÚNG NÓNG (${esc(mainArmCode)}) — BV-07</text>

    <!-- =============================================================== -->
    <!-- 1. HÌNH CHIẾU ĐỨNG & BẰNG XÀ ĐỠ MBA (TOP LEFT: x=48..620)       -->
    <!-- =============================================================== -->
    <g transform="translate(55, 76)">
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.5" font-weight="800">1. LẮP GHÉP BỘ XÀ ĐỠ MBA (${esc(beamProfile)}, L = ${beamLenMm}mm)</text>

      <!-- Pole stub (1 or 2 poles at exact mm centers!) -->
      ${beamSpec.polesMm.map((pmm) => {
        const px = toArmX(pmm);
        const rw = Math.max(10, poleRmm * sArm);
        return `<rect x="${px - rw}" y="34" width="${rw * 2}" height="156" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>`;
      }).join('')}

      <!-- Main Horizontal U-Beam at exact uniform scale -->
      <rect x="${armX0}" y="66" width="${beamWpx}" height="26" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="${armX0}" y1="71" x2="${armX0 + beamWpx}" y2="71" stroke="${p.inkMid}" stroke-width="0.8" stroke-dasharray="6,3"/>
      <line x1="${armX0}" y1="87" x2="${armX0 + beamWpx}" y2="87" stroke="${p.inkMid}" stroke-width="0.8" stroke-dasharray="6,3"/>

      <!-- Diagonal Brace L75/L80 (attached from last pole face to beam brace point) -->
      ${(() => {
        const lastPoleEdge = toArmX(beamSpec.polesMm[beamSpec.polesMm.length - 1] + poleRmm);
        const braceTopX = toArmX(Math.min(beamSpec.feetMm[0] - 80, beamSpec.polesMm[beamSpec.polesMm.length - 1] + 540));
        return `<polygon points="${lastPoleEdge},162 ${braceTopX},92 ${braceTopX + 16},92 ${lastPoleEdge},178" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>`;
      })()}

      <!-- Vertical MBA Support Prop / TC-MBA top stub at exact mm -->
      <rect x="${toArmX(beamSpec.tcMm) - 12}" y="92" width="24" height="98" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <!-- Transverse MBA base rails at EXACT 850mm center spacing -->
      ${beamSpec.feetMm.map((fmm) => `<rect x="${toArmX(fmm) - 7}" y="54" width="14" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>`).join('')}
      <!-- Bolt holes along beam aligned 1-to-1 vertically with Chi tiết ① -->
      ${beamSpec.holesMm.map((hmm) => `<circle cx="${toArmX(hmm)}" cy="79" r="3" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>`).join('')}

      <!-- Cleanly separated callout bubbles -->
      ${bubble(toArmX(beamSpec.feetMm[0]) - 64, 32, '1', toArmX(beamSpec.feetMm[0]) - 64, 66)}
      ${bubble(toArmX(beamSpec.polesMm[beamSpec.polesMm.length - 1]) + 72, 166, '2', toArmX(beamSpec.polesMm[beamSpec.polesMm.length - 1]) + 46, 132)}
      ${bubble(toArmX(beamSpec.tcMm) + 46, 152, '3', toArmX(beamSpec.tcMm) + 12, 152)}
      ${bubble(toArmX(beamSpec.feetMm[1]) + 34, 32, '4', toArmX(beamSpec.feetMm[1]) + 7, 58)}

      ${svgDimH(armX0, armX0 + beamWpx, 206, `L = ${beamLenMm} mm (Σ khớp 100%)`, p)}
      ${svgDimH(toArmX(beamSpec.feetMm[0]), toArmX(beamSpec.feetMm[1]), 42, '850 (Tim chân MBA)', p, -6)}

      <!-- Plan View (Hình chiếu bằng 2 thanh U song song — dóng thẳng X!) -->
      <g transform="translate(0, 224)">
        <text x="0" y="10" fill="${p.inkMid}" font-size="10" font-weight="700">HÌNH CHIẾU BẰNG XÀ ĐỠ MBA (ĐỒNG TỈ LỆ 1px=${(1 / sArm).toFixed(1)}mm):</text>
        <rect x="${armX0}" y="24" width="${beamWpx}" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        <rect x="${armX0}" y="76" width="${beamWpx}" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        ${beamSpec.polesMm.map((pmm) => `<circle cx="${toArmX(pmm)}" cy="57" r="${Math.max(11, poleRmm * sArm)}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>`).join('')}
        ${beamSpec.feetMm.map((fmm) => `<rect x="${toArmX(fmm) - 7}" y="16" width="14" height="82" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>`).join('')}
        ${svgDimV(armX0 - 18, 24, 90, '480', p)}
      </g>
    </g>

    <!-- =============================================================== -->
    <!-- 2. KHAI TRIỂN CHI TIẾT KHOAN LỖ TỪNG THANH (ĐVT: mm — TỔNG CHÍNH XÁC) -->
    <!-- =============================================================== -->
    <g transform="translate(55, 424)">
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.5" font-weight="800">2. KHAI TRIỂN CHI TIẾT KHOAN LỖ (CÙNG TỈ LỆ — TỔNG CÁC ĐOẠN BẰNG CHIỀU DÀI THỰC)</text>

      <!-- CHI TIẾT 1: Thanh xà chính U140/U160 (Dóng thẳng từ Mục 1!) -->
      <text x="0" y="34" fill="${p.ink}" font-size="10" font-weight="700">CHI TIẾT ① — THANH XÀ CHÍNH (${esc(beamProfile)}, L = ${beamLenMm}mm, 02 thanh):</text>
      <rect x="${armX0}" y="54" width="${beamWpx}" height="28" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="${armX0}" y1="68" x2="${armX0 + beamWpx}" y2="68" stroke="${p.hvRed}" stroke-width="0.6" stroke-dasharray="10,3,2,3"/>
      ${beamSpec.holesMm.map((hmm) => `
        <circle cx="${toArmX(hmm)}" cy="68" r="3.8" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <line x1="${toArmX(hmm)}" y1="60" x2="${toArmX(hmm)}" y2="76" stroke="${p.hvRed}" stroke-width="0.6"/>
      `).join('')}
      <text x="${toArmX(beamSpec.holesMm[0])}" y="50" fill="${p.hvRed}" font-size="8.2" font-weight="700" text-anchor="middle">Ø18</text>
      <text x="${toArmX((beamSpec.feetMm[0] + beamSpec.feetMm[1]) / 2)}" y="50" fill="${p.hvRed}" font-size="8.2" font-weight="700" text-anchor="middle">4×Ø20 (Bắt chân MBA — 850mm)</text>
      ${beamSegDims}

      <!-- CHI TIẾT 2: Thanh xà FCO (Tỉ lệ thực tế so với Xà chính + Tổng chính xác = fcoLenMm!) -->
      <text x="0" y="130" fill="${p.ink}" font-size="10" font-weight="700">CHI TIẾT ② — THANH XÀ FCO (${is16m ? 'L70x70x7' : 'L80x80x8'}, L = ${fcoLenMm}mm, 02 thanh):</text>
      <rect x="${armX0}" y="150" width="${fcoWpx}" height="22" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      ${fcoSpec.holesMm.map((hmm) => `<circle cx="${toArmX(hmm)}" cy="161" r="3.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>`).join('')}
      <text x="${toArmX(fcoSpec.holesMm[1])}" y="146" fill="${p.hvRed}" font-size="8.2" font-weight="700" text-anchor="middle">3×Lỗ Ø18 bắt FCO (cách nhau 500mm, L=${fcoLenMm}mm)</text>
      ${fcoSegDims}

      <!-- CHI TIẾT 3: Cổ dê ôm cột, Tấm bắt FCO (L=320) & Giá TĐ-CSV (L=350) cùng tỉ lệ sArm để DLI đo đúng 320mm & 350mm! -->
      <g transform="translate(0, 200)">
        ${(() => {
          const wFcoPlate = +(320 * sArm).toFixed(2);
          const hFcoPlate = +(80 * sArm).toFixed(2);
          const wTdCsv = +(350 * sArm).toFixed(2);
          const hTdCsv = +(50 * sArm).toFixed(2);
          const xPlate = 192;
          const xTd = Math.max(352, xPlate + wFcoPlate + 38);
          return `
            <text x="0" y="8" fill="${p.ink}" font-size="10" font-weight="700">CHI TIẾT ③ — CỔ DÊ (-8×80), TẤM BẮT FCO &amp; THANH ĐỠ CSV (TĐ-CSV L50×50×5):</text>
            <path d="M18,58 L54,58 A30,30 0 0,1 114,58 L150,58" fill="none" stroke="${p.ink}" stroke-width="3.6"/>
            <circle cx="32" cy="58" r="3" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
            <circle cx="136" cy="58" r="3" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
            <text x="84" y="76" fill="${p.inkMuted}" font-size="8.4" text-anchor="middle">Cổ dê -8×80 (Lỗ Ø20)</text>
            <rect x="${xPlate}" y="36" width="${wFcoPlate}" height="${Math.max(18, hFcoPlate)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
            <circle cx="${xPlate + 45 * sArm}" cy="${36 + Math.max(18, hFcoPlate) / 2}" r="3.2" fill="${p.bg}" stroke="${p.ink}"/>
            <circle cx="${xPlate + wFcoPlate - 45 * sArm}" cy="${36 + Math.max(18, hFcoPlate) / 2}" r="3.2" fill="${p.bg}" stroke="${p.ink}"/>
            ${svgDimH(xPlate, xPlate + wFcoPlate, 26, '320', p, -4, p.dimCyan, 8.2)}
            <text x="${xPlate + wFcoPlate / 2}" y="78" fill="${p.inkMuted}" font-size="8.4" text-anchor="middle">Tấm bắt FCO (L=320)</text>
            <rect x="${xTd}" y="38" width="${wTdCsv}" height="${Math.max(14, hTdCsv)}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
            <line x1="${xTd}" y1="42" x2="${xTd + wTdCsv}" y2="42" stroke="${p.inkMid}" stroke-width="0.8"/>
            <circle cx="${xTd + 30 * sArm}" cy="${38 + Math.max(14, hTdCsv) * 0.6}" r="3.2" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
            <circle cx="${xTd + wTdCsv - 30 * sArm}" cy="${38 + Math.max(14, hTdCsv) * 0.6}" r="3.2" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
            ${svgDimH(xTd, xTd + wTdCsv, 26, '350', p, -4, p.dimCyan, 8.2)}
            <text x="${xTd + wTdCsv / 2}" y="78" fill="${p.inkMuted}" font-size="8.4" text-anchor="middle">TĐ-CSV (L=350, 2×Ø20)</text>
          `;
        })()}
      </g>

      <!-- Technical Fabrication Notes -->
      <g transform="translate(0, 306)" font-size="9.2" fill="${p.inkMid}">
        <text x="0" y="0" fill="${p.ink}" font-weight="800">GHI CHÚ CHẾ TẠO XÀ THÉP:</text>
        <text x="0" y="15">1. Dùng thép hình XCT38 (fy = 240 N/mm²) theo TCVN 5709-2009. Mạ kẽm nhúng nóng dày ≥ 80µm theo TCVN 5408-2007.</text>
        <text x="0" y="30">2. Bu lông, đai ốc mạ kẽm chế tạo theo TCVN 1916:1995. Dùng que hàn E42, chiều cao mối hàn góc h ≥ 6mm.</text>
        <text x="0" y="45">3. Tổng khối lượng thép mạ kẽm toàn bộ trạm (kể cả phụ kiện & tiếp địa): ${st.total_steel_galv_kg} kg.</text>
      </g>
    </g>

    <!-- =============================================================== -->
    <!-- 3. BẢNG KÊ NGUYÊN VẬT LIỆU THÉP HÌNH (RIGHT: x=655..1285)       -->
    <!-- =============================================================== -->
    <g transform="translate(652, 74)" font-size="10" fill="${p.ink}">
      <text x="315" y="14" fill="${p.ink}" font-size="12.5" font-weight="800" text-anchor="middle">BẢNG KÊ NGUYÊN VẬT LIỆU CHẾ TẠO XÀ THÉP</text>
      <rect x="0" y="24" width="632" height="36" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="18" y="46" font-weight="800" text-anchor="middle">STT</text>
      <text x="136" y="46" font-weight="800" text-anchor="middle">Tên chi tiết</text>
      <text x="290" y="46" font-weight="800" text-anchor="middle">Quy cách</text>
      <text x="380" y="46" font-weight="800" text-anchor="middle">KT (mm)</text>
      <text x="444" y="46" font-weight="800" text-anchor="middle">SL</text>
      <text x="506" y="40" font-weight="800" text-anchor="middle">KL ĐV</text>
      <text x="506" y="53" font-weight="700" font-size="8.5" text-anchor="middle">(kg)</text>
      <text x="588" y="40" font-weight="800" text-anchor="middle">KL Toàn bộ</text>
      <text x="588" y="53" font-weight="700" font-size="8.5" text-anchor="middle">(kg)</text>

      ${steelMembers.map((r, idx) => {
        const ry = 60 + idx * 32;
        return `
          <rect x="0" y="${ry}" width="632" height="32" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.7"/>
          <line x1="36" y1="${ry}" x2="36" y2="${ry + 32}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="242" y1="${ry}" x2="242" y2="${ry + 32}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="342" y1="${ry}" x2="342" y2="${ry + 32}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="420" y1="${ry}" x2="420" y2="${ry + 32}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="468" y1="${ry}" x2="468" y2="${ry + 32}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <line x1="544" y1="${ry}" x2="544" y2="${ry + 32}" stroke="${p.inkMuted}" stroke-width="0.6"/>
          <text x="18" y="${ry + 20}" text-anchor="middle">${r[0]}</text>
          <text x="44" y="${ry + 20}" font-weight="600">${esc(r[1])}</text>
          <text x="292" y="${ry + 20}" fill="${p.lvBlue}" font-weight="700" text-anchor="middle">${esc(r[2])}</text>
          <text x="381" y="${ry + 20}" text-anchor="middle">${esc(r[3])}</text>
          <text x="444" y="${ry + 20}" text-anchor="middle">${esc(r[4])}</text>
          <text x="536" y="${ry + 20}" text-anchor="end">${esc(r[5])}</text>
          <text x="624" y="${ry + 20}" font-weight="700" text-anchor="end">${esc(r[6])}</text>
        `;
      }).join('')}

      <!-- Summary Rows (Chưa mạ kẽm / Đã mạ kẽm +4% / Tổng KL trạm) -->
      ${[
        ['Tổng khối lượng thép đen chưa mạ kẽm (bộ xà chính):', `${totalRawKg.toFixed(2).replace('.', ',')} kg`, p.ink],
        ['Tổng khối lượng đã mạ kẽm nhúng nóng (+4% kẽm):', `${totalGalvKg.toFixed(2).replace('.', ',')} kg`, p.lvBlue],
        ['Tổng khối lượng thép mạ kẽm toàn bộ dự toán trạm:', `${st.total_steel_galv_kg} kg`, p.hvRed],
      ].map(([lbl, val, col], k) => {
        const sy = 380 + k * 30;
        return `
          <rect x="0" y="${sy}" width="632" height="30" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1"/>
          <text x="14" y="${sy + 19}" font-weight="800" fill="${p.ink}">${lbl}</text>
          <text x="622" y="${sy + 19}" font-weight="800" font-size="11" fill="${col}" text-anchor="end">${val}</text>
        `;
      }).join('')}

      <!-- Compact Table of All Steel Assemblies from Active BOM -->
      <text x="0" y="496" fill="${p.dimCyan}" font-size="10.5" font-weight="800">DANH MỤC HẠNG MỤC THÉP HÌNH TRONG BẢNG DỰ TOÁN HIỆN TẠI:</text>
      <rect x="0" y="504" width="632" height="114" fill="${p.tblAltBg}" stroke="${p.inkMuted}" stroke-width="0.9"/>
      ${(st.crossarm_items || []).slice(0, 8).map((ci, k) => `
        <text x="10" y="${519 + k * 13.5}" fill="${p.ink}" font-size="8.6">• [${esc(ci.code)}] ${esc(ci.name.slice(0, 56))} — <tspan fill="${p.lvBlue}" font-weight="700">${ci.mass_kg} kg</tspan></text>
      `).join('')}
    </g>

    ${cadTitleBlock(inp, `CHI TIẾT CHẾ TẠO XÀ THÉP MẠ KẼM (${mainArmCode})`, 'BV-07', '1:20', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET Đ-07: MẶT BẰNG & MẶT CẮT MÓNG CỘT BTLT + MÓNG THANH CHỐNG
// (MATCHING REAL BAN-VE.pdf MÓNG CỘT & MÓNG THANH CHỐNG MBA FORMAT!)
// =========================================================================
export function renderFoundationPlanSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const g = result.geometry;
  const st = result.structural;
  const fnd = st.foundation_spec || { code: 'MT-1', display_code: 'MT-1', name: 'Móng đơn MT-1', length_mm: 1900, width_mm: 1400, depth_mm: 1600, bt_mong_m3: 0.706, bt_lot_m3: 0.150, bt_chen_m3: 0.067, rebar_kg: 9.66, formwork_m2: 5.48, excavation_m3: 4.256 };
  const fndCodeDisp = fnd.display_code || fnd.code || 'MT-1';
  const W = 1320, H = 840;
  const isDouble = Boolean(fnd.is_double);
  const isKiosk = fnd.code === 'BT-KIOSK';
  const isSteelFnd = fnd.code === 'M-CS';
  const is16m = g.station_type === 'treo_cot_doi_ngang_16m';
  const hasTcFnd = (result.sample_drawings?.selected_sample_ids || []).includes('TBA-129');
  const tcSpec = st.tc_foundation_spec || { length_mm: 600, width_mm: 600, depth_mm: 500, bt_mong_m3: 0.18, bolt_qty: 2, bolt_spec: 'Bulong, đai ốc M18x300' };
  const buriedMm = fnd.depth_mm || Math.max(1200, Math.round((g.pole_buried_m || 1.6) * 1000));

  const rebarRows = isKiosk ? [
    ['1', 'Thép lưới đáy bệ móng (phương X)', 'Ø12 - CB300', '4100', '22', '3,64', '80,08'],
    ['2', 'Thép lưới đáy bệ móng (phương Y)', 'Ø12 - CB300', '2700', '30', '2,40', '72,00'],
    ['3', 'Thép lưới trên + thành hố thu dầu', 'Ø12 - CB300', '3800', '42', '3,38', '141,96'],
    ['4', 'Thép đai & thép cấu tạo góc', 'Ø8 - CB240', '1650', '140', '0,65', '91,00'],
  ] : isSteelFnd ? [
    ['1', 'Thép lưới đáy móng (2 phương X, Y)', 'Ø14 - CB300', '1720', '24', '2,08', '49,92'],
    ['2', 'Thép dọc cổ móng trụ vuông', 'Ø16 - CB300', '2050', '16', '3,24', '51,84'],
    ['3', 'Thép đai gia cường cổ móng (@150)', 'Ø8 - CB240', '4100', '14', '1,62', '22,68'],
    ['4', 'Bu lông neo chân trụ sắt + bản mã', '8×M24 - 5.6', '900', '8', '5,07', '40,56'],
  ] : isDouble ? [
    ['1', 'Thép chủ chịu lực đáy móng (dọc)', 'Ø12 - CB300', '3250', '11', '2,89', '31,79'],
    ['2', 'Thép phân bố đáy móng (ngang)', 'Ø10 - CB240', '2050', '18', '1,26', '22,68'],
    ['3', 'Thép đai gia cường cổ móng (2 cổ)', 'Ø8 - CB240', '2680', '8', '1,00', '8,03'],
  ] : [
    ['1', 'Thép chủ chịu lực đáy móng (dọc)', 'Ø10 - CB240', '2080', '10', '1,28', '12,80'],
    ['2', 'Thép phân bố đáy móng (ngang)', 'Ø10 - CB240', '1480', '12', '0,91', '10,92'],
    ['3', 'Thép đai gia cường cổ móng', 'Ø8 - CB240', '2420', '5', '0,90', '4,48'],
  ];

  const tcConc = String(tcSpec.bt_mong_m3 ?? 0.18).replace('.', ',');
  const tcLenMm = tcSpec.length_mm || 600;
  const tcWidMm = tcSpec.width_mm || 600;
  const tcDim = `${tcLenMm}×${tcWidMm}`;
  const tcBolt = `${tcSpec.bolt_qty || 2}× ${tcSpec.bolt_spec || 'Bulong M18×300'}`;

  // UNIFORM MILLIMETER SCALE FOR FOUNDATION SECTION 1 & PLAN VIEW 2 (aligned vertically at planCx!)
  const sFnd = Math.min(276 / fnd.length_mm, 150 / fnd.width_mm, 195 / (buriedMm + 500));
  const fndLpx = fnd.length_mm * sFnd;
  const fndWpx = fnd.width_mm * sFnd;
  const leanOffPx = Math.max(6, 100 * sFnd);
  const fndBlockHpx = Math.max(24, (isKiosk ? 350 : 450) * sFnd);
  const buriedPx = buriedMm * sFnd;
  const poleBotDiaMm = st.pole_spec?.bot_dia_mm || 350;
  const poleTopDiaMm = st.pole_spec?.top_dia_mm || 190;
  const poleRpx = Math.max(8, (poleBotDiaMm / 2) * sFnd);
  const poleTopRpx = Math.max(6, (poleTopDiaMm / 2 + 25) * sFnd);
  const poleSpMm = Math.round((g.pole_spacing_m || 0) * 1000);
  const halfSpPx = (poleSpMm / 2) * sFnd;
  const planCx = 216;
  const fndLeftX = planCx - fndLpx / 2;
  const fndRightX = planCx + fndLpx / 2;
  const clr = st.clearances || g.clearances || {};
  const coverMm = clr.pole_to_footing_edge_mm ?? Math.round((fnd.length_mm - (poleSpMm + poleBotDiaMm)) / 2);

  // Uniform scale for Section 3 (Móng TC-MBA) matched identically to Section 1 & 2 (`sFnd`)!
  const sTc = sFnd;
  const tcLpx = tcLenMm * sTc;
  const tcWpx = tcWidMm * sTc;
  const tcHpx = 900 * sTc;
  const tcCx = 116;

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-cad-mm-per-px="${(1 / sFnd).toFixed(8)}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="38" y="48" fill="${p.ink}" font-size="14.5" font-weight="800">MẶT BẰNG &amp; MẶT CẮT MÓNG CỘT (${esc(fnd.code)}) — PL-04</text>

    <!-- =============================================================== -->
    <!-- 1. MẶT CẮT ĐỨNG A-A MÓNG CỘT BTLT (TRUE sFnd, aligned with M2!)-->
    <!-- =============================================================== -->
    <g transform="translate(55, 76)">
      ${(() => {
        const gLineY = 62;
        const botY = gLineY + buriedPx;
        const blockTopY = botY - fndBlockHpx;
        const collarH = Math.max(24, (isDouble ? 550 : 600) * sFnd);
        const collarW = isDouble ? Math.min(fndLpx - 10, (poleSpMm + poleBotDiaMm + 360) * sFnd) : Math.max(poleRpx * 2 + 24, 900 * sFnd);
        return `
          <text x="0" y="12" fill="${p.dimCyan}" font-size="11.2" font-weight="800">1. MẶT CẮT ĐỨNG A-A MÓNG ${esc(fnd.code)} (H=${buriedMm}mm, 1px=${(1 / sFnd).toFixed(1)}mm)</text>
          <line x1="20" y1="${gLineY}" x2="410" y2="${gLineY}" stroke="${p.frame}" stroke-width="2"/>
          <rect x="20" y="${gLineY}" width="390" height="14" fill="url(#soilHatch)"/>
          <polyline points="${fndLeftX - 38},${gLineY} ${fndLeftX - leanOffPx},${botY + 12} ${fndRightX + leanOffPx},${botY + 12} ${fndRightX + 38},${gLineY}" fill="none" stroke="${p.warnAmber}" stroke-width="1.1" stroke-dasharray="6,3"/>
          <text x="26" y="${gLineY - 7}" fill="${p.ink}" font-size="9" font-weight="700">▽ ±0.000 MĐTN</text>

          ${isKiosk ? `
            <rect x="${fndLeftX}" y="${gLineY - 22}" width="${fndLpx}" height="${fndBlockHpx}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.5"/>
            <rect x="${fndLeftX}" y="${gLineY - 22}" width="${fndLpx}" height="${fndBlockHpx}" fill="url(#concHatch)"/>
            <rect x="${planCx - fndLpx * 0.34}" y="${gLineY + fndBlockHpx - 22}" width="${fndLpx * 0.68}" height="${Math.max(46, buriedPx * 0.65)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
            <text x="${planCx}" y="${gLineY + fndBlockHpx + 14}" fill="${p.hvRed}" font-size="9.2" font-weight="800" text-anchor="middle">HỐ THU DẦU SỰ CỐ</text>
          ` : isDouble ? `
            ${[-halfSpPx, halfSpPx].map((ox) => `
              <polygon points="${planCx + ox - poleTopRpx},26 ${planCx + ox + poleTopRpx},26 ${planCx + ox + poleRpx},${botY - 12} ${planCx + ox - poleRpx},${botY - 12}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
            `).join('')}
            <rect x="${planCx - collarW / 2}" y="${blockTopY - collarH}" width="${collarW}" height="${collarH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.3"/>
            <rect x="${planCx - collarW / 2}" y="${blockTopY - collarH}" width="${collarW}" height="${collarH}" fill="url(#concHatch)"/>
          ` : isSteelFnd ? `
            <!-- Cổ móng BTCT nổi +0.25m + bản mã chân trụ sắt + 8 bu lông neo M24 -->
            <rect x="${planCx - fndLpx * 0.34}" y="${gLineY - 18}" width="${fndLpx * 0.68}" height="${blockTopY - (gLineY - 18)}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.4"/>
            <rect x="${planCx - fndLpx * 0.34}" y="${gLineY - 18}" width="${fndLpx * 0.68}" height="${blockTopY - (gLineY - 18)}" fill="url(#concHatch)"/>
            <rect x="${planCx - fndLpx * 0.30}" y="${gLineY - 24}" width="${fndLpx * 0.60}" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
            <line x1="${planCx - fndLpx * 0.24}" y1="${gLineY - 30}" x2="${planCx - fndLpx * 0.24}" y2="${gLineY + 46}" stroke="${p.hvRed}" stroke-width="1.6"/>
            <line x1="${planCx + fndLpx * 0.24}" y1="${gLineY - 30}" x2="${planCx + fndLpx * 0.24}" y2="${gLineY + 46}" stroke="${p.hvRed}" stroke-width="1.6"/>
            <text x="${planCx}" y="${gLineY - 34}" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">Bản mã chân trụ + 8×M24×900</text>
          ` : `
            <polygon points="${planCx - poleTopRpx},26 ${planCx + poleTopRpx},26 ${planCx + poleRpx},${botY - 12} ${planCx - poleRpx},${botY - 12}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
            <rect x="${planCx - collarW / 2}" y="${blockTopY - collarH}" width="${collarW}" height="${collarH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.3"/>
            <rect x="${planCx - collarW / 2}" y="${blockTopY - collarH}" width="${collarW}" height="${collarH}" fill="url(#concHatch)"/>
          `}

          ${!isKiosk ? `
            <rect x="${fndLeftX}" y="${blockTopY}" width="${fndLpx}" height="${fndBlockHpx}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.8"/>
            <rect x="${fndLeftX}" y="${blockTopY}" width="${fndLpx}" height="${fndBlockHpx}" fill="url(#concHatch)"/>
            <line x1="${fndLeftX + 8}" y1="${botY - 8}" x2="${fndRightX - 8}" y2="${botY - 8}" stroke="${p.hvRed}" stroke-width="2"/>
          ` : ''}
          <rect x="${fndLeftX - leanOffPx}" y="${botY}" width="${fndLpx + leanOffPx * 2}" height="${Math.max(9, 100 * sFnd)}" fill="url(#leanHatch)" stroke="${p.ink}" stroke-width="1.1"/>

          <text x="${fndRightX + 18}" y="${blockTopY - 8}" fill="${p.ink}" font-size="8.8" font-weight="700">${isSteelFnd ? 'Cổ móng M150' : 'BT chèn M200'}</text>
          <text x="${fndRightX + 18}" y="${blockTopY + 14}" fill="${p.ink}" font-size="8.8" font-weight="700">BT móng M150</text>
          <text x="${fndRightX + 18}" y="${botY + 8}" fill="${p.ink}" font-size="8.8" font-weight="700">BT lót M100</text>

          ${svgDimV(30, gLineY, botY, `H = ${buriedMm}`, p)}
          ${!isKiosk ? `
            ${svgDimV(fndLeftX - 18, blockTopY, botY, `${isDouble ? 450 : 450}`, p, -6, p.dimCyan, 7.6)}
            <text x="${fndLeftX - 24}" y="${botY + 8}" fill="${p.inkMuted}" font-size="7.6" text-anchor="end">lót 100</text>
            ${!isSteelFnd ? `<text x="${planCx + poleTopRpx + 14}" y="${Math.max(42, gLineY - 18)}" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="start">Øđáy=${poleBotDiaMm}mm</text>` : ''}
          ` : ''}
          ${svgDimH(fndLeftX, fndRightX, botY + 26, `L = ${fnd.length_mm} mm`, p, 12)}
        `;
      })()}
    </g>

    <!-- =============================================================== -->
    <!-- 2. MẶT BẰNG MÓNG & LƯỚI CỐT THÉP (ĐỒNG TỈ LỆ sFnd — DÓNG THẲNG!)-->
    <!-- =============================================================== -->
    <g transform="translate(55, 398)">
      ${(() => {
        const planCy = 144;
        const pTopY = planCy - fndWpx / 2;
        const pBotY = planCy + fndWpx / 2;
        const colW = isDouble ? Math.min(fndLpx - 10, (poleSpMm + poleBotDiaMm + 360) * sFnd) : Math.max(poleRpx * 2 + 24, 900 * sFnd);
        const colH = Math.min(fndWpx - 10, Math.max(poleRpx * 2 + 24, 900 * sFnd));
        const okCov = coverMm >= 200;
        const covCol = okCov ? p.gndGreen : p.hvRed;
        return `
          <text x="0" y="12" fill="${p.dimCyan}" font-size="11.2" font-weight="800">2. MẶT BẰNG MÓNG (${fnd.length_mm}×${fnd.width_mm}mm) — DÓNG THẲNG CẮT A-A</text>
          <!-- Orthographic X alignment projectors from Section 1 -->
          <line x1="${fndLeftX}" y1="-60" x2="${fndLeftX}" y2="${pTopY}" stroke="${p.dimCyan}" stroke-width="0.6" stroke-dasharray="3,3" opacity="0.45"/>
          <line x1="${fndRightX}" y1="-60" x2="${fndRightX}" y2="${pTopY}" stroke="${p.dimCyan}" stroke-width="0.6" stroke-dasharray="3,3" opacity="0.45"/>

          <rect x="${fndLeftX - leanOffPx}" y="${pTopY - leanOffPx}" width="${fndLpx + leanOffPx * 2}" height="${fndWpx + leanOffPx * 2}" fill="none" stroke="${p.inkMuted}" stroke-dasharray="5,3" stroke-width="1"/>
          <rect x="${fndLeftX}" y="${pTopY}" width="${fndLpx}" height="${fndWpx}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.8"/>

          <!-- Rebar Grid matched dynamically to spacing -->
          ${Array.from({ length: 11 }, (_, k) => {
            const rx = fndLeftX + 8 + ((fndLpx - 16) * k) / 10;
            return `<line x1="${rx}" y1="${pTopY + 7}" x2="${rx}" y2="${pBotY - 7}" stroke="${p.hvRed}" stroke-width="0.85" opacity="0.7"/>`;
          }).join('')}
          ${Array.from({ length: 7 }, (_, k) => {
            const ry = pTopY + 8 + ((fndWpx - 16) * k) / 6;
            return `<line x1="${fndLeftX + 7}" y1="${ry}" x2="${fndRightX - 7}" y2="${ry}" stroke="${p.hvRed}" stroke-width="0.85" opacity="0.7"/>`;
          }).join('')}

          <line x1="${fndLeftX - 28}" y1="${planCy}" x2="${fndRightX + 28}" y2="${planCy}" stroke="${p.lvBlue}" stroke-width="1.3" stroke-dasharray="12,4,2,4"/>
          <text x="${fndLeftX - 22}" y="${planCy - 6}" fill="${p.lvBlue}" font-size="10.5" font-weight="800">A</text>
          <text x="${fndRightX + 16}" y="${planCy - 6}" fill="${p.lvBlue}" font-size="10.5" font-weight="800">A</text>

          ${isKiosk ? `
            <rect x="${planCx - fndLpx * 0.34}" y="${planCy - fndWpx * 0.30}" width="${fndLpx * 0.68}" height="${fndWpx * 0.60}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.5"/>
            <text x="${planCx}" y="${planCy + 4}" fill="${p.ink}" font-size="10" font-weight="800" text-anchor="middle">BỆ KIOSK + HỐ DẦU</text>
          ` : isDouble ? `
            <rect x="${planCx - colW / 2}" y="${planCy - colH / 2}" width="${colW}" height="${colH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2" opacity="0.88"/>
            <circle cx="${planCx - halfSpPx}" cy="${planCy}" r="${poleRpx}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.7"/>
            <circle cx="${planCx + halfSpPx}" cy="${planCy}" r="${poleRpx}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.7"/>
            ${svgDimH(planCx - halfSpPx, planCx + halfSpPx, planCy - colH / 2 - 12, `Tim 2 cột = ${poleSpMm}`, p, -4, p.dimCyan, 8.6)}
            <rect x="${planCx + halfSpPx + poleRpx - 6}" y="${planCy + colH / 2 + 4}" width="66" height="14" rx="2" fill="${p.bg}" opacity="0.92"/>
            ${svgDimH(planCx + halfSpPx + poleRpx, fndRightX, planCy + colH / 2 + 12, `a_bv=${coverMm}mm`, p, 11, covCol, 8.2)}
          ` : isSteelFnd ? `
            <!-- Mặt bằng cổ móng vuông BTCT + bản mã chân trụ sắt 950×950 + 8 bu lông neo M24 -->
            <rect x="${planCx - fndLpx * 0.34}" y="${planCy - fndWpx * 0.34}" width="${fndLpx * 0.68}" height="${fndWpx * 0.68}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.35" opacity="0.90"/>
            <rect x="${planCx - fndLpx * 0.27}" y="${planCy - fndWpx * 0.27}" width="${fndLpx * 0.54}" height="${fndWpx * 0.54}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.25"/>
            <line x1="${planCx - fndLpx * 0.27}" y1="${planCy - fndWpx * 0.27}" x2="${planCx + fndLpx * 0.27}" y2="${planCy + fndWpx * 0.27}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
            <line x1="${planCx + fndLpx * 0.27}" y1="${planCy - fndWpx * 0.27}" x2="${planCx - fndLpx * 0.27}" y2="${planCy + fndWpx * 0.27}" stroke="${p.inkMuted}" stroke-width="0.7" stroke-dasharray="4,2"/>
            ${[[-0.24,-0.24],[-0.08,-0.24],[0.08,-0.24],[0.24,-0.24],[-0.24,0.24],[-0.08,0.24],[0.08,0.24],[0.24,0.24]].map(([bx,by]) =>
              `<circle cx="${(planCx + fndLpx * bx).toFixed(1)}" cy="${(planCy + fndWpx * by).toFixed(1)}" r="2.6" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="0.7"/>`
            ).join('')}
            <text x="${planCx}" y="${planCy + 3}" fill="${p.ink}" font-size="8.2" font-weight="800" text-anchor="middle">8×M24 (M-CS)</text>
          ` : `
            <rect x="${planCx - colW / 2}" y="${planCy - colH / 2}" width="${colW}" height="${colH}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2" opacity="0.88"/>
            <circle cx="${planCx}" cy="${planCy}" r="${poleRpx}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.7"/>
            <rect x="${planCx + poleRpx}" y="${planCy + 8}" width="${Math.max(54, fndRightX - (planCx + poleRpx))}" height="14" rx="2" fill="${p.bg}" opacity="0.9"/>
            ${svgDimH(planCx + poleRpx, fndRightX, planCy + 14, `a_bv=${coverMm}mm`, p, 11, covCol, 8.2)}
          `}

          ${svgDimH(fndLeftX, fndRightX, pBotY + 24, `L = ${fnd.length_mm} mm`, p, 12)}
          ${svgDimV(fndLeftX - 24, pTopY, pBotY, `B = ${fnd.width_mm} mm`, p)}
          <text x="${planCx}" y="${pBotY + 48}" fill="${p.hvRed}" font-size="8.4" font-weight="700" text-anchor="middle">Lưới thép đáy: ${isDouble || isKiosk ? 'Ø12 a150' : 'Ø10 a150'} (CB300/CB240) — lớp BT bảo vệ ≥ 50mm</text>
        `;
      })()}
    </g>

    <!-- =============================================================== -->
    <!-- 3. MÓNG THANH CHỐNG MBA (CHỈ KHI CÓ TBA-129) HOẶC BU LÔNG NEO M-CS -->
    <!-- =============================================================== -->
    <g transform="translate(526, 76)">
      ${hasTcFnd ? `
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.2" font-weight="800">3. MÓNG THANH CHỐNG MBA</text>
      <text x="0" y="27" fill="${p.inkMuted}" font-size="8.8">KT ${tcDim}×900 | BT M150 (${tcConc}m³)</text>
      <text x="0" y="39" fill="${p.inkMuted}" font-size="8.6">${tcBolt}</text>

      <!-- Elevation of MBA Prop Footing (L × 900) -->
      <line x1="16" y1="92" x2="216" y2="92" stroke="${p.frame}" stroke-width="1.8"/>
      <rect x="${tcCx - 16}" y="44" width="32" height="48" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${tcCx - tcLpx / 2}" y="92" width="${tcLpx}" height="${tcHpx}" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <rect x="${tcCx - tcLpx / 2}" y="92" width="${tcLpx}" height="${tcHpx}" fill="url(#concHatch)"/>
      <rect x="${tcCx - tcLpx / 2 - 10}" y="${92 + tcHpx}" width="${tcLpx + 20}" height="11" fill="url(#leanHatch)" stroke="${p.ink}" stroke-width="1.1"/>
      <line x1="${tcCx - tcLpx * 0.18}" y1="80" x2="${tcCx - tcLpx * 0.18}" y2="128" stroke="${p.hvRed}" stroke-width="2"/>
      <line x1="${tcCx + tcLpx * 0.18}" y1="80" x2="${tcCx + tcLpx * 0.18}" y2="128" stroke="${p.hvRed}" stroke-width="2"/>
      ${svgDimV(34, 92, 92 + tcHpx, '900', p)}
      ${svgDimH(tcCx - tcLpx / 2, tcCx + tcLpx / 2, 92 + tcHpx + 28, `L = ${tcLenMm}`, p, 12)}

      <!-- Plan View of Móng TC-MBA at exact L × B ratio (${tcLenMm} × ${tcWidMm}) -->
      <text x="${tcCx}" y="252" fill="${p.ink}" font-size="9.5" font-weight="700" text-anchor="middle">MẶT BẰNG MÓNG TC-MBA (${tcDim}mm):</text>
      ${(() => {
        const pyCenter = 312;
        const pTop = pyCenter - tcWpx / 2;
        const bxOff = tcLpx * 0.20;
        const byOff = tcWpx * 0.25;
        return `
          <rect x="${tcCx - tcLpx / 2}" y="${pTop}" width="${tcLpx}" height="${tcWpx}" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.5"/>
          <line x1="${tcCx}" y1="${pTop - 10}" x2="${tcCx}" y2="${pyCenter + tcWpx / 2 + 10}" stroke="${p.hvRed}" stroke-width="0.7" stroke-dasharray="6,3"/>
          <line x1="${tcCx - tcLpx / 2 - 10}" y1="${pyCenter}" x2="${tcCx + tcLpx / 2 + 10}" y2="${pyCenter}" stroke="${p.hvRed}" stroke-width="0.7" stroke-dasharray="6,3"/>
          ${is16m ? `
            <circle cx="${tcCx}" cy="${pyCenter - byOff}" r="3.4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
            <circle cx="${tcCx}" cy="${pyCenter + byOff}" r="3.4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
          ` : `
            <circle cx="${tcCx - bxOff}" cy="${pyCenter - byOff}" r="3.4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
            <circle cx="${tcCx + bxOff}" cy="${pyCenter - byOff}" r="3.4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
            <circle cx="${tcCx - bxOff}" cy="${pyCenter + byOff}" r="3.4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
            <circle cx="${tcCx + bxOff}" cy="${pyCenter + byOff}" r="3.4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.4"/>
          `}
          ${svgDimH(tcCx - tcLpx / 2, tcCx + tcLpx / 2, pyCenter + tcWpx / 2 + 20, `L = ${tcLenMm}`, p, 12)}
          ${svgDimV(tcCx - tcLpx / 2 - 16, pTop, pyCenter + tcWpx / 2, `B = ${tcWidMm}`, p, -8, p.dimCyan, 8.5)}
          <text x="${tcCx}" y="${pyCenter + tcWpx / 2 + 44}" fill="${p.hvRed}" font-size="8.0" font-weight="700" text-anchor="middle">
            ${is16m ? `Tâm bulông M18: 0×${Math.round(tcWidMm * 0.5)}` : `Tâm bulông M18: ${Math.round(tcLenMm * 0.4)}×${Math.round(tcWidMm * 0.5)}mm`}
          </text>
        `;
      })()}
      ` : isSteelFnd ? `
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.0" font-weight="800">3. CỤM BU LÔNG NEO TRỤ SẮT</text>
      <text x="0" y="27" fill="${p.inkMuted}" font-size="8.6">8×M24×900 (Cấp bền 5.6) + Bản mã</text>
      <text x="0" y="39" fill="${p.inkMuted}" font-size="8.4">Không dùng móng TC-MBA (TBA-129)</text>
      <g transform="translate(36, 66)">
        <rect x="0" y="18" width="150" height="8" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <text x="75" y="11" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="middle">Bản mã chân trụ -20mm (950×950)</text>
        <path d="M 38,6 L 38,140 Q 38,154 52,154 L 68,154" fill="none" stroke="${p.hvRed}" stroke-width="2.4"/>
        <path d="M 112,6 L 112,140 Q 112,154 98,154 L 82,154" fill="none" stroke="${p.hvRed}" stroke-width="2.4"/>
        <rect x="31" y="12" width="14" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
        <rect x="105" y="12" width="14" height="6" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="0.9"/>
        ${svgDimV(14, 18, 154, 'L = 900', p, -6, p.dimCyan, 7.8)}
        ${svgDimH(38, 112, 174, 'Tâm bu lông (8×M24)', p, 10, p.dimCyan, 7.6)}
      </g>
      <text x="112" y="278" fill="${p.ink}" font-size="8.2" font-weight="700" text-anchor="middle">Mạ kẽm phần ren nổi ≥ 150mm</text>
      <text x="112" y="294" fill="${p.inkMuted}" font-size="8.0" text-anchor="middle">Lắp dưỡng định vị trước khi đổ BT M150</text>
      ` : `
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.0" font-weight="800">3. GHI CHÚ MÓNG PHỤ</text>
      <text x="0" y="34" fill="${p.inkMuted}" font-size="8.6">Cấu hình trạm hiện tại không sử dụng</text>
      <text x="0" y="49" fill="${p.inkMuted}" font-size="8.6">thanh chống MBA đứng (TBA-101) nên</text>
      <text x="0" y="64" fill="${p.inkMuted}" font-size="8.6">không phát sinh móng TC-MBA (TBA-129).</text>
      `}

      <!-- Section 3B: Bent/Hooked Rebar Shapes & Spacing a -->
      <g transform="translate(0, 396)">
        <rect x="0" y="0" width="232" height="202" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="0.9"/>
        <text x="116" y="16" fill="${p.dimCyan}" font-size="9.2" font-weight="800" text-anchor="middle">CHI TIẾT UỐN CỐT THÉP &amp; a</text>
        <!-- Thanh số 1: Main longitudinal hooked bar (135 deg hook = 10d) -->
        <text x="12" y="36" fill="${p.ink}" font-size="8.1" font-weight="700">① Thép chủ đáy (${isSteelFnd ? 'Ø14 CB300' : (isKiosk || isDouble ? 'Ø12 CB300' : 'Ø10 CB240')}) a=150mm:</text>
        <polyline points="26,52 26,68 206,68 206,52" fill="none" stroke="${p.hvRed}" stroke-width="2.2"/>
        <line x1="26" y1="52" x2="36" y2="60" stroke="${p.hvRed}" stroke-width="1.6"/>
        <line x1="206" y1="52" x2="196" y2="60" stroke="${p.hvRed}" stroke-width="1.6"/>
        ${svgDimH(26, 206, 80, `L = ${isSteelFnd ? '1720' : (isKiosk ? '4100' : (isDouble ? '3250' : '2080'))} mm (móc 10d)`, p, 10, p.dimCyan, 7.6)}
        <!-- Thanh số 2: Cross distribution bar -->
        <text x="12" y="106" fill="${p.ink}" font-size="8.1" font-weight="700">② ${isSteelFnd ? 'Thép dọc cổ móng (Ø16 CB300)' : `Thép phân bố (${isKiosk ? 'Ø12' : 'Ø10'}) a=150–200mm`}:</text>
        <polyline points="42,118 42,130 190,130 190,118" fill="none" stroke="${p.lvBlue}" stroke-width="2.0"/>
        ${svgDimH(42, 190, 141, `L = ${isSteelFnd ? '2050' : (isKiosk ? '2700' : (isDouble ? '2050' : '1480'))} mm`, p, 10, p.dimCyan, 7.6)}
        <!-- Thanh số 3: Closed stirrup Ø8 -->
        <text x="12" y="164" fill="${p.ink}" font-size="8.1" font-weight="700">③ Đai cổ móng (Ø8 CB240) a=150mm:</text>
        <rect x="64" y="171" width="104" height="22" rx="3" fill="none" stroke="${p.gndGreen}" stroke-width="1.8"/>
        <line x1="162" y1="171" x2="152" y2="180" stroke="${p.gndGreen}" stroke-width="1.4"/>
        <line x1="166" y1="175" x2="157" y2="183" stroke="${p.gndGreen}" stroke-width="1.4"/>
        <text x="180" y="186" fill="${p.inkMuted}" font-size="7.6">135°</text>
      </g>
    </g>

    <!-- =============================================================== -->
    <!-- 4. BẢNG CỐT THÉP & KHỐI LƯỢNG BÊ TÔNG (RIGHT: x=778..1288)      -->
    <!-- =============================================================== -->
    <g transform="translate(778, 76)" font-size="9.5" fill="${p.ink}">
      <text x="255" y="14" font-size="11.5" font-weight="800" text-anchor="middle">BẢNG THỐNG KÊ CỐT THÉP MÓNG ${esc(fnd.code)}</text>
      <rect x="0" y="24" width="510" height="32" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.1"/>
      <text x="18" y="44" font-weight="800" text-anchor="middle">TT</text>
      <text x="122" y="44" font-weight="800" text-anchor="middle">Thanh cốt thép</text>
      <text x="242" y="44" font-weight="800" text-anchor="middle">Loại thép</text>
      <text x="318" y="44" font-weight="800" text-anchor="middle">L (mm)</text>
      <text x="372" y="44" font-weight="800" text-anchor="middle">SL</text>
      <text x="424" y="44" font-weight="800" text-anchor="middle">ĐV(kg)</text>
      <text x="480" y="44" font-weight="800" text-anchor="middle">TB(kg)</text>

      ${rebarRows.map((r, idx) => {
        const ry = 56 + idx * 30;
        return `
          <rect x="0" y="${ry}" width="510" height="30" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.7"/>
          <text x="18" y="${ry + 19}" text-anchor="middle">${r[0]}</text>
          <text x="38" y="${ry + 19}" font-weight="600">${esc(r[1])}</text>
          <text x="242" y="${ry + 19}" fill="${p.hvRed}" font-weight="700" text-anchor="middle">${esc(r[2])}</text>
          <text x="318" y="${ry + 19}" text-anchor="middle">${r[3]}</text>
          <text x="372" y="${ry + 19}" text-anchor="middle">${r[4]}</text>
          <text x="444" y="${ry + 19}" text-anchor="end">${r[5]}</text>
          <text x="502" y="${ry + 19}" font-weight="700" text-anchor="end">${r[6]}</text>
        `;
      }).join('')}
      <rect x="0" y="${56 + rebarRows.length * 30}" width="510" height="28" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1"/>
      <text x="12" y="${74 + rebarRows.length * 30}" font-weight="800">TỔNG KHỐI LƯỢNG CỐT THÉP (01 MÓNG):</text>
      <text x="502" y="${74 + rebarRows.length * 30}" fill="${p.hvRed}" font-weight="800" text-anchor="end">${fnd.rebar_kg} kg</text>

      <!-- Concrete & Excavation Volume Summary Table -->
      <g transform="translate(0, 236)">
        <text x="255" y="14" font-size="11.5" font-weight="800" text-anchor="middle">BẢNG TỔNG HỢP KHỐI LƯỢNG BÊ TÔNG & ĐÀO ĐẮP</text>
        <rect x="0" y="24" width="510" height="30" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.1"/>
        <text x="22" y="43" font-weight="800" text-anchor="middle">STT</text>
        <text x="54" y="43" font-weight="800">Hạng mục xây dựng móng</text>
        <text x="366" y="43" font-weight="800" text-anchor="middle">ĐVT</text>
        <text x="456" y="43" font-weight="800" text-anchor="middle">Khối lượng</text>
        ${[
          ['1', `Bê tông đúc móng ${fnd.code} mác M150 đá 2×4`, 'm³', String(fnd.bt_mong_m3)],
          ['2', `Bê tông lót đáy móng ${fnd.code} mác M100 đá 4×6`, 'm³', String(fnd.bt_lot_m3)],
          ['3', `Bê tông chèn gốc cột mác M200 đá 1×2`, 'm³', String(fnd.bt_chen_m3 || 0)],
          ['4', `Ván khuôn gỗ móng (AF.81122) & Móng TC-MBA (TBA-129)`, 'm² / m³', `${fnd.formwork_m2 ?? 0} m²${hasTcFnd ? ` · TC ${tcConc} m³` : ''}`],
          ['5', `Tổng bê tông móng toàn trạm (Lót + Móng + Chèn)`, 'm³', String(st.total_concrete_m3)],
          ['6', `Đào đất hố móng (${fnd.method === 'TC' ? 'Thủ công TC' : 'Cơ giới CG'}) / Cốt thép`, 'm³ / kg', `${fnd.excavation_m3} m³ · ${fnd.rebar_kg} kg`],
        ].map((r, idx) => {
          const ry = 54 + idx * 30;
          const isTot = idx === 4;
          return `
            <rect x="0" y="${ry}" width="510" height="30" fill="${isTot ? p.tblHeadBg : (idx % 2 ? p.tblAltBg : p.bg)}" stroke="${p.inkMuted}" stroke-width="0.7"/>
            <text x="22" y="${ry + 19}" text-anchor="middle">${r[0]}</text>
            <text x="54" y="${ry + 19}" font-weight="${isTot ? '800' : '600'}">${esc(r[1])}</text>
            <text x="366" y="${ry + 19}" text-anchor="middle">${r[2]}</text>
            <text x="498" y="${ry + 19}" fill="${isTot ? p.lvBlue : p.ink}" font-weight="800" text-anchor="end">${r[3]}</text>
          `;
        }).join('')}
      </g>
    </g>

    ${svgNotesBox(42, 690, 686, 'GHI CHÚ THI CÔNG MÓNG & CỐT THÉP (M150 · M200 · M100 · CB240-T/CB300-V · K=0,85):', STD_NOTES_FOUNDATION, p, 98, 7.9).svg}

    ${cadTitleBlock(inp, hasTcFnd ? `MÓNG CỘT ${fndCodeDisp} & TC-MBA (BỔ SUNG CT)` : `MÓNG CỘT ${fndCodeDisp} (BỔ SUNG CT)`, 'PL-04', '1:25', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEETS BV-16A & BV-16B: BẢNG TỔNG HỢP KHỐI LƯỢNG VTTB (FULL-WIDTH A3,
// ZERO TRUNCATION, WITH GHI CHÚ / TIÊU CHUẨN COLUMN & 100% BUDGET PARITY!)
// =========================================================================
function inferStandardNote(item) {
  const code = String(item.code || '').toUpperCase();
  const txt = `${code} ${item.name || ''}`.toUpperCase();
  if (code.startsWith('M-TC') || code.startsWith('MT-') || code.startsWith('MTD-') || txt.includes('MÓNG')) return 'BT M150 · Thép CB300';
  if (
    code.startsWith('XSĐ') || code.startsWith('XCC') || code.startsWith('XĐ-') || code.startsWith('TC-MBA') ||
    code.startsWith('TĐMBA') || code.startsWith('ĐT-') || code.startsWith('CDGC') || code.startsWith('XTĐ') ||
    code.startsWith('NG') || code.startsWith('XTG') || txt.includes('XÀ ') || txt.includes('THANH CHỐNG') || txt.includes('CỔ DÊ')
  ) return 'SS400 · Mạ ≥80µm TCVN 5408';
  if (code.startsWith('LR-') || code.startsWith('RL-') || txt.includes('TIẾP ĐỊA')) return 'Hàn E42 h=6 · R_tđ ≤ 4 Ω';
  if (code.startsWith('BTLT')) return 'TCVN 5847:2016 (ứng suất trước)';
  if (txt.includes('FCO') || txt.includes('CSV') || code.startsWith('LA-') || code.startsWith('SĐ-')) return 'IEC 60099 / Đường rò ≥31mm/kV';
  if (txt.includes('CXV') || txt.includes('XLPE') || txt.includes('ABC')) return 'TCVN 5935 / IEC 60502';
  if (txt.includes('TỦ') || txt.includes('TĐHT')) return 'Tôn 2mm, IP55, QĐ 178';
  if (txt.includes('TI-') || txt.includes('WH') || txt.includes('CÔNG TƠ')) return 'Cấp 0,5 · Kiểm định EVN';
  if (txt.includes('MBA') || txt.includes('BIẾN ÁP')) return 'TCCS 01:2023/EVN · QĐ 178';
  return 'TCVN / QĐ 178 EVNCPC';
}

function renderBomSingleSheet(result, paperTheme, sectionKind) {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const elec = result.electrical;
  const st = result.structural;
  const bom = result.bom || {};
  const bg = result.budget?.active;
  const W = SHEET_W, H = SHEET_H;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  const isElec = sectionKind === 'elec';
  const rowsSrc = isElec ? (bom.electrical || []) : (bom.civil || []);
  const fmtVnd = (v) => Math.round(Number(v) || 0).toLocaleString('vi-VN');
  const sheetNo = isElec ? 'PL-06A' : 'PL-06B';
  const sheetTitle = isElec
    ? `BẢNG TỔNG HỢP KHỐI LƯỢNG VẬT TƯ - THIẾT BỊ PHẦN ĐIỆN (TỜ BỔ SUNG CT — ${elec.mba_kva}kVA)`
    : `BẢNG TỔNG HỢP KHỐI LƯỢNG PHẦN XÂY DỰNG & DỰ TOÁN (TỜ BỔ SUNG CT — ${elec.mba_kva}kVA)`;

  // ZERO truncation: full A3 width (1248px) wrapped table!
  const tblRows = rowsSrc.map((it, idx) => [
    String(idx + 1),
    String(it.name || ''),
    String(it.code || ''),
    String(it.unit || ''),
    fmtQty(it.qty),
    it.is_stock ? 'Tồn kho' : 'Mua mới',
    inferStandardNote(it),
  ]);

  const tbl = svgWrappedTable(
    36,
    68,
    isElec ? 'I. PHẦN THIẾT BỊ & VẬT LIỆU ĐIỆN TRUNG - HẠ ÁP (ĐỒNG BỘ BẢNG KÊ VTTB & DỰ TOÁN)' : 'II. PHẦN XÂY DỰNG (CỘT, XÀ MẠ KẼM THEO MẪU 2026, MÓNG, TIẾP ĐỊA — ĐỒNG BỘ BẢNG KÊ & DỰ TOÁN)',
    [
      { label: 'TT', w: 38, align: 'center' },
      { label: 'Tên vật tư - Thiết bị / Quy cách (đầy đủ)', w: 500, align: 'left', bold: true },
      { label: 'Mã hiệu', w: 168, align: 'center', bold: true, color: (pl) => pl.lvBlue },
      { label: 'ĐVT', w: 62, align: 'center' },
      { label: 'Số lượng', w: 80, align: 'right', bold: true },
      { label: 'Nguồn', w: 88, align: 'center', color: (pl, v) => (v === 'Tồn kho' ? pl.gndGreen : pl.inkMid) },
      { label: 'Ghi chú / Tiêu chuẩn', w: 312, align: 'left' },
    ],
    tblRows,
    p,
    { fontSize: 8.6, headFs: 8.5, minRowH: 20, headH: 26 }
  );

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-sheet-no="${sheetNo}" data-sheet-title="${esc(sheetTitle)}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${svgSheetFrame(p, `${sheetTitle} (${vLabel})`, sheetNo, W, H)}
    ${tbl.svg}

    <!-- Bottom Left Summary Box matching Budget & BOM 100%! -->
    <g transform="translate(36, 686)" font-size="9.4" fill="${p.ink}">
      <rect x="0" y="0" width="690" height="122" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.1"/>
      <text x="14" y="20" fill="${p.dimCyan}" font-weight="800">TỔNG HỢP CHỈ TIÊU KHỐI LƯỢNG &amp; DỰ TOÁN (ĐỒNG BỘ 100% VỚI CATALOG MẪU &amp; DỰ TOÁN):</text>
      <text x="14" y="42">• Tổng thép mạ kẽm (Xà &amp; dây TĐ cột ${st.crossarm_steel_kg ?? st.total_steel_galv_kg} kg + TĐ ngầm ${st.grounding_steel_kg ?? 0} kg): <tspan fill="${p.lvBlue}" font-weight="800">${st.total_steel_galv_kg} kg</tspan></text>
      <text x="14" y="61">• Tổng khối lượng bê tông móng cột${(result.sample_drawings?.selected_sample_ids || []).includes('TBA-129') ? ' &amp; móng TC-MBA (TBA-129)' : ''}: <tspan fill="${p.lvBlue}" font-weight="800">${st.total_concrete_m3} m³</tspan> (Móng ${esc(st.foundation_spec?.code || 'MT-5')})</text>
      <text x="14" y="80">• Hệ thống tiếp địa (${esc(st.grounding.code || st.grounding.type)} — ${st.grounding.rod_count} cọc/giếng): <tspan fill="${st.grounding.passed ? p.gndGreen : p.hvRed}" font-weight="800">R_tđ = ${st.grounding.r_total_ohm} Ω (${st.grounding.passed ? 'ĐẠT' : 'CHƯA ĐẠT'})</tspan></text>
      <text x="14" y="99">• TMĐT áp dụng (Sau VAT): <tspan fill="${p.hvRed}" font-weight="800">${bg ? fmtVnd(bg.total_after_tax) + ' VNĐ' : '-'}</tspan> | Tiết kiệm tồn kho: ${fmtVnd(result.budget?.stock_savings || 0)} VNĐ</text>
      <text x="14" y="114" fill="${p.inkMuted}" font-size="8.1">Tờ bổ sung của chương trình (${sheetNo}) — Căn cứ định mức: ${esc(result.norm_meta?.short_doc || 'TT38/2026/TT-BXD')}.</text>
    </g>

    ${cadTitleBlock(inp, isElec ? `KHỐI LƯỢNG ĐIỆN (BỔ SUNG CT)` : `KHỐI LƯỢNG XÂY DỰNG (BỔ SUNG CT)`, sheetNo, 'KTL', p, W, H)}
  </svg>`;
}

export function renderBomElecSheetSVG(result, paperTheme = 'paper') {
  return renderBomSingleSheet(result, paperTheme, 'elec');
}

export function renderBomCivilSheetSVG(result, paperTheme = 'paper') {
  return renderBomSingleSheet(result, paperTheme, 'civil');
}

export function renderBomSheetSVG(result, paperTheme = 'paper') {
  return renderBomCivilSheetSVG(result, paperTheme);
}

function tagSvgMetadata(svgStr, sheetNo, sheetTitle) {
  if (!svgStr || typeof svgStr !== 'string') return svgStr;
  if (svgStr.includes('data-sheet-no=')) return svgStr;
  return svgStr.replace('<svg ', `<svg data-sheet-no="${esc(sheetNo)}" data-sheet-title="${esc(sheetTitle)}" `);
}

/**
 * Unified dynamic sheet renderer for ALL active sheets (2026 sample sheets TBA-101..139D,
 * warning sheets CB-01/CB-02, and clearly marked program supplemental sheets PL-01..PL-06B).
 */
export function renderDrawingSheetByKey(sheetKey, result, paperTheme = 'paper') {
  if (!result) return '';
  if (String(sheetKey || '').startsWith('sample:')) {
    const sheetId = sheetKey.slice('sample:'.length);
    return renderSampleSheetSVG(sheetId, result, paperTheme);
  }
  if (sheetKey === 'warn_station' || sheetKey === 'warn_cabinet') {
    return renderWarningSheetSVG(sheetKey, result, paperTheme);
  }
  const sheetMeta = getDrawingSheetList(result).find((s) => s.key === sheetKey) || { no: sheetKey, title: '' };
  let raw = '';
  switch (sheetKey) {
    case 'pl_cover':
    case 'cover':
      raw = renderCoverSheetSVG(result, paperTheme);
      break;
    case 'pl_site_plan':
    case 'site':
      raw = renderSitePlanSVG(result, paperTheme);
      break;
    case 'pl_elevation':
    case 'elev':
      raw = renderElevationSVG(result, paperTheme);
      break;
    case 'pl_foundation':
    case 'fnd':
      raw = renderFoundationPlanSVG(result, paperTheme);
      break;
    case 'pl_grounding_legacy':
    case 'gnd':
      raw = renderGroundingSVG(result, paperTheme);
      break;
    case 'pl_bom_elec':
    case 'bom_elec':
      raw = renderBomElecSheetSVG(result, paperTheme);
      break;
    case 'pl_bom_civil':
    case 'bom_civil':
      raw = renderBomCivilSheetSVG(result, paperTheme);
      break;
    default:
      raw = renderCoverSheetSVG(result, paperTheme);
      break;
  }
  return tagSvgMetadata(raw, sheetMeta.no, sheetMeta.title);
}

/**
 * Render ALL active sheets in order for PDF / DXF export.
 */
export function renderAllActiveSvgs(result, paperTheme = 'bw') {
  const sheets = getDrawingSheetList(result);
  return sheets.map((s) => renderDrawingSheetByKey(s.key, result, paperTheme));
}

