import { sea } from './sea.js?v=2';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── The sea ─────────────────────────────────────────────── */
const buoy = $('buoy'), reading = $('reading'), contact = $('contact');
let told = 0;
const ok = sea($('sea'), {
  calm,
  // 0 at the top, 1 while reading, back to 0 as the contact section surfaces
  depth: () => {
    const down = scrollY / (innerHeight * .85), up = contact.getBoundingClientRect().top / (innerHeight * .8);
    return Math.max(0, Math.min(1, down, up));
  },
  dive: () => { const from = innerHeight * .85, to = contact.offsetTop - innerHeight * .5; return Math.max(0, Math.min(1, (scrollY - from) / (to - from))); },
  onBuoy: b => {
    buoy.classList.toggle('on', b.shown);
    if (!b.shown) return;
    const x = Math.min(innerWidth - 74, Math.max(74, b.x));
    buoy.style.transform = `translate(${x.toFixed(1)}px, ${(b.y - b.up).toFixed(1)}px)`;
    const now = performance.now();
    if (now - told > 120) { told = now; reading.textContent = `${Math.round(b.height)} px, ${b.slope < 0 ? '−' : '+'}${Math.abs(b.slope).toFixed(0)}°`; }
  },
});
if (!ok) document.documentElement.classList.add('no-sea');

/* ── Shared canvas helper: draws only while on screen ────── */
const PAPER = '#FFF6E8', SUN = '#FF8A3D', SEA = '#6FD6C4', DIM = 'rgba(255,246,232,.62)';
function stage(canvas, draw) {
  const c = canvas.getContext('2d'); let w = 0, h = 0, raf = 0, last = 0, seen = false;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); };
  const frame = now => {
    raf = 0; const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    c.clearRect(0, 0, w, h); const busy = draw(c, w, h, dt, now / 1000);
    if (seen && (!calm || busy)) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  new ResizeObserver(() => { size(); wake(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(canvas);
  return wake;
}
const font = (c, px, weight = 500) => { c.font = `${weight} ${px}px "Avenir Next", "Nunito Sans", sans-serif`; };

/* ── Freedom2Hear: bursts go into a queue, the model drains it steadily ── */
{
  const canvas = $('pipeline'), names = ['Facebook', 'Instagram', 'YouTube', 'TikTok'], RATE = 26, FULL = 260;
  const dots = []; let queue = 24, shown = 24, spike = 0, due = 0, drain = 0, spot = 0;
  const out = $('queued');
  const wake = stage(canvas, (c, w, h, dt, t) => {
    const small = w < 480, left = small ? 78 : 104, tx = w * (small ? .43 : .42), tw = w * (small ? .25 : .22), top = 34, bottom = h - 34, row = i => top + 14 + (bottom - top - 28) * i / 3, mid = (top + bottom) / 2, mx = w * .84;
    spike = Math.max(0, spike - dt); due += dt * (spike > 0 ? 165 : 14);
    while (due > 1) { due--; const i = Math.random() * 4 | 0; dots.push({ i, x: left, v: 150 + Math.random() * 90, k: 0 }); }
    if (queue >= 1) { drain += dt * Math.min(RATE, queue * .6); while (drain > 1 && queue >= 1) { drain--; queue--; dots.push({ i: spot++ % 3, x: tx + tw, v: 170, k: 1 }); } }
    shown += (queue - shown) * Math.min(1, dt * 5);
    font(c, small ? 13 : 15); c.textBaseline = 'middle';
    names.forEach((n, i) => { c.fillStyle = DIM; c.textAlign = 'left'; c.fillText(n, 0, row(i)); c.strokeStyle = 'rgba(255,246,232,.13)'; c.beginPath(); c.moveTo(left, row(i)); c.lineTo(tx, row(i)); c.stroke(); });
    // the queue is a tank of the same water
    const level = bottom - Math.min(1, shown / FULL) * (bottom - top - 8), rough = 2 + (spike > 0 ? 5 : 0);
    const surface = x => level + Math.sin(x * .045 + t * 2.2) * rough + Math.sin(x * .11 - t * 3.1) * rough * .35;
    c.save(); c.beginPath(); c.rect(tx, top, tw, bottom - top); c.clip();
    for (let j = 0; j < 12; j++) {
      c.beginPath(); for (let x = tx; x <= tx + tw + 4; x += 4) { const y = surface(x) + j * (4 + j * 1.5); x === tx ? c.moveTo(x, y) : c.lineTo(x, y); }
      if (!j) { c.save(); c.lineTo(tx + tw, bottom); c.lineTo(tx, bottom); c.fillStyle = 'rgba(26,92,102,.55)'; c.fill(); c.restore(); }
      c.strokeStyle = j ? `rgba(111,214,196,${.5 - j * .038})` : SUN; c.lineWidth = j ? 1 : 2; c.stroke();
    }
    c.restore(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,246,232,.5)'; c.beginPath(); c.moveTo(tx, top); c.lineTo(tx, bottom); c.lineTo(tx + tw, bottom); c.lineTo(tx + tw, top); c.stroke();
    c.textAlign = 'center'; c.fillStyle = PAPER; c.fillText('Queue', tx + tw / 2, 14); c.fillText('Model', mx, mid - (small ? 34 : 40));
    c.strokeStyle = PAPER; c.beginPath(); c.arc(mx, mid, small ? 17 : 22, 0, 7); c.stroke();
    for (let n = dots.length; n--;) {
      const d = dots[n]; d.x += d.v * dt; let y = row(d.i);
      if (d.k === 0 && d.x >= tx) { dots.splice(n, 1); queue = Math.min(FULL, queue + 1); continue; }
      if (d.k === 1) { if (d.x > w + 4) { dots.splice(n, 1); continue; } y = d.x < mx ? mid : mid + (d.i - 1) * Math.min(1, (d.x - mx) / (w - mx)) * h * .3; }
      c.fillStyle = d.k === 0 ? PAPER : d.x < mx ? SEA : [SEA, SUN, PAPER][d.i]; c.beginPath(); c.arc(d.x, y, 2.2, 0, 7); c.fill();
    }
    const label = `${Math.round(shown)} waiting`; if (out.textContent !== label) out.textContent = label;
    return spike > 0 || queue > 40;
  });
  $('spike').addEventListener('click', () => { spike = 1.4; wake(); });
}

/* ── Eagle: one line of concurrent users, then nine ──────── */
{
  const range = $('times'), said = $('timesnow'); let n = 9;
  const wake = stage($('scale'), (c, w, h, dt, t) => {
    n += (+range.value - n) * (calm ? 1 : Math.min(1, dt * 7));
    const gap = (h - 40) / 9;
    for (let i = 0; i < 9; i++) {
      const on = Math.max(0, Math.min(1, n - i)), y0 = h - 22 - i * gap;
      c.beginPath();
      for (let x = 0; x <= w; x += 4) { const s = x * .011 + t * (.5 + i * .05) + i * 1.9, y = y0 - Math.exp(2.3 * (Math.sin(s + .7 * Math.sin(s)) - 1)) * gap * 1.25 * on; x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.lineWidth = 1 + on * 1.2; c.strokeStyle = i ? `rgba(111,214,196,${.12 + on * .75})` : SUN; c.stroke();
    }
    return Math.abs(+range.value - n) > .01;
  });
  range.addEventListener('input', () => { said.textContent = range.value + '×'; range.setAttribute('aria-valuetext', range.value + ' times the original'); wake(); });
}

/* ── Copy the email address ──────────────────────────────── */
$('copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText('contact@robinmollah.com'); e.target.textContent = 'Copied'; }
  catch { e.target.textContent = 'contact@robinmollah.com'; }
  setTimeout(() => { e.target.textContent = 'Copy address'; }, 2500);
});
