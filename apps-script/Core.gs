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
    var row = { date: now.date, time: now.time, loc: loc, machine: m.id, by: by, result: 'ok', fails: '', light: '', passed: '', total: '' };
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
    row.total = list[m.type].length;
    row.passed = row.total - fails.length;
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

/* ---------- ประวัติและใบพิมพ์ ---------- */

function addDays(date, n) { return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10); }

function isOpen(date, holidays) {
  var d = new Date(date).getUTCDay();
  return d > 0 && d < 6 && holidays.indexOf(date) < 0;
}

function needDate(v) {
  if (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(Date.parse(v))) throw new Error('วันที่ไม่ถูกต้อง');
  return v;
}

function placeOf(m) { return m.place === 'room' ? 'ห้อง ' + m.no : 'ส่วนกลาง'; }

/* วันที่เริ่มใช้ระบบ: ก่อนหน้านี้ไม่นับว่า "ไม่ได้เช็ก" */
function startDate(checks, now) {
  return checks.reduce(function (min, c) { return c.date && c.date < min ? c.date : min; }, now.date);
}

function worstResult(rows) {
  var has = function (r) { return rows.some(function (x) { return x.result === r; }); };
  return has('stop') ? 'stop' : has('repair') ? 'repair' : rows.every(function (x) { return x.result === 'unused'; }) ? 'unused' : 'ok';
}

/* days มีอย่างน้อย 7 วันสำหรับตาราง 7 วันล่าสุด, rows เฉพาะช่วงที่เลือก ใหม่สุดอยู่บน */
function svcHistory(store, from, to, now) {
  needDate(from); needDate(to);
  if (to > now.date) to = now.date;
  if (from > to) from = to;
  if (addDays(from, 92) < to) throw new Error('เลือกได้ไม่เกิน 3 เดือนต่อครั้ง');
  var cfg = store.getConfig(), checks = store.getChecks(), holidays = store.getHolidays();
  var start = startDate(checks, now), latest = {}, days = [];
  checks.forEach(function (c) { latest[c.date + '|' + c.machine] = c; });
  var locs = locations(cfg);
  for (var d = addDays(to, -6) < from ? addDays(to, -6) : from; d <= to; d = addDays(d, 1)) {
    var day = { date: d, open: isOpen(d, holidays), cells: {} };
    locs.forEach(function (loc) {
      var rows = machinesFor(cfg, loc).map(function (m) { return latest[d + '|' + m.id]; }).filter(Boolean);
      day.cells[loc] = rows.length ? worstResult(rows) : !day.open ? 'closed' : d < start ? '' : 'miss';
    });
    days.push(day);
  }
  return {
    from: from, to: to, days: days,
    locs: locs.map(function (loc) { return { loc: loc, title: locTitle(cfg, loc), central: loc.indexOf('room-') !== 0 }; }),
    rows: checks.filter(function (c) { return c.date >= from && c.date <= to; }).map(function (c, i) {
      return {
        n: i, date: c.date, time: c.time, loc: c.loc, machine: c.machine, name: machineName(cfg, c.machine),
        place: c.loc.indexOf('room-') === 0 ? 'ห้อง ' + c.loc.slice(5) : 'ส่วนกลาง',
        by: c.by, result: c.result, fails: c.fails, light: c.light, passed: c.passed, total: c.total
      };
    }).sort(function (a, b) { return a.date + a.time < b.date + b.time ? 1 : a.date + a.time > b.date + b.time ? -1 : b.n - a.n; })
  };
}

/* ผลรายข้อของการเช็กหนึ่งครั้ง ถ้าส่งซ้ำในนาทีเดียวกันใช้ครั้งหลัง */
function itemsOf(details, check) {
  var order = [], byItem = {};
  details.forEach(function (d) {
    if (d.date !== check.date || d.time !== check.time || d.machine !== check.machine || d.by !== check.by) return;
    if (!byItem[d.item]) order.push(d.item);
    byItem[d.item] = d;
  });
  return order.map(function (k) { return byItem[k]; });
}

/* kind 'day' + 'yyyy-mm-dd' หรือ 'month' + 'yyyy-mm' : ข้อมูลใบพิมพ์ เครื่องละหนึ่งหน้า */
function svcReport(store, kind, period, machine, now) {
  var month = kind === 'month';
  var from = needDate(month ? period + '-01' : period);
  var to = month ? addDays(addDays(from, 31).slice(0, 8) + '01', -1) : from;
  var cfg = store.getConfig(), list = store.getChecklist(), checks = store.getChecks(), holidays = store.getHolidays();
  var tickets = store.getTickets(), details = store.getDetails(from, to), start = startDate(checks, now);
  var pages = [], missing = [];
  cfg.machines.forEach(function (m) {
    if (machine ? m.id !== machine : !m.active) return;
    var latest = {};
    checks.forEach(function (c) { if (c.machine === m.id && c.date >= from && c.date <= to) latest[c.date] = c; });
    if (!Object.keys(latest).length && !(month && machine)) { missing.push(m.name); return; }
    var page = {
      id: m.id, name: m.name, type: cfg.types[m.type].name, place: placeOf(m),
      tickets: tickets.filter(function (t) {
        return t.machine === m.id && t.openedAt.slice(0, 10) <= to && (t.status !== 'done' || t.closedAt.slice(0, 10) >= from);
      }).map(function (t) { return { text: t.text, note: t.note, openedAt: t.openedAt, sentAt: t.sentAt, closedAt: t.closedAt }; })
    };
    if (month) monthPage(page, m, latest);
    else {
      var c = latest[from];
      page.check = { date: c.date, time: c.time, by: c.by, result: c.result, fails: c.fails, passed: c.passed, total: c.total };
      page.items = itemsOf(details, c).filter(function (d) { return d.item; }).map(function (d) {
        var now_ = (list[m.type] || []).filter(function (i) { return i.id === d.item; })[0];
        return { name: d.itemName, result: d.result, note: d.note, level: now_ ? now_.level : '' };
      });
    }
    pages.push(page);
  });
  return { kind: kind, period: period, printed: now.date + ' ' + now.time, pages: pages, missing: missing };

  function monthPage(page, m, latest) {
    var rows = {}, order = (list[m.type] || []).map(function (i) { rows[i.id] = { name: i.name, marks: {} }; return i.id; });
    page.days = [];
    for (var d = from; d <= to; d = addDays(d, 1)) {
      var c = latest[d], open = isOpen(d, holidays);
      page.days.push({ date: d, open: open, by: c ? c.by : '', state: c ? c.result : !open ? 'closed' : d < start || d > now.date ? '' : 'miss' });
      if (c) itemsOf(details, c).forEach(function (x) {
        if (!x.item) return;
        if (!rows[x.item]) { rows[x.item] = { name: x.itemName, marks: {} }; order.push(x.item); }
        rows[x.item].marks[d] = x.result === 'ผ่าน' ? 'ok' : 'fail';
      });
    }
    page.items = order.map(function (k) { return rows[k]; });
  }
}

/* ---------- ตั้งค่าจากหน้าเว็บ: เขียนลงแท็บเดิมในชีต ---------- */
var SETTING_COLS = {
  Types: ['type', 'name', 'short', 'place', 'skippable', 'active'],
  Machines: ['id', 'type', 'no', 'name', 'active'],
  Checklist: ['type', 'id', 'name', 'pass', 'level', 'input'],
  Staff: ['name', 'role']
};

function svcSettings(store) {
  var cfg = store.getConfig(), list = store.getChecklist();
  return {
    staff: store.getRaw('Staff').filter(function (s) { return trim(s.name); }).map(function (s) {
      return { name: s.name, role: s.role, checker: isChecker(s.role) };
    }),
    problems: cfg.problems,
    types: cfg.order.map(function (code) {
      var t = cfg.types[code];
      return { type: code, name: t.name, short: t.short, place: t.place, active: t.active, items: list[code] || [] };
    }),
    machines: store.getRaw('Machines').filter(function (m) { return m.id; }).map(function (m) {
      var t = cfg.types[m.type] || { name: m.type, place: '' };
      return {
        id: m.id, type: m.type, typeName: t.name, no: m.no, name: m.name, active: !off(m.active),
        place: t.place === 'room' ? 'ห้อง ' + m.no : 'ส่วนกลาง', label: m.name || t.name + ' ' + m.no
      };
    })
  };
}

/* รหัสใหม่ใช้ตัวอักษรนำเดียวกับชนิดเดิม และไม่ซ้ำรหัสที่เคยใช้ เพราะประวัติผูกกับรหัส */
function prefixOf(ids, fallback) {
  var m = ids.length ? /^(.*?)\d+$/.exec(ids[0]) : null;
  return m && m[1] ? m[1] : fallback;
}

function svcSaveMachine(store, input) {
  if (input.newType) return svcNewKind(store, input);
  var raw = store.getRaw('Machines'), no = Number(input.no), type = String(input.type);
  var row = { no: String(no), name: cleanText(input.name, 60), active: input.active === false ? 'no' : 'yes' };
  var old = input.id && raw.filter(function (m) { return m.id === input.id; })[0];
  if (input.id && !old) throw new Error('ไม่พบเครื่องนี้ กรุณาโหลดหน้าใหม่');
  if (old) type = old.type;
  else {
    var used = raw.map(function (m) { return m.id; });
    store.getChecks().forEach(function (c) { used.push(c.machine); });
    var base = prefixOf(raw.filter(function (m) { return m.type === type; }).map(function (m) { return m.id; }), type.toUpperCase() + '_') + no;
    row.id = base;
    for (var i = 2; used.indexOf(row.id) >= 0; i++) row.id = base + '_' + i;
    row.type = type;
  }
  var next = raw.map(function (m) { return m === old ? { id: m.id, type: m.type, no: row.no, name: row.name, active: row.active } : m; });
  if (!old) next.push(row);
  var rows = function (name, objects) { return objects.map(function (o) { return SETTING_COLS[name].map(function (k) { return o[k]; }); }); };
  var types = rows('Types', store.getRaw('Types')), list = store.getChecklist();
  var before = store.getConfig().problems;
  var bad = configFrom(types, rows('Machines', next), list).problems.filter(function (p) { return before.indexOf(p) < 0; });
  if (bad.length) throw new Error(bad[0]);
  if (old) store.editRow('Machines', { id: old.id }, row);
  else store.addRow('Machines', row);
}

function svcSaveItem(store, input) {
  var raw = store.getRaw('Checklist'), type = String(input.type), name = cleanText(input.name, 100);
  if (!name) throw new Error('กรุณาใส่ชื่อรายการตรวจ');
  if (['stop', 'repair', 'tell'].indexOf(input.level) < 0) throw new Error('กรุณาเลือกผลเมื่อไม่ผ่าน');
  if (!store.getConfig().types[type]) throw new Error('ไม่พบชนิดเครื่องนี้');
  var row = { name: name, pass: cleanText(input.pass, 200), level: input.level };
  var mine = raw.filter(function (r) { return r.type === type && r.id; }).map(function (r) { return r.id; });
  if (input.id) {
    if (mine.indexOf(input.id) < 0) throw new Error('ไม่พบรายการนี้ กรุณาโหลดหน้าใหม่');
    return store.editRow('Checklist', { type: type, id: input.id }, row);
  }
  var prefix = prefixOf(mine, type.toUpperCase() + '_'), max = 0;
  /* นับรหัสของข้อที่ลบแล้วด้วย เพื่อไม่ให้ประวัติของสองข้อปนกัน */
  raw.map(function (r) { return r.id; }).concat(store.getTickets().map(function (t) { return t.item; })).forEach(function (id) {
    if (id.indexOf(prefix) === 0 && /^\d+$/.test(id.slice(prefix.length))) max = Math.max(max, Number(id.slice(prefix.length)));
  });
  row.type = type;
  row.id = prefix + (max < 9 ? '0' : '') + (max + 1);
  row.input = '';
  store.addRow('Checklist', row);
}

/* ลบข้อ = ย้ายชนิดเป็น "ลบแล้ว:..." แถวยังอยู่ในชีต กู้คืนได้ และรหัสไม่ถูกใช้ซ้ำ */
function svcDeleteItem(store, input) {
  var type = String(input.type), items = store.getChecklist()[type] || [];
  if (!items.some(function (i) { return i.id === input.id; })) throw new Error('ไม่พบรายการนี้ กรุณาโหลดหน้าใหม่');
  if (items.length === 1 && store.getConfig().machines.some(function (m) { return m.type === type && m.active; })) {
    throw new Error('ต้องเหลืออย่างน้อย 1 ข้อ เพราะยังมีเครื่องชนิดนี้ใช้งานอยู่');
  }
  store.editRow('Checklist', { type: type, id: input.id }, { type: 'ลบแล้ว:' + type });
}

/* old = แถวเดิมที่จะแก้ ไม่มี old = เพิ่มคนใหม่ โดยใช้แถวว่างของตำแหน่งเดียวกันก่อน */
function svcSaveStaff(store, input) {
  var raw = store.getRaw('Staff'), name = cleanText(input.name, 60), role = cleanText(input.role, 40), old = input.old;
  if (!name) throw new Error('กรุณาใส่ชื่อ');
  if (!role) throw new Error('กรุณาเลือกตำแหน่ง');
  var mine = old && raw.filter(function (s) { return s.name === old.name && s.role === old.role; })[0];
  if (old && !mine) throw new Error('ไม่พบชื่อนี้ กรุณาโหลดหน้าใหม่');
  if (raw.some(function (s) { return s !== mine && trim(s.name) === name; })) throw new Error('มีชื่อ "' + name + '" แล้ว');
  var row = { name: name, role: role };
  if (mine) store.editRow('Staff', { name: old.name, role: old.role }, row);
  else if (raw.some(function (s) { return s.name === '' && s.role === role; })) store.editRow('Staff', { name: '', role: role }, row);
  else store.addRow('Staff', row);
}

function svcDeleteStaff(store, input) {
  var match = { name: String(input.name), role: String(input.role) };
  if (!trim(match.name) || !store.getRaw('Staff').some(function (s) { return s.name === match.name && s.role === match.role; })) {
    throw new Error('ไม่พบชื่อนี้ กรุณาโหลดหน้าใหม่');
  }
  store.editRow('Staff', match, { name: '' });
}

/* เพิ่มชนิดใหม่พร้อม checklist และเครื่องแรกในครั้งเดียว ตรวจให้ครบก่อนเขียนแถวแรก */
function svcNewKind(store, input) {
  var t = input.newType, name = cleanText(t.name, 60), no = Number(input.no), raw = store.getRaw('Types');
  var items = String(t.items || '').split('\n').map(function (x) { return cleanText(x, 100); }).filter(Boolean);
  if (!name) throw new Error('กรุณาใส่ชื่อชนิดเครื่อง');
  if (raw.some(function (r) { return trim(r.name) === name; })) throw new Error('มีชนิด "' + name + '" แล้ว เลือกจากรายการได้เลย');
  if (!(no >= 1 && no % 1 === 0)) throw new Error('เลขห้องหรือเลขเครื่องต้องเป็นเลข 1 ขึ้นไป');
  if (!items.length) throw new Error('กรุณาใส่รายการตรวจอย่างน้อย 1 ข้อ');
  if (['stop', 'repair', 'tell'].indexOf(t.level) < 0) throw new Error('กรุณาเลือกผลเมื่อไม่ผ่าน');
  /* รหัสชนิดมาจากอักษรอังกฤษในชื่อ เช่น "เครื่อง Rotary" = rotary ถ้าไม่มีใช้ type1, type2 */
  var taken = raw.map(function (r) { return r.type.toLowerCase(); }).concat('room');
  var base = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20), code = base, n = 1;
  if (!/^[a-z]/.test(base) || base in {}) { base = 'type'; code = 'type1'; }
  while (taken.indexOf(code) >= 0) code = base + (++n);
  store.addRow('Types', { type: code, name: name, short: name, place: t.place === 'room' ? 'room' : 'central', skippable: t.skippable ? 'yes' : 'no', active: 'yes' });
  items.forEach(function (x) { svcSaveItem(store, { type: code, name: x, pass: '', level: t.level }); });
  svcSaveMachine(store, { type: code, no: no, name: input.name, active: input.active });
}

/* แท็บ Staff: role ว่างหรือมีคำว่า "ผู้ช่วย" = ผู้เช็ก, อื่น ๆ (ทันตแพทย์ หัวหน้า) = ผู้ดูรายงาน */
function isChecker(role) { return !trim(role) || trim(role).indexOf('ผู้ช่วย') >= 0; }

function staffFrom(rows) {
  var out = { checkers: [], viewers: [] };
  rows.forEach(function (r) {
    var name = trim(r.name);
    if (name) out[isChecker(r.role) ? 'checkers' : 'viewers'].push(name);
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
    tickets: tickets.filter(function (t) { return t.status !== 'done'; }).map(view)
      .sort(function (a, b) { return rank[a.level] - rank[b.level] || (a.openedAt < b.openedAt ? -1 : 1); }),
    closed: tickets.filter(function (t) { return t.status === 'done' && t.closedAt.slice(0, 7) === now.date.slice(0, 7); }).map(view)
      .sort(function (a, b) { return a.closedAt < b.closedAt ? 1 : -1; })
  };

  function view(t) {
    var o = {};
    for (var k in t) o[k] = t[k];
    var mine = cfg.machines.filter(function (m) { return m.id === t.machine; })[0];
    o.place = mine ? placeOf(mine) : '';
    o.days = Math.max(0, Math.round((Date.parse(now.date) - Date.parse(String(t.openedAt).slice(0, 10))) / 86400000)) || 0;
    o.name = machineName(cfg, t.machine) + (!mine || !mine.active ? ' (ไม่อยู่ในรายการใช้งาน)' : '');
    return o;
  }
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
