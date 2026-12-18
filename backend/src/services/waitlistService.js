import * as repo from '../repositories/waitlistRepository.js';
import { nextOpening } from '../repositories/catalogRepository.js';
import { badRequest } from '../utils/errors.js';

/** ลงชื่อได้เฉพาะมหาวิทยาลัยที่มีรุ่นตั้งวันเปิดรับไว้แล้ว ไม่เช่นนั้นผู้ใช้จะรอข้อความที่ไม่มีวันมา */
export async function join(lineUserId, universityId) {
  if (!(await nextOpening(universityId))) throw badRequest('NOT_WAITABLE', 'มหาวิทยาลัยนี้ยังไม่มีรุ่นที่กำหนดวันเปิดรับ กรุณาเลือกมหาวิทยาลัยอื่นหรือติดต่อเจ้าหน้าที่');
  await repo.add(lineUserId, universityId);
  return { friend: await repo.friendStatus(lineUserId) };
}
