/* รันจากหน้าแก้ไขสคริปต์โดยเจ้าของเท่านั้น */

function ownerOnly_() {
  var active = Session.getActiveUser().getEmail();
  if (!active || active !== Session.getEffectiveUser().getEmail()) throw new Error('ไม่มีสิทธิ์');
}

/* ตัวตั้งเวลาส่ง triggerUid มาด้วย ซึ่งคนนอกเดาไม่ได้ */
function ownTrigger_(e) {
  return !!(e && e.triggerUid) && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === e.triggerUid; });
}

/* สร้างแท็บ กุญแจลับ และตัวตั้งเวลา รันซ้ำได้ ไม่ทับข้อมูลเดิม */
function setup() {
  ownerOnly_();
  var ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(function (name) {
    if (ss.getSheetByName(name)) return;
    var s = ss.insertSheet(name);
    s.getRange(1, 1, s.getMaxRows(), SHEETS[name].length).setNumberFormat('@');
    s.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
    s.setFrozenRows(1);
    var defaults = { Types: DEFAULT_TYPES, Machines: DEFAULT_MACHINES, Checklist: DEFAULT_CHECKLIST, Staff: defaultStaff() }[name];
    if (defaults) s.getRange(2, 1, defaults.length, SHEETS[name].length).setValues(defaults);
  });
  if (!prop_('CHECK_KEY')) setProp_('CHECK_KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 16));
  if (!prop_('WEBHOOK_KEY')) setProp_('WEBHOOK_KEY', Utilities.getUuid().replace(/-/g, ''));
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'dailyJob') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('dailyJob').timeBased().everyDays(1).atHour(9).nearMinute(15).inTimezone(TZ).create();
  console.log('WEBHOOK_KEY = ' + prop_('WEBHOOK_KEY'));
}

/* ส่งอีเมลทดสอบ และอ่านโควตา LINE โดยไม่ส่งข้อความเข้ากลุ่ม */
function checkSettings() {
  ownerOnly_();
  var q = lineQuota_();
  console.log('โควตา LINE คงเหลือ: ' + q.remaining + ' / จำนวนคนในกลุ่ม: ' + q.recipients);
  console.log('อีเมลสำรอง: ' + (email_('ทดสอบระบบเช็กอุปกรณ์', 'อีเมลสำรองใช้งานได้') ? 'ส่งแล้ว' : 'ยังไม่ได้ตั้งค่า'));
}
