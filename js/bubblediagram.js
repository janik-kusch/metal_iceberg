class BubbleDiagram {
    constructor(container, tree, options = {}) {
        this.container = container;
        this.tree = tree;
        this.o = {
            minSize: 20,        // kleinster Durchmesser in px
            gap: 2,             // Mindestabstand zwischen Blasen in px
            shrink: 0.8,        // Größenfaktor der Kinder
            inner: 0.85,        // Anteil des Radius, in dem der Text Platz hat (passt zur Maske im CSS)
            textPad: 6,         // zusätzlicher Rand um den Text in px
            edge: 0,            // Mindestabstand der Blasen zum Rand des Screens in px
            onResize: null,     // optional: wird mit der neuen Höhe (px) aufgerufen, wenn sich die Diagrammhöhe ändert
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

  // ---------- Text ----------
  measure(text) {
    this.meter.textContent = text;
    const rect = this.meter.getBoundingClientRect();
    const w = Math.ceil(rect.width) + 1;
    const h = Math.ceil(rect.height);
    return { w, h, r: Math.hypot(w, h) / 2 / this.o.inner + this.o.textPad };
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

const sum_music_time = 10000;
const ROOT_NODE = {
    text: 'Metal', value: 55,
    children: [
    { text: 'Thrash Metal', value: 35, children: [
        { text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 },{ text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 },{ text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 },{ text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 },{ text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 },{ text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 },{ text: 'Slayer', value: 80 }, { text: 'Metallica', value: 60 }, { text: 'Kreator', value: 40 } ] },
    { text: 'Doom', value: 20, children: [
        { text: 'Sludge', value: 50 }, { text: 'Funeral Doom', value: 30 } ] },
    { text: 'Black Metal', value: 15 },
    { text: 'Death Metal', value: 25, children: [
        { text: 'Melodic', value: 70 }, { text: 'Brutal', value: 45 }, { text: 'Tech', value: 25 } ] },
    { text: 'Power Metal', value: 5, children: [
        { text: 'Epic', value: 40 } ]},
    ],
};

new BubbleDiagram(document.getElementById('diagram-genres'), ROOT_NODE, {
    colors: {
    bubble: ['#00908d', '#14b8ac', '#3dffe8', '#00ffc2'],   // 4 Farben des Verlaufs
    water:  ['#00ffc2', '#3dffe8'],                         // 2 Farben der Wasserfüllung
    text:   '#1f3a4a',
    },
    label: (node) => node.value == null
    ? node.text
    : node.text + '\n' + Math.round(sum_music_time * node.value / 100) + ' Minuten',
});

new BubbleDiagram(document.getElementById('diagram-bands'), ROOT_NODE, {
    colors: {
    bubble: ['#8a1c3a', '#b3264a', '#e04a6f', '#ff7a98'],
    water:  ['#ff4d6d', '#ff8fa3'],
    text:   '#2b0a14',
    },
    label: (node) => node.value == null
    ? node.text
    : node.text + '\n' + Math.round(sum_music_time * node.value / 100) + ' Minuten',
});

