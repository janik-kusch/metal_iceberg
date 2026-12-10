const ground_canvas = document.getElementById('mountain');
const ground_ctx = ground_canvas.getContext('2d');

// Referenzraum 1500 x 215 (Proportionen aus dem Screenshot)
const ground_W = 1500, ground_H = 1500;

// Obere Kontur der Form (x, y) – von links nach rechts
const ground_ridge = [
[0, 45], [32, 39], [70, 34], [106, 31], [139, 30], [172, 31], [195, 34],
[231, 40], [278, 45], [306, 47], [338, 46], [354, 42], [371, 43],
[399, 50], [435, 62], [468, 69], [491, 66], [537, 58], [593, 47],
[622, 42], [639, 32], [662, 23], [691, 20], [713, 21], [742, 25],
[769, 30], [801, 32], [844, 38], [889, 46], [945, 56], [973, 57],
[996, 50], [1014, 49], [1056, 59], [1075, 58], [1095, 44], [1111, 44],
[1158, 48], [1251, 50], [1316, 47], [1338, 42], [1352, 42],
[1366, 48], [1393, 62], [1410, 77], [1428, 77], [1466, 90], [1500, 106]
];

// Meeresgrund: Kontur abflachen (1 = wie Vorlage, 0 = komplett flach)
const ground_FLATTEN = 0.65;
const ground_BASE_Y = 55;
const KELP_REFERENCE_SCALE = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 25;

function ground_draw() {
    const dprCap = document.documentElement.classList.contains('low-performance') ? 1 : 1.5;
    const ground_dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const ground_cssW = ground_canvas.clientWidth;
    const ground_cssH = ground_canvas.clientHeight;
    ground_canvas.width = ground_cssW * ground_dpr;
    ground_canvas.height = ground_cssH * ground_dpr;
    ground_ctx.setTransform(ground_dpr, 0, 0, ground_dpr, 0, 0);
    ground_ctx.clearRect(0, 0, ground_cssW, ground_cssH);

    const ground_sx = ground_cssW / ground_W;
    const ground_sy = ground_cssH / ground_H;
    const ground_p = ground_ridge.map(([ground_x, ground_y]) => [ground_x * ground_sx, (ground_BASE_Y + (ground_y - ground_BASE_Y) * ground_FLATTEN) * ground_sy]);

    // Form-Pfad: Kontur oben, unten geschlossen
    ground_ctx.beginPath();
    ground_ctx.moveTo(ground_p[0][0], ground_p[0][1]);
    for (let ground_i = 1; ground_i < ground_p.length - 1; ground_i++) {
        const ground_mx = (ground_p[ground_i][0] + ground_p[ground_i + 1][0]) / 2;
        const ground_my = (ground_p[ground_i][1] + ground_p[ground_i + 1][1]) / 2;
        ground_ctx.quadraticCurveTo(ground_p[ground_i][0], ground_p[ground_i][1], ground_mx, ground_my);
    }
    const ground_last = ground_p[ground_p.length - 1];
    ground_ctx.lineTo(ground_last[0], ground_last[1]);
    ground_ctx.lineTo(ground_last[0], ground_cssH);
    ground_ctx.lineTo(ground_p[0][0], ground_cssH);
    ground_ctx.closePath();

    // Verlauf: #36271D, oben 50 % -> unten 0 %
    const ground_g = ground_ctx.createLinearGradient(0, 0, 0, ground_cssH);
    ground_g.addColorStop(0, 'rgba(54, 39, 29, 1)');
    ground_g.addColorStop(1, 'rgba(54, 39, 29, 0.7)');
    ground_ctx.fillStyle = ground_g;
    ground_ctx.fill();
}


// kelp-chart.js
const KELP_DEFAULTS = {
  hoursPerTile: 2,        // pro 5 Stunden ein weiteres Kelpbild
  tileWidthRatio: 0.065,  // Breite eines Kelpbildes relativ zur Breite von .ground
  overlap: 0.04,          // Überlappung der gestapelten Bilder (0 = keine)
  baseY: 0.20,            // Fußpunkt im Boden: 0 = Oberkante, 1 = Unterkante von .ground
  baseJitter: 0.12,       // zufällige Variation des Fußpunkts (Anteil der Bodenhöhe)
  fontFamily: 'KARIXBY',
  minTopMargin: '10vh',   // dein bisheriger margin-top aus dem CSS als Untergrenze
  topGap: 32,             // zusätzlicher Mindestabstand im Referenzlayout
  edgeMargin: 16,         // Mindestabstand zum linken/rechten Seitenrand im Referenzlayout
  minGap: 24,             // Mindestabstand zwischen zwei Strängen im Referenzlayout
  xJitter: 0.4,     // zufällige Verschiebung, Anteil des freien Platzes (max. 0.5)
  labelGap: 22,           // Abstand Kelpspitze → Text im Referenzlayout
  bobAmplitude: 9,        // nur für die Platzberechnung, passend zur Titelbewegung
  letterDelay: 0.18,  // Sekunden Versatz von Buchstabe zu Buchstabe
    swayAmplitude: 0.1, // maximale seitliche Auslenkung der Spitze, Anteil der Kelpbreite
  swayPeriod: 15,       // Sekunden pro Schwingung (wie title-bob)
  swayLag: 0.6,        // Phasenverzögerung pro Kachel nach oben (Bogenmaß) = Wellenform
   year: 2026,
  monthCount: 10,           // Januar bis Oktober
  startMonth: 1,            // 1 = Januar
  sliderEdge: 16,           // Abstand des Bildes zum linken/rechten Rand im Referenzlayout
  sliderHandleHeight: 98,   // Höhe des Regler-Bildes im Referenzlayout
  sliderBottom: 150,        // Abstand des Reglers zur Unterkante von .ground
  snap: true,               // beim Loslassen auf den nächsten Monat einrasten
  sliderLabelSize: 20,     // Schriftgröße des Monatsnamens im Referenzlayout
  monthNames: ['January', 'February', 'March', 'April', 'May', 'June',
               'July', 'August', 'September', 'October'],
};

async function initKelpChart({ container, csvText, csvUrl, imageSrc, sliderImageSrc, ...options }) {
  const cfg = { ...KELP_DEFAULTS, ...options };
  const ground = typeof container === 'string' ? document.querySelector(container) : container;

  const [text, img, sliderImg] = await Promise.all([
    csvText ?? fetch(csvUrl).then(r => r.text()),
    loadImage(imageSrc),
    loadImage(sliderImageSrc),
  ]);
  try { await document.fonts.load(`${16 * KELP_REFERENCE_SCALE()}px ${cfg.fontFamily}`); } catch (e) {}

  const rows = parseCSV(text);
  const N = cfg.monthCount;
  const tilesFor = ms => Math.max(1, Math.ceil(ms / 3600000 / cfg.hoursPerTile));

  // höchster Kelp über alle Monate -> Seitenabstand bleibt beim Monatswechsel stabil
  let maxTilesAll = 1;
  for (let m = 1; m <= N; m++) {
    for (const g of aggregateGenres(rows, m, cfg.year)) maxTilesAll = Math.max(maxTilesAll, tilesFor(g.ms));
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'kelp';
  Object.assign(canvas.style, {
    position: 'absolute', left: '0', right: '0', top: 'auto', bottom: '0',
    width: '100%', pointerEvents: 'none',
  });
  ground.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  let L = null;

  /* ---------- Monatsdaten & Beschriftungen ---------- */
  let monthIdx = Math.min(N, Math.max(1, cfg.startMonth)) - 1;
  let genres = [];
  let labels = new Map();

  function buildLabels() {
    for (const { el } of labels.values()) el.remove();
    labels = new Map();
    for (const g of genres) {
        const text = asciiUmlauts(g.genre);   // Anzeigetext fürs Label
        const totalMin = Math.round(g.ms / 60000);
        const timeStr = `${Math.floor(totalMin / 60)} h ${totalMin % 60} min`;

        const el = document.createElement('a');
        el.className = 'kelp-label';
        el.setAttribute('aria-label', `${g.genre}, ${timeStr}`);
        const target = findDiagram(g.genre);
        el.href = target ? `#${target.id}` : '#';
        Object.assign(el.style, {
        position: 'absolute', display: 'none', transform: 'translateX(-50%)',
        whiteSpace: 'nowrap', textAlign: 'center',
        pointerEvents: 'auto', cursor: 'pointer', textDecoration: 'none',
        });
        el.addEventListener('click', e => {
        e.preventDefault();
        const t = findDiagram(g.genre);   // erst beim Klick suchen, falls das Diagramm später erzeugt wird
        if (!t) { console.warn('Kein .bubble-diagramm für Genre:', g.genre); return; }
        t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', `#${t.id}`);
        });
        for (const str of [text, timeStr]) {
            const line = document.createElement('div');
            line.className = 'kelp-line';
            for (const ch of str) {
            const span = document.createElement('span');
            span.textContent = ch === ' ' ? '\u00A0' : ch;
            line.appendChild(span);
            }
            el.appendChild(line);
        }
        ground.appendChild(el);
        syncDelays(el, cfg.letterDelay);
        labels.set(g.genre, { el, timeStr, text });   // text zusätzlich speichern
    }
  }

  function applyMonth(i) {
    monthIdx = i;
    genres = aggregateGenres(rows, i + 1, cfg.year);
    buildLabels();
    layout();
  }

  /* ---------- Layout & Zeichnen (Kelp) ---------- */
  function layout() {
    const W = ground.clientWidth;
    const G = ground.clientHeight;
    const dprCap = document.documentElement.classList.contains('low-performance') ? 1 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const scale = KELP_REFERENCE_SCALE();

    const tileW = W * cfg.tileWidthRatio;
    const tileH = tileW * img.naturalHeight / img.naturalWidth;
    const step = tileH * (1 - cfg.overlap);
    const fontSize = Math.min(18 * scale, Math.max(11 * scale, W * 0.011));
    const lineH = fontSize * 1.3;
    const amp = reduceMotion ? 0 : cfg.swayAmplitude * tileW;
    const measure = t => { ctx.font = `${fontSize}px ${cfg.fontFamily}, sans-serif`; return ctx.measureText(t).width; };

    const candidates = genres.map(g => {
      const tiles = tilesFor(g.ms);
      const { timeStr, text } = labels.get(g.genre);
      return {
        ...g, tiles,
        height: tileH + (tiles - 1) * step,
        footprint: Math.max(tileW, measure(text) * 1.05, measure(timeStr) * 1.05) + 2 * amp,
      };
    });

    const placed = placeStacks(candidates, W, cfg);

    const maxStack = Math.max(0, ...placed.map(s => s.height));
    const canvasHeadroom = maxStack + G * cfg.baseJitter;
    const H = G + canvasHeadroom;
    const labelSpace = (cfg.labelGap + cfg.bobAmplitude + 4) * scale + 2 * lineH;

    // Seitenabstand nach dem höchstmöglichen Kelp (alle Monate), damit die Seite nicht springt
    const stableHeadroom = tileH + (maxTilesAll - 1) * step + G * cfg.baseJitter;
    ground.style.marginTop = `max(${cfg.minTopMargin}, ${Math.ceil(stableHeadroom + labelSpace + cfg.topGap * scale)}px)`;

    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const visible = new Set();
    const strands = placed.map(s => {
      const baseY = canvasHeadroom + G * cfg.baseY + hash01(s.genre, 2) * G * cfg.baseJitter;
      const tipY = baseY - s.height;
      const { el } = labels.get(s.genre);
      Object.assign(el.style, {
        display: 'block',
        left: `${s.x}px`,
        bottom: `${H - tipY + cfg.labelGap * scale}px`,
        fontSize: `${fontSize}px`,
      });
      visible.add(s.genre);
      return { ...s, baseY, el, phase: hash01(s.genre, 3) * Math.PI * 2 };
    });
    for (const [genre, { el }] of labels) {
      if (!visible.has(genre)) el.style.display = 'none';
    }

    L = { W, H, dpr, tileW, tileH, step, amp, strands };
    draw(performance.now());
  }

  function draw(now) {
    if (!L) return;
    const { W, H, dpr, tileW, tileH, step, amp } = L;
    const t = (now - t0) / 1000;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (const s of L.strands) {
      const theta = 2 * Math.PI * t / cfg.swayPeriod + s.phase;
      const off = h => {
        if (!amp) return 0;
        const a = theta - (h / tileH) * cfg.swayLag;
        return amp * Math.pow(h / s.height, 1.7) * (0.8 * Math.sin(a) + 0.2 * Math.sin(2 * a + 1));
      };
      for (let k = 0; k < s.tiles; k++) {
        const yb = s.baseY - k * step;
        const ob = off(k * step);
        const ot = off(k * step + tileH);
        const sh = (ot - ob) / tileH;
        ctx.setTransform(dpr, 0, -sh * dpr, dpr, (ob + sh * yb) * dpr, 0);
        ctx.drawImage(img, s.x - tileW / 2, yb - tileH, tileW, tileH);
      }
      s.el.style.translate = `${off(s.height).toFixed(2)}px 0`;
    }
  }

  /* ---------- Monats-Regler (Bild per Drag & Drop) ---------- */
  let scale = KELP_REFERENCE_SCALE();
  let sliderEdge = cfg.sliderEdge * scale;
  let sliderBottom = cfg.sliderBottom * scale;
  let sliderLabelSize = cfg.sliderLabelSize * scale;
  let handleH = cfg.sliderHandleHeight * scale;
  let handleW = handleH * sliderImg.naturalWidth / sliderImg.naturalHeight;
  let labelH = Math.ceil(sliderLabelSize * 1.3);
  let labelGap = 6 * scale;
  let hintW = handleH * 0.65;
  let hintH = handleH * 0.37;

  const handle = document.createElement('img');
  handle.className = 'month-handle';
  handle.src = sliderImageSrc;
  handle.alt = '';
  handle.draggable = false;
  Object.assign(handle.style, {
    position: 'absolute', left: '0',
    bottom: `${sliderBottom + labelH + labelGap}px`,
    width: `${handleW}px`, height: `${handleH}px`,
    cursor: 'grab', touchAction: 'none', userSelect: 'none', webkitUserSelect: 'none',
    willChange: 'transform',
  });
  ground.appendChild(handle);

  const hint = document.createElement('span');
  hint.className = 'month-slider-hint';
  hint.setAttribute('aria-hidden', 'true');
  const hintSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  hintSvg.setAttribute('viewBox', '0 0 64 36');
  const hintPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  hintPath.setAttribute('d', 'M2 18H60M44 3L60 18L44 33');
  hintSvg.appendChild(hintPath);
  hint.appendChild(hintSvg);
  ground.appendChild(hint);

  const label = document.createElement('div');
  label.className = 'month-label';
  Object.assign(label.style, {
    position: 'absolute', left: '0', bottom: `${sliderBottom}px`,
    fontFamily: `${cfg.fontFamily}, sans-serif`, fontSize: `${sliderLabelSize}px`,
    lineHeight: '1.3', color: '#fff', whiteSpace: 'nowrap',
    pointerEvents: 'none', userSelect: 'none', willChange: 'transform',
  });
  ground.appendChild(label);

  const updateSliderMetrics = () => {
    scale = KELP_REFERENCE_SCALE();
    sliderEdge = cfg.sliderEdge * scale;
    sliderBottom = cfg.sliderBottom * scale;
    sliderLabelSize = cfg.sliderLabelSize * scale;
    handleH = cfg.sliderHandleHeight * scale;
    handleW = handleH * sliderImg.naturalWidth / sliderImg.naturalHeight;
    labelH = Math.ceil(sliderLabelSize * 1.3);
    labelGap = 6 * scale;
    hintW = handleH * 0.65;
    hintH = handleH * 0.37;
    handle.style.width = `${handleW}px`;
    handle.style.height = `${handleH}px`;
    handle.style.bottom = `${sliderBottom + labelH + labelGap}px`;
    hint.style.width = `${hintW}px`;
    hint.style.height = `${hintH}px`;
    hint.style.bottom = `${sliderBottom + labelH + labelGap + (handleH - hintH) / 2}px`;
    label.style.bottom = `${sliderBottom}px`;
    label.style.fontSize = `${sliderLabelSize}px`;
  };

  const setTransition = v => { handle.style.transition = v; label.style.transition = v; };

  let p = monthIdx / (N - 1);   // Position 0 (links, Januar) .. 1 (rechts, Oktober)
  const range = () => {
    const min = sliderEdge;
    const max = Math.max(min, ground.clientWidth - sliderEdge - handleW);
    return { min, max, len: max - min };
  };
  const monthFromP = () => Math.round(p * (N - 1));

  const placeHandle = () => {
    const { min, len } = range();
    const left = min + p * len;
    handle.style.transform = `translateX(${left}px)`;
    hint.style.transform = `translateX(${left + handleW + 12 * scale}px)`;

    // Monatsname mittig unter dem Bild, aber innerhalb der Ränder
    label.textContent = asciiUmlauts(cfg.monthNames[monthFromP()]);
    const lw = label.offsetWidth;
    const W = ground.clientWidth;
    const lx = Math.min(
      Math.max(left + handleW / 2 - lw / 2, sliderEdge),
      Math.max(sliderEdge, W - sliderEdge - lw)
    );
    label.style.transform = `translateX(${lx}px)`;
  };

  let dragging = false, startX = 0, startP = 0;

  handle.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return; // nur linke Maustaste
    hint.classList.add('is-hidden');
    dragging = true;
    startX = e.clientX;
    startP = p;
    handle.setPointerCapture(e.pointerId);
    setTransition('none');
    handle.style.cursor = 'grabbing';
    e.preventDefault();
  });

  handle.addEventListener('pointermove', e => {
    if (!dragging) return;
    const { len } = range();
    p = len > 0 ? Math.min(1, Math.max(0, startP + (e.clientX - startX) / len)) : 0;
    placeHandle();
    const i = monthFromP();
    if (i !== monthIdx) applyMonth(i);
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    handle.style.cursor = 'grab';
    if (cfg.snap) {
      p = monthFromP() / (N - 1);
      setTransition('transform 0.25s ease-out');
      placeHandle();
    }
  };
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);

  /* ---------- Start ---------- */
  updateSliderMetrics();
  placeHandle();
  applyMonth(monthIdx);

  const onResize = () => { updateSliderMetrics(); placeHandle(); layout(); };
  new ResizeObserver(onResize).observe(ground);
  window.addEventListener('performancequalitychange', onResize);

  let visible = false;
  let running = false;
  let frameId = 0;
  let frameTimer = 0;

  const updateAnimationState = () => {
    const shouldRun = !reduceMotion && visible && document.visibilityState === 'visible';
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
  };

  const frame = now => {
    frameId = 0;
    if (!running) return;
    draw(now);
    frameTimer = window.setTimeout(() => {
      frameTimer = 0;
      if (running) frameId = requestAnimationFrame(frame);
    }, document.documentElement.classList.contains('low-performance') ? 1000 / 20 : 1000 / 30);
  };

  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    updateAnimationState();
  }).observe(ground);
  document.addEventListener('visibilitychange', updateAnimationState);

  return {
    render: onResize,
    setMonth(m) {                    // 1 = Januar … 10 = Oktober
        const i = Math.min(N, Math.max(1, m)) - 1;
        p = i / (N - 1);
        setTransition('transform 0.25s ease-out');
        placeHandle();
        if (i !== monthIdx) applyMonth(i);
    },
  };
}

/* ---------- Hilfsfunktionen ---------- */
// Findet das .bubble-diagramm, dessen id zum Genre passt (Schreibweise egal)
const normId = s => asciiUmlauts(s).toLowerCase().replace(/[^a-z0-9]/g, '');
function findDiagram(genre) {
  const key = normId(genre);
  return [...document.querySelectorAll('.bubble-diagramm[id]')]
    .find(d => normId(d.id) === key) || null;
}

function syncDelays(el, letterDelay) {
  // kurz unsichtbar einblenden, damit die Positionen messbar sind
  el.style.visibility = 'hidden';
  el.style.display = 'block';
  el.style.fontSize = `${16 * KELP_REFERENCE_SCALE()}px`;

  const lines = [...el.querySelectorAll('.kelp-line')].map(line =>
    [...line.children].map(span => ({ span, cx: span.offsetLeft + span.offsetWidth / 2 }))
  );

  // breiteste Zeile = Referenz, ihre Buchstaben laufen im Takt von letterDelay
  const ref = lines.reduce((a, b) =>
    (b[b.length - 1].cx - b[0].cx) > (a[a.length - 1].cx - a[0].cx) ? b : a
  );
  ref.forEach((l, j) => { l.delay = j * letterDelay; });

  // alle anderen Zeilen: Delay des horizontal nächsten Referenz-Buchstabens
  for (const line of lines) {
    if (line === ref) continue;
    for (const l of line) {
      let best = ref[0];
      for (const r of ref) if (Math.abs(r.cx - l.cx) < Math.abs(best.cx - l.cx)) best = r;
      l.delay = best.delay;
    }
  }

  for (const line of lines) {
    for (const l of line) l.span.style.animationDelay = `${l.delay.toFixed(2)}s`;
  }

  el.style.display = 'none';
  el.style.visibility = '';
  el.style.fontSize = '';
}

function placeStacks(cands, W, cfg) {
  const scale = KELP_REFERENCE_SCALE();
  const edgeMargin = cfg.edgeMargin * scale;
  const minGap = cfg.minGap * scale;
  const avail = W - 2 * edgeMargin;
  const byPriority = [...cands].sort((a, b) => b.ms - a.ms);

  const chosen = new Set();
  let used = 0;
  for (const c of byPriority) {
    const need = c.footprint + (chosen.size ? minGap : 0);
    if (used + need <= avail) { chosen.add(c); used += need; }
  }

  const row = cands.filter(c => chosen.has(c)); // Reihenfolge wie in den Daten
  const n = row.length;
  if (!n) return [];

  const extra = (avail - used) / (n + 1);        // freier Platz, gleichmäßig verteilt
  let cursor = edgeMargin + extra;
  return row.map(c => {
    const jitter = (hash01(c.genre, 1) - 0.5) * 2 * extra * Math.min(cfg.xJitter, 0.5);
    const x = cursor + c.footprint / 2 + jitter;
    cursor += c.footprint + minGap + extra;
    return { ...c, x };
  });
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function hash01(str, salt = 0) {
  let h = 2166136261 ^ salt;
  for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

// CSV-Parser mit Anführungszeichen; erkennt , oder ; als Trenner
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/)[0];
  const delim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(v => v !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(v => v !== '')) rows.push(row);

  const header = rows.shift().map(h => h.trim().toLowerCase());
  const idx = k => header.findIndex(h => h.includes(k));
  const iM = idx('month'), iG = idx('genre'), iD = idx('duration');
  return rows.map(r => ({ month: r[iM]?.trim(), genre: r[iG]?.trim(), ms: Number(r[iD]) || 0 }));
}

const MONTH_NAMES = [
  ['jan', 'januar', 'january'], ['feb', 'februar', 'february'],
  ['mär', 'mar', 'märz', 'maerz', 'march'], ['apr', 'april'], ['mai', 'may'],
  ['jun', 'juni', 'june'], ['jul', 'juli', 'july'], ['aug', 'august'],
  ['sep', 'sept', 'september'], ['okt', 'oct', 'oktober', 'october'],
  ['nov', 'november'], ['dez', 'dec', 'dezember', 'december'],
];

function parseMonthCell(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  let m;
  if ((m = s.match(/(\d{4})\D+(\d{1,2})/))) return { year: +m[1], month: +m[2] };
  if ((m = s.match(/(\d{1,2})\D+(\d{4})/))) return { year: +m[2], month: +m[1] };
  if (/^\d{1,2}$/.test(s)) return { year: null, month: +s };
  const word = s.match(/[a-zäöü]+/);
  if (word) {
    const idx = MONTH_NAMES.findIndex(names => names.includes(word[0]));
    if (idx >= 0) {
      const y = s.match(/\d{4}/);
      return { year: y ? +y[0] : null, month: idx + 1 };
    }
  }
  return null;
}

function aggregateGenres(rows, monthNum, year) {
  const map = new Map();
  for (const r of rows) {
    const p = parseMonthCell(r.month);
    if (!p || p.month !== monthNum || (p.year != null && p.year !== year) || !r.genre) continue;
    map.set(r.genre, (map.get(r.genre) || 0) + r.ms);
  }
  return [...map].map(([genre, ms]) => ({ genre, ms }));
}



ground_draw();
window.addEventListener('resize', ground_draw);
window.addEventListener('performancequalitychange', ground_draw);

initKelpChart({
    container: '.ground',
    csvUrl: 'data/monthly_genres.csv',   // oder csvText: '...' wenn du den Text schon im JS hast
    imageSrc: 'data/img/kelp.png',
    sliderImageSrc: 'data/img/smolguy.png'
});