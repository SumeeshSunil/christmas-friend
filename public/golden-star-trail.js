// A single, page-wide trail. Passive events preserve normal taps and scrolling.
export function startGoldenStarTrail() {
  const canvas = document.createElement('canvas');
  canvas.className = 'global-golden-star-trail';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return () => {}; }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const particles = [];
  const lastPoints = new Map();
  const colors = ['#d6a044', '#e6b953', '#c88c35', '#ebc573', '#dba448'];
  let width = window.innerWidth;
  let height = window.innerHeight;
  let frame = 0;
  let previous = 0;
  let disposed = false;

  const halo = document.createElement('canvas');
  halo.width = halo.height = 48;
  const glowContext = halo.getContext('2d');
  const glow = glowContext.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, '#ffe5a596');
  glow.addColorStop(.3, '#e7ba5855');
  glow.addColorStop(1, '#e7ba5800');
  glowContext.fillStyle = glow;
  glowContext.fillRect(0, 0, 48, 48);

  const size = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const clear = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    particles.length = 0;
    lastPoints.clear();
    ctx.clearRect(0, 0, width, height);
  };

  const draw = now => {
    if (disposed || motion.matches || document.hidden) { clear(); return; }
    const dt = previous ? Math.min((now - previous) / 1000, .045) : 1 / 60;
    previous = now;
    ctx.clearRect(0, 0, width, height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(.45, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      const remaining = p.life / p.duration;
      const alpha = Math.pow(remaining, 1.35);
      const radius = p.radius * (.55 + remaining * .45);
      ctx.globalAlpha = alpha * .65;
      ctx.drawImage(halo, p.x - radius * 1.9, p.y - radius * 1.9, radius * 3.8, radius * 3.8);
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      const corners = p.fourPoint ? 8 : 10;
      for (let vertex = 0; vertex < corners; vertex++) {
        const angle = vertex * Math.PI * 2 / corners - Math.PI / 2;
        const distance = vertex % 2 ? radius * .32 : radius;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;
        if (vertex === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff2cb';
      ctx.beginPath();
      ctx.arc(0, 0, radius * .12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (particles.length) frame = requestAnimationFrame(draw);
    else { frame = 0; previous = 0; }
  };

  const add = (x, y, extra = false) => {
    const count = extra ? 4 : 1;
    for (let i = 0; i < count; i++) {
      const duration = .85 + Math.random() * .5;
      particles.push({
        x: x + (Math.random() - .5) * 8,
        y: y + (Math.random() - .5) * 5,
        vx: (Math.random() - .5) * 24,
        vy: 13 + Math.random() * 13,
        gravity: 48 + Math.random() * 28,
        duration, life: duration,
        radius: 3.5 + Math.random() * 4,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - .5) * 1.8,
        fourPoint: Math.random() > .6,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    if (particles.length > 180) particles.splice(0, particles.length - 180);
    if (!frame) frame = requestAnimationFrame(draw);
  };

  const move = (x, y, id, target, tap = false) => {
    if (disposed || motion.matches || document.hidden) return;
    // Keep the trail visible inside native modal dialogs as well as normal pages.
    const owner = target?.closest?.('dialog[open]') || document.body;
    if (canvas.parentNode !== owner) owner.append(canvas);
    const now = performance.now();
    const last = lastPoints.get(id);
    const elapsed = last ? now - last.time : Infinity;
    if (!tap && elapsed < 22) return;
    const distance = last ? Math.hypot(x - last.x, y - last.y) : 0;
    if (!tap && last && distance < 2 && elapsed < 100) return;
    // Fill small gaps during fast gestures without drawing across unrelated taps.
    const interpolate = last && elapsed < 130 && distance < 260;
    const steps = interpolate ? Math.min(7, Math.max(1, Math.ceil(distance / 13))) : 1;
    for (let step = 1; step <= steps; step++) {
      const ratio = step / steps;
      add(interpolate ? last.x + (x - last.x) * ratio : x, interpolate ? last.y + (y - last.y) * ratio : y, tap);
    }
    lastPoints.set(id, { x, y, time: now });
  };
  const pointerMove = event => {
    if (event.pointerType === 'touch') return;
    move(event.clientX, event.clientY, event.pointerId, event.target);
  };
  const pointerDown = event => move(event.clientX, event.clientY, event.pointerType === 'touch' ? `touch-${event.pointerId}` : event.pointerId, event.target, true);
  const pointerEnd = event => { lastPoints.delete(event.pointerId); lastPoints.delete(`touch-${event.pointerId}`); };
  const touchMove = event => {
    for (const touch of Array.from(event.touches).slice(0, 2)) move(touch.clientX, touch.clientY, `touch-${touch.identifier}`, event.target);
  };
  const touchEnd = event => { for (const touch of event.changedTouches) lastPoints.delete(`touch-${touch.identifier}`); };
  const visibility = () => { if (document.hidden) clear(); };
  const preference = () => { canvas.hidden = motion.matches; if (motion.matches) clear(); };
  const restore = () => { size(); preference(); };
  const events = { passive: true, capture: true };
  window.addEventListener('pointermove', pointerMove, events);
  window.addEventListener('pointerdown', pointerDown, events);
  window.addEventListener('pointerup', pointerEnd, events);
  window.addEventListener('pointercancel', pointerEnd, events);
  window.addEventListener('touchmove', touchMove, events);
  window.addEventListener('touchend', touchEnd, events);
  window.addEventListener('touchcancel', touchEnd, events);
  window.addEventListener('resize', size, { passive: true });
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', restore);
  document.addEventListener('visibilitychange', visibility);
  motion.addEventListener('change', preference);
  size();
  preference();

  return () => {
    disposed = true;
    clear();
    window.removeEventListener('pointermove', pointerMove, true);
    window.removeEventListener('pointerdown', pointerDown, true);
    window.removeEventListener('pointerup', pointerEnd, true);
    window.removeEventListener('pointercancel', pointerEnd, true);
    window.removeEventListener('touchmove', touchMove, true);
    window.removeEventListener('touchend', touchEnd, true);
    window.removeEventListener('touchcancel', touchEnd, true);
    window.removeEventListener('resize', size);
    window.removeEventListener('pagehide', clear);
    window.removeEventListener('pageshow', restore);
    document.removeEventListener('visibilitychange', visibility);
    motion.removeEventListener('change', preference);
    canvas.remove();
  };
}
