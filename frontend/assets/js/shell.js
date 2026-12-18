import { get, send } from './api.js';
import { API_BASE } from './config.js';
import { $, brandName, brandOrg, confirmDialog, h, icon, toast } from './ui.js';
import './site-menu.js';

const RETURN = [['/tracking', '/tracking.html'], ['/me', '/me.html'], ['/apply', '/apply.html']];
const loginUrl = () => `${API_BASE}/auth/line/start?returnTo=${RETURN.find(([p]) => location.pathname.startsWith(p))?.[1] ?? '/'}`;
export const lineButton = (label = 'เข้าสู่ระบบด้วย LINE', cls = '') => h('a', { class: `btn btn-line ${cls}`, href: loginUrl() }, icon('line'), label);

const LINE_ERRORS = { LOGIN_CANCELLED: 'ยกเลิกการเข้าสู่ระบบด้วย LINE', LOGIN_EXPIRED: 'การเข้าสู่ระบบหมดอายุ กรุณาลองใหม่อีกครั้ง', LINE_LOGIN_DISABLED: 'ระบบยังไม่ได้เปิดใช้ LINE Login', FORBIDDEN: 'บัญชี LINE นี้ถูกระงับการใช้งาน' };

function userMenu(session) {
  const { line } = session;
  const menu = h('div', { class: 'menu', hidden: true },
    h('a', { href: '/me.html' }, icon('person-badge'), 'พื้นที่ของฉัน'), h('a', { href: '/tracking.html' }, icon('clipboard2-check'), 'ใบสมัครของฉัน'),
    h('button', { type: 'button', onclick: async () => { await send('POST', '/auth/logout').catch(() => {}); location.reload(); } }, icon('box-arrow-right'), 'ออกจากระบบ'),
    h('button', { type: 'button', onclick: async () => {
      if (!(await confirmDialog({ title: 'ยกเลิกเชื่อมบัญชี LINE?', text: 'คุณจะไม่เห็นใบสมัครผ่าน LINE นี้อีก จนกว่าจะเชื่อมใหม่ด้วยเลขที่ใบสมัคร', confirm: 'ยกเลิกการเชื่อม', danger: true }))) return;
      try { await send('POST', '/line/unlink-account'); location.reload(); } catch (e) { toast(e.message, 'error'); }
    } }, icon('person-dash'), 'ยกเลิกเชื่อมบัญชี LINE'));
  const btn = h('button', { class: 'line-user', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); } },
    line.pictureUrl ? h('img', { src: line.pictureUrl, alt: '', referrerPolicy: 'no-referrer' }) : h('b', { class: 'ph' }, icon('person-fill')), h('span', {}, line.displayName || 'ผู้ใช้ LINE'), icon('chevron-down'));
  document.addEventListener('click', () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); });
  return [btn, menu];
}

/**
 * เมนูบนและท้ายเว็บมาจากเซิร์ฟเวอร์แล้ว ส่วนนี้เติมเฉพาะสิ่งที่ขึ้นกับผู้ใช้หรือค่าตั้งค่า:
 * สถานะ LINE ช่องทางติดต่อ ประกาศ และบรรทัดลิขสิทธิ์ คืน { session, site }
 */
export async function initShell() {
  const params = new URLSearchParams(location.search);
  if (params.has('line')) {
    const r = params.get('line');
    if (r === 'ok') toast('เข้าสู่ระบบด้วย LINE สำเร็จ');
    else toast(LINE_ERRORS[r] ?? 'เข้าสู่ระบบด้วย LINE ไม่สำเร็จ กรุณาลองใหม่', 'error');
    history.replaceState(null, '', location.pathname);
  }
  const [session, site] = await Promise.all([get('/auth/session').catch(() => ({ authenticated: false, lineLoginEnabled: false })), get('/catalog/site-info').catch(() => null)]);
  // เข้าสู่ระบบ LINE แล้วแสดงชื่อและเมนูผู้ใช้แทนปุ่ม "เข้าสู่ระบบ"
  if (session.line) $('#loginBtn')?.replaceWith(h('div', { class: 'user-slot' }, ...userMenu(session)));
  if (site?.announcement) $('#announce')?.append(h('div', { class: 'announce', role: 'note' }, icon('megaphone-fill'), h('span', {}, site.announcement)));
  const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Bangkok' }).format()) + 543;
  $('#footContact')?.append(...[
    site?.contact_phone && h('a', { href: `tel:${site.contact_phone.replace(/[^\d+]/g, '')}` }, icon('telephone-fill'), ` ${site.contact_phone}`),
    site?.contact_email && h('a', { href: `mailto:${site.contact_email}` }, icon('envelope-fill'), ` ${site.contact_email}`),
    site?.contact_line_url && h('a', { href: site.contact_line_url, rel: 'noopener', target: '_blank' }, icon('line'), ' LINE ติดต่อเจ้าหน้าที่')].filter(Boolean));
  // กล่องสอบถามในหน้าหลักสูตร ใช้โทรศัพท์/อีเมลชุดเดียวกับท้ายเว็บ ไม่มีผู้ประสานงานและไม่มีช่องทางติดต่อ = ไม่แสดงกล่อง
  const ask = [
    site?.contact_phone && h('a', { href: `tel:${site.contact_phone.replace(/[^\d+]/g, '')}` }, icon('telephone-fill'), ` โทร. ${site.contact_phone}`),
    site?.contact_email && h('a', { href: `mailto:${site.contact_email}` }, icon('envelope-fill'), ` ${site.contact_email}`)].filter(Boolean);
  $('#askContact')?.append(...ask);
  if (ask.length && $('#askBox')) $('#askBox').hidden = false;
  // ช่องทางติดต่อต่อท้ายขั้นตอนสมัครในหน้าแรก
  const slot = { email: site?.contact_email && [icon('envelope-fill'), ' อีเมล: ', h('a', { href: `mailto:${site.contact_email}` }, site.contact_email)],
    phone: site?.contact_phone && [icon('telephone-fill'), ' โทรศัพท์: ', h('a', { href: `tel:${site.contact_phone.replace(/[^\d+]/g, '')}` }, site.contact_phone)] };
  document.querySelectorAll('[data-contact]').forEach((li) => { const v = slot[li.dataset.contact]; if (v) { li.append(...v); li.hidden = false; } });
  if ((slot.email || slot.phone) && $('#howContact')) $('#howContact').hidden = false;
  $('#copyLine')?.replaceChildren(`© ${year} ${brandOrg() || site?.copyrightOwner || brandName()} สงวนลิขสิทธิ์ตามพระราชบัญญัติลิขสิทธิ์ พ.ศ. 2537`);
  if (site?.poweredBy) ($('#foot .foot-bottom') ?? $('#foot'))?.append(h('p', { class: 'copy-line powered' }, site.poweredBy.url ? h('a', { href: site.poweredBy.url, rel: 'noopener', target: '_blank' }, site.poweredBy.text) : site.poweredBy.text));
  return { session, site };
}
