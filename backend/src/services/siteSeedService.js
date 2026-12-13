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

/** แทนชื่อไฟล์ภาพในเนื้อหาตั้งต้นด้วยชื่อที่หน้าเว็บใช้ (/site/<sha8>.webp) */
function mapImages(node, names) {
  if (Array.isArray(node)) return node.map((x) => mapImages(x, names));
  if (!node || typeof node !== 'object') return node;
  if (typeof node.file === 'string' && 'alt' in node) {
    if (!names.has(node.file)) throw new Error(`เนื้อหาตั้งต้นอ้างภาพที่ไม่มี: ${node.file}`);
    return { ...node, file: names.get(node.file) };
  }
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, mapImages(v, names)]));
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
  const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.webp')).sort();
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
  const s = await settingsOf(['site_seeded', 'site_banner_seeded'], conn);
  if (!s.site_seeded || s.site_banner_seeded) return false;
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
