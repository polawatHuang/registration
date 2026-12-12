import { query } from '../config/db.js';

export const listPages = () => query('SELECT page_key, content_json, revision, updated_at FROM site_pages');
export const findPage = async (key) => (await query('SELECT page_key, content_json, revision, updated_at FROM site_pages WHERE page_key = :key', { key }))[0] ?? null;
/** หน้าแรกที่ยังไม่มีแถว: ชน PRIMARY KEY = มีคนบันทึกก่อน (ให้ผู้เรียกแปลงเป็น 409) */
export const insertPage = (p, conn) => query('INSERT INTO site_pages (page_key, content_json, revision, updated_by) VALUES (:key, :json, 1, :adminId)', p, conn);
/** คืนจำนวนแถวที่แก้ 0 = revision ไม่ตรง (มีคนบันทึกไปแล้ว) */
export const updatePage = async (p, conn) => (await query(`UPDATE site_pages SET content_json = :json, revision = revision + 1, updated_by = :adminId
  WHERE page_key = :key AND revision = :revision`, p, conn)).affectedRows;
