import { query } from '../config/db.js';

export const listPages = () => query('SELECT page_key, content_json, revision, updated_at FROM site_pages');
export const findPage = async (key) => (await query('SELECT page_key, content_json, revision, updated_at FROM site_pages WHERE page_key = :key', { key }))[0] ?? null;
/** หน้าแรกที่ยังไม่มีแถว: ชน PRIMARY KEY = มีคนบันทึกก่อน (ให้ผู้เรียกแปลงเป็น 409) */
export const insertPage = (p, conn) => query('INSERT INTO site_pages (page_key, content_json, revision, updated_by) VALUES (:key, :json, 1, :adminId)', p, conn);
/** คืนจำนวนแถวที่แก้ 0 = revision ไม่ตรง (มีคนบันทึกไปแล้ว) */
export const updatePage = async (p, conn) => (await query(`UPDATE site_pages SET content_json = :json, revision = revision + 1, updated_by = :adminId
  WHERE page_key = :key AND revision = :revision`, p, conn)).affectedRows;

// ---------- ภาพเนื้อหาเว็บ ----------
/** ข้อมูลภาพไม่รวมเนื้อไฟล์ ใช้เติม width/height ตอนสร้างหน้า */
export const listAssetMeta = () => query('SELECT sha256, mime, width, height, created_at FROM site_assets');
/** ชื่อไฟล์ใช้ hash 8 ตัวแรก ค้นด้วย prefix ของ UNIQUE KEY จึงใช้ดัชนีได้ */
export const findAssetByPrefix = async (prefix) => (await query('SELECT sha256, mime, data FROM site_assets WHERE sha256 LIKE :p LIMIT 2', { p: `${prefix}%` }));
export const insertAsset = (a, conn) => query(`INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, :mime, :width, :height, :data)
  ON DUPLICATE KEY UPDATE created_at = CURRENT_TIMESTAMP`, a, conn);
export const deleteAssets = async (shas, conn) => (shas.length ? (await query('DELETE FROM site_assets WHERE sha256 IN (:shas)', { shas }, conn)).affectedRows : 0);
