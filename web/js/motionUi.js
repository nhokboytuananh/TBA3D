/**
 * SubstationCAD 3D — Motion UI Engine (powered by vendored motion@12.43.0)
 * Respects prefers-reduced-motion: reduce (equivalent to <MotionConfig reducedMotion="user">).
 * Animates opacity/transform (and CSS panel-width variable via real spring);
 * never animates dense budget rows, CAD SVGs, or load charts.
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
 *  - Standard tabs: fade + crisp 12px vertical slide (0.28s)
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
    ctrl = animate(
      paneEl,
      { opacity: [0, 1] },
      { duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }
    );
  } else {
    ctrl = animate(
      paneEl,
      { opacity: [0, 1], transform: ['translateY(12px)', 'translateY(0px)'] },
      {
        duration: 0.28,
        ease: [0.25, 0.1, 0.25, 1],
        onComplete: () => {
          paneEl.style.transform = '';
        },
      }
    );
  }
  _tabAnims.set(paneEl, ctrl);
}

/**
 * Left / Right panel collapse & open using real Motion spring physics!
 * Immediately stops when user starts dragging the splitter.
 */
const _panelAnims = new Map();
export function stopPanelAnimation(cssVar) {
  const prev = _panelAnims.get(cssVar);
  if (prev && typeof prev.stop === 'function') {
    prev.stop();
    _panelAnims.delete(cssVar);
  }
}

export function animatePanelWidth(ws, cssVar, fromPx, toPx, onFrame, onDone) {
  stopPanelAnimation(cssVar);
  recordEvent(`panel:${cssVar}:${Math.round(fromPx)}->${Math.round(toPx)}`);
  if (!ws || prefersReducedMotion() || Math.abs(toPx - fromPx) < 2) {
    ws?.style.setProperty(cssVar, `${Math.round(toPx)}px`);
    onFrame?.(toPx);
    onDone?.();
    return;
  }
  const ctrl = animate(fromPx, toPx, {
    type: 'spring',
    stiffness: 310,
    damping: 32,
    mass: 0.85,
    onUpdate: (latest) => {
      const v = Math.max(0, latest);
      ws.style.setProperty(cssVar, `${v.toFixed(1)}px`);
      onFrame?.(v);
    },
    onComplete: () => {
      ws.style.setProperty(cssVar, `${Math.round(toPx)}px`);
      _panelAnims.delete(cssVar);
      onDone?.();
    },
  });
  _panelAnims.set(cssVar, ctrl);
}

/**
 * Popover / Dropdown / Modal box entrance: scale 0.94 -> 1 + fade 0.18s
 */
export function animatePopoverIn(el) {
  if (!el) return;
  recordEvent('popover:in');
  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'scale(1)';
    return;
  }
  animate(
    el,
    { opacity: [0, 1], transform: ['scale(0.94) translateY(-6px)', 'scale(1) translateY(0px)'] },
    { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
  );
}

/**
 * Toast centered at bottom of center-stage: slide up smoothly & auto-hide cleanly
 */
export function animateToastIn(el) {
  if (!el) return;
  recordEvent('toast:in');
  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%, 0px)';
    return;
  }
  animate(
    el,
    { opacity: [0, 1], transform: ['translate(-50%, 16px)', 'translate(-50%, 0px)'] },
    { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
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
    { duration: 0.18, ease: [0.4, 0, 1, 1] }
  );
  ctrl.finished?.then(() => onDone?.()).catch(() => onDone?.());
}

/**
 * Smooth numeric count-up for KPI / TMĐT values with Vietnamese thousand-dot format.
 * Always terminates on the EXACT rounded target value.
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
  const ctrl = animate(prev, end, {
    duration: 0.62,
    ease: [0.22, 1, 0.36, 1],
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
