import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { securityHeaders } from './middleware/security.js';
import { errorHandler } from './middleware/errorHandler.js';
import { api } from './routes/index.js';
import { brandPages, sendBrandPage } from './middleware/brandHtml.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(pinoHttp({
    logger, genReqId: () => crypto.randomUUID(),
    // ไม่บันทึก query string (มี code/state ของ LINE และคำค้นหา)
    serializers: { req: (r) => ({ id: r.id, method: r.method, url: r.url.split('?')[0] }), res: (r) => ({ statusCode: r.statusCode }) },
    customLogLevel: (_q, r, err) => (err || r.statusCode >= 500 ? 'error' : r.statusCode >= 400 ? 'warn' : 'info'),
    autoLogging: { ignore: (r) => !r.url.startsWith('/api/') },
  }));
  app.use(securityHeaders);
  app.use(cookieParser());
  const json = express.json({ limit: '100kb' });
  // เส้นทางคลังความรู้รับข้อความยาว จึงใช้ parser ของตัวเองหลังตรวจสิทธิ์แล้ว
  app.use('/api/v1', (req, res, next) => (req.path.startsWith('/ai/knowledge') || req.path === '/line/webhook' ? next() : json(req, res, next)), api);
  // หน้าเดียวที่โหลด LIFF SDK ของ LINE จึงผ่อน CSP เฉพาะหน้านี้
  app.use(['/me.html', '/me'], (_req, res, next) => {
    res.set('Content-Security-Policy', String(res.get('Content-Security-Policy')).replace("script-src 'self'", "script-src 'self' https://static.line-scdn.net").replace("connect-src 'self'", "connect-src 'self' https://api.line.me https://access.line.me https://liffsdk.line-scdn.net https://static.line-scdn.net"));
    next();
  });
  // ลิงก์ใน QR ของใบประกาศ รหัสอยู่ใน path หน้าเว็บอ่านเอง
  app.get('/certificate/verify/:code', (req, res, next) => sendBrandPage(req, res, 'certificate.html').then((sent) => sent || next(), next));
  // หน้าเว็บต้องเติมค่าแบรนด์ก่อนส่ง ไฟล์อื่น (JS CSS ภาพ) ไปที่ static ตามเดิม
  app.use(brandPages);
  app.use(express.static(env.frontendPath, { dotfiles: 'deny', extensions: ['html'], maxAge: env.isProd ? '1h' : 0 }));
  app.use((req, res, next) => sendBrandPage(req, res, '404.html', 404).then((sent) => sent || res.status(404).end(), next));
  app.use(errorHandler);
  return app;
}
