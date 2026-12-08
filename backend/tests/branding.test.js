import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Client, PNG, startStack } from './helpers.js';

// ตั้งก่อนเริ่มระบบ เพราะ env อ่านครั้งเดียวตอนโหลด (แต่ละไฟล์ทดสอบเป็นโปรเซสแยก)
process.env.POWERED_BY_TEXT = 'Powered by ผู้ขายระบบ';
process.env.POWERED_BY_URL = 'https://vendor.example.com';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const setting = async (key) => (await s.query('SELECT setting_value v FROM system_settings WHERE setting_key = :key', { key }))[0]?.v;
const page = async (p, headers = {}) => { const r = await fetch(s.base + p, { headers }); return { status: r.status, headers: r.headers, text: await r.text() }; };
// fetch ของ Node แนบ cache-control: no-cache เองเมื่อมี If-None-Match จึงต้องใช้ http ตรง ๆ แบบที่เบราว์เซอร์ส่งจริง
const revalidate = (p, etag) => new Promise((resolve, reject) => { http.get(s.base + p, { headers: { 'if-none-match': etag } }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject); });
const ld = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];

describe('แบรนด์: ชุดติดตั้งของลูกค้าใหม่', () => {
  // ต้องรันก่อนชุดอื่นในไฟล์นี้ ซึ่งจำลองระบบเดิมที่มีชื่อเจ้าเดิม
  const LEFTOVER = /วัตถุอันตราย|cipacmeeting|E-Training/i;
  test('ฐานข้อมูลใหม่หลัง migrate และ seed ซ้ำไม่มีหลักสูตร มหาวิทยาลัย หรือค่าตั้งค่าของเจ้าเดิม', async () => {
    const { seed } = await import('../src/utils/migrator.js');
    await seed();
    const courses = await s.query("SELECT code, name FROM courses WHERE code <> 'TEST-01'");
    assert.deepEqual(courses, [], 'ไม่มีหลักสูตรตั้งต้น');
    const rows = [...await s.query('SELECT name v FROM courses'), ...await s.query('SELECT name v FROM universities'), ...await s.query('SELECT CONCAT(setting_key, \'=\', COALESCE(setting_value, \'\')) v FROM system_settings')];
    for (const r of rows) assert.doesNotMatch(r.v, LEFTOVER, r.v);
  });

  test('หน้าความพร้อมเตือนเมื่อยังใช้แบรนด์ตั้งต้น และผ่านเมื่อตั้งชื่อกับภาพแล้ว', async () => {
    const sa = await s.adminClient();
    const brandItem = async () => (await sa.get('/api/v1/admin/system')).body.data.items.find((i) => i.key === 'brand');
    let item = await brandItem();
    assert.equal(item.level, 'recommended');
    assert.equal(item.ok, false);
    assert.equal(item.href, '/admin/brand.html');
    assert.match(item.hint, /ชื่อเว็บตั้งต้น/);
    await sa.put('/api/v1/admin/brand', { name: 'ศูนย์อบรมตัวอย่าง' });
    item = await brandItem();
    assert.equal(item.ok, false);
    assert.match(item.hint, /โลโก้หรือไอคอน/);
    assert.equal((await send(sa, 'icon-32', png(32, 32), 'i.png')).status, 200);
    assert.equal((await brandItem()).ok, true);
    await sa.request('DELETE', '/api/v1/admin/brand/assets/icon');
    await sa.put('/api/v1/admin/brand', { name: 'ระบบรับสมัครอบรม' });
  });

  test('Powered by มาจาก .env เท่านั้น แก้จาก Admin ไม่ได้', async () => {
    const site = (await (await fetch(`${s.base}/api/v1/catalog/site-info`)).json()).data;
    assert.deepEqual(site.poweredBy, { text: 'Powered by ผู้ขายระบบ', url: 'https://vendor.example.com' });
    const sa = await s.adminClient();
    assert.equal((await sa.put('/api/v1/admin/brand', { poweredBy: 'x' })).status, 400, 'ไม่มีช่องแก้ใน Admin');
  });
});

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
    assert.deepEqual(Object.keys(pub.data).sort(), ['agri', 'aiName', 'courseName', 'fullName', 'icon512', 'leaf', 'logoUrl', 'name', 'org', 'shareUrl', 'version'], 'คืนเฉพาะค่าสาธารณะ');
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

describe('แบรนด์: อีเมล LINE ใบประกาศ และ AI', () => {
  const OLD = /E-Training|LINE SMART TRAINING|Training Assistant|วัตถุอันตรายทางการเกษตร/;
  test('ทุกแบบข้อความใช้ชื่อเว็บจากแบรนด์ ไม่มีชื่อเจ้าเดิม', async () => {
    const sa = await s.adminClient();
    assert.equal((await sa.put('/api/v1/admin/brand', { name: 'Acme Training', courseName: 'หลักสูตรช่างทดสอบ', aiName: 'น้องทดสอบ' })).status, 200);
    const { getBrand } = await import('../src/services/brandService.js');
    const brand = await getBrand();
    const mail = await import('../src/services/emailTemplates.js');
    const chat = await import('../src/services/chatTemplates.js');
    const flex = await import('../src/services/notificationTemplates.js');
    const site = { contact_phone: '021234567' };
    const row = { ...flex.SAMPLE, application_no: 'ET69-ABCDEFGH', starts_at: new Date(), ends_at: new Date(), full_name: 'ทดสอบ', mobile: '0812345678', shop_name: 'ร้าน', receipt_name: 'ชื่อ' };
    const m = { tone: 'green', heading: 'อนุมัติแล้ว', body: 'ข้อความ', rows: [['เลขที่', 'ET69-ABCDEFGH']], step: 3 };
    const out = {
      alert: mail.alertEmail({ subject: 'แจ้งเตือน', lines: ['x'], url: 'https://example.test' }, brand),
      erasure: mail.erasureEmail(true, { code: 'X1', reason: '' }, site, brand),
      status: mail.statusEmail(m, row, brand),
      registration: mail.registrationEmail(row, '1101700230708', site, brand),
      welcome: chat.welcome('ทดสอบ', {}, brand),
      ai: chat.aiMessage('สวัสดี', brand),
      flex: flex.toFlex(m, brand),
      adminFlex: flex.adminFlex({ title: 'มีใบสมัครใหม่', text: '{{count}} ใบ', path: '/admin/' }, 2, brand),
    };
    for (const [k, v] of Object.entries(out)) {
      const text = JSON.stringify(v);
      assert.ok(text.includes('Acme Training') || k === 'ai', `${k} ต้องมีชื่อเว็บ`);
      assert.doesNotMatch(text, OLD, k);
    }
    for (const k of ['alert', 'erasure', 'status', 'registration']) assert.match(out[k].subject, /Acme Training/, k);
    assert.equal(out.welcome.altText, 'ยินดีต้อนรับสู่ Acme Training');
    assert.equal(out.ai.sender.name, 'น้องทดสอบ');

    const { preview } = await import('../src/services/certificateService.js');
    const { DEFAULT_LAYOUT } = await import('../src/utils/certificatePdf.js');
    const pdf = (await preview(null, DEFAULT_LAYOUT, null)).toString('latin1');
    // pdfkit เก็บ Author เป็น object แยก จึงหาข้อความในไฟล์ตรง ๆ
    assert.match(pdf, /\(Acme Training\)/);
    assert.doesNotMatch(pdf, /E-Training/);
  });

  test('prompt ที่ส่งไป AI ใช้ชื่อผู้ช่วย ชื่อเว็บ และชื่อหลักสูตรจากแบรนด์', async () => {
    const sa = await s.adminClient();
    await sa.put('/api/v1/admin/brand', { name: 'Acme Training', courseName: 'หลักสูตรช่างทดสอบ', aiName: 'น้องทดสอบ' });
    await sa.put('/api/v1/admin/integrations', { password: sa.admin.password, values: { minimax_api_key: 'good-key-1234567890', minimax_model: 'MiniMax-Test' } });
    await sa.post('/api/v1/ai/knowledge', { title: 'ค่าสมัคร', content: 'ค่าสมัคร 500 บาท', category: 'FAQ', keywords: 'ค่าสมัคร', status: 'published', priority: 0 });
    s.line.aiReply = 'ค่าสมัคร 500 บาท [1]'; s.line.aiRequests.length = 0;
    const { answer } = await import('../src/services/aiService.js');
    await answer('ค่าสมัครเท่าไร');
    s.line.aiReply = null;
    assert.equal(s.line.aiRequests.length, 1);
    const sys = JSON.parse(s.line.aiRequests[0]).messages[0].content;
    assert.match(sys, /^คุณคือ น้องทดสอบ ผู้ช่วยการอบรมของ Acme Training หลักสูตร หลักสูตรช่างทดสอบ/);
    assert.doesNotMatch(sys, /Training Assistant/);
  });
});

// ภาพขนาดตามที่กำหนด: ตัวตรวจอ่านแค่ header จึงสร้างแค่ส่วนหัวของไฟล์ให้ถูกรูปแบบ
const png = (w, h) => { const b = Buffer.alloc(64); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const jpg = (w, h) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xd9]);
const webp = (w, h) => { const b = Buffer.alloc(40); b.write('RIFF', 0, 'latin1'); b.write('WEBP', 8, 'latin1'); b.write('VP8X', 12, 'latin1'); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };
const send = (c, kind, buf, name = 'a.png') => { const fd = new FormData(); fd.append('file', new Blob([buf]), name); return c.request('POST', `/api/v1/admin/brand/assets/${kind}`, { form: fd }); };

describe('แบรนด์: ภาพ', () => {
  test('อ่านชนิดและขนาดภาพจาก header ไม่รับ SVG หรือไฟล์ปลอม', async () => {
    const { imageInfo } = await import('../src/utils/imageInfo.js');
    assert.deepEqual(imageInfo(png(300, 120)), { mime: 'image/png', ext: 'png', width: 300, height: 120 });
    assert.deepEqual(imageInfo(jpg(1200, 630)), { mime: 'image/jpeg', ext: 'jpg', width: 1200, height: 630 });
    assert.deepEqual(imageInfo(webp(512, 512)), { mime: 'image/webp', ext: 'webp', width: 512, height: 512 });
    for (const bad of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), Buffer.from('GIF89a......'), Buffer.alloc(0), PNG]) assert.equal(imageInfo(bad), null);
  });

  test('ตรวจไฟล์ก่อนรับ: เฉพาะ Super Admin, ชนิด, ขนาดไฟล์ และขนาดภาพ', async () => {
    const sa = await s.adminClient();
    assert.equal((await send(await s.adminClient('admin'), 'logo', png(300, 100))).status, 403);
    const cases = [
      ['logo', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'a.svg', 400, /PNG, JPG หรือ WebP/],
      ['logo', PNG, 'a.png', 400, /PNG, JPG หรือ WebP/],
      ['logo', Buffer.concat([png(300, 100), Buffer.alloc(2 * 1024 * 1024)]), 'a.png', 413, /2 MB/],
      ['logo', png(3000, 100), 'a.png', 400, /กว้างไม่เกิน/],
      ['icon-512', png(512, 500), 'a.png', 400, /512×512/],
      ['icon-32', jpg(32, 32), 'a.jpg', 400, /PNG/],
      ['share', png(800, 600), 'a.png', 400, /1200×630/],
    ];
    for (const [kind, buf, name, status, msg] of cases) {
      const r = await send(sa, kind, buf, name);
      assert.equal(r.status, status, `${kind} ${name}`);
      assert.match(r.body.message, msg);
    }
    assert.equal((await send(sa, 'favicon', png(32, 32))).status, 404);
  });

  test('อัปโหลดแล้วทุกหน้าใช้ภาพใหม่ แคชได้ 1 ปี และลบแล้วกลับไปค่าตั้งต้น', async () => {
    const sa = await s.adminClient();
    const before = await s.query("SELECT COUNT(*) n FROM admin_audit_logs WHERE action LIKE 'brand.asset.%'");
    const logo = png(400, 120);
    const r = await send(sa, 'logo', logo);
    assert.equal(r.status, 200);
    const url = r.body.data.images.logoUrl;
    assert.match(url, /^\/brand\/logo-[0-9a-f]{8}\.png$/);
    const file = await fetch(s.base + url);
    assert.equal(file.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    assert.equal(file.headers.get('content-type'), 'image/png');
    assert.ok(Buffer.from(await file.arrayBuffer()).equals(logo));
    assert.equal((await fetch(`${s.base}/brand/logo-00000000.png`)).status, 404, 'hash เก่าไม่ได้ภาพ');
    for (const n of [32, 180, 192, 512]) assert.equal((await send(sa, `icon-${n}`, png(n, n))).status, 200);
    const share = await send(sa, 'share', jpg(1200, 630), 'a.jpg');
    assert.equal(share.status, 200);
    const d = share.body.data.images;

    const home = (await page('/')).text;
    assert.match(home, new RegExp(`<h1><img class="brand-logo" src="${url}" alt="[^"]+">`));
    assert.match(home, new RegExp(`data-logo="${url}"`));
    assert.ok(!home.includes('logos-temp'), 'มีโลโก้แล้วไม่แสดงโลโก้หน่วยงานของเจ้าเดิม');
    assert.match(home, new RegExp(`<link rel="icon" href="${d.favicon}" type="image/png">`));
    assert.match(home, new RegExp(`<link rel="apple-touch-icon" href="${d.icon180}">`));
    assert.match(home, new RegExp(`property="og:image" content="${s.base}${d.shareUrl}"`));
    assert.match(home, new RegExp(`name="twitter:image" content="${s.base}${d.shareUrl}"`));
    assert.equal(ld(home).find((x) => x['@type'] === 'Organization').logo, `${s.base}${d.icon512}`);
    const manifest = JSON.parse((await page('/site.webmanifest')).text);
    assert.deepEqual(manifest.icons.map((i) => i.src), [d.icon180, d.icon192, d.icon512]);

    const { getBrand } = await import('../src/services/brandService.js');
    const brand = await getBrand();
    const mail = (await import('../src/services/emailTemplates.js')).statusEmail({ tone: 'green', heading: 'h', body: 'b', rows: [] }, { application_no: 'X' }, brand);
    assert.ok(mail.html.includes(`src="${s.base}${url}"`), 'อีเมลใช้โลโก้แบบลิงก์เต็ม');

    for (const k of ['logo', 'icon', 'share']) assert.equal((await sa.request('DELETE', `/api/v1/admin/brand/assets/${k}`)).status, 200);
    const back = (await page('/')).text;
    assert.doesNotMatch(back, /\/brand\/(logo|icon|share)-/, 'ไม่มีลิงก์ภาพที่ลบแล้ว');
    assert.match(back, /<link rel="icon" href="\/assets\/images\/leaf.svg"/);
    assert.match(back, /<h1>[^<]+ <img src="\/assets\/images\/leaf.svg" alt="">/, 'ระบบเดิมกลับไปใช้ใบไม้ในตัว');
    assert.ok(back.includes('logos-temp.png'), 'ระบบเดิมที่ไม่มีโลโก้เห็นหน้าเหมือนเดิม');
    const after = await s.query("SELECT COUNT(*) n FROM admin_audit_logs WHERE action LIKE 'brand.asset.%'");
    assert.equal(Number(after[0].n) - Number(before[0].n), 9, 'อัปโหลด 6 ครั้ง ลบ 3 ครั้ง');
  });

  test('ชุดติดตั้งที่ไม่ใช้ใบไม้และไม่มีโลโก้ แสดงชื่อเป็นตัวอักษร ไม่มีภาพแตก', async () => {
    const sa = await s.adminClient();
    await sa.put('/api/v1/admin/brand', { logoBuiltin: '' });
    const home = (await page('/')).text;
    assert.match(home, /<h1>[^<]+<span class="sr">/);
    await sa.put('/api/v1/admin/brand', { logoBuiltin: 'leaf' });
  });
});

describe('แบรนด์: สี', () => {
  test('คำนวณ contrast และสีย่อยถูกต้อง (คู่สีที่รู้ผล)', async () => {
    const c = await import('../src/utils/color.js');
    assert.equal(c.contrast('#000000', '#ffffff').toFixed(1), '21.0');
    assert.equal(c.contrast('#777777', '#ffffff').toFixed(2), '4.48');
    assert.equal(c.contrast('#ffffff', '#ffffff'), 1);
    assert.equal(c.hslToHex(c.hexToHsl('#49378a')), '#49378a');
    assert.deepEqual(c.themeShades('#49378a', '#168447'), { purple: '#49378a', 'purple-2': '#6a4fc0', 'purple-deep': '#2c1f63', lilac: '#f4f0fc', 'lilac-2': '#e4d9f9', 'lilac-3': '#cdbcf2', 'lilac-4': '#efeaf8', 'lilac-5': '#eee8f8', green: '#168447', 'green-2': '#35a66a', 'green-deep': '#0d5c30', 'green-3': '#0f7a3c', 'green-4': '#2f9a48', 'green-5': '#0c6133', 'green-6': '#2b7d29', 'green-7': '#33862d', 'green-8': '#1c7a37' }, 'ระบบเดิมได้ค่าเดิมใน base.css');
    const root = (await import('node:fs')).readFileSync(new URL('../../frontend/assets/css/base.css', import.meta.url), 'utf8');
    for (const [k, v] of Object.entries(c.themeShades('#49378a', '#168447'))) assert.ok(root.includes(`--${k}:${v};`), `base.css --${k}`);
    const t = c.themeShades('#1d4ed8', '#b45309');
    assert.equal(t.purple, '#1d4ed8');
    assert.ok(c.luminance(t['purple-deep']) < c.luminance(t.purple) && c.luminance(t['purple-2']) > c.luminance(t.purple));
    assert.ok(c.luminance(t.lilac) > 0.85 && c.luminance(t['lilac-3']) < c.luminance(t.lilac));
    assert.deepEqual(c.colorProblems('#49378a', '#168447'), []);
    assert.deepEqual(c.colorProblems('#ffff00', '#168447').map((x) => x.field), ['colorPrimary']);
    assert.equal(c.recolor('a #168447 b #49378A', c.themeShades('#49378a', '#168447')), 'a #168447 b #49378A', 'ระบบเดิมไม่เปลี่ยน');
  });

  test('บันทึกสีแล้วทุกหน้าโหลด theme.css ใหม่ Flex และอีเมลเปลี่ยนตาม ส่วนสีสถานะคงเดิม', async () => {
    const sa = await s.adminClient();
    for (const [body, field] of [[{ colorPrimary: 'red' }, 'colorPrimary'], [{ colorSecondary: '#fde68a' }, 'colorSecondary']]) {
      const r = await sa.put('/api/v1/admin/brand', body);
      assert.equal(r.status, 400);
      assert.equal(r.body.meta.errors[0].field, field);
    }
    assert.equal((await sa.put('/api/v1/admin/brand', { colorPrimary: '#1D4ED8', colorSecondary: '#b45309' })).status, 200);
    const home = (await page('/')).text;
    const v = home.match(/href="\/brand\/theme\.css\?v=([0-9a-f]{8})"/)[1];
    for (const p of ['/tracking.html', '/admin/dashboard.html']) assert.match((await page(p)).text, new RegExp(`/brand/theme.css\\?v=${v}`), p);
    assert.match(home, /name="theme-color" content="#1d4ed8"/);
    const css = await fetch(`${s.base}/brand/theme.css?v=${v}`);
    assert.equal(css.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    const text = await css.text();
    for (const k of ['purple', 'purple-2', 'purple-deep', 'lilac', 'lilac-2', 'lilac-3', 'green', 'green-2', 'green-deep']) assert.match(text, new RegExp(`--${k}:#[0-9a-f]{6}`), k);
    assert.match(text, /--purple:#1d4ed8;/);
    assert.doesNotMatch(text, /--(success|warning|danger)/);
    assert.equal((await fetch(`${s.base}/brand/theme.css?v=old`)).headers.get('cache-control'), 'no-cache');

    const { getBrand } = await import('../src/services/brandService.js');
    const brand = await getBrand();
    const flex = JSON.stringify((await import('../src/services/notificationTemplates.js')).toFlex({ tone: 'green', heading: 'h', body: 'b', rows: [] }, brand));
    assert.ok(/#b45309/i.test(flex) && /#1d4ed8/i.test(flex) && !/#168447|#49378a/i.test(flex), 'Flex ใช้สีแบรนด์');
    const welcome = JSON.stringify((await import('../src/services/chatTemplates.js')).welcome('ก', {}, brand));
    assert.ok(/#b45309/i.test(welcome) && !/#168447|#49378a/i.test(welcome));
    const mail = (await import('../src/services/emailTemplates.js')).registrationEmail({ application_no: 'X', starts_at: new Date(), ends_at: new Date(), mobile: '0812345678' }, '1101700230708', {}, brand);
    assert.ok(mail.html.includes('#b45309') && !/#168447|#49378a/i.test(mail.html));
    await sa.put('/api/v1/admin/brand', { colorPrimary: '#49378a', colorSecondary: '#168447' });
  });
});

describe('แบรนด์: ภาพประกอบธีมเกษตร', () => {
  const AGRI_FILES = /scene-[a-z]+\.svg|bg-waves\.svg|id="sprout"|id="shopArt"/;
  test('ตัดภาพทุ่งนาออกตั้งแต่เซิร์ฟเวอร์ ส่วนข้อความทางเลือกยังแสดง', async () => {
    const { renderBrand } = await import('../src/utils/brandRender.js');
    const src = '<p>A<!-- agri --><img src="/assets/images/scene-field.svg"><!-- /agri -->B<!-- agri -->ใบไม้<!-- else -->กลาง<!-- /agri --></p>';
    assert.equal(renderBrand(src, 'html', { agriArt: '1' }, ''), '<p>A<img src="/assets/images/scene-field.svg">Bใบไม้</p>');
    assert.equal(renderBrand(src, 'html', { agriArt: '' }, ''), '<p>ABกลาง</p>');
  });

  test('ปิดสวิตช์แล้วทุกหน้ามี no-agri ไม่ขอภาพเกษตร และข้อความ LINE/อีเมลเป็นข้อความกลาง เปิดคืนได้เหมือนเดิม', async () => {
    const sa = await s.adminClient();
    const view = (await sa.get('/api/v1/admin/brand')).body.data;
    assert.equal(view.values.agriArt, '1', 'ระบบเดิมเปิดไว้');
    assert.equal(view.defaults.agriArt, '1');
    const on = (await page('/')).text;
    assert.match(on, /<body class="public ">/);
    assert.match(on, AGRI_FILES, 'เปิดอยู่ต้องยังเห็นภาพเดิม');
    assert.equal((await sa.put('/api/v1/admin/brand', { agriArt: 'x' })).status, 400);

    assert.equal((await sa.put('/api/v1/admin/brand', { agriArt: '' })).status, 200);
    const [log] = await s.query("SELECT metadata_json m FROM admin_audit_logs WHERE action = 'brand.update' ORDER BY id DESC LIMIT 1");
    assert.match(JSON.stringify(log.m), /agriArt/);
    for (const p of ['/', '/tracking.html', '/me.html', '/certificate.html', '/404.html', '/admin/login.html', '/admin/dashboard.html']) {
      const html = (await page(p)).text;
      assert.match(html, /<body class="[^"]*\bno-agri\b/, `${p} ต้องมี no-agri`);
      assert.doesNotMatch(html, AGRI_FILES, `${p} ยังขอภาพเกษตร`);
      assert.doesNotMatch(html, /ใบไม้ใบนี้/, p);
    }
    assert.match((await page('/404.html')).text, /ลิงก์อาจเปลี่ยน/);
    // ภาพพื้นหลังคลื่นอยู่ใน CSS: ต้องมีกฎที่แทนด้วยพื้นหลังเรียบเมื่อปิด
    const css = await (await fetch(`${s.base}/assets/css/public.css`)).text();
    assert.match(css, /body\.no-agri::before\{background:(?![^}]*url\()/);
    assert.match(css, /\.no-agri \.vine \.on::after\{content:none\}/);
    const adminCss = await (await fetch(`${s.base}/assets/css/admin.css`)).text();
    assert.match(adminCss, /body\.login\.no-agri::before\{background:(?![^}]*url\()/);
    assert.equal((await (await fetch(`${s.base}/api/v1/catalog/brand`)).json()).data.agri, false);

    const { getBrand } = await import('../src/services/brandService.js');
    const brand = await getBrand();
    const agriWords = /เมล็ด|ต้นกล้า|เก็บเกี่ยว|ดอกไม้บาน|🌱|🌾|🌸/;
    const welcome = JSON.stringify((await import('../src/services/chatTemplates.js')).welcome('ก', {}, brand));
    assert.doesNotMatch(welcome, agriWords);
    const mail = (await import('../src/services/emailTemplates.js')).registrationEmail({ application_no: 'X', starts_at: new Date(), ends_at: new Date(), mobile: '0812345678' }, '1101700230708', {}, brand);
    assert.doesNotMatch(mail.html, /เมล็ด|&#127793;/);
    assert.match(mail.html, /ลงทะเบียนสำเร็จ!/);
    const list = (await sa.get('/api/v1/admin/notifications/templates')).body.data.items;
    for (const k of ['submitted', 'documents_incomplete', 'documents_approved', 'reminder_day', 'certified']) {
      assert.doesNotMatch(list.find((t) => t.key === k).heading, agriWords, k);
    }

    assert.equal((await sa.put('/api/v1/admin/brand', { agriArt: '1' })).status, 200);
    const back = (await page('/')).text;
    assert.doesNotMatch(back, /no-agri/);
    assert.match(back, AGRI_FILES);
    assert.match(JSON.stringify((await import('../src/services/chatTemplates.js')).welcome('ก', {}, await getBrand())), /จากเมล็ดแรก/);
  });

  test('ชุดติดตั้งใหม่ปิดภาพเกษตรไว้ตั้งแต่แรก โดยใบไม้โลโก้แยกกัน', async () => {
    const { forgetBrand } = await import('../src/services/brandService.js');
    const keep = await s.query("SELECT setting_key k, setting_value v FROM system_settings WHERE setting_key IN ('brand_legacy', 'brand_agri_art', 'brand_logo_builtin')");
    await s.query("DELETE FROM system_settings WHERE setting_key IN ('brand_agri_art', 'brand_logo_builtin')");
    await s.query("UPDATE system_settings SET setting_value = '0' WHERE setting_key = 'brand_legacy'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_logo_builtin', 'leaf')");
    forgetBrand();
    try {
      const html = (await page('/')).text;
      assert.match(html, /no-agri/);
      assert.match(html, /<h1>[^<]*<img src="\/assets\/images\/leaf\.svg"/, 'ใบไม้โลโก้ยังแสดงแม้ปิดภาพเกษตร');
      const sa = await s.adminClient();
      assert.equal((await sa.get('/api/v1/admin/brand')).body.data.defaults.agriArt, '');
    } finally {
      await s.query("DELETE FROM system_settings WHERE setting_key IN ('brand_legacy', 'brand_agri_art', 'brand_logo_builtin')");
      for (const r of keep) await s.query('INSERT INTO system_settings (setting_key, setting_value) VALUES (:k, :v)', r);
      forgetBrand();
    }
  });
});

describe('แบรนด์: หน้าแรก', () => {
  const metas = (html, n) => html.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`))?.[1];
  test('ระบบเดิมได้ข้อความและคำถามที่พบบ่อยเหมือนก่อนอัปเดต', async () => {
    const html = (await page('/')).text;
    assert.match(html, /<title>สมัครอบรมผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร ออนไลน์ \| /);
    assert.match(html, /<p class="course">หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร<\/p>/);
    assert.match(metas(html, 'description'), /^ลงทะเบียนอบรมหลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตรออนไลน์/);
    const faq = ld(html).find((x) => x['@type'] === 'FAQPage');
    assert.equal(faq.mainEntity.length, 5);
    assert.equal(faq.mainEntity[0].name, 'สมัครอบรมต้องใช้เอกสารอะไรบ้าง');
    assert.match(html, /<details class="faq"><summary>สมัครอบรมต้องใช้เอกสารอะไรบ้าง<\/summary>/);
  });

  test('แก้ข้อความหน้าแรกและคำถามที่พบบ่อยแล้ว meta, JSON-LD และหน้าแรกเปลี่ยนตาม ข้อความเป็นตัวอักษรธรรมดา', async () => {
    const sa = await s.adminClient();
    const faq = [{ q: 'ต้องเตรียมอะไร <b>', a: 'บัตรประชาชน\nและปากกา </script><script>alert(1)</script>' }, { q: 'เรียนกี่วัน', a: '2 วัน & 1 คืน "ครบ"' }];
    const r = await sa.put('/api/v1/admin/brand', { heroTitle: 'อบรมความปลอดภัยในโรงงาน', heroText: 'สองวัน\nได้ใบประกาศ', seoDescription: 'สมัครอบรมความปลอดภัยในโรงงานออนไลน์ เลือกรุ่น แนบเอกสาร และรับใบประกาศ', courseName: 'หลักสูตรความปลอดภัย', faq });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data.values.faq, faq);
    const html = (await page('/')).text;
    assert.match(html, /<title>อบรมความปลอดภัยในโรงงาน \| /);
    for (const n of ['description', 'og:description', 'twitter:description']) assert.equal(metas(html, n), 'สมัครอบรมความปลอดภัยในโรงงานออนไลน์ เลือกรุ่น แนบเอกสาร และรับใบประกาศ', n);
    assert.equal(metas(html, 'og:title'), 'อบรมความปลอดภัยในโรงงาน');
    assert.match(html, /<p class="course">สองวัน\nได้ใบประกาศ<\/p>/);
    assert.doesNotMatch(html, /ต้องเตรียมอะไร <b>|<script>alert/, 'ข้อความต้องไม่กลายเป็น HTML');
    assert.match(html, /<summary>ต้องเตรียมอะไร &#60;b&#62;<\/summary>/);
    const graph = ld(html);
    for (const t of ['Organization', 'WebSite', 'WebPage', 'Course', 'FAQPage']) assert.ok(graph.some((x) => x['@type'] === t), t);
    assert.equal(graph.find((x) => x['@type'] === 'Course').name, 'หลักสูตรความปลอดภัย');
    assert.equal(graph.find((x) => x['@type'] === 'WebPage').description, 'สมัครอบรมความปลอดภัยในโรงงานออนไลน์ เลือกรุ่น แนบเอกสาร และรับใบประกาศ');
    assert.deepEqual(graph.find((x) => x['@type'] === 'FAQPage').mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), faq.map((f) => [f.q, f.a]));
    // ลำดับที่หน้าแรกตรงกับที่ตั้ง
    assert.ok(html.indexOf('เรียนกี่วัน') > html.indexOf('ต้องเตรียมอะไร'));

    // ไม่มีคำถาม: ซ่อนทั้งส่วนและไม่ใส่ FAQPage ส่วนคำอธิบายใต้หัวข้อว่างได้
    assert.equal((await sa.put('/api/v1/admin/brand', { faq: [], heroText: '' })).status, 200);
    const empty = (await page('/')).text;
    assert.doesNotMatch(empty, /faqTitle|class="course"/);
    assert.ok(!ld(empty).some((x) => x['@type'] === 'FAQPage'));
    await sa.put('/api/v1/admin/brand', { heroTitle: 'สมัครอบรมผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร ออนไลน์', heroText: 'หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร', seoDescription: 'ลงทะเบียนอบรมหลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตรออนไลน์ เลือกมหาวิทยาลัยและรุ่น แนบเอกสาร ติดตามสถานะ และรับใบประกาศนียบัตรดิจิทัล', courseName: 'หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร' });
    const view = (await sa.get('/api/v1/admin/brand')).body.data;
    assert.equal(view.defaults.faq.length, 5, 'คืนค่าเดิมได้จากค่าตั้งต้น');
    await sa.put('/api/v1/admin/brand', { faq: view.defaults.faq });
  });

  test('ตรวจความยาวและจำนวนคำถาม พร้อมบอกช่องที่ผิด', async () => {
    const sa = await s.adminClient();
    const cases = [
      [{ heroTitle: 'ก'.repeat(121) }, 'heroTitle'], [{ heroText: 'ก'.repeat(301) }, 'heroText'], [{ seoDescription: 'ก'.repeat(161) }, 'seoDescription'],
      [{ faq: Array.from({ length: 21 }, () => ({ q: 'ก', a: 'ข' })) }, 'faq'], [{ faq: [{ q: 'ก'.repeat(201), a: 'ข' }] }, 'faq.0.q'], [{ faq: [{ q: 'ก', a: 'ข'.repeat(1001) }] }, 'faq.0.a'], [{ faq: [{ q: '', a: 'ข' }] }, 'faq.0.q'],
    ];
    for (const [body, field] of cases) {
      const r = await sa.put('/api/v1/admin/brand', body);
      assert.equal(r.status, 400, field);
      assert.equal(r.body.meta.errors[0].field, field);
    }
    // 20 ข้อยาวสุดเป็นภาษาไทยต้องบันทึกได้ (เกิน 64 KB ของ TEXT)
    const big = Array.from({ length: 20 }, (_, i) => ({ q: `${i}`.padEnd(200, 'ก'), a: 'ข'.repeat(1000) }));
    assert.equal((await sa.put('/api/v1/admin/brand', { faq: big })).status, 200);
    assert.equal(ld((await page('/')).text).find((x) => x['@type'] === 'FAQPage').mainEntity.length, 20);
    const { DEFAULTS } = await import('../src/config/brandDefaults.js');
    await sa.put('/api/v1/admin/brand', { faq: DEFAULTS.legacy.faq });
  });
});
