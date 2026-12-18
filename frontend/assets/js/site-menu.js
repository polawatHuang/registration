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

// หน้าที่มีภาพปก: แถบดาวน์โหลดและเมนูซ้อนโปร่งบนภาพ ความสูงแถบต่างกันตามโลโก้และขอบจอมือถือ จึงวัดจริงใส่ --top-h
// ให้ภาพเลื่อนขึ้นไปใต้แถบพอดี เลื่อนพ้นภาพแล้วเมนูกลับเป็นสีทึบให้อ่านออกบนเนื้อหา (ไม่มีสคริปต์ = เรียงต่อกันแบบเดิม)
const cover = document.querySelector('.page-cover');
if (head && cover && !document.body.classList.contains('has-cover')) {
  const bar = document.querySelector('.dl-bar');
  const measure = () => document.body.style.setProperty('--top-h', `${(bar?.offsetHeight ?? 0) + head.offsetHeight}px`);
  const ro = new ResizeObserver(measure);
  [head, bar].filter(Boolean).forEach((el) => ro.observe(el));
  measure();
  document.body.classList.add('has-cover');
  const solid = () => head.classList.toggle('solid', cover.getBoundingClientRect().bottom <= head.offsetHeight);
  addEventListener('scroll', solid, { passive: true });
  solid();
}
