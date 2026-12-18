import * as repo from '../repositories/waitlistRepository.js';
import { nextOpening, openForWaitlist } from '../repositories/catalogRepository.js';
import { enqueue } from '../repositories/notificationRepository.js';
import { withTransaction } from '../config/db.js';
import { settings } from './notificationService.js';
import { badRequest } from '../utils/errors.js';

/** ลงชื่อได้เฉพาะมหาวิทยาลัยที่มีรุ่นตั้งวันเปิดรับไว้แล้ว ไม่เช่นนั้นผู้ใช้จะรอข้อความที่ไม่มีวันมา */
export async function join(lineUserId, universityId) {
  if (!(await nextOpening(universityId))) throw badRequest('NOT_WAITABLE', 'มหาวิทยาลัยนี้ยังไม่มีรุ่นที่กำหนดวันเปิดรับ กรุณาเลือกมหาวิทยาลัยอื่นหรือติดต่อเจ้าหน้าที่');
  await repo.add(lineUserId, universityId);
  return { friend: await repo.friendStatus(lineUserId) };
}

const KEEP_DAYS = 365;
/** งานตั้งเวลา: ใส่คิวแจ้งผู้ลงชื่อรอเมื่อมหาวิทยาลัยเปิดรับ แล้วลบรายการในครั้งเดียวกันเพื่อส่งครั้งเดียว
 * ปิดระบบแจ้งเตือนอยู่ให้เก็บรายการไว้ ไม่เช่นนั้นคิวถูกยกเลิกทั้งหมดและผู้ลงชื่อไม่ได้ข้อความเลย */
export async function alertJob() {
  const purged = await repo.purgeOld(KEEP_DAYS);
  if (!(await settings()).enabled) return { purged, queued: 0 };
  let queued = 0;
  for (const { university_id: universityId, session_id: sessionId } of await openForWaitlist()) {
    queued += await withTransaction(async (conn) => {
      const rows = await repo.lockByUniversity(universityId, conn);
      for (const r of rows) await enqueue({ lineUserId: r.line_user_id, applicationId: null, type: 'registration_open', payload: JSON.stringify({ sessionId }), key: `waitlist:${r.id}` }, conn);
      if (rows.length) await repo.deleteIds(rows.map((r) => r.id), conn);
      return rows.length;
    });
  }
  return { purged, queued };
}
