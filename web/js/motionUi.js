/**
 * SubstationCAD 3D — Motion UI Engine (powered by vendored motion@12.43.0)
 * Respects prefers-reduced-motion: reduce (equivalent to <MotionConfig reducedMotion="user">).
 * Animates opacity/transform only; never animates dense budget rows, CAD SVGs, or load charts.
 */

import { animate } from '/vendor/motion/motion.esm.js';

const reduceMotionMq = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

export function prefersReducedMotion() {
  return Boolean(reduceMotionMq && reduceMotionMq.matches);
}

/**
 * Tab pane entrance animation:
 *  - Standard tabs: fade + subtle 8px vertical slide (0.2s)
 *  - 3D tab: opacity ONLY (keeps WebGL canvas mounted & preserves camera)
 */
export function animateTabEnter(paneEl, is3D = false) {
  if (!paneEl) return;
  if (prefersReducedMotion()) {
    paneEl.style.opacity = '1';
    paneEl.style.transform = '';
    return;
  }
  if (is3D) {
    animate(paneEl, { opacity: [0.35, 1] }, { duration: 0.2, ease: [0.22, 1, 0.36, 1] });
  } else {
    animate(
      paneEl,
      { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)'] },
      { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
    );
  }
}

/**
 * Popover / Dropdown / Modal box entrance: scale 0.96 -> 1 + fade 0.15s
 */
export function animatePopoverIn(el) {
  if (!el) return;
  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'scale(1)';
    return;
  }
  animate(
    el,
    { opacity: [0, 1], transform: ['scale(0.96)', 'scale(1)'] },
    { duration: 0.15, ease: [0.2, 0.8, 0.2, 1] }
  );
}

/**
 * Toast slide up from bottom & auto-hide cleanly
 */
export function animateToastIn(el) {
  if (!el) return;
  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'translateY(0px)';
    return;
  }
  animate(
    el,
    { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0px)'] },
    { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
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
    { opacity: [1, 0], transform: ['translateY(0px)', 'translateY(10px)'] },
    { duration: 0.18, ease: [0.4, 0, 1, 1] }
  );
  ctrl.finished?.then(() => onDone?.()).catch(() => onDone?.());
}

/**
 * Smooth numeric count-up for KPI / TMĐT values with Vietnamese thousand-dot format.
 * Always terminates on the EXACT rounded target value.
 */
const _countTimers = new WeakMap();
export function animateCounter(el, targetVal, suffix = ' đ', decimals = 0) {
  if (!el) return;
  const end = Number(targetVal) || 0;
  const fmt = (v) => {
    if (decimals > 0) {
      return Number(v).toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
    }
    return Math.round(v).toLocaleString('vi-VN') + suffix;
  };

  const prev = Number(el.dataset.animVal);
  el.dataset.animVal = String(end);

  const prevCtrl = _countTimers.get(el);
  if (prevCtrl && typeof prevCtrl.stop === 'function') prevCtrl.stop();

  if (prefersReducedMotion() || !Number.isFinite(prev) || Math.abs(prev - end) < 0.01) {
    el.textContent = fmt(end);
    return;
  }

  const ctrl = animate(prev, end, {
    duration: 0.38,
    ease: [0.16, 1, 0.3, 1],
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
 * Only animates CSS background-color via Web Animations (no layout thrashing).
 */
export function flashChangedRows(rowEls) {
  if (!rowEls || !rowEls.length || prefersReducedMotion()) return;
  rowEls.forEach((tr) => {
    tr.classList.remove('row-flash');
    void tr.offsetWidth; // trigger restart cleanly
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
