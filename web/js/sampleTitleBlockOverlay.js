/**
 * SubstationCAD 3D — Non-Destructive Dynamic Title-Block Overlay for 2026 Vector Sample SVGs
 * Reads exact per-sheet measured cell rectangles from `web/assets/samples/manifest.json`
 * (covering all 50 unique sheets across all 5 Type-A & Type-B geometry clusters) and overlays
 * a dedicated top-most `<g id="scad-tb-overlay">` layer without mutating the underlying sample SVG.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_ORG1 = 'TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG';
const DEFAULT_ORG2 = 'CÔNG TY ĐIỆN LỰC QUẢNG NGÃI';
const FONT_FAMILY = "'Times New Roman', 'Noto Serif', Georgia, serif";

let _manifestCache = null;
let _manifestPromise = null;
let _measureCanvasCtx = null;

function normCmp(s) {
  return String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleUpperCase('vi-VN');
}

function getCacheVersionStamp() {
  return (typeof window !== 'undefined' && window.__SCAD_BUILD__?.app_version) || '2.12.0';
}

export async function preloadTitleBlockManifest() {
  if (_manifestCache) return _manifestCache;
  if (_manifestPromise) return _manifestPromise;
  const ver = encodeURIComponent(getCacheVersionStamp());
  _manifestPromise = fetch(`/assets/samples/manifest.json?v=${ver}`, { cache: 'force-cache' })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((data) => {
      _manifestCache = data;
      return data;
    })
    .catch((err) => {
      _manifestPromise = null;
      console.warn('[TitleBlockOverlay] Failed to load manifest.json:', err);
      return null;
    });
  return _manifestPromise;
}

export function getTitleBlockMetaSync(sheetId) {
  if (!_manifestCache || !_manifestCache.sheets) return null;
  const entry = _manifestCache.sheets[String(sheetId || '').trim()];
  return entry?.titleblock || null;
}

function measureTextWidthCanvas(text, fontSizePt, bold = false) {
  if (typeof document === 'undefined') {
    return text.length * fontSizePt * 0.48;
  }
  if (!_measureCanvasCtx) {
    const c = document.createElement('canvas');
    _measureCanvasCtx = c.getContext('2d');
  }
  if (!_measureCanvasCtx) return text.length * fontSizePt * 0.48;
  _measureCanvasCtx.font = `${bold ? '700' : '400'} ${fontSizePt}px ${FONT_FAMILY}`;
  return _measureCanvasCtx.measureText(text).width;
}

function measureSvgTextWidth(textEl, text, fontSizePt, bold = false) {
  if (textEl && typeof textEl.getComputedTextLength === 'function') {
    try {
      const len = textEl.getComputedTextLength();
      if (len > 0 && Number.isFinite(len)) return len;
    } catch (_) {
      // Off-DOM SVG fallback
    }
  }
  return measureTextWidthCanvas(text, fontSizePt, bold);
}

/**
 * Split a long name cleanly into 2 balanced lines at word boundaries.
 */
function splitBalancedTwoLines(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [text];
  let bestIdx = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const diff = Math.abs(l1.length - l2.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')];
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Render centered single-line or balanced 2-line fitted text inside `cell` without clipping or horizontal distortion.
 */
function appendFittedCellText(parentG, cell, rawText, opts = {}) {
  const text = String(rawText || '').trim().replace(/\s+/g, ' ');
  if (!text) return;

  const bold = Boolean(opts.bold);
  const padX = opts.padX ?? 2.2;
  const maxW = Math.max(10, cell.w - padX * 2);
  const baseFs = Math.min(opts.baseFs || 8.4, cell.h * 0.56);
  const minSingleFs = opts.minSingleFs ?? 5.0;
  const allowWrap = opts.allowWrap !== false;
  const cx = cell.x + cell.w / 2;
  const cy = cell.y + cell.h / 2;

  const textEl = createSvgEl('text', {
    x: cx.toFixed(2),
    y: cy.toFixed(2),
    fill: '#000000',
    'font-family': FONT_FAMILY,
    'font-size': baseFs.toFixed(2),
    'font-weight': bold ? '700' : '400',
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    'data-tb-field': opts.field || '',
  });
  textEl.textContent = text;
  parentG.appendChild(textEl);

  const measuredW = measureSvgTextWidth(textEl, text, baseFs, bold);
  if (measuredW <= maxW) return;

  const shrunkFs = baseFs * (maxW / measuredW);
  if (shrunkFs >= minSingleFs || !allowWrap || !text.includes(' ')) {
    const finalFs = Math.max(4.2, shrunkFs);
    textEl.setAttribute('font-size', finalFs.toFixed(2));
    // Re-check once after font-size update in case glyph metrics differ slightly
    const w2 = measureSvgTextWidth(textEl, text, finalFs, bold);
    if (w2 > maxW && finalFs > 4.0) {
      textEl.setAttribute('font-size', Math.max(3.9, finalFs * (maxW / w2)).toFixed(2));
    }
    return;
  }

  // Ultra-long Vietnamese name: cleanly wrap into 2 centered lines inside the cell height!
  parentG.removeChild(textEl);
  const lines = splitBalancedTwoLines(text);
  const lineFsStart = Math.min(baseFs * 0.78, cell.h * 0.36);
  let lineFs = lineFsStart;
  for (const ln of lines) {
    const wEst = measureTextWidthCanvas(ln, lineFs, bold);
    if (wEst > maxW) {
      lineFs = Math.min(lineFs, lineFs * (maxW / wEst));
    }
  }
  lineFs = Math.max(4.1, lineFs);
  const lineGap = Math.min(lineFs * 1.12, cell.h * 0.44);
  const y1 = cy - lineGap * 0.5;
  const y2 = cy + lineGap * 0.5;

  lines.forEach((ln, idx) => {
    const t = createSvgEl('text', {
      x: cx.toFixed(2),
      y: (idx === 0 ? y1 : y2).toFixed(2),
      fill: '#000000',
      'font-family': FONT_FAMILY,
      'font-size': lineFs.toFixed(2),
      'font-weight': bold ? '700' : '400',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'data-tb-field': opts.field || '',
    });
    t.textContent = ln;
    parentG.appendChild(t);
    const actualW = measureSvgTextWidth(t, ln, lineFs, bold);
    if (actualW > maxW) {
      t.setAttribute('font-size', Math.max(3.8, lineFs * (maxW / actualW)).toFixed(2));
    }
  });
}

/**
 * Apply (or update in-place) the dynamic title-block overlay on a mounted sample `<svg>`.
 * Preserves 100% of original vector sample geometry; removing `#scad-tb-overlay` restores original sheet.
 */
export async function applyTitleBlockOverlay(svgEl, sheetId, inputs) {
  if (!svgEl || !sheetId) return false;
  const sid = String(sheetId).trim();
  let tb = getTitleBlockMetaSync(sid);
  if (!tb) {
    await preloadTitleBlockManifest();
    tb = getTitleBlockMetaSync(sid);
  }
  if (!tb || !tb.cells) return false;

  // Remove any previous overlay group cleanly before re-rendering
  const old = svgEl.querySelector('#scad-tb-overlay');
  if (old) old.remove();

  const overlayG = createSvgEl('g', {
    id: 'scad-tb-overlay',
    class: 'scad-tb-overlay',
    'data-sheet-id': sid,
    'data-tb-type': tb.type || 'A',
  });
  // Mount as last child so it sits cleanly above sample sheet while leaving original nodes untouched
  svgEl.appendChild(overlayG);

  const inp = inputs || {};
  const roleFs = tb.role_font_size || (tb.type === 'B' ? 10.0 : 8.0);

  // 1) All 4 signer name cells (mapped by row index across BOTH Type A & Type B!)
  //    Row 1: P.Giám đốc        -> sign_director
  //    Row 2: C.N.D.A / CN đề án -> sign_project_lead
  //    Row 3: C.T.T.K / Chủ trì TK -> sign_design_lead
  //    Row 4: Thiết kế / Người vẽ -> sign_designer
  const signerKeys = ['sign_director', 'sign_project_lead', 'sign_design_lead', 'sign_designer'];
  for (const key of signerKeys) {
    const cell = tb.cells[key];
    if (!cell) continue;
    const val = String(inp[key] || '').trim();
    // Always paint exact inset white cell mask (clears any previous text cleanly, never touches borders!)
    overlayG.appendChild(
      createSvgEl('rect', {
        x: cell.x.toFixed(2),
        y: cell.y.toFixed(2),
        width: cell.w.toFixed(2),
        height: cell.h.toFixed(2),
        fill: '#ffffff',
        stroke: 'none',
        'data-tb-mask': key,
      })
    );
    if (val) {
      appendFittedCellText(overlayG, cell, val, {
        field: key,
        baseFs: Math.min(roleFs, cell.h * 0.54),
        minSingleFs: 5.0,
        bold: false,
        padX: 2.0,
        allowWrap: true,
      });
    }
  }

  // 2) Organization cell (investor + consultant) — overlay only when customized vs native sample text
  const orgCell = tb.cells.org;
  if (orgCell) {
    const inv = String(inp.investor || '').trim();
    const con = String(inp.consultant || '').trim();
    const invChanged = Boolean(inv) && normCmp(inv) !== normCmp(DEFAULT_ORG1);
    const conChanged = Boolean(con) && normCmp(con) !== normCmp(DEFAULT_ORG2);
    if (invChanged || conChanged) {
      overlayG.appendChild(
        createSvgEl('rect', {
          x: orgCell.x.toFixed(2),
          y: orgCell.y.toFixed(2),
          width: orgCell.w.toFixed(2),
          height: orgCell.h.toFixed(2),
          fill: '#ffffff',
          stroke: 'none',
          'data-tb-mask': 'org',
        })
      );
      const line1 = (inv || DEFAULT_ORG1).toLocaleUpperCase('vi-VN');
      const line2 = (con || DEFAULT_ORG2).toLocaleUpperCase('vi-VN');
      const topHalf = { x: orgCell.x, y: orgCell.y + 1.0, w: orgCell.w, h: orgCell.h * 0.48 };
      const botHalf = { x: orgCell.x, y: orgCell.y + orgCell.h * 0.48, w: orgCell.w, h: orgCell.h * 0.48 };
      const orgFs = tb.type === 'B' ? 9.2 : 8.0;
      appendFittedCellText(overlayG, topHalf, line1, {
        field: 'investor',
        baseFs: orgFs,
        minSingleFs: 4.5,
        bold: false,
        padX: 2.5,
        allowWrap: false,
      });
      appendFittedCellText(overlayG, botHalf, line2, {
        field: 'consultant',
        baseFs: orgFs,
        minSingleFs: 4.5,
        bold: true,
        padX: 2.5,
        allowWrap: false,
      });
    }
  }

  // 3) Design Year / Date cell ("Tháng 1/<year>" on Type A, "1/<year>" on Type B) when changed from 2026
  const yrCell = tb.cells.design_year;
  if (yrCell) {
    const rawYr = String(inp.design_year || '').trim();
    const mYr = rawYr.match(/\d{4}/);
    const yr = mYr ? mYr[0] : rawYr;
    if (yr && yr !== '2026') {
      overlayG.appendChild(
        createSvgEl('rect', {
          x: yrCell.x.toFixed(2),
          y: yrCell.y.toFixed(2),
          width: yrCell.w.toFixed(2),
          height: yrCell.h.toFixed(2),
          fill: '#ffffff',
          stroke: 'none',
          'data-tb-mask': 'design_year',
        })
      );
      const prefix = yrCell.prefix || (tb.type === 'B' ? '1/' : 'Tháng 1/');
      appendFittedCellText(overlayG, yrCell, `${prefix}${yr}`, {
        field: 'design_year',
        baseFs: yrCell.font_size || roleFs,
        minSingleFs: 5.0,
        bold: false,
        padX: 2.0,
        allowWrap: false,
      });
    }
  }

  return true;
}

/**
 * Serialize overlay into an SVG string (used by browser-only static jsPDF fallback).
 */
export async function applyTitleBlockOverlayToSvgString(svgStr, sheetId, inputs) {
  if (typeof DOMParser === 'undefined' || !svgStr || !svgStr.includes('<svg')) return svgStr;
  const doc = new DOMParser().parseFromString(svgStr, 'image/svg+xml');
  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') return svgStr;
  await applyTitleBlockOverlay(svgEl, sheetId, inputs);
  return new XMLSerializer().serializeToString(svgEl);
}

if (typeof window !== 'undefined') {
  window.__SCAD_TB_OVERLAY__ = {
    getMeta: getTitleBlockMetaSync,
    preload: preloadTitleBlockManifest,
  };
}
