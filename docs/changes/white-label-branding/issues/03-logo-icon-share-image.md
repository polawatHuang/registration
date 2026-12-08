---
title: อัปโหลดโลโก้ ไอคอน และภาพแชร์ลิงก์ แล้วใช้ทุกช่องทาง
status: todo
depends: [01]
---

## เป้าหมาย
Super Admin อัปโหลดภาพแบรนด์ได้ ระบบย่อภาพในเบราว์เซอร์แล้วส่งขึ้นมา เก็บใน `brand_assets` และส่งที่ `/brand/...` จากนั้นหัวเว็บ หัว Admin อีเมล LINE และ meta ใช้ภาพนี้

## เกณฑ์ยอมรับ
- [ ] รับ PNG/JPG/WebP ไม่เกิน 2 MB ตรวจจาก magic bytes ไฟล์ SVG ไฟล์ปลอม และไฟล์ใหญ่เกินถูกปฏิเสธพร้อมข้อความไทย
- [ ] เซิร์ฟเวอร์ตรวจขนาดภาพ (กว้าง × สูง) จาก header ของไฟล์ ไอคอนต้องเป็นสี่เหลี่ยมจัตุรัสตามขนาดที่กำหนด
- [ ] อัปโหลดไอคอนรูปเดียว เบราว์เซอร์ย่อเป็น 32/180/192/512 px แล้ว `site.webmanifest`, `<link rel="icon">` และ `apple-touch-icon` ชี้ไปไฟล์ใหม่
- [ ] ไฟล์ส่งที่ `/brand/<kind>-<hash>.<ext>` พร้อม `Cache-Control` 1 ปี เปลี่ยนภาพแล้ว URL เปลี่ยน
- [ ] โลโก้แสดงที่หัวเว็บ หัว Admin หัวอีเมล HTML และ Flex ต้อนรับ ถ้าไม่มีโลโก้ให้แสดงชื่อเว็บเป็นตัวอักษร และไม่มีภาพแตก
- [ ] ภาพแชร์ลิงก์ใช้ใน `og:image`/`twitter:image` ถ้าไม่มีใช้ค่าตั้งต้น
- [ ] ระบบเดิมใช้ใบไม้ในตัว (`brand_logo_builtin = leaf`) หน้าตาเหมือนเดิม
- [ ] ลบภาพแล้วกลับไปใช้ค่าตั้งต้น ทุกการอัปโหลดหรือลบเขียน Audit
- [ ] สำรองแล้วกู้คืน ภาพกลับมาครบ (`backup.test.js`)
- [ ] (manual) อัปโหลดจากมือถือ Android/iOS ได้ และภาพไม่หมุนผิดด้าน

## ไฟล์ที่น่าจะแตะ
- `backend/src/services/brandService.js`
- `backend/src/repositories/brandRepository.js` (ใหม่)
- `backend/src/middleware/upload.js`, `backend/src/utils/fileType.js`
- `backend/src/app.js` (route `/brand/*`), `routes/index.js`, `adminController.js`
- `backend/src/services/emailTemplates.js`, `chatTemplates.js`
- `frontend/site.webmanifest` (เปลี่ยนเป็นสร้างจากเซิร์ฟเวอร์), `frontend/*.html`
- `frontend/assets/js/admin-brand.js`, `shell.js`, `admin.js`
- `backend/tests/branding.test.js`, `backup.test.js`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- `site.webmanifest` สร้างจากเซิร์ฟเวอร์ เพราะต้องใช้ชื่อเว็บและไอคอนจากแบรนด์
- โลโก้ในอีเมลใช้ URL เต็มจาก `APP_URL` ไม่ฝังภาพในอีเมล เพื่อให้อีเมลไม่ใหญ่
