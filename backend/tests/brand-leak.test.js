import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { startStack } from './helpers.js';

// ชื่อและหลักสูตรของลูกค้าเจ้าแรก ต้องไม่หลุดไปถึงลูกค้ารายอื่น
const LEFTOVER = /E-Training|cipacmeeting|วัตถุอันตรายทางการเกษตร|LINE SMART TRAINING/i;
const ROOT = path.resolve(import.meta.dirname, '../..');
// ไฟล์ที่ต้องมีชื่อเจ้าเดิมโดยตั้งใจ: ค่าตั้งต้นของระบบเดิม (ลูกค้าเจ้าแรกต้องเห็นเหมือนก่อนอัปเดต)
const ALLOWED = new Set(['backend/src/config/brandDefaults.js']);
// เนื้อหาตั้งต้นของเว็บไซต์โครงการ ใส่ให้เฉพาะระบบเดิม (siteSeedService) ชุดติดตั้งใหม่ไม่ได้รับ
const ALLOWED_DIR = 'backend/database/seeds/project-website/';
const TEXT = /\.(js|mjs|cjs|html|css|json|xml|txt|webmanifest|svg|md)$/;

let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

/** ดึงสิ่งที่ผู้ใช้และ Google เห็นจากหน้าแรก ไว้เทียบกับหน้าแรกก่อนมีระบบแบรนด์ (fixtures/legacy-home.json) */
function homeFacts(html, appUrl) {
  const meta = (n) => html.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`))?.[1];
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1].replaceAll(appUrl, '{{APP}}'))['@graph'];
  return {
    title: html.match(/<title>(.*?)<\/title>/)[1],
    meta: Object.fromEntries(['description', 'og:title', 'og:description', 'og:site_name', 'twitter:title', 'twitter:description'].map((n) => [n, meta(n)])),
    sub: html.match(/<p class="sub">(.*?)<\/p>/)?.[1], course: html.match(/<p class="course">(.*?)<\/p>/)?.[1],
    faq: [...html.matchAll(/<details class="faq"><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)].map((m) => [m[1], m[2]]),
    // โลโก้และภาพเปลี่ยน path ตามระบบภาพแบรนด์ จึงไม่นำมาเทียบ
    ld: ld.filter((x) => x['@type'] !== 'Organization').map(({ logo, primaryImageOfPage, ...x }) => x),
  };
}
// ข้อมูลเดียวกับที่ใช้สร้าง fixtures/legacy-messages.json จากโค้ดก่อนมีระบบแบรนด์
const ROW = { application_no: 'ET25-00000001', course_name: 'หลักสูตรทดสอบ', university_name: 'มหาวิทยาลัยทดสอบ', session_name: 'รุ่นที่ 1', starts_at: new Date('2030-01-02T02:00:00Z'), ends_at: new Date('2030-01-03T09:00:00Z'), location: 'ห้อง 101', full_name: 'นายทดสอบ ระบบ', mobile: '0812345678', shop_name: 'ร้านทดสอบ', shop_duration: '1-3 ปี', receipt_name: 'นายทดสอบ ระบบ', email: 'a@example.com' };
const SITE = { contact_phone: '02-000-0000', contact_email: 'info@example.com' };

describe('ไม่มีชื่อเจ้าเดิมหลงเหลือ', () => {
  test('โค้ดใต้ backend/src backend/views frontend และข้อมูลตั้งต้นไม่มีชื่อเจ้าเดิม ยกเว้นไฟล์ในรายการยกเว้น', async () => {
    const hits = [];
    for (const dir of ['backend/src', 'backend/views', 'frontend', 'backend/database/seeds']) {
      for (const rel of await fs.readdir(path.join(ROOT, dir), { recursive: true })) {
        const p = `${dir}/${rel.split(path.sep).join('/')}`;
        if (!TEXT.test(p) || p.includes('/vendor/') || ALLOWED.has(p) || p.startsWith(ALLOWED_DIR)) continue;
        if (LEFTOVER.test(await fs.readFile(path.join(ROOT, p), 'utf8'))) hits.push(p);
      }
    }
    assert.deepEqual(hits, [], 'ใช้ค่าจากหน้าแบรนด์แทนการเขียนชื่อตายตัว');
    for (const p of ALLOWED) await fs.access(path.join(ROOT, p));
  });

  test('ระบบเดิมหลัง migrate: หน้าแรก อีเมลยืนยันการสมัคร และ Flex ต้อนรับ ตรงกับก่อนอัปเดต', async () => {
    const { forgetBrand, getBrand } = await import('../src/services/brandService.js');
    const keep = await s.query("SELECT setting_key k, setting_value v FROM system_settings WHERE setting_key LIKE 'brand\\_%'");
    // ระบบเดิม: brand_legacy = 1 และยังไม่ได้แก้ค่าใดในหน้าแบรนด์ (migration 014 ใส่ชื่อเดิมไว้)
    await s.query("DELETE FROM system_settings WHERE setting_key LIKE 'brand\\_%'");
    await s.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('brand_legacy', '1'), ('brand_name', 'E-Training'), ('brand_full_name', 'ระบบการอบรมออนไลน์')");
    forgetBrand();
    try {
      const home = JSON.parse(await fs.readFile(path.join(import.meta.dirname, 'fixtures/legacy-home.json'), 'utf8'));
      assert.deepEqual(homeFacts(await (await fetch(`${s.base}/`)).text(), s.base), home);

      const old = JSON.parse(await fs.readFile(path.join(import.meta.dirname, 'fixtures/legacy-messages.json'), 'utf8'));
      const brand = await getBrand();
      const app = (v) => JSON.parse(JSON.stringify(v).replaceAll(s.base, '{{APP}}'));
      const { registrationEmail } = await import('../src/services/emailTemplates.js');
      const { welcome } = await import('../src/services/chatTemplates.js');
      assert.deepEqual(app(registrationEmail(ROW, '1101700230708', SITE, brand)), old.email);
      // ข้อความแทนภาพเดิมเขียนชื่อ "LINE SMART TRAINING" ตายตัว ตอนนี้ใช้ชื่อเว็บ (ตกลงไว้ในใบ 02)
      const w = app(welcome('ทดสอบ', {}, brand));
      assert.equal(w.altText, 'ยินดีต้อนรับสู่ E-Training');
      assert.deepEqual({ ...w, altText: '' }, { ...old.welcome, altText: '' });
    } finally {
      await s.query("DELETE FROM system_settings WHERE setting_key LIKE 'brand\\_%'");
      for (const r of keep) await s.query('INSERT INTO system_settings (setting_key, setting_value) VALUES (:k, :v)', r);
      forgetBrand();
    }
  });

  test('ตั้งแบรนด์ทดสอบแล้ว ทุกหน้า อีเมล ข้อความ LINE ใบประกาศ manifest และ API ไม่มีชื่อเจ้าเดิม', async () => {
    const sa = await s.adminClient();
    const brand = { name: 'ศูนย์ทดสอบแบรนด์', fullName: 'ระบบอบรมของศูนย์ทดสอบ', org: 'บริษัท ทดสอบ จำกัด', courseName: 'หลักสูตรความปลอดภัยทดสอบ', aiName: 'น้องทดสอบ', colorPrimary: '#1d4ed8', colorSecondary: '#b45309' };
    assert.equal((await sa.put('/api/v1/admin/brand', brand)).status, 200);
    const check = (where, text) => {
      assert.doesNotMatch(text, LEFTOVER, where);
      return text;
    };

    // หน้าเว็บทุกไฟล์ที่เซิร์ฟเวอร์ส่ง และไฟล์ที่เติมค่าแบรนด์
    const pages = (await fs.readdir(path.join(ROOT, 'backend/views'), { recursive: true })).map((p) => p.split(path.sep).join('/')).filter((p) => /\.(html|webmanifest|xml|txt)$/.test(p) && !p.includes('vendor'));
    assert.ok(pages.includes('index.html') && pages.includes('admin/brand.html'));
    // หน้าเนื้อหาของเว็บไซต์โครงการไม่มีเนื้อหาในชุดติดตั้งใหม่ จึงตอบ 404 (หน้า 404 ก็ต้องไม่มีชื่อเจ้าเดิม)
    const empty = ['about.html', 'course.html', 'steps.html', 'network.html', 'downloads.html'];
    for (const p of pages) {
      const r = await fetch(`${s.base}/${p}`);
      assert.equal(r.status, empty.includes(p) ? 404 : 200, p);
      check(p, await r.text());
    }
    assert.match(check('/', await (await fetch(`${s.base}/`)).text()), /ศูนย์ทดสอบแบรนด์/);
    assert.match(check('/admin/brand.html', await (await fetch(`${s.base}/admin/brand.html`)).text()), /ศูนย์ทดสอบแบรนด์/);
    check('catalog/brand', await (await fetch(`${s.base}/api/v1/catalog/brand`)).text());
    check('site-info', await (await fetch(`${s.base}/api/v1/catalog/site-info`)).text());

    const { getBrand } = await import('../src/services/brandService.js');
    const b = await getBrand();
    const mail = await import('../src/services/emailTemplates.js');
    const chat = await import('../src/services/chatTemplates.js');
    const tpl = await import('../src/services/notificationTemplates.js');
    const { APPLICANT_TYPES, ADMIN_EVENTS } = await import('../src/config/notificationTypes.js');
    const json = (v) => JSON.stringify(v);

    // อีเมลทุกแบบ
    check('registrationEmail', json(mail.registrationEmail(ROW, '1101700230708', SITE, b)));
    check('alertEmail', json(mail.alertEmail({ subject: 'แจ้งเตือน', lines: ['ทดสอบ'], url: '/admin/' }, b)));
    for (const done of [true, false]) check(`erasureEmail ${done}`, json(mail.erasureEmail(done, { code: 'ABC', reason: 'ทดสอบ' }, SITE, b)));
    // ข้อความแจ้งเตือนทุกแบบตามที่ระบบส่งจริง (ข้อความที่ Admin ยังไม่แก้)
    const { items } = (await sa.get('/api/v1/admin/notifications/templates')).body.data;
    assert.equal(items.filter((t) => !t.custom).length, Object.keys(APPLICANT_TYPES).length);
    for (const t of items) {
      const m = tpl.compose({ tone: t.tone, heading: t.heading, body: t.body, button: t.button }, tpl.SAMPLE, { evaluationUrl: 'https://example.com/e' });
      check(`LINE ${t.key}`, json(tpl.toFlex(m, b)));
      check(`email ${t.key}`, json(mail.statusEmail(m, tpl.SAMPLE, b)));
    }
    for (const [k, e] of Object.entries(ADMIN_EVENTS)) check(`admin ${k}`, json(tpl.adminFlex(e, 3, b)));
    // LINE: ต้อนรับ AI และติดต่อ
    check('welcome', json(chat.welcome('ทดสอบ', {}, b)));
    assert.equal(chat.aiMessage('สวัสดี', b).sender.name, 'น้องทดสอบ');
    for (const ai of [true, false]) check(`contact ${ai}`, json(chat.contactMessage({}, ai)));
    check('HANDOFF', chat.HANDOFF);

    // ใบประกาศ: อ่านข้อความจาก PDF จริง ไม่ใช่แค่ข้อมูลที่ส่งเข้าไป
    const { preview } = await import('../src/services/certificateService.js');
    const { DEFAULT_LAYOUT } = await import('../src/utils/certificatePdf.js');
    const pdf = await preview(null, DEFAULT_LAYOUT, null);
    const { extractText, getDocumentProxy } = await import('unpdf');
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(pdf)), { mergePages: true });
    const meta = await (await getDocumentProxy(new Uint8Array(pdf))).getMetadata();
    check('PDF', `${text} ${json(meta.info)}`);
    assert.equal(meta.info.Author, 'ศูนย์ทดสอบแบรนด์');
    assert.match(text.replace(/\s+/g, ''), /หลักสูตรความปลอดภัยทดสอบ/);
  });
});
