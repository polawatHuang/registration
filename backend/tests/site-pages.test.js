import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startStack } from './helpers.js';

const A = '/api/v1/admin';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

let n = 0;
const webp = (w, h) => { const b = Buffer.alloc(48); b.write('RIFF', 0, 'latin1'); b.write('WEBP', 8, 'latin1'); b.write('VP8X', 12, 'latin1'); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); b.writeUInt32BE(++n, 40); return b; };
const upload = async (c) => { const fd = new FormData(); fd.append('file', new Blob([webp(1200, 800)]), 'a.webp'); return (await c.request('POST', `${A}/site/assets`, { form: fd })).body.data.file; };
const get = async (p) => { const r = await fetch(s.base + p); return { status: r.status, text: await r.text() }; };
const ld = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const menu = (html) => [...html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
async function save(admin, key, content) {
  const cur = (await admin.get(`${A}/site/pages/${key}`)).body.data;
  return admin.put(`${A}/site/pages/${key}`, { revision: cur.revision, content: typeof content === 'function' ? content(cur.content) : content });
}
const h2s = (html) => [...html.matchAll(/<section class="block" id="(\w+)"><h2>(.*?)<\/h2>/g)].map((m) => m[1]);

describe('หน้าเนื้อหา: ก่อนมีเนื้อหา', () => {
  test('หน้าที่ยังไม่มีหมวดแสดง ไม่อยู่ในเมนู sitemap และเปิดตรงได้ 404', async () => {
    for (const p of ['/about.html', '/course.html', '/steps.html', '/network.html', '/about']) {
      const r = await get(p);
      assert.equal(r.status, 404, p);
      assert.doesNotMatch(r.text, /\{\{/, 'ไม่ส่งไฟล์ต้นแบบที่ยังมี token');
    }
    assert.deepEqual(menu((await get('/')).text), ['/']);
    assert.doesNotMatch((await get('/sitemap.xml')).text, /about\.html|course\.html|steps\.html|network\.html/);
  });
});

describe('หน้าเนื้อหา: รู้จักมูลนิธิ และเครือข่าย', () => {
  test('บันทึกแล้วหน้าเปิดได้ อยู่ในเมนู sitemap หมวดเรียงตามลำดับ และหมวดว่าง/ซ่อนไม่แสดงหัวข้อ', async () => {
    const admin = await s.adminClient('admin');
    const logo = await upload(admin);
    const r = await save(admin, 'about', (c) => {
      c.seo = 'รู้จักมูลนิธิของเรา';
      Object.assign(c.sections.intro, { name: 'มูลนิธิทดสอบ', nameEn: 'Test Foundation', motto: 'ร่วมกันพัฒนา', image: { file: logo, alt: 'โลโก้มูลนิธิ' }, text: 'บรรทัดแรก\nบรรทัดสอง <script>' });
      Object.assign(c.sections.vision, { title: 'วิสัยทัศน์', text: '' }); // มีแต่หัวข้อ = ไม่แสดง
      Object.assign(c.sections.mission, { title: 'พันธกิจ', items: [{ title: 'ข้อหนึ่ง', text: 'ก' }, { title: 'ข้อสอง', text: '' }] });
      Object.assign(c.sections.goal, { visible: false, title: 'เป้าหมาย', text: 'ซ่อนไว้' });
      return c;
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const page = await get('/about.html');
    assert.equal(page.status, 200);
    assert.deepEqual(h2s(page.text), ['intro', 'mission']);
    assert.match(page.text, /<h1 class="page-title">รู้จักมูลนิธิ<\/h1>/);
    assert.match(page.text, /<h2>มูลนิธิทดสอบ<\/h2><p class="en">Test Foundation<\/p><p class="motto">ร่วมกันพัฒนา<\/p>/);
    assert.match(page.text, new RegExp(`<img src="/site/${logo}" width="1200" height="800" alt="โลโก้มูลนิธิ" loading="lazy">`));
    assert.match(page.text, /บรรทัดแรก\nบรรทัดสอง &#60;script&#62;/);
    assert.ok(page.text.indexOf('ข้อหนึ่ง') < page.text.indexOf('ข้อสอง'));
    assert.doesNotMatch(page.text, /วิสัยทัศน์|ซ่อนไว้/);
    assert.match(page.text, /<meta name="description" content="รู้จักมูลนิธิของเรา">/);
    assert.match(page.text, /<link rel="canonical" href="[^"]+\/about\.html">/);
    assert.match(page.text, /<a href="\/about\.html" aria-current="page">รู้จักมูลนิธิ<small lang="en" aria-hidden="true">ABOUT US<\/small><\/a>/);
    assert.deepEqual(menu((await get('/apply.html')).text), ['/', '/about.html']);
    assert.match((await get('/sitemap.xml')).text, /<loc>[^<]+\/about\.html<\/loc>/);
    const [audit] = await s.query("SELECT metadata_json m FROM admin_audit_logs WHERE action = 'site.page.update' AND entity_id = 'about' ORDER BY id DESC LIMIT 1");
    assert.ok(audit);
  });

  test('ภาพปกเต็มความกว้าง: หัวข้อ "รู้จักมูลนิธิ" อยู่บนภาพ ไม่มีภาพหรือซ่อนแล้วหัวข้ออยู่ที่เดิม', async () => {
    const admin = await s.adminClient('admin');
    const cover = await upload(admin);
    assert.equal((await save(admin, 'about', (c) => { c.sections.cover = { visible: true, image: { file: cover, alt: 'ทุ่งนา <ข้าว>' } }; return c; })).status, 200);
    let page = (await get('/about.html')).text;
    // ภาพปกอยู่นอก <main class="sheet"> จึงกว้างเต็มจอ หัวข้อหน้าย้ายเข้าไปในภาพ ไม่ซ้ำใน main
    assert.ok(page.includes(`<div class="page-cover"><img src="/site/${cover}" width="1200" height="800" alt="ทุ่งนา &#60;ข้าว&#62;" fetchpriority="high">`
      + '<div class="page-cover-body"><h1 class="page-title">รู้จักมูลนิธิ</h1></div></div>\n<main class="sheet content-page page-about">'), page.slice(page.indexOf('<body'), page.indexOf('<body') + 3000));
    assert.equal(page.match(/<h1/g).length, 1);

    await save(admin, 'about', (c) => { c.sections.cover.visible = false; return c; });
    page = (await get('/about.html')).text;
    assert.doesNotMatch(page, /page-cover/);
    assert.match(page, /<main class="sheet content-page page-about">\s*<div id="announce"><\/div>\s*<h1 class="page-title">รู้จักมูลนิธิ<\/h1>/);

    await save(admin, 'about', (c) => { c.sections.cover = { visible: true, image: null }; return c; });
    assert.doesNotMatch((await get('/about.html')).text, /page-cover/);
  });

  test('เครือข่าย: หน่วยงานพร้อมโลโก้ โปสเตอร์ไม่เกิน 4 ภาพ และซ่อนทุกหมวดแล้วหน้ากลับเป็น 404', async () => {
    const admin = await s.adminClient('admin');
    const [logo, poster] = [await upload(admin), await upload(admin)];
    const content = (c) => {
      Object.assign(c.sections.expertise, { title: 'ความเชี่ยวชาญของเรา', tagline: 'คำโปรย', partners: [{ name: 'หน่วยงาน ก', role: 'ผู้จัด', text: '', logo: { file: logo, alt: 'โลโก้ ก' } }, { name: 'หน่วยงาน ข', role: '', text: 'ข้อความ', logo: null }] });
      Object.assign(c.sections.posters, { title: 'ตารางรุ่น', images: [{ file: poster, alt: 'โปสเตอร์รุ่น 1' }] });
      return c;
    };
    assert.equal((await save(admin, 'network', content)).status, 200);
    const page = await get('/network.html');
    assert.deepEqual(h2s(page.text), ['expertise', 'posters']);
    assert.match(page.text, /<ul class="partners"><li><img class="logo" src="\/site\/[0-9a-f]{8}\.webp"[^>]*alt="โลโก้ ก" loading="lazy">/);
    const tooMany = await save(admin, 'network', (c) => { c.sections.posters.images = Array.from({ length: 5 }, () => ({ file: poster, alt: 'x' })); return c; });
    assert.equal(tooMany.body.meta.errors[0].field, 'content.sections.network'.replace('network', 'posters.images'));
    await save(admin, 'network', (c) => { for (const x of Object.values(c.sections)) x.visible = false; return c; });
    assert.equal((await get('/network.html')).status, 404);
    assert.ok(!menu((await get('/')).text).includes('/network.html'));
  });
});

describe('หน้าเนื้อหา: หลักสูตร และขั้นตอนการสมัคร', () => {
  test('ตารางหัวข้ออบรมเป็น table มี caption และแถวรวมจำนวนบทคำนวณเอง', async () => {
    const admin = await s.adminClient('admin');
    const rows = [{ topic: 'กฎหมาย', speaker: 'อ.ก', hours: 1.5 }, { topic: 'ความปลอดภัย <b>', speaker: '', hours: 2 }, { topic: 'ฝึกปฏิบัติ', speaker: 'อ.ข', hours: 0.2 }];
    const r = await save(admin, 'course', (c) => { Object.assign(c.sections.topics, { title: 'เนื้อหาหลักสูตร', rows }); Object.assign(c.sections.highlights, { title: 'จุดเด่น', items: [{ text: 'เรียนออนไลน์' }] }); return c; });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const page = await get('/course.html');
    assert.deepEqual(h2s(page.text), ['highlights', 'topics']);
    assert.match(page.text, /<div class="table-wrap" role="region" aria-label="เนื้อหาหลักสูตร" tabindex="0"><table class="topics"><caption>เนื้อหาหลักสูตร<\/caption>/);
    assert.match(page.text, /<td>ความปลอดภัย &#60;b&#62;<\/td><td><\/td><td class="num">2<\/td>/);
    assert.match(page.text, /<tfoot><tr><th scope="row" colspan="2">รวม<\/th><td class="num">3\.7<\/td><\/tr><\/tfoot>/);
    const errs = async (hours) => (await save(admin, 'course', (c) => { c.sections.topics.rows = [{ topic: 'ก', speaker: '', hours }]; return c; })).body.meta?.errors?.[0]?.field;
    for (const bad of [-1, 100, 1.25, '2']) assert.equal(await errs(bad), 'content.sections.topics.rows.0.hours', String(bad));
  });

  test('ขั้นตอนเป็น ol คำถามที่พบบ่อยย้ายจากหน้าแรกมาท้ายหน้าขั้นตอน พร้อม FAQPage', async () => {
    const admin = await s.adminClient('admin');
    // ก่อนเปิดหน้าขั้นตอน คำถามอยู่หน้าแรก
    assert.ok(ld((await get('/')).text).some((x) => x['@type'] === 'FAQPage'));
    const faq = [{ q: 'ต้องเตรียมอะไร <b>', a: 'บัตรประชาชน\nและปากกา </script><script>alert(1)</script>' }, { q: 'เรียนกี่วัน', a: '2 วัน & 1 คืน "ครบ"' }];
    const r = await save(admin, 'steps', (c) => {
      assert.equal(c.sections.faq.items.length, 5, 'ตัวแก้เห็นคำถามเดิมจาก brand_faq_json');
      Object.assign(c.sections.steps, { title: 'ขั้นตอนการสมัคร', items: [{ title: 'สมัคร', text: 'กรอกแบบฟอร์ม' }, { title: 'ชำระเงิน', text: '' }] });
      c.sections.faq.items = faq;
      return c;
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.data.content.sections.faq.items, faq);
    const [row] = await s.query("SELECT setting_value v FROM system_settings WHERE setting_key = 'brand_faq_json'");
    assert.deepEqual(JSON.parse(row.v), faq, 'เก็บที่ key เดิม');
    const page = await get('/steps.html');
    assert.deepEqual(h2s(page.text), ['steps', 'faq']);
    assert.match(page.text, /<ol class="steps"><li><b aria-hidden="true">1<\/b><div><h3>สมัคร<\/h3><p class="pl">กรอกแบบฟอร์ม<\/p><\/div><\/li>/);
    assert.match(page.text, /<summary>ต้องเตรียมอะไร &#60;b&#62;<\/summary>/);
    assert.doesNotMatch(page.text, /<script>alert/);
    assert.ok(page.text.indexOf('เรียนกี่วัน') > page.text.indexOf('ต้องเตรียมอะไร'));
    const f = ld(page.text).find((x) => x['@type'] === 'FAQPage');
    assert.deepEqual(f.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), faq.map((x) => [x.q, x.a]));
    assert.match(f['@id'], /\/steps\.html#faq$/);
    const home = (await get('/')).text;
    assert.doesNotMatch(home, /class="faq"|FAQPage/, 'ออกจากหน้าแรกแล้ว');
    const [audit] = await s.query("SELECT metadata_json m FROM admin_audit_logs WHERE action = 'site.page.update' AND entity_id = 'steps' ORDER BY id DESC LIMIT 1");
    assert.ok(JSON.parse(audit.m).sections.includes('faq'));

    // เงื่อนไขเดิมของคำถาม
    const field = async (items) => (await save(admin, 'steps', (c) => { c.sections.faq.items = items; return c; })).body.meta?.errors?.[0]?.field;
    assert.equal(await field(Array.from({ length: 21 }, () => ({ q: 'ก', a: 'ข' }))), 'content.sections.faq.items');
    assert.equal(await field([{ q: 'ก'.repeat(201), a: 'ข' }]), 'content.sections.faq.items.0.q');
    assert.equal(await field([{ q: 'ก', a: 'ข'.repeat(1001) }]), 'content.sections.faq.items.0.a');
    // 20 ข้อยาวสุดภาษาไทยต้องบันทึกได้
    const big = Array.from({ length: 20 }, (_x, i) => ({ q: `${i}`.padEnd(200, 'ก'), a: 'ข'.repeat(1000) }));
    assert.equal((await save(admin, 'steps', (c) => { c.sections.faq.items = big; return c; })).status, 200);
    assert.equal(ld((await get('/steps.html')).text).find((x) => x['@type'] === 'FAQPage').mainEntity.length, 20);

    // ไม่มีคำถาม: ซ่อนหมวดและไม่มี FAQPage
    await save(admin, 'steps', (c) => { c.sections.faq.items = []; return c; });
    const empty = (await get('/steps.html')).text;
    assert.deepEqual(h2s(empty), ['steps']);
    assert.ok(!ld(empty).some((x) => x['@type'] === 'FAQPage'));
  });

  test('ขั้นตอนมีหมายเหตุแถบเหลือง และหน้าแรกใช้ขั้นตอนชุดเดียวกับหน้าขั้นตอนการสมัคร', async () => {
    const admin = await s.adminClient('admin');
    const how = (html) => html.match(/<section aria-labelledby="howTitle">[\s\S]*?<\/section>/)[0];
    const howTitles = (html) => [...how(html).matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]);
    const GENERIC = ['กรอกแบบฟอร์ม', 'แนบเอกสาร', 'ติดตามสถานะ', 'เข้าอบรมและรับใบประกาศ'];

    // ซ่อนหมวดขั้นตอน: หน้าแรกใช้ 4 ขั้นทั่วไปเดิม
    await save(admin, 'steps', (c) => { c.sections.steps.visible = false; return c; });
    assert.deepEqual(howTitles((await get('/')).text), GENERIC);
    assert.match((await get('/')).text, /<h2 id="howTitle">ขั้นตอนสมัครอบรมออนไลน์<\/h2><ol class="how">/);

    const items = [
      { title: 'กรอกแบบฟอร์ม', text: 'เลือกมหาวิทยาลัย', note: '' },
      { title: 'เข้าอบรม', text: 'เรียนออนไลน์', note: 'ต้องทำ Pre-test <50> ข้อ' },
      { title: 'สอบ', text: 'สอบ ณ มหาวิทยาลัย\nสอบออนไลน์' },
    ];
    const r = await save(admin, 'steps', (c) => { Object.assign(c.sections.steps, { visible: true, items }); return c; });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.content.sections.steps.items[2].note, '', 'ข้อมูลเดิมที่ไม่มีหมายเหตุอ่านได้');
    const page = (await get('/steps.html')).text;
    assert.match(page, /<h3>เข้าอบรม<\/h3><p class="pl">เรียนออนไลน์<\/p><p class="note pl">ต้องทำ Pre-test &#60;50&#62; ข้อ<\/p>/);
    assert.equal((page.match(/class="note pl"/g) ?? []).length, 1, 'ขั้นที่ไม่มีหมายเหตุไม่มีแถบเปล่า');

    // หน้าแรก: ขั้นตอนชุดเดียวกัน หัวข้อตั้งต้นเดิม หัวรองแสดงเมื่อมีค่า
    let home = (await get('/')).text;
    assert.deepEqual(howTitles(home), items.map((x) => x.title));
    assert.match(how(home), /<p class="note pl">ต้องทำ Pre-test &#60;50&#62; ข้อ<\/p>/);
    assert.match(home, /<h2 id="howTitle">ขั้นตอนสมัครอบรมออนไลน์<\/h2><ol class="how">/);
    const hr = await save(admin, 'home', (c) => { Object.assign(c.sections.how, { title: 'ขั้นตอนสมัคร <x>', subtitle: 'Online Training Registration Steps' }); return c; });
    assert.equal(hr.status, 200, JSON.stringify(hr.body));
    home = (await get('/')).text;
    assert.match(home, /<h2 id="howTitle">ขั้นตอนสมัคร &#60;x&#62;<\/h2><p class="how-sub" lang="en">Online Training Registration Steps<\/p><ol class="how">/);
    await save(admin, 'home', (c) => { c.sections.how.visible = false; return c; });
    assert.doesNotMatch((await get('/')).text, /howTitle/, 'ซ่อนหมวดได้');
    await save(admin, 'home', (c) => { c.sections.how.visible = true; return c; });

    // ความยาวสูงสุดตรงกับหน้า Admin
    const field = async (key, fn) => (await save(admin, key, (c) => { fn(c); return c; })).body.meta?.errors?.[0]?.field;
    assert.equal(await field('steps', (c) => { c.sections.steps.items = [{ title: 'ก', note: 'ข'.repeat(301) }]; }), 'content.sections.steps.items.0.note');
    assert.equal(await field('home', (c) => { c.sections.how.subtitle = 'ข'.repeat(121); }), 'content.sections.how.subtitle');

    // ไม่มีขั้นตอน: กลับเป็น 4 ขั้นทั่วไป
    await save(admin, 'steps', (c) => { c.sections.steps.items = []; return c; });
    assert.deepEqual(howTitles((await get('/')).text), GENERIC);
  });

  test('หลักสูตร: จัดโดย ทำไมต้องอบรม จุดเด่นมีหัวข้อ การ์ดรูปแบบการอบรม โครงสร้าง และขั้นตอนเข้าเรียน', async () => {
    const admin = await s.adminClient('admin');
    const img = await upload(admin);
    const r = await save(admin, 'course', (c) => {
      const x = c.sections;
      Object.assign(x.intro, { title: 'หลักสูตร', tagline: 'คำโปรย', org: 'จัดโดย มูลนิธิ <ก>' });
      Object.assign(x.why, { title: 'ทำไมต้องอบรม', subtitle: 'ถูกต้องตามกฎหมาย', items: [{ title: 'บังคับใช้', text: 'ตามประกาศ' }, { title: 'ปลอดภัย', text: '' }] });
      Object.assign(x.highlights, { title: 'จุดเด่น', items: [{ title: 'ครบจบ', text: 'เรียนครบ 13' }, { text: 'ข้อความอย่างเดียว' }] });
      Object.assign(x.format, { title: 'รูปแบบการอบรม', image: null, text: '', cards: [{ title: 'รูปแบบที่ 1', text: 'ออนไลน์ 100%', image: { file: img, alt: 'ภาพรูปแบบที่ 1' } }, { title: 'รูปแบบที่ 2', text: '' }] });
      Object.assign(x.structure, { title: 'โครงสร้าง', items: [{ title: '13 หลักสูตร', text: 'ครอบคลุม' }] });
      Object.assign(x.access, { title: 'การเข้าถึง', text: 'เข้าเว็บ', stepsTitle: '5 ขั้นตอน', steps: [{ title: 'เข้าสู่ระบบ', text: 'อีเมล\nเลขบัตร 13 หลัก' }], images: [{ file: img, alt: 'หน้าจอ' }] });
      return c;
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const page = (await get('/course.html')).text;
    assert.deepEqual(h2s(page).filter((k) => k !== 'topics'), ['intro', 'why', 'highlights', 'format', 'structure', 'access']);
    assert.match(page, /<p class="lead pl">คำโปรย<\/p><p class="org">จัดโดย มูลนิธิ &#60;ก&#62;<\/p>/);
    assert.match(page, /<p class="lead pl">ถูกต้องตามกฎหมาย<\/p><ul class="facts"><li><h3>บังคับใช้<\/h3><p class="pl">ตามประกาศ<\/p><\/li><li><h3>ปลอดภัย<\/h3><\/li><\/ul>/);
    assert.match(page, /<ul class="ticks"><li><strong>ครบจบ<\/strong> <span class="pl">เรียนครบ 13<\/span><\/li><li class="pl">ข้อความอย่างเดียว<\/li><\/ul>/);
    assert.match(page, /<ul class="format-cards"><li><img src="\/site\/[0-9a-f]{8}\.webp" width="1200" height="800" alt="ภาพรูปแบบที่ 1" loading="lazy"><div><h3>รูปแบบที่ 1<\/h3><p class="pl">ออนไลน์ 100%<\/p><\/div><\/li><li><div><h3>รูปแบบที่ 2<\/h3><\/div><\/li><\/ul>/);
    assert.match(page, /<section class="block" id="structure"><h2>โครงสร้าง<\/h2><ul class="facts"><li><h3>13 หลักสูตร<\/h3>/);
    assert.match(page, /<p class="pl">เข้าเว็บ<\/p><h3 class="sub">5 ขั้นตอน<\/h3><ol class="access-steps"><li><h3>เข้าสู่ระบบ<\/h3><p class="pl">อีเมล\nเลขบัตร 13 หลัก<\/p><\/li><\/ol><div class="gallery">/);

    // ความยาวสูงสุดตรงกับหน้า Admin
    const field = async (fn) => (await save(admin, 'course', (c) => { fn(c.sections); return c; })).body.meta?.errors?.[0]?.field;
    assert.equal(await field((x) => { x.intro.org = 'ก'.repeat(201); }), 'content.sections.intro.org');
    assert.equal(await field((x) => { x.why.subtitle = 'ก'.repeat(201); }), 'content.sections.why.subtitle');
    assert.equal(await field((x) => { x.why.items = Array.from({ length: 7 }, () => ({ title: 'ก' })); }), 'content.sections.why.items');
    assert.equal(await field((x) => { x.highlights.items = [{ title: 'ก'.repeat(121), text: 'ข' }]; }), 'content.sections.highlights.items.0.title');
    assert.equal(await field((x) => { x.format.cards = Array.from({ length: 5 }, () => ({ title: 'ก' })); }), 'content.sections.format.cards');
    assert.equal(await field((x) => { x.format.cards = [{ title: 'ก', text: 'ข'.repeat(601) }]; }), 'content.sections.format.cards.0.text');
    assert.equal(await field((x) => { x.structure.items = [{ title: '' }]; }), 'content.sections.structure.items.0.title');
    assert.equal(await field((x) => { x.access.steps = Array.from({ length: 11 }, () => ({ title: 'ก' })); }), 'content.sections.access.steps');
    assert.equal(await field((x) => { x.access.stepsTitle = 'ก'.repeat(121); }), 'content.sections.access.stepsTitle');
  });

  test('หน้าแรก: หมวดกำหนดการอบรมเป็นโปสเตอร์ ต่อจากการ์ดแนะนำ ไม่มีภาพไม่แสดง', async () => {
    const admin = await s.adminClient('admin');
    const sched = (html) => html.match(/<section class="schedule"[\s\S]*?<\/section>/)?.[0];
    await save(admin, 'home', (c) => { c.sections.schedule.title = 'กำหนดการอบรม 2570'; c.sections.path.title = 'การ์ด'; return c; });
    assert.equal(sched((await get('/')).text), undefined, 'ไม่มีภาพ = ไม่แสดงหมวด');
    const img = await upload(admin);
    const r = await save(admin, 'home', (c) => { c.sections.schedule.image = { file: img, alt: 'โปสเตอร์ <2570>' }; return c; });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const home = (await get('/')).text;
    assert.match(sched(home), /^<section class="schedule" aria-labelledby="scheduleTitle"><h2 id="scheduleTitle">กำหนดการอบรม 2570<\/h2><a class="poster" href="\/site\/[0-9a-f]{8}\.webp" target="_blank" rel="noopener"><img src="\/site\/[0-9a-f]{8}\.webp" width="1200" height="800" alt="โปสเตอร์ &#60;2570&#62;" loading="lazy"><\/a><\/section>$/);
    assert.ok(home.indexOf('class="schedule"') > home.indexOf('class="path"'), 'ต่อจากการ์ดแนะนำ');
    assert.ok(home.indexOf('class="schedule"') < home.indexOf('id="openBox"'));
    await save(admin, 'home', (c) => { c.sections.schedule.visible = false; return c; });
    assert.equal(sched((await get('/')).text), undefined, 'ซ่อนได้');
    assert.equal((await save(admin, 'home', (c) => { c.sections.schedule.title = 'ก'.repeat(121); return c; })).body.meta?.errors?.[0]?.field, 'content.sections.schedule.title');
  });

  test('ผู้ประสานงานท้ายเว็บ และกล่องสอบถามข้อมูลท้ายหน้าหลักสูตร', async () => {
    const admin = await s.adminClient('admin');
    const box = (html) => html.match(/<aside class="ask-box"[\s\S]*?<\/aside>/)?.[0];
    // ไม่มีผู้ประสานงาน: กล่องซ่อนไว้ก่อน shell.js เปิดเมื่อมีโทรศัพท์/อีเมล
    await save(admin, 'footer', (c) => { Object.assign(c.sections.footer, { org: 'มูลนิธิ ก', coordinator: '' }); return c; });
    let course = (await get('/course.html')).text;
    assert.match(box(course), /^<aside class="ask-box" id="askBox" aria-labelledby="askTitle" hidden>/);
    assert.doesNotMatch((await get('/')).text, /foot-coord/);

    const r = await save(admin, 'footer', (c) => { c.sections.footer.coordinator = 'คุณ ข <ค>'; return c; });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    course = (await get('/course.html')).text;
    assert.equal(box(course), '<aside class="ask-box" id="askBox" aria-labelledby="askTitle"><h2 id="askTitle"><i class="bi bi-chat-dots-fill" aria-hidden="true"></i> สอบถามข้อมูลเพิ่มเติม</h2>'
      + '<p class="ask-who"><b>คุณ ข &#60;ค&#62;</b> (มูลนิธิ ก)</p><p class="ask-contact" id="askContact"></p></aside>');
    assert.ok(course.indexOf('id="askBox"') < course.indexOf('class="cta"'), 'อยู่ท้ายเนื้อหา ก่อนปุ่มสมัคร');
    for (const p of ['/', '/course.html', '/tracking.html']) assert.match((await get(p)).text, /<p class="foot-coord"><i class="bi bi-person-fill" aria-hidden="true"><\/i> ผู้ประสานงาน: คุณ ข &#60;ค&#62;<\/p><nav aria-label="ติดต่อ" id="footContact">/, p);
    assert.doesNotMatch((await get('/steps.html')).text, /askBox/, 'กล่องอยู่หน้าหลักสูตรเท่านั้น');

    // ซ่อนหมวดท้ายเว็บ: ไม่มีผู้ประสานงาน
    await save(admin, 'footer', (c) => { c.sections.footer.visible = false; return c; });
    assert.doesNotMatch((await get('/')).text, /foot-coord/);
    assert.match(box((await get('/course.html')).text), /hidden>/);
    await save(admin, 'footer', (c) => { c.sections.footer.visible = true; return c; });
    assert.equal((await save(admin, 'footer', (c) => { c.sections.footer.coordinator = 'ก'.repeat(121); return c; })).body.meta?.errors?.[0]?.field, 'content.sections.footer.coordinator');
  });

  test('หน้าแรก: ขั้นตอนสมัครแสดงอินโฟกราฟิกภาพเดียวกับหน้าขั้นตอนการสมัคร กดแล้วเปิดภาพเต็ม', async () => {
    const admin = await s.adminClient('admin');
    const pic = await upload(admin);
    const how = (html) => html.match(/<section aria-labelledby="howTitle">[\s\S]*?<\/section>/)[0];
    await save(admin, 'steps', (c) => { Object.assign(c.sections.steps, { visible: true, image: { file: pic, alt: 'อินโฟกราฟิก <6> ขั้น' }, items: [{ title: 'กรอกแบบฟอร์ม', text: 'ก' }] }); return c; });
    assert.ok(how((await get('/')).text).includes(`<div class="how-wrap"><a class="how-pic" href="/site/${pic}" target="_blank" rel="noopener">`
      + `<img src="/site/${pic}" width="1200" height="800" alt="อินโฟกราฟิก &#60;6&#62; ขั้น" loading="lazy"></a><ol class="how">`), how((await get('/')).text).slice(0, 800));
    assert.match(how((await get('/')).text), /<\/ol><\/div><\/section>$/);
    // ไม่มีภาพ หรือซ่อนหมวดขั้นตอน (ใช้ 4 ขั้นทั่วไป): ไม่มีภาพ รายการเรียงแบบเดิม
    await save(admin, 'steps', (c) => { c.sections.steps.image = null; return c; });
    assert.doesNotMatch(how((await get('/')).text), /how-wrap|how-pic/);
    await save(admin, 'steps', (c) => { Object.assign(c.sections.steps, { visible: false, image: { file: pic, alt: 'อินโฟกราฟิก' } }); return c; });
    assert.doesNotMatch(how((await get('/')).text), /how-wrap|how-pic/);
  });

  test('หน้าแรก: การ์ดช่องทางติดต่อสอบถามแยกต่อจากการ์ดขั้นตอนสมัคร (อีเมล ผู้ประสานงาน โทรศัพท์)', async () => {
    const admin = await s.adminClient('admin');
    const after = (html) => html.slice(html.indexOf('<section aria-labelledby="howTitle">')).replace(/^[\s\S]*?<\/section>/, '');
    await save(admin, 'footer', (c) => { Object.assign(c.sections.footer, { visible: true, coordinator: 'คุณ ข <ค>' }); return c; });
    const home = (await get('/')).text;
    // การ์ดขั้นตอนไม่มีช่องทางติดต่ออยู่ข้างใน
    assert.doesNotMatch(home.match(/<section aria-labelledby="howTitle">[\s\S]*?<\/section>/)[0], /howContact/);
    assert.ok(after(home).startsWith('<section class="how-contact" id="howContact" aria-labelledby="contactTitle"><h2 id="contactTitle">ช่องทางติดต่อสอบถาม</h2><ul>'
      + '<li data-contact="email" hidden></li><li><i class="bi bi-person-fill" aria-hidden="true"></i> ติดต่อ: คุณ ข &#60;ค&#62;</li>'
      + '<li data-contact="phone" hidden></li></ul></section>'), after(home).slice(0, 600));
    // ไม่มีผู้ประสานงาน: การ์ดซ่อนไว้ก่อน shell.js เปิดเมื่อมีอีเมลหรือโทรศัพท์
    await save(admin, 'footer', (c) => { c.sections.footer.coordinator = ''; return c; });
    assert.ok(after((await get('/')).text).startsWith('<section class="how-contact" id="howContact" aria-labelledby="contactTitle" hidden><h2 id="contactTitle">ช่องทางติดต่อสอบถาม</h2><ul><li data-contact="email" hidden></li><li data-contact="phone" hidden></li></ul></section>'));
  });
});
