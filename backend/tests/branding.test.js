import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Client, startStack } from './helpers.js';

let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const setting = async (key) => (await s.query('SELECT setting_value v FROM system_settings WHERE setting_key = :key', { key }))[0]?.v;
const page = async (p, headers = {}) => { const r = await fetch(s.base + p, { headers }); return { status: r.status, headers: r.headers, text: await r.text() }; };
// fetch ของ Node แนบ cache-control: no-cache เองเมื่อมี If-None-Match จึงต้องใช้ http ตรง ๆ แบบที่เบราว์เซอร์ส่งจริง
const revalidate = (p, etag) => new Promise((resolve, reject) => { http.get(s.base + p, { headers: { 'if-none-match': etag } }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject); });
const ld = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];

describe('แบรนด์: ชื่อเว็บ', () => {
  test('ชุดติดตั้งใหม่ได้ชื่อกลาง ระบบเดิมที่มีข้อมูลได้ชื่อเดิม และรัน migrate ซ้ำไม่ทับค่า', async () => {
    const { migrate } = await import('../src/utils/migrator.js');
    const { forgetBrand } = await import('../src/services/brandService.js');
    assert.equal(await setting('brand_name'), 'ระบบรับสมัครอบรม');
    assert.equal(await setting('brand_legacy'), '0');
    // จำลองระบบที่ใช้งานอยู่ก่อนมีระบบแบรนด์: มีรุ่นอบรมแล้ว และยังไม่เคยรัน 014
    await s.newSession();
    await s.query("DELETE FROM system_settings WHERE setting_key LIKE 'brand\\_%'");
    await s.query("DELETE FROM schema_migrations WHERE filename = '014_branding.sql'");
    await migrate();
    assert.equal(await setting('brand_name'), 'E-Training');
    assert.equal(await setting('brand_full_name'), 'ระบบการอบรมออนไลน์');
    await s.query("UPDATE system_settings SET setting_value = 'ชื่อที่ตั้งเอง' WHERE setting_key = 'brand_name'");
    await s.query("DELETE FROM schema_migrations WHERE filename = '014_branding.sql'");
    await migrate();
    assert.equal(await setting('brand_name'), 'ชื่อที่ตั้งเอง', 'รันซ้ำต้องไม่ทับค่าที่ตั้งไว้');
    forgetBrand();
    const pub = await (await fetch(`${s.base}/api/v1/catalog/brand`)).json();
    assert.equal(pub.data.name, 'ชื่อที่ตั้งเอง');
    assert.deepEqual(Object.keys(pub.data).sort(), ['fullName', 'name', 'org', 'version'], 'คืนเฉพาะค่าสาธารณะ');
  });

  test('เฉพาะ Super Admin แก้แบรนด์ได้', async () => {
    const admin = await s.adminClient('admin');
    assert.equal((await admin.put('/api/v1/admin/brand', { name: 'แอบแก้' })).status, 403);
    assert.equal((await admin.get('/api/v1/admin/brand')).status, 403);
    const anon = new Client(s.base);
    assert.equal((await anon.put('/api/v1/admin/brand', { name: 'แอบแก้' })).status, 401);
    const me = await (await s.adminClient('super_admin')).get('/api/v1/admin/auth/me');
    assert.ok(me.body.data.permissions.includes('branding.manage'));
  });

  test('ตรวจความยาวและบอกช่องที่ผิด', async () => {
    const sa = await s.adminClient();
    for (const [body, field] of [[{ name: '   ' }, 'name'], [{ name: 'ก'.repeat(41) }, 'name'], [{ fullName: 'ก'.repeat(121) }, 'fullName']]) {
      const r = await sa.put('/api/v1/admin/brand', body);
      assert.equal(r.status, 400);
      assert.equal(r.body.meta.errors[0].field, field);
    }
    assert.equal((await sa.put('/api/v1/admin/brand', { name: 'ก'.repeat(40), fullName: 'ข'.repeat(120) })).status, 200);
  });

  test('บันทึกแล้วทุกหน้าเปลี่ยนทันที ค่าแปลก ๆ แสดงเป็นตัวอักษร และบันทึก Audit', async () => {
    const sa = await s.adminClient();
    const evil = 'ร้าน "A&B" </title><script>alert(1)</script>';
    const r = await sa.put('/api/v1/admin/brand', { name: 'ชื่อใหม่', fullName: evil, org: 'มูลนิธิทดสอบ' });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.values.name, 'ชื่อใหม่');
    const [log] = await s.query("SELECT metadata_json m FROM admin_audit_logs WHERE action = 'brand.update' ORDER BY id DESC LIMIT 1");
    assert.deepEqual(JSON.parse(log.m).fields.sort(), ['fullName', 'name', 'org']);

    const home = (await page('/')).text;
    assert.match(home, /<title>[^<]*\| ชื่อใหม่<\/title>/);
    assert.match(home, /property="og:site_name" content="ชื่อใหม่"/);
    assert.match(home, new RegExp(`rel="canonical" href="${s.base}/"`));
    assert.match(home, new RegExp(`property="og:url" content="${s.base}/"`));
    assert.match(home, /name="application-name" content="ชื่อใหม่" data-org="มูลนิธิทดสอบ"/);
    assert.ok(!home.includes('<script>alert(1)'), 'ห้ามมี script จากค่าแบรนด์');
    assert.ok(home.includes('ร้าน &#34;A&#38;B&#34; &#60;/title&#62;&#60;script&#62;'), 'แสดงเป็นตัวอักษรใน HTML');
    const graph = ld(home);
    assert.equal(graph.find((x) => x['@type'] === 'Organization').name, 'ชื่อใหม่');
    assert.equal(graph.find((x) => x['@type'] === 'WebSite').alternateName, evil, 'JSON-LD อ่านกลับได้ค่าเดิมทุกตัวอักษร');
    assert.equal(graph.find((x) => x['@type'] === 'WebSite').url, `${s.base}/`);
    for (const p of ['/tracking.html', '/me', '/policy.html', '/privacy.html', '/certificate/verify/ABC', '/admin/dashboard.html', '/admin/login.html', '/ไม่มีหน้านี้']) {
      const x = await page(p);
      assert.match(x.text, /<title>[^<]*ชื่อใหม่[^<]*<\/title>/, p);
      assert.ok(!x.text.includes('{{'), `${p} มี token ค้าง`);
    }
    assert.equal((await page('/ไม่มีหน้านี้')).status, 404);
    assert.match((await page('/robots.txt')).text, new RegExp(`Sitemap: ${s.base}/sitemap.xml`));
    assert.equal(JSON.parse((await page('/site.webmanifest')).text).short_name, 'ชื่อใหม่');
  });

  test('หน้าเว็บส่ง no-cache พร้อม ETag ที่เปลี่ยนตามแบรนด์ และคำขอซ้ำได้ 304', async () => {
    const a = await page('/tracking.html');
    assert.equal(a.headers.get('cache-control'), 'no-cache');
    const etag = a.headers.get('etag');
    assert.ok(etag);
    assert.equal(await revalidate('/tracking.html', etag), 304);
    await (await s.adminClient()).put('/api/v1/admin/brand', { name: 'ชื่อรุ่นถัดไป' });
    assert.equal(await revalidate('/tracking.html', etag), 200, 'แบรนด์เปลี่ยน ETag ต้องเปลี่ยน');
    assert.match((await page('/tracking.html')).text, /ชื่อรุ่นถัดไป/);
    // ไฟล์ที่ไม่ใช่หน้าเว็บยังเสิร์ฟแบบเดิม และเส้นทางแปลก ๆ ไม่หลุดออกนอกโฟลเดอร์
    assert.equal((await page('/assets/js/ui.js')).status, 200);
    assert.equal((await page('/..%2Fbackend%2Fsrc%2Fapp.js')).status, 404);
    // ฐานข้อมูลอ่านค่าแบรนด์ไม่ได้ชั่วคราว หน้าเว็บยังเปิดได้ด้วยค่าล่าสุด
    const { forgetBrand } = await import('../src/services/brandService.js');
    await s.query('RENAME TABLE system_settings TO system_settings_x');
    try {
      forgetBrand();
      const down = await page('/tracking.html');
      assert.equal(down.status, 200);
      assert.match(down.text, /ชื่อรุ่นถัดไป/);
    } finally { await s.query('RENAME TABLE system_settings_x TO system_settings'); forgetBrand(); }
  });

  test('คืนค่าเดิมได้ค่าตั้งต้น และบันทึกค่าเดิมซ้ำไม่เขียน Audit', async () => {
    const sa = await s.adminClient();
    const d = (await sa.get('/api/v1/admin/brand')).body.data;
    assert.equal(d.defaults.name, 'E-Training', 'ระบบนี้ถูกจำลองเป็นระบบเดิมในข้อแรก');
    await sa.put('/api/v1/admin/brand', { name: d.defaults.name });
    assert.equal((await sa.get('/api/v1/admin/brand')).body.data.values.name, 'E-Training');
    const [{ n }] = await s.query("SELECT COUNT(*) n FROM admin_audit_logs WHERE action = 'brand.update'");
    await sa.put('/api/v1/admin/brand', { name: 'E-Training' });
    const [{ n: m }] = await s.query("SELECT COUNT(*) n FROM admin_audit_logs WHERE action = 'brand.update'");
    assert.equal(Number(m), Number(n));
  });
});
