/* ================= แก้ข้อมูลงานตรงนี้ =================
   ชื่อบ่าวสาว ข้อความ และเมนู แก้ใน index.html ได้โดยตรง
   ใส่ชื่อแขกบนซองได้ด้วยลิงก์ เช่น index.html?to=คุณสมชาย */
const CONFIG = {
  date: '2027-12-25T14:00:00+07:00',
  mapQuery: 'White Barn Garden',   // ชื่อสถานที่หรือพิกัดสำหรับ Google Maps
  music: '',                       // ใส่ไฟล์เพลง เช่น 'song.mp3' ถ้าว่างจะเล่น Canon in D แบบกล่องดนตรี
  rsvpUrl: '',                     // ใส่ลิงก์ Google Form ถ้าว่างจะใช้ฟอร์มในการ์ดแล้วส่งทาง LINE
  plan: [
    ['14:00', 'Ceremony', 'Exchange of vows in the garden', 'M8 42V22L24 10l16 12v20zM24 10V3M21 6h6M19 42V32a5 5 0 0110 0v10M24 20v5M21.500 22h5'],
    ['15:00', 'Cocktails', 'Drinks, music and photos', 'M8 9h22L19 24zM19 24v16M12 40h14M12.500 15h13M34 8l-8 8M36 25l5-3v14a3 3 0 11-3-3'],
    ['17:00', 'Dinner', 'A long table under the lights', 'M24 38a14 14 0 100-28 14 14 0 000 28zM24 32a8 8 0 100-16 8 8 0 000 16zM5 8v10a3 3 0 006 0V8M8 8v32M43 40V8c-4 3-5 10-4 17h4'],
    ['20:00', 'Send-off', 'Sparklers and one last dance', 'M6 33v-8l5-2 5-9h17l5 9 5 2v8zM11 23h27M24 14v9M10 33a4 4 0 008 0M31 33a4 4 0 008 0']
  ]
};

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const env = $('#envelope'), card = $('#card');

/* ---------- วาดภาพ ---------- */
let size = '';
function paint() {
  // แถบ URL บนมือถือทำให้ความสูงเปลี่ยนบ่อย จึงวาดใหม่เฉพาะเมื่อขนาดเปลี่ยนจริง
  const k = innerWidth + '/' + Math.round(innerHeight / 160); if (k === size) return; size = k;
  if (env.isConnected && !env.classList.contains('opening')) Art.envelope($('.sides'), $('.flap canvas'));
  Art.jungle($('.jungle')); Art.side($('.fl'), false); Art.side($('.fr'), true);
  Art.barn($('.barn')); Art.wisteria($('.wist'));
  if (innerWidth > 500 && !document.body.style.backgroundImage) document.body.style.backgroundImage = `url(${Art.backdrop()})`;
}
Art.sealSprig($('#sprig')); paint();
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(paint, 200); });

/* ---------- เติมข้อมูล ---------- */
const to = new URLSearchParams(location.search).get('to');
if (to) $('#guest').textContent = 'Dear ' + to.slice(0, 40);
$('#map').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(CONFIG.mapQuery);
$('#plan').innerHTML = CONFIG.plan.map(([t, n, d, p]) => `<li class="rv"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${p}"/></svg><time>${t}</time><b>${n}</b><p>${d}</p></li>`).join('');
$$('.ln').forEach((e, i) => e.style.setProperty('--i', i));

// โต๊ะอาหารลายเส้นสีน้ำเงิน
{
  const P = d => `<path d="${d}"/>`, F = d => `<path class="f" d="${d}"/>`, E = (x, y, a, b) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}"/>`;
  const plate = (x, y, r) => E(x, y, r, r * .82) + E(x, y, r * .72, r * .58) + Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283; return P(`M${x + Math.cos(a) * r * .8} ${y + Math.sin(a) * r * .65}L${x + Math.cos(a) * r * .92} ${y + Math.sin(a) * r * .75}`); }).join('');
  const candle = (x, y) => P(`M${x} ${y}v-56h9v56zM${x - 9} ${y}h27l-5 8h-17z`) + F(`M${x + 4.500} ${y - 60}c-7-7 0-13 0-19 5 7 7 13 0 19z`);
  const flower = (x, y) => E(x, y, 4, 4) + [0, 1, 2, 3, 4].map(i => { const a = i * 1.257; return E(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 6, 5); }).join('');
  $('#table').innerHTML =
    P('M18 262C8 190 70 118 200 112s196 60 184 146') + P('M18 262c50 26 300 34 366-4M60 276v22M130 284v14M250 286v12M330 276v22M384 258v34M18 262v30') +
    P('M166 128c-6-14-4-28 0-38h26c5 12 5 26 0 38z') + P('M172 90c-4-22-16-30-26-40M179 90V40M186 90c4-20 14-28 24-36M176 90c-8-14-20-18-30-18M184 88c8-12 18-14 28-14') +
    flower(143, 42) + flower(179, 28) + flower(213, 46) + flower(140, 74) + flower(216, 76) + candle(236, 128) + candle(104, 140) +
    P('M98 176c-6-16 24-28 74-28s78 12 70 26c-6 14-134 16-144 2z') + P('M112 166c-2-14 18-20 26-12 6-12 26-12 30-2 8-10 28-8 30 4 12-6 26 0 24 12M124 160l8 10M150 154l8 12M178 154l8 12M204 160l8 8') +
    plate(170, 226, 46) + P('M150 206c2 14 0 28-4 40M158 202l-2 46M170 202v48M178 206c6 8 6 16 0 20v24M190 208c-4 14-2 28 4 38') +
    plate(300, 178, 38) + E(300, 176, 15, 10) + plate(62, 226, 32) +
    P('M226 158h44l-21 26zM249 184v34M236 220c8-5 18-5 26 0-8 4-18 4-26 0z') + F('M232 165h33l-16 18z') +
    P('M310 98c0 16 8 24 18 24s18-8 18-24zM328 122v24M317 148c7-4 15-4 22 0-7 3-15 3-22 0z') + F('M313 106h30c-2 8-8 14-15 14s-13-6-15-14z') +
    P('M96 178c0 16 6 22 14 22s14-6 14-22zM110 200v22M101 224c6-4 12-4 18 0-6 3-12 3-18 0z') + F('M97 184h26c-1 9-6 14-13 14s-12-5-13-14z') +
    P('M112 214l-8 44M106 214l-4 12M118 216l-4 12M226 232l8 26M238 236l6 22') + F('M262 238c4-5 9-1 8 3s-8 5-8-3z') +
    P('M352 150c14 8 20 20 20 34l-20 6c-4-14-4-28 0-40zM358 162l8 22');
  $$('#table *').forEach((e, i) => { e.setAttribute('pathLength', 1); e.style.setProperty('--i', i % 60); });
}

/* ---------- เปิดซอง ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
function dust() { // ละอองทองลอยขึ้นจากปากซอง
  const [c, w, h] = Art.fit($('.dust')), P = Array.from({ length: 130 }, () => ({ x: w / 2 + (Math.random() - .5) * w * .5, y: h * .46, a: -Math.random() * Math.PI, v: 30 + Math.random() * 230, r: .6 + Math.random() * 2.4, t: Math.random() * 2.2, k: Math.random() * 6 }));
  const t0 = performance.now();
  (function f(n) {
    const t = (n - t0) / 1000; if (t > 5.4 || !env.isConnected) return;
    c.clearRect(0, 0, w, h);
    for (const p of P) { const q = t - p.t; if (q < 0 || q > 3) continue; const e = 1 - Math.exp(-q * 1.3); c.globalAlpha = Math.max(0, (1 - q / 3) * (.55 + .45 * Math.sin(q * 9 + p.k))); c.fillStyle = p.r > 1.9 ? '#fff' : '#fff2a8'; c.beginPath(); c.arc(p.x + Math.cos(p.a) * p.v * e, p.y + Math.sin(p.a) * p.v * e + q * q * 7, p.r, 0, 7); c.fill(); }
    requestAnimationFrame(f);
  })(t0);
}
async function open() {
  if (env.classList.contains('opening')) return;
  env.classList.add('opening'); $('#open').disabled = true; scrollTo(0, 0); Music.start();
  const an = (s, k, duration, delay = 0, easing = 'ease-in-out') => $(s).animate(k, { duration, delay, easing, fill: 'both' });
  const fade = (a, b) => [{ opacity: a }, { opacity: b }];
  if (!calm) {
    dust();
    an('.flap-text', fade(1, 0), 500);
    an('.seal', [{ transform: 'scale(1)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], 420);
    an('.flap', [{ transform: 'rotateX(0)' }, { transform: 'rotateX(24deg)', offset: .3 }, { transform: 'rotateX(108deg)' }], 3000, 300, 'cubic-bezier(.5,.1,.65,.9)');
    an('.flap-shadow', [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scaleY(.6)' }], 1300, 300);
    an('.slit', fade(0, .95), 1800, 400);
    an('.glow', fade(0, 1), 1900, 1700);
    an('.rays', [{ opacity: 0, transform: 'rotate(-10deg) scale(.7)' }, { opacity: 1, offset: .45 }, { opacity: .5, transform: 'rotate(16deg) scale(1.25)' }], 3500, 1500, 'linear');
    an('.shaft', [{ opacity: 0, transform: 'scaleY(.2)' }, { opacity: 1, transform: 'scaleY(1.5)' }], 1300, 2700);
    an('.veil', fade(0, 1), 1000, 3700);
    await wait(4800);
  }
  document.body.classList.remove('locked'); card.inert = false; card.classList.add('go');
  await env.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 300 : 1100, easing: 'ease-in', fill: 'both' }).finished;
  env.remove();
  $('#sound').classList.add('show');
  await wait(calm ? 0 : 3800); ready = true; hint();
}
$('#open').onclick = open;

/* ---------- เลื่อนหน้า ---------- */
let ready = false;
function hint() {
  const end = document.documentElement.scrollHeight - innerHeight - scrollY;
  $('.hint').classList.toggle('show', ready && end > innerHeight * .75);
}
const plan = $('#plan');
addEventListener('scroll', () => {
  hint(); const r = plan.getBoundingClientRect();
  plan.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * .62 - r.top) / r.height)).toFixed(3));
}, { passive: true });
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px', threshold: .1 });
$$('.rv,.table').forEach(e => seen.observe(e));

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
  function set(v) { on = v; $('#sound').setAttribute('aria-pressed', v); $('#sound').setAttribute('aria-label', v ? 'Mute music' : 'Play music'); apply(v); }
  document.addEventListener('visibilitychange', () => apply(on && !document.hidden));
  $('#sound').onclick = () => set(!on);
  return { start };
})();

/* ---------- RSVP: ส่งผ่าน LINE หรือคัดลอก (หน้านี้ไม่มีเซิร์ฟเวอร์เก็บคำตอบ) ---------- */
{
  const dlg = $('#dlg'), form = $('#form'), msg = $('#msg');
  const text = () => ['RSVP: ' + $$('.hero h1 .ln').map(e => e.textContent).join(' '), 'Name: ' + $('#f-name').value.trim(), form.go.value, $('#f-yes').checked && 'Guests: ' + $('#f-n').value, $('#f-note').value.trim() && 'Note: ' + $('#f-note').value.trim()].filter(Boolean).join('\n');
  const sync = () => { $('#line').href = 'https://line.me/R/msg/text/?' + encodeURIComponent(text()); $('#f-n').disabled = $('#f-no').checked; msg.textContent = ''; };
  const ids = ['f-name', 'f-yes', 'f-no', 'f-n', 'f-note'], val = e => e.type === 'radio' ? 'checked' : 'value';
  try { const d = JSON.parse(sessionStorage.rsvp || '{}'); ids.forEach(i => i in d && ($('#' + i)[val($('#' + i))] = d[i])); } catch { }
  form.oninput = () => { sync(); try { sessionStorage.rsvp = JSON.stringify(Object.fromEntries(ids.map(i => [i, $('#' + i)[val($('#' + i))]]))); } catch { } };
  form.onsubmit = e => e.preventDefault(); sync();
  $('#rsvp').onclick = () => { if (CONFIG.rsvpUrl) location.href = CONFIG.rsvpUrl; else dlg.showModal(); };
  $('#close').onclick = () => dlg.close(); dlg.onclick = e => e.target === dlg && dlg.close();
  $('#line').onclick = e => { if (!form.reportValidity()) e.preventDefault(); };
  $('#copy').onclick = async () => { if (!form.reportValidity()) return; try { await navigator.clipboard.writeText(text()); msg.textContent = 'Copied. Paste it in a chat to the couple.'; } catch { msg.textContent = 'Could not copy. Please use LINE instead.'; } };
}
