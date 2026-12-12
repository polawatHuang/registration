import crypto from 'node:crypto';
import { withTransaction } from '../config/db.js';
import * as repo from '../repositories/catalogRepository.js';
import * as assets from '../repositories/brandRepository.js';
import { insertAudit } from '../repositories/auditRepository.js';
import { logger } from '../config/logger.js';
import { imageInfo } from '../utils/imageInfo.js';
import { colorProblems, themeCss, themeShades } from '../utils/color.js';
import { DEFAULTS } from '../config/brandDefaults.js';
import { badRequest, notFound } from '../utils/errors.js';

/** ช่องแบรนด์ → key ใน system_settings ใบถัดไปเพิ่มช่องที่นี่โดยไม่ต้องมี migration */
const FIELDS = { name: 'brand_name', fullName: 'brand_full_name', org: 'brand_org', courseName: 'brand_course_name', aiName: 'brand_ai_name', logoBuiltin: 'brand_logo_builtin', colorPrimary: 'brand_color_primary', colorSecondary: 'brand_color_secondary', agriArt: 'brand_agri_art', heroTitle: 'brand_hero_title', heroText: 'brand_hero_text', seoDescription: 'brand_seo_description', faq: 'brand_faq_json' };
// Passenger รันหลายโปรเซส การบันทึกล้างแคชได้แค่โปรเซสตัวเอง โปรเซสอื่นจึงต้องหมดอายุเองในเวลาสั้น ๆ
const TTL_MS = 10_000;

/** ภาพแบรนด์: ขนาดที่รับ (เบราว์เซอร์ของ Admin ย่อให้ก่อนส่ง) */
export const ASSET_KINDS = {
  logo: { min: [16, 16], max: [2000, 1000], label: 'โลโก้' },
  share: { exact: [1200, 630], label: 'ภาพแชร์ลิงก์' },
  'icon-32': { exact: [32, 32], png: true, label: 'ไอคอน' }, 'icon-180': { exact: [180, 180], png: true, label: 'ไอคอน' },
  'icon-192': { exact: [192, 192], png: true, label: 'ไอคอน' }, 'icon-512': { exact: [512, 512], png: true, label: 'ไอคอน' },
};
const ICONS = ['icon-32', 'icon-180', 'icon-192', 'icon-512'];
export const MAX_ASSET_BYTES = 2 * 1024 * 1024;
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
/** ชื่อไฟล์เปลี่ยนตามเนื้อหา จึงให้เบราว์เซอร์แคชได้ 1 ปีโดยไม่ค้างของเก่า */
const assetUrl = (a) => `/brand/${a.kind}-${a.sha256.slice(0, 8)}.${EXT[a.mime]}`;
function images(list, values) {
  const by = Object.fromEntries(list.map((a) => [a.kind, a]));
  const url = (kind, fallback) => (by[kind] ? assetUrl(by[kind]) : fallback);
  const shades = themeShades(values.colorPrimary, values.colorSecondary);
  return {
    legacy: values.legacy, logoUrl: url('logo', ''), leaf: values.logoBuiltin === 'leaf' && !by.logo ? '1' : '',
    favicon: url('icon-32', '/assets/images/leaf.svg'), faviconType: by['icon-32'] ? by['icon-32'].mime : 'image/svg+xml',
    icon180: url('icon-180', '/assets/images/icon-180.png'), icon192: url('icon-192', '/assets/images/icon-192.png'), icon512: url('icon-512', '/assets/images/icon-512.png'),
    // ภาพแชร์เดิมมีชื่อและหลักสูตรของเจ้าเดิมอยู่ในภาพ ชุดติดตั้งใหม่จึงใช้ภาพกลางที่ไม่มีชื่อใด
    shareUrl: url('share', values.legacy ? '/assets/images/og-cover.jpg' : '/assets/images/og-default.jpg'), shareType: by.share?.mime ?? 'image/jpeg',
    shades, lilac: shades.lilac, agriClass: values.agriArt ? '' : 'no-agri',
    // รุ่นของไฟล์สี แยกจากรุ่นแบรนด์ เปลี่ยนชื่อเว็บแล้วเบราว์เซอร์ยังใช้ไฟล์สีที่แคชไว้ได้
    themeVersion: crypto.createHash('sha256').update(`${values.colorPrimary}${values.colorSecondary}`).digest('hex').slice(0, 8),
  };
}
// ค่าเสียหายต้องไม่ทำให้หน้าแรกล่ม จึงกลับไปใช้ค่าตั้งต้น
function faqOf(raw, fallback) {
  if (raw == null) return fallback;
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v.filter((x) => typeof x?.q === 'string' && typeof x?.a === 'string') : fallback; } catch { return fallback; }
}
const stored = (k, v) => (k === 'faq' ? JSON.stringify(v) : v);
let cache = null;
let last = null;

export function forgetBrand() { cache = null; }

async function load() {
  const [s, list] = await Promise.all([repo.getSettings(['brand_legacy', ...Object.values(FIELDS)]), assets.listAssets()]);
  const defaults = s.brand_legacy === '1' ? DEFAULTS.legacy : DEFAULTS.fresh;
  const values = Object.fromEntries(Object.entries(FIELDS).map(([k, key]) => [k, s[key] ?? defaults[k]]));
  values.faq = faqOf(s.brand_faq_json, defaults.faq);
  const img = images(list, { ...values, legacy: s.brand_legacy === '1' ? '1' : '' });
  const version = crypto.createHash('sha256').update(JSON.stringify([values, img])).digest('hex').slice(0, 10);
  return { values, defaults, img, version, assets: list.map((a) => ({ kind: a.kind, mime: a.mime, bytes: a.bytes, width: a.width, height: a.height, url: assetUrl(a) })) };
}

/** ค่าแบรนด์ที่ใช้แสดงผล พร้อมรุ่นสำหรับ ETag และแคชของหน้าเว็บ */
export async function getBrand() {
  if (!cache || Date.now() - cache.at > TTL_MS) {
    const p = load();
    cache = { at: Date.now(), p };
    p.catch(() => { if (cache?.p === p) cache = null; });
  }
  try {
    const { values, img, version } = await cache.p;
    last = { ...values, ...img, version };
  } catch (err) {
    // ฐานข้อมูลล่มชั่วคราว หน้าเว็บยังต้องเปิดได้เหมือนก่อนมีระบบแบรนด์ จึงใช้ค่าล่าสุดหรือค่ากลาง
    logger.warn({ err: err.code ?? err.message }, 'brand settings unavailable, using fallback');
    return last ?? { ...DEFAULTS.fresh, ...images([], DEFAULTS.fresh), version: 'fallback' };
  }
  return last;
}

/** ค่าที่เปิดให้ทุกคนอ่านได้ (ไม่ต้องล็อกอิน) */
export async function publicBrand() {
  const { name, fullName, org, courseName, aiName, logoUrl, leaf, icon512, shareUrl, agriArt, version } = await getBrand();
  return { name, fullName, org, courseName, aiName, logoUrl, leaf: Boolean(leaf), icon512, shareUrl, agri: Boolean(agriArt), version };
}

/** หน้าความพร้อม: ยังใช้ชื่อตั้งต้นหรือยังไม่มีภาพ แปลว่ายังไม่ได้ตั้งแบรนด์ของลูกค้า */
export async function brandStatus() {
  const { values, defaults, assets: list } = await load();
  return { named: values.name !== defaults.name, image: list.some((a) => a.kind === 'logo' || a.kind.startsWith('icon-')) };
}

// หัวข้อหน้าแรกและคำถามที่พบบ่อยย้ายไปแก้ที่หน้าเนื้อหาเว็บ (site.manage) หน้าแบรนด์จึงไม่เห็นและไม่รับค่าเหล่านี้
const SITE_OWNED = ['heroTitle', 'heroText', 'faq'];
const brandOnly = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !SITE_OWNED.includes(k)));
export async function adminView() {
  const { values, defaults, version, assets: list, img } = await load();
  return { values: brandOnly(values), defaults: brandOnly(defaults), version, assets: list, images: img };
}

export async function saveBrand(input, { adminId, ip }) {
  const { values: before } = await load();
  const colors = [input.colorPrimary ?? before.colorPrimary, input.colorSecondary ?? before.colorSecondary];
  const bad = colorProblems(...colors);
  if (bad.length) throw badRequest('VALIDATION_ERROR', 'สีที่เลือกทำให้ตัวอักษรอ่านยาก กรุณาเลือกสีที่เข้มกว่านี้', bad);
  const changed = Object.keys(FIELDS).filter((k) => k in input && stored(k, input[k]) !== stored(k, before[k]));
  if (changed.length) {
    await withTransaction(async (conn) => {
      for (const k of changed) await repo.setSetting(FIELDS[k], stored(k, input[k]), conn);
      await insertAudit({ adminId, action: 'brand.update', entityType: 'brand', ip, metadata: { fields: changed } }, conn);
    });
  }
  forgetBrand();
  return adminView();
}

/** ส่งภาพให้ /brand/<kind>-<hash>.<ext> คืน null ถ้าไม่มีหรือ hash ไม่ตรง (ภาพถูกเปลี่ยนแล้ว) */
export async function assetFile(kind, hash) {
  if (!ASSET_KINDS[kind]) return null;
  const a = await assets.findAsset(kind);
  return a && a.sha256.startsWith(hash) ? a : null;
}

export async function saveAsset(kind, file, { adminId, ip }) {
  const rule = ASSET_KINDS[kind];
  if (!rule) throw notFound('ไม่พบประเภทภาพนี้');
  const bad = (message) => badRequest('INVALID_FILE', message, [{ field: 'file', message }]);
  if (!file?.buffer?.length) throw bad('กรุณาเลือกไฟล์ภาพ');
  if (file.size > MAX_ASSET_BYTES) throw bad('ไฟล์ใหญ่เกิน 2 MB กรุณาย่อภาพแล้วลองใหม่');
  const info = imageInfo(file.buffer);
  if (!info) throw bad('รับเฉพาะภาพ PNG, JPG หรือ WebP');
  const [w, h] = [info.width, info.height];
  if (rule.png && info.mime !== 'image/png') throw bad('ไอคอนต้องเป็นไฟล์ PNG');
  if (rule.exact && (w !== rule.exact[0] || h !== rule.exact[1])) throw bad(`${rule.label}ต้องมีขนาด ${rule.exact[0]}×${rule.exact[1]} พิกเซล`);
  if (rule.min && (w < rule.min[0] || h < rule.min[1] || w > rule.max[0] || h > rule.max[1])) throw bad(`${rule.label}ต้องกว้างไม่เกิน ${rule.max[0]} และสูงไม่เกิน ${rule.max[1]} พิกเซล`);
  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  await withTransaction(async (conn) => {
    await assets.putAsset({ kind, mime: info.mime, bytes: file.buffer.length, width: w, height: h, sha256, data: file.buffer }, conn);
    await insertAudit({ adminId, action: 'brand.asset.upload', entityType: 'brand', entityId: kind, ip, metadata: { kind, bytes: file.buffer.length, width: w, height: h } }, conn);
  });
  forgetBrand();
  return adminView();
}

/** ลบ icon ทีเดียวทุกขนาด เพราะอัปโหลดมาพร้อมกันจากภาพเดียว */
export async function deleteAsset(kind, { adminId, ip }) {
  const kinds = kind === 'icon' ? ICONS : ASSET_KINDS[kind] ? [kind] : null;
  if (!kinds) throw notFound('ไม่พบประเภทภาพนี้');
  await withTransaction(async (conn) => {
    const n = await assets.deleteAssets(kinds, conn);
    if (n) await insertAudit({ adminId, action: 'brand.asset.delete', entityType: 'brand', entityId: kind, ip, metadata: { kinds } }, conn);
  });
  forgetBrand();
  return adminView();
}

/** ไฟล์สีธีม โหลดต่อจาก base.css ทุกหน้า */
export async function themeStylesheet() {
  const b = await getBrand();
  return { css: themeCss(b.shades), version: b.themeVersion };
}
