import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Client, startStack } from './helpers.js';

const A = '/api/v1/admin';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const code = (r) => r.body?.meta?.code;
const join = (c, universityId) => c.post('/api/v1/waitlist', { universityId });
/** มหาวิทยาลัยที่มีรุ่นตั้งวันเปิดรับไว้ล่วงหน้า (มี nextOpening) */
async function waitingUniversity({ active = 1, opensInDays = 10 } = {}) {
  const [{ insertId: uni }] = [await s.query('INSERT INTO universities (name, is_active, sort_order) VALUES (?, ?, 99)', [`ม.รอ ${crypto.randomUUID()}`, active])];
  if (opensInDays !== null) {
    await s.query(`INSERT INTO training_sessions (course_id, university_id, session_name, starts_at, ends_at, registration_opens_at, status)
      VALUES (1, ?, 'รุ่นรอเปิด', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 61 DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? DAY), 'open')`, [uni, opensInDays]);
  }
  return uni;
}
const rows = (uni) => s.query('SELECT * FROM registration_waitlist WHERE university_id = ?', [uni]);

describe('ลงชื่อรอแจ้งเตือนเมื่อเปิดรับ', () => {
  test('ต้องเข้าสู่ระบบด้วย LINE ก่อน', async () => {
    const uni = await waitingUniversity();
    const r = await join(new Client(s.base), uni);
    assert.equal(r.status, 401);
    assert.equal((await rows(uni)).length, 0);
  });

  test('ลงชื่อสำเร็จ ลงซ้ำไม่เพิ่มแถว และบอกสถานะเพื่อน LINE OA', async () => {
    const uni = await waitingUniversity();
    const c = new Client(s.base);
    await s.lineLogin(c, `U-wait-${crypto.randomUUID()}`);
    const first = await join(c, uni);
    assert.equal(first.status, 200);
    assert.equal(first.body.data.friend, 'unknown');
    const again = await join(c, uni);
    assert.equal(again.status, 200, 'ลงซ้ำตอบสำเร็จเหมือนเดิม');
    assert.equal((await rows(uni)).length, 1);
    await s.query("UPDATE line_users l JOIN registration_waitlist w ON w.line_user_id = l.id SET l.friend_status = 'friend' WHERE w.university_id = ?", [uni]);
    assert.equal((await join(c, uni)).body.data.friend, 'friend');
  });

  test('มหาวิทยาลัยที่ปิดใช้ ไม่มีรุ่นรอเปิด หรือไม่มีอยู่จริง ลงชื่อไม่ได้', async () => {
    const c = new Client(s.base);
    await s.lineLogin(c, `U-wait-${crypto.randomUUID()}`);
    for (const uni of [await waitingUniversity({ active: 0 }), await waitingUniversity({ opensInDays: null }), 999999]) {
      const r = await join(c, uni);
      assert.equal(r.status, 400, `มหาวิทยาลัย ${uni}`);
      assert.equal(code(r), 'NOT_WAITABLE');
      assert.equal((await rows(uni)).length, 0);
    }
    assert.equal((await join(c, 'abc')).status, 400);
  });

  test('เก็บแค่บัญชี LINE กับมหาวิทยาลัย ไม่มีชื่อ เบอร์ หรืออีเมล', async () => {
    const cols = (await s.query("SELECT COLUMN_NAME c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'registration_waitlist' ORDER BY ORDINAL_POSITION")).map((r) => r.c);
    assert.deepEqual(cols, ['id', 'line_user_id', 'university_id', 'created_at']);
  });

  test('Admin เห็นจำนวนผู้ลงชื่อรอต่อมหาวิทยาลัย แต่ไม่เห็นรายชื่อ', async () => {
    const uni = await waitingUniversity();
    for (let i = 0; i < 2; i++) {
      const c = new Client(s.base);
      await s.lineLogin(c, `U-wait-${crypto.randomUUID()}`);
      await join(c, uni);
    }
    const admin = await s.adminClient('admin');
    const body = (await admin.get(`${A}/catalog`)).body;
    const u = body.data.universities.find((x) => x.id === uni);
    assert.equal(u.waitlist, 2);
    assert.ok(!JSON.stringify(body).includes('U-wait-'), 'ไม่มี LINE ID ในคำตอบ');
  });
});

describe('ส่งแจ้งเตือนเมื่อเปิดรับ ยกเลิก และลบรายการเก่า', () => {
  let admin;
  const N = `${A}/notifications`;
  const uid = () => `U${crypto.randomUUID().replaceAll('-', '')}`;
  const pushed = (u) => s.line.chat.sent.filter((x) => x.kind === 'push' && x.to === u);
  const svc = () => import('../src/services/notificationService.js');
  const alerts = async () => (await import('../src/services/waitlistService.js')).alertJob();
  const send = async () => { const { drain } = await import('../src/utils/background.js'); await drain(5000); await (await svc()).processQueue(); await drain(5000); };
  const toggle = (enabled) => admin.put(`${N}/settings`, { enabled, daysBefore: 3, hoursBefore: 2, evaluationUrl: '' });
  const hook = async (u, text) => {
    const raw = JSON.stringify({ events: [{ type: 'message', mode: 'active', timestamp: Date.now(), webhookEventId: crypto.randomUUID(), source: { type: 'user', userId: u }, replyToken: crypto.randomUUID(), message: { id: String(crypto.randomInt(1e12)), type: 'text', text } }] });
    await fetch(`${s.base}/api/v1/line/webhook`, { method: 'POST', body: raw, headers: { 'x-line-signature': crypto.createHmac('sha256', process.env.LINE_CHANNEL_SECRET).update(raw).digest('base64') } });
    for (let i = 0; i < 100 && (await s.query("SELECT 1 FROM line_webhook_events WHERE status IN ('pending','processing') LIMIT 1")).length; i += 1) await new Promise((r) => setTimeout(r, 30));
  };
  /** ผู้ลงชื่อรอ 1 คนของมหาวิทยาลัยที่ยังไม่เปิดรับ */
  const waiter = async (uni) => { const u = uid(); const c = new Client(s.base); await s.lineLogin(c, u); assert.equal((await join(c, uni)).status, 200); return u; };
  const openNow = (uni, name, closesInDays) => s.query(`INSERT INTO training_sessions (course_id, university_id, session_name, starts_at, ends_at, registration_opens_at, registration_closes_at, status)
    VALUES (1, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 61 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR), ${closesInDays === null ? 'NULL' : `DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${Number(closesInDays)} DAY)`}, 'open')`, [uni, name]);
  before(async () => { admin = await s.adminClient(); await toggle(true); });
  after(() => toggle(false));

  test('รุ่นแรกเปิดรับ: ส่งครั้งเดียวด้วยรุ่นที่ปิดรับเร็วที่สุด แล้วลบรายการ รันซ้ำไม่ส่งซ้ำ', async () => {
    const uni = await waitingUniversity();
    const [a, b] = [await waiter(uni), await waiter(uni)];
    await alerts(); await send();
    assert.equal(pushed(a).length, 0, 'ยังไม่เปิดรับ ไม่ส่ง');
    await openNow(uni, 'รุ่นปิดช้า', 20);
    await openNow(uni, 'รุ่นปิดเร็ว', 5);
    await alerts(); await send();
    for (const u of [a, b]) {
      assert.equal(pushed(u).length, 1);
      const flat = JSON.stringify(pushed(u)[0]);
      assert.ok(flat.includes('รุ่นปิดเร็ว') && !flat.includes('รุ่นปิดช้า'), flat);
      assert.ok(flat.includes('เปิดรับสมัคร'));
    }
    assert.equal((await rows(uni)).length, 0, 'ลบรายการหลังใส่คิว');
    await alerts(); await send();
    assert.equal(pushed(a).length, 1, 'ไม่ส่งซ้ำ');
    const [q] = await s.query("SELECT * FROM notification_queue WHERE notification_type = 'registration_open' AND line_user_id = (SELECT id FROM line_users WHERE line_user_id = ?)", [a]);
    assert.equal(q.status, 'sent');
    assert.equal(q.application_id, null);
    const m = await (await svc()).buildRegistrationOpen(q);
    assert.match(m.message.button.url, new RegExp(`/apply\\.html\\?universityId=${uni}$`));
  });

  test('รุ่นปิดรับก่อนถึงคิวส่ง: ยกเลิก ไม่ส่ง', async () => {
    const uni = await waitingUniversity();
    const u = await waiter(uni);
    const { insertId: sid } = await openNow(uni, 'รุ่นปิดไว', 3);
    await alerts();
    await s.query("UPDATE training_sessions SET status = 'closed' WHERE id = ?", [sid]);
    await send();
    assert.equal(pushed(u).length, 0);
    const [q] = await s.query("SELECT status FROM notification_queue WHERE notification_type = 'registration_open' AND line_user_id = (SELECT id FROM line_users WHERE line_user_id = ?)", [u]);
    assert.equal(q.status, 'cancelled');
  });

  test('ปิดระบบแจ้งเตือนอยู่: ไม่ใส่คิวและเก็บรายการไว้ส่งเมื่อเปิด', async () => {
    const uni = await waitingUniversity();
    const u = await waiter(uni);
    await openNow(uni, 'รุ่นเปิด', null);
    await toggle(false);
    await alerts();
    assert.equal((await rows(uni)).length, 1);
    await toggle(true);
    await alerts(); await send();
    assert.equal(pushed(u).length, 1);
  });

  test('พิมพ์ "ยกเลิกแจ้งเตือน" ลบทุกรายการของบัญชีนั้น ตอบยืนยัน และไม่เก็บเป็นแชต', async () => {
    const [u1, u2] = [await waitingUniversity(), await waitingUniversity()];
    const u = uid(); const c = new Client(s.base); await s.lineLogin(c, u);
    await join(c, u1); await join(c, u2);
    const other = await waiter(u1);
    await hook(u, ' ยกเลิกแจ้งเตือน ');
    assert.equal((await s.query('SELECT COUNT(*) n FROM registration_waitlist w JOIN line_users l ON l.id = w.line_user_id WHERE l.line_user_id = ?', [u]))[0].n, 0);
    assert.equal((await rows(u1)).length, 1, 'ของคนอื่นไม่หาย');
    assert.ok(s.line.chat.sent.some((x) => x.kind === 'reply' && JSON.stringify(x).includes('ยกเลิกการแจ้งเตือนเปิดรับสมัครแล้ว')));
    assert.equal((await s.query('SELECT COUNT(*) n FROM chat_messages m JOIN chat_conversations v ON v.id = m.conversation_id JOIN line_users l ON l.id = v.line_user_id WHERE l.line_user_id = ?', [u]))[0].n, 0);
    assert.ok(other);
  });

  test('รายการที่ลงชื่อเกิน 365 วันถูกลบ', async () => {
    const uni = await waitingUniversity();
    await waiter(uni); await waiter(uni);
    const [old] = await rows(uni);
    await s.query('UPDATE registration_waitlist SET created_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 366 DAY) WHERE id = ?', [old.id]);
    await alerts();
    assert.deepEqual((await rows(uni)).map((r) => r.id).includes(old.id), false);
    assert.equal((await rows(uni)).length, 1);
  });

  test('ข้อความ "เปิดรับสมัครแล้ว" อยู่ในหน้าแจ้งเตือนและแก้ได้', async () => {
    const t = (await admin.get(`${N}/templates`)).body.data;
    const item = t.items.find((x) => x.key === 'registration_open');
    assert.ok(item);
    assert.match(item.body, /\{\{close_date\}\}/);
    assert.ok('close_date' in t.variables);
  });
});
