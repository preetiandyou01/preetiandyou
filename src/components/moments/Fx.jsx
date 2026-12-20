import { useEffect, useRef } from 'react';

// Full-screen canvas effects for the digital gifts: fireworks, confetti, hearts, rain, stars.
// `burst` is a counter: each time it goes up, a big burst is fired (on a tap, at midnight...).
const PALETTES = {
  fireworks: ['#FFD166', '#FF6B9A', '#7BDFF2', '#F7F7FF', '#C77DFF', '#FF9F1C'],
  confetti: ['#FF2E74', '#FFD166', '#06D6A0', '#118AB2', '#FF9F1C', '#C77DFF'],
  hearts: ['#FF5C8A', '#FF8FAB', '#FFC2D1', '#FF2E74'],
  gold: ['#F5D58A', '#E9C46A', '#FFF1C1', '#D4A373'],
};

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.fill();
}

export default function Fx({ mode = 'none', burst = 0, palette }) {
  const ref = useRef(null);
  const queue = useRef(0);
  const seen = useRef(burst);

  useEffect(() => {
    if (burst > seen.current) queue.current += burst - seen.current;
    seen.current = burst;
  }, [burst]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || mode === 'none') return undefined;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const colors = PALETTES[palette] || PALETTES[mode] || PALETTES.confetti;
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const parts = [];
    const stars = mode === 'stars' || mode === 'fireworks'
      ? Array.from({ length: reduce ? 40 : 90 }, () => ({ x: Math.random(), y: Math.random() * 0.8, r: rand(0.4, 1.6), p: Math.random() * 6 }))
      : [];
    const max = reduce ? 120 : 600;

    const firework = (x = w * rand(0.15, 0.85), y = h * rand(0.12, 0.45)) => {
      const c = pick(colors);
      const n = reduce ? 24 : 70;
      for (let i = 0; i < n; i += 1) {
        const a = (Math.PI * 2 * i) / n;
        const sp = rand(1.5, 4.2);
        parts.push({ k: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: rand(0.01, 0.02), c, s: rand(1.4, 2.4) });
      }
    };
    const confetti = (n, fromTop = true) => {
      for (let i = 0; i < n; i += 1) {
        parts.push({
          k: 'paper', x: fromTop ? rand(0, w) : w / 2 + rand(-40, 40), y: fromTop ? rand(-40, -10) : h * 0.55,
          vx: fromTop ? rand(-0.6, 0.6) : rand(-6, 6), vy: fromTop ? rand(1, 2.6) : rand(-11, -5),
          r: rand(0, Math.PI), vr: rand(-0.15, 0.15), c: pick(colors), s: rand(5, 9), life: 1, decay: 0.004,
        });
      }
    };
    const hearts = (n, burstFrom) => {
      for (let i = 0; i < n; i += 1) {
        parts.push({
          k: 'heart', x: burstFrom ? w / 2 + rand(-30, 30) : rand(0, w), y: burstFrom ? h * 0.55 : h + 20,
          vx: burstFrom ? rand(-3, 3) : rand(-0.3, 0.3), vy: burstFrom ? rand(-7, -3) : rand(-1.6, -0.6),
          c: pick(colors), s: rand(10, 22), life: 1, decay: burstFrom ? 0.008 : 0.003, sway: rand(0, 6),
        });
      }
    };

    let last = performance.now();
    let clock = 0;
    let raf = 0;
    const loop = (now) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      clock += dt;
      ctx.clearRect(0, 0, w, h);

      // Bursts asked for by the page.
      while (queue.current > 0) {
        queue.current -= 1;
        if (mode === 'fireworks') { firework(); firework(); firework(w / 2, h * 0.3); }
        else if (mode === 'hearts') hearts(reduce ? 10 : 40, true);
        else confetti(reduce ? 30 : 140, false);
      }
      // Gentle background motion.
      if (parts.length < max) {
        if (mode === 'fireworks' && Math.random() < (reduce ? 0.006 : 0.025) * dt) firework();
        if (mode === 'confetti' && Math.random() < 0.25 * dt) confetti(1);
        if (mode === 'hearts' && Math.random() < 0.08 * dt) hearts(1);
        if (mode === 'rain' && !reduce) for (let i = 0; i < 3; i += 1) parts.push({ k: 'drop', x: rand(-20, w), y: rand(-60, -10), vy: rand(9, 14), life: 1, decay: 0, l: rand(10, 22) });
      }

      for (const s of stars) {
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 0.04 + s.p);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.life -= p.decay * dt;
        if (p.k === 'spark') { p.vy += 0.045 * dt; p.vx *= 0.985; p.vy *= 0.985; }
        if (p.k === 'paper') { p.vy = Math.min(p.vy + 0.18 * dt, 3); p.vx *= 0.99; p.r += p.vr * dt; }
        if (p.k === 'heart') { p.vy = Math.max(p.vy + 0.05 * dt, -1.6); p.x += Math.sin((clock + p.sway * 20) * 0.03) * 0.4; }
        p.x += (p.vx || 0) * dt;
        p.y += p.vy * dt;
        if (p.life <= 0 || p.y > h + 40 || p.y < -60) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.c;
        if (p.k === 'spark') { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill(); }
        else if (p.k === 'paper') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
        else if (p.k === 'heart') heart(ctx, p.x, p.y, p.s);
        else if (p.k === 'drop') { ctx.globalAlpha = 0.35; ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2, p.y + p.l); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [mode, palette]);

  if (mode === 'none') return null;
  return <canvas ref={ref} className="mo-fx" aria-hidden="true" />;
}
