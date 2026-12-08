/** สร้าง element โดยข้อมูลเป็น text เสมอ (ไม่ใช้ innerHTML) จึงไม่มีช่อง XSS */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && !k.startsWith('aria') && k !== 'list' && k !== 'form') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
export const icon = (name) => h('i', { class: `bi bi-${name}`, 'aria-hidden': 'true' });
export const $ = (s, root = document) => root.querySelector(s);
// เซิร์ฟเวอร์เติมชื่อแบรนด์ไว้ใน <meta name="application-name"> ทุกหน้า อ่านได้ทันทีโดยไม่ต้องรอ API
const brandMeta = () => document.querySelector('meta[name="application-name"]');
export const brandName = () => brandMeta()?.content || '';
export const brandOrg = () => brandMeta()?.dataset.org || '';
/** โลโก้ที่อัปโหลด หรือชื่อเว็บเป็นตัวอักษร (ระบบเดิมมีใบไม้ต่อท้าย) */
export const brandMark = () => {
  const d = brandMeta()?.dataset ?? {};
  if (d.logo) return [h('img', { class: 'brand-logo', src: d.logo, alt: brandName() })];
  return [brandName(), d.leaf ? h('img', { src: '/assets/images/leaf.svg', alt: '' }) : null];
};
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

export function toast(message, type = 'ok') {
  let box = $('.toasts');
  if (!box) document.body.append(box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const t = h('div', { class: `toast ${type}` }, icon(type === 'error' ? 'exclamation-triangle-fill' : 'check-circle-fill'), message);
  box.append(t);
  setTimeout(() => t.remove(), type === 'error' ? 7000 : 4000);
}
const opt = (o) => new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', ...o });
const D = opt({ day: 'numeric', month: 'short', year: 'numeric' });
const DT = opt({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const T = opt({ hour: '2-digit', minute: '2-digit' });
export const fmtDate = (v) => D.format(new Date(v));
export const fmtDateTime = (v) => DT.format(new Date(v));
export const fmtTime = (v) => T.format(new Date(v));
export const fmtRange = (a, b) => (fmtDate(a) === fmtDate(b) ? fmtDate(a) : `${fmtDate(a)} – ${fmtDate(b)}`);
export const num = (n) => Number(n).toLocaleString('th-TH');
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** สวิตช์ภาพประกอบธีมเกษตรจากหน้าแบรนด์ เซิร์ฟเวอร์ใส่ class ไว้ที่ body ตั้งแต่ส่งหน้า */
export const agri = () => !document.body.classList.contains('no-agri');

export async function busy(btn, fn) {
  const old = [...btn.childNodes];
  btn.disabled = true;
  btn.replaceChildren(h('span', { class: 'spin', 'aria-hidden': 'true' }), 'กำลังดำเนินการ…');
  try { return await fn(); } finally { btn.disabled = false; btn.replaceChildren(...old); }
}
export function confirmDialog({ title, text, confirm = 'ยืนยัน', danger = false, reason = false, placeholder = 'ระบุเหตุผล (ผู้สมัครจะเห็นข้อความนี้)' }) {
  return new Promise((resolve) => {
    const input = reason && h('textarea', { rows: 3, maxLength: 500, required: true, class: 'input', placeholder, 'aria-label': 'เหตุผล' });
    const d = h('dialog', { onclose: () => { d.remove(); resolve(d.returnValue === 'ok' ? (reason ? input.value.trim() : true) : null); } },
      h('form', { method: 'dialog', class: 'dialog-form', onsubmit: (e) => { if (reason && e.submitter?.value === 'ok' && !input.value.trim()) { e.preventDefault(); input.focus(); } } },
        h('h3', {}, title), text && h('p', { class: 'muted' }, text), input,
        h('div', { class: 'dialog-actions' }, h('button', { class: 'btn', value: '', formNoValidate: true }, 'ยกเลิก'), h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-green'}`, value: 'ok' }, confirm))));
    document.body.append(d);
    d.showModal();
  });
}
/** โหลดไลบรารีใหญ่เมื่อใช้จริง หน้าเว็บไม่ต้องรอ */
const scripts = new Map();
export function loadScript(src) {
  if (!scripts.has(src)) scripts.set(src, new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => { scripts.delete(src); reject(new Error('โหลดส่วนประกอบไม่สำเร็จ')); }; document.head.append(s); }));
  return scripts.get(src);
}
export const loadChart = () => loadScript('/assets/vendor/chart.umd.js').then(() => window.Chart);
