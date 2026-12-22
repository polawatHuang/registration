/**
 * แทนที่ token แบรนด์ในไฟล์หน้าเว็บ ไม่แตะฐานข้อมูล จึงใช้ในการทดสอบหน้าเว็บได้ตรง ๆ
 * token: {{brand.name}} {{brand.fullName}} {{brand.org}} {{app.url}} …
 * {{html.mark}} คือ markup ที่ประกอบจากค่าที่ escape แล้วเท่านั้น (โลโก้ หรือชื่อ + ใบไม้)
 * {{ld.faq}} คือรายการ FAQPage ใน JSON-LD (มีจุลภาคนำหน้า) ว่างเมื่อไม่มีคำถาม
 */
const TOKEN = /\{\{(brand|app|html|ld|page)\.(\w+)\}\}/g;
const LD = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g;
export const BRAND_TYPES = { '.html': 'html', '.xml': 'xml', '.txt': 'text', '.webmanifest': 'json' };

const html = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// ค่าใน JSON-LD ต้องไม่ปิดแท็ก <script> ได้ จึงแปลง < > & เป็น \u เสมอ
const json = (v) => JSON.stringify(String(v)).slice(1, -1).replace(/[<>&]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** โลโก้ที่อัปโหลด หรือชื่อเว็บเป็นตัวอักษร (ระบบเดิมมีใบไม้ต่อท้าย) ไม่มีภาพแตกเมื่อไม่มีโลโก้ */
export function brandMark(brand) {
  if (brand.logoUrl) return `<img class="brand-logo" src="${html(brand.logoUrl)}" alt="${html(brand.name)}">`;
  return `${html(brand.name)}${brand.leaf ? ' <img src="/assets/images/leaf.svg" alt="">' : ''}`;
}

/** ภาพโลโก้หน่วยงานร่วมของลูกค้าเจ้าเดิม แสดงเฉพาะระบบเดิมที่ยังไม่อัปโหลดโลโก้ ระบบอื่นไม่เห็นชื่อหน่วยงานของเจ้าเดิม */
const partners = (brand) => (brand.legacy && !brand.logoUrl ? '<img class="logos" src="/assets/images/logos-temp.png" width="212" height="72" alt="กรมวิชาการเกษตร และ CO-OP Cyber Brain Foundation 2013">' : '');

// ภาพและข้อความธีมเกษตรตัดออกตั้งแต่เซิร์ฟเวอร์ เบราว์เซอร์จึงไม่โหลดภาพแล้วซ่อนทีหลัง
const AGRI = /<!-- agri -->([\s\S]*?)(?:<!-- else -->([\s\S]*?))?<!-- \/agri -->/g;
const agriBlocks = (text, on) => text.replace(AGRI, (_m, yes, no = '') => (on ? yes : no));

/** ข้อความใต้หัวข้อ ซ่อนทั้งบรรทัดเมื่อว่าง เพื่อไม่ให้เหลือกรอบเปล่า */
const heroText = (brand) => (brand.heroText ? `<p class="course">${html(brand.heroText)}</p>` : '');
/** คำถามที่พบบ่อยใช้ details/summary ทำงานได้แม้ JavaScript ยังไม่โหลด และ Google อ่านเนื้อหาได้ */
const faqItems = (brand) => (brand.faq ?? []).map((f) => `<details class="faq"><summary>${html(f.q)}</summary><p>${html(f.a)}</p></details>`).join('');
const faq = (brand) => (brand.faq?.length ? `<section aria-labelledby="faqTitle"><h2 id="faqTitle">คำถามที่พบบ่อย</h2>${faqItems(brand)}</section>` : '');
// Google ไม่ยอมรับ FAQPage ที่ไม่มีคำถาม จึงตัดทั้งรายการออก
const ldFaq = (brand, appUrl, path) => (brand.faq?.length
  ? `,${JSON.stringify({ '@type': 'FAQPage', '@id': `${appUrl}${path}#faq`, mainEntity: brand.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }).replace(/[<>&]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}`
  : '');

/**
 * เมนูบนของผู้สมัคร ทุกหน้าใช้ชุดเดียวกัน เซิร์ฟเวอร์แทรกให้เพื่อให้แก้ที่เดียวและเห็นเมนูได้แม้ JavaScript ยังไม่โหลด
 * หน้าเนื้อหาอื่นของเว็บไซต์โครงการจะเพิ่มเข้ามาเมื่อมีเนื้อหา (ชุดติดตั้งใหม่จึงไม่มีลิงก์ไปหน้าว่าง)
 */
export const CONTENT_PAGES = [
  { key: 'about', path: '/about.html', label: 'รู้จักมูลนิธิ', en: 'ABOUT US' },
  { key: 'course', path: '/course.html', label: 'หลักสูตรอบรม', en: 'TRAINING COURSE' },
  { key: 'steps', path: '/steps.html', label: 'ขั้นตอนการสมัคร', en: 'HOW TO APPLY' },
  { key: 'network', path: '/network.html', label: 'เครือข่ายการจัดอบรม', en: 'TRAINING NETWORK' },
];
/** หน้าเนื้อหาที่มีหมวดแสดงอย่างน้อย 1 หมวด หน้าอื่นไม่อยู่ในเมนู sitemap และเปิดตรงได้ 404 */
export const livePages = (brand, site) => CONTENT_PAGES.filter((p) => pageSections(brand, site, p.key) !== '');
const siteMenu = (brand, site) => [{ path: '/', label: 'หน้าแรก', en: 'HOME' }, ...livePages(brand, site)];
// จอกว้างมีคำอธิบายนำหน้า ปุ่มจึงเหลือคำว่า "ดาวน์โหลด" (ไม่ซ้ำข้อความ) จอแคบซ่อนคำอธิบาย ปุ่มแสดงข้อความเต็ม
// แถบดาวน์โหลดแสดงเมื่อมีเอกสารอย่างน้อย 1 ไฟล์ ไม่มีไฟล์ไม่มีแถบ (และ /downloads.html เป็น 404)
const dlBar = (site, current) => (site?.documents?.length && current !== '/downloads.html'
  ? '<div class="dl-bar"><span class="dl-label" aria-hidden="true">เอกสารประกอบการอบรมพร้อมให้ดาวน์โหลดแล้ว</span>'
    + '<a class="dl-btn" href="/downloads.html" aria-label="ดาวน์โหลดเอกสารการอบรม"><i class="bi bi-download" aria-hidden="true"></i> ดาวน์โหลด<span class="dl-more"> เอกสารการอบรม</span></a></div>' : '');
// โลโก้บนแถบเมนู: โลโก้ที่อัปโหลด > โลโก้หน่วยงานร่วมของระบบเดิม > ชื่อเว็บเป็นตัวอักษร
// โลโก้หน่วยงานของมูลนิธิตามแบบของลูกค้า ใช้เมื่อยังไม่ได้อัปโหลดโลโก้ และเป็นระบบเดิมหรือเครื่องที่ใส่เนื้อหาของมูลนิธิแล้ว (site.foundation)
// ลูกค้ารายอื่นไม่มีทั้งสองอย่าง จึงเห็นชื่อแบรนด์ของตัวเอง
const orgLogos = '<span class="org-logos"><span class="ol-coop"><img src="/assets/images/logo-coop.webp" width="201" height="96" alt="CO-OP Cyber Brain Foundation 2013"></span>'
  + '<i class="ol-sep" aria-hidden="true"></i><img class="ol-doa" src="/assets/images/logo-doa-official.webp" width="160" height="160" alt="กรมวิชาการเกษตร">'
  + '<span class="ol-name" aria-hidden="true">กรมวิชาการเกษตร<small lang="en">Department of Agriculture</small></span></span>';
const headLogo = (brand, site) => (brand.logoUrl || !(brand.legacy || site?.foundation) ? brandMark(brand) : orgLogos);
const siteHeader = (brand, current, site) => `${dlBar(site, current)}<header class="site-head"><a class="mini" href="/" aria-label="หน้าแรก ${html(brand.name)}">${headLogo(brand, site)}</a>`
  + `<nav class="site-nav" id="siteNav" aria-label="เมนูหลัก">${siteMenu(brand, site).map((m) => `<a href="${m.path}"${m.path === current ? ' aria-current="page"' : ''}>${html(m.label)}<small lang="en" aria-hidden="true">${m.en}</small></a>`).join('')}</nav>`
  + '<div class="head-actions"><a class="btn btn-login" id="loginBtn" href="/me.html"><i class="bi bi-person-fill" aria-hidden="true"></i> เข้าสู่ระบบ</a>'
  + '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="siteNav"><i class="bi bi-list" aria-hidden="true"></i><span class="sr">เมนู</span></button></div></header>';
// ช่องติดต่อและบรรทัดลิขสิทธิ์มาจากหน้าตั้งค่า/ข้อกฎหมายซึ่งเปลี่ยนได้โดยไม่เปลี่ยนแบรนด์ จึงให้ shell.js เติม ไม่เก็บในแคชหน้า
// ชื่อและที่อยู่หน่วยงานมาจากเนื้อหาเว็บ (หน้า "ท้ายเว็บ")
const footOrg = (site) => {
  const f = site?.pages?.footer?.sections.footer;
  if (!f?.visible || !(f.org || f.address)) return '';
  return `<div class="foot-org">${f.org ? `<b>${html(f.org)}</b>` : ''}${f.address ? `<p class="pl"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i><span>${html(f.address)}</span></p>` : ''}</div>`;
};
// ผู้ประสานงานมาจากหมวดท้ายเว็บ (แก้ที่เดียว) ใช้ทั้งท้ายเว็บและกล่องสอบถามในหน้าหลักสูตร
const footerOf = (site) => { const f = site?.pages?.footer?.sections.footer; return f?.visible ? f : null; };
const footCoord = (site) => { const c = footerOf(site)?.coordinator; return c ? `<p class="foot-coord"><i class="bi bi-person-fill" aria-hidden="true"></i> ผู้ประสานงาน: ${html(c)}</p>` : ''; };
/**
 * กล่อง "สอบถามข้อมูลเพิ่มเติม" ท้ายหน้าหลักสูตร: ผู้ประสานงานเรนเดอร์จากเซิร์ฟเวอร์ ส่วนโทรศัพท์/อีเมลมาจากหน้าตั้งค่า shell.js เติมให้
 * (ไม่เก็บในแคชหน้า เปลี่ยนเบอร์แล้วเห็นทันที) ไม่มีผู้ประสานงานกล่องซ่อนไว้ก่อน shell.js เปิดเมื่อมีช่องทางติดต่อ จึงไม่มีกล่องเปล่า
 */
const askBox = (site) => {
  const f = footerOf(site);
  const who = f?.coordinator ? `<p class="ask-who"><b>${html(f.coordinator)}</b>${f.org ? ` (${html(f.org)})` : ''}</p>` : '';
  return `<aside class="ask-box" id="askBox" aria-labelledby="askTitle"${who ? '' : ' hidden'}><h2 id="askTitle"><i class="bi bi-chat-dots-fill" aria-hidden="true"></i> สอบถามข้อมูลเพิ่มเติม</h2>${who}<p class="ask-contact" id="askContact"></p></aside>`;
};
const footCol = (title, links) => `<nav class="foot-col" aria-label="${title}"><h2>${title}</h2>${links}</nav>`;
// ท้ายเว็บแบ่งคอลัมน์: หน่วยงาน · เมนูเว็บ · สำหรับผู้สมัคร · ติดต่อ แถวล่างเป็นข้อกฎหมายและลิขสิทธิ์ จอเล็กเรียงลงมา
const siteFooter = (brand, site) => '<footer class="foot" id="foot"><div class="foot-in">'
  + `<div class="foot-brand"><a class="foot-logo" href="/" aria-label="หน้าแรก ${html(brand.name)}">${headLogo(brand, site)}</a>${footOrg(site)}</div>`
  + footCol('เมนู', siteMenu(brand, site).map((m) => `<a href="${m.path}">${html(m.label)}</a>`).join(''))
  + footCol('สำหรับผู้สมัคร', '<a href="/apply.html">สมัครอบรม</a><a href="/tracking.html">ติดตามสถานะ</a><a href="/me.html">พื้นที่ของฉัน</a>'
    + (site?.documents?.length ? '<a href="/downloads.html">ดาวน์โหลดเอกสาร</a>' : ''))
  + `<div class="foot-col foot-contact"><h2>ติดต่อเรา</h2>${footCoord(site)}<nav aria-label="ติดต่อ" id="footContact"></nav>`
  + '<a class="foot-cta" href="/apply.html"><i class="bi bi-pencil-square" aria-hidden="true"></i> สมัครเข้ารับการอบรม<i class="bi bi-chevron-right" aria-hidden="true"></i></a></div>'
  + '</div><div class="foot-bottom"><nav aria-label="ข้อกฎหมาย"><a href="/privacy.html">ประกาศความเป็นส่วนตัว</a><a href="/policy.html">เงื่อนไขการใช้งานและนโยบายเว็บไซต์</a><a href="/policy.html#cookies">คุกกี้</a><a href="/policy.html#copyright">ลิขสิทธิ์</a></nav>'
  + '<p class="copy-line" id="copyLine"></p></div></footer>';

// ---------- หน้าแรกจากเนื้อหาเว็บ ----------
// หน้าที่ยังไม่เคยบันทึกเนื้อหา ใช้หัวข้อ/ข้อความจากแบรนด์ หน้าตาเหมือนก่อนมีเว็บไซต์โครงการทุกตัวอักษร
const PAGE_OF = { '/': 'home', ...Object.fromEntries(CONTENT_PAGES.map((p) => [p.path, p.key])) };
const pageOf = (site, path) => site?.pages?.[PAGE_OF[path]];
/** ภาพเนื้อหาเว็บพร้อม width/height จากตาราง (หน้าไม่กระโดดตอนโหลด) ภาพที่ถูกลบไปแล้วข้ามไปเงียบ ๆ ไม่มีภาพแตก */
const siteImg = (site, im, cls, extra = '') => {
  const a = im && site?.assets?.[im.file];
  return a ? `<img${cls ? ` class="${cls}"` : ''} src="/site/${html(im.file)}" width="${a.width}" height="${a.height}" alt="${html(im.alt)}"${extra}>` : '';
};
/**
 * แบนเนอร์สลับภาพ: ภาพแรกโหลดทันที ภาพอื่น lazy (ซ่อนด้วย display:none จึงไม่โหลดจนถึงคิว)
 * จุดเลือกภาพเป็นปุ่มจริง กดด้วยคีย์บอร์ดได้ home.js ทำให้สลับเอง
 */
const banner = (site, images) => {
  const list = images.filter((im) => site?.assets?.[im.file]);
  if (!list.length) return '';
  const slides = list.map((im, i) => siteImg(site, im, i ? 'slide' : 'slide is-on', i ? ' loading="lazy"' : ' fetchpriority="high"')).join('');
  const dots = list.length > 1 ? `<div class="dots">${list.map((_x, i) => `<button type="button" class="dot" aria-label="แสดงภาพที่ ${i + 1}"${i ? '' : ' aria-current="true"'}></button>`).join('')}</div>` : '';
  return `<div class="banner" data-count="${list.length}"><div class="slides">${slides}</div>${dots}</div>`;
};
const homeHero = (brand, home, site) => {
  const hero = home?.sections.hero;
  const title = hero?.title || brand.heroTitle;
  if (hero && !hero.visible) return `<h1 class="sr">${html(title)}</h1>`;
  const cta = `<p class="cta"><a class="btn btn-green btn-lg" href="/apply.html"><i class="bi bi-pencil-square" aria-hidden="true"></i> ${html(hero?.button || 'สมัครเข้ารับการอบรม')}<i class="bi bi-chevron-right cta-arrow" aria-hidden="true"></i></a></p>`;
  const pics = banner(site, hero?.images ?? []);
  if (!hero?.title && !pics) return `${partners(brand)}<h1>${brandMark(brand)}<span class="sr"> ${html(title)}</span></h1><p class="sub">${html(brand.fullName)}</p>${heroText(brand)}${cta}`;
  // หัวข้อและปุ่มอยู่ใต้ภาพเสมอ ไม่ทับภาพ จึงอ่านได้ทุกขนาดจอและภาพที่มีตัวอักษรในตัวไม่ถูกบัง ไม่มีภาพใช้พื้นสีธีม
  const text = hero?.text ? `<p class="course">${html(hero.text)}</p>` : '';
  // มีภาพแบนเนอร์: ตามแบบของลูกค้า หัวข้ออยู่ในภาพแล้ว จึงเก็บเป็นตัวอักษรสำหรับโปรแกรมอ่านหน้าจอและ Google
  // ปุ่มสมัครวางคร่อมขอบล่างของภาพ (ภาพไม่มีตัวอักษรตรงขอบล่างกลาง)
  if (pics) return `<div class="hero has-banner">${pics}<div class="hero-body"><h1 class="hero-title sr">${html(title)}</h1>${hero?.text ? `<p class="sr">${html(hero.text)}</p>` : ''}${cta}</div></div>`;
  return `<div class="hero hero-plain"><div class="hero-body">${partners(brand)}<p class="hero-mark">${brandMark(brand)}</p><h1 class="hero-title">${html(title)}</h1>${text}${cta}</div></div>`;
};
const homePath = (home, site) => {
  const p = home?.sections.path;
  if (!p?.visible || !(p.title || p.cards.length || p.foundationText || p.logos.length)) return '';
  const head = `${p.title ? `<h2>${html(p.title)}</h2>` : ''}${p.intro ? `<p class="pl">${html(p.intro)}</p>` : ''}${p.subtitle ? `<h3>${html(p.subtitle)}</h3>` : ''}`;
  const copy = p.foundationText
    ? `<div class="home-foundation-copy">${p.foundationText.split(/\n\s*\n/).map((text, i) => P(text, i ? 'pl' : 'home-foundation-lead pl')).join('')}</div>`
    : '';
  const logos = p.logos.filter((im) => site?.assets?.[im.file]);
  const logoRow = logos.length
    ? `<ul class="home-partner-logos" aria-label="หน่วยงานเครือข่าย">${logos.map((im) => `<li>${siteImg(site, im, '', ' loading="lazy"')}</li>`).join('')}</ul>`
    : '';
  const foundation = copy || logoRow ? `<div class="home-foundation">${copy}${logoRow}</div>` : '';
  const hasFoundationContent = Boolean(p.foundationText || p.logos.length);
  const schedule = hasFoundationContent ? homeSchedule(home, site, true) : '';
  const cards = p.cards.length ? `<ol class="cards">${p.cards.map((c) => `<li>${siteImg(site, c.image, '', ' loading="lazy"')}<div><h4>${html(c.title)}</h4>${c.text ? `<p class="pl">${html(c.text)}</p>` : ''}</div></li>`).join('')}</ol>` : '';
  return `<section class="path">${head}${foundation}${schedule}${cards}</section>`;
};
// โปสเตอร์ตัวอักษรเล็ก กดแล้วเปิดภาพเต็มในแท็บใหม่ให้ซูมอ่านบนมือถือได้ ไม่มีภาพไม่แสดงหมวด (ไม่มีหัวข้อค้าง)
const homeSchedule = (home, site, insidePath = false) => {
  const x = home?.sections.schedule;
  const path = home?.sections.path;
  if (!insidePath && path?.visible && (path.foundationText || path.logos.length)) return '';
  const images = x?.visible ? (x.images.length ? x.images : x.image ? [x.image] : []) : [];
  const posters = images.map((im) => {
    const pic = siteImg(site, im, '', ' loading="lazy"');
    return pic ? `<a class="poster" href="/site/${html(im.file)}" target="_blank" rel="noopener">${pic}</a>` : '';
  }).filter(Boolean);
  if (!posters.length) return '';
  const content = posters.length > 1 ? `<div class="poster-grid">${posters.join('')}</div>` : posters[0];
  return `<section class="schedule" aria-labelledby="scheduleTitle"><h2 id="scheduleTitle">${html(x.title || 'กำหนดการอบรม')}</h2>${content}</section>`;
};
// ข้อความ "ยังไม่เปิดรับสมัคร" อยู่ใน HTML ตั้งแต่แรก home.js ซ่อนเมื่อมีรุ่นจริง
const homeSessions = (home) => {
  const x = home?.sections.sessions;
  if (x && !x.visible) return '';
  return `<section aria-labelledby="openTitle" id="openBox"><h2 id="openTitle">${html(x?.title || 'รุ่นที่เปิดรับสมัคร')}</h2>${x?.fee ? `<p class="fee pl">${html(x.fee)}</p>` : ''}<p class="muted" id="openEmpty">ยังไม่เปิดรับสมัคร ติดตามได้ทาง LINE</p><div id="openList" class="open-list"></div></section>`;
};
// ผู้ประสานงานจากหมวดท้ายเว็บ อีเมล/โทรศัพท์จากหน้าตั้งค่า shell.js เติมที่ [data-contact]
// (ค่าชุดเดียวกับท้ายเว็บและกล่องในหน้าหลักสูตร) ไม่มีผู้ประสานงานกล่องซ่อนไว้ก่อน shell.js เปิดเมื่อมีช่องทางติดต่อ
const howContact = (site) => {
  const c = footerOf(site)?.coordinator;
  return `<section class="how-contact" id="howContact" aria-labelledby="contactTitle"${c ? '' : ' hidden'}><h2 id="contactTitle">ช่องทางติดต่อสอบถาม</h2><ul><li data-contact="email" hidden></li>`
    + `${c ? `<li><i class="bi bi-person-fill" aria-hidden="true"></i> ติดต่อ: ${html(c)}</li>` : ''}<li data-contact="phone" hidden></li></ul></section>`;
};
// ---------- เอกสารดาวน์โหลด ----------
const size = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(0.1, n / 1024).toFixed(1)} KB`);
const downloadList = (site) => `<ul class="docs">${(site?.documents ?? []).map((d) => `<li><a href="/site/docs/${d.id}" download><i class="bi bi-file-earmark-pdf" aria-hidden="true"></i><span>${html(d.title)}</span><small>PDF · ${size(d.sizeBytes)}</small></a></li>`).join('')}</ul>`;

// ---------- หน้าเนื้อหา (รู้จักมูลนิธิ หลักสูตร ขั้นตอน เครือข่าย) ----------
// แต่ละหมวดคือรายการช่องที่แสดงตามลำดับ หัวข้อหมวดเป็น h2 หมวดที่ไม่มีเนื้อหานอกจากหัวข้อไม่แสดง (ไม่มีหัวข้อค้าง)
const P = (v, cls = 'pl') => (v ? `<p class="${cls}">${html(v)}</p>` : '');
const paragraphs = (v, cls = 'pl') => v.split(/\n\s*\n/).map((text) => P(text, cls)).join('');
const hrs = (n) => String(Math.round(n * 10) / 10);
const gallery = (site, list) => { const x = list.map((im) => siteImg(site, im, '', ' loading="lazy"')).join(''); return x ? `<div class="gallery">${x}</div>` : ''; };
const figure = (site, im) => { const x = siteImg(site, im, '', ' loading="lazy"'); return x ? `<figure class="fig">${x}</figure>` : ''; };
const topicsTable = (title, rows) => (rows.length
  ? `<div class="table-wrap" role="region" aria-label="${html(title || 'หัวข้ออบรม')}" tabindex="0"><table class="topics"><caption>${html(title || 'หัวข้ออบรม')}</caption>`
    + '<thead><tr><th scope="col">หัวข้อ</th><th scope="col">วิทยากร</th><th scope="col">จำนวนบท</th></tr></thead>'
    + `<tbody>${rows.map((x) => `<tr><td>${html(x.topic)}</td><td>${html(x.speaker)}</td><td class="num">${hrs(x.hours)}</td></tr>`).join('')}</tbody>`
    + `<tfoot><tr><th scope="row" colspan="2">รวม</th><td class="num">${hrs(rows.reduce((a, x) => a + x.hours, 0))}</td></tr></tfoot></table></div>`
  : '');
// หมายเหตุเป็นแถบเหลืองแยกจากคำอธิบาย เพื่อให้เงื่อนไขที่ต้องทำ (เช่น Pre-test) เด่นกว่าข้อความทั่วไป
const stepBody = (i) => `<h3>${html(i.title)}</h3>${P(i.text)}${P(i.note, 'note pl')}`;
// หัวข้อตัวหนา + คำอธิบาย (ทำไมต้องอบรม โครงสร้างหลักสูตร) เป็นตัวอักษรทั้งหมด Google และโปรแกรมอ่านหน้าจออ่านได้
const facts = (items) => (items.length ? `<ul class="facts">${items.map((x) => `<li><h3>${html(x.title)}</h3>${P(x.text)}</li>`).join('')}</ul>` : '');
const titled = (items) => (items.length ? `<ol class="items">${items.map((x) => `<li><h3>${html(x.title)}</h3>${P(x.text)}</li>`).join('')}</ol>` : '');
const networkLogos = (site, items) => (items.length ? `<ul class="network-logos">${items.map((x) => `<li>${siteImg(site, x.logo, 'logo', ' loading="lazy"')}<h3>${html(x.name)}</h3></li>`).join('')}</ul>` : '');
// แต่ละหมวด: [หัวข้อ h2, เนื้อหา] เนื้อหาว่าง = ไม่แสดงหมวด
const SECTIONS = {
  about: {
    intro: (x, site) => [x.name, P(x.nameEn, 'en') + P(x.motto, 'motto') + figure(site, x.image) + paragraphs(x.text)],
    vision: (x) => [x.title, P(x.text)],
    mission: (x) => [x.title, titled(x.items)],
    goal: (x) => [x.title, P(x.text)],
  },
  course: {
    intro: (x) => [x.title, P(x.tagline, 'lead pl') + P(x.org, 'org') + P(x.text)],
    why: (x) => [x.title, P(x.subtitle, 'lead pl') + facts(x.items)],
    highlights: (x) => [x.title, x.items.length ? `<ul class="ticks">${x.items.map((i) => (i.title ? `<li><strong>${html(i.title)}</strong> <span class="pl">${html(i.text)}</span></li>` : `<li class="pl">${html(i.text)}</li>`)).join('')}</ul>` : ''],
    goal: (x) => [x.title, P(x.text) + P(x.motto, 'motto')],
    format: (x, site) => [x.title, figure(site, x.image) + P(x.text)
      + (x.cards.length ? `<ul class="format-cards">${x.cards.map((c) => `<li>${siteImg(site, c.image, '', ' loading="lazy"')}<div><h3>${html(c.title)}</h3>${P(c.text)}</div></li>`).join('')}</ul>` : '')],
    structure: (x) => [x.title, facts(x.items)],
    // ภาพตารางมีตัวอักษรเล็ก จอแคบอ่านไม่ออก จึงกดเปิดภาพเต็มได้
    topics: (x, site) => { const im = siteImg(site, x.image, '', ' loading="lazy"'); return [x.title, topicsTable(x.title, x.rows) + (im ? `<figure class="fig"><a href="/site/${html(x.image.file)}" target="_blank" rel="noopener">${im}</a></figure>` : '')]; },
    access: (x, site) => [x.title, P(x.text) + (x.steps.length ? `${x.stepsTitle ? `<h3 class="sub">${html(x.stepsTitle)}</h3>` : ''}<ol class="access-steps">${x.steps.map((i) => `<li><h3>${html(i.title)}</h3>${P(i.text)}</li>`).join('')}</ol>` : '') + gallery(site, x.images)],
  },
  steps: {
    steps: (x, site) => [x.title, figure(site, x.image) + (x.items.length ? `<ol class="steps">${x.items.map((i, n) => `<li><b aria-hidden="true">${n + 1}</b><div>${stepBody(i)}</div></li>`).join('')}</ol>` : '')],
    faq: (x, _site, brand) => [x.title || 'คำถามที่พบบ่อย', faqItems(brand)],
  },
  network: {
    intro: (x, site) => [x.image && site?.assets?.[x.image.file] ? '' : x.title, P(x.text)],
    expertise: (x, site) => [x.title, P(x.tagline, 'lead pl') + networkLogos(site, x.logos) + P(x.text)
      + (x.partners.length ? `<ul class="partners">${x.partners.map((m) => `<li>${siteImg(site, m.logo, 'logo', ' loading="lazy"')}<div><h3>${html(m.name)}</h3>${P(m.role, 'role')}${P(m.text)}</div></li>`).join('')}</ul>` : '') + figure(site, x.image)],
    together: (x) => [x.title, P(x.text)],
    posters: (x, site) => [x.title, gallery(site, x.images)],
  },
};
function pageSections(brand, site, key) {
  const pg = site?.pages?.[key];
  if (!pg) return '';
  return Object.entries(SECTIONS[key]).map(([k, fn]) => {
    const x = pg.sections[k];
    if (!x?.visible) return '';
    const [title, body] = fn(x, site, brand);
    return body ? `<section class="block" id="${k}">${title ? `<h2>${html(title)}</h2>` : ''}${body}</section>` : '';
  }).join('');
}
// คำถามที่พบบ่อยอยู่หน้าขั้นตอนการสมัครเมื่อหน้านั้นเปิดอยู่ ไม่เช่นนั้นอยู่หน้าแรกตามเดิม (ชุดติดตั้งใหม่ยังมีคำถามให้อ่าน)
const faqOnSteps = (brand, site) => {
  const f = site?.pages?.steps?.sections.faq;
  return Boolean(f?.visible) && pageSections(brand, site, 'steps') !== '';
};
const faqHere = (brand, site, path) => (path === '/steps.html' ? faqOnSteps(brand, site) : path === '/' && !faqOnSteps(brand, site));

// ภาพปกอยู่นอก main.sheet จึงกว้างเต็มจอ; H1 ย้ายไปบนภาพและไม่ซ้ำในเนื้อหา
const COVER_SECTION = { '/about.html': 'cover', '/course.html': 'cover', '/steps.html': 'cover', '/network.html': 'intro' };
const coverContent = (site, path) => pageOf(site, path)?.sections[COVER_SECTION[path]];
const coverImg = (site, path) => {
  const c = coverContent(site, path);
  return c?.visible && c.image ? siteImg(site, c.image, '', ' fetchpriority="high"') : '';
};
const pageH1 = (brand, site, path) => {
  const coverTitle = path === '/network.html' && coverImg(site, path) ? coverContent(site, path)?.title : '';
  return `<h1 class="page-title">${html(coverTitle || pageValue(brand, site, path, 'title'))}</h1>`;
};
const pageCover = (brand, site, path) => {
  const img = coverImg(site, path);
  const variation = path === '/network.html' ? ' page-cover-network' : path === '/steps.html' ? ' page-cover-steps' : '';
  return img ? `<div class="page-cover${variation}">${img}<div class="page-cover-body">${pageH1(brand, site, path)}</div></div>` : '';
};

/** ชื่อหน้าและคำอธิบายสำหรับ Google ของหน้าเนื้อหา ว่างใช้ค่าจากแบรนด์ */
const pageValue = (brand, site, path, key) => {
  const pg = pageOf(site, path);
  const content = CONTENT_PAGES.find((p) => p.path === path);
  if (key === 'title' && content) return content.label;
  if (key === 'title' && path === '/downloads.html') return 'เอกสารดาวน์โหลด';
  if (key === 'title') return pg?.sections.hero?.title || brand.heroTitle;
  if (key === 'description') return pg?.seo || brand.seoDescription;
  return undefined;
};

/** path ของหน้าที่กำลังเติม ใช้ทำเครื่องหมายเมนูหน้าปัจจุบัน */
export const pagePath = (file) => `/${file.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1')}`;

export function renderBrand(text, type, brand, appUrl, { path = '', site } = {}) {
  if (type === 'html') text = agriBlocks(text, Boolean(brand.agriArt));
  const value = (scope, key) => (scope === 'app' ? (key === 'url' ? appUrl : undefined) : scope === 'brand' ? brand[key] : scope === 'page' ? pageValue(brand, site, path, key) : undefined);
  const fill = (s, esc) => s.replace(TOKEN, (m, scope, key) => {
    if (scope === 'html' && type === 'html' && key === 'mark') return brandMark(brand);
    if (scope === 'html' && type === 'html' && key === 'partners') return partners(brand);
    if (scope === 'html' && type === 'html' && key === 'heroText') return heroText(brand);
    if (scope === 'html' && type === 'html' && key === 'faq') return faqHere(brand, site, path) ? faq(brand) : '';
    if (scope === 'html' && type === 'html' && key === 'downloadList') return downloadList(site);
    if (scope === 'html' && type === 'html' && key === 'pageSections') return pageSections(brand, site, PAGE_OF[path]);
    if (scope === 'html' && type === 'xml' && key === 'sitemapPages') return livePages(brand, site).map((p) => `<url><loc>${html(appUrl + p.path)}</loc></url>`).join('\n  ');
    if (scope === 'html' && type === 'html' && key === 'siteHeader') return siteHeader(brand, path, site);
    if (scope === 'html' && type === 'html' && key === 'siteFooter') return siteFooter(brand, site);
    if (scope === 'html' && type === 'html' && key === 'homeHero') return homeHero(brand, pageOf(site, path), site);
    if (scope === 'html' && type === 'html' && key === 'homePath') return homePath(pageOf(site, path), site);
    if (scope === 'html' && type === 'html' && key === 'askBox') return askBox(site);
    if (scope === 'html' && type === 'html' && key === 'pageCover') return pageCover(brand, site, path);
    if (scope === 'html' && type === 'html' && key === 'pageTitle') return coverImg(site, path) ? '' : pageH1(brand, site, path);
    if (scope === 'html' && type === 'html' && key === 'homeSchedule') return homeSchedule(pageOf(site, path), site);
    if (scope === 'html' && type === 'html' && key === 'homeContact') return howContact(site);
    if (scope === 'html' && type === 'html' && key === 'homeSessions') return homeSessions(pageOf(site, path));
    if (scope === 'ld' && esc === json && key === 'faq') return faqHere(brand, site, path) ? ldFaq(brand, appUrl, path) : '';
    if (scope === 'html' || scope === 'ld') return m;
    const v = value(scope, key);
    return v === undefined ? m : esc(v);
  });
  if (type === 'json') return fill(text, json);
  if (type !== 'html') return fill(text, html);
  return fill(text.replace(LD, (_m, open, body, close) => open + fill(body, json) + close), html);
}
