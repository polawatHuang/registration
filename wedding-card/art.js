/* ภาพประกอบทั้งหมดวาดด้วย canvas ไม่มีไฟล์รูป จึงคมทุกขนาดจอและแก้สีได้จากโค้ด */
const Art = (() => {
  // สุ่มแบบกำหนด seed เพื่อให้ภาพออกมาเหมือนเดิมทุกครั้งที่เปิด
  let seed = 1;
  const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const pick = a => a[Math.floor(R(a.length))];
  const TAU = Math.PI * 2;

  function fit(cv, w = cv.offsetWidth, h = cv.offsetHeight) {
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = w * d; cv.height = h * d;
    const c = cv.getContext('2d'); c.scale(d, d);
    return [c, w, h];
  }
  function leaf(c, x, y, a, l, w) {
    const X = Math.cos(a), Y = Math.sin(a);
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + X * l * .45 - Y * w, y + Y * l * .45 + X * w, x + X * l, y + Y * l);
    c.quadraticCurveTo(x + X * l * .45 + Y * w, y + Y * l * .45 - X * w, x, y);
    c.fill();
  }
  // กิ่งใบ: ก้านโค้งหนึ่งเส้น มีใบสลับสองข้าง
  function sprig(c, x, y, a, len, col, o = {}) {
    const { bend = 0, size = len * .17, step = size * .62, berry } = o;
    c.fillStyle = c.strokeStyle = col; c.lineWidth = Math.max(.7, size * .07);
    const n = Math.max(3, Math.round(len / step)); let px = x, py = y;
    for (let i = 1; i <= n; i++) {
      a += bend / n; const s = len / n, nx = px + Math.cos(a) * s, ny = py + Math.sin(a) * s;
      c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
      const k = size * (1.1 - .55 * i / n);
      for (const d of [-1, 1]) leaf(c, nx, ny, a + d * R(.65, .95), k * R(.85, 1.15), k * .26);
      if (berry && R() < .3) { c.save(); c.fillStyle = berry; c.beginPath(); c.arc(nx + R(-6, 6), ny + R(-6, 6), size * .16, 0, TAU); c.fill(); c.restore(); }
      px = nx; py = ny;
    }
    leaf(c, px, py, a, size * .7, size * .16);
  }

  /* ---- กุหลาบ: กลีบซ้อนจากวงนอกเข้าใน แต่ละกลีบมีเงาของตัวเอง ---- */
  function rose(S, [deep, mid, lite]) {
    const cv = document.createElement('canvas'), z = S * 2.5; cv.width = cv.height = z;
    const c = cv.getContext('2d'); c.translate(z / 2, z / 2);
    const rings = [[7, .98, .62], [6, .78, .56], [5, .58, .48], [4, .4, .38], [3, .23, .27]];
    rings.forEach(([n, dist, size], ri) => {
      const off = R(TAU);
      for (let i = 0; i < n; i++) {
        const a = off + i / n * TAU + R(-.12, .12), r = S * size * R(.92, 1.1), d = S * dist * .56;
        c.save(); c.rotate(a); c.translate(d, 0);
        c.shadowColor = deep; c.shadowBlur = S * .13; c.shadowOffsetX = 0;
        const g = c.createRadialGradient(-r * .75, 0, r * .1, -r * .1, 0, r * 1.05);
        g.addColorStop(0, deep); g.addColorStop(.5, mid); g.addColorStop(.88, lite); g.addColorStop(1, mid);
        c.fillStyle = g; c.beginPath(); c.moveTo(-r * .75, 0);
        const w = R(.95, 1.15);
        c.bezierCurveTo(-r * .6, -r * w, r * .35, -r * 1.08 * w, r * .7, -r * .42);
        c.quadraticCurveTo(r * R(.78, .95), r * R(-.1, .1), r * .7, r * .42);
        c.bezierCurveTo(r * .35, r * 1.08 * w, -r * .6, r * w, -r * .75, 0); c.fill();
        c.shadowBlur = 0; c.strokeStyle = lite; c.globalAlpha = .5; c.lineWidth = S * .018;
        c.beginPath(); c.moveTo(r * .5, -r * .62); c.quadraticCurveTo(r * .9, 0, r * .5, r * .62); c.stroke();
        c.restore();
      }
    });
    c.strokeStyle = deep; c.lineWidth = S * .035; c.lineCap = 'round'; c.beginPath();
    for (let t = 0; t < 9; t += .25) { const r = S * .022 * t; c.lineTo(Math.cos(t) * r, Math.sin(t) * r); } c.stroke();
    return cv;
  }
  const PAL = {
    wine: ['#1c060c', '#4a1220', '#7b2a38'], plum: ['#1d0910', '#3a1019', '#5f2029'],
    peach: ['#a8552c', '#e39a68', '#fbd3ac'], clay: ['#7c2f1c', '#c4694a', '#eba585'], blush: ['#a4584c', '#dd9a88', '#f8d5c6']
  };
  let bloom;
  const LEAF = ['#4b2c20', '#6a4630', '#84603f', '#5d3a2a', '#99744e'];

  /* ---- กรอบดอกไม้ซ้าย/ขวา ---- */
  function side(cv, right) {
    const [c, w, h] = fit(cv);
    bloom ??= Object.fromEntries(Object.entries(PAL).map(([k, p]) => { seed = 77 + k.length * 13; return [k, [rose(80, p), rose(80, p)]]; }));
    seed = right ? 4242 : 1717;
    if (right) { c.translate(w, 0); c.scale(-1, 1); }
    const u = w / .6 / 390; // หน่วยอ้างอิง: จอกว้าง 390px
    const put = (k, x, y, r) => { c.save(); c.translate(x * u, y * h); c.rotate(R(TAU)); const s = r * u * 1.25; c.drawImage(pick(bloom[k]), -s, -s, s * 2, s * 2); c.restore(); };
    const sp = (x, y, a, l, o) => sprig(c, x * u, y * h, a, l * u, pick(LEAF), { bend: R(-.6, .6), size: R(11, 15) * u, berry: '#5a1622', ...o });
    // ใบจาง ๆ ชั้นหลังก่อน ให้กรอบมีความลึก
    c.globalAlpha = .38; for (let y = 0; y < 1; y += .045) sp(R(8), y, R(-.7, .7), R(42, 64)); c.globalAlpha = 1;
    for (let y = .01; y < 1; y += .031) sp(R(-4, 6), y, R(-.95, .8), R(26, 52));
    for (let i = 0; i < 4; i++) sp(R(20, 45), .012 + i * .012, R(.05, .5), R(70, 105), { bend: .5 });
    for (let i = 0; i < 9; i++) sp(R(5, 58), .985, -R(.9, 1.7), R(50, 95));
    // ดอกเล็กและผลเบอร์รีไล่ตามแนวขอบ
    for (let y = .03; y < 1; y += .017) put(pick(['wine', 'clay', 'peach', 'blush', 'plum']), R(-3, 13), y, R(6, 12));
    const L = right
      ? [['peach', 10, .02, 21], ['clay', 4, .07, 17], ['blush', 9, .13, 15], ['peach', 5, .185, 17], ['clay', 6, .30, 13], ['plum', 4, .43, 24], ['wine', 9, .485, 22], ['wine', 0, .53, 19], ['peach', 5, .62, 14], ['clay', 20, .71, 24], ['blush', 2, .76, 17], ['plum', 12, .845, 31], ['peach', 46, .885, 19], ['wine', 24, .935, 38], ['plum', 68, .965, 27], ['clay', 4, .985, 25], ['blush', 98, .99, 16]]
      : [['peach', 12, .025, 25], ['clay', 36, .008, 16], ['peach', 5, .08, 19], ['wine', 12, .135, 29], ['plum', 4, .19, 26], ['clay', 11, .245, 15], ['peach', 4, .34, 14], ['clay', 6, .46, 14], ['peach', 6, .565, 17], ['blush', 10, .625, 20], ['peach', 12, .69, 25], ['clay', 1, .74, 19], ['plum', 26, .795, 32], ['wine', 2, .845, 28], ['peach', 28, .885, 31], ['blush', 66, .94, 20], ['plum', 20, .965, 36], ['wine', 58, .99, 25], ['peach', 92, .992, 15]];
    L.forEach(a => put(...a));
    for (let i = 0; i < 9; i++) sp(R(14, 34), R(.05, .95), R(-.8, .8), R(24, 40), { size: 9 * u });
  }

  /* ---- ลายนูนบนกระดาษ: วาดซ้ำสามรอบ แสง-เงา-เนื้อ ---- */
  function emboss(c, s, draw) {
    for (const [dx, dy, col] of [[-1.1, -1.1, '#fff8f1'], [1.3, 1.5, '#a9785fb0'], [0, 0, '#e5c3b0']]) { seed = s; c.save(); c.translate(dx, dy); draw(col); c.restore(); }
  }
  const paper = (c, w, h, a, b) => { const g = c.createLinearGradient(0, 0, w * .4, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) { c.fillStyle = R() < .5 ? '#ffffff22' : '#8a523a12'; c.fillRect(R(w), R(h), 1.2, 1.2); } };
  const vines = (c, w, h, n, len, x0 = 0, y0 = 0) => col => { for (let i = 0; i < n; i++) sprig(c, x0 + R(w), y0 + R(h), Math.PI / 2 + R(-.35, .35), R(.5, 1) * len, col, { bend: R(-.5, .5), size: R(9, 17) }); };

  function envelope(sides, flap) {
    let [c, w, h] = fit(sides); seed = 9;
    const ay = h * .48, sy = ay * .27;
    c.beginPath(); c.moveTo(0, sy); c.lineTo(w / 2, ay); c.lineTo(w, sy); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.clip();
    paper(c, w, h, '#f3d8c9', '#e6bfae');
    emboss(c, 31, col => { vines(c, w * .3, h * .3, 13, 120, 0, h * .14)(col); vines(c, w * .3, h * .3, 13, 120, w * .7, h * .14)(col); });
    // ฝาล่างของซอง
    c.save(); c.shadowColor = '#6d3a1f66'; c.shadowBlur = 16; c.fillStyle = '#e8c4b3';
    c.beginPath(); c.moveTo(-9, h * .93); c.lineTo(w * .44, h * .5); c.quadraticCurveTo(w / 2, h * .45, w * .56, h * .5); c.lineTo(w + 9, h * .93); c.lineTo(w + 9, h + 9); c.lineTo(-9, h + 9); c.closePath(); c.fill(); c.clip();
    c.shadowBlur = 0; const g = c.createLinearGradient(0, ay, 0, h); g.addColorStop(0, '#d9a992'); g.addColorStop(.4, '#e9c7b7'); g.addColorStop(1, '#dbb0a0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
    // ริบบิ้นใต้ตราประทับ
    const rw = w * .13, rb = c.createLinearGradient(w / 2 - rw / 2, 0, w / 2 + rw / 2, 0);
    rb.addColorStop(0, '#c79a86'); rb.addColorStop(.12, '#efd2c3'); rb.addColorStop(.5, '#e2bcaa'); rb.addColorStop(.88, '#f1d6c8'); rb.addColorStop(1, '#b98a75');
    c.shadowColor = '#6d3a1f77'; c.shadowBlur = 6; c.fillStyle = rb; c.fillRect(w / 2 - rw / 2, ay, rw, h);
    c.shadowBlur = 0; c.strokeStyle = '#fff5ec'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, sy + 1); c.lineTo(w / 2, ay + 1); c.lineTo(w, sy + 1); c.stroke();

    [c, w, h] = fit(flap); seed = 5;
    const y = h * .27, pth = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, y); c.lineTo(w * .53, h * .97); c.quadraticCurveTo(w / 2, h, w * .47, h * .97); c.lineTo(0, y); c.closePath(); };
    pth(); c.save(); c.clip(); paper(c, w, h, '#f8e2d6', '#eccab9');
    emboss(c, 12, col => { vines(c, w * .22, h * .04, 9, 95, 0, -20)(col); vines(c, w * .22, h * .04, 9, 95, w * .78, -20)(col); vines(c, w * .5, 8, 6, 46, w * .25, -14)(col); });
    pth(); c.lineWidth = 5; c.strokeStyle = '#b98468'; c.stroke(); pth(); c.lineWidth = 2.4; c.strokeStyle = '#fff3e9'; c.stroke(); c.restore();
  }
  function backdrop() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 600; const c = cv.getContext('2d'); seed = 3;
    c.fillStyle = '#eccabd'; c.fillRect(0, 0, 600, 600); emboss(c, 8, vines(c, 520, 460, 20, 130, 40, 10));
    return cv.toDataURL('image/jpeg', .85);
  }

  /* ---- สวนปาล์มสีชมพู ---- */
  function palm(c, x, y, base, L, col, lean) {
    c.strokeStyle = col; c.lineCap = 'round';
    const n = 26, bx = x - lean; // ลำต้นวาดเป็นปล้อง โคนกว้างกว่ายอด
    for (let i = 0; i < n; i++) { const p = t => [x + (bx - x) * t * t, y + (base - y) * t]; c.lineWidth = L * (.05 + .05 * i / n); c.beginPath(); c.moveTo(...p(i / n)); c.lineTo(...p((i + 1) / n)); c.stroke(); }
    const F = 13;
    for (let f = 0; f < F; f++) {
      const a = -Math.PI * 1.16 + f / (F - 1) * Math.PI * 1.32 + R(-.09, .09), l = L * R(.82, 1.08), tx = x + Math.cos(a) * l, ty = y + Math.sin(a) * l * .72 + l * .42;
      const mx = x + Math.cos(a) * l * .6, my = y + Math.sin(a) * l * .85 - l * .05;
      const P = t => [(1 - t) ** 2 * x + 2 * t * (1 - t) * mx + t * t * tx, (1 - t) ** 2 * y + 2 * t * (1 - t) * my + t * t * ty];
      c.lineWidth = L * .017; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, tx, ty); c.stroke(); c.fillStyle = col;
      for (let t = .1; t <= 1; t += .042) {
        const [px, py] = P(t), [qx, qy] = P(t - .03), an = Math.atan2(py - qy, px - qx), k = L * .3 * Math.sin(Math.PI * (.16 + .8 * t));
        for (const d of [-1, 1]) { let b = an + d * .85; const gx = Math.cos(b), gy = Math.sin(b) + .4; b = Math.atan2(gy, gx); leaf(c, px, py, b, k * R(.85, 1.1), k * .085); }
      }
    }
  }
  function fern(c, x, y, L, cols, n = 13) {
    for (let i = 0; i < n; i++) { const a = -Math.PI * R(.02, .98); c.save(); sprig(c, x, y, a, L * R(.65, 1.05), pick(cols), { bend: Math.cos(a) > 0 ? .7 : -.7, size: L * .27, step: L * .06 }); c.restore(); }
  }
  function flower(c, x, y, r, [a, b, d]) {
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + .3; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, d); g.addColorStop(.5, a); g.addColorStop(1, b); c.fillStyle = g; leaf(c, x, y, t, r, r * .62); }
    c.fillStyle = '#ffd9c0'; c.beginPath(); c.arc(x, y, r * .13, 0, TAU); c.fill();
  }
  function jungle(cv) {
    const [c, w, h] = fit(cv); seed = 21;
    let g = c.createLinearGradient(0, 0, 0, h * .7); g.addColorStop(0, '#f08f90'); g.addColorStop(.35, '#f8b5af'); g.addColorStop(1, '#fbcabf'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    g = c.createRadialGradient(w / 2, h * .36, 0, w / 2, h * .36, w * .75); g.addColorStop(0, '#ffe3d8cc'); g.addColorStop(1, '#ffe3d800'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // ปาล์มไกล → ใกล้ ไล่สีเข้มขึ้น
    const u = w / 390;
    [[.40, .40, 40], [.63, .43, 38], [.52, .47, 30], [.30, .37, 46], [.74, .39, 44]].forEach(([x, y, l]) => palm(c, x * w, y * h, h * .66, l * u, '#f3a6a4', R(-8, 8)));
    // พุ่มไม้ชั้นหลัง
    const bush = (y0, y1, n, cols, s) => { for (let i = 0; i < n; i++) { const x = R(w), e = Math.abs(x / w - .5) * 2, y = h * (y1 - (y1 - y0) * R() * (.45 + .55 * e)); fern(c, x, y, R(.7, 1.2) * s * u, cols, 6); } };
    bush(.45, .62, 34, ['#f09a9b', '#ec8b90', '#f4acaa'], 34);
    palm(c, w * .22, h * .30, h * .68, 62 * u, '#e87d86', 6 * u); palm(c, w * .80, h * .335, h * .68, 58 * u, '#e98189', -4 * u);
    bush(.52, .645, 46, ['#de6672', '#e67a83', '#d65a68', '#ee9296'], 30);
    // ทะเลสาบ
    g = c.createLinearGradient(0, h * .63, 0, h * .75); g.addColorStop(0, '#d79bb0'); g.addColorStop(.4, '#e9bccb'); g.addColorStop(1, '#f7d6d6');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, h * .655); c.quadraticCurveTo(w / 2, h * .635, w, h * .655); c.lineTo(w, h * .8); c.lineTo(0, h * .8); c.fill();
    for (let i = 0; i < 70; i++) { const y = h * R(.655, .745); c.fillStyle = R() < .6 ? '#fff0ee88' : '#cf7d9466'; c.beginPath(); c.ellipse(R(w), y, R(6, 30) * u, R(.5, 1.3), 0, 0, TAU); c.fill(); }
    // ทางเดิน
    g = c.createLinearGradient(0, h * .73, 0, h); g.addColorStop(0, '#fbdcd3'); g.addColorStop(1, '#f3aba4'); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, h * .775); c.bezierCurveTo(w * .2, h * .73, w * .78, h * .73, w, h * .775); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    for (let i = 0; i < 160; i++) { c.fillStyle = R() < .5 ? '#fff2ec66' : '#d7667633'; c.beginPath(); c.ellipse(R(w), h * R(.77, 1), R(1, 7), R(.5, 1.4), 0, 0, TAU); c.fill(); }
    // เสาหินคลุมดอกไม้สองข้าง
    for (const s of [0, 1]) { c.save(); if (s) { c.translate(w, 0); c.scale(-1, 1); }
      const X = 12 * u, W = 25 * u; g = c.createLinearGradient(X, 0, X + W, 0); g.addColorStop(0, '#f7cdc6'); g.addColorStop(.4, '#fff0ea'); g.addColorStop(1, '#dc929a'); c.fillStyle = g; c.fillRect(X, h * .645, W, h * .16);
      c.fillRect(X - 5 * u, h * .637, W + 10 * u, h * .012); c.fillStyle = '#c96b7966'; for (let i = 1; i < 4; i++) c.fillRect(X + W * i / 4, h * .65, 1.4, h * .15);
      for (let i = 0; i < 48; i++) { c.fillStyle = pick(['#c43a51', '#e8747f', '#f7b9b2', '#a8233d', '#dd5b6b']); c.beginPath(); c.arc(X + R(-14, 38) * u, h * R(.57, .645) + R(10), R(1.8, 5) * u, 0, TAU); c.fill(); }
      for (let i = 0; i < 9; i++) sprig(c, X + R(-5, 30) * u, h * R(.6, .65), Math.PI / 2 + R(-1, 1), R(18, 50) * u, pick(['#c9475a', '#b93a50']), { size: 7 * u });
      c.restore(); }
    // ปาล์มหน้า
    palm(c, w * .06, h * .115, h * .97, 100 * u, '#d9505f', 12 * u); palm(c, w * .945, h * .105, h * .97, 108 * u, '#d64a5b', -8 * u);
    // พุ่มและดอกหน้าสุด
    const near = ['#b52d45', '#c93f54', '#a3243b', '#db5868'];
    for (const s of [0, 1]) { c.save(); if (s) { c.translate(w, 0); c.scale(-1, 1); }
      fern(c, 4 * u, h * .93, 105 * u, near, 17); fern(c, 50 * u, h * 1.02, 95 * u, near, 14); fern(c, 0, h * 1.03, 100 * u, near, 12);
      flower(c, 52 * u, h * .905, 27 * u, ['#e8606f', '#f9b1ac', '#8f1c34']); flower(c, 18 * u, h * .955, 31 * u, ['#d94a5d', '#f39a9a', '#8f1c34']); flower(c, 88 * u, h * .965, 20 * u, ['#ee7f88', '#fcc7bf', '#a3243b']);
      c.restore(); }
  }

  /* ---- โรงนาสีน้ำ ---- */
  function barn(cv) {
    const [c, W] = fit(cv); c.scale(W / 420, W / 420); seed = 55;
    const poly = (p, f) => { c.beginPath(); p.forEach(q => c.lineTo(...q)); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } };
    const planks = (p, f, x0, x1, y0, y1) => { c.save(); poly(p, f); c.clip(); for (let x = x0; x < x1; x += R(6, 10)) { c.fillStyle = pick(['#ffffff55', '#8a7a7218', '#6d5f5a22', '#ffffff22']); c.fillRect(x, y0, 7, y1 - y0); c.strokeStyle = '#5b4b4777'; c.lineWidth = R(.4, 1); c.beginPath(); c.moveTo(x, y0); c.lineTo(x + R(-1, 1), y1); c.stroke(); } for (let i = 0; i < 60; i++) { c.strokeStyle = '#4d3f3b33'; c.lineWidth = .6; const x = R(x0, x1), y = R(y0, y1); c.beginPath(); c.moveTo(x, y); c.lineTo(x + R(-1, 1), y + R(8, 26)); c.stroke(); } c.restore(); };
    let g;
    // ปีกข้าง ผนังหน้า จั่ว
    planks([[42, 172], [92, 150], [92, 318], [42, 314]], '#cfc4bd', 42, 92, 140, 320); planks([[328, 150], [378, 172], [378, 314], [328, 318]], '#c2b5ae', 328, 378, 140, 320);
    planks([[78, 146], [210, 48], [342, 146], [342, 320], [78, 320]], '#e8dfd9', 78, 342, 40, 322);
    c.fillStyle = '#5b4b4722'; poly([[78, 146], [342, 146], [342, 160], [78, 160]]); c.fill();
    // ภายในสว่างไฟอุ่น
    c.save(); poly([[142, 320], [142, 186], [210, 150], [278, 186], [278, 320]]); g = c.createRadialGradient(210, 262, 6, 210, 250, 110); g.addColorStop(0, '#ffe9ae'); g.addColorStop(.4, '#e3a550'); g.addColorStop(1, '#5a3118'); c.fillStyle = g; c.fill(); c.clip();
    c.strokeStyle = '#4a261388'; c.lineWidth = 3; for (const y of [176, 196, 216]) { c.beginPath(); c.moveTo(142, y + 14); c.lineTo(210, y - 14); c.lineTo(278, y + 14); c.stroke(); }
    for (let k = 0; k < 6; k++) for (let i = 0; i <= 12; i++) { const x = 142 + i * 11.4, y = 172 + k * 10 + Math.sin(i / 12 * Math.PI) * (9 + k * 2); c.fillStyle = '#ffdf8a55'; c.beginPath(); c.arc(x, y, 4.2, 0, TAU); c.fill(); c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(x, y, 1.3, 0, TAU); c.fill(); }
    c.fillStyle = '#7c4a22'; c.fillRect(176, 276, 68, 6); c.fillStyle = '#fff4e2'; c.fillRect(180, 282, 60, 22);
    for (let i = 0; i < 26; i++) { c.fillStyle = pick(['#fff', '#f2c3b2', '#b8894a', '#8a7a48']); c.beginPath(); c.arc(R(184, 236), R(266, 277), R(2, 4.5), 0, TAU); c.fill(); }
    for (const x of [160, 252]) { c.fillStyle = '#6b3b1b'; c.fillRect(x, 288, 12, 4); c.fillRect(x, 270, 2, 34); c.fillRect(x + 10, 288, 2, 18); } c.restore();
    // ผ้าม่าน
    for (const s of [0, 1]) { c.save(); if (s) { c.translate(420, 0); c.scale(-1, 1); } g = c.createLinearGradient(140, 0, 186, 0); g.addColorStop(0, '#fffdfb'); g.addColorStop(1, '#dccbbf'); c.fillStyle = g; c.beginPath(); c.moveTo(140, 184); c.lineTo(208, 150); c.bezierCurveTo(196, 208, 168, 236, 156, 262); c.quadraticCurveTo(164, 292, 160, 322); c.lineTo(136, 322); c.closePath(); c.fill(); c.strokeStyle = '#a08c8066'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(146 + i * 13, 181 - i * 7); c.quadraticCurveTo(158 + i * 3, 230, 146 + i * 2, 262); c.lineTo(142 + i * 5, 320); c.stroke(); } c.restore(); }
    // หลังคา
    c.lineJoin = 'miter'; for (const [k, l] of [['#5f514c', 11], ['#a89a92', 6], ['#efe8e3', 1.6]]) { c.strokeStyle = k; c.lineWidth = l; c.beginPath(); c.moveTo(28, 180); c.lineTo(78, 142); c.lineTo(210, 42); c.lineTo(342, 142); c.lineTo(392, 180); c.stroke(); }
    c.fillStyle = '#bfb2aa'; c.fillRect(200, 18, 20, 24); c.fillStyle = '#4d413d'; c.fillRect(204, 24, 12, 13); poly([[194, 20], [210, 5], [226, 20]], '#6b5c56');
    c.fillStyle = '#fff'; c.fillRect(192, 84, 36, 40); c.fillStyle = '#2f2422'; c.fillRect(196, 88, 28, 32); c.strokeStyle = '#8a7a72'; c.lineWidth = 2; c.strokeRect(196, 88, 28, 32);
    // พวงดอกไม้และพุ่มขาว
    const puff = (x, y, r, n) => { for (let i = 0; i < n; i++) { const a = R(TAU), q = Math.sqrt(R()) * r, X = x + Math.cos(a) * q * 1.3, Y = y + Math.sin(a) * q; if (R() < .45) { c.fillStyle = pick(['#6f7355', '#8d8f6b', '#4f543d', '#a5a582']); leaf(c, X, Y, R(TAU), R(6, 13), 2.4); } else { c.fillStyle = pick(['#fff', '#fbf1e8', '#f3dcd0', '#fff8f0']); c.beginPath(); c.arc(X, Y, R(1.6, 4.4), 0, TAU); c.fill(); } } };
    for (let i = 0; i <= 14; i++) puff(134 + i * 10.9, 190 - Math.sin(i / 14 * Math.PI) * 40, 9, 22);
    puff(135, 230, 10, 50); puff(285, 230, 10, 50);
    // ทางเดิน
    g = c.createLinearGradient(0, 316, 0, 396); g.addColorStop(0, '#f1dcc8'); g.addColorStop(1, '#f8e8dd00'); poly([[158, 320], [262, 320], [330, 396], [90, 396]], g);
    for (let i = 0; i < 26; i++) { c.strokeStyle = '#a5877455'; c.lineWidth = .8; const y = R(326, 384), x = 210 + R(-70, 70); c.beginPath(); c.moveTo(x, y); c.lineTo(x + R(8, 26), y + 1); c.stroke(); }
    for (const [x, y, r, n] of [[60, 318, 26, 130], [104, 326, 24, 130], [138, 332, 17, 80], [110, 352, 18, 70], [360, 318, 26, 130], [316, 326, 24, 130], [282, 332, 17, 80], [312, 352, 18, 70]]) puff(x, y, r, n);
  }

  /* ---- วิสทีเรียห้อย ---- */
  function wisteria(cv) {
    const [c, W, H] = fit(cv); const u = W / 440; c.scale(u, u); seed = 88; const h = H / u;
    for (let i = 0; i < 60; i++) { c.fillStyle = pick(['#8b9150', '#a9a95f', '#6f7a45', '#c2b765']); leaf(c, R(440), R(2, 22), R(.3, 2.8), R(12, 24), 4); }
    for (let i = 0; i < 26; i++) {
      const x = 8 + i * 17 + R(-5, 5), y = i % 5 === 3, len = R(.35, .8) * h * (y ? .5 : 1), cols = y ? ['#e8c23a', '#f3d865', '#d4a51f'] : ['#9a90d6', '#b9b2ea', '#7a70c0', '#d5cff5', '#8f9be0'];
      for (let j = 0; j < len; j += 1.5) { const k = 1 - j / len; c.globalAlpha = .55 + .4 * k; c.fillStyle = pick(cols); c.beginPath(); c.ellipse(x + R(-1, 1) * (2 + 8 * k), 8 + j, 2.6 * (.5 + k), 2 * (.5 + k), R(3), 0, TAU); c.fill(); }
    }
  }
  // ใบไม้บนตราประทับ
  function sealSprig(g) {
    const stems = []; for (const [a, l] of [[-1.57, 58], [-1.95, 46], [-1.19, 46], [-2.3, 32], [-.84, 32]]) { let d = '', x = 60, y = 90; for (let i = 1; i <= 7; i++) { const nx = 60 + Math.cos(a) * l * i / 7 * .85, ny = 90 + Math.sin(a) * l * i / 7; d += `M${x} ${y}L${nx} ${ny}`; if (i > 1) for (const s of [-1, 1]) d += `M${nx} ${ny}l${Math.cos(a + s * .8) * 6} ${Math.sin(a + s * .8) * 6}`; x = nx; y = ny; } stems.push(d); }
    const d = stems.join(''); g.innerHTML = `<path d="${d}" transform="translate(.9 1)" stroke="#fff7ef" stroke-width="2.4"/><path d="${d}" stroke="#a67c64" stroke-width="2"/>`;
  }
  return { side, envelope, backdrop, jungle, barn, wisteria, sealSprig, fit };
})();
