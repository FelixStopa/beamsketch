// laserart.js — kleine Laser-Animation für den Einrichtungs-Assistenten: Ein Laserstrahl brennt eine Form
// in eine dunkle Platte (Strahl, Funke, Glühen), dann leuchtet sie nach und blendet aus; in einer Schleife.
// Gleiches Bild wie in der Mac-/iPad-App (dort LaserCloud). Ohne Bewegung (prefers-reduced-motion) steht das
// fertige Bild. Die Animation läuft nur, solange der Canvas im Dokument hängt.
import { h } from './ui.js';

const GLOW = '#29e0c9', HOT = '#a6fff0';

// geschlossene Linie aus Punkten in einem Feld von 100 × 64
export const SHAPES = {
  // Herz (Parameterkurve)
  heart() {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const t = Math.PI - i / 160 * 2 * Math.PI;
      const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      pts.push([50 + x * 1.75, 31 - y * 1.75]);
    }
    return pts;
  },
  // Wolke: Umriss aus abgerundetem Rechteck und zwei Kreisen (Vereinigung), sortiert nach dem Winkel um die Mitte
  cloud() {
    const circles = [[36, 32, 18], [62, 24, 22]];
    const rr = { x: 4, y: 32, w: 92, h: 30, r: 15 };
    const inRR = (x, y) => {
      const cx = Math.min(Math.max(x, rr.x + rr.r), rr.x + rr.w - rr.r), cy = Math.min(Math.max(y, rr.y + rr.r), rr.y + rr.h - rr.r);
      return (x - cx) ** 2 + (y - cy) ** 2 < rr.r ** 2 - 0.5 && x > rr.x && x < rr.x + rr.w && y > rr.y && y < rr.y + rr.h;
    };
    const inC = (x, y, skip) => circles.some((c, i) => i !== skip && (x - c[0]) ** 2 + (y - c[1]) ** 2 < c[2] ** 2 - 0.5);
    const raw = [];
    circles.forEach(([cx, cy, r], i) => { for (let k = 0; k < 220; k++) { const a = k / 220 * 2 * Math.PI; const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (!inRR(x, y) && !inC(x, y, i)) raw.push([x, y]); } });
    // Rand des abgerundeten Rechtecks abtasten
    const { x, y, w, h: hh, r } = rr;
    const edge = [];
    for (let k = 0; k <= 60; k++) edge.push([x + r + (w - 2 * r) * k / 60, y + hh]);
    for (let k = 0; k <= 30; k++) { const a = Math.PI / 2 - k / 30 * Math.PI; edge.push([x + w - r + r * Math.cos(a), y + hh - r + r * Math.sin(a)]); }
    for (let k = 0; k <= 60; k++) edge.push([x + w - r - (w - 2 * r) * k / 60, y]);
    for (let k = 0; k <= 30; k++) { const a = -Math.PI / 2 - k / 30 * Math.PI; edge.push([x + r + r * Math.cos(a), y + r + r * Math.sin(a)]); }
    for (const p of edge) if (!inC(p[0], p[1], -1)) raw.push(p);
    const c = [50, 40];
    raw.sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
    // Start unten links, im Uhrzeigersinn wie in der App
    const start = raw.findIndex(p => p[1] > 60 && p[0] < 30);
    return start > 0 ? raw.slice(start).concat(raw.slice(0, start), [raw[start]]) : raw.concat([raw[0]]);
  }
};

/** Canvas mit Animation; shape: Name aus SHAPES oder Punktliste (Feld 100 × 64) */
export function laserArt(shape = 'cloud', { height = 200 } = {}) {
  const pts = typeof shape === 'string' ? SHAPES[shape]() : shape;
  // Länge je Punkt, damit der Strahl gleichmäßig schnell läuft
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const cv = h('canvas', { class: 'laserart', 'aria-hidden': 'true', style: { height: height + 'px' } });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  let started = false;

  function frame(now) {
    if (started && !cv.isConnected) return;   // Fenster geschlossen
    if (cv.isConnected) started = true;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 600, H = cv.clientHeight || height;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, W, H, still ? 5 : ((now - t0) / 1000) % 7);
    if (!still || !started) requestAnimationFrame(frame);
  }

  function draw(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2b3542'); bg.addColorStop(1, '#141c24');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Raster
    ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = (W % 24) / 2; x < W; x += 24) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); }
    for (let y = (H % 24) / 2; y < H; y += 24) { ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); }
    ctx.stroke();

    const k = Math.min(H * 0.66 / 64, W * 0.6 / 100), ox = W / 2 - 50 * k, oy = H * 0.56 - 32 * k;
    const P = i => [ox + pts[i][0] * k, oy + pts[i][1] * k];
    const path = upto => {
      ctx.beginPath();
      let last = P(0); ctx.moveTo(...last);
      for (let i = 1; i < pts.length; i++) {
        if (len[i] > upto) {
          const f = (upto - len[i - 1]) / (len[i] - len[i - 1] || 1), a = P(i - 1), b = P(i);
          last = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; ctx.lineTo(...last); return last;
        }
        last = P(i); ctx.lineTo(...last);
      }
      return last;
    };
    const burning = t < 4, f = burning ? Math.max(0.002, t / 4) : 1;
    const fade = t > 6.2 ? Math.max(0, 1 - (t - 6.2) / 0.7) : 1;
    // Vorzeichnung gestrichelt
    ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 1.5; path(total); ctx.closePath(); ctx.stroke(); ctx.restore();
    // nachglühende Fläche
    if (!burning) { ctx.save(); ctx.globalAlpha = 0.14 * Math.min(1, (t - 4) / 0.6) * fade; ctx.fillStyle = GLOW; path(total); ctx.closePath(); ctx.fill(); ctx.restore(); }
    // gebrannte Linie mit Glühen
    ctx.save(); ctx.globalAlpha = fade; ctx.shadowColor = 'rgba(41,224,201,.9)'; ctx.shadowBlur = 12;
    ctx.strokeStyle = GLOW; ctx.lineWidth = 3.5; ctx.lineCap = ctx.lineJoin = 'round';
    const tip = path(total * f); if (!burning) ctx.closePath(); ctx.stroke(); ctx.restore();
    if (!burning) return;
    // Strahl von oben und Funke
    const [px, py] = tip;
    ctx.save(); ctx.shadowColor = GLOW; ctx.shadowBlur = 10;
    const g = ctx.createLinearGradient(0, 0, 0, py); g.addColorStop(0, 'rgba(41,224,201,.15)'); g.addColorStop(1, HOT);
    ctx.strokeStyle = g; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(px, -4); ctx.lineTo(px, py); ctx.stroke();
    const r = 11 + 2.5 * Math.sin(t * 23);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.36 : r; ctx[i ? 'lineTo' : 'moveTo'](px + Math.sin(a) * q, py - Math.cos(a) * q); }
    ctx.closePath(); ctx.fillStyle = HOT; ctx.fill(); ctx.restore();
  }

  requestAnimationFrame(frame);
  return cv;
}
