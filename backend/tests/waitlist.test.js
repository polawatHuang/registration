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
