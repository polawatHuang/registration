import { query, queryOne } from '../config/db.js';

// ทุกคำสั่งในไฟล์นี้คืนเฉพาะตัวเลขรวม (COUNT/GROUP BY) ห้ามเลือกคอลัมน์ข้อมูลผู้สมัคร เพราะผลลัพธ์ถูกส่งให้ MiniMax ทั้งก้อน
const PENDING = "('submitted','under_review')";

export async function applicants() {
  const [total, statuses, sessions, universities, daily] = await Promise.all([
    queryOne('SELECT COUNT(*) AS n FROM applications'),
    query('SELECT status, COUNT(*) AS n FROM applications GROUP BY status'),
    query(`SELECT u.name AS university, s.session_name, COUNT(*) AS n FROM applications a JOIN training_sessions s ON s.id = a.session_id JOIN universities u ON u.id = s.university_id
      WHERE a.active_flag = 1 GROUP BY s.id, u.name, s.session_name ORDER BY MIN(s.starts_at), u.name LIMIT 60`),
    query(`SELECT u.name AS university, COUNT(*) AS n FROM applications a JOIN training_sessions s ON s.id = a.session_id JOIN universities u ON u.id = s.university_id
      WHERE a.active_flag = 1 GROUP BY u.id, u.name ORDER BY n DESC`),
    query(`SELECT DATE_FORMAT(DATE(DATE_ADD(submitted_at, INTERVAL 7 HOUR)), '%Y-%m-%d') AS day, COUNT(*) AS n FROM applications
      WHERE submitted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) GROUP BY day ORDER BY day`),
  ]);
  return { total: Number(total.n), statuses, sessions, universities, daily };
}

/** เวลาที่ค้างนับจากครั้งล่าสุดที่สถานะเปลี่ยน ไม่ใช่วันสมัคร เพราะใบที่ส่งแก้กลับมาเพิ่งเข้าคิวใหม่ */
export const backlog = () => queryOne(`SELECT COUNT(*) AS pending,
    COALESCE(SUM(COALESCE((SELECT MAX(h.created_at) FROM application_status_history h WHERE h.application_id = a.id), a.submitted_at) < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 DAY)), 0) AS stale,
    COALESCE(SUM(a.status = 'under_review' AND EXISTS (SELECT 1 FROM application_status_history h WHERE h.application_id = a.id AND h.from_status = 'documents_incomplete' AND h.to_status = 'under_review')), 0) AS resubmitted
  FROM applications a WHERE a.status IN ${PENDING}`);

/** รุ่นที่เปิดรับ และรุ่นที่จบไม่เกิน 90 วัน (ใช้ดูสัดส่วนเข้าอบรม/ผ่าน) */
export const sessions = () => query(`SELECT u.name AS university, s.session_name, s.status, s.capacity, s.starts_at, s.registration_closes_at,
    COUNT(a.id) AS registered, COALESCE(SUM(a.status IN ('attended','passed','certified')), 0) AS attended,
    COALESCE(SUM(a.status IN ('passed','certified')), 0) AS passed, COALESCE(SUM(a.status = 'certified'), 0) AS certified
  FROM training_sessions s JOIN universities u ON u.id = s.university_id LEFT JOIN applications a ON a.session_id = s.id AND a.active_flag = 1
  WHERE s.status = 'open' OR (s.status IN ('closed','completed') AND s.ends_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY))
  GROUP BY s.id, u.name, s.session_name, s.status, s.capacity, s.starts_at, s.registration_closes_at ORDER BY s.starts_at, u.name LIMIT 60`);

/** เหตุผลที่รอเจ้าหน้าที่เป็นข้อความที่ระบบตั้งเอง (ไม่ใช่ข้อความลูกค้า) จึงรวมกลุ่มส่งได้ */
export const chatWaiting = () => query(`SELECT attention_reason AS reason, COUNT(*) AS n FROM chat_conversations
  WHERE status = 'open' AND attention_reason IS NOT NULL GROUP BY attention_reason ORDER BY n DESC`);
export const chatOpen = async () => Number((await queryOne("SELECT COUNT(*) AS n FROM chat_conversations WHERE status = 'open'")).n);

/** คำถามลูกค้าที่ AI ยังตอบไม่ได้ เก็บแบบเข้ารหัสและตัดข้อมูลส่วนบุคคลไว้ตั้งแต่ตอนบันทึก */
export const unanswered = () => query(`SELECT question_enc FROM ai_interactions WHERE channel = 'line' AND mode IN ('fallback','error') AND resolved_at IS NULL
  AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) ORDER BY id DESC LIMIT 10`);

/** คำถามที่ผู้ช่วยตอบแล้ววันนี้ (เวลาไทย) ครั้งที่ล้มเหลว (mode error) ไม่นับ เพราะ Admin ไม่ได้คำตอบ */
export const askedToday = async (adminId) => Number((await queryOne(`SELECT COUNT(*) AS n FROM ai_interactions WHERE admin_id = :adminId AND channel = 'admin' AND mode = 'assistant'
  AND created_at >= DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 7 HOUR)`, { adminId })).n);

/** วันไทยเริ่ม 00:00 น. = 17:00 UTC ของวันก่อน */
const THAI_TODAY = 'DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 7 HOUR)';
export const newYesterday = async () => Number((await queryOne(`SELECT COUNT(*) AS n FROM applications
  WHERE submitted_at >= DATE_SUB(${THAI_TODAY}, INTERVAL 1 DAY) AND submitted_at < ${THAI_TODAY}`)).n);
/** รุ่นที่จะเปิดรับใน 7 วัน พร้อมจำนวนผู้ลงชื่อรอของมหาวิทยาลัยนั้น (นับอย่างเดียว) */
export const opensSoon = () => query(`SELECT u.name AS university, s.session_name, s.registration_opens_at,
    (SELECT COUNT(*) FROM registration_waitlist w WHERE w.university_id = s.university_id) AS waiting
  FROM training_sessions s JOIN universities u ON u.id = s.university_id AND u.is_active = 1
  WHERE s.status = 'open' AND s.starts_at > UTC_TIMESTAMP() AND s.registration_opens_at > UTC_TIMESTAMP()
    AND s.registration_opens_at <= DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY) ORDER BY s.registration_opens_at, u.name LIMIT 10`);
