import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { forbidden, tooMany } from '../utils/errors.js';
import { safeEqual } from '../utils/crypto.js';

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], fontSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://profile.line-scdn.net', 'https://sprofile.line-scdn.net'],
      connectSrc: ["'self'"], frameSrc: ["'self'", 'blob:'], objectSrc: ["'none'"], baseUri: ["'self'"],
      formAction: ["'self'"], frameAncestors: ["'self'"],
      ...(env.secureCookies ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  strictTransportSecurity: env.secureCookies ? undefined : false,
  referrerPolicy: { policy: 'same-origin' },
});

const limiter = (limit, minutes) => rateLimit({
  windowMs: minutes * 60_000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
  skip: () => env.isTest && process.env.ENABLE_RATE_LIMIT !== '1',
  handler: (_req, _res, next) => next(tooMany()),
});
/** วันอบรมผู้เข้าอบรมหลายร้อยคนใช้ Wi-Fi หรือ IP มือถือเดียวกัน เพดานต่อ IP จึงต้องสูงพอ */
export const apiLimiter = limiter(3000, 5);
/** ล็อกอินผ่าน LINE: LINE เป็นผู้ตรวจตัวตน ไม่มีรหัสให้เดา */
export const lineLimiter = limiter(600, 15);
/** หลังบ้าน: หน้าแชตถามข้อมูลใหม่ทุกไม่กี่วินาที และเจ้าหน้าที่หลายคนอาจใช้ IP เดียวกัน */
export const chatLimiter = limiter(3000, 5);
export const webhookLimiter = limiter(6000, 5);
export const submitLimiter = limiter(60, 60);
export const authLimiter = limiter(30, 15);
// ผู้ช่วย Admin เรียก AI ที่เสียเงินต่อครั้ง แยกตัวนับจาก login ไม่ให้ถามบ่อยแล้วล็อกอินไม่ได้
export const assistantLimiter = limiter(60, 15);

/** กัน cross-site write: ถ้าเบราว์เซอร์ส่ง Origin มา ต้องเป็นเว็บเราเท่านั้น */
export function checkOrigin(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  // โดเมนรอง (APP_ALT_URLS) เป็นเว็บเดียวกัน ฟอร์มที่ส่งจากโดเมนนั้นต้องผ่าน
  if (origin && !env.appOrigins.includes(origin)) return next(forbidden('คำขอมาจากเว็บไซต์อื่น'));
  if (!origin && req.get('sec-fetch-site') === 'cross-site') return next(forbidden('คำขอมาจากเว็บไซต์อื่น'));
  return next();
}

export function verifyCsrf(req, expected) {
  const token = req.get('x-csrf-token');
  if (!token || !safeEqual(token, expected)) throw forbidden('เซสชันไม่ถูกต้อง กรุณารีเฟรชหน้าแล้วลองใหม่');
}
export const isWrite = (req) => !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
