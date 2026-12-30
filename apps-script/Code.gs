/* เว็บแอป + Google Sheets
   สำคัญ: ฟังก์ชันที่ชื่อไม่ลงท้าย _ ถูกเรียกจากหน้าเว็บได้ จึงต้องตรวจสิทธิ์ทุกตัว */

var TZ = 'Asia/Bangkok';
var SHEETS = {
  Types: ['type', 'name', 'short', 'place', 'skippable', 'active'],
  Machines: ['id', 'type', 'no', 'name', 'active'],
  Checks: ['date', 'time', 'loc', 'machine', 'by', 'result', 'fails', 'light', 'passed', 'total'],
  History: ['date', 'time', 'loc', 'machine', 'machineName', 'item', 'itemName', 'result', 'note', 'by'],
  Baseline: ['machine', 'value', 'date', 'by'],
  Tickets: ['id', 'machine', 'item', 'text', 'level', 'note', 'openedAt', 'openedBy', 'status', 'sentAt', 'closedAt', 'closedBy', 'notified', 'photo'],
  Checklist: ['type', 'id', 'name', 'pass', 'level', 'input'],
  Staff: ['name', 'role'],
  Holidays: ['date'],
  Log: ['time', 'message']
};

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function setProp_(k, v) { PropertiesService.getScriptProperties().setProperty(k, v); }

function now_() {
  var d = new Date();
  return {
    date: Utilities.formatDate(d, TZ, 'yyyy-MM-dd'),
    time: Utilities.formatDate(d, TZ, 'HH:mm'),
    stamp: Utilities.formatDate(d, TZ, 'yyyyMMddHHmmss'),
    weekday: Number(Utilities.formatDate(d, TZ, 'u'))
  };
}

function sheet_(name) {
  var s = SpreadsheetApp.getActive().getSheetByName(name);
  if (!s) throw new Error('ยังไม่ได้รัน setup (ไม่พบแท็บ ' + name + ')');
  return s;
}

function makeSheet_(name) {
  var s = SpreadsheetApp.getActive().insertSheet(name);
  s.getRange(1, 1, s.getMaxRows(), SHEETS[name].length).setNumberFormat('@');
  s.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
  s.setFrozenRows(1);
  return s;
}

/* ชีตที่ติดตั้งก่อนมีแท็บ History จะได้แท็บนี้เองเมื่อส่งผลครั้งแรก */
function addDetails_(rows) {
  if (!SpreadsheetApp.getActive().getSheetByName('History')) makeSheet_('History');
  append_('History', rows);
}

/* แท็บนี้โตเร็ว จึงหาช่วงแถวจากคอลัมน์วันที่ แล้วอ่านเฉพาะช่วงนั้น */
function details_(from, to) {
  var s = SpreadsheetApp.getActive().getSheetByName('History'), head = SHEETS.History;
  if (!s || s.getLastRow() < 2) return [];
  var first = 0, last = 0;
  s.getRange(1, 1, s.getLastRow(), 1).getValues().forEach(function (r, i) {
    var d = cell_(r[0]);
    if (i && d >= from && d <= to) { first = first || i + 1; last = i + 1; }
  });
  if (!first) return [];
  return s.getRange(first, 1, last - first + 1, head.length).getValues().map(function (row) {
    var o = {};
    head.forEach(function (h, i) { o[h] = cell_(row[i]); });
    return o;
  }).filter(function (o) { return o.date >= from && o.date <= to; });
}

function cell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v);
}

function read_(name) {
  var values = sheet_(name).getDataRange().getValues();
  var head = SHEETS[name];
  return values.slice(1).map(function (row) {
    var o = {};
    head.forEach(function (h, i) { o[h] = cell_(row[i] === undefined ? '' : row[i]); });
    return o;
  });
}

/* เขียนเป็นข้อความล้วนเสมอ กันชีตแปลงวันที่เอง และกันข้อความที่ขึ้นต้นด้วย = กลายเป็นสูตร */
function append_(name, objects) {
  if (!objects.length) return;
  var s = sheet_(name), head = SHEETS[name];
  /* ชีตที่ติดตั้งก่อนมีคอลัมน์ใหม่ เติมหัวคอลัมน์ที่ขาดให้ */
  var top = s.getRange(1, 1, 1, head.length);
  if (top.getValues()[0].some(function (v) { return v === ''; })) top.setNumberFormat('@').setValues([head]);
  var range = s.getRange(s.getLastRow() + 1, 1, objects.length, head.length);
  range.setNumberFormat('@');
  range.setValues(objects.map(function (o) { return head.map(function (h) { return o[h] == null ? '' : String(o[h]); }); }));
}

function rows_(name) {
  return read_(name).map(function (o) { return SHEETS[name].map(function (h) { return o[h]; }); });
}

function config_() {
  return configFrom(rows_('Types'), rows_('Machines'), checklistFromRows(rows_('Checklist')));
}

function store_() {
  return {
    getConfig: config_,
    getChecklist: function () {
      return checklistFromRows(rows_('Checklist'));
    },
    getStaff: function () { return staffFrom(read_('Staff')); },
    getSettings: function () { return { min: Number(prop_('LIGHT_MIN') || 400), drop: Number(prop_('LIGHT_DROP') || 20) }; },
    getBaselines: function () { return read_('Baseline'); },
    addBaseline: function (row) { append_('Baseline', [row]); },
    getChecks: function () { return read_('Checks'); },
    getTickets: function () { return read_('Tickets'); },
    addChecks: function (rows) { append_('Checks', rows); },
    addDetails: addDetails_,
    addTickets: function (rows) { append_('Tickets', rows); },
    updateTicket: function (id, patch) { update_('Tickets', { id: id }, patch); },
    getDetails: details_,
    getHolidays: function () { return read_('Holidays').map(function (h) { return h.date; }); },
    getRaw: read_,
    addRow: function (name, row) { append_(name, [row]); },
    editRow: update_
  };
}

/* แก้เฉพาะช่องใน patch ของแถวแรกที่ทุกคอลัมน์ใน match ตรงกัน */
function update_(name, match, patch) {
  var s = sheet_(name), head = SHEETS[name];
  var at = read_(name).findIndex(function (r) { return Object.keys(match).every(function (k) { return r[k] === match[k]; }); });
  if (at < 0) return;
  Object.keys(patch).forEach(function (k) {
    s.getRange(at + 2, head.indexOf(k) + 1).setNumberFormat('@').setValue(patch[k]);
  });
}

function locked_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var out = fn();
    SpreadsheetApp.flush();
    return out;
  } finally {
    lock.releaseLock();
  }
}

function requireKey_(k) {
  if (!prop_('CHECK_KEY') || k !== prop_('CHECK_KEY')) throw new Error('ลิงก์ไม่ถูกต้อง กรุณาสแกน QR ที่ติดในห้อง');
}

function requirePin_(pin) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pinFails') || 0);
  if (fails >= 10) throw new Error('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที');
  if (!prop_('PIN') || String(pin) !== prop_('PIN')) {
    cache.put('pinFails', String(fails + 1), 600);
    throw new Error('PIN ไม่ถูกต้อง');
  }
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var boot = p.loc ? { page: 'check', loc: p.loc, k: p.k || '' } : { page: 'dash' };
  var t = HtmlService.createTemplateFromFile('App');
  t.boot = JSON.stringify(boot).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle('เช็กอุปกรณ์ทันตกรรม')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function apiCheckData(loc, k) {
  requireKey_(k);
  return svcCheckData(store_(), String(loc), now_());
}

function apiSubmit(loc, k, payload) {
  requireKey_(k);
  var result = locked_(function () { return svcSubmit(store_(), String(loc), payload, now_()); });
  savePhotos_(result.photos);
  delete result.photos;
  if (result.added.some(function (t) { return t.level === 'stop'; })) {
    /* บันทึกสำเร็จแล้ว ถ้าแจ้งเตือนพลาดต้องไม่ทำให้ผู้ช่วยเห็นว่าบันทึกไม่ได้ */
    try {
      result.notified = notify_('urgent', '🦷 พบเครื่องห้ามใช้: ' + result.title, result.added, []);
    } catch (err) {
      log_('แจ้งเตือนด่วนไม่สำเร็จ: ' + err.message);
    }
  }
  return result;
}

/* รูปเก็บในไดรฟ์ของเจ้าของสคริปต์ ไม่แชร์ให้ใคร หน้าสรุปดึงผ่าน apiPhoto ที่ต้องใช้ PIN */
function photoFolder_() {
  var id = prop_('PHOTO_FOLDER');
  if (id) return DriveApp.getFolderById(id);
  var folder = DriveApp.createFolder('รูปอุปกรณ์ชำรุด');
  setProp_('PHOTO_FOLDER', folder.getId());
  return folder;
}

/* รูปบันทึกไม่ได้ต้องไม่ทำให้ผลเช็กหาย */
function savePhotos_(photos) {
  photos.forEach(function (p) {
    try {
      var bytes = Utilities.base64Decode(p.data.slice(p.data.indexOf(',') + 1));
      var file = photoFolder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', p.id + '.jpg'));
      locked_(function () { store_().updateTicket(p.id, { photo: file.getId() }); });
    } catch (e) {
      log_('บันทึกรูปไม่สำเร็จ: ' + e.message);
    }
  });
}

function apiPhoto(pin, ticketId) {
  requirePin_(pin);
  var t = read_('Tickets').filter(function (x) { return x.id === ticketId; })[0];
  if (!t || !t.photo) throw new Error('ไม่มีรูป');
  var blob = DriveApp.getFileById(t.photo).getBlob();
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(blob.getBytes());
}

function apiDashboard(pin) {
  requirePin_(pin);
  return board_();
}

/* ผู้ที่มี PIN เปิดหน้าเช็กจากหน้าหลักได้ จึงได้กุญแจลิงก์เดียวกับใน QR */
function board_() {
  var d = svcDashboard(store_(), now_());
  d.key = prop_('CHECK_KEY');
  return d;
}

function apiHistory(pin, from, to) {
  requirePin_(pin);
  return svcHistory(store_(), String(from), String(to), now_());
}

function apiHistoryDetail(pin, date, time, machine, by) {
  requirePin_(pin);
  return itemsOf(details_(needDate(String(date)), String(date)), { date: String(date), time: String(time), machine: String(machine), by: String(by) });
}

function apiReport(pin, kind, period, machine) {
  requirePin_(pin);
  return svcReport(store_(), String(kind), String(period), String(machine || ''), now_());
}

function settings_() {
  var out = svcSettings(store_());
  out.line = !!(prop_('LINE_TOKEN') && prop_('GROUP_ID'));
  out.emails = prop_('EMAILS').split(',').filter(function (x) { return x.trim(); }).length;
  return out;
}

function apiSettings(pin) {
  requirePin_(pin);
  return settings_();
}

/* ทุกการแก้ไขบันทึกชื่อผู้แก้ในแท็บ Log */
function apiSave(pin, kind, input, by) {
  requirePin_(pin);
  by = cleanText(by, 60);
  if (!by) throw new Error('กรุณาระบุชื่อผู้บันทึก');
  return locked_(function () {
    if (kind === 'machine') svcSaveMachine(store_(), input);
    else if (kind === 'item') svcSaveItem(store_(), input);
    else if (kind === 'type') svcSaveType(store_(), input);
    else if (kind === 'staff') svcSaveStaff(store_(), input);
    else if (kind === 'delete-item') svcDeleteItem(store_(), input);
    else if (kind === 'delete-staff') svcDeleteStaff(store_(), input);
    else throw new Error('คำสั่งไม่ถูกต้อง');
    log_('ตั้งค่า: ' + by + ' แก้ ' + kind + ' ' + cleanText(JSON.stringify(input), 400));
    SpreadsheetApp.flush();
    return settings_();
  });
}

function apiTicket(pin, id, action, by) {
  requirePin_(pin);
  return locked_(function () {
    svcTicket(store_(), String(id), String(action), by, now_());
    SpreadsheetApp.flush();
    return board_();
  });
}

function apiBaseline(pin, machine, value, by) {
  requirePin_(pin);
  return locked_(function () {
    svcBaseline(store_(), String(machine), value, by, now_());
    SpreadsheetApp.flush();
    return board_();
  });
}

function apiQr(pin) {
  requirePin_(pin);
  var base = prop_('WEBAPP_URL') || ScriptApp.getService().getUrl();
  var cfg = config_();
  return locations(cfg).map(function (loc) {
    return { title: locTitle(cfg, loc), url: base + '?loc=' + loc + '&k=' + encodeURIComponent(prop_('CHECK_KEY')) };
  });
}
