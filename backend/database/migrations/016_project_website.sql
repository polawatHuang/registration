-- เนื้อหาเว็บไซต์โครงการ หน้าละหนึ่งแถว (หมวดตายตัวจึงเก็บเป็น JSON ที่ตรวจด้วย zod ตามชนิดหน้า)
-- revision กัน Admin สองคนบันทึกทับกัน: บันทึกได้เฉพาะเมื่อ revision ที่ส่งมาตรงกับในฐานข้อมูล
CREATE TABLE site_pages (
  page_key VARCHAR(30) NOT NULL PRIMARY KEY,
  content_json MEDIUMTEXT NOT NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by INT UNSIGNED NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_site_pages_admin FOREIGN KEY (updated_by) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ภาพเนื้อหาเว็บ เก็บในฐานข้อมูลแบบเดียวกับ brand_assets สำรองฐานข้อมูลแล้วได้ภาพไปด้วย
-- ชื่อไฟล์ที่เสิร์ฟคือ sha256 8 ตัวแรก จึงแคชถาวรได้ และอัปโหลดภาพเดิมซ้ำไม่เก็บซ้ำ
CREATE TABLE site_assets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sha256 CHAR(64) NOT NULL,
  mime VARCHAR(20) NOT NULL,
  width SMALLINT UNSIGNED NOT NULL,
  height SMALLINT UNSIGNED NOT NULL,
  data MEDIUMBLOB NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_site_assets_sha (sha256)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- เอกสารดาวน์โหลดสาธารณะ (PDF) เก็บในฐานข้อมูลเหตุผลเดียวกับภาพ จำกัด 10 ไฟล์ ไฟล์ละ 10 MB
CREATE TABLE site_documents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  filename VARCHAR(200) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  sha256 CHAR(64) NOT NULL,
  data MEDIUMBLOB NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_site_documents_order (sort_order, id),
  CONSTRAINT fk_site_documents_admin FOREIGN KEY (created_by) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- LINE Login จากโดเมนรอง: จำ redirect_uri ตอนเริ่ม เพราะขั้นแลก token ต้องส่งค่าเดียวกัน (แถวเก่าเป็น NULL = โดเมนหลัก)
ALTER TABLE line_login_states ADD COLUMN redirect_uri VARCHAR(300) NULL AFTER return_to;
