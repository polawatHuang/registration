import { h } from './ui.js';

const day = new Intl.DateTimeFormat('th-TH', { day: 'numeric', timeZone: 'Asia/Bangkok' });
const month = new Intl.DateTimeFormat('th-TH', { month: 'short', timeZone: 'Asia/Bangkok' });
const seats = (x) => h('span', { class: `badge ${x.seatsLeft === 0 ? 'bad' : 'ok'}` }, x.seatsLeft === null ? 'เปิดรับ' : x.seatsLeft ? `เหลือ ${x.seatsLeft} ที่` : 'เต็ม');

/** แถวรุ่นที่เปิดรับ ใช้ร่วมกันหน้าแรก หน้าฟอร์ม และพื้นที่ของฉัน หน้าตาเดียวกันทุกที่ */
export function scheduleRow(x, props) {
  return h(props.href ? 'a' : 'button', { class: 'openrow', ...(props.href ? {} : { type: 'button' }), ...props },
    h('span', { class: 'cal' }, h('b', {}, day.format(new Date(x.startsAt))), month.format(new Date(x.startsAt))),
    h('span', {}, h('b', {}, `${x.name} · ${x.universityName}`), h('small', {}, x.courseName)), seats(x));
}

/** ให้ Google รู้จักกำหนดการจริงจากฐานข้อมูล ลิงก์สมัครชี้หน้าฟอร์ม */
export function scheduleLd(list) {
  const apply = `${location.origin}/apply.html`;
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': list.map((x) => ({ '@type': 'EducationEvent', name: `${x.courseName} ${x.name}`, startDate: x.startsAt, endDate: x.endsAt, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', inLanguage: 'th', url: apply, location: { '@type': 'Place', name: x.location || x.universityName, address: { '@type': 'PostalAddress', addressCountry: 'TH' } }, organizer: { '@type': 'Organization', name: x.universityName }, offers: { '@type': 'Offer', url: apply, availability: x.seatsLeft === 0 ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' } })) }).replace(/</g, '\\u003c');
  document.head.append(ld);
}
