import { useEffect, useRef } from 'react';

// Full-screen canvas effects for the digital gifts.
// Modes: fireworks, confetti, hearts, petals, gold, snow, smileys, marigold, stars, rain, none.
// `burst` is a counter: each time it goes up, a big burst is fired (on a tap, at midnight...).
const PALETTES = {
  fireworks: ['#FFD166', '#FF6B9A', '#7BDFF2', '#F7F7FF', '#C77DFF', '#FF9F1C'],
  confetti: ['#FF2E74', '#FFD166', '#06D6A0', '#118AB2', '#FF9F1C', '#C77DFF'],
  hearts: ['#FF5C8A', '#FF8FAB', '#FFC2D1', '#FF2E74'],
  petals: ['#E63462', '#FF7096', '#C9184A', '#FF8FA3'],
  gold: ['#F5D58A', '#E9C46A', '#FFF1C1', '#D4A373', '#FFE08A'],
  marigold: ['#FF9F1C', '#FFBF00', '#F77F00', '#FFD166'],
};
const SMILEYS = ['😄', '😂', '🥳', '😎', '🤪', '💛'];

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
    const stars = ['stars', 'fireworks', 'gold', 'snow'].includes(mode)
      ? Array.from({ length: reduce ? 40 : 90 }, () => ({ x: Math.random(), y: Math.random() * 0.85, r: rand(0.4, 1.6), p: Math.random() * 6 }))
      : [];
    const max = reduce ? 120 : 650;

    const firework = (x = w * rand(0.15, 0.85), y = h * rand(0.12, 0.45), list = colors) => {
      const c = pick(list);
      const n = reduce ? 24 : 72;
      for (let i = 0; i < n; i += 1) {
        const a = (Math.PI * 2 * i) / n;
        const sp = rand(1.5, 4.4);
        parts.push({ k: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: rand(0.01, 0.02), c, s: rand(1.4, 2.4) });
      }
    };
    const paper = (n, fromTop) => {
      for (let i = 0; i < n; i += 1) {
        parts.push({
          k: 'paper', x: fromTop ? rand(0, w) : w / 2 + rand(-40, 40), y: fromTop ? rand(-40, -10) : h * 0.6,
          vx: fromTop ? rand(-0.6, 0.6) : rand(-7, 7), vy: fromTop ? rand(1, 2.6) : rand(-12, -5),
          r: rand(0, Math.PI), vr: rand(-0.15, 0.15), c: pick(colors), s: rand(5, 9), life: 1, decay: 0.004,
        });
      }
    };
    const hearts = (n, fromMid) => {
      for (let i = 0; i < n; i += 1) {
        parts.push({
          k: 'heart', x: fromMid ? w / 2 + rand(-30, 30) : rand(0, w), y: fromMid ? h * 0.55 : h + 20,
          vx: fromMid ? rand(-4, 4) : rand(-0.3, 0.3), vy: fromMid ? rand(-8, -3) : rand(-1.6, -0.6),
          c: pick(colors), s: rand(10, 24), life: 1, decay: fromMid ? 0.008 : 0.003, sway: rand(0, 6),
        });
      }
    };
    const petals = (n, spread = false) => {
      for (let i = 0; i < n; i += 1) {
        parts.push({
          k: 'petal', x: rand(-20, w + 20), y: spread ? rand(-h * 0.5, -10) : rand(-40, -10), vx: rand(-0.4, 0.8), vy: rand(0.8, 1.8),
          r: rand(0, Math.PI * 2), vr: rand(-0.05, 0.05), c: pick(colors), s: rand(7, 12), life: 1, decay: 0, sway: rand(0, 6),
        });
      }
    };
    const flakes = (n, spread = false) => {
      for (let i = 0; i < n; i += 1) parts.push({ k: 'flake', x: rand(0, w), y: spread ? rand(-h, 0) : -10, vx: 0, vy: rand(0.6, 1.6), s: rand(1.5, 3.8), life: 1, decay: 0, sway: rand(0, 6) });
    };
    const emoji = (n, fromMid) => {
      for (let i = 0; i < n; i += 1) {
        parts.push({
          k: 'emoji', t: pick(SMILEYS), x: fromMid ? w / 2 + rand(-40, 40) : rand(0, w), y: fromMid ? h * 0.6 : h + 30,
          vx: fromMid ? rand(-5, 5) : rand(-0.3, 0.3), vy: fromMid ? rand(-10, -4) : rand(-1.6, -0.7), s: rand(18, 30), life: 1, decay: fromMid ? 0.007 : 0.003,
        });
      }
    };
    const glitter = (n) => {
      for (let i = 0; i < n; i += 1) parts.push({ k: 'glint', x: rand(0, w), y: rand(0, h), vx: 0, vy: rand(-0.4, -0.1), c: pick(colors), s: rand(1, 2.6), life: 1, decay: rand(0.006, 0.014) });
    };

    let last = performance.now();
    let clock = 0;
    let raf = 0;
    const loop = (now) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      clock += dt;
      ctx.clearRect(0, 0, w, h);

      while (queue.current > 0) {
        queue.current -= 1;
        if (mode === 'fireworks') { firework(); firework(); firework(w / 2, h * 0.3); }
        else if (mode === 'gold') { firework(w * 0.3, h * 0.3); firework(w * 0.7, h * 0.25); glitter(60); }
        else if (mode === 'hearts') hearts(reduce ? 10 : 45, true);
        else if (mode === 'petals' || mode === 'marigold') petals(reduce ? 15 : 55, true);
        else if (mode === 'snow') flakes(reduce ? 40 : 160, true);
        else if (mode === 'smileys') emoji(reduce ? 8 : 30, true);
        else paper(reduce ? 30 : 150, false);
      }
      if (parts.length < max) {
        if (mode === 'fireworks' && Math.random() < (reduce ? 0.006 : 0.025) * dt) firework();
        if (mode === 'confetti' && Math.random() < 0.25 * dt) paper(1, true);
        if (mode === 'hearts' && Math.random() < 0.08 * dt) hearts(1);
        if ((mode === 'petals' || mode === 'marigold') && Math.random() < 0.12 * dt) petals(1);
        if (mode === 'snow' && Math.random() < 0.6 * dt) flakes(1);
        if (mode === 'gold' && Math.random() < 0.5 * dt) glitter(1);
        if (mode === 'smileys' && Math.random() < 0.04 * dt) emoji(1);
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
        else if (p.k === 'paper') { p.vy = Math.min(p.vy + 0.18 * dt, 3); p.vx *= 0.99; p.r += p.vr * dt; }
        else if (p.k === 'heart') { p.vy = Math.max(p.vy + 0.05 * dt, -1.6); p.x += Math.sin((clock + p.sway * 20) * 0.03) * 0.4; }
        else if (p.k === 'emoji') { p.vy = Math.max(p.vy + 0.08 * dt, -1.6); p.vx *= 0.98; }
        else if (p.k === 'petal') { p.vy = Math.min(p.vy + 0.02 * dt, 1.8); p.r += p.vr * dt; p.x += Math.sin((clock + p.sway * 30) * 0.025) * 0.8; }
        else if (p.k === 'flake') p.x += Math.sin((clock + p.sway * 30) * 0.02) * 0.5;
        p.x += (p.vx || 0) * dt;
        p.y += p.vy * dt;
        if (p.life <= 0 || p.y > h + 40 || p.y < -h - 60) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.c || '#fff';
        if (p.k === 'spark' || p.k === 'glint') {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
        } else if (p.k === 'paper') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
        } else if (p.k === 'heart') heart(ctx, p.x, p.y, p.s);
        else if (p.k === 'petal') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha *= 0.9;
          ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else if (p.k === 'flake') {
          ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
        } else if (p.k === 'emoji') {
          ctx.font = `${p.s}px serif`; ctx.fillText(p.t, p.x, p.y);
        } else if (p.k === 'drop') {
          ctx.globalAlpha = 0.35; ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2, p.y + p.l); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    if (mode === 'snow') flakes(reduce ? 30 : 90, true);
    if (mode === 'petals' || mode === 'marigold') petals(reduce ? 8 : 25, true);
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [mode, palette]);

  if (mode === 'none') return null;
  return <canvas ref={ref} className="mo-fx" aria-hidden="true" />;
}
