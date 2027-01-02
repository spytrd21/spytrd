/* สร้าง demo/index.html จากไฟล์จริงใน apps-script: node demo/build.js */
const fs = require('fs');
const path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const bar = `<nav class="demobar" aria-label="เมนูหน้าทดลอง">
<b>หน้าทดลอง ข้อมูลสมมติทั้งหมด ไม่ส่ง LINE จริง</b>
<div>หัวหน้าสมมติ / ทันตแพทย์สมมติ ก ใช้ PIN 123456 · ผู้ช่วยใช้ PIN 1234</div>
<div><a href="#room-3">สแกน QR ห้อง 3</a><a href="#surg-2">สแกน QR เครื่องผ่า 2</a><a href="#dashboard">หน้าหลัก</a></div>
<button type="button" id="addex">จำลอง: เพิ่มเครื่องผ่าฟันคุด 3 และเครื่อง Rotary ในชีต</button>
</nav>
<style>.demobar{background:#fff0cc;color:#3d2a00;padding:8px 16px;font-size:14px;text-align:center}.demobar div{display:flex;flex-wrap:wrap;justify-content:center;gap:0 16px}.demobar a{color:#0b5960;font-weight:600;padding:8px 0}</style>`;

const route = `<script>
addEventListener('hashchange', () => window.showPage(demoRoute()));
document.getElementById('addex').onclick = e => {
  window.demoAddExample();
  e.target.textContent = 'เพิ่มแล้ว ดูได้ที่หน้าหลัก';
  e.target.disabled = true;
  window.showPage(demoRoute());
};
</script>`;

const boot = `function demoRoute() {
  const h = location.hash.slice(1);
  if (/^[A-Za-z0-9_]+-\\d+$/.test(h)) return { page: 'check', loc: h, k: '' };
  return { page: h === 'dashboard' ? 'dash' : 'check', loc: 'room-3', k: '' };
}
var BOOT = demoRoute();`;

const out = read('apps-script/App.html')
  .replace('<meta charset="utf-8">', `<meta charset="utf-8">
<title>เช็กอุปกรณ์ทันตกรรม</title>
<meta name="claude:search" content="หน้าทดลองระบบเช็กอุปกรณ์ทันตกรรมรายวันด้วยข้อมูลสมมติ ผู้ช่วยกดปกติหรือมีปัญหาทีละข้อบนมือถือ และมีหน้าสรุปสถานะห้องกับรายการส่งซ่อม">
<meta name="viewport" content="width=device-width, initial-scale=1">`)
  .replace('<body>', () => '<body>\n' + bar)
  .replace('var BOOT = <?!= boot ?>;', () => boot + "\n</script>\n<script>\n" + read('apps-script/Core.gs') + read('demo/shim.js'))
  .replace('</body>', () => route + '\n</body>');

fs.writeFileSync(path.join(__dirname, 'index.html'), out);
