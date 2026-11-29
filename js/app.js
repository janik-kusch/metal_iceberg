const title = "Under The Surface Of Metal";
const subtitle = "A deep dive into my music genres";


function createSpan(innerHTML, css_class){
    const span = document.createElement("span");
    span.style = css_class;
    span.innerHTML = innerHTML;
    return span;
}

function initTitle() {
    const box = document.querySelector(".title-box");
    box.replaceChildren(); 
    let delay = 0;
    for (let c of title) {
        box.append(createSpan((c == " ") ? "&nbsp" : c, "animation-delay: " + delay + "s;"));
        delay += 0.18;
    }

    const subbox = document.querySelector(".subtitle-box");
    subbox.replaceChildren(); 
    delay = 0;
    for (let c of subtitle) {
        subbox.append(createSpan((c == " ") ? "&nbsp" : c, "animation-delay: " + delay + "s;"));
        delay += 0.18;
    }
}


function init() {
    initTitle();
}

init();


const container = document.getElementsByClassName('bubble-diagramm')[0];
const MIN_SIZE = 20;       // kleinster Durchmesser in px
const GAP = 2;             // Mindestabstand zwischen Blasen in px
const SHRINK = 0.8;        // Größenfaktor der Kinder
const REPLACE_ALL = true;  // true: wie in deinem Code werden alle Blasen ersetzt, false: nur die angeklickte
const INNER = 0.85;        // Anteil des Radius, in dem der Text Platz hat (passt zur Maske im CSS)
const TEXT_PAD = 6;        // zusätzlicher Rand um den Text in px

// Text-Baum: jeder Knoten hat einen Text und optional Kinder
const ROOT_NODE = {
  text: 'Metal',
  children: [
    { text: 'Thrash Metal', children: [{ text: 'Slayer' }, { text: 'Metallica' }, { text: 'Kreator' }] },
    { text: 'Doom', children: [{ text: 'Sludge' }, { text: 'Funeral Doom' }] },
    { text: 'Black Metal' },
    { text: 'Death Metal', children: [{ text: 'Melodic' }, { text: 'Brutal' }, { text: 'Tech' }] },
    { text: 'Power Metal' },
  ],
};

// ---------- Textmessung ----------
const meter = document.createElement('span');
meter.className = 'bubble-meter';
document.body.appendChild(meter);

// Liefert Größe des Textes und den Radius, den eine Blase mindestens braucht
function measure(text) {
  meter.textContent = text;
  const w = Math.ceil(meter.getBoundingClientRect().width) + 1;
  const h = Math.ceil(meter.getBoundingClientRect().height);
  return { w, h, r: Math.hypot(w, h) / 2 / INNER + TEXT_PAD };
}

function setText(b, text) {
  let el = b.querySelector('.bubble-text');
  if (!el) {
    el = document.createElement('span');
    el.className = 'bubble-text';
    b.appendChild(el);
  }
  el.textContent = text;
  el.style.width = measure(text).w + 'px';   // gleiche Breite wie beim Messen -> gleicher Umbruch
}

// Startblase beschriften
const firstBubble = container.querySelector('.bubble');
if (firstBubble) {
  firstBubble._node = ROOT_NODE;
  document.fonts.ready.then(() => setText(firstBubble, ROOT_NODE.text));
}

// ---------- Klick ----------
container.addEventListener('click', (e) => {
  const bubble = e.target.closest('.bubble');
  if (!bubble) return;
  document.fonts.ready.then(() => {            // Schrift muss geladen sein, sonst stimmt die Messung nicht
    if (bubble.isConnected) splitBubble(bubble);
  });
});

// ---------- Positionen ----------
function initBubble(b) {
  if (!b._c) {
    const r = b.offsetWidth / 2;
    b._c = { x: b.offsetLeft + r, y: b.offsetTop + r, r };
  }
  if (!b._root) b._root = { ...b._c };   // die erste Blase ist ihre eigene Wurzel
}

function fits(x, y, r) {
  for (const other of container.querySelectorAll('.bubble')) {
    if (!other._c) continue;
    const dist = Math.hypot(x - other._c.x, y - other._c.y);
    if (dist < r + other._c.r + GAP) return false;
  }
  return true;
}

function randomSpot(root, r) {
  const maxDist = Math.max(0, root.r - r);
  const angle = Math.random() * 2 * Math.PI;
  const dist = Math.sqrt(Math.random()) * maxDist;   // sqrt = gleichmäßig über die Fläche
  return { x: root.x + Math.cos(angle) * dist, y: root.y + Math.sin(angle) * dist };
}

function findSpot(root, r, allowGrow = false) {
  const step = Math.max(r * 0.25, 4);
  const maxRounds = allowGrow ? 500 : 1;

  for (let round = 0; round < maxRounds; round++) {
    const extra = round * step;
    const maxDist = root.r - r + extra;
    if (maxDist < 0) continue;                 // Blase ist größer als die Wurzel: erst weiter wachsen

    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const dist = Math.sqrt(Math.random()) * maxDist;   // gleichmäßig über die Fläche
      const x = root.x + Math.cos(angle) * dist;
      const y = root.y + Math.sin(angle) * dist;
      if (fits(x, y, r)) return { x, y };
    }
  }
  return null;
}

// ---------- Aufteilen ----------
function splitBubble(bubble) {
  initBubble(bubble);
  const kids = bubble._node && bubble._node.children;

  // Blatt ohne Kinder: nichts zum Aufteilen
  if (!kids || !kids.length) {
    if (!REPLACE_ALL) bubble.remove();
    return;
  }

  const parent = bubble._c;
  const root = bubble._root;
  const n = kids.length;

  // Wunschgröße pro Kind, aber mindestens so groß wie der Text
  const base = ((REPLACE_ALL ? root.r : parent.r) / Math.sqrt(n)) * SHRINK;
  const items = kids
    .map((node) => {
      const minR = Math.max(measure(node.text).r, MIN_SIZE / 2);
      return { node, minR, r: Math.max(base, minR) };
    })
    .sort((a, b) => b.r - a.r);   // große zuerst platzieren, das packt besser

  if (REPLACE_ALL) container.replaceChildren();
  else bubble.remove();

   for (const it of items) {
    let rr = it.r;

    // 1. Versuch: innerhalb der Wurzelblase, notfalls bis zur Textgröße verkleinern
    let spot = findSpot(root, rr, false);
    while (!spot && rr > it.minR) {
      rr = Math.max(it.minR, rr * 0.9);
      spot = findSpot(root, rr, false);
    }

    // 2. Versuch: kein Platz mehr -> über die Wurzelblase hinaus wachsen lassen
    if (!spot) spot = findSpot(root, rr, true);

    const child = document.createElement('div');
    child.className = 'bubble';
    child.style.width = child.style.height = rr * 2 + 'px';
    child._c = { x: spot.x, y: spot.y, r: rr };
    child._root = root;        // alle Nachkommen bleiben um die erste Blase herum
    child._node = it.node;
    setText(child, it.node.text);

    // Start: Mittelpunkt des Elternteils
    child.style.left = parent.x - rr + 'px';
    child.style.top = parent.y - rr + 'px';
    container.appendChild(child);

    void child.offsetWidth;    // Reflow erzwingen, damit die Transition greift

    // Ziel: gefundene Position
    child.style.left = spot.x - rr + 'px';
    child.style.top = spot.y - rr + 'px';
  }
}