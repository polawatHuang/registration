import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { startStack } from './helpers.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const A = '/api/v1/admin';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const page = async (p) => { const r = await fetch(s.base + p); return { status: r.status, text: await r.text() }; };
const PUBLIC = ['/', '/apply.html', '/tracking.html', '/me.html', '/policy.html', '/privacy.html', '/certificate.html', '/404.html'];

describe('เว็บไซต์โครงการ: หน้าแรกและหน้าฟอร์ม', () => {
  test('/ เป็นหน้าแรกที่มีปุ่มสมัครไป /apply.html ส่วนฟอร์มย้ายไป /apply.html', async () => {
    const home = await page('/');
    assert.equal(home.status, 200);
    assert.doesNotMatch(home.text, /<form id="form"/, 'หน้าแรกไม่มีฟอร์มแล้ว');
    assert.match(home.text, /<a class="btn [^"]*" href="\/apply\.html"[^>]*>[^<]*(?:<[^>]+>[^<]*)*สมัครเข้ารับการอบรม/);
    assert.match(home.text, /id="openBox"/, 'มีที่แสดงรุ่นที่เปิดรับ');
    assert.match(home.text, /ยังไม่เปิดรับสมัคร ติดตามได้ทาง LINE/, 'มีข้อความเมื่อไม่มีรุ่นเปิด');
    assert.match(home.text, /rel="canonical" href="[^"]+\/"/);

    const apply = await page('/apply.html');
    assert.equal(apply.status, 200);
    assert.match(apply.text, /<form id="form"/);
    assert.match(apply.text, /<script type="module" src="\/assets\/js\/form\.js"><\/script>/);
    assert.match(apply.text, /rel="canonical" href="[^"]+\/apply\.html"/);
    assert.match(apply.text, /id="openBox"/, 'ฟอร์มยังแสดงรุ่นที่เปิดรับ');
  });

  test('คำถามที่พบบ่อยและ FAQPage ไม่อยู่ในหน้าฟอร์ม', async () => {
    const apply = (await page('/apply.html')).text;
    assert.doesNotMatch(apply, /class="faq"|FAQPage/);
    const home = (await page('/')).text;
    assert.match(home, /<summary>สมัครอบรมต้องใช้เอกสารอะไรบ้าง<\/summary>/, 'หน้าขั้นตอนยังไม่เปิด คำถามอยู่หน้าแรก');
    assert.match(home, /"FAQPage"/);
  });

  test('sitemap มีหน้าฟอร์ม และการสมัครผ่านหน้าใหม่ยังใช้ API เดิม', async () => {
    assert.match((await page('/sitemap.xml')).text, /<loc>[^<]+\/apply\.html<\/loc>/);
    const sessionId = await s.newSession();
    const r = await s.apply({ sessionId });
    assert.ok(r.status === 200 || r.status === 201, JSON.stringify(r.body));
  });
});

describe('เว็บไซต์โครงการ: เมนูบนและท้ายเว็บชุดเดียว', () => {
  test('ทุกหน้าของผู้สมัครมีเมนูบนและท้ายเว็บที่เซิร์ฟเวอร์แทรก', async () => {
    for (const p of PUBLIC) {
      const { text } = await page(p);
      assert.ok(!text.includes('{{'), `${p} มี token ค้าง`);
      const head = text.match(/<header class="site-head"[\s\S]*?<\/header>/)?.[0];
      assert.ok(head, `${p} ต้องมีเมนูบน`);
      assert.match(head, /<nav [^>]*id="siteNav"[^>]*aria-label="เมนูหลัก"/, p);
      assert.match(head, /<a href="\/"[^>]*>หน้าแรก<small lang="en" aria-hidden="true">HOME<\/small><\/a>/, p);
      assert.match(head, /<button [^>]*class="menu-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="siteNav"/, p);
      assert.match(head, /<a [^>]*href="\/me\.html"[^>]*>[\s\S]*?เข้าสู่ระบบ/, p);
      const foot = text.match(/<footer class="foot" id="foot">[\s\S]*?<\/footer>/)?.[0];
      assert.ok(foot, `${p} ต้องมีท้ายเว็บ`);
      for (const href of ['/apply.html', '/tracking.html', '/privacy.html', '/policy.html']) assert.ok(foot.includes(`href="${href}"`), `${p} ท้ายเว็บไม่มี ${href}`);
      assert.match(foot, /id="footContact"/, p);
      assert.equal((text.match(/class="site-head"/g) ?? []).length, 1, `${p} มีเมนูซ้ำ`);
    }
  });

  test('เมนูของหน้าปัจจุบันมี aria-current และหน้าอื่นไม่มี', async () => {
    const home = (await page('/')).text.match(/<header class="site-head"[\s\S]*?<\/header>/)[0];
    assert.match(home, /<a href="\/" aria-current="page">หน้าแรก<small lang="en" aria-hidden="true">HOME<\/small><\/a>/);
    for (const p of ['/apply.html', '/tracking.html']) {
      const head = (await page(p)).text.match(/<header class="site-head"[\s\S]*?<\/header>/)[0];
      assert.doesNotMatch(head, /aria-current/, p);
    }
  });

  test('ไม่มีโค้ดหน้าเว็บสร้างเมนูบนเอง และปุ่มสมัครในหน้าเว็บชี้หน้าฟอร์ม', async () => {
    const dir = path.join(ROOT, 'frontend/assets/js');
    for (const f of await fs.readdir(dir)) {
      const src = await fs.readFile(path.join(dir, f), 'utf8');
      assert.doesNotMatch(src, /href: '\/'/, `${f} มีลิงก์ไป / (ปุ่มสมัครต้องชี้ /apply.html)`);
    }
    assert.match(await fs.readFile(path.join(ROOT, 'backend/views/404.html'), 'utf8'), /href="\/apply\.html"/);
  });
});

describe('เว็บไซต์โครงการ: ลิงก์สมัครจาก LINE และอีเมล', () => {
  const rootLinks = (obj) => JSON.stringify(obj).match(new RegExp(`"${s.base.replace(/[.]/g, '\\.')}/(?:\\?[^"]*)?"`, 'g')) ?? [];

  test('ข้อความต้อนรับและปุ่มลัดใน LINE ชี้ /apply.html ไม่ชี้ /', async () => {
    const { welcome, contactMessage } = await import('../src/services/chatTemplates.js');
    const { getBrand } = await import('../src/services/brandService.js');
    const flex = welcome('ทดสอบ', {}, await getBrand());
    assert.deepEqual(rootLinks(flex), []);
    // ปุ่มลิงก์มีเฉพาะเมื่อ APP_URL เป็น https (ชุดทดสอบเป็น http) จึงตรวจจากซอร์สว่าปุ่มสมัครชี้หน้าฟอร์ม
    const src = await fs.readFile(path.join(ROOT, 'backend/src/services/chatTemplates.js'), 'utf8');
    assert.doesNotMatch(src, /(?:uri|button)\('[^']+', '\/'/, 'ปุ่มใน LINE ห้ามชี้ /');
    assert.match(src, /uri\('สมัครอบรม', '\/apply\.html'\)/);
    assert.match(src, /button\('สมัครอบรม', '\/apply\.html'/);
    assert.deepEqual(rootLinks(contactMessage({}, false)), []);
  });

  test('ปุ่มของการแจ้งเตือนทุกชนิดไม่ชี้ /', async () => {
    const types = await import('../src/config/notificationTypes.js');
    for (const p of JSON.stringify(types).match(/"path":"[^"]*"/g) ?? []) assert.notEqual(p, '"path":"/"');
  });

  test('Rich Menu ปุ่มสมัครชี้ /apply.html และเตือนเมื่อเมนูที่เผยแพร่ไว้ยังชี้ /', async () => {
    const admin = await s.adminClient('admin');
    const sa = await s.adminClient();
    // เมนูที่เผยแพร่ก่อนอัปเดต ไม่มี applyPath
    await s.query("REPLACE INTO system_settings (setting_key, setting_value) VALUES ('line_rich_menu_json', :v)", { v: JSON.stringify({ id: 'old-menu', at: new Date().toISOString(), chatBarText: 'เมนู' }) });
    let st = (await admin.get(`${A}/line/state`)).body.data;
    assert.equal(st.menuOutdated, true);
    let item = (await sa.get(`${A}/system`)).body.data.items.find((i) => i.key === 'richMenu');
    assert.equal(item.ok, false);
    assert.match(item.hint, /เผยแพร่ Rich Menu ใหม่ เพื่อให้ปุ่มสมัครไปที่ฟอร์ม/);

    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500)]);
    const f = new FormData(); f.append('chatBarText', 'เมนู'); f.append('image', new Blob([jpg]), 'm.jpg');
    const r = await admin.request('POST', `${A}/line/rich-menu`, { form: f });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const menu = s.line.rich.menus.get(s.line.rich.default);
    assert.equal(menu.areas[0].action.uri, `${s.base}/apply.html`);
    st = (await admin.get(`${A}/line/state`)).body.data;
    assert.equal(st.menuOutdated, false);
    item = (await sa.get(`${A}/system`)).body.data.items.find((i) => i.key === 'richMenu');
    assert.equal(item.ok, true);
  });

  test('เข้าสู่ระบบ LINE จากหน้าฟอร์มแล้วกลับมาหน้าฟอร์ม', async () => {
    const r = await fetch(`${s.base}/api/v1/auth/line/start?returnTo=/apply.html`, { redirect: 'manual' });
    assert.equal(r.status, 302);
    const [row] = await s.query('SELECT return_to r FROM line_login_states ORDER BY expires_at DESC LIMIT 1');
    assert.equal(row.r, '/apply.html');
  });
});

describe('nginx ของ Plesk ส่งไฟล์ใน Document root (frontend) เอง', () => {
  test('frontend ไม่มีไฟล์ต้นแบบหน้าเว็บ ทุกหน้าจึงมาจาก Node ที่เติม token แล้ว และ Node ตั้งแคชแทน .htaccess', async () => {
    // ไฟล์ใน assets เป็นไฟล์ static จริง (เช่น licenses.txt) ไม่ใช่หน้าที่มี token
    const left = (await fs.readdir(path.join(ROOT, 'frontend'), { recursive: true })).filter((p) => /\.(html|xml|txt|webmanifest)$/.test(p) && !p.startsWith('assets'));
    assert.deepEqual(left, [], 'ไฟล์ต้นแบบหน้าเว็บอยู่ที่ backend/views');
    const cc = async (p) => (await fetch(s.base + p)).headers.get('cache-control');
    assert.equal(await cc('/assets/js/home.js'), 'no-cache');
    assert.equal(await cc('/assets/css/public.css'), 'no-cache');
    assert.equal(await cc('/assets/fonts/prompt-thai-400.woff2'), 'public, max-age=604800');
    for (const p of ['/', '/index.html', '/index', '/apply.html', '/admin/login.html', '/sitemap.xml', '/robots.txt', '/site.webmanifest']) {
      const r = await page(p);
      assert.equal(r.status, 200, p);
      assert.doesNotMatch(r.text, /\{\{/, p);
    }
  });
});
