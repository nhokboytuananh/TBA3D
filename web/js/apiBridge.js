/**
 * SubstationCAD 3D — Dual-Mode Engineering API Bridge
 *   - Local FastAPI Mode (http://127.0.0.1:8765): talks natively to Python FastAPI backend.
 *   - Static / Netlify Mode (*.netlify.app): runs the EXACT SAME Python EVN engine +
 *     lossless Word templates right inside the browser via Pyodide WebAssembly, plus
 *     high-DPI A3 Vector/Canvas PDF via jsPDF and browser PDF parsing via pdf.js!
 */

const PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
const JSPDF_CDN = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';
const PDFJS_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';

let mode = null; // 'fastapi' | 'pyodide'
let pyodideInstance = null;
let pyodideReadyPromise = null;
const loadedPyFeatures = new Set();
const fetchedFiles = new Set();

function setOverlayProgress(show, title = '', detail = '', pct = null) {
  if (typeof window !== 'undefined' && window.EvnLoader) {
    if (!show) {
      window.EvnLoader.hide();
    } else {
      window.EvnLoader.show(title || 'Đang khởi động lõi tính toán điện EVN...', detail || '', pct);
    }
    return;
  }
  const el = document.getElementById('evnGlobalLoader');
  if (!el) return;
  if (!show) {
    el.classList.add('hidden');
    return;
  }
  const tEl = document.getElementById('evnLoaderTitle');
  const dEl = document.getElementById('evnLoaderDetail');
  if (tEl && title) tEl.textContent = title;
  if (dEl) dEl.textContent = detail || '';
  el.classList.remove('hidden');
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Không tải được thư viện: ' + src));
    document.head.appendChild(s);
  });
}

async function detectBackendMode() {
  if (mode) return mode;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1800);
    const resp = await fetch('/api/catalog', { signal: ctrl.signal });
    clearTimeout(t);
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (resp.ok && ct.includes('application/json')) {
      mode = 'fastapi';
      return mode;
    }
  } catch (_) {
    // Fall through to static Pyodide mode
  }
  mode = 'pyodide';
  return mode;
}

async function fetchToVfs(py, urlPath, vfsPath, binary = false) {
  if (fetchedFiles.has(vfsPath)) return;
  const bust = urlPath.includes('?') ? '&' : '?';
  const ver = (typeof window !== 'undefined' && window.__SCAD_BUILD__?.commit) || '20261218_v25';
  const resp = await fetch(`${urlPath}${bust}v=${encodeURIComponent(ver)}`, { cache: 'no-store' });
  if (!resp.ok) throw new Error(`Thiếu tài nguyên tĩnh ${urlPath} (HTTP ${resp.status})`);
  const dir = vfsPath.slice(0, vfsPath.lastIndexOf('/'));
  if (dir) {
    py.FS.mkdirTree(dir);
  }
  if (binary) {
    const buf = new Uint8Array(await resp.arrayBuffer());
    py.FS.writeFile(vfsPath, buf);
  } else {
    const txt = await resp.text();
    py.FS.writeFile(vfsPath, txt);
  }
  fetchedFiles.add(vfsPath);
}

async function ensurePyodideCore() {
  if (pyodideInstance) return pyodideInstance;
  if (!pyodideReadyPromise) {
    pyodideReadyPromise = (async () => {
      setOverlayProgress(
        true,
        'Đang khởi động lõi tính toán điện EVN (Pyodide WebAssembly)...',
        'Chạy trực tiếp trên trình duyệt (Netlify Cloud), lần đầu mất khoảng 3–5 giây và được lưu đệm cho các lần sau.'
      );
      await loadScriptOnce(PYODIDE_INDEX + 'pyodide.js');
      const py = await window.loadPyodide({ indexURL: PYODIDE_INDEX });
      py.FS.mkdirTree('/app/engine/norms');
      py.FS.mkdirTree('/app/engine/wages');
      py.FS.mkdirTree('/app/templates');

      await Promise.all([
        fetchToVfs(py, '/py/engine/__init__.py', '/app/engine/__init__.py'),
        fetchToVfs(py, '/py/engine/norms_loader.py', '/app/engine/norms_loader.py'),
        fetchToVfs(py, '/py/engine/norms/registry.json', '/app/engine/norms/registry.json'),
        fetchToVfs(py, '/py/engine/norms/tt38_2026_v1.json', '/app/engine/norms/tt38_2026_v1.json'),
        fetchToVfs(py, '/py/engine/norms/tt12_2021_legacy.json', '/app/engine/norms/tt12_2021_legacy.json'),
        fetchToVfs(py, '/py/engine/sample_drawings_catalog.json', '/app/engine/sample_drawings_catalog.json'),
        fetchToVfs(py, '/py/engine/sample_drawings.py', '/app/engine/sample_drawings.py'),
        fetchToVfs(py, '/py/engine/wages/registry.json', '/app/engine/wages/registry.json'),
        fetchToVfs(py, '/py/engine/wages/qn_2026_cv4895.json', '/app/engine/wages/qn_2026_cv4895.json'),
        fetchToVfs(py, '/py/engine/wages_loader.py', '/app/engine/wages_loader.py'),
        fetchToVfs(py, '/py/engine/wage_data.py', '/app/engine/wage_data.py'),
        fetchToVfs(py, '/py/engine/legal_registry.py', '/app/engine/legal_registry.py'),
        fetchToVfs(py, '/py/engine/data_dm38_loader.py', '/app/engine/data_dm38_loader.py'),
        fetchToVfs(py, '/py/engine/norms/dm38_sources_meta.json', '/app/engine/norms/dm38_sources_meta.json'),
        fetchToVfs(py, '/py/engine/norms/dm38_reference_data.json', '/app/engine/norms/dm38_reference_data.json'),
        fetchToVfs(py, '/py/engine/preflight_validator.py', '/app/engine/preflight_validator.py'),
        fetchToVfs(py, '/py/engine/survey_cost.py', '/app/engine/survey_cost.py'),
        fetchToVfs(py, '/py/engine/catalog.py', '/app/engine/catalog.py'),
        fetchToVfs(py, '/py/engine/calculator.py', '/app/engine/calculator.py'),
      ]);

      // Merge any custom norm packs imported via Excel template in static/Netlify browser storage
      try {
        const rawCustom = localStorage.getItem('scad_custom_norms_v1');
        if (rawCustom) {
          const store = JSON.parse(rawCustom);
          if (store && store.packs && Array.isArray(store.order) && store.order.length > 0) {
            const reg = JSON.parse(py.FS.readFile('/app/engine/norms/registry.json', { encoding: 'utf8' }));
            const origDefault = reg.default_version;
            const prevVersions = (reg.versions || []).map((v) => ({
              ...v,
              is_latest: false,
              status: v.id === origDefault && v.status === 'active' ? 'previous' : v.status,
            }));
            const customEntries = [];
            for (const vid of store.order) {
              const pack = store.packs[vid];
              if (!pack || !pack.meta) continue;
              const fname = `${vid}.json`;
              py.FS.writeFile(`/app/engine/norms/${fname}`, JSON.stringify(pack));
              const m = pack.meta;
              customEntries.push({
                id: vid,
                label: m.label || vid,
                short_doc: m.short_doc || m.doc_no || vid,
                doc_no: m.doc_no || '',
                issued_date: m.issued_date || '',
                effective_date: m.effective_date || '',
                updated_date: m.updated_date || '',
                status: 'previous',
                is_latest: false,
                file: fname,
              });
            }
            if (customEntries.length > 0) {
              customEntries[0].status = 'active';
              customEntries[0].is_latest = true;
              const seenIds = new Set(customEntries.map((e) => e.id));
              reg.versions = [...customEntries, ...prevVersions.filter((v) => !seenIds.has(v.id))];
              reg.default_version = customEntries[0].id;
              py.FS.writeFile('/app/engine/norms/registry.json', JSON.stringify(reg));
            }
          }
        }
      } catch (mergeErr) {
        console.warn('Custom norms merge skipped:', mergeErr);
      }

      await py.runPythonAsync(`
import sys, json
if '/app' not in sys.path:
    sys.path.insert(0, '/app')
from engine.catalog import (
    PROJECT_PRESETS, MBA_CATALOG, POLE_SPECS,
    POLE_CAP_CATALOG, APPROACH_WIRE_CATALOG,
    CROSSARM_CATALOG, FOUNDATION_CATALOG, GROUNDING_CATALOG,
)
from engine.calculator import calculate_substation
from engine.wage_data import get_wage_catalog_payload

def _api_catalog_json():
    return json.dumps({
        "presets": PROJECT_PRESETS,
        "mba_kvas": sorted(MBA_CATALOG.keys()),
        "pole_specs": POLE_SPECS,
        "pole_caps": POLE_CAP_CATALOG,
        "approach_wires": APPROACH_WIRE_CATALOG,
        "crossarms": CROSSARM_CATALOG,
        "foundations": FOUNDATION_CATALOG,
        "groundings": GROUNDING_CATALOG,
        "wage_catalog": get_wage_catalog_payload(),
    }, ensure_ascii=False)

def _api_calculate_json(params_json):
    params = json.loads(params_json)
    return json.dumps(calculate_substation(params), ensure_ascii=False)
`);
      pyodideInstance = py;
      setOverlayProgress(false);
      return py;
    })().catch((err) => {
      setOverlayProgress(false);
      pyodideReadyPromise = null;
      throw err;
    });
  }
  return pyodideReadyPromise;
}

async function ensurePyFeature(feature, onStatus) {
  const py = await ensurePyodideCore();
  if (loadedPyFeatures.has(feature)) return py;

  if (feature === 'excel') {
    onStatus?.('Đang nạp thư viện Excel (openpyxl) lần đầu (~2 giây)...');
    await py.loadPackage('micropip');
    await py.runPythonAsync(`import micropip\nawait micropip.install("openpyxl")`);
    await Promise.all([
      fetchToVfs(py, '/py/engine/xlsx_cache.py', '/app/engine/xlsx_cache.py'),
      fetchToVfs(py, '/py/engine/dxf_r2010_tpl.py', '/app/engine/dxf_r2010_tpl.py'),
      fetchToVfs(py, '/py/engine/svg_dxf.py', '/app/engine/svg_dxf.py'),
      fetchToVfs(py, '/py/engine/exporters.py', '/app/engine/exporters.py'),
      fetchToVfs(py, '/py/engine/norms_excel.py', '/app/engine/norms_excel.py'),
    ]);
  } else if (feature === 'docx') {
    onStatus?.('Đang nạp thư viện Word (lxml + python-docx) & 02 file mẫu EVNCPC (~3 giây)...');
    await py.loadPackage(['micropip', 'lxml']);
    await py.runPythonAsync(`import micropip\nawait micropip.install("python-docx")`);
    await Promise.all([
      fetchToVfs(py, '/py/engine/docx_bcktkt.py', '/app/engine/docx_bcktkt.py'),
      fetchToVfs(py, '/py/engine/docx_load_profile.py', '/app/engine/docx_load_profile.py'),
      fetchToVfs(py, '/py/engine/dxf_r2010_tpl.py', '/app/engine/dxf_r2010_tpl.py'),
      fetchToVfs(py, '/py/engine/svg_dxf.py', '/app/engine/svg_dxf.py'),
      fetchToVfs(py, '/py/engine/exporters.py', '/app/engine/exporters.py'),
      fetchToVfs(py, '/py/templates/template_TM1_GiaiPhapKyThuat.docx', '/app/templates/template_TM1_GiaiPhapKyThuat.docx', true),
      fetchToVfs(py, '/py/templates/template_TM2_TCXD.docx', '/app/templates/template_TM2_TCXD.docx', true),
    ]);
  } else if (feature === 'dxf') {
    await Promise.all([
      fetchToVfs(py, '/py/engine/dxf_r2010_tpl.py', '/app/engine/dxf_r2010_tpl.py'),
      fetchToVfs(py, '/py/engine/svg_dxf.py', '/app/engine/svg_dxf.py'),
      fetchToVfs(py, '/py/engine/exporters.py', '/app/engine/exporters.py'),
    ]);
  } else if (feature === 'parsers') {
    await fetchToVfs(py, '/py/engine/parsers.py', '/app/engine/parsers.py');
  } else if (feature === 'xlrd') {
    onStatus?.('Đang nạp thư viện đọc Excel .xls (xlrd)...');
    await py.loadPackage('micropip');
    await py.runPythonAsync(`import micropip\nawait micropip.install("xlrd")`);
  }

  await py.runPythonAsync('import importlib; importlib.invalidate_caches()');
  loadedPyFeatures.add(feature);
  return py;
}

// ---------------------------------------------------------------------------
// Public API used by web/js/main.js
// ---------------------------------------------------------------------------
export async function apiGetCatalog() {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/catalog');
    if (!resp.ok) throw new Error('Không tải được danh mục EVN');
    return resp.json();
  }
  const py = await ensurePyodideCore();
  const out = py.globals.get('_api_catalog_json')();
  return JSON.parse(out);
}

export async function apiCalculate(params) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!resp.ok) throw new Error('Lỗi tính toán từ backend');
    return resp.json();
  }
  const py = await ensurePyodideCore();
  const fn = py.globals.get('_api_calculate_json');
  return JSON.parse(fn(JSON.stringify(params)));
}

export async function apiExportBinary(endpoint, params, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (resp.status === 422) {
      let report = null;
      try { report = await resp.json(); } catch (_) {}
      const err = new Error(report?.detail || 'Dữ liệu chưa hợp lệ để xuất file.');
      err.preflightReport = report;
      err.status = 422;
      throw err;
    }
    if (!resp.ok) throw new Error('Lỗi xuất file từ server!');
    return resp.blob();
  }

  // Static Netlify Pyodide export
  let mime = 'application/octet-stream';
  let pyExpr = '';
  let part = 'tm1';

  if (endpoint.startsWith('/api/export/excel')) {
    const py = await ensurePyFeature('excel', onStatus);
    mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    py.globals.set('_req_params_json', JSON.stringify(params));
    pyExpr = `
import json
from engine.calculator import calculate_substation
from engine.exporters import export_excel_bytes
bytes(export_excel_bytes(calculate_substation(json.loads(_req_params_json))))
`;
    const pyBytes = await py.runPythonAsync(pyExpr);
    const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
    pyBytes.destroy();
    return new Blob([jsU8], { type: mime });
  }

  if (endpoint.startsWith('/api/export/docx')) {
    const url = new URL(endpoint, window.location.origin);
    part = (url.searchParams.get('part') || 'tm1').toLowerCase();
    const py = await ensurePyFeature('docx', onStatus);
    mime = part === 'zip'
      ? 'application/zip'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    py.globals.set('_req_params_json', JSON.stringify(params));
    py.globals.set('_req_docx_part', part);
    pyExpr = `
import json
from engine.calculator import calculate_substation
from engine.exporters import export_docx_bytes
bytes(export_docx_bytes(calculate_substation(json.loads(_req_params_json)), part=_req_docx_part))
`;
    const pyBytes = await py.runPythonAsync(pyExpr);
    const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
    pyBytes.destroy();
    return new Blob([jsU8], { type: mime });
  }

  if (endpoint.startsWith('/api/export/dxf')) {
    const py = await ensurePyFeature('dxf', onStatus);
    mime = 'application/dxf';
    py.globals.set('_req_params_json', JSON.stringify(params));
    pyExpr = `
import json
from engine.calculator import calculate_substation
from engine.exporters import export_dxf_bytes
bytes(export_dxf_bytes(calculate_substation(json.loads(_req_params_json))))
`;
    const pyBytes = await py.runPythonAsync(pyExpr);
    const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
    pyBytes.destroy();
    return new Blob([jsU8], { type: mime });
  }

  throw new Error('Không hỗ trợ endpoint: ' + endpoint);
}

async function svgStringToCanvasDataUrl(svgStr, widthPx = 3508, heightPx = 2480) {
  let cleanSvg = svgStr;
  if (!/xmlns=/.test(cleanSvg)) {
    cleanSvg = cleanSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  // Ensure explicit pixel dimensions on root <svg> so Image() rasterizes reliably in all browsers
  cleanSvg = cleanSvg.replace(/<svg\b([^>]*)>/, (m, attrs) => {
    let a = attrs.replace(/\bwidth="[^"]*"/g, '').replace(/\bheight="[^"]*"/g, '');
    return `<svg${a} width="${widthPx}" height="${heightPx}">`;
  });
  const svgBlob = new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = (e) => reject(new Error('Lỗi rasterize SVG sang PDF'));
      im.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function apiExportDxfDrawings(svgs, params, filename, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/export/dxf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ svgs, params, filename }),
    });
    if (resp.status === 422) {
      let report = null;
      try { report = await resp.json(); } catch (_) {}
      const err = new Error(report?.detail || 'Dữ liệu chưa hợp lệ để xuất DXF.');
      err.preflightReport = report;
      err.status = 422;
      throw err;
    }
    if (!resp.ok) throw new Error('Lỗi xuất file DXF từ server!');
    return resp.blob();
  }
  const py = await ensurePyFeature('dxf', onStatus);
  onStatus?.(`Đang biên dịch ${svgs.length} bản vẽ CAD A3 sang AutoCAD (.dxf)...`);
  py.globals.set('_req_params_json', JSON.stringify(params));
  py.globals.set('_req_svgs_json', JSON.stringify(svgs));
  const pyExpr = `
import json
from engine.calculator import calculate_substation
from engine.exporters import export_dxf_bytes
bytes(export_dxf_bytes(calculate_substation(json.loads(_req_params_json)), svg_pages=json.loads(_req_svgs_json)))
`;
  const pyBytes = await py.runPythonAsync(pyExpr);
  const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
  pyBytes.destroy();
  return new Blob([jsU8], { type: 'application/dxf' });
}

export async function apiExportPdfDrawings(svgs, filename, title, onStatus, pageSize = 'a3', titleblockInputs = null, params = null) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const bodyObj = { svgs, filename, title, page_size: pageSize, titleblock_inputs: titleblockInputs };
    if (params && typeof params === 'object') bodyObj.params = params;
    const resp = await fetch('/api/export/pdf-drawings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
    });
    if (resp.status === 422) {
      let report = null;
      try { report = await resp.json(); } catch (_) {}
      const err = new Error(report?.detail || 'Dữ liệu chưa hợp lệ để xuất PDF.');
      err.preflightReport = report;
      err.status = 422;
      throw err;
    }
    if (!resp.ok) throw new Error('Lỗi xuất file PDF!');
    return resp.blob();
  }

  const isA4 = String(pageSize || 'a3').toLowerCase() === 'a4';
  const fmt = isA4 ? 'a4' : 'a3';
  const pgW = isA4 ? 297 : 420;
  const pgH = isA4 ? 210 : 297;
  const marginMm = isA4 ? 8 : 5;
  const pxW = isA4 ? 2480 : 3508;
  const pxH = isA4 ? 1754 : 2480;

  onStatus?.(`Đang kết xuất ${svgs.length} trang PDF khổ ${fmt.toUpperCase()} ngang trực tiếp trên trình duyệt...`);
  await loadScriptOnce(JSPDF_CDN);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: fmt, compress: true });
  pdf.setProperties({ title: title || 'Ho so ky thuat TBA', creator: 'SubstationCAD 3D — EVNCPC' });

  const availW = pgW - marginMm * 2;
  const availH = pgH - marginMm * 2;
  const imgRatio = pxW / pxH;
  let drawW = availW;
  let drawH = drawW / imgRatio;
  if (drawH > availH) {
    drawH = availH;
    drawW = drawH * imgRatio;
  }
  const offX = (pgW - drawW) / 2;
  const offY = (pgH - drawH) / 2;

  const { fetchSampleSvg } = await import('./sampleSvgLoader.js');
  const { applyTitleBlockOverlayToSvgString } = await import('./sampleTitleBlockOverlay.js');
  for (let i = 0; i < svgs.length; i++) {
    if (i > 0) pdf.addPage(fmt, 'landscape');
    onStatus?.(`Đang kết xuất trang ${i + 1}/${svgs.length}...`);
    let svgItem = svgs[i];
    if (svgItem && typeof svgItem === 'object' && svgItem.sample_id) {
      const rawSample = await fetchSampleSvg(svgItem.sample_id);
      svgItem = await applyTitleBlockOverlayToSvgString(rawSample, svgItem.sample_id, svgItem.titleblock_inputs || titleblockInputs);
    }
    const dataUrl = await svgStringToCanvasDataUrl(svgItem, pxW, pxH);
    pdf.addImage(dataUrl, 'PNG', offX, offY, drawW, drawH, undefined, 'FAST');
  }
  return pdf.output('blob');
}

async function svgStringToPngDataUrl(svgStr, widthPx = 1800, heightPx = 1052) {
  let cleanSvg = svgStr;
  if (!/xmlns=/.test(cleanSvg)) {
    cleanSvg = cleanSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  cleanSvg = cleanSvg.replace(/<svg\b([^>]*)>/, (m, attrs) => {
    let a = attrs.replace(/\bwidth="[^"]*"/g, '').replace(/\bheight="[^"]*"/g, '');
    return `<svg${a} width="${widthPx}" height="${heightPx}">`;
  });
  const svgBlob = new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Lỗi chuyển SVG biểu đồ sang PNG'));
      im.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function apiExportLoadProfileDocx(params, chartMainSvg, chartTrialSvg, onStatus) {
  onStatus?.('Đang kết xuất biểu đồ 300 DPI & lập bộ Word Mẫu M-04 + Bảng kê + Biểu đồ phụ tải...');
  const [mainDataUrl, trialDataUrl] = await Promise.all([
    chartMainSvg ? svgStringToPngDataUrl(chartMainSvg) : Promise.resolve(''),
    chartTrialSvg ? svgStringToPngDataUrl(chartTrialSvg) : Promise.resolve(''),
  ]);

  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/export/load-profile-docx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        params,
        chart_main_png_b64: mainDataUrl,
        chart_trial_png_b64: trialDataUrl,
      }),
    });
    if (!resp.ok) throw new Error('Lỗi xuất file Word Biểu đồ phụ tải!');
    return resp.blob();
  }

  // Static Netlify Pyodide mode
  const py = await ensurePyFeature('docx', onStatus);
  py.globals.set('_lp_params_json', JSON.stringify(params));
  py.globals.set('_lp_main_b64', mainDataUrl);
  py.globals.set('_lp_trial_b64', trialDataUrl);
  const pyBytes = await py.runPythonAsync(`
import json, base64
from engine.calculator import calculate_substation
from engine.exporters import export_load_profile_docx_bytes
png_m = base64.b64decode(_lp_main_b64.split(',')[-1]) if _lp_main_b64 else None
png_t = base64.b64decode(_lp_trial_b64.split(',')[-1]) if _lp_trial_b64 else None
bytes(export_load_profile_docx_bytes(calculate_substation(json.loads(_lp_params_json)), chart_main_png=png_m, chart_trial_png=png_t))
`);
  const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
  pyBytes.destroy();
  return new Blob([jsU8], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

export async function apiImportFile(file, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const fd = new FormData();
    fd.append('file', file);
    const r = await fetch('/api/import-file', { method: 'POST', body: fd });
    if (!r.ok) {
      const err = await r.json().catch(() => ({ detail: 'Lỗi đọc file' }));
      throw new Error(err.detail || 'Lỗi đọc file');
    }
    return r.json();
  }

  const name = (file.name || 'file').toLowerCase();
  const py = await ensurePyFeature('parsers', onStatus);

  if (name.endsWith('.pdf')) {
    onStatus?.('Đang đọc nội dung PDF bằng pdf.js trên trình duyệt...');
    const pdfjsLib = await import(PDFJS_CDN);
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    const arrBuf = await file.arrayBuffer();
    const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrBuf) }).promise;
    const total = pdfDoc.numPages;
    const extractRange = async (start, end) => {
      const chunks = [];
      for (let p = start; p <= end; p++) {
        const page = await pdfDoc.getPage(p);
        const tc = await page.getTextContent();
        chunks.push(tc.items.map((it) => it.str).join(' '));
      }
      return chunks.join('\n');
    };
    const front = await extractRange(1, Math.min(total, 30));
    const tail = total > 30 ? await extractRange(Math.max(31, total - 29), total) : '';
    py.globals.set('_pdf_front', front);
    py.globals.set('_pdf_tail', tail);
    py.globals.set('_pdf_name', file.name || 'uploaded.pdf');
    const outJson = await py.runPythonAsync(`
import json
from engine.parsers import parse_pdf_text
from engine.calculator import calculate_substation
json.dumps(calculate_substation(parse_pdf_text(_pdf_front, _pdf_tail, _pdf_name)), ensure_ascii=False)
`);
    return JSON.parse(outJson);
  }

  if (name.endsWith('.xlsx')) {
    await ensurePyFeature('excel', onStatus);
  } else if (name.endsWith('.xls')) {
    await ensurePyFeature('xlrd', onStatus);
  } else if (name.endsWith('.docx')) {
    await ensurePyFeature('docx', onStatus);
  } else if (!name.endsWith('.json')) {
    throw new Error('Chỉ hỗ trợ định dạng .pdf, .xlsx, .xls, .docx hoặc .json');
  }

  const u8 = new Uint8Array(await file.arrayBuffer());
  py.globals.set('_upload_bytes', u8);
  py.globals.set('_upload_name', file.name || 'uploaded');
  const outJson = await py.runPythonAsync(`
import json
from engine.parsers import parse_xlsx_bytes, parse_xls_bytes, parse_docx_bytes, parse_json_bytes
from engine.calculator import calculate_substation

raw = bytes(_upload_bytes.to_py())
nm = _upload_name.lower()
if nm.endswith('.xlsx'):
    p = parse_xlsx_bytes(raw, _upload_name)
elif nm.endswith('.xls'):
    p = parse_xls_bytes(raw, _upload_name)
elif nm.endswith('.docx'):
    p = parse_docx_bytes(raw, _upload_name)
else:
    p = parse_json_bytes(raw)
json.dumps(calculate_substation(p), ensure_ascii=False)
`);
  return JSON.parse(outJson);
}

// ---------------------------------------------------------------------------
// Norm Template Excel Export / Strict Preview-Diff / Commit New Version
// ---------------------------------------------------------------------------
let _pendingPyNormCandidate = null;

export async function apiExportNormTemplate(versionId, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const q = versionId ? `?version_id=${encodeURIComponent(versionId)}` : '';
    const resp = await fetch(`/api/norms/export-template${q}`);
    if (!resp.ok) throw new Error('Không xuất được file định mức mẫu (.xlsx)');
    return resp.blob();
  }
  const py = await ensurePyFeature('excel', onStatus);
  py.globals.set('_norm_exp_vid', versionId || '');
  const pyBytes = await py.runPythonAsync(`
from engine.norms_excel import export_norm_template_bytes
bytes(export_norm_template_bytes(_norm_exp_vid or None))
`);
  const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
  pyBytes.destroy();
  return new Blob([jsU8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export async function apiPreviewNormExcel(file, baseVersionId, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const fd = new FormData();
    fd.append('file', file);
    if (baseVersionId) fd.append('base_version_id', baseVersionId);
    const resp = await fetch('/api/norms/preview-excel', { method: 'POST', body: fd });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ detail: 'Lỗi kiểm tra file định mức mẫu' }));
      return { ok: false, errors: [err.detail || 'Lỗi kiểm tra file định mức mẫu'] };
    }
    return resp.json();
  }

  const name = (file.name || '').toLowerCase();
  if (!name.endsWith('.xlsx')) {
    return { ok: false, errors: ['Chỉ chấp nhận file định mức mẫu chuẩn định dạng .xlsx.'] };
  }
  const py = await ensurePyFeature('excel', onStatus);
  const u8 = new Uint8Array(await file.arrayBuffer());
  py.globals.set('_norm_upload_bytes', u8);
  py.globals.set('_norm_base_vid', baseVersionId || '');
  const outJson = await py.runPythonAsync(`
import json
from engine.norms_excel import parse_and_validate_norm_excel
raw = bytes(_norm_upload_bytes.to_py())
json.dumps(parse_and_validate_norm_excel(raw, base_version_id=_norm_base_vid or None), ensure_ascii=False)
`);
  const res = JSON.parse(outJson);
  if (res.ok && res.candidate_pack) {
    _pendingPyNormCandidate = {
      pack: res.candidate_pack,
      diffCount: res.diff_count || 0,
    };
    const token = 'py_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    res.commit_token = token;
    _pendingPyNormCandidate.token = token;
    delete res.candidate_pack;
  }
  return res;
}

export async function apiCommitNormPack(commitToken, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/norms/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commit_token: commitToken }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ detail: 'Không lưu được phiên bản định mức mới' }));
      throw new Error(err.detail || 'Không lưu được phiên bản định mức mới');
    }
    return resp.json();
  }

  if (!_pendingPyNormCandidate || _pendingPyNormCandidate.token !== commitToken) {
    throw new Error('Phiên đối chiếu đã hết hạn. Vui lòng chọn lại file Excel mẫu.');
  }
  const { pack, diffCount } = _pendingPyNormCandidate;
  const vid = pack.meta.id;
  onStatus?.(`Đang lưu phiên bản định mức ${vid} vào bộ nhớ trình duyệt...`);

  let store = { order: [], packs: {} };
  try {
    const existing = localStorage.getItem('scad_custom_norms_v1');
    if (existing) store = JSON.parse(existing) || store;
  } catch (_) {}
  store.packs = store.packs || {};
  store.order = [vid, ...(store.order || []).filter((id) => id !== vid)];
  store.packs[vid] = pack;
  localStorage.setItem('scad_custom_norms_v1', JSON.stringify(store));

  const py = await ensurePyodideCore();
  py.globals.set('_commit_pack_json', JSON.stringify(pack));
  py.globals.set('_commit_diff_cnt', diffCount);
  const metaJson = await py.runPythonAsync(`
import json
from engine import norms_loader
pack = json.loads(_commit_pack_json)
meta = norms_loader.save_norm_pack_to_disk(pack, diff_count=int(_commit_diff_cnt))
json.dumps(meta, ensure_ascii=False)
`);
  _pendingPyNormCandidate = null;
  return { ok: true, norm_meta: JSON.parse(metaJson), storage: 'browser' };
}

// ---------------------------------------------------------------------------
// v2.18.0: Preflight validation (Mục 1), Legal registry (Mục 4),
//          Excel/Word Preview (Mục 5), Wage Excel Template/Import
// ---------------------------------------------------------------------------
export async function apiValidateExport(params, exportKind = 'excel') {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/validate-export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params, export_kind: exportKind }),
    });
    if (!resp.ok) throw new Error('Lỗi kiểm tra dữ liệu trước xuất.');
    return resp.json();
  }
  const py = await ensurePyodideCore();
  py.globals.set('_val_params_json', JSON.stringify(params || {}));
  py.globals.set('_val_kind', exportKind);
  const out = await py.runPythonAsync(`
import json
from engine.calculator import calculate_substation
from engine.preflight_validator import validate_before_export
_p = json.loads(_val_params_json)
_r = calculate_substation(_p)
json.dumps(validate_before_export(_p, _r, export_kind=_val_kind), ensure_ascii=False)
`);
  return JSON.parse(out);
}

export async function apiGetDm38Reference() {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/dm38/reference');
    if (!resp.ok) throw new Error('Không tải được dữ liệu đối chiếu DATA-DM38-2026.');
    return resp.json();
  }
  const py = await ensurePyodideCore();
  const out = await py.runPythonAsync(`
import json
from engine.data_dm38_loader import load_dm38_reference_payload
json.dumps(load_dm38_reference_payload(), ensure_ascii=False)
`);
  return JSON.parse(out);
}

export async function apiGetLegalRegistry() {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/legal/registry');
    if (!resp.ok) throw new Error('Không tải được danh mục căn cứ pháp lý.');
    return resp.json();
  }
  const py = await ensurePyodideCore();
  const out = await py.runPythonAsync(`
import json
from engine.legal_registry import get_legal_registry
json.dumps({"ok": True, "documents": get_legal_registry()}, ensure_ascii=False)
`);
  return JSON.parse(out);
}

export async function apiPreviewExcel(params, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch('/api/preview/excel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (resp.status === 422) {
      const report = await resp.json().catch(() => null);
      const err = new Error(report?.detail || 'Dữ liệu chưa hợp lệ để xem trước Excel.');
      err.preflightReport = report;
      err.status = 422;
      throw err;
    }
    if (!resp.ok) throw new Error('Lỗi tạo bản xem trước Excel.');
    return resp.json();
  }
  const py = await ensurePyFeature('excel', onStatus);
  await fetchToVfs(py, '/py/engine/preview_builder.py', '/app/engine/preview_builder.py');
  py.globals.set('_pv_params_json', JSON.stringify(params || {}));
  const out = await py.runPythonAsync(`
import json
from engine.calculator import calculate_substation
from engine.preflight_validator import validate_before_export
from engine.exporters import export_excel_bytes
from engine.preview_builder import build_excel_preview
_p = json.loads(_pv_params_json)
_r = calculate_substation(_p)
_rep = validate_before_export(_p, _r, export_kind="excel")
if not _rep["ok"]:
    json.dumps(_rep, ensure_ascii=False)
else:
    _pv = build_excel_preview(_r, export_excel_bytes(_r))
    _pv["warnings"] = _rep["warnings"]
    _pv["legal_status"] = _rep["legal_status"]
    json.dumps(_pv, ensure_ascii=False)
`);
  const parsed = JSON.parse(out);
  if (!parsed.ok) {
    const err = new Error(parsed.detail || 'Dữ liệu chưa hợp lệ.');
    err.preflightReport = parsed;
    err.status = 422;
    throw err;
  }
  return parsed;
}

export async function apiPreviewDocx(params, part = 'tm1', onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch(`/api/preview/docx?part=${encodeURIComponent(part)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (resp.status === 422) {
      const report = await resp.json().catch(() => null);
      const err = new Error(report?.detail || 'Dữ liệu chưa hợp lệ để xem trước Word.');
      err.preflightReport = report;
      err.status = 422;
      throw err;
    }
    if (!resp.ok) throw new Error('Lỗi tạo bản xem trước Word.');
    return resp.json();
  }
  const py = await ensurePyFeature('docx', onStatus);
  await fetchToVfs(py, '/py/engine/preview_builder.py', '/app/engine/preview_builder.py');
  py.globals.set('_pv_params_json', JSON.stringify(params || {}));
  py.globals.set('_pv_part', part);
  const out = await py.runPythonAsync(`
import json
from engine.calculator import calculate_substation
from engine.preflight_validator import validate_before_export
from engine.exporters import export_docx_bytes
from engine.preview_builder import build_docx_preview
_p = json.loads(_pv_params_json)
_r = calculate_substation(_p)
_rep = validate_before_export(_p, _r, export_kind=f"word_{_pv_part}")
if not _rep["ok"]:
    json.dumps(_rep, ensure_ascii=False)
else:
    _pv = build_docx_preview(_r, export_docx_bytes(_r, part=_pv_part), part=_pv_part)
    _pv["warnings"] = _rep["warnings"]
    _pv["legal_status"] = _rep["legal_status"]
    json.dumps(_pv, ensure_ascii=False)
`);
  const parsed = JSON.parse(out);
  if (!parsed.ok) {
    const err = new Error(parsed.detail || 'Dữ liệu chưa hợp lệ.');
    err.preflightReport = parsed;
    err.status = 422;
    throw err;
  }
  return parsed;
}

export async function apiDownloadWageExcelTemplate(year = 2026, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const resp = await fetch(`/api/wages/export-template?year=${encodeURIComponent(year)}`);
    if (!resp.ok) throw new Error('Không tải được file Excel mẫu bảng lương.');
    return resp.blob();
  }
  const py = await ensurePyFeature('excel', onStatus);
  await fetchToVfs(py, '/py/engine/wages_excel.py', '/app/engine/wages_excel.py');
  py.globals.set('_wt_year', Number(year) || 2026);
  const pyBytes = await py.runPythonAsync(`
from engine.wages_excel import export_wage_template_excel_bytes
bytes(export_wage_template_excel_bytes(year_hint=int(_wt_year)))
`);
  const jsU8 = new Uint8Array(pyBytes.toJs({ create_proxies: false }));
  pyBytes.destroy();
  return new Blob([jsU8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export async function apiPreviewWageExcel(file, onStatus) {
  const m = await detectBackendMode();
  if (m === 'fastapi') {
    const fd = new FormData();
    fd.append('file', file);
    const resp = await fetch('/api/wages/preview-excel', { method: 'POST', body: fd });
    const data = await resp.json().catch(() => null);
    if (!resp.ok && !data) throw new Error('Lỗi phân tích file Excel bảng lương.');
    return data;
  }
  const py = await ensurePyFeature('excel', onStatus);
  await fetchToVfs(py, '/py/engine/wages_excel.py', '/app/engine/wages_excel.py');
  const buf = new Uint8Array(await file.arrayBuffer());
  py.globals.set('_wage_xlsx_bytes', buf);
  py.globals.set('_wage_xlsx_name', file.name || 'upload.xlsx');
  const out = await py.runPythonAsync(`
import json
from engine.wages_excel import parse_and_validate_wage_excel
res = parse_and_validate_wage_excel(bytes(_wage_xlsx_bytes), filename=_wage_xlsx_name)
json.dumps(res, ensure_ascii=False)
`);
  return JSON.parse(out);
}
