-- ผู้ช่วย Admin บันทึกการใช้ในตารางเดียวกับ AI ตอบแชต เพื่อนับ token รวมในเพดานเดือนเดียวกัน
-- admin_id ใช้นับโควตาต่อคนต่อวัน แถวของผู้ช่วยไม่เก็บข้อความคำถาม (question_enc เป็นค่าว่างที่เข้ารหัส)
ALTER TABLE ai_interactions MODIFY channel ENUM('line','suggest','test','admin') NOT NULL;

ALTER TABLE ai_interactions ADD COLUMN admin_id INT UNSIGNED NULL AFTER conversation_id, ADD KEY ix_ai_admin_day (admin_id, created_at), ADD CONSTRAINT fk_ai_interactions_admin FOREIGN KEY (admin_id) REFERENCES admin_users (id) ON DELETE SET NULL;
