import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { runJobs } from '../jobs/index.js';
import { runDue } from '../jobs/scheduler.js';
import * as catalog from '../services/catalogService.js';
import * as apps from '../services/applicationService.js';
import { getLegal } from '../services/legalService.js';
import { publicBrand } from '../services/brandService.js';
import { lineLoginConfig } from '../services/integrationService.js';
import { kick as notify } from '../services/notificationService.js';
import { kick } from '../services/emailService.js';
import { emailConfig } from '../services/integrationService.js';
import * as line from '../services/lineLoginService.js';
import { endSession, issueSession } from '../services/applicantSessionService.js';
import { activeLinkOfLine } from '../repositories/lineRepository.js';
import { cookieOptions } from '../middleware/adminAuth.js';
import { parse } from '../middleware/validate.js';
import { accessSchema, applicationSchema, erasureSchema, id, liffSchema, waitlistSchema } from '../utils/schemas.js';
import * as waitlist from '../services/waitlistService.js';
import { AppError, forbidden } from '../utils/errors.js';
import { safeEqual } from '../utils/crypto.js';
import { ok } from '../utils/response.js';

/** ตัวปลุกของโฮสต์ (Fetch a URL) เรียกที่นี่: ถึงรอบก็รันงานให้จบก่อนตอบ เพราะโฮสต์ปิดโปรเซสที่ไม่มีคำขอค้าง */
export async function health(_req, res) {
  await query('SELECT 1');
  if (env.JOBS_IN_APP) await Promise.race([runDue(), new Promise((r) => { setTimeout(r, 20_000).unref(); })]);
  ok(res, { status: 'ok', time: new Date().toISOString() });
}
export async function jobs(req, res) {
  if (!safeEqual(req.get('x-jobs-secret') ?? '', env.JOBS_SECRET)) throw forbidden();
  const { results, failed } = await runJobs();
  if (!failed.length) return ok(res, results);
  // ตอบ 500 ให้ Plesk แจ้งเตือน งานอื่นที่ไม่ล้มทำเสร็จแล้ว
  return res.status(500).json({ success: false, message: `งานล้มเหลว: ${failed.join(', ')}`, data: results, meta: { code: 'JOBS_FAILED', requestId: req.id } });
}
export const universities = async (_req, res) => ok(res, await catalog.publicUniversities());
/** nextOpening อยู่ใน meta เพื่อให้ data ยังเป็นรายการรุ่นแบบเดิม หน้าที่ใช้อยู่ไม่ต้องแก้ */
export const sessions = async (req, res) => {
  const universityId = parse(id, req.query.universityId);
  const [list, nextOpening] = await Promise.all([catalog.publicSessions(universityId), catalog.nextOpening(universityId)]);
  return ok(res, list, { meta: { nextOpening } });
};
export const options = async (_req, res) => ok(res, await catalog.publicOptions());
export const legal = async (_req, res) => ok(res, await getLegal());
export const brand = async (_req, res) => ok(res, await publicBrand());
export async function withdrawConsent(req, res) {
  ok(res, await apps.withdrawSensitive(req.applicant, parse(id, req.params.id), req.ip), { message: 'ถอนความยินยอมแล้ว' });
  notify();
}
export async function requestErasure(req, res) {
  ok(res, await apps.requestErasure(req.applicant, parse(id, req.params.id), parse(erasureSchema, req.body).note, req.ip), { message: 'ส่งคำขอแล้ว' });
  notify();
}
export async function cancelErasure(req, res) {
  ok(res, await apps.cancelErasure(req.applicant, parse(id, req.params.id), req.ip), { message: 'ยกเลิกคำขอแล้ว' });
}
export const siteInfo = async (_req, res) => ok(res, await catalog.siteInfo());

export async function submit(req, res) {
  const input = parse(applicationSchema, req.body);
  const row = await apps.submit(input, req.files ?? {}, { ip: req.ip, lineUserId: req.applicant?.line_user_id ?? null });
  const csrfToken = await issueSession(res, req.applicant, req.applicant?.line_user_id ? {} : { applicationId: row.id });
  ok(res, { ...(await apps.applicantView(row)), csrfToken, emailEnabled: Boolean(await emailConfig()) }, { status: 201, message: 'ส่งใบสมัครสำเร็จ' });
  kick();
  notify();
}
export async function access(req, res) {
  const app = await apps.verifyAccess(parse(accessSchema, req.body), req.ip);
  const csrfToken = await issueSession(res, req.applicant, { applicationId: app.id });
  ok(res, { csrfToken });
}
export async function myStatus(req, res) {
  ok(res, await Promise.all((await apps.listMine(req.applicant)).map(apps.applicantView)));
}
export async function resubmit(req, res) {
  ok(res, await apps.resubmit(req.applicant, parse(id, req.params.id), req.files ?? {}, req.ip), { message: 'ส่งเอกสารใหม่แล้ว' });
  notify();
}
export async function session(req, res) {
  const s = req.applicant;
  const lineLoginEnabled = Boolean(await lineLoginConfig());
  if (!s) return ok(res, { authenticated: false, lineLoginEnabled });
  return ok(res, {
    authenticated: true, lineLoginEnabled, csrfToken: s.csrf_token,
    line: s.line_user_id ? { displayName: s.display_name, pictureUrl: s.picture_url, accountLinked: Boolean(await activeLinkOfLine(s.line_user_id)) } : null,
  });
}
export async function logout(req, res) {
  await endSession(res, req.applicant);
  ok(res);
}

const STATE_COOKIE = env.secureCookies ? '__Host-lst_line_state' : 'lst_line_state';
export async function lineStart(req, res) {
  const { url, browser } = await line.startLogin(req.query.returnTo, req.get('host'));
  res.cookie(STATE_COOKIE, browser, { ...cookieOptions, maxAge: 600_000 });
  res.redirect(302, url);
}
/** ปลายทางเป็นหน้าเว็บ จึงส่งกลับพร้อมรหัสข้อผิดพลาดแทน JSON */
export async function lineCallback(req, res) {
  const str = (v) => (typeof v === 'string' ? v : undefined);
  res.clearCookie(STATE_COOKIE, cookieOptions);
  try {
    if (req.query.error) throw new AppError(400, 'LOGIN_CANCELLED', 'ยกเลิกการเข้าสู่ระบบ');
    const r = await line.finishLogin({ code: str(req.query.code), state: str(req.query.state), browser: req.cookies[STATE_COOKIE], ip: req.ip });
    // ใบที่เบราว์เซอร์นี้ยืนยันไว้ก่อนแล้ว ผูกเข้ากับ LINE ให้เลย
    if (req.applicant?.application_id) await apps.attachLine(req.applicant.application_id, r.lineUserId, req.ip);
    await issueSession(res, req.applicant, { lineUserId: r.lineUserId });
    res.redirect(302, `${r.returnTo}?line=ok`);
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    req.log?.warn({ code: err.code }, 'line login failed');
    res.redirect(302, `/tracking.html?line=${encodeURIComponent(err.code)}`);
  }
}
export async function liffSession(req, res) {
  const lineUserId = await line.liffLogin(parse(liffSchema, req.body).idToken, req.ip);
  if (req.applicant?.application_id) await apps.attachLine(req.applicant.application_id, lineUserId, req.ip);
  const csrfToken = await issueSession(res, req.applicant, { lineUserId });
  ok(res, { csrfToken });
}
export const schedule = async (_req, res) => ok(res, await catalog.publicSchedule());
export async function joinWaitlist(req, res) {
  const r = await waitlist.join(req.applicant.line_user_id, parse(waitlistSchema, req.body).universityId);
  ok(res, r, { message: 'ลงชื่อรอแล้ว จะแจ้งทาง LINE เมื่อเปิดรับ' });
}
export async function linkAccount(req, res) {
  const r = await apps.claimForLine(parse(accessSchema, req.body), req.applicant.line_user_id, req.ip);
  notify();
  ok(res, r, { message: r.accountLinked ? 'เชื่อมบัญชี LINE สำเร็จ' : 'เพิ่มใบสมัครเข้าบัญชี LINE แล้ว จะเชื่อมข้อมูลบุคคลเมื่อเอกสารผ่านการตรวจ' });
}
export async function unlinkAccount(req, res) {
  await line.unlink(req.applicant.line_user_id, req.ip);
  await endSession(res, req.applicant);
  ok(res, {}, { message: 'ยกเลิกการเชื่อมบัญชีแล้ว' });
}
