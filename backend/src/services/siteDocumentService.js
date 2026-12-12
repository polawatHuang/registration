import crypto from 'node:crypto';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import * as repo from '../repositories/siteRepository.js';
import { insertAudit } from '../repositories/auditRepository.js';
import { clean } from '../utils/schemas.js';
import { badRequest, notFound } from '../utils/errors.js';
import { forgetSite } from './siteService.js';

/** เอกสารดาวน์โหลดสาธารณะ: ใครก็โหลดได้โดยไม่เข้าระบบ จึงรับเฉพาะ PDF และเตือน Admin ห้ามใส่ข้อมูลผู้สมัคร */
export const MAX_DOCUMENTS = 10;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const title = z.preprocess(clean, z.string().max(120, 'ชื่อที่แสดงยาวได้ไม่เกิน 120 ตัวอักษร'));
export const titleSchema = z.object({ title: title.pipe(z.string().min(1, 'กรุณากรอกชื่อที่แสดง')) }).strict();
export const orderSchema = z.object({ ids: z.array(z.number().int().positive()).max(MAX_DOCUMENTS) }).strict();

const view = (d) => ({ id: d.id, title: d.title, filename: d.filename, sizeBytes: d.size_bytes, createdAt: d.created_at });
export const listDocuments = async () => (await repo.listDocuments()).map(view);

/** ชื่อไฟล์ที่ผู้ใช้ได้ = ชื่อที่แสดง ตัดอักขระที่ระบบไฟล์ไม่รับออก (Windows ไม่รับ " < > : / \ | ? *) */
export const downloadName = (t) => `${t.replace(/["<>:/\\|?*\u0000-\u001f]/g, '_').trim() || 'document'}.pdf`;

export async function createDocument(file, body, { adminId, ip }) {
  const bad = (field, message) => badRequest(field === 'file' ? 'INVALID_FILE' : 'VALIDATION_ERROR', message, [{ field, message }]);
  if (!file?.buffer?.length) throw bad('file', 'กรุณาเลือกไฟล์ PDF');
  // ตรวจจากเนื้อไฟล์ ไม่เชื่อนามสกุล: PDF ทุกไฟล์ขึ้นต้นด้วย %PDF-
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') throw bad('file', 'รับเฉพาะไฟล์ PDF กรุณาบันทึกเป็น PDF แล้วลองใหม่');
  const fromName = String(file.originalname ?? '').replace(/\.pdf$/i, '').slice(0, 120);
  const t = title.safeParse(body?.title ?? '');
  if (!t.success) throw bad('title', t.error.issues[0].message);
  const name = t.data || clean(fromName) || 'เอกสาร';
  const id = await withTransaction(async (conn) => {
    // ล็อกแถวทั้งหมดก่อนนับ กัน Admin สองคนอัปโหลดพร้อมกันจนเกิน 10 ไฟล์
    const rows = await query('SELECT id FROM site_documents FOR UPDATE', {}, conn);
    if (rows.length >= MAX_DOCUMENTS) throw bad('file', `มีเอกสารครบ ${MAX_DOCUMENTS} ไฟล์แล้ว ลบไฟล์เดิมก่อนอัปโหลดใหม่`);
    const newId = await repo.insertDocument({ title: name, filename: String(file.originalname ?? 'file.pdf').slice(0, 200), size: file.buffer.length, sha256: crypto.createHash('sha256').update(file.buffer).digest('hex'), data: file.buffer, adminId }, conn);
    await insertAudit({ adminId, action: 'site.document.create', entityType: 'site_document', entityId: newId, ip, metadata: { bytes: file.buffer.length } }, conn);
    return newId;
  });
  forgetSite();
  return (await listDocuments()).find((d) => d.id === id);
}

export async function renameDocument(id, { title: t }, { adminId, ip }) {
  await withTransaction(async (conn) => {
    if (!(await repo.updateDocumentTitle(id, t, conn)) && !(await repo.listDocuments(conn)).some((d) => d.id === id)) throw notFound('ไม่พบเอกสารนี้ อาจถูกลบไปแล้ว');
    await insertAudit({ adminId, action: 'site.document.update', entityType: 'site_document', entityId: id, ip, metadata: { field: 'title' } }, conn);
  });
  forgetSite();
  return listDocuments();
}

export async function reorderDocuments({ ids }, { adminId, ip }) {
  await withTransaction(async (conn) => {
    const now = (await repo.listDocuments(conn)).map((d) => d.id);
    // ต้องส่งครบทุกไฟล์และไม่ซ้ำ ไม่เช่นนั้นลำดับจะปนกับไฟล์ที่เพิ่ง/ลบโดยอีกคน
    if (ids.length !== now.length || new Set(ids).size !== ids.length || ids.some((i) => !now.includes(i))) throw badRequest('STALE_ORDER', 'รายการเอกสารเปลี่ยนไปแล้ว โหลดหน้าใหม่แล้วจัดลำดับอีกครั้ง');
    for (const [i, id] of ids.entries()) await repo.setDocumentOrder(id, i + 1, conn);
    await insertAudit({ adminId, action: 'site.document.update', entityType: 'site_document', entityId: null, ip, metadata: { field: 'order', ids } }, conn);
  });
  forgetSite();
  return listDocuments();
}

export async function deleteDocument(id, { adminId, ip }) {
  await withTransaction(async (conn) => {
    if (!(await repo.deleteDocument(id, conn))) throw notFound('ไม่พบเอกสารนี้ อาจถูกลบไปแล้ว');
    await insertAudit({ adminId, action: 'site.document.delete', entityType: 'site_document', entityId: id, ip }, conn);
  });
  forgetSite();
  return listDocuments();
}

/** ไฟล์สำหรับ /site/docs/:id ไม่พบคืน null (หน้าเว็บตอบ 404) */
export async function documentFile(rawId) {
  if (!/^\d{1,9}$/.test(rawId)) return null;
  return repo.findDocument(Number(rawId));
}
