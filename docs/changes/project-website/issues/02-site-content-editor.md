---
title: Admin แก้เนื้อหาหน้าแรกและท้ายเว็บได้ (สิทธิ์จัดการเนื้อหาเว็บ)
status: todo
depends: [01]
---

## เป้าหมาย
มีที่เก็บเนื้อหาเว็บ (`site_pages`) สิทธิ์ `site.manage` และหน้า Admin "เนื้อหาเว็บ" แก้ข้อความหน้าแรก (แบนเนอร์ การ์ด รุ่นที่เปิดรับ) ท้ายเว็บ และคำอธิบายสำหรับ Google ได้ ยังไม่รวมภาพ (spec ข้อ 1, 9, 13 บางส่วน)

## เกณฑ์ยอมรับ
- [ ] migration `016_project_website.sql` สร้าง `site_pages` (page_key, content_json MEDIUMTEXT, revision, updated_by, updated_at) และอัปเดต `docs/database.md`
- [ ] สิทธิ์ใหม่ `site.manage` "จัดการเนื้อหาเว็บ" ให้ Admin และ Super Admin เมนู "เนื้อหาเว็บ" เห็นเฉพาะคนที่มีสิทธิ์ บทบาทอื่นเรียก API ได้ 403
- [ ] `GET|PUT /api/v1/admin/site/pages/:key` ตรวจด้วย zod ตามชนิดหน้า (หัวข้อ ≤120 ข้อความยาว ≤2,000 รายการย่อย ≤600 ลิงก์ http(s) หรือ path ในเว็บ) ผิดเงื่อนไขบอกช่องที่ผิดเป็นภาษาไทย
- [ ] หน้าแรก: แบนเนอร์ (หัวข้อ ≤120 ข้อความรอง ≤300 ข้อความปุ่ม ≤40 ปุ่มชี้ `/apply.html` เสมอ) · การ์ด (หัวข้อ คำนำ หัวข้อย่อย ✱การ์ด ≤6) · รุ่นที่เปิดรับ (หัวข้อ ข้อความค่าอบรม ≤200) และหมวดท้ายเว็บ (ชื่อหน่วยงาน ที่อยู่)
- [ ] ทุกหมวดมีสวิตช์ซ่อน/แสดง หมวดที่ซ่อนหรือว่างไม่แสดงหัวข้อค้างบนหน้า รายการย่อยเพิ่ม/ลบ/เลื่อนขึ้นลงด้วยปุ่ม
- [ ] หน้าแรกเติมเนื้อหาที่เซิร์ฟเวอร์ ข้อความเป็นตัวอักษรธรรมดา (escape HTML) ขึ้นบรรทัดใหม่ได้ บันทึกแล้วหน้าเปลี่ยนภายใน 10 วินาที มีลิงก์ "ดูหน้านี้"
- [ ] เนื้อหาหน้าแรกยังว่าง ใช้หัวข้อ/ข้อความจาก `brand_hero_*` ตามเดิม (ชุดติดตั้งใหม่ยังมีหน้าแรกที่ใช้ได้)
- [ ] บันทึกจาก revision เก่าได้ 409 "มีคนแก้หน้านี้ไปแล้ว โหลดหน้าใหม่ก่อนบันทึก"
- [ ] ทุกการบันทึกเขียน Audit `site.page.update` พร้อม page key และชื่อหมวดที่เปลี่ยน (ไม่เก็บข้อความทั้งก้อน)
- [ ] คำอธิบายสำหรับ Google (≤160) ต่อหน้า ใส่ `<meta name="description">` และ `og:description` ว่างใช้ `brand_seo_description`
- [ ] อัปเดต `docs/api-documentation.md`
- [ ] (manual) แก้เนื้อหาบนมือถือในหน้า Admin ได้ไม่ล้นจอ

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/016_project_website.sql` (ใหม่)
- `backend/src/config/permissions.js`, `backend/src/config/siteSchema.js` (ใหม่)
- `backend/src/routes/admin.js`, `controllers/siteController.js`, `services/siteService.js`, `repositories/siteRepository.js` (ใหม่)
- `backend/src/middleware/brandHtml.js`, `backend/src/utils/brandRender.js`
- `frontend/admin/site.html`, `frontend/assets/js/admin-site.js` (ใหม่), เมนู Admin, `frontend/index.html`
- `backend/tests/site-content.test.js` (ใหม่)

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- หน้าละหนึ่งแถว JSON + revision กันบันทึกทับ (spec › การตัดสินใจ)
- แคช 10 วินาทีแบบเดียวกับ `brandService`
