class BubbleDiagram {
    constructor(container, tree, options = {}) {
        this.container = container;
        this.tree = tree;
        this.o = {
            minSize: 20,        // kleinster Durchmesser in px
            gap: 2,             // Mindestabstand zwischen Blasen in px
            shrink: 0.8,        // Größenfaktor der Kinder
            inner: 0.85,        // Anteil des Radius, in dem der Text Platz hat (passt zur Maske im CSS)
            textPad: 8,         // zusätzlicher Rand um den Text in px
            edge: 300,            // Mindestabstand der Blasen zum Rand des Screens in px
            onResize: null,     // optional: wird mit der neuen Höhe (px) aufgerufen, wenn sich die Diagrammhöhe ändert
            randomLeft: true,   // Startblase bekommt eine zufällige horizontale Position, die noch im Screen liegt
            scrollOnNavigate: true,   // beim Vor- und Zurückgehen zur Oberkante des Diagramms scrollen
            scrollOffset: 0,          // Abstand zum oberen Fensterrand in px (z. B. für eine feste Kopfleiste)
            scrollMin: 700,           // kürzeste Scroll-Dauer in ms
            scrollMax: 1700,          // längste Scroll-Dauer in ms
            label: (node) => (node.value == null ? node.text : node.text + '\n' + node.value + '%'),
            ...options,
        };

        this.places = new Map();   // gemerkte Positionen: Node -> { x, y, r }
        this.heights = new Map();  // gemerkte Mindesthöhe pro Ebene: Node (oder null für die Wurzel) -> px
        this.rootC = null;         // Mittelpunkt und Radius der allerersten Blase
        this.view = null;          // Node, deren Kinder gerade angezeigt werden (null = nur die Wurzel)

        BubbleDiagram.linkParents(tree);
        this.applyColors(this.o.colors);

        // unsichtbares Element zum Messen der Textgröße
        this.meter = document.createElement('span');
        this.meter.className = 'bubble-meter';
        container.appendChild(this.meter);

        // Startblase
        const first = document.createElement('div');
        first.className = 'bubble bubble-root';
        first._node = tree;
        container.appendChild(first);
        if (this.o.randomLeft) {
          first.style.visibility = 'hidden';                 // erst zeigen, wenn die Position feststeht
          this.whenLaidOut(first, () => {
            this.randomizeStart(first);
            first.style.visibility = '';
          });
        }
        document.fonts.ready.then(() => {
            this.decorate(first, tree);
            void first.offsetWidth;
            this.startFill(first);
        });

        // Linksklick: Kinder anzeigen
        container.addEventListener('click', (e) => {
            const bubble = e.target.closest('.bubble');
            if (!bubble) return;
            document.fonts.ready.then(() => {        // Schrift muss geladen sein, sonst stimmt die Messung nicht
            if (bubble.isConnected) this.splitBubble(bubble);
            });
        });

        // Rechtsklick: eine Ebene zurück
        container.addEventListener('contextmenu', (e) => {
            e.preventDefault();                      // Browser-Kontextmenü unterdrücken
            this.goBack();
        });
    }

  static linkParents(node, parent = null) {
    node.parent = parent;
    (node.children || []).forEach((c) => BubbleDiagram.linkParents(c, node));
  }

  // Farben als CSS-Variablen an den Container hängen
  applyColors(c = {}) {
    const s = this.container.style;
    (c.bubble || []).forEach((col, i) => s.setProperty('--bubble-' + (i + 1), col));
    (c.water || []).forEach((col, i) => s.setProperty('--water-' + (i + 1), col));
    if (c.text) s.setProperty('--bubble-text', c.text);
  }

 scrollToTop() {
    if (!this.o.scrollOnNavigate) return;
    cancelAnimationFrame(this._scrollRaf);               // laufende Animation abbrechen

    // Ziel wird in jedem Frame neu berechnet, falls sich die Höhe des Diagramms noch ändert
    const target = () =>
      Math.max(0, this.container.getBoundingClientRect().top + window.scrollY - this.o.scrollOffset);
    const jump = (y) => window.scrollTo({ top: y, left: 0, behavior: 'instant' });   // 'instant' überstimmt scroll-behavior im CSS

    const from = window.scrollY;
    const dist = Math.abs(target() - from);
    if (dist < 2) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      jump(target());
      return;
    }

    const duration = Math.min(this.o.scrollMax, Math.max(this.o.scrollMin, dist * 0.6));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);   // easeInOutCubic
    const start = performance.now();

    // Sobald die Person selbst scrollt, hört die Animation auf
    const events = ['wheel', 'touchstart', 'mousedown', 'keydown'];
    const cancel = () => {
      cancelAnimationFrame(this._scrollRaf);
      events.forEach((ev) => window.removeEventListener(ev, cancel));
    };
    events.forEach((ev) => window.addEventListener(ev, cancel, { passive: true }));

    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const to = target();
      jump(from + (to - from) * ease(t));
      if (t < 1) this._scrollRaf = requestAnimationFrame(step);
      else cancel();                                     // am Ziel: Listener wieder entfernen
    };
    this._scrollRaf = requestAnimationFrame(step);
  }

  // ---------- Text ----------
  measure(text) {
    this.meter.textContent = text;
    const rect = this.meter.getBoundingClientRect();
    const w = Math.ceil(rect.width) + 1;
    const h = Math.ceil(rect.height);
    return { w, h, r: Math.hypot(w, h) / 2 / this.o.inner + this.o.textPad };
  }

  randomizeStart(el) {
    const W = this.container.clientWidth;
    const size = el.offsetWidth;                         // Breite kommt aus --bubble-size
    if (!W || !size) return;                             // noch kein Layout: CSS-Wert bleibt als Fallback

    const e = this.o.edge;
    const free = Math.max(0, W - size - e - 100);          // Platz, um den die Blase seitlich wandern kann
    const left = Math.min(W-e, e + Math.random() * free);
    this.container.style.setProperty('--bubble-left', ((left / W) * 100).toFixed(2) + '%');
  }

  whenLaidOut(el, callback) {
    const ready = () => this.container.clientWidth > 0 && el.offsetWidth > 0;

    if (ready()) {
      callback();
      return;
    }

    const ro = new ResizeObserver(() => {
      if (!ready()) return;
      ro.disconnect();                                   // nur einmal ausführen
      callback();
    });
    ro.observe(this.container);
    ro.observe(el);
  }

  decorate(b, node) {
    const txt = this.o.label(node);

    const fill = document.createElement('div');
    fill.className = 'bubble-fill';
    const level = document.createElement('div');
    level.className = 'bubble-fill-level';
    fill.appendChild(level);
    b.appendChild(fill);

    const el = document.createElement('span');
    el.className = 'bubble-text';
    el.textContent = txt;
    el.style.width = this.measure(txt).w + 'px';
    b.appendChild(el);
  }

  startFill(b) {
    const level = b.querySelector('.bubble-fill-level');
    if (level && b._node && b._node.value != null) {
      level.style.height = Math.max(0, Math.min(100, b._node.value)) + '%';
    }
  }

  // ---------- Positionen ----------
  initBubble(b) {
    if (!b._c) {
      const r = b.offsetWidth / 2;
      b._c = { x: b.offsetLeft + r, y: b.offsetTop + r, r };
    }
    if (!b._root) b._root = { ...b._c };   // die erste Blase ist ihre eigene Wurzel
  }

    // Größe des sichtbaren Bereichs (der Container)
  bounds() {
    return { w: this.container.clientWidth, h: this.container.clientHeight };
  }

  // liegt die ganze Blase innerhalb des Screens?
  inBounds(x, y, r) {
    const { w, h } = this.bounds();
    const e = this.o.edge;
    return x - r >= e && x + r <= w - e && y - r >= e && y + r <= h - e;
  }

  fits(x, y, r, others) {
    for (const c of others) {
      if (Math.hypot(x - c.x, y - c.y) < r + c.r + this.o.gap) return false;
    }
    return true;
  }

  findSpot(root, r, allowGrow = false) {
    const others = [...this.container.querySelectorAll('.bubble')].map((b) => b._c).filter(Boolean);
    const { w, h } = this.bounds();

    // weitester Punkt des Screens, vom Mittelpunkt der Wurzel aus gesehen: darüber hinaus gibt es nichts mehr zu suchen
    const reach = Math.max(
      Math.hypot(root.x, root.y),
      Math.hypot(w - root.x, root.y),
      Math.hypot(root.x, h - root.y),
      Math.hypot(w - root.x, h - root.y)
    );

    const step = Math.max(r * 0.25, 4);
    const maxRounds = allowGrow ? 500 : 1;

    for (let round = 0; round < maxRounds; round++) {
      const maxDist = root.r - r + round * step;
      if (maxDist < 0) continue;
      if (maxDist - step > reach) break;

      for (let i = 0; i < 80; i++) {
        const angle = Math.random() * 2 * Math.PI;
        const dist = Math.sqrt(Math.random()) * maxDist;
        const x = root.x + Math.cos(angle) * dist;
        const y = root.y + Math.sin(angle) * dist;
        if (!this.inBounds(x, y, r)) continue;            // außerhalb des Screens: verwerfen
        if (this.fits(x, y, r, others)) return { x, y };
      }
    }
    return null;
  }

  // ---------- Navigation ----------
  splitBubble(bubble) {
    this.initBubble(bubble);
    if (!this.rootC) this.rootC = bubble._root;

    const node = bubble._node;
    if (!node || !node.children || !node.children.length) return;   // Blatt: nichts zu tun

    this.view = node;
    this.showNodes(node.children, bubble._c);
    this.scrollToTop();
  }

  goBack() {
    if (this.view === null) return;
    const up = this.view.parent;
    document.fonts.ready.then(() => {
      if (!up) {
        this.view = null;
        this.showNodes([this.tree], this.rootC);
      } else {
        this.view = up;
        this.showNodes(up.children, this.rootC);
      }
      this.scrollToTop();
    });
  }

  setMinHeight(px) {
    const before = this.container.clientHeight;
    this.container.style.minHeight = px ? px + 'px' : '';
    const after = this.container.clientHeight;
    if (after !== before && this.o.onResize) this.o.onResize(after);
  }

  showNodes(nodes, origin) {
    const root = this.rootC;
    const key = this.view;                                // identifiziert die Ebene

    // gemerkte Höhe dieser Ebene wiederherstellen (ohne Eintrag: Standardhöhe aus dem CSS)
    this.setMinHeight(this.heights.get(key) || 0);

    const e = this.o.edge;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const b0 = this.bounds();
    const base = (root.r / Math.sqrt(nodes.length)) * this.o.shrink;
    const maxR = Math.min(b0.w, b0.h) / 2 - e;            // größer als der Screen darf keine Blase sein

    const items = nodes
      .map((node) => {
        const isRoot = node === this.tree;
        const minR = Math.max(this.measure(this.o.label(node)).r, this.o.minSize / 2);

        let place = this.places.get(node);
        // gemerkte Position passt nicht mehr in den Container: neu würfeln
        if (place && !isRoot && !this.inBounds(place.x, place.y, place.r)) {
          this.places.delete(node);
          place = null;
        }

        let r = place ? place.r : Math.max(isRoot ? root.r : base, minR);
        if (!place && !isRoot) r = Math.min(r, Math.max(maxR, minR));
        return { node, minR, isRoot, place, r };
      })
      // Blasen mit gemerkter Position zuerst, dann große vor kleinen
      .sort((a, b) => (!!b.place - !!a.place) || (b.r - a.r));

    this.container.querySelectorAll('.bubble').forEach((b) => b.remove());

    for (const it of items) {
      let rr = it.r;
      let spot;

      if (it.place) {
        spot = { x: it.place.x, y: it.place.y };
      } else if (it.isRoot) {
        spot = { x: root.x, y: root.y };                  // die Wurzel selbst sitzt an der Ursprungsstelle
      } else {
        // 1. Stufe: innerhalb der Wurzelblase, notfalls bis zur Textgröße verkleinern
        spot = this.findSpot(root, rr, false);
        while (!spot && rr > it.minR) {
          rr = Math.max(it.minR, rr * 0.9);
          spot = this.findSpot(root, rr, false);
        }

        // 2. Stufe: über die Wurzelblase hinaus, aber innerhalb des Containers
        if (!spot) {
          spot = this.findSpot(root, rr, true);
          while (!spot && rr > it.minR) {
            rr = Math.max(it.minR, rr * 0.9);
            spot = this.findSpot(root, rr, true);
          }
        }

        // 3. Stufe: Container schrittweise höher machen, bis die Blase passt
        let tries = 0;
        while (!spot && tries++ < 40) {
          const hNow = this.container.clientHeight;
          this.setMinHeight(hNow + Math.max(rr * 2, hNow * 0.2));
          spot = this.findSpot(root, rr, true);
        }

        // Notlösung (sollte praktisch nie vorkommen): in den Container schieben, auch wenn es überlappt
        if (!spot) {
          console.warn('Kein freier Platz für "' + it.node.text + '"');
          const b = this.bounds();
          spot = {
            x: clamp(root.x, rr + e, b.w - rr - e),
            y: clamp(root.y, rr + e, b.h - rr - e),
          };
        }

        this.places.set(it.node, { x: spot.x, y: spot.y, r: rr });
      }

      const child = document.createElement('div');
      child.className = 'bubble';
      child.style.width = child.style.height = rr * 2 + 'px';
      child._c = { x: spot.x, y: spot.y, r: rr };
      child._root = root;
      child._node = it.node;
      this.decorate(child, it.node);

      child.style.left = origin.x - rr + 'px';
      child.style.top = origin.y - rr + 'px';
      this.container.appendChild(child);

      void child.offsetWidth;                             // Reflow erzwingen, damit die Transition greift

      child.style.left = spot.x - rr + 'px';
      child.style.top = spot.y - rr + 'px';
      this.startFill(child);
    }

    // nötige Höhe dieser Ebene merken (kein Eintrag = Standardhöhe)
    const grown = parseFloat(this.container.style.minHeight) || 0;
    if (grown) this.heights.set(key, grown);
    else this.heights.delete(key);
  }
}

const BASE_COLORS = {
  bubble: ['#00908d', '#14b8ac', '#3dffe8', '#00ffc2'],
  water:  ['#00ffc2', '#3dffe8'],
  text:   '#ebebeb',
};

const HUE_STEP = 60;
let callCount = 0;

function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r)      h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else                h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, s, l];
}

function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;

  if (h < 60)       [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else              [r, g, b] = [c, 0, x];

  const toHex = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getColors() {
  const shift = (callCount * HUE_STEP) % 360;
  callCount++;

  const shiftColor = hex => {
    if (shift === 0) return hex; // exakt die Originalfarbe, keine Rundungsfehler
    const [h, s, l] = hexToHsl(hex);
    return hslToHex((h + shift) % 360, s, l);
  };

  return {
    bubble: BASE_COLORS.bubble.map(shiftColor),
    water:  BASE_COLORS.water.map(shiftColor),
    text:   BASE_COLORS.text, // bleibt immer gleich
  };
}

const UMLAUTS = { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'Ae', 'Ö': 'Oe', 'Ü': 'Ue', 'ß': 'ss', 'ẞ': 'SS' };

// ä/ö/ü -> ae/oe/ue, ß -> ss (bei Großbuchstaben in Versalien-Wörtern: MÖTLEY -> MOETLEY)
function asciiUmlauts(text) {
  const str = text.normalize('NFC');                    // zerlegte Umlaute (a + ¨) zusammenführen
  const isCaps = (ch) => !!ch && ch === ch.toUpperCase() && ch !== ch.toLowerCase();

  return str.replace(/[äöüÄÖÜßẞ]/g, (c, i) => {
    const r = UMLAUTS[c];
    if (c === c.toLowerCase()) return r;                // klein: ae, oe, ue, ss
    return isCaps(str[i + 1]) || isCaps(str[i - 1]) ? r.toUpperCase() : r;   // Östen -> Oesten
  });
}

let sum_music_time = 0;
let genres = [];
fetch("./data/genre_combined.json").then(response => response.json())
.then(json => {
  for (genre of json) {
    if (genre.totalMilliseconds) {
      sum_music_time = genre.totalMilliseconds;
      genres = genre.genres;
    } else {
      let div = document.createElement("div");
      div.className = "bubble-diagramm";
      div.id = genre.text;
      new BubbleDiagram(div, genre, {
          colors: getColors(),
          label: (node) => asciiUmlauts(
            genres.includes(node.text)
              ? node.text + '\n' + Math.round(node.value_base / 1000 / 60 / 60) + ' Stunden'
              : node.text + '\n' + Math.round(node.value_base / 1000 / 60) + ' Minuten'
          ),
      });
      document.getElementById('diagram-genres').append(div)
    }
  } 

  
});

