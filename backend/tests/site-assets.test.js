import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startStack } from './helpers.js';

const A = '/api/v1/admin';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

// ตัวตรวจอ่านแค่ header ของภาพ จึงสร้างเฉพาะส่วนหัวให้ถูกรูปแบบ ส่วนท้ายใส่ไบต์สุ่มให้ hash ไม่ซ้ำกัน
let n = 0;
const webp = (w, h) => { const b = Buffer.alloc(48); b.write('RIFF', 0, 'latin1'); b.write('WEBP', 8, 'latin1'); b.write('VP8X', 12, 'latin1'); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); b.writeUInt32BE(++n, 40); return b; };
const upload = (c, buf, name = 'a.webp') => { const fd = new FormData(); fd.append('file', new Blob([buf]), name); return c.request('POST', `${A}/site/assets`, { form: fd }); };
const page = async (p) => (await fetch(s.base + p)).text();
const home = (hero = {}, path = {}) => ({
  seo: '',
  sections: {
    hero: { visible: true, title: 'อบรมร้านค้าการเกษตร', text: '', button: '', images: [], ...hero },
    path: { visible: true, title: '', intro: '', subtitle: '', cards: [], ...path },
    sessions: { visible: true, title: '', fee: '' },
  },
});
async function save(admin, content) {
  const cur = (await admin.get(`${A}/site/pages/home`)).body.data;
  return admin.put(`${A}/site/pages/home`, { revision: cur.revision, content });
}
const count = async () => (await s.query('SELECT COUNT(*) n FROM site_assets'))[0].n;

describe('เนื้อหาเว็บ: ภาพ', () => {
  test('อัปโหลดได้เฉพาะผู้มีสิทธิ์ ตรวจชนิดและขนาดจาก header แล้วเสิร์ฟแคชถาวร', async () => {
    assert.equal((await upload(await s.adminClient('training_staff'), webp(800, 400))).status, 403);
    const admin = await s.adminClient('admin');
    const big = [
      [webp(2001, 400), 400],
      [Buffer.concat([webp(800, 400), Buffer.alloc(2 * 1024 * 1024)]), 413],
    ];
    for (const [buf, status] of big) {
      const r = await upload(admin, buf);
      assert.equal(r.status, status);
      assert.equal(r.body.message, 'ภาพใหญ่เกินไป ลองภาพที่เล็กลง');
    }
    for (const bad of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), Buffer.from('GIF89a......')]) {
      const r = await upload(admin, bad, 'a.webp');
      assert.equal(r.status, 400);
      assert.match(r.body.message, /PNG, JPG หรือ WebP/);
    }
    const buf = webp(1600, 600);
    const r = await upload(admin, buf);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.match(r.body.data.file, /^[0-9a-f]{8}\.webp$/);
    assert.deepEqual([r.body.data.width, r.body.data.height], [1600, 600]);
    // อัปโหลดภาพเดิมซ้ำได้ไฟล์เดิม ไม่เก็บซ้ำ
    const again = await upload(admin, buf);
    assert.equal(again.body.data.file, r.body.data.file);
    const img = await fetch(`${s.base}/site/${r.body.data.file}`);
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/webp');
    assert.match(img.headers.get('cache-control'), /immutable/);
    assert.ok(Buffer.from(await img.arrayBuffer()).equals(buf));
    assert.equal((await fetch(`${s.base}/site/00000000.webp`)).status, 404);
    assert.equal((await fetch(`${s.base}/site/${r.body.data.file.replace('.webp', '.png')}`)).status, 404);
    const [audit] = await s.query("SELECT metadata_json FROM admin_audit_logs WHERE action = 'site.asset.upload' ORDER BY id DESC LIMIT 1");
    assert.ok(audit, 'เขียน Audit');
  });

  test('แบนเนอร์และการ์ดแสดงภาพพร้อม alt width height ภาพแรกโหลดทันที ภาพอื่น lazy', async () => {
    const admin = await s.adminClient('admin');
    const files = [];
    for (let i = 0; i < 3; i += 1) files.push((await upload(admin, webp(1600, 600))).body.data.file);
    const card = (await upload(admin, webp(800, 500))).body.data.file;
    const r = await save(admin, home(
      { images: files.map((file, i) => ({ file, alt: `ภาพที่ ${i + 1} <b>` })) },
      { title: 'เส้นทาง', cards: [{ title: 'ร้านค้า', text: '', image: { file: card, alt: 'หน้าร้าน' } }] },
    ));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const html = await page('/');
    const imgs = [...html.matchAll(/<picture class="slide[^"]*"><img [^>]*>/g)].map((m) => m[0]);
    assert.match(imgs[0], /^<picture class="slide is-on">/);
    assert.equal(imgs.length, 3);
    assert.match(imgs[0], new RegExp(`src="/site/${files[0]}" width="1600" height="600" alt="ภาพที่ 1 &#60;b&#62;"`));
    assert.doesNotMatch(imgs[0], /loading="lazy"/);
    assert.match(imgs[0], /fetchpriority="high"/);
    for (const x of imgs.slice(1)) assert.match(x, /loading="lazy"/);
    assert.equal([...html.matchAll(/<button type="button" class="dot"[^>]*aria-label="แสดงภาพที่ \d"/g)].length, 3);
    assert.match(html, new RegExp(`<img src="/site/${card}" width="800" height="500" alt="หน้าร้าน" loading="lazy"`));
    // หัวข้อและปุ่มอยู่หลังภาพใน HTML (บนมือถืออยู่ใต้ภาพ) และยังเป็นตัวอักษร
    assert.ok(html.indexOf('class="banner"') < html.indexOf('<h1 class="hero-title sr">อบรมร้านค้าการเกษตร</h1>'));
  });

  test('ภาพสไลด์สำหรับมือถือ: จอไม่เกิน 600px ใช้ภาพแนวตั้ง ภาพที่ไม่มีภาพมือถือใช้ภาพเดิม และภาพมือถือไม่ถูกลบเป็นภาพที่ไม่ใช้', async () => {
    const admin = await s.adminClient('admin');
    const wide = (await upload(admin, webp(1600, 490))).body.data.file;
    const wide2 = (await upload(admin, webp(1600, 491))).body.data.file;
    const tall = (await upload(admin, webp(756, 1344))).body.data.file;
    const bad = await save(admin, home({ images: [{ file: wide, alt: 'แบนเนอร์', mobile: { file: 'ffffffff.webp' } }] }));
    assert.equal(bad.status, 400, 'ภาพมือถือที่ไม่ได้อัปโหลดบันทึกไม่ได้');
    const r = await save(admin, home({ images: [{ file: wide, alt: 'แบนเนอร์', mobile: { file: tall } }, { file: wide2, alt: 'แบนเนอร์ 2' }] }));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const html = await page('/');
    assert.match(html, new RegExp(`<picture class="slide is-on"><source media="\\(max-width:600px\\)" srcset="/site/${tall}" width="756" height="1344"><img src="/site/${wide}" width="1600" height="490" alt="แบนเนอร์" fetchpriority="high"></picture>`));
    assert.match(html, new RegExp(`<picture class="slide"><img src="/site/${wide2}"[^>]*loading="lazy"></picture>`));
    // บันทึกซ้ำ (ภาพเดิม) แล้วภาพมือถือยังเปิดได้
    assert.equal((await save(admin, home({ images: [{ file: wide, alt: 'แบนเนอร์', mobile: { file: tall } }] }))).status, 200);
    assert.equal((await fetch(`${s.base}/site/${tall}`)).status, 200);
  });

  test('ภาพเดียวไม่มีจุด ไม่มีภาพแสดงหัวข้อบนพื้นสีธีม', async () => {
    const admin = await s.adminClient('admin');
    const file = (await upload(admin, webp(1600, 600))).body.data.file;
    await save(admin, home({ images: [{ file, alt: 'ภาพเดียว' }] }));
    let html = await page('/');
    assert.match(html, /class="banner" data-count="1"/);
    assert.doesNotMatch(html, /class="dot"/);
    await save(admin, home());
    html = await page('/');
    assert.doesNotMatch(html, /class="banner"/);
    assert.match(html, /class="hero hero-plain"/);
  });

  test('ตรวจเงื่อนไขภาพ: ต้องมี alt ไม่เกิน 6 ภาพ และต้องเป็นภาพที่อัปโหลดแล้ว', async () => {
    const admin = await s.adminClient('admin');
    const file = (await upload(admin, webp(1600, 600))).body.data.file;
    const errs = async (content) => (await save(admin, content)).body.meta?.errors?.map((e) => e.field) ?? [];
    assert.deepEqual(await errs(home({ images: [{ file, alt: '' }] })), ['content.sections.hero.images.0.alt']);
    assert.deepEqual(await errs(home({ images: Array.from({ length: 7 }, () => ({ file, alt: 'x' })) })), ['content.sections.hero.images']);
    assert.deepEqual(await errs(home({ images: [{ file: 'ffffffff.webp', alt: 'x' }] })), ['content.sections.hero.images.0.file']);
    assert.deepEqual(await errs(home({ images: [{ file: '../../etc.webp', alt: 'x' }] })), ['content.sections.hero.images.0.file']);
  });

  test('ภาพที่ไม่มีหน้าไหนใช้แล้วถูกลบตอนบันทึกครั้งถัดไป ภาพที่ยังใช้อยู่ไม่ถูกลบ', async () => {
    const admin = await s.adminClient('admin');
    const [a, b] = [(await upload(admin, webp(1600, 600))).body.data.file, (await upload(admin, webp(1600, 600))).body.data.file];
    await save(admin, home({ images: [{ file: a, alt: 'A' }, { file: b, alt: 'B' }] }));
    // ภาพที่เพิ่งอัปโหลดแต่ยังไม่ได้กดบันทึกหน้า ต้องไม่ถูกลบเพราะคนอื่นบันทึกหน้าอื่น
    const pending = (await upload(admin, webp(1600, 600))).body.data.file;
    // ภาพที่ค้างจากการอัปโหลดแล้วไม่ได้ใช้นานเกิน 1 วัน ถูกเก็บกวาดด้วย
    const stale = (await upload(admin, webp(1600, 600))).body.data.file;
    await s.query('UPDATE site_assets SET created_at = NOW() - INTERVAL 2 DAY WHERE sha256 LIKE :p', { p: `${stale.slice(0, 8)}%` });
    await save(admin, home({ images: [{ file: b, alt: 'B' }] }));
    const status = async (f) => (await fetch(`${s.base}/site/${f}`)).status;
    assert.equal(await status(a), 404);
    assert.equal(await status(b), 200);
    assert.equal(await status(pending), 200);
    assert.equal(await status(stale), 404);
    assert.ok(await count() >= 2);
  });
});
