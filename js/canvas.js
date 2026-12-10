const canvas = document.getElementById('wave');
const ctx = canvas.getContext('2d');
const icebergCanvas = document.getElementById('iceberg');
const iceCtx = icebergCanvas.getContext('2d');

let w = 0;
let h = 0;
let icebergHeight = 0;
let underwaterDepth = 0;
let referenceScale = 1;
let visible = false;
let running = false;
let frameId = 0;
let frameTimer = 0;

/*
  Wellen: halbtransparente Überlagerungen, die mit dem Hintergrund-Verlauf verschwimmen.
*/
const LAYERS = [
  // y: Lage (Anteil der Canvas-Höhe), amp: Auslenkung im Referenzlayout, len: Wellenlänge-Faktor,
  // speed: Geschwindigkeit, color: RGB, alpha: Deckkraft an der Oberkante
  { y: 0.31, amp: 18, len: 0.0060, speed:  0.00060, color: '255,255,255', alpha: 0.10 },
  { y: 0.345, amp: 24, len: 0.0045, speed: -0.00045, color: '255,255,255', alpha: 0.07 },
  { y: 0.385, amp: 30, len: 0.0035, speed:  0.00035, color: '10,40,70',    alpha: 0.12 },
];

// Diese Wellenebene liegt vor dem Eisberg und markiert die Wasserlinie.
const ICE_CLIP_LAYER = 1;

const PHOTO_W = 2380;
const PHOTO_WATERLINE = 1240;
const PHOTO_TOP = 162;
const PHOTO_BOTTOM = 1500;
const DOCUMENT_DEPTH_RATIO = 2/5;

// Silhouette: Plateau oben, steile Front, links lange Schräge, rechts Absatz
const ICE_OUTLINE = [
  [1200,1500],[950,1480],[750,1450],[550,1420],[380,1360],[220,1300],[0,1240],
  [0,985],[60,915],[330,740],[450,620],[445,520],[455,405],[570,300],
  [620,200],[690,162],[1000,170],[1280,180],[1420,250],[1560,350],[1700,400],
  [1850,455],[2060,500],[2100,620],[2150,780],[2230,930],[2300,990],[2380,1030],
  [2380,1240],[2300,1280],[2250,1370],[2180,1430],[2000,1460],[1800,1480],[1600,1500],
];

// Flächen, die über die Grundfarbe gelegt werden (Licht, Schatten, Struktur)
const ICE_FACETS = [
  // obere Fläche (Schnee/helles Eis)
  { color: 'rgba(255,255,255,0.85)', pts: [[690,162],[1000,170],[1280,180],[1420,250],[1560,350],[1700,400],[1850,455],[1530,440],[1330,420],[1180,355],[990,285]] },
  // zerklüftete linke Front, kräftigeres Türkis
  { color: 'rgba(120,205,225,0.40)', pts: [[455,405],[570,300],[620,200],[690,162],[990,285],[1180,355],[1330,420],[1300,640],[1000,820],[880,800],[700,600],[450,620],[445,520]] },
  // rechte Front, etwas heller
  { color: 'rgba(220,243,250,0.45)', pts: [[1440,435],[1850,455],[2060,500],[2100,620],[2150,780],[2230,930],[1800,1000],[1620,960],[1560,780],[1470,560]] },
  // glatte, helle Schräge links unten
  { color: 'rgba(200,238,245,0.55)', pts: [[0,985],[60,915],[330,740],[450,620],[700,600],[880,800],[900,1000],[960,1240],[760,1340],[500,1320],[220,1300],[0,1240]] },
  // rechter Absatz
  { color: 'rgba(228,246,251,0.55)', pts: [[2230,930],[2300,990],[2380,1030],[2380,1240],[2300,1280],[2250,1370],[2180,1430],[2000,1460],[1800,1480],[1800,1010]] },
  // dunkle Höhle / Überhang unten rechts
  { color: 'rgba(10,80,100,0.50)',   pts: [[1330,940],[1560,930],[1650,1040],[1720,1070],[1640,1220],[1400,1220],[1380,1100]] },
];

// Risse und Linien im Eis
const ICE_CRACKS = [
  [[460,450],[640,452],[820,450]],
  [[985,290],[975,450],[930,700],[880,850],[840,1000],[780,1200]],
  [[1460,440],[1500,530],[1570,640],[1570,740],[1650,880],[1740,1050]],
  [[600,990],[1000,905],[1260,830],[1700,845],[2000,880]],
];

let fills = [];

function resize() {
  const dprCap = document.documentElement.classList.contains('low-performance') ? 1 : 1.5;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  const iceDpr = Math.min(dpr, 1);
  referenceScale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 25;
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  underwaterDepth = document.documentElement.scrollHeight * DOCUMENT_DEPTH_RATIO;
  icebergHeight = Math.ceil(h * LAYERS[ICE_CLIP_LAYER].y + underwaterDepth);
  icebergCanvas.style.height = `${icebergHeight}px`;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  icebergCanvas.width = w * iceDpr;
  icebergCanvas.height = icebergHeight * iceDpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  iceCtx.setTransform(iceDpr, 0, 0, iceDpr, 0, 0);

  fills = LAYERS.map(l => {
    const g = ctx.createLinearGradient(0, h * l.y - l.amp * referenceScale, 0, h);
    g.addColorStop(0, `rgba(${l.color}, ${l.alpha})`);
    g.addColorStop(1, `rgba(${l.color}, 0)`);
    return g;
  });
  drawIce(performance.now());
  draw(performance.now());
}

function waveY(layer, x, t) {
  return h * layer.y
    + Math.sin(x * layer.len + t * layer.speed) * layer.amp * referenceScale
    + Math.sin(x * layer.len * 2.3 - t * layer.speed * 1.6) * layer.amp * referenceScale * 0.4;
}

function drawLayer(i, t) {
  const layer = LAYERS[i];
  const step = Math.max(6, Math.ceil(w / 360));
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += step) ctx.lineTo(x, waveY(layer, x, t));
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = fills[i];
  ctx.fill();
}

// Pfad aus Foto-Koordinaten; unter Wasser wird die Silhouette bis zur Canvas-Tiefe gestreckt.
function tracePath(points, x0, y0, scaleX, scaleY, close, target = ctx) {
  target.beginPath();
  points.forEach(([pointX, py], i) => {
    const x = x0 + pointX * scaleX;
    const y = py <= PHOTO_WATERLINE
      ? y0 + (py - PHOTO_WATERLINE) * scaleY
      : y0 + ((py - PHOTO_WATERLINE) / (PHOTO_BOTTOM - PHOTO_WATERLINE)) * underwaterDepth;
    i === 0 ? target.moveTo(x, y) : target.lineTo(x, y);
  });
  if (close) target.closePath();
}

function drawIce(t) {
  const y0 = h * LAYERS[ICE_CLIP_LAYER].y + Math.sin(t * 0.0008) * 4 * referenceScale; // Wasserlinie + leichtes Wippen

  const scaleX = (w * 0.7) / PHOTO_W;
  const scaleY = (y0 - 20 * referenceScale) / (PHOTO_WATERLINE - PHOTO_TOP);
  const x0 = (w - PHOTO_W * scaleX) / 2;
  const target = iceCtx;

  target.clearRect(0, 0, w, icebergHeight);
  target.save();

  // Grundfarbe: oben hell, zum Wasser hin kräftigeres Türkis
  const base = target.createLinearGradient(0, y0 - (PHOTO_WATERLINE - PHOTO_TOP) * scaleY, 0, y0);
  base.addColorStop(0, '#e4f5fa');
  base.addColorStop(1, '#8fd0e0');
  tracePath(ICE_OUTLINE, x0, y0, scaleX, scaleY, true, target);
  target.fillStyle = base;
  target.fill();

  // Flächen, danach nur innerhalb der Silhouette, damit nichts übersteht
  target.save();
  tracePath(ICE_OUTLINE, x0, y0, scaleX, scaleY, true, target);
  target.clip();
  ICE_FACETS.forEach(f => {
    tracePath(f.pts, x0, y0, scaleX, scaleY, true, target);
    target.fillStyle = f.color;
    target.fill();
  });

  target.restore();

  // feine Kontur
  tracePath(ICE_OUTLINE, x0, y0, scaleX, scaleY, true, target);
  target.strokeStyle = 'rgba(255,255,255,0.55)';
  target.lineWidth = 1.5 * referenceScale;
  target.stroke();

  target.restore();

  const fadeEnd = y0 + underwaterDepth;
  if (fadeEnd > y0) {
    target.globalCompositeOperation = 'destination-in';
    const fade = target.createLinearGradient(0, y0, 0, fadeEnd);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.005, 'rgba(255,255,255,0.3)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    target.fillStyle = fade;
    target.fillRect(0, 0, w, icebergHeight);
    target.globalCompositeOperation = 'source-over';
  }
}

function draw(t) {
  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < LAYERS.length; i++) drawLayer(i, t);
}

function frame(t) {
  frameId = 0;
  if (!running) return;
  draw(t);
  frameTimer = window.setTimeout(() => {
    frameTimer = 0;
    if (running) frameId = requestAnimationFrame(frame);
  }, document.documentElement.classList.contains('low-performance') ? 1000 / 20 : 1000 / 30);
}

function updateAnimationState() {
  const shouldRun = visible
    && document.visibilityState === 'visible'
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (shouldRun === running) return;
  running = shouldRun;
  if (running) {
    frameId = requestAnimationFrame(frame);
  } else {
    clearTimeout(frameTimer);
    cancelAnimationFrame(frameId);
    frameTimer = 0;
    frameId = 0;
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
});
window.addEventListener('performancequalitychange', resize);
new ResizeObserver(resize).observe(document.body);
document.addEventListener('visibilitychange', updateAnimationState);
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', updateAnimationState);
new IntersectionObserver(entries => {
  visible = entries[0].isIntersecting;
  updateAnimationState();
}).observe(canvas);
