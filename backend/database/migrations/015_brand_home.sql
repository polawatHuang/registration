-- คำถามที่พบบ่อยของหน้าแรกเก็บเป็น JSON ใน system_settings (brand_faq_json)
-- 20 ข้อ × (คำถาม 200 + คำตอบ 1,000 ตัว) ภาษาไทย 3 ไบต์ต่อตัว เกิน 64 KB ของ TEXT จึงขยายเป็น MEDIUMTEXT
-- ค่าตั้งต้นของข้อความหน้าแรกคำนวณจาก brand_legacy ในโค้ด (brandService.js) ระบบเดิมจึงได้ข้อความเดิมโดยไม่ต้องคัดลอกค่า
ALTER TABLE system_settings MODIFY setting_value MEDIUMTEXT NULL;
