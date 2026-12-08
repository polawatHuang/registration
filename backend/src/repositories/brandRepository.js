import { query } from '../config/db.js';

/** ไม่ดึงตัวไฟล์ ใช้สร้างลิงก์ภาพในทุกหน้า */
export const listAssets = () => query('SELECT kind, mime, bytes, width, height, sha256, updated_at FROM brand_assets');
export const findAsset = async (kind) => (await query('SELECT kind, mime, sha256, data FROM brand_assets WHERE kind = :kind', { kind }))[0] ?? null;
export const putAsset = (a, conn) => query(`INSERT INTO brand_assets (kind, mime, bytes, width, height, sha256, data) VALUES (:kind, :mime, :bytes, :width, :height, :sha256, :data)
  ON DUPLICATE KEY UPDATE mime = :mime, bytes = :bytes, width = :width, height = :height, sha256 = :sha256, data = :data`, a, conn);
export const deleteAssets = async (kinds, conn) => (await query('DELETE FROM brand_assets WHERE kind IN (:kinds)', { kinds }, conn)).affectedRows;
