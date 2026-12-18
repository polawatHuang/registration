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
