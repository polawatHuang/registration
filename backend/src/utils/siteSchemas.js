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
/** ภาพที่อัปโหลดแล้ว: ชื่อไฟล์ /site/<sha8>.<ext> และคำอธิบายภาพ (บังคับ เพื่อโปรแกรมอ่านหน้าจอและ Google) */
export const SITE_FILE = /^[0-9a-f]{8}\.(webp|png|jpg)$/;
const image = z.object({ file: z.string().regex(SITE_FILE, 'ภาพไม่ถูกต้อง อัปโหลดใหม่'), alt: required(200) }).strict();
const optImage = image.nullable().default(null);
// ภาพสไลด์มีภาพแนวตั้งสำหรับมือถือแยกได้ (ภาพแนวนอนบนจอแคบตัวหนังสือในภาพเล็กหรือถูกตัด) ใช้คำอธิบายภาพเดียวกับภาพหลัก
const slideImage = z.object({ ...image.shape, mobile: z.object({ file: z.string().regex(SITE_FILE, 'ภาพไม่ถูกต้อง อัปโหลดใหม่') }).strict().nullable().default(null) }).strict();
// จำนวนบทของแต่ละหัวข้อ (ตารางของลูกค้านับเป็นบท ไม่ใช่ชั่วโมง) ชื่อช่องยังเป็น hours 0–99 ทศนิยม 1 ตำแหน่ง แถวรวมคำนวณเองตอนแสดง
const hours = z.number({ error: 'กรอกเป็นตัวเลข' }).min(0, 'ต้องไม่ติดลบ').max(99, 'ไม่เกิน 99').refine((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9, 'ทศนิยมได้ 1 ตำแหน่ง').default(0);
// รายการหัวข้อตัวหนา + คำอธิบาย ใช้ซ้ำหลายหมวดของหน้าหลักสูตร
const fact = z.object({ title: required(120), text: t(600) }).strict();
const section = (shape) => z.object({ visible: z.boolean().default(true), ...shape }).strict().prefault({});

export const SITE_PAGES = {
  home: z.object({
    seo: t(160),
    sections: z.object({
      hero: section({ title: t(120), text: t(300), button: t(40), images: list(slideImage, 6, 'ภาพแบนเนอร์') }),
      path: section({
        title: t(120), intro: t(2000), subtitle: t(120), partnersTitle: t(120), foundationText: t(2000),
        logos: list(image, 11, 'โลโก้เครือข่าย'),
        cards: list(z.object({ title: required(120), text: t(600), image: optImage }).strict(), 6, 'การ์ด'),
      }),
      // โปสเตอร์กำหนดการอบรมเป็นภาพประกอบเท่านั้น รุ่นที่สมัครได้จริงยังมาจากรุ่นที่ Admin สร้างในระบบ
      schedule: section({ title: t(120), text: t(2000), image: optImage, images: list(image, 2, 'โปสเตอร์') }),
      sessions: section({ title: t(120), fee: t(200) }),
      // ขั้นตอนดึงจากหน้าขั้นตอนการสมัคร (แก้ที่เดียว) หมวดนี้เก็บแค่หัวข้อ หัวรอง และการซ่อน
      how: section({ title: t(120), subtitle: t(120) }),
    }).strict().prefault({}),
  }).strict(),
  about: z.object({
    seo: t(160),
    sections: z.object({
      // ภาพปกเต็มความกว้างบนสุดของหน้า หัวข้อหน้าวางบนภาพ ไม่ใช่หมวดเนื้อหา (มีแต่ภาพปก หน้ายังไม่เปิด)
      cover: section({ image: optImage }),
      intro: section({ name: t(120), nameEn: t(120), motto: t(200), image: optImage, text: t(2000) }),
      vision: section({ title: t(120), text: t(2000) }),
      mission: section({ title: t(120), items: list(z.object({ title: required(120), text: t(600) }).strict(), 10, 'พันธกิจ') }),
      goal: section({ title: t(120), text: t(2000) }),
    }).strict().prefault({}),
  }).strict(),
  course: z.object({
    seo: t(160),
    sections: z.object({
      // ภาพปกเต็มความกว้างวางชื่อหน้าไว้บนภาพ
      cover: section({ image: optImage }),
      intro: section({ title: t(120), tagline: t(300), org: t(200), text: t(2000) }),
      why: section({ title: t(120), subtitle: t(200), items: list(fact, 6, 'รายการ') }),
      // หัวข้อจุดเด่นไม่บังคับ: จุดเด่นที่บันทึกก่อนมีช่องนี้มีแค่ข้อความ ยังแสดงได้
      highlights: section({ title: t(120), items: list(z.object({ title: t(120), text: required(600) }).strict(), 10, 'จุดเด่น') }),
      goal: section({ title: t(120), text: t(2000), motto: t(200) }),
      // ภาพ/ข้อความเดิมของหมวดยังเก็บไว้ (เนื้อหาเก่าใช้อยู่) การ์ดคือรูปแบบการอบรมแต่ละแบบ
      format: section({ title: t(120), image: optImage, text: t(2000), cards: list(z.object({ title: required(120), text: t(600), image: optImage }).strict(), 4, 'การ์ด') }),
      structure: section({ title: t(120), items: list(fact, 6, 'รายการ') }),
      topics: section({ title: t(120), image: optImage, rows: list(z.object({ topic: required(200), speaker: t(200), hours }).strict(), 30, 'แถว') }),
      access: section({ title: t(120), text: t(2000), stepsTitle: t(120), steps: list(fact, 10, 'ขั้นตอน'), images: list(image, 4, 'ภาพ') }),
    }).strict().prefault({}),
  }).strict(),
  steps: z.object({
    seo: t(160),
    sections: z.object({
      // ภาพปกเต็มความกว้างวางชื่อหน้าไว้บนภาพ
      cover: section({ image: optImage }),
      steps: section({ title: t(120), image: optImage, items: list(z.object({ title: required(120), text: t(600), note: t(300) }).strict(), 15, 'ขั้นตอน') }),
      // คำถามเก็บที่ brand_faq_json ตามเดิม (siteService แยกออกตอนบันทึก) เงื่อนไขเท่าเดิม
      faq: section({ title: t(120), items: list(z.object({ q: required(200), a: required(1000) }).strict(), 20, 'คำถามที่พบบ่อย') }),
    }).strict().prefault({}),
  }).strict(),
  network: z.object({
    seo: t(160),
    sections: z.object({
      intro: section({ title: t(120), text: t(2000), image: optImage }),
      expertise: section({
        title: t(120), tagline: t(300), text: t(2000), image: optImage,
        partnersTitle: t(120),
        logos: list(z.object({ name: required(200), logo: image }).strict(), 10, 'โลโก้เครือข่าย'),
        partners: list(z.object({ name: required(200), role: t(120), text: t(600), logo: optImage }).strict(), 10, 'หน่วยงาน'),
      }),
      together: section({ title: t(120), text: t(2000) }),
      posters: section({ title: t(120), images: list(image, 4, 'โปสเตอร์') }),
    }).strict().prefault({}),
  }).strict(),
  footer: z.object({
    sections: z.object({ footer: section({ org: t(200), address: t(600), coordinator: t(120) }) }).strict().prefault({}),
  }).strict(),
};

export const sitePageSaveSchema = (key) => z.object({ revision: z.number().int().min(0), content: SITE_PAGES[key] }).strict();
