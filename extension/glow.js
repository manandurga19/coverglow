const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const freezeAt = new URLSearchParams(location.search).get('t'); // ?t=N pins the light at N seconds (screenshots)

/* ---------- clock ---------- */
function tick() {
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  $('date').textContent = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}
tick();
setInterval(tick, 1000);

/* ---------- liquid light: the cover itself, stirred by a noise field ---------- */
const canvas = $('light');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
const SPEED = 1.5; // how fast the light flows (1 = original pace)
const RES = 0.5; // the light is soft, so half resolution is invisible and halves GPU work

const FRAG = `
precision mediump float;
uniform vec2 uRes; uniform float uTime, uMix; uniform sampler2D uA, uB;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
vec3 stir(sampler2D t, vec2 p){
  // Domain-warped lookup: the cover's colours flow like ink without ever looking like the image.
  vec2 q = vec2(fbm(p * 1.5 + uTime * 0.028), fbm(p * 1.5 + vec2(5.2, 1.3) - uTime * 0.023));
  vec2 r = vec2(fbm(p * 1.3 + q * 2.2 + vec2(1.7, 9.2) + uTime * 0.016), fbm(p * 1.3 + q * 2.2 + vec2(8.3, 2.8)));
  return texture2D(t, 0.5 + (p - 0.5) * 0.6 + (r - 0.5) * 1.1).rgb;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = vec2((uv.x - 0.5) * uRes.x / uRes.y + 0.5, uv.y);
  vec3 c = mix(stir(uA, p), stir(uB, p), uMix);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.2) * 0.78;                                     // a touch richer, never neon
  float pool = smoothstep(1.15, 0.15, distance(uv, vec2(0.28, 0.42))); // light pools behind the cover
  c *= mix(0.16, 1.0, pool);
  c *= mix(0.45, 1.0, smoothstep(0.0, 0.45, uv.y));                    // darker floor so the label reads
  c += (hash(gl_FragCoord.xy + fract(uTime * 7.0)) - 0.5) * 0.03;      // fine grain, kills banding
  gl_FragColor = vec4(c, 1.0);
}`;

let draw = () => {};
let setLight = () => {};
if (gl) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  gl.uniform1i(U('uA'), 0);
  gl.uniform1i(U('uB'), 1);

  const blank = document.createElement('canvas');
  blank.width = blank.height = 64;
  blank.getContext('2d').fillStyle = '#0a0a0c';
  blank.getContext('2d').fillRect(0, 0, 64, 64);
  const makeTex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    return t;
  };
  let texA = makeTex(), texB = makeTex(), mix = 0, fadeStart = null;

  const resize = () => {
    canvas.width = Math.round(innerWidth * RES);
    canvas.height = Math.round(innerHeight * RES);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  addEventListener('resize', () => { resize(); draw(); });
  resize();

  const t0 = performance.now();
  draw = (now = performance.now()) => {
    if (fadeStart !== null) {
      mix = Math.min(1, (now - fadeStart) / 1800);
      if (mix === 1) { [texA, texB] = [texB, texA]; mix = 0; fadeStart = null; }
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform2f(U('uRes'), canvas.width, canvas.height);
    gl.uniform1f(U('uTime'), freezeAt !== null ? +freezeAt : (now - t0) / 1000 * SPEED);
    gl.uniform1f(U('uMix'), mix);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Crossfade the light to a new 64×64 swatch of the cover (or to dark when null).
  setLight = (swatch) => {
    if (fadeStart !== null) { [texA, texB] = [texB, texA]; fadeStart = null; mix = 0; } // finish any fade in flight
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, swatch || blank);
    fadeStart = performance.now();
    if (reduceMotion || freezeAt !== null) { fadeStart = -Infinity; draw(); }
  };

  const loop = (now) => { if (!document.hidden) draw(now); requestAnimationFrame(loop); };
  if (reduceMotion || freezeAt !== null) draw(); else requestAnimationFrame(loop);
}

// Fetch (not <img>) so the canvas isn't tainted by the cross-origin Spotify image.
async function swatchFrom(url) {
  if (!url) return null;
  try {
    const blobUrl = URL.createObjectURL(await (await fetch(url)).blob());
    const img = new Image();
    img.src = blobUrl;
    await img.decode(); // <img> decodes every format (createImageBitmap rejects SVG)
    URL.revokeObjectURL(blobUrl);
    // Shrink to 12px, then smooth back up to 64px: only the cover's colour masses survive, edges become light.
    const tiny = document.createElement('canvas');
    tiny.width = tiny.height = 12;
    tiny.getContext('2d').drawImage(img, 0, 0, 12, 12);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tiny, 0, 0, 64, 64);
    return c;
  } catch { return null; } // image blocked or broken: the light just stays dark
}

/* ---------- now playing ---------- */
const ICON = { play: 'M8 5v14l11-7z', pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' };
function setPlaying(playing) {
  document.body.classList.toggle('paused', !playing);
  $('ppIcon').setAttribute('d', playing ? ICON.pause : ICON.play);
  $('playpause').setAttribute('aria-label', playing ? 'Pause' : 'Play');
}

let shownKey = null;
async function show(track) {
  if (track) setPlaying(track.playing);
  const key = track ? `${track.title}\n${track.artist}\n${track.art}` : null;
  if (key === shownKey) return;
  const first = shownKey === null;
  shownKey = key;
  const now = $('now');
  if (!key) { now.dataset.state = 'empty'; setLight(null); return; }

  const swatch = swatchFrom(track.art);
  if (!first) { now.classList.add('swap'); await new Promise((r) => setTimeout(r, 450)); }
  if (key !== shownKey) return; // a newer song arrived while we waited
  $('cover').src = $('halo').src = track.art || '';
  $('cover').alt = `${track.album || track.title} cover`;
  $('title').textContent = track.title;
  $('artist').textContent = track.artist;
  setLight(await swatch);
  now.dataset.state = 'shown';
  now.classList.remove('swap');
}

const inExtension = !!globalThis.chrome?.storage?.session;
if (inExtension) {
  chrome.storage.session.get('track').then(({ track }) => show(track));
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'session' && 'track' in c) show(c.track.newValue); });
} else {
  // Opened as a plain web page (previews): ?title=&artist=&art=
  const q = new URLSearchParams(location.search);
  show({ title: q.get('title') || 'Song title', artist: q.get('artist') || 'Artist', art: q.get('art') || '', playing: true });
}

/* ---------- controls ---------- */
function control(action) {
  // Flip the icon right away; Spotify's own report confirms it a moment later.
  if (action === 'playpause') setPlaying(document.body.classList.contains('paused'));
  if (inExtension) chrome.runtime.sendMessage({ type: 'control', action }).catch(() => {});
}
$('prev').addEventListener('click', () => control('prev'));
$('playpause').addEventListener('click', () => control('playpause'));
$('next').addEventListener('click', () => control('next'));

// Esc closes. Space plays/pauses, arrows skip (unless a focused button is already handling the key).
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return close();
  if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return;
  const action = { ' ': 'playpause', ArrowLeft: 'prev', ArrowRight: 'next' }[e.key];
  if (action) { e.preventDefault(); control(action); }
});
