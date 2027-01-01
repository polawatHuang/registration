import crypto from 'node:crypto';
import { withTransaction } from '../config/db.js';
import { logger } from '../config/logger.js';
import * as repo from '../repositories/siteRepository.js';
import { insertAudit } from '../repositories/auditRepository.js';
import { setSetting } from '../repositories/catalogRepository.js';
import { forgetBrand, getBrand } from './brandService.js';
import { SITE_FILE, SITE_PAGES, sitePageSaveSchema } from '../utils/siteSchemas.js';
import { imageInfo } from '../utils/imageInfo.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';

// แคชเท่ากับค่าแบรนด์: Passenger มีหลายโปรเซส โปรเซสอื่นเห็นค่าใหม่ภายใน 10 วินาที
const TTL_MS = 10_000;
const STALE = 'มีคนแก้หน้านี้ไปแล้ว โหลดหน้าใหม่ก่อนบันทึก';
const EMPTY = { pages: {}, assets: {}, documents: [], foundation: false, version: 'empty' };
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const fileOf = (a) => `${a.sha256.slice(0, 8)}.${EXT[a.mime]}`;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_WIDTH = 2000;
// ภาพที่อัปโหลดแล้วยังไม่ได้กดบันทึกหน้า เก็บไว้ 1 วัน ไม่ให้ถูกลบเพราะ Admin อีกคนบันทึกหน้าอื่นระหว่างนั้น
const ORPHAN_MS = 24 * 3600_000;

/** ค่าที่บันทึกไว้เสียหรือเป็นรุ่นเก่า ต้องไม่ทำให้หน้าเว็บล่ม จึงกลับไปใช้ค่าตั้งต้นของหน้านั้น */
function contentOf(key, json) {
  let raw = {};
  try { raw = JSON.parse(json); } catch { /* ใช้ค่าตั้งต้น */ }
  const r = SITE_PAGES[key].safeParse(raw);
  if (r.success) return r.data;
  logger.warn({ page: key }, 'site page content invalid, using defaults');
  return SITE_PAGES[key].parse({});
}
const assertKey = (key) => { if (!Object.hasOwn(SITE_PAGES, key)) throw notFound('ไม่พบหน้านี้'); };
/** ตรวจชื่อหน้าก่อนเลือก schema เพื่อให้หน้าที่ไม่มีได้ 404 ไม่ใช่ 500 */
export const saveSchema = (key) => { assertKey(key); return sitePageSaveSchema(key); };

let cache = null;
let last = EMPTY;
export function forgetSite() { cache = null; }

async function load() {
  const [all, meta, docs, foundation] = await Promise.all([repo.listPages(), repo.listAssetMeta(), repo.listDocuments(), repo.isFoundationSite()]);
  const rows = all.filter((r) => Object.hasOwn(SITE_PAGES, r.page_key));
  const pages = Object.fromEntries(rows.map((r) => [r.page_key, contentOf(r.page_key, r.content_json)]));
  // ขนาดภาพใช้ใส่ width/height ให้หน้าไม่กระโดดตอนภาพโหลด ภาพที่ไม่มีในตารางแล้วหน้าเว็บข้ามไป
  const assets = Object.fromEntries(meta.map((a) => [fileOf(a), { width: a.width, height: a.height }]));
  const documents = docs.map((d) => ({ id: d.id, title: d.title, sizeBytes: d.size_bytes }));
  // รุ่นของเนื้อหาใช้เป็น key แคชหน้าเว็บ เอกสารเปลี่ยน (ชื่อ ลำดับ) หน้าเว็บต้องสร้างใหม่ด้วย
  const parts = [...rows.map((r) => `${r.page_key}:${r.revision}`).sort(), ...documents.map((d) => `d${d.id}:${d.title}`), ...(foundation ? ['foundation'] : [])];
  const version = parts.length ? crypto.createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 10) : 'empty';
  return { pages, assets, documents, foundation, version };
}

/** เนื้อหาที่ใช้เติมหน้าเว็บ หน้าที่ยังไม่เคยบันทึกเป็น undefined (หน้าเว็บใช้ค่าจากแบรนด์แทน) */
export async function getSite() {
  if (!cache || Date.now() - cache.at > TTL_MS) {
    const p = load();
    cache = { at: Date.now(), p };
    p.catch(() => { if (cache?.p === p) cache = null; });
  }
  try { last = await cache.p; } catch (err) {
    logger.warn({ err: err.code ?? err.message }, 'site content unavailable, using last known');
  }
  return last;
}

export async function adminPage(key) {
  assertKey(key);
  const row = await repo.findPage(key);
  const content = row ? contentOf(key, row.content_json) : SITE_PAGES[key].parse({});
  // คำถามที่พบบ่อยอยู่ที่ brand_faq_json (key เดิม ไม่ต้องย้ายข้อมูล) ตัวแก้อยู่ในหน้าขั้นตอนการสมัคร
  if (key === 'steps') content.sections.faq.items = (await getBrand()).faq ?? [];
  return { key, content, revision: row?.revision ?? 0, updatedAt: row?.updated_at ?? null };
}

/** ชื่อหมวดที่เปลี่ยน (และ seo) ใช้ใน Audit แทนการเก็บข้อความทั้งก้อน */
function changedSections(before, after) {
  const out = Object.keys(after.sections).filter((k) => JSON.stringify(before.sections[k]) !== JSON.stringify(after.sections[k]));
  if ('seo' in after && before.seo !== after.seo) out.push('seo');
  return out;
}

/** ภาพทุกภาพในเนื้อหา (วัตถุที่มี file และ alt) พร้อม path สำหรับบอกช่องที่ผิด */
export function imageRefs(value, path = 'content', out = []) {
  if (Array.isArray(value)) value.forEach((v, i) => imageRefs(v, `${path}.${i}`, out));
  else if (value && typeof value === 'object') {
    if (typeof value.file === 'string' && 'alt' in value) {
      out.push({ file: value.file, path: `${path}.file` });
      // ภาพมือถืออยู่ในภาพสไลด์ ต้องนับด้วย ไม่งั้นถูกลบเพราะดูเหมือนไม่มีหน้าใช้
      if (typeof value.mobile?.file === 'string') out.push({ file: value.mobile.file, path: `${path}.mobile.file` });
    }
    else for (const [k, v] of Object.entries(value)) imageRefs(v, `${path}.${k}`, out);
  }
  return out;
}

/**
 * ภาพที่ควรลบหลังบันทึก: ภาพที่หน้านี้เคยใช้แต่ไม่มีหน้าไหนใช้แล้ว
 * และภาพที่อัปโหลดค้างไว้เกิน 1 วันโดยไม่มีหน้าไหนใช้ ภาพที่เพิ่งอัปโหลดรอบันทึกจึงไม่หาย
 */
function unusedAssets(meta, used, dropped) {
  const old = Date.now() - ORPHAN_MS;
  return meta.filter((a) => !used.has(fileOf(a)) && (dropped.has(fileOf(a)) || new Date(a.created_at).getTime() < old)).map((a) => a.sha256);
}

export async function savePage(key, { revision, content }, { adminId, ip }) {
  assertKey(key);
  const before = await adminPage(key);
  if (revision !== before.revision) throw conflict('STALE_REVISION', STALE);
  const meta = await repo.listAssetMeta();
  const known = new Set(meta.map(fileOf));
  const missing = imageRefs(content).filter((r) => !known.has(r.file));
  if (missing.length) throw badRequest('VALIDATION_ERROR', 'ภาพบางภาพถูกลบไปแล้ว อัปโหลดใหม่แล้วบันทึกอีกครั้ง', missing.map((r) => ({ field: r.path, message: 'ไม่พบภาพนี้ อัปโหลดใหม่' })));
  const others = (await repo.listPages()).filter((r) => r.page_key !== key && Object.hasOwn(SITE_PAGES, r.page_key)).map((r) => contentOf(r.page_key, r.content_json));
  const used = new Set([content, ...others].flatMap((c) => imageRefs(c).map((r) => r.file)));
  const removed = unusedAssets(meta, used, new Set(imageRefs(before.content).map((r) => r.file)));
  const sections = changedSections(before.content, content);
  const faq = key === 'steps' ? content.sections.faq.items : null;
  const stored = faq ? { ...content, sections: { ...content.sections, faq: { ...content.sections.faq, items: [] } } } : content;
  const p = { key, json: JSON.stringify(stored), adminId, revision };
  await withTransaction(async (conn) => {
    if (revision === 0) {
      try { await repo.insertPage(p, conn); } catch (err) { if (err.code === 'ER_DUP_ENTRY') throw conflict('STALE_REVISION', STALE); throw err; }
    } else if (!(await repo.updatePage(p, conn))) throw conflict('STALE_REVISION', STALE);
    if (faq && sections.includes('faq')) await setSetting('brand_faq_json', JSON.stringify(faq), conn);
    await repo.deleteAssets(removed, conn);
    await insertAudit({ adminId, action: 'site.page.update', entityType: 'site_page', entityId: key, ip, metadata: { sections, ...(removed.length ? { removedImages: removed.length } : {}) } }, conn);
  });
  forgetSite();
  if (faq) forgetBrand();
  return adminPage(key);
}

// ---------- ภาพเนื้อหาเว็บ ----------
/** รับภาพที่ย่อแล้วจากหน้า Admin ตรวจชนิดและขนาดจาก header ไฟล์ ภาพเดิมซ้ำได้ชื่อไฟล์เดิม */
export async function saveAsset(file, { adminId, ip }) {
  const bad = (message, status = 400) => Object.assign(badRequest('INVALID_FILE', message, [{ field: 'file', message }]), { status });
  if (!file?.buffer?.length) throw bad('กรุณาเลือกไฟล์ภาพ');
  const info = imageInfo(file.buffer);
  if (!info) throw bad('รับเฉพาะภาพ PNG, JPG หรือ WebP');
  if (file.buffer.length > MAX_IMAGE_BYTES) throw bad('ภาพใหญ่เกินไป ลองภาพที่เล็กลง', 413);
  if (info.width > MAX_IMAGE_WIDTH || info.height > MAX_IMAGE_WIDTH * 2) throw bad('ภาพใหญ่เกินไป ลองภาพที่เล็กลง');
  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const a = { sha256, mime: info.mime, width: info.width, height: info.height, data: file.buffer };
  await withTransaction(async (conn) => {
    await repo.insertAsset(a, conn);
    await insertAudit({ adminId, action: 'site.asset.upload', entityType: 'site_asset', entityId: sha256.slice(0, 8), ip, metadata: { bytes: file.buffer.length, width: info.width, height: info.height } }, conn);
  });
  forgetSite();
  return { file: fileOf(a), url: `/site/${fileOf(a)}`, width: info.width, height: info.height };
}

/** ส่งภาพให้ /site/<sha8>.<ext> นามสกุลต้องตรงชนิดจริง ไม่พบคืน null */
export async function assetFile(name) {
  if (!SITE_FILE.test(name)) return null;
  const rows = await repo.findAssetByPrefix(name.slice(0, 8));
  return rows.find((a) => fileOf(a) === name) ?? null;
}
