# KOL Approval Board — 5 Senses of Thai Creative SMEs (สศส./CEA)

บอร์ดให้ลูกค้าคัดและอนุมัติ KOL/สื่อ จัดลงงาน 5 ที่ (แถลงข่าว กทม. + 4 ภูมิภาค) และวางตารางโพสต์

| ไฟล์ | หน้าที่ | แก้แล้วมีผลเมื่อ |
|---|---|---|
| `index.html` `style.css` `app.js` `logo.png` | หน้าเว็บ (GitHub Pages) | ~1–2 นาทีหลัง push |
| `config.js` | URL ของ Apps Script, เป้าจำนวน, งาน 5 ที่ (วันที่/ขั้นต่ำ TOR), แฮชแท็ก | ~1–2 นาที |
| `server.js` | หลังบ้าน: อ่านชีต, บันทึกผล, LINE, Log (Apps Script โหลดจาก GitHub ตอนรัน) | ~1–2 นาที |
| `Code.gs` | ตัวโหลด + API — วางใน Apps Script **ครั้งเดียว** | ต้อง Deploy ใหม่ |
| `kol-results.html` `kolresults.*` `kolposts.json` | หน้าผลโพสต์ KOL หลังแคมเปญ | ~1–2 นาที |

- หน้าเว็บ: https://zigzagsolution.github.io/kol-board-5sense/
- repo นี้เป็น public: **ห้ามใส่รหัส token หรือ id ชีตในไฟล์ใด** ทุกค่าลับอยู่ใน Script Properties ของ Apps Script
- คู่มือตั้งค่า: ดู `HANDOVER.md`
