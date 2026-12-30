/* ตรรกะหลัก ไม่เรียกบริการของ Google ใช้ร่วมกันทั้งระบบจริง หน้าทดลอง และชุดทดสอบ */

var ROOMS = 8;
var SURGICAL = 2;
var TYPE_NAME = { unit: 'ยูนิตทันตกรรม', light: 'เครื่องฉายแสง', surg: 'เครื่องผ่าฟันคุด' };

/* [ชนิด, รหัส, ข้อความ, ระดับเมื่อไม่ผ่าน: stop = ห้ามใช้, repair = ใช้ได้แต่แจ้งซ่อม] */
var DEFAULT_CHECKLIST = [
  ['unit', 'u1', 'สายไฟและสวิตช์ปกติ ไม่มีกลิ่นไหม้ ไม่มีน้ำรั่วใกล้ไฟ', 'stop'],
  ['unit', 'u2', 'เก้าอี้ปรับขึ้นลงและเอนได้ กดหยุดได้', 'stop'],
  ['unit', 'u3', 'หัวกรอหมุนปกติ มีน้ำหล่อเย็นออก', 'stop'],
  ['unit', 'u4', 'ที่ดูดน้ำลายและดูดแรงสูงดูดได้ดี', 'stop'],
  ['unit', 'u5', 'Triple syringe มีลมและน้ำ', 'stop'],
  ['unit', 'u6', 'น้ำใช้ใส ไม่มีกลิ่น ไม่มีตะกอน', 'stop'],
  ['unit', 'u7', 'โคมไฟส่องปากติด ปรับตำแหน่งได้', 'repair'],
  ['unit', 'u8', 'อ่างบ้วนปากและน้ำเติมแก้วทำงาน', 'repair'],
  ['unit', 'u9', 'เบาะและพนักพิงศีรษะไม่ฉีกขาด', 'repair'],
  ['light', 'l1', 'เปิดติด แสงออกสม่ำเสมอ (ถ้ามีเครื่องวัดแสง ค่าผ่านเกณฑ์)', 'stop'],
  ['light', 'l2', 'แท่งนำแสงหรือเลนส์ไม่แตกร้าว', 'stop'],
  ['light', 'l3', 'ตัวเครื่อง แบตเตอรี่ สายชาร์จ ไม่บวม ไม่ร้อนผิดปกติ', 'stop'],
  ['light', 'l4', 'ปลายแท่งนำแสงสะอาด ไม่มีเรซินเกาะ', 'repair'],
  ['light', 'l5', 'แผ่นกรองแสงกันตาอยู่ครบ', 'repair'],
  ['light', 'l6', 'ปุ่มกดและเสียงจับเวลาทำงาน แบตเก็บไฟได้', 'repair'],
  ['surg', 's1', 'เปิดติด ไม่มีรหัสผิดพลาดบนหน้าจอ', 'stop'],
  ['surg', 's2', 'สายไฟ มอเตอร์ และสายมอเตอร์ไม่ชำรุด', 'stop'],
  ['surg', 's3', 'Handpiece หมุนเรียบ ไม่สั่น ไม่ร้อน ล็อกหัวกรอแน่น', 'stop'],
  ['surg', 's4', 'ปั๊มน้ำเกลือหล่อเย็นทำงาน', 'stop'],
  ['surg', 's5', 'Foot control สั่งหมุนและหยุดได้', 'stop'],
  ['surg', 's6', 'ชุดปราศจากเชื้อพร้อมใช้ แถบบ่งชี้ผ่าน ไม่หมดอายุ', 'stop'],
  ['surg', 's7', 'หน้าจอและปุ่มปรับค่าใช้ได้ครบ', 'repair'],
  ['surg', 's8', 'รถเข็น ที่แขวน และอุปกรณ์เสริมอยู่ครบ', 'repair']
];

function checklistFromRows(rows) {
  var out = { unit: [], light: [], surg: [] };
  rows.forEach(function (r) {
    if (out[r[0]] && r[1] && r[2]) {
      out[r[0]].push({ id: String(r[1]), text: String(r[2]), level: r[3] === 'repair' ? 'repair' : 'stop' });
    }
  });
  return out;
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
        last: last && { time: last.time, by: last.by }
      };
    })
  };
}

function svcSubmit(store, loc, payload, now) {
  var by = cleanText(payload && payload.by, 60);
  if (!by) throw new Error('กรุณาระบุชื่อผู้เช็ก');
  var list = store.getChecklist(), tickets = store.getTickets();
  var rows = [], added = [];
  machinesFor(loc).forEach(function (m) {
    var ans = (payload.answers || {})[m.id] || {};
    var notes = (payload.notes || {})[m.id] || {};
    var fails = [], result = 'ok';
    list[m.type].forEach(function (item) {
      if (ans[item.id] !== 'ok' && ans[item.id] !== 'fail') {
        throw new Error('ยังเช็กไม่ครบ: ' + machineName(m.id) + ' - ' + item.text);
      }
      if (ans[item.id] === 'ok') return;
      var note = cleanText(notes[item.id], 200);
      fails.push(item.text + (note ? ' (' + note + ')' : ''));
      if (item.level === 'stop') result = 'stop';
      else if (result === 'ok') result = 'repair';
      var already = tickets.some(function (t) {
        return t.machine === m.id && t.item === item.id && t.status !== 'done';
      });
      if (already) return;
      added.push({
        id: now.stamp + '-' + m.id + '-' + item.id, machine: m.id, item: item.id, text: item.text,
        level: item.level, note: note, openedAt: now.date + ' ' + now.time, openedBy: by,
        status: 'open', sentAt: '', closedAt: '', closedBy: '', notified: ''
      });
    });
    rows.push({ date: now.date, time: now.time, loc: loc, machine: m.id, by: by, result: result, fails: fails.join('; ') });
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
        status: machineStatus(r.machine, all),
        open: all.filter(function (t) { return t.machine === r.machine && t.status !== 'done'; })
      };
    }),
    added: added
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
          return { id: m.id, type: m.type, status: machineStatus(m.id, tickets) };
        })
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
