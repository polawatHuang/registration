---
title: ปรับหน้าหลักสูตรให้ใกล้ mockup 2570
status: done
depends: []
---

## เป้าหมาย
ผู้สมัครเห็นหน้าหลักสูตรที่จัดเนื้อหา รูปแบบการอบรม ตาราง "เจาะลึกครบ ทั้ง 13 หลักสูตร" และภาพปกตามไฟล์ลูกค้ายืนยันได้ครบใน `/course.html`

## เกณฑ์ยอมรับ
- [x] `/course.html` แสดงภาพปกจาก asset ที่สร้างจาก `requirement-on-28-12-2026/images/หลักสูตรการอบรม.png`
- [x] ไม่ดึงหรือเพิ่ม base64 จากไฟล์ HTML mockup ใน source หน้าจริง
- [x] แสดงรูปแบบการอบรมสองแบบและลำดับเนื้อหาเหมือน mockup มากขึ้น
- [x] ตารางเนื้อหาแยกหัวข้อ วิทยากร และจำนวนบทชัดเจน
- [x] ข้อความโครงสร้างทั้งหมดบนหน้า course ใช้ "เจาะลึกครบ ทั้ง 13 หลักสูตร" ตาม DOCX
- [x] ไม่นำคำ "ผู้ประสานงาน" หรือกล่อง "สอบถามข้อมูลเพิ่มเติม" มาแสดงบนหน้า
- [x] ความสูงภาพปก 9.8 ซม., `object-fit: cover`, มือถือไม่เลื่อนแนวนอน
- [x] Admin ที่มีสิทธิ์ `site.manage` แก้เนื้อหาและภาพปกเดิมได้; ไม่มีสิทธิ์ไม่เข้าถึง API ได้
- [x] (manual) จดวิธีเปรียบเทียบ desktop/mobile และตรวจเปิดภาพตารางในสรุปส่งมอบ

## ไฟล์ที่น่าจะแตะ
- `backend/database/seeds/project-website/content.json`
- `backend/database/seeds/project-website/website-refresh-28-12-2026.json`
- `backend/src/services/siteSeedService.js`
- `backend/src/utils/brandRender.js`
- `frontend/assets/css/public.css`
- `backend/tests/site-pages.test.js`
- `backend/tests/site-seed.test.js`

## คำถามที่ยังเปิด
- รายชื่อวิทยากรบางรายการยังรอลูกค้ายืนยันสะกดและตำแหน่ง
- ไม่แก้คู่ภาพที่ลูกค้าบอกผิดและสลับจนกว่ามีตำแหน่งและไฟล์เป้าหมายชัดเจน

## การตัดสินใจ (Decided)
- ใช้ไฟล์ PNG `หลักสูตรการอบรม.png` เป็น asset ต้นฉบับ ไม่สร้างภาพด้วย AI
- คงโครง `site_pages`/`site_assets`/สิทธิ์เดิม
- ใช้คำ "เจาะลึกครบ ทั้ง 13 หลักสูตร" ตาม `Website 5 .docx`
