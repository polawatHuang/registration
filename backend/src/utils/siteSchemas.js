import { z } from 'zod';
import { clean as base } from './schemas.js';

/**
 * โครงเนื้อหาเว็บไซต์โครงการ: หมวดตายตัวตามเอกสารลูกค้า Admin แก้ได้แค่ข้อความ ซ่อน/แสดง และรายการย่อย
 * ทุกช่องมีค่าตั้งต้น (ว่าง/แสดง) ข้อมูลที่บันทึกก่อนเพิ่มช่องใหม่จึงอ่านได้โดยไม่ต้องย้ายข้อมูล
 */
// ขึ้นบรรทัดใหม่จาก Windows (\r\n) ให้เหลือ \n ก่อนตัดอักขระควบคุม ข้อความจึงแสดงบรรทัดตรงกันทุกเครื่อง
const clean = (v) => base(typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : v);
const max = (n) => `ยาวได้ไม่เกิน ${n} ตัวอักษร`;
const t = (n) => z.preprocess(clean, z.string().max(n, max(n))).default('');
const required = (n) => z.preprocess(clean, z.string().min(1, 'กรุณากรอกข้อมูล').max(n, max(n)));
const list = (item, n, label) => z.array(item).max(n, `${label}ได้ไม่เกิน ${n} รายการ`).default([]);
const section = (shape) => z.object({ visible: z.boolean().default(true), ...shape }).strict().prefault({});

export const SITE_PAGES = {
  home: z.object({
    seo: t(160),
    sections: z.object({
      hero: section({ title: t(120), text: t(300), button: t(40) }),
      path: section({ title: t(120), intro: t(2000), subtitle: t(120), cards: list(z.object({ title: required(120), text: t(600) }).strict(), 6, 'การ์ด') }),
      sessions: section({ title: t(120), fee: t(200) }),
    }).strict().prefault({}),
  }).strict(),
  footer: z.object({
    sections: z.object({ footer: section({ org: t(200), address: t(600) }) }).strict().prefault({}),
  }).strict(),
};

export const sitePageSaveSchema = (key) => z.object({ revision: z.number().int().min(0), content: SITE_PAGES[key] }).strict();
