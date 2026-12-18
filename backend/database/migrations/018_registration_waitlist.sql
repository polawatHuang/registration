-- ผู้ลงชื่อรอ: เก็บแค่บัญชี LINE กับมหาวิทยาลัย (PDPA เก็บน้อยที่สุด) ลบเมื่อส่งแจ้งเตือนแล้ว หรือครบ 365 วัน
-- UNIQUE กันลงซ้ำ และให้นับต่อมหาวิทยาลัยได้เร็ว · ลบบัญชี LINE หรือมหาวิทยาลัยแล้วรายการหายตาม
CREATE TABLE registration_waitlist (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  line_user_id INT UNSIGNED NOT NULL,
  university_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_waitlist (line_user_id, university_id),
  KEY ix_waitlist_university (university_id),
  CONSTRAINT fk_waitlist_line FOREIGN KEY (line_user_id) REFERENCES line_users (id) ON DELETE CASCADE,
  CONSTRAINT fk_waitlist_university FOREIGN KEY (university_id) REFERENCES universities (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
