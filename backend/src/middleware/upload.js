import multer from 'multer';
import { env } from '../config/env.js';
import { badRequest } from '../utils/errors.js';

export const DOC_TYPES = ['id_card', 'previous_certificate', 'payment_slip', 'portrait_photo'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 4, fields: 40, fieldSize: 20_000, parts: 50 },
  defParamCharset: 'utf8',
});
export const uploadKnowledge = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 5, fieldSize: 1000 }, defParamCharset: 'utf8' }).single('file');
export const uploadCertImage = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 6, fieldSize: 20_000 }, defParamCharset: 'utf8' }).single('image');
export const uploadRichMenu = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024, files: 1, fields: 3, fieldSize: 500 } }).single('image');
export const uploadDocuments = upload.fields(DOC_TYPES.map((name) => ({ name, maxCount: 1 })));
const brandUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 2, fieldSize: 200 } }).single('file');
const siteUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 2, fieldSize: 200 } }).single('file');
/** ภาพเนื้อหาเว็บ เบราว์เซอร์ของ Admin ย่อให้ก่อนแล้ว เกิน 2 MB แปลว่าย่อไม่สำเร็จ บอกให้ลองภาพที่เล็กลง */
export const uploadSiteAsset = (req, res, next) => siteUpload(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(Object.assign(badRequest('INVALID_FILE', 'ภาพใหญ่เกินไป ลองภาพที่เล็กลง', [{ field: 'file', message: 'ภาพใหญ่เกินไป' }]), { status: 413 }));
  return next(err);
});
const docUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 2, fieldSize: 2000 }, defParamCharset: 'utf8' }).single('file');
/** เอกสารดาวน์โหลดจำกัด 10 MB ต่อไฟล์ (ไม่ใช่ MAX_UPLOAD_MB ของเอกสารผู้สมัคร) */
export const uploadSiteDocument = (req, res, next) => docUpload(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(Object.assign(badRequest('INVALID_FILE', 'ไฟล์ใหญ่เกิน 10 MB กรุณาลดขนาดไฟล์แล้วลองใหม่', [{ field: 'file', message: 'ไฟล์ใหญ่เกิน 10 MB' }]), { status: 413 }));
  return next(err);
});
/** ภาพแบรนด์จำกัด 2 MB ไม่ใช่ MAX_UPLOAD_MB ของเอกสารผู้สมัคร จึงแปลงข้อความเอง */
export const uploadBrandAsset = (req, res, next) => brandUpload(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(Object.assign(badRequest('INVALID_FILE', 'ไฟล์ใหญ่เกิน 2 MB กรุณาย่อภาพแล้วลองใหม่', [{ field: 'file', message: 'ไฟล์ใหญ่เกิน 2 MB' }]), { status: 413 }));
  return next(err);
});
