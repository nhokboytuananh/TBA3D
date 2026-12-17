/**
 * SubstationCAD 3D — Motion UI Engine (powered by vendored motion@12.43.0)
 * Equivalent to <MotionConfig reducedMotion="user">: honors prefers-reduced-motion.
 * Uses pure GPU-friendly opacity/transform + WebGL-safe spring panel transitions.
 * Does NOT animate dense budget table rows, CAD drawings, or load profile charts.
 */

import { animate } from '/vendor/motion/motion.esm.js';

const reduceMotionMq = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

export function prefersReducedMotion() {
  return Boolean(reduceMotionMq && reduceMotionMq.matches);
}

const debugState = {
  engine: 'motion@12.43.0',
  reducedMotion: prefersReducedMotion(),
  events: 0,
  lastEvent: 'init',
};
if (typeof window !== 'undefined') {
  window.__SCAD_MOTION__ = debugState;
  reduceMotionMq?.addEventListener?.('change', () => {
    debugState.reducedMotion = prefersReducedMotion();
  });
}

function recordEvent(name) {
  debugState.reducedMotion = prefersReducedMotion();
  debugState.events += 1;
  debugState.lastEvent = `${name}@${Math.round(performance.now())}`;
}

/**
 * Tab pane entrance animation:
 *  - Standard tabs: fade + 8px vertical slide (0.28s, smooth perceptible curve)
 *  - 3D tab: opacity ONLY (keeps WebGL canvas mounted & preserves camera)
 */
const _tabAnims = new WeakMap();
export function animateTabEnter(paneEl, is3D = false) {
  if (!paneEl) return;
  const prev = _tabAnims.get(paneEl);
  if (prev && typeof prev.stop === 'function') prev.stop();
  recordEvent(is3D ? 'tab:3d' : 'tab:enter');

  if (prefersReducedMotion()) {
    paneEl.style.opacity = '1';
    paneEl.style.transform = '';
    return;
  }

  let ctrl;
  if (is3D) {
    paneEl.style.transform = '';
    paneEl.style.opacity = '0';
    void paneEl.offsetWidth;
    ctrl = animate(
      paneEl,
      { opacity: [0, 1] },
      { duration: 0.3, ease: [0.4, 0, 0.2, 1] }
    );
  } else {
    paneEl.style.opacity = '0';
    paneEl.style.transform = 'translateY(18px)';
    void paneEl.offsetWidth;
    ctrl = animate(
      paneEl,
      { opacity: [0, 1], transform: ['translateY(18px)', 'translateY(0px)'] },
      {
        duration: 0.3,
        ease: [0.4, 0, 0.2, 1],
        onComplete: () => {
          paneEl.style.opacity = '1';
          paneEl.style.transform = '';
        },
      }
    );
  }
  _tabAnims.set(paneEl, ctrl);
}

/**
 * Left / Right panel collapse & open using real Motion spring physics!
 * Marks body.is-animating-panel so Three.js ResizeObserver defers framebuffer
 * reallocation until the spring completes (60fps silky smooth!).
 */
const _panelAnims = new Map();
export function stopPanelAnimation(cssVar) {
  const prev = _panelAnims.get(cssVar);
  if (prev && typeof prev.stop === 'function') {
    prev.stop();
    _panelAnims.delete(cssVar);
  }
  if (_panelAnims.size === 0 && typeof document !== 'undefined') {
    document.body.classList.remove('is-animating-panel');
  }
}

export function animatePanelWidth(ws, cssVar, fromPx, toPx, onDone) {
  stopPanelAnimation(cssVar);
  recordEvent(`panel:${cssVar}:${Math.round(fromPx)}->${Math.round(toPx)}`);
  if (!ws || prefersReducedMotion() || Math.abs(toPx - fromPx) < 2) {
    ws?.style.setProperty(cssVar, `${Math.round(toPx)}px`);
    onDone?.();
    return;
  }
  document.body.classList.add('is-animating-panel');
  const ctrl = animate(fromPx, toPx, {
    duration: 0.3,
    ease: [0.4, 0, 0.2, 1], // Balanced symmetric curve so full panel slide is unmistakably visible
    onUpdate: (latest) => {
      ws.style.setProperty(cssVar, `${Math.max(0, latest).toFixed(1)}px`);
    },
    onComplete: () => {
      ws.style.setProperty(cssVar, `${Math.round(toPx)}px`);
      _panelAnims.delete(cssVar);
      if (_panelAnims.size === 0) {
        document.body.classList.remove('is-animating-panel');
      }
      onDone?.();
    },
  });
  _panelAnims.set(cssVar, ctrl);
}

/**
 * Popover / Dropdown / Modal box entrance: scale 0.96 -> 1 + fade 0.2s
 * Forces layout after removing display:none so Web Animations never freeze on frame 0!
 */
const _popAnims = new WeakMap();
export function animatePopoverIn(el) {
  if (!el) return;
  const prev = _popAnims.get(el);
  if (prev && typeof prev.stop === 'function') prev.stop();
  recordEvent('popover:in');

  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'scale(1)';
    return;
  }
  el.style.opacity = '0';
  el.style.transform = 'scale(0.90) translateY(-10px)';
  void el.offsetWidth;
  const ctrl = animate(
    el,
    { opacity: [0, 1], transform: ['scale(0.90) translateY(-10px)', 'scale(1) translateY(0px)'] },
    {
      duration: 0.24,
      ease: [0.4, 0, 0.2, 1],
      onComplete: () => {
        el.style.opacity = '1';
        el.style.transform = 'scale(1) translateY(0px)';
      },
    }
  );
  _popAnims.set(el, ctrl);
}

/**
 * Toast centered at bottom of center-stage: slide up & fade out cleanly
 */
export function animateToastIn(el) {
  if (!el) return;
  recordEvent('toast:in');
  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%, 0px)';
    return;
  }
  el.style.opacity = '0';
  el.style.transform = 'translate(-50%, 16px)';
  void el.offsetWidth;
  animate(
    el,
    { opacity: [0, 1], transform: ['translate(-50%, 16px)', 'translate(-50%, 0px)'] },
    { duration: 0.24, ease: [0.25, 0.46, 0.45, 0.94] }
  );
}

export function animateToastOut(el, onDone) {
  if (!el) return;
  if (prefersReducedMotion()) {
    el.style.opacity = '0';
    onDone?.();
    return;
  }
  const ctrl = animate(
    el,
    { opacity: [1, 0], transform: ['translate(-50%, 0px)', 'translate(-50%, 10px)'] },
    { duration: 0.2, ease: [0.4, 0, 1, 1] }
  );
  ctrl.finished?.then(() => onDone?.()).catch(() => onDone?.());
}

/**
 * Smooth numeric count-up for KPI / TMĐT values (0.55s balanced curve).
 * Always terminates on the EXACT rounded target integer with Vietnamese dot separators.
 */
const _countTimers = new WeakMap();
export function animateCounter(el, targetVal, suffix = ' đ', decimals = 0, forceFromRatio = null) {
  if (!el) return;
  const end = Number(targetVal) || 0;
  const fmt = (v) => {
    if (decimals > 0) {
      return Number(v).toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
    }
    return Math.round(v).toLocaleString('vi-VN') + suffix;
  };

  let prev = Number(el.dataset.animVal);
  if (forceFromRatio !== null && Number.isFinite(forceFromRatio) && end > 0) {
    prev = end * forceFromRatio;
  }
  el.dataset.animVal = String(end);

  const prevCtrl = _countTimers.get(el);
  if (prevCtrl && typeof prevCtrl.stop === 'function') prevCtrl.stop();

  if (prefersReducedMotion() || !Number.isFinite(prev) || Math.abs(prev - end) < 0.01) {
    el.textContent = fmt(end);
    return;
  }

  recordEvent('counter:run');
  el.textContent = fmt(prev);
  const ctrl = animate(prev, end, {
    duration: 0.55,
    ease: [0.33, 1, 0.68, 1], // Smooth visible ramp (doesn't jump 95% in 100ms!)
    onUpdate: (latest) => {
      el.textContent = fmt(latest);
    },
    onComplete: () => {
      el.textContent = fmt(end);
    },
  });
  _countTimers.set(el, ctrl);
}

/**
 * Pale-yellow 0.6s flash highlight for budget rows whose value just changed.
 */
export function flashChangedRows(rowEls) {
  if (!rowEls || !rowEls.length || prefersReducedMotion()) return;
  recordEvent(`flash:${rowEls.length}`);
  rowEls.forEach((tr) => {
    tr.classList.remove('row-flash');
    void tr.offsetWidth;
    tr.classList.add('row-flash');
  });
}

/**
 * Global whileTap feedback (scale 0.98) for buttons using event delegation.
 */
export function installTapFeedback() {
  let pressedBtn = null;
  const release = () => {
    if (!pressedBtn) return;
    const b = pressedBtn;
    pressedBtn = null;
    if (!prefersReducedMotion()) {
      animate(b, { transform: 'scale(1)' }, { duration: 0.14, ease: [0.22, 1, 0.36, 1] });
    } else {
      b.style.transform = '';
    }
  };
  document.addEventListener('pointerdown', (e) => {
    if (prefersReducedMotion()) return;
    const btn = e.target.closest('button, .btn, .nav-tab, .sim-toggle, .jump-pill');
    if (!btn || btn.disabled) return;
    pressedBtn = btn;
    animate(btn, { transform: 'scale(0.98)' }, { duration: 0.08, ease: 'easeOut' });
  }, { passive: true });
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
}
