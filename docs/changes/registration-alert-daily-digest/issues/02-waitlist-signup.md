---
title: ปุ่ม "แจ้งฉันทาง LINE เมื่อเปิดรับ" ลงชื่อรอด้วย LINE และ Admin เห็นจำนวนรอ
status: done
depends: [01]
---

## เป้าหมาย
ผู้สนใจกดปุ่มเดียวลงชื่อรอมหาวิทยาลัยที่เลือก เก็บแค่บัญชี LINE + มหาวิทยาลัย และ Admin เห็นจำนวนรอที่หน้าหลักสูตรและรุ่น (spec ข้อ 2, 5)

## เกณฑ์ยอมรับ
- [x] migration ใหม่ (เลขถัดไป): ตาราง `registration_waitlist (id, line_user_id, university_id, created_at)` UNIQUE `(line_user_id, university_id)` FK ไป `line_users` และ `universities` แบบลบตาม
- [x] `POST /api/v1/waitlist {universityId}` ไม่มี session LINE ได้ 401 · มหาวิทยาลัยปิดใช้หรือไม่มี `nextOpening` ได้ 400 พร้อมข้อความภาษาไทย · ลงซ้ำแห่งเดิมไม่เพิ่มแถวและตอบสำเร็จ
- [x] คำตอบมี `friend` (`friend`/`blocked`/`unknown`) ไม่ใช่ `friend` หน้าเว็บแสดงปุ่ม "เพิ่มเพื่อน" + "ต้องเป็นเพื่อนจึงจะได้รับข้อความ"
- [x] ฟอร์มแสดงปุ่ม "แจ้งฉันทาง LINE เมื่อเปิดรับ" + "เราเก็บแค่บัญชี LINE เพื่อส่งแจ้งเตือนครั้งเดียว" เมื่อมี `nextOpening` · ยังไม่เข้าสู่ระบบ ไป LINE Login แล้วกลับมาฟอร์มและลงชื่อให้เลย · สำเร็จแสดง "ลงชื่อรอแล้ว จะแจ้งทาง LINE เมื่อเปิดรับ"
- [x] ตารางไม่มีชื่อ เบอร์ อีเมล (ทดสอบรายการคอลัมน์)
- [x] `GET /api/v1/admin/catalog` คืนจำนวนผู้ลงชื่อรอต่อมหาวิทยาลัย หน้าหลักสูตรและรุ่นแสดง "รอแจ้งเตือน N คน" · ไม่มี API คืนรายชื่อหรือ LINE ID
- [x] กดซ้ำระหว่างรอไม่ส่งคำขอซ้ำ · จอ 390px (manual)

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/018_*.sql` (หรือเลขถัดไป)
- repository/service/controller ใหม่สำหรับผู้ลงชื่อรอ, `backend/src/routes/index.js`, `backend/src/utils/schemas.js`
- `backend/src/repositories/catalogRepository.js` (จำนวนรอ), `frontend/assets/js/form.js`, `frontend/assets/js/admin-catalog.js`
- `backend/tests/` (ไฟล์ใหม่ waitlist), `docs/api-documentation.md`, `docs/database.md`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- ใช้ LINE Login เดิม (`/auth/line/start?returnTo=`) ไม่ต้องกรอกข้อมูล
- กลับจาก LINE Login แล้ว query หาย จึงจำมหาวิทยาลัยที่กดไว้ใน `sessionStorage` (เก็บแค่เลขมหาวิทยาลัย) แล้วลงชื่อให้อัตโนมัติ
- ยังไม่เป็นเพื่อน แสดงเหตุผลเสมอ ปุ่ม "เพิ่มเพื่อน" ใช้ลิงก์ LINE จากตั้งค่าเว็บ (`contact_line_url`) ถ้าไม่ได้ตั้งจะไม่มีปุ่ม
- แก้เพิ่ม: จอแคบกว่า 420px ซ่อนชื่อ LINE บนหัวเว็บ (เหลือรูป) เพราะทำให้เลื่อนแนวนอนหลังเข้าสู่ระบบ
