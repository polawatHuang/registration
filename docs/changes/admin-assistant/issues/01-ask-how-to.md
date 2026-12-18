---
title: ไอคอนผู้ช่วย Admin ทุกหน้า ถามวิธีใช้ระบบได้ พร้อมลิงก์ไปหน้าที่มีสิทธิ์
status: todo
depends: []
---

## เป้าหมาย
เจ้าหน้าที่กดไอคอนมุมขวาล่างในหน้า Admin ใดก็ได้ แล้วถามวิธีใช้ระบบ เช่น "ออกใบประกาศยังไง" ได้คำตอบจากคู่มือ Admin พร้อมลิงก์ไปหน้าที่ตัวเองมีสิทธิ์ (spec ข้อ 1, 2, 4 ส่วน PDPA, 6)

## เกณฑ์ยอมรับ
- [ ] ทุกหน้า Admin มีไอคอน ยกเว้นหน้าเข้าสู่ระบบ
- [ ] `POST /api/v1/admin/assistant` รับ `{ question, page }` ตอบ `{ answer, links, at, remaining }` เจ้าหน้าที่ทุกบทบาทที่เข้าระบบเรียกได้ ไม่เข้าระบบได้ 401
- [ ] request ที่ส่ง MiniMax มีคู่มือ Admin (`docs/user-manual.md`) และรายชื่อเมนูเฉพาะที่มีสิทธิ์ (ทดสอบ Attendance Staff ไม่เห็นเมนูตั้งค่า)
- [ ] `page` ต้องเป็น key ของเมนูที่มีอยู่ ค่าอื่นไม่ถูกใส่ใน prompt
- [ ] ลิงก์ในคำตอบที่ไม่อยู่ในรายชื่อเมนูที่มีสิทธิ์ถูกตัดออก
- [ ] คำถามผ่าน `redact()` ก่อนส่ง (เลขบัตร อีเมล เลขที่ใบสมัคร ไม่ถึง MiniMax)
- [ ] migration ใหม่: `ai_interactions.channel` เพิ่ม `admin` และคอลัมน์ `admin_id` · แถวของผู้ช่วยไม่เก็บข้อความคำถาม
- [ ] client MiniMax รับ timeout ได้ ผู้ช่วยใช้ 25 วินาที หมดเวลาแล้วไม่นับเป็นความล้มเหลวของ MiniMax (AI ตอบลูกค้าไม่เข้าโหมดหยุดชั่วคราว)
- [ ] MiniMax ช้าหรือล่ม ได้ "ผู้ช่วยตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง" + ปุ่มลองใหม่ · ปุ่มส่งปิดระหว่างรอ
- [ ] รายชื่อเมนูอยู่ไฟล์เดียวที่หน้าเว็บและเซิร์ฟเวอร์ใช้ร่วมกัน เมนู ⌘K ยังทำงานเหมือนเดิม
- [ ] หน้าแชตไอคอนไม่บังปุ่มส่ง · จอ 390px เปิดเต็มจอ ไม่มีเลื่อนแนวนอน (manual + ภาพหน้าจอ)
- [ ] ปิดแท็บแล้วบทสนทนาหาย (manual)

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/017_admin_assistant.sql`
- `backend/src/services/adminAssistantService.js` (ใหม่), `backend/src/controllers/adminController.js` หรือ controller ใหม่, `backend/src/routes/index.js`
- `backend/src/integrations/minimaxClient.js` (timeout), `backend/src/services/aiReportService.js` (record admin_id)
- `frontend/assets/js/admin.js`, ไฟล์เมนูร่วม (เช่น `frontend/assets/js/admin-menu.js`), CSS ของ Admin
- `backend/tests/admin-assistant.test.js` (ใหม่)
- `docs/api-documentation.md`, `docs/database.md`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- ตาม spec: ส่งบริบททั้งก้อนทุกครั้ง ไม่ใช้ tool calling · ชื่อ "ผู้ช่วย Admin" ตายตัว
