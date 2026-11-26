/**
 * SubstationCAD 3D — Publication-Grade AutoCAD / EVNCPC 2D Technical Drawing Engine
 * Generates crisp, scaled, A3-ready engineering SVG blueprints (and feeds multi-page A3 Vector PDF export):
 *   - Đ-01: Danh mục bản vẽ thiết kế (Trang bìa bộ bản vẽ PDF)
 *   - Đ-02: Mặt đứng chính & Mặt đứng cạnh bố trí TBA
 *   - Đ-03: Sơ đồ nguyên lý TBA 3 pha (IEC/EVNCPC)
 *   - Đ-04: Chi tiết tiếp địa CT-TBA & Lưới cọc ngầm
 *   - Đ-05: Tủ điện hạ thế 3 pha — Bố trí thiết bị & đi dây lực / nhị thứ thực tế EVNCPC
 *   - Đ-06: Chi tiết chế tạo Xà thép mạ kẽm & Bảng kê nguyên vật liệu thép
 *   - Đ-07: Mặt bằng & Mặt cắt Móng cột BTLT + Móng thanh chống + Bảng cốt thép & bê tông
 */

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function wrapTwoLines(str, maxChars = 34) {
  const s = String(str ?? '').trim();
  if (s.length <= maxChars) return [s, ''];
  let cut = s.lastIndexOf(' ', maxChars);
  if (cut < Math.floor(maxChars * 0.45)) cut = maxChars;
  return [s.slice(0, cut).trim(), s.slice(cut).trim().slice(0, maxChars + 4)];
}

function getCadPalette(paperTheme) {
  if (paperTheme === 'paper') {
    return {
      bg: '#ffffff',
      frame: '#0f172a',
      grid: '#e2e8f0',
      ink: '#0f172a',
      inkMid: '#334155',
      inkMuted: '#475569',
      steelFill: '#e2e8f0',
      poleFill: '#f1f5f9',
      mbaFill: '#e8eff5',
      concFill: '#e5e7eb',
      cabFill: '#f8fafc',
      ductFill: '#cbd5e1',
      hvRed: '#b91c1c',
      lvBlue: '#0369a1',
      gndGreen: '#15803d',
      dimCyan: '#0284c7',
      warnAmber: '#b45309',
      tblHeadBg: '#e2e8f0',
      tblAltBg: '#f8fafc',
      soilBg: '#f5f0e6',
      phaseA: '#ca8a04',
      phaseB: '#15803d',
      phaseC: '#dc2626',
      phaseN: '#1e293b',
      peGreen: '#16a34a',
      peYellow: '#eab308',
    };
  }
  return {
    bg: '#0b1222',
    frame: '#cbd5e1',
    grid: '#1e293b',
    ink: '#f1f5f9',
    inkMid: '#cbd5e1',
    inkMuted: '#94a3b8',
    steelFill: '#334155',
    poleFill: '#1e293b',
    mbaFill: '#172e4a',
    concFill: '#243044',
    cabFill: '#1e293b',
    ductFill: '#475569',
    hvRed: '#f87171',
    lvBlue: '#38bdf8',
    gndGreen: '#4ade80',
    dimCyan: '#38bdf8',
    warnAmber: '#fbbf24',
    tblHeadBg: '#172540',
    tblAltBg: '#0f192d',
    soilBg: '#161c28',
    phaseA: '#facc15',
    phaseB: '#22c55e',
    phaseC: '#ef4444',
    phaseN: '#94a3b8',
    peGreen: '#22c55e',
    peYellow: '#facc15',
  };
}

function cadDefs(p) {
  return `
  <defs>
    <pattern id="soilHatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="12" stroke="${p.inkMuted}" stroke-width="0.7" opacity="0.45"/>
    </pattern>
    <pattern id="concHatch" width="14" height="14" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="4" r="0.9" fill="${p.inkMuted}" opacity="0.65"/>
      <polygon points="9,10 12,10 10.5,7.2" fill="none" stroke="${p.inkMuted}" stroke-width="0.6" opacity="0.65"/>
      <circle cx="11" cy="3" r="0.7" fill="${p.inkMuted}" opacity="0.5"/>
      <polygon points="2,12 5,12 3.5,9.5" fill="none" stroke="${p.inkMuted}" stroke-width="0.6" opacity="0.55"/>
    </pattern>
    <pattern id="leanHatch" width="8" height="8" patternUnits="userSpaceOnUse">
      <line x1="0" y1="8" x2="8" y2="0" stroke="${p.inkMuted}" stroke-width="0.6" opacity="0.5"/>
      <line x1="0" y1="0" x2="8" y2="8" stroke="${p.inkMuted}" stroke-width="0.6" opacity="0.35"/>
    </pattern>
    <pattern id="peStripe" width="10" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="5" height="6" fill="${p.peYellow}"/>
      <rect x="5" width="5" height="6" fill="${p.peGreen}"/>
    </pattern>
    <marker id="dimTick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <line x1="1" y1="9" x2="9" y2="1" stroke="${p.dimCyan}" stroke-width="1.6"/>
    </marker>
    <marker id="arrowEnd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,1 L9,5 L0,9 z" fill="${p.dimCyan}"/>
    </marker>
  </defs>`;
}

// =========================================================================
// OFFICIAL EVNCPC 4-SIGNER TITLE BLOCK (EXACT FORMAT FROM BAN-VE.pdf!)
// =========================================================================
function cadTitleBlock(inp, drawingTitle, sheetNo, scaleStr, p, w = 1320, h = 840) {
  const bw = 532, bh = 128;
  const bx = w - 16 - bw, by = h - 16 - bh;
  const org1 = (inp.investor || 'TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG').toUpperCase().slice(0, 38);
  const org2 = (inp.consultant || 'CÔNG TY ĐIỆN LỰC / ĐƠN VỊ TƯ VẤN').toUpperCase().slice(0, 38);
  const [projL1, projL2] = wrapTwoLines(`CÔNG TRÌNH: ${(inp.project_name || '').toUpperCase()}`, 35);
  const [titL1, titL2] = wrapTwoLines(drawingTitle.toUpperCase(), 31);
  const year = inp.design_year || '2026';

  const signers = [
    ['P. GIÁM ĐỐC', (inp.sign_director || '').toUpperCase()],
    ['CN ĐỀ ÁN', (inp.sign_project_lead || '').toUpperCase()],
    ['CN THIẾT KẾ', (inp.sign_design_lead || '').toUpperCase()],
    ['THIẾT KẾ', (inp.sign_designer || '').toUpperCase()],
  ];

  return `
  <g transform="translate(${bx}, ${by})" font-family="'Segoe UI', Arial, sans-serif">
    <rect x="0" y="0" width="${bw}" height="${bh}" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.8"/>
    <!-- Vertical main split between Left Signers (274px) and Right Drawing Info (258px) -->
    <line x1="274" y1="0" x2="274" y2="${bh}" stroke="${p.frame}" stroke-width="1.3"/>
    <!-- Horizontal header line (y=44) -->
    <line x1="0" y1="44" x2="${bw}" y2="44" stroke="${p.frame}" stroke-width="1.2"/>
    <!-- Left Signer Table Grid -->
    <line x1="78" y1="44" x2="78" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="204" y1="44" x2="204" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="0" y1="65" x2="274" y2="65" stroke="${p.frame}" stroke-width="0.8"/>
    <line x1="0" y1="86" x2="274" y2="86" stroke="${p.frame}" stroke-width="0.8"/>
    <line x1="0" y1="107" x2="${bw}" y2="107" stroke="${p.frame}" stroke-width="0.9"/>
    <!-- Bottom Right 3 Sub-cells: KH | NĂM | TỈ LỆ -->
    <line x1="364" y1="107" x2="364" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="432" y1="107" x2="432" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>

    <!-- Top Left: Organization 2 lines -->
    <text x="137" y="18" fill="${p.ink}" font-size="9.5" font-weight="800" text-anchor="middle">${esc(org1)}</text>
    <text x="137" y="34" fill="${p.ink}" font-size="9.2" font-weight="700" text-anchor="middle">${esc(org2)}</text>

    <!-- Bottom Left: 4 Signer Rows -->
    ${signers.map(([role, name], idx) => {
      const ty = 58.5 + idx * 21;
      return `
        <text x="6" y="${ty}" fill="${p.ink}" font-size="8.6" font-weight="700">${esc(role)}</text>
        <text x="141" y="${ty}" fill="${name ? p.ink : p.inkMuted}" font-size="8.8" font-weight="${name ? '700' : '400'}" text-anchor="middle">${esc(name || '..................................')}</text>
      `;
    }).join('')}

    <!-- Top Right: Project Name -->
    <text x="403" y="${projL2 ? 18 : 26}" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle">${esc(projL1)}</text>
    ${projL2 ? `<text x="403" y="33" fill="${p.ink}" font-size="8.8" font-weight="700" text-anchor="middle">${esc(projL2)}</text>` : ''}

    <!-- Middle Right: Drawing Title -->
    <text x="403" y="${titL2 ? 71 : 80}" fill="${p.ink}" font-size="11.2" font-weight="800" text-anchor="middle">${esc(titL1)}</text>
    ${titL2 ? `<text x="403" y="88" fill="${p.ink}" font-size="10.8" font-weight="800" text-anchor="middle">${esc(titL2)}</text>` : ''}

    <!-- Bottom Right: KH | YEAR | SCALE -->
    <text x="319" y="121" fill="${p.hvRed}" font-size="9.8" font-weight="800" text-anchor="middle">KH: ${esc(sheetNo)}</text>
    <text x="398" y="121" fill="${p.ink}" font-size="9.8" font-weight="800" text-anchor="middle">${esc(year)}</text>
    <text x="482" y="121" fill="${p.ink}" font-size="9.2" font-weight="700" text-anchor="middle">TỈ LỆ: ${esc(scaleStr)}</text>
  </g>`;
}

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

function svgDimH(x1, x2, y, label, p, offsetLabel = -6) {
  return `
    <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${p.dimCyan}" stroke-width="1" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
    <text x="${(x1 + x2) / 2}" y="${y + offsetLabel}" fill="${p.dimCyan}" font-size="10" font-weight="700" text-anchor="middle">${esc(label)}</text>
  `;
}

function svgDimV(x, y1, y2, label, p, offsetLabel = -8) {
  const ym = (y1 + y2) / 2;
  return `
    <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${p.dimCyan}" stroke-width="1" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
    <text x="${x + offsetLabel}" y="${ym}" fill="${p.dimCyan}" font-size="10" font-weight="700" text-anchor="middle" transform="rotate(-90 ${x + offsetLabel} ${ym})">${esc(label)}</text>
  `;
}

// =========================================================================
// SHEET Đ-01: DANH MỤC HỒ SƠ BẢN VẼ THIẾT KẾ (COVER PAGE FOR A3 PDF)
// =========================================================================
export function renderCoverSheetSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const elec = result.electrical;
  const st = result.structural;
  const W = 1320, H = 840;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;

  const tocRows = [
    ['01', 'BV-01', 'Bìa & Danh mục hồ sơ bản vẽ thiết kế thi công TBA', 'KTL', 'A3'],
    ['02', 'BV-02', `Mặt đứng chính & Mặt đứng cạnh bố trí TBA ${elec.mba_kva}kVA - ${vLabel}`, '1:50', 'A3'],
    ['03', 'BV-03', `Sơ đồ nguyên lý điện TBA 3 pha ${elec.mba_kva}kVA - ${vLabel}`, 'KTL', 'A3'],
    ['04', 'BV-04', `Mặt bằng tiếp địa ${st.grounding.type}, Chi tiết rãnh/mối hàn/khuy & Bảng kê khối lượng`, '1:50', 'A3'],
    ['05', 'BV-05', `Hệ dây nối tiếp địa trên cột, Cờ nối đất & Sơ đồ đấu nối tiếp địa CSV`, '1:100', 'A3'],
    ['06', 'BV-06', `Tủ điện hạ thế 3 pha ${elec.mba_kva}kVA (${elec.cabinet_size_mm}) — Bố trí & đi dây lực/nhị thứ`, '1:10', 'A3'],
    ['07', 'BV-07', `Chi tiết chế tạo Xà thép mạ kẽm (+ TĐ-CSV) & Bảng kê nguyên vật liệu (${st.total_steel_galv_kg} kg)`, '1:20', 'A3'],
    ['08', 'BV-08', `Mặt bằng & Mặt cắt Móng cột ${st.foundation_spec?.code || 'MT-5'} + Móng TC-MBA (${st.total_concrete_m3} m³)`, '1:25', 'A3'],
    ['09', 'BV-09', `Bảng tổng hợp khối lượng Vật tư - Thiết bị toàn trạm (Phần Điện & Xây dựng)`, 'KTL', 'A3'],
  ];

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2.2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.9"/>

    <text x="${W / 2}" y="66" fill="${p.ink}" font-size="17" font-weight="800" text-anchor="middle">${esc((inp.investor || 'TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG').toUpperCase())}</text>
    <text x="${W / 2}" y="90" fill="${p.inkMid}" font-size="15" font-weight="700" text-anchor="middle">${esc((inp.consultant || 'CÔNG TY ĐIỆN LỰC / ĐƠN VỊ TƯ VẤN').toUpperCase())}</text>
    <line x1="480" y1="102" x2="840" y2="102" stroke="${p.frame}" stroke-width="1.5"/>

    <text x="${W / 2}" y="140" fill="${p.hvRed}" font-size="21" font-weight="800" text-anchor="middle">HỒ SƠ BẢN VẼ THIẾT KẾ BẢN VẼ THI CÔNG (TKBVTC)</text>
    <text x="${W / 2}" y="170" fill="${p.lvBlue}" font-size="15.5" font-weight="800" text-anchor="middle">CÔNG TRÌNH: ${esc((inp.project_name || '').toUpperCase())}</text>
    <text x="${W / 2}" y="196" fill="${p.ink}" font-size="13" font-weight="700" text-anchor="middle">
      Trạm: ${esc(inp.substation_name)}  |  Công suất: ${elec.mba_kva}kVA - ${esc(vLabel)}  |  Cột: ${esc(inp.pole_type)} (XT ${esc(inp.feeder_name)} / Cột ${esc(inp.pole_number)})
    </text>

    <!-- Table of Contents (9 A3 Sheets) -->
    <text x="90" y="232" fill="${p.ink}" font-size="13.5" font-weight="800">DANH MỤC CÁC BẢN VẼ TRONG HỒ SƠ (09 TỜ KHỔ A3):</text>
    <g font-size="11.5" fill="${p.ink}">
      <rect x="90" y="242" width="1140" height="32" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="122" y="263" font-weight="800" text-anchor="middle">STT</text>
      <text x="200" y="263" font-weight="800" text-anchor="middle">KÝ HIỆU</text>
      <text x="265" y="263" font-weight="800">TÊN BẢN VẼ THIẾT KẾ</text>
      <text x="1085" y="263" font-weight="800" text-anchor="middle">TỈ LỆ</text>
      <text x="1180" y="263" font-weight="800" text-anchor="middle">KHỔ GIẤY</text>
      ${tocRows.map((r, idx) => `
        <rect x="90" y="${274 + idx * 34}" width="1140" height="34" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.8"/>
        <line x1="154" y1="${274 + idx * 34}" x2="154" y2="${308 + idx * 34}" stroke="${p.inkMuted}" stroke-width="0.8"/>
        <line x1="248" y1="${274 + idx * 34}" x2="248" y2="${308 + idx * 34}" stroke="${p.inkMuted}" stroke-width="0.8"/>
        <line x1="1038" y1="${274 + idx * 34}" x2="1038" y2="${308 + idx * 34}" stroke="${p.inkMuted}" stroke-width="0.8"/>
        <line x1="1132" y1="${274 + idx * 34}" x2="1132" y2="${308 + idx * 34}" stroke="${p.inkMuted}" stroke-width="0.8"/>
        <text x="122" y="${295 + idx * 34}" text-anchor="middle">${r[0]}</text>
        <text x="200" y="${295 + idx * 34}" fill="${p.hvRed}" font-weight="800" text-anchor="middle">${r[1]}</text>
        <text x="265" y="${295 + idx * 34}" font-weight="600">${esc(r[2])}</text>
        <text x="1085" y="${295 + idx * 34}" text-anchor="middle">${r[3]}</text>
        <text x="1180" y="${295 + idx * 34}" text-anchor="middle">${r[4]}</text>
      `).join('')}
    </g>

    <!-- Technical Summary Box Bottom Left -->
    <g transform="translate(90, 600)" font-size="11" fill="${p.inkMid}">
      <rect x="0" y="0" width="640" height="196" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1"/>
      <text x="16" y="24" fill="${p.ink}" font-weight="800">THÔNG SỐ KỸ THUẬT CHỦ YẾU CỦA TRẠM BIẾN ÁP:</text>
      <text x="16" y="48">• Máy biến áp: ${elec.mba_kva} kVA - ${esc(vLabel)}, lõi ${elec.core_type === 'amorphous' ? 'Amorphous' : 'tôn silic'}, tổ đấu dây ${esc(elec.vector_group)}.</text>
      <text x="16" y="70">• Thiết bị trung áp: ${esc(elec.fco_code)} (${esc(elec.fuse_code)}), chống sét van ${esc(elec.la_code)}.</text>
      <text x="16" y="92">• Tủ điện hạ thế: KT (${esc(elec.cabinet_size_mm)})mm, AT tổng ${elec.mccb_a}A, 03 TI ${esc(elec.ti_ratio)}, ${inp.outgoing_feeders || 4} lộ ra.</text>
      <text x="16" y="114">• Kết cấu & Móng: Cột ${esc(inp.pole_type)}, tổng thép mạ kẽm ${st.total_steel_galv_kg} kg, bê tông ${st.total_concrete_m3} m³.</text>
      <text x="16" y="136">• Hệ thống tiếp địa: ${esc(st.grounding.type)} — Điện trở tính toán R_tđ = ${st.grounding.r_total_ohm} Ω (${st.grounding.passed ? 'ĐẠT' : 'LỖI'}).</text>
      <text x="16" y="158">• Quy chuẩn áp dụng: TCCS 01:2023/EVN, QĐ 1299/QĐ-EVN, QĐ 178/QĐ-HĐTV EVNCPC, TT12/2021.</text>
      <text x="16" y="180">• Địa điểm xây dựng: ${esc(inp.location)} | Số hiệu hồ sơ: ${esc(inp.project_code)}.</text>
    </g>

    ${cadTitleBlock(inp, 'DANH MỤC HỒ SƠ BẢN VẼ THIẾT KẾ', 'BV-01', 'KTL', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET Đ-02: MẶT ĐỨNG CHÍNH + MẶT ĐỨNG CẠNH BỐ TRÍ TBA (AUTOCAD A3 QUALITY)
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

  const poleTopY = toY(g.pole_above_m);
  const poleBotY = toY(-g.pole_buried_m);
  const yLa = toY(g.elev_la_m);
  const yFco = toY(g.elev_fco_m);
  const yMba = toY(g.elev_mba_m);
  const yCab = toY(g.elev_cab_m);

  const mbaW = g.mba_dims_m.l * sc;
  const mbaD = g.mba_dims_m.w * sc;
  const mbaH = g.mba_dims_m.h * sc;
  const cabW = g.cabinet_dims_m.w * sc;
  const cabH = g.cabinet_dims_m.h * sc;
  const cabD = g.cabinet_dims_m.d * sc;

  const cxFront = 340;
  const isDual = g.station_type === 'treo_2cot_hinh2' || g.station_type === 'gian_2cot' || g.station_type === 'treo_cot_doi_ngang_16m';
  const spPx = g.pole_spacing_m * sc;
  const p1X = isDual ? cxFront - spPx / 2 : cxFront;
  const p2X = isDual ? cxFront + spPx / 2 : cxFront;
  const mbaX =
    g.station_type === 'treo_cot_doi_ngang_16m' ? p2X + 1.02 * sc :
    g.station_type === 'treo_2cot_hinh2' ? p2X + 0.96 * sc :
    (g.station_type === 'treo_1cot' ? cxFront + 0.92 * sc : cxFront);
  const sidePoleX = 1075;

  const drawPole = (px) => `
    <polygon points="${px - 5.5},${poleTopY} ${px + 5.5},${poleTopY} ${px + 10.5},${poleBotY} ${px - 10.5},${poleBotY}" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
    <line x1="${px}" y1="${poleTopY - 12}" x2="${px}" y2="${poleBotY + 14}" stroke="${p.hvRed}" stroke-width="0.6" stroke-dasharray="10,3,2,3" opacity="0.6"/>
    <rect x="${px - 32}" y="${poleBotY - 18}" width="64" height="20" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.2"/>
    <rect x="${px - 32}" y="${poleBotY - 18}" width="64" height="20" fill="url(#concHatch)"/>
    <rect x="${px - 37}" y="${poleBotY + 2}" width="74" height="7" fill="url(#leanHatch)" stroke="${p.inkMid}" stroke-width="0.9"/>
  `;

  let frontEquipSvg = '';
  let sideEquipSvg = '';

  if (g.station_type === 'gian_2cot') {
    const topArmY = toY(g.pole_above_m - 0.35);
    const phXs = [cxFront - 34, cxFront, cxFront + 34];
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
    const phXs = [mbaX - 17, mbaX, mbaX + 17];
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
    const phXs = [mbaX - 19, mbaX, mbaX + 19];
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
    { y: poleTopY, txt: `+${g.pole_above_m.toFixed(2)}m Đỉnh cột ${inp.pole_type}`, col: p.dimCyan },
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
  const dimChain = `
    <g stroke="${p.dimCyan}" stroke-width="0.9" fill="${p.dimCyan}" font-size="10" font-weight="700">
      <line x1="${dimChainX}" y1="${poleTopY}" x2="${dimChainX}" y2="${poleBotY}" marker-start="url(#dimTick)" marker-end="url(#dimTick)"/>
      <line x1="${dimChainX - 8}" y1="${poleTopY}" x2="${p1X - 18}" y2="${poleTopY}" stroke-dasharray="3,2" opacity="0.5"/>
      <line x1="${dimChainX - 8}" y1="${gY}" x2="${p1X - 18}" y2="${gY}" stroke-dasharray="3,2" opacity="0.5"/>
      <line x1="${dimChainX - 8}" y1="${poleBotY}" x2="${p1X - 42}" y2="${poleBotY}" stroke-dasharray="3,2" opacity="0.5"/>
      <text x="${dimChainX - 8}" y="${(poleTopY + gY) / 2}" text-anchor="middle" transform="rotate(-90 ${dimChainX - 8} ${(poleTopY + gY) / 2})">H nổi = ${(g.pole_above_m * 1000).toFixed(0)} mm</text>
      <text x="${dimChainX - 8}" y="${(gY + poleBotY) / 2}" text-anchor="middle" transform="rotate(-90 ${dimChainX - 8} ${(gY + poleBotY) / 2})">Chôn ${(g.pole_buried_m * 1000).toFixed(0)}</text>
    </g>
  `;

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <rect x="65" y="${gY}" width="${W - 130}" height="100" fill="${p.soilBg}"/>
    <rect x="65" y="${gY}" width="${W - 130}" height="22" fill="url(#soilHatch)"/>
    <line x1="65" y1="${gY}" x2="${W - 65}" y2="${gY}" stroke="${p.frame}" stroke-width="2"/>

    ${g.station_type !== 'bet_kiosk' ? drawPole(p1X) : ''}
    ${isDual ? drawPole(p2X) : ''}
    ${frontEquipSvg}

    <line x1="115" y1="${gY + 26}" x2="255" y2="${gY + 26}" stroke="${p.gndGreen}" stroke-width="2"/>
    ${[128, 166, 204, 242].map((rx) => `<line x1="${rx}" y1="${gY + 26}" x2="${rx}" y2="${gY + 70}" stroke="${p.gndGreen}" stroke-width="2.6"/>`).join('')}
    <text x="115" y="${gY + 84}" fill="${p.gndGreen}" font-size="9" font-weight="700">Tiếp địa ${esc(result.structural.grounding.type)}: R_tđ=${result.structural.grounding.r_total_ohm}Ω</text>

    <text x="${cxFront + 55}" y="${gY + 102}" fill="${p.ink}" font-size="11.5" font-weight="800" text-anchor="middle">MẶT ĐỨNG CHÍNH BỐ TRÍ TRẠM BIẾN ÁP</text>

    ${dimChain}
    ${elevSvg}
    ${sideEquipSvg}

    <g transform="translate(32, 728)" font-size="9.5" fill="${p.inkMid}">
      <text x="0" y="0" fill="${p.ink}" font-weight="700">GHI CHÚ KỸ THUẬT (TCCS 01:2023/EVN & QĐ 178/QĐ-HĐTV):</text>
      <text x="0" y="16">- Toàn bộ kết cấu xà thép hình mạ kẽm nhúng nóng dày ≥ 80µm theo TCVN 5408-2007. Tổng KL thép: ${result.structural.total_steel_galv_kg} kg.</text>
      <text x="0" y="31">- Các đầu cực trung áp MBA, FCO, CSV bọc nắp chụp cách điện silicon. Khoảng cách an toàn điện ≥ ${elec.safety_clearance_m}m.</text>
      <text x="0" y="46">- Cáp lộ tổng hạ thế (đơn lõi CXV 0,6kV): ${esc(elec.lv_cable_spec)} luồn ống nhựa xoắn Φ105 bảo vệ đi sau tủ điện hạ áp.</text>
    </g>

    ${cadTitleBlock(inp, `MẶT ĐỨNG - BỐ TRÍ TBA ${elec.mba_kva}kVA (${vLabel})`, 'BV-02', '1:50', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET Đ-03: SƠ ĐỒ NGUYÊN LÝ TBA 3 PHA (CRISP EVNCPC / IEC STANDARD)
// =========================================================================
export function renderSingleLineSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const elec = result.electrical;
  const W = 1320, H = 840;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  const outN = Math.max(2, Math.min(6, inp.outgoing_feeders || 4));
  const outSpacing = 280 / Math.max(1, outN - 1);

  let outgoingLines = '';
  for (let i = 0; i < outN; i++) {
    const ox = 560 + i * outSpacing;
    outgoingLines += `
      <line x1="${ox}" y1="530" x2="${ox}" y2="560" stroke="${p.ink}" stroke-width="2"/>
      <line x1="${ox}" y1="560" x2="${ox - 12}" y2="594" stroke="${p.lvBlue}" stroke-width="2.6"/>
      <line x1="${ox}" y1="594" x2="${ox}" y2="635" stroke="${p.ink}" stroke-width="2"/>
      <polygon points="${ox - 5},628 ${ox + 5},628 ${ox},642" fill="${p.lvBlue}"/>
      <text x="${ox}" y="658" fill="${p.ink}" font-size="11" font-weight="700" text-anchor="middle">XT-${i + 1}</text>
    `;
  }

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="40" y="54" fill="${p.ink}" font-size="14" font-weight="800">BẢNG LIỆT KÊ THIẾT BỊ SƠ ĐỒ NGUYÊN LÝ (BV-03)</text>
    <g font-size="11.5" fill="${p.ink}">
      <rect x="38" y="68" width="445" height="30" fill="${p.tblHeadBg}" stroke="${p.frame}"/>
      <text x="48" y="88" font-weight="700">STT</text>
      <text x="86" y="88" font-weight="700">HẠNG MỤC THIẾT BỊ</text>
      <text x="292" y="88" font-weight="700">QUY CÁCH / THÔNG SỐ</text>
      ${[
        ['01', 'Máy biến áp 3 pha', `${elec.mba_kva}kVA — ${vLabel}`],
        ['02', 'Cầu chì tự rơi', `${elec.fco_code} (${elec.fuse_code})`],
        ['03', 'Chống sét van', `${elec.la_code}${elec.la_mount === 'mba_lid' ? ' (TĐ-CSV)' : ''}`],
        ['04', 'Tủ điện hạ thế 3P', `KT (${elec.cabinet_size_mm}) mm`],
        ['05', 'Áptômát tổng 3P', `AT-${elec.mccb_a}A (Isc=${elec.i_sc_lv_ka}kA)`],
        ['06', 'Biến dòng đo đếm', `03 × TI ${elec.ti_ratio} cấp 0,5`],
        ['07', 'Công tơ đo đếm', 'Công tơ điện tử 3P + RF-Spider'],
        ['08', 'Dây dẫn trung áp', elec.hv_cable_spec],
        ['09', 'Cáp lộ tổng hạ thế', `${elec.lv_cable_spec}`],
        ['10', 'Thanh cái đồng 0,4kV', `${elec.busbar_spec} (Vàng-Xanh-Đỏ-Đen)`],
        ['11', 'Dòng định mức I1 / I2', `${elec.i1_dm_a}A / ${elec.i2_dm_a}A (Imax=${elec.i2_max_overload_a}A)`],
        ['12', 'Tổn hao QĐ 178', `Po=${elec.po_w}W | Pk=${elec.pk_w}W | Uk=${elec.uk_pct}%`],
      ].map((r, idx) => `
        <rect x="38" y="${98 + idx * 30}" width="445" height="30" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.6"/>
        <text x="52" y="${117 + idx * 30}" fill="${p.inkMuted}">${r[0]}</text>
        <text x="86" y="${117 + idx * 30}" font-weight="600">${esc(r[1])}</text>
        <text x="292" y="${117 + idx * 30}" fill="${p.lvBlue}" font-weight="700">${esc(r[2])}</text>
      `).join('')}
    </g>

    <line x1="560" y1="82" x2="860" y2="82" stroke="${p.hvRed}" stroke-width="4.2"/>
    <text x="710" y="64" fill="${p.hvRed}" font-size="14" font-weight="800" text-anchor="middle">ĐƯỜNG DÂY TRUNG ÁP ${esc(vLabel)} — XT ${esc(inp.feeder_name)}</text>
    <circle cx="700" cy="82" r="5" fill="${p.hvRed}"/>
    <line x1="700" y1="82" x2="700" y2="180" stroke="${p.hvRed}" stroke-width="2.5"/>

    <line x1="700" y1="132" x2="778" y2="132" stroke="${p.warnAmber}" stroke-width="2.2"/>
    <rect x="778" y="118" width="52" height="28" fill="${p.bg}" stroke="${p.warnAmber}" stroke-width="2.2"/>
    <line x1="788" y1="132" x2="820" y2="132" stroke="${p.warnAmber}" stroke-width="2.2"/>
    <line x1="830" y1="132" x2="856" y2="132" stroke="${p.gndGreen}" stroke-width="2.2"/>
    <line x1="856" y1="118" x2="856" y2="146" stroke="${p.gndGreen}" stroke-width="2.2"/>
    <line x1="862" y1="123" x2="862" y2="141" stroke="${p.gndGreen}" stroke-width="2"/>
    <line x1="868" y1="128" x2="868" y2="136" stroke="${p.gndGreen}" stroke-width="1.8"/>
    <text x="892" y="137" fill="${p.ink}" font-size="12.5" font-weight="700">Chống sét van ${esc(elec.la_code)}</text>

    <circle cx="700" cy="180" r="4" fill="${p.hvRed}"/>
    <line x1="700" y1="180" x2="678" y2="236" stroke="${p.hvRed}" stroke-width="3"/>
    <rect x="680" y="194" width="12" height="26" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.8" transform="rotate(21 686 207)"/>
    <circle cx="700" cy="236" r="4" fill="${p.hvRed}"/>
    <line x1="700" y1="236" x2="700" y2="284" stroke="${p.hvRed}" stroke-width="2.5"/>
    <text x="892" y="212" fill="${p.ink}" font-size="12.5" font-weight="700">Cầu chì tự rơi ${esc(elec.fco_code)} (${esc(elec.fuse_code)})</text>

    <circle cx="700" cy="318" r="34" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="2.6"/>
    <polygon points="700,295 683,329 717,329" fill="none" stroke="${p.hvRed}" stroke-width="2.2"/>
    <circle cx="700" cy="362" r="34" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="2.6"/>
    <line x1="700" y1="362" x2="700" y2="383" stroke="${p.lvBlue}" stroke-width="2.2"/>
    <line x1="700" y1="362" x2="684" y2="349" stroke="${p.lvBlue}" stroke-width="2.2"/>
    <line x1="700" y1="362" x2="716" y2="349" stroke="${p.lvBlue}" stroke-width="2.2"/>
    <line x1="734" y1="362" x2="766" y2="362" stroke="${p.gndGreen}" stroke-width="2"/>
    <line x1="766" y1="362" x2="766" y2="386" stroke="${p.gndGreen}" stroke-width="2"/>
    <line x1="755" y1="386" x2="777" y2="386" stroke="${p.gndGreen}" stroke-width="2.2"/>
    <line x1="759" y1="392" x2="773" y2="392" stroke="${p.gndGreen}" stroke-width="2"/>
    <text x="892" y="324" fill="${p.ink}" font-size="13.5" font-weight="800">MBA 3 PHA ${elec.mba_kva} kVA</text>
    <text x="892" y="345" fill="${p.inkMid}" font-size="12">${esc(vLabel)} (±2×2,5%) — ${esc(elec.vector_group)}</text>

    <rect x="530" y="418" width="340" height="252" fill="none" stroke="${p.inkMuted}" stroke-dasharray="7,4" stroke-width="1.5"/>
    <text x="542" y="438" fill="${p.inkMuted}" font-size="11" font-weight="700">TRONG PHẠM VI TỦ ĐIỆN HẠ THẾ ${elec.mba_kva}kVA</text>

    <line x1="700" y1="396" x2="700" y2="480" stroke="${p.lvBlue}" stroke-width="2.8"/>
    <rect x="562" y="452" width="54" height="36" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="2"/>
    <text x="589" y="475" fill="${p.lvBlue}" font-size="14" font-weight="800" text-anchor="middle">kWh</text>
    <line x1="616" y1="470" x2="684" y2="470" stroke="${p.inkMuted}" stroke-dasharray="3,2"/>
    <circle cx="700" cy="462" r="10" fill="none" stroke="${p.warnAmber}" stroke-width="2.2"/>
    <circle cx="700" cy="475" r="10" fill="none" stroke="${p.gndGreen}" stroke-width="2.2"/>
    <text x="892" y="472" fill="${p.ink}" font-size="12">Biến dòng đo đếm 03 TI ${esc(elec.ti_ratio)} + Công tơ 3P</text>

    <line x1="700" y1="485" x2="684" y2="516" stroke="${p.ink}" stroke-width="3.2"/>
    <line x1="700" y1="516" x2="700" y2="530" stroke="${p.lvBlue}" stroke-width="2.8"/>
    <text x="892" y="510" fill="${p.ink}" font-size="12.5" font-weight="700">Áptômát lộ tổng AT-${elec.mccb_a}A</text>

    <line x1="548" y1="530" x2="852" y2="530" stroke="${p.lvBlue}" stroke-width="4.5"/>
    <text x="892" y="535" fill="${p.lvBlue}" font-size="12" font-weight="700">Thanh cái đồng 0,4kV (${esc(elec.busbar_spec)})</text>
    ${outgoingLines}
    <text x="892" y="600" fill="${p.inkMid}" font-size="12">${outN} Áptômát xuất tuyến hạ thế</text>

    ${cadTitleBlock(inp, `SƠ ĐỒ NGUYÊN LÝ TBA 3 PHA ${elec.mba_kva}kVA`, 'BV-03', 'KTL', p, W, H)}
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
    planSvg += `
      <circle cx="${poleCx}" cy="${yRow + 36}" r="15" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="${poleCx}" y1="${yRow + 21}" x2="${poleCx}" y2="${yRow}" stroke="${p.hvRed}" stroke-width="2.2"/>
      <circle cx="${poleCx + 28}" cy="${yRow + 16}" r="9.5" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
      <text x="${poleCx + 28}" y="${yRow + 19.5}" fill="${p.hvRed}" font-size="9.5" font-weight="800" text-anchor="middle">A</text>
      <text x="${poleCx}" y="${yRow + 68}" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">CỘT TBA</text>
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

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <!-- Top Header & Calculation Badge -->
    <text x="${W / 2}" y="52" fill="${p.ink}" font-size="14.5" font-weight="800" text-anchor="middle">MẶT BẰNG BỐ TRÍ TIẾP ĐỊA (${esc(gr.type)}) — CHI TIẾT ĐẤU NỐI & BẢNG KÊ VẬT LIỆU (BV-04)</text>
    <text x="${W / 2}" y="72" fill="${gr.passed ? p.gndGreen : p.hvRed}" font-size="11" font-weight="800" text-anchor="middle">
      Tính toán (TCVN 9358): ρ = ${inp.soil_resistivity} Ω·m | K_mùa = 1,3 | R_1 cọc = ${gr.r_single_rod} Ω | R_tđ = ${gr.r_total_ohm} Ω (Yêu cầu ≤ 4,0 Ω — ${gr.passed ? 'ĐẠT' : 'KHÔNG ĐẠT'})
    </text>

    <!-- 1. MẶT BẰNG BỐ TRÍ TIẾP ĐỊA (TOP HALF) -->
    ${planSvg}

    <!-- =============================================================== -->
    <!-- 2. CHI TIẾT CÁCH ĐẤU NỐI TIẾP ĐỊA (BOTTOM LEFT: x=38..580)      -->
    <!-- =============================================================== -->
    <!-- Detail A: Dây nối tiếp địa gốc luồn ống nhựa HDPE Φ20 tại chân cột -->
    <g transform="translate(46, 306)">
      <text x="115" y="12" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">Dây nối tiếp địa gốc luồn ống HDPE Φ20</text>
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

    <!-- Detail B: Mặt cắt Rãnh tiếp địa (400 x 800mm + Cọc L63x63x6) -->
    <g transform="translate(60, 522)">
      <text x="86" y="12" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">MẶT CẮT RÃNH TIẾP ĐỊA</text>
      <line x1="12" y1="42" x2="164" y2="42" stroke="${p.frame}" stroke-width="1.8"/>
      <rect x="12" y="42" width="44" height="10" fill="url(#soilHatch)"/>
      <rect x="120" y="42" width="44" height="10" fill="url(#soilHatch)"/>
      <!-- Excavated trench 400 x 800 -->
      <polyline points="56,42 56,112 120,112 120,42" fill="${p.soilBg}" stroke="${p.ink}" stroke-width="1.3"/>
      <!-- Driven L63x63x6 rod -->
      <rect x="85" y="106" width="6" height="124" fill="${p.gndGreen}" stroke="${p.ink}" stroke-width="1"/>
      <polygon points="85,230 91,230 88,240" fill="${p.gndGreen}"/>
      <circle cx="88" cy="112" r="4" fill="${p.hvRed}"/>
      ${svgDimH(56, 120, 32, '400', p, -4)}
      ${svgDimV(38, 42, 112, '800', p)}
      ${svgDimV(38, 112, 232, String(rodLenMm), p)}
      <text x="104" y="182" fill="${p.gndGreen}" font-size="8.8" font-weight="700">Cọc L63×63×6</text>
      <text x="104" y="195" fill="${p.inkMuted}" font-size="8.5">dài ${rodLenMm}mm</text>
    </g>

    <!-- Detail C: Mối nối tiếp địa & Khai triển A (Hàn điện h = 6mm, chồng 100mm) -->
    <g transform="translate(314, 306)">
      <text x="125" y="12" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">MỐI NỐI TIẾP ĐỊA (CHỒNG 100mm)</text>
      <!-- Overlap weld of 2 Φ12 horizontal rods -->
      <line x1="45" y1="48" x2="170" y2="48" stroke="${p.ink}" stroke-width="3.2"/>
      <line x1="92" y1="53" x2="215" y2="53" stroke="${p.ink}" stroke-width="3.2"/>
      <rect x="92" y="45" width="78" height="11" fill="none" stroke="${p.hvRed}" stroke-width="1.2" stroke-dasharray="3,2"/>
      ${svgDimH(92, 170, 34, '100', p, -4)}
      <text x="131" y="74" fill="${p.hvRed}" font-size="8.8" font-weight="700" text-anchor="middle">Hàn điện 2 bên h = 6mm</text>

      <!-- Khai triển A (T-weld rod head + Φ12 tie wire) -->
      <g transform="translate(0, 108)">
        <text x="125" y="12" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">KHAI TRIỂN A (HÀN DÂY VÀO ĐẦU CỌC)</text>
        <line x1="34" y1="54" x2="225" y2="54" stroke="${p.ink}" stroke-width="3.2"/>
        <!-- Bent L-rod head welded along 100mm -->
        <polyline points="122,134 122,60 184,60" fill="none" stroke="${p.gndGreen}" stroke-width="4.5"/>
        <rect x="122" y="51" width="62" height="12" fill="none" stroke="${p.hvRed}" stroke-width="1.2"/>
        ${svgDimH(122, 184, 38, '100', p, -4)}
        <text x="58" y="88" fill="${p.hvRed}" font-size="9" font-weight="800">Hàn điện h = 6mm</text>
        <text x="58" y="102" fill="${p.inkMuted}" font-size="8.5">(Quét bitum chống rỉ)</text>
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

    <!-- Bottom Left Construction Note -->
    <text x="46" y="794" fill="${p.inkMid}" font-size="9.5" font-weight="700">
      Ghi chú: Sau khi đóng cọc và hàn nối tiếp địa, quét 01 lớp sơn bitum chống rỉ tại toàn bộ mối hàn ngầm, lấp đất đầm chặt từng lớp dày 200mm.
    </text>

    <!-- =============================================================== -->
    <!-- 3. BẢNG KÊ VẬT LIỆU TIẾP ĐỊA (RIGHT: x=596..1288, y=300..675)   -->
    <!-- =============================================================== -->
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

    ${cadTitleBlock(inp, `MẶT BẰNG TIẾP ĐỊA (${gr.type}) & BẢNG KÊ VẬT LIỆU`, 'BV-04', '1:50', p, W, H)}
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
    { y: 122, mm: topMm, lbl: 'cờ nối đất (xà đỉnh)' },
    { y: 205, mm: fcoMm, lbl: 'cờ nối đất (xà FCO)' },
    { y: 292, mm: laMm, lbl: 'cờ nối đất (xà STG/CSV)' },
    { y: 424, mm: mbaMm, lbl: 'cờ nối đất (vỏ & xà MBA)' },
    { y: 516, mm: cabMm, lbl: 'cờ nối đất (vỏ tủ hạ áp)' },
  ];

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

    <text x="38" y="46" fill="${p.ink}" font-size="14" font-weight="800">HỆ DÂY NỐI TIẾP ĐỊA TBA TRÊN CỘT & SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CHỐNG SÉT VAN (BV-05)</text>

    <!-- =============================================================== -->
    <!-- 1. DÂY NỐI TIẾP ĐỊA CHỐNG SÉT (LEFT RISER: x=136)               -->
    <!-- =============================================================== -->
    <g>
      <text x="136" y="84" fill="${p.dimCyan}" font-size="10.5" font-weight="800" text-anchor="middle">DÂY NỐI TIẾP ĐỊA</text>
      <text x="136" y="98" fill="${p.dimCyan}" font-size="10.5" font-weight="800" text-anchor="middle">CHỐNG SÉT & AN TOÀN VỎ</text>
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
    <g transform="translate(620, 74)">
      <text x="310" y="14" fill="${p.dimCyan}" font-size="12" font-weight="800" text-anchor="middle">SƠ ĐỒ ĐẤU NỐI TIẾP ĐỊA CHỐNG SÉT VAN (${esc(elec.la_code)})</text>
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

    ${cadTitleBlock(inp, `HỆ DÂY NỐI TIẾP ĐỊA TBA TRỤ ${g.pole_length_m}M & ĐẤU NỐI CSV`, 'BV-05', '1:100', p, W, H)}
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
  const outN = Math.max(2, Math.min(6, inp.outgoing_feeders || 4));
  const [cabWmm, cabHmm, cabDmm] = elec.cabinet_size_mm.split('×').map((v) => parseInt(v, 10) || 1050);

  // Branch MCCB horizontal layout inside Right Bay (x = 602..896)
  const bayL = 612, bayR = 886;
  const stepX = (bayR - bayL) / outN;
  let branchFeedersSvg = '';
  for (let i = 0; i < outN; i++) {
    const cx = bayL + stepX * (i + 0.5);
    const bw = Math.min(36, stepX - 10);
    const bx = cx - bw / 2;
    const by = 456;
    const bh = 62;
    const pAx = cx - bw * 0.28, pBx = cx, pCx = cx + bw * 0.28;
    branchFeedersSvg += `
      <!-- 3-phase vertical copper taps from Busbars (A/B/C) to Branch MCCB top lugs -->
      <line x1="${pAx}" y1="364" x2="${pAx}" y2="${by}" stroke="${p.phaseA}" stroke-width="2.4"/>
      <circle cx="${pAx}" cy="364" r="2.8" fill="${p.ink}"/>
      <line x1="${pBx}" y1="386" x2="${pBx}" y2="${by}" stroke="${p.phaseB}" stroke-width="2.4"/>
      <circle cx="${pBx}" cy="386" r="2.8" fill="${p.ink}"/>
      <line x1="${pCx}" y1="408" x2="${pCx}" y2="${by}" stroke="${p.phaseC}" stroke-width="2.4"/>
      <circle cx="${pCx}" cy="408" r="2.8" fill="${p.ink}"/>

      <!-- Detailed Molded-Case Branch MCCB -->
      <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="${bx + 3}" y="${by + 4}" width="${bw - 6}" height="8" fill="${p.bg}" stroke="${p.inkMuted}" stroke-width="0.7"/>
      <rect x="${cx - 5}" y="${by + 24}" width="10" height="16" rx="1" fill="${p.ink}"/>
      <circle cx="${cx + bw * 0.28}" cy="${by + 48}" r="2" fill="${p.phaseA}"/>
      <text x="${cx}" y="${by + 58}" fill="${p.ink}" font-size="8.2" font-weight="800" text-anchor="middle">XT${i + 1}</text>

      <!-- Outgoing 3-phase power cable drops from MCCB bottom down to cable glands -->
      <line x1="${pAx}" y1="${by + bh}" x2="${pAx}" y2="612" stroke="${p.phaseA}" stroke-width="2"/>
      <line x1="${pBx}" y1="${by + bh}" x2="${pBx}" y2="612" stroke="${p.phaseB}" stroke-width="2"/>
      <line x1="${pCx}" y1="${by + bh}" x2="${pCx}" y2="612" stroke="${p.phaseC}" stroke-width="2"/>
      <!-- Cable gland nut at cabinet bottom -->
      <rect x="${cx - 9}" y="610" width="18" height="8" fill="${p.ductFill}" stroke="${p.ink}" stroke-width="1"/>
      <line x1="${cx}" y1="618" x2="${cx}" y2="634" stroke="${p.inkMid}" stroke-width="3.2"/>
    `;
  }

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="38" y="48" fill="${p.ink}" font-size="14.5" font-weight="800">BẢN VẼ KẾT CẤU, BỐ TRÍ THIẾT BỊ & ĐI DÂY TỦ ĐIỆN HẠ THẾ 3 PHA ${elec.mba_kva}kVA (BV-06)</text>

    <!-- ================================================================= -->
    <!-- 1. MẶT TRƯỚC VỎ TỦ 2 CÁNH IP54 (LEFT: x=46..340)                  -->
    <!-- ================================================================= -->
    <g transform="translate(56, 108)">
      <!-- Sloped rain canopy hood (Mái che chống mưa dốc 5 độ) -->
      <polygon points="-10,-16 280,-16 284,0 -14,0" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.5"/>
      <!-- Main Cabinet Front Enclosure -->
      <rect x="0" y="0" width="270" height="410" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="2"/>
      <!-- Mounting flange brackets left & right -->
      <rect x="-8" y="34" width="8" height="30" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="-8" y="346" width="8" height="30" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="270" y="34" width="8" height="30" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="270" y="346" width="8" height="30" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>

      <!-- Left Door (Ngăn đo đếm kẹp chì) & Right Door (Ngăn đóng cắt) -->
      <line x1="126" y1="0" x2="126" y2="410" stroke="${p.ink}" stroke-width="1.6"/>
      <!-- Concealed hinges -->
      <rect x="2" y="42" width="5" height="22" fill="${p.inkMuted}"/>
      <rect x="2" y="342" width="5" height="22" fill="${p.inkMuted}"/>
      <rect x="263" y="42" width="5" height="22" fill="${p.inkMuted}"/>
      <rect x="263" y="342" width="5" height="22" fill="${p.inkMuted}"/>

      <!-- Recessed Mica Reading Window + Visible 3P Meter LCD -->
      <rect x="22" y="54" width="82" height="72" rx="3" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.6"/>
      <rect x="27" y="59" width="72" height="62" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.2"/>
      <rect x="34" y="68" width="58" height="20" fill="${p.tblHeadBg}" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <text x="63" y="82" fill="${p.ink}" font-size="8.5" font-weight="800" text-anchor="middle">004825.6</text>
      <text x="63" y="102" fill="${p.lvBlue}" font-size="8.5" font-weight="700" text-anchor="middle">KÍNH ĐỌC kWh</text>
      <circle cx="44" cy="113" r="2.2" fill="${p.phaseA}"/>
      <circle cx="63" cy="113" r="2.2" fill="${p.phaseB}"/>
      <circle cx="82" cy="113" r="2.2" fill="${p.phaseC}"/>

      <!-- Sealable Lock Hasp (Tai kẹp chì niêm phong Điện lực) -->
      <rect x="108" y="190" width="12" height="36" rx="2" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <circle cx="114" cy="218" r="3" fill="${p.hvRed}"/>
      <text x="63" y="146" fill="${p.inkMuted}" font-size="8" font-weight="700" text-anchor="middle">NGĂN ĐO ĐẾM (KẸP CHÌ)</text>

      <!-- Right Door: 3 Phase Pilot Lamps + Digital V/A Meter + Danger 400V Triangle -->
      <circle cx="166" cy="48" r="6" fill="${p.phaseA}" stroke="${p.ink}" stroke-width="1"/>
      <circle cx="198" cy="48" r="6" fill="${p.phaseB}" stroke="${p.ink}" stroke-width="1"/>
      <circle cx="230" cy="48" r="6" fill="${p.phaseC}" stroke="${p.ink}" stroke-width="1"/>
      <text x="166" y="64" fill="${p.inkMuted}" font-size="7.5" text-anchor="middle">L1</text>
      <text x="198" y="64" fill="${p.inkMuted}" font-size="7.5" text-anchor="middle">L2</text>
      <text x="230" y="64" fill="${p.inkMuted}" font-size="7.5" text-anchor="middle">L3</text>
      <rect x="166" y="76" width="64" height="32" fill="${p.tblHeadBg}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="198" y="96" fill="${p.ink}" font-size="9" font-weight="800" text-anchor="middle">400V / 3P</text>
      <!-- Danger Triangle Sign -->
      <polygon points="198,130 174,170 222,170" fill="${p.phaseA}" stroke="${p.ink}" stroke-width="1.4"/>
      <text x="198" y="162" fill="${p.ink}" font-size="16" font-weight="800" text-anchor="middle">⚡</text>
      <text x="198" y="184" fill="${p.hvRed}" font-size="8.2" font-weight="800" text-anchor="middle">NGUY HIỂM ĐIỆN 400V</text>
      <rect x="132" y="190" width="12" height="36" rx="2" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>

      <!-- Ventilation Louver Grilles (Khe tản nhiệt lưới chống côn trùng) -->
      ${Array.from({ length: 8 }, (_, k) => `
        <line x1="22" y1="${310 + k * 8}" x2="104" y2="${310 + k * 8}" stroke="${p.inkMuted}" stroke-width="1.5"/>
        <line x1="152" y1="${310 + k * 8}" x2="244" y2="${310 + k * 8}" stroke="${p.inkMuted}" stroke-width="1.5"/>
      `).join('')}

      <!-- Dimensions -->
      ${svgDimH(0, 270, -32, `W = ${cabWmm} mm`, p)}
      ${svgDimV(-24, 0, 410, `H = ${cabHmm} mm`, p)}
      <text x="135" y="438" fill="${p.ink}" font-size="11.5" font-weight="800" text-anchor="middle">1. MẶT TRƯỚC VỎ TỦ (IP54 — 2 CÁNH)</text>
      <text x="135" y="454" fill="${p.inkMuted}" font-size="9.5" text-anchor="middle">Tôn dày 2mm sơn tĩnh điện màu ghi xám</text>
    </g>

    <!-- ================================================================= -->
    <!-- 2. BỐ TRÍ THIẾT BỊ & ĐI DÂY BÊN TRONG TỦ (CENTER: x=376..908)     -->
    <!-- ================================================================= -->
    <g>
      <!-- Outer Steel Box + Sloped Top + Back Mounting Plate -->
      <rect x="376" y="76" width="532" height="546" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="2.2"/>
      <rect x="384" y="84" width="516" height="530" fill="${p.bg}" stroke="${p.inkMuted}" stroke-width="0.9"/>

      <!-- Slotted Gray PVC Cable Trunking Ducts (Máng nhựa đi dây nhị thứ 40x60) -->
      <rect x="388" y="88" width="508" height="14" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <rect x="388" y="102" width="14" height="496" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <rect x="576" y="102" width="16" height="496" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.9"/>
      <rect x="402" y="346" width="174" height="12" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <rect x="600" y="424" width="296" height="12" fill="${p.ductFill}" stroke="${p.inkMuted}" stroke-width="0.8"/>
      <!-- Steel partition wall between Metering Bay & Distribution Bay -->
      <line x1="596" y1="76" x2="596" y2="622" stroke="${p.ink}" stroke-width="2"/>

      <text x="488" y="118" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">NGĂN ĐO ĐẾM (CÔNG TƠ + TI + HỘP TN)</text>
      <text x="748" y="118" fill="${p.dimCyan}" font-size="10.2" font-weight="800" text-anchor="middle">NGĂN PHÂN PHỐI (MCCB TỔNG + THANH CÁI + XT)</text>

      <!-- === LEFT BAY: METERING COMPARTMENT === -->
      <!-- 3P Electronic kWh Meter (Công tơ điện tử 3 pha gián tiếp) -->
      <rect x="414" y="132" width="96" height="114" rx="4" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <rect x="424" y="144" width="76" height="28" fill="${p.tblHeadBg}" stroke="${p.ink}" stroke-width="1"/>
      <text x="462" y="162" fill="${p.lvBlue}" font-size="11" font-weight="800" text-anchor="middle">kWh 3P</text>
      <circle cx="436" cy="184" r="3" fill="${p.phaseA}"/>
      <circle cx="452" cy="184" r="3" fill="${p.phaseB}"/>
      <circle cx="468" cy="184" r="3" fill="${p.phaseC}"/>
      <rect x="480" y="179" width="14" height="10" rx="2" fill="${p.inkMuted}"/>
      <text x="462" y="206" fill="${p.inkMuted}" font-size="8" text-anchor="middle">Công tơ gián tiếp</text>
      <!-- Meter Bottom Terminal Strip (10 kẹp dây đo đếm) -->
      <rect x="420" y="220" width="84" height="20" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
      ${Array.from({ length: 10 }, (_, k) => `<circle cx="${425 + k * 8.2}" cy="230" r="2" fill="${p.bg}" stroke="${p.ink}" stroke-width="0.7"/>`).join('')}

      <!-- RF-Spider / 4G Remote Metering Modem beside meter -->
      <rect x="520" y="148" width="46" height="62" rx="3" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <line x1="543" y1="148" x2="543" y2="128" stroke="${p.ink}" stroke-width="2"/>
      <circle cx="543" cy="126" r="2.5" fill="${p.hvRed}"/>
      <text x="543" y="176" fill="${p.ink}" font-size="8" font-weight="800" text-anchor="middle">MODEM</text>
      <text x="543" y="190" fill="${p.lvBlue}" font-size="7.5" font-weight="700" text-anchor="middle">RF-4G</text>
      <path d="M510,190 L520,190" stroke="${p.lvBlue}" stroke-width="1.5" stroke-dasharray="2,1"/>

      <!-- 3 Voltage Protection Fuses (CC-A, CC-B, CC-C) + 10-Pole Test Terminal Block (Hộp nối dây TN) -->
      <line x1="410" y1="290" x2="568" y2="290" stroke="${p.inkMuted}" stroke-width="3"/>
      <!-- 3 Voltage Fuses -->
      ${[0, 1, 2].map((i) => {
        const fx = 414 + i * 16;
        const fc = [p.phaseA, p.phaseB, p.phaseC][i];
        return `
          <rect x="${fx}" y="274" width="12" height="32" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>
          <line x1="${fx + 6}" y1="278" x2="${fx + 6}" y2="302" stroke="${fc}" stroke-width="2.2"/>
        `;
      }).join('')}
      <text x="434" y="318" fill="${p.inkMid}" font-size="7.5" font-weight="700" text-anchor="middle">3×CC Áp</text>

      <!-- Test Terminal Block (Hộp nối dây thí nghiệm 10 cực) -->
      <rect x="470" y="274" width="96" height="32" rx="2" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      ${Array.from({ length: 10 }, (_, k) => `
        <line x1="${476 + k * 9.2}" y1="274" x2="${476 + k * 9.2}" y2="306" stroke="${p.inkMuted}" stroke-width="0.7"/>
        <circle cx="${476 + k * 9.2}" cy="283" r="1.8" fill="${p.phaseA}"/>
        <circle cx="${476 + k * 9.2}" cy="297" r="1.8" fill="${p.lvBlue}"/>
      `).join('')}
      <text x="518" y="319" fill="${p.ink}" font-size="8" font-weight="800" text-anchor="middle">HỘP NỐI DÂY TN (10 CỰC)</text>

      <!-- Secondary Wiring: Meter <-> Test Block <-> Voltage Fuses (Dây nhị thứ 2,5mm²) -->
      ${[0, 1, 2, 3, 4, 5].map((k) => {
        const col = [p.phaseA, p.phaseA, p.phaseB, p.phaseB, p.phaseC, p.phaseC][k];
        const mx = 426 + k * 10;
        const tx = 476 + k * 9.2;
        return `<polyline points="${mx},240 ${mx},${250 + k * 2} ${tx},${250 + k * 2} ${tx},274" fill="none" stroke="${col}" stroke-width="1.2"/>`;
      }).join('')}
      <!-- Voltage sense wires from Fuses to Test Block & Meter -->
      <polyline points="420,274 420,264 532,264 532,274" fill="none" stroke="${p.phaseA}" stroke-width="1.1" stroke-dasharray="3,2"/>
      <polyline points="436,274 436,260 541,260 541,274" fill="none" stroke="${p.phaseB}" stroke-width="1.1" stroke-dasharray="3,2"/>
      <polyline points="452,274 452,256 550,256 550,274" fill="none" stroke="${p.phaseC}" stroke-width="1.1" stroke-dasharray="3,2"/>

      <!-- === INCOMING POWER CABLES FROM MBA -> THROUGH 3×TI -> INTO MAIN MCCB TOP === -->
      <!-- Mounting steel bar behind 3 TIs -->
      <rect x="412" y="424" width="154" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1"/>
      <!-- Incoming 3-phase thick power cables entering from bottom left Ø100 glands through TIs up & across divider into MCCB! -->
      <!-- Phase A (Vàng) -->
      <path d="M442,632 L442,382 Q442,366 462,366 L618,366 L618,136 Q618,128 632,128 L720,128 L720,152" fill="none" stroke="${p.phaseA}" stroke-width="4.2"/>
      <!-- Phase B (Xanh lá) -->
      <path d="M488,632 L488,392 Q488,378 506,378 L628,378 L628,144 Q628,136 640,136 L748,136 L748,152" fill="none" stroke="${p.phaseB}" stroke-width="4.2"/>
      <!-- Phase C (Đỏ) -->
      <path d="M534,632 L534,404 Q534,390 550,390 L638,390 L638,152 Q638,144 650,144 L776,144 L776,152" fill="none" stroke="${p.phaseC}" stroke-width="4.2"/>
      <!-- Neutral Incoming Cable (Đen) from bottom gland to Neutral Copper Busbar -->
      <path d="M562,632 L562,554 L636,554" fill="none" stroke="${p.phaseN}" stroke-width="4"/>

      <!-- 3 Current Transformers (Biến dòng đo đếm TI-A, TI-B, TI-C bọc quanh cáp lực!) -->
      ${[0, 1, 2].map((i) => {
        const tx = 442 + i * 46;
        const col = [p.phaseA, p.phaseB, p.phaseC][i];
        return `
          <rect x="${tx - 16}" y="410" width="32" height="44" rx="5" fill="${p.cabFill}" stroke="${col}" stroke-width="2.6"/>
          <rect x="${tx - 8}" y="418" width="16" height="28" rx="2" fill="none" stroke="${p.ink}" stroke-width="1"/>
          <circle cx="${tx - 7}" cy="407" r="2.2" fill="${p.ink}"/>
          <circle cx="${tx + 7}" cy="407" r="2.2" fill="${p.ink}"/>
          <text x="${tx}" y="467" fill="${p.ink}" font-size="8.5" font-weight="800" text-anchor="middle">TI-${['A', 'B', 'C'][i]}</text>
        `;
      }).join('')}
      <text x="488" y="484" fill="${p.inkMid}" font-size="9" font-weight="700" text-anchor="middle">03 BIẾN DÒNG TI ${esc(elec.ti_ratio)} CẤP 0,5</text>

      <!-- Secondary CT wires (S1/S2) running cleanly through Cable Duct up to Test Terminal Block! -->
      <polyline points="435,405 435,352 395,352 395,295 470,295" fill="none" stroke="${p.phaseA}" stroke-width="1.3"/>
      <polyline points="481,405 481,352 398,352 398,299 470,299" fill="none" stroke="${p.phaseB}" stroke-width="1.3"/>
      <polyline points="527,405 527,352 401,352 401,303 470,303" fill="none" stroke="${p.phaseC}" stroke-width="1.3"/>
      <!-- Common S2 earth wire down to PE bar -->
      <polyline points="449,405 449,500 541,500 541,405" fill="none" stroke="${p.gndGreen}" stroke-width="1.3" stroke-dasharray="3,2"/>
      <line x1="495" y1="405" x2="495" y2="578" stroke="${p.gndGreen}" stroke-width="1.4" stroke-dasharray="3,2"/>

      <!-- Voltage tap wires from Main MCCB input back to 3×CC Voltage Fuses -->
      <polyline points="720,128 584,128 584,268 420,268 420,274" fill="none" stroke="${p.phaseA}" stroke-width="1.1" stroke-dasharray="4,2"/>
      <polyline points="748,136 588,136 588,271 436,271 436,274" fill="none" stroke="${p.phaseB}" stroke-width="1.1" stroke-dasharray="4,2"/>

      <!-- Bottom Incoming Cable Glands (Lỗ vào cáp lộ tổng Ø100) -->
      <rect x="430" y="612" width="144" height="10" fill="${p.ductFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <text x="498" y="644" fill="${p.hvRed}" font-size="8.5" font-weight="800" text-anchor="middle">CÁP ĐƠN LÕI TỪ MBA VÀO (${esc(elec.lv_cable_spec)})</text>

      <!-- PE Earth Busbar (Thanh tiếp địa an toàn vỏ tủ — sọc vàng xanh) -->
      <rect x="412" y="576" width="154" height="14" fill="url(#peStripe)" stroke="${p.ink}" stroke-width="1.2"/>
      <text x="488" y="603" fill="${p.gndGreen}" font-size="8.5" font-weight="800" text-anchor="middle">THANH TIẾP ĐỊA VỎ TỦ (PE)</text>

      <!-- === RIGHT BAY: MAIN MCCB, COPPER RISERS, STEP BUSBARS, BRANCH MCCBs, NEUTRAL BAR === -->
      <!-- Main MCCB (Áptômát tổng 3P) with terminal shields, handle & lug bolts -->
      <rect x="694" y="152" width="108" height="128" rx="3" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.8"/>
      <!-- Top & bottom lug terminal shields -->
      <rect x="702" y="144" width="92" height="12" fill="${p.bg}" stroke="${p.inkMuted}" stroke-width="1"/>
      <rect x="702" y="276" width="92" height="12" fill="${p.bg}" stroke="${p.inkMuted}" stroke-width="1"/>
      ${[720, 748, 776].map((lx) => `
        <circle cx="${lx}" cy="150" r="3.2" fill="${p.ink}"/>
        <circle cx="${lx}" cy="282" r="3.2" fill="${p.ink}"/>
      `).join('')}
      <!-- MCCB Faceplate & Handle -->
      <rect x="706" y="166" width="84" height="100" fill="${p.cabFill}" stroke="${p.inkMuted}" stroke-width="1"/>
      <rect x="735" y="198" width="26" height="36" rx="2" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="739" y="206" width="18" height="10" fill="${p.ink}"/>
      <circle cx="776" cy="248" r="4" fill="${p.phaseA}" stroke="${p.ink}" stroke-width="0.8"/>
      <text x="748" y="185" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">AT-${elec.mccb_a}A</text>
      <text x="748" y="256" fill="${p.inkMuted}" font-size="8" font-weight="700" text-anchor="middle">MCCB TỔNG 3P</text>
      <text x="854" y="210" fill="${p.inkMid}" font-size="8.5" font-weight="700" text-anchor="middle">Isc=${elec.i_sc_lv_ka}kA</text>
      <text x="854" y="224" fill="${p.inkMuted}" font-size="8" text-anchor="middle">Nắp chụp</text>
      <text x="854" y="236" fill="${p.inkMuted}" font-size="8" text-anchor="middle">cách điện</text>

      <!-- 3 Vertical Copper Riser Bars (Thanh đồng nối đứng từ MCCB xuống Thanh cái) -->
      <line x1="720" y1="286" x2="720" y2="364" stroke="${p.phaseA}" stroke-width="5"/>
      <line x1="748" y1="286" x2="748" y2="386" stroke="${p.phaseB}" stroke-width="5"/>
      <line x1="776" y1="286" x2="776" y2="408" stroke="${p.phaseC}" stroke-width="5"/>

      <!-- 2 Red Standoff Busbar Supports (Sứ đỡ thanh cái bậc thang SM40) -->
      <rect x="614" y="352" width="12" height="68" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="1"/>
      <rect x="874" y="352" width="12" height="68" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="1"/>

      <!-- 3 Horizontal Phase Copper Busbars (Pha A Vàng — Pha B Xanh — Pha C Đỏ) -->
      <rect x="610" y="358" width="280" height="12" fill="${p.phaseA}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="610" y="380" width="280" height="12" fill="${p.phaseB}" stroke="${p.ink}" stroke-width="1.1"/>
      <rect x="610" y="402" width="280" height="12" fill="${p.phaseC}" stroke="${p.ink}" stroke-width="1.1"/>
      <circle cx="720" cy="364" r="3.2" fill="${p.ink}"/>
      <circle cx="748" cy="386" r="3.2" fill="${p.ink}"/>
      <circle cx="776" cy="408" r="3.2" fill="${p.ink}"/>
      <text x="750" y="348" fill="${p.ink}" font-size="9" font-weight="800" text-anchor="middle">THANH CÁI ĐỒNG PHÂN PHỐI ${esc(elec.busbar_spec)} (A-B-C)</text>

      <!-- Outgoing Branch MCCBs + Busbar Drop Taps + Outgoing Power Cables -->
      ${branchFeedersSvg}

      <!-- Neutral Copper Busbar (N) mounted on red SM35 insulators at right bottom -->
      <rect x="636" y="546" width="244" height="14" fill="${p.phaseN}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="642" y="560" width="10" height="8" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="0.8"/>
      <rect x="864" y="560" width="10" height="8" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="0.8"/>
      <text x="758" y="576" fill="${p.inkMid}" font-size="8.8" font-weight="800" text-anchor="middle">THANH ĐỒNG TRUNG TÍNH (N) — SỨ ĐỠ SM35</text>

      <text x="642" y="668" fill="${p.ink}" font-size="11.5" font-weight="800" text-anchor="middle">2. MÔ PHỎNG BỐ TRÍ THIẾT BỊ & ĐI DÂY BÊN TRONG TỦ (ĐÚNG CHUẨN EVNCPC)</text>
    </g>

    <!-- Wiring Color Legend Bottom Left (y=680..792) -->
    <g transform="translate(42, 682)" font-size="9.5" fill="${p.ink}">
      <rect x="0" y="0" width="705" height="118" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.1"/>
      <text x="14" y="20" font-weight="800">CHÚ GIẢI ĐI DÂY & TIÊU CHUẨN CHẾ TẠO TỦ HẠ THẾ (QĐ 178/QĐ-HĐTV EVNCPC):</text>
      <line x1="16" y1="38" x2="48" y2="38" stroke="${p.phaseA}" stroke-width="4"/><text x="56" y="42">Pha A (L1 - Vàng)</text>
      <line x1="162" y1="38" x2="194" y2="38" stroke="${p.phaseB}" stroke-width="4"/><text x="202" y="42">Pha B (L2 - Xanh)</text>
      <line x1="312" y1="38" x2="344" y2="38" stroke="${p.phaseC}" stroke-width="4"/><text x="352" y="42">Pha C (L3 - Đỏ)</text>
      <line x1="448" y1="38" x2="480" y2="38" stroke="${p.phaseN}" stroke-width="4"/><text x="488" y="42">Trung tính (N - Đen)</text>
      <rect x="606" y="32" width="26" height="10" fill="url(#peStripe)" stroke="${p.ink}" stroke-width="0.8"/><text x="638" y="42">Tiếp địa PE</text>

      <text x="14" y="64" fill="${p.inkMid}">• Dây nhị thứ đo đếm: Dây đồng bọc mềm 2,5mm² (mạch dòng TI) & 1,5mm² (mạch áp), bấm đầu cosse đánh số thứ tự đi trong máng nhựa 40×60.</text>
      <text x="14" y="82" fill="${p.inkMid}">• Hệ thống thanh cái đồng tinh khiết bọc ống gen co nhiệt màu pha, bắt trên sứ đỡ cách điện SM40 chịu dòng ngắn mạch Isc = ${elec.i_sc_lv_ka}kA.</text>
      <text x="14" y="100" fill="${p.inkMid}">• Cánh tủ có dây đồng bện mềm nối đất vào thanh PE; ngăn đo đếm có cửa kẹp chì niêm phong & kính mica đọc chỉ số công tơ từ bên ngoài.</text>
    </g>

    <!-- ================================================================= -->
    <!-- 3. MẶT CẮT NGANG & MẶT BẰNG ĐÁY TỦ (RIGHT: x=942..1285, y<=675!)  -->
    <!-- ================================================================= -->
    <g transform="translate(956, 108)">
      <!-- Sloped hood side profile -->
      <polygon points="-8,-14 148,-4 148,0 -8,0" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="0" y="0" width="142" height="310" fill="${p.cabFill}" stroke="${p.ink}" stroke-width="1.8"/>
      <!-- Internal back mounting plate + side profiles of MCCB, Busbars on SM40, TI, bottom cable box -->
      <line x1="16" y1="14" x2="16" y2="296" stroke="${p.ink}" stroke-width="2"/>
      <!-- Main MCCB side profile -->
      <rect x="18" y="48" width="58" height="72" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="76" y="74" width="16" height="14" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="1"/>
      <!-- Stepped Busbars on SM40 standoff -->
      <rect x="18" y="148" width="22" height="44" fill="${p.hvRed}" stroke="${p.ink}" stroke-width="1"/>
      <rect x="42" y="152" width="8" height="8" fill="${p.phaseA}" stroke="${p.ink}"/>
      <rect x="52" y="166" width="8" height="8" fill="${p.phaseB}" stroke="${p.ink}"/>
      <rect x="62" y="180" width="8" height="8" fill="${p.phaseC}" stroke="${p.ink}"/>
      <!-- Branch MCCB side profile -->
      <rect x="18" y="214" width="44" height="46" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.1"/>
      <!-- Cable curve entering bottom -->
      <path d="M52,324 L52,276 Q52,262 36,262 L24,262" fill="none" stroke="${p.lvBlue}" stroke-width="3"/>
      <!-- Wall/Pole mounting channel XTD on back -->
      <rect x="-12" y="28" width="12" height="24" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="-12" y="254" width="12" height="24" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>

      ${svgDimH(0, 142, -26, `D = ${cabDmm} mm`, p)}
      <text x="71" y="336" fill="${p.ink}" font-size="11" font-weight="800" text-anchor="middle">3. MẶT CẮT NGANG</text>

      <!-- Small Specs Box beside Cross-Section -->
      <g transform="translate(160, 0)" font-size="9.2" fill="${p.ink}">
        <rect x="0" y="0" width="166" height="310" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1"/>
        <text x="10" y="22" fill="${p.dimCyan}" font-weight="800">THÔNG SỐ TỦ HẠ THẾ</text>
        <line x1="8" y1="30" x2="158" y2="30" stroke="${p.inkMuted}" stroke-width="0.7"/>
        <text x="10" y="50" font-weight="700">• Công suất MBA:</text>
        <text x="18" y="66" fill="${p.lvBlue}" font-weight="800">${elec.mba_kva} kVA (0,4kV)</text>
        <text x="10" y="88" font-weight="700">• Kích thước (W×H×D):</text>
        <text x="18" y="104" fill="${p.inkMid}">${esc(elec.cabinet_size_mm)} mm</text>
        <text x="10" y="126" font-weight="700">• Áptômát tổng 3P:</text>
        <text x="18" y="142" fill="${p.hvRed}" font-weight="800">AT-${elec.mccb_a}A (Isc ${elec.i_sc_lv_ka}kA)</text>
        <text x="10" y="164" font-weight="700">• Biến dòng đo đếm:</text>
        <text x="18" y="180" fill="${p.inkMid}">03 TI ${esc(elec.ti_ratio)} cấp 0,5</text>
        <text x="10" y="202" font-weight="700">• Thanh cái đồng:</text>
        <text x="18" y="218" fill="${p.inkMid}">${esc(elec.busbar_spec)}</text>
        <text x="10" y="240" font-weight="700">• Xuất tuyến hạ thế:</text>
        <text x="18" y="256" fill="${p.inkMid}">${outN} lộ MCCB nhánh</text>
        <text x="10" y="278" font-weight="700">• Cấp bảo vệ vỏ tủ:</text>
        <text x="18" y="294" fill="${p.gndGreen}" font-weight="800">IP54 ngoài trời</text>
      </g>

      <!-- Bottom Cable Entry Plate (Mặt bằng đáy tủ — Lỗ luồn cáp Φ100 & Φ50) -->
      <g transform="translate(0, 376)">
        <rect x="0" y="0" width="326" height="122" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.5"/>
        <line x1="126" y1="0" x2="126" y2="122" stroke="${p.inkMuted}" stroke-dasharray="4,3"/>
        <!-- Incoming Ø100 glands -->
        <circle cx="42" cy="60" r="22" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="2"/>
        <circle cx="42" cy="60" r="14" fill="none" stroke="${p.hvRed}" stroke-dasharray="3,2"/>
        <circle cx="92" cy="60" r="22" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="2"/>
        <circle cx="92" cy="60" r="14" fill="none" stroke="${p.hvRed}" stroke-dasharray="3,2"/>
        <text x="67" y="106" fill="${p.hvRed}" font-size="8.5" font-weight="700" text-anchor="middle">2×Lỗ cáp vào Φ100</text>
        <!-- Outgoing Ø50 glands -->
        ${Array.from({ length: Math.min(4, outN) }, (_, k) => `
          <circle cx="${158 + k * 44}" cy="58" r="13" fill="${p.bg}" stroke="${p.lvBlue}" stroke-width="1.8"/>
          <circle cx="${158 + k * 44}" cy="58" r="8" fill="none" stroke="${p.lvBlue}" stroke-dasharray="2,2"/>
          <text x="${158 + k * 44}" y="84" fill="${p.inkMuted}" font-size="7.5" text-anchor="middle">XT${k + 1}</text>
        `).join('')}
        <text x="226" y="106" fill="${p.lvBlue}" font-size="8.5" font-weight="700" text-anchor="middle">Lỗ cáp xuất tuyến Φ50 + đệm cao su</text>
        <text x="163" y="140" fill="${p.ink}" font-size="11" font-weight="800" text-anchor="middle">4. MẶT BẰNG ĐÁY TỦ (LỖ LUỒN CÁP)</text>
      </g>
    </g>

    ${cadTitleBlock(inp, `TỦ ĐIỆN HẠ THẾ 3 PHA ${elec.mba_kva}kVA (${elec.cabinet_size_mm})`, 'BV-06', '1:10', p, W, H)}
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
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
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

      <!-- Pole stub (1 or 2 poles) -->
      <rect x="78" y="34" width="38" height="156" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
      ${is16m ? `<rect x="144" y="34" width="38" height="156" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>` : ''}
      <!-- Main Horizontal U-Beam -->
      <rect x="58" y="66" width="445" height="26" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <line x1="58" y1="71" x2="503" y2="71" stroke="${p.inkMid}" stroke-width="0.8" stroke-dasharray="6,3"/>
      <line x1="58" y1="87" x2="503" y2="87" stroke="${p.inkMid}" stroke-width="0.8" stroke-dasharray="6,3"/>

      <!-- Diagonal Brace L75/L80 -->
      <polygon points="${is16m ? '182,162 296,92 314,92 182,178' : '116,162 252,92 270,92 116,178'}" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <!-- Vertical MBA Support Prop / TC-MBA top stub -->
      <rect x="378" y="92" width="26" height="98" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <!-- Transverse MBA base rails -->
      <rect x="320" y="54" width="16" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <rect x="442" y="54" width="16" height="12" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
      <!-- Bolt holes along beam -->
      ${[72, 130, 210, 328, 391, 450, 488].map((hx) => `<circle cx="${hx}" cy="79" r="3.2" fill="${p.bg}" stroke="${p.ink}" stroke-width="1"/>`).join('')}

      <!-- Cleanly separated callout bubbles (ZERO overlap with 850 dimension!) -->
      ${bubble(232, 34, '1', 232, 66)}
      ${bubble(274, 166, '2', is16m ? 248 : 204, 128)}
      ${bubble(454, 152, '3', 404, 152)}
      ${bubble(296, 34, '4', 324, 54)}

      ${svgDimH(58, 503, 206, `L = ${beamLenMm} mm`, p)}
      ${svgDimH(328, 450, 40, '850 (Tim chân MBA)', p, -6)}

      <!-- Plan View (Hình chiếu bằng 2 thanh U song song + Cổ dê ôm cột) -->
      <g transform="translate(0, 224)">
        <text x="0" y="10" fill="${p.inkMid}" font-size="10" font-weight="700">HÌNH CHIẾU BẰNG XÀ ĐỠ MBA:</text>
        <rect x="58" y="24" width="445" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        <rect x="58" y="76" width="445" height="14" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        <!-- Pole circles -->
        <circle cx="97" cy="57" r="19" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>
        ${is16m ? `<circle cx="163" cy="57" r="19" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.3"/>` : ''}
        <!-- Transverse MBA rails -->
        <rect x="320" y="16" width="16" height="82" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <rect x="442" y="16" width="16" height="82" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.2"/>
        <!-- Clamp bolts across poles -->
        <line x1="70" y1="18" x2="70" y2="96" stroke="${p.hvRed}" stroke-width="1.3"/>
        <line x1="124" y1="18" x2="124" y2="96" stroke="${p.hvRed}" stroke-width="1.3"/>
        ${svgDimV(38, 24, 90, '480', p)}
      </g>
    </g>

    <!-- =============================================================== -->
    <!-- 2. KHAI TRIỂN CHI TIẾT KHOAN LỖ TỪNG THANH (BOTTOM LEFT)        -->
    <!-- =============================================================== -->
    <g transform="translate(55, 424)">
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.5" font-weight="800">2. KHAI TRIỂN CHI TIẾT GIA CÔNG & KHOAN LỖ (ĐVT: mm)</text>

      <!-- CHI TIẾT 1: Thanh xà chính U140/U160 -->
      <text x="0" y="34" fill="${p.ink}" font-size="10" font-weight="700">CHI TIẾT ① — THANH XÀ CHÍNH (${esc(beamProfile)}, L = ${beamLenMm}mm, 02 thanh):</text>
      <rect x="18" y="54" width="520" height="28" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <line x1="18" y1="68" x2="538" y2="68" stroke="${p.hvRed}" stroke-width="0.6" stroke-dasharray="10,3,2,3"/>
      ${[42, 118, 212, 342, 412, 474, 514].map((hx) => `
        <circle cx="${hx}" cy="68" r="4" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
        <line x1="${hx}" y1="60" x2="${hx}" y2="76" stroke="${p.hvRed}" stroke-width="0.6"/>
      `).join('')}
      <text x="42" y="50" fill="${p.hvRed}" font-size="8.2" font-weight="700" text-anchor="middle">2×Ø18</text>
      <text x="342" y="50" fill="${p.hvRed}" font-size="8.2" font-weight="700" text-anchor="middle">4×Ø20 (Bắt chân MBA)</text>
      ${svgDimH(18, 118, 96, '350', p, 12)}
      ${svgDimH(118, 342, 96, '750', p, 12)}
      ${svgDimH(342, 474, 96, '450', p, 12)}
      ${svgDimH(474, 538, 96, '140', p, 12)}

      <!-- CHI TIẾT 2: Thanh xà FCO (L70x7 / L80x8) -->
      <text x="0" y="130" fill="${p.ink}" font-size="10" font-weight="700">CHI TIẾT ② — THANH XÀ FCO (${is16m ? 'L70x70x7' : 'L80x80x8'}, L = ${fcoLenMm}mm, 02 thanh):</text>
      <rect x="18" y="150" width="440" height="22" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
      ${[38, 126, 224, 322, 434].map((hx) => `<circle cx="${hx}" cy="161" r="3.6" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.1"/>`).join('')}
      <text x="224" y="146" fill="${p.hvRed}" font-size="8.2" font-weight="700" text-anchor="middle">3×Lỗ Ø18 bắt FCO (cách nhau 500mm)</text>
      ${svgDimH(18, 126, 184, '350', p, 12)}
      ${svgDimH(126, 224, 184, '500', p, 12)}
      ${svgDimH(224, 322, 184, '500', p, 12)}
      ${svgDimH(322, 458, 184, '500', p, 12)}

      <!-- CHI TIẾT 3: Cổ dê ôm cột, Tấm bắt FCO & Giá TĐ-CSV (L50x50x5, L=350) -->
      <g transform="translate(0, 208)">
        <text x="0" y="10" fill="${p.ink}" font-size="10" font-weight="700">CHI TIẾT ③ — CỔ DÊ (-8×80), TẤM BẮT FCO & THANH ĐỠ CSV (TĐ-CSV L50×50×5):</text>
        <!-- Half-round pole clamp -->
        <path d="M18,54 L54,54 A30,30 0 0,1 114,54 L150,54" fill="none" stroke="${p.ink}" stroke-width="3.6"/>
        <circle cx="32" cy="54" r="3" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
        <circle cx="136" cy="54" r="3" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
        <text x="84" y="74" fill="${p.inkMuted}" font-size="8.4" text-anchor="middle">Cổ dê -8×80 (Lỗ Ø20)</text>
        <!-- FCO mounting gusset plate -->
        <rect x="192" y="26" width="134" height="32" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        <circle cx="214" cy="42" r="4" fill="${p.bg}" stroke="${p.ink}"/>
        <circle cx="304" cy="42" r="4" fill="${p.bg}" stroke="${p.ink}"/>
        <text x="259" y="74" fill="${p.inkMuted}" font-size="8.4" text-anchor="middle">Tấm bắt FCO -8×80 (L=320)</text>
        <!-- TĐ-CSV (L50x50x5, L=350, 2xØ20 per BAN-VE.pdf p11!) -->
        <rect x="372" y="28" width="160" height="26" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.3"/>
        <line x1="372" y1="33" x2="532" y2="33" stroke="${p.inkMid}" stroke-width="0.8"/>
        <circle cx="388" cy="43" r="3.8" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
        <circle cx="516" cy="43" r="3.8" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.1"/>
        <text x="452" y="74" fill="${p.inkMuted}" font-size="8.4" text-anchor="middle">TĐ-CSV L50×50×5 (L=350, 2×Ø20)</text>
      </g>

      <!-- Technical Fabrication Notes -->
      <g transform="translate(0, 298)" font-size="9.2" fill="${p.inkMid}">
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
      <rect x="0" y="504" width="632" height="92" fill="${p.tblAltBg}" stroke="${p.inkMuted}" stroke-width="0.9"/>
      ${(st.crossarm_items || []).slice(0, 5).map((ci, k) => `
        <text x="10" y="${522 + k * 17}" fill="${p.ink}" font-size="9.2">• [${esc(ci.code)}] ${esc(ci.name.slice(0, 58))} — <tspan fill="${p.lvBlue}" font-weight="700">${ci.mass_kg} kg</tspan></text>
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
  const fnd = st.foundation_spec || { code: 'MT-5', name: 'Móng đơn MT-5', length_mm: 2200, width_mm: 1600, depth_mm: 2000, bt_mong_m3: 1.75, bt_lot_m3: 0.35, bt_chen_m3: 0.084, rebar_kg: 28.2, excavation_m3: 9.8 };
  const W = 1320, H = 840;
  const isDouble = fnd.code === 'MTD-5';
  const isKiosk = fnd.code === 'BT-KIOSK';
  const is16m = g.station_type === 'treo_cot_doi_ngang_16m';
  const buriedMm = Math.round(g.pole_buried_m * 1000);

  const rebarRows = isKiosk ? [
    ['1', 'Thép lưới đáy bệ móng (phương X)', 'Ø12 - CB300', '4100', '22', '3,64', '80,08'],
    ['2', 'Thép lưới đáy bệ móng (phương Y)', 'Ø12 - CB300', '2700', '30', '2,40', '72,00'],
    ['3', 'Thép lưới trên + thành hố thu dầu', 'Ø12 - CB300', '3800', '42', '3,38', '141,96'],
    ['4', 'Thép đai & thép cấu tạo góc', 'Ø8 - CB240', '1650', '140', '0,65', '91,00'],
  ] : isDouble ? [
    ['1', 'Thép chủ chịu lực đáy móng (dọc)', 'Ø12 - CB300', '3250', '11', '2,89', '31,79'],
    ['2', 'Thép phân bố đáy móng (ngang)', 'Ø10 - CB240', '2050', '18', '1,26', '22,68'],
    ['3', 'Thép đai gia cường cổ móng (2 cổ)', 'Ø8 - CB240', '2680', '8', '1,00', '8,03'],
  ] : [
    ['1', 'Thép chủ chịu lực đáy móng (dọc)', 'Ø10 - CB240', '2080', '10', '1,28', '12,80'],
    ['2', 'Thép phân bố đáy móng (ngang)', 'Ø10 - CB240', '1480', '12', '0,91', '10,92'],
    ['3', 'Thép đai gia cường cổ móng', 'Ø8 - CB240', '2420', '5', '0,90', '4,48'],
  ];

  const tcConc = is16m ? '0,36' : '0,34';
  const tcDim = is16m ? '600×600' : '1100×500';
  const tcBolt = is16m ? '02 bu lông neo M18×300' : '04 bu lông neo M18×300';

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="38" y="48" fill="${p.ink}" font-size="14.5" font-weight="800">MẶT BẰNG & MẶT CẮT MÓNG CỘT (${esc(fnd.code)}) + MÓNG THANH CHỐNG MBA — BV-08</text>

    <!-- =============================================================== -->
    <!-- 1. MẶT CẮT ĐỨNG A-A MÓNG CỘT BTLT (TOP LEFT: x=50..490)         -->
    <!-- =============================================================== -->
    <g transform="translate(55, 76)">
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.5" font-weight="800">1. MẶT CẮT ĐỨNG A-A MÓNG ${esc(fnd.code)} (H = ${buriedMm}mm)</text>

      <!-- Natural Ground Surface ±0.000 & Excavation Slope (Mái taluy hố đào) -->
      <line x1="20" y1="62" x2="430" y2="62" stroke="${p.frame}" stroke-width="2"/>
      <rect x="20" y="62" width="410" height="16" fill="url(#soilHatch)"/>
      <polyline points="56,62 90,262 356,262 390,62" fill="none" stroke="${p.warnAmber}" stroke-width="1.2" stroke-dasharray="6,3"/>
      <text x="36" y="54" fill="${p.ink}" font-size="9.5" font-weight="700">▽ ±0.000 MĐTN</text>

      <!-- Pole(s) embedded inside foundation -->
      ${isKiosk ? `
        <rect x="112" y="34" width="222" height="36" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.5"/>
        <rect x="112" y="34" width="222" height="36" fill="url(#concHatch)"/>
        <rect x="148" y="70" width="150" height="72" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.4"/>
        <text x="223" y="110" fill="${p.hvRed}" font-size="9.5" font-weight="800" text-anchor="middle">HỐ THU DẦU SỰ CỐ</text>
      ` : isDouble ? `
        <polygon points="154,28 176,28 182,226 148,226" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <polygon points="270,28 292,28 298,226 264,226" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <!-- Cổ móng BT chèn M200 -->
        <rect x="128" y="136" width="190" height="62" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <rect x="128" y="136" width="190" height="62" fill="url(#concHatch)"/>
      ` : `
        <polygon points="210,28 236,28 242,226 204,226" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <!-- Cổ móng BT chèn M200 -->
        <rect x="176" y="136" width="94" height="62" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.4"/>
        <rect x="176" y="136" width="94" height="62" fill="url(#concHatch)"/>
      `}

      <!-- Main Concrete Footing Block BT M150 đá 2x4 -->
      <rect x="96" y="198" width="254" height="50" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.8"/>
      <rect x="96" y="198" width="254" height="50" fill="url(#concHatch)"/>
      <!-- Bottom Rebar Mesh Lines inside Footing -->
      <line x1="106" y1="238" x2="340" y2="238" stroke="${p.hvRed}" stroke-width="2.2"/>
      ${Array.from({ length: 10 }, (_, k) => `<circle cx="${112 + k * 25}" cy="234" r="2.2" fill="${p.hvRed}"/>`).join('')}

      <!-- Lean Concrete Bedding BT Lót M100 (dày 100mm) -->
      <rect x="86" y="248" width="274" height="14" fill="url(#leanHatch)" stroke="${p.ink}" stroke-width="1.2"/>

      <!-- Callout Leaders -->
      <text x="372" y="156" fill="${p.ink}" font-size="9" font-weight="700">BT chèn M200</text>
      <text x="372" y="168" fill="${p.inkMuted}" font-size="8.5">(đá 1×2)</text>
      <text x="372" y="218" fill="${p.ink}" font-size="9" font-weight="700">BT móng M150</text>
      <text x="372" y="230" fill="${p.inkMuted}" font-size="8.5">(đá 2×4)</text>
      <text x="372" y="258" fill="${p.ink}" font-size="9" font-weight="700">BT lót M100 (100)</text>

      <!-- Dimensions -->
      ${svgDimV(30, 62, 248, `H = ${buriedMm}`, p)}
      ${svgDimH(96, 350, 282, `L = ${fnd.length_mm} mm`, p, 12)}
    </g>

    <!-- =============================================================== -->
    <!-- 2. MẶT BẰNG MÓNG & LƯỚI CỐT THÉP (BOTTOM LEFT: x=55..490)       -->
    <!-- =============================================================== -->
    <g transform="translate(55, 398)">
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.5" font-weight="800">2. MẶT BẰNG MÓNG CỘT & BỐ TRÍ CỐT THÉP (${fnd.length_mm}×${fnd.width_mm}mm)</text>

      <!-- Lean concrete outer footprint -->
      <rect x="64" y="34" width="320" height="220" fill="none" stroke="${p.inkMuted}" stroke-dasharray="5,3" stroke-width="1"/>
      <!-- Main concrete footing plan -->
      <rect x="76" y="46" width="296" height="196" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.8"/>

      <!-- Rebar Grid Ø10/Ø12 a150 -->
      ${Array.from({ length: 11 }, (_, k) => `<line x1="${92 + k * 26.4}" y1="56" x2="${92 + k * 26.4}" y2="232" stroke="${p.hvRed}" stroke-width="0.9" opacity="0.75"/>`).join('')}
      ${Array.from({ length: 7 }, (_, k) => `<line x1="86" y1="${62 + k * 27}" x2="362" y2="${62 + k * 27}" stroke="${p.hvRed}" stroke-width="0.9" opacity="0.75"/>`).join('')}

      <!-- Section Cut Line A - A -->
      <line x1="42" y1="144" x2="406" y2="144" stroke="${p.lvBlue}" stroke-width="1.4" stroke-dasharray="12,4,2,4"/>
      <text x="48" y="138" fill="${p.lvBlue}" font-size="11" font-weight="800">A</text>
      <text x="394" y="138" fill="${p.lvBlue}" font-size="11" font-weight="800">A</text>

      <!-- Pole Footprints in Plan -->
      ${isKiosk ? `
        <rect x="136" y="88" width="176" height="112" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.5"/>
        <text x="224" y="148" fill="${p.ink}" font-size="10.5" font-weight="800" text-anchor="middle">BỆ TRẠM KIOSK + HỐ DẦU</text>
      ` : isDouble ? `
        <rect x="128" y="96" width="192" height="96" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.3" opacity="0.88"/>
        <circle cx="174" cy="144" r="24" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.8"/>
        <circle cx="274" cy="144" r="24" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.8"/>
        <text x="224" y="108" fill="${p.ink}" font-size="9" font-weight="700" text-anchor="middle">Tim 2 cột (${Math.round(g.pole_spacing_m * 1000)}mm)</text>
      ` : `
        <rect x="176" y="96" width="96" height="96" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.3" opacity="0.88"/>
        <circle cx="224" cy="144" r="26" fill="${p.poleFill}" stroke="${p.ink}" stroke-width="1.8"/>
        <text x="224" y="148" fill="${p.ink}" font-size="9" font-weight="800" text-anchor="middle">CỘT</text>
      `}

      ${svgDimH(76, 372, 268, `L = ${fnd.length_mm} mm`, p, 13)}
      ${svgDimV(38, 46, 242, `B = ${fnd.width_mm} mm`, p)}

      <!-- Construction Notes bottom left -->
      <g transform="translate(0, 304)" font-size="9.5" fill="${p.inkMid}">
        <text x="0" y="0" fill="${p.ink}" font-weight="800">GHI CHÚ THI CÔNG MÓNG (TCVN 4453 / QĐ 1299/QĐ-EVN):</text>
        <text x="0" y="16">• Khi lấp đất hố móng phải đầm chặt từng lớp dày ≤ 20cm đạt độ chặt K ≥ 0,85.</text>
        <text x="0" y="32">• Lớp bê tông bảo vệ cốt thép đáy móng ≥ 50mm; bảo dưỡng ẩm bê tông tối thiểu 07 ngày.</text>
        <text x="0" y="48">• Cốt thép Ø≥10 dùng CB300-V, Ø&lt;10 dùng CB240-T; cột BTLT dựng thẳng đứng sai số ≤ 1/200 H.</text>
      </g>
    </g>

    <!-- =============================================================== -->
    <!-- 3. MÓNG THANH CHỐNG MBA (CENTER-TOP: x=520..760)                -->
    <!-- =============================================================== -->
    <g transform="translate(526, 76)">
      <text x="0" y="12" fill="${p.dimCyan}" font-size="11.5" font-weight="800">3. MÓNG THANH CHỐNG MBA</text>
      <text x="0" y="27" fill="${p.inkMuted}" font-size="9">KT ${tcDim} | BT M150 (${tcConc}m³) | M18×300</text>

      <!-- Elevation of MBA Prop Footing -->
      <line x1="16" y1="92" x2="216" y2="92" stroke="${p.frame}" stroke-width="1.8"/>
      <rect x="96" y="44" width="40" height="48" fill="${p.steelFill}" stroke="${p.ink}" stroke-width="1.4"/>
      <rect x="64" y="92" width="104" height="92" fill="${p.concFill}" stroke="${p.ink}" stroke-width="1.6"/>
      <rect x="64" y="92" width="104" height="92" fill="url(#concHatch)"/>
      <rect x="54" y="184" width="124" height="12" fill="url(#leanHatch)" stroke="${p.ink}" stroke-width="1.1"/>
      <!-- Anchor bolts M18x300 -->
      <line x1="92" y1="80" x2="92" y2="128" stroke="${p.hvRed}" stroke-width="2"/>
      <line x1="140" y1="80" x2="140" y2="128" stroke="${p.hvRed}" stroke-width="2"/>
      ${svgDimV(34, 92, 184, '900', p)}
      ${svgDimH(64, 168, 212, is16m ? '600' : '1100', p, 12)}

      <!-- Plan View of Anchor Bolts -->
      <text x="116" y="252" fill="${p.ink}" font-size="9.5" font-weight="700" text-anchor="middle">BỐ TRÍ BU LÔNG NEO M18×300:</text>
      <rect x="64" y="264" width="104" height="96" fill="${p.tblAltBg}" stroke="${p.ink}" stroke-width="1.5"/>
      <line x1="116" y1="256" x2="116" y2="368" stroke="${p.hvRed}" stroke-width="0.7" stroke-dasharray="6,3"/>
      <line x1="56" y1="312" x2="176" y2="312" stroke="${p.hvRed}" stroke-width="0.7" stroke-dasharray="6,3"/>
      ${is16m ? `
        <circle cx="116" cy="290" r="4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
        <circle cx="116" cy="334" r="4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
      ` : `
        <circle cx="92" cy="290" r="4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
        <circle cx="140" cy="290" r="4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
        <circle cx="92" cy="334" r="4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
        <circle cx="140" cy="334" r="4" fill="${p.bg}" stroke="${p.hvRed}" stroke-width="1.6"/>
      `}
      ${svgDimH(64, 168, 376, is16m ? '300+300' : '1100', p, 12)}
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
          ['4', `Bê tông móng thanh chống MBA (M150 đá 2×4)`, 'm³', isKiosk ? '0' : tcConc],
          ['5', `Tổng bê tông móng toàn trạm (theo số lượng cột)`, 'm³', String(st.total_concrete_m3)],
          ['6', `Đào đất hố móng (cấp đất II–III) & đắp đầm chặt`, 'm³', String(fnd.excavation_m3)],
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

    ${cadTitleBlock(inp, `MẶT BẰNG & MẶT CẮT MÓNG CỘT (${fnd.code}) & MÓNG TC-MBA`, 'BV-08', '1:25', p, W, H)}
  </svg>`;
}

// =========================================================================
// SHEET BV-09: BẢNG TỔNG HỢP KHỐI LƯỢNG VẬT TƯ - THIẾT BỊ TOÀN TRẠM (A3 BOM)
// =========================================================================
export function renderBomSheetSVG(result, paperTheme = 'paper') {
  const p = getCadPalette(paperTheme);
  const inp = result.inputs;
  const elec = result.electrical;
  const st = result.structural;
  const bom = result.bom;
  const bg = result.budget?.active;
  const W = 1320, H = 840;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;

  const elecRows = (bom.electrical || []).slice(0, 18);
  const civilRows = (bom.civil || []).slice(0, 14);
  const fmtVnd = (v) => Math.round(Number(v) || 0).toLocaleString('vi-VN');

  const drawBomTable = (x0, y0, width, title, rows) => {
    const rowH = 27;
    const c1 = 28, c3 = 98, c4 = 38, c5 = 46, c6 = 56;
    const c2 = width - (c1 + c3 + c4 + c5 + c6); // Exact sum == width (ZERO overflow!)
    const xC1 = c1, xC2 = c1 + c2, xC3 = xC2 + c3, xC4 = xC3 + c4, xC5 = xC4 + c5;
    return `
      <g transform="translate(${x0}, ${y0})" font-size="8.8" fill="${p.ink}">
        <rect x="0" y="0" width="${width}" height="26" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.2"/>
        <text x="${width / 2}" y="17" font-size="10.8" font-weight="800" text-anchor="middle">${esc(title)}</text>
        <rect x="0" y="26" width="${width}" height="26" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1"/>
        <text x="${c1 / 2}" y="43" font-weight="800" text-anchor="middle">TT</text>
        <text x="${xC1 + c2 / 2}" y="43" font-weight="800" text-anchor="middle">Vật tư - Thiết bị / Quy cách</text>
        <text x="${xC2 + c3 / 2}" y="43" font-weight="800" text-anchor="middle">Mã hiệu</text>
        <text x="${xC3 + c4 / 2}" y="43" font-weight="800" text-anchor="middle">ĐVT</text>
        <text x="${xC4 + c5 / 2}" y="43" font-weight="800" text-anchor="middle">KL</text>
        <text x="${xC5 + c6 / 2}" y="43" font-weight="800" text-anchor="middle">Nguồn</text>
        ${rows.map((it, idx) => {
          const ry = 52 + idx * rowH;
          const nm = String(it.name || '').slice(0, 44);
          const cd = String(it.code || '').slice(0, 14);
          return `
            <rect x="0" y="${ry}" width="${width}" height="${rowH}" fill="${idx % 2 ? p.tblAltBg : p.bg}" stroke="${p.inkMuted}" stroke-width="0.6"/>
            <line x1="${xC1}" y1="${ry}" x2="${xC1}" y2="${ry + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
            <line x1="${xC2}" y1="${ry}" x2="${xC2}" y2="${ry + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
            <line x1="${xC3}" y1="${ry}" x2="${xC3}" y2="${ry + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
            <line x1="${xC4}" y1="${ry}" x2="${xC4}" y2="${ry + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
            <line x1="${xC5}" y1="${ry}" x2="${xC5}" y2="${ry + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>
            <text x="${c1 / 2}" y="${ry + 17}" text-anchor="middle">${idx + 1}</text>
            <text x="${xC1 + 5}" y="${ry + 17}" font-weight="600">${esc(nm)}</text>
            <text x="${xC2 + c3 / 2}" y="${ry + 17}" fill="${p.lvBlue}" font-weight="700" font-size="8.2" text-anchor="middle">${esc(cd)}</text>
            <text x="${xC3 + c4 / 2}" y="${ry + 17}" text-anchor="middle">${esc(it.unit)}</text>
            <text x="${xC5 - 5}" y="${ry + 17}" font-weight="700" text-anchor="end">${it.qty}</text>
            <text x="${xC5 + c6 / 2}" y="${ry + 17}" fill="${it.is_stock ? p.gndGreen : p.inkMid}" font-weight="700" font-size="8.2" text-anchor="middle">${it.is_stock ? 'Tồn kho' : 'Mua mới'}</text>
          `;
        }).join('')}
      </g>
    `;
  };

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cad-svg" xmlns="http://www.w3.org/2000/svg">
    ${cadDefs(p)}
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${p.frame}" stroke-width="2"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.frame}" stroke-width="0.8"/>

    <text x="${W / 2}" y="48" fill="${p.ink}" font-size="14.5" font-weight="800" text-anchor="middle">
      BẢNG TỔNG HỢP KHỐI LƯỢNG VẬT TƯ - THIẾT BỊ TOÀN TRẠM BIẾN ÁP ${elec.mba_kva}kVA (${esc(vLabel)}) — BV-09
    </text>

    <!-- Left Table: Phần Điện -->
    ${drawBomTable(34, 68, 616, 'I. PHẦN THIẾT BỊ & VẬT LIỆU ĐIỆN TRUNG - HẠ ÁP', elecRows)}

    <!-- Right Table: Phần Xây Dựng -->
    ${drawBomTable(670, 68, 616, 'II. PHẦN XÂY DỰNG (CỘT BTLT, XÀ MẠ KẼM, MÓNG, TIẾP ĐỊA)', civilRows)}

    <!-- Engineering Summary Strip Bottom Left (y=670..800, cleanly left of title block!) -->
    <g transform="translate(34, 678)" font-size="10.2" fill="${p.ink}">
      <rect x="0" y="0" width="716" height="122" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.2"/>
      <text x="14" y="22" fill="${p.dimCyan}" font-weight="800">TỔNG HỢP CHỈ TIÊU KHỐI LƯỢNG & DỰ TOÁN CÔNG TRÌNH:</text>
      <text x="14" y="44">• Tổng khối lượng thép hình mạ kẽm nhúng nóng (xà, giá đỡ, tiếp địa): <tspan fill="${p.lvBlue}" font-weight="800">${st.total_steel_galv_kg} kg</tspan></text>
      <text x="14" y="64">• Tổng khối lượng bê tông móng cột & móng thanh chống: <tspan fill="${p.lvBlue}" font-weight="800">${st.total_concrete_m3} m³</tspan></text>
      <text x="14" y="84">• Hệ thống tiếp địa (${esc(st.grounding.type)}): <tspan fill="${st.grounding.passed ? p.gndGreen : p.hvRed}" font-weight="800">R_tđ = ${st.grounding.r_total_ohm} Ω (${st.grounding.passed ? 'ĐẠT' : 'KHÔNG ĐẠT'})</tspan></text>
      <text x="14" y="104">• Tổng mức đầu tư áp dụng (Sau VAT): <tspan fill="${p.hvRed}" font-weight="800">${bg ? fmtVnd(bg.total_after_tax) + ' VNĐ' : '-'}</tspan> (Tiết kiệm tồn kho: ${fmtVnd(result.budget?.stock_savings || 0)} VNĐ)</text>
    </g>

    ${cadTitleBlock(inp, `BẢNG TỔNG HỢP KHỐI LƯỢNG VTTB TBA ${elec.mba_kva}kVA`, 'BV-09', 'KTL', p, W, H)}
  </svg>`;
}
