/* ตรรกะหลัก ไม่เรียกบริการของ Google ใช้ร่วมกันทั้งระบบจริง หน้าทดลอง และชุดทดสอบ */

var ROOMS = 8;
var SURGICAL = 2;
var TYPE_NAME = { unit: 'ยูนิตทันตกรรม', light: 'เครื่องฉายแสง', surg: 'เครื่องผ่าฟันคุด' };

/* [ชนิด, รหัส, รายการ, ผ่านเมื่อ, ระดับเมื่อไม่ผ่าน, ชนิดช่องกรอก]
   ระดับ: stop = ห้ามใช้, repair = แจ้งซ่อม, tell = แจ้งทันตแพทย์ก่อนใช้ (ไม่เปิดเรื่องซ่อม) */
var DEFAULT_CHECKLIST = [
  ['unit', 'u1', 'เปิดสวิตช์หลัก', 'แผงควบคุมติด ไม่มีไฟหรือเสียงเตือน', 'stop', ''],
  ['unit', 'u2', 'แรงดันลมและน้ำ', 'เข็มเกจอยู่ในช่วงปกติ ไม่มีเสียงลมรั่ว', 'stop', ''],
  ['unit', 'u3', 'ขวดน้ำของยูนิต', 'เติมน้ำสะอาดตามที่ฝ่ายกำหนด ขันแน่น ไม่รั่ว', 'repair', ''],
  ['unit', 'u4', 'ไล่น้ำในสาย', 'เปิดน้ำหัวกรอ 3-way syringe และที่เติมน้ำบ้วนปาก นาน 2 นาที', 'repair', ''],
  ['unit', 'u5', '3-way syringe', 'ลม น้ำ และสเปรย์ออกปกติ ไม่มีน้ำปนในลม', 'repair', ''],
  ['unit', 'u6', 'หัวกรอเร็วและช้า: น้ำสเปรย์', 'น้ำสเปรย์ออก', 'stop', ''],
  ['unit', 'u7', 'หัวกรอเร็วและช้า: การหมุนและไฟ', 'หมุนเรียบ ไม่มีเสียงผิดปกติ ไฟที่หัวติด (ถ้ามี)', 'repair', ''],
  ['unit', 'u8', 'ที่ดูดน้ำลายและที่ดูดแรง', 'แรงดูดดีทั้งสองสาย', 'stop', ''],
  ['unit', 'u9', 'ตัวกรองดูดและกระโถน', 'สะอาด ไม่อุดตัน น้ำไหลลงดี', 'repair', ''],
  ['unit', 'u10', 'เก้าอี้และแป้นเท้า: การหยุด', 'หยุดทันทีเมื่อปล่อยปุ่ม', 'stop', ''],
  ['unit', 'u11', 'เก้าอี้และแป้นเท้า: การปรับ', 'ขึ้นลง เอนหลัง กลับตำแหน่งเดิมได้', 'repair', ''],
  ['unit', 'u12', 'ไฟส่องปาก', 'ติด ปรับความสว่างและตำแหน่งได้', 'repair', ''],
  ['unit', 'u13', 'รอยรั่วใกล้ไฟฟ้า', 'ไม่มีน้ำหรือลมรั่วใกล้สายไฟและอุปกรณ์ไฟฟ้า', 'stop', ''],
  ['unit', 'u14', 'รอยรั่วซึมจุดอื่น', 'ไม่มีน้ำหรือลมรั่วใต้ยูนิตและตามข้อต่อ', 'repair', ''],
  ['unit', 'u15', 'ความสะอาด', 'เช็ดฆ่าเชื้อพื้นผิวและติดแผ่นกันเปื้อนแล้ว', 'repair', ''],
  ['light', 'l1', 'แบตเตอรี่และแท่นชาร์จ', 'ชาร์จเต็ม ไฟแท่นชาร์จติด', 'repair', ''],
  ['light', 'l2', 'ปุ่มและตัวตั้งเวลา', 'ฉายได้ทุกโหมด ตั้งเวลาตรง มีเสียงสัญญาณครบ', 'repair', ''],
  ['light', 'l3', 'ปลายแท่งนำแสง: รอยแตก', 'ไม่แตก', 'stop', ''],
  ['light', 'l4', 'ปลายแท่งนำแสง: บิ่นหรือคราบ', 'ไม่บิ่น ไม่มีคราบเรซินติด', 'repair', ''],
  ['light', 'l5', 'ความเข้มแสง (radiometer)', 'กรอกค่าที่วัดได้ หน่วย mW/cm²', 'stop', 'number'],
  ['light', 'l6', 'ปลอกพลาสติกคลุม', 'ใส่ปลอกใหม่ เช็ดฆ่าเชื้อตัวเครื่องแล้ว', 'repair', ''],
  ['light', 'l7', 'แผ่นกรองแสงหรือแว่นสีส้ม', 'อยู่ครบ ไม่แตก', 'repair', ''],
  ['surg', 's1', 'เปิดเครื่อง', 'จอติด ไม่มีรหัสข้อผิดพลาด (error)', 'stop', ''],
  ['surg', 's2', 'แป้นเท้า', 'เดินหน้า ถอยหลัง เปลี่ยนโปรแกรม และเปิดปิดปั๊มน้ำได้ครบ', 'stop', ''],
  ['surg', 's3', 'สายมอเตอร์และปลั๊ก', 'ไม่มีรอยแตกหรือฉีก ข้อต่อแน่น', 'stop', ''],
  ['surg', 's4', 'มอเตอร์', 'เดินตัวเปล่า 10 วินาที หมุนเรียบ ไม่สั่น ไม่มีเสียงผิด ไม่ร้อน', 'stop', ''],
  ['surg', 's5', 'หัวกรอผ่าตัด', 'นึ่งแล้ว ซองไม่ขาด แถบบ่งชี้เปลี่ยนสี ยังไม่หมดอายุ', 'stop', ''],
  ['surg', 's6', 'อัตราทดของหัว', 'ค่าบนเครื่องตรงกับหัวกรอที่จะใช้', 'tell', ''],
  ['surg', 's7', 'สายน้ำเกลือ', 'ใส่ชุดใหม่ ไม่ซ้ำคนไข้ ปลายสายไม่หักพับ', 'stop', ''],
  ['surg', 's8', 'ปั๊มน้ำเกลือ', 'น้ำเกลือไหลออกปลายหัว ปรับระดับได้ ไม่รั่ว', 'stop', ''],
  ['surg', 's9', 'น้ำเกลือสำรอง (ไม่ผ่าน = เบิกเพิ่ม)', 'มีขวดสำรองพอ ยังไม่หมดอายุ', 'repair', ''],
  ['surg', 's10', 'ความสะอาด', 'เช็ดฆ่าเชื้อตัวเครื่องและแป้นเท้า คลุมพลาสติกแล้ว', 'repair', '']
];

function checklistFromRows(rows) {
  var out = { unit: [], light: [], surg: [] };
  rows.forEach(function (r) {
    if (out[r[0]] && r[1] && r[2]) {
      out[r[0]].push({
        id: String(r[1]), name: String(r[2]), pass: String(r[3] || ''),
        level: r[4] === 'repair' || r[4] === 'tell' ? r[4] : 'stop',
        input: r[5] === 'number' ? 'number' : ''
      });
    }
  });
  return out;
}

/* ค่าความเข้มแสงต่ำสุดที่ผ่าน: ไม่ต่ำกว่าเกณฑ์กลาง และไม่ลดจากค่าตั้งต้นของเครื่องเกินที่กำหนด */
function lightFloor(baseline, cfg) {
  return Math.max(cfg.min, baseline ? Math.ceil(baseline * (100 - cfg.drop) / 100) : 0);
}

function baselineOf(store, machine) {
  var v = 0;
  store.getBaselines().forEach(function (b) { if (b.machine === machine) v = Number(b.value) || 0; });
  return v;
}

function readingOf(v) {
  var n = Number(v);
  return String(v == null ? '' : v).trim() !== '' && n >= 0 && n < 20000 ? n : null;
}

function locations() {
  var out = [];
  for (var i = 1; i <= ROOMS; i++) out.push('room-' + i);
  for (var j = 1; j <= SURGICAL; j++) out.push('surg-' + j);
  return out;
}

function locTitle(loc) {
  var p = loc.split('-');
  return p[0] === 'room' ? 'ห้อง ' + p[1] : 'เครื่องผ่าฟันคุด ' + p[1];
}

function machinesFor(loc) {
  if (locations().indexOf(loc) < 0) throw new Error('ไม่พบห้องหรือเครื่องนี้ กรุณาสแกน QR ใหม่');
  var p = loc.split('-');
  if (p[0] === 'room') return [{ id: 'U' + p[1], type: 'unit' }, { id: 'L' + p[1], type: 'light' }];
  return [{ id: 'S' + p[1], type: 'surg' }];
}

function machineName(id) {
  var n = id.slice(1);
  if (id.charAt(0) === 'U') return 'ยูนิต ห้อง ' + n;
  if (id.charAt(0) === 'L') return 'เครื่องฉายแสง ห้อง ' + n;
  return 'เครื่องผ่าฟันคุด ' + n;
}

/* สถานะของเครื่องมาจากเรื่องที่ยังไม่ปิด การเช็กรอบใหม่ว่า "ปกติ" ไม่ปิดเรื่องเดิม */
function machineStatus(machineId, tickets) {
  var s = 'ok';
  tickets.forEach(function (t) {
    if (t.machine !== machineId || t.status === 'done') return;
    if (t.level === 'stop') s = 'stop';
    else if (s === 'ok') s = 'repair';
  });
  return s;
}

function cleanText(v, max) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

function svcCheckData(store, loc, now) {
  var list = store.getChecklist(), tickets = store.getTickets(), checks = store.getChecks();
  return {
    loc: loc,
    title: locTitle(loc),
    date: now.date,
    staff: store.getStaff(),
    machines: machinesFor(loc).map(function (m) {
      var last = null;
      checks.forEach(function (c) { if (c.machine === m.id && c.date === now.date) last = c; });
      return {
        id: m.id, type: m.type, name: machineName(m.id), items: list[m.type],
        status: machineStatus(m.id, tickets),
        open: tickets.filter(function (t) { return t.machine === m.id && t.status !== 'done'; }),
        baseline: m.type === 'light' ? baselineOf(store, m.id) : 0,
        floor: m.type === 'light' ? lightFloor(baselineOf(store, m.id), store.getSettings()) : 0,
        last: last && { time: last.time, by: last.by }
      };
    })
  };
}

function svcSubmit(store, loc, payload, now) {
  var by = cleanText(payload && payload.by, 60);
  if (!by) throw new Error('กรุณาระบุชื่อผู้เช็ก');
  var list = store.getChecklist(), tickets = store.getTickets();
  var rows = [], added = [], notices = [];
  machinesFor(loc).forEach(function (m) {
    var row = { date: now.date, time: now.time, loc: loc, machine: m.id, by: by, result: 'ok', fails: '', light: '' };
    rows.push(row);
    if (m.type === 'surg' && (payload.unused || {})[m.id]) {
      row.result = 'unused';
      return;
    }
    var ans = (payload.answers || {})[m.id] || {};
    var notes = (payload.notes || {})[m.id] || {};
    var fails = [];
    list[m.type].forEach(function (item) {
      var note = cleanText(notes[item.id], 200), failed;
      if (item.input === 'number') {
        var value = readingOf(ans[item.id]);
        if (value === null) throw new Error('กรุณากรอกตัวเลข: ' + machineName(m.id) + ' - ' + item.name);
        var floor = lightFloor(baselineOf(store, m.id), store.getSettings());
        row.light = value;
        failed = value < floor;
        if (failed) note = cleanText('วัดได้ ' + value + ' ต้องไม่ต่ำกว่า ' + floor + ' ' + note, 200);
      } else {
        if (ans[item.id] !== 'ok' && ans[item.id] !== 'fail') {
          throw new Error('ยังเช็กไม่ครบ: ' + machineName(m.id) + ' - ' + item.name);
        }
        failed = ans[item.id] === 'fail';
      }
      if (!failed) return;
      fails.push(item.name + (note ? ' (' + note + ')' : ''));
      if (item.level === 'tell') {
        notices.push(machineName(m.id) + ': ' + item.name);
        return;
      }
      if (item.level === 'stop') row.result = 'stop';
      else if (row.result === 'ok') row.result = 'repair';
      var already = tickets.some(function (t) {
        return t.machine === m.id && t.item === item.id && t.status !== 'done';
      });
      if (already) return;
      added.push({
        id: now.stamp + '-' + m.id + '-' + item.id, machine: m.id, item: item.id, text: item.name,
        level: item.level, note: note, openedAt: now.date + ' ' + now.time, openedBy: by,
        status: 'open', sentAt: '', closedAt: '', closedBy: '', notified: ''
      });
    });
    row.fails = fails.join('; ');
  });
  store.addChecks(rows);
  if (added.length) store.addTickets(added);
  var all = store.getTickets();
  return {
    title: locTitle(loc),
    time: now.time,
    machines: rows.map(function (r) {
      return {
        name: machineName(r.machine),
        unused: r.result === 'unused',
        status: machineStatus(r.machine, all),
        open: all.filter(function (t) { return t.machine === r.machine && t.status !== 'done'; })
      };
    }),
    added: added,
    notices: notices
  };
}

function svcDashboard(store, now) {
  var tickets = store.getTickets(), checks = store.getChecks();
  var rank = { stop: 0, repair: 1 };
  return {
    date: now.date,
    locations: locations().map(function (loc) {
      var last = null;
      checks.forEach(function (c) { if (c.loc === loc && c.date === now.date) last = c; });
      return {
        loc: loc, title: locTitle(loc), checked: last && { time: last.time, by: last.by },
        machines: machinesFor(loc).map(function (m) {
          var row = null;
          checks.forEach(function (c) { if (c.machine === m.id && c.date === now.date) row = c; });
          return { id: m.id, type: m.type, status: machineStatus(m.id, tickets), unused: !!row && row.result === 'unused' };
        })
      };
    }),
    lights: locations().filter(function (l) { return l.indexOf('room-') === 0; }).map(function (l) {
      var id = machinesFor(l)[1].id, last = null;
      checks.forEach(function (c) { if (c.machine === id && c.light !== '' && c.light != null) last = c; });
      return {
        id: id, name: machineName(id), baseline: baselineOf(store, id),
        last: last && { value: Number(last.light), date: last.date }
      };
    }),
    tickets: tickets.filter(function (t) { return t.status !== 'done'; })
      .map(function (t) {
        var o = {};
        for (var k in t) o[k] = t[k];
        o.name = machineName(t.machine);
        return o;
      })
      .sort(function (a, b) { return rank[a.level] - rank[b.level] || (a.openedAt < b.openedAt ? -1 : 1); })
  };
}

function svcTicket(store, id, action, by, now) {
  by = cleanText(by, 60);
  if (!by) throw new Error('กรุณาระบุชื่อผู้บันทึก');
  var t = store.getTickets().filter(function (x) { return x.id === id; })[0];
  if (!t || t.status === 'done') throw new Error('เรื่องนี้ปิดไปแล้ว กรุณาโหลดหน้าใหม่');
  if (action === 'sent') store.updateTicket(id, { status: 'sent', sentAt: now.date + ' ' + now.time + ' ' + by });
  else if (action === 'done') store.updateTicket(id, { status: 'done', closedAt: now.date + ' ' + now.time, closedBy: by });
  else throw new Error('คำสั่งไม่ถูกต้อง');
}

function svcBaseline(store, machine, value, by, now) {
  by = cleanText(by, 60);
  if (!by) throw new Error('กรุณาระบุชื่อผู้บันทึก');
  if (!/^L[1-8]$/.test(machine)) throw new Error('ไม่พบเครื่องฉายแสงนี้');
  var n = readingOf(value);
  if (!n) throw new Error('กรุณากรอกค่าความเข้มแสงเป็นตัวเลข');
  store.addBaseline({ machine: machine, value: n, date: now.date, by: by });
}

/* ---------- การแจ้งเตือน ---------- */

/* kind: 'urgent' = มีเครื่องห้ามใช้ใหม่, 'daily' = สรุปประจำวัน
   สรุปประจำวันต้องเหลือโควตาเผื่อเรื่องด่วนไว้ reserve ครั้ง */
function chooseChannel(kind, remaining, recipients, reserve) {
  if (remaining === null || recipients < 1) return 'email';
  var need = kind === 'urgent' ? recipients : recipients * (1 + reserve);
  return remaining >= need ? 'line' : 'email';
}

function ticketLine(t) {
  return '• ' + machineName(t.machine) + ': ' + t.text + (t.note ? ' (' + t.note + ')' : '');
}

function buildMessage(heading, tickets, unchecked, url) {
  var lines = [heading];
  var stop = tickets.filter(function (t) { return t.level === 'stop'; });
  var repair = tickets.filter(function (t) { return t.level === 'repair'; });
  if (stop.length) lines.push('', '⛔ ห้ามใช้', stop.map(ticketLine).join('\n'));
  if (repair.length) lines.push('', '🔧 ใช้ได้ แต่แจ้งซ่อม', repair.map(ticketLine).join('\n'));
  if (!tickets.length) lines.push('', 'ไม่มีเรื่องค้างซ่อม');
  if (unchecked.length) lines.push('', 'ยังไม่เช็ก: ' + unchecked.map(locTitle).join(', '));
  if (url) lines.push('', 'ดูสรุป: ' + url);
  var text = lines.join('\n');
  return text.length > 4900 ? text.slice(0, 4900) + '…' : text;
}

function uncheckedToday(checks, date) {
  return locations().filter(function (loc) {
    return !checks.some(function (c) { return c.loc === loc && c.date === date; });
  });
}
