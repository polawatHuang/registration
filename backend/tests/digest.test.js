import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { startStack } from './helpers.js';

const A = '/api/v1/admin';
const N = `${A}/notifications`;
let s;
let boss;
before(async () => { s = await startStack(); boss = await s.adminClient(); await boss.put(`${N}/settings`, { enabled: true, daysBefore: 3, hoursBefore: 2, evaluationUrl: '' }); });
after(() => s?.stop());

const svc = () => import('../src/services/notificationService.js');
const uid = () => `U${crypto.randomUUID().replaceAll('-', '')}`;
const pushed = (u) => s.line.chat.sent.filter((x) => x.kind === 'push' && x.to === u);
const thaiDay = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
/** เวลา hh:mm ของวันนี้ตามเวลาไทย */
const at = (hhmm) => new Date(`${thaiDay()}T${hhmm}:00+07:00`);
const schedule = async (now) => (await svc()).scheduleDigest(now);
const send = async () => { const { drain } = await import('../src/utils/background.js'); await drain(5000); await (await svc()).processQueue(); await drain(5000); };
const digests = (adminId) => s.query("SELECT * FROM notification_queue WHERE notification_type = 'admin_daily_digest' AND admin_id = ? ORDER BY id", [adminId]);
async function hook(u, text) {
  const raw = JSON.stringify({ events: [{ type: 'message', mode: 'active', timestamp: Date.now(), webhookEventId: crypto.randomUUID(), source: { type: 'user', userId: u }, replyToken: crypto.randomUUID(), message: { id: String(crypto.randomInt(1e12)), type: 'text', text } }] });
  await fetch(`${s.base}/api/v1/line/webhook`, { method: 'POST', body: raw, headers: { 'x-line-signature': crypto.createHmac('sha256', process.env.LINE_CHANNEL_SECRET).update(raw).digest('base64') } });
  for (let i = 0; i < 100 && (await s.query("SELECT 1 FROM line_webhook_events WHERE status IN ('pending','processing') LIMIT 1")).length; i += 1) await new Promise((r) => setTimeout(r, 30));
}
/** เจ้าหน้าที่ที่เชื่อม LINE แล้ว */
async function linked(role = 'super_admin') {
  const c = await s.adminClient(role);
  const u = uid();
  const { code } = (await c.post(`${N}/link-code`)).body.data;
  await hook(u, code);
  return { c, u, id: c.admin.id };
}
const clearQueue = () => s.query("DELETE FROM notification_queue WHERE notification_type = 'admin_daily_digest'");

describe('สรุปรายวันของ Admin', () => {
  test('ผู้ใช้ใหม่เปิดรับสรุปรายวันเป็นค่าตั้งต้น และปิดได้ในรายการผู้รับ', async () => {
    const staff = await s.adminClient('attendance_staff');
    const r = (await boss.get(`${N}/recipients`)).body.data;
    assert.ok(r.events.some((e) => e.key === 'daily_digest' && e.title === 'สรุปรายวัน 08:00 น.'));
    const me = r.admins.find((a) => a.id === staff.admin.id);
    assert.ok(me.events.includes('daily_digest'), 'ค่าตั้งต้นเปิด');
    assert.ok(me.allowed.includes('daily_digest'), 'ทุกบทบาทเลือกได้');
    assert.equal((await boss.put(`${N}/recipients/${staff.admin.id}`, { events: [] })).status, 200);
    assert.ok(!(await boss.get(`${N}/recipients`)).body.data.admins.find((a) => a.id === staff.admin.id).events.includes('daily_digest'));
  });

  test('ใส่คิวตั้งแต่ 08:00 น. วันละครั้งต่อคน เฉพาะคนที่เชื่อม LINE และเปิดรับ', async () => {
    await clearQueue();
    const a = await linked();
    const off = await linked();
    await boss.put(`${N}/recipients/${off.id}`, { events: [] });
    const notLinked = await s.adminClient();
    await schedule(at('07:59'));
    assert.equal((await digests(a.id)).length, 0, 'ก่อน 08:00 ไม่ส่ง');
    await schedule(at('08:00'));
    await schedule(at('13:00'));
    const rows = await digests(a.id);
    assert.equal(rows.length, 1, 'วันละครั้ง');
    assert.deepEqual(JSON.parse(rows[0].payload_json), { day: thaiDay() });
    assert.equal((await digests(off.id)).length, 0);
    assert.equal((await digests(notLinked.admin.id)).length, 0);
  });

  test('ตัวเลขตามสิทธิ์ ปุ่มเปิดภาพรวม และไม่ส่งเมื่อทุกตัวเป็นศูนย์', async () => {
    await clearQueue();
    const boss2 = await linked();
    const staff = await linked('attendance_staff');
    await schedule(at('08:10')); await send();
    assert.equal(pushed(staff.u).length, 0, 'ไม่มีอะไรต้องทำ ไม่ส่ง');
    const [row] = await digests(staff.id);
    assert.equal(row.status, 'cancelled');

    await clearQueue();
    const sid = await s.newSession();
    const r = await s.apply({ sessionId: sid });
    assert.equal(r.status, 201);
    await s.query('UPDATE applications SET submitted_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) WHERE id = ?', [r.body.data.id]);
    await s.query(`INSERT INTO training_sessions (course_id, university_id, session_name, starts_at, ends_at, registration_opens_at, status)
      VALUES (1, ?, 'รุ่นใกล้เปิด', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 31 DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 DAY), 'open')`, [s.uni]);
    await schedule(at('08:20')); await send();
    const flat = (u) => JSON.stringify(pushed(u).at(-1) ?? {});
    assert.equal(pushed(staff.u).length, 1);
    assert.ok(flat(staff.u).includes('สมัครใหม่เมื่อวาน 1 คน'), flat(staff.u));
    assert.ok(!flat(staff.u).includes('รอตรวจ') && !flat(staff.u).includes('แชตรอ') && !flat(staff.u).includes('รุ่นที่จะเปิดรับ'), 'ไม่มีสิทธิ์ ไม่เห็นบรรทัดนั้น');
    const m = await (await import('../src/services/dailyDigestService.js')).digestMessage(['applicants.view']);
    assert.equal(m.button.label, 'เปิดภาพรวม');
    assert.match(m.button.url, /\/admin\/dashboard\.html$/);
    for (const need of ['สมัครใหม่เมื่อวาน 1 คน', 'รอตรวจ 1 ใบ', 'แชตรอเจ้าหน้าที่ 0 ห้อง', 'รุ่นใกล้เปิด']) assert.ok(flat(boss2.u).includes(need), need);
  });
});
