import { query } from '../config/db.js';

export const listPages = () => query('SELECT page_key, content_json, revision, updated_at FROM site_pages');
export const findPage = async (key) => (await query('SELECT page_key, content_json, revision, updated_at FROM site_pages WHERE page_key = :key', { key }))[0] ?? null;
/** หน้าแรกที่ยังไม่มีแถว: ชน PRIMARY KEY = มีคนบันทึกก่อน (ให้ผู้เรียกแปลงเป็น 409) */
export const insertPage = (p, conn) => query('INSERT INTO site_pages (page_key, content_json, revision, updated_by) VALUES (:key, :json, 1, :adminId)', p, conn);
/**
 * คืนจำนวนแถวที่แก้ 0 = revision ไม่ตรง (มีคนบันทึกไปแล้ว)
 * adminId ว่าง = ระบบเติมให้ (seed) คงผู้แก้ล่าสุดไว้ ไม่ให้หน้าที่ Admin เคยแก้กลายเป็น "ยังไม่เคยแก้" แล้วถูก seed รอบหน้าทับ
 */
export const updatePage = async (p, conn) => (await query(`UPDATE site_pages SET content_json = :json, revision = revision + 1, updated_by = COALESCE(:adminId, updated_by)
  WHERE page_key = :key AND revision = :revision`, p, conn)).affectedRows;

/** เคยใส่เนื้อหาของมูลนิธิแล้ว (ระบบเดิมหรือ npm run site:seed) */
export const isFoundationSite = async () => (await query("SELECT 1 FROM system_settings WHERE setting_key = 'site_seeded'")).length > 0;

// ---------- ภาพเนื้อหาเว็บ ----------
/** ข้อมูลภาพไม่รวมเนื้อไฟล์ ใช้เติม width/height ตอนสร้างหน้า */
export const listAssetMeta = () => query('SELECT sha256, mime, width, height, created_at FROM site_assets');
/** ชื่อไฟล์ใช้ hash 8 ตัวแรก ค้นด้วย prefix ของ UNIQUE KEY จึงใช้ดัชนีได้ */
export const findAssetByPrefix = async (prefix) => (await query('SELECT sha256, mime, data FROM site_assets WHERE sha256 LIKE :p LIMIT 2', { p: `${prefix}%` }));
export const insertAsset = (a, conn) => query(`INSERT INTO site_assets (sha256, mime, width, height, data) VALUES (:sha256, :mime, :width, :height, :data)
  ON DUPLICATE KEY UPDATE created_at = CURRENT_TIMESTAMP`, a, conn);
export const deleteAssets = async (shas, conn) => (shas.length ? (await query('DELETE FROM site_assets WHERE sha256 IN (:shas)', { shas }, conn)).affectedRows : 0);

// ---------- เอกสารดาวน์โหลด ----------
/** รายการไม่รวมเนื้อไฟล์ เรียงตามที่ Admin ตั้ง */
export const listDocuments = (conn) => query('SELECT id, title, filename, size_bytes, sort_order, created_at FROM site_documents ORDER BY sort_order, id', {}, conn);
export const findDocument = async (id) => (await query('SELECT id, title, size_bytes, data FROM site_documents WHERE id = :id', { id }))[0] ?? null;
export const insertDocument = async (d, conn) => (await query(`INSERT INTO site_documents (title, filename, size_bytes, sha256, data, sort_order, created_by)
  SELECT :title, :filename, :size, :sha256, :data, COALESCE(MAX(sort_order), 0) + 1, :adminId FROM site_documents`, d, conn)).insertId;
/** แทนเนื้อไฟล์โดยคงชื่อและลำดับเดิม (ใช้ตอนอัปเดตเอกสารตั้งต้นที่ Admin ยังไม่เปลี่ยน) */
export const replaceDocumentFile = async (d, conn) => (await query('UPDATE site_documents SET data = :data, size_bytes = :size, sha256 = :sha256 WHERE id = :id', d, conn)).affectedRows;
export const updateDocumentTitle = async (id, title, conn) => (await query('UPDATE site_documents SET title = :title WHERE id = :id', { id, title }, conn)).affectedRows;
export const setDocumentOrder = (id, order, conn) => query('UPDATE site_documents SET sort_order = :order WHERE id = :id', { id, order }, conn);
export const deleteDocument = async (id, conn) => (await query('DELETE FROM site_documents WHERE id = :id', { id }, conn)).affectedRows;
