class BubbleDiagram {
    constructor(container, tree, options = {}) {
        this.container = container;
        this.tree = tree;
        this.scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 25;
        this.o = {
            minSize: 20,        // kleinster Durchmesser im Referenzlayout
            gap: 2,             // Mindestabstand im Referenzlayout
            shrink: 0.8,        // Größenfaktor der Kinder
            inner: 0.85,        // Anteil des Radius, in dem der Text Platz hat (passt zur Maske im CSS)
            textPad: 8,         // zusätzlicher Rand um den Text im Referenzlayout
            edge: 300,          // Mindestabstand zum Rand im Referenzlayout
            onResize: null,     // optional: wird mit der neuen CSS-Pixelhöhe aufgerufen
            randomLeft: true,   // Startblase bekommt eine zufällige horizontale Position, die noch im Screen liegt
            scrollOnNavigate: true,   // beim Vor- und Zurückgehen zur Oberkante des Diagramms scrollen
            scrollOffset: 0,          // Abstand zum oberen Fensterrand im Referenzlayout
            scrollMin: 700,           // kürzeste Scroll-Dauer in ms
            scrollMax: 1700,          // längste Scroll-Dauer in ms
            label: (node) => (node.value == null ? node.text : node.text + '\n' + node.value + '%'),
            ...options,
        };
        window.addEventListener('resize', () => {
          this.scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 25;
        });

        this.places = new Map();   // gemerkte Positionen: Node -> { x, y, r }
        this.heights = new Map();  // gemerkte Mindesthöhe pro Ebene in CSS-Pixeln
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

  responsiveScale() {
    return this.scale;
  }

 scrollToTop() {
    if (!this.o.scrollOnNavigate) return;
    cancelAnimationFrame(this._scrollRaf);               // laufende Animation abbrechen

    // Ziel wird in jedem Frame neu berechnet, falls sich die Höhe des Diagramms noch ändert
    const target = () =>
      Math.max(0, this.container.getBoundingClientRect().top + window.scrollY - this.o.scrollOffset * this.responsiveScale());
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
    return { w, h, r: Math.hypot(w, h) / 2 / this.o.inner + this.o.textPad * this.responsiveScale() };
  }

  measureMany(texts) {
    const meters = texts.map((text) => {
      const meter = document.createElement('span');
      meter.className = 'bubble-meter';
      meter.textContent = text;
      return meter;
    });
    const fragment = document.createDocumentFragment();
    meters.forEach((meter) => fragment.appendChild(meter));
    this.container.appendChild(fragment);
    const scale = this.responsiveScale();
    const results = meters.map((meter) => {
      const rect = meter.getBoundingClientRect();
      const w = Math.ceil(rect.width) + 1;
      const h = Math.ceil(rect.height);
      return { w, h, r: Math.hypot(w, h) / 2 / this.o.inner + this.o.textPad * scale };
    });
    meters.forEach((meter) => meter.remove());
    return results;
  }

  randomizeStart(el) {
    const W = this.container.clientWidth;
    const size = el.offsetWidth;                         // Breite kommt aus --bubble-size
    if (!W || !size) return;                             // noch kein Layout: CSS-Wert bleibt als Fallback

    const e = this.o.edge * this.responsiveScale();
    const free = Math.max(0, W - size - e - 100 * this.responsiveScale()); // Platz, um die Blase seitlich wandern kann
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

  decorate(b, node, measuredWidth = null) {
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
    el.style.width = (measuredWidth === null ? this.measure(txt).w : measuredWidth) + 'px';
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
  inBounds(x, y, r, bounds = this.bounds()) {
    const { w, h } = bounds;
    const e = this.o.edge * this.scale;
    return x - r >= e && x + r <= w - e && y - r >= e && y + r <= h - e;
  }

  fits(x, y, r, others) {
    const gap = this.o.gap * this.scale;
    for (const c of others) {
      if (Math.hypot(x - c.x, y - c.y) < r + c.r + gap) return false;
    }
    return true;
  }

  findSpot(root, r, allowGrow = false, additionalPositions = []) {
    const others = additionalPositions;
    const bounds = this.bounds();
    const { w, h } = bounds;
    if (allowGrow) {
      const edge = this.o.edge * this.scale;
      const minX = edge + r;
      const maxX = w - edge - r;
      const minY = edge + r;
      const maxY = h - edge - r;
      if (minX > maxX || minY > maxY) return null;

      const attempts = Math.min(240, 80 + others.length * 5);
      for (let i = 0; i < attempts; i++) {
        const x = minX + Math.random() * (maxX - minX);
        const y = minY + Math.random() * (maxY - minY);
        if (this.fits(x, y, r, others)) return { x, y };
      }
      return null;
    }

    const maxDist = root.r - r;
    if (maxDist < 0) return null;
    for (let i = 0; i < 80; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const dist = Math.sqrt(Math.random()) * maxDist;
      const x = root.x + Math.cos(angle) * dist;
      const y = root.y + Math.sin(angle) * dist;
      if (!this.inBounds(x, y, r, bounds)) continue;
      if (this.fits(x, y, r, others)) return { x, y };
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

  setMinHeight(height) {
    const before = this.container.clientHeight;
    this.container.style.minHeight = height ? height + 'px' : '';
    const after = this.container.clientHeight;
    if (after !== before && this.o.onResize) this.o.onResize(after);
  }

  showNodes(nodes, origin) {
    const root = this.rootC;
    const key = this.view;                                // identifiziert die Ebene

    // gemerkte Höhe dieser Ebene wiederherstellen (ohne Eintrag: Standardhöhe aus dem CSS)
    this.setMinHeight(this.heights.get(key) || 0);

    const scale = this.scale;
    const e = this.o.edge * scale;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const b0 = this.bounds();
    const base = (root.r / Math.sqrt(nodes.length)) * this.o.shrink;
    const maxR = Math.min(b0.w, b0.h) / 2 - e;            // größer als der Screen darf keine Blase sein

    const measurements = this.measureMany(nodes.map((node) => this.o.label(node)));
    const items = nodes
      .map((node, index) => {
        const isRoot = node === this.tree;
        const measured = measurements[index];
        const minR = Math.max(measured.r, this.o.minSize * scale / 2);

        let place = this.places.get(node);
        // gemerkte Position passt nicht mehr in den Container: neu würfeln
        if (place && !isRoot && !this.inBounds(place.x, place.y, place.r)) {
          this.places.delete(node);
          place = null;
        }

        let r = place ? place.r : Math.max(isRoot ? root.r : base, minR);
        if (!place && !isRoot) r = Math.min(r, Math.max(maxR, minR));
        return { node, minR, isRoot, place, r, textWidth: measured.w };
      })
      // Blasen mit gemerkter Position zuerst, dann große vor kleinen
      .sort((a, b) => (!!b.place - !!a.place) || (b.r - a.r));

    this.container.querySelectorAll('.bubble').forEach((b) => b.remove());

    const additions = document.createDocumentFragment();
    const transitions = [];
    const plannedPositions = [];
    for (const it of items) {
      let rr = it.r;
      let spot;

      if (it.place) {
        spot = { x: it.place.x, y: it.place.y };
      } else if (it.isRoot) {
        spot = { x: root.x, y: root.y };                  // die Wurzel selbst sitzt an der Ursprungsstelle
      } else {
        // 1. Stufe: innerhalb der Wurzelblase, notfalls bis zur Textgröße verkleinern
        spot = this.findSpot(root, rr, false, plannedPositions);
        while (!spot && rr > it.minR) {
          rr = Math.max(it.minR, rr * 0.9);
          spot = this.findSpot(root, rr, false, plannedPositions);
        }

        // 2. Stufe: über die Wurzelblase hinaus, aber innerhalb des Containers
        if (!spot) {
          spot = this.findSpot(root, rr, true, plannedPositions);
          while (!spot && rr > it.minR) {
            rr = Math.max(it.minR, rr * 0.9);
            spot = this.findSpot(root, rr, true, plannedPositions);
          }
        }

        // 3. Stufe: Container schrittweise höher machen, bis die Blase passt
        let tries = 0;
        while (!spot && tries++ < 12) {
          const hNow = this.container.clientHeight;
          this.setMinHeight(hNow + Math.max(rr * 2, hNow * 0.2));
          spot = this.findSpot(root, rr, true, plannedPositions);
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

      plannedPositions.push({ x: spot.x, y: spot.y, r: rr });
      const child = document.createElement('div');
      child.className = 'bubble';
      child.style.width = child.style.height = rr * 2 + 'px';
      child._c = { x: spot.x, y: spot.y, r: rr };
      child._root = root;
      child._node = it.node;
      this.decorate(child, it.node, it.textWidth);

      child.style.left = origin.x - rr + 'px';
      child.style.top = origin.y - rr + 'px';
      additions.appendChild(child);
      transitions.push({ child, it, rr, spot });
    }

    this.container.appendChild(additions);
    void this.container.offsetWidth;
    for (const { child, it, rr, spot } of transitions) {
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

const BASE_COLORS = [{
  bubble: ['#00908d', '#14b8ac', '#3dffe8', '#00ffc2'],
  water:  ['#00ffc2', '#3dffe8'],
  text:   '#ebebeb',
},{
  bubble: ['#039973', '#2d977d', '#55e2bf', '#04c796'],
  water:  ['#04c796', '#55e2bf'],
  text:   '#ebebeb',
},{
  bubble: ['#038899', '#2c8e9b', '#49eaff', '#00daf7'],
  water:  ['#00daf7', '#49eaff'],
  text:   '#ebebeb',
}];


function getColors() {
  const palette = BASE_COLORS.shift();
  BASE_COLORS.push(palette);

  return palette;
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

function animateText(el, text, step = 0.18) {
  const inner = document.createElement('div');

  text.split('\n').forEach((part) => {
    const line = document.createElement('div');
    part.split(' ').forEach((word, w) => {
      if (w) line.append(' ');
      const wordEl = document.createElement('span');
      wordEl.className = 'word';                  // hält das Wort beim Umbruch zusammen
      for (const char of word) {
        const letter = document.createElement('span');
        letter.className = 'letter';
        letter.textContent = char;
        wordEl.append(letter);
      }
      line.append(wordEl);
    });
    inner.append(line);
  });

  el.replaceChildren(inner);
  

  // Delay pro sichtbarer Zeile neu zählen
  const sync = () => {
    let top = null;
    let i = 0;
    inner.querySelectorAll('.word').forEach((word) => {
      if (word.offsetTop !== top) {
        top = word.offsetTop;                     // neue Zeile
        i = 0;
      } else {
        i++;                                      // Leerzeichen mitzählen
      }
      word.querySelectorAll('.letter').forEach((letter) => {
        letter.style.animationDelay = (i++ * step).toFixed(2) + 's';
      });
    });
  };
  
  new ResizeObserver(sync).observe(inner);        // läuft nach dem Layout und bei Größenänderung
  document.fonts.ready.then(sync);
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
      // Wrapper (Flexbox)
      const wrapper = document.createElement("div");
      wrapper.className = "bubble-wrapper";

      // Text-Div
      const textBox = document.createElement("div");
      textBox.className = "bubble-info";
      animateText(textBox, asciiUmlauts(genre.info));  // hier deinen Text einsetzen

      // Diagramm-Div
      const div = document.createElement("div");
      div.className = "bubble-diagramm";
      div.id = genre.text;

      // Reihenfolge = Anordnung von links nach rechts
      wrapper.append(textBox, div);

      new BubbleDiagram(div, genre, {
        colors: getColors(),
        label: (node) => asciiUmlauts(
          genres.includes(node.text)
            ? node.text + '\n' + Math.round(node.value_base / 1000 / 60 / 60) + ' Stunden'
            : node.text + '\n' + Math.round(node.value_base / 1000 / 60) + ' Minuten'
        ),
        randomLeft: false,   // sonst überschreibt der Zufallswert --bubble-left
        edge: 20,            // sonst bleibt im schmaleren Diagramm kaum Platz
        colors: getColors(),
      });

      document.getElementById('diagram-genres').append(wrapper);
    }
  } 

  
});

