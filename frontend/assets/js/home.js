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
