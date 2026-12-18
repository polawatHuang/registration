import { env } from '../config/env.js';
import * as stats from '../repositories/assistantStatsRepository.js';
import { credit } from './aiCreditService.js';

const D = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });

/** บรรทัดตามสิทธิ์ ใช้ตัวนับชุดเดียวกับผู้ช่วย Admin เพื่อให้ตัวเลขใน LINE ตรงกับที่ถามผู้ช่วย
 * นับเป็น "มีเรื่อง" เมื่อมีตัวเลขไม่ใช่ศูนย์ (ยอดเครดิตที่ยังไม่บันทึกไม่นับ) */
const LINES = [
  ['applicants.view', async () => { const n = await stats.newYesterday(); return [`สมัครใหม่เมื่อวาน ${n} คน`, n > 0]; }],
  ['applicants.review', async () => { const b = await stats.backlog(); return [`รอตรวจ ${b.pending} ใบ · ค้างเกิน 3 วัน ${b.stale} ใบ`, Number(b.pending) > 0]; }],
  ['chat.reply', async () => { const n = (await stats.chatWaiting()).reduce((t, r) => t + Number(r.n), 0); return [`แชตรอเจ้าหน้าที่ ${n} ห้อง`, n > 0]; }],
  ['ai.manage', async () => {
    const c = await credit({ withSpending: false, waitFx: false });
    if (c.remaining === null) return null;
    return [`เครดิต AI เหลือประมาณ ${Number(c.remaining.toFixed(2))} ${c.currency}${c.daysLeft === null ? '' : ` (ใช้ได้อีกราว ${Math.floor(c.daysLeft)} วัน)`}`, true];
  }],
  ['catalog.manage', async () => {
    const rows = await stats.opensSoon();
    return [`รุ่นที่จะเปิดรับใน 7 วัน: ${rows.length ? rows.map((r) => `${r.university} ${r.session_name} (${D.format(r.registration_opens_at)}) รอแจ้งเตือน ${r.waiting} คน`).join(' · ') : 'ไม่มี'}`, rows.length > 0];
  }],
];

/** ข้อความสรุปของผู้มีสิทธิ์ชุดนี้ หรือ null เมื่อไม่มีอะไรต้องแจ้ง (ไม่ส่งเพื่อประหยัดโควตา LINE) */
export async function digestMessage(permissions, now = new Date()) {
  const got = (await Promise.all(LINES.filter(([perm]) => permissions.includes(perm)).map(([, load]) => load()))).filter(Boolean);
  if (!got.some(([, news]) => news)) return null;
  return { tone: 'purple', heading: `สรุปประจำวัน ${D.format(now)}`, body: got.map(([text]) => `• ${text}`).join('\n'), rows: [], step: null,
    button: { label: 'เปิดภาพรวม', url: `${env.APP_URL}/admin/dashboard.html` }, footer: 'ข้อความถึงเจ้าหน้าที่ ส่งทุกวัน 08:00 น.' };
}
