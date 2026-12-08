-- แบรนด์ของแต่ละชุดติดตั้ง (ชื่อ ภาพ สี) เพื่อขายระบบต่อให้ลูกค้าใหม่ได้โดยไม่แก้โค้ด
-- ภาพเก็บในฐานข้อมูลเพื่อให้ระบบสำรองข้อมูลพาไปด้วย และไม่ปนกับเอกสารส่วนบุคคลใน STORAGE_PATH
CREATE TABLE brand_assets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(30) NOT NULL,
  mime VARCHAR(50) NOT NULL,
  bytes INT UNSIGNED NOT NULL,
  width SMALLINT UNSIGNED NULL,
  height SMALLINT UNSIGNED NULL,
  sha256 CHAR(64) NOT NULL,
  data MEDIUMBLOB NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_brand_assets_kind (kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ระบบที่มีผู้สมัครหรือรุ่นอบรมอยู่แล้วคือลูกค้าเจ้าเดิม ต้องเห็นทุกอย่างเหมือนก่อนอัปเดต
-- ส่วนระบบใหม่ได้ค่าที่เป็นกลาง ค่าตั้งต้นของช่องอื่นคำนวณจาก brand_legacy ในโค้ด จึงไม่ต้องเพิ่ม migration ทุกครั้งที่เพิ่มช่อง
INSERT IGNORE INTO system_settings (setting_key, setting_value)
  SELECT 'brand_legacy', IF(EXISTS (SELECT 1 FROM applications) OR EXISTS (SELECT 1 FROM training_sessions), '1', '0');

INSERT IGNORE INTO system_settings (setting_key, setting_value)
  SELECT 'brand_name', IF(setting_value = '1', 'E-Training', 'ระบบรับสมัครอบรม') FROM system_settings WHERE setting_key = 'brand_legacy';

INSERT IGNORE INTO system_settings (setting_key, setting_value)
  SELECT 'brand_full_name', IF(setting_value = '1', 'ระบบการอบรมออนไลน์', 'ระบบรับสมัครอบรมออนไลน์') FROM system_settings WHERE setting_key = 'brand_legacy';
