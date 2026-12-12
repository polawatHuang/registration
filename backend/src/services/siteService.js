import crypto from 'node:crypto';
import { withTransaction } from '../config/db.js';
import { logger } from '../config/logger.js';
import * as repo from '../repositories/siteRepository.js';
import { insertAudit } from '../repositories/auditRepository.js';
import { SITE_PAGES, sitePageSaveSchema } from '../utils/siteSchemas.js';
import { conflict, notFound } from '../utils/errors.js';

// แคชเท่ากับค่าแบรนด์: Passenger มีหลายโปรเซส โปรเซสอื่นเห็นค่าใหม่ภายใน 10 วินาที
const TTL_MS = 10_000;
const STALE = 'มีคนแก้หน้านี้ไปแล้ว โหลดหน้าใหม่ก่อนบันทึก';
const EMPTY = { pages: {}, version: 'empty' };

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
  const rows = (await repo.listPages()).filter((r) => Object.hasOwn(SITE_PAGES, r.page_key));
  const pages = Object.fromEntries(rows.map((r) => [r.page_key, contentOf(r.page_key, r.content_json)]));
  const version = rows.length ? crypto.createHash('sha256').update(rows.map((r) => `${r.page_key}:${r.revision}`).sort().join()).digest('hex').slice(0, 10) : 'empty';
  return { pages, version };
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
  return { key, content: row ? contentOf(key, row.content_json) : SITE_PAGES[key].parse({}), revision: row?.revision ?? 0, updatedAt: row?.updated_at ?? null };
}

/** ชื่อหมวดที่เปลี่ยน (และ seo) ใช้ใน Audit แทนการเก็บข้อความทั้งก้อน */
function changedSections(before, after) {
  const out = Object.keys(after.sections).filter((k) => JSON.stringify(before.sections[k]) !== JSON.stringify(after.sections[k]));
  if ('seo' in after && before.seo !== after.seo) out.push('seo');
  return out;
}

export async function savePage(key, { revision, content }, { adminId, ip }) {
  assertKey(key);
  const before = await adminPage(key);
  if (revision !== before.revision) throw conflict('STALE_REVISION', STALE);
  const sections = changedSections(before.content, content);
  const p = { key, json: JSON.stringify(content), adminId, revision };
  await withTransaction(async (conn) => {
    if (revision === 0) {
      try { await repo.insertPage(p, conn); } catch (err) { if (err.code === 'ER_DUP_ENTRY') throw conflict('STALE_REVISION', STALE); throw err; }
    } else if (!(await repo.updatePage(p, conn))) throw conflict('STALE_REVISION', STALE);
    await insertAudit({ adminId, action: 'site.page.update', entityType: 'site_page', entityId: key, ip, metadata: { sections } }, conn);
  });
  forgetSite();
  return adminPage(key);
}
