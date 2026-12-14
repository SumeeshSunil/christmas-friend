// Small local effects: no trackers, network requests, or animation dependencies.
export function createChristmasAtmosphere(scene, { reducedMotion = false } = {}) {
  const canvas = scene.querySelector('.christmas-magic-canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx || reducedMotion) return { burst() {}, dispose() {} };
  const particles = [];
  const spark = document.createElement('canvas');
  spark.width = spark.height = 40;
  const light = spark.getContext('2d');
  const glow = light.createRadialGradient(20, 20, 0, 20, 20, 20);
  glow.addColorStop(0, '#fffce8');
  glow.addColorStop(.13, '#ffe3a4');
  glow.addColorStop(.35, '#edbd6066');
  glow.addColorStop(1, '#edbd6000');
  light.fillStyle = glow;
  light.fillRect(0, 0, 40, 40);
  let width = 1;
  let height = 1;
  let running = true;
  let frame;
  let previous = 0;
  let flightTick = 0;

  const size = () => {
    const bounds = scene.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  size();
  const observer = new ResizeObserver(size);
  observer.observe(scene);
  const add = (x, y, count, burst = false) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = burst ? 24 + Math.random() * 95 : 7 + Math.random() * 16;
      const life = burst ? .8 + Math.random() * 1.3 : .4 + Math.random() * .65;
      const colors = ['#f8d88b', '#efb4b0', '#b8e1da', '#d4bfe9', '#c2d7a6', '#f9eed9'];
      particles.push({ x, y, vx: Math.cos(angle) * speed + (burst ? 0 : 12), vy: Math.sin(angle) * speed - (burst ? 20 : 4), life, maxLife: life, radius: burst ? 4 + Math.random() * 8 : 3 + Math.random() * 5, star: Math.random() > (burst ? .3 : .7), flake: burst && Math.random() > .78, color: burst ? colors[i % colors.length] : '#fff0bd', angle });
    }
    if (particles.length > 170) particles.splice(0, particles.length - 170);
  };
  const pointAt = element => {
    const sceneBox = scene.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return { x: box.left - sceneBox.left + box.width / 2, y: box.top - sceneBox.top + box.height / 2 };
  };
  const draw = now => {
    if (!running) return;
    const dt = previous ? Math.min((now - previous) / 1000, .05) : 1 / 60;
    previous = now;
    if (scene.classList.contains('is-arriving') && !scene.classList.contains('has-landed') && now - flightTick > 35) {
      flightTick = now;
      const sleigh = scene.querySelector('.sleigh-vehicle');
      if (sleigh) {
        const sceneBox = scene.getBoundingClientRect();
        const box = sleigh.getBoundingClientRect();
        add(box.right - sceneBox.left - box.width * .17, box.top - sceneBox.top + box.height * .6, 3);
      }
    }
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 9 * dt;
      p.angle += dt * .7;
      const opacity = Math.min(1, p.life / p.maxLife * 1.4);
      ctx.globalAlpha = opacity;
      const r = p.radius * (.65 + .35 * p.life / p.maxLife);
      ctx.drawImage(spark, p.x - r, p.y - r, r * 2, r * 2);
      if (p.star) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;
        ctx.lineWidth = .75;
        ctx.beginPath();
        if (p.flake) {
          for (let arm = 0; arm < 6; arm++) {
            const angle = arm * Math.PI / 3;
            const x = Math.cos(angle) * r * .6;
            const y = Math.sin(angle) * r * .6;
            ctx.moveTo(0, 0); ctx.lineTo(x, y);
            for (const side of [-1, 1]) {
              ctx.moveTo(x * .65, y * .65);
              ctx.lineTo(x * .65 + Math.cos(angle + side * 2.2) * r * .2, y * .65 + Math.sin(angle + side * 2.2) * r * .2);
            }
          }
          ctx.stroke();
        } else {
          for (let corner = 0; corner < 10; corner++) {
            const angle = corner * Math.PI / 5 - Math.PI / 2;
            const radius = r * (corner % 2 ? .25 : .6);
            if (corner === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
            else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return {
    burst(kind = 'letter') {
      const target = scene.querySelector(kind === 'landing' ? '.sleigh-vehicle' : kind === 'reveal' ? '.letter-stationery' : '.letter-wax-seal');
      if (!target) return;
      const point = pointAt(target);
      add(point.x, point.y, kind === 'reveal' ? 65 : kind === 'landing' ? 22 : 45, true);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      particles.length = 0;
      ctx.clearRect(0, 0, width, height);
    }
  };
}

