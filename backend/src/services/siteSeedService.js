import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { query } from '../config/db.js';
import { ROOT } from '../config/env.js';
import * as repo from '../repositories/siteRepository.js';
import { setSetting } from '../repositories/catalogRepository.js';
import { SITE_PAGES } from '../utils/siteSchemas.js';
import { imageInfo } from '../utils/imageInfo.js';

/**
 * เนื้อหาและภาพตามเอกสารของมูลนิธิ ใส่ให้เฉพาะระบบเดิม (brand_legacy = '1') ครั้งเดียว
 * อยู่เป็นไฟล์ข้อมูลนอก migration เพราะชุดติดตั้งของลูกค้าใหม่ต้องไม่มีเนื้อหาของมูลนิธิ (white-label)
 */
const DIR = path.join(ROOT, 'backend/database/seeds/project-website');
const LINE_URL = 'https://lin.ee/ynr6r8G';
const HOME_PARTNERS_TITLE_2026 = 'site_home_partners_title_2026_seeded';
const FOOTER_COORDINATOR_2026 = 'site_footer_coordinator_2026_seeded';
// ธงรอบสอง: ลูกค้าเปลี่ยนภาพมือถือจากแนวตั้ง 9:16 เป็นจัตุรัส เครื่องที่ได้ชุดแนวตั้งไปแล้ว (ธงเดิม) ต้องได้ชุดใหม่ด้วย
const HOME_SLIDER_MOBILE_2026 = 'site_home_slider_mobile_square_2026_seeded';
const COURSE_PAGE_LATEST_2026 = 'site_course_page_latest_2026_seeded';
const COURSE_PAGE_RESTORE_IMAGES_2026 = 'site_course_page_restore_images_2026_seeded';
const STEPS_Wording_2026 = 'site_steps_wording_2026_seeded';
const STEPS_TITLE_CLEAN_2026 = 'site_steps_title_clean_2026_seeded';

/** เอาข้อความเนื้อหาหลักสูตรออกจาก H1/H2 ของหน้า steps ให้เหลือ "ขั้นตอนการอบรม" */
export async function seedStepsTitleClean2026(conn) {
  const s = await settingsOf(['site_seeded', STEPS_TITLE_CLEAN_2026], conn);
  if (!s.site_seeded || s[STEPS_TITLE_CLEAN_2026]) return { done: false, skipped: [] };
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: STEPS_TITLE_CLEAN_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }
    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'steps' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า steps สำหรับลบข้อความเนื้อหาหลักสูตรออก');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['steps'] };
    }
    const current = JSON.parse(row.content_json);
    const desired = SITE_PAGES.steps.parse({
      ...current,
      sections: {
        ...current.sections,
        steps: { ...current.sections.steps, title: 'ขั้นตอนการอบรม' },
      },
    });
    await repo.updatePage({ key: 'steps', json: JSON.stringify(desired), revision: row.revision, adminId: null }, conn);
    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/** เปลี่ยน wording navbar และหัวข้อหน้า steps โดยข้ามหน้าที่ Admin แก้แล้ว */
export async function seedStepsWording2026(conn) {
  const s = await settingsOf(['site_seeded', STEPS_Wording_2026], conn);
  if (!s.site_seeded || s[STEPS_Wording_2026]) return { done: false, skipped: [] };
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: STEPS_Wording_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }
    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'steps' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า steps สำหรับเปลี่ยน wording');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['steps'] };
    }
    const current = JSON.parse(row.content_json);
    const desired = SITE_PAGES.steps.parse({
      ...current,
      sections: {
        ...current.sections,
        steps: { ...current.sections.steps, title: 'ขั้นตอนการอบรม' },
      },
    });
    await repo.updatePage({ key: 'steps', json: JSON.stringify(desired), revision: row.revision, adminId: null }, conn);
    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/** คืนภาพ 2 รูปตามลำดับลูกค้ายืนยัน และลบการค้าง asset เดิมเฉพาะภาพที่ไม่มีหน้าอ้าง */
export async function seedCoursePageRestoreImages2026(conn) {
  const s = await settingsOf(['site_seeded', COURSE_PAGE_RESTORE_IMAGES_2026], conn);
  if (!s.site_seeded || s[COURSE_PAGE_RESTORE_IMAGES_2026]) return { done: false, skipped: [] };
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: COURSE_PAGE_RESTORE_IMAGES_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }
    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'course' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า course สำหรับคืนภาพ');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['course'] };
    }
    const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.webp')).sort();
    const assets = await Promise.all(files.map(async (name) => {
      const data = await fs.readFile(path.join(DIR, name));
      const info = imageInfo(data);
      if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${name}`);
      return { name, data, info, sha256: crypto.createHash('sha256').update(data).digest('hex'), file: `${crypto.createHash('sha256').update(data).digest('hex').slice(0, 8)}.${info.ext}` };
    }));
    const byName = new Map(assets.map((asset) => [asset.name, asset]));
    const wanted = ['28-mjumooc-steps.webp', '29-mjumooc-course.webp'];
    const missing = wanted.filter((name) => !byName.has(name));
    if (missing.length) throw new Error(`ไม่พบภาพ course ที่ต้องคืน: ${missing.join(', ')}`);
    const current = JSON.parse(row.content_json);
    const images = wanted.map((name) => {
      const asset = byName.get(name);
      return { file: asset.file, alt: name === '28-mjumooc-steps.webp'
        ? 'อินโฟกราฟิกขั้นตอนเข้าเรียนหลักสูตรผ่านระบบ MJUMOOC'
        : 'รูปสื่อแนะนำหลักสูตร' };
    });
    const desired = SITE_PAGES.course.parse({
      ...current,
      sections: {
        ...current.sections,
        access: { ...current.sections.access, images },
      },
    });
    for (const asset of wanted.map((name) => byName.get(name))) {
      await repo.insertAsset({ sha256: asset.sha256, mime: asset.info.mime, width: asset.info.width, height: asset.info.height, data: asset.data }, conn);
    }
    await repo.updatePage({ key: 'course', json: JSON.stringify(desired), revision: row.revision, adminId: null }, conn);
    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/** อัปเดตเนื้อหา course ตาม mockup ล่าสุด โดยข้ามหน้าที่ Admin แก้แล้ว */
export async function seedCoursePageLatest2026(conn) {
  const s = await settingsOf(['site_seeded', COURSE_PAGE_LATEST_2026], conn);
  if (!s.site_seeded || s[COURSE_PAGE_LATEST_2026]) return { done: false, skipped: [] };
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: COURSE_PAGE_LATEST_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }
    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'course' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า course สำหรับอัปเดตเนื้อหาตาม mockup ล่าสุด');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['course'] };
    }
    const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.webp')).sort();
    const assets = await Promise.all(files.map(async (name) => {
      const data = await fs.readFile(path.join(DIR, name));
      const info = imageInfo(data);
      if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${name}`);
      return { name, sha256: crypto.createHash('sha256').update(data).digest('hex'), ext: info.ext };
    }));
    const names = new Map(assets.map((asset) => [asset.name, `${asset.sha256.slice(0, 8)}.${asset.ext}`]));
    const approved = mapImages(JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8')).course, names);
    const current = mapImages(JSON.parse(row.content_json), names, true);
    const desired = SITE_PAGES.course.parse({
      ...current,
      seo: approved.seo,
      sections: {
        ...current.sections,
        intro: approved.sections.intro,
        highlights: approved.sections.highlights,
        format: approved.sections.format,
        structure: approved.sections.structure,
        access: approved.sections.access,
      },
    });
    await repo.updatePage({ key: 'course', json: JSON.stringify(desired), revision: row.revision, adminId: null }, conn);
    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/** หัวข้อหน่วยงานเครือข่ายและข้อความกำหนดการที่ Admin ยังไม่แก้ */
/** ท้ายเว็บแสดงชื่อผู้ประสานงานโดยไม่มีคำนำหน้า "คุณ" ตามที่ลูกค้าขอ
 * แก้เฉพาะเมื่อยังเป็นชื่อตั้งต้นเดิมตรงตัว จึงแก้ได้แม้ Admin เคยบันทึกหน้านี้ (ส่วนอื่นไม่ถูกแตะ) และไม่ทับชื่อที่ Admin เปลี่ยนเอง */
export async function seedFooterCoordinator2026(conn) {
  const s = await settingsOf(['site_seeded', FOOTER_COORDINATOR_2026], conn);
  if (!s.site_seeded || s[FOOTER_COORDINATOR_2026]) return { done: false };
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: FOOTER_COORDINATOR_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false }; }
    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'footer' FOR UPDATE", {}, conn);
    const current = row && SITE_PAGES.footer.parse(JSON.parse(row.content_json));
    if (current?.sections.footer.coordinator === 'คุณพงศ์ภัทร ศิริกุลปิยรัตน์') {
      const desired = { ...current, sections: { ...current.sections, footer: { ...current.sections.footer, coordinator: 'พงศ์ภัทร ศิริกุลปิยรัตน์' } } };
      // adminId ว่าง = คงผู้แก้ไขเดิม การอัปเดตรอบหน้ายังรู้ว่า Admin เคยแก้หน้านี้
      await repo.updatePage({ key: 'footer', json: JSON.stringify(desired), revision: row.revision, adminId: null }, conn);
    }
    await conn.commit();
    return { done: true };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

export async function seedHomePartnersTitle2026(conn) {
  const s = await settingsOf(['site_seeded', HOME_PARTNERS_TITLE_2026], conn);
  if (!s.site_seeded || s[HOME_PARTNERS_TITLE_2026]) return { done: false, skipped: [] };
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: HOME_PARTNERS_TITLE_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }
    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'home' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า home สำหรับเพิ่มหัวข้อหน่วยงานเครือข่าย');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['home'] };
    }
    const current = SITE_PAGES.home.parse(JSON.parse(row.content_json));
    const desired = SITE_PAGES.home.parse({
      ...current,
      sections: {
        ...current.sections,
        path: { ...current.sections.path, partnersTitle: 'หน่วยงานและมหาวิทยาลัยเครือข่าย' },
        schedule: {
          ...current.sections.schedule,
          text: 'เลือกแผนการอบรมที่เหมาะสมกับความสะดวกของท่าน\nมีรูปแบบการอบรมให้เลือก ทั้งหลักสูตร Online Plus และรูปแบบ Online Plus ที่มีการทบทวนและสอบ ณ สถานที่จริง ตามรายละเอียดในประกาศของแต่ละรุ่น',
        },
      },
    });
    await repo.updatePage({ key: 'home', json: JSON.stringify(desired), revision: row.revision, adminId: null }, conn);
    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/** แทนชื่อไฟล์ภาพในเนื้อหาตั้งต้นด้วยชื่อที่หน้าเว็บใช้ (/site/<sha8>.webp) */
function mapImages(node, names, keepUnknown = false) {
  if (Array.isArray(node)) return node.map((x) => mapImages(x, names, keepUnknown));
  if (!node || typeof node !== 'object') return node;
  if (typeof node.file === 'string' && 'alt' in node) {
    if (!names.has(node.file)) {
      if (keepUnknown) return node;
      throw new Error(`เนื้อหาตั้งต้นอ้างภาพที่ไม่มี: ${node.file}`);
    }
    return { ...node, file: names.get(node.file) };
  }
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, mapImages(v, names, keepUnknown)]));
}

/** โทรศัพท์และอีเมลของมูลนิธิ ใส่เฉพาะช่องที่ยังว่าง ค่าที่ Admin ตั้งไว้แล้วไม่ทับ */
async function seedContacts(conn) {
  const want = JSON.parse(await fs.readFile(path.join(DIR, 'contact.json'), 'utf8'));
  const cur = await settingsOf(Object.keys(want), conn);
  for (const [k, v] of Object.entries(want)) if (!cur[k]?.trim()) await setSetting(k, v, conn);
}

const settingsOf = async (keys, conn) => Object.fromEntries((await query('SELECT setting_key k, setting_value v FROM system_settings WHERE setting_key IN (:keys)', { keys }, conn)).map((r) => [r.k, r.v ?? '']));

/**
 * conn คือ connection ที่ถือล็อกของ migrator ทำงานในนั้นทั้งหมด
 * force: สั่งเองด้วย npm run site:seed บนเครื่องของมูลนิธิที่ brand_legacy เป็น 0 (migrate ตอนยังไม่มีใบสมัคร)
 */
export async function seedLegacySite(conn, { force = false } = {}) {
  const s = await settingsOf(['brand_legacy', 'site_seeded'], conn);
  if ((!force && s.brand_legacy !== '1') || s.site_seeded) return false;
  const content = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  const files = (await fs.readdir(DIR)).filter((f) => /\.(?:jpe?g|webp)$/i.test(f)).sort();
  const images = await Promise.all(files.map(async (name) => {
    const data = await fs.readFile(path.join(DIR, name));
    const info = imageInfo(data);
    if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${name}`);
    return { name, data, info, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  }));
  const names = new Map(images.map((im) => [im.name, `${im.sha256.slice(0, 8)}.${im.info.ext}`]));

  await conn.beginTransaction();
  try {
    // ตั้งธงในธุรกรรมเดียวกับเนื้อหา ล้มกลางทางแล้วรันใหม่ได้ครบ
    const claim = await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('site_seeded', '1')", {}, conn);
    if (!claim.affectedRows) { await conn.rollback(); return false; }
    const old = await settingsOf(['brand_hero_title', 'brand_hero_text', 'contact_line_url'], conn);
    for (const im of images) await repo.insertAsset({ sha256: im.sha256, mime: im.info.mime, width: im.info.width, height: im.info.height, data: im.data }, conn);
    const pages = mapImages(content, names);
    // หัวข้อหน้าแรกที่ Admin เคยตั้งในหน้าแบรนด์ต้องไม่หายหลังอัปเดต
    const hero = pages.home.sections.hero;
    if (old.brand_hero_title?.trim()) hero.title = old.brand_hero_title;
    if (old.brand_hero_text?.trim()) hero.text = old.brand_hero_text;
    for (const [key, raw] of Object.entries(pages)) {
      const json = JSON.stringify(SITE_PAGES[key].parse(raw));
      // หน้าที่ Admin บันทึกเองไปแล้วไม่ทับ
      if (!(await query('SELECT 1 FROM site_pages WHERE page_key = :key', { key }, conn)).length) await repo.insertPage({ key, json, adminId: null }, conn);
    }
    if (!old.contact_line_url) await setSetting('contact_line_url', LINE_URL, conn);
    await seedContacts(conn);
    // เนื้อหาตั้งต้นเป็นชุด 2570 อยู่แล้ว ตั้งธงไว้ไม่ให้ seedSite2570 ทำซ้ำ
    await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('site_2570_seeded', '1')", {}, conn);
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}


/**
 * เอกสารอบรมตั้งต้น ให้แถบดาวน์โหลดขึ้นตั้งแต่วันแรกจนกว่า Admin จะเปลี่ยนไฟล์
 * ใส่เฉพาะเครื่องที่มีเนื้อหาของมูลนิธิแล้ว (site_seeded) และครั้งเดียวตามธง site_document_seeded
 * เพราะถ้าดูแค่ "ยังไม่มีเอกสาร" ไฟล์จะกลับมาทุกครั้งที่ migrate หลัง Admin ลบออก
 */
export async function seedSiteDocument(conn) {
  const s = await settingsOf(['site_seeded', 'site_document_seeded'], conn);
  if (!s.site_seeded || s.site_document_seeded) return false;
  // ชื่อเอกสารเป็นของมูลนิธิ เก็บในโฟลเดอร์ seed ไม่เขียนในโค้ด (white-label)
  const doc = JSON.parse(await fs.readFile(path.join(DIR, 'document.json'), 'utf8'));
  const data = await fs.readFile(path.join(DIR, doc.file));
  await conn.beginTransaction();
  try {
    const claim = await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('site_document_seeded', '1')", {}, conn);
    if (!claim.affectedRows) { await conn.rollback(); return false; }
    // เครื่องที่ Admin อัปโหลดเอกสารเองไว้แล้วไม่ต้องเพิ่ม
    if (!(await query('SELECT 1 FROM site_documents LIMIT 1', {}, conn)).length) {
      await repo.insertDocument({ title: doc.title, filename: doc.filename, size: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex'), data, adminId: null }, conn);
    }
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const BANNER = '06-hero-online-plus.webp';

/**
 * ภาพแบนเนอร์ Online Plus++ ที่ลูกค้าส่งมาทีหลัง: เครื่องที่ใส่เนื้อหาไปก่อนแล้วได้เป็นภาพแรกของหน้าแรก ครั้งเดียว (ธง site_banner_seeded)
 * ไม่ใส่ถ้า Admin มีภาพแบนเนอร์ครบ 6 ภาพแล้ว หรือมีภาพนี้อยู่แล้ว และเมื่อ Admin เอาออกแล้วไม่ใส่ซ้ำ
 */
export async function seedHeroBanner(conn) {
  const s = await settingsOf(['site_seeded', 'site_banner_seeded', HOME_SLIDER_REFRESH_2026], conn);
  if (!s.site_seeded || s.site_banner_seeded || s[HOME_SLIDER_REFRESH_2026]) return false;
  const content = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  const alt = content.home.sections.hero.images.find((im) => im.file === BANNER)?.alt;
  const data = await fs.readFile(path.join(DIR, BANNER));
  const info = imageInfo(data);
  if (!alt || !info) throw new Error(`ภาพแบนเนอร์ตั้งต้นอ่านไม่ได้: ${BANNER}`);
  const sha256 = crypto.createHash('sha256').update(data).digest('hex');
  const file = `${sha256.slice(0, 8)}.${info.ext}`;

  await conn.beginTransaction();
  try {
    const claim = await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('site_banner_seeded', '1')", {}, conn);
    if (!claim.affectedRows) { await conn.rollback(); return false; }
    const [row] = await query("SELECT content_json, revision FROM site_pages WHERE page_key = 'home' FOR UPDATE", {}, conn);
    const page = row && JSON.parse(row.content_json);
    const images = page?.sections?.hero?.images;
    if (images && images.length < 6 && !images.some((im) => im.file === file)) {
      await repo.insertAsset({ sha256, mime: info.mime, width: info.width, height: info.height, data }, conn);
      images.unshift({ file, alt });
      const json = JSON.stringify(SITE_PAGES.home.parse(page));
      await repo.updatePage({ key: 'home', json, revision: row.revision, adminId: null }, conn);
    }
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/**
 * ภาพที่ลูกค้าส่งมาทีหลังสำหรับช่องภาพเดิมที่ยังว่าง: เครื่องที่ใช้งานอยู่ได้ภาพครั้งเดียวต่อภาพ (ธงของแต่ละภาพ)
 * ใส่แม้ Admin เคยบันทึกหน้านั้น เพราะแตะเฉพาะช่องภาพที่ยังว่าง ข้อความอื่นคงเดิม และ Admin เอาภาพออกภายหลังแล้วไม่ใส่ซ้ำ
 * คำอธิบายภาพอ่านจาก content.json ตำแหน่งเดียวกัน
 */
const LATE_IMAGES = [
  { flag: 'site_about_cover_seeded', page: 'about', section: 'cover', file: '26-about-cover.webp' },
  { flag: 'site_course_table_seeded', page: 'course', section: 'topics', file: '27-course-topics.webp' },
];

export async function seedLateImages(conn) {
  const content = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  for (const it of LATE_IMAGES) await seedLateImage(conn, it, content[it.page].sections[it.section]?.image?.alt);
}

async function seedLateImage(conn, { flag, page, section, file }, alt) {
  const s = await settingsOf(['site_seeded', flag], conn);
  if (!s.site_seeded || s[flag]) return;
  const data = await fs.readFile(path.join(DIR, file));
  const info = imageInfo(data);
  if (!alt || !info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${file}`);
  const sha256 = crypto.createHash('sha256').update(data).digest('hex');

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return; }
    const [row] = await query('SELECT content_json, revision FROM site_pages WHERE page_key = :page FOR UPDATE', { page }, conn);
    let stored = null;
    try { stored = row && JSON.parse(row.content_json); } catch { stored = null; }
    // เนื้อหาเสียหายไม่ให้ db:migrate ล้มบนเครื่องจริง ข้ามไป Admin ใส่ภาพเองได้
    const parsed = stored && SITE_PAGES[page].safeParse(stored);
    if (parsed?.success && !parsed.data.sections[section].image) {
      await repo.insertAsset({ sha256, mime: info.mime, width: info.width, height: info.height, data }, conn);
      parsed.data.sections[section].image = { file: `${sha256.slice(0, 8)}.${info.ext}`, alt };
      await repo.updatePage({ key: page, json: JSON.stringify(parsed.data), revision: row.revision, adminId: null }, conn);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const fileOfAsset = (a) => `${a.sha256.slice(0, 8)}.${{ 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[a.mime]}`;
const refsOf = (node, out = new Set()) => {
  if (Array.isArray(node)) node.forEach((x) => refsOf(x, out));
  else if (node && typeof node === 'object') {
    if (typeof node.file === 'string' && 'alt' in node) { out.add(node.file); if (typeof node.mobile?.file === 'string') out.add(node.mobile.file); }
    else Object.values(node).forEach((x) => refsOf(x, out));
  }
  return out;
};
// หน้าหลักสูตรและขั้นตอนแทนทั้งหน้า หน้าอื่นเติมเฉพาะส่วนที่เปลี่ยนในปี 2570 แบนเนอร์ การ์ด และที่อยู่ที่มีอยู่จึงคงเดิม
const PATCH_2570 = {
  course: (_cur, next) => next,
  steps: (_cur, next) => next,
  home: (cur, next) => ({ ...cur, sections: { ...cur.sections, how: next.sections.how, schedule: next.sections.schedule, sessions: { ...cur.sections.sessions, fee: next.sections.sessions.fee } } }),
  network: (cur, next) => ({ ...cur, sections: { ...cur.sections, posters: next.sections.posters } }),
  footer: (cur, next) => ({ ...cur, sections: { ...cur.sections, footer: { ...cur.sections.footer, coordinator: next.sections.footer.coordinator } } }),
};

/**
 * เนื้อหาปี 2570 ให้เครื่องที่ใส่เนื้อหาชุดก่อนไว้แล้ว ครั้งเดียว (ธง site_2570_seeded) ในธุรกรรมเดียว ล้มกลางทางรันใหม่ได้ครบ
 * หน้าที่ updated_by ไม่ว่าง = Admin เคยบันทึกเอง ไม่แตะ และคืนชื่อหน้าให้ db:migrate พิมพ์บอก
 * เอกสารตั้งต้นแทนเฉพาะไฟล์ที่ sha256 ตรงกับฉบับเดิม (Admin ยังไม่เปลี่ยน) ภาพเก่าที่ไม่มีหน้าใช้แล้วลบทิ้ง
 */
export async function seedSite2570(conn) {
  const s = await settingsOf(['site_seeded', 'site_2570_seeded'], conn);
  if (!s.site_seeded || s.site_2570_seeded) return { done: false, skipped: [] };
  const content = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  const doc = JSON.parse(await fs.readFile(path.join(DIR, 'document.json'), 'utf8'));
  const pdf = await fs.readFile(path.join(DIR, doc.file));
  const used = new Set(Object.keys(PATCH_2570).flatMap((k) => [...refsOf(content[k])]));
  const images = await Promise.all([...used].map(async (name) => {
    const data = await fs.readFile(path.join(DIR, name));
    const info = imageInfo(data);
    if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${name}`);
    return { name, data, info, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  }));
  const names = new Map(images.map((im) => [im.name, `${im.sha256.slice(0, 8)}.${im.info.ext}`]));
  // แปลงเฉพาะหน้าที่อัปเดต ภาพของหน้าอื่น (เช่น ภาพปกที่เพิ่มทีหลัง) ไม่ได้โหลดในขั้นนี้
  const next = Object.fromEntries(Object.keys(PATCH_2570).map((k) => [k, mapImages(content[k], names)]));

  await conn.beginTransaction();
  try {
    const claim = await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('site_2570_seeded', '1')", {}, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }
    for (const im of images) await repo.insertAsset({ sha256: im.sha256, mime: im.info.mime, width: im.info.width, height: im.info.height, data: im.data }, conn);
    const skipped = [];
    const dropped = new Set();
    for (const [key, patch] of Object.entries(PATCH_2570)) {
      const [row] = await query('SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = :key FOR UPDATE', { key }, conn);
      if (row && row.updated_by != null) { skipped.push(key); continue; }
      // เนื้อหาที่อ่านไม่ได้ (เสียหาย) ไม่ให้ db:migrate ล้มบนเครื่องจริง ข้ามหน้านั้นแล้วแจ้งให้แก้เอง
      let stored = {};
      try { stored = row ? JSON.parse(row.content_json) : {}; } catch { stored = null; }
      const parsed = stored && SITE_PAGES[key].safeParse(stored);
      if (!parsed?.success) { skipped.push(key); continue; }
      const cur = parsed.data;
      const json = JSON.stringify(SITE_PAGES[key].parse(patch(cur, SITE_PAGES[key].parse(next[key]))));
      refsOf(cur).forEach((f) => dropped.add(f));
      if (row) await repo.updatePage({ key, json, revision: row.revision, adminId: null }, conn);
      else await repo.insertPage({ key, json, adminId: null }, conn);
    }
    // ภาพที่หน้าที่อัปเดตเคยใช้ และไม่มีหน้าไหนใช้แล้ว (หน้าที่ Admin แก้ยังใช้อยู่ = เก็บไว้)
    const inUse = new Set((await query('SELECT content_json FROM site_pages', {}, conn)).flatMap((r) => [...refsOf(JSON.parse(r.content_json))]));
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((a) => dropped.has(fileOfAsset(a)) && !inUse.has(fileOfAsset(a))).map((a) => a.sha256), conn);
    await seedContacts(conn);
    const old = await query('SELECT id FROM site_documents WHERE sha256 IN (:shas)', { shas: doc.replaces ?? [] }, conn);
    for (const d of old) await repo.replaceDocumentFile({ id: d.id, data: pdf, size: pdf.length, sha256: crypto.createHash('sha256').update(pdf).digest('hex') }, conn);
    await conn.commit();
    return { done: true, skipped };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const CUSTOMER_WEBSITE_UPDATE_2026 = 'site_customer_website_update_2026_seeded';
const CUSTOMER_WEBSITE_PAGES_2026 = {
  home: (current, next) => ({
    ...current,
    sections: {
      ...current.sections,
      hero: {
        ...current.sections.hero,
        images: current.sections.hero.images.map((image, index) => index === 2 ? next.bannerImages[0] : index === 3 ? next.bannerImages[1] : image),
      },
      how: { ...current.sections.how, visible: false },
    },
  }),
  about: (current, next) => ({
    ...current,
    sections: { ...current.sections, intro: { ...current.sections.intro, text: next.text } },
  }),
  course: (current, next) => ({
    ...current,
    sections: { ...current.sections, access: { ...current.sections.access, images: next.images } },
  }),
  network: (current, next) => ({
    ...current,
    sections: {
      ...current.sections,
      expertise: { ...current.sections.expertise, image: next.image, logos: next.logos },
    },
  }),
};

/**
 * อัปเดตหน้าเว็บลูกค้าปี 2569 ให้ระบบเดิมครั้งเดียว โดยรักษาส่วนที่ไม่เกี่ยวข้องและข้ามหน้าที่ Admin แก้แล้ว
 */
export async function seedCustomerWebsiteUpdate2026(conn) {
  const s = await settingsOf(['site_seeded', CUSTOMER_WEBSITE_UPDATE_2026], conn);
  if (!s.site_seeded || s[CUSTOMER_WEBSITE_UPDATE_2026]) return { done: false, skipped: [] };

  const content = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  const source = {
    home: { bannerImages: content.home.sections.hero.images.slice(2, 4) },
    about: { text: content.about.sections.intro.text },
    course: { images: content.course.sections.access.images },
    network: { image: content.network.sections.expertise.image, logos: content.network.sections.expertise.logos },
  };
  const files = new Set([
    ...source.home.bannerImages.map((image) => image.file),
    ...source.course.images.map((image) => image.file),
    ...source.network.logos.map((item) => item.logo.file),
    source.network.image?.file,
  ].filter(Boolean));
  const assets = await Promise.all([...files].map(async (name) => {
    const data = await fs.readFile(path.join(DIR, name));
    const info = imageInfo(data);
    if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${name}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { name, data, info, sha256, file: `${sha256.slice(0, 8)}.${info.ext}` };
  }));
  const names = new Map(assets.map((asset) => [asset.name, asset.file]));
  const mapImage = (image) => image && { ...image, file: names.get(image.file) };
  const next = {
    home: { bannerImages: source.home.bannerImages.map(mapImage) },
    about: source.about,
    course: { images: source.course.images.map(mapImage) },
    network: {
      image: mapImage(source.network.image),
      logos: source.network.logos.map((item) => ({ ...item, logo: mapImage(item.logo) })),
    },
  };

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: CUSTOMER_WEBSITE_UPDATE_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }

    const skipped = [];
    const dropped = new Set();
    const updates = [];
    const eligible = new Set();
    for (const [key, patch] of Object.entries(CUSTOMER_WEBSITE_PAGES_2026)) {
      const [row] = await query('SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = :key FOR UPDATE', { key }, conn);
      if (!row) throw new Error(`ไม่พบหน้า ${key} สำหรับอัปเดตเนื้อหาเว็บไซต์`);
      if (row.updated_by != null) { skipped.push(key); continue; }
      let stored;
      try { stored = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${key} ไม่ได้ จึงยกเลิกการอัปเดต`, { cause: err });
      }
      const parsed = SITE_PAGES[key].safeParse(stored);
      if (!parsed.success) throw new Error(`โครงสร้างเนื้อหาหน้า ${key} ไม่ถูกต้อง จึงยกเลิกการอัปเดต`);
      if (key === 'home' && parsed.data.sections.hero.images.length < 4) {
        throw new Error('หน้า home มีภาพแบนเนอร์ไม่ครบสำหรับอัปเดตภาพตามคำขอลูกค้า');
      }

      const current = parsed.data;
      const desired = SITE_PAGES[key].parse(patch(current, next[key]));
      const json = JSON.stringify(desired);
      eligible.add(key);
      if (json === JSON.stringify(current)) continue;
      refsOf(current).forEach((file) => dropped.add(file));
      updates.push({ key, json, revision: row.revision });
    }

    const needed = new Set();
    if (eligible.has('home')) source.home.bannerImages.forEach((image) => needed.add(image.file));
    if (eligible.has('course')) source.course.images.forEach((image) => needed.add(image.file));
    if (eligible.has('network')) {
      source.network.logos.forEach((item) => needed.add(item.logo.file));
      if (source.network.image?.file) needed.add(source.network.image.file);
    }
    for (const asset of assets) {
      if (needed.has(asset.name)) await repo.insertAsset({ sha256: asset.sha256, mime: asset.info.mime, width: asset.info.width, height: asset.info.height, data: asset.data }, conn);
    }
    for (const update of updates) {
      await repo.updatePage({ ...update, adminId: null }, conn);
    }

    const pageRows = await query('SELECT page_key, content_json FROM site_pages', {}, conn);
    const inUse = new Set();
    for (const row of pageRows) {
      let content;
      try { content = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${row.page_key} ไม่ได้ จึงยกเลิกการอัปเดต`, { cause: err });
      }
      refsOf(content).forEach((file) => inUse.add(file));
    }
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((asset) => dropped.has(fileOfAsset(asset)) && !inUse.has(fileOfAsset(asset))).map((asset) => asset.sha256), conn);

    await conn.commit();
    return { done: true, skipped };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const HOME_SLIDER_REFRESH_2026 = 'site_home_slider_refresh_2026_seeded';
const HOME_SLIDER_REFRESH_28_DEC_2026 = 'site_home_slider_refresh_28_dec_2026_seeded';

/**
 * เปลี่ยนภาพสไลด์หน้าแรกตาม manifest ครั้งเดียว โดยไม่ทับหน้าที่ Admin บันทึกแล้ว
 */
export async function seedHomeSliderRefresh2026(conn) {
  return seedHomeSliderSet(conn, HOME_SLIDER_REFRESH_2026, 'home-slider-2026.json');
}

/**
 * ภาพสำหรับมือถือของสไลด์ชุด 28 ธ.ค. ครั้งเดียว จับคู่ด้วยไฟล์ภาพแนวนอน (ไม่ใช่ลำดับ) จึงถูกต้องแม้ Admin สลับลำดับ
 * เติมเฉพาะสไลด์ที่ยังเป็นภาพเดิมและยังไม่มีภาพมือถือ หรือยังเป็นภาพมือถือชุดแนวตั้งที่ระบบใส่ไว้ (replaces) จึงทำได้แม้ Admin เคยบันทึกหน้านี้
 * ภาพที่ Admin เปลี่ยนหรือใส่ภาพมือถือเองไม่ถูกแตะ ภาพชุดแนวตั้งที่ไม่มีหน้าใช้แล้วถูกลบ
 */
export async function seedHomeSliderMobile2026(conn) {
  const s = await settingsOf(['site_seeded', HOME_SLIDER_MOBILE_2026], conn);
  if (!s.site_seeded || s[HOME_SLIDER_MOBILE_2026]) return { done: false };
  const manifest = JSON.parse(await fs.readFile(path.join(DIR, 'home-slider-mobile-2026.json'), 'utf8'));
  const desktop = JSON.parse(await fs.readFile(path.join(DIR, manifest.desktop), 'utf8')).images;
  if (manifest.images.length !== desktop.length) throw new Error('ภาพสไลด์มือถือต้องมีจำนวนเท่าภาพแนวนอน');
  const load = async (name) => {
    const data = await fs.readFile(path.join(DIR, name));
    const info = imageInfo(data);
    if (!info) throw new Error(`ภาพสไลด์ตั้งต้นอ่านไม่ได้: ${name}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { data, info, sha256, file: `${sha256.slice(0, 8)}.${info.ext}` };
  };
  const pairs = await Promise.all(desktop.map(async (d, i) => ({ desktop: (await load(d.file)).file, mobile: await load(manifest.images[i]) })));
  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: HOME_SLIDER_MOBILE_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false }; }
    const [row] = await query("SELECT content_json, revision FROM site_pages WHERE page_key = 'home' FOR UPDATE", {}, conn);
    const current = row && SITE_PAGES.home.parse(JSON.parse(row.content_json));
    const byDesktop = new Map(pairs.map((p) => [p.desktop, p.mobile]));
    const replaces = new Set(manifest.replaces ?? []);
    const targets = (current?.sections.hero.images ?? []).filter((im) => (!im.mobile || replaces.has(im.mobile.file)) && byDesktop.has(im.file));
    if (targets.length) {
      for (const im of targets) {
        const m = byDesktop.get(im.file);
        await repo.insertAsset({ sha256: m.sha256, mime: m.info.mime, width: m.info.width, height: m.info.height, data: m.data }, conn);
        im.mobile = { file: m.file };
      }
      // adminId ว่าง = คงผู้แก้ไขเดิม การอัปเดตรอบหน้ายังรู้ว่า Admin เคยแก้หน้านี้
      await repo.updatePage({ key: 'home', json: JSON.stringify(SITE_PAGES.home.parse(current)), revision: row.revision, adminId: null }, conn);
    }
    const inUse = new Set((await query('SELECT content_json FROM site_pages', {}, conn)).flatMap((r) => [...refsOf(JSON.parse(r.content_json))]));
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((a) => replaces.has(fileOfAsset(a)) && !inUse.has(fileOfAsset(a))).map((a) => a.sha256), conn);
    await conn.commit();
    return { done: true };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

export async function seedHomeSliderRefresh28Dec2026(conn) {
  return seedHomeSliderSet(conn, HOME_SLIDER_REFRESH_28_DEC_2026, 'home-slider-28-12-2026.json');
}

async function seedHomeSliderSet(conn, flag, manifestFile) {
  const s = await settingsOf(['site_seeded', flag], conn);
  if (!s.site_seeded || s[flag]) return { done: false, skipped: [] };

  const manifest = JSON.parse(await fs.readFile(path.join(DIR, manifestFile), 'utf8'));
  if (!Array.isArray(manifest.images) || manifest.images.length !== 5) {
    throw new Error('รายการภาพสไลด์ตั้งต้นต้องมี 5 ภาพ');
  }
  const images = await Promise.all(manifest.images.map(async ({ file, alt }) => {
    if (typeof file !== 'string' || !file || typeof alt !== 'string' || !alt.trim()) {
      throw new Error('รายการภาพสไลด์ตั้งต้นมีชื่อไฟล์หรือคำอธิบายไม่ถูกต้อง');
    }
    const data = await fs.readFile(path.join(DIR, file));
    const info = imageInfo(data);
    if (!info || info.mime !== 'image/jpeg') throw new Error(`ภาพสไลด์ตั้งต้นอ่านไม่ได้: ${file}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { data, info, sha256, file: `${sha256.slice(0, 8)}.${info.ext}`, alt };
  }));
  const uniqueFiles = new Set(images.map((image) => image.file));
  if (uniqueFiles.size !== images.length) throw new Error('ภาพสไลด์ตั้งต้นมีไฟล์ซ้ำกัน');

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }

    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'home' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า home สำหรับอัปเดตภาพสไลด์');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['home'] };
    }

    let stored;
    try { stored = JSON.parse(row.content_json); } catch (err) {
      throw new Error('อ่านเนื้อหาหน้า home ไม่ได้ จึงยกเลิกการอัปเดตภาพสไลด์', { cause: err });
    }
    const parsed = SITE_PAGES.home.safeParse(stored);
    if (!parsed.success) throw new Error('โครงสร้างเนื้อหาหน้า home ไม่ถูกต้อง จึงยกเลิกการอัปเดตภาพสไลด์');

    const dropped = new Set(parsed.data.sections.hero.images.map((image) => image.file));
    for (const image of images) {
      await repo.insertAsset({
        sha256: image.sha256,
        mime: image.info.mime,
        width: image.info.width,
        height: image.info.height,
        data: image.data,
      }, conn);
    }
    const next = SITE_PAGES.home.parse({
      ...parsed.data,
      sections: {
        ...parsed.data.sections,
        hero: { ...parsed.data.sections.hero, images: images.map(({ file, alt }) => ({ file, alt })) },
      },
    });
    await repo.updatePage({ key: 'home', json: JSON.stringify(next), revision: row.revision, adminId: null }, conn);

    const pageRows = await query('SELECT content_json FROM site_pages', {}, conn);
    const inUse = new Set();
    for (const page of pageRows) {
      let content;
      try { content = JSON.parse(page.content_json); } catch (err) {
        throw new Error('อ่านเนื้อหาเว็บไซต์ไม่ได้ จึงยกเลิกการลบภาพที่ไม่ใช้งาน', { cause: err });
      }
      refsOf(content).forEach((file) => inUse.add(file));
    }
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((asset) => dropped.has(fileOfAsset(asset)) && !inUse.has(fileOfAsset(asset))).map((asset) => asset.sha256), conn);

    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const HOME_NETWORK_REFRESH_2026 = 'site_home_network_refresh_2026_seeded';

/**
 * เพิ่มข้อความ/โลโก้/โปสเตอร์หน้าแรกและภาพปก/โปสเตอร์หน้าเครือข่ายให้ระบบมูลนิธิครั้งเดียว
 */
export async function seedHomeNetworkRefresh2026(conn) {
  const s = await settingsOf(['site_seeded', HOME_NETWORK_REFRESH_2026], conn);
  if (!s.site_seeded || s[HOME_NETWORK_REFRESH_2026]) return { done: false, skipped: [] };

  const manifest = JSON.parse(await fs.readFile(path.join(DIR, 'home-network-2026.json'), 'utf8'));
  if (!manifest.home || typeof manifest.home.foundationText !== 'string' || manifest.home.logos?.length !== 11
    || !manifest.network?.banner || typeof manifest.network.title !== 'string' || manifest.posters?.length !== 2) {
    throw new Error('ข้อมูลตั้งต้นหน้าแรกและเครือข่ายไม่ครบ');
  }
  const specs = [...manifest.home.logos, manifest.network.banner, ...manifest.posters];
  const names = specs.map((image) => image.file);
  if (names.some((name) => typeof name !== 'string' || !name) || new Set(names).size !== names.length
    || specs.some((image) => typeof image.alt !== 'string' || !image.alt.trim())) {
    throw new Error('รายการภาพตั้งต้นหน้าแรกและเครือข่ายไม่ถูกต้อง');
  }
  const assets = await Promise.all(specs.map(async (spec) => {
    const data = await fs.readFile(path.join(DIR, spec.file));
    const info = imageInfo(data);
    if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${spec.file}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { name: spec.file, alt: spec.alt, data, info, sha256, file: `${sha256.slice(0, 8)}.${info.ext}` };
  }));
  const byName = new Map(assets.map((asset) => [asset.name, { file: asset.file, alt: asset.alt }]));

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: HOME_NETWORK_REFRESH_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }

    const rows = {};
    for (const key of ['home', 'network']) {
      [rows[key]] = await query('SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = :key FOR UPDATE', { key }, conn);
      if (!rows[key]) throw new Error(`ไม่พบหน้า ${key} สำหรับอัปเดตเนื้อหาเว็บไซต์`);
    }

    const skipped = [];
    const eligible = new Set();
    const dropped = new Set();
    const updates = [];
    for (const key of ['home', 'network']) {
      const row = rows[key];
      if (row.updated_by != null) { skipped.push(key); continue; }

      let stored;
      try { stored = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${key} ไม่ได้ จึงยกเลิกการอัปเดต`, { cause: err });
      }
      const parsed = SITE_PAGES[key].safeParse(stored);
      if (!parsed.success) throw new Error(`โครงสร้างเนื้อหาหน้า ${key} ไม่ถูกต้อง จึงยกเลิกการอัปเดต`);
      const current = parsed.data;
      const sections = current.sections;
      const desired = key === 'home'
        ? SITE_PAGES.home.parse({
          ...current,
          sections: {
            ...sections,
            path: {
              ...sections.path,
              visible: true,
              foundationText: manifest.home.foundationText,
              logos: manifest.home.logos.map((image) => byName.get(image.file)),
            },
            schedule: {
              ...sections.schedule,
              visible: true,
              title: 'กำหนดการอบรม 2570',
              image: null,
              images: manifest.posters.map((image) => byName.get(image.file)),
            },
          },
        })
        : SITE_PAGES.network.parse({
          ...current,
          sections: {
            ...sections,
            intro: {
              ...sections.intro,
              visible: true,
              title: manifest.network.title,
              image: byName.get(manifest.network.banner.file),
            },
            posters: {
              ...sections.posters,
              visible: true,
              title: 'กำหนดการอบรม ประจำปี 2570',
              images: manifest.posters.map((image) => byName.get(image.file)),
            },
          },
        });
      const json = JSON.stringify(desired);
      eligible.add(key);
      if (json === JSON.stringify(current)) continue;
      refsOf(current).forEach((file) => dropped.add(file));
      updates.push({ key, json, revision: row.revision });
    }

    const needed = new Set();
    if (eligible.has('home')) manifest.home.logos.forEach((image) => needed.add(image.file));
    if (eligible.has('home') || eligible.has('network')) manifest.posters.forEach((image) => needed.add(image.file));
    if (eligible.has('network')) needed.add(manifest.network.banner.file);
    for (const asset of assets) {
      if (needed.has(asset.name)) await repo.insertAsset({
        sha256: asset.sha256, mime: asset.info.mime, width: asset.info.width, height: asset.info.height, data: asset.data,
      }, conn);
    }
    for (const update of updates) await repo.updatePage({ ...update, adminId: null }, conn);

    const pageRows = await query('SELECT page_key, content_json FROM site_pages', {}, conn);
    const inUse = new Set();
    for (const row of pageRows) {
      let content;
      try { content = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${row.page_key} ไม่ได้ จึงยกเลิกการลบภาพที่ไม่ใช้งาน`, { cause: err });
      }
      refsOf(content).forEach((file) => inUse.add(file));
    }
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((asset) => dropped.has(fileOfAsset(asset)) && !inUse.has(fileOfAsset(asset))).map((asset) => asset.sha256), conn);

    await conn.commit();
    return { done: true, skipped };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const COURSE_STEPS_COVER_REFRESH_2026 = 'site_course_steps_cover_2026_seeded';

/**
 * เพิ่มภาพปกหลักสูตรและขั้นตอนการสมัครให้ระบบมูลนิธิครั้งเดียว โดยข้ามหน้าที่ Admin แก้แล้ว
 */
export async function seedCourseStepsCovers2026(conn) {
  const s = await settingsOf(['site_seeded', COURSE_STEPS_COVER_REFRESH_2026], conn);
  if (!s.site_seeded || s[COURSE_STEPS_COVER_REFRESH_2026]) return { done: false, skipped: [] };

  const manifest = JSON.parse(await fs.readFile(path.join(DIR, 'course-steps-covers-2026.json'), 'utf8'));
  const specs = [manifest.course, manifest.steps];
  if (specs.some((image) => !image || typeof image.file !== 'string' || !image.file
    || typeof image.alt !== 'string' || !image.alt.trim())) {
    throw new Error('ข้อมูลภาพปกหลักสูตรและขั้นตอนการสมัครไม่ครบ');
  }
  if (new Set(specs.map((image) => image.file)).size !== specs.length) {
    throw new Error('รายการภาพปกหลักสูตรและขั้นตอนการสมัครมีไฟล์ซ้ำกัน');
  }
  const assets = await Promise.all(specs.map(async (spec) => {
    const data = await fs.readFile(path.join(DIR, spec.file));
    const info = imageInfo(data);
    if (!info || info.mime !== 'image/png') throw new Error(`ภาพปกตั้งต้นอ่านไม่ได้: ${spec.file}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { name: spec.file, alt: spec.alt, data, info, sha256, file: `${sha256.slice(0, 8)}.${info.ext}` };
  }));
  const byName = new Map(assets.map((asset) => [asset.name, { file: asset.file, alt: asset.alt }]));

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', { flag: COURSE_STEPS_COVER_REFRESH_2026 }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }

    const rows = {};
    for (const key of ['course', 'steps']) {
      [rows[key]] = await query('SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = :key FOR UPDATE', { key }, conn);
      if (!rows[key]) throw new Error(`ไม่พบหน้า ${key} สำหรับเพิ่มภาพปก`);
    }

    const skipped = [];
    const eligible = new Set();
    const dropped = new Set();
    const updates = [];
    for (const key of ['course', 'steps']) {
      const row = rows[key];
      if (row.updated_by != null) { skipped.push(key); continue; }

      let stored;
      try { stored = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${key} ไม่ได้ จึงยกเลิกการเพิ่มภาพปก`, { cause: err });
      }
      const parsed = SITE_PAGES[key].safeParse(stored);
      if (!parsed.success) throw new Error(`โครงสร้างเนื้อหาหน้า ${key} ไม่ถูกต้อง จึงยกเลิกการเพิ่มภาพปก`);
      const current = parsed.data;
      const desired = SITE_PAGES[key].parse({
        ...current,
        sections: {
          ...current.sections,
          cover: { ...current.sections.cover, visible: true, image: byName.get(manifest[key].file) },
        },
      });
      const json = JSON.stringify(desired);
      eligible.add(key);
      if (json === JSON.stringify(current)) continue;
      refsOf(current).forEach((file) => dropped.add(file));
      updates.push({ key, json, revision: row.revision });
    }

    const needed = new Set([...eligible].map((key) => manifest[key].file));
    for (const asset of assets) {
      if (needed.has(asset.name)) await repo.insertAsset({
        sha256: asset.sha256, mime: asset.info.mime, width: asset.info.width, height: asset.info.height, data: asset.data,
      }, conn);
    }
    for (const update of updates) await repo.updatePage({ ...update, adminId: null }, conn);

    const pageRows = await query('SELECT page_key, content_json FROM site_pages', {}, conn);
    const inUse = new Set();
    for (const row of pageRows) {
      let content;
      try { content = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${row.page_key} ไม่ได้ จึงยกเลิกการลบภาพที่ไม่ใช้งาน`, { cause: err });
      }
      refsOf(content).forEach((file) => inUse.add(file));
    }
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((asset) => dropped.has(fileOfAsset(asset)) && !inUse.has(fileOfAsset(asset))).map((asset) => asset.sha256), conn);

    await conn.commit();
    return { done: true, skipped };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const WEBSITE_REFRESH_28_DEC_2026 = 'site_website_refresh_28_dec_2026_seeded';

/**
 * อัปเดตภาพและเนื้อหาเว็บไซต์ 28 ธ.ค. ครั้งเดียว โดยไม่ทับหน้าที่ Admin เคยบันทึก
 */
export async function seedWebsiteRefresh28Dec2026(conn) {
  const settings = await settingsOf(['site_seeded', WEBSITE_REFRESH_28_DEC_2026], conn);
  if (!settings.site_seeded || settings[WEBSITE_REFRESH_28_DEC_2026]) return { done: false, skipped: [] };

  const manifest = JSON.parse(await fs.readFile(path.join(DIR, 'website-refresh-28-12-2026.json'), 'utf8'));
  const sourceContent = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  const specs = [
    ['home', manifest.home?.sugarcane],
    ['course', manifest.course],
    ['steps', manifest.steps],
  ];
  const network = manifest.network;
  if (specs.some(([, image]) => !image || typeof image.file !== 'string' || !image.file
    || typeof image.alt !== 'string' || !image.alt.trim())
    || !network || !Array.isArray(network.partners) || network.partners.length !== 2
    || ['introTitle', 'introText', 'expertiseTitle', 'partnersTitle', 'togetherTitle', 'togetherText']
      .some((key) => typeof network[key] !== 'string' || !network[key].trim())) {
    throw new Error('ข้อมูลตั้งต้นเว็บไซต์ 28 ธ.ค. ไม่ครบ');
  }
  if (new Set(specs.map(([, image]) => image.file)).size !== specs.length) {
    throw new Error('รายการภาพตั้งต้นเว็บไซต์ 28 ธ.ค. มีไฟล์ซ้ำกัน');
  }
  const assets = await Promise.all(specs.map(async ([key, spec]) => {
    const data = await fs.readFile(path.join(DIR, spec.file));
    const info = imageInfo(data);
    if (!info || info.mime !== 'image/jpeg') throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${spec.file}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { key, name: spec.file, data, info, sha256, image: { file: `${sha256.slice(0, 8)}.${info.ext}`, alt: spec.alt } };
  }));
  const byKey = new Map(assets.map((asset) => [asset.key, asset.image]));

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', {
      flag: WEBSITE_REFRESH_28_DEC_2026,
    }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }

    const rows = {};
    const keys = ['home', 'network', 'course', 'steps'];
    for (const key of keys) {
      [rows[key]] = await query('SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = :key FOR UPDATE', { key }, conn);
      if (!rows[key]) throw new Error(`ไม่พบหน้า ${key} สำหรับอัปเดตเนื้อหาเว็บไซต์`);
    }

    const skipped = [];
    const eligible = new Set();
    const dropped = new Set();
    const updates = [];
    for (const key of keys) {
      const row = rows[key];
      if (row.updated_by != null) { skipped.push(key); continue; }

      let stored;
      try { stored = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${key} ไม่ได้ จึงยกเลิกการอัปเดตเว็บไซต์`, { cause: err });
      }
      const parsed = SITE_PAGES[key].safeParse(stored);
      if (!parsed.success) throw new Error(`โครงสร้างเนื้อหาหน้า ${key} ไม่ถูกต้อง จึงยกเลิกการอัปเดตเว็บไซต์`);
      const current = parsed.data;
      let desired;
      if (key === 'home') {
        const images = [...current.sections.hero.images];
        const sugarcaneIndex = images.findIndex((image) => /ไร่อ้อย|ปาล์ม/.test(image.alt));
        if (sugarcaneIndex >= 0) images[sugarcaneIndex] = byKey.get('home');
        desired = SITE_PAGES.home.parse({
          ...current,
          sections: { ...current.sections, hero: { ...current.sections.hero, images } },
        });
      } else if (key === 'course') {
        const approved = sourceContent.course;
        const highlights = [...current.sections.highlights.items];
        for (const [index, item] of approved.sections.highlights.items.entries()) {
          if (highlights[index]) highlights[index] = { ...highlights[index], title: item.title, text: item.text };
        }
        const structure = approved.sections.structure.items.map((item) => ({ ...item }));
        const topics = {
          ...current.sections.topics,
          title: approved.sections.topics.title,
          image: current.sections.topics.image
            ? { ...current.sections.topics.image, alt: approved.sections.topics.image.alt }
            : current.sections.topics.image,
        };
        desired = SITE_PAGES.course.parse({
          ...current,
          seo: approved.seo,
          sections: {
            ...current.sections,
            cover: { ...current.sections.cover, visible: true, image: byKey.get(key) },
            intro: { ...current.sections.intro, tagline: approved.sections.intro.tagline },
            highlights: { ...current.sections.highlights, items: highlights },
            structure: { ...current.sections.structure, items: structure },
            topics,
          },
        });
      } else if (key === 'steps') {
        const approved = sourceContent.steps;
        const items = [...current.sections.steps.items];
        const approvedStep = approved.sections.steps.items.find((item) => item.title === 'เข้าอบรม');
        const stepIndex = items.findIndex((item) => item.title === 'เข้าอบรม');
        if (approvedStep && stepIndex >= 0) items[stepIndex] = { ...items[stepIndex], note: approvedStep.note };
        desired = SITE_PAGES.steps.parse({
          ...current,
          seo: approved.seo,
          sections: {
            ...current.sections,
            cover: { ...current.sections.cover, visible: true, image: byKey.get(key) },
            steps: {
              ...current.sections.steps,
              title: approved.sections.steps.title,
              items,
            },
          },
        });
      } else {
        desired = SITE_PAGES.network.parse({
          ...current,
          sections: {
            ...current.sections,
            intro: { ...current.sections.intro, visible: true, title: network.introTitle, text: network.introText },
            expertise: {
              ...current.sections.expertise,
              visible: true,
              title: network.expertiseTitle,
              tagline: '',
              text: '',
              image: null,
              partnersTitle: network.partnersTitle,
              partners: network.partners.map((partner) => ({ ...partner, logo: null })),
            },
            together: { ...current.sections.together, visible: true, title: network.togetherTitle, text: network.togetherText },
            posters: { ...current.sections.posters, visible: false, title: '', images: [] },
          },
        });
      }
      eligible.add(key);
      const json = JSON.stringify(desired);
      if (json === JSON.stringify(current)) continue;
      refsOf(current).forEach((file) => dropped.add(file));
      updates.push({ key, json, revision: row.revision });
    }

    const needed = new Set([...eligible].filter((key) => key !== 'network'));
    for (const asset of assets) {
      if (needed.has(asset.key)) await repo.insertAsset({
        sha256: asset.sha256, mime: asset.info.mime, width: asset.info.width, height: asset.info.height, data: asset.data,
      }, conn);
    }
    for (const update of updates) await repo.updatePage({ ...update, adminId: null }, conn);

    const pageRows = await query('SELECT page_key, content_json FROM site_pages', {}, conn);
    const inUse = new Set();
    for (const row of pageRows) {
      let content;
      try { content = JSON.parse(row.content_json); } catch (err) {
        throw new Error(`อ่านเนื้อหาหน้า ${row.page_key} ไม่ได้ จึงยกเลิกการลบภาพที่ไม่ใช้งาน`, { cause: err });
      }
      refsOf(content).forEach((file) => inUse.add(file));
    }
    const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
    await repo.deleteAssets(meta.filter((asset) => dropped.has(fileOfAsset(asset)) && !inUse.has(fileOfAsset(asset))).map((asset) => asset.sha256), conn);

    await conn.commit();
    return { done: true, skipped };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

const NETWORK_REDESIGN_2026 = 'site_network_expertise_2026_seeded';

/** แทนหน้าเครือข่ายด้วยแบบลูกค้าใหม่ครั้งเดียว โดยไม่ทับหน้าที่ Admin แก้แล้ว */
export async function seedNetworkRedesign2026(conn) {
  const settings = await settingsOf(['site_seeded', NETWORK_REDESIGN_2026], conn);
  if (!settings.site_seeded || settings[NETWORK_REDESIGN_2026]) return { done: false, skipped: [] };

  const content = JSON.parse(await fs.readFile(path.join(DIR, 'content.json'), 'utf8'));
  const network = content.network;
  const logoItems = network?.sections?.expertise?.logos;
  const expertiseImage = network?.sections?.expertise?.image;
  if (!Array.isArray(logoItems) || logoItems.length !== 10
    || !Array.isArray(network.sections.expertise.partners) || network.sections.expertise.partners.length !== 3
    || !expertiseImage?.file || !expertiseImage.alt?.trim()) {
    throw new Error('ข้อมูลตั้งต้นหน้าเครือข่ายใหม่ไม่ครบ');
  }

  const filenames = [...refsOf(network)];
  const assets = await Promise.all(filenames.map(async (name) => {
    const data = await fs.readFile(path.join(DIR, name));
    const info = imageInfo(data);
    if (!info) throw new Error(`ภาพตั้งต้นอ่านไม่ได้: ${name}`);
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');
    return { name, data, info, sha256, file: `${sha256.slice(0, 8)}.${info.ext}` };
  }));
  const names = new Map(assets.map((asset) => [asset.name, asset.file]));
  const desired = SITE_PAGES.network.parse(mapImages(network, names));

  await conn.beginTransaction();
  try {
    const claim = await query('INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (:flag, \'1\')', {
      flag: NETWORK_REDESIGN_2026,
    }, conn);
    if (!claim.affectedRows) { await conn.rollback(); return { done: false, skipped: [] }; }

    const [row] = await query("SELECT content_json, revision, updated_by FROM site_pages WHERE page_key = 'network' FOR UPDATE", {}, conn);
    if (!row) throw new Error('ไม่พบหน้า network สำหรับอัปเดตเนื้อหาใหม่');
    if (row.updated_by != null) {
      await conn.commit();
      return { done: true, skipped: ['network'] };
    }

    let stored;
    try { stored = JSON.parse(row.content_json); } catch (err) {
      throw new Error('อ่านเนื้อหาหน้า network ไม่ได้ จึงยกเลิกการอัปเดต', { cause: err });
    }
    const parsed = SITE_PAGES.network.safeParse(stored);
    if (!parsed.success) throw new Error('โครงสร้างเนื้อหาหน้า network ไม่ถูกต้อง จึงยกเลิกการอัปเดต');
    const current = parsed.data;
    const json = JSON.stringify(desired);
    for (const asset of assets) await repo.insertAsset({
      sha256: asset.sha256, mime: asset.info.mime, width: asset.info.width, height: asset.info.height, data: asset.data,
    }, conn);

    if (json !== JSON.stringify(current)) {
      const dropped = refsOf(current);
      await repo.updatePage({ key: 'network', json, revision: row.revision, adminId: null }, conn);

      const pageRows = await query('SELECT page_key, content_json FROM site_pages', {}, conn);
      const inUse = new Set();
      for (const page of pageRows) {
        let pageContent;
        try { pageContent = JSON.parse(page.content_json); } catch (err) {
          throw new Error(`อ่านเนื้อหาหน้า ${page.page_key} ไม่ได้ จึงยกเลิกการลบภาพที่ไม่ใช้งาน`, { cause: err });
        }
        refsOf(pageContent).forEach((file) => inUse.add(file));
      }
      const meta = await query('SELECT sha256, mime FROM site_assets', {}, conn);
      await repo.deleteAssets(meta.filter((asset) => dropped.has(fileOfAsset(asset)) && !inUse.has(fileOfAsset(asset))).map((asset) => asset.sha256), conn);
    }

    await conn.commit();
    return { done: true, skipped: [] };
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

// DATETIME ในฐานข้อมูลเป็น UTC (ตัวกรองรุ่นเทียบกับ UTC_TIMESTAMP) ไฟล์ข้อมูลเขียนเป็นเวลาไทยให้ตรวจกับโปสเตอร์ได้ง่าย
const toUtc = (iso) => new Date(iso).toISOString().slice(0, 19).replace('T', ' ');

/**
 * มหาวิทยาลัยเครือข่ายและรุ่นปี 2570 ตามโปสเตอร์ ให้ระบบเดิมครั้งเดียว (ธง catalog_2570_seeded) ในธุรกรรมเดียว
 * ใส่ตามชื่อ ไม่ซ้ำมหาวิทยาลัยหรือรุ่นที่ Admin ตั้งไว้ก่อน และ Admin ลบแล้วไม่กลับมา
 * รุ่นเป็น open แต่ฟอร์มแสดงเฉพาะช่วงรับสมัคร จึงเปิดรับเองตามวันในโปสเตอร์
 */
export async function seedCatalog2570(conn) {
  const s = await settingsOf(['site_seeded', 'catalog_2570_seeded'], conn);
  if (!s.site_seeded || s.catalog_2570_seeded) return false;
  const data = JSON.parse(await fs.readFile(path.join(DIR, 'catalog-2570.json'), 'utf8'));

  await conn.beginTransaction();
  try {
    const claim = await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('catalog_2570_seeded', '1')", {}, conn);
    if (!claim.affectedRows) { await conn.rollback(); return false; }
    await query('INSERT IGNORE INTO courses (code, name) VALUES (:code, :name)', data.course, conn);
    const [{ id: courseId }] = await query('SELECT id FROM courses WHERE code = :code', data.course, conn);
    for (const [i, name] of data.universities.entries()) {
      await query('INSERT IGNORE INTO universities (name, sort_order) VALUES (:name, :order)', { name, order: i + 1 }, conn);
      const [{ id: universityId }] = await query('SELECT id FROM universities WHERE name = :name', { name }, conn);
      for (const t of data.sessions) {
        const [dup] = await query('SELECT id FROM training_sessions WHERE university_id = :universityId AND session_name = :name', { universityId, name: t.name }, conn);
        if (dup) continue;
        await query(`INSERT INTO training_sessions (course_id, university_id, session_name, starts_at, ends_at, details, capacity, registration_opens_at, registration_closes_at, status)
          VALUES (:courseId, :universityId, :name, :startsAt, :endsAt, :details, NULL, :opensAt, :closesAt, 'open')`,
        { courseId, universityId, name: t.name, details: t.details, startsAt: toUtc(t.startsAt), endsAt: toUtc(t.endsAt), opensAt: toUtc(t.opensAt), closesAt: toUtc(t.closesAt) }, conn);
      }
    }
    // ฟอร์มบังคับตอบข้อ 11 ถ้ายังไม่มีตัวเลือกจะสมัครไม่ได้ ตัวเลือกที่ Admin ตั้งไว้แล้วไม่แตะ
    const [{ n }] = await query("SELECT COUNT(*) AS n FROM lookup_options WHERE category = 'shop_duration' AND is_active = 1", {}, conn);
    if (!Number(n)) {
      for (const [i, label] of data.shopDurations.entries()) {
        await query("INSERT INTO lookup_options (category, label, sort_order, is_active) VALUES ('shop_duration', :label, :order, 1) ON DUPLICATE KEY UPDATE is_active = 1, sort_order = :order", { label, order: i + 1 }, conn);
      }
    }
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

/**
 * ร่างข้อมูลประกาศ PDPA ของมูลนิธิ ให้ระบบเดิมครั้งเดียว (ธง legal_draft_seeded) เติมเฉพาะช่องที่ยังว่าง
 * ไม่ใส่วันที่มีผลและไม่ติ๊กอนุมัติ เพราะการเผยแพร่ต้องเป็นการตัดสินใจของผู้มีอำนาจ (บันทึก audit ตอนกดเผยแพร่)
 */
export async function seedLegalDraft(conn) {
  const s = await settingsOf(['site_seeded', 'legal_draft_seeded'], conn);
  if (!s.site_seeded || s.legal_draft_seeded) return false;
  const { fields } = JSON.parse(await fs.readFile(path.join(DIR, 'legal.json'), 'utf8'));
  await conn.beginTransaction();
  try {
    const claim = await query("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('legal_draft_seeded', '1')", {}, conn);
    if (!claim.affectedRows) { await conn.rollback(); return false; }
    for (const [k, v] of Object.entries(fields)) {
      await query("INSERT INTO system_settings (setting_key, setting_value) VALUES (:key, :v) ON DUPLICATE KEY UPDATE setting_value = IF(setting_value IS NULL OR setting_value = '', VALUES(setting_value), setting_value)", { key: `legal_${k}`, v }, conn);
    }
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}
