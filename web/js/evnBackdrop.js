/**
 * SubstationCAD 3D — Subtle GPU Parallax for EVNCPC Live Electric-Power Backdrop
 * Smoothly shifts the veiled real electric-power photo (±10px pointer / ±8px scroll)
 * using GPU-only CSS custom properties. Strictly disabled when `prefers-reduced-motion: reduce`.
 */

export function initEvnBackdrop() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const root = document.getElementById('evnLiveBackdrop');
  if (!root) return;

  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (mq?.matches) return;

  let targetX = 0;
  let targetY = 0;
  let scrollY = 0;
  let curX = 0;
  let curY = 0;
  let rafId = 0;

  function schedule() {
    if (rafId || (mq && mq.matches)) return;
    rafId = requestAnimationFrame(step);
  }

  function step() {
    rafId = 0;
    const goalY = targetY + scrollY;
    curX += (targetX - curX) * 0.1;
    curY += (goalY - curY) * 0.1;
    root.style.setProperty('--evn-px', `${curX.toFixed(2)}px`);
    root.style.setProperty('--evn-py', `${curY.toFixed(2)}px`);
    if (Math.abs(targetX - curX) > 0.08 || Math.abs(goalY - curY) > 0.08) {
      rafId = requestAnimationFrame(step);
    }
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      if (mq && mq.matches) return;
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      targetX = -nx * 18;
      targetY = -ny * 12;
      schedule();
    },
    { passive: true }
  );

  // Subtle vertical drift when scrolling BOM / Budget / Spec / Load Profile panes
  document.addEventListener(
    'scroll',
    (e) => {
      if (mq && mq.matches) return;
      const el = e.target;
      if (el && el.classList && el.classList.contains('scroll-view')) {
        const ratio = Math.min(1, el.scrollTop / 1200);
        scrollY = -ratio * 10;
        schedule();
      }
    },
    { passive: true, capture: true }
  );

  mq?.addEventListener?.('change', (ev) => {
    if (ev.matches) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      root.style.setProperty('--evn-px', '0px');
      root.style.setProperty('--evn-py', '0px');
    }
  });
}
