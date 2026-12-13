// ปุ่ม ☰ ของเมนูบน แยกจาก shell.js เพื่อให้หน้าที่ไม่มีสคริปต์อื่น (เช่น 404) เปิดเมนูบนมือถือได้ และทำงานก่อนรอ API
const head = document.querySelector('.site-head');
const btn = head?.querySelector('.menu-toggle');
if (btn && !btn.dataset.ready) {
  btn.dataset.ready = '1';
  const set = (open) => { head.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(btn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && head.classList.contains('open')) { set(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (!head.contains(e.target)) set(false); });
  // กว้างขึ้นจนเมนูแสดงเต็ม ต้องไม่ค้างสถานะเปิดไว้
  matchMedia('(min-width: 1100px)').addEventListener('change', (m) => { if (m.matches) set(false); });
}
