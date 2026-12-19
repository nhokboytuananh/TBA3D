/**
 * SubstationCAD 3D — Lazy-Loading Exact 2026 Sample Vector SVG Manager
 * Loads authentic vector SVGs extracted directly from the 51-page EVNCPC/QNPC 2026 PDF
 * on demand (per active sheet), caches them in memory, and gently prefetches adjacent sheets.
 */

const _svgCache = new Map();
const _inflight = new Map();

const _perfLog = [];
if (typeof window !== 'undefined') {
  window.__SCAD_SVG_STATS__ = {
    get cacheSize() {
      return _svgCache.size;
    },
    get log() {
      return _perfLog;
    },
  };
}

function getCacheVersionStamp() {
  return (typeof window !== 'undefined' && window.__SCAD_BUILD__?.app_version) || '2.14.0';
}

export function getCachedSampleSvg(sheetId) {
  return _svgCache.get(String(sheetId || '').trim()) || null;
}

async function gunzipArrayBuffer(buf) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('Trình duyệt không hỗ trợ DecompressionStream cho tệp .svg.gz');
  }
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([buf]).stream().pipeThrough(ds);
  return await new Response(stream).text();
}

export async function fetchSampleSvg(sheetId) {
  const sid = String(sheetId || '').trim();
  if (!sid || !/^[A-Za-z0-9-]+$/.test(sid)) {
    throw new Error(`Mã tờ bản vẽ mẫu không hợp lệ: ${sid}`);
  }
  if (_svgCache.has(sid)) {
    _perfLog.push({ sheetId: sid, cached: true, ms: 0, bytes: _svgCache.get(sid).length });
    return _svgCache.get(sid);
  }
  if (_inflight.has(sid)) {
    return _inflight.get(sid);
  }

  const ver = encodeURIComponent(getCacheVersionStamp());
  const promise = (async () => {
    const t0 = performance.now();
    let svgText = '';

    // Primary: FastAPI / Vercel CDN pre-compressed gzip vector endpoint
    try {
      const resp = await fetch(`/api/sample-svg/${encodeURIComponent(sid)}?v=${ver}`, {
        cache: 'force-cache',
      });
      if (resp.ok) {
        const txt = await resp.text();
        if (txt && txt.includes('<svg')) {
          svgText = txt;
        }
      }
    } catch (_) {
      // Fall through to static .svg.gz fallback
    }

    // Secondary fallback: static /assets/samples/<sid>.svg.gz (Netlify / static hosting)
    if (!svgText) {
      const resp2 = await fetch(`/assets/samples/${encodeURIComponent(sid)}.svg.gz?v=${ver}`, {
        cache: 'force-cache',
      });
      if (!resp2.ok) {
        throw new Error(`Không tải được bản vẽ mẫu ${sid} (HTTP ${resp2.status})`);
      }
      const ct = (resp2.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('svg') || ct.includes('xml')) {
        svgText = await resp2.text();
      } else {
        const buf = await resp2.arrayBuffer();
        const u8 = new Uint8Array(buf);
        // Check gzip magic header 0x1f 0x8b
        if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
          svgText = await gunzipArrayBuffer(buf);
        } else {
          svgText = new TextDecoder('utf-8').decode(u8);
        }
      }
    }

    if (!svgText || !svgText.includes('<svg')) {
      throw new Error(`Dữ liệu SVG của tờ ${sid} không hợp lệ`);
    }

    const elapsed = Math.round(performance.now() - t0);
    _svgCache.set(sid, svgText);
    _perfLog.push({ sheetId: sid, cached: false, ms: elapsed, bytes: svgText.length });
    return svgText;
  })().finally(() => {
    _inflight.delete(sid);
  });

  _inflight.set(sid, promise);
  return promise;
}

/**
 * Lightly prefetch adjacent sample sheets (max 2) when browser is idle so tab/sheet
 * navigation feels instant without eagerly downloading all 50 sheets.
 */
export function prefetchSampleSheets(sheetIds) {
  if (!Array.isArray(sheetIds) || sheetIds.length === 0) return;
  const pending = sheetIds
    .map((id) => String(id || '').trim())
    .filter((id) => id && /^[A-Za-z0-9-]+$/.test(id) && !_svgCache.has(id) && !_inflight.has(id))
    .slice(0, 2);
  if (pending.length === 0) return;

  const run = () => {
    pending.forEach((sid) => {
      fetchSampleSvg(sid).catch(() => {});
    });
  };
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 1500 });
  } else {
    setTimeout(run, 250);
  }
}
