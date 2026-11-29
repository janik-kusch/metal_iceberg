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
const INNER = 0.85;        // Anteil des Radius, in dem der Text Platz hat (passt zur Maske im CSS)
const TEXT_PAD = 6;        // zusätzlicher Rand um den Text in px

const sum_music_time = 10000;

// Text-Baum: jeder Knoten hat einen Text und optional Kinder
const ROOT_NODE = {
  text: 'Metal', value: 55,
  children: [
    { text: 'Thrash Metal', value: 35, children: [
        { text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 } ] },
    { text: 'Doom', value: 20, children: [
        { text: 'Sludge', value: 50 }, { text: 'Funeral Doom', value: 30 } ] },
    { text: 'Black Metal', value: 15 },
    { text: 'Death Metal', value: 25, children: [
        { text: 'Melodic', value: 70 }, { text: 'Brutal', value: 45 }, { text: 'Tech', value: 25 } ] },
    { text: 'Power Metal', value: 5 },
  ],
};

function linkParents(node, parent = null) {
  node.parent = parent;
  (node.children || []).forEach((c) => linkParents(c, node));
}
linkParents(ROOT_NODE);

// ---------- Textmessung ----------
const meter = document.createElement('span');
meter.className = 'bubble-meter';
document.body.appendChild(meter);

// Liefert Größe des Textes und den Radius, den eine Blase mindestens braucht
function label(node) {
  return node.value == null ? node.text : node.text + '\n' + Math.round(sum_music_time/node.value) + ' Minuten';
}

// Liefert Größe des Textes und den Radius, den eine Blase mindestens braucht
function measure(text) {
  meter.textContent = text;
  const rect = meter.getBoundingClientRect();
  const w = Math.ceil(rect.width) + 1;
  const h = Math.ceil(rect.height);
  return { w, h, r: Math.hypot(w, h) / 2 / INNER + TEXT_PAD };
}

// Füllung + Text in die Blase einbauen
function decorate(b, node) {
  const txt = label(node);

  const fill = document.createElement('div');
  fill.className = 'bubble-fill';
  const level = document.createElement('div');
  level.className = 'bubble-fill-level';
  fill.appendChild(level);
  b.appendChild(fill);

  const el = document.createElement('span');
  el.className = 'bubble-text';
  el.textContent = txt;
  el.style.width = measure(txt).w + 'px';   // gleiche Breite wie beim Messen -> gleicher Umbruch
  b.appendChild(el);
}

// Füllung auf den Wert fahren (nur aufrufen, wenn die Blase im DOM ist)
function startFill(b) {
  const level = b.querySelector('.bubble-fill-level');
  if (level && b._node && b._node.value != null) {
    level.style.height = Math.max(0, Math.min(100, b._node.value)) + '%';
  }
}

// Startblase beschriften
const firstBubble = container.querySelector('.bubble');
if (firstBubble) {
  firstBubble._node = ROOT_NODE;
  document.fonts.ready.then(() => {
    decorate(firstBubble, ROOT_NODE);
    void firstBubble.offsetWidth;
    startFill(firstBubble);
  });
}

// ---------- Klick ----------
container.addEventListener('click', (e) => {
  const bubble = e.target.closest('.bubble');
  if (!bubble) return;
  document.fonts.ready.then(() => {            // Schrift muss geladen sein, sonst stimmt die Messung nicht
    if (bubble.isConnected) splitBubble(bubble);
  });
});

// Rechtsklick auf die Diagrammfläche: eine Ebene zurück
container.addEventListener('contextmenu', (e) => {
  e.preventDefault();                          // Browser-Kontextmenü unterdrücken
  goBack();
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
let rootC = null;   // Mittelpunkt und Radius der allerersten Blase
let view = null;    // Node, deren Kinder gerade angezeigt werden (null = nur die Wurzel)

// Klick auf eine Blase: ihre Kinder anzeigen
function splitBubble(bubble) {
  initBubble(bubble);
  if (!rootC) rootC = bubble._root;

  const node = bubble._node;
  if (!node || !node.children || !node.children.length) return;   // Blatt: nichts zu tun

  view = node;
  showNodes(node.children, bubble._c);
}

// Rechtsklick: Parent der aktuellen Ebene und seine Nachbarn anzeigen
function goBack() {
  if (view === null) return;                  // schon ganz oben
  const up = view.parent;
  document.fonts.ready.then(() => {
    if (!up) {                                // Wurzelkinder -> nur noch die Wurzel
      view = null;
      showNodes([ROOT_NODE], rootC);
    } else {                                  // Parent und seine Geschwister
      view = up;
      showNodes(up.children, rootC);
    }
  });
}

// Zeigt die Blasen für eine Liste von Nodes; sie starten bei "origin" und schwimmen an ihre Position
function showNodes(nodes, origin) {
  const root = rootC;
  const n = nodes.length;
  const base = (root.r / Math.sqrt(n)) * SHRINK;

  const items = nodes
    .map((node) => {
      const minR = Math.max(measure(label(node)).r, MIN_SIZE / 2);
      const isRoot = node === ROOT_NODE;      // die Wurzel bekommt wieder ihre Ursprungsgröße
      return { node, minR, isRoot, r: Math.max(isRoot ? root.r : base, minR) };
    })
    .sort((a, b) => b.r - a.r);               // große zuerst platzieren, das packt besser

  container.replaceChildren();

  for (const it of items) {
    let rr = it.r;
    let spot;

    if (it.isRoot) {
      spot = { x: root.x, y: root.y };        // Wurzel sitzt wieder an der Ursprungsstelle
    } else {
      // 1. Versuch: innerhalb der Wurzelblase, notfalls bis zur Textgröße verkleinern
      spot = findSpot(root, rr, false);
      while (!spot && rr > it.minR) {
        rr = Math.max(it.minR, rr * 0.9);
        spot = findSpot(root, rr, false);
      }
      // 2. Versuch: über die Wurzelblase hinaus wachsen lassen
      if (!spot) spot = findSpot(root, rr, true);
    }

    const child = document.createElement('div');
    child.className = 'bubble';
    child.style.width = child.style.height = rr * 2 + 'px';
    child._c = { x: spot.x, y: spot.y, r: rr };
    child._root = root;
    child._node = it.node;
    decorate(child, it.node);

    child.style.left = origin.x - rr + 'px';
    child.style.top = origin.y - rr + 'px';
    container.appendChild(child);

    void child.offsetWidth;                   // Reflow erzwingen, damit die Transition greift

    child.style.left = spot.x - rr + 'px';
    child.style.top = spot.y - rr + 'px';
    startFill(child);
  }
}