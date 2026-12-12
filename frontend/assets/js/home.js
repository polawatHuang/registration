import { get } from './api.js';
import { $ } from './ui.js';
import { initShell } from './shell.js';
import { scheduleLd, scheduleRow } from './schedule.js';

initShell('home');
// ข้อความ "ยังไม่เปิดรับสมัคร" อยู่ใน HTML ตั้งแต่แรก ซ่อนเมื่อมีรุ่นจริง จึงไม่กระพริบและอ่านได้แม้ API ล่ม
// Admin ซ่อนหมวดรุ่นที่เปิดรับได้ ไม่มีกล่องก็ไม่ต้องโหลด
if ($('#openList')) get('/catalog/schedule').then((list) => {
  if (!list.length) return;
  const top = list.slice(0, 12);
  $('#openEmpty').hidden = true;
  $('#openList').replaceChildren(...top.map((x) => scheduleRow(x, { href: '/apply.html' })));
  scheduleLd(top);
}).catch(() => {});

// แบนเนอร์สลับภาพทุก 6 วินาที หยุดเมื่อผู้ใช้ชี้/โฟกัสอยู่ (อ่านทัน) และไม่เลื่อนเองเมื่อตั้งลดการเคลื่อนไหว
const banner = $('.banner');
if (banner && Number(banner.dataset.count) > 1) {
  const slides = [...banner.querySelectorAll('.slide')];
  const dots = [...banner.querySelectorAll('.dot')];
  let at = 0;
  let paused = false;
  const show = (n) => {
    at = (n + slides.length) % slides.length;
    slides.forEach((x, i) => x.classList.toggle('is-on', i === at));
    dots.forEach((x, i) => x.setAttribute('aria-current', String(i === at)));
  };
  dots.forEach((d, i) => d.addEventListener('click', () => show(i)));
  for (const [ev, v] of [['mouseenter', true], ['mouseleave', false], ['focusin', true], ['focusout', false]]) banner.addEventListener(ev, () => { paused = v; });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (!paused && !document.hidden) show(at + 1); }, 6000);
}
