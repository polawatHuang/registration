import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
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
    const coverMarkup = `<div class="page-cover"><img src="/site/${cover}" width="1200" height="800" alt="ทุ่งนา &#60;ข้าว&#62;" fetchpriority="high">`
      + '<div class="page-cover-body"><h1 class="page-title">รู้จักมูลนิธิ</h1></div></div>';
    assert.ok(page.includes(coverMarkup), page.slice(page.indexOf('<body'), page.indexOf('<body') + 3000));
    assert.match(page.slice(page.indexOf(coverMarkup) + coverMarkup.length), /^\s*<main class="sheet content-page page-about">/);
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
    assert.deepEqual(h2s(page.text), ['ความเชี่ยวชาญของเรา']);
    assert.match(page.text, /<ul class="network-partner-cards"><li><span class="network-partner-icon" aria-hidden="true">/);
    assert.doesNotMatch(page.text, /ตารางรุ่น|โปสเตอร์รุ่น 1|poster-grid/);
    const tooMany = await save(admin, 'network', (c) => { c.sections.posters.images = Array.from({ length: 5 }, () => ({ file: poster, alt: 'x' })); return c; });
    assert.equal(tooMany.body.meta.errors[0].field, 'content.sections.network'.replace('network', 'posters.images'));
    await save(admin, 'network', (c) => { for (const x of Object.values(c.sections)) x.visible = false; return c; });
    assert.equal((await get('/network.html')).status, 404);
    assert.ok(!menu((await get('/')).text).includes('/network.html'));
  });

  test('เครือข่าย: ใช้ลำดับและเนื้อหาหน้าใหม่ มีบทบาท 3 ภาคส่วนและภาพ expertise', async () => {
    const admin = await s.adminClient('admin');
    const [image, logo, poster] = [await upload(admin), await upload(admin), await upload(admin)];
    const names = [
      'กรมวิชาการเกษตร', 'มหาวิทยาลัยแม่โจ้', 'มหาวิทยาลัยนเรศวร', 'มหาวิทยาลัยขอนแก่น',
      'มหาวิทยาลัยอุบลราชธานี', 'มหาวิทยาลัยบูรพา', 'มหาวิทยาลัยสงขลานครินทร์',
      'มหาวิทยาลัยเกษตรศาสตร์ วิทยาเขตกำแพงแสน', 'มหาวิทยาลัยเกษตรศาสตร์ วิทยาเขตเฉลิมพระเกียรติ จังหวัดสกลนคร',
      'มหาวิทยาลัยเกษตรศาสตร์ บางเขน',
    ];
    const saved = await save(admin, 'network', (c) => {
      Object.assign(c.sections.intro, {
        visible: true,
        title: 'เครือข่ายจัดการอบรม',
        text: 'ผนึกกำลังความร่วมมือทางวิชาการ เชื่อมโยงเครือข่ายการเรียนรู้ สร้างมาตรฐานหลักสูตร และยกระดับความปลอดภัยภาคการเกษตรไทย',
        image: null,
      });
      Object.assign(c.sections.expertise, {
        visible: true,
        title: 'บทบาทและหน้าที่ของเครือข่ายความร่วมมือ',
        partnersTitle: 'ผสานความเชี่ยวชาญ 3 ภาคส่วน เพื่อพัฒนาหลักสูตรที่ได้มาตรฐานและนำไปใช้ได้จริง',
        tagline: 'ผนึกกำลังภาครัฐและสถาบันการศึกษาชั้นนำทั่วประเทศ',
        image: { file: image, alt: 'อินโฟกราฟิกความเชี่ยวชาญ 4 ด้าน' },
        logos: names.map((name) => ({ name, logo: { file: logo, alt: `ตรา${name}` } })),
        partners: [
          { name: 'กรมวิชาการเกษตร (DOA)', role: 'ศูนย์กลางองค์ความรู้และมาตรฐานวิชาการ', text: 'พัฒนาเนื้อหาหลักสูตรด้านวัตถุอันตรายทางการเกษตรให้ถูกต้อง ทันสมัย และสอดคล้องตามกฎหมายและมาตรฐานที่เกี่ยวข้อง', logo: null },
          { name: 'มหาวิทยาลัยและสถาบันการศึกษาเครือข่าย', role: 'พันธมิตรการเรียนรู้และประเมินผล', text: 'ร่วมออกแบบการเรียนการสอน จัดอบรมเสริมการเรียนรู้ ดำเนินการสอบวัดผล และมอบประกาศนียบัตรรับรองมาตรฐานตามเกณฑ์หลักสูตร', logo: null },
          { name: 'มูลนิธิคลังสมองสหกรณ์ไทย', role: 'ผู้เชื่อมโยงเครือข่ายและนวัตกรรมการเรียนรู้', text: 'ประสานความร่วมมือระหว่างหน่วยงาน พร้อมพัฒนาระบบการเรียนออนไลน์และแบบผสมผสาน ให้เข้าถึงง่าย สะดวก และต่อยอดความรู้สู่การปฏิบัติได้จริง', logo: null },
        ],
      });
      Object.assign(c.sections.together, { visible: true, title: 'ร่วมคิด ร่วมพัฒนา ร่วมสร้างมาตรฐาน', text: 'เชื่อมโยงองค์ความรู้จากหน่วยงานวิชาการ เพื่อพัฒนาบุคลากรและสร้างความปลอดภัยให้ภาคการเกษตรไทยอย่างยั่งยืน\n\nเครือข่ายความร่วมมือทางวิชาการและมาตรฐานการเรียนรู้ · ยกระดับความปลอดภัยภาคการเกษตรไทย' });
      Object.assign(c.sections.posters, { visible: true, title: 'โปสเตอร์เดิม', images: [{ file: poster, alt: 'โปสเตอร์เดิม' }] });
      return c;
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const html = (await get('/network.html')).text;
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
    assert.doesNotMatch(main, /page-cover|โปสเตอร์เดิม|poster-grid|href="\/apply\.html"/);
    assert.match(html, /<section class="network-hero" id="intro"><p class="network-eyebrow" lang="en">ACADEMIC COLLABORATION NETWORK<\/p><h1 class="network-page-title">เครือข่ายจัดการอบรม<\/h1>/);
    assert.match(html, /<a class="network-scroll-link" href="#network-partners">สำรวจเครือข่าย/);
    assert.deepEqual([...html.matchAll(/class="steps-heading-number" aria-hidden="true">(\d{2})<\/span>/g)].map((match) => match[1]), ['01', '03']);
    assert.match(html, /class="steps-heading network-section-heading"><span class="steps-heading-number" aria-hidden="true">01<\/span><div><h2>บทบาทและหน้าที่ของเครือข่ายความร่วมมือ<\/h2><p>ผสานความเชี่ยวชาญ 3 ภาคส่วน/);
    assert.match(html, /<div class="network-partner-heading"><h2>หน่วยงานและสถาบันเครือข่ายความร่วมมือ<\/h2><p class="network-partner-subtitle">ผนึกกำลังภาครัฐและสถาบันการศึกษาชั้นนำทั่วประเทศ<\/p>/);
    assert.match(html, /class="steps-heading network-section-heading"><span class="steps-heading-number" aria-hidden="true">03<\/span><div><h2>OUR EXPERTISE<\/h2>/);
    const cards = html.match(/<ul class="network-partner-cards">([\s\S]*?)<\/ul>/)?.[1] ?? '';
    assert.equal([...cards.matchAll(/<li>/g)].length, 3);
    assert.match(cards, /กรมวิชาการเกษตร \(DOA\)/);
    assert.match(cards, /มูลนิธิคลังสมองสหกรณ์ไทย/);
    assert.doesNotMatch(cards, /<img/);
    assert.match(html, /พัฒนาเนื้อหาหลักสูตรด้านวัตถุอันตรายทางการเกษตรให้ถูกต้อง ทันสมัย และสอดคล้องตามกฎหมายและมาตรฐานที่เกี่ยวข้อง/);
    assert.match(html, /ร่วมออกแบบการเรียนการสอน จัดอบรมเสริมการเรียนรู้ ดำเนินการสอบวัดผล และมอบประกาศนียบัตรรับรองมาตรฐานตามเกณฑ์หลักสูตร/);
    assert.match(html, new RegExp(`<img src="/site/${image}"[^>]*alt="อินโฟกราฟิกความเชี่ยวชาญ 4 ด้าน"`));
    const logoGrid = html.match(/<ul class="network-logos">([\s\S]*?)<\/ul>/)?.[1] ?? '';
    assert.equal([...logoGrid.matchAll(/<li>/g)].length, 10);
    assert.match(html, /<section class="block network-close" id="together">/);
    assert.match(html, /ยั่งยืน<\/p><p class="pl">เครือข่ายความร่วมมือทางวิชาการและมาตรฐานการเรียนรู้ · ยกระดับความปลอดภัยภาคการเกษตรไทย<\/p>/);
    const css = (await get('/assets/css/public.css')).text;
    assert.match(css, /\.page-network \.network-close>h2::after\{[^}]*linear-gradient/);
  });

  test('แบนเนอร์หน้าแรกเต็มกรอบ และโปสเตอร์เครือข่ายเรียงเต็มกรอบทีละใบ', async () => {
    const css = (await get('/assets/css/public.css')).text;
    assert.match(css, /\.slides img\{[^}]*height:9\.8cm;object-fit:cover\}/);
    assert.match(css, /\.content-page #posters \.gallery\{grid-template-columns:minmax\(0,1fr\)\}/);
    assert.match(css, /\.schedule \.poster-grid\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
    assert.match(css, /@media \(min-width:641px\)\{\.schedule \.poster-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
    assert.match(css, /\.page-course #intro\{[^}]*background:transparent;[^}]*box-shadow:none/);
    assert.match(css, /\.course-intro-card\{[^}]*background:#fff;[^}]*box-shadow:var\(--shadow-sm\)/);
    assert.match(css, /\.page-course #intro>h2::before\{content:"01"/);
    assert.match(css, /\.page-course #intro\{[^}]*background:transparent;[^}]*box-shadow:none/);
    assert.match(css, /\.page-course #highlights>h2::before\{content:"02"/);
    assert.match(css, /\.page-course #format>h2::before\{content:"03"/);
    assert.match(css, /\.page-course #structure>h2::before\{content:"04"/);
    assert.match(css, /\.page-course #access>h2::before\{content:"05"/);
  });

  test('เครือข่าย: แถวโลโก้เรียงลำดับก่อนรายละเอียดและภาพความเชี่ยวชาญอยู่ท้ายหมวด', async () => {
    const admin = await s.adminClient('admin');
    const logo = await upload(admin);
    const names = [
      'กรมวิชาการเกษตร',
      'มหาวิทยาลัยแม่โจ้',
      'มหาวิทยาลัยนเรศวร',
      'มหาวิทยาลัยขอนแก่น',
      'มหาวิทยาลัยอุบลราชธานี',
      'มหาวิทยาลัยบูรพา',
      'มหาวิทยาลัยสงขลานครินทร์',
      'มหาวิทยาลัยเกษตรศาสตร์ วิทยาเขตกำแพงแสน',
      'มหาวิทยาลัยเกษตรศาสตร์ วิทยาเขตเฉลิมพระเกียรติ จังหวัดสกลนคร',
      'มหาวิทยาลัยเกษตรศาสตร์ บางเขน',
    ];
    const logos = names.map((name) => ({ name, logo: { file: logo, alt: `ตรา${name}` } }));
    const saved = await save(admin, 'network', (c) => {
      Object.assign(c.sections.expertise, {
        visible: true,
        text: 'รายละเอียดข้อความเดิม',
        image: { file: logo, alt: 'ภาพความเชี่ยวชาญ' },
        logos,
        partners: [{ name: 'รายละเอียดหน่วยงานเดิม', role: '', text: 'ข้อความเดิม', logo: null }],
      });
      return c;
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const page = await get('/network.html');
    const section = page.text.match(/<section class="block" id="expertise">([\s\S]*?)<\/section>/)?.[1] ?? '';
    const row = section.match(/<ul class="network-logos">([\s\S]*?)<\/ul>/)?.[1] ?? '';
    assert.equal([...row.matchAll(/<li>/g)].length, 10);
    assert.deepEqual([...row.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]), names);
    assert.ok(section.indexOf('class="network-partner-cards"') < section.indexOf('class="network-logos"'));
    assert.ok(section.indexOf('class="network-logos"') < section.indexOf('alt="ภาพความเชี่ยวชาญ"'));

    const missingAlt = await save(admin, 'network', (c) => {
      c.sections.expertise.logos = [{ name: 'โลโก้ไม่มี alt', logo: { file: logo, alt: '' } }];
      return c;
    });
    assert.equal(missingAlt.status, 400);
    assert.ok(missingAlt.body.meta.errors.some((e) => e.field.endsWith('logos.0.logo.alt')));

    const tooMany = await save(admin, 'network', (c) => {
      c.sections.expertise.logos = [...logos, logos[0]];
      return c;
    });
    assert.equal(tooMany.status, 400);
    assert.ok(tooMany.body.meta.errors.some((e) => e.field.endsWith('logos')));

    const missingImage = await save(admin, 'network', (c) => {
      c.sections.expertise.logos = [{ name: 'โลโก้ไม่มีภาพ', logo: null }];
      return c;
    });
    assert.equal(missingImage.status, 400);
    assert.ok(missingImage.body.meta.errors.some((e) => e.field.endsWith('logos.0.logo')));
  });

  test('ภาพแบนเนอร์และภาพปกใช้ความสูง 9.8 ซม. และโลโก้ไม่ล้นจอ', async () => {
    const css = (await get('/assets/css/public.css')).text;
    assert.match(css, /\.slides img\{[^}]*height:9\.8cm;/);
    assert.match(css, /\.slides img\{[^}]*height:9\.8cm;object-fit:cover\}/);
    assert.match(css, /\.page-cover\{[^}]*height:9\.8cm;/);
    assert.match(css, /\.page-cover img\{[^}]*height:100%;object-fit:cover/);
    assert.doesNotMatch(css, /\.page-cover-(?:course|steps) img\{[^}]*object-fit:contain/);
    assert.match(css, /@media \(max-width:640px\)\{[\s\S]*?\.page-cover\{height:9\.8cm\}/);
    assert.match(css, /\.scene img\{[^}]*height:9\.8cm;object-fit:cover/);
    assert.match(css, /\.network-logos\{[^}]*grid-template-columns:repeat\((10|11),minmax\(0,1fr\)\)/);
    assert.match(css, /\.network-logos\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
    assert.match(css, /\.page-network \.network-logos\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
    assert.match(css, /\.home-partner-logos\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
    assert.match(css, /@media\(min-width:760px\)\{\.home-partner-logos\{grid-template-columns:repeat\(11,minmax\(0,1fr\)\)/);
  });

  test('หน้าเครือข่ายใช้แบนเนอร์เดิมและคงเนื้อหา hero ไว้ใต้ภาพ', async () => {
    const admin = await s.adminClient('admin');
    const banner = await upload(admin);
    const saved = await save(admin, 'network', (c) => {
      Object.assign(c.sections.intro, { visible: true, title: 'เครือข่ายจัดการอบรม', text: 'ข้อความแนะนำเดิมยังอยู่', image: { file: banner, alt: 'โลกสีเขียวบนผืนมอส' } });
      return c;
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const page = (await get('/network.html')).text;
    assert.match(page, /<div class="page-cover page-cover-network"><img src="\/site\/[^"]+" width="\d+" height="\d+" alt="โลกสีเขียวบนผืนมอส" fetchpriority="high"><div class="page-cover-body"><h1 class="page-title">เครือข่ายจัดการอบรม<\/h1>/);
    assert.match(page, /<main class="sheet content-page page-network">/);
    assert.match(page, /<p class="network-eyebrow" lang="en">ACADEMIC COLLABORATION NETWORK<\/p><p class="network-lead">ข้อความแนะนำเดิมยังอยู่<\/p>/);
    assert.equal(page.match(/<h1/g).length, 1);
    assert.equal((await get('/assets/css/public.css')).status, 200);
    const css = (await get('/assets/css/public.css')).text;
    assert.match(css, /\.page-network \.network-hero\{[^}]*text-align:center/);
    assert.match(css, /\.network-page-title\{[^}]*font-size:clamp/);
    assert.match(css, /\.page-cover-network \.page-cover-body\{width:min\(1500px,100% - 28px\);justify-content:flex-end\}/);
    assert.match(css, /\.page-cover-network \.page-title\{width:55%;text-align:center\}/);
    assert.match(css, /@media\(max-width:680px\)\{\.network-partner-cards\{grid-template-columns:1fr\}/);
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
      Object.assign(c.sections.steps, { title: 'ขั้นตอนการอบรม', items: [{ title: 'สมัคร', text: 'กรอกแบบฟอร์ม' }, { title: 'ชำระเงิน', text: '' }] });
      c.sections.faq.items = faq;
      return c;
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.data.content.sections.faq.items, faq);
    const [row] = await s.query("SELECT setting_value v FROM system_settings WHERE setting_key = 'brand_faq_json'");
    assert.deepEqual(JSON.parse(row.v), faq, 'เก็บที่ key เดิม');
    await save(admin, 'course', (c) => {
      c.sections.access.steps = [
        { title: 'เข้าสู่เว็บไซต์', text: 'ไปที่เว็บไซต์การเรียนออนไลน์ MJUMOOC' },
        { title: 'เข้าสู่ระบบ (Log in)', text: 'คลิกปุ่ม “เข้าระบบ” จากนั้นกรอกข้อมูลดังนี้' },
        { title: 'เลือกหลักสูตร', text: '“ผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร”' },
        { title: 'ทำแบบทดสอบก่อนเรียน (Pre-test)', text: 'ทำแบบทดสอบก่อนเรียน (Pre-test) ให้เรียบร้อยก่อนเริ่มศึกษาเนื้อหาบทเรียน' },
        { title: 'เริ่มเรียนออนไลน์ (เปิดระบบ 1 เดือน)', text: 'รับชมวิดีโอตามเนื้อหาแต่ละบทเรียนจนครบตามหลักสูตรที่กำหนด' },
      ];
      return c;
    });
    const page = await get('/steps.html');
    assert.deepEqual(h2s(page.text), ['faq']);
    assert.doesNotMatch(page.text, /<section class="block" id="steps"><h2>/);
    assert.match(page.text, /<div class="steps-preview-content">[\s\S]*?<div class="gallery"><img src="\/assets\/images\/steps-course-preview\.png"/);
    assert.match(page.text, /<h3>เริ่มต้นเรียนรู้หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร<\/h3>/);
    assert.match(page.text, /<p>เรียนรู้ 13 หมวดวิชา 43 บทเรียน ผ่านระบบออนไลน์ได้ตลอด 1 เดือน<\/p>/);
    const access = page.text.match(/<section class="steps-access-card">([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.match(access, /ขั้นตอนการเข้าสู่ระบบและเริ่มต้นเรียนผ่านระบบออนไลน์/);
    assert.equal((access.match(/class="steps-access-step"/g) ?? []).length, 5);
    assert.match(access, /href="https:\/\/mooc\.mju\.ac\.th"/);
    assert.match(access, /steps-access-login-layout/);
    assert.match(access, /steps-access-illustration/);
    assert.match(access, /src="\/assets\/images\/steps-mjumooc-laptop\.png"/);
    assert.match(access, /bi bi-globe/);
    assert.match(access, /bi bi-envelope/);
    assert.match(access, /bi bi-lock/);
    assert.match(access, /ชื่อผู้ใช้ \(E-mail\) ใช้อีเมลที่ท่านลงทะเบียนไว้/);
    assert.match(access, /กรอกเลขบัตรประจำตัวประชาชน 13 หลักของท่าน/);
    assert.match(access, /13 เนื้อหา 43 บทเรียน/);
    assert.match(access, /steps-access-login-button/);
    assert.match(access, /ข้อควรรู้[\s\S]*ก่อนครบ 13 เนื้อหา \(43 บทเรียนย่อย\) ภายในระยะเวลา 1 เดือน[\s\S]*กลับมาเรียนต่อในเนื้อหาที่ได้เลือก/);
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
    assert.deepEqual(h2s(empty), []);
    assert.ok(!ld(empty).some((x) => x['@type'] === 'FAQPage'));
  });

  test('ภาพปกหลักสูตรและขั้นตอนใช้ความสูงร่วมกัน วาง H1 บนภาพโดยไม่ซ้ำ และซ่อนได้', async () => {
    const admin = await s.adminClient('admin');
    const [courseCover, stepsCover] = [await upload(admin), await upload(admin)];
    const originalFaq = (await admin.get(`${A}/site/pages/steps`)).body.data.content.sections.faq.items;
    try {
      for (const [key, cover, path, title] of [
        ['course', courseCover, '/course.html', 'หลักสูตรอบรม'],
        ['steps', stepsCover, '/steps.html', 'ขั้นตอนการอบรม'],
      ]) {
        const saved = await save(admin, key, (c) => {
          c.sections.cover = { visible: true, image: { file: cover, alt: `ภาพปก${title}` } };
          if (key === 'course') c.sections.intro.text = 'เนื้อหาหลักสูตรยังอยู่ด้านล่าง';
          if (key === 'steps') c.sections.steps.items = [{ title: 'สมัคร', text: 'รายละเอียดขั้นตอน' }];
          return c;
        });
        assert.equal(saved.status, 200, JSON.stringify(saved.body));
        let page = (await get(path)).text;
        assert.match(page, new RegExp(`<div class="page-cover(?: page-cover-(?:steps|course))?"><img src="/site/${cover}"[^>]*alt="ภาพปก${title}"[^>]*fetchpriority="high">`));
        assert.match(page, new RegExp(`<h1 class="page-title">${title}</h1>`));
        assert.equal(page.match(/<h1/g).length, 1);
        assert.ok(page.indexOf('page-cover') < page.indexOf('<main class="sheet content-page'));

        await save(admin, key, (c) => { c.sections.cover.visible = false; return c; });
        page = (await get(path)).text;
        assert.doesNotMatch(page, /page-cover/);
        assert.match(page, new RegExp(`<main class="sheet content-page[^"]*">\\s*<div id="announce"><\\/div>\\s*<h1 class="page-title">${title}</h1>`));
      }
    } finally {
      await s.query(`INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_faq_json', :value)
        ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`, { value: JSON.stringify(originalFaq) });
      const { forgetSite } = await import('../src/services/siteService.js');
      const { forgetBrand } = await import('../src/services/brandService.js');
      forgetSite();
      forgetBrand();
    }

    const css = (await get('/assets/css/public.css')).text;
    assert.match(css, /\.page-cover\{[^}]*height:9\.8cm/);
    assert.match(css, /\.steps-preview-content\{[^}]*align-items:start/);
    assert.match(css, /@media \(max-width:640px\)\{[\s\S]*?\.page-cover\{height:9\.8cm\}/);
  });

  test('หน้าแรกไม่แสดงหมวดขั้นตอน แต่หน้าขั้นตอนยังแสดงรายการและหมายเหตุ', async () => {
    const admin = await s.adminClient('admin');
    const items = [
      { title: 'กรอกแบบฟอร์ม', text: 'เลือกมหาวิทยาลัย', note: '' },
      { title: 'เข้าอบรม', text: 'เรียนออนไลน์', note: 'ต้องทำ Pre-test <50> ข้อ' },
      { title: 'สอบ', text: 'สอบ ณ มหาวิทยาลัย\nสอบออนไลน์' },
    ];
    const r = await save(admin, 'steps', (c) => { Object.assign(c.sections.steps, { visible: true, items }); return c; });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.content.sections.steps.items[2].note, '', 'ข้อมูลเดิมที่ไม่มีหมายเหตุอ่านได้');
    const page = (await get('/steps.html')).text;
    assert.doesNotMatch(page, /<section class="block" id="steps"><h2>/);
    assert.match(page, /<h3>เข้าอบรม<\/h3><p class="pl">เรียนออนไลน์<\/p><p class="note pl">ต้องทำ Pre-test &#60;50&#62; ข้อ<\/p>/);
    assert.equal((page.match(/class="note pl"/g) ?? []).length, 1, 'ขั้นที่ไม่มีหมายเหตุไม่มีแถบเปล่า');
    assert.doesNotMatch((await get('/')).text, /howTitle|how-wrap|how-pic/, 'หน้าแรกไม่มีหมวดขั้นตอนหรือพื้นที่ภาพ');

    // ความยาวสูงสุดตรงกับหน้า Admin
    const field = async (key, fn) => (await save(admin, key, (c) => { fn(c); return c; })).body.meta?.errors?.[0]?.field;
    assert.equal(await field('steps', (c) => { c.sections.steps.items = [{ title: 'ก', note: 'ข'.repeat(301) }]; }), 'content.sections.steps.items.0.note');

    // ไม่มีรายการ: หน้าย่อยไม่แสดงรายการขั้นตอน และหน้าแรกยังไม่แสดงหมวด
    await save(admin, 'steps', (c) => { c.sections.steps.items = []; return c; });
    assert.doesNotMatch((await get('/steps.html')).text, /<ol class="steps">/);
    assert.doesNotMatch((await get('/')).text, /howTitle|how-wrap|how-pic/);
  });

  test('หลักสูตร 2570: ใช้คำบอกโครงสร้างตามฉบับลูกค้าและภาพปกจากไฟล์ต้นฉบับ', async () => {
    const contentUrl = new URL('../database/seeds/project-website/content.json', import.meta.url);
    const content = JSON.parse(await fs.readFile(contentUrl, 'utf8'));
    const course = JSON.stringify(content.course);
    assert.doesNotMatch(course, /13 เนื้อหา|หลักสูตรครบทั้ง 13 หลักสูตร/);
    assert.match(course, /เจาะลึกครบ ทั้ง 13 หลักสูตร/);
    assert.ok((course.match(/เจาะลึกครบ ทั้ง 13 หลักสูตร/g) ?? []).length >= 4);
    assert.doesNotMatch(course, /ผู้ประสานงาน|สอบถามข้อมูลเพิ่มเติม/);

    const manifestUrl = new URL('../database/seeds/project-website/website-refresh-28-12-2026.json', import.meta.url);
    const manifest = JSON.parse(await fs.readFile(manifestUrl, 'utf8'));
    assert.equal(manifest.course.file, '50-course-cover-28-dec.jpg');
  });

  test('ขั้นตอน 2570: ใช้คำบอกโครงสร้างตามฉบับลูกค้าและภาพปกจากไฟล์ต้นฉบับ', async () => {
    const contentUrl = new URL('../database/seeds/project-website/content.json', import.meta.url);
    const content = JSON.parse(await fs.readFile(contentUrl, 'utf8'));
    const steps = JSON.stringify(content.steps);
    assert.match(steps, /เจาะลึกครบ ทั้ง 13 หลักสูตร/);
    assert.doesNotMatch(steps, /13 เนื้อหา|ผู้ประสานงาน|สอบถามข้อมูลเพิ่มเติม/);

    const manifestUrl = new URL('../database/seeds/project-website/website-refresh-28-12-2026.json', import.meta.url);
    const manifest = JSON.parse(await fs.readFile(manifestUrl, 'utf8'));
    assert.equal(manifest.steps.file, '51-steps-cover-28-dec.jpg');
  });

  test('หลักสูตร: จัดโดย ทำไมต้องอบรม จุดเด่นมีหัวข้อ การ์ดรูปแบบการอบรม โครงสร้าง และขั้นตอนเข้าเรียน', async () => {
    const admin = await s.adminClient('admin');
    const img = await upload(admin);
    const r = await save(admin, 'course', (c) => {
      const x = c.sections;
      Object.assign(x.intro, { title: 'หลักสูตร', tagline: 'คำโปรย', text: '', org: 'จัดโดย มูลนิธิ <ก>' });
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
    assert.match(page, /<div class="course-intro-card"><h3>คำโปรย<\/h3><p class="org">จัดโดย มูลนิธิ &#60;ก&#62;<\/p><\/div>/);
    assert.match(page, /<p class="lead pl">ถูกต้องตามกฎหมาย<\/p><ul class="facts"><li><h3>บังคับใช้<\/h3><p class="pl">ตามประกาศ<\/p><\/li><li><h3>ปลอดภัย<\/h3><\/li><\/ul>/);
    assert.match(page, /<ul class="ticks"><li><strong>ครบจบ<\/strong> <span class="pl">เรียนครบ 13<\/span><\/li><li class="pl">ข้อความอย่างเดียว<\/li><\/ul>/);
    assert.match(page, /<ul class="format-cards"><li><img src="\/site\/[0-9a-f]{8}\.webp" width="1200" height="800" alt="ภาพรูปแบบที่ 1" loading="lazy"><div><h3>รูปแบบที่ 1<\/h3><p class="pl">ออนไลน์ 100%<\/p><\/div><\/li><li><div><h3>รูปแบบที่ 2<\/h3><\/div><\/li><\/ul>/);
    assert.match(page, /<section class="block" id="structure"><h2>โครงสร้าง<\/h2><p class="section-subtitle">13 หลักสูตร · 43 บทเรียน · เรียนออนไลน์ได้ตลอด 1 เดือน<\/p><div class="course-structure-card">/);
    assert.match(page, /<p class="section-subtitle">เข้าสู่ระบบ MJUMOOC เพื่อเริ่มเรียนออนไลน์<\/p><div class="course-access-card"><h3>การเข้าถึงหลักสูตร<\/h3><p class="pl">เข้าเว็บ<\/p><h3 class="sub">5 ขั้นตอน<\/h3><ol class="access-steps">[\s\S]*?<div class="gallery">/);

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
    assert.doesNotMatch(home, /id="openBox"/, 'หน้าแรกไม่มีการ์ดรุ่น');
    assert.match((await get('/apply.html')).text, /id="openBox"/, 'หน้าสมัครยังแสดงรายการรุ่น');
    await save(admin, 'home', (c) => { c.sections.schedule.visible = false; return c; });
    assert.equal(sched((await get('/')).text), undefined, 'ซ่อนได้');
    assert.equal((await save(admin, 'home', (c) => { c.sections.schedule.title = 'ก'.repeat(121); return c; })).body.meta?.errors?.[0]?.field, 'content.sections.schedule.title');
  });

  test('หน้าแรก: เพิ่มข้อความและแถวโลโก้หลังหัวข้อย่อย พร้อมโปสเตอร์สีฟ้าก่อนสีส้ม', async () => {
    const admin = await s.adminClient('admin');
    const [logo, blue, orange] = await Promise.all([upload(admin), upload(admin), upload(admin)]);
    const copy = 'พัฒนาความรู้ร่วมกัน\n\nเพิ่มโอกาสเข้าถึงการเรียนรู้';
    const saved = await save(admin, 'home', (c) => {
      Object.assign(c.sections.path, {
        visible: true,
        title: 'เส้นทางสู่ร้านค้าคุณภาพ',
        subtitle: 'แนวทางพัฒนาสู่ร้านค้าการเกษตรคุณภาพ',
        partnersTitle: 'หน่วยงานและมหาวิทยาลัยเครือข่าย',
        foundationText: copy,
        logos: [{ file: logo, alt: 'โลโก้เครือข่าย' }],
        cards: [{ title: 'ข้อมูลการอบรมเดิม', text: 'คงไว้หลังข้อมูลใหม่', image: null }],
      });
      Object.assign(c.sections.schedule, {
        visible: true,
        title: 'กำหนดการอบรม 2570',
        text: 'เลือกแผนการอบรมที่เหมาะสมกับความสะดวกของท่าน',
        image: null,
        images: [{ file: blue, alt: 'โปสเตอร์สีฟ้า 850 บาท' }, { file: orange, alt: 'โปสเตอร์สีส้ม 1,000 บาท' }],
      });
      return c;
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const home = (await get('/')).text;
    const path = home.match(/<section class="path">([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.ok(path.indexOf('แนวทางพัฒนาสู่ร้านค้าการเกษตรคุณภาพ') < path.indexOf('ข้อมูลการอบรมเดิม'));
    assert.ok(path.indexOf('ข้อมูลการอบรมเดิม') < path.indexOf('หน่วยงานและมหาวิทยาลัยเครือข่าย'));
    assert.ok(path.indexOf('หน่วยงานและมหาวิทยาลัยเครือข่าย') < path.indexOf('พัฒนาความรู้ร่วมกัน'));
    assert.ok(path.indexOf('พัฒนาความรู้ร่วมกัน') < path.indexOf('class="home-partner-logos"'));
    assert.ok(path.indexOf('class="home-foundation"') > path.indexOf('หน่วยงานและมหาวิทยาลัยเครือข่าย'), 'หัวข้ออยู่ภายนอกกรอบ .home-foundation');
    assert.match(path, /<h3>แนวทางพัฒนาสู่ร้านค้าการเกษตรคุณภาพ<\/h3>/);
    assert.match(path, /<h3 class="home-partners-title">หน่วยงานและมหาวิทยาลัยเครือข่าย<\/h3>/);
    const logoPosition = home.indexOf('class="home-partner-logos"');
    const schedulePosition = home.indexOf('class="schedule"');
    assert.ok(logoPosition >= 0 && schedulePosition > logoPosition, `logo at ${logoPosition}, schedule at ${schedulePosition}`);
    assert.match(path, /<img src="\/site\/[0-9a-f]{8}\.webp" width="1200" height="800" alt="โลโก้เครือข่าย" loading="lazy">/);
    const posters = home.match(/<section class="schedule"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.ok(posters.indexOf(`href="/site/${blue}"`) < posters.indexOf(`href="/site/${orange}"`));
    assert.ok(posters.includes('โปสเตอร์สีฟ้า 850 บาท'));
    assert.ok(posters.includes('โปสเตอร์สีส้ม 1,000 บาท'));
    assert.match(posters, /<p class="schedule-text">เลือกแผนการอบรมที่เหมาะสมกับความสะดวกของท่าน<\/p>/);
    assert.ok(posters.indexOf('class="schedule-text"') < posters.indexOf('โปสเตอร์สีฟ้า 850 บาท'), 'ข้อความอยู่ก่อนรูปโปสเตอร์');
    assert.ok(home.indexOf('class="cards"') < home.indexOf('class="schedule"'), 'การ์ดอยู่ต่อจากหัวข้อย่อย แล้วกำหนดการอยู่ถัดจากแถวโลโก้');

    const tooMany = await save(admin, 'home', (c) => {
      c.sections.schedule.images = Array.from({ length: 3 }, () => ({ file: blue, alt: 'โปสเตอร์' }));
      return c;
    });
    assert.ok(tooMany.body.meta.errors.some((e) => e.field.endsWith('schedule.images')));
  });

  test('ไม่แสดงผู้ประสานงานหรือกล่องสอบถาม แต่ช่องทางติดต่อท้ายเว็บยังอยู่', async () => {
    const admin = await s.adminClient('admin');
    await save(admin, 'footer', (c) => { Object.assign(c.sections.footer, { org: 'มูลนิธิ ก', coordinator: '' }); return c; });
    const r = await save(admin, 'footer', (c) => { c.sections.footer.coordinator = 'คุณ ข <ค>'; return c; });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    for (const path of ['/', '/course.html', '/steps.html', '/tracking.html']) {
      const html = (await get(path)).text;
      assert.doesNotMatch(html, /ผู้ประสานงาน|สอบถามข้อมูลเพิ่มเติม|askBox|foot-coord|howContact/);
      assert.match(html, /<nav aria-label="ติดต่อ" id="footContact">/, path);
      assert.doesNotMatch(html, /ผู้ประสานงาน\s*[:：]/);
    }
    assert.equal((await save(admin, 'footer', (c) => { c.sections.footer.coordinator = 'ก'.repeat(121); return c; })).body.meta?.errors?.[0]?.field, 'content.sections.footer.coordinator');
  });

  test('อินโฟกราฟิกไม่แสดงในหน้าขั้นตอนหรือหน้าแรก', async () => {
    const admin = await s.adminClient('admin');
    const pic = await upload(admin);
    await save(admin, 'steps', (c) => { Object.assign(c.sections.steps, { visible: true, image: { file: pic, alt: 'อินโฟกราฟิก <6> ขั้น' }, items: [{ title: 'กรอกแบบฟอร์ม', text: 'ก' }] }); return c; });
    assert.doesNotMatch((await get('/steps.html')).text, new RegExp(`/site/${pic}`));
    assert.doesNotMatch((await get('/')).text, /howTitle|how-wrap|how-pic/);
    // ซ่อนหมวดในหน้าย่อยแล้วภาพไม่แสดง แต่หน้าแรกยังไม่มีหมวดขั้นตอน
    await save(admin, 'steps', (c) => { Object.assign(c.sections.steps, { visible: false, image: { file: pic, alt: 'อินโฟกราฟิก' } }); return c; });
    assert.doesNotMatch((await get('/steps.html')).text, new RegExp(`/site/${pic}`));
    assert.doesNotMatch((await get('/')).text, /howTitle|how-wrap|how-pic/);
  });

  test('หน้าแรกไม่มีช่องทางติดต่อสอบถามแยกต่างหาก', async () => {
    const admin = await s.adminClient('admin');
    await save(admin, 'footer', (c) => { Object.assign(c.sections.footer, { visible: true, coordinator: 'คุณ ข <ค>' }); return c; });
    const home = (await get('/')).text;
    assert.doesNotMatch(home, /howTitle|howContact|สอบถามข้อมูลเพิ่มเติม|ผู้ประสานงาน/);
    assert.match(home, /<nav aria-label="ติดต่อ" id="footContact">/);
    // ไม่มีผู้ประสานงาน: การ์ดซ่อนไว้ก่อน shell.js เปิดเมื่อมีอีเมลหรือโทรศัพท์
  });
});
