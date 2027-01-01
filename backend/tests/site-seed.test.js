import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Client, startStack } from './helpers.js';

let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

const A = '/api/v1/admin';
const DOC_TITLE = 'เอกสารประกอบการอบรม หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร';
const PAGES = ['/about.html', '/course.html', '/steps.html', '/network.html'];
const SLIDER_FILES = [
  '40-home-slider-01.jpg',
  '41-home-slider-02.jpg',
  '42-home-slider-03.jpg',
  '43-home-slider-04.jpg',
  '44-home-slider-05.jpg',
];
const NETWORK_BANNER_FILE = '45-network-banner.jpg';
const POSTER_FILES = ['46-poster-2570-blue.jpg', '47-poster-2570-orange.jpg'];
const COURSE_STEPS_COVER_FILES = ['48-course-cover.png', '49-steps-cover.png'];
const ABOUT_COPY = [
  'มูลนิธิคลังสมองสหกรณ์ไทย ร่วมกับกรมวิชาการเกษตรและมหาวิทยาลัยเครือข่าย',
  'มุ่งพัฒนาศักยภาพบุคลากรและผู้ประกอบการด้านวัตถุอันตรายทางการเกษตร ผ่านระบบการเรียนรู้ออนไลน์ที่ทันสมัย พร้อมเปิดโอกาสให้ผู้เรียนเลือกมหาวิทยาลัยเครือข่ายที่สะดวก เพื่อเข้าร่วมกิจกรรมเสริมความรู้ ทบทวนบทเรียน และสอบวัดผลความรู้',
  'เรามุ่งสร้างโอกาสในการเข้าถึงองค์ความรู้ที่มีคุณภาพ ส่งเสริมการเรียนรู้ตลอดชีวิต และยกระดับมาตรฐานการดำเนินงานของร้านจำหน่ายวัตถุอันตรายทางการเกษตร เพื่อสนับสนุนระบบการเกษตรที่ปลอดภัยและยั่งยืน',
];
const HOME_FOUNDATION_COPY = [
  'มูลนิธิคลังสมองเพื่อสหกรณ์ไทย ร่วมกับ กรมวิชาการเกษตร และ มหาวิทยาลัยเครือข่าย',
  'มุ่งพัฒนาศักยภาพบุคลากรและผู้ประกอบการด้านวัตถุอันตรายทางการเกษตร ผ่านระบบการเรียนรู้ออนไลน์ที่ทันสมัย พร้อมเปิดโอกาสให้ผู้เรียนเลือกมหาวิทยาลัยเครือข่ายที่สะดวก เพื่อเข้าร่วมกิจกรรมเสริมความรู้ ทบทวนบทเรียน และสอบวัดผลความรู้',
  'เรามุ่งสร้างโอกาสในการเข้าถึงองค์ความรู้ที่มีคุณภาพ ส่งเสริมการเรียนรู้ตลอดชีวิต และยกระดับมาตรฐานการดำเนินงานของร้านจำหน่ายวัตถุอันตรายทางการเกษตร เพื่อสนับสนุนระบบการเกษตรที่ปลอดภัยและยั่งยืน',
];
const get = async (p) => { const r = await fetch(s.base + p); return { status: r.status, text: await r.text() }; };
const menu = (html) => [...html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const setting = async (k) => (await s.query('SELECT setting_value v FROM system_settings WHERE setting_key = :k', { k }))[0]?.v;
const pages = async () => Object.fromEntries((await s.query('SELECT page_key k, content_json j FROM site_pages')).map((r) => [r.k, JSON.parse(r.j)]));
async function sliderSeedFiles() {
  const fs = await import('node:fs/promises');
  const crypto = await import('node:crypto');
  const dir = new URL('../database/seeds/project-website/', import.meta.url);
  const { images } = JSON.parse(await fs.readFile(new URL('home-slider-2026.json', dir), 'utf8'));
  return Promise.all(images.map(async (image) => {
    const data = await fs.readFile(new URL(image.file, dir));
    return { ...image, data, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  }));
}
async function homeNetworkSeed() {
  const fs = await import('node:fs/promises');
  const crypto = await import('node:crypto');
  const dir = new URL('../database/seeds/project-website/', import.meta.url);
  const manifest = JSON.parse(await fs.readFile(new URL('home-network-2026.json', dir), 'utf8'));
  const images = [
    ...manifest.home.logos,
    manifest.network.banner,
    ...manifest.posters,
  ];
  const files = await Promise.all(images.map(async (image) => {
    const data = await fs.readFile(new URL(image.file, dir));
    return { ...image, data, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  }));
  return { manifest, files };
}
async function courseStepsCoverSeed() {
  const fs = await import('node:fs/promises');
  const crypto = await import('node:crypto');
  const dir = new URL('../database/seeds/project-website/', import.meta.url);
  const manifest = JSON.parse(await fs.readFile(new URL('course-steps-covers-2026.json', dir), 'utf8'));
  const files = await Promise.all(Object.values(manifest).map(async (image) => {
    const data = await fs.readFile(new URL(image.file, dir));
    return { ...image, data, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  }));
  return { manifest, files };
}
async function prepareSliderSeedRun() {
  const keys = [
    'site_seeded', 'site_banner_seeded', 'site_document_seeded', 'site_about_cover_seeded',
    'site_course_table_seeded', 'site_2570_seeded', 'site_customer_website_update_2026_seeded',
    'catalog_2570_seeded', 'legal_draft_seeded', 'site_website_refresh_28_dec_2026_seeded',
    'site_home_network_refresh_2026_seeded', 'site_course_steps_cover_2026_seeded',
    'site_home_slider_refresh_28_dec_2026_seeded', 'site_network_expertise_2026_seeded',
    'site_home_slider_mobile_square_2026_seeded',
  ];
  for (const key of keys) await s.query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:key, '1')", { key });
  await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_refresh_2026_seeded'");
}
async function addSliderFixtureAsset(label) {
  const crypto = await import('node:crypto');
  const data = Buffer.from(label);
  const sha256 = crypto.createHash('sha256').update(data).digest('hex');
  await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, 'image/webp', 10, 10, :data)", { sha256, data });
  return { file: `${sha256.slice(0, 8)}.webp`, sha256 };
}
async function reseed() {
  const { seed } = await import('../src/utils/migrator.js');
  const { forgetSite } = await import('../src/services/siteService.js');
  const r = await seed();
  forgetSite();
  return r;
}

describe('เนื้อหาเว็บตั้งต้น', () => {
  test('หลายโปรเซสเริ่มพร้อมกัน seed ไม่ชนกัน (ใช้ล็อกเดียวกับ migrate)', async () => {
    const { seed } = await import('../src/utils/migrator.js');
    await Promise.all(Array.from({ length: 4 }, () => seed()));
  });

  test('ชุดติดตั้งใหม่: ไม่มีเนื้อหาของมูลนิธิ ไม่มีภาพ และหน้าเนื้อหาไม่อยู่ในเมนู', async () => {
    await reseed();
    assert.equal(await setting('site_seeded'), undefined);
    assert.equal(await setting('site_customer_website_update_2026_seeded'), undefined);
    assert.equal(await setting('site_home_slider_refresh_2026_seeded'), undefined);
    assert.equal(await setting('site_home_slider_refresh_28_dec_2026_seeded'), undefined);
    assert.equal(await setting('site_course_steps_cover_2026_seeded'), undefined);
    assert.equal(await setting('site_website_refresh_28_dec_2026_seeded'), undefined);
    assert.equal(await setting('site_network_expertise_2026_seeded'), undefined);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), 0);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_pages'))[0].n), 0);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_documents'))[0].n), 0, 'ไม่มีเอกสารอบรมของมูลนิธิ');
    assert.equal(Number((await s.query("SELECT COUNT(*) n FROM universities WHERE name = 'มหาวิทยาลัยแม่โจ้'"))[0].n), 0, 'ไม่มีมหาวิทยาลัยและรุ่นของมูลนิธิ');
    assert.equal(await setting('legal_controller_name'), undefined, 'ประกาศ PDPA ไม่มีชื่อมูลนิธิ');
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
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), 38, 'รวมภาพสไลด์มือถือ 5 ภาพ');
    const p = await pages();
    assert.deepEqual(Object.keys(p).sort(), ['about', 'course', 'footer', 'home', 'network', 'steps']);
    const h = p.home.sections;
    assert.equal(h.hero.title, 'หัวข้อที่ Admin เคยตั้ง');
    assert.ok(h.hero.text, 'ข้อความรองที่ไม่เคยตั้งใช้ของเอกสารลูกค้า');
    assert.equal(h.hero.images.length, 5);
    const fs = await import('node:fs/promises');
    const crypto = await import('node:crypto');
    const websiteRefresh = JSON.parse(await fs.readFile(new URL('../database/seeds/project-website/website-refresh-28-12-2026.json', import.meta.url), 'utf8'));
    const latestSlider = JSON.parse(await fs.readFile(new URL('../database/seeds/project-website/home-slider-28-12-2026.json', import.meta.url), 'utf8'));
    const slider = JSON.parse(await fs.readFile(new URL('../database/seeds/project-website/home-slider-2026.json', import.meta.url), 'utf8'));
    assert.deepEqual(slider.images.map((image) => image.file), SLIDER_FILES);
    assert.deepEqual(h.hero.images.map((image) => image.alt), latestSlider.images.map((image) => image.alt));
    for (const [index, image] of latestSlider.images.entries()) {
      const data = await fs.readFile(new URL(`../database/seeds/project-website/${image.file}`, import.meta.url));
      const sha256 = crypto.createHash('sha256').update(data).digest('hex');
      assert.equal(h.hero.images[index].file, `${sha256.slice(0, 8)}.jpg`);
      const [stored] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256 });
      assert.ok(stored?.data.equals(data), image.file);
    }
    assert.equal(await setting('site_home_slider_refresh_2026_seeded'), '1');
    assert.equal(await setting('site_home_slider_refresh_28_dec_2026_seeded'), '1');
    const { manifest: refresh, files: refreshFiles } = await homeNetworkSeed();
    assert.equal(await setting('site_home_network_refresh_2026_seeded'), '1');
    assert.equal(refresh.network.banner.file, NETWORK_BANNER_FILE);
    assert.deepEqual(refresh.posters.map((image) => image.file), POSTER_FILES);
    assert.equal(h.path.foundationText, HOME_FOUNDATION_COPY.join('\n\n'));
    assert.deepEqual(h.path.logos.map((image) => image.alt), refresh.home.logos.map((image) => image.alt));
    assert.equal(h.schedule.image, null, 'โปสเตอร์เดิมหนึ่งภาพถูกแทนด้วยรายการใหม่');
    assert.deepEqual(h.schedule.images.map((image) => image.file), refresh.posters.map((image) => {
      const match = refreshFiles.find((file) => file.file === image.file);
      return `${match.sha256.slice(0, 8)}.jpg`;
    }));
    assert.deepEqual(h.schedule.images.map((image) => image.alt), refresh.posters.map((image) => image.alt));
    assert.equal(p.network.sections.intro.title, 'เครือข่ายจัดการอบรม');
    assert.ok(p.network.sections.intro.image?.file, 'หน้าเครือข่ายใหม่ใช้แบนเนอร์เดิม');
    assert.equal(p.network.sections.posters.visible, false);
    assert.deepEqual(p.network.sections.posters.images, []);
    const { files: coverFiles } = await courseStepsCoverSeed();
    assert.equal(await setting('site_course_steps_cover_2026_seeded'), '1');
    assert.deepEqual(COURSE_STEPS_COVER_FILES, coverFiles.map((image) => image.file));
    for (const key of ['course', 'steps']) {
      const source = websiteRefresh[key];
      const data = await fs.readFile(new URL(`../database/seeds/project-website/${source.file}`, import.meta.url));
      const sha256 = crypto.createHash('sha256').update(data).digest('hex');
      const storedImage = p[key].sections.cover.image;
      assert.deepEqual(storedImage, { file: `${sha256.slice(0, 8)}.jpg`, alt: source.alt });
      const [stored] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256 });
      assert.ok(stored?.data.equals(data), source.file);
    }
    for (const image of refreshFiles) {
      const [stored] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 });
      assert.ok(stored?.data.equals(image.data), image.file);
    }
    assert.equal(h.path.cards.length, 3);
    assert.equal(h.sessions.fee, 'ค่าลงทะเบียน 1,000 บาท');
    assert.deepEqual(h.schedule.images.map((image) => image.alt), [
      'โปสเตอร์สีฟ้ากำหนดการอบรมประจำปี 2570 ค่าลงทะเบียน 850 บาท',
      'โปสเตอร์สีส้มกำหนดการอบรมประจำปี 2570 ค่าลงทะเบียน 1,000 บาท',
    ]);
    assert.equal(p.about.sections.intro.name, 'มูลนิธิคลังสมองสหกรณ์ไทย');
    assert.equal(p.about.sections.intro.text, ABOUT_COPY.join('\n\n'));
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
    assert.match(c.topics.image.alt, /หลักสูตรการอบรม/, 'ภาพตารางหลักสูตรอยู่ใต้ตารางตัวอักษร (ลูกค้าขอเพิ่มภายหลัง)');
    assert.equal(c.access.steps.length, 5);
    assert.equal(c.access.images.length, 2);
    assert.match(c.access.images[0].alt, /ขั้นตอนเข้าเรียน.*MJUMOOC/);
    assert.equal(c.access.images[1].alt, 'รูปสื่อแนะนำหลักสูตร');
    assert.deepEqual(p.steps.sections.steps.items.map((x) => x.title), ['กรอกแบบฟอร์ม', 'แนบเอกสาร', 'ติดตามสถานะ', 'เข้าอบรม', 'ติวและเสริมความรู้', 'สอบวัดผลและรับใบประกาศฯ']);
    assert.match(p.steps.sections.steps.items[3].note, /Pre-test 50 ข้อ/);
    assert.equal(p.steps.sections.steps.items.filter((x) => x.note).length, 1);
    assert.equal(h.how.visible, false, 'หมวดขั้นตอนหน้าแรกถูกปิด');
    assert.deepEqual(p.network.sections.expertise.logos.map((item) => item.name), [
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
    ]);
    assert.equal(p.network.sections.expertise.partners.length, 3);
    assert.equal(p.network.sections.expertise.partnersTitle, 'ผสานความเชี่ยวชาญ 3 ภาคส่วน เพื่อพัฒนาหลักสูตรที่ได้มาตรฐานและนำไปใช้ได้จริง');
    assert.equal(p.network.sections.posters.visible, false);
    assert.equal(p.network.sections.posters.title, '');
    assert.ok(p.footer.sections.footer.org);
    assert.equal(p.footer.sections.footer.coordinator, 'พงศ์ภัทร ศิริกุลปิยรัตน์');

    // ทุกภาพที่อ้างในเนื้อหามีอยู่จริงและเปิดได้
    const files = [...JSON.stringify(p).matchAll(/"file":"([0-9a-f]{8}\.(?:webp|jpg|png))"/g)].map((m) => m[1]);
    assert.equal(new Set(files).size, 36, 'รวมภาพสไลด์มือถือ 5 ภาพ');
    for (const f of new Set(files)) assert.equal((await fetch(`${s.base}/site/${f}`)).status, 200, f);

    const home = (await get('/')).text;
    assert.deepEqual(menu(home), ['/', ...PAGES]);
    assert.doesNotMatch(home, /howTitle|how-wrap|how-pic/, 'หน้าแรกไม่ render หมวดขั้นตอน');
    const steps = (await get('/steps.html')).text.match(/<ol class="steps">([\s\S]*?)<\/ol>/)?.[1];
    assert.ok(steps, 'หน้าย่อยยัง render รายการขั้นตอน');
    assert.deepEqual([...steps.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]), p.steps.sections.steps.items.map((x) => x.title));
    assert.match(home, /หัวข้อที่ Admin เคยตั้ง/);
    for (const x of PAGES) assert.equal((await get(x)).status, 200, x);
    const about = (await get('/about.html')).text;
    const intro = about.match(/<section class="block" id="intro">([\s\S]*?)<\/section>/)?.[1];
    for (const text of ABOUT_COPY) assert.ok(intro?.includes(`<p class="pl">${text}</p>`), 'ข้อความแนะนำแสดงแยกตามย่อหน้าที่ลูกค้ายืนยัน');
    const course = (await get('/course.html')).text;
    const gallery = course.match(/<div class="gallery">([\s\S]*?)<\/div>/)?.[1] ?? '';
    assert.ok(gallery.indexOf(`alt="${c.access.images[0].alt}"`) < gallery.indexOf(`alt="${c.access.images[1].alt}"`), 'แกลเลอรีเรียงภาพ MJUMOOC ก่อนรูปผู้ควบคุมการขาย');
    assert.match(gallery, /width="\d+" height="\d+"/, 'ภาพมีมิติที่ได้จาก metadata');
    assert.doesNotMatch(course, /ผู้ประสานงาน|สอบถามข้อมูลเพิ่มเติม/);
    assert.match(course, /<th scope="col">หัวข้อ<\/th><th scope="col">วิทยากร<\/th><th scope="col">จำนวนบท<\/th>/, 'หัวคอลัมน์ใช้คำว่า วิทยากร ตามเอกสารลูกค้า');
    assert.match(course, /<tfoot><tr><th scope="row" colspan="2">รวม<\/th><td class="num">43<\/td>/);
    const network = (await get('/network.html')).text;
    assert.match(network, /<div class="page-cover page-cover-network">[\s\S]*?<h1 class="page-title">เครือข่ายจัดการอบรม<\/h1>/);
    assert.doesNotMatch(network, /กำหนดการอบรม ประจำปี 2570|poster-grid/);
    assert.match(home, /<section class="schedule" aria-labelledby="scheduleTitle"><h2 id="scheduleTitle">กำหนดการอบรม 2570<\/h2><p class="schedule-text">/);
    assert.match(home, /<p class="schedule-text">[\s\S]*?<div class="poster-grid">/);
    assert.doesNotMatch(home, /class="fee pl"|id="openBox"/);

    // เอกสารอบรมตั้งต้น: แถบดาวน์โหลดขึ้นทันที โหลดได้เป็น PDF
    const docs = await s.query('SELECT id, title FROM site_documents');
    assert.deepEqual(docs.map((d) => d.title), [DOC_TITLE]);
    assert.match(home, /<div class="dl-bar">/);
    assert.match((await get('/downloads.html')).text, new RegExp(DOC_TITLE));
    const pdf = await fetch(`${s.base}/site/docs/${docs[0].id}`);
    assert.equal(pdf.status, 200);
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  });

  test('อัปเดตภาพแบนเนอร์และปิดหมวดขั้นตอนครั้งเดียว แม้เครื่องผ่าน seed 2570 แล้ว', async () => {
    const crypto = await import('node:crypto');
    const before = await pages();
    const oldImage = async (label) => {
      const data = Buffer.from(label);
      const sha256 = crypto.createHash('sha256').update(data).digest('hex');
      await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, 'image/webp', 10, 10, :data)", { sha256, data });
      return { file: `${sha256.slice(0, 8)}.webp`, sha256 };
    };
    const oldSugarcane = await oldImage('legacy-sugarcane');
    const oldPineapple = await oldImage('legacy-pineapple');
    const home = structuredClone(before.home);
    home.sections.hero.images[2] = { ...home.sections.hero.images[2], file: oldSugarcane.file };
    home.sections.hero.images[3] = { ...home.sections.hero.images[3], file: oldPineapple.file, alt: 'ผู้ควบคุมการขายวัตถุอันตรายทางการเกษตรในไร่สับปะรด' };
    home.sections.how.visible = true;
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'home'", { json: JSON.stringify(home) });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_customer_website_update_2026_seeded'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('site_2570_seeded', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");

    await reseed();
    const updated = (await pages()).home;
    assert.equal(await setting('site_customer_website_update_2026_seeded'), '1');
    assert.equal(updated.sections.how.visible, false);
    assert.match(updated.sections.hero.images[2].alt, /ไร่อ้อย/);
    assert.match(updated.sections.hero.images[3].alt, /สวนทุเรียน/);
    assert.notEqual(updated.sections.hero.images[2].file, oldSugarcane.file);
    assert.notEqual(updated.sections.hero.images[3].file, oldPineapple.file);
    assert.deepEqual(updated.sections.hero.images[0], before.home.sections.hero.images[0]);
    assert.deepEqual(updated.sections.hero.images[1], before.home.sections.hero.images[1]);
    assert.deepEqual(updated.sections.hero.images.slice(4), before.home.sections.hero.images.slice(4));
    const hashes = new Set((await s.query('SELECT sha256 FROM site_assets')).map((x) => x.sha256));
    assert.ok(!hashes.has(oldSugarcane.sha256));
    assert.ok(!hashes.has(oldPineapple.sha256));
  });

  test('ภาพสไลด์ใหม่: Admin เอาภาพออกแล้วการ seed ไม่ใส่กลับมา', async () => {
    const admin = await s.adminClient('admin');
    const cur = (await admin.get(`${A}/site/pages/home`)).body.data;
    const images = structuredClone(cur.content.sections.hero.images);
    cur.content.sections.hero.images.shift();
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision: cur.revision, content: cur.content })).status, 200);
    await reseed();
    let imgs = (await pages()).home.sections.hero.images;
    assert.deepEqual(imgs, images.slice(1));
    assert.equal(await setting('site_home_slider_refresh_2026_seeded'), '1');

    const again = (await admin.get(`${A}/site/pages/home`)).body.data;
    again.content.sections.hero.images.shift();
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision: again.revision, content: again.content })).status, 200);
    await reseed();
    imgs = (await pages()).home.sections.hero.images;
    assert.deepEqual(imgs, images.slice(2), 'Admin เอาภาพออกแล้วต้องไม่กลับมา');
  });

  test('site:seed อัปเดตภาพครบชุดครั้งเดียวและรันพร้อมกันได้', async () => {
    const { seedSiteContent } = await import('../src/utils/migrator.js');
    await prepareSliderSeedRun();
    const old = await addSliderFixtureAsset('site-seed-old-home-slider');
    const originalAbout = structuredClone((await pages()).about);
    const about = structuredClone(originalAbout);
    about.sections.cover.image = { file: old.file, alt: 'ภาพที่หน้าอื่นยังใช้อยู่' };
    await s.query("UPDATE site_pages SET content_json = :json WHERE page_key = 'about'", { json: JSON.stringify(about) });
    const admin = await s.adminClient('admin');
    const page = (await admin.get(`${A}/site/pages/home`)).body.data;
    const home = page.content;
    home.sections.hero.images[0] = { file: old.file, alt: 'ภาพเก่าที่ต้องแทน' };
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision: page.revision, content: home })).status, 200);
    await s.query("UPDATE site_pages SET updated_by = NULL WHERE page_key = 'home'");

    try {
      const results = await Promise.all([seedSiteContent(), seedSiteContent()]);
      assert.equal(results.filter((r) => r.done).length, 1);
      assert.deepEqual(results.flatMap((r) => r.skippedPages), []);
      assert.equal(await setting('site_home_slider_refresh_2026_seeded'), '1');

      const sources = await sliderSeedFiles();
      const updated = (await pages()).home;
      assert.deepEqual(updated.sections.hero.images.map((image) => image.alt), sources.map((image) => image.alt));
      assert.deepEqual(updated.sections.hero.images.map((image) => image.file), sources.map((image) => `${image.sha256.slice(0, 8)}.jpg`));
      for (const source of sources) {
        const [stored] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: source.sha256 });
        assert.ok(stored?.data.equals(source.data), source.file);
      }
      assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: old.sha256 }))[0].n), 1);

      const revision = (await s.query("SELECT revision FROM site_pages WHERE page_key = 'home'"))[0].revision;
      assert.equal((await seedSiteContent()).done, false);
      assert.equal((await s.query("SELECT revision FROM site_pages WHERE page_key = 'home'"))[0].revision, revision);
    } finally {
      await s.query("UPDATE site_pages SET content_json = :json WHERE page_key = 'about'", { json: JSON.stringify(originalAbout) });
      await s.query('DELETE FROM site_assets WHERE sha256 = :sha256', { sha256: old.sha256 });
    }
  });

  test('ภาพปกหลักสูตรและขั้นตอน: seed ข้ามเฉพาะหน้าที่ Admin แก้ และไม่เพิ่มภาพของหน้านั้น', async () => {
    const original = await pages();
    const [{ id: adminId }] = await s.query('SELECT id FROM admin_users ORDER BY id LIMIT 1');
    const course = structuredClone(original.course);
    course.sections.cover.image = null;
    course.sections.intro.tagline = 'คำโปรยที่ Admin แก้';
    const steps = structuredClone(original.steps);
    steps.sections.cover.image = null;
    const setPage = (key, content, by = null) => s.query(
      'UPDATE site_pages SET content_json = :json, updated_by = :by WHERE page_key = :key',
      { key, json: JSON.stringify(content), by },
    );
    const { files } = await courseStepsCoverSeed();
    const courseAsset = files.find((image) => image.file === COURSE_STEPS_COVER_FILES[0]);
    const stepsAsset = files.find((image) => image.file === COURSE_STEPS_COVER_FILES[1]);
    await setPage('course', course, adminId);
    await setPage('steps', steps);
    for (const image of [courseAsset, stepsAsset]) await s.query('DELETE FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_course_steps_cover_2026_seeded'");

    try {
      const result = await reseed();
      assert.deepEqual(result.skippedPages, ['course']);
      assert.deepEqual((await pages()).course, course);
      assert.equal((await pages()).steps.sections.cover.image.file, `${stepsAsset.sha256.slice(0, 8)}.png`);
      assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: courseAsset.sha256 }))[0].n), 0);
      assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: stepsAsset.sha256 }))[0].n), 1);
    } finally {
      const { imageInfo } = await import('../src/utils/imageInfo.js');
      for (const image of [courseAsset, stepsAsset]) {
        const info = imageInfo(image.data);
        await s.query(`INSERT IGNORE INTO site_assets (sha256, mime, width, height, data)
          VALUES (:sha256, :mime, :width, :height, :data)`,
        { sha256: image.sha256, mime: info.mime, width: info.width, height: info.height, data: image.data });
      }
      await setPage('course', original.course);
      await setPage('steps', original.steps);
      const { forgetSite } = await import('../src/services/siteService.js');
      forgetSite();
    }
  });

  test('db:migrate ข้ามหน้าแรกที่ Admin แก้แล้วและไม่เพิ่มภาพที่ไม่ได้ใช้', async () => {
    const { seed } = await import('../src/utils/migrator.js');
    await prepareSliderSeedRun();
    const sources = await sliderSeedFiles();
    const admin = await s.adminClient('admin');
    const adminPage = (await admin.get(`${A}/site/pages/home`)).body.data;
    adminPage.content.sections.hero.title = 'หัวข้อที่ Admin แก้';
    assert.equal((await admin.put(`${A}/site/pages/home`, { revision: adminPage.revision, content: adminPage.content })).status, 200);
    for (const image of sources) await s.query('DELETE FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 });
    const before = (await pages()).home;
    const beforeRevision = (await s.query("SELECT revision FROM site_pages WHERE page_key = 'home'"))[0].revision;
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_refresh_2026_seeded'");
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_banner_seeded'");

    const result = await seed();
    assert.ok(result.skippedPages.includes('home'));
    assert.equal(await setting('site_home_slider_refresh_2026_seeded'), '1');
    assert.deepEqual((await pages()).home, before);
    assert.equal((await s.query("SELECT revision FROM site_pages WHERE page_key = 'home'"))[0].revision, beforeRevision);
    for (const image of sources) assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 }))[0].n), 0);
  });

  test('site:seed rollback ภาพ เนื้อหา และธงหากอัปเดตหน้าแรกผิดพลาด', async () => {
    const { seedSiteContent } = await import('../src/utils/migrator.js');
    await prepareSliderSeedRun();
    const sources = await sliderSeedFiles();
    for (const image of sources) await s.query('DELETE FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 });
    const old = await addSliderFixtureAsset('site-seed-rollback-home-slider');
    const home = structuredClone((await pages()).home);
    home.sections.hero.images = [{ file: old.file, alt: 'ภาพเดิมก่อน rollback' }];
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'home'", { json: JSON.stringify(home) });
    const snapshot = (await pages()).home;

    await s.query("CREATE TRIGGER fail_home_slider_refresh BEFORE UPDATE ON site_pages FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced slider seed failure'");
    try {
      await assert.rejects(seedSiteContent());
    } finally {
      await s.query('DROP TRIGGER fail_home_slider_refresh');
    }
    assert.equal(await setting('site_home_slider_refresh_2026_seeded'), undefined);
    assert.deepEqual((await pages()).home, snapshot);
    for (const image of sources) assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 }))[0].n), 0);

    await seedSiteContent();
    assert.equal(await setting('site_home_slider_refresh_2026_seeded'), '1');
    assert.deepEqual((await pages()).home.sections.hero.images.map((image) => image.alt), sources.map((image) => image.alt));
  });

  test('ภาพปกหน้ารู้จักมูลนิธิ: เครื่องที่ใช้งานอยู่ได้ภาพครั้งเดียวแม้ Admin เคยแก้หน้านี้ และเอาออกแล้วไม่กลับมา', async () => {
    const admin = await s.adminClient('admin');
    const seeded = (await pages()).about.sections.cover.image;
    assert.match(seeded.alt, /ทุ่งนา/);
    // จำลองเครื่องจริงก่อนมีช่องภาพปก: Admin บันทึกหน้านี้เองแล้ว และยังไม่มีภาพปก
    const cur = (await admin.get(`${A}/site/pages/about`)).body.data;
    cur.content.sections.cover.image = null;
    cur.content.sections.intro.motto = 'คำขวัญที่ Admin แก้';
    assert.equal((await admin.put(`${A}/site/pages/about`, { revision: cur.revision, content: cur.content })).status, 200);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_about_cover_seeded'");

    await reseed();
    const about = (await pages()).about.sections;
    assert.deepEqual(about.cover.image, seeded);
    assert.equal(about.intro.motto, 'คำขวัญที่ Admin แก้', 'ไม่ทับข้อความที่ Admin แก้');
    const [row] = await s.query("SELECT updated_by FROM site_pages WHERE page_key = 'about'");
    assert.notEqual(row.updated_by, null, 'ยังจำได้ว่า Admin เคยแก้หน้านี้ seed รอบหน้าจึงไม่ทับ');
    assert.match((await get('/about.html')).text, new RegExp(`<div class="page-cover"><img src="/site/${seeded.file}"`));

    const again = (await admin.get(`${A}/site/pages/about`)).body.data;
    again.content.sections.cover.image = null;
    assert.equal((await admin.put(`${A}/site/pages/about`, { revision: again.revision, content: again.content })).status, 200);
    await reseed();
    assert.equal((await pages()).about.sections.cover.image, null, 'Admin เอาออกแล้วต้องไม่กลับมา');
  });

  test('ภาพตารางหลักสูตร: เครื่องที่ใช้งานอยู่ได้ภาพใต้ตารางครั้งเดียวแม้ Admin เคยแก้หน้านี้ และเอาออกแล้วไม่กลับมา', async () => {
    const admin = await s.adminClient('admin');
    const seeded = (await pages()).course.sections.topics.image;
    assert.match(seeded.alt, /หลักสูตรการอบรม.*43 บท/);
    const cur = (await admin.get(`${A}/site/pages/course`)).body.data;
    cur.content.sections.topics.image = null;
    cur.content.sections.intro.tagline = 'คำโปรยที่ Admin แก้';
    assert.equal((await admin.put(`${A}/site/pages/course`, { revision: cur.revision, content: cur.content })).status, 200);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_course_table_seeded'");

    await reseed();
    const course = (await pages()).course.sections;
    assert.deepEqual(course.topics.image, seeded);
    assert.equal(course.intro.tagline, 'คำโปรยที่ Admin แก้', 'ไม่ทับข้อความที่ Admin แก้');
    // ภาพอยู่ใต้ตาราง ตารางตัวอักษรยังเป็นข้อมูลหลัก
    assert.match((await get('/course.html')).text, new RegExp(`</table></div><figure class="fig"><a href="/site/${seeded.file}" target="_blank" rel="noopener"><img src="/site/${seeded.file}"`), 'จอแคบตัวอักษรในภาพเล็ก กดเปิดภาพเต็มได้');

    const again = (await admin.get(`${A}/site/pages/course`)).body.data;
    again.content.sections.topics.image = null;
    assert.equal((await admin.put(`${A}/site/pages/course`, { revision: again.revision, content: again.content })).status, 200);
    await reseed();
    assert.equal((await pages()).course.sections.topics.image, null, 'Admin เอาออกแล้วต้องไม่กลับมา');
  });

  test('รุ่นปี 2570: ระบบเดิมได้ 9 มหาวิทยาลัย × 3 รุ่นตามโปสเตอร์ครั้งเดียว ไม่ซ้ำของที่ Admin ตั้งไว้', async () => {
    const n = async (sql) => Number((await s.query(sql))[0].n);
    // test ก่อนหน้า seed ระบบเดิมไปแล้ว ล้างให้เหมือนเครื่องจริงที่ยังไม่มีมหาวิทยาลัยของรุ่น 2570
    await s.query("DELETE FROM training_sessions WHERE session_name LIKE '%/2570'");
    await s.query("DELETE FROM universities WHERE name LIKE 'มหาวิทยาลัย%' AND name <> 'มหาวิทยาลัยทดสอบ'");
    // มหาวิทยาลัยที่ Admin เพิ่มเองก่อน deploy ต้องไม่ซ้ำ และรุ่นที่ตั้งไว้แล้วไม่ถูกเพิ่มซ้ำ
    const kps = (await s.query("INSERT INTO universities (name) VALUES ('มหาวิทยาลัยเกษตรศาสตร์ วิทยาเขตกำแพงแสน')")).insertId;
    const course = (await s.query("INSERT IGNORE INTO courses (code, name) VALUES ('HAZ-SALES-CONTROLLER', 'หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร')"), (await s.query("SELECT id FROM courses WHERE code = 'HAZ-SALES-CONTROLLER'"))[0].id);
    await s.query("INSERT INTO training_sessions (course_id, university_id, session_name, starts_at, ends_at, status) VALUES (:course, :kps, 'รุ่นที่ 1/2570', '2027-03-01 02:00:00', '2027-04-03 09:00:00', 'open')", { course, kps });
    // ไม่มีตัวเลือกข้อ 11 ที่ใช้งานอยู่ = ระบบใส่ 4 ช่วงให้
    await s.query("UPDATE lookup_options SET is_active = 0 WHERE category = 'shop_duration'");
    await s.query("DELETE FROM system_settings WHERE setting_key = 'catalog_2570_seeded'");
    try {
      await reseed();
      assert.equal(await setting('catalog_2570_seeded'), '1');
      const unis = await s.query("SELECT name FROM universities WHERE name LIKE 'มหาวิทยาลัย%' AND name <> 'มหาวิทยาลัยทดสอบ' ORDER BY sort_order, id");
      assert.equal(unis.length, 9);
      // ลำดับตามโปสเตอร์ ส่วนที่ Admin เพิ่มไว้เองคงลำดับเดิม
      assert.deepEqual(unis.slice(1, 3).map((u) => u.name), ['มหาวิทยาลัยแม่โจ้', 'มหาวิทยาลัยนเรศวร']);
      const rows = await s.query(`SELECT u.name, t.session_name, t.starts_at, t.ends_at, t.registration_opens_at o, t.registration_closes_at c, t.capacity, t.status, t.details
        FROM training_sessions t JOIN universities u ON u.id = t.university_id JOIN courses k ON k.id = t.course_id
        WHERE k.code = 'HAZ-SALES-CONTROLLER' AND t.session_name LIKE '%/2570' ORDER BY t.starts_at, u.sort_order`);
      assert.equal(rows.length, 27, '9 มหาวิทยาลัย × 3 รุ่น ไม่ซ้ำรุ่นที่ Admin ตั้งไว้');
      assert.equal(await n(`SELECT COUNT(*) n FROM training_sessions WHERE university_id = ${kps} AND session_name = 'รุ่นที่ 1/2570'`), 1);
      const utc = (d) => new Date(d).toISOString();
      const r1 = rows.find((r) => r.name === 'มหาวิทยาลัยแม่โจ้' && r.session_name === 'รุ่นที่ 1/2570');
      // วันตามโปสเตอร์ เวลาไทย: รับสมัคร 1–20 ก.พ. 2570 เรียนออนไลน์ 1 มี.ค. สอบ 3 เม.ย. 2570
      assert.equal(utc(r1.o), '2027-01-31T17:00:00.000Z');
      assert.equal(utc(r1.c), '2027-02-20T17:00:00.000Z', 'ปิดรับเมื่อสิ้นวันที่ 20');
      assert.equal(utc(r1.starts_at), '2027-03-01T02:00:00.000Z');
      assert.equal(utc(r1.ends_at), '2027-04-03T09:00:00.000Z');
      assert.equal(r1.capacity, null, 'ยังไม่จำกัดที่นั่ง');
      assert.equal(r1.status, 'open');
      assert.match(r1.details, /3 เมษายน 2570/);
      const r3 = rows.find((r) => r.name === 'มหาวิทยาลัยบูรพา' && r.session_name === 'รุ่นที่ 3/2570');
      assert.equal(utc(r3.o), '2027-06-10T17:00:00.000Z');
      assert.equal(utc(r3.ends_at), '2027-08-14T09:00:00.000Z');
      const opts = await s.query("SELECT label FROM lookup_options WHERE category = 'shop_duration' AND is_active = 1 ORDER BY sort_order");
      assert.deepEqual(opts.map((o) => o.label), ['ยังไม่เปิดร้าน', 'น้อยกว่า 1 ปี', '1–5 ปี', 'มากกว่า 5 ปี']);

      // ครั้งเดียว: Admin ลบรุ่นแล้วไม่กลับมา
      await s.query("DELETE FROM training_sessions WHERE session_name = 'รุ่นที่ 3/2570' AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.session_id = training_sessions.id)");
      await reseed();
      assert.equal(await n("SELECT COUNT(*) n FROM training_sessions WHERE session_name = 'รุ่นที่ 3/2570'"), 0);
    } finally {
      await s.query("UPDATE lookup_options SET is_active = 1 WHERE category = 'shop_duration' AND label = 'ทดสอบ'");
      await s.query("UPDATE lookup_options SET is_active = 0 WHERE category = 'shop_duration' AND label <> 'ทดสอบ'");
      await s.query("UPDATE training_sessions SET status = 'draft' WHERE session_name LIKE '%/2570'");
    }
  });

  test('ร่างประกาศ PDPA: ระบบเดิมได้ข้อมูลมูลนิธิครั้งเดียว ไม่ทับค่าที่ Admin กรอก และไม่เผยแพร่แทนผู้มีอำนาจ', async () => {
    await s.query("DELETE FROM system_settings WHERE setting_key LIKE 'legal\\_%'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('legal_copyright_owner', 'ค่าที่ Admin กรอก')");
    await reseed();
    const { getLegal } = await import('../src/services/legalService.js');
    const l = await getLegal();
    assert.equal(l.fields.controller_name, 'มูลนิธิคลังสมองสหกรณ์ไทย');
    assert.match(l.fields.controller_address, /อาคารวชิรานุสรณ์ ชั้น 8/);
    assert.match(l.fields.controller_contact, /065-512-1462/);
    assert.equal(l.fields.basis_main, 'contract');
    assert.match(l.fields.recipients, /กรมวิชาการเกษตร/);
    assert.deepEqual([l.fields.retention_applications, l.fields.retention_documents, l.fields.retention_rejected, l.fields.retention_chats, l.fields.retention_logs], ['60', '12', '6', '12', '90']);
    assert.match(l.fields.refund_policy, /เลื่อน.*1 ครั้ง/);
    assert.equal(l.fields.copyright_owner, 'ค่าที่ Admin กรอก', 'ไม่ทับค่าที่ Admin กรอก');
    // วันที่มีผลและการอนุมัติเป็นของผู้มีอำนาจ ระบบไม่ทำแทน
    assert.deepEqual(l.missing, ['effective_date']);
    assert.equal(l.approved, false);

    await s.query("DELETE FROM system_settings WHERE setting_key = 'legal_recipients'");
    await reseed();
    assert.equal((await getLegal()).fields.recipients, null, 'Admin ลบแล้วไม่กลับมา');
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

  test('เนื้อหา 2570: เครื่องที่ใช้งานอยู่ได้เนื้อหาใหม่ครั้งเดียว ไม่ทับหน้าที่ Admin แก้ ช่องทางติดต่อและเอกสารที่เปลี่ยนแล้ว', async () => {
    const crypto = await import('node:crypto');
    const fs = await import('node:fs/promises');
    const DIR = new URL('../database/seeds/project-website/', import.meta.url);
    const seedDoc = JSON.parse(await fs.readFile(new URL('document.json', DIR), 'utf8'));
    const newPdf = await fs.readFile(new URL(seedDoc.file, DIR));
    const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
    const asset = async (n) => {
      const data = Buffer.from(`old-image-${n}`);
      const h = sha(data);
      await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:h, 'image/webp', 10, 10, :data)", { h, data });
      return { sha: h, file: `${h.slice(0, 8)}.webp` };
    };
    const setPage = (key, content, by = null) => s.query('UPDATE site_pages SET content_json = :j, updated_by = :by WHERE page_key = :key', { key, j: JSON.stringify(content), by });
    const [{ id: adminId }] = await s.query('SELECT id FROM admin_users ORDER BY id LIMIT 1');

    // จำลองเครื่องที่ใส่เนื้อหาชุดก่อน 2570 ไว้แล้ว
    const before = await pages();
    const oldCourseImg = await asset(1);
    const oldPoster = await asset(2);
    await setPage('course', { seo: 'เก่า', sections: { intro: { title: 'หลักสูตรเก่า' }, topics: { title: 'เนื้อหาหลักสูตร', image: { file: oldCourseImg.file, alt: 'ตารางเก่า' }, rows: [{ topic: 'เก่า', speaker: '', hours: 44 }] } } });
    await setPage('steps', { seo: '', sections: { steps: { title: 'ขั้นตอนเก่า', items: Array.from({ length: 10 }, (_x, i) => ({ title: `ขั้น ${i + 1}`, text: '' })) }, faq: { title: 'คำถามที่พบบ่อย', items: [] } } });
    const home = structuredClone(before.home);
    delete home.sections.how; delete home.sections.schedule; home.sections.sessions.fee = '';
    await setPage('home', home);
    // หน้าเครือข่าย Admin แก้เองแล้ว (updated_by ไม่ว่าง) ต้องไม่ถูกทับ
    await setPage('network', { ...before.network, sections: { ...before.network.sections, posters: { visible: false, title: 'โปสเตอร์ของ Admin', images: [{ file: oldPoster.file, alt: 'โปสเตอร์เก่า' }] } } }, adminId);
    const footer = structuredClone(before.footer);
    delete footer.sections.footer.coordinator;
    await setPage('footer', footer);
    await s.query("DELETE FROM system_settings WHERE setting_key IN ('site_2570_seeded', 'contact_phone')");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('contact_email', 'admin-set@example.com') ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
    await s.query('DELETE FROM site_documents');
    // เอกสารตั้งต้นฉบับเดิม (เทียบด้วย sha256 ที่บันทึกไว้) และเอกสารที่ Admin อัปโหลดเอง
    await s.query("INSERT INTO site_documents (title, filename, size_bytes, sha256, data, sort_order) VALUES ('ตั้งต้นเดิม', 'a.pdf', 3, :h, 'old', 1), ('ของ Admin', 'b.pdf', 5, :h2, 'admin', 2)", { h: seedDoc.replaces[0], h2: sha('admin') });

    const r = await reseed();
    assert.deepEqual(r.skippedPages, ['network'], 'บอกหน้าที่ข้าม');
    assert.equal(await setting('site_2570_seeded'), '1');
    const p = await pages();
    assert.equal(p.course.sections.topics.rows.reduce((a, x) => a + x.hours, 0), 43);
    assert.equal(p.course.sections.format.cards.length, 2);
    assert.equal(p.steps.sections.steps.items.length, 6);
    assert.equal(p.home.sections.how.visible, false);
    assert.ok(p.home.sections.schedule.image);
    assert.equal(p.home.sections.sessions.fee, 'ค่าลงทะเบียน 1,000 บาท');
    assert.deepEqual(p.home.sections.hero, before.home.sections.hero, 'แบนเนอร์เดิมคงอยู่');
    assert.deepEqual(p.home.sections.path, before.home.sections.path, 'การ์ดเดิมคงอยู่');
    assert.equal(p.network.sections.posters.title, 'โปสเตอร์ของ Admin', 'หน้าที่ Admin แก้ไม่ถูกทับ');
    assert.equal(p.footer.sections.footer.coordinator, 'พงศ์ภัทร ศิริกุลปิยรัตน์');
    assert.equal(p.footer.sections.footer.address, before.footer.sections.footer.address);
    // ภาพใหม่ทั้งหมดเปิดได้ ภาพเก่าที่ไม่มีหน้าใช้แล้วถูกลบ ภาพที่หน้าของ Admin ยังใช้อยู่ไม่ถูกลบ
    for (const f of new Set([...JSON.stringify(p).matchAll(/"file":"([0-9a-f]{8}\.webp)"/g)].map((m) => m[1]))) assert.equal((await fetch(`${s.base}/site/${f}`)).status, 200, f);
    const shas = new Set((await s.query('SELECT sha256 FROM site_assets')).map((x) => x.sha256));
    assert.ok(!shas.has(oldCourseImg.sha), 'ภาพตารางเก่าถูกลบ');
    assert.ok(shas.has(oldPoster.sha), 'โปสเตอร์ที่หน้าเครือข่ายของ Admin ยังใช้อยู่');
    assert.equal(await setting('contact_phone'), '065 512 1462', 'ช่องที่ว่างได้ค่าของมูลนิธิ');
    assert.equal(await setting('contact_email'), 'admin-set@example.com', 'ช่องที่มีค่าแล้วไม่ทับ');
    const docs = await s.query('SELECT title, sha256, size_bytes FROM site_documents ORDER BY sort_order');
    assert.deepEqual(docs.map((d) => [d.title, d.sha256]), [['ตั้งต้นเดิม', sha(newPdf)], ['ของ Admin', sha('admin')]], 'แทนเฉพาะไฟล์ตั้งต้นเดิม');
    assert.equal(Number(docs[0].size_bytes), newPdf.length);
    const course = (await get('/course.html')).text;
    assert.match(course, /<td class="num">43<\/td>/);
    assert.doesNotMatch(course, /คุณพงศ์ภัทร ศิริกุลปิยรัตน์|ผู้ประสานงาน/);

    // รันซ้ำไม่ทำอะไร
    await setPage('steps', { seo: '', sections: { steps: { title: 'แก้หลังอัปเดต', items: [] } } });
    const again = await reseed();
    assert.deepEqual(again.skippedPages, []);
    assert.equal((await pages()).steps.sections.steps.title, 'แก้หลังอัปเดต');
  });

  test('npm run site:seed ใส่เนื้อหาให้เครื่องของมูลนิธิที่ brand_legacy เป็น 0 ได้ ครั้งเดียว', async () => {
    await s.query("DELETE FROM system_settings WHERE setting_key IN ('site_seeded', 'brand_hero_title', 'site_home_slider_refresh_2026_seeded', 'site_home_network_refresh_2026_seeded', 'site_course_steps_cover_2026_seeded', 'site_website_refresh_28_dec_2026_seeded', 'site_home_slider_refresh_28_dec_2026_seeded')");
    await s.query('DELETE FROM site_pages');
    await s.query('DELETE FROM site_assets');
    await s.query("UPDATE system_settings SET setting_value = '0' WHERE setting_key = 'brand_legacy'");
    await reseed();
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_pages'))[0].n), 0, 'migrate ไม่ใส่ให้ชุดติดตั้งใหม่');
    const { seedSiteContent } = await import('../src/utils/migrator.js');
    const { forgetSite } = await import('../src/services/siteService.js');
    assert.equal((await seedSiteContent()).done, true);
    forgetSite();
    assert.equal(await setting('site_2570_seeded'), '1', 'ติดตั้งครั้งแรกได้เนื้อหา 2570 แล้ว ไม่ต้องอัปเดตซ้ำ');
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), 37, 'รวมภาพสไลด์มือถือ 5 ภาพ');
    assert.deepEqual(menu((await get('/')).text), ['/', ...PAGES]);
    const head = (await get('/')).text.match(/<header class="site-head"[\s\S]*?<\/header>/)[0];
    assert.match(head, /<span class="org-logos">.*logo-coop\.webp.*logo-doa-official\.webp/, 'เครื่องของมูลนิธิที่ brand_legacy เป็น 0 ก็เห็นโลโก้หน่วยงานบนแถบเมนู');
    assert.match((await get('/')).text.match(/<footer[\s\S]*?<\/footer>/)[0], /org-logos.*logo-doa-official\.webp/);
    // ตราแบบทางการใช้ชื่อไฟล์ใหม่ (เบราว์เซอร์จำไฟล์ภาพไว้ 1 สัปดาห์) และไฟล์ตราสีเขียวเดิมไม่อยู่แล้ว
    assert.equal((await fetch(`${s.base}/assets/images/logo-doa-official.webp`)).status, 200);
    assert.equal((await fetch(`${s.base}/assets/images/logo-doa.webp`)).status, 404);
    assert.equal((await seedSiteContent()).done, false, 'รันซ้ำไม่ทำอะไร');
  });

  test('อัปเดตหน้าเว็บลูกค้า 4 หน้าในธุรกรรมเดียวและรันซ้ำได้', async () => {
    await s.query("UPDATE system_settings SET setting_value = '1' WHERE setting_key = 'brand_legacy'");
    await reseed();
    const before = await pages();
    const addOldAsset = async (label) => {
      const data = Buffer.from(label);
      const sha256 = (await import('node:crypto')).createHash('sha256').update(data).digest('hex');
      await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, 'image/webp', 10, 10, :data)", { sha256, data });
      return { file: `${sha256.slice(0, 8)}.webp`, sha256 };
    };
    const setPage = (key, content, updatedBy = null) => s.query('UPDATE site_pages SET content_json = :json, updated_by = :updatedBy WHERE page_key = :key', { key, json: JSON.stringify(content), updatedBy });
    const oldHomeSugarcane = await addOldAsset('pre-update-sugarcane');
    const oldHomePineapple = await addOldAsset('pre-update-pineapple');
    const oldMjumooc = await addOldAsset('pre-update-mjumooc');
    const oldLogo = await addOldAsset('pre-update-network-logo');
    const home = structuredClone(before.home);
    home.sections.hero.images[2].file = oldHomeSugarcane.file;
    home.sections.hero.images[3] = { ...home.sections.hero.images[3], file: oldHomePineapple.file, alt: 'ภาพสวนสับปะรดเดิม' };
    home.sections.how.visible = true;
    const about = structuredClone(before.about);
    about.sections.intro.text = 'ข้อความแนะนำเดิม';
    const course = structuredClone(before.course);
    course.sections.access.images = [{ file: oldMjumooc.file, alt: 'ภาพ MJUMOOC เดิม' }];
    const network = structuredClone(before.network);
    network.sections.expertise.logos = [{ logo: { file: oldLogo.file, alt: 'ตราเดิม' }, name: 'หน่วยงานเดิม' }];
    await setPage('home', home);
    await setPage('about', about);
    await setPage('course', course);
    await setPage('network', network);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_customer_website_update_2026_seeded'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('site_2570_seeded', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");

    const first = await reseed();
    assert.deepEqual(first.skippedPages, []);
    assert.equal(await setting('site_customer_website_update_2026_seeded'), '1');
    const updated = await pages();
    assert.equal(updated.home.sections.how.visible, false);
    assert.match(updated.home.sections.hero.images[2].alt, /ไร่อ้อย/);
    assert.match(updated.home.sections.hero.images[3].alt, /สวนทุเรียน/);
    assert.equal(updated.about.sections.intro.text, ABOUT_COPY.join('\n\n'));
    assert.equal(updated.about.sections.intro.name, before.about.sections.intro.name);
    assert.deepEqual(updated.course.sections.access.images.map((image) => image.alt), [
      'อินโฟกราฟิกขั้นตอนเข้าเรียนหลักสูตรผ่านระบบ MJUMOOC',
      'รูปผู้ควบคุมการขายวัตถุอันตรายทางการเกษตรพร้อมสื่อแนะนำหลักสูตร',
    ]);
    assert.deepEqual(updated.course.sections.access.steps, before.course.sections.access.steps);
    assert.equal(updated.network.sections.expertise.logos.length, 10);
    assert.deepEqual(updated.network.sections.expertise.partners, before.network.sections.expertise.partners);
    for (const old of [oldHomeSugarcane, oldHomePineapple, oldMjumooc, oldLogo]) {
      assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: old.sha256 }))[0].n), 0);
    }

    const stablePages = await pages();
    const revisions = await s.query("SELECT page_key k, revision FROM site_pages WHERE page_key IN ('home', 'about', 'course', 'network')");
    const rerun = await reseed();
    assert.deepEqual(rerun.skippedPages, []);
    assert.deepEqual(await pages(), stablePages);
    assert.deepEqual(await s.query("SELECT page_key k, revision FROM site_pages WHERE page_key IN ('home', 'about', 'course', 'network')"), revisions);
  });

  test('ข้ามหน้าเว็บที่ Admin แก้แล้ว แต่ยังอัปเดตหน้าอื่นและเก็บภาพที่หน้าเดิมใช้อยู่', async () => {
    const before = await pages();
    const crypto = await import('node:crypto');
    const data = Buffer.from('admin-network-logo');
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    const file = `${sha256.slice(0, 8)}.webp`;
    await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, 'image/webp', 10, 10, :data)", { sha256, data });
    const [{ id: adminId }] = await s.query('SELECT id FROM admin_users ORDER BY id LIMIT 1');
    const network = structuredClone(before.network);
    network.sections.expertise.logos = [{ logo: { file, alt: 'ตราที่ Admin เลือก' }, name: 'หน่วยงานของ Admin' }];
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = :adminId WHERE page_key = 'network'", { json: JSON.stringify(network), adminId });
    const about = structuredClone(before.about);
    about.sections.intro.text = 'ข้อความเดิมก่อนอัปเดต';
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'about'", { json: JSON.stringify(about) });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_customer_website_update_2026_seeded'");

    const result = await reseed();
    assert.deepEqual(result.skippedPages, ['network']);
    const updated = await pages();
    assert.equal(updated.about.sections.intro.text, ABOUT_COPY.join('\n\n'));
    assert.deepEqual(updated.network, network);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256 }))[0].n), 1);
    assert.equal((await s.query("SELECT updated_by FROM site_pages WHERE page_key = 'network'"))[0].updated_by, adminId);
  });

  test('อัปเดตเว็บไซต์ล้มเหลวแล้ว rollback ธง ภาพ และทุกหน้าพร้อมให้ลองใหม่', async () => {
    const crypto = await import('node:crypto');
    const fs = await import('node:fs/promises');
    const DIR = new URL('../database/seeds/project-website/', import.meta.url);
    const content = JSON.parse(await fs.readFile(new URL('content.json', DIR), 'utf8'));
    const seedImage = await fs.readFile(new URL(content.home.sections.hero.images[2].file, DIR));
    const seedSha = crypto.createHash('sha256').update(seedImage).digest('hex');
    const before = await pages();
    const oldData = Buffer.from('rollback-old-banner');
    const oldSha = crypto.createHash('sha256').update(oldData).digest('hex');
    await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, 'image/webp', 10, 10, :data)", { sha256: oldSha, data: oldData });
    const home = structuredClone(before.home);
    home.sections.hero.images[2].file = `${oldSha.slice(0, 8)}.webp`;
    home.sections.how.visible = true;
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'home'", { json: JSON.stringify(home) });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_customer_website_update_2026_seeded'");
    await s.query('DELETE FROM site_assets WHERE sha256 = :seedSha', { seedSha });
    const pageSnapshot = await pages();
    const assetCount = Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n);
    await s.query("CREATE TRIGGER fail_customer_website_update BEFORE UPDATE ON site_pages FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced seed failure'");
    try {
      await assert.rejects(reseed());
    } finally {
      await s.query('DROP TRIGGER fail_customer_website_update');
    }
    assert.equal(await setting('site_customer_website_update_2026_seeded'), undefined);
    assert.deepEqual(await pages(), pageSnapshot);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), assetCount);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :seedSha', { seedSha }))[0].n), 0);

    await reseed();
    assert.equal(await setting('site_customer_website_update_2026_seeded'), '1');
    assert.match((await pages()).home.sections.hero.images[2].alt, /ไร่อ้อย/);
  });

  test('หน้ารู้จักมูลนิธิ: โลโก้ในหมวดแนะนำไม่เอียง และหมวดเป้าหมายใช้ไอคอนเป้าเล็งมีธงตรงกลาง', async () => {
    const css = (await (await fetch(`${s.base}/assets/css/public.css`)).text()).replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').some((x) => x.trim() === sel)).map((m) => m[2]).join(';');
    assert.doesNotMatch(rules('.page-about #intro .fig'), /rotate/);
    // ไม่มีในชุดไอคอน (เป้าเล็ง + ธง ตามแบบลูกค้า) จึงเป็นไฟล์ SVG ในกล่องขาว
    const goal = rules('.page-about #goal>h2::before');
    assert.match(goal, /content:""/);
    assert.match(goal, /url\(\.\.\/images\/icon-goal\.svg\)/);
    const svg = await fetch(`${s.base}/assets/images/icon-goal.svg`);
    assert.equal(svg.status, 200);
    assert.match(await svg.text(), /<svg[^>]+viewBox="0 0 48 48"/);
  });

  test('อัปเดตหน้าแรกที่ยังไม่แก้ แต่ข้ามหน้าเครือข่ายที่ Admin แก้แล้ว', async () => {
    await prepareSliderSeedRun();
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('site_home_slider_refresh_2026_seeded', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    const before = await pages();
    const home = structuredClone(before.home);
    Object.assign(home.sections.path, { foundationText: '', logos: [] });
    Object.assign(home.sections.schedule, { image: null, images: [] });
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'home'", { json: JSON.stringify(home) });

    const network = structuredClone(before.network);
    Object.assign(network.sections.intro, { title: 'หัวข้อที่ Admin ตั้ง', image: null });
    network.sections.posters.images = [];
    const [{ id: adminId }] = await s.query('SELECT id FROM admin_users ORDER BY id LIMIT 1');
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = :adminId WHERE page_key = 'network'", { json: JSON.stringify(network), adminId });

    const { files } = await homeNetworkSeed();
    const banner = files.find((image) => image.file === NETWORK_BANNER_FILE);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_network_refresh_2026_seeded'");
    await s.query('DELETE FROM site_assets WHERE sha256 = :sha256', { sha256: banner.sha256 });

    const { seedSiteContent } = await import('../src/utils/migrator.js');
    const result = await seedSiteContent();
    assert.equal(result.done, true);
    assert.deepEqual(result.skippedPages, ['network']);
    const updated = await pages();
    assert.equal(updated.home.sections.path.foundationText, HOME_FOUNDATION_COPY.join('\n\n'));
    assert.equal(updated.home.sections.path.logos.length, 11);
    assert.equal(updated.home.sections.schedule.images.length, 2);
    assert.deepEqual(updated.network, network);
    assert.equal((await s.query("SELECT updated_by FROM site_pages WHERE page_key = 'network'"))[0].updated_by, adminId);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: banner.sha256 }))[0].n), 0, 'ไม่เพิ่มภาพปกของหน้าที่ข้าม');
    assert.equal(await setting('site_home_network_refresh_2026_seeded'), '1');
  });

  test('อัปเดตหน้าแรกและเครือข่าย rollback ธง ภาพ และเนื้อหาเมื่อบันทึกหน้าไม่สำเร็จ', async () => {
    await prepareSliderSeedRun();
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('site_home_slider_refresh_2026_seeded', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    const before = await pages();
    const home = structuredClone(before.home);
    Object.assign(home.sections.path, { foundationText: '', logos: [] });
    Object.assign(home.sections.schedule, { image: null, images: [] });
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'home'", { json: JSON.stringify(home) });
    const network = structuredClone(before.network);
    Object.assign(network.sections.intro, { title: 'เครือข่ายการจัดอบรม', image: null });
    network.sections.posters.images = [];
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'network'", { json: JSON.stringify(network) });

    const { files } = await homeNetworkSeed();
    for (const name of [NETWORK_BANNER_FILE, ...POSTER_FILES]) {
      const image = files.find((item) => item.file === name);
      await s.query('DELETE FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 });
    }
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_network_refresh_2026_seeded'");
    const pageSnapshot = await pages();
    const assetCount = Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n);
    await s.query("CREATE TRIGGER fail_home_network_refresh BEFORE UPDATE ON site_pages FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced seed failure'");
    try {
      const { seedSiteContent } = await import('../src/utils/migrator.js');
      await assert.rejects(seedSiteContent());
    } finally {
      await s.query('DROP TRIGGER fail_home_network_refresh');
    }

    assert.equal(await setting('site_home_network_refresh_2026_seeded'), undefined);
    assert.deepEqual(await pages(), pageSnapshot);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), assetCount);
    for (const image of files.filter((item) => [NETWORK_BANNER_FILE, ...POSTER_FILES].includes(item.file))) {
      assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: image.sha256 }))[0].n), 0);
    }
  });

  test('เนื้อหา 28 ธ.ค.: อัปเดตรูปและเครือข่ายครั้งเดียวโดยคงโปสเตอร์หน้าแรก', async () => {
    const fs = await import('node:fs/promises');
    const crypto = await import('node:crypto');
    const dir = new URL('../database/seeds/project-website/', import.meta.url);
    const manifest = JSON.parse(await fs.readFile(new URL('website-refresh-28-12-2026.json', dir), 'utf8'));
    const sliderManifest = JSON.parse(await fs.readFile(new URL('home-slider-28-12-2026.json', dir), 'utf8'));
    const sources = await Promise.all([manifest.home.sugarcane, manifest.course, manifest.steps].map(async (image) => {
      const data = await fs.readFile(new URL(image.file, dir));
      return { ...image, data, sha256: crypto.createHash('sha256').update(data).digest('hex') };
    }));
    const sliderSources = await Promise.all(sliderManifest.images.map(async (image) => {
      const data = await fs.readFile(new URL(image.file, dir));
      return { ...image, data, sha256: crypto.createHash('sha256').update(data).digest('hex') };
    }));
    await s.query("UPDATE system_settings SET setting_value = '1' WHERE setting_key = 'brand_legacy'");
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_seeded'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('site_website_refresh_28_dec_2026_seeded', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    await reseed();
    const old = await pages();
    await prepareSliderSeedRun();
    for (const key of [
      'site_home_slider_refresh_2026_seeded', 'site_home_network_refresh_2026_seeded',
      'site_course_steps_cover_2026_seeded', 'site_website_refresh_28_dec_2026_seeded',
    ]) await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES (:key, '1') ON DUPLICATE KEY UPDATE setting_value = '1'", { key });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_website_refresh_28_dec_2026_seeded'");
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_refresh_28_dec_2026_seeded'");
    await s.query("UPDATE site_pages SET updated_by = NULL WHERE page_key IN ('home', 'network', 'course', 'steps')");

    const result = await reseed();
    assert.equal(await setting('site_website_refresh_28_dec_2026_seeded'), '1');
    assert.deepEqual(result.skippedPages, []);
    const updated = await pages();
    const sugarcane = sources[0];
    assert.deepEqual(updated.home.sections.hero.images, sliderSources.map((image) => ({
      file: `${image.sha256.slice(0, 8)}.jpg`,
      alt: image.alt,
    })));
    assert.deepEqual(updated.home.sections.schedule.images, old.home.sections.schedule.images, 'โปสเตอร์หน้าแรกคงอยู่');
    for (const key of ['course', 'steps']) {
      const image = sources.find((source) => source.file === manifest[key].file);
      assert.deepEqual(updated[key].sections.cover.image, { file: `${image.sha256.slice(0, 8)}.jpg`, alt: manifest[key].alt });
    }
    assert.match(updated.course.seo, /เจาะลึกครบ ทั้ง 13 หลักสูตร/);
    assert.equal(updated.course.sections.intro.title, 'เกี่ยวกับหลักสูตร');
    assert.match(updated.course.sections.intro.text, /เรียนรู้ครบ 13 หลักสูตร/);
    assert.match(updated.course.sections.topics.title, /เจาะลึกครบ ทั้ง 13 หลักสูตร/);
    assert.match(updated.steps.seo, /เจาะลึกครบ ทั้ง 13 หลักสูตร/);
    assert.equal(updated.steps.sections.steps.title, 'ขั้นตอนการอบรม');
    assert.match(updated.steps.sections.steps.items[3].note, /เจาะลึกครบ ทั้ง 13 หลักสูตร/);

    const network = updated.network.sections;
    assert.equal(network.intro.title, 'เครือข่ายจัดการอบรม');
    assert.equal(network.intro.text, 'ผนึกกำลังความร่วมมือทางวิชาการ เชื่อมโยงเครือข่ายการเรียนรู้ สร้างมาตรฐานหลักสูตร และยกระดับความปลอดภัยภาคการเกษตรไทย');
    assert.equal(network.expertise.title, 'ความร่วมมือทางวิชาการและมาตรฐานการเรียนรู้');
    assert.equal(network.expertise.partnersTitle, 'บทบาทของพันธมิตรเครือข่าย');
    assert.deepEqual(network.expertise.partners.map((partner) => [partner.name, partner.role, partner.text]), [
      ['กรมวิชาการเกษตร', 'ศูนย์กลางองค์ความรู้และมาตรฐานวิชาการ', 'พัฒนาเนื้อหาหลักสูตรด้านวัตถุอันตรายทางการเกษตรให้ถูกต้อง ทันสมัย และสอดคล้องตามกฎหมายและมาตรฐานที่เกี่ยวข้อง'],
      ['มหาวิทยาลัยเครือข่าย', 'พันธมิตรการเรียนรู้และประเมินผล', 'ร่วมออกแบบการเรียนการสอน จัดอบรมเสริมการเรียนรู้ ดำเนินการสอบวัดผล และมอบประกาศนียบัตรรับรองมาตรฐานตามเกณฑ์หลักสูตร'],
    ]);
    assert.equal(network.expertise.image, null);
    assert.equal(network.together.title, 'ACADEMIC COLLABORATION NETWORK');
    assert.equal(network.together.text, 'เครือข่ายจัดการอบรม');
    assert.equal(network.posters.visible, false);
    assert.deepEqual(network.posters.images, []);
    for (const source of sources.slice(1)) {
      const [asset] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: source.sha256 });
      assert.ok(asset?.data.equals(source.data), source.file);
    }
    for (const source of sliderSources) {
      const [asset] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: source.sha256 });
      assert.ok(asset?.data.equals(source.data), source.file);
    }
    const networkHtml = (await get('/network.html')).text;
    const expertiseHtml = networkHtml.match(/<section class="block" id="expertise">([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.doesNotMatch(networkHtml, /กำหนดการอบรม ประจำปี 2570|poster-grid/);
    assert.doesNotMatch(expertiseHtml, /มูลนิธิคลังสมองสหกรณ์ไทย/);
    assert.equal((await get('/')).status, 200);

    const revision = (await s.query("SELECT revision FROM site_pages WHERE page_key = 'network'"))[0].revision;
    await reseed();
    assert.equal(await setting('site_website_refresh_28_dec_2026_seeded'), '1');
    assert.equal((await s.query("SELECT revision FROM site_pages WHERE page_key = 'network'"))[0].revision, revision);
  });

  test('เนื้อหา 28 ธ.ค.: ข้ามหน้าเครือข่ายที่ Admin แก้แล้ว', async () => {
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_legacy', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    await prepareSliderSeedRun();
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_refresh_2026_seeded'");
    await reseed();
    const network = (await pages()).network;
    const { id: adminId } = await s.newAdmin('super_admin');
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_website_refresh_28_dec_2026_seeded'");
    await s.query("UPDATE site_pages SET updated_by = :adminId WHERE page_key = 'network'", { adminId });

    const results = await Promise.all([reseed(), reseed()]);

    assert.equal(results.filter((result) => result.skippedPages.includes('network')).length, 1);
    assert.deepEqual(results.flatMap((result) => result.skippedPages), ['network']);
    assert.equal(await setting('site_website_refresh_28_dec_2026_seeded'), '1');
    assert.deepEqual((await pages()).network, network);
    assert.equal((await s.query("SELECT updated_by FROM site_pages WHERE page_key = 'network'"))[0].updated_by, adminId);
  });

  test('image slider 28 ธ.ค.: เปลี่ยนครบ 5 ภาพครั้งเดียว ข้ามหน้า Admin และรันพร้อมกันได้', async () => {
    const fs = await import('node:fs/promises');
    const crypto = await import('node:crypto');
    const dir = new URL('../database/seeds/project-website/', import.meta.url);
    const manifest = JSON.parse(await fs.readFile(new URL('home-slider-28-12-2026.json', dir), 'utf8'));
    const sources = await Promise.all(manifest.images.map(async (image) => {
      const data = await fs.readFile(new URL(image.file, dir));
      return { ...image, data, sha256: crypto.createHash('sha256').update(data).digest('hex') };
    }));
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_legacy', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    await prepareSliderSeedRun();
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_refresh_2026_seeded'");
    await reseed();
    await s.query("UPDATE site_pages SET updated_by = NULL WHERE page_key = 'home'");

    await s.query("DELETE FROM system_settings WHERE setting_key IN ('site_website_refresh_28_dec_2026_seeded', 'site_home_slider_refresh_28_dec_2026_seeded')");
    const results = await Promise.all([reseed(), reseed()]);
    assert.equal(results.length, 2);
    assert.equal(await setting('site_home_slider_refresh_28_dec_2026_seeded'), '1');
    const images = (await pages()).home.sections.hero.images;
    assert.deepEqual(images.map((image) => image.alt), manifest.images.map((image) => image.alt));
    for (const [index, source] of sources.entries()) {
      assert.equal(images[index].file, `${source.sha256.slice(0, 8)}.jpg`);
      const [stored] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: source.sha256 });
      assert.ok(stored?.data.equals(source.data), source.file);
      assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: source.sha256 }))[0].n), 1);
    }
    const revision = (await s.query("SELECT revision FROM site_pages WHERE page_key = 'home'"))[0].revision;
    await reseed();
    assert.equal((await s.query("SELECT revision FROM site_pages WHERE page_key = 'home'"))[0].revision, revision);

    const { id: adminId } = await s.newAdmin('super_admin');
    const before = (await pages()).home;
    const assetCount = Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_refresh_28_dec_2026_seeded'");
    await s.query("UPDATE site_pages SET updated_by = :adminId WHERE page_key = 'home'", { adminId });
    const result = await reseed();
    assert.deepEqual(result.skippedPages, ['home']);
    assert.deepEqual((await pages()).home, before);
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), assetCount);
  });

  test('หน้าเครือข่ายใหม่: คืนแบนเนอร์และแทนเนื้อหา เก็บ asset อื่นและข้ามหน้าที่ Admin แก้', async () => {
    const fs = await import('node:fs/promises');
    const crypto = await import('node:crypto');
    const dir = new URL('../database/seeds/project-website/', import.meta.url);
    const content = JSON.parse(await fs.readFile(new URL('content.json', dir), 'utf8'));
    const imageData = await fs.readFile(new URL(content.network.sections.expertise.image.file, dir));
    const imageHash = crypto.createHash('sha256').update(imageData).digest('hex');
    const bannerData = await fs.readFile(new URL(content.network.sections.intro.image.file, dir));
    const bannerHash = crypto.createHash('sha256').update(bannerData).digest('hex');
    const oldImage = await fs.readFile(new URL('14-expertise.webp', dir));
    const oldHash = crypto.createHash('sha256').update(oldImage).digest('hex');
    const names = content.network.sections.expertise.logos.map((item) => item.name);

    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_legacy', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    await prepareSliderSeedRun();
    await reseed();
    const oldAsset = `${oldHash.slice(0, 8)}.webp`;
    const before = (await pages()).network;
    before.sections.expertise.image = { file: oldAsset, alt: 'ภาพความเชี่ยวชาญเดิม' };
    before.sections.expertise.partners = before.sections.expertise.partners.slice(0, 2);
    before.sections.posters = { visible: true, title: 'โปสเตอร์เดิม', images: [] };
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = NULL WHERE page_key = 'network'", { json: JSON.stringify(before) });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_network_expertise_2026_seeded'");

    const result = await reseed();
    assert.deepEqual(result.skippedPages, []);
    assert.equal(await setting('site_network_expertise_2026_seeded'), '1');
    const updated = (await pages()).network;
    assert.equal(updated.sections.intro.title, 'เครือข่ายจัดการอบรม');
    assert.equal(updated.sections.intro.image.file, `${bannerHash.slice(0, 8)}.jpg`);
    assert.equal(updated.sections.expertise.partners.length, 3);
    assert.deepEqual(updated.sections.expertise.logos.map((item) => item.name), names);
    assert.equal(updated.sections.expertise.image.file, `${imageHash.slice(0, 8)}.webp`);
    assert.deepEqual(updated.sections.posters, { visible: false, title: '', images: [] });
    const [newAsset] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: imageHash });
    assert.ok(newAsset?.data.equals(imageData));
    const [bannerAsset] = await s.query('SELECT data FROM site_assets WHERE sha256 = :sha256', { sha256: bannerHash });
    assert.ok(bannerAsset?.data.equals(bannerData));
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :sha256', { sha256: oldHash }))[0].n), 0);
    const revision = (await s.query("SELECT revision FROM site_pages WHERE page_key = 'network'"))[0].revision;
    await reseed();
    assert.equal((await s.query("SELECT revision FROM site_pages WHERE page_key = 'network'"))[0].revision, revision);

    const { id: adminId } = await s.newAdmin('super_admin');
    const adminContent = (await pages()).network;
    adminContent.sections.intro.text = 'เนื้อหาที่ Admin แก้';
    await s.query("UPDATE site_pages SET content_json = :json, updated_by = :adminId WHERE page_key = 'network'", { json: JSON.stringify(adminContent), adminId });
    const assetCount = Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n);
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_network_expertise_2026_seeded'");
    const skipped = await reseed();
    assert.deepEqual(skipped.skippedPages, ['network']);
    assert.equal(await setting('site_network_expertise_2026_seeded'), '1');
    assert.equal((await pages()).network.sections.intro.text, 'เนื้อหาที่ Admin แก้');
    assert.equal(Number((await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n), assetCount);
  });
  test('ท้ายเว็บ: ชื่อผู้ประสานงานไม่มีคำว่า "คุณ" ครั้งเดียว แก้แม้ Admin เคยบันทึกหน้านี้ แต่ไม่แตะชื่อที่ Admin เปลี่ยนเอง', async () => {
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_legacy', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    await reseed();
    const flag = 'site_footer_coordinator_2026_seeded';
    const setName = async (name) => {
      const f = (await pages()).footer;
      f.sections.footer.coordinator = name;
      const { id: adminId } = await s.newAdmin('super_admin');
      await s.query("UPDATE site_pages SET content_json = :j, updated_by = :adminId WHERE page_key = 'footer'", { j: JSON.stringify(f), adminId });
    };
    await setName('คุณพงศ์ภัทร ศิริกุลปิยรัตน์');
    await s.query('DELETE FROM system_settings WHERE setting_key = :flag', { flag });
    await Promise.all([reseed(), reseed()]);
    assert.equal((await pages()).footer.sections.footer.coordinator, 'พงศ์ภัทร ศิริกุลปิยรัตน์');
    assert.equal(await setting(flag), '1');
    assert.equal((await new Client(s.base).get('/api/v1/catalog/site-info')).body.data.coordinatorName, 'พงศ์ภัทร ศิริกุลปิยรัตน์');

    await setName('คุณสมชาย ผู้ประสานงานใหม่');
    await s.query('DELETE FROM system_settings WHERE setting_key = :flag', { flag });
    await reseed();
    assert.equal((await pages()).footer.sections.footer.coordinator, 'คุณสมชาย ผู้ประสานงานใหม่', 'ชื่ออื่นที่ Admin ตั้งเองไม่ถูกแก้');
  });
  test('ภาพสไลด์มือถือ: สไลด์ชุด 28 ธ.ค. ได้ภาพแนวตั้งครั้งเดียว แม้ Admin เคยบันทึกหน้าแรก แต่ไม่แตะสไลด์ที่ Admin เปลี่ยนหรือใส่ภาพมือถือเอง', async () => {
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_legacy', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
    await prepareSliderSeedRun();
    await s.query("DELETE FROM system_settings WHERE setting_key IN ('site_home_slider_refresh_28_dec_2026_seeded', 'site_home_slider_mobile_square_2026_seeded')");
    await s.query("UPDATE site_pages SET updated_by = NULL WHERE page_key = 'home'");
    await reseed();
    const hero = (await pages()).home.sections.hero.images;
    assert.equal(hero.length, 5);
    for (const im of hero) {
      assert.ok(im.mobile?.file, im.file);
      const [a] = await s.query('SELECT width, height FROM site_assets WHERE LEFT(sha256, 8) = :h', { h: im.mobile.file.slice(0, 8) });
      assert.deepEqual([a.width, a.height], [1024, 1024]);
      assert.equal((await fetch(`${s.base}/site/${im.mobile.file}`)).status, 200);
    }
    assert.equal(new Set(hero.map((im) => im.mobile.file)).size, 5);
    assert.equal(await setting('site_home_slider_mobile_square_2026_seeded'), '1');
    const html = await (await fetch(`${s.base}/`)).text();
    assert.equal([...html.matchAll(/<source media="\(max-width:600px\)"/g)].length, 5);

    // Admin บันทึกหน้าแรกแล้ว: สไลด์ 1 เอาภาพมือถือออก สไลด์ 2 ใส่ภาพมือถือเอง สไลด์ 3 เปลี่ยนภาพหลัก สไลด์ 4 ยังเป็นภาพแนวตั้งชุดก่อน
    const { id: adminId } = await s.newAdmin('super_admin');
    const other = await addSliderFixtureAsset('ภาพของ Admin');
    const home = (await pages()).home;
    const [, second, third] = home.sections.hero.images;
    home.sections.hero.images[0].mobile = null;
    second.mobile = { file: other.file };
    third.file = other.file; third.mobile = null;
    const oldSha = `cae3d8fd${'0'.repeat(56)}`;
    await s.query("INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:oldSha, 'image/jpeg', 756, 1344, 'x')", { oldSha });
    home.sections.hero.images[3].mobile = { file: 'cae3d8fd.jpg' };
    await s.query("UPDATE site_pages SET content_json = :j, updated_by = :adminId WHERE page_key = 'home'", { j: JSON.stringify(home), adminId });
    await s.query("DELETE FROM system_settings WHERE setting_key = 'site_home_slider_mobile_square_2026_seeded'");
    await Promise.all([reseed(), reseed()]);
    const after = (await pages()).home.sections.hero.images;
    assert.equal(after[0].mobile.file, hero[0].mobile.file, 'สไลด์เดิมที่ยังไม่มีภาพมือถือได้ภาพ');
    assert.equal(after[1].mobile.file, other.file, 'ภาพมือถือที่ Admin ใส่เองไม่ถูกทับ');
    assert.equal(after[2].mobile, null, 'สไลด์ที่ Admin เปลี่ยนภาพไม่ได้ภาพมือถือของชุดเดิม');
    assert.equal(after[3].mobile.file, hero[3].mobile.file, 'ภาพแนวตั้งชุดก่อนถูกแทนด้วยภาพจัตุรัส');
    assert.equal((await s.query('SELECT COUNT(*) n FROM site_assets WHERE sha256 = :oldSha', { oldSha }))[0].n, 0, 'ภาพแนวตั้งที่ไม่มีหน้าใช้แล้วถูกลบ');
    assert.equal((await s.query("SELECT updated_by FROM site_pages WHERE page_key = 'home'"))[0].updated_by, adminId);
  });
});
