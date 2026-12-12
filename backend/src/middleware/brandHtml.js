import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { getBrand } from '../services/brandService.js';
import { getSite } from '../services/siteService.js';
import { BRAND_TYPES as TYPES, pagePath, renderBrand } from '../utils/brandRender.js';

// เติมค่าแบรนด์ลงไฟล์หน้าเว็บก่อนส่ง เพื่อให้ Google และภาพแชร์ลิงก์เห็นชื่อจริงตั้งแต่แรก (ไม่ใช่ JS เติมทีหลัง)
const MIME = { html: 'text/html; charset=utf-8', xml: 'application/xml; charset=utf-8', text: 'text/plain; charset=utf-8', json: 'application/manifest+json; charset=utf-8' };

const cache = new Map();
async function page(file, type, name) {
  const st = await fs.stat(file).catch(() => null);
  if (!st?.isFile()) return null;
  const [brand, site] = await Promise.all([getBrand(), type === 'html' ? getSite() : null]);
  const key = `${st.mtimeMs}:${brand.version}:${site?.version}`;
  const hit = cache.get(file);
  if (hit?.key === key) return hit.body;
  const body = renderBrand(await fs.readFile(file, 'utf8'), type, brand, env.APP_URL, { path: pagePath(name), site });
  cache.set(file, { key, body });
  return body;
}

/** ส่งไฟล์พร้อม no-cache และ ETag ตามเนื้อหา เพื่อให้เปลี่ยนชื่อแล้วเห็นทันที แต่คำขอซ้ำยังได้ 304 */
export async function sendBrandPage(req, res, name, status = 200) {
  const type = TYPES[path.extname(name)];
  const body = await page(path.join(env.frontendPath, name), type, name);
  if (body === null) return false;
  res.status(status).set({ 'Content-Type': MIME[type], 'Cache-Control': 'no-cache' });
  res.send(body);
  return true;
}

/** หาไฟล์แบบเดียวกับ express.static (/ → index.html, ไม่มีนามสกุล → .html) แต่ไม่ออกนอกโฟลเดอร์ frontend */
function resolve(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (p.includes('\0') || p.split('/').some((seg) => seg.startsWith('.') && seg !== '')) return null;
  if (p.endsWith('/')) p += 'index.html';
  const ext = path.extname(p);
  if (!ext) p += '.html';
  else if (!TYPES[ext]) return null;
  const rel = path.normalize(p).replace(/^[/\\]+/, '');
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel;
}

export async function brandPages(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const rel = resolve(req.path);
  if (!rel) return next();
  try {
    if (!(await sendBrandPage(req, res, rel))) next();
  } catch (err) { next(err); }
}
