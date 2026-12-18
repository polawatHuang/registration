-- สรุปรายวันเปิดเป็นค่าตั้งต้น: pref เป็นแบบ "มีแถว = รับ" จึงใส่แถวให้ผู้ใช้ที่มีอยู่ (ผู้ใช้ใหม่ใส่ตอนสร้าง)
INSERT IGNORE INTO admin_notification_prefs (admin_id, event_type) SELECT id, 'daily_digest' FROM admin_users;
