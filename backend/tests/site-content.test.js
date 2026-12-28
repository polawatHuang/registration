import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startStack } from './helpers.js';

const A = '/api/v1/admin';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const page = async (p) => (await fetch(s.base + p)).text();
const meta = (html, n) => html.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`))?.[1];
const home = (over = {}) => ({
  seo: '',
  sections: {
    hero: { visible: true, title: '', text: '', button: '', ...over.hero },
    path: { visible: true, title: '', intro: '', subtitle: '', cards: [], ...over.path },
    sessions: { visible: true, title: '', fee: '', ...over.sessions },
  },
  ...(over.seo !== undefined ? { seo: over.seo } : {}),
});

describe('เนื้อหาเว็บ: ก่อนมีเนื้อหา', () => {
  // ต้องรันก่อนชุดอื่น ซึ่งบันทึกเนื้อหาหน้าแรกแล้ว
  test('ยังไม่มีเนื้อหา หน้าแรกใช้หัวข้อและข้อความจากแบรนด์ตามเดิม', async () => {
    const sa = await s.adminClient();
    const r = await sa.get(`${A}/site/pages/home`);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.revision, 0);
    assert.equal(r.body.data.content.sections.hero.visible, true);
    assert.equal(r.body.data.content.sections.path.cards.length, 0);
    const { getBrand } = await import('../src/services/brandService.js');
    const brand = await getBrand();
    const html = await page('/');
    assert.match(html, new RegExp(`<title>${brand.heroTitle} \\|`));
    assert.equal(meta(html, 'description'), brand.seoDescription);
    assert.match(html, /<a class="btn [^"]*" href="\/apply\.html"/);
    assert.doesNotMatch(html, /id="openBox"/, 'หน้าแรกไม่มีการ์ดรุ่น');
    assert.match(await page('/apply.html'), /id="openBox"/, 'หน้าสมัครยังมีรายการรุ่น');
  });
});

describe('เนื้อหาเว็บ: สิทธิ์', () => {
  test('Admin และ Super Admin แก้ได้ บทบาทอื่นได้ 403', async () => {
    for (const role of ['training_staff', 'attendance_staff']) {
      const c = await s.adminClient(role);
      assert.equal((await c.get(`${A}/site/pages/home`)).status, 403, role);
      assert.equal((await c.put(`${A}/site/pages/home`, { revision: 0, content: home() })).status, 403, role);
    }
    const admin = await s.adminClient('admin');
    assert.equal((await admin.get(`${A}/site/pages/home`)).status, 200);
    assert.ok(admin.admin, 'admin');
    const me = (await admin.get(`${A}/auth/me`)).body.data;
    assert.ok(me.permissions.includes('site.manage'));
    assert.equal((await admin.get(`${A}/site/pages/nope`)).status, 404);
  });
});

describe('เนื้อหาเว็บ: หน้าแรกและท้ายเว็บ', () => {
  test('บันทึกแล้วหน้าแรกเปลี่ยนทันที ข้อความแสดงเป็นตัวอักษรและขึ้นบรรทัดใหม่ได้', async () => {
    const admin = await s.adminClient('admin');
    const evil = 'อบรมออนไลน์ <script>alert(1)</script>';
    const content = home({
      seo: 'คำอธิบายหน้าแรกสำหรับ Google',
      hero: { title: evil, text: 'บรรทัดแรก\nบรรทัดสอง', button: 'สมัครเลย' },
      path: { title: 'เส้นทางสู่ร้านค้าคุณภาพ', intro: 'คำนำ', subtitle: 'แนวทางพัฒนา', cards: [{ title: 'ร้านค้าคุณภาพ', text: 'การ์ดหนึ่ง' }, { title: 'ที่ปรึกษา', text: 'การ์ดสอง' }] },
      sessions: { title: 'รุ่นที่เปิดรับ 2570', fee: 'ค่าอบรม 1,000 บาท' },
    });
    const r = await admin.put(`${A}/site/pages/home`, { revision: 0, content });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.revision, 1);

    const html = await page('/');
    assert.ok(!html.includes('<script>alert(1)'), 'ห้ามมีสคริปต์จากเนื้อหา');
    assert.match(html, /<h1[^>]*>อบรมออนไลน์ &#60;script&#62;/);
    assert.match(html, /<title>อบรมออนไลน์ &#60;script&#62;alert\(1\)&#60;\/script&#62; \|/);
    assert.equal(meta(html, 'description'), 'คำอธิบายหน้าแรกสำหรับ Google');
    assert.equal(meta(html, 'og:description'), 'คำอธิบายหน้าแรกสำหรับ Google');
    assert.match(html, /บรรทัดแรก\nบรรทัดสอง/);
    assert.match(html, /href="\/apply\.html"[^>]*>[^<]*(?:<[^>]+>)*[^<]*สมัครเลย/);
    assert.ok(html.indexOf('ร้านค้าคุณภาพ') < html.indexOf('ที่ปรึกษา'), 'การ์ดเรียงตามลำดับที่ตั้ง');
    assert.match(html, /<h2[^>]*>เส้นทางสู่ร้านค้าคุณภาพ<\/h2>/);
    assert.doesNotMatch(html, /รุ่นที่เปิดรับ 2570|ค่าอบรม 1,000 บาท|ยังไม่เปิดรับสมัคร ติดตามได้ทาง LINE/);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    assert.equal(ld.find((x) => x['@type'] === 'WebPage').description, 'คำอธิบายหน้าแรกสำหรับ Google');
  });

  test('หมวดที่ซ่อนหรือว่างไม่แสดงหัวข้อค้าง', async () => {
    const admin = await s.adminClient('admin');
    const { revision } = (await admin.get(`${A}/site/pages/home`)).body.data;
    const r = await admin.put(`${A}/site/pages/home`, { revision, content: home({ hero: { title: 'หัวข้อ' }, path: { visible: true }, sessions: { visible: false } }) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const html = await page('/');
    assert.doesNotMatch(html, /id="openBox"/, 'ซ่อนหมวดรุ่นที่เปิดรับ');
    assert.doesNotMatch(html, /class="path"/, 'หมวดการ์ดว่างไม่แสดง');
    assert.match(html, /<h1[^>]*>หัวข้อ<\/h1>/);
  });

  test('ข้อมูลผิดเงื่อนไขไม่บันทึกและบอกช่องที่ผิด', async () => {
    const admin = await s.adminClient('admin');
    const { revision } = (await admin.get(`${A}/site/pages/home`)).body.data;
    const long = await admin.put(`${A}/site/pages/home`, { revision, content: home({ hero: { title: 'ก'.repeat(121) } }) });
    assert.equal(long.status, 400);
    assert.deepEqual(long.body.meta.errors.map((e) => e.field), ['content.sections.hero.title']);
    assert.match(long.body.meta.errors[0].message, /ไม่เกิน 120/);
    const many = await admin.put(`${A}/site/pages/home`, { revision, content: home({ path: { cards: Array.from({ length: 7 }, (_, i) => ({ title: `การ์ด ${i}`, text: '' })) } }) });
    assert.equal(many.status, 400);
    assert.match(many.body.meta.errors[0].message, /ไม่เกิน 6/);
    const blank = await admin.put(`${A}/site/pages/home`, { revision, content: home({ path: { cards: [{ title: ' ', text: 'x' }] } }) });
    assert.equal(blank.status, 400);
    assert.equal(blank.body.meta.errors[0].field, 'content.sections.path.cards.0.title');
    const extra = await admin.put(`${A}/site/pages/home`, { revision, content: { ...home(), html: '<b>' } });
    assert.equal(extra.status, 400);
    assert.equal((await admin.get(`${A}/site/pages/home`)).body.data.revision, revision, 'ไม่มีการบันทึก');
  });

  test('บันทึกจากข้อมูลเก่าได้ 409 ไม่ทับงานของอีกคน', async () => {
    const a = await s.adminClient('admin');
    const b = await s.adminClient();
    const { revision } = (await a.get(`${A}/site/pages/home`)).body.data;
    assert.equal((await a.put(`${A}/site/pages/home`, { revision, content: home({ hero: { title: 'ของคนแรก' } }) })).status, 200);
    const late = await b.put(`${A}/site/pages/home`, { revision, content: home({ hero: { title: 'ของคนที่สอง' } }) });
    assert.equal(late.status, 409);
    assert.equal(late.body.message, 'มีคนแก้หน้านี้ไปแล้ว โหลดหน้าใหม่ก่อนบันทึก');
    assert.match(await page('/'), /ของคนแรก/);
  });

  test('ทุกการบันทึกเขียน Audit พร้อมชื่อหมวดที่เปลี่ยน ไม่เก็บข้อความ', async () => {
    const admin = await s.adminClient('admin');
    const { revision, content } = (await admin.get(`${A}/site/pages/home`)).body.data;
    content.sections.sessions.fee = 'ค่าอบรมลับเฉพาะ';
    content.seo = 'คำอธิบายใหม่';
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision, content })).status, 200);
    const [log] = await s.query("SELECT admin_id a, entity_id e, metadata_json m FROM admin_audit_logs WHERE action = 'site.page.update' ORDER BY id DESC LIMIT 1");
    assert.equal(log.a, admin.admin.id);
    assert.equal(log.e, 'home');
    const m = typeof log.m === 'string' ? JSON.parse(log.m) : log.m;
    assert.deepEqual(m.sections.sort(), ['seo', 'sessions']);
    assert.ok(!JSON.stringify(m).includes('ค่าอบรมลับเฉพาะ'));
  });

  test('ท้ายเว็บแสดงชื่อและที่อยู่หน่วยงานทุกหน้า', async () => {
    const admin = await s.adminClient('admin');
    const content = { sections: { footer: { visible: true, org: 'มูลนิธิทดสอบ', address: 'อาคารทดสอบ ชั้น 8\nกรุงเทพมหานคร 10900' } } };
    assert.equal((await admin.put(`${A}/site/pages/footer`, { revision: 0, content })).status, 200);
    for (const p of ['/', '/apply.html', '/tracking.html']) {
      const foot = (await page(p)).match(/<footer class="foot" id="foot">[\s\S]*?<\/footer>/)[0];
      assert.match(foot, /มูลนิธิทดสอบ/, p);
      assert.match(foot, /อาคารทดสอบ ชั้น 8\nกรุงเทพมหานคร 10900/, p);
    }
    content.sections.footer.visible = false;
    assert.equal((await admin.put(`${A}/site/pages/footer`, { revision: 1, content })).status, 200);
    assert.doesNotMatch(await page('/'), /มูลนิธิทดสอบ/);
  });
});
