---
title: อัปโหลดภาพเนื้อหาเว็บและแบนเนอร์สลับภาพหน้าแรก
status: todo
depends: [02]
---

## เป้าหมาย
Admin อัปโหลดภาพ (ย่อในเบราว์เซอร์ให้) ใช้กับแบนเนอร์หน้าแรกและการ์ด แบนเนอร์สลับภาพตามข้อตกลง ช่องภาพทำเป็นแบบใช้ซ้ำได้กับหมวดของหน้าอื่น (spec ข้อ 2, 10, 11)

## เกณฑ์ยอมรับ
- [ ] migration (ไฟล์ใหม่ถัดจาก 016 หรือรวมใน 016 ถ้ายังไม่ขึ้นเครื่องจริง) สร้าง `site_assets` (id, sha256, mime, width, height, data MEDIUMBLOB, created_at)
- [ ] `POST /api/v1/admin/site/assets` (`site.manage`) รับ JPG/PNG/WebP ≤2 MB กว้าง ≤2000px ตรวจจาก header ด้วย `utils/imageInfo.js` เกินบอก "ภาพใหญ่เกินไป ลองภาพที่เล็กลง" เขียน Audit
- [ ] `GET /site/<sha8>.<ext>` เสิร์ฟภาพแคชถาวร (`immutable`) ภาพที่ไม่มีได้ 404
- [ ] หน้า Admin ย่อภาพในเบราว์เซอร์ก่อนส่ง (canvas → WebP 0.75) ตามชนิดช่อง: แบนเนอร์ 1600px การ์ด 800px โลโก้ 400px ภาพประกอบ 1200px และบังคับกรอก alt ก่อนบันทึก
- [ ] ภาพที่ไม่มีหน้าไหนใช้แล้วถูกลบตอนบันทึกหน้าครั้งถัดไป ภาพที่ยังใช้อยู่ไม่ถูกลบ
- [ ] แบนเนอร์ ≤6 ภาพ (ภาพที่ 7 ปุ่มเพิ่มปิดและ API ตอบข้อผิดพลาด) เลื่อนลำดับ ลบ แก้ alt ได้
- [ ] หน้าแรกสลับภาพทุก 6 วินาที มีจุดเลือกภาพที่กดด้วยคีย์บอร์ดได้และมี `aria-label` `prefers-reduced-motion: reduce` ไม่เลื่อนเอง ภาพเดียวไม่มีจุดและไม่สลับ ไม่มีภาพแสดงบนพื้นสีธีม
- [ ] ภาพแรกโหลดทันที ภาพอื่นและภาพการ์ด `loading="lazy"` ทุกภาพมี `alt` `width` `height`
- [ ] ที่ 390px หัวข้อและปุ่มอยู่ใต้ภาพ ไม่มีการเลื่อนแนวนอน (Playwright)
- [ ] หน้าแรกพร้อมภาพแบนเนอร์ 5 ภาพและการ์ด 3 ใบ โหลดครบภายใน 7 วินาทีที่ 1.6 Mbps (Playwright throttle)
- [ ] CSP เดิมยังผ่าน (ไม่มีสคริปต์หรือภาพจากภายนอก)
- [ ] (manual) ดูบนมือถือจริงว่าภาพไม่บิดเบี้ยวและอ่านหัวข้อได้

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/` (site_assets)
- `backend/src/middleware/upload.js`, `backend/src/app.js` (route `/site/:file`)
- `services/siteService.js`, `repositories/siteRepository.js`, `controllers/siteController.js`
- `frontend/assets/js/admin-site.js`, `frontend/assets/js/image-resize.js` (ใหม่), `frontend/assets/js/home.js`, CSS
- `backend/tests/site-assets.test.js` (ใหม่), Playwright

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- ย่อภาพในเบราว์เซอร์ ไม่เพิ่ม `sharp` (spec › การตัดสินใจ)
- เก็บภาพใน DB แบบเดียวกับ `brand_assets`
