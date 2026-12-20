# แผนการสร้าง: JobPin BKK ระยะที่ 1

**เป้าหมาย:** สร้างเว็บไซต์ static ที่แสดงงานบนแผนที่ ติดตามสถานะการสมัคร และสรุปผลบนแดชบอร์ด

**สถาปัตยกรรม:** `data/jobs.json` เป็นข้อมูลงานแบบอ่านอย่างเดียว ฟังก์ชันใน `lib/` คำนวณผลโดยไม่ขึ้นกับหน้าจอ และ `lib/tracking.js` เป็นจุดเดียวที่อ่านหรือเขียนข้อมูลส่วนตัว

**เอกสารอ้างอิง:** [PRD.md](PRD.md), [SYSTEM-DESIGN.md](SYSTEM-DESIGN.md), [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md), [CIBrand.md](CIBrand.md)

## ข้อกำหนดร่วม

- ใช้ JavaScript, Next.js App Router แบบ `output: 'export'` และ Tailwind CSS
- ข้อความบนเว็บไซต์เป็นภาษาอังกฤษ และคอมโพเนนต์ใช้สีจากโทเค็นเท่านั้น
- เงินเดือนจากการค้นคว้าแสดงคำว่า "Estimate" และพิกัดโดยประมาณแสดงคำว่า "Approximate location" ทุกแห่ง
- ข้อมูลติดต่อของเจ้าหน้าที่และข้อมูลส่วนตัวของผู้ใช้ไม่อยู่ในโครงการ

## จุดที่ต้องทดสอบเป็นพิเศษ

1. ไฟล์นำเข้าเสียหายหรือผิดรูปแบบ ต้องไม่เปลี่ยนข้อมูลเดิม (งานที่ 3)
2. งานสองรายการที่พิกัดเดียวกันต้องเลือกแยกกันได้ (งานที่ 2 และ 4)
3. รหัสงานใน URL ที่ไม่มีอยู่ต้องไม่ทำให้หน้าเว็บล้มเหลว (งานที่ 4)
4. แผนที่โหลดไม่สำเร็จ รายการงานต้องยังใช้งานได้ (งานที่ 4)
5. เบราว์เซอร์ปิดกั้น localStorage ต้องแจ้งผู้ใช้และยังเปิดดูงานได้ (งานที่ 3)

## งานที่ 1: โครงการและข้อมูล

**ไฟล์:** `package.json`, `next.config.mjs`, `app/layout.js`, `app/globals.css`, `data/jobs.json`, `lib/validate-jobs.js`, `scripts/validate-jobs.mjs`, `tests/jobs-data.test.js`

**ส่งมอบ:** `validateJobs(jobs) -> string[]` ซึ่งคืนรายการข้อผิดพลาด และคืนอาร์เรย์ว่างเมื่อถูกต้อง

- [x] ทดสอบว่าข้อมูลมี 14 งาน รหัสไม่ซ้ำ และผ่าน `validateJobs`
- [x] ทดสอบว่างาน `jobthai-1974184` (CPF) อยู่ในหนองจอก (`lng > 100.8`) และเป็น `approximate`
- [x] ทดสอบว่าข้อมูลไม่มีอีเมลหรือหมายเลขโทรศัพท์
- [x] กำหนดโทเค็นตาม DESIGN-SYSTEM.md และให้ `npm run build` ตรวจสอบข้อมูลก่อนเสมอ

## งานที่ 2: ฟังก์ชันคำนวณ

**ไฟล์:** `lib/jobs.js`, `lib/geo.js`, `lib/stats.js`, `tests/logic.test.js`

**ส่งมอบ:**
- `getFit(job) -> 'open' | 'stretch' | 'experienced'`
- `formatSalary(salary) -> { text, label }` โดย `label` เป็น `'Posted'`, `'Estimate'` หรือ `null`
- `filterJobs(jobs, { query, fit, category, status, sort, home, applications }) -> job[]`
- `distanceKm(a, b) -> number` และ `groupByLocation(jobs) -> { key, lat, lng, precision, jobs }[]`
- `getStats(jobs, applications) -> { total, applied, interviews, offers, byStatus, byCategory, upcoming }`

- [x] ทดสอบว่าป้ายความเหมาะสมได้ Open 6, Stretch 4 และ Experienced 4 งาน
- [x] ทดสอบว่างาน OxygenAI สองรายการอยู่ในกลุ่มพิกัดเดียวกัน
- [x] ทดสอบว่า `applied` นับงานที่เคยสมัคร คือ Applied, Interview, Offer, Rejected และ Withdrawn ที่มี `appliedOn`

## งานที่ 3: ข้อมูลการติดตาม

**ไฟล์:** `lib/tracking.js`, `components/TrackingProvider.js`, `tests/tracking.test.js`

**ส่งมอบ:** `createTrackingStore(storage)` ซึ่งมี `list()`, `save(id, patch)`, `setHome(home)`, `exportAll()` และ `importAll(text)` แบบอะซิงโครนัส และ `useTracking()`

- [x] ทดสอบการบันทึก การส่งออกแล้วนำเข้า และการเก็บรายการที่ `updatedAt` ใหม่กว่า
- [x] ทดสอบว่า JSON เสียหาย เวอร์ชันไม่รองรับ และสถานะที่ไม่รู้จักถูกปฏิเสธโดยข้อมูลเดิมไม่เปลี่ยน
- [x] ทดสอบว่าพื้นที่จัดเก็บที่เกิดข้อผิดพลาดคืนสถานะ `available: false`

## งานที่ 4: แผนที่ รายการ และรายละเอียด

**ไฟล์:** `app/page.js`, `components/MapView.js`, `components/JobList.js`, `components/JobDetail.js`, `components/BottomSheet.js`, `components/Filters.js`, `components/Shell.js`, `lib/config.js`

- [x] แสดงหมุด การรวมหมุด รายการงานที่พิกัดเดียวกัน ปุ่มซูม และตำแหน่งที่พัก
- [x] เปิดรายละเอียดด้วย `?job=<id>` และละเว้นรหัสที่ไม่มีอยู่
- [x] บนสมาร์ตโฟนใช้แผ่นเลื่อนสามระดับ
- [x] แสดงข้อความและปุ่มลองใหม่เมื่อแผนที่โหลดไม่สำเร็จ

## งานที่ 5: แดชบอร์ด หน้ารวมงาน และการตั้งค่า

**ไฟล์:** `app/dashboard/page.js`, `app/jobs/page.js`, `components/Charts.js`, `components/Settings.js`

- [x] แสดงตัวเลขสรุป จำนวนงานตามสถานะ หมวดหมู่ ช่วงเงินเดือน นัดหมาย และตารางงาน
- [x] การตั้งค่ารองรับโหมดสี ที่พัก การส่งออก และการนำเข้า

## งานที่ 6: การตรวจรับ

**ไฟล์:** `e2e/app.spec.js`, `playwright.config.mjs`

- [x] ทดสอบเกณฑ์การยอมรับใน PRD.md กับไฟล์ที่สร้างจริงใน `out/` ที่ความกว้าง 360, 768 และ 1440 พิกเซล
- [x] ตรวจภาพหน้าจอทั้งโหมดสว่างและโหมดมืด
- [x] `npm test`, `npm run build` และ `npm run test:e2e` ต้องผ่านทั้งหมด

การเผยแพร่บน Cloudflare Pages ไม่รวมในแผนนี้ และต้องได้รับการยืนยันจากผู้ใช้ก่อน
