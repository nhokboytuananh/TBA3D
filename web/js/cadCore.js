/**
 * SubstationCAD 3D — Shared EVNCPC / QNPC A3 Construction Drafting Core
 * Standardized per TCVN 8-20 / ISO 128, TCVN 5408:2007, SS400 JIS G3101, TCVN 1916:1995.
 *   - Supports 3 palettes: 'paper' (color A3 screen), 'bw' (true B&W print A3!), 'dark' (Blueprint).
 *   - Enforces ISO line weights, A3 text >= 2.5mm (~8.2px on 1320x840 -> 420x297mm),
 *     zero-truncation wrapped tables, official 4-signer title block with location & sign box,
 *     hatch patterns (soil/concrete/lean/steel/wood), weld symbols (E42, h=6mm),
 *     and exact pole diameter interpolation.
 */

export const SHEET_W = 1320;
export const SHEET_H = 840;

// ISO 128 / TCVN 8-20 line-weight hierarchy (px at A3 1320x840 ≈ 0.318 mm/px)
export const LW = {
  border: 2.4,    // 0.76mm outer frame
  outline: 2.15,  // 0.68mm nét bao đậm thiết bị/vỏ tủ
  visible: 1.4,   // 0.45mm nét thấy vừa (cửa, thiết bị, thanh cái)
  detail: 1.0,    // 0.32mm nét chi tiết phụ kiện/khe gió/bản lề
  hidden: 0.9,    // 0.28mm nét khuất (dash 6,3)
  center: 0.7,    // 0.22mm đường tâm (dash 14,3,2,3)
  dim: 0.75,      // 0.24mm đường kích thước & chú thích mảnh sắc nét
  hatch: 0.6,     // 0.19mm hatch vật liệu
};

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmtVn(n, dec = 2) {
  const num = Number(n) || 0;
  return num.toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

export function fmtQty(n) {
  const num = Number(n) || 0;
  if (Math.abs(num - Math.round(num)) < 1e-6) return String(Math.round(num));
  return num.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
}

/**
 * Wrap text into lines without EVER truncating the end (zero data loss!).
 */
export function wrapTextLines(str, maxChars = 42, maxLines = 12) {
  const raw = String(str ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) return [''];
  if (raw.length <= maxChars) return [raw];
  const words = raw.split(' ');
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.length > maxChars && !cur) {
      // Force-split an ultra-long token (e.g. model code) without losing characters
      for (let k = 0; k < w.length; k += maxChars) {
        if (lines.length < maxLines - 1) lines.push(w.slice(k, k + maxChars));
        else { cur = w.slice(k); break; }
      }
      continue;
    }
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars || !cur) {
      cur = next;
    } else if (lines.length < maxLines - 1) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Palettes: 'paper' (color screen on white), 'bw' (strict B&W print A3!), 'dark' (blueprint).
 */
export function getCadPalette(paperTheme = 'paper') {
  if (paperTheme === 'bw' || paperTheme === 'paper') {
    return {
      mode: 'bw',
      bg: '#ffffff',
      frame: '#000000',
      grid: '#e5e5e5',
      ink: '#000000',
      inkMid: '#111111',
      inkMuted: '#262626',
      steelFill: '#ffffff',
      poleFill: '#ffffff',
      mbaFill: '#ffffff',
      concFill: '#ffffff',
      cabFill: '#ffffff',
      ductFill: '#f3f3f3',
      hvRed: '#000000',
      lvBlue: '#000000',
      gndGreen: '#000000',
      dimCyan: '#000000',
      warnAmber: '#000000',
      tblHeadBg: '#ffffff',
      tblAltBg: '#ffffff',
      soilBg: '#ffffff',
      phaseA: '#000000',
      phaseB: '#000000',
      phaseC: '#000000',
      phaseN: '#000000',
      peGreen: '#000000',
      peYellow: '#555555',
    };
  }
  return {
    mode: 'dark',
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
    soilBg: '#111a2d',
    phaseA: '#facc15',
    phaseB: '#22c55e',
    phaseC: '#ef4444',
    phaseN: '#94a3b8',
    peGreen: '#22c55e',
    peYellow: '#facc15',
  };
}

/**
 * Shared SVG hatch & marker definitions (soil, concrete đá 2x4, lean concrete, steel section, wood).
 */
export function cadDefs(p) {
  return `
  <defs>
    <!-- TCVN Đất tự nhiên: nhóm 3 vạch nghiêng đan xen -->
    <pattern id="soilHatch" width="24" height="16" patternUnits="userSpaceOnUse">
      <line x1="2" y1="2" x2="8" y2="8" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <line x1="5" y1="2" x2="11" y2="8" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <line x1="8" y1="2" x2="14" y2="8" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <line x1="13" y1="9" x2="19" y2="15" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <line x1="16" y1="9" x2="22" y2="15" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <line x1="19" y1="9" x2="24" y2="14" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
    </pattern>
    <!-- Bê tông đá 2×4 -->
    <pattern id="concHatch" width="18" height="18" patternUnits="userSpaceOnUse">
      <polygon points="3,6 6,1 9,6" fill="none" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <polygon points="11,16 14,11 17,16" fill="none" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <circle cx="14" cy="4" r="0.8" fill="${p.inkMuted}"/>
      <circle cx="5" cy="13" r="0.8" fill="${p.inkMuted}"/>
      <circle cx="10" cy="8" r="0.6" fill="${p.inkMuted}"/>
    </pattern>
    <!-- Bê tông lót / cát đầm -->
    <pattern id="leanHatch" width="10" height="10" patternUnits="userSpaceOnUse">
      <line x1="0" y1="10" x2="10" y2="0" stroke="${p.inkMuted}" stroke-width="${LW.hatch}"/>
      <line x1="0" y1="0" x2="10" y2="10" stroke="${p.inkMuted}" stroke-width="${LW.hatch}" opacity="0.65"/>
      <circle cx="5" cy="5" r="0.6" fill="${p.inkMuted}"/>
    </pattern>
    <!-- Thép mặt cắt (chéo 45° đều) -->
    <pattern id="steelCutHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" stroke="${p.ink}" stroke-width="0.7"/>
    </pattern>
    <!-- Tấm gỗ / phíp lắp công tơ & TI -->
    <pattern id="woodHatch" width="14" height="8" patternUnits="userSpaceOnUse">
      <path d="M0,4 Q7,1 14,4" fill="none" stroke="${p.inkMuted}" stroke-width="0.55" opacity="0.7"/>
      <line x1="0" y1="7" x2="14" y2="7" stroke="${p.inkMuted}" stroke-width="0.4" opacity="0.5"/>
    </pattern>
    <pattern id="peStripe" width="10" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="5" height="6" fill="${p.peYellow}"/>
      <rect x="5" width="5" height="6" fill="${p.peGreen}"/>
    </pattern>
    <pattern id="warnHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="${p.mode === 'bw' ? '#e5e5e5' : '#ef4444'}" fill-opacity="0.2"/>
      <line x1="0" y1="0" x2="0" y2="8" stroke="${p.hvRed}" stroke-width="1.4" opacity="0.85"/>
    </pattern>
    <marker id="dimTick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <line x1="1.5" y1="8.5" x2="8.5" y2="1.5" stroke="${p.dimCyan}" stroke-width="1.5"/>
    </marker>
    <marker id="arrowEnd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M0,1.2 L9,5 L0,8.8 z" fill="${p.dimCyan}"/>
    </marker>
    <marker id="arrowInk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,1.2 L9,5 L0,8.8 z" fill="${p.ink}"/>
    </marker>
  </defs>`;
}

/**
 * Compute exact BTLT tapered pole diameter (mm) at height `hAboveGroundM` above ±0.00.
 */
export function poleDiaAt(st, hAboveGroundM) {
  const ps = st?.pole_spec || {};
  const lenM = Number(ps.length_m || 12);
  const buriedM = Number(ps.buried_m || 2);
  const topD = Number(ps.top_dia_mm || 190);
  const botD = Number(ps.bot_dia_mm || 350);
  const aboveM = Math.max(0.5, lenM - buriedM);
  const fracFromTop = Math.max(0, Math.min(1.25, (aboveM - Number(hAboveGroundM || 0)) / lenM));
  return Math.round(topD + (botD - topD) * fracFromTop);
}

/**
 * Find exact steel crossarm mass (kg) from structural.crossarm_items by code prefix.
 * Guarantees 100% synchronization with BOM & Cost Estimate!
 */
export function getCrossarmMassKg(st, codePrefixes, fallbackKg = 0) {
  const items = st?.crossarm_items || [];
  const prefs = Array.isArray(codePrefixes) ? codePrefixes : [codePrefixes];
  const hit = items.find((it) => prefs.some((pf) => String(it.code || '').toUpperCase().startsWith(pf.toUpperCase())));
  return hit ? Number(hit.mass_kg || 0) : fallbackKg;
}

export function getCrossarmItem(st, codePrefixes) {
  const items = st?.crossarm_items || [];
  const prefs = Array.isArray(codePrefixes) ? codePrefixes : [codePrefixes];
  return items.find((it) => prefs.some((pf) => String(it.code || '').toUpperCase().startsWith(pf.toUpperCase()))) || null;
}

/**
 * Standard EVNCPC construction sheet border + header bar.
 */
export function svgSheetFrame(p, title, sheetBadge = '', w = SHEET_W, h = SHEET_H) {
  const isSample = !title && !sheetBadge;
  return `
    ${cadDefs(p)}
    <rect x="0" y="0" width="${w}" height="${h}" fill="${p.bg}"/>
    ${isSample
      ? `<rect x="16" y="16" width="${w - 32}" height="${h - 32}" fill="none" stroke="${p.frame}" stroke-width="1.25"/>`
      : `<rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="none" stroke="${p.frame}" stroke-width="${LW.border}"/>
         <rect x="16" y="16" width="${w - 32}" height="${h - 32}" fill="none" stroke="${p.frame}" stroke-width="0.9"/>
         <text x="${w / 2}" y="44" fill="${p.ink}" font-size="14.5" font-weight="800" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif">${esc(title)}${sheetBadge ? ` — ${esc(sheetBadge)}` : ''}</text>
         <line x1="36" y1="53" x2="${w - 36}" y2="53" stroke="${p.frame}" stroke-width="0.7" opacity="0.45"/>`}
  `;
}

/**
 * Official EVNCPC 4-Signer Title Block (modeled on BAN-VE.pdf TBA-101..139D):
 *  - Shows Organization (2 lines), Project Name + Location, Drawing Title, Sheet No, Scale, Date
 *  - 4 signer rows: P. Giám đốc / CN đề án / Chủ trì TK / Thiết kế with dedicated Sign + Name cells
 *  - Never leaves empty dot-filled lines everywhere; displays clean editable placeholders if blank.
 */
export function cadTitleBlock(inp, drawingTitle, sheetNo, scaleStr, p, w = SHEET_W, h = SHEET_H) {
  const bw = 560, bh = 138;
  const bx = w - 16 - bw, by = h - 16 - bh;
  const org1 = (inp?.investor || 'TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG').toUpperCase();
  const org2 = (inp?.consultant || 'CÔNG TY ĐIỆN LỰC / ĐƠN VỊ TƯ VẤN').toUpperCase();
  const projRaw = `CT: ${inp?.project_name || 'Xây dựng mới Trạm biến áp phân phối'}`;
  const locRaw = inp?.location ? `Đ/Đ: ${inp.location}` : '';
  const projLines = wrapTextLines(projRaw, 42, 2);
  const titLines = wrapTextLines(drawingTitle.toUpperCase(), 31, 2);
  const now = new Date();
  const mmYyyy = `${String(now.getMonth() + 1).padStart(2, '0')}/${inp?.design_year || now.getFullYear()}`;
  const codeBadge = inp?.project_code ? ` (${inp.project_code})` : '';

  const signers = [
    ['P. GIÁM ĐỐC', (inp?.sign_director || '').trim()],
    ['CN ĐỀ ÁN', (inp?.sign_project_lead || '').trim()],
    ['CHỦ TRÌ TK', (inp?.sign_design_lead || '').trim()],
    ['THIẾT KẾ', (inp?.sign_designer || '').trim()],
  ];

  return `
  <g transform="translate(${bx}, ${by})" font-family="'Segoe UI', Arial, sans-serif">
    <rect x="0" y="0" width="${bw}" height="${bh}" fill="${p.bg}" stroke="${p.frame}" stroke-width="${LW.outline}"/>
    <line x1="292" y1="0" x2="292" y2="${bh}" stroke="${p.frame}" stroke-width="1.4"/>
    <line x1="0" y1="44" x2="${bw}" y2="44" stroke="${p.frame}" stroke-width="1.2"/>
    <line x1="0" y1="60" x2="292" y2="60" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="84" y1="44" x2="84" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="176" y1="44" x2="176" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="0" y1="79.5" x2="292" y2="79.5" stroke="${p.frame}" stroke-width="0.75"/>
    <line x1="0" y1="99" x2="292" y2="99" stroke="${p.frame}" stroke-width="0.75"/>
    <line x1="0" y1="118.5" x2="292" y2="118.5" stroke="${p.frame}" stroke-width="0.75"/>
    <line x1="292" y1="108" x2="${bw}" y2="108" stroke="${p.frame}" stroke-width="1.0"/>
    <line x1="382" y1="108" x2="382" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>
    <line x1="462" y1="108" x2="462" y2="${bh}" stroke="${p.frame}" stroke-width="0.9"/>

    <!-- Top Left: Organization -->
    <text x="146" y="18" fill="${p.ink}" font-size="${org1.length > 36 ? 8.4 : 9.4}" font-weight="800" text-anchor="middle">${esc(org1.slice(0, 46))}</text>
    <text x="146" y="34" fill="${p.ink}" font-size="${org2.length > 36 ? 8.2 : 9.0}" font-weight="700" text-anchor="middle">${esc(org2.slice(0, 46))}</text>

    <!-- Signer table header -->
    <rect x="0.8" y="44.8" width="290.4" height="14.5" fill="${p.tblHeadBg}"/>
    <text x="42" y="55" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">CHỨC DANH</text>
    <text x="130" y="55" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">HỌ VÀ TÊN</text>
    <text x="234" y="55" fill="${p.ink}" font-size="8.0" font-weight="800" text-anchor="middle">CHỮ KÝ</text>
    ${signers.map(([role, name], idx) => {
      const ty = 73.5 + idx * 19.5;
      return `
        <text x="6" y="${ty}" fill="${p.ink}" font-size="8.3" font-weight="700">${esc(role)}</text>
        <text x="130" y="${ty}" fill="${name ? p.ink : p.inkMuted}" font-size="8.3" font-weight="${name ? '700' : '400'}" text-anchor="middle">${esc(name || '')}</text>
        <text x="234" y="${ty}" fill="${p.inkMuted}" font-size="7.8" font-style="italic" text-anchor="middle"> </text>
      `;
    }).join('')}

    <!-- Top Right: Project Name + Location -->
    ${projLines.map((ln, idx) => `<text x="426" y="${projLines.length === 1 ? 18 : (13.5 + idx * 10.5)}" fill="${p.ink}" font-size="8.1" font-weight="700" text-anchor="middle">${esc(ln)}</text>`).join('')}
    ${locRaw ? `<text x="426" y="38.5" fill="${p.inkMid}" font-size="7.9" font-weight="600" text-anchor="middle">${esc(locRaw.slice(0, 50))}</text>` : ''}

    <!-- Middle Right: Drawing Title -->
    <text x="426" y="57" fill="${p.inkMuted}" font-size="7.6" font-weight="700" text-anchor="middle">${String(sheetNo).startsWith('PL-') ? 'TỜ BỔ SUNG CHƯƠNG TRÌNH (NGOÀI BỘ MẪU 51 TỜ 2026)' : `BẢN VẼ THI CÔNG${esc(codeBadge)}`}</text>
    ${titLines.map((ln, idx) => {
      const y = titLines.length === 1 ? 84 : (76 + idx * 16.5);
      return `<text x="426" y="${y}" fill="${p.ink}" font-size="${ln.length > 29 ? 9.8 : 11.2}" font-weight="800" text-anchor="middle">${esc(ln)}</text>`;
    }).join('')}

    <!-- Bottom Right: Sheet No | Date | Scale -->
    <text x="337" y="120" fill="${p.inkMuted}" font-size="7.4" font-weight="700" text-anchor="middle">KÝ HIỆU / TỜ</text>
    <text x="337" y="132.5" fill="${p.hvRed}" font-size="9.6" font-weight="800" text-anchor="middle">${esc(sheetNo)}</text>
    <text x="422" y="120" fill="${p.inkMuted}" font-size="7.4" font-weight="700" text-anchor="middle">NGÀY THÁNG</text>
    <text x="422" y="132.5" fill="${p.ink}" font-size="9.1" font-weight="800" text-anchor="middle">${esc(mmYyyy)}</text>
    <text x="511" y="120" fill="${p.inkMuted}" font-size="7.4" font-weight="700" text-anchor="middle">TỶ LỆ</text>
    <text x="511" y="132.5" fill="${p.ink}" font-size="9.3" font-weight="800" text-anchor="middle">${esc(scaleStr)}</text>
  </g>`;
}

/**
 * Standard EVNCPC construction technical notes (auto-wrapped, min >= 2.5mm A3 readable text).
 */
export const STD_NOTES_STEEL = [
  '1. Toàn bộ chi tiết thép của xà và phụ kiện liên kết đều được mạ kẽm nhúng nóng, chiều dày lớp mạ ≥ 80 µm theo TCVN 5408:2007.',
  '2. Vật liệu thép kết cấu xà & tấm bản mã là thép SS400 theo JIS G3101 (hoặc tương đương); dung sai kích thước lỗ ±1 mm, khoảng cách mép ≥ 1,5×Ø lỗ.',
  '3. Sử dụng que hàn E42 (hoặc tương đương); chiều cao mối hàn góc h = 6 mm, làm sạch xỉ hàn và sơn dặm kẽm nguội các vị trí bị trầy xước khi lắp dựng.',
  '4. Bu lông, đai ốc, vòng đệm có cấp bền tối thiểu 5.6 theo TCVN 1916:1995 (mạ kẽm nhúng nóng). Khi thay đổi đường kính cột cần điều chỉnh lại kích thước cổ dê/lỗ bu lông.',
  '5. Đảm bảo khoảng cách an toàn điện theo QCVN 26:2025/BCT & QĐ 2816/QĐ-EVNCPC; lắp đầy đủ biển tên trạm, biển cấm trèo và biển số cột.',
];

export const STD_NOTES_GROUND = [
  '1. Tất cả vỏ kim loại thiết bị, trung tính MBA, các xà, giá đỡ thép đều nối vào hệ thống tiếp địa chung bằng dây nối đất theo thiết kế.',
  '2. Cọc tiếp địa L63×63×6 (L=2,5m hoặc 2,0m) và thanh liên kết thép tròn Φ12 đều mạ kẽm nhúng nóng ≥ 80 µm (TCVN 5408:2007).',
  '3. Mối hàn ngầm dùng que hàn E42, chiều cao h = 6 mm, chiều dài mối hàn ≥ 100 mm; bắt buộc sơn chống rỉ (bitum/nhựa đường) kín các mối hàn.',
  '4. Bu lông nối cờ/khuy tiếp địa cấp bền ≥ 5.6 (TCVN 1916:1995); thép SS400 JIS G3101. Khi lấp rãnh phải đầm chặt từng lớp dày 200 mm.',
  '5. Điện trở nối đất đo thực tế sau thi công phải đạt R_tđ ≤ 4,0 Ω (hệ tiếp địa chung MBA + chống sét van), đảm bảo an toàn theo QĐ 1299 / QCVN.',
];

export const STD_NOTES_FOUNDATION = [
  '1. Móng được đúc tại chỗ bằng bê tông mác M150 đá (20×40). Chèn khe hở giữa cột và móng bê tông mác M200 đá (10×20). Lót móng bằng bê tông mác M100 đá (40×60) dày 100 mm.',
  '2. Cốt thép có đường kính φ<10 dùng thép CB240-T (CB2) và cốt thép có đường kính φ≥10 dùng thép CB300-V (CB3) theo TCVN 1651:2018.',
  '3. Đất lấp hố móng được đầm chặt đạt hệ số K = 0,85; chiều sâu chôn móng Hm xem bản vẽ sơ đồ cột trên tuyến, chỉ số D là đường kính chân cột.',
  '4. Bulông neo móng thanh chống MBA (TBA-129) cấp bền ≥ 5.6 (TCVN 1916:1995), mạ kẽm nhúng nóng ≥ 80 µm (TCVN 5408:2007); thép bản SS400 JIS G3101.',
  '5. Sai số vị trí tim cột ≤ ±10 mm; đảm bảo khoảng cách an toàn điện và lắp biển báo sau khi dựng cột & đổ bê tông chèn.',
];

export const STD_NOTES_CABINET = [
  '1. Vỏ tủ làm bằng tôn dày 2,0 mm (SS400 / JIS G3101), hàn kín bằng que E42 (h = 2–3 mm), toàn bộ vỏ tủ được xử lý bề mặt & sơn tĩnh điện ngoài trời màu ghi xám.',
  '2. Cấp bảo vệ IP55 (roăng cao su EPDM kín cửa & lỗ luồn cáp); nóc tủ vát dốc chống đọng nước, có khe thông gió chắn côn trùng.',
  '3. Trang bị đủ bản lề thép không gỉ, chốt cửa trong, ổ khóa tay nắm ngoài và 02 lỗ xỏ chì niêm phong riêng cho ngăn đo đếm.',
  '4. Tấm gỗ ép / phíp cách điện dày 15 mm bắt công tơ & TI; bulông đồng/mạ kẽm cấp bền ≥ 5.6 (TCVN 1916:1995); đấu nối tiếp địa vỏ tủ qua dây M35.',
  '5. Đảm bảo khoảng cách pha–pha và pha–đất ≥ 20 mm trong tủ 0,4 kV; dán sơ đồ nguyên lý, nhãn xuất tuyến & biển cảnh báo điện giật mặt trong cửa.',
];

/**
 * Render a clean, auto-wrapped engineering notes box (A3 text >= 8.3px ≈ 2.65mm!).
 */
export function svgNotesBox(x, y, width, title, notes, p, maxChars = 84, fontSize = 8.8) {
  let cy = 27;
  const lineH = fontSize + 3.4;
  const blocks = [];
  notes.forEach((n) => {
    const wrapped = wrapTextLines(n, maxChars, 4);
    wrapped.forEach((ln) => {
      blocks.push(`<text x="10" y="${cy}" fill="${p.ink}" font-size="${fontSize}" font-style="italic">${esc(ln)}</text>`);
      cy += lineH;
    });
    cy += 1.6;
  });
  const h = cy + 6;
  return {
    height: h,
    svg: `
    <g transform="translate(${x}, ${y})" font-family="'Segoe UI', Arial, sans-serif">
      <rect x="0" y="0" width="${width}" height="${h}" fill="${p.tblAltBg}" stroke="${p.frame}" stroke-width="1.05"/>
      <text x="10" y="14.5" fill="${p.ink}" font-size="${fontSize + 0.8}" font-weight="800" text-decoration="underline">${esc(title)}</text>
      ${blocks.join('')}
    </g>`,
  };
}

/**
 * Auto-wrapping engineering table — NEVER truncates any cell text!
 * Each col spec: { label, w, align: 'left'|'center'|'right', bold?, color? }
 * Returns { svg, height }.
 */
export function svgWrappedTable(x, y, title, cols, rows, p, opts = {}) {
  const fontSize = opts.fontSize ?? 8.4;
  const headFs = opts.headFs ?? 8.5;
  const padX = opts.padX ?? 6;
  const lineH = fontSize + 3.0;
  const totalW = cols.reduce((s, c) => s + c.w, 0);
  const titleH = title ? 22 : 0;
  const headH = opts.headH ?? 24;

  let curY = titleH + headH;
  const rowSvgs = [];

  rows.forEach((r, rIdx) => {
    const isSummary = Boolean(r._summary);
    const cells = Array.isArray(r) ? r : r.cells;
    const wrappedCols = cells.map((val, cIdx) => {
      const cw = cols[cIdx].w - padX * 2;
      const charW = fontSize * 0.56;
      const maxCh = Math.max(4, Math.floor(cw / charW));
      return wrapTextLines(String(val ?? ''), maxCh, 6);
    });
    const maxLines = Math.max(1, ...wrappedCols.map((l) => l.length));
    const rowH = Math.max(opts.minRowH ?? 18, maxLines * lineH + 6);

    const bg = isSummary ? p.tblHeadBg : (rIdx % 2 ? p.tblAltBg : p.bg);
    let cx = 0;
    const cellSvgs = wrappedCols.map((lines, cIdx) => {
      const col = cols[cIdx];
      const align = col.align || 'left';
      const tx = align === 'center' ? cx + col.w / 2 : (align === 'right' ? cx + col.w - padX : cx + padX);
      const anchor = align === 'center' ? 'middle' : (align === 'right' ? 'end' : 'start');
      const startY = curY + (rowH - lines.length * lineH) / 2 + fontSize + 0.5;
      const colFill = (isSummary ? p.ink : (col.color ? col.color(p, cells[cIdx]) : p.ink));
      const fw = (isSummary || col.bold) ? '700' : '400';
      const lineDiv = cIdx > 0 ? `<line x1="${cx}" y1="${curY}" x2="${cx}" y2="${curY + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>` : '';
      const txtSvg = lines.map((ln, li) => `<text x="${tx}" y="${startY + li * lineH}" fill="${colFill}" font-size="${fontSize}" font-weight="${fw}" text-anchor="${anchor}">${esc(ln)}</text>`).join('');
      cx += col.w;
      return lineDiv + txtSvg;
    }).join('');

    rowSvgs.push(`
      <rect x="0" y="${curY}" width="${totalW}" height="${rowH}" fill="${bg}" stroke="${p.inkMuted}" stroke-width="${isSummary ? 0.9 : 0.55}"/>
      ${cellSvgs}
    `);
    curY += rowH;
  });

  // Header cells
  let hx = 0;
  const headSvgs = cols.map((col, cIdx) => {
    const lineDiv = cIdx > 0 ? `<line x1="${hx}" y1="${titleH}" x2="${hx}" y2="${titleH + headH}" stroke="${p.frame}" stroke-width="0.6"/>` : '';
    const hLines = wrapTextLines(col.label, Math.max(4, Math.floor((col.w - 6) / (headFs * 0.56))), 2);
    const startY = titleH + (headH - hLines.length * (headFs + 2)) / 2 + headFs;
    const t = hLines.map((ln, li) => `<text x="${hx + col.w / 2}" y="${startY + li * (headFs + 2)}" fill="${p.ink}" font-size="${headFs}" font-weight="800" text-anchor="middle">${esc(ln)}</text>`).join('');
    hx += col.w;
    return lineDiv + t;
  }).join('');

  return {
    height: curY,
    svg: `
    <g transform="translate(${x}, ${y})" font-family="'Segoe UI', Arial, sans-serif">
      ${title ? `<rect x="0" y="0" width="${totalW}" height="${titleH}" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.1"/>
        <text x="${totalW / 2}" y="15" fill="${p.ink}" font-size="${headFs + 1.2}" font-weight="800" text-anchor="middle">${esc(title)}</text>` : ''}
      <rect x="0" y="${titleH}" width="${totalW}" height="${headH}" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.0"/>
      ${headSvgs}
      ${rowSvgs.join('')}
      <rect x="0" y="0" width="${totalW}" height="${curY}" fill="none" stroke="${p.frame}" stroke-width="1.0"/>
    </g>`,
  };
}

/**
 * Standard weld fillet symbol (triangle + tail flag + h=6mm E42).
 */
export function svgWeldSymbol(x, y, label, p, dir = 1) {
  const lx = x + dir * 24;
  const ex = lx + dir * 70;
  const tx = lx + dir * 46;
  return `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <polyline points="${x},${y} ${lx},${y - 22} ${ex},${y - 22}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <polygon points="${lx + dir * 6},${y - 22} ${lx + dir * 16},${y - 22} ${lx + dir * 6},${y - 31}" fill="none" stroke="${p.ink}" stroke-width="0.9"/>
      <text x="${tx}" y="${y - 26}" fill="${p.ink}" font-size="7.8" font-weight="700" text-anchor="middle">${esc(label || 'h=6 E42')}</text>
    </g>`;
}

/**
 * Explicit vector 45-degree architectural CAD tick (works identically in Browser SVG, Vector PDF svglib, and DXF!).
 */
function svgCadTick(x, y, color) {
  const t = 3.2;
  return `<line x1="${(x - t).toFixed(1)}" y1="${(y + t).toFixed(1)}" x2="${(x + t).toFixed(1)}" y2="${(y - t).toFixed(1)}" stroke="${color}" stroke-width="1.15"/>`;
}

/**
 * Horizontal & Vertical dimension lines (crisp explicit vector 45-degree TCVN ticks + optional witness lines!).
 */
export function svgDimH(x1, x2, y, label, p, offsetLabel = -5, color = null, fontSize = 8.8, extFromY = null) {
  const c = color || p.dimCyan;
  const ext = extFromY !== null
    ? `<line x1="${x1}" y1="${extFromY}" x2="${x1}" y2="${y + (y < extFromY ? -3.5 : 3.5)}" stroke="${c}" stroke-width="0.65"/>
       <line x1="${x2}" y1="${extFromY}" x2="${x2}" y2="${y + (y < extFromY ? -3.5 : 3.5)}" stroke="${c}" stroke-width="0.65"/>`
    : `<line x1="${x1}" y1="${y - 3.5}" x2="${x1}" y2="${y + 3.5}" stroke="${c}" stroke-width="0.65"/>
       <line x1="${x2}" y1="${y - 3.5}" x2="${x2}" y2="${y + 3.5}" stroke="${c}" stroke-width="0.65"/>`;
  return `
    ${ext}
    <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${c}" stroke-width="${LW.dim}"/>
    ${svgCadTick(x1, y, c)}${svgCadTick(x2, y, c)}
    <text x="${(x1 + x2) / 2}" y="${y + offsetLabel}" fill="${c}" font-size="${fontSize}" font-weight="700" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif">${esc(label)}</text>
  `;
}

export function svgDimV(x, y1, y2, label, p, offsetLabel = -7, color = null, fontSize = 8.8, extFromX = null) {
  const c = color || p.dimCyan;
  const ym = (y1 + y2) / 2;
  const ext = extFromX !== null
    ? `<line x1="${extFromX}" y1="${y1}" x2="${x + (x < extFromX ? -3.5 : 3.5)}" y2="${y1}" stroke="${c}" stroke-width="0.65"/>
       <line x1="${extFromX}" y1="${y2}" x2="${x + (x < extFromX ? -3.5 : 3.5)}" y2="${y2}" stroke="${c}" stroke-width="0.65"/>`
    : `<line x1="${x - 3.5}" y1="${y1}" x2="${x + 3.5}" y2="${y1}" stroke="${c}" stroke-width="0.65"/>
       <line x1="${x - 3.5}" y1="${y2}" x2="${x + 3.5}" y2="${y2}" stroke="${c}" stroke-width="0.65"/>`;
  return `
    ${ext}
    <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${c}" stroke-width="${LW.dim}"/>
    ${svgCadTick(x, y1, c)}${svgCadTick(x, y2, c)}
    <text x="${x + offsetLabel}" y="${ym}" fill="${c}" font-size="${fontSize}" font-weight="700" text-anchor="middle" transform="rotate(-90 ${x + offsetLabel} ${ym})" font-family="'Segoe UI', Arial, sans-serif">${esc(label)}</text>
  `;
}

/**
 * Authoritative Steel Material Table matching EVNCPC TBA-110 format:
 * Shows Galvanized total, Un-galvanized total (≈ / 1.041 per TCVN 5408 80µm), Cut/Hole deduction, Net total!
 */
export function buildEvnSteelBomTable(x, y, title, pieces, targetGalvKg, p, colWScale = 1.0) {
  // Compute raw piece mass sum, scale cleanly so NET galvanized mass === targetGalvKg (0.01 kg parity with BOM!)
  const rawSum = pieces.reduce((s, pc) => s + Number(pc.qty || 1) * Number(pc.unitKg || 0), 0);
  const scale = targetGalvKg && rawSum > 0 ? (targetGalvKg / rawSum) : 1.0;

  const rows = pieces.map((pc, idx) => {
    const qty = Number(pc.qty || 1);
    const uKg = Number(pc.unitKg || 0) * scale;
    const tKg = uKg * qty;
    return [
      String(idx + 1),
      pc.name,
      pc.spec,
      pc.dimMm,
      pc.unit || 'Thanh',
      String(qty),
      fmtVn(uKg, 2),
      fmtVn(tKg, 2),
    ];
  });
  const totGalv = pieces.reduce((s, pc) => s + Number(pc.qty || 1) * Number(pc.unitKg || 0) * scale, 0);
  const cutLoss = +(totGalv * 0.008).toFixed(2); // ~0.8% cắt vát & đục lỗ
  const grossGalv = +(totGalv + cutLoss).toFixed(2);
  const totBare = +(grossGalv / 1.041).toFixed(2); // lớp mạ kẽm nhúng nóng ~4.1%
  const netBare = +(totBare - cutLoss).toFixed(2);

  rows.push({ _summary: true, cells: ['', 'Tổng KL chưa mạ (kg)', '', '', '', '', 'Tổng đã mạ', fmtVn(grossGalv, 2)] });
  rows.push({ _summary: true, cells: ['', 'Trừ cắt vát + đục lỗ', '', fmtVn(cutLoss, 2), 'kg', '', 'Chưa mạ', fmtVn(totBare, 2)] });
  rows.push({ _summary: true, cells: ['', 'KL thực sau trừ (khớp BOM)', '', fmtVn(netBare, 2), 'kg', '', 'Sau trừ (mạ)', fmtVn(totGalv, 2)] });

  const cols = [
    { label: 'TT', w: Math.round(28 * colWScale), align: 'center' },
    { label: 'Tên chi tiết', w: Math.round(166 * colWScale), align: 'left' },
    { label: 'Quy cách', w: Math.round(92 * colWScale), align: 'center' },
    { label: 'KT (mm)', w: Math.round(62 * colWScale), align: 'center' },
    { label: 'ĐVT', w: Math.round(44 * colWScale), align: 'center' },
    { label: 'SL', w: Math.round(34 * colWScale), align: 'center' },
    { label: 'KL ĐV (kg)', w: Math.round(68 * colWScale), align: 'right' },
    { label: 'KL TB (kg)', w: Math.round(70 * colWScale), align: 'right', bold: true },
  ];
  return svgWrappedTable(x, y, title, cols, rows, p, { fontSize: 8.3, headFs: 8.1, minRowH: 18, headH: 26 });
}

/**
 * Exact EVNCPC / PC Quảng Ngãi 2026 Sample Title Block (Style A & Style B)
 * matching all 51 pages of BẢN VẼ ĐỊNH HƯỚNG (Tháng 1/2026).
 */
export function cadSampleTitleBlock(sheetMeta, catalogMeta, inp, p, w = SHEET_W, h = SHEET_H) {
  const bw = 496, bh = 122;
  const bx = w - 16 - bw, by = h - 16 - bh;
  const style = sheetMeta?.title_block_style === 'B' ? 'B' : 'A';
  const org1 = (inp?.investor ? String(inp.investor).trim().toLocaleUpperCase('vi-VN') : '') || catalogMeta?.org_top || 'TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG';
  const org2 = (inp?.consultant ? String(inp.consultant).trim().toLocaleUpperCase('vi-VN') : '') || catalogMeta?.org_sub || 'CÔNG TY ĐIỆN LỰC QUẢNG NGÃI';
  const docType = catalogMeta?.doc_type || 'BẢN VẼ ĐỊNH HƯỚNG';
  const stage = catalogMeta?.stage || 'BCKT-KT';
  const yrClean = String(inp?.design_year || '').trim().match(/\d{4}/)?.[0] || '';
  const dateLabel = yrClean ? `Tháng 1/${yrClean}` : (catalogMeta?.date_label || 'Tháng 1/2026');
  const dateShort = yrClean ? `1/${yrClean}` : (catalogMeta?.date_short || '1/2026');

  const drawNo = sheetMeta?.drawing_no || sheetMeta?.no || '';
  const titleText = String(sheetMeta?.title || '').trim();
  const symText = String(sheetMeta?.symbol || '').trim();
  const titleLines = wrapTextLines(titleText, 27, 2);

  const signRoles = style === 'B'
    ? [
        ['P.Giám đốc', (inp?.sign_director || '').trim()],
        ['CN đề án', (inp?.sign_project_lead || '').trim()],
        ['Chủ trì TK', (inp?.sign_design_lead || '').trim()],
        ['Người vẽ', (inp?.sign_designer || '').trim()],
      ]
    : [
        ['P.Giám đốc', (inp?.sign_director || '').trim()],
        ['C.N.D.A', (inp?.sign_project_lead || '').trim()],
        ['C.T.T.K', (inp?.sign_design_lead || '').trim()],
        ['Thiết kế', (inp?.sign_designer || '').trim()],
      ];

  const leftW = 228;
  const rightW = bw - leftW;
  const rightCx = leftW + rightW / 2;

  const bottomRightCells = style === 'B'
    ? `
      <line x1="${leftW}" y1="86" x2="${bw}" y2="86" stroke="${p.frame}" stroke-width="0.95"/>
      <line x1="${leftW}" y1="104" x2="${bw}" y2="104" stroke="${p.frame}" stroke-width="0.85"/>
      <line x1="${leftW + 128}" y1="86" x2="${leftW + 128}" y2="${bh}" stroke="${p.frame}" stroke-width="0.85"/>
      <text x="${leftW + 8}" y="98.5" fill="${p.ink}" font-size="8.0" font-weight="600">Tỷ lệ :</text>
      <text x="${leftW + 136}" y="98.5" fill="${p.ink}" font-size="8.0" font-weight="600">Tờ số:</text>
      <text x="${leftW + 8}" y="116.5" fill="${p.ink}" font-size="8.0" font-weight="600">Ngày :   ${esc(dateShort)}</text>
      <text x="${leftW + 136}" y="116.5" fill="${p.ink}" font-size="8.0" font-weight="600">Ký hiệu: <tspan font-size="9.0" font-weight="800">${esc(drawNo)}</tspan></text>
    `
    : `
      <line x1="${leftW}" y1="86" x2="${bw}" y2="86" stroke="${p.frame}" stroke-width="0.95"/>
      <line x1="${leftW}" y1="104" x2="${leftW + 86}" y2="104" stroke="${p.frame}" stroke-width="0.85"/>
      <line x1="${leftW + 178}" y1="104" x2="${bw}" y2="104" stroke="${p.frame}" stroke-width="0.85"/>
      <line x1="${leftW + 86}" y1="86" x2="${leftW + 86}" y2="${bh}" stroke="${p.frame}" stroke-width="0.85"/>
      <line x1="${leftW + 178}" y1="86" x2="${leftW + 178}" y2="${bh}" stroke="${p.frame}" stroke-width="0.85"/>
      <text x="${leftW + 43}" y="98.5" fill="${p.ink}" font-size="7.8" font-weight="600" text-anchor="middle">Tỷ lệ:</text>
      <text x="${leftW + 43}" y="116.5" fill="${p.ink}" font-size="7.8" font-weight="600" text-anchor="middle">${esc(dateLabel)}</text>
      <text x="${leftW + 132}" y="107.5" fill="${p.ink}" font-size="8.2" font-weight="700" text-anchor="middle">${esc(stage)}</text>
      <text x="${leftW + 223}" y="98.5" fill="${p.ink}" font-size="7.8" font-weight="600" text-anchor="middle">Bản vẽ số:</text>
      <text x="${leftW + 223}" y="116.5" fill="${p.ink}" font-size="8.8" font-weight="800" text-anchor="middle">${esc(drawNo)}</text>
    `;

  return `
  <g transform="translate(${bx}, ${by})" font-family="'Times New Roman', 'Segoe UI', Arial, sans-serif">
    <rect x="0" y="0" width="${bw}" height="${bh}" fill="${p.bg}" stroke="${p.frame}" stroke-width="1.3"/>
    <line x1="${leftW}" y1="0" x2="${leftW}" y2="${bh}" stroke="${p.frame}" stroke-width="1.15"/>
    <!-- Top Left: EVNCPC / PC Quang Ngai -->
    <line x1="0" y1="34" x2="${leftW}" y2="34" stroke="${p.frame}" stroke-width="0.95"/>
    <text x="${leftW / 2}" y="14" fill="${p.ink}" font-size="8.2" font-weight="700" text-anchor="middle">${esc(org1)}</text>
    <text x="${leftW / 2}" y="27" fill="${p.ink}" font-size="8.0" font-weight="700" text-anchor="middle">${esc(org2)}</text>

    <!-- Signer rows (Style A or B) -->
    <line x1="66" y1="34" x2="66" y2="${bh}" stroke="${p.frame}" stroke-width="0.75"/>
    <line x1="146" y1="34" x2="146" y2="${bh}" stroke="${p.frame}" stroke-width="0.75"/>
    ${signRoles.map(([role, name], idx) => {
      const yTop = 34 + idx * 22;
      const lineSvg = idx > 0 ? `<line x1="0" y1="${yTop}" x2="${leftW}" y2="${yTop}" stroke="${p.frame}" stroke-width="0.7"/>` : '';
      const nameFs = name.length > 26 ? 5.2 : (name.length > 20 ? 6.0 : (name.length > 15 ? 6.8 : 7.6));
      return `
        ${lineSvg}
        <text x="5" y="${yTop + 14.5}" fill="${p.ink}" font-size="7.8" font-weight="600">${esc(role)}</text>
        <text x="106" y="${yTop + 14.5}" fill="${p.ink}" font-size="${nameFs}" font-weight="400" text-anchor="middle">${esc(name || '')}</text>
      `;
    }).join('')}

    <!-- Top Right: BẢN VẼ ĐỊNH HƯỚNG -->
    <line x1="${leftW}" y1="26" x2="${bw}" y2="26" stroke="${p.frame}" stroke-width="0.95"/>
    <text x="${rightCx}" y="17.5" fill="${p.ink}" font-size="9.6" font-weight="800" text-anchor="middle">${esc(docType)}</text>

    <!-- Middle Right: Exact Drawing Title + Symbol -->
    ${titleLines.map((ln, idx) => {
      const baseY = symText ? (titleLines.length === 1 ? 52 : 45 + idx * 14) : (titleLines.length === 1 ? 61 : 52 + idx * 15);
      return `<text x="${rightCx}" y="${baseY}" fill="${p.ink}" font-size="${ln.length > 26 ? 9.8 : 11.2}" font-weight="700" text-anchor="middle">${esc(ln)}</text>`;
    }).join('')}
    ${symText ? `<text x="${rightCx}" y="${titleLines.length === 1 ? 72 : 76}" fill="${p.ink}" font-size="10.6" font-weight="700" text-anchor="middle">${esc(symText)}</text>` : ''}

    ${bottomRightCells}
  </g>`;
}

/**
 * Render exact PDF BẢNG KÊ NGUYÊN VẬT LIỆU from sample_drawings_catalog.json without rescaling!
 */
export function svgSampleBomTable(x, y, bom, p, opts = {}) {
  if (!bom || !Array.isArray(bom.rows)) return { svg: '', height: 0 };
  const hasUnit = Boolean(bom.has_unit_col);
  const scaleW = opts.colWScale ?? 1.0;
  const fs = opts.fontSize ?? 8.0;
  const headFs = opts.headFs ?? 7.8;
  const lineH = fs + 2.6;
  const padX = 4;

  const colCount = Array.isArray(bom.cols) && bom.cols.length ? bom.cols.length : (hasUnit ? 8 : 7);
  const colDefs = (hasUnit && colCount === 8)
    ? [
        { label: bom.cols?.[0] || 'STT', w: Math.round(24 * scaleW), align: 'center' },
        { label: bom.cols?.[1] || 'Tên chi tiết', w: Math.round(156 * scaleW), align: 'left' },
        { label: bom.cols?.[2] || 'Quy cách', w: Math.round(90 * scaleW), align: 'center' },
        { label: bom.cols?.[3] || 'KT (mm)', w: Math.round(56 * scaleW), align: 'center' },
        { label: bom.cols?.[4] || 'ĐVT', w: Math.round(34 * scaleW), align: 'center' },
        { label: bom.cols?.[5] || 'SL', w: Math.round(30 * scaleW), align: 'center' },
        { label: bom.cols?.[6] || 'Đơn vị', w: Math.round(64 * scaleW), align: 'right' },
        { label: bom.cols?.[7] || 'Toàn bộ', w: Math.round(66 * scaleW), align: 'right', bold: true },
      ]
    : (hasUnit && colCount === 7)
      ? [
          { label: bom.cols?.[0] || 'Stt', w: Math.round(26 * scaleW), align: 'center' },
          { label: bom.cols?.[1] || 'Tên chi tiết', w: Math.round(176 * scaleW), align: 'left' },
          { label: bom.cols?.[2] || 'Quy cách', w: Math.round(108 * scaleW), align: 'center' },
          { label: bom.cols?.[3] || 'Đ.V.T', w: Math.round(42 * scaleW), align: 'center' },
          { label: bom.cols?.[4] || 'Số lượng', w: Math.round(38 * scaleW), align: 'center' },
          { label: bom.cols?.[5] || 'Đơn vị', w: Math.round(64 * scaleW), align: 'right' },
          { label: bom.cols?.[6] || 'Toàn bộ', w: Math.round(66 * scaleW), align: 'right', bold: true },
        ]
      : [
          { label: bom.cols?.[0] || 'STT', w: Math.round(28 * scaleW), align: 'center' },
          { label: bom.cols?.[1] || 'Tên chi tiết', w: Math.round(176 * scaleW), align: 'left' },
          { label: bom.cols?.[2] || 'Nguyên liệu và quy cách', w: Math.round(102 * scaleW), align: 'center' },
          { label: bom.cols?.[3] || 'Kích thước (mm)', w: Math.round(60 * scaleW), align: 'center' },
          { label: bom.cols?.[4] || 'SL', w: Math.round(30 * scaleW), align: 'center' },
          { label: bom.cols?.[5] || 'Đơn vị', w: Math.round(62 * scaleW), align: 'right' },
          { label: bom.cols?.[6] || 'Toàn bộ', w: Math.round(64 * scaleW), align: 'right', bold: true },
        ];

  const totalW = colDefs.reduce((s, c) => s + c.w, 0);
  const titleH = 21;
  const headH = 28;
  const massStartIdx = colDefs.length - 2;
  const massX = colDefs.slice(0, massStartIdx).reduce((s, c) => s + c.w, 0);
  const massW = colDefs[massStartIdx].w + colDefs[massStartIdx + 1].w;

  let curY = titleH + headH;
  const rowSvgs = [];

  bom.rows.forEach((rawRow, rIdx) => {
    const cells = colDefs.map((_, ci) => String(rawRow[ci] ?? ''));
    const wrapped = cells.map((val, ci) => {
      const maxCh = Math.max(4, Math.floor((colDefs[ci].w - padX * 2) / (fs * 0.55)));
      return wrapTextLines(val, maxCh, 4);
    });
    const maxL = Math.max(1, ...wrapped.map((w) => w.length));
    const rowH = Math.max(opts.minRowH ?? 16.5, maxL * lineH + 4.5);
    const bg = rIdx % 2 ? p.tblAltBg : p.bg;
    let cx = 0;
    const cSvg = wrapped.map((lines, ci) => {
      const c = colDefs[ci];
      const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - padX : cx + padX);
      const anchor = c.align === 'center' ? 'middle' : (c.align === 'right' ? 'end' : 'start');
      const sy = curY + (rowH - lines.length * lineH) / 2 + fs;
      const div = ci > 0 ? `<line x1="${cx}" y1="${curY}" x2="${cx}" y2="${curY + rowH}" stroke="${p.inkMuted}" stroke-width="0.5"/>` : '';
      const txt = lines.map((ln, li) => `<text x="${tx}" y="${sy + li * lineH}" fill="${p.ink}" font-size="${fs}" font-weight="${c.bold ? '700' : '400'}" text-anchor="${anchor}">${esc(ln)}</text>`).join('');
      cx += c.w;
      return div + txt;
    }).join('');
    rowSvgs.push(`<rect x="0" y="${curY}" width="${totalW}" height="${rowH}" fill="${bg}" stroke="${p.inkMuted}" stroke-width="0.55"/>${cSvg}`);
    curY += rowH;
  });

  // Exact bottom summary rows matching 51-page EVNCPC PDF (2-column Galv | Bare side-by-side when both present!)
  const sm = bom.summary || {};
  const fmtKg = (v) => {
    const s = String(v);
    const dec = s.includes('.') && s.split('.')[1].length === 3 ? 3 : (s.includes('.') && s.split('.')[1].length === 1 ? 1 : 2);
    return fmtVn(v, dec);
  };
  const hasBothGalvBare = sm.galv_kg !== undefined && sm.bare_kg !== undefined;
  if (hasBothGalvBare) {
    const midX = Math.round(totalW * 0.44);
    const leftValX = Math.round(totalW * 0.56);
    const rightValX = totalW - colDefs[colDefs.length - 1].w;
    const sumPairs = [
      [sm.galv_label || 'Khối lượng đã mạ kẽm: kg', fmtKg(sm.galv_kg), sm.bare_label || 'Khối lượng chưa mạ kẽm: kg', fmtKg(sm.bare_kg)],
    ];
    if (sm.cut_kg !== undefined) {
      sumPairs.push([sm.cut_label || 'Khối lượng cắt vát + đục lỗ: kg', fmtKg(sm.cut_kg), '', fmtKg(sm.cut_kg)]);
    }
    if (sm.net_galv_kg !== undefined) {
      sumPairs.push([sm.net_label || 'Khối lượng tổng sau trừ: kg', fmtKg(sm.net_galv_kg), '', sm.net_bare_kg !== undefined ? fmtKg(sm.net_bare_kg) : '']);
    }
    sumPairs.forEach(([lLbl, lVal, rLbl, rVal]) => {
      const sh = 16.5;
      rowSvgs.push(`
        <rect x="0" y="${curY}" width="${totalW}" height="${sh}" fill="${p.bg}" stroke="${p.frame}" stroke-width="0.65"/>
        <line x1="${midX}" y1="${curY}" x2="${midX}" y2="${curY + sh}" stroke="${p.frame}" stroke-width="0.55"/>
        <line x1="${leftValX}" y1="${curY}" x2="${leftValX}" y2="${curY + sh}" stroke="${p.frame}" stroke-width="0.55"/>
        <line x1="${rightValX}" y1="${curY}" x2="${rightValX}" y2="${curY + sh}" stroke="${p.frame}" stroke-width="0.55"/>
        <text x="${midX / 2}" y="${curY + 11.5}" fill="${p.ink}" font-size="${fs - 0.1}" font-weight="700" text-anchor="middle">${esc(lLbl)}</text>
        <text x="${leftValX - 5}" y="${curY + 11.5}" fill="${p.ink}" font-size="${fs}" font-weight="800" text-anchor="end">${esc(lVal)}</text>
        ${rLbl ? `<text x="${(leftValX + rightValX) / 2}" y="${curY + 11.5}" fill="${p.ink}" font-size="${fs - 0.1}" font-weight="700" text-anchor="middle">${esc(rLbl)}</text>` : ''}
        <text x="${totalW - 5}" y="${curY + 11.5}" fill="${p.ink}" font-size="${fs}" font-weight="800" text-anchor="end">${esc(rVal)}</text>
      `);
      curY += sh;
    });
  } else {
    const sumLines = [];
    if (sm.galv_kg !== undefined) sumLines.push([sm.galv_label || 'Khối lượng đã mạ kẽm: kg', fmtKg(sm.galv_kg)]);
    if (sm.bare_kg !== undefined) sumLines.push([sm.bare_label || 'Khối lượng chưa mạ kẽm: kg', fmtKg(sm.bare_kg)]);
    if (sm.total_kg !== undefined && sm.galv_kg === undefined) sumLines.push([sm.total_label || 'Khối lượng tổng cộng (kg):', fmtKg(sm.total_kg)]);
    if (sm.cut_kg !== undefined) sumLines.push([sm.cut_label || 'Khối lượng cắt vát + đục lỗ (kg):', fmtKg(sm.cut_kg)]);
    if (sm.net_galv_kg !== undefined) sumLines.push([sm.net_label || 'Khối lượng tổng sau trừ (kg):', fmtKg(sm.net_galv_kg)]);
    else if (sm.net_kg !== undefined) sumLines.push([sm.net_label || 'Khối lượng tổng cộng sau trừ (kg):', fmtKg(sm.net_kg)]);

    sumLines.forEach(([lbl, val]) => {
      const sh = 16.5;
      rowSvgs.push(`
        <rect x="0" y="${curY}" width="${totalW}" height="${sh}" fill="${p.bg}" stroke="${p.frame}" stroke-width="0.65"/>
        <line x1="${massX}" y1="${curY}" x2="${massX}" y2="${curY + sh}" stroke="${p.frame}" stroke-width="0.55"/>
        <text x="${massX - 6}" y="${curY + 11.5}" fill="${p.ink}" font-size="${fs}" font-weight="700" text-anchor="end">${esc(lbl)}</text>
        <text x="${totalW - 5}" y="${curY + 11.5}" fill="${p.ink}" font-size="${fs}" font-weight="800" text-anchor="end">${esc(val)}</text>
      `);
      curY += sh;
    });
  }

  // Two-tier header with merged "Khối lượng (kg)" above last 2 columns
  let hx = 0;
  const headSvgs = colDefs.map((c, ci) => {
    const isMass = ci >= massStartIdx;
    const yTop = isMass ? titleH + 13 : titleH;
    const hBox = isMass ? headH - 13 : headH;
    const div = ci > 0 ? `<line x1="${hx}" y1="${ci === massStartIdx ? titleH : yTop}" x2="${hx}" y2="${titleH + headH}" stroke="${p.frame}" stroke-width="0.6"/>` : '';
    const hLines = wrapTextLines(c.label, Math.max(4, Math.floor((c.w - 4) / (headFs * 0.55))), 2);
    const sy = yTop + (hBox - hLines.length * (headFs + 1.5)) / 2 + headFs - 0.5;
    const txt = hLines.map((ln, li) => `<text x="${hx + c.w / 2}" y="${sy + li * (headFs + 1.5)}" fill="${p.ink}" font-size="${isMass ? headFs - 0.3 : headFs}" font-weight="800" text-anchor="middle">${esc(ln)}</text>`).join('');
    hx += c.w;
    return div + txt;
  }).join('');

  return {
    height: curY,
    width: totalW,
    svg: `
    <g transform="translate(${x}, ${y})" font-family="'Segoe UI', Arial, sans-serif">
      <rect x="0" y="0" width="${totalW}" height="${titleH}" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="1.0"/>
      <text x="${totalW / 2}" y="14.5" fill="${p.ink}" font-size="${headFs + 1.4}" font-weight="800" text-anchor="middle">${esc(bom.title || 'BẢNG KÊ NGUYÊN VẬT LIỆU')}</text>
      <rect x="0" y="${titleH}" width="${totalW}" height="${headH}" fill="${p.tblHeadBg}" stroke="${p.frame}" stroke-width="0.9"/>
      <line x1="${massX}" y1="${titleH + 13}" x2="${totalW}" y2="${titleH + 13}" stroke="${p.frame}" stroke-width="0.6"/>
      <text x="${massX + massW / 2}" y="${titleH + 10}" fill="${p.ink}" font-size="${headFs - 0.2}" font-weight="800" text-anchor="middle">Khối lượng (kg)</text>
      ${headSvgs}
      ${rowSvgs.join('')}
      <rect x="0" y="0" width="${totalW}" height="${curY}" fill="none" stroke="${p.frame}" stroke-width="1.0"/>
    </g>`,
  };
}

/**
 * Exact sample sheet Ghi chú — plain underlined heading + clean lines on white paper (NO box border, matching all 51 PDF pages!).
 */
export function svgSampleNotes(x, y, width, notes, p, fontSize = 8.6, opts = {}) {
  if (!Array.isArray(notes) || !notes.length) return { svg: '', height: 0 };
  const heading = opts.heading || 'Ghi chú:';
  const italic = opts.italic !== false;
  const maxCh = Math.max(36, Math.floor((width - 6) / (fontSize * 0.52)));
  let cy = fontSize + 15;
  const lineH = fontSize + 3.4;
  const blocks = [];
  notes.forEach((n) => {
    const wrapped = wrapTextLines(n, maxCh, 4);
    wrapped.forEach((ln, li) => {
      const indent = li === 0 ? 14 : 0;
      blocks.push(`<text x="${indent}" y="${cy.toFixed(1)}" fill="${p.ink}" font-size="${fontSize}"${italic ? ' font-style="italic"' : ''}>${esc(ln)}</text>`);
      cy += lineH;
    });
    cy += 1.4;
  });
  return {
    height: cy + 4,
    svg: `
    <g transform="translate(${x}, ${y})" font-family="'Segoe UI', Arial, sans-serif">
      <text x="0" y="${(fontSize + 2).toFixed(1)}" fill="${p.ink}" font-size="${fontSize + 0.6}" font-weight="800"${italic ? ' font-style="italic"' : ''} text-decoration="underline">${esc(heading)}</text>
      ${blocks.join('')}
    </g>`,
  };
}

/**
 * Detail callout circle (1), (2), (3)... matching sample drawings.
 */
export function svgCalloutCircle(x, y, num, p, r = 8.8) {
  return `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <circle cx="${x}" cy="${y}" r="${r}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <text x="${x}" y="${y + 3.3}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">${esc(num)}</text>
    </g>`;
}

/**
 * Circled item callout WITH crisp angled leader line & target dot/arrow pointing directly onto the part.
 */
export function svgCalloutBalloon(cx, cy, tx, ty, num, p, opts = {}) {
  const r = opts.r ?? 8.8;
  const dx = tx - cx, dy = ty - cy;
  const dist = Math.hypot(dx, dy) || 1;
  const sx = cx + (dx / dist) * r;
  const sy = cy + (dy / dist) * r;
  let head = `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="1.8" fill="${p.ink}"/>`;
  if (opts.arrow) {
    const ux = dx / dist, uy = dy / dist;
    const px = -uy, py = ux;
    const p1x = tx - ux * 6.5 + px * 2.1, p1y = ty - uy * 6.5 + py * 2.1;
    const p2x = tx - ux * 6.5 - px * 2.1, p2y = ty - uy * 6.5 - py * 2.1;
    head = `<polygon points="${tx.toFixed(1)},${ty.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}" fill="${p.ink}"/>`;
  }
  return `
    <g font-family="'Segoe UI', Arial, sans-serif">
      <line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${p.ink}" stroke-width="0.9"/>
      ${head}
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.15"/>
      <text x="${cx}" y="${cy + 3.3}" fill="${p.ink}" font-size="9.0" font-weight="800" text-anchor="middle">${esc(num)}</text>
    </g>`;
}

/**
 * Crisp AutoCAD/EVNCPC angled leader line + technical arrowhead + readable dark annotation label.
 * Supports optional second target (tx2, ty2) for dual-hole callouts (e.g. "2 lỗ Φ20") and second text line.
 */
export function svgLeaderCallout(lx, ly, tx, ty, text, p, opts = {}) {
  const fs = opts.fontSize ?? 8.3;
  const bold = opts.bold ? '700' : '600';
  const color = opts.color || p.ink;
  const dir = opts.dir ?? (lx >= tx ? 1 : -1);
  const shelfW = opts.shelfW ?? Math.max(26, Math.min(130, String(text || '').length * fs * 0.56 + 6));
  const shelfEnd = lx + dir * shelfW;
  const anchor = dir >= 0 ? 'start' : 'end';
  const textX = dir >= 0 ? lx + 3 : lx - 3;

  const arrowHead = (x0, y0, x1, y1) => {
    const dx = x1 - x0, dy = y1 - y0;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const px = -uy, py = ux;
    const a1x = x1 - ux * 6.5 + px * 2.0, a1y = y1 - uy * 6.5 + py * 2.0;
    const a2x = x1 - ux * 6.5 - px * 2.0, a2y = y1 - uy * 6.5 - py * 2.0;
    return `
      <line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${color}" stroke-width="0.85"/>
      <polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${a1x.toFixed(1)},${a1y.toFixed(1)} ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="${color}"/>`;
  };

  let lines = arrowHead(lx, ly, tx, ty);
  if (opts.tx2 !== undefined && opts.ty2 !== undefined) {
    lines += arrowHead(lx, ly, opts.tx2, opts.ty2);
  }
  const sub = opts.subText
    ? `<text x="${textX}" y="${ly + fs + 2.2}" fill="${color}" font-size="${Math.max(7.4, fs - 0.6)}" font-weight="500" text-anchor="${anchor}">${esc(opts.subText)}</text>`
    : '';
  return `
    <g font-family="'Segoe UI', Arial, sans-serif">
      ${lines}
      <line x1="${lx}" y1="${ly}" x2="${shelfEnd}" y2="${ly}" stroke="${color}" stroke-width="0.85"/>
      <text x="${textX}" y="${ly - 3}" fill="${color}" font-size="${fs}" font-weight="${bold}" text-anchor="${anchor}">${esc(text)}</text>
      ${sub}
    </g>`;
}

/**
 * Architectural/TCVN Section Cut Markers (e.g. A — A with bold viewing-direction arrows).
 */
export function svgSectionCutArrow(x, yTop, yBot, label, p, dir = 1) {
  const s = dir >= 0 ? 1 : -1;
  const mk = (y) => `
    <line x1="${x}" y1="${y - 9}" x2="${x}" y2="${y + 9}" stroke="${p.ink}" stroke-width="2.0"/>
    <line x1="${x}" y1="${y}" x2="${x + s * 16}" y2="${y}" stroke="${p.ink}" stroke-width="1.2"/>
    <polygon points="${x + s * 18},${y} ${x + s * 11},${y - 3.2} ${x + s * 11},${y + 3.2}" fill="${p.ink}"/>
    <text x="${x + s * 22}" y="${y + 3.5}" fill="${p.ink}" font-size="10.2" font-weight="800" text-anchor="${s > 0 ? 'start' : 'end'}">${esc(label)}</text>
  `;
  return `<g font-family="'Segoe UI', Arial, sans-serif">${mk(yTop)}${mk(yBot)}</g>`;
}

/**
 * Chained horizontal dimensions (e.g. [750, 420, 420] or [588, 501, 238, 531]) with optional overall total.
 */
export function svgDimChainH(x0, segsMm, scalePxPerMm, y, p, opts = {}) {
  if (!Array.isArray(segsMm) || !segsMm.length) return '';
  const totalMm = opts.totalMm ?? segsMm.reduce((a, b) => a + Number(b || 0), 0);
  const extY = opts.extFromY ?? null;
  const dir = opts.labelDir ?? -1; // -1 = above line, +1 = below line
  const fs = opts.fontSize ?? 7.8;
  let cx = x0;
  let out = '';
  if (extY !== null) {
    out += `<line x1="${cx}" y1="${extY}" x2="${cx}" y2="${y + dir * -4}" stroke="${p.dimCyan}" stroke-width="0.65"/>`;
  } else {
    out += `<line x1="${cx}" y1="${y - 3.5}" x2="${cx}" y2="${y + 3.5}" stroke="${p.dimCyan}" stroke-width="0.65"/>`;
  }
  out += svgCadTick(cx, y, p.dimCyan);
  segsMm.forEach((mm) => {
    const w = Number(mm || 0) * scalePxPerMm;
    const nx = cx + w;
    if (extY !== null) {
      out += `<line x1="${nx}" y1="${extY}" x2="${nx}" y2="${y + dir * -4}" stroke="${p.dimCyan}" stroke-width="0.65"/>`;
    } else {
      out += `<line x1="${nx}" y1="${y - 3.5}" x2="${nx}" y2="${y + 3.5}" stroke="${p.dimCyan}" stroke-width="0.65"/>`;
    }
    const labelY = dir < 0 ? y - 4 : y + 10.5;
    out += `<line x1="${cx}" y1="${y}" x2="${nx}" y2="${y}" stroke="${p.dimCyan}" stroke-width="${LW.dim}"/>`;
    out += svgCadTick(nx, y, p.dimCyan);
    out += `<text x="${(cx + nx) / 2}" y="${labelY}" fill="${p.dimCyan}" font-size="${w < 22 ? Math.max(6.8, fs - 0.8) : fs}" font-weight="700" text-anchor="middle">${esc(String(mm))}</text>`;
    cx = nx;
  });
  if (opts.showTotal !== false && segsMm.length > 1) {
    const ty = y + dir * 18;
    out += svgDimH(x0, cx, ty, String(totalMm), p, dir < 0 ? -4 : 11, p.dimCyan, fs + 0.5);
  }
  return out;
}

/**
 * Wrap any sheet SVG with standardized attributes (data-sheet-no, data-sheet-title)
 * so PDF TOC bookmarks and DXF sheet labels match the exact sample drawing number & title.
 */
export function wrapSheetSvg(sheetNo, sheetTitle, innerSvg, w = SHEET_W, h = SHEET_H, extraAttrs = '') {
  const hasScale = /data-cad-mm-per-px\s*=/.test(extraAttrs || '');
  // Standard A3 landscape (420 x 297 mm) true mm-per-px fallback when sheet does not pass a bespoke 1:1 mm factor
  const defaultScaleAttr = hasScale ? '' : ` data-cad-mm-per-px="${(420 / w).toFixed(8)}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision" data-sheet-no="${esc(sheetNo)}" data-sheet-title="${esc(sheetTitle)}"${defaultScaleAttr} ${extraAttrs}>${innerSvg}</svg>`;
}

/**
 * Single source of truth for the active drawing sheet list (read directly from result.sample_drawings.sheets).
 */
export function getDrawingSheetList(result) {
  const sdSheets = result?.sample_drawings?.sheets;
  if (Array.isArray(sdSheets) && sdSheets.length > 0) {
    return sdSheets.map((s) => ({
      key: s.key,
      kind: s.kind || 'sample',
      sheet_id: s.sheet_id || null,
      no: s.no,
      short: s.short_label || `${s.no}`,
      title: s.title,
      symbol: s.symbol || '',
      pdf_page: s.pdf_page || null,
      category: s.category || '',
      scale: s.scale || 'KTL',
      group: s.group || s.kind || 'sample',
    }));
  }
  // Safe fallback if sample_drawings hasn't arrived yet
  return [
    { key: 'pl_cover', kind: 'supplemental', no: 'PL-01', short: 'PL-01: Bìa & DM', title: 'BÌA & DANH MỤC BẢN VẼ', scale: 'KTL', group: 'supplemental' },
  ];
}

