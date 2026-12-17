/**
 * SubstationCAD 3D — Lightweight Delegated Input Spotlight Controller
 * Updates CSS variables --x / --y on the currently hovered input/select/textarea
 * using single-listener event delegation + requestAnimationFrame throttling.
 * Zero per-input listeners, zero work over #canvas3d, honors reduced motion & hover capability.
 */

const INPUT_SELECTOR = [
  'input[type="text"]',
  'input[type="number"]',
  'input[type="search"]',
  'input[type="email"]',
  'input[type="tel"]',
  'input[type="url"]',
  'input:not([type])',
  'textarea',
  'select:not(.sr-only-select)',
  '.preset-trigger',
].join(', ');

let initialized = false;

export function initInputSpotlight() {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') return;
  initialized = true;

  const hoverMq = window.matchMedia ? window.matchMedia('(hover: hover)') : { matches: true };
  const reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  let activeEl = null;
  let pendingX = 0;
  let pendingY = 0;
  let rafId = 0;
  const shineTimers = new WeakMap();

  const canTrack = () => Boolean(hoverMq.matches) && !Boolean(reduceMq.matches);

  const matchInput = (target) => {
    if (!target || target.nodeType !== 1) return null;
    // Fast-exit when pointer is on WebGL canvas or SVG drafting stage
    const id = target.id;
    if (id === 'canvas3d' || id === 'cadSvgWrap') return null;
    const tag = target.tagName;
    if (tag === 'CANVAS' || tag === 'SVG' || tag === 'PATH') return null;
    const el = target.matches(INPUT_SELECTOR) ? target : target.closest(INPUT_SELECTOR);
    if (!el || el.disabled || el.readOnly) return null;
    return el;
  };

  const triggerShineOnce = (el) => {
    if (!el || !canTrack()) return;
    const prevTimer = shineTimers.get(el);
    if (prevTimer) clearTimeout(prevTimer);
    el.classList.remove('spot-shine');
    // Only trigger subtle sweep on non-focused inputs so typing stays calm
    if (document.activeElement === el) return;
    requestAnimationFrame(() => {
      if (activeEl !== el) return;
      el.classList.add('spot-shine');
      const tid = setTimeout(() => {
        el.classList.remove('spot-shine');
        shineTimers.delete(el);
      }, 460);
      shineTimers.set(el, tid);
    });
  };

  const flushPosition = () => {
    rafId = 0;
    if (!activeEl || !activeEl.isConnected) return;
    const rect = activeEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(rect.width, pendingX - rect.left));
    const y = Math.max(0, Math.min(rect.height, pendingY - rect.top));
    activeEl.style.setProperty('--x', `${x.toFixed(1)}px`);
    activeEl.style.setProperty('--y', `${y.toFixed(1)}px`);
  };

  const clearActive = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (activeEl) {
      activeEl.classList.remove('spot-hover', 'spot-shine');
      activeEl = null;
    }
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!canTrack()) return;
    const el = matchInput(e.target);
    if (el === activeEl) return;
    if (activeEl) {
      activeEl.classList.remove('spot-hover', 'spot-shine');
    }
    activeEl = el;
    if (activeEl) {
      pendingX = e.clientX;
      pendingY = e.clientY;
      activeEl.classList.add('spot-hover');
      flushPosition();
      triggerShineOnce(activeEl);
    }
  }, { passive: true });

  document.addEventListener('pointermove', (e) => {
    if (!activeEl) return;
    if (!canTrack()) {
      clearActive();
      return;
    }
    pendingX = e.clientX;
    pendingY = e.clientY;
    if (!rafId) {
      rafId = requestAnimationFrame(flushPosition);
    }
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (!activeEl) return;
    const next = matchInput(e.relatedTarget);
    if (next === activeEl) return;
    clearActive();
  }, { passive: true });

  window.addEventListener('blur', clearActive, { passive: true });
}
