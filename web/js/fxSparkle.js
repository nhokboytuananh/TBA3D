/**
 * SubstationCAD 3D — Sparkle Cursor, Spotlight, Ripple & Sliding Tab FX
 * Palette strictly matches Dark-Navy / Sky-Blue / Ice-White / Amber-Gold (NO rainbow).
 * Honors OS prefers-reduced-motion & user toggle in More menu (localStorage).
 * Quiet zones (dense .data-table, #cadSvgWrap, #canvas3d) suppress particle trails
 * and fade cursor spotlight so numbers, CAD drawings, and 3D models stay crystal clear.
 */

import { animate } from '/vendor/motion/motion.esm.js';

const STORAGE_KEY = 'scad_fx_sparkle';
const MAX_PARTICLES = 90;
const PALETTE = [
  '#e0f2fe', // ice white-blue
  '#7dd3fc', // sky light
  '#38bdf8', // sky primary
  '#38bdf8', // weighted sky
  '#0ea5e9', // electric blue
  '#fbbf24', // amber gold
  '#fcd34d', // warm gold sparkle
];

const QUIET_SELECTOR = '#canvas3d, .canvas3d-wrap, #cadSvgWrap, .cad-svg-wrap, .data-table, .table-scroll';
const BUTTON_SELECTOR = 'button, .btn, .nav-tab, .sim-toggle, .jump-pill, .preset-trigger, .exp-item, .btn-icon';
const GLOW_BTN_SELECTOR = '.btn, .nav-tab, .sim-toggle, .preset-trigger, .exp-item, .btn-icon, .jump-pill';

const reduceMq = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

let prefEnabled = true;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === '0') prefEnabled = false;
} catch (_) {
  // ignore storage errors
}

export function getSparklePref() {
  return prefEnabled;
}

export function isSparkleEnabled() {
  return prefEnabled && !Boolean(reduceMq && reduceMq.matches);
}

let canvasEl = null;
let ctx = null;
let glowEl = null;
let rafId = null;
let dpr = 1;
let viewW = 0;
let viewH = 0;

let pointerX = -999;
let pointerY = -999;
let pointerInside = false;
let inQuietZone = false;
let hoveredBtn = null;
let lastTrailAt = 0;
let lastTrailX = -999;
let lastTrailY = -999;
let lastHoverGatherAt = 0;

let particles = [];

const debugFx = {
  enabled: false,
  reducedMotion: false,
  spawned: 0,
  celebrations: 0,
  ripples: 0,
  quietZone: false,
  activeParticles: 0,
};

function syncBodyClass() {
  const on = isSparkleEnabled();
  document.body.classList.toggle('fx-sparkle-on', on);
  document.body.classList.toggle('fx-sparkle-off', !on);
  debugFx.enabled = on;
  debugFx.reducedMotion = Boolean(reduceMq && reduceMq.matches);

  if (!on) {
    particles.length = 0;
    if (ctx) ctx.clearRect(0, 0, viewW, viewH);
    if (glowEl) glowEl.style.opacity = '0';
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }
  const pill = document.getElementById('fxSparkleState');
  if (pill) {
    const rm = Boolean(reduceMq && reduceMq.matches);
    pill.textContent = rm ? 'HỆ THỐNG TẮT' : (prefEnabled ? 'BẬT' : 'TẮT');
    pill.classList.toggle('off', !on);
  }
}

export function setSparkleEnabled(on) {
  prefEnabled = Boolean(on);
  try {
    localStorage.setItem(STORAGE_KEY, prefEnabled ? '1' : '0');
  } catch (_) {}
  syncBodyClass();
  if (isSparkleEnabled() && pointerInside) {
    updateGlowVisual();
  }
}

export function toggleSparkle() {
  setSparkleEnabled(!prefEnabled);
  return isSparkleEnabled();
}

function resizeCanvas() {
  if (!canvasEl) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvasEl.width = Math.round(viewW * dpr);
  canvasEl.height = Math.round(viewH * dpr);
  canvasEl.style.width = `${viewW}px`;
  canvasEl.style.height = `${viewH}px`;
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function pickColor(amberBoost = false) {
  if (amberBoost && Math.random() < 0.52) {
    return Math.random() < 0.5 ? '#fbbf24' : '#fcd34d';
  }
  return PALETTE[Math.floor(Math.random() * PALETTE.length)];
}

function pushParticle(p) {
  if (!isSparkleEnabled()) return;
  if (particles.length >= MAX_PARTICLES) {
    particles.shift();
  }
  particles.push(p);
  debugFx.spawned += 1;
  debugFx.activeParticles = particles.length;
  startLoop();
}

function drawFourPointStar(c, x, y, r, rot) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const inner = r * 0.28;
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(inner, -inner);
  c.lineTo(r, 0);
  c.lineTo(inner, inner);
  c.lineTo(0, r);
  c.lineTo(-inner, inner);
  c.lineTo(-r, 0);
  c.lineTo(-inner, -inner);
  c.closePath();
  c.fill();
  c.restore();
}

let lastFrameTs = 0;
function tick(ts) {
  if (!ctx || !isSparkleEnabled()) {
    rafId = null;
    return;
  }
  const dt = lastFrameTs ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
  lastFrameTs = ts;

  ctx.clearRect(0, 0, viewW, viewH);

  let writeIdx = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) continue;

    // Gentle attraction to hovered button edge when marked
    if (p.targetX !== null && hoveredBtn) {
      p.vx += (p.targetX - p.x) * 2.2 * dt;
      p.vy += (p.targetY - p.y) * 2.2 * dt;
    }

    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;

    const t = p.age / p.life;
    const alpha = p.alpha * (1 - t) * (1 - t * 0.45);
    const sz = p.size * (t < 0.2 ? 0.65 + (t / 0.2) * 0.55 : 1.2 - t * 0.65);

    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    // Soft outer halo dot (cheap, crisp — no expensive canvas shadowBlur!)
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, alpha * 0.28);
    ctx.beginPath();
    ctx.arc(p.x, p.y, sz * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright star or dot core
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (p.star) {
      drawFourPointStar(ctx, p.x, p.y, sz * 1.25, p.rot);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, sz * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    particles[writeIdx++] = p;
  }
  particles.length = writeIdx;
  debugFx.activeParticles = particles.length;
  ctx.globalAlpha = 1;

  if (particles.length > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    lastFrameTs = 0;
    rafId = null;
  }
}

function startLoop() {
  if (!rafId && isSparkleEnabled()) {
    lastFrameTs = 0;
    rafId = requestAnimationFrame(tick);
  }
}

function updateGlowVisual() {
  if (!glowEl) return;
  if (!isSparkleEnabled() || !pointerInside) {
    glowEl.style.opacity = '0';
    return;
  }
  const hovering = Boolean(hoveredBtn) && !inQuietZone;
  const scale = hovering ? 0.44 : 1.0;
  const opacity = inQuietZone ? 0 : (hovering ? 0.92 : 0.72);
  glowEl.classList.toggle('is-hovering', hovering);
  glowEl.style.opacity = String(opacity);
  glowEl.style.transform = `translate3d(${(pointerX - 110).toFixed(1)}px, ${(pointerY - 110).toFixed(1)}px, 0) scale(${scale})`;
}

function spawnTrailSparkle(x, y) {
  const angle = Math.random() * Math.PI * 2;
  const spd = 8 + Math.random() * 24;
  pushParticle({
    x: x + (Math.random() - 0.5) * 8,
    y: y + (Math.random() - 0.5) * 8,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd - 8,
    drag: 0.94,
    gravity: -14,
    size: 2.2 + Math.random() * 2.4,
    alpha: 0.85,
    color: pickColor(false),
    star: Math.random() < 0.58,
    rot: Math.random() * Math.PI,
    vrot: (Math.random() - 0.5) * 3.5,
    age: 0,
    life: 0.46 + Math.random() * 0.08, // ~0.5s fade
    targetX: null,
    targetY: null,
  });
}

function spawnHoverGather(btn) {
  if (!btn || inQuietZone) return;
  const rect = btn.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  // Spawn 1–2 sparkles along button perimeter drifting lightly inward
  const edge = Math.floor(Math.random() * 4);
  let tx = rect.left + Math.random() * rect.width;
  let ty = rect.top + Math.random() * rect.height;
  if (edge === 0) ty = rect.top + 1;
  else if (edge === 1) ty = rect.bottom - 1;
  else if (edge === 2) tx = rect.left + 1;
  else tx = rect.right - 1;

  const isSuccess = btn.classList.contains('btn-success') || btn.classList.contains('exp-hot');
  const col = isSuccess
    ? (Math.random() < 0.55 ? '#86efac' : '#fcd34d')
    : pickColor(true);

  pushParticle({
    x: tx + (Math.random() - 0.5) * 14,
    y: ty + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 12,
    vy: -6 - Math.random() * 14,
    drag: 0.92,
    gravity: 0,
    size: 2.0 + Math.random() * 2.2,
    alpha: 0.88,
    color: col,
    star: true,
    rot: Math.random() * Math.PI,
    vrot: (Math.random() - 0.5) * 4.2,
    age: 0,
    life: 0.48 + Math.random() * 0.14,
    targetX: tx,
    targetY: ty,
  });
}

function spawnClickBurst(x, y, count = 10, amberBoost = true) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = 48 + Math.random() * 78;
    pushParticle({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      drag: 0.91,
      gravity: 40,
      size: 2.3 + Math.random() * 2.6,
      alpha: 0.95,
      color: pickColor(amberBoost),
      star: i % 2 === 0,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 5,
      age: 0,
      life: 0.42 + Math.random() * 0.18,
      targetX: null,
      targetY: null,
    });
  }
}

/**
 * Celebratory shimmer burst when Save / Export / Import completes successfully!
 * Can anchor to a button element, CSS selector, toast, or defaults to #btnExportMenu / #toast.
 */
export function emitCelebrationBurst(anchor = null) {
  if (!isSparkleEnabled()) return;
  let el = null;
  if (typeof anchor === 'string') el = document.querySelector(anchor);
  else if (anchor && typeof anchor.getBoundingClientRect === 'function') el = anchor;
  if (!el) el = document.getElementById('toast') || document.getElementById('btnExportMenu');
  if (!el) return;

  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return;
  const cx = r.left + r.width * 0.5;
  const cy = r.top + r.height * 0.5;

  debugFx.celebrations += 1;
  const total = 22;
  for (let i = 0; i < total; i++) {
    const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.3;
    const spd = 65 + Math.random() * 125;
    const useEmerald = i % 5 === 0;
    const col = useEmerald ? '#86efac' : pickColor(true);
    pushParticle({
      x: cx + (Math.random() - 0.5) * Math.min(80, r.width * 0.7),
      y: cy + (Math.random() - 0.5) * Math.min(18, r.height * 0.5),
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 36,
      drag: 0.93,
      gravity: 95,
      size: 2.8 + Math.random() * 3.0,
      alpha: 1,
      color: col,
      star: i % 3 !== 0,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 6.5,
      age: 0,
      life: 0.62 + Math.random() * 0.25,
      targetX: null,
      targetY: null,
    });
  }
}

function triggerButtonRippleAndBounce(btn, clientX, clientY) {
  if (!btn || !isSparkleEnabled() || btn.disabled) return;
  const rect = btn.getBoundingClientRect();
  if (rect.width < 12 || rect.height < 12) return;

  // 1. Ripple wave expanding from exact pointer click point
  const ripple = document.createElement('span');
  ripple.className = 'fx-ripple';
  if (btn.classList.contains('btn-success') || btn.classList.contains('exp-hot')) {
    ripple.classList.add('fx-ripple-green');
  } else if (btn.classList.contains('jump-pill-danger') || btn.classList.contains('danger-off')) {
    ripple.classList.add('fx-ripple-amber');
  }
  const size = Math.max(rect.width, rect.height) * 2.15;
  const lx = Number.isFinite(clientX) && clientX > 0 ? clientX - rect.left : rect.width / 2;
  const ly = Number.isFinite(clientY) && clientY > 0 ? clientY - rect.top : rect.height / 2;
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${lx - size / 2}px`;
  ripple.style.top = `${ly - size / 2}px`;
  btn.appendChild(ripple);
  debugFx.ripples += 1;
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
  setTimeout(() => ripple.remove(), 600);

  // 2. Press 0.97 -> bounce back (uses CSS `scale` property so `:hover translateY(-2px)` is NEVER overwritten!)
  btn.classList.remove('fx-press-bounce');
  void btn.offsetWidth;
  btn.classList.add('fx-press-bounce');
  setTimeout(() => btn.classList.remove('fx-press-bounce'), 360);

  // 3. Icon bounce inside button
  const ic = btn.querySelector('.lucide-icon');
  if (ic) {
    ic.classList.remove('fx-icon-pop');
    void ic.offsetWidth;
    ic.classList.add('fx-icon-pop');
    setTimeout(() => ic.classList.remove('fx-icon-pop'), 420);
  }
}

/**
 * Sliding glowing active tab indicator (layout animation across 6 nav tabs).
 * Uses translateX + width inside .nav-tabs so border-radius never distorts and scroll stays locked.
 */
let _tabIndAnim = null;
let _navTabsEl = null;
let _tabIndEl = null;

export function initSlidingTabIndicator() {
  _navTabsEl = document.querySelector('.nav-tabs');
  if (!_navTabsEl) return;
  _tabIndEl = document.getElementById('navTabIndicator');
  if (!_tabIndEl) {
    _tabIndEl = document.createElement('div');
    _tabIndEl.id = 'navTabIndicator';
    _tabIndEl.className = 'nav-tab-indicator';
    _tabIndEl.setAttribute('aria-hidden', 'true');
    _navTabsEl.prepend(_tabIndEl);
  }
  const active = _navTabsEl.querySelector('.nav-tab.active');
  if (active) {
    moveTabIndicator(active, true);
    requestAnimationFrame(() => moveTabIndicator(_navTabsEl?.querySelector('.nav-tab.active'), true));
    document.fonts?.ready?.then?.(() => moveTabIndicator(_navTabsEl?.querySelector('.nav-tab.active'), true));
  }
  window.addEventListener('resize', () => {
    const cur = _navTabsEl?.querySelector('.nav-tab.active');
    if (cur) moveTabIndicator(cur, true);
  });
}

export function moveTabIndicator(tabBtn, instant = false) {
  if (!_tabIndEl || !tabBtn) return;
  const x = tabBtn.offsetLeft;
  const w = tabBtn.offsetWidth;
  if (w <= 0) return;

  if (_tabIndAnim && typeof _tabIndAnim.stop === 'function') {
    _tabIndAnim.stop();
    _tabIndAnim = null;
  }
  if (instant || !isSparkleEnabled()) {
    _tabIndEl.style.width = `${w}px`;
    _tabIndEl.style.transform = `translate3d(${x}px, 0, 0)`;
    _tabIndEl.style.opacity = '1';
    return;
  }
  _tabIndEl.style.opacity = '1';
  _tabIndAnim = animate(
    _tabIndEl,
    { transform: `translate3d(${x}px, 0, 0)`, width: `${w}px` },
    { duration: 0.30, ease: [0.22, 1, 0.36, 1] }
  );
}

/**
 * Initialize canvas sparkle overlay, pointer spotlight, ripple delegation & sliding tab indicator.
 */
export function initSparkleFX() {
  if (typeof document === 'undefined' || canvasEl) return;

  glowEl = document.createElement('div');
  glowEl.id = 'fxCursorGlow';
  glowEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(glowEl);

  canvasEl = document.createElement('canvas');
  canvasEl.id = 'fxSparkleCanvas';
  canvasEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvasEl);
  ctx = canvasEl.getContext('2d');
  resizeCanvas();

  window.addEventListener('resize', resizeCanvas, { passive: true });
  reduceMq?.addEventListener?.('change', syncBodyClass);
  syncBodyClass();

  window.__SCAD_FX__ = debugFx;

  document.addEventListener('pointermove', (e) => {
    if (!isSparkleEnabled()) return;
    if (e.pointerType === 'touch') return;

    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerInside = true;

    const target = e.target;
    const isQuiet = Boolean(target && target.closest && target.closest(QUIET_SELECTOR));
    inQuietZone = isQuiet;
    debugFx.quietZone = isQuiet;

    const btn = !isQuiet && target && target.closest ? target.closest(GLOW_BTN_SELECTOR) : null;
    hoveredBtn = btn && !btn.disabled ? btn : null;
    updateGlowVisual();

    if (isQuiet) return;

    const now = performance.now();
    if (hoveredBtn) {
      if (now - lastHoverGatherAt >= 68) {
        lastHoverGatherAt = now;
        spawnHoverGather(hoveredBtn);
      }
      return;
    }

    const dx = pointerX - lastTrailX;
    const dy = pointerY - lastTrailY;
    if (now - lastTrailAt >= 26 && dx * dx + dy * dy >= 36) {
      lastTrailAt = now;
      lastTrailX = pointerX;
      lastTrailY = pointerY;
      spawnTrailSparkle(pointerX, pointerY);
    }
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => {
    pointerInside = false;
    hoveredBtn = null;
    updateGlowVisual();
  }, { passive: true });

  document.addEventListener('pointerdown', (e) => {
    if (!isSparkleEnabled()) return;
    const target = e.target;
    const isQuiet = Boolean(target && target.closest && target.closest(QUIET_SELECTOR));
    const btn = target && target.closest ? target.closest(BUTTON_SELECTOR) : null;
    if (btn && !btn.disabled) {
      triggerButtonRippleAndBounce(btn, e.clientX, e.clientY);
    }
    if (!isQuiet && e.pointerType !== 'touch') {
      spawnClickBurst(e.clientX, e.clientY, btn ? 11 : 8, true);
    }
  }, { passive: true });

  initSlidingTabIndicator();
}
