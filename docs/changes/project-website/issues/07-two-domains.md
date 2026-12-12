---
title: ใช้ได้ทั้งโดเมนเก่าและโดเมนใหม่ (canonical และ LINE Login ตามโดเมน)
status: done
depends: []
---

## เป้าหมาย
ตั้ง `APP_ALT_URLS` แล้วโดเมนรองเปิดหน้าเดียวกันโดยไม่ redirect canonical ชี้โดเมนหลัก LINE Login กลับโดเมนที่ผู้ใช้เข้ามา (spec ข้อ 8)

## เกณฑ์ยอมรับ
- [x] `env.js` อ่าน `APP_ALT_URLS` (คั่นด้วยจุลภาค http(s) เท่านั้น ค่าผิดรูปแบบหยุดตอนเริ่มพร้อมข้อความบอกว่าต้องแก้อะไร) และ `.env.example` อธิบาย
- [x] คำขอที่ `Host` เป็นโดเมนเก่าหรือใหม่ได้หน้าเดียวกัน ไม่ redirect
- [x] ทุกหน้าของผู้สมัครมี `<link rel="canonical">` = `APP_URL` + path ของหน้า ไม่ว่าเข้าจากโดเมนไหน `sitemap.xml` `robots.txt` og:url ใช้ `APP_URL`
- [x] `/auth/line/start` เลือก `redirect_uri` ตาม Host ที่อยู่ใน `APP_URL`/`APP_ALT_URLS` จำไว้ใน state ขั้นแลก token ใช้ค่าเดียวกัน แล้วกลับหน้าเดิมบนโดเมนนั้น
- [x] Host ที่ไม่อยู่ในรายการ (รวม Host ปลอม) ใช้ callback ของโดเมนหลัก
- [x] หน้า Admin LINE แสดง callback URL ทุกโดเมนที่ต้องใส่ใน LINE Developers
- [x] ลิงก์ในอีเมล LINE LIFF และ QR ใบประกาศใบใหม่ใช้โดเมนหลัก `/certificate/verify/<code>` เปิดจากโดเมนเก่าได้
- [x] `docs/handover.md` เพิ่มขั้นตอนติดตั้ง: alias โดเมนใน Plesk + SSL, ตั้ง `APP_URL`/`APP_ALT_URLS`, callback LINE, endpoint LIFF
- [ ] (manual) บนเครื่องจริง เข้าสู่ระบบ LINE จากทั้งสองโดเมนแล้วยังอยู่ในระบบบนโดเมนเดิม

## ไฟล์ที่น่าจะแตะ
- `backend/src/config/env.js`, `.env.example`
- `backend/src/integrations/lineLoginClient.js`, `controllers/publicController.js`, `services/integrationService.js`
- `backend/src/middleware/brandHtml.js`, `backend/src/utils/brandRender.js`, หน้า HTML ผู้สมัคร (canonical)
- `frontend/assets/js/admin-line.js`, `docs/handover.md`
- `backend/tests/line-login.test.js`, `pages.test.js`

## คำถามที่ยังเปิด
- ชื่อโดเมนใหม่ที่ใช้ได้จริงยังรอลูกค้า (ไม่บล็อกการเขียนโค้ด ใช้โดเมนตัวอย่างในการทดสอบ)

## การตัดสินใจ (Decided)
- ไม่ redirect ระหว่างโดเมน และ `{{app.url}}` ยังเป็นโดเมนหลักเสมอ (spec › การตัดสินใจ)
- ใบนี้ไม่ขึ้นกับเว็บไซต์โครงการ เริ่มได้ทันที
- เลือก callback จาก Host เทียบกับ host ของ `APP_URL`/`APP_ALT_URLS` (ไม่ใช้ X-Forwarded-Host) และใช้ scheme จากค่าที่ตั้ง Host อื่นใช้โดเมนหลัก
- เก็บ `redirect_uri` ในคอลัมน์ใหม่ของ `line_login_states` (เพิ่มใน 016 ซึ่งยังไม่ขึ้นเครื่องจริง) แถวเก่าที่ไม่มีค่าใช้โดเมนหลัก
- ตรวจ Origin ของคำขอที่เปลี่ยนข้อมูลยอมรับทุกโดเมนในรายการ (ไม่เช่นนั้นฟอร์มจากโดเมนรองถูกปฏิเสธ)
- callback ทุกโดเมนแสดงที่หน้า Admin > ตั้งค่า > LINE Login (ที่เดิมของ callback URL) ไม่ใช่หน้า LINE OA
- เพิ่ม canonical ให้หน้าติดตามสถานะและพื้นที่ของฉัน (หน้า 404 และใบประกาศไม่มี canonical เพราะ path เปลี่ยนตามคำขอ)
