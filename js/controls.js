 const upBtn = document.getElementById('scrollUpBtn');
const stopBtn = document.getElementById('scrollStopBtn');
const downBtn = document.getElementById('scrollDownBtn');
const controls = document.getElementById('scrollControls');
const depthEl = document.getElementById('depthPanel');
const factEl = document.getElementById('funfactText');

const SPEED = window.innerHeight * 0.4;            // Pixel pro Sekunde – kleiner = langsamer
const EDGE_TOLERANCE = 2;

// Tiefe: 1 gescrollter Pixel = METERS_PER_PIXEL Meter.
// Soll die Seite stattdessen genau bei einer Zielhöhe enden (z. B. 11000 m am Seitenende),
// setze MAX_DEPTH_SIDE auf diesen Wert, dann wird METERS_PER_PIXEL ignoriert.
const METERS_PER_PIXEL = 0.4;
const MAX_DEPTH_SIDE = null;

const FACT_STEP = 400;       // alle 400 Meter ein neuer Fakt
const FACTS = [
    /*     0 m */ 'Fast die gesamte Photosynthese im Ozean findet oberhalb von etwa 200 Metern statt.',
    /*   400 m */ 'Daemmerzone: Nachts steigen viele Tiere zum Fressen an die Oberflaeche auf.',
    /*   800 m */ 'Unterhalb von etwa 1000 Metern kommt kein Sonnenlicht mehr an. Licht erzeugen hier die Tiere.',
    /*  1200 m */ 'Biolumineszenz ist weit verbreitet: Viele Tiefseetiere erzeugen ihr eigenes Licht.',
    /*  1600 m */ 'Der Druck ist hier mehr als 160-mal so hoch wie an der Oberflaeche.',
    /*  2000 m */ 'Pottwale tauchen ueber 2000 Meter tief, um Riesenkalmare zu jagen.',
    /*  2400 m */ 'Anglerfische locken Beute mit einem Leuchtorgan an. Nur die Weibchen jagen.',
    /*  2800 m */ 'Der Cuvier-Schnabelwal haelt den Tauchrekord unter Saeugetieren: fast 3000 Meter.',
    /*  3200 m */ 'Das Wasser ist hier nur wenige Grad ueber dem Gefrierpunkt.',
    /*  3600 m */ 'Die Titanic liegt in etwa 3800 Metern Tiefe, in voelliger Dunkelheit.',
    /*  4000 m */ 'Der Ozean ist im Schnitt rund 3700 Meter tief. Du bist schon tiefer.',
    /*  4400 m */ 'Meeresschnee: Totes Plankton und andere Ueberreste sinken staendig von oben herab.',
    /*  4800 m */ 'Seegurken machen oft den Grossteil der tierischen Masse auf dem Tiefseeboden aus.',
    /*  5200 m */ 'Metallknollen am Meeresboden wachsen nur wenige Millimeter pro Million Jahre.',
    /*  5600 m */ 'Ein Walkadaver kann ein ganzes Oekosystem jahrzehntelang ernaehren.',
    /*  6000 m */ 'Hier beginnt das Hadal. Es ist nach Hades benannt, dem griechischen Gott der Unterwelt.',
    /*  6400 m */ 'Der Druck ist hier mehr als 600-mal so hoch wie an der Oberflaeche.',
    /*  6800 m */ 'Scheibenbaeuche sind die am tiefsten lebenden bekannten Fische, bis etwa 8000 Meter.',
    /*  7200 m */ 'Flohkrebse, kleine garnelenaehnliche Krebstiere, gedeihen selbst in den tiefsten Graeben.',
    /*  7600 m */ 'Tiefseetiere nutzen ein Molekuel namens TMAO, um ihre Proteine stabil zu halten.',
    /*  8000 m */ 'Der am tiefsten gefilmte Fisch schwamm in etwa 8300 Metern Tiefe vor Japan.',
    /*  8400 m */ 'Der groesste Teil des Meeresbodens wurde noch nie detailliert kartiert.',
    /*  8800 m */ 'Am tiefsten Punkt des Ozeans waren weit weniger Menschen als im Weltraum.',
    /*  9200 m */ 'Der Mount Everest wuerde hier komplett unter Wasser passen, mit Platz nach oben.',
    /*  9600 m */ 'Der Marianengraben ist etwa 2550 Kilometer lang.',
    /* 10000 m */ 'Das Challengertief, der tiefste bekannte Punkt, liegt in etwa 10900 Metern Tiefe.',
    /* 10400 m */ 'Selbst im tiefsten Graben wurde schon Plastik gefunden.',
    /* 10800 m */ 'Der Druck am Grund ist mehr als 1000-mal so hoch wie an der Oberflaeche.'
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