import { query, queryOne } from '../config/db.js';

/** INSERT IGNORE: ลงซ้ำแห่งเดิมไม่เพิ่มแถวและไม่ต้องแจ้งว่าผิด เพราะผลที่ผู้ใช้ต้องการเกิดขึ้นแล้ว */
export const add = (lineUserId, universityId) => query('INSERT IGNORE INTO registration_waitlist (line_user_id, university_id) VALUES (:lineUserId, :universityId)', { lineUserId, universityId });
export const friendStatus = async (lineUserId) => (await queryOne('SELECT friend_status FROM line_users WHERE id = :lineUserId', { lineUserId }))?.friend_status ?? 'unknown';
/** นับอย่างเดียว ไม่มี API คืนรายชื่อ เพราะ Admin ไม่ต้องติดต่อผู้ลงชื่อรอรายคน */
export const countByUniversity = async () => new Map((await query('SELECT university_id, COUNT(*) AS n FROM registration_waitlist GROUP BY university_id')).map((r) => [r.university_id, Number(r.n)]));
