import { useEffect, useRef } from 'react';
import cloudImage from './assets/cloud.webp';
import { dallasWeather, FRESH_FOR, SKIES } from './weather';

const FRAME = 1000 / 30;
const random = (a, b) => a + Math.random() * (b - a);
const tints = ['#dfe8ff', '#ffffff', '#ffffff', '#cddcff', '#ffe9cc', '#ffd9b0'];
// As in the real sky: a great many faint stars and only a few bright ones.
const brightness = () => { const m = Math.random() ** 5; return { r: 0.45 + m * 1.35, a: 0.3 + 0.3 * Math.random() + m * 0.4 }; };
const many = (n, make) => Array.from({ length: Math.round(n) }, make);

function startSky(canvas) {
  const g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const cloud = new Image();
  cloud.src = cloudImage;
  cloud.decode().then(() => { if (still.matches) draw(0, 0); }, () => {});
  const now = { ...SKIES.clear };
  let target = SKIES.clear, wind = 0.15;
  let W = 0, H = 0, frame = 0, last = 0;
  let stars = [], drops = [], flakes = [];
  let flash = 0, bolt = null, nextBolt = 4;

  // Strips of cloud at different heights and speeds: far ones are smaller and slower.
  const strips = [
    { y: -0.1, h: 0.42, speed: 0.004, a: 0.45, x: 0.2 },
    { y: -0.16, h: 0.62, speed: 0.008, a: 0.6, x: 0.65 },
    { y: 0.1, h: 0.5, speed: 0.013, a: 0.32, x: 0.4 },
  ];
  const drawCloud = (x, y, h, squash = 1) => {
    const w = (h * cloud.naturalWidth) / cloud.naturalHeight * squash;
    for (let at = -(((x % 1) + 1) % 1) * w; at < W; at += w) g.drawImage(cloud, at, y, w + 0.5, h);
  };

  const populate = () => {
    const area = W * H;
    stars = many(Math.min(900, area / 950), () => ({
      x: Math.random(), y: Math.random() ** 1.25, ...brightness(),
      pace: random(0.5, 2.2), phase: random(0, 7), tint: tints[Math.floor(Math.random() * tints.length)],
    }));
    drops = many(Math.min(420, area / 1900), (_, i) => ({ x: Math.random(), y: Math.random(), near: i % 3 === 0, v: random(0.85, 1.2) }));
    flakes = many(Math.min(170, area / 5200), () => ({ x: Math.random(), y: Math.random(), r: random(0.8, 2.6), v: random(0.05, 0.12), phase: random(0, 7) }));
  };

  const resize = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    populate();
    if (still.matches) draw(0, 0);
  };

  // A jagged channel that wanders down, throwing off thinner branches.
  const makeBolt = () => {
    const lines = [];
    const grow = (x, y, end, lean, width) => {
      const points = [[x, y]];
      while (y < end) {
        x += random(-9, 9) + lean; y += random(5, 13);
        points.push([x, y]);
        if (width > 0.7 && Math.random() < 0.07) grow(x, y, y + random(0.05, 0.16) * H, random(-7, 7), width * 0.45);
      }
      lines.push({ points, width });
    };
    grow(random(0.15, 0.85) * W, -10, random(0.45, 0.72) * H, random(-2, 2), 1.7);
    return lines;
  };

  const drawBolt = () => {
    g.lineJoin = 'round';
    for (const [spread, colour] of [[7, `rgba(140,165,255,${flash * 0.12})`], [3, `rgba(170,190,255,${flash * 0.22})`], [1, `rgba(244,246,255,${flash})`]]) {
      g.strokeStyle = colour;
      for (const { points, width } of bolt) {
        g.lineWidth = width * spread;
        g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      }
    }
  };

  const draw = (t, dt) => {
    g.clearRect(0, 0, W, H);

    if (now.stars > 0.01) for (const s of stars) {
      const twinkle = 0.68 + 0.32 * Math.sin(t * s.pace + s.phase);
      g.globalAlpha = s.a * twinkle * now.stars;
      g.fillStyle = s.tint;
      g.beginPath(); g.arc(s.x * W, s.y * H, s.r, 0, 7); g.fill();
      if (s.r > 1.25) { g.globalAlpha *= 0.13; g.beginPath(); g.arc(s.x * W, s.y * H, s.r * 3.4, 0, 7); g.fill(); }
    }

    if (cloud.naturalWidth) for (const [i, c] of strips.entries()) {
      c.x -= dt * c.speed * (wind < 0 ? -1 : 1) * (0.6 + Math.abs(wind) * 2);
      if (now.cloud > 0.01) {
        g.globalAlpha = Math.min(1, c.a * now.cloud * (1 + flash * 0.9));
        drawCloud(c.x, c.y * H, c.h * H);
      }
      if (now.fog > 0.01) {
        g.globalAlpha = now.fog * 0.5;
        drawCloud(c.x * 0.7 + i * 0.3, (0.2 + i * 0.22) * H, H * 0.6, 2.4);
      }
    }

    if (now.rain > 0.01) for (const near of [false, true]) {
      g.globalAlpha = now.rain * (near ? 0.34 : 0.2);
      g.strokeStyle = '#b9cbe8';
      g.lineWidth = near ? 1.1 : 0.7;
      g.beginPath();
      const length = near ? 30 : 15, speed = near ? 1.5 : 1.05, slant = wind * 0.4;
      for (const d of drops) {
        if (d.near !== near) continue;
        d.y += dt * speed * d.v;
        d.x += (dt * speed * d.v * slant * H) / W;
        if (d.y > 1.05) { d.y = random(-0.15, 0); d.x = Math.random(); }
        const x = (((d.x % 1) + 1) % 1) * W, y = d.y * H;
        g.moveTo(x, y); g.lineTo(x - length * slant, y - length);
      }
      g.stroke();
    }

    if (now.snow > 0.01) {
      g.globalAlpha = now.snow * 0.8;
      g.fillStyle = '#e8eefb';
      g.beginPath();
      for (const f of flakes) {
        f.y += dt * f.v; f.x += dt * wind * 0.05;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        const x = (((f.x % 1) + 1) % 1) * W + Math.sin(t * 0.8 + f.phase) * 10, y = f.y * H;
        g.moveTo(x + f.r, y); g.arc(x, y, f.r, 0, 7);
      }
      g.fill();
    }

    // Lightning: one soft flash at a time, many seconds apart.
    if (now.storm > 0.5 && dt) {
      nextBolt -= dt;
      if (nextBolt <= 0) { flash = 1; bolt = makeBolt(); nextBolt = random(7, 15); }
    }
    if (flash > 0.01) {
      g.globalAlpha = 1;
      g.fillStyle = `rgba(150,170,225,${flash * 0.2})`;
      g.fillRect(0, 0, W, H);
      drawBolt();
      flash *= Math.exp(-dt * 3.2);
    }
    g.globalAlpha = 1;
  };

  const tick = (at) => {
    frame = requestAnimationFrame(tick);
    if (at - last < FRAME - 2) return;
    const dt = Math.min(0.1, (at - last) / 1000);
    last = at;
    for (const k in now) now[k] += (target[k] - now[k]) * Math.min(1, dt * 1.2);
    draw(at / 1000, dt);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (still.matches) { Object.assign(now, target); draw(0, 0); }
    else if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  resize();
  run();

  return {
    set(weather) { target = SKIES[weather.kind]; wind = weather.wind; if (still.matches) run(); },
    stop() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', run);
      still.removeEventListener('change', run);
    },
  };
}

export default function Sky() {
  const ref = useRef(null);
  useEffect(() => {
    const sky = startSky(ref.current);
    let live = true;
    // If the weather can't be reached the sky simply stays as it is.
    const look = () => dallasWeather().then((w) => live && sky.set(w), () => {});
    look();
    const timer = setInterval(() => { if (!document.hidden) look(); }, FRESH_FOR);
    return () => { live = false; clearInterval(timer); sky.stop(); };
  }, []);
  return <canvas ref={ref} className="sky" aria-hidden="true" />;
}
