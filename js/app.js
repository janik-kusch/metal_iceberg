const title = "Under The Surface Of Metal";
const subtitle = "A deep dive into my music genres";


function createSpan(innerHTML, css_class){
    const span = document.createElement("span");
    span.style = css_class;
    span.innerHTML = innerHTML;
    return span;
}

function fillTitle(box, text) {
    const words = text.split(" ").map((word) => {
        const wordEl = createSpan("", "");
        wordEl.className = "word";
        for (const c of word) wordEl.append(createSpan(c, ""));
        return wordEl;
    });
    box.replaceChildren(...words);

    // Delay in jeder Zeile neu zählen, damit die Zeilen synchron schwingen
    const sync = () => {
        let top = null;
        let i = 0;
        for (const word of words) {
            if (word.offsetTop !== top) {
                top = word.offsetTop;
                i = 0;
            } else {
                i++;                      // Leerzeichen mitzählen
            }
            for (const letter of word.children) {
                letter.style.animationDelay = (i++ * 0.18).toFixed(2) + "s";
            }
        }
    };

    new ResizeObserver(sync).observe(box);
    document.fonts.ready.then(sync);
}


function initTitle() {
    fillTitle(document.querySelector(".title-box"), title);
    fillTitle(document.querySelector(".subtitle-box"), subtitle);
}


function init() {
  initTitle();

  const tutorialIntro = document.querySelector('.tutorial-intro');
  if (tutorialIntro) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        tutorialIntro.classList.add('is-visible');
        observer.disconnect();
      }
    }, { threshold: 0.1 });
    observer.observe(tutorialIntro);
  }

  window.addEventListener('scroll', updateTarget, { passive: true });
  updateTarget(); 
}


class DiveBubbles {
  constructor(options = {}) {
    // Wer Bewegung reduziert haben möchte, bekommt den Effekt nicht
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    this.scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 25;
    const lowPowerDevice = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
      || (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4)
      || window.matchMedia('(max-width: 48.75rem)').matches;
    this.lowPerformance = Boolean(lowPowerDevice);
    if (lowPowerDevice) document.documentElement.classList.add('low-performance');
    this.o = {
      count: lowPowerDevice ? 24 : 50, // Anzahl der Parallax-Blasen
      minSize: 5,         // kleinster Durchmesser im Referenzlayout
      maxSize: 30,        // größter Durchmesser im Referenzlayout
      burst: lowPowerDevice ? 40 : 100, // Anzahl der Blasen im Eintauch-Schwall
      burstAt: 17,        // Scrollposition im Referenzlayout, ab der der Schwall auslöst
      fadeIn: 0.6,        // Parallax-Blasen sind nach dieser Strecke (in Fensterhöhen) voll sichtbar
      colors: null,       // optional: ['#…', '#…', '#…', '#…'] wie bei den Diagrammen
      bgStops: [0, 0.22, 0.55, 0.67, 0.85, 1],   // Positionen der Farbstopps im Verlauf von .undersea
      darken: 0.76,                              // wie stark die Blasen unten mit dem Hintergrund verschmelzen (0 bis 1)
      ...options,
    };

    this.layer = document.createElement('div');
    this.layer.className = 'dive-layer';
    this.field = document.createElement('div');
    this.field.className = 'dive-field';
    this.layer.appendChild(this.field);

    if (this.o.colors) {
      this.o.colors.forEach((c, i) => this.layer.style.setProperty('--dive-' + (i + 1), c));
    }

    // direkt hinter dem Meer-Hintergrund einfügen, damit alles andere darüber liegt
    const under = document.querySelector('.undersea');
    if (under) under.after(this.layer);
    else document.body.prepend(this.layer);

    this.items = Array.from({ length: this.o.count }, () => this.makeBubble());
    this.burstDone = false;
    this.ticking = false;

    window.addEventListener('scroll', () => this.request(), { passive: true });
    new ResizeObserver(() => { this.readBackground(); this.request(); }).observe(document.body);
    this.readBackground();
    window.addEventListener('resize', () => {
      const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 25;
      this.items.forEach((item) => {
        item.size = item.baseSize * scale;
        item.amp = item.baseAmp * scale;
        item.el.style.setProperty('--size', item.size + 'px');
      });
      this.scale = scale;
      if (window.matchMedia('(max-width: 48.75rem)').matches) this.activateLowPerformance();
      this.readBackground();
      this.request();
    });
    this.update();
    if (!this.lowPerformance) this.monitorPerformance();
  }

  monitorPerformance() {
    let start = 0;
    let frames = 0;
    const sample = (now) => {
      if (document.visibilityState !== 'visible') {
        start = 0;
        frames = 0;
        this._qualityRaf = requestAnimationFrame(sample);
        return;
      }
      if (!start) start = now;
      frames++;
      if (now - start < 1500) {
        this._qualityRaf = requestAnimationFrame(sample);
        return;
      }
      if (frames * 1000 / (now - start) < 30) this.activateLowPerformance();
    };
    this._qualityRaf = requestAnimationFrame(sample);
  }

  activateLowPerformance() {
    if (this.lowPerformance) return;
    this.lowPerformance = true;
    document.documentElement.classList.add('low-performance');
    const targetCount = Math.max(1, Math.ceil(this.items.length / 2));
    this.items.splice(targetCount).forEach((item) => item.el.remove());
    this.o.count = this.items.length;
    this.o.burst = Math.min(this.o.burst, 40);
    this.layer.querySelectorAll('.dive-burst').forEach((el) => el.remove());
    window.dispatchEvent(new Event('performancequalitychange'));
  }

  makeBubble() {
    const t = Math.random();                                       // 0 = fern, 1 = nah
    const baseSize = this.o.minSize + (this.o.maxSize - this.o.minSize) * t * t;
    const size = baseSize * this.scale;
    const baseAmp = 6 + Math.random() * 18;
    const el = document.createElement('div');
    el.className = 'dive-bubble';
    el.style.setProperty('--size', size + 'px');
    el.style.setProperty('--dur', 5 + Math.random() * 5 + 's');
    el.style.setProperty('--delay', -Math.random() * 10 + 's');
    el.style.left = Math.random() * 100 + '%';
    this.field.appendChild(el);

    return {
      el,
      size,
      baseSize,
      k: 0.5 + t * 1.3,                  // Parallax: kleiner 1 = langsamer als die Seite, größer 1 = schneller
      y0: Math.random(),                 // Startlage im Umlauf
      phase: Math.random() * Math.PI * 2,
      amp: baseAmp * this.scale,
      baseAmp,
    };
  }

  request() {
    if (this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => { this.ticking = false; this.update(); });
  }

  update() {
    const s = window.scrollY;
    const H = window.innerHeight;

    // je tiefer, desto sichtbarer
    this.field.style.opacity = Math.min(1, Math.max(0, s / (H * this.o.fadeIn)));

        // Farbe an die aktuelle Tiefe anpassen: Hintergrund in der Bildschirmmitte als Maßstab
    const p = Math.min(1, Math.max(0, (s + H / 2) / this.bgHeight));
    const rgb = this.bgAt(p);
    if (rgb) {
      this.layer.style.setProperty('--dive-bg', 'rgb(' + rgb.join(',') + ')');
      this.layer.style.setProperty('--dive-keep', (100 - this.o.darken * 100 * Math.pow(p, 1.3)).toFixed(1) + '%');
    }

    for (const it of this.items) {
      const span = H + it.size * 2;                     // Umlaufstrecke: unten raus -> oben rein
      let y = (it.y0 * span - s * it.k) % span;
      if (y < 0) y += span;
      const dx = Math.sin(s * 0.003 + it.phase) * it.amp;
      it.el.style.transform = `translate3d(${dx}px, ${y - it.size}px, 0)`;
    }

    // Eintauchen: einmaliger Schwall, sobald man oben anfängt zu scrollen
    if (!this.burstDone && s > this.o.burstAt * this.scale) {
      this.burstDone = true;
      this.burst();
    }

    if (s < 4 * this.scale) {
      this.burstDone = false;       
    }           // wieder ganz oben: nächstes Eintauchen löst erneut aus
  }

  burst() {
    for (let i = 0; i < this.o.burst; i++) {
      const size = (this.o.minSize + Math.random() * (this.o.maxSize * 0.8 - this.o.minSize)) * this.scale;
      const el = document.createElement('div');
      el.className = 'dive-burst';
      el.style.setProperty('--size', size + 'px');
      el.style.setProperty('--x', Math.random() * 100 + '%');
      el.style.setProperty('--dur', 1.8 + Math.random() * 2.2 + 's');
      el.style.setProperty('--delay', Math.random() * 0.9 + 's');
      el.style.setProperty('--sway', (Math.random() * 80 - 40) * this.scale + 'px');
      el.addEventListener('animationend', (e) => {
        if (e.animationName === 'dive-rise') el.remove();
      });
      this.layer.appendChild(el);
    }
  }

    // Farben und Höhe des Meer-Hintergrunds einlesen (die gleichen Variablen wie in deinem CSS)
  readBackground() {
    const cs = getComputedStyle(document.documentElement);
    this.bgStops = this.o.bgStops.map((pos, i) => ({
      pos,
      rgb: DiveBubbles.parseColor(cs.getPropertyValue('--gradient-bg-' + (i + 1))),
    }));
    const under = document.querySelector('.undersea');
    this.bgHeight = under ? under.offsetHeight : document.documentElement.scrollHeight;
  }

  static parseColor(str) {
    const m = str.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }

  // Hintergrundfarbe an der Stelle p (0 = Oberfläche, 1 = tiefster Punkt)
  bgAt(p) {
    const st = this.bgStops;
    if (st.some((s) => !s.rgb)) return null;      // Farbe nicht als Hex lesbar: nichts anpassen
    for (let i = 1; i < st.length; i++) {
      if (p <= st[i].pos) {
        const a = st[i - 1];
        const b = st[i];
        const t = (p - a.pos) / (b.pos - a.pos);
        return a.rgb.map((v, j) => Math.round(v + (b.rgb[j] - v) * t));
      }
    }
    return st[st.length - 1].rgb;
  }
}

function updateTarget() {
  const progress = Math.min(window.scrollY / FADE_DISTANCE, 1);
  target = progress * MAX_DEPTH;
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(animate);
  }
}

function animate() {
  current += (target - current) * SMOOTHING;
  
  if (Math.abs(target - current) < 0.001) {
    current = target;
    ticking = false;
  } else {
    requestAnimationFrame(animate);
  }
  if (current < 0.51) {
    filter.style.setProperty('--depth', current.toFixed(3));
  }
  blend.style.setProperty('--depth', current.toFixed(3));
}

const filter = document.querySelector('.water-filter');
const blend = document.querySelector('.blend')

const FADE_DISTANCE = document.documentElement.scrollHeight - window.innerHeight; // Scroll-Strecke in px, bis der Filter voll da ist
const MAX_DEPTH = 0.9;        // maximale Stärke (0 bis 1)
const SMOOTHING = 0.06;     // kleiner = trägeres, weicheres Ein- und Ausblenden

let current = 0;
let target = 0;
let ticking = false;

init();
new DiveBubbles();