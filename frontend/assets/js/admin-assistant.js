import { send } from './api.js';
import { h, icon } from './ui.js';

/**
 * ผู้ช่วย Admin: ปุ่มมุมล่างขวาทุกหน้า admin
 * ประวัติคุยเก็บในตัวแปรของแท็บนี้เท่านั้น ปิดแท็บแล้วหาย เพราะคำถามอาจมีข้อมูลผู้สมัครที่ไม่ควรค้างในเครื่อง
 */
export function mountAssistant(page) {
  const log = h('div', { class: 'asst-log', role: 'log', 'aria-live': 'polite' },
    h('p', { class: 'asst-hint' }, 'ถามได้ว่าต้องไปหน้าไหน หรือทำอย่างไร เช่น "ออกใบประกาศยังไง"'));
  const input = h('textarea', { class: 'input', rows: 1, maxlength: 500, placeholder: 'พิมพ์คำถาม', 'aria-label': 'คำถามถึงผู้ช่วย Admin' });
  const go = h('button', { class: 'btn btn-purple asst-send', type: 'submit', 'aria-label': 'ส่ง' }, icon('send-fill'));
  const form = h('form', { class: 'asst-form' }, input, go);
  const box = h('dialog', { class: 'asst', 'aria-label': 'ผู้ช่วย Admin' },
    h('header', {}, icon('stars'), h('strong', {}, 'ผู้ช่วย Admin'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'ปิด', onclick: () => box.close() }, icon('x-lg'))),
    log, form);
  const fab = h('button', { class: 'asst-fab', type: 'button', 'aria-label': 'เปิดผู้ช่วย Admin', title: 'ผู้ช่วย Admin', onclick: () => { box.show(); input.focus(); } }, icon('stars'));
  let busy = false;

  const bubble = (who, ...kids) => { const b = h('div', { class: `asst-msg ${who}` }, ...kids); log.append(b); log.scrollTop = log.scrollHeight; return b; };
  async function ask(question) {
    busy = true; go.disabled = true;
    const wait = bubble('bot', h('span', { class: 'spin' }), ' กำลังคิด…');
    try {
      const r = await send('POST', '/admin/assistant', { question, page });
      wait.replaceChildren(h('p', {}, r.answer), ...(r.links.length ? [h('div', { class: 'asst-links' }, ...r.links.map((l) => h('a', { href: l.href }, l.label, icon('arrow-right-short'))))] : []));
    } catch (err) {
      // ข้อความจากเซิร์ฟเวอร์เป็นภาษาไทยที่บอกให้ลองใหม่แล้ว จึงแสดงตรงๆ พร้อมปุ่มถามซ้ำคำถามเดิม
      wait.classList.add('err');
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
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') box.close(); });
  document.body.append(fab, box);
}
