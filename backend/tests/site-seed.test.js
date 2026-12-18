import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startStack } from './helpers.js';

let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const A = '/api/v1/admin';
const DOC_TITLE = 'เอกสารประกอบการอบรม หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร';
const PAGES = ['/about.html', '/course.html', '/steps.html', '/network.html'];
const get = async (p) => { const r = await fetch(s.base + p); return { status: r.status, text: await r.text() }; };
const menu = (html) => [...html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const setting = async (k) => (await s.query('SELECT setting_value v FROM system_settings WHERE setting_key = :k', { k }))[0]?.v;
const pages = async () => Object.fromEntries((await s.query('SELECT page_key k, content_json j FROM site_pages')).map((r) => [r.k, JSON.parse(r.j)]));
async function reseed() {
  const { seed } = await import('../src/utils/migrator.js');
  const { forgetSite } = await import('../src/services/siteService.js');
  await seed();
  forgetSite();
}

describe('เนื้อหาเว็บตั้งต้น', () => {
  test('หลายโปรเซสเริ่มพร้อมกัน seed ไม่ชนกัน (ใช้ล็อกเดียวกับ migrate)', async () => {
    const { seed } = await import('../src/utils/migrator.js');
    await Promise.all(Array.from({ length: 4 }, () => seed()));
  });

  test('ชุดติดตั้งใหม่: ไม่มีเนื้อหาของมูลนิธิ ไม่มีภาพ และหน้าเนื้อหาไม่อยู่ในเมนู', async () => {
    await reseed();
    assert.equal(await setting('site_seeded'), undefined);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), 0);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_pages'))[0].n), 0);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_documents'))[0].n), 0, 'ไม่มีเอกสารอบรมของมูลนิธิ');
    assert.deepEqual(menu((await get('/')).text), ['/']);
    assert.doesNotMatch((await get('/')).text, /org-logos|logo-coop/, 'ลูกค้ารายอื่นไม่เห็นโลโก้ของมูลนิธิ');
    for (const p of PAGES) assert.equal((await get(p)).status, 404, p);
  });

  test('ระบบเดิม: ได้ทุกหน้า ภาพครบ หัวข้อแบนเนอร์เดิมไม่หาย และลิงก์ LINE เมื่อยังว่าง', async () => {
    await s.query("UPDATE system_settings SET setting_value = '1' WHERE setting_key = 'brand_legacy'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_hero_title', 'หัวข้อที่ Admin เคยตั้ง') ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
    await s.query("DELETE FROM system_settings WHERE setting_key = 'contact_line_url'");
    await reseed();

    assert.equal(await setting('site_seeded'), '1');
    assert.equal(await setting('contact_line_url'), 'https://lin.ee/ynr6r8G');
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), 16);
    const p = await pages();
    assert.deepEqual(Object.keys(p).sort(), ['about', 'course', 'footer', 'home', 'network', 'steps']);
    const h = p.home.sections;
    assert.equal(h.hero.title, 'หัวข้อที่ Admin เคยตั้ง');
    assert.ok(h.hero.text, 'ข้อความรองที่ไม่เคยตั้งใช้ของเอกสารลูกค้า');
    assert.equal(h.hero.images.length, 6);
    assert.match(h.hero.images[0].alt, /Online Plus\+\+/, 'ภาพแบนเนอร์ Online Plus++ เป็นภาพแรก');
    assert.equal(h.path.cards.length, 3);
    assert.equal(h.sessions.fee, 'ค่าลงทะเบียน 1,000 บาท');
    assert.match(h.schedule.image.alt, /รุ่นที่ 1.*รุ่นที่ 2.*รุ่นที่ 3/, 'คำอธิบายภาพบอกวันเปิดรับสมัคร 3 รุ่น');
    assert.equal(p.about.sections.mission.items.length, 5);
    const c = p.course.sections;
    assert.match(c.intro.org, /^จัดโดย /);
    assert.equal(c.why.items.length, 2);
    assert.deepEqual(c.highlights.items.map((x) => x.title), ['ครบจบในที่เดียว', 'เนื้อหาเชื่อถือได้', 'มีอาจารย์เป็นพี่เลี้ยง', 'ยืดหยุ่นสูงสุด']);
    assert.equal(c.format.cards.length, 2);
    assert.ok(c.format.cards.every((x) => x.image), 'การ์ดรูปแบบมีภาพ');
    assert.equal(c.format.image, null, 'ภาพรูปแบบเดิมเอาออก');
    assert.equal(c.structure.items.length, 2);
    assert.equal(c.topics.rows.length, 14, 'บทนำ + 13 หัวข้อ');
    assert.equal(c.topics.rows[0].topic, 'บทนำ: แนะนำหลักสูตร');
    assert.match(c.topics.rows[9].topic, /พ\.ศ\. 2535/);
    assert.equal(c.topics.image, null, 'ไม่ใช้ภาพตาราง');
    assert.equal(c.access.steps.length, 5);
    assert.equal(c.access.images.length, 1);
    assert.deepEqual(p.steps.sections.steps.items.map((x) => x.title), ['กรอกแบบฟอร์ม', 'แนบเอกสาร', 'ติดตามสถานะ', 'เข้าอบรม', 'ติวและเสริมความรู้', 'สอบวัดผลและรับใบประกาศฯ']);
    assert.match(p.steps.sections.steps.items[3].note, /Pre-test 50 ข้อ/);
    assert.equal(p.steps.sections.steps.items.filter((x) => x.note).length, 1);
    assert.equal(h.how.subtitle, 'Online Training Registration Steps');
    assert.equal(p.network.sections.expertise.partners.length, 3);
    assert.equal(p.network.sections.posters.visible, true);
    assert.deepEqual(p.network.sections.posters.images, [h.schedule.image], 'หน้าเครือข่ายใช้โปสเตอร์ 2570 ภาพเดียวกับหน้าแรก');
    assert.ok(p.footer.sections.footer.org);
    assert.equal(p.footer.sections.footer.coordinator, 'คุณพงศ์ภัทร ศิริกุลปิยรัตน์');

    // ทุกภาพที่อ้างในเนื้อหามีอยู่จริงและเปิดได้
    const files = [...JSON.stringify(p).matchAll(/"file":"([0-9a-f]{8}\.webp)"/g)].map((m) => m[1]);
    assert.equal(new Set(files).size, 16);
    for (const f of new Set(files)) assert.equal((await fetch(`${s.base}/site/${f}`)).status, 200, f);

    const home = (await get('/')).text;
    assert.deepEqual(menu(home), ['/', ...PAGES]);
    const how = home.match(/<section aria-labelledby="howTitle">[\s\S]*?<\/section>/)[0];
    assert.equal((how.match(/<h3>/g) ?? []).length, 6, 'หน้าแรกแสดง 6 ขั้นชุดเดียวกับหน้าขั้นตอนการสมัคร');
    assert.match(how, /Online Training Registration Steps/);
    assert.match(home, /หัวข้อที่ Admin เคยตั้ง/);
    for (const x of PAGES) assert.equal((await get(x)).status, 200, x);
    const course = (await get('/course.html')).text;
    assert.match(course, /<p class="ask-who"><b>คุณพงศ์ภัทร ศิริกุลปิยรัตน์<\/b> \(มูลนิธิคลังสมองสหกรณ์ไทย\)<\/p>/);
    assert.match(course, /<th scope="col">จำนวนบท<\/th>/);
    assert.match(course, /<tfoot><tr><th scope="row" colspan="2">รวม<\/th><td class="num">43<\/td>/);
    assert.match((await get('/network.html')).text, /<section class="block" id="posters"><h2>กำหนดการอบรม ประจำปี 2570<\/h2>/);
    assert.match(home, /<section class="schedule" aria-labelledby="scheduleTitle"><h2 id="scheduleTitle">กำหนดการอบรม 2570<\/h2>/);
    assert.match(home, /<p class="fee pl">ค่าลงทะเบียน 1,000 บาท<\/p>/);

    // เอกสารอบรมตั้งต้น: แถบดาวน์โหลดขึ้นทันที โหลดได้เป็น PDF
    const docs = await s.query('SELECT id, title FROM site_documents');
    assert.deepEqual(docs.map((d) => d.title), [DOC_TITLE]);
    assert.match(home, /<div class="dl-bar">/);
    assert.match((await get('/downloads.html')).text, new RegExp(DOC_TITLE));
    const pdf = await fetch(`${s.base}/site/docs/${docs[0].id}`);
    assert.equal(pdf.status, 200);
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  });

  test('ภาพแบนเนอร์ Online Plus++: เครื่องที่ใส่เนื้อหาไว้ก่อนได้เป็นภาพแรกครั้งเดียว Admin เอาออกแล้วไม่กลับมา', async () => {
    const admin = await s.adminClient('admin');
    const cur = (await admin.get(`${A}/site/pages/home`)).body.data;
    const banner = cur.content.sections.hero.images[0];
    cur.content.sections.hero.images.shift();
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision: cur.revision, content: cur.content })).status, 200);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_banner_seeded'");

    await reseed();
    let imgs = (await pages()).home.sections.hero.images;
    assert.equal(imgs.length, 6);
    assert.deepEqual(imgs[0], banner);
    assert.match((await get('/')).text, new RegExp(`<img class="slide is-on" src="/site/${banner.file}"`));

    const again = (await admin.get(`${A}/site/pages/home`)).body.data;
    again.content.sections.hero.images.shift();
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision: again.revision, content: again.content })).status, 200);
    await reseed();
    imgs = (await pages()).home.sections.hero.images;
    assert.equal(imgs.length, 5, 'Admin เอาออกแล้วต้องไม่กลับมา');
    assert.notEqual(imgs[0].file, banner.file);
  });

  test('เอกสารอบรมตั้งต้น: เครื่องที่ใส่เนื้อหาไว้ก่อนได้เอกสารตอน migrate และ Admin ลบแล้วไม่กลับมา', async () => {
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_document_seeded'");
    await s.query('DELETE FROM site_documents');
    await reseed();
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_documents'))[0].n), 1, 'เครื่องที่ seed เนื้อหาแล้วก่อนมีฟีเจอร์นี้ได้เอกสารด้วย');
    await reseed();
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_documents'))[0].n), 1, 'รันซ้ำไม่เพิ่ม');

    const admin = await s.adminClient('admin');
    const [doc] = (await admin.get(`${A}/site/documents`)).body.data;
    assert.equal((await admin.request('DELETE', `${A}/site/documents/${doc.id}`)).status, 200);
    await reseed();
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_documents'))[0].n), 0, 'Admin ลบแล้วต้องไม่กลับมา');
  });

  test('อัปเดตรอบถัดไปไม่ทับเนื้อหาที่ Admin แก้ และไม่แตะลิงก์ LINE ที่มีค่าแล้ว', async () => {
    const admin = await s.adminClient('admin');
    const cur = (await admin.get(`${A}/site/pages/about`)).body.data;
    cur.content.sections.vision.text = 'วิสัยทัศน์ที่ Admin แก้';
    assert.equal((await admin.put(`${A}/site/pages/about`, { revision: cur.revision, content: cur.content })).status, 200);
    await s.query("UPDATE system_settings SET setting_value = 'https://line.me/R/ti/p/@example' WHERE setting_key = 'contact_line_url'");

    await reseed();
    assert.equal((await pages()).about.sections.vision.text, 'วิสัยทัศน์ที่ Admin แก้');
    assert.equal(await setting('contact_line_url'), 'https://line.me/R/ti/p/@example');

    // แม้ธงหายไป (เช่นกู้ฐานข้อมูลบางส่วน) หน้าที่มีอยู่แล้วก็ไม่ถูกทับ
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_seeded'");
    await reseed();
    assert.equal((await pages()).about.sections.vision.text, 'วิสัยทัศน์ที่ Admin แก้');
    assert.equal(await setting('contact_line_url'), 'https://line.me/R/ti/p/@example');
  });

  test('npm run site:seed ใส่เนื้อหาให้เครื่องของมูลนิธิที่ brand_legacy เป็น 0 ได้ ครั้งเดียว', async () => {
    await s.query("DELETE FROM system_settings WHERE setting_key IN ('site_seeded', 'brand_hero_title')");
    await s.query('DELETE FROM site_pages');
    await s.query('DELETE FROM site_assets');
    await s.query("UPDATE system_settings SET setting_value = '0' WHERE setting_key = 'brand_legacy'");
    await reseed();
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_pages'))[0].n), 0, 'migrate ไม่ใส่ให้ชุดติดตั้งใหม่');
    const { seedSiteContent } = await import('../src/utils/migrator.js');
    const { forgetSite } = await import('../src/services/siteService.js');
    assert.equal(await seedSiteContent(), true);
    forgetSite();
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), 16);
    assert.deepEqual(menu((await get('/')).text), ['/', ...PAGES]);
    const head = (await get('/')).text.match(/<header class="site-head"[\s\S]*?<\/header>/)[0];
    assert.match(head, /<span class="org-logos">.*logo-coop\.webp.*logo-doa-official\.webp/, 'เครื่องของมูลนิธิที่ brand_legacy เป็น 0 ก็เห็นโลโก้หน่วยงานบนแถบเมนู');
    assert.match((await get('/')).text.match(/<footer[\s\S]*?<\/footer>/)[0], /org-logos.*logo-doa-official\.webp/);
    // ตราแบบทางการใช้ชื่อไฟล์ใหม่ (เบราว์เซอร์จำไฟล์ภาพไว้ 1 สัปดาห์) และไฟล์ตราสีเขียวเดิมไม่อยู่แล้ว
    assert.equal((await fetch(`${s.base}/assets/images/logo-doa-official.webp`)).status, 200);
    assert.equal((await fetch(`${s.base}/assets/images/logo-doa.webp`)).status, 404);
    assert.equal(await seedSiteContent(), false, 'รันซ้ำไม่ทำอะไร');
  });

  test('หน้ารู้จักมูลนิธิ: โลโก้ในหมวดแนะนำไม่เอียง และหมวดเป้าหมายใช้ไอคอนเป้า', async () => {
    const css = await (await fetch(`${s.base}/assets/css/public.css`)).text();
    const rules = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').some((x) => x.trim() === sel)).map((m) => m[2]).join(';');
    assert.doesNotMatch(rules('.page-about #intro .fig'), /rotate/);
    assert.match(rules('.page-about #goal>h2::before'), /content:"\\f1de"/, 'bi-bullseye');
    assert.doesNotMatch(rules('.page-about #mission>h2::before'), /\\f1de/, 'พันธกิจไม่ใช้ไอคอนซ้ำกับเป้าหมาย');
  });
});
