---
title: จำกัด 30 คำถามต่อวัน หยุดเมื่อใช้เพดาน 90% และ Super Admin เปิด/ปิดได้
status: done
depends: [01]
---

## เป้าหมาย
ค่าใช้จ่ายของผู้ช่วย Admin ไม่ไปแย่งเครดิตของ AI ตอบลูกค้าใน LINE และ Super Admin คุมได้ (spec ข้อ 5)

## เกณฑ์ยอมรับ
- [x] 30 คำถามต่อคนต่อวัน (นับตามวันเวลาไทย) ครั้งที่ 31 ได้ "ใช้ครบ 30 คำถามของวันนี้แล้ว" ไม่เรียก MiniMax · ครั้งที่ตอบไม่ได้ไม่นับ
- [x] token เดือนนี้ถึง 90% ของเพดาน → ผู้ช่วยหยุดชั่วคราว ไม่เรียก MiniMax · ไม่ตั้งเพดาน = ไม่จำกัด
- [x] `GET /api/v1/admin/assistant/state` บอก เปิดอยู่ไหม ตั้ง MiniMax แล้วไหม เหลือกี่คำถาม
- [x] สวิตช์ในหน้าตั้งค่า AI (`ai_admin_assistant_enabled` ค่าตั้งต้นเปิด) บันทึกได้เฉพาะ Super Admin บันทึก audit `ai.admin_assistant` · ปิดแล้ว API ตอบ "ผู้ช่วย Admin ปิดอยู่"
- [x] ยังไม่ตั้ง MiniMax: ข้อความแจ้ง + ลิงก์หน้า API key เฉพาะผู้มีสิทธิ์ `integrations.manage`
- [x] รายงาน AI แสดงประเภท "ผู้ช่วย Admin" และ token นับรวมเพดานเดือนเดิม

## ไฟล์ที่น่าจะแตะ
- `backend/src/services/adminAssistantService.js`, `backend/src/services/aiReportService.js`, `backend/src/repositories/aiRepository.js`
- `frontend/assets/js/admin.js`, `frontend/assets/js/admin-knowledge.js` (สวิตช์ + รายงาน)
- `backend/tests/admin-assistant.test.js`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- ค่าเปิด/ปิดเก็บใน `system_settings` แบบเดียวกับ `ai_chat_enabled`
