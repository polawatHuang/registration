import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
dotenv.config({ path: path.join(ROOT, '.env'), quiet: true });

const key32 = z.string().refine((v) => Buffer.from(v, 'base64').length === 32, 'ต้องเป็น base64 ขนาด 32 ไบต์');
const opt = z.string().trim().optional().transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().default('3000'),
  APP_URL: z.url().transform((u) => u.replace(/\/+$/, '')),
  APP_ALT_URLS: opt,
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().default(3306),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().default(''),
  DB_POOL_SIZE: z.coerce.number().int().min(1).max(50).default(8),
  DATA_ENCRYPTION_KEY: key32,
  DATA_HASH_KEY: key32,
  JOBS_SECRET: z.string().min(24),
  BACKUP_AUTO: z.enum(['0', '1']).default('1').transform((v) => v === '1'),
  BACKUP_HOUR: z.coerce.number().int().min(0).max(23).default(2),
  BACKUP_KEEP: z.coerce.number().int().min(1).max(365).default(14),
  JOBS_IN_APP: z.enum(['0', '1']).default('1').transform((v) => v === '1'),
  STORAGE_PATH: z.string().default('./storage'),
  MAX_UPLOAD_MB: z.coerce.number().min(1).max(20).default(5),
  LINE_LOGIN_CHANNEL_ID: opt,
  LINE_LOGIN_CHANNEL_SECRET: opt,
  LINE_CHANNEL_ID: opt,
  LINE_CHANNEL_SECRET: opt,
  LINE_CHANNEL_ACCESS_TOKEN: opt,
  LINE_LIFF_ID: opt,
  MINIMAX_API_KEY: opt,
  MINIMAX_BASE_URL: opt,
  MINIMAX_MODEL: opt,
  MINIMAX_TEST_URL: opt,
  ASSISTANT_TEST_TIMEOUT_MS: opt,
  FX_TEST_URL: opt,
  SMTP_HOST: opt,
  SMTP_PORT: opt,
  SMTP_USER: opt,
  SMTP_PASSWORD: opt,
  SMTP_FROM_NAME: opt,
  SMTP_FROM_EMAIL: opt,
  SMTP_ALLOW_INSECURE: opt,
  LINE_AUTHORIZE_URL: z.url().default('https://access.line.me/oauth2/v2.1/authorize'),
  LINE_API_URL: z.url().default('https://api.line.me'),
  LINE_DATA_URL: z.url().default('https://api-data.line.me'),
  // ผู้ขายระบบตั้งที่ไฟล์เท่านั้น ลูกค้าแก้จากหน้า Admin ไม่ได้
  POWERED_BY_TEXT: z.string().trim().max(100).optional().transform((v) => v || undefined),
  POWERED_BY_URL: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).optional().transform((v) => v || undefined),
  TIMEZONE: z.string().default('Asia/Bangkok'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

/**
 * โดเมนรอง (เช่นโดเมนเก่าที่ QR ใบประกาศเดิมชี้อยู่) คั่นด้วยจุลภาค เปิดหน้าเดียวกันโดยไม่ redirect
 * รับเฉพาะ http(s)://host[:port] ไม่มี path เพราะใช้เทียบ Origin และสร้าง callback ของ LINE
 */
export function parseAltUrls(raw = '') {
  return raw.split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
    let u;
    try { u = new URL(x); } catch { u = null; }
    if (!u || !['http:', 'https:'].includes(u.protocol) || !u.hostname || u.pathname.replace(/\/+$/, '') !== '' || u.search || u.hash) {
      throw new Error(`APP_ALT_URLS ไม่ถูกต้อง: "${x}" ต้องเป็น https://โดเมน (ไม่มี path) คั่นหลายโดเมนด้วยจุลภาค`);
    }
    return u.origin;
  });
}

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const detail = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`ค่าใน .env ไม่ถูกต้อง:\n${detail}`);
}
const e = parsed.data;
const altUrls = parseAltUrls(e.APP_ALT_URLS).filter((u) => u !== new URL(e.APP_URL).origin);
if (e.DATA_ENCRYPTION_KEY === e.DATA_HASH_KEY) throw new Error('DATA_ENCRYPTION_KEY และ DATA_HASH_KEY ต้องไม่ซ้ำกัน');
if (e.NODE_ENV === 'production') {
  if (!e.APP_URL.startsWith('https://')) throw new Error('production ต้องใช้ APP_URL แบบ https');
  if (altUrls.some((u) => !u.startsWith('https://'))) throw new Error('production ต้องใช้ APP_ALT_URLS แบบ https ทุกโดเมน');
  if (process.env.LINE_AUTHORIZE_URL || process.env.LINE_API_URL || process.env.LINE_DATA_URL || process.env.MINIMAX_TEST_URL || process.env.ASSISTANT_TEST_TIMEOUT_MS || process.env.FX_TEST_URL || process.env.SMTP_ALLOW_INSECURE) throw new Error('ห้ามใช้ค่าทดสอบ (LINE_*_URL, MINIMAX_TEST_URL, ASSISTANT_TEST_TIMEOUT_MS, FX_TEST_URL, SMTP_ALLOW_INSECURE) ใน production');
}

const storagePath = path.resolve(ROOT, e.STORAGE_PATH);
const frontendPath = path.join(ROOT, 'frontend');
// ไฟล์ต้นแบบหน้าเว็บอยู่นอก frontend: Plesk ให้ nginx ส่งไฟล์ใน Document root เองโดยไม่ผ่าน Node
// ถ้าอยู่ใน frontend ผู้ใช้จะได้ไฟล์ที่ยังมี {{token}} แทนเมนูและเนื้อหา เมื่อหาไฟล์ไม่เจอ nginx จึงส่งต่อให้ Node
const viewsPath = path.join(ROOT, 'backend/views');
if (storagePath === frontendPath || storagePath.startsWith(frontendPath + path.sep)) {
  throw new Error('STORAGE_PATH ต้องอยู่นอก frontend/');
}

export const env = Object.freeze({
  ...e,
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  storagePath,
  frontendPath,
  viewsPath,
  secureCookies: e.APP_URL.startsWith('https://'),
  maxUploadBytes: Math.floor(e.MAX_UPLOAD_MB * 1024 * 1024),
  lineCallbackUrl: `${e.APP_URL}/api/v1/auth/line/callback`,
  // โดเมนหลักก่อนเสมอ ลิงก์ในอีเมล LINE และ QR ใช้ APP_URL ส่วนรายการนี้ใช้เทียบ Origin และเลือก callback ของ LINE Login
  appOrigins: Object.freeze([new URL(e.APP_URL).origin, ...altUrls]),
  lineWebhookUrl: `${e.APP_URL}/api/v1/line/webhook`,
});
