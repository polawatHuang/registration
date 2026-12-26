/* ================= แก้ข้อมูลงานตรงนี้ =================
   ชื่อบ่าวสาว ข้อความ และเมนู ทั้งไทยและอังกฤษ แก้ใน text.js
   ใส่ชื่อแขกบนซองได้ด้วยลิงก์ เช่น index.html?to=คุณสมชาย */
const CONFIG = {
  date: '2027-12-25T14:00:00+07:00',
  mapQuery: 'White Barn Garden',   // ชื่อสถานที่หรือพิกัดสำหรับ Google Maps
  music: '',                       // ใส่ไฟล์เพลง เช่น 'song.mp3' ถ้าว่างจะเล่น Canon in D แบบกล่องดนตรี
  photos: ['photo-1', 'photo-2', 'photo-3', 'photo-4', 'photo-5', 'photo-6', 'photo-7'].map(n => `assets/${n}.webp`),  // รูปแนวตั้ง 840x1200 วางทับชื่อเดิม หรือเพิ่มลดรายการตรงนี้
  giftQr: 'assets/qr-sample.png',  // วางรูป QR รับเงินจริงใน assets แล้วแก้ชื่อไฟล์ตรงนี้ ป้าย "ตัวอย่าง" จะหายเอง
  rsvpUrl: '',                     // ใส่ลิงก์ Google Form ถ้าว่างจะใช้ฟอร์มในการ์ดแล้วส่งทาง LINE
  plan: [ // เวลาและไอคอน ส่วนชื่อช่วงงานอยู่ใน text.js
    ['14:00', 'M8 42V22L24 10l16 12v20zM24 10V3M21 6h6M19 42V32a5 5 0 0110 0v10M24 20v5M21.500 22h5'],
    ['15:00', 'M8 9h22L19 24zM19 24v16M12 40h14M12.500 15h13M34 8l-8 8M36 25l5-3v14a3 3 0 11-3-3'],
    ['17:00', 'M24 38a14 14 0 100-28 14 14 0 000 28zM24 32a8 8 0 100-16 8 8 0 000 16zM5 8v10a3 3 0 006 0V8M8 8v32M43 40V8c-4 3-5 10-4 17h4'],
    ['20:00', 'M6 33v-8l5-2 5-9h17l5 9 5 2v8zM11 23h27M24 14v9M10 33a4 4 0 008 0M31 33a4 4 0 008 0']
  ]
};

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const env = $('#envelope'), card = $('#card');

/* ---------- ภาพเคลื่อนไหวจากแผ่นเฟรม ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
function sheet(sel, src, n, cols) {
  const cv = $(sel), c = cv.getContext('2d'), im = new Image(); let at = 0;
  const draw = i => { at = i; if (!im.complete || !im.naturalWidth) return; const w = im.naturalWidth / cols, h = im.naturalHeight / Math.ceil(n / cols); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(im, i % cols * w, Math.floor(i / cols) * h, w, h, 0, 0, cv.width, cv.height); };
  im.addEventListener('load', () => draw(at));
  return { draw, n, el: cv, im, src };
}
const couple = sheet('#couple', 'assets/couple.webp', 51, 8), dance = sheet('#dance', 'assets/dance.webp', 18, 6);
function playOnce(s, fps) { const t0 = performance.now(); (function f(t) { const i = Math.min(s.n - 1, Math.max(0, Math.floor((t - t0) / 1000 * fps))); s.draw(i); if (i < s.n - 1) requestAnimationFrame(f); })(t0); }
// กลุ่มเต้นรำขยับเฉพาะตอนอยู่ในจอ ประหยัดแบตเตอรี่
{
  let on = false, i = 0;
  const step = () => { if (!on) return; dance.draw(i = (i + 1) % dance.n); setTimeout(() => requestAnimationFrame(step), 115); };
  if (!calm) new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) step(); }).observe(dance.el);
}
// กลีบกุหลาบปลิวผ่านหน้าแรก
const petal = new Image();
function petals() {
  const cv = $('#petals'), c = cv.getContext('2d'), im = petal, d = Math.min(devicePixelRatio || 1, 2);
  let w, h; const size = () => { w = cv.offsetWidth; h = cv.offsetHeight; cv.width = w * d; cv.height = h * d; c.scale(d, d); }; size(); addEventListener('resize', size);
  const R = Math.random, P = Array.from({ length: 22 }, () => ({ x: R(), y: -R() * 1.3, s: 9 + R() ** 2 * 24, k: Math.floor(R() * 6), v: .035 + R() * .05, a: R() * 6, r: R() * 6 }));
  let last = performance.now(), on = true;
  const f = t => {
    if (!on) return; const q = Math.min(.05, (t - last) / 1000); last = t; c.clearRect(0, 0, w, h);
    for (const p of P) {
      p.y += p.v * q * (1 + p.s / 26); p.a += q * 1.3; p.r += q * .8; p.x += Math.sin(p.a) * .025 * q + .012 * q;
      if (p.y > 1.06) { p.y = -.06; p.x = R(); }
      c.save(); c.translate(p.x * w, p.y * h); c.rotate(p.r); c.scale(1, .45 + .55 * Math.abs(Math.cos(p.a))); c.globalAlpha = .92; const u = im.naturalHeight || 1; if (im.naturalWidth) c.drawImage(im, p.k * u, 0, u, u, -p.s / 2, -p.s / 2, p.s, p.s); c.restore();
    }
    requestAnimationFrame(f);
  };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(f); } }).observe(cv);
  requestAnimationFrame(f);
}

/* ---------- ลมพัดดอกไม้สองข้าง ---------- */
// ดัดภาพกรอบด้วย WebGL: โคนชิดขอบแทบไม่ขยับ ปลายใบไหวมาก และลมไล่เป็นระลอกจากบนลงล่าง
// เครื่องไหนใช้ไม่ได้ ภาพ <img> เดิมยังแสดงอยู่ แขกแค่ไม่เห็นลม
const BREEZE = `precision highp float;
uniform vec2 S; uniform float T; uniform sampler2D A, B;
const float IW = 1.06, IH = 1.272; // ขนาดภาพเทียบความกว้างการ์ด ต้องตรงกับ .frame img ใน style.css
void main() {
  vec2 p = vec2(gl_FragCoord.x, S.y - gl_FragCoord.y) / S.x; float H = S.y / S.x;
  float side = step(.5, p.x), e = min(p.x, 1. - p.x), a = smoothstep(.0, .17, e); a *= a * .8 + .2;
  if (e > .45) { gl_FragColor = vec4(0.); return; }
  float gust = .45 + .35 * sin(p.y * 2.3 - T * .9 + side * 1.4) + .2 * sin(p.y * 1.1 - T * .43 + 2.);
  float q = T + side * 3.7;
  vec2 d = vec2(sin(p.y * 6. - q * 1.5) + .5 * sin(p.y * 15. + p.x * 9. - q * 2.3), .8 * sin(p.y * 9. + p.x * 22. - q * 1.8) + .35 * sin(p.y * 21. - q * 2.9)) * .0115 * gust;
  d += vec2(sin(p.y * 70. + p.x * 40. - q * 5.), cos(p.x * 80. - p.y * 30. + q * 5.7)) * .0011 * gust; // ใบเล็กสั่นระริก
  p += d * a;
  vec2 u = vec2((p.x + .03) / IW, p.y / IH), v = vec2(u.x, (p.y - H + IH) / IH);
  u.y = max(u.y, 0.); v.y = min(v.y, 1.); // ใบที่ไหวพ้นขอบจอ ห้ามเปิดช่องว่างที่ขอบ
  vec4 t = u.y > 1. ? vec4(0.) : texture2D(A, u) * (1. - smoothstep(.89, 1., u.y));
  vec4 b = v.y < 0. ? vec4(0.) : texture2D(B, v) * smoothstep(0., .06, v.y);
  gl_FragColor = (t + b * (1. - t.a)) * (1. - smoothstep(.3, .45, e));
}`;
async function breeze() {
  const box = $('.frame'), ims = $$('.frame img'), cv = document.createElement('canvas');
  try {
    await Promise.all(ims.map(im => im.complete && im.naturalWidth ? 0 : new Promise((ok, no) => { im.addEventListener('load', ok); setTimeout(no, 60000); })));
    const g = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!g) return;
    const pr = g.createProgram();
    for (const [k, s] of [[g.VERTEX_SHADER, 'attribute vec2 P;void main(){gl_Position=vec4(P,0.,1.);}'], [g.FRAGMENT_SHADER, BREEZE]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); g.attachShader(pr, o); }
    g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) return; g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'P'); g.vertexAttribPointer(g.getAttribLocation(pr, 'P'), 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    ims.forEach((im, i) => {
      g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture());
      for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.uniform1i(g.getUniformLocation(pr, 'AB'[i]), i);
    });
    const S = g.getUniformLocation(pr, 'S'), T = g.getUniformLocation(pr, 'T');
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(box.clientWidth * d); cv.height = Math.round(box.clientHeight * d); g.viewport(0, 0, cv.width, cv.height); g.uniform2f(S, cv.width, cv.height); };
    box.append(cv); size(); addEventListener('resize', size);
    let dead = false, last = 0; const t0 = performance.now();
    cv.addEventListener('webglcontextlost', () => { dead = true; cv.remove(); box.classList.remove('windy'); });
    // 30 เฟรมต่อวินาทีพอสำหรับลมเบา ๆ และหยุดวาดตอนหน้าแรกบังกรอบอยู่ ประหยัดแบตเตอรี่
    const f = t => {
      if (dead) return; requestAnimationFrame(f);
      if (t - last < 30 || (scrollY < 2 && last)) return; last = t;
      g.uniform1f(T, (t - t0) / 1000); g.drawArrays(g.TRIANGLES, 0, 3); box.classList.add('windy');
    };
    requestAnimationFrame(f);
  } catch { cv.remove(); box.classList.remove('windy'); }
}

/* ---------- เติมข้อมูล ---------- */
const to = new URLSearchParams(location.search).get('to');
$('#map').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(CONFIG.mapQuery);
$('#plan').innerHTML = CONFIG.plan.map(([t, p], i) => `<li class="rv"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${p}"/></svg><time>${t}</time><b data-t="plan.${i}.0"></b><p data-t="plan.${i}.1"></p></li>`).join('');
$$('.ln').forEach((e, i) => e.style.setProperty('--i', i));

$('#reel').insertAdjacentHTML('afterbegin', CONFIG.photos.map(s => `<figure><span><img data-src="${s}" alt="" draggable="false"></span></figure>`).join(''));
$('#dots').innerHTML = CONFIG.photos.map(() => '<b></b>').join('');
$('#qr').dataset.src = CONFIG.giftQr; $('#qr-sample').hidden = !CONFIG.giftQr.includes('sample');

/* ---------- สลับภาษา: ไทยเป็นค่าเริ่มต้น จำภาษาที่แขกเลือกไว้ ---------- */
let lang = 'th'; try { if (localStorage.lang in TEXT) lang = localStorage.lang; } catch { }
const T = k => k.split('.').reduce((o, i) => o[i], TEXT[lang]), onLang = [], guest = $('#guest'); // เก็บไว้ก่อน เพราะซองถูกถอดออกหลังเปิด
function say() {
  document.documentElement.lang = lang;
  $$('[data-t]').forEach(e => e.replaceChildren(...T(e.dataset.t).split('\n').flatMap((l, i) => i ? [document.createElement('br'), l] : [l])));
  $$('[data-aria]').forEach(e => e.setAttribute('aria-label', T(e.dataset.aria)));
  $$('[data-alt]').forEach(e => e.alt = T(e.dataset.alt));
  guest.textContent = T('dear') + ' ' + (to ? to.slice(0, 40) : T('guest'));
  // ปุ่มบอกภาษาที่จะสลับไป จึงเขียนด้วยภาษานั้นเสมอ
  const next = lang === 'th' ? 'en' : 'th', b = $('#lang'); b.lang = next; b.firstChild.textContent = next === 'en' ? 'EN' : 'ไทย'; b.setAttribute('aria-label', next === 'en' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย');
  onLang.forEach(f => f());
}
$('#lang').onclick = () => {
  // สองภาษายาวไม่เท่ากัน: จำว่าแขกกำลังดูส่วนไหน แล้วเลื่อนกลับไปที่เดิมหลังสลับ
  const mid = innerHeight / 2, at = $$('.content [data-t], .content img').map(e => [e, e.getBoundingClientRect()]).filter(([, q]) => q.height).sort((a, b) => Math.abs(a[1].top - mid) - Math.abs(b[1].top - mid))[0], y = scrollY;
  lang = lang === 'th' ? 'en' : 'th'; try { localStorage.lang = lang; } catch { }
  say();
  if (y > innerHeight * .4 && at) scrollBy({ top: at[0].getBoundingClientRect().top - at[1].top, behavior: 'instant' });
  if (!calm) [...$$('[data-t]'), guest].forEach(e => e.animate([{ opacity: 0, filter: 'blur(4px)' }, {}], { duration: 650, easing: 'ease-out' }));
};
say();

/* ---------- โหลดภาพให้ครบก่อนเปิดซอง ---------- */
const film = Array.from({ length: 12 }, () => new Image()), PER = 8, FPS = 22;
// ลองใหม่เมื่อเน็ตสะดุด ภาพไหนโหลดไม่ได้จริง ๆ ก็ข้าม ไม่ให้แขกค้างที่ซอง
async function load(im, src, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = i ? src + '?r=' + i : src; }); await im.decode?.().catch(() => {}); return; }
    catch { await wait(500 * (i + 1)); }
  }
}
// ชุดแรกคือสิ่งที่เห็นตอนเปิดซอง ชุดหลังคือภาพที่ต้องเลื่อนลงไปถึงจะเจอ
const own = e => [e, e.dataset.src || e.getAttribute('src')];
const first = [...(calm ? [] : [...film.map((im, i) => [im, `assets/open-${i}.webp`]), [petal, 'assets/petals.webp']]), [couple.im, couple.src], ...$$('.scene>img').map(own)];
const later = [...$$('.frame img, [data-src]').map(own), [dance.im, dance.src]];
let got = 0; const tap = $('.tap'), total = first.length + later.length;
const tell = () => { tap.textContent = env.classList.contains('ready') ? T('tap') : `${T('preparing')} ${Math.round(got / total * 100)}%`; };
onLang.push(tell); tell();
const track = l => Promise.all(l.map(([im, src]) => load(im, src).then(() => { got++; tell(); })));
const core = track(first), all = core.then(() => track(later));
// ภาพชุดหลังช้าเกิน 12 วินาทีก็เปิดได้เลย เพราะแขกยังไม่เห็นส่วนนั้น และมันโหลดต่อเบื้องหลังได้
const isReady = Promise.race([all, core.then(() => wait(12000))]).then(() => { env.classList.add('ready'); tell(); });

/* ---------- เปิดซอง ---------- */
// วาดทีละเฟรมบน canvas ไม่ใช้ <video> เพราะมือถือบางเครื่อง (เช่นโหมดประหยัดแบต) ไม่ยอมเล่นเองและโชว์ปุ่มเล่นสีเทาทับ
function playFilm() {
  return new Promise(done => {
    const cv = $('#film'), c = cv.getContext('2d'), n = film.length * PER; let t = 0, last = 0, shown = -1;
    const f = now => {
      t += last ? Math.min(now - last, 90) : 0; last = now;
      const i = Math.min(n - 1, Math.floor(t / 1000 * FPS)), k = Math.floor(i / PER), im = film[k];
      if (i !== shown) {
        const w = im.naturalWidth / 4, h = im.naturalHeight / 2;
        c.drawImage(im, i % 4 * w, Math.floor(i % PER / 4) * h, w, h, 0, 0, cv.width, cv.height);
        if (Math.floor(shown / PER) !== k) film[k + 1]?.decode?.().catch(() => {}); // ถอดรหัสแผ่นถัดไปล่วงหน้า ภาพจะได้ไม่กระตุก
        shown = i;
      }
      i < n - 1 ? requestAnimationFrame(f) : done();
    };
    requestAnimationFrame(f);
  });
}
async function open() {
  if (env.classList.contains('opening')) return;
  env.classList.add('opening'); document.body.classList.add('film'); $('#open').disabled = true; Music.start(); // เพลงต้องเริ่มในจังหวะแตะ ไม่งั้นมือถือบล็อกเสียง
  await isReady; scrollTo(0, 0);
  if (!calm && film.every(im => im.naturalWidth)) await playFilm();
  document.body.classList.remove('locked'); card.inert = false; card.classList.add('go');
  if (calm) couple.draw(couple.n - 1); else { petals(); wait(900).then(() => playOnce(couple, 10.5)); }
  await env.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 300 : 1300, easing: 'ease-in-out', fill: 'both' }).finished;
  env.remove(); document.body.classList.remove('film');
  $('#sound').classList.add('show');
  if (!calm) breeze();
  await wait(calm ? 0 : 4200); ready = true; hint();
}
$('#open').onclick = open;

/* ---------- เลื่อนหน้า ---------- */
let ready = false;
// คำชวนเลื่อนอยู่แค่หน้าแรก พอแขกเริ่มเลื่อนแล้วต้องหายไป ไม่ลอยทับเนื้อหา
function hint() { $('.hint').classList.toggle('show', ready && scrollY < innerHeight * .25); }
const plan = $('#plan');
addEventListener('scroll', () => {
  hint(); const r = plan.getBoundingClientRect();
  plan.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * .62 - r.top) / r.height)).toFixed(3));
}, { passive: true });
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px', threshold: .1 });
$$('.rv').forEach(e => seen.observe(e));

/* ---------- แกลเลอรี: วงล้อรูป 3D ปัดได้ แตะดูเต็มจอ ---------- */
{
  const reel = $('#reel'), cards = $$('figure', reel), n = cards.length, dots = $$('#dots b'), cap = $('#cap'), view = $('#view'), big = $('#big');
  let pos = 0, goal = 0, cur = -1, run = 0, spread = calm ? 1 : 0, drag = null, vis = false, rest = 0;
  const mod = i => ((i % n) + n) % n, words = i => T('photos')[i] || '';
  function draw() {
    cards.forEach((e, i) => {
      let d = mod(i - pos); if (d > n / 2) d -= n; const a = Math.abs(d), s = Math.sign(d);
      e.style.transform = `translateX(${(s * Math.min(a, 1) * 60 + s * Math.max(0, a - 1) * 26) * spread}%) translateZ(${-Math.min(a, 3) * 150}px) rotateY(${-s * Math.min(a, 1) * 38 * spread}deg) rotateZ(${s * Math.min(a, 1) * 2.5 * spread}deg)`;
      e.style.opacity = Math.min(1, Math.max(0, 2.3 - a)); e.style.setProperty('--dim', Math.min(.5, a * .34)); e.style.zIndex = 20 - Math.round(a * 4); e.style.visibility = a > 2.3 ? 'hidden' : '';
    });
    const k = mod(Math.round(pos)); if (k !== cur) { cur = k; name(); }
  }
  function name() {
    dots.forEach((e, i) => e.classList.toggle('on', i === cur)); cards.forEach((e, i) => { e.classList.toggle('on', i === cur); $('img', e).alt = words(i); });
    cap.textContent = words(cur); if (!calm) cap.animate([{ opacity: 0, transform: 'translateY(8px)', filter: 'blur(4px)' }, {}], { duration: 700, easing: 'ease-out' });
    if (view.open) show();
  }
  function show() { big.src = CONFIG.photos[cur]; big.alt = words(cur); $('#bigcap').textContent = words(cur); if (!calm) big.animate([{ opacity: 0, scale: .94 }, {}], { duration: 450, easing: 'ease-out' }); }
  // เคลื่อนแบบหน่วงเข้าหาเป้าหมาย หยุดวาดเองเมื่อถึงที่
  function step() { run = 0; pos += (goal - pos) * (calm ? 1 : .1); spread += (1 - spread) * .06; if (Math.abs(goal - pos) < .001) pos = goal; draw(); if (pos !== goal || spread < .999) go(); }
  function go() { run ||= requestAnimationFrame(step); }
  const move = d => { goal = Math.round(goal) + d; rest = Date.now() + 8000; go(); };
  $$('[data-go]').forEach(b => b.onclick = () => move(+b.dataset.go));
  addEventListener('keydown', e => { if ((view.open || reel.matches(':hover')) && /^Arrow(Left|Right)$/.test(e.key)) move(e.key === 'ArrowRight' ? 1 : -1); });
  function swipe(el, w, tap) {
    el.onpointerdown = e => { if (e.button) return; drag = { x: e.clientX, g: goal, t: Date.now(), m: 0 }; };
    el.onpointermove = e => { if (!drag) return; drag.m = e.clientX - drag.x; if (Math.abs(drag.m) < 6) return; if (!drag.on) { drag.on = 1; try { el.setPointerCapture(e.pointerId); } catch { } } if (el === reel) { goal = drag.g - drag.m / w(); go(); } };
    el.onpointerup = el.onpointercancel = e => {
      if (!drag) return; const { m, g, t } = drag, quick = Date.now() - t < 350; drag = null; rest = Date.now() + 8000;
      if (Math.abs(m) < 6) { if (e.type === 'pointerup') tap(e); return; }
      goal = Math.abs(m) > (quick ? 24 : w() * .5) ? Math.round(g - (Math.abs(m) / w() < 1 ? Math.sign(m) : m / w())) : Math.round(g); go();
    };
  }
  swipe(reel, () => reel.clientWidth * .4, e => {
    const x = e.clientX - reel.getBoundingClientRect().left, w = reel.clientWidth; if (x < w * .2) move(-1); else if (x > w * .8) move(1); else { view.showModal(); show(); }
  });
  swipe(big, () => innerWidth * .5, () => { });
  view.onclick = e => { if (e.target === view || e.target.closest('.x')) view.close(); };
  setInterval(() => { if (!calm && vis && !drag && !view.open && !document.hidden && Date.now() > rest) { goal = Math.round(goal) + 1; go(); } }, 4200);
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !vis) { rest = Math.max(rest, Date.now() + 2500); go(); } vis = e.isIntersecting; }, { threshold: .3 }).observe(reel);
  onLang.push(() => name()); draw();
}

/* ---------- นับถอยหลัง ---------- */
const due = +new Date(CONFIG.date), two = n => String(n).padStart(2, '0');
function tick() {
  const s = Math.max(0, Math.floor((due - Date.now()) / 1000));
  $('#d').textContent = Math.floor(s / 86400); $('#h').textContent = two(Math.floor(s / 3600) % 24); $('#m').textContent = two(Math.floor(s / 60) % 60); $('#s').textContent = two(s % 60);
}
tick(); setInterval(tick, 1000);

/* ---------- เพลง: สังเคราะห์ Canon in D (Pachelbel, สาธารณสมบัติ) ---------- */
const Music = (() => {
  let ac, out, el, on = true, next = 0, bar = 0;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const chord = [[50, 57, 62, 66], [45, 52, 57, 61], [47, 54, 59, 62], [42, 49, 54, 57], [43, 50, 55, 59], [38, 45, 50, 54], [43, 50, 55, 59], [45, 52, 57, 61]];
  const tune = [[78, 81], [76, 73], [74, 78], [73, 69], [71, 74], [69, 66], [71, 74], [73, 76]];
  function note(m, t, len, v) {
    for (const [k, g] of [[1, 1], [2, .28], [4, .07]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = hz(m) * k; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v * g, t + .012); a.gain.exponentialRampToValueAtTime(.0001, t + len / k ** .5); o.connect(a).connect(out); o.start(t); o.stop(t + len); }
  }
  function plan() {
    while (next < ac.currentTime + 3) {
      const c = chord[bar % 8], b = .36; [0, 2, 1, 3, 2, 3].forEach((n, i) => note(c[n] + 12, next + i * b, 2, .075));
      note(c[0], next, 2.6, .1); if (bar > 7) tune[bar % 8].forEach((n, i) => note(n, next + i * b * 3, 2.4, .085));
      next += b * 6; bar++;
    }
  }
  function start() {
    if (CONFIG.music) { el = new Audio(CONFIG.music); el.loop = true; el.play().catch(() => set(false)); return; }
    try {
      ac = new (window.AudioContext || webkitAudioContext)(); out = ac.createGain(); const d = ac.createDelay(1), f = ac.createGain(); d.delayTime.value = .34; f.gain.value = .3;
      out.connect(ac.destination); out.connect(d); d.connect(f).connect(d); f.connect(ac.destination); next = ac.currentTime + .3; plan(); setInterval(() => ac.state === 'running' && plan(), 800);
    } catch { set(false); }
  }
  function apply(p) { if (el) p ? el.play().catch(() => {}) : el.pause(); else if (ac) p ? ac.resume() : ac.suspend(); }
  function set(v) { on = v; $('#sound').setAttribute('aria-pressed', v); label(); apply(v); }
  const label = () => $('#sound').setAttribute('aria-label', T(on ? 'mute' : 'play'));
  onLang.push(label); label();
  document.addEventListener('visibilitychange', () => apply(on && !document.hidden));
  $('#sound').onclick = () => set(!on);
  return { start };
})();

/* ---------- RSVP: ส่งผ่าน LINE หรือคัดลอก (หน้านี้ไม่มีเซิร์ฟเวอร์เก็บคำตอบ) ---------- */
{
  const dlg = $('#dlg'), form = $('#form'), msg = $('#msg');
  const text = () => [`${T('msgTitle')}: ${T('name1')} & ${T('name2')}`, `${T('msgName')}: ${$('#f-name').value.trim()}`, T(form.go.value), $('#f-yes').checked && `${T('msgGuests')}: ${$('#f-n').value}`, $('#f-note').value.trim() && `${T('msgNote')}: ${$('#f-note').value.trim()}`].filter(Boolean).join('\n');
  const sync = () => { $('#line').href = 'https://line.me/R/msg/text/?' + encodeURIComponent(text()); $('#f-n').disabled = $('#f-no').checked; msg.textContent = ''; };
  const ids = ['f-name', 'f-yes', 'f-no', 'f-n', 'f-note'], val = e => e.type === 'radio' ? 'checked' : 'value';
  try { const d = JSON.parse(sessionStorage.rsvp || '{}'); ids.forEach(i => i in d && ($('#' + i)[val($('#' + i))] = d[i])); } catch { }
  form.oninput = () => { sync(); try { sessionStorage.rsvp = JSON.stringify(Object.fromEntries(ids.map(i => [i, $('#' + i)[val($('#' + i))]]))); } catch { } };
  form.onsubmit = e => e.preventDefault(); sync(); onLang.push(sync);
  $('#rsvp').onclick = () => { if (CONFIG.rsvpUrl) location.href = CONFIG.rsvpUrl; else dlg.showModal(); };
  $('#close').onclick = () => dlg.close(); dlg.onclick = e => e.target === dlg && dlg.close();
  $('#line').onclick = e => { if (!form.reportValidity()) e.preventDefault(); };
  $('#copy').onclick = async () => { if (!form.reportValidity()) return; try { await navigator.clipboard.writeText(text()); msg.textContent = T('copied'); } catch { msg.textContent = T('copyFail'); } };
}
