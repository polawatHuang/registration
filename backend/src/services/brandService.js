import crypto from 'node:crypto';
import { withTransaction } from '../config/db.js';
import * as repo from '../repositories/catalogRepository.js';
import { insertAudit } from '../repositories/auditRepository.js';
import { logger } from '../config/logger.js';

/** ช่องแบรนด์ → key ใน system_settings ใบถัดไปเพิ่มช่องที่นี่โดยไม่ต้องมี migration */
const FIELDS = { name: 'brand_name', fullName: 'brand_full_name', org: 'brand_org', courseName: 'brand_course_name', aiName: 'brand_ai_name' };
/** ลูกค้าเจ้าเดิมต้องเห็นเหมือนก่อนอัปเดต ส่วนชุดติดตั้งใหม่ใช้ค่าที่ไม่ผูกกับลูกค้ารายใด */
const DEFAULTS = {
  legacy: { name: 'E-Training', fullName: 'ระบบการอบรมออนไลน์', org: '', courseName: 'หลักสูตรผู้ควบคุมการขายวัตถุอันตรายทางการเกษตร', aiName: 'ผู้ช่วย AI' },
  fresh: { name: 'ระบบรับสมัครอบรม', fullName: 'ระบบรับสมัครอบรมออนไลน์', org: '', courseName: 'หลักสูตรอบรม', aiName: 'ผู้ช่วย AI' },
};
// Passenger รันหลายโปรเซส การบันทึกล้างแคชได้แค่โปรเซสตัวเอง โปรเซสอื่นจึงต้องหมดอายุเองในเวลาสั้น ๆ
const TTL_MS = 10_000;
let cache = null;
let last = null;

export function forgetBrand() { cache = null; }

async function load() {
  const s = await repo.getSettings(['brand_legacy', ...Object.values(FIELDS)]);
  const defaults = s.brand_legacy === '1' ? DEFAULTS.legacy : DEFAULTS.fresh;
  const values = Object.fromEntries(Object.entries(FIELDS).map(([k, key]) => [k, s[key] ?? defaults[k]]));
  const version = crypto.createHash('sha256').update(JSON.stringify(values)).digest('hex').slice(0, 10);
  return { values, defaults, version };
}

/** ค่าแบรนด์ที่ใช้แสดงผล พร้อมรุ่นสำหรับ ETag และแคชของหน้าเว็บ */
export async function getBrand() {
  if (!cache || Date.now() - cache.at > TTL_MS) {
    const p = load();
    cache = { at: Date.now(), p };
    p.catch(() => { if (cache?.p === p) cache = null; });
  }
  try {
    const { values, version } = await cache.p;
    last = { ...values, version };
  } catch (err) {
    // ฐานข้อมูลล่มชั่วคราว หน้าเว็บยังต้องเปิดได้เหมือนก่อนมีระบบแบรนด์ จึงใช้ค่าล่าสุดหรือค่ากลาง
    logger.warn({ err: err.code ?? err.message }, 'brand settings unavailable, using fallback');
    return last ?? { ...DEFAULTS.fresh, version: 'fallback' };
  }
  return last;
}

/** ค่าที่เปิดให้ทุกคนอ่านได้ (ไม่ต้องล็อกอิน) */
export async function publicBrand() {
  const { name, fullName, org, courseName, aiName, version } = await getBrand();
  return { name, fullName, org, courseName, aiName, version };
}

export async function adminView() {
  const { values, defaults, version } = await load();
  return { values, defaults, version };
}

export async function saveBrand(input, { adminId, ip }) {
  const { values: before } = await load();
  const changed = Object.keys(FIELDS).filter((k) => k in input && input[k] !== before[k]);
  if (changed.length) {
    await withTransaction(async (conn) => {
      for (const k of changed) await repo.setSetting(FIELDS[k], input[k], conn);
      await insertAudit({ adminId, action: 'brand.update', entityType: 'brand', ip, metadata: { fields: changed } }, conn);
    });
  }
  forgetBrand();
  return adminView();
}
