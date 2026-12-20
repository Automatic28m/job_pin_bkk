# JobPin BKK

เว็บไซต์ติดตามการสมัครงานในกรุงเทพมหานครโดยใช้แผนที่เป็นหลัก พัฒนาด้วย Next.js, Tailwind CSS และ MapLibre

## การใช้งานในเครื่อง

```bash
npm install
npm run dev        # เปิดที่ http://localhost:3000
```

## คำสั่งอื่น

| คำสั่ง | หน้าที่ |
|---|---|
| `npm run validate` | ตรวจสอบรูปแบบของ `data/jobs.json` |
| `npm run build` | ตรวจสอบข้อมูลและสร้างไฟล์เว็บไซต์ใน `out/` |
| `npm run preview` | เปิดไฟล์ใน `out/` ที่ http://localhost:4173 |
| `npm test` | ทดสอบข้อมูลและส่วนคำนวณ |
| `npm run test:e2e` | ทดสอบในเบราว์เซอร์ ต้องรัน `npm run build` และ `npx playwright install chromium` ก่อน |
| `npm run deploy` | สร้างเว็บไซต์ใหม่และเผยแพร่ต่อสาธารณะบน Cloudflare Pages ต้องเข้าสู่ระบบด้วย `npx wrangler@4.176.0 login` และสร้างโครงการ `jobpin-bkk` ก่อน |

## ข้อมูล

- ข้อมูลงานอยู่ใน `data/jobs.json` วิธีเพิ่มงานอยู่ใน [docs/ADDING-JOBS.md](docs/ADDING-JOBS.md)
- สถานะการสมัคร บันทึก และตำแหน่งที่พักเก็บในเบราว์เซอร์ของแต่ละอุปกรณ์เท่านั้น การย้ายอุปกรณ์ใช้ Export และ Import ในหน้า Settings

## เอกสาร

[PRD](docs/PRD.md) · [CI Brand](docs/CIBrand.md) · [Design System](docs/DESIGN-SYSTEM.md) · [System Design](docs/SYSTEM-DESIGN.md) · [แผนงาน](docs/PLAN.md) · [ข้อมูลงานและแหล่งอ้างอิง](docs/research/job-data.md)
