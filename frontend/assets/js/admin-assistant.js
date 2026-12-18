import { get, send } from './api.js';
import { h, icon } from './ui.js';

/**
 * ผู้ช่วย Admin: ปุ่มมุมล่างขวาทุกหน้า admin
 * ประวัติคุยเก็บในตัวแปรของแท็บนี้เท่านั้น ปิดแท็บแล้วหาย เพราะคำถามอาจมีข้อมูลผู้สมัครที่ไม่ควรค้างในเครื่อง
 */
// ข้อผิดพลาดที่กดลองใหม่ไปก็ไม่หาย จึงไม่แสดงปุ่มลองใหม่
const FINAL = ['ASSISTANT_OFF', 'ASSISTANT_NOT_READY', 'ASSISTANT_PAUSED', 'TOO_MANY_REQUESTS'];

// ตัวอย่างคำถามตามสิทธิ์ ให้เห็นว่าถามอะไรได้ ทั้งวิธีใช้และตัวเลขสรุป (แสดงไม่เกิน 4 ข้อ)
const EXAMPLES = [
  ['applicants.review', 'มีใบสมัครค้างตรวจเกิน 3 วันกี่ใบ'],
  ['catalog.manage', 'รุ่นไหนที่นั่งใกล้เต็มแล้ว'],
  ['chat.reply', 'มีแชตที่รอเจ้าหน้าที่ตอบกี่ห้อง'],
  ['settings.manage', 'ยังขาดอะไรก่อนเปิดรับสมัคร'],
  ['ai.manage', 'เครดิต AI เหลือพอใช้อีกกี่วัน'],
  ['applicants.view', 'วันนี้มีผู้สมัครใหม่กี่คน'],
  ['certificates.manage', 'ออกใบประกาศนียบัตรให้ทั้งรุ่นทำอย่างไร'],
  ['attendance.manage', 'เช็กอินผู้เข้าอบรมด้วย QR ทำอย่างไร'],
  ['applicants.review', 'ส่งเอกสารกลับให้ผู้สมัครแก้ไขทำอย่างไร'],
];

export async function mountAssistant(page, permissions = []) {
  // อ่านสถานะไม่ได้ (เน็ตสะดุด) ยังแสดงปุ่มไว้ ผู้ใช้กดแล้วจะเห็นข้อความจากเซิร์ฟเวอร์เอง
  const st = await get('/admin/assistant/state').catch(() => null);
  if (st && !st.enabled) return;
  const left = h('small', { class: 'asst-left' });
  const showLeft = (n) => { if (typeof n === 'number') left.textContent = `เหลือ ${n} คำถามวันนี้`; };
  showLeft(st?.remaining);
  const notice = !st ? null : !st.configured ? h('p', { class: 'asst-hint' }, 'ยังไม่ได้ตั้งค่า MiniMax ', st.setupHref ? h('a', { href: st.setupHref }, 'ตั้งค่า API key') : 'ติดต่อ Super Admin')
    : st.paused ? h('p', { class: 'asst-hint' }, 'ผู้ช่วยหยุดชั่วคราว เพราะใช้ token เดือนนี้ถึง 90% ของเพดาน') : null;
  const examples = EXAMPLES.filter(([perm]) => permissions.includes(perm)).slice(0, 4);
  const welcome = h('div', { class: 'asst-hint asst-welcome' },
    h('b', {}, 'มีอะไรให้ช่วยวันนี้'),
    h('p', {}, 'สอบถามขั้นตอนการใช้งานระบบ หรือขอดูตัวเลขสรุปล่าสุดได้ ผู้ช่วยตอบตามสิทธิ์ของบัญชีคุณ และพาไปยังหน้าที่เกี่ยวข้องให้'),
    ...(examples.length ? [h('small', {}, 'ตัวอย่างคำถาม'), h('div', { class: 'asst-examples' }, ...examples.map(([, q]) => h('button', { type: 'button', onclick: () => { if (busy) return; bubble('me', q); ask(q); } }, q)))] : []));
  const log = h('div', { class: 'asst-log', role: 'log', 'aria-live': 'polite' }, notice ?? welcome);
  const input = h('textarea', { class: 'input', rows: 1, maxlength: 500, placeholder: 'พิมพ์คำถามของคุณ', 'aria-label': 'คำถามถึงผู้ช่วย Admin' });
  const go = h('button', { class: 'btn btn-purple asst-send', type: 'submit', 'aria-label': 'ส่ง' }, icon('send-fill'));
  const form = h('form', { class: 'asst-form' }, input, go);
  const box = h('dialog', { class: 'asst', 'aria-label': 'ผู้ช่วย Admin' },
    h('header', {}, icon('stars'), h('strong', {}, 'ผู้ช่วย Admin', left), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'ปิด', onclick: () => hide() }, icon('x-lg'))),
    log, form);
  const fab = h('button', { class: 'asst-fab', type: 'button', 'aria-label': 'เปิดผู้ช่วย Admin', title: 'ผู้ช่วย Admin', onclick: () => open() }, icon('stars'));
  // ย่อเป็นแถบเล็กชิดขอบจอแทนการซ่อนหาย เพื่อไม่บังเนื้อหา แต่ยังเรียกกลับได้เสมอ จำค่าในเครื่องนี้
  const MIN_KEY = 'asstMinimized';
  const dock = h('div', { class: 'asst-dock' });
  const setMin = (on) => { dock.classList.toggle('min', on); try { if (on) localStorage.setItem(MIN_KEY, '1'); else localStorage.removeItem(MIN_KEY); } catch { /* ไม่มี storage ก็ใช้ได้ในหน้านี้ */ } };
  dock.append(fab,
    h('button', { class: 'asst-hide', type: 'button', 'aria-label': 'ย่อปุ่มผู้ช่วย Admin', title: 'ย่อปุ่ม', onclick: () => setMin(true) }, icon('x')),
    h('button', { class: 'asst-tab', type: 'button', 'aria-label': 'แสดงปุ่มผู้ช่วย Admin', title: 'ผู้ช่วย Admin', onclick: () => setMin(false) }, icon('stars')));
  try { if (localStorage.getItem(MIN_KEY)) dock.classList.add('min'); } catch { /* แสดงปุ่มตามปกติ */ }
  let busy = false;

  const bubble = (who, ...kids) => { const b = h('div', { class: `asst-msg ${who}` }, ...kids); log.append(b); log.scrollTop = log.scrollHeight; return b; };
  async function ask(question) {
    busy = true; go.disabled = true;
    const wait = bubble('bot', h('span', { class: 'spin' }), ' กำลังคิด…');
    try {
      const r = await send('POST', '/admin/assistant', { question, page });
      showLeft(r.remaining);
      wait.replaceChildren(h('p', {}, r.answer), ...(r.links.length ? [h('div', { class: 'asst-links' }, ...r.links.map((l) => h('a', { href: l.href }, l.label, icon('arrow-right-short'))))] : []));
    } catch (err) {
      // ข้อความจากเซิร์ฟเวอร์เป็นภาษาไทยที่บอกให้ลองใหม่แล้ว จึงแสดงตรงๆ พร้อมปุ่มถามซ้ำคำถามเดิม
      wait.classList.add('err');
      if (FINAL.includes(err.code)) { wait.replaceChildren(h('p', {}, err.message)); if (err.code === 'TOO_MANY_REQUESTS') showLeft(0); return; }
      wait.replaceChildren(h('p', {}, err.message), h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { if (busy) return; wait.remove(); ask(question); } }, 'ลองใหม่'));
    } finally { busy = false; go.disabled = false; log.scrollTop = log.scrollHeight; }
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q || busy) return;
    bubble('me', q); input.value = '';
    ask(q);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

  // มือถือ: คีย์บอร์ดทำให้เบราว์เซอร์เลื่อนหน้า แถบหัว (ปุ่มปิด) หลุดจอ จึงให้หน้าต่างพอดีกับพื้นที่เหนือคีย์บอร์ดเสมอ
  const vv = window.visualViewport;
  const mobile = () => innerWidth < 640;
  const fit = () => {
    const on = box.open && vv && mobile();
    box.style.top = on ? `${vv.offsetTop}px` : '';
    box.style.height = on ? `${vv.height}px` : '';
  };
  vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
  // มือถือเปิดเต็มจอ ผู้ใช้มักกดปุ่มย้อนกลับเพื่อปิด จึงเพิ่มประวัติหนึ่งขั้นให้ย้อนกลับแล้วปิดหน้าต่าง ไม่ออกจากหน้า
  function open() {
    if (box.open) return;
    box.show(); fit(); input.focus();
    if (mobile()) history.pushState({ asst: true }, '');
  }
  function hide() {
    if (!box.open) return;
    if (history.state?.asst) history.back(); else box.close();
  }
  addEventListener('popstate', () => { if (box.open) box.close(); });
  box.addEventListener('close', fit);
  document.body.append(dock, box);
}
