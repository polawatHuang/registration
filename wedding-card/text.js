/* ================= แก้ข้อความทั้งสองภาษาตรงนี้ =================
   th = ไทย (ภาษาแรกที่แขกเห็น)   en = อังกฤษ
   \n คือขึ้นบรรทัดใหม่ แก้ฝั่งไหนอย่าลืมแก้อีกฝั่งให้ตรงกัน */
const TEXT = {
  th: {
    // ซองจดหมาย
    dear: 'เรียน', guest: 'แขกผู้มีเกียรติ',
    invited: 'ขอเชิญร่วมงานแต่งงานของเรา',
    preparing: 'กำลังเตรียมการ์ดเชิญ', tap: 'แตะตราประทับเพื่อเปิด', open: 'เปิดการ์ดเชิญ',
    // หน้าแรก
    name1: 'เกรกอรี', name2: 'แอนนา',
    req1: 'ขอเรียนเชิญ', req2: 'ร่วมเป็นเกียรติในงาน', req3: 'ฉลองมงคลสมรส', req4: 'ของเรา',
    date: '25 ธันวาคม 2570', quote1: 'วันสำคัญของเรา', quote2: 'จะสมบูรณ์เมื่อมีคุณ',
    scroll: 'เลื่อนลงเพื่อดูรายละเอียด',
    // แกลเลอรี (คำบรรยายเรียงตาม CONFIG.photos ใน script.js)
    gallery: 'เรื่องราวของเรา', galleryNote: 'ทุกช่วงเวลาที่มีกันและกัน', galleryHelp: 'แกลเลอรีรูปภาพ ปัดหรือกดลูกศรเพื่อเปลี่ยนรูป แตะเพื่อดูเต็มจอ', prev: 'รูปก่อนหน้า', next: 'รูปถัดไป',
    photos: ['รอยยิ้มที่ทำให้ใจเต้น', 'เต้นรำไปด้วยกัน', 'สบตากันทุกครั้ง ก็ยังเขิน', 'สัญญาใจของสองเรา', 'จับมือกันไปทุกเส้นทาง', 'วันที่รอคอย', 'ตลอดไป เริ่มจากวันนี้'],
    // นับถอยหลัง
    countdown: 'นับถอยหลัง', until: 'สู่วันที่เราตอบว่า “รัก”',
    days: 'วัน', hours: 'ชั่วโมง', minutes: 'นาที', seconds: 'วินาที',
    watch: 'นาฬิกาพกทอง แตะเพื่อเปิดหรือปิดฝา',
    // สถานที่
    location: 'สถานที่จัดงาน', venue: 'เดอะไวท์บาร์น\nการ์เดน', venueNote: 'พิธีและงานเลี้ยง\nจัดที่เดียวกัน',
    map: 'นำทาง', mapNote: 'เปิดใน Google Maps',
    // กำหนดการ (ลำดับเดียวกับ CONFIG.plan ใน script.js)
    planTitle: 'สิ่งที่เราเตรียมไว้\nเพื่อคุณ',
    plan: [['พิธีแต่งงาน', 'แลกคำสัญญา\nกลางสวน'], ['ค็อกเทล', 'เครื่องดื่ม ดนตรี\nและถ่ายภาพ'], ['มื้อค่ำ', 'โต๊ะยาว\nใต้แสงไฟ'], ['ส่งท้ายค่ำคืน', 'ไฟเย็นและ\nเพลงสุดท้าย']],
    // การแต่งกาย
    attire: 'การแต่งกาย', casual: 'ลำลองสุภาพ',
    ladies: 'สุภาพสตรี', ladiesNote: 'เดรสยาว\nหรือครึ่งแข้ง', gents: 'สุภาพบุรุษ', gentsNote: 'สูทหรือเชิ้ต\nไม่ผูกไทก็ได้',
    palette: 'โทนสีที่แนะนำ', tryColor: 'แตะที่สีเพื่อลองชุด', color1: 'น้ำตาลเทา', color2: 'ฟ้าอมม่วง', color3: 'น้ำเงินสด',
    // เมนู
    menu: 'เมนูอาหาร',
    starter: 'จานแรก', starterNote: 'ชีสบูร์ราตา พีชย่าง โหระพา\nขนมปังซาวโดว์อุ่นกับเนยสด',
    main: 'จานหลัก', mainNote: 'เนื้ออบช้าหรือปลากะพงย่าง\nมันฝรั่งทรัฟเฟิลกับผักสด',
    dessert: 'ของหวาน', dessertNote: 'เค้กแต่งงานวานิลลา\nซอร์เบต์ราสป์เบอร์รีกุหลาบ',
    // ซองของขวัญ (รูป QR ตั้งที่ CONFIG.giftQr ใน script.js)
    giftNote: 'ร่วมแสดงความยินดี\nและส่งมอบของขวัญให้บ่าวสาว\nผ่านช่องทาง QR นี้', giftAccount: 'บัญชี แอนนา', giftTip: 'แตะค้างที่ QR เพื่อบันทึกรูป', giftSample: 'ตัวอย่าง',
    // ตอบรับ
    join: 'มาร่วมงานกันนะ', joinNote: 'แค่คุณมาก็เป็นของขวัญที่ดีที่สุด\nกรุณาตอบรับภายใน\n25 พฤศจิกายน 2570',
    rsvp: 'ตอบรับคำเชิญ', yourName: 'ชื่อของคุณ', attend: 'คุณจะมาร่วมงานไหม',
    yes: 'ยินดีไปร่วมงาน', no: 'ขออภัย ไปไม่ได้', guests: 'จำนวนผู้มาร่วมงาน', note: 'อาหารที่แพ้ หรือข้อความถึงเรา',
    send: 'ส่งทาง LINE', copy: 'คัดลอกคำตอบ',
    copied: 'คัดลอกแล้ว นำไปวางในแชตของบ่าวสาวได้เลย', copyFail: 'คัดลอกไม่ได้ กรุณากดส่งทาง LINE แทน',
    msgTitle: 'ตอบรับงานแต่งงาน', msgName: 'ชื่อ', msgGuests: 'จำนวน', msgNote: 'หมายเหตุ',
    // ฉากขอบคุณหลังตอบรับ
    cheers: 'ชนแก้วฉลอง', thanks: 'ขอบคุณ', dearYou: 'คุณ', seeYou: 'แล้วพบกันนะ\n25 ธันวาคม 2570', missYou: 'ขอบคุณที่บอกเรา\nเราจะคิดถึงคุณในวันนั้น',
    sentLine: 'อย่าลืมกดส่งข้อความใน LINE ด้วยนะ', sentCopy: 'คัดลอกคำตอบแล้ว นำไปวางในแชตของบ่าวสาวได้เลย',
    // คำอธิบายสำหรับโปรแกรมอ่านหน้าจอ
    close: 'ปิด', mute: 'ปิดเพลง', play: 'เปิดเพลง',
    altCouple: 'คู่บ่าวสาวเดินเคียงกัน หันหากัน แล้วจูบ', altBarn: 'โรงนาไม้สีขาวประดับกุหลาบ ผ้าม่าน และไฟดวงเล็ก', altQr: 'คิวอาร์โค้ดสำหรับโอนเงินของขวัญ', altTable: 'โต๊ะอาหารจัดด้วยช้อนส้อมสีทอง เทียน และกุหลาบ'
  },
  en: {
    dear: 'Dear', guest: 'Guest',
    invited: 'you are invited to our wedding',
    preparing: 'Preparing your invitation', tap: 'Tap the seal to open', open: 'Open the invitation',
    name1: 'Gregory', name2: 'Anna',
    req1: 'Request the pleasure of', req2: 'your company', req3: 'to our', req4: 'wedding',
    date: '25 December 2027', quote1: 'Can’t say', quote2: 'I do without you',
    scroll: 'Scroll for more details',
    gallery: 'Our Story', galleryNote: 'every moment, side by side', galleryHelp: 'Photo gallery. Swipe or press the arrow keys to change photo, tap to view full screen', prev: 'Previous photo', next: 'Next photo',
    photos: ['The smile that started it all', 'Dance with me', 'Still shy when our eyes meet', 'A promise between us', 'Hand in hand, everywhere', 'The day we waited for', 'Forever starts today'],
    countdown: 'Countdown', until: 'until we say “I do”',
    days: 'days', hours: 'hours', minutes: 'minutes', seconds: 'seconds', watch: 'Golden pocket watch. Tap to open or close the lid',
    location: 'Location', venue: 'The White Barn Garden', venueNote: 'Ceremony and reception at the same venue',
    map: 'Directions', mapNote: 'Open in Google Maps',
    planTitle: 'What we have planned for you',
    plan: [['Ceremony', 'Exchange of vows in the garden'], ['Cocktails', 'Drinks, music and photos'], ['Dinner', 'A long table under the lights'], ['Send-off', 'Sparklers and one last dance']],
    attire: 'Casual Attire', casual: 'Casual smart',
    ladies: 'Ladies', ladiesNote: 'Midi or long dress', gents: 'Gentlemen', gentsNote: 'Suit or shirt, tie optional',
    palette: 'Suggested palette', tryColor: 'Tap a colour to try it on', color1: 'Taupe', color2: 'Periwinkle', color3: 'Royal blue',
    menu: 'Menu',
    starter: 'Starter', starterNote: 'Burrata, roasted peach and basil\nwarm sourdough, whipped butter',
    main: 'Main', mainNote: 'Slow-roasted beef or grilled sea bass\ntruffle potatoes, garden greens',
    dessert: 'Desserts', dessertNote: 'Vanilla wedding cake\nraspberry and rose sorbet',
    giftNote: 'Share your blessing\nwith a gift for the couple\nthrough this QR code', giftAccount: 'Account name: Anna', giftTip: 'Touch and hold the QR to save it', giftSample: 'Sample',
    join: 'Will you join us?', joinNote: 'Your presence is our gift.\nKindly reply by\n25 November 2027',
    rsvp: 'RSVP', yourName: 'Your name', attend: 'Will you attend?',
    yes: 'Joyfully accept', no: 'Regretfully decline', guests: 'Number of guests', note: 'Food allergies or a note',
    send: 'Send via LINE', copy: 'Copy reply',
    copied: 'Copied. Paste it in a chat to the couple.', copyFail: 'Could not copy. Please use LINE instead.',
    msgTitle: 'RSVP', msgName: 'Name', msgGuests: 'Guests', msgNote: 'Note',
    cheers: 'Clink the glasses', thanks: 'Thank you', dearYou: '', seeYou: 'See you on\n25 December 2027', missYou: 'Thank you for letting us know.\nYou will be missed',
    sentLine: 'Remember to press send in LINE.', sentCopy: 'Reply copied. Paste it in a chat to the couple.',
    close: 'Close', mute: 'Mute music', play: 'Play music',
    altCouple: 'The couple walk together, turn to each other and kiss', altBarn: 'A white wooden barn dressed with roses, drapes and fairy lights', altQr: 'QR code for sending a wedding gift', altTable: 'A place setting with gold cutlery, candles and roses'
  }
};
