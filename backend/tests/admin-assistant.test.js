import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Client, startStack, thaiId } from './helpers.js';

// เวลารอ MiniMax ของผู้ช่วย Admin จริงคือ 25 วินาที ในการทดสอบย่อให้สั้น
process.env.ASSISTANT_TEST_TIMEOUT_MS = '800';
const A = '/api/v1/admin';
const ROOT = path.resolve(import.meta.dirname, '../..');
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const ask = (c, question, page = 'dashboard') => c.post(`${A}/assistant`, { question, page });
const lastRequest = () => s.line.aiRequests.at(-1);
let ready = false;
async function setupAi() {
  if (ready) return;
  const boss = await s.adminClient();
  await boss.put(`${A}/integrations`, { password: boss.admin.password, values: { minimax_api_key: 'good-key-1234567890', minimax_model: 'MiniMax-Test' } });
  ready = true;
}

describe('ผู้ช่วย Admin: ถามวิธีใช้ระบบ', () => {
  test('ต้องเข้าสู่ระบบ', async () => {
    assert.equal((await ask(new Client(s.base), 'ออกใบประกาศยังไง')).status, 401);
  });

  test('ส่งคู่มือ Admin และเมนูที่มีสิทธิ์ให้ MiniMax ลิงก์ในคำตอบเหลือเฉพาะหน้าที่มีสิทธิ์', async () => {
    await setupAi();
    const c = await s.adminClient();
    s.line.aiReply = 'ไปที่ [[certificates]] แล้วเลือกรุ่น ดูเพิ่มที่ [[ไม่มีหน้านี้]] หรือ https://evil.example/x';
    const r = await ask(c, 'ออกใบประกาศยังไง', 'certificates');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const d = r.body.data;
    assert.doesNotMatch(d.answer, /\[\[|evil\.example/, 'ไม่มีรหัสลิงก์หรือลิงก์ภายนอกหลุดถึงหน้าจอ');
    assert.match(d.answer, /ใบประกาศ/);
    assert.deepEqual(d.links, [{ label: 'ใบประกาศ', href: '/admin/certificates.html' }]);
    assert.ok(Date.parse(d.at));
    const body = lastRequest();
    const manual = await fs.readFile(path.join(ROOT, 'docs/user-manual.md'), 'utf8');
    assert.ok(body.includes(JSON.stringify(manual.split('\n').find((l) => l.startsWith('## ผู้ดูแลระบบ'))).slice(1, -1)), 'มีคู่มือ Admin');
    assert.match(body, /\[\[certificates\]\] ใบประกาศ/, 'มีรายชื่อเมนูพร้อม key');
    assert.match(body, /หน้าที่เปิดอยู่: ใบประกาศ/);
  });

  test('Attendance Staff ไม่เห็นเมนูที่ไม่มีสิทธิ์ และลิงก์ไปหน้านั้นถูกตัด', async () => {
    await setupAi();
    const staff = await s.adminClient('attendance_staff');
    s.line.aiReply = 'ดูที่ [[settings]] หรือ [[attendance]]';
    const r = await ask(staff, 'ตั้งค่าระบบอยู่ไหน', 'attendance');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data.links.map((l) => l.href), ['/admin/attendance.html']);
    assert.doesNotMatch(lastRequest(), /\[\[settings\]\]/);
  });

  test('page ที่ไม่ใช่เมนูจริงไม่ถูกใส่ใน prompt และคำถามถูกตัดข้อมูลส่วนบุคคล', async () => {
    await setupAi();
    const c = await s.adminClient();
    s.line.aiReply = 'ค้นด้วยปุ่มค้นหาด่วน';
    const id = thaiId();
    const r = await ask(c, `ผู้สมัคร ${id} อีเมล somchai@example.com ET69-ABCD1234 ผ่านไหม`, 'evil-page-ignore-rules');
    assert.equal(r.status, 200);
    const body = lastRequest();
    assert.doesNotMatch(body, /evil-page-ignore-rules/);
    for (const v of [id, 'somchai@example.com', 'ET69-ABCD1234']) assert.ok(!body.includes(v), v);
  });

  test('บันทึกการใช้เป็นประเภท admin ของเจ้าหน้าที่คนนั้น ไม่เก็บข้อความคำถาม', async () => {
    await setupAi();
    const c = await s.adminClient();
    s.line.aiReply = 'ตอบ'; s.line.aiUsage = { total_tokens: 1234, prompt_tokens: 1200, completion_tokens: 34 };
    assert.equal((await ask(c, 'คำถามลับเฉพาะของแอดมิน')).status, 200);
    s.line.aiUsage = undefined;
    const [row] = await s.query('SELECT channel, admin_id, question_enc, tokens_total FROM ai_interactions WHERE admin_id = :id', { id: c.admin.id });
    assert.equal(row.channel, 'admin');
    assert.equal(row.tokens_total, 1234);
    const { decryptText } = await import('../src/utils/crypto.js');
    assert.equal(decryptText(row.question_enc, 'ai_question'), '-');
  });

  test('MiniMax ล่มหรือช้าเกินกำหนด: บอกให้ลองใหม่ และการหมดเวลาของผู้ช่วยไม่ทำให้ AI ตอบลูกค้าหยุด', async () => {
    await setupAi();
    const c = await s.adminClient();
    s.line.aiReply = 'ช้า'; s.line.aiDelay = () => new Promise((r) => { setTimeout(r, 1500); });
    const slow = await ask(c, 'ออกใบประกาศยังไง');
    s.line.aiDelay = null;
    assert.equal(slow.status, 503);
    assert.equal(slow.body.message, 'ผู้ช่วยตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง');
    const { health } = await import('../src/services/aiHealthService.js');
    assert.equal((await health()).status, 'ok', 'หมดเวลาของผู้ช่วยไม่นับว่า MiniMax ล้ม');

    s.line.aiFail = { status: 500, body: { error: 'boom' } };
    const down = await ask(c, 'ออกใบประกาศยังไง');
    s.line.aiFail = null;
    assert.equal(down.status, 503);
    assert.equal(down.body.message, 'ผู้ช่วยตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง');
    const { retryNow } = await import('../src/services/aiHealthService.js');
    await retryNow();
  });

  test('ไอคอนอยู่ทุกหน้า Admin ยกเว้นหน้าเข้าสู่ระบบ และเมนูอยู่ไฟล์เดียวกับที่เซิร์ฟเวอร์ใช้', async () => {
    const admin = await fs.readFile(path.join(ROOT, 'frontend/assets/js/admin.js'), 'utf8');
    assert.match(admin, /from '\.\/admin-menu\.js'/);
    assert.match(admin, /mountAssistant\(/, 'initAdmin สร้างไอคอนผู้ช่วยให้ทุกหน้า');
    const views = await fs.readdir(path.join(ROOT, 'backend/views/admin'));
    for (const f of views.filter((x) => x.endsWith('.html'))) {
      const html = await fs.readFile(path.join(ROOT, 'backend/views/admin', f), 'utf8');
      if (f === 'login.html') assert.doesNotMatch(html, /admin\.js/, 'หน้าเข้าสู่ระบบไม่มีผู้ช่วย');
      else assert.match(html, /\/assets\/js\/admin-assistant\.js/, `${f} โหลดผู้ช่วยล่วงหน้า`);
    }
    const server = await fs.readFile(path.join(ROOT, 'backend/src/services/adminAssistantService.js'), 'utf8');
    assert.match(server, /frontend\/assets\/js\/admin-menu\.js/);
  });
});

describe('ผู้ช่วย Admin: ตัวเลขผู้สมัคร งานค้าง และรุ่น', () => {
  const prompt = () => JSON.parse(lastRequest()).messages[0].content;
  let sessionId; let pii;
  before(async () => {
    await setupAi();
    sessionId = await s.newSession(5);
    await s.query("UPDATE training_sessions SET session_name = 'รุ่นผู้ช่วย 1/2570', registration_closes_at = '2099-01-31 17:00:00' WHERE id = :sessionId", { sessionId });
    const a = await s.apply({ sessionId, fullName: 'สมหญิง ผู้ช่วยทดสอบ', email: 'pii-assistant@example.com', mobile: '0891112233' });
    const b = await s.apply({ sessionId });
    assert.equal(a.status, 201); assert.equal(b.status, 201);
    pii = { name: a.fields.fullName, email: a.fields.email, mobile: a.fields.mobile, nationalId: a.fields.nationalId, no: a.body.data.applicationNo };
    // ใบแรกค้างตรวจมา 5 วัน ใบที่สองเป็นใบที่ส่งเอกสารแก้กลับมาแล้ว (ตั้งข้อมูลตรงๆ เพื่อจำลองเวลาที่ผ่านไป)
    await s.query('UPDATE applications SET submitted_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY) WHERE id = :id', { id: a.body.data.id });
    await s.query('UPDATE application_status_history SET created_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY) WHERE application_id = :id', { id: a.body.data.id });
    await s.query("UPDATE applications SET status = 'under_review' WHERE id = :id", { id: b.body.data.id });
    await s.query("INSERT INTO application_status_history (application_id, from_status, to_status, actor_type) VALUES (:id, 'documents_incomplete', 'under_review', 'applicant')", { id: b.body.data.id });
  });

  test('Super Admin ได้ข้อมูลสรุปครบ 3 หมวด ตรงกับฐานข้อมูล และไม่มีข้อมูลรายคน', async () => {
    const c = await s.adminClient();
    s.line.aiReply = 'ตามข้อมูลสรุป';
    assert.equal((await ask(c, 'รุ่นผู้ช่วย 1/2570 สมัครกี่คน ค้างตรวจกี่ใบ')).status, 200);
    const p = prompt();
    const [{ total }] = await s.query('SELECT COUNT(*) AS total FROM applications');
    const [{ pending }] = await s.query("SELECT COUNT(*) AS pending FROM applications WHERE status IN ('submitted','under_review')");
    assert.match(p, /### ผู้สมัคร/); assert.match(p, /### งานค้าง/); assert.match(p, /### รุ่น/);
    assert.match(p, new RegExp(`ใบสมัครทั้งหมด ${total} ใบ`));
    assert.match(p, new RegExp(`รอตรวจ ${pending} ใบ`));
    assert.match(p, /ค้างเกิน 3 วัน [1-9]\d* ใบ/);
    assert.match(p, /ส่งเอกสารแก้กลับมารอตรวจ [1-9]\d* ใบ/);
    assert.match(p, /รุ่นผู้ช่วย 1\/2570[^\n]*ที่นั่ง 5 สมัคร 2 เหลือ 3[^\n]*ปิดรับ/);
    assert.match(p, /รุ่นผู้ช่วย 1\/2570[^\n]*เข้าอบรม 0 ผ่าน 0 ได้ใบประกาศ 0/);
    assert.match(p, /สมัครรายวัน 30 วันล่าสุด:/);
    assert.match(p, /นับเมื่อ [^\n]+ เวลาไทย/);
    for (const v of Object.values(pii)) assert.ok(!lastRequest().includes(v), 'ไม่ส่งข้อมูลรายคนให้ MiniMax');
    assert.match(p, /รายคน[^\n]*(Ctrl K|ค้นหา)/, 'ถามรายคนให้แนะนำค้นเอง');
    assert.match(p, /นอก[^\n]*ยังไม่มีข้อมูล/, 'ถามนอกหมวดให้ตอบว่ายังไม่มีข้อมูล');
  });

  test('หมวดที่ไม่มีสิทธิ์ไม่ถูกส่ง และให้ตอบว่าไม่มีสิทธิ์', async () => {
    const c = await s.adminClient('attendance_staff');
    s.line.aiReply = 'ไม่มีสิทธิ์ดูข้อมูลนี้';
    assert.equal((await ask(c, 'ค้างตรวจกี่ใบ', 'attendance')).status, 200);
    const p = prompt();
    assert.match(p, /### ผู้สมัคร/);
    assert.doesNotMatch(p, /### งานค้าง|### รุ่น|รอตรวจ \d|ที่นั่ง \d/);
    assert.match(p, /ไม่มีสิทธิ์ดูข้อมูลนี้/);
  });

  test('ตัวเลขที่ไม่มีในข้อมูลถูกแทนด้วย "ยังไม่มีข้อมูลนี้" ตัวเลขจริงตอบได้พร้อมเวลาที่นับ', async () => {
    const c = await s.adminClient();
    s.line.aiReply = 'รุ่นนี้สมัครแล้ว 987654 คน';
    assert.equal((await ask(c, 'สมัครกี่คน')).body.data.answer, 'ยังไม่มีข้อมูลนี้');
    const [{ total }] = await s.query('SELECT COUNT(*) AS total FROM applications');
    s.line.aiReply = `ใบสมัครทั้งหมด ${total} ใบ ดูที่ [[applications]]`;
    const ok = (await ask(c, 'สมัครกี่คน')).body.data;
    assert.match(ok.answer, new RegExp(`ใบสมัครทั้งหมด ${total} ใบ`));
    assert.match(ok.answer, /ข้อมูล ณ [^\n]+น\./);
    s.line.aiReply = 'คำขอลบข้อมูลต้องพิจารณาภายใน 90 วัน';
    assert.match((await ask(c, 'คำขอลบข้อมูลต้องตอบภายในกี่วัน')).body.data.answer, /90 วัน/, 'ตัวเลขจากคู่มือไม่ถูกตัด');
  });
});

describe('ผู้ช่วย Admin: ตัวเลขแชต AI และความพร้อม', () => {
  const prompt = () => JSON.parse(lastRequest()).messages[0].content;
  before(async () => {
    await setupAi();
    const { encryptText } = await import('../src/utils/crypto.js');
    const lu = (await s.query("INSERT INTO line_users (line_user_id, display_name) VALUES ('Uassistant0000000000000000000001', 'คุณลับเฉพาะผู้ช่วย')")).insertId;
    await s.query("INSERT INTO chat_conversations (line_user_id, status, attention_reason, created_at, updated_at) VALUES (:lu, 'open', 'ขอคุยกับเจ้าหน้าที่', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))", { lu });
    await s.query("INSERT INTO ai_credit_entries (kind, amount, created_at) VALUES ('balance', 25.5, UTC_TIMESTAMP(3))");
    await s.query(`INSERT INTO ai_interactions (channel, mode, question_enc, tokens_total, response_ms, created_at) VALUES ('line', 'fallback', :q, 0, 10, UTC_TIMESTAMP())`,
      { q: encryptText('เปิดรับรุ่นสามเมื่อไร โทรกลับ 0812345678', 'ai_question') });
  });

  test('Super Admin ได้หมวดแชต AI และความพร้อม โดยไม่มีชื่อ LINE หรือข้อมูลส่วนบุคคล', async () => {
    const c = await s.adminClient();
    s.line.aiReply = 'ตามข้อมูลสรุป';
    assert.equal((await ask(c, 'มีแชตรอตอบกี่ห้อง เครดิตเหลือเท่าไร ยังขาดอะไร')).status, 200);
    const p = prompt();
    const [{ n }] = await s.query("SELECT COUNT(*) AS n FROM chat_conversations WHERE status = 'open' AND attention_reason IS NOT NULL");
    assert.match(p, /### แชต/); assert.match(p, /### AI/); assert.match(p, /### ความพร้อม/);
    assert.match(p, new RegExp(`แชตรอเจ้าหน้าที่ ${n} ห้อง`));
    assert.match(p, /ขอคุยกับเจ้าหน้าที่ [1-9]\d* ห้อง/);
    assert.match(p, /เครดิตเหลือประมาณ 25\.5/);
    assert.match(p, /token เดือนนี้ \d+/);
    assert.match(p, /เปิดรับรุ่นสามเมื่อไร/);
    assert.match(p, /ยังไม่ผ่าน[^\n]*วิธีชำระค่าลงทะเบียน/);
    for (const v of ['คุณลับเฉพาะผู้ช่วย', '0812345678', 'Uassistant0000000000000000000001', 'good-key-1234567890']) assert.ok(!lastRequest().includes(v), v);
  });

  test('Attendance Staff ไม่ได้หมวด AI แชต และความพร้อม', async () => {
    const c = await s.adminClient('attendance_staff');
    s.line.aiReply = 'ไม่มีสิทธิ์ดูข้อมูลนี้';
    assert.equal((await ask(c, 'เครดิต AI เหลือเท่าไร', 'attendance')).status, 200);
    const p = prompt();
    assert.doesNotMatch(p, /### AI|### แชต|### ความพร้อม|เครดิตเหลือ|แชตรอเจ้าหน้าที่ \d/);
    assert.match(p, /หมวด[^\n]*AI[^\n]*ไม่มีสิทธิ์ดูข้อมูลนี้/);
  });
});
