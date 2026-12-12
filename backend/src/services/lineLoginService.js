import { lineLoginConfig } from './integrationService.js';
import { withTransaction } from '../config/db.js';
import * as repo from '../repositories/lineRepository.js';
import * as line from '../integrations/lineLoginClient.js';
import { insertAudit } from '../repositories/auditRepository.js';
import { randomToken, safeEqual, sha256 } from '../utils/crypto.js';
import { AppError, badRequest, forbidden } from '../utils/errors.js';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

const RETURN_PATHS = new Set(['/', '/apply.html', '/tracking.html', '/me.html']);

async function ensureEnabled() {
  const config = await lineLoginConfig();
  if (!config) throw new AppError(503, 'LINE_LOGIN_DISABLED', 'ระบบยังไม่ได้ตั้งค่า LINE Login');
  return config;
}

/**
 * callback ของโดเมนที่ผู้ใช้เข้ามา คุกกี้ผูกกับโดเมน ถ้ากลับโดเมนอื่นผู้ใช้จะหลุดระบบ
 * Host ที่ไม่อยู่ใน APP_URL/APP_ALT_URLS (รวม Host ปลอม) ใช้โดเมนหลัก จึงพาไปเว็บอื่นไม่ได้
 */
export function callbackFor(host) {
  const h = String(host ?? '').toLowerCase();
  const origin = env.appOrigins.find((o) => new URL(o).host === h) ?? env.appOrigins[0];
  return `${origin}/api/v1/auth/line/callback`;
}

export async function startLogin(returnTo, host) {
  const config = await ensureEnabled();
  const [state, browser, nonce, codeVerifier] = [randomToken(), randomToken(), randomToken(), randomToken()];
  const redirectUri = callbackFor(host);
  await repo.insertState({
    stateHash: sha256(state), browserHash: sha256(browser), nonce, codeVerifier, returnTo: RETURN_PATHS.has(returnTo) ? returnTo : '/tracking.html', redirectUri,
  });
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { url: line.buildAuthorizeUrl(config, { state, nonce, codeChallenge, redirectUri }), browser };
}

export async function finishLogin({ code, state, browser, ip }) {
  const config = await ensureEnabled();
  if (!code || !state || !browser) throw badRequest('LOGIN_EXPIRED', 'การเข้าสู่ระบบหมดอายุ กรุณาลองใหม่');
  const saved = await withTransaction(async (conn) => {
    const row = await repo.lockState(sha256(state), conn);
    if (row) await repo.deleteState(row.state_hash, conn); // ใช้ได้ครั้งเดียว
    return row;
  });
  if (!saved || !saved.is_valid || !safeEqual(saved.browser_hash, sha256(browser))) {
    throw badRequest('LOGIN_EXPIRED', 'การเข้าสู่ระบบหมดอายุ กรุณาลองใหม่');
  }
  // LINE ต้องได้ redirect_uri เดียวกับตอนขอ code (แถวที่สร้างก่อนอัปเดตไม่มีค่า ใช้โดเมนหลัก)
  const claims = await line.verifyIdToken(config, await line.exchangeCode(config, code, saved.code_verifier, saved.redirect_uri ?? undefined), saved.nonce);
  const lineUserId = await signIn(claims, 'line.login', ip);
  return { lineUserId, returnTo: saved.return_to };
}
/** LIFF ส่ง ID Token มา ฝั่งเราตรวจกับ LINE เสมอ ไม่เชื่อ user id จากหน้าเว็บ */
export async function liffLogin(idToken, ip) {
  const config = await ensureEnabled();
  return signIn(await line.verifyIdToken(config, idToken, null), 'line.liff_login', ip);
}
async function signIn(claims, action, ip) {
  const user = await repo.upsertLineUser({
    lineUserId: claims.sub, displayName: claims.name?.slice(0, 255) ?? null,
    pictureUrl: claims.picture?.startsWith('https://') ? claims.picture.slice(0, 1000) : null,
  });
  if (user.status !== 'active') throw forbidden('บัญชี LINE นี้ถูกระงับการใช้งาน');
  await insertAudit({ actorType: 'applicant', action, entityType: 'line_user', entityId: user.id, ip });
  return user.id;
}

export async function unlink(lineUserId, ip) {
  await withTransaction(async (conn) => {
    await repo.unlinkAll(lineUserId, conn);
    await insertAudit({ actorType: 'applicant', action: 'line.unlink', entityType: 'line_user', entityId: lineUserId, ip }, conn);
  });
}

/** เรียกเมื่อเจ้าหน้าที่ตรวจเอกสารผ่านแล้วเท่านั้น จึงถือว่ารู้ว่าเจ้าของใบสมัครเป็นใคร */
export async function linkVerifiedApplicant({ lineUserId, applicantId, method }, conn) {
  const [byLine, byApplicant] = [await repo.activeLinkOfLine(lineUserId, conn), await repo.activeLinkOfApplicant(applicantId, conn)];
  if (byLine || byApplicant) return Boolean(byLine && byLine.applicant_id === applicantId);
  await repo.insertLink({ lineUserId, applicantId, method }, conn);
  await insertAudit({ actorType: 'system', action: 'line.link', entityType: 'applicant', entityId: applicantId, metadata: { lineUserId, method } }, conn);
  return true;
}
