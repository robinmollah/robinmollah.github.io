// The sea behind the profile. Adapted from the opening screen of Dheu (dheu.robinmollah.com).
// A buoy rides the fifth swell and samples it. Scrolling sinks the camera below the surface.
const WAVES = `
uniform vec2 R, K; uniform vec3 M; uniform float T, U;
const float BASE[6] = float[6](.450, .400, .335, .260, .165, .010), AMP[6] = float[6](.036, .058, .084, .118, .170, .150), FREQ[6] = float[6](7.6, 5.9, 4.7, 3.7, 2.75, 2.1), GO[6] = float[6](.16, .22, .30, .40, .62, .80), PH[6] = float[6](.4, 2.7, 5.1, 1.5, 4.4, 2.2);
float high(float px, int i) {
  float x = px / U, s = x * FREQ[i] + T * GO[i] + PH[i]; s += .72 * sin(s + .75);
  float big = exp(2.3 * (sin(s) - 1.)) * (1. + .30 * sin(s * .37 + PH[i])), roll = sin(s * .43 + T * .11 + PH[i] * 2.), chop = sin(x * FREQ[i] * 3.7 + T * GO[i] * 2.1) * .035 + sin(x * FREQ[i] * 6.3 - T * .5) * .010;
  float m = (px - M.x) / (U * .20), d = abs(px - K.x) / U - K.y * .55, near = .25 + .15 * float(i);
  float push = (M.y * .06 * exp(-m * m) + .06 * exp(-d * d * 180.) * exp(-K.y * 1.2)) * near;   // the pointer lifts the water; a click sends a pulse out both ways
  return BASE[i] * R.y + AMP[i] * U * (big + roll * .28 + chop) + push * U;
}`;

const VERT = `#version 300 es
precision highp float;
${WAVES}
uniform float B; flat out vec3 buoy;
void main() {
  float e = .03 * U, a = high(B - e, 4), b = high(B + e, 4);
  buoy = vec3(B, (a + b) * .5, atan(b - a, 2. * e));
  gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
}`;

const FRAG = `#version 300 es
precision highp float;
${WAVES}
uniform float IN, S, DPR, D, Y; flat in vec3 buoy; out vec4 o;
const vec3 INK = vec3(.102, .114, .141), SUN = vec3(1., .541, .239), PAPER = vec3(1., .965, .91), SEA = vec3(.10, .36, .40);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
vec3 sky(vec2 c) {
  vec2 s = vec2(R.x * .5, BASE[0] * R.y); float y = (c.y - s.y) / R.y; vec2 q = (c - s) / U;
  vec3 k = mix(vec3(.125, .150, .205), vec3(.060, .072, .102), smoothstep(-.05, .5, y));
  float low = dot(q * vec2(.85, 3.6), q * vec2(.85, 3.6)), core = length(q * vec2(1., 1.25));
  return k + vec3(.62, .20, .17) * .50 * exp(-low * 1.5) + SUN * .52 * exp(-low * 6.) + mix(SUN, PAPER, .5) * .34 * exp(-core * core * 95.);
}
vec3 water(vec2 c, int i, float h, float sl) {
  float n = float(i) / 5., x = c.x / U, d = max(h - c.y, 0.) / U / sqrt(1. + sl * sl), rel = (h - BASE[i] * R.y) / (AMP[i] * U), top = clamp(rel, 0., 1.2), tall = log(1. + exp(rel * 5.)) / 5.;
  float sunny = exp(-pow((c.x / R.x - .5) * 2.1, 2.)), face = smoothstep(-.55, .75, sl * sign(.5 - c.x / R.x + .0001) * min(1., abs(c.x / R.x - .5) * 5.));
  vec3 k = mix(vec3(.185, .165, .190), INK * .50, smoothstep(0., .8, n)) * mix(1.1, .72, smoothstep(0., .30, d));
  k += SEA * (.24 + .74 * top * top) * exp(-d * mix(26., 8.5, n)) * mix(.35, 1., n);
  k += SUN * exp(-d * mix(30., 13., n)) * (.10 + .34 * face) * (.25 + .75 * sunny) * mix(1., .75, n);
  float bend = noise(vec2(x * 2.2 + T * GO[i] * .35, float(i) * 7.)) * 1.7 + noise(vec2(x * 5.5 + T * GO[i] * .8, float(i) * 3. + d * 5.)) * .55;
  float q = pow(d / (.30 + .95 * tall), .70) * mix(38., 25., n) + bend, w = max(fwidth(q), .001), line = 1. - smoothstep(0., 1.25 * w, abs(fract(q) - .5) - .02);
  line *= smoothstep(.75, .2, w) * smoothstep(0., .012, d) * exp(-d * mix(13., 5.2, n)) * (.35 + .65 * noise(vec2(x * 3.1 - T * .12, q * .35)));
  k += mix(SUN, PAPER, .45) * line * (.13 + .30 * sunny * (.4 + face)) * mix(.8, 1., n);
  k += PAPER * line * smoothstep(.62, .9, noise(vec2(x * 21. + T * .5, floor(q) * 5.3 - T * .4))) * sunny * exp(-d * 9.) * .75;
  return k;
}
// Below the surface. D is how far down the page is, 0 to 1; Y is the scroll, so the currents pass slower than the text.
vec3 under(vec2 c) {
  vec2 v = c / R; float x = c.x / U, y = c.y / U, p = clamp(D + (.5 - v.y) * .16, 0., 1.);
  float light = max(exp(-p * 3.2), .85 * smoothstep(.72, 1.05, p));                 // bright under the surface, dark in the middle, bright again on the way up
  vec3 k = mix(vec3(.042, .084, .108), vec3(.044, .118, .142), light);
  k += SEA * .05 * light * v.y;
  float a = (x - .5 * R.x / U) / (1.9 - v.y) + .15, ray = noise(vec2(a * 5. + T * .05, T * .07)) * noise(vec2(a * 13. - T * .08, 4.));
  k += vec3(.32, .62, .56) * smoothstep(.22, .75, ray) * light * v.y * v.y * .055;      // light falling through the waves
  vec2 m = (c - M.xz) / U; float w = y - Y;
  float bend = noise(vec2(x * 1.1 + T * .03, w * 1.3)) * 3.4 + noise(vec2(x * 2.6 - T * .04, w * 2.7 + 9.)) * .9 + M.y * .35 * exp(-dot(m, m) * 22.);
  float q = w * 9. + bend, f = max(fwidth(q), .001), line = 1. - smoothstep(0., 1.3 * f, abs(fract(q) - .5) - .01);
  float glow = noise(vec2(x * 1.7 - T * .10, floor(q) * 3.7));                        // each current is brighter along part of its length
  k += mix(vec3(.30, .66, .62), SUN, .25 * step(.80, hash(vec2(floor(q), 3.)))) * line * smoothstep(.30, .85, glow) * mix(.035, .05, light);
  return k;
}
void main() {
  vec2 c = gl_FragCoord.xy;
  if (S >= 1.) { o = vec4(under(c) + (hash(c + fract(T) * 61.) - .5) / 170., 1.); return; }
  float rise = S * 1.3 * R.y; vec3 k = sky(c - vec2(0., rise * .12));
  for (int i = 0; i < 6; i++) {
    float far = float(5 - i) / 5., y = c.y - rise * mix(1., .35, far), h = high(c.x, i), s = (high(c.x + 2. * DPR, i) - h) / (2. * DPR), r = sqrt(1. + s * s), cover = smoothstep(-.75, .75, (h - y) / r);
    if (i == 5) {      // buoy and samples belong to swell 4, behind the nearest one
      float g = .030 * U, at = (floor(c.x / g) + .5) * g, near = exp(-pow((at - buoy.x) / (U * .26), 2.)), top = high(at, 4), stem = smoothstep(DPR, .3 * DPR, abs(c.x - at)) * step(y, top) * exp(-(top - y) / (U * .085));
      k += mix(SUN, PAPER, .6) * stem * near * .55;
      k = mix(k, PAPER, smoothstep(2.6 * DPR, 1.6 * DPR, length(vec2(c.x - at, y - top))) * smoothstep(.12, .5, near));
      float z = .021 * U, a = buoy.z * .8; vec2 b = vec2(c.x, y) - buoy.xy, u = vec2(cos(a), sin(a)); b = vec2(dot(b, u), dot(b, vec2(-u.y, u.x))) / z;
      float hull = seg(b, vec2(-.85, .22), vec2(.85, .22)) - .46, cage = min(min(seg(b, vec2(-.62, .6), vec2(-.16, 2.5)), seg(b, vec2(.62, .6), vec2(.16, 2.5))), seg(b, vec2(-.4, 1.5), vec2(.4, 1.5))) - .085, lamp = length(b - vec2(0., 2.8)) - .27;
      k += SUN * exp(-dot(b - vec2(0., 2.8), b - vec2(0., 2.8)) * .16) * .5;
      k = mix(k, PAPER, smoothstep(.75, -.75, min(hull, cage) * z)); k = mix(k, mix(SUN, PAPER, .25), smoothstep(.75, -.75, lamp * z));
    }
    if (cover > 0.) {
      vec3 v = water(vec2(c.x, y), i, h, s); float edge = exp(-abs(h - y) / r / (DPR * 1.1)), sunny = exp(-pow((c.x / R.x - .5) * 2., 2.));
      v += mix(SUN, PAPER, .35) * edge * mix(.22, .30, float(i) / 5.) * (.25 + sunny);
      if (i == 4) {    // what the buoy has just measured still glows behind it
        float been = smoothstep(.02 * U, -.06 * U, c.x - buoy.x), old = exp(-(buoy.x - c.x) / U * 2.2);
        v += SUN * been * old * (exp(-abs(h - y) / r / (DPR * 1.7)) * 1.25 + exp(-(h - y) / r / (U * .020)) * .5);
      }
      k = mix(k, v, cover);
    }
  }
  float sunk = smoothstep(.02, .38, (high(c.x, 5) - c.y + rise) / U) * smoothstep(.06, .32, S);      // the water takes over just below the nearest crest
  k *= mix(1., .80, smoothstep(.35, 1.1, length((c / R - vec2(.5, .45)) * vec2(1., .9))));
  k = mix(INK, k, IN); k += (hash(c + fract(T) * 61.) - .5) / 170.;
  o = vec4(mix(k, under(c), max(smoothstep(.42, 1., S), sunk)), 1.);
}`;

// The same swell in JavaScript, so the readout shows the water's real height and slope.
function crest(px, { h, U, T, mx, my, kx, ky }) {
  const x = px / U; let s = x * 2.75 + T * .62 + 4.4; s += .72 * Math.sin(s + .75);
  const big = Math.exp(2.3 * (Math.sin(s) - 1)) * (1 + .30 * Math.sin(s * .37 + 4.4)), roll = Math.sin(s * .43 + T * .11 + 8.8);
  const chop = Math.sin(x * 2.75 * 3.7 + T * .62 * 2.1) * .035 + Math.sin(x * 2.75 * 6.3 - T * .5) * .010;
  const m = (px - mx) / (U * .20), d = Math.abs(px - kx) / U - ky * .55;
  return .165 * h + .170 * U * (big + roll * .28 + chop) + (my * .06 * Math.exp(-m * m) + .06 * Math.exp(-d * d * 180) * Math.exp(-ky * 1.2)) * .85 * U;
}

/** Starts the sea. `depth()` says how far the surface has gone from view and `dive()` how far through the water the page is, both 0 to 1. Returns false without WebGL 2. */
export function sea(canvas, { calm, depth, dive, onBuoy }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return false;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return false; }
  gl.useProgram(prog);
  const u = Object.fromEntries(['R', 'T', 'U', 'M', 'K', 'B', 'IN', 'S', 'DPR', 'D', 'Y'].map(n => [n, gl.getUniformLocation(prog, n)]));

  let budget = 2.2e6, dpr = 1, w = 1, h = 1, U = 1;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt(budget / (innerWidth * innerHeight * d * d)));
    dpr = d * k; w = canvas.width = Math.max(1, Math.round(innerWidth * dpr)); h = canvas.height = Math.max(1, Math.round(innerHeight * dpr));
    U = Math.min(h, w * 1.35); gl.viewport(0, 0, w, h);
  };
  size();

  // x positions are fractions of the width, so a resize keeps everything in place
  let t = 20, on = calm ? 1 : 0, last = 0, bx = calm ? .7 : -.08, bv = 0, goal = .7, mx = .5, my = 0, py = .5, push = 0, kx = 0, age = 9, slow = 0, raf = 0, lost = false;
  const draw = now => {
    raf = 0; if (lost) return;
    const raw = last ? (now - last) / 1000 : 0, dt = Math.min(.05, raw), S = depth(); last = now;
    if (!calm) {
      t += dt; on = Math.min(1, on + dt / .9); age += dt;
      bv += (6.2 * (goal - bx) - 5 * bv) * dt; bx += bv * dt; my += (push - my) * Math.min(1, dt * 4);
      // a slow graphics card gets fewer pixels, not a slideshow
      slow = raw > .045 && raw < .3 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 25 && budget > 4e5) { budget *= .6; slow = 0; size(); }
    }
    const T = t, state = { h, U, T, mx: mx * w, my, kx: kx * w, ky: age };
    gl.uniform2f(u.R, w, h); gl.uniform1f(u.T, T); gl.uniform1f(u.U, U); gl.uniform3f(u.M, mx * w, my, (1 - py) * h); gl.uniform2f(u.K, kx * w, age); gl.uniform1f(u.D, dive()); gl.uniform1f(u.Y, -scrollY * .45 * dpr / U);
    gl.uniform1f(u.B, bx * w); gl.uniform1f(u.IN, on * on * (3 - 2 * on)); gl.uniform1f(u.S, S); gl.uniform1f(u.DPR, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const e = .03 * U, a = crest(bx * w - e, state), b = crest(bx * w + e, state), y = (a + b) / 2;
    onBuoy({ x: bx * innerWidth, y: innerHeight - (y + S * 1.3 * h * .87) / dpr, up: .021 * U * 3.4 / dpr, height: y / dpr, slope: Math.atan2(b - a, 2 * e) * 180 / Math.PI, shown: S < .25 && on > .6 });
    if (!calm) wake();
  };
  const wake = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(draw); };
  const rouse = () => { if (!raf) last = 0; wake(); };
  addEventListener('scroll', rouse, { passive: true });
  addEventListener('resize', () => { size(); rouse(); });
  document.addEventListener('visibilitychange', rouse);
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.hidden = true; });
  if (!calm) {
    addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX / innerWidth; py = e.clientY / innerHeight; push = 1; goal = Math.min(.96, Math.max(.04, mx)); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { push = 0; });
    addEventListener('click', e => { if (e.target.closest('a, button, input, video') || depth() > .5) return; kx = e.clientX / innerWidth; age = 0; goal = Math.min(.96, Math.max(.04, kx)); });
  }
  wake();
  return true;
}
