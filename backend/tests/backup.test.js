import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startStack } from './helpers.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());
const run = (script, args = [], env = {}) => new Promise((resolve) => {
  const c = spawn(process.execPath, [`backend/scripts/${script}`, ...args], { cwd: ROOT, env: { ...process.env, ...env } });
  let out = ''; for (const x of [c.stdout, c.stderr]) x.on('data', (d) => { out += d; });
  c.on('close', (code) => resolve({ code, out }));
});
const dir = () => path.join(s.storage, 'backups');

describe('ตัวปลุก', () => {
  test('/health รันงานเมื่อถึงรอบเท่านั้น ทำจบก่อนตอบ และยังตอบปกติเมื่องานล้ม', async () => {
    const { runDue } = await import('../src/jobs/scheduler.js');
    await s.query("UPDATE job_locks SET last_finished_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR), locked_until = UTC_TIMESTAMP()");
    await runDue({ throttleMs: 0 });
    const [{ n }] = await s.query('SELECT COUNT(*) n FROM job_locks WHERE last_finished_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE)');
    assert.equal(n, 8);
    assert.equal(await runDue({ throttleMs: 0 }), null, 'เพิ่งรันไป ไม่รันซ้ำ');
    await s.query("UPDATE job_locks SET last_finished_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)");
    await s.query('RENAME TABLE email_queue TO email_queue_x');
    try {
      const [a, b] = await Promise.all([runDue({ throttleMs: 0 }), runDue({ throttleMs: 0 })]);
      assert.ok(a.some((x) => x.startsWith('emails')) && a === b, 'เรียกพร้อมกันใช้รอบเดียว');
      assert.equal((await fetch(`${s.base}/api/v1/health`)).status, 200);
    } finally { await s.query('RENAME TABLE email_queue_x TO email_queue'); }
  });
  test('โควตา LINE บนหน้าเว็บไม่รอ LINE: LINE ค้างก็ตอบทันทีด้วยค่าล่าสุด', async () => {
    const line = await import('../src/integrations/lineMessagingClient.js');
    const first = await line.quota({ fresh: true });
    assert.equal(first.limit, 1000);
    line.forgetQuota();
    s.line.hangQuota = true;
    await s.query("UPDATE system_settings SET setting_value = JSON_SET(setting_value, '$.at', 1) WHERE setting_key = 'line_quota_json'").catch(() => {});
    let t = Date.now();
    assert.equal(await line.quotaForView(), null, 'ไม่มีค่าที่ใช้ได้');
    assert.ok(Date.now() - t < 2200, `${Date.now() - t}`);
    line.forgetQuota();
    await s.query('UPDATE system_settings SET setting_value = :v WHERE setting_key = :k', { k: 'line_quota_json', v: JSON.stringify({ at: Date.now() - 3_600_000, value: first }) });
    t = Date.now();
    assert.equal((await line.quotaForView()).limit, 1000);
    assert.ok(Date.now() - t < 500, 'ใช้ค่าล่าสุดทันที');
    s.line.hangQuota = false;
    // ยอดเก่าในฐานข้อมูลใช้แสดงผลเท่านั้น ห้ามย้อนมาหยุดการส่งหลังเติมโควตาแล้ว
    line.forgetQuota();
    await s.query('UPDATE system_settings SET setting_value = :v WHERE setting_key = :k', { k: 'line_quota_json', v: JSON.stringify({ at: Date.now(), value: { limited: true, limit: 1000, used: 1000, remaining: 0 } }) });
    assert.equal((await line.quotaForView()).remaining, 0);
    assert.ok((await line.quota()).remaining > 0, 'การส่งถามยอดจริงจาก LINE');
    // คำถามที่ค้างก่อนสั่งลืมค่า ต้องไม่เอายอดเก่ากลับมาใส่
    line.forgetQuota();
    const stale = line.quota(); line.forgetQuota(); s.line.chat.used = 7; await stale;
    assert.equal((await line.quota()).used, 7);
    s.line.chat.used = 0; line.forgetQuota();
  });
});
describe('สำรองและกู้คืน', () => {
  test('สำรอง → กู้ลงฐานข้อมูลว่าง ได้ข้อมูลและโครงสร้างเท่าเดิม ถอดรหัสเลขบัตรได้ และไม่มี session', async () => {
    const r = await s.apply({ sessionId: await s.newSession(), fullName: "ต้น 'ข้าว' \\ ใจดี" });
    const admin = await s.adminClient();
    await s.query("UPDATE applications SET created_at = '2020-01-02 03:04:05'");
    await s.query("UPDATE application_documents SET created_at = '2020-01-02 03:04:05.678'");
    // ภาพแบรนด์เก็บเป็น BLOB ต้องกู้กลับมาครบทุกไบต์ (มีทุกค่า 0–255 และขนาดเกิน 1 MB)
    const logo = Buffer.concat([Buffer.from(Array.from({ length: 256 }, (_, i) => i)), crypto.randomBytes(1_100_000)]);
    await s.query("INSERT INTO brand_assets (kind, mime, bytes, sha256, data) VALUES ('logo', 'image/png', :n, :h, :d)", { n: logo.length, h: crypto.createHash('sha256').update(logo).digest('hex'), d: logo });
    const b = await run('backup.js', [], { BACKUP_KEEP: '2' });
    assert.equal(b.code, 0, b.out);
    const [name] = (await fs.readdir(dir())).filter((n) => n.endsWith('.lstb'));
    const raw = await fs.readFile(path.join(dir(), name));
    for (const bad of [r.fields.email, r.fields.mobile, 'CREATE TABLE']) assert.ok(!raw.includes(bad), bad);
    // Windows ไม่สะท้อน permission แบบ POSIX ผ่าน fs.stat
    if (process.platform !== 'win32') assert.equal((await fs.stat(path.join(dir(), name))).mode & 0o777, 0o600);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'backup_last_json'"); // ผลสำรองบันทึกหลัง snapshot จึงไม่อยู่ในไฟล์
    await s.query('CREATE DATABASE lst_restore');
    const target = { DB_NAME: 'lst_restore' };
    const done = await run('restore.js', [name], target);
    assert.equal(done.code, 0, done.out);
    const tables = (await s.query("SELECT TABLE_NAME n FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'lst_test'")).map((t) => t.n);
    for (const t of tables) {
      const [a] = await s.query(`SELECT COUNT(*) n FROM lst_test.${t}`); const [c] = await s.query(`SELECT COUNT(*) n FROM lst_restore.${t}`);
      if (['admin_sessions', 'applicant_sessions', 'line_login_states', 'auth_attempts', 'job_locks', 'admin_line_codes'].includes(t)) assert.equal(c.n, 0, t); else assert.equal(c.n, a.n, t);
    }
    for (const t of tables.filter((x) => !['admin_sessions', 'applicant_sessions', 'line_login_states', 'auth_attempts', 'job_locks', 'admin_line_codes'].includes(x))) assert.deepEqual(await s.query(`SELECT * FROM lst_restore.${t} ORDER BY 1`), await s.query(`SELECT * FROM lst_test.${t} ORDER BY 1`), t);
    const { decryptText } = await import('../src/utils/crypto.js');
    const [p] = await s.query('SELECT national_id_enc FROM lst_restore.applicants LIMIT 1');
    assert.equal(decryptText(p.national_id_enc, 'national_id'), r.fields.nationalId);
    const [img] = await s.query("SELECT data FROM lst_restore.brand_assets WHERE kind = 'logo'");
    assert.ok(Buffer.from(img.data).equals(logo), 'ภาพแบรนด์กลับมาครบ');
    assert.equal((await run('migrate.js', [], target)).code, 0, 'migrate ต่อได้');
    assert.match((await run('restore.js', [name], target)).out, /ปลายทางไม่ว่าง/);
    assert.ok(admin);
  });
  test('ไฟล์ถูกแก้ ขาด หรือคนละกุญแจ ถูกปฏิเสธก่อนแตะฐานข้อมูล; เก็บเฉพาะไฟล์ล่าสุดตามกำหนด', async () => {
    const [name] = (await fs.readdir(dir())).filter((n) => n.endsWith('.lstb'));
    const good = await fs.readFile(path.join(dir(), name));
    const bad = path.join(s.storage, 'bad.lstb');
    for (const b of [Buffer.concat([good.subarray(0, 60), Buffer.from([good[60] ^ 1]), good.subarray(61)]), good.subarray(0, good.length - 40), Buffer.from('hello world hello world hello world hello')]) {
      await fs.writeFile(bad, b);
      const r = await run('restore.js', ['--check', bad]);
      assert.equal(r.code, 1, r.out);
    }
    const other = await run('restore.js', ['--check', name], { DATA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64') });
    assert.match(other.out, /กุญแจ/);
    assert.match((await run('restore.js', ['--check', name])).out, /ไฟล์สมบูรณ์/);
    for (let i = 0; i < 3; i += 1) assert.equal((await run('backup.js', [], { BACKUP_KEEP: '2' })).code, 0);
    assert.equal((await fs.readdir(dir())).length, 2);
  });
  test('อัตโนมัติ: วันละครั้งหลังเวลาที่กำหนด ล้มแล้วรอ 1 ชม. แจ้งเจ้าหน้าที่ และรันซ้อนไม่ได้', async () => {
    const { runBackup, lastBackup } = await import('../src/services/backupService.js');
    const child = (code, env = {}) => new Promise((resolve) => { const c = spawn(process.execPath, ['--input-type=module', '-e', `const { autoBackup, lastBackup } = await import('./backend/src/services/backupService.js'); const { pool } = await import('./backend/src/config/db.js'); let r; try { r = await (${code}); } catch (e) { r = { error: e.code ?? e.message }; } console.log('RESULT ' + JSON.stringify(r)); await pool.end();`], { cwd: ROOT, env: { ...process.env, BACKUP_AUTO: '1', BACKUP_HOUR: '2', ...env } }); let o = ''; for (const x of [c.stdout, c.stderr]) x.on('data', (d) => { o += d; }); c.on('close', () => resolve(JSON.parse(o.match(/RESULT (.*)/)?.[1] ?? JSON.stringify({ crash: o })))); });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'backup_last_json'");
    const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
    const at = (h, plus = 0) => `new Date(${new Date(`${today}T${h}:30:00+07:00`).getTime() + plus})`;
    assert.deepEqual(await child(`autoBackup(${at('01')})`), { skipped: 'ยังไม่ถึงเวลา' });
    assert.ok((await child(`autoBackup(${at('03')})`)).rows > 0);
    assert.deepEqual(await child(`autoBackup(${at('04')})`), { skipped: 'สำรองแล้ววันนี้' });
    assert.ok((await child(`autoBackup(${at('03', 86_400_000)})`)).rows > 0, 'วันถัดไปสำรองใหม่');
    assert.deepEqual(await child('autoBackup()', { BACKUP_AUTO: '0' }), { skipped: 'ปิดการสำรองอัตโนมัติ' });
    // โฟลเดอร์ใช้ไม่ได้: ล้มเหลว บันทึกสาเหตุ แจ้งเจ้าหน้าที่ครั้งเดียว และไม่วนถี่
    await s.query("DELETE FROM system_settings WHERE setting_key = 'backup_last_json'");
    const broken = path.join(s.storage, 'broken'); await fs.writeFile(broken, 'x');
    const now = 'new Date(Date.now() + 1000)';
    assert.ok((await child(`autoBackup(${now})`, { STORAGE_PATH: broken, BACKUP_HOUR: '0' })).error);
    assert.equal((await lastBackup()).ok, false);
    assert.deepEqual(await child(`autoBackup(${now})`, { STORAGE_PATH: broken, BACKUP_HOUR: '0' }), { skipped: 'รอลองใหม่' });
    assert.equal((await s.query("SELECT COUNT(*) n FROM domain_events WHERE event_type = 'system.backup_failed'"))[0].n, 1);
    const both = await Promise.allSettled([runBackup(), runBackup()]);
    assert.ok(both.some((x) => x.status === 'fulfilled'));
    for (const x of both) if (x.status === 'rejected') assert.equal(x.reason.code, 'BACKUP_RUNNING');
    assert.equal((await lastBackup()).ok, true);
  });
  test('สร้าง Super Admin จากตัวแปรใน .env ได้โดยไม่ต้องใช้ SSH', async () => {
    const r = await run('create-admin.js', [], { ADMIN_USERNAME: 'fromenv', ADMIN_NAME: 'ผู้ดูแล', ADMIN_PASSWORD: 'x'.repeat(16) });
    assert.equal(r.code, 0, r.out);
    assert.ok(!r.out.includes('xxxx'));
    assert.equal((await s.query("SELECT COUNT(*) n FROM admin_users WHERE username = 'fromenv'"))[0].n, 1);
  });
  test('admin:reset-password ตั้งรหัสชั่วคราวใหม่ให้บัญชีเดิม ออกจากระบบทุกเครื่อง และบันทึก audit', async () => {
    const bcrypt = (await import('bcryptjs')).default;
    const { createAdminUser } = await import('../src/services/adminUserService.js');
    const [role] = await s.query("SELECT id FROM roles WHERE role_key = 'super_admin'");
    const id = await createAdminUser({ username: 'forgot', displayName: 'ลืมรหัส', password: 'old-password-123', roleId: role.id }, { adminId: null, ip: 'test' });
    await s.query("INSERT INTO admin_sessions (token_hash, csrf_token, admin_id, ip_address, user_agent, expires_at) VALUES (REPEAT('a', 64), 'c', :id, '127.0.0.1', 't', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY))", { id });

    const r = await run('reset-admin-password.js', ['forgot']);
    assert.equal(r.code, 0, r.out);
    const temp = r.out.match(/รหัสผ่านชั่วคราว: (\S+)/)?.[1];
    assert.ok(temp && temp.length >= 12, r.out);
    const [u] = await s.query("SELECT password_hash h FROM admin_users WHERE username = 'forgot'");
    assert.ok(await bcrypt.compare(temp, u.h), 'เข้าด้วยรหัสชั่วคราวได้');
    assert.ok(!(await bcrypt.compare('old-password-123', u.h)), 'รหัสเดิมใช้ไม่ได้แล้ว');
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM admin_sessions WHERE admin_id = :id', { id }))[0].n), 0, 'ออกจากระบบทุกเครื่อง');
    assert.equal(Number((await s.query("SELECT COUNT(*) n FROM admin_audit_logs WHERE action = 'user.password_reset' AND entity_id = :id", { id: String(id) }))[0].n), 1);

    const again = await run('reset-admin-password.js', ['forgot']);
    assert.notEqual(again.out.match(/รหัสผ่านชั่วคราว: (\S+)/)?.[1], temp, 'สุ่มใหม่ทุกครั้ง');
    const missing = await run('reset-admin-password.js', ['nobody']);
    assert.equal(missing.code, 1);
    assert.match(missing.out, /ไม่พบชื่อผู้ใช้ nobody/);
    assert.equal((await run('reset-admin-password.js', [])).code, 1, 'ไม่ระบุชื่อผู้ใช้');
  });
  test('ตัวตั้งเวลาในแอปรันงานเอง และหยุดได้', async () => {
    const { startScheduler } = await import('../src/jobs/scheduler.js');
    await s.query('UPDATE job_locks SET last_finished_at = NULL, locked_until = UTC_TIMESTAMP()');
    const keep = setInterval(() => {}, 50); // timer ของตัวตั้งเวลาไม่ค้ำโปรเซส
    const stop = startScheduler({ every: 60_000, first: 10 });
    let n = 0;
    for (let i = 0; i < 60 && n < 8; i += 1) { await new Promise((x) => setTimeout(x, 50)); [{ n }] = await s.query('SELECT COUNT(*) n FROM job_locks WHERE last_finished_at IS NOT NULL'); }
    stop(); clearInterval(keep);
    assert.equal(n, 8);
  });
});
