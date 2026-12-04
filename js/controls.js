 const upBtn = document.getElementById('scrollUpBtn');
const stopBtn = document.getElementById('scrollStopBtn');
const downBtn = document.getElementById('scrollDownBtn');
const controls = document.getElementById('scrollControls');
const depthEl = document.getElementById('depthPanel');
const factEl = document.getElementById('funfactText');

const SPEED = 400;            // Pixel pro Sekunde – kleiner = langsamer
const EDGE_TOLERANCE = 2;

// Tiefe: 1 gescrollter Pixel = METERS_PER_PIXEL Meter.
// Soll die Seite stattdessen genau bei einer Zielhöhe enden (z. B. 11000 m am Seitenende),
// setze MAX_DEPTH_SIDE auf diesen Wert, dann wird METERS_PER_PIXEL ignoriert.
const METERS_PER_PIXEL = 0.4;
const MAX_DEPTH_SIDE = null;

const FACT_STEP = 400;       // alle 400 Meter ein neuer Fakt
const FACTS = [
    /*     0 m */ 'Almost all photosynthesis in the ocean happens above about 200 meters.',
    /*   400 m */ 'Twilight zone: at night, many animals rise to the surface to feed.',
    /*   800 m */ 'Below about 1000 meters no sunlight arrives. Light here is made by animals.',
    /*  1200 m */ 'Bioluminescence is common: many deep-sea animals make their own light.',
    /*  1600 m */ 'The pressure here is over 160 times the pressure at the surface.',
    /*  2000 m */ 'Sperm whales dive over 2000 meters to hunt giant squid.',
    /*  2400 m */ 'Anglerfish lure prey with a glowing light. Only the females hunt.',
    /*  2800 m */ 'Cuvier\'s beaked whale holds the mammal dive record: almost 3000 meters.',
    /*  3200 m */ 'The water is only a few degrees above freezing here.',
    /*  3600 m */ 'The Titanic lies at about 3800 meters, in total darkness.',
    /*  4000 m */ 'The average ocean depth is around 3700 meters. You are already deeper.',
    /*  4400 m */ 'Marine snow: dead plankton and debris constantly sink down from above.',
    /*  4800 m */ 'Sea cucumbers often make up most of the animal mass on the deep seafloor.',
    /*  5200 m */ 'Metal nodules on the seafloor grow only a few millimeters per million years.',
    /*  5600 m */ 'A whale carcass can feed an entire ecosystem for decades.',
    /*  6000 m */ 'The hadal zone starts here. It is named after Hades, the Greek god of the underworld.',
    /*  6400 m */ 'The pressure here is over 600 times the pressure at the surface.',
    /*  6800 m */ 'Snailfish are the deepest fish known, living down to about 8000 meters.',
    /*  7200 m */ 'Amphipods, small shrimp-like crustaceans, thrive even in the deepest trenches.',
    /*  7600 m */ 'Deep-sea animals use a molecule called TMAO to keep their proteins stable.',
    /*  8000 m */ 'The deepest fish ever filmed swam at about 8300 meters, off Japan.',
    /*  8400 m */ 'Most of the seafloor has still never been mapped in high detail.',
    /*  8800 m */ 'Far fewer people have visited the deepest point of the ocean than have been to space.',
    /*  9200 m */ 'Mount Everest would fit under water here, with room to spare.',
    /*  9600 m */ 'The Mariana Trench is about 2550 kilometers long.',
    /* 10000 m */ 'The Challenger Deep, the deepest known point, lies at about 10900 meters.',
    /* 10400 m */ 'Plastic has been found even in the deepest trench.',
    /* 10800 m */ 'The pressure at the bottom is over 1000 times the pressure at the surface.'
];

let direction = 0; // 1 = runter, -1 = hoch, 0 = aus
let rafId = null;
let lastTime = 0;
let pos = 0;
let factIdx = -1;
let factTimer = null;

const maxScroll = () =>
    document.documentElement.scrollHeight - window.innerHeight;

function currentDepth() {
    const y = Math.max(0, window.scrollY);
    if (MAX_DEPTH_SIDE) {
    const m = maxScroll();
    return m > 0 ? Math.round(Math.min(1, y / m) * MAX_DEPTH_SIDE) : 0;
    }
    return Math.round(y * METERS_PER_PIXEL);
}

function setFact(i) {
    if (i === factIdx) return;
    const first = factIdx === -1;
    factIdx = i;
    clearTimeout(factTimer);
    if (first) {
    factEl.textContent = FACTS[i];
    return;
    }
    factEl.classList.add('fade');
    factTimer = setTimeout(() => {
    factEl.textContent = FACTS[factIdx];
    factEl.classList.remove('fade');
    }, 250);
}

function updateState() {
    const y = window.scrollY;
    upBtn.disabled = y <= EDGE_TOLERANCE;
    downBtn.disabled = y >= maxScroll() - EDGE_TOLERANCE;
    stopBtn.disabled = direction === 0;
    upBtn.classList.toggle('active', direction === -1);
    downBtn.classList.toggle('active', direction === 1);

    const depth = currentDepth();
    depthEl.textContent = depth === 0 ? '0 meter' : '-' + depth + ' meter';
    setFact(Math.min(Math.floor(depth / FACT_STEP), FACTS.length - 1));
}

function step(now) {
    if (!direction) return;
    const delta = (now - lastTime) / 1000;
    lastTime = now;
    pos += direction * SPEED * delta;

    const max = maxScroll();
    if (pos >= max || pos <= 0) {
    window.scrollTo({ top: pos <= 0 ? 0 : max, behavior: 'instant' });
    stop();
    return;
    }
    window.scrollTo({ top: pos, behavior: 'instant' });
    rafId = requestAnimationFrame(step);
}

function start(dir) {
    if (direction === dir) return;
    cancelAnimationFrame(rafId);
    direction = dir;
    pos = window.scrollY;
    lastTime = performance.now();
    updateState();
    rafId = requestAnimationFrame(step);
}

function stop() {
    direction = 0;
    cancelAnimationFrame(rafId);
    updateState();
}

downBtn.addEventListener('click', () => start(1));
upBtn.addEventListener('click', () => start(-1));
stopBtn.addEventListener('click', stop);

// Jede Nutzereingabe (außer auf den Buttons selbst) stoppt das Scrollen
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(evt => {
    window.addEventListener(evt, e => {
    if (direction && !controls.contains(e.target)) stop();
    }, { passive: true });
});

window.addEventListener('scroll', updateState, { passive: true });
window.addEventListener('resize', updateState);
window.addEventListener('load', updateState);
updateState();