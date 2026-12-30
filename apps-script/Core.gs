/* ตรรกะหลัก ไม่เรียกบริการของ Google ใช้ร่วมกันทั้งระบบจริง หน้าทดลอง และชุดทดสอบ */

/* ค่าเริ่มต้นที่ setup เขียนลงชีต หลังจากนั้นแก้ในชีตได้เลย
   Types: [ชนิด, ชื่อ, ชื่อสั้น, room = ประจำห้อง / central = ส่วนกลาง, กด "ไม่ได้ใช้วันนี้" ได้, ใช้งาน] */
var DEFAULT_TYPES = [
  ['unit', 'ยูนิต', 'ยูนิต', 'room', 'no', 'yes'],
  ['light', 'Light cure', 'Light cure', 'room', 'no', 'yes'],
  ['surg', 'เครื่องผ่าฟันคุด', 'เครื่องผ่า', 'central', 'yes', 'yes']
];

/* Machines: [รหัสเครื่อง, ชนิด, เลขห้องหรือเลขเครื่อง, ชื่อเรียกเอง (ว่างได้), ใช้งาน] */
var DEFAULT_MACHINES = (function () {
  var out = [];
  for (var i = 1; i <= 8; i++) out.push(['U' + i, 'unit', String(i), '', 'yes'], ['L' + i, 'light', String(i), '', 'yes']);
  out.push(['S1', 'surg', '1', '', 'yes'], ['S2', 'surg', '2', '', 'yes']);
  return out;
})();

/* [ชนิด, รหัส, รายการ, ผ่านเมื่อ, ระดับเมื่อไม่ผ่าน, ชนิดช่องกรอก]
   ระดับ: stop = ห้ามใช้, repair = แจ้งซ่อม, tell = แจ้งทันตแพทย์ก่อนใช้ (ไม่เปิดเรื่องซ่อม) */
var DEFAULT_CHECKLIST = [
  ['unit', 'U01', 'เปิดสวิตช์หลัก', 'แผงควบคุมติด ไม่มีไฟหรือเสียงเตือน', 'stop', ''],
  ['unit', 'U02', 'แรงดันลมและน้ำ', 'แรงลมอยู่ในช่วงปกติ ไม่มีเสียงลมรั่ว', 'stop', ''],
  ['unit', 'U03', 'ขวดน้ำของยูนิต', 'เติมน้ำสะอาดตามที่ฝ่ายกำหนด ขันแน่น ไม่รั่ว', 'repair', ''],
  ['unit', 'U04', 'ไล่น้ำในสาย 2 นาที', 'เปิดไล่น้ำหัวกรอ, Triple Syringe ,และที่เติมน้ำบ้วนปาก', 'repair', ''],
  ['unit', 'U05', 'Triple syringe', 'ลม น้ำ และสเปรย์ออกปกติ ไม่มีน้ำปนในลม', 'repair', ''],
  ['unit', 'U06', 'หัวกรอเร็วและหัวกรอช้า', 'หมุน ไม่มีเสียงผิดปกติ น้ำสเปรย์ออก ไฟที่หัวติด (ถ้ามี)', 'stop', ''],
  ['unit', 'U07', 'Suction และ High power suction', 'แรงดูดดีทั้งสองสาย', 'stop', ''],
  ['unit', 'U08', 'ตัวกรองดูดและอ่างบ้วนปาก', 'สะอาด ไม่อุดตัน น้ำไหลลงดี', 'repair', ''],
  ['unit', 'U09', 'เตียงและแป้นเท้า', 'ขึ้นลง เอนหลัง กลับตำแหน่ง และหยุดทันทีเมื่อปล่อยปุ่ม', 'stop', ''],
  ['unit', 'U10', 'ไฟส่องปาก', 'ติด ปรับความสว่างและตำแหน่งได้', 'repair', ''],
  ['unit', 'U11', 'รอยรั่วซึม', 'ไม่มีน้ำหรือลมรั่วใต้ยูนิตและตามข้อต่อ', 'stop', ''],
  ['unit', 'U12', 'ความสะอาด', 'เช็ดฆ่าเชื้อพื้นผิวและติดแผ่นกันเปื้อนแล้ว', 'repair', ''],
  ['light', 'L01', 'แบตเตอรี่และแท่นชาร์จ', 'ชาร์จเต็ม ไฟแท่นชาร์จติด', 'repair', ''],
  ['light', 'L02', 'ปุ่มและตัวตั้งเวลา', 'ฉายได้ทุกโหมด ตั้งเวลาตรง มีเสียงสัญญาณครบ', 'repair', ''],
  ['light', 'L03', 'ปลายแท่งนำแสง', 'ไม่แตก ไม่บิ่น ไม่มีคราบเรซินติด', 'stop', ''],
  ['light', 'L04', 'ค่าความเข้มแสง (เครื่องวัดแสง)', 'กรอกค่าที่วัดได้ ระบบตัดสินให้', 'stop', 'number'],
  ['light', 'L05', 'ปลอกพลาสติกคลุม', 'ใส่ปลอกใหม่ เช็ดฆ่าเชื้อตัวเครื่องแล้ว', 'repair', ''],
  ['light', 'L06', 'แผ่นกรองแสงหรือแว่นสีส้ม', 'อยู่ครบ ไม่แตก', 'repair', ''],
  ['surg', 'S01', 'เปิดเครื่อง', 'จอติด ไม่มีรหัสข้อผิดพลาด (error)', 'stop', ''],
  ['surg', 'S02', 'แป้นเท้า', 'เดินหน้า ถอยหลัง เปลี่ยนโปรแกรม และเปิดปิดปั๊มน้ำได้ครบ', 'stop', ''],
  ['surg', 'S03', 'สายมอเตอร์และปลั๊ก', 'ไม่มีรอยแตกหรือฉีก ข้อต่อแน่น', 'stop', ''],
  ['surg', 'S04', 'มอเตอร์', 'เดินตัวเปล่า 10 วินาที หมุนเรียบ ไม่สั่น ไม่มีเสียงผิด ไม่ร้อน', 'stop', ''],
  ['surg', 'S05', 'หัวกรอผ่าตัด', 'นึ่งแล้ว ซองไม่ขาด แถบบ่งชี้เปลี่ยนสี ยังไม่หมดอายุ', 'stop', ''],
  ['surg', 'S06', 'อัตราทดของหัว', 'ค่าบนเครื่องตรงกับหัวกรอที่จะใช้', 'repair', ''],
  ['surg', 'S07', 'สายน้ำเกลือ', 'ใส่ชุดใหม่ ไม่ซ้ำคนไข้ ปลายสายไม่หักพับ', 'stop', ''],
  ['surg', 'S08', 'ปั๊มน้ำเกลือ', 'น้ำเกลือไหลออกปลายหัว ปรับระดับได้ ไม่รั่ว', 'stop', ''],
  ['surg', 'S09', 'น้ำเกลือ', 'มีขวดสำรองพอ ยังไม่หมดอายุ', 'repair', ''],
  ['surg', 'S10', 'ความสะอาด', 'เช็ดฆ่าเชื้อตัวเครื่องและแป้นเท้า คลุมพลาสติกแล้ว', 'repair', '']
];

function checklistFromRows(rows) {
  var out = {};
  rows.forEach(function (r) {
    var type = trim(r[0]);
    if (!type || !trim(r[1]) || !trim(r[2])) return;
    var level = trim(r[4]).toLowerCase();
    (out[type] = out[type] || []).push({
      id: trim(r[1]), name: trim(r[2]), pass: trim(r[3]),
      level: level === 'repair' || level === 'tell' ? level : 'stop',
      /* ช่องตัวเลขมีกติกาเฉพาะความเข้มแสง ชนิดอื่นจึงเป็นปุ่มผ่าน/ไม่ผ่าน */
      input: type === 'light' && trim(r[5]).toLowerCase() === 'number' ? 'number' : ''
    });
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

function trim(v) { return String(v == null ? '' : v).trim(); }
function off(v) { return ['no', 'n', 'false', '0', 'เลิกใช้', 'ไม่'].indexOf(trim(v).toLowerCase()) >= 0; }
function on(v) { return ['yes', 'y', 'true', '1', 'ใช่'].indexOf(trim(v).toLowerCase()) >= 0; }

/* แปลงแถวจากชีตเป็นรายการอุปกรณ์ แถวที่ใช้ไม่ได้จะถูกรายงานใน problems ไม่หายไปเงียบ ๆ */
function configFrom(typeRows, machineRows, checklist) {
  var cfg = { types: {}, order: [], machines: [], problems: [] };
  typeRows.forEach(function (r) {
    var code = trim(r[0]), place = trim(r[3]).toLowerCase();
    if (!code) return;
    if (!/^[A-Za-z0-9_]+$/.test(code) || code === 'room') return cfg.problems.push('Types: รหัสชนิด "' + code + '" ใช้ไม่ได้ ใช้ตัวอังกฤษ ตัวเลข หรือ _ และห้ามใช้คำว่า room');
    if (cfg.types[code]) return cfg.problems.push('Types: มีชนิด "' + code + '" ซ้ำ');
    if (place === 'ประจำห้อง') place = 'room';
    if (place === 'ส่วนกลาง') place = 'central';
    if (place !== 'room' && place !== 'central') return cfg.problems.push('Types: ชนิด "' + code + '" ช่อง place ต้องเป็น room หรือ central');
    cfg.types[code] = { name: trim(r[1]) || code, short: trim(r[2]) || trim(r[1]) || code, place: place, skippable: on(r[4]), active: !off(r[5]) };
    cfg.order.push(code);
  });
  var ids = {}, spots = {};
  machineRows.forEach(function (r) {
    var id = trim(r[0]), code = trim(r[1]), no = Number(trim(r[2])), type = cfg.types[code];
    if (!id) return;
    if (!/^[A-Za-z0-9_]+$/.test(id)) return cfg.problems.push('Machines: รหัสเครื่อง "' + id + '" ใช้ได้เฉพาะตัวอังกฤษ ตัวเลข หรือ _');
    if (ids[id]) return cfg.problems.push('Machines: รหัสเครื่อง "' + id + '" ซ้ำ แถวหลังถูกข้าม');
    ids[id] = true;
    if (!type) return cfg.problems.push('Machines: เครื่อง "' + id + '" ระบุชนิด "' + code + '" ที่ไม่มีในแท็บ Types');
    if (!(no >= 1 && no % 1 === 0)) return cfg.problems.push('Machines: เครื่อง "' + id + '" ช่อง no ต้องเป็นเลข 1 ขึ้นไป');
    var active = !off(r[4]) && type.active;
    if (active && type.place === 'central') {
      if (spots[code + '-' + no]) return cfg.problems.push('Machines: เครื่อง "' + id + '" ใช้เลขซ้ำกับเครื่องชนิดเดียวกัน');
      spots[code + '-' + no] = true;
    }
    if (active && !(checklist[code] || []).length) {
      cfg.problems.push('เครื่อง "' + id + '" ยังไม่แสดง เพราะชนิด "' + code + '" ยังไม่มีรายการในแท็บ Checklist');
      active = false;
    }
    cfg.machines.push({
      id: id, type: code, no: no, place: type.place, active: active,
      name: trim(r[3]) || type.name + ' ' + no
    });
  });
  cfg.machines.sort(function (a, b) { return cfg.order.indexOf(a.type) - cfg.order.indexOf(b.type) || a.no - b.no; });
  return cfg;
}

function locOf(m) { return m.place === 'room' ? 'room-' + m.no : m.type + '-' + m.no; }

/* จุดเช็ก (หนึ่งจุด = หนึ่ง QR): ห้องที่มีเครื่องใช้งาน แล้วตามด้วยเครื่องส่วนกลางทีละเครื่อง */
function locations(cfg) {
  var rooms = [], central = [];
  cfg.machines.forEach(function (m) {
    if (!m.active) return;
    if (m.place !== 'room') central.push(locOf(m));
    else if (rooms.indexOf(m.no) < 0) rooms.push(m.no);
  });
  return rooms.sort(function (a, b) { return a - b; }).map(function (n) { return 'room-' + n; }).concat(central);
}

function machinesFor(cfg, loc) {
  var out = cfg.machines.filter(function (m) { return m.active && locOf(m) === loc; });
  if (!out.length) throw new Error('ไม่พบห้องหรือเครื่องนี้ หรือเลิกใช้แล้ว กรุณาสแกน QR ใหม่');
  return out;
}

function machineName(cfg, id) {
  var m = cfg.machines.filter(function (x) { return x.id === id; })[0];
  return m ? m.name : 'เครื่อง ' + id;
}

function locTitle(cfg, loc) {
  return loc.indexOf('room-') === 0 ? 'ห้อง ' + loc.slice(5) : machinesFor(cfg, loc)[0].name;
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
  var cfg = store.getConfig(), list = store.getChecklist(), tickets = store.getTickets(), checks = store.getChecks();
  return {
    loc: loc,
    title: locTitle(cfg, loc),
    date: now.date,
    staff: store.getStaff().checkers,
    machines: machinesFor(cfg, loc).map(function (m) {
      var last = null;
      checks.forEach(function (c) { if (c.machine === m.id && c.date === now.date) last = c; });
      return {
        id: m.id, type: m.type, name: m.name, items: list[m.type], skippable: cfg.types[m.type].skippable,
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
  var cfg = store.getConfig(), list = store.getChecklist(), tickets = store.getTickets();
  var rows = [], added = [], notices = [], photos = [], details = [];
  /* เก็บชื่อข้อ ณ วันที่เช็ก แก้ Checklist ภายหลังแล้วประวัติเดิมไม่เปลี่ยน */
  function detail(m, item, result, note) {
    details.push({
      date: now.date, time: now.time, loc: loc, machine: m.id, machineName: m.name,
      item: item ? item.id : '', itemName: item ? item.name : '', result: result, note: note, by: by
    });
  }
  machinesFor(cfg, loc).forEach(function (m) {
    var row = { date: now.date, time: now.time, loc: loc, machine: m.id, by: by, result: 'ok', fails: '', light: '' };
    rows.push(row);
    if (cfg.types[m.type].skippable && (payload.unused || {})[m.id]) {
      row.result = 'unused';
      detail(m, null, 'ไม่ได้ใช้', '');
      return;
    }
    var ans = (payload.answers || {})[m.id] || {};
    var notes = (payload.notes || {})[m.id] || {};
    var fails = [];
    list[m.type].forEach(function (item) {
      var note = cleanText(notes[item.id], 200), failed;
      if (item.input === 'number') {
        var value = readingOf(ans[item.id]);
        if (value === null) throw new Error('กรุณากรอกตัวเลข: ' + m.name + ' - ' + item.name);
        var floor = lightFloor(baselineOf(store, m.id), store.getSettings());
        row.light = value;
        failed = value < floor;
        if (failed) note = cleanText('วัดได้ ' + value + ' ต้องไม่ต่ำกว่า ' + floor + ' ' + note, 200);
      } else {
        if (ans[item.id] !== 'ok' && ans[item.id] !== 'fail') {
          throw new Error('ยังเช็กไม่ครบ: ' + m.name + ' - ' + item.name);
        }
        failed = ans[item.id] === 'fail';
        if (failed && !note) throw new Error('กรุณาอธิบายอาการ: ' + m.name + ' - ' + item.name);
      }
      detail(m, item, failed ? 'ไม่ผ่าน' : 'ผ่าน', failed || item.input !== 'number' ? (failed ? note : '') : row.light + ' mW/cm²');
      if (!failed) return;
      fails.push(item.name + (note ? ' (' + note + ')' : ''));
      if (item.level === 'tell') {
        notices.push(m.name + ': ' + item.name);
        return;
      }
      if (item.level === 'stop') row.result = 'stop';
      else if (row.result === 'ok') row.result = 'repair';
      var photo = String(((payload.photos || {})[m.id] || {})[item.id] || '');
      if (photo && (photo.indexOf('data:image/jpeg;base64,') !== 0 || photo.length > 2000000)) photo = '';
      var already = tickets.filter(function (t) {
        return t.machine === m.id && t.item === item.id && t.status !== 'done';
      })[0];
      if (already) {
        if (photo && !already.photo) photos.push({ id: already.id, data: photo });
        return;
      }
      if (photo) photos.push({ id: now.stamp + '-' + m.id + '-' + item.id, data: photo });
      added.push({
        id: now.stamp + '-' + m.id + '-' + item.id, machine: m.id, item: item.id, text: item.name,
        level: item.level, note: note, openedAt: now.date + ' ' + now.time, openedBy: by,
        status: 'open', sentAt: '', closedAt: '', closedBy: '', notified: '', photo: ''
      });
    });
    row.fails = fails.join('; ');
  });
  store.addChecks(rows);
  store.addDetails(details);
  if (added.length) store.addTickets(added);
  var all = store.getTickets();
  return {
    title: locTitle(cfg, loc),
    time: now.time,
    machines: rows.map(function (r) {
      return {
        name: machineName(cfg, r.machine),
        unused: r.result === 'unused',
        light: r.light,
        status: machineStatus(r.machine, all),
        open: all.filter(function (t) { return t.machine === r.machine && t.status !== 'done'; })
      };
    }),
    added: added,
    photos: photos,
    notified: '',
    notices: notices
  };
}

/* รายวัน (ระบุวัน) หรือรายเครื่อง (ระบุเครื่อง 30 ครั้งล่าสุด) การส่งหนึ่งครั้ง = หนึ่งรายการ ใหม่สุดอยู่บน */
function svcHistory(store, date, machine) {
  var cfg = store.getConfig(), out = [], seen = {};
  store.getChecks().forEach(function (c) {
    if (machine ? c.machine !== machine : c.date !== date) return;
    var key = [c.date, c.time, c.loc, c.by].join('|');
    if (!seen[key]) out.push(seen[key] = { date: c.date, time: c.time, loc: c.loc, by: c.by, title: placeName(cfg, c.loc, c.machine), machines: [] });
    seen[key].machines.push({ id: c.machine, name: machineName(cfg, c.machine), result: c.result, fails: c.fails, light: c.light });
  });
  out.sort(function (a, b) { return a.date + a.time < b.date + b.time ? 1 : a.date + a.time > b.date + b.time ? -1 : 0; });
  return machine ? out.slice(0, 30) : out;
}

function placeName(cfg, loc, machine) {
  return loc.indexOf('room-') === 0 ? 'ห้อง ' + loc.slice(5) : machineName(cfg, machine);
}

/* แท็บ Staff: role ว่างหรือมีคำว่า "ผู้ช่วย" = ผู้เช็ก, อื่น ๆ (ทันตแพทย์ หัวหน้า) = ผู้ดูรายงาน */
function staffFrom(rows) {
  var out = { checkers: [], viewers: [] };
  rows.forEach(function (r) {
    var name = String(r.name).trim(), role = String(r.role || '').trim();
    if (name) out[!role || role.indexOf('ผู้ช่วย') >= 0 ? 'checkers' : 'viewers'].push(name);
  });
  return out;
}

function defaultStaff() {
  var rows = [];
  for (var i = 0; i < 25; i++) rows.push(['', i < 12 ? 'ผู้ช่วย' : i < 24 ? 'ทันตแพทย์' : 'หัวหน้า']);
  return rows;
}

function svcDashboard(store, now) {
  var cfg = store.getConfig(), tickets = store.getTickets(), checks = store.getChecks();
  var rank = { stop: 0, repair: 1 };
  return {
    date: now.date,
    time: now.time,
    problems: cfg.problems,
    viewers: store.getStaff().viewers,
    machines: cfg.machines.map(function (m) { return { id: m.id, name: machineName(cfg, m.id) }; }),
    locations: locations(cfg).map(function (loc) {
      var last = null;
      checks.forEach(function (c) { if (c.loc === loc && c.date === now.date) last = c; });
      return {
        loc: loc, title: locTitle(cfg, loc), central: loc.indexOf('room-') !== 0, checked: last && { time: last.time, by: last.by },
        machines: machinesFor(cfg, loc).map(function (m) {
          var row = null;
          checks.forEach(function (c) { if (c.machine === m.id && c.date === now.date) row = c; });
          var sent = tickets.filter(function (t) { return t.machine === m.id && t.status === 'sent'; })[0];
          return {
            id: m.id, label: cfg.types[m.type].short, status: machineStatus(m.id, tickets),
            unused: !!row && row.result === 'unused', sentAt: sent ? sent.sentAt.slice(0, 10) : ''
          };
        })
      };
    }),
    lights: cfg.machines.filter(function (m) { return m.active && m.type === 'light'; }).map(function (m) {
      var last = null;
      checks.forEach(function (c) { if (c.machine === m.id && c.light !== '' && c.light != null) last = c; });
      return {
        id: m.id, name: m.name, baseline: baselineOf(store, m.id),
        last: last && { value: Number(last.light), date: last.date }
      };
    }),
    tickets: tickets.filter(function (t) { return t.status !== 'done'; })
      .map(function (t) {
        var o = {};
        for (var k in t) o[k] = t[k];
        var mine = cfg.machines.filter(function (m) { return m.id === t.machine; })[0];
        var gone = !mine || !mine.active;
        o.place = mine && mine.place === 'room' ? 'ห้อง ' + mine.no : 'ส่วนกลาง';
        o.days = Math.max(0, Math.round((Date.parse(now.date) - Date.parse(String(t.openedAt).slice(0, 10))) / 86400000)) || 0;
        o.name = machineName(cfg, t.machine) + (gone ? ' (ไม่อยู่ในรายการใช้งาน)' : '');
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
  if (!store.getConfig().machines.some(function (m) { return m.id === machine && m.active && m.type === 'light'; })) throw new Error('ไม่พบเครื่องฉายแสงนี้');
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

function ticketLine(cfg, t) {
  return '• ' + machineName(cfg, t.machine) + ': ' + t.text + (t.note ? ' (' + t.note + ')' : '');
}

function buildMessage(cfg, heading, tickets, unchecked, url) {
  var row = function (t) { return ticketLine(cfg, t); };
  var lines = [heading];
  var stop = tickets.filter(function (t) { return t.level === 'stop'; });
  var repair = tickets.filter(function (t) { return t.level === 'repair'; });
  if (stop.length) lines.push('', '⛔ ห้ามใช้', stop.map(row).join('\n'));
  if (repair.length) lines.push('', '🔧 ใช้ได้ แต่แจ้งซ่อม', repair.map(row).join('\n'));
  if (!tickets.length) lines.push('', 'ไม่มีเรื่องค้างซ่อม');
  if (unchecked.length) lines.push('', 'ยังไม่เช็ก: ' + unchecked.map(function (l) { return locTitle(cfg, l); }).join(', '));
  if (url) lines.push('', 'ดูสรุป: ' + url);
  var text = lines.join('\n');
  return text.length > 4900 ? text.slice(0, 4900) + '…' : text;
}

function uncheckedToday(cfg, checks, date) {
  return locations(cfg).filter(function (loc) {
    return !checks.some(function (c) { return c.loc === loc && c.date === date; });
  });
}
