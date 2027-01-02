/* เว็บแอป + Google Sheets
   สำคัญ: ฟังก์ชันที่ชื่อไม่ลงท้าย _ ถูกเรียกจากหน้าเว็บได้ จึงต้องตรวจสิทธิ์ทุกตัว */

var TZ = 'Asia/Bangkok';
var SHEETS = {
  Types: ['type', 'name', 'short', 'place', 'skippable', 'active'],
  Machines: ['id', 'type', 'no', 'name', 'active', 'asset', 'model', 'since', 'freq', 'weekday', 'freqs'],
  Checks: ['date', 'time', 'loc', 'machine', 'by', 'result', 'fails', 'light', 'passed', 'total'],
  History: ['date', 'time', 'loc', 'machine', 'machineName', 'item', 'itemName', 'result', 'note', 'by'],
  Baseline: ['machine', 'value', 'date', 'by'],
  Tickets: ['id', 'machine', 'item', 'text', 'level', 'note', 'openedAt', 'openedBy', 'status', 'sentAt', 'closedAt', 'closedBy', 'notified', 'photo', 'repairer', 'details', 'result'],
  Checklist: ['type', 'id', 'name', 'pass', 'level', 'input', 'freq'],
  Staff: ['name', 'role', 'fullName', 'initials', 'phone', 'email', 'rights', 'active'],
  Holidays: ['date', 'name', 'type'],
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
    /* back = รอบเช็กที่ตรงวันหยุดเลื่อนมาวันทำการก่อนหน้า ไม่ใส่ = เลื่อนไปวันถัดไป */
    getHolidays: function () {
      var out = get('Holidays').map(function (h) { return h.date; });
      out.back = prop_('HOLIDAY_RULE') === 'prev';
      return out;
    },
    setRule: function (rule) { setProp_('HOLIDAY_RULE', rule); },
    getRaw: get,
    addRow: function (name, row) { append_(name, [row]); wrote(name); },
    addRows: function (name, rows) { append_(name, rows); wrote(name); },
    dropRows: function (name, match) {
      var s = sheet_(name);
      read_(name).map(function (r, i) { return match(r) ? i + 2 : 0; }).filter(Boolean).reverse().forEach(function (n) { s.deleteRow(n); });
      wrote(name);
    },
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

/* ---------- บัญชีส่วนตัว ----------
   PINS ในคุณสมบัติของสคริปต์ = { ชื่อ: { id, hash } } ไม่เก็บ PIN จริง และไม่ส่ง hash ออกไปหน้าเว็บ
   กุญแจเข้าระบบ = id.หมดอายุ.ลายเซ็น ตั้ง PIN ใหม่แล้ว id เปลี่ยน ทุกเครื่องที่เคยเข้าไว้จึงต้องเข้าใหม่ */
function pins_() { return JSON.parse(prop_('PINS') || '{}'); }
function sign_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, prop_('SESSION_KEY'))).slice(0, 40);
}
function key_(id, until) { return id + '.' + until + '.' + sign_('key:' + id + '.' + until); }

function setPin_(store, name, pin) {
  var pins = pins_(), names = accountsOf(store.getRaw('Staff')).map(function (s) { return trim(s.name); });
  if (names.indexOf(name) < 0) throw new Error('ไม่พบบัญชีนี้ กรุณาบันทึกผู้ใช้งานและเปิดใช้งานก่อน');
  if (!/^\d{6,12}$/.test(pin)) throw new Error('PIN ส่วนตัวต้องเป็นตัวเลข 6-12 หลัก');
  if (/^(\d)\1+$/.test(pin) || '01234567890123'.indexOf(pin) >= 0 || pin === prop_('PIN')) throw new Error('PIN นี้เดาง่ายเกินไป หรือซ้ำกับ PIN ของฝ่าย');
  if (!prop_('SESSION_KEY')) setProp_('SESSION_KEY', Utilities.getUuid() + Utilities.getUuid());
  var id = Utilities.getUuid().replace(/-/g, '');
  /* ชื่อที่ไม่อยู่ในรายชื่อแล้วเอาออก คนใหม่ชื่อซ้ำจะได้ไม่ใช้ PIN ของคนเดิม */
  Object.keys(pins).forEach(function (n) { if (!store.getRaw('Staff').some(function (s) { return trim(s.name) === n; })) delete pins[n]; });
  pins[name] = { id: id, hash: sign_('pin:' + id + ':' + pin) };
  setProp_('PINS', JSON.stringify(pins));
  CacheService.getScriptCache().put('fail:' + name, '0', 1);
  return id;
}

/* เปลี่ยนชื่อที่แสดงให้ PIN ตามไปด้วย to = '' คือลบผู้ใช้งาน */
function movePin_(from, to) {
  var pins = pins_(), mine = pins[from];
  if (!mine || from === to) return;
  delete pins[from];
  if (to) pins[to] = mine;
  setProp_('PINS', JSON.stringify(pins));
}

/* key = PIN ของฝ่าย หรือกุญแจเข้าระบบส่วนตัว คืนสิทธิ์ของผู้เรียก ทุกฟังก์ชัน api ที่ต้องเข้าระบบเรียกตัวนี้ก่อน */
function me_(store, key) {
  key = String(key || '');
  var part = key.split('.'), pins = pins_();
  if (part.length !== 3) {
    requirePin_(key);
    return svcMe(store, '', Object.keys(pins));
  }
  var name = prop_('SESSION_KEY') && key === key_(part[0], part[1]) && Number(part[1]) > Date.now() && Object.keys(pins).filter(function (n) { return pins[n].id === part[0]; })[0];
  var me = name && svcMe(store, name, []);
  if (!me) throw new Error('หมดเวลาเข้าระบบ กรุณาใส่ PIN อีกครั้ง');
  return me;
}

/* รายชื่อให้เลือกในหน้าเข้าสู่ระบบ เรียกได้โดยไม่ต้องมี PIN จึงส่งเฉพาะชื่อที่แสดง และได้อุ่นแคชไปด้วย */
function apiNames() { return accountsOf(store_().getRaw('Staff')).map(function (s) { return trim(s.name); }); }

function apiLogin(name, pin, remember) {
  name = trim(name).slice(0, 100);
  var cache = CacheService.getScriptCache(), slot = 'fail:' + name, fails = Number(cache.get(slot) || 0), mine = pins_()[name], store = store_();
  if (fails >= 10) throw new Error('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที');
  if (!mine) throw new Error(svcMe(store, '', Object.keys(pins_())).first ? 'ยังไม่มีใครตั้ง PIN ส่วนตัว ครั้งแรกให้เข้าด้วย PIN ของฝ่าย แล้วตั้งที่ ตั้งค่า > ผู้ใช้งาน' : 'ชื่อนี้ยังไม่ได้ตั้ง PIN ส่วนตัว ให้หัวหน้าตั้งในหน้าตั้งค่ารายคน');
  if (sign_('pin:' + mine.id + ':' + pin) !== mine.hash) {
    cache.put(slot, String(fails + 1), 600);
    throw new Error('PIN ไม่ถูกต้อง');
  }
  cache.put(slot, '0', 1);
  var me = svcMe(store, name, []);
  if (!me) throw new Error('บัญชีนี้ถูกปิดใช้งาน');
  var out = start_(store, me);
  out.key = key_(mine.id, Date.now() + (remember ? 30 * 24 : 12) * 3600000);
  return out;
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
    if (!on_('N_STOP', true)) result.notified = 'off';
    /* บันทึกสำเร็จแล้ว ถ้าแจ้งเตือนพลาดต้องไม่ทำให้ผู้ช่วยเห็นว่าบันทึกไม่ได้ */
    else try {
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

function apiPhoto(key, ticketId) {
  me_(store_(), key);
  var t = read_('Tickets').filter(function (x) { return x.id === ticketId; })[0];
  if (!t || !t.photo) throw new Error('ไม่มีรูป');
  var blob = DriveApp.getFileById(t.photo).getBlob();
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(blob.getBytes());
}

function apiDashboard(key) {
  var store = store_();
  return board_(store, me_(store, key));
}

/* เปิดครั้งแรกส่งหน้าหลัก ประวัติ 7 วัน และตั้งค่าไปพร้อมกัน ใช้ข้อมูลที่อ่านชุดเดียว */
function apiStart(key) {
  var store = store_();
  return start_(store, me_(store, key));
}
function start_(store, me) {
  var now = now_();
  return { dash: board_(store, me), hist: svcHistory(store, addDays(now.date, -6), now.date, now), conf: me.settings ? settings_(store, me) : null };
}

/* ผู้ที่เข้าระบบแล้วเปิดหน้าเช็กจากหน้าหลักได้ จึงได้กุญแจลิงก์เดียวกับใน QR */
function board_(store, me) {
  var d = svcDashboard(store, now_());
  d.key = prop_('CHECK_KEY');
  d.me = me; d.viewers = me.viewers; d.editors = me.editors;
  return d;
}

function apiHistory(key, from, to) {
  var store = store_();
  me_(store, key);
  return svcHistory(store, String(from), String(to), now_());
}

function apiHistoryDetail(key, date, time, machine, by) {
  me_(store_(), key);
  return itemsOf(details_(needDate(String(date)), String(date)), { date: String(date), time: String(time), machine: String(machine), by: String(by) });
}

function apiReport(key, kind, period, machine) {
  var store = store_();
  me_(store, key);
  return svcReport(store, String(kind), String(period), String(machine || ''), now_());
}

function settings_(store, me) {
  var out = svcSettings(store, now_()), pins = pins_();
  out.staff.forEach(function (s) { s.pin = !!pins[trim(s.name)]; });
  out.qr = qr_(store.getConfig());
  out.me = me;
  return out;
}

/* มีเบอร์โทรและอีเมล จึงส่งให้เฉพาะผู้มีสิทธิ์ตั้งค่า */
function apiSettings(key) {
  var store = store_(), me = me_(store, key);
  if (!me.settings) throw new Error('บัญชีนี้ไม่มีสิทธิ์ตั้งค่า');
  return settings_(store, me);
}

/* ทุกการแก้ไขบันทึกชื่อผู้แก้ในแท็บ Log */
function apiSave(key, kind, input, by) {
  kind = String(kind);
  var me = me_(store_(), key), head = kind === 'pin';
  by = svcAllow(me, head ? 'head' : 'settings', by);
  return locked_(function () {
    var store = store_(true), fresh = '', name = trim(input.name);
    if (head) {
      var id = setPin_(store, name, String(input.pin));
      if (name === me.name) fresh = key_(id, key.split('.')[1]);
    } else {
      svcGuardHead(store, me, kind, input);
      svcSave(store, kind, input, by);
      if (kind === 'staff' && input.old) movePin_(trim(input.old.name), cleanText(input.name === undefined ? input.old.name : input.name, 60));
      if (kind === 'delete-staff') movePin_(name, '');
    }
    /* ไม่บันทึกเบอร์โทร อีเมล และ PIN ลง Log */
    log_('ตั้งค่า: ' + by + ' แก้ ' + kind + ' ' + cleanText([input.type, input.id, input.rule, input.name || (input.newType && input.newType.name) || (input.old && input.old.name) || (input.dates || []).join(' ') || (input.rows || []).map(function (r) { return r.from + ' ' + r.name; }).join(', ')].filter(Boolean).join(' '), 200));
    /* ชื่อหรือสิทธิ์ของผู้แก้อาจเพิ่งเปลี่ยน จึงอ่านใหม่ me = null คือต้องเข้าระบบใหม่ */
    var out = settings_(store, null);
    try { out.me = me_(store, fresh || key); } catch (e) { /* ปิดหรือลบบัญชีตัวเอง */ }
    if (fresh) out.key = fresh;
    return out;
  });
}

function apiTicket(key, id, action, x) {
  x = x || {};
  var me = me_(store_(), key), by = svcAllow(me, 'repair', x.by), t;
  var out = locked_(function () {
    var store = store_();
    t = svcTicket(store, String(id), String(action), x, by, now_());
    return board_(store, me);
  });
  if (on_('N_STEP', false)) try { tellStep_(t, by); } catch (e) { log_('แจ้งการเลื่อนขั้นไม่สำเร็จ: ' + e.message); }
  return out;
}

function apiBaseline(key, machine, value, by) {
  var me = me_(store_(), key);
  by = svcAllow(me, 'settings', by);
  return locked_(function () {
    var store = store_();
    svcBaseline(store, String(machine), value, by, now_());
    return board_(store, me);
  });
}

/* ปฏิทินสาธารณะของ Google อ่านอย่างเดียว ส่งกลับให้ผู้ใช้เลือกก่อน ยังไม่บันทึก */
function apiHolidayList(key, year) {
  var store = store_();
  svcAllow(me_(store, key), 'settings', 'x');
  var r = UrlFetchApp.fetch('https://calendar.google.com/calendar/ical/th.th%23holiday%40group.v.calendar.google.com/public/basic.ics', { muteHttpExceptions: true });
  var list = r.getResponseCode() === 200 ? holidaysFromIcs(r.getContentText(), Number(year)) : [];
  if (!list.length) throw new Error('ดึงวันหยุดปีนี้จากปฏิทิน Google ไม่ได้ กรุณาเพิ่มเอง');
  return list;
}

function qr_(cfg) {
  var base = prop_('WEBAPP_URL') || ScriptApp.getService().getUrl(), key = encodeURIComponent(prop_('CHECK_KEY'));
  return locations(cfg).map(function (loc) {
    return { title: locTitle(cfg, loc), url: base + '?loc=' + loc + '&k=' + key };
  });
}
