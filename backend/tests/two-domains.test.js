import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { Client, startStack } from './helpers.js';

let s;
let alt;
before(async () => { s = await startStack(); alt = s.base.replace('127.0.0.1', 'localhost'); });
after(() => s?.stop());

/** fetch ตั้ง Host เองไม่ได้ จึงใช้ http.request เพื่อจำลอง Host ปลอม */
const withHost = (path, host) => new Promise((resolve, reject) => {
  const u = new URL(s.base + path);
  http.get({ hostname: u.hostname, port: u.port, path, headers: { host } }, (res) => { res.resume(); resolve(res); }).on('error', reject);
});
async function login(base, sub) {
  const c = new Client(base);
  const start = await c.get('/api/v1/auth/line/start?returnTo=/me.html');
  const u = new URL(start.location).searchParams;
  const code = crypto.randomUUID();
  s.line.codes.set(code, { challenge: u.get('code_challenge'), nonce: u.get('nonce'), sub, redirect: u.get('redirect_uri') });
  const cb = await c.get(`/api/v1/auth/line/callback?code=${code}&state=${u.get('state')}`);
  return { c, redirect: u.get('redirect_uri'), cb };
}

describe('สองโดเมน', () => {
  test('โดเมนรองเปิดหน้าเดียวกันไม่ redirect canonical og:url sitemap robots ใช้โดเมนหลัก', async () => {
    for (const p of ['/', '/apply.html', '/tracking.html']) {
      const [a, b] = await Promise.all([fetch(s.base + p, { redirect: 'manual' }), fetch(alt + p, { redirect: 'manual' })]);
      assert.equal(b.status, 200, p);
      const [ta, tb] = [await a.text(), await b.text()];
      assert.equal(tb, ta, `${p} เหมือนกันทุกตัวอักษร`);
      const canonical = tb.match(/<link rel="canonical" href="([^"]+)">/)[1];
      assert.equal(canonical, s.base + (p === '/' ? '/' : p));
    }
    assert.match(await (await fetch(`${alt}/sitemap.xml`)).text(), new RegExp(`<loc>${s.base}/</loc>`));
    assert.doesNotMatch(await (await fetch(`${alt}/robots.txt`)).text(), /localhost/);
    assert.equal((await fetch(`${alt}/certificate/verify/ABCD1234`, { redirect: 'manual' })).status, 200);
  });

  test('LINE Login กลับโดเมนที่ผู้ใช้เข้ามา และแลก token ด้วย redirect_uri เดียวกับตอนเริ่ม', async () => {
    const a = await login(alt, 'U-alt');
    assert.equal(a.redirect, `${alt}/api/v1/auth/line/callback`);
    assert.equal(s.line.tokenRedirects.at(-1), a.redirect);
    assert.equal(a.cb.status, 302);
    assert.equal(a.cb.location, '/me.html?line=ok', 'กลับ path เดิมบนโดเมนเดิม');
    const sess = (await a.c.get('/api/v1/auth/session')).body.data;
    assert.equal(sess.authenticated, true, 'คุกกี้อยู่บนโดเมนรอง ยังเข้าระบบอยู่');
    assert.ok(sess.line);
    const m = await login(s.base, 'U-main');
    assert.equal(m.redirect, `${s.base}/api/v1/auth/line/callback`);
    assert.equal(s.line.tokenRedirects.at(-1), m.redirect);
    assert.equal(m.cb.location, '/me.html?line=ok');
  });

  test('Host ที่ไม่อยู่ในรายการใช้ callback ของโดเมนหลัก', async () => {
    const res = await withHost('/api/v1/auth/line/start?returnTo=/', 'evil.example');
    assert.equal(res.statusCode, 302);
    assert.equal(new URL(res.headers.location).searchParams.get('redirect_uri'), `${s.base}/api/v1/auth/line/callback`);
  });

  test('คำขอที่เปลี่ยนข้อมูลจากโดเมนรองผ่าน แต่จากเว็บอื่นถูกปฏิเสธ', async () => {
    const post = (origin) => fetch(`${s.base}/api/v1/admin/auth/login`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ username: 'nobody', password: 'x' }) });
    assert.notEqual((await post(alt)).status, 403);
    const evil = await post('https://evil.example');
    assert.equal(evil.status, 403);
  });

  test('หน้าตั้งค่าแสดง callback URL ทุกโดเมนที่ต้องใส่ใน LINE Developers', async () => {
    const sa = await s.adminClient();
    const d = (await sa.get('/api/v1/admin/integrations')).body.data;
    assert.deepEqual(d.callbackUrls, [`${s.base}/api/v1/auth/line/callback`, `${alt}/api/v1/auth/line/callback`]);
  });

  test('ตรวจรูปแบบ APP_ALT_URLS', async () => {
    const { parseAltUrls } = await import('../src/config/env.js');
    assert.deepEqual(parseAltUrls(' https://old.example.com/ , https://b.example.com '), ['https://old.example.com', 'https://b.example.com']);
    assert.deepEqual(parseAltUrls(''), []);
    for (const bad of ['old.example.com', 'ftp://x.example.com', 'https://x.example.com/path', 'https://']) assert.throws(() => parseAltUrls(bad), /APP_ALT_URLS/, bad);
  });
});
