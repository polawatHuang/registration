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
import { assetFile, themeStylesheet } from './services/brandService.js';
import { assetFile as siteAssetFile } from './services/siteService.js';
import { documentFile, downloadName } from './services/siteDocumentService.js';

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
  // ภาพแบรนด์จากฐานข้อมูล ชื่อไฟล์มี hash ของเนื้อหา จึงแคชได้ 1 ปี
  app.get('/brand/theme.css', async (req, res, next) => {
    try {
      const { css, version } = await themeStylesheet();
      // แคชยาวเฉพาะเมื่อขอรุ่นที่ตรง รุ่นเก่าที่ค้างในหน้าเว็บได้ไฟล์ปัจจุบันแบบไม่แคช
      res.set({ 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': req.query.v === version ? 'public, max-age=31536000, immutable' : 'no-cache' }).send(css);
    } catch (err) { next(err); }
  });
  app.get('/brand/:file', async (req, res, next) => {
    try {
      const m = req.params.file.match(/^([a-z0-9-]+)-([0-9a-f]{8})\.(png|jpg|webp)$/);
      const a = m && await assetFile(m[1], m[2]);
      if (!a) return next();
      res.set({ 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(a.data);
    } catch (err) { next(err); }
  });
  // เอกสารดาวน์โหลดสาธารณะ ชื่อไฟล์ภาษาไทยส่งแบบ RFC 5987 (filename*) และมีชื่อ ASCII สำรองให้เบราว์เซอร์เก่า
  app.get('/site/docs/:id', async (req, res, next) => {
    try {
      const d = await documentFile(req.params.id);
      if (!d) return next();
      res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="document.pdf"; filename*=UTF-8''${encodeURIComponent(downloadName(d.title))}`, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }).send(d.data);
    } catch (err) { next(err); }
  });
  // ภาพเนื้อหาเว็บ ชื่อไฟล์คือ hash ของเนื้อหา แคชถาวรได้แบบเดียวกับภาพแบรนด์
  app.get('/site/:file', async (req, res, next) => {
    try {
      const a = await siteAssetFile(req.params.file);
      if (!a) return next();
      res.set({ 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(a.data);
    } catch (err) { next(err); }
  });
  // หน้าเว็บต้องเติมค่าแบรนด์ก่อนส่ง ไฟล์อื่น (JS CSS ภาพ) ไปที่ static ตามเดิม
  app.use(brandPages);
  // กฎแคชเดียวกับ frontend/.htaccess: Plesk ตั้ง Document root เป็นโฟลเดอร์ว่าง ทุกคำขอจึงมาที่ Node
  // (ถ้า Apache ส่งไฟล์ใน frontend เอง หน้าเว็บจะได้ไฟล์ต้นแบบที่ยังมี {{token}})
  // สคริปต์และสไตล์ถามก่อนใช้เสมอ อัปเดตแล้วเห็นทันที ฟอนต์และไลบรารีเก็บ 7 วัน
  app.use(express.static(env.frontendPath, {
    dotfiles: 'deny', extensions: ['html'],
    setHeaders: (res, file) => {
      if (/\.(woff2|png|umd\.js|min\.css)$/.test(file)) res.set('Cache-Control', 'public, max-age=604800');
      else if (/\.(html|js|css|svg)$/.test(file)) res.set('Cache-Control', 'no-cache');
      else if (env.isProd) res.set('Cache-Control', 'public, max-age=3600');
    },
  }));
  app.use((req, res, next) => sendBrandPage(req, res, '404.html', 404).then((sent) => sent || res.status(404).end(), next));
  app.use(errorHandler);
  return app;
}
