const ground_canvas = document.getElementById('mountain');
const ground_ctx = ground_canvas.getContext('2d');

// Referenzraum 1500 x 215 (Proportionen aus dem Screenshot)
const ground_W = 1500, ground_H = 215;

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

function ground_draw() {
    const ground_dpr = window.devicePixelRatio || 1;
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

  ground_draw();
  window.addEventListener('resize', ground_draw);