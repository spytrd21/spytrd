/* เว็บแอป + Google Sheets
   สำคัญ: ฟังก์ชันที่ชื่อไม่ลงท้าย _ ถูกเรียกจากหน้าเว็บได้ จึงต้องตรวจสิทธิ์ทุกตัว */

var TZ = 'Asia/Bangkok';
var SHEETS = {
  Types: ['type', 'name', 'short', 'place', 'skippable', 'active'],
  Machines: ['id', 'type', 'no', 'name', 'active', 'asset', 'model', 'since', 'freq', 'weekday', 'freqs'],
  Checks: ['date', 'time', 'loc', 'machine', 'by', 'result', 'fails', 'light', 'passed', 'total'],
  History: ['date', 'time', 'loc', 'machine', 'machineName', 'item', 'itemName', 'result', 'note', 'by'],
  Baseline: ['machine', 'value', 'date', 'by'],
  Tickets: ['id', 'machine', 'item', 'text', 'level', 'note', 'openedAt', 'openedBy', 'status', 'sentAt', 'closedAt', 'closedBy', 'notified', 'photo'],
  Checklist: ['type', 'id', 'name', 'pass', 'level', 'input', 'freq'],
  Staff: ['name', 'role', 'fullName', 'initials', 'phone', 'email', 'rights', 'active'],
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
  return s.getRange(first, 1, last - first + 1, head.length).getValues().map(function (row) { return toObject_(head, row); }).filter(function (o) { return o.date >= from && o.date <= to; });
}

function cell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v);
}

function read_(name) {
  var values = sheet_(name).getDataRange().getValues();
  var head = SHEETS[name];
  return values.slice(1).map(function (row) { return toObject_(head, row); });
}

function toObject_(head, row) {
  var o = {};
  head.forEach(function (h, i) { o[h] = cell_(row[i] === undefined ? '' : row[i]); });
  return o;
}

/* เขียนเป็นข้อความล้วนเสมอ กันชีตแปลงวันที่เอง และกันข้อความที่ขึ้นต้นด้วย = กลายเป็นสูตร */
function append_(name, objects) {
  if (!objects.length) return;
  var s = sheet_(name), head = SHEETS[name];
  heads_(s, head);
  var range = s.getRange(s.getLastRow() + 1, 1, objects.length, head.length);
  range.setNumberFormat('@');
  range.setValues(objects.map(function (o) { return head.map(function (h) { return o[h] == null ? '' : String(o[h]); }); }));
}

/* ชีตที่ติดตั้งก่อนมีคอลัมน์ใหม่ เติมหัวคอลัมน์ที่ขาดให้ */
function heads_(s, head) {
  var top = s.getRange(1, 1, 1, head.length);
  if (top.getValues()[0].some(function (v) { return v === ''; })) top.setNumberFormat('@').setValues([head]);
}

/* ---------- แคช: ชีตตั้งค่าเปลี่ยนไม่บ่อย จึงเก็บไว้ในแคชของสคริปต์ ----------
   ทุกค่าติดเลขรุ่นที่อ่านไว้ก่อนเปิดชีต เมื่อแก้จากหน้าเว็บหรือพิมพ์ในชีต เลขรุ่นเปลี่ยนและค่าเดิมใช้ไม่ได้ทันที
   ลบทั้งแถวในชีตไม่เรียก onEdit จึงมีผลภายใน 10 นาที */
var CONF = ['Types', 'Machines', 'Checklist', 'Staff', 'Holidays', 'Baseline'];

function cached_(key, seconds, make) {
  var cache = CacheService.getScriptCache(), hit = cache.getAll([key, 'rev']), rev = hit.rev;
  if (rev && hit[key]) {
    var old = JSON.parse(hit[key]);
    if (old.rev === rev) return old.data;
  }
  if (!rev) { rev = Utilities.getUuid(); cache.put('rev', rev, 21600); }
  var data = make();
  try { cache.put(key, JSON.stringify({ rev: rev, data: data }), seconds); } catch (e) { /* ใหญ่เกินแคช ใช้ค่าที่อ่านได้ต่อ */ }
  return data;
}
/* ต้องเขียนลงชีตให้เสร็จก่อนเปลี่ยนรุ่น ไม่เช่นนั้นคำขออื่นอาจเก็บค่าเก่าในรุ่นใหม่ */
function stale_() {
  SpreadsheetApp.flush();
  CacheService.getScriptCache().put('rev', Utilities.getUuid(), 21600);
}
function onEdit() { stale_(); }

function readConf_() {
  var out = {};
  CONF.forEach(function (name) { out[name] = read_(name); });
  return out;
}

function config_() { return store_().getConfig(); }

/* ผลเช็กล่าสุดราว 3 เดือน ถ้าแถวไม่ได้เรียงตามวันที่จะอ่านทั้งแท็บแทน */
var RECENT = 1200;
function recent_(all) {
  var s = sheet_('Checks'), n = s.getLastRow(), head = SHEETS.Checks;
  if (n <= RECENT + 1) return all();
  var rows = s.getRange(n - RECENT + 1, 1, RECENT, head.length).getValues().map(function (row) { return toObject_(head, row); });
  return rows.every(function (r, i) { return !i || rows[i - 1].date <= r.date; }) ? rows : all();
}

/* อ่านแต่ละแท็บไม่เกินหนึ่งครั้งต่อคำขอ fresh = ไม่ใช้แคช สำหรับงานที่จะเขียนชีตตั้งค่า */
function store_(fresh) {
  var memo = {}, conf = null, cfg = null, list = null;
  function get(name) {
    if (CONF.indexOf(name) < 0) return memo[name] || (memo[name] = read_(name));
    conf = conf || (fresh ? readConf_() : cached_('conf', 600, readConf_));
    return conf[name];
  }
  function rows(name) { return get(name).map(function (o) { return SHEETS[name].map(function (h) { return o[h]; }); }); }
  function wrote(name) {
    delete memo[name];
    if (CONF.indexOf(name) < 0) return;
    stale_();
    conf = cfg = list = null;
    fresh = true;
  }
  var store = {
    getConfig: function () { return cfg || (cfg = configFrom(rows('Types'), rows('Machines'), store.getChecklist())); },
    getChecklist: function () { return list || (list = checklistFromRows(rows('Checklist'))); },
    getStaff: function () { return staffFrom(get('Staff')); },
    getSettings: function () { return memo.light || (memo.light = { min: Number(prop_('LIGHT_MIN') || 400), drop: Number(prop_('LIGHT_DROP') || 20) }); },
    getBaselines: function () { return get('Baseline'); },
    addBaseline: function (row) { append_('Baseline', [row]); wrote('Baseline'); },
    getChecks: function () { return get('Checks'); },
    getRecent: function () { return memo.Checks || memo.recent || (memo.recent = recent_(store.getChecks)); },
    getTickets: function () { return get('Tickets'); },
    addChecks: function (rows) { append_('Checks', rows); wrote('Checks'); delete memo.recent; },
    addDetails: addDetails_,
    addTickets: function (rows) { append_('Tickets', rows); wrote('Tickets'); },
    updateTicket: function (id, patch) { update_('Tickets', { id: id }, patch); wrote('Tickets'); },
    getDetails: details_,
    /* ผลก่อนวันนี้ไม่เปลี่ยนแล้ว อ่าน History ครั้งเดียวแล้วใช้ร่วมกันทุกห้อง */
    getSeen: function (date) {
      return cached_('seen' + date, 3600, function () { return lastSeen(details_(addDays(date, -70), addDays(date, -1))); });
    },
    getHolidays: function () { return get('Holidays').map(function (h) { return h.date; }); },
    getRaw: get,
    addRow: function (name, row) { append_(name, [row]); wrote(name); },
    editRow: function (name, match, patch) { update_(name, match, patch); wrote(name); }
  };
  return store;
}

/* แก้เฉพาะช่องใน patch ของแถวแรกที่ทุกคอลัมน์ใน match ตรงกัน */
function update_(name, match, patch) {
  var s = sheet_(name), head = SHEETS[name];
  var at = read_(name).findIndex(function (r) { return Object.keys(match).every(function (k) { return r[k] === match[k]; }); });
  if (at < 0) return;
  heads_(s, head);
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
  var key = prop_('CHECK_KEY');
  if (!key || k !== key) throw new Error('ลิงก์ไม่ถูกต้อง กรุณาสแกน QR ที่ติดในห้อง');
}

function requirePin_(pin) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pinFails') || 0);
  if (fails >= 10) throw new Error('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที');
  var right = prop_('PIN');
  if (!right || String(pin) !== right) {
    cache.put('pinFails', String(fails + 1), 600);
    throw new Error('PIN ไม่ถูกต้อง');
  }
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var boot = p.loc ? { page: 'check', loc: p.loc, k: p.k || '' } : { page: 'dash' };
  /* ส่งข้อมูลหน้าเช็กมากับหน้าเว็บเลย ถ้าไม่ได้ หน้าเว็บจะขอเองและแสดงข้อผิดพลาด */
  if (boot.page === 'check') try { boot.data = apiCheckData(boot.loc, boot.k); } catch (err) { console.log(err.message); }
  var t = HtmlService.createTemplateFromFile('App');
  t.boot = JSON.stringify(boot).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle('เช็กอุปกรณ์ทันตกรรม')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* อุ่นแคชระหว่างที่ผู้ใช้พิมพ์ PIN ไม่คืนข้อมูลใด */
function apiWarm() { config_(); }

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
  return board_(store_());
}

/* เปิดครั้งแรกส่งหน้าหลัก ประวัติ 7 วัน และตั้งค่าไปพร้อมกัน ใช้ข้อมูลที่อ่านชุดเดียว */
function apiStart(pin) {
  requirePin_(pin);
  var store = store_(), now = now_();
  return { dash: board_(store), hist: svcHistory(store, addDays(now.date, -6), now.date, now), conf: settings_(store) };
}

/* ผู้ที่มี PIN เปิดหน้าเช็กจากหน้าหลักได้ จึงได้กุญแจลิงก์เดียวกับใน QR */
function board_(store) {
  var d = svcDashboard(store, now_());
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

function settings_(store) {
  store = store || store_();
  var out = svcSettings(store, now_());
  out.qr = qr_(store.getConfig());
  out.line = !!(prop_('LINE_TOKEN') && prop_('GROUP_ID'));
  out.emails = emails_().length;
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
    var store = store_(true);
    svcSave(store, String(kind), input, by);
    /* ไม่บันทึกเบอร์โทรและอีเมลลง Log */
    log_('ตั้งค่า: ' + by + ' แก้ ' + kind + ' ' + cleanText([input.type, input.id, input.name || (input.newType && input.newType.name) || (input.old && input.old.name)].filter(Boolean).join(' '), 200));
    return settings_(store);
  });
}

function apiTicket(pin, id, action, by) {
  requirePin_(pin);
  return locked_(function () {
    var store = store_();
    svcTicket(store, String(id), String(action), by, now_());
    return board_(store);
  });
}

function apiBaseline(pin, machine, value, by) {
  requirePin_(pin);
  return locked_(function () {
    var store = store_();
    svcBaseline(store, String(machine), value, by, now_());
    return board_(store);
  });
}

function qr_(cfg) {
  var base = prop_('WEBAPP_URL') || ScriptApp.getService().getUrl(), key = encodeURIComponent(prop_('CHECK_KEY'));
  return locations(cfg).map(function (loc) {
    return { title: locTitle(cfg, loc), url: base + '?loc=' + loc + '&k=' + key };
  });
}
