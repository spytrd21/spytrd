/* แจ้งเตือนผ่าน LINE Messaging API และอีเมลสำรอง */

/* สวิตช์ในหน้าตั้งค่า LINE OA เก็บเป็น yes/no ไม่เคยตั้ง = ค่าเริ่มต้น */
function on_(k, normal) { var v = prop_(k); return v ? v === 'yes' : normal; }
var SUM_TIMES = ['09:00', '09:15', '09:30', '10:00', 'off'];
function sumTime_() { return prop_('SUM_TIME') || '09:15'; }

function log_(message) {
  console.log(message);
  try { append_('Log', [{ time: now_().date + ' ' + now_().time, message: message }]); } catch (e) { /* ไม่มีแท็บ Log */ }
}

function lineGet_(path) {
  var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/' + path, {
    headers: { Authorization: 'Bearer ' + prop_('LINE_TOKEN') }, muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) throw new Error('LINE ' + path + ' ตอบ ' + r.getResponseCode() + ' ' + r.getContentText());
  return JSON.parse(r.getContentText());
}

function linePost_(path, body) {
  var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/' + path, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + prop_('LINE_TOKEN') }, muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) throw new Error('LINE ' + path + ' ตอบ ' + r.getResponseCode() + ' ' + r.getContentText());
}

/* คืน { remaining, recipients }  remaining = null เมื่ออ่านไม่ได้ */
function lineQuota_() {
  if (!prop_('LINE_TOKEN') || !prop_('GROUP_ID')) return { remaining: null, recipients: 0, used: null, limit: null };
  try {
    var quota = lineGet_('message/quota');
    var used = lineGet_('message/quota/consumption').totalUsage;
    var members = lineGet_('group/' + prop_('GROUP_ID') + '/members/count').count;
    return { remaining: quota.type === 'limited' ? quota.value - used : 1e9, recipients: members, used: used, limit: quota.type === 'limited' ? quota.value : null };
  } catch (e) {
    log_(e.message);
    return { remaining: null, recipients: 0, used: null, limit: null };
  }
}

/* EMAILS รวมกับผู้ใช้งานที่ติ๊กรับแจ้งทางอีเมล */
function emails_() {
  return prop_('EMAILS').split(',').map(trim).concat(store_().getStaff().emails).filter(function (x, i, all) { return x && all.indexOf(x) === i; });
}

function email_(subject, text) {
  var to = emails_();
  if (!to.length) { log_('ไม่มีอีเมลผู้รับ จึงส่งอีเมลสำรองไม่ได้'); return false; }
  MailApp.sendEmail(to.join(','), subject, text);
  return true;
}

function markNotified_(tickets) {
  var store = store_(), stamp = now_().date + ' ' + now_().time;
  tickets.forEach(function (t) { store.updateTicket(t.id, { notified: stamp }); });
}

/* คืน 'line', 'email' หรือ '' (ส่งไม่ได้ เรื่องยังค้างไว้ให้รอบสรุปส่งอีกครั้ง) */
function notify_(kind, heading, tickets, unchecked) {
  var channel = tell_(kind, heading, buildMessage(config_(), heading, tickets, unchecked, prop_('WEBAPP_URL')));
  if (channel) markNotified_(tickets);
  return channel;
}

function push_(text) { linePost_('push', { to: prop_('GROUP_ID'), messages: [{ type: 'text', text: text }] }); }

function tell_(kind, heading, text) {
  var q = lineQuota_();
  var channel = chooseChannel(kind, q.remaining, q.recipients, Number(prop_('URGENT_RESERVE') || 5));
  if (channel === 'line') {
    try {
      push_(text);
    } catch (e) {
      log_(e.message);
      channel = 'email';
    }
  }
  return channel === 'email' && !email_(heading, text) ? '' : channel;
}

/* เลื่อนขั้นงานซ่อม ใช้เกณฑ์โควตาเดียวกับสรุปเช้า เรื่องห้ามใช้จึงยังมีโควตาเหลือเสมอ */
function tellStep_(t, by) {
  var done = t.status === 'done', heading = (done ? '✅ ซ่อมเสร็จ: ' : '🔧 ส่งซ่อม: ') + machineName(config_(), t.machine);
  var text = [heading, t.text + (t.note ? ': ' + t.note : ''), t.repairer && 'ผู้รับซ่อม: ' + t.repairer, done ? t.result : t.details, 'บันทึกโดย ' + by].filter(Boolean).join('\n');
  return tell_('daily', heading, text);
}

/* เรียกโดยตัวตั้งเวลา วันทำการตามเวลาใน SUM_TIME (คลาดได้ราว 15 นาที)
   ปิดสรุปเช้าแล้วยังทำงานเพื่อส่งเรื่องห้ามใช้ที่แจ้งทันทีไม่สำเร็จ */
function dailyJob(e) {
  if (!ownTrigger_(e)) ownerOnly_();
  var now = now_(), sum = sumTime_() !== 'off', repair = sum && on_('N_REPAIR', true), stop = sum || on_('N_STOP', true);
  if (now.weekday > 5 || read_('Holidays').some(function (h) { return h.date === now.date; })) return;
  var pending = read_('Tickets').filter(function (t) { return t.status !== 'done' && !t.notified && (t.level === 'stop' ? stop : repair); });
  var cfg = config_();
  var unchecked = sum ? uncheckedToday(store_(), now) : [];
  if (pending.length) {
    notify_('daily', '🦷 สรุปเช็กอุปกรณ์ ' + now.date, pending, unchecked);
  } else if (unchecked.length) {
    /* ห้องที่ยังไม่เช็กอย่างเดียว ส่งอีเมล ไม่ใช้โควตา LINE */
    email_('ยังไม่เช็กอุปกรณ์ ' + now.date, buildMessage(cfg, '🦷 ยังเช็กไม่ครบ ' + now.date, [], unchecked, prop_('WEBAPP_URL')));
  }
}

/* ---------- หน้าตั้งค่า LINE OA เฉพาะหัวหน้า ---------- */
function groups_() {
  var list = JSON.parse(prop_('GROUPS') || '[]'), id = prop_('GROUP_ID');
  return !id || list.some(function (g) { return g.id === id; }) ? list : [{ id: id, name: '' }].concat(list);
}
function groupName_(id) {
  try { return cleanText(lineGet_('group/' + id + '/summary').groupName, 60); } catch (e) { return ''; }
}
/* กลุ่มที่บัญชี LINE OA เข้าร่วมแล้ว เก็บไว้ให้หัวหน้าเลือกในหน้าตั้งค่า ไม่เปลี่ยนกลุ่มเอง */
function addGroup_(id) {
  var list = groups_().filter(function (g) { return g.id !== id; }).slice(-9);
  list.push({ id: id, name: groupName_(id) });
  setProp_('GROUPS', JSON.stringify(list));
}

/* ไม่ส่ง token กลับไปหน้าเว็บ บอกเฉพาะว่าตั้งแล้วหรือยัง */
function line_() {
  var q = lineQuota_(), now = prop_('GROUP_ID');
  return {
    token: !!prop_('LINE_TOKEN'), ok: q.remaining !== null, group: now,
    groups: groups_().map(function (g) { return { id: g.id, name: g.name || (g.id === now && q.recipients ? groupName_(g.id) : ''), count: g.id === now ? q.recipients : 0 }; }),
    emails: prop_('EMAILS'), more: store_().getStaff().emails.length, test: prop_('LINE_TEST'),
    stop: on_('N_STOP', true), repair: on_('N_REPAIR', true), step: on_('N_STEP', false), time: sumTime_(), times: SUM_TIMES,
    used: q.used, limit: q.limit, count: q.recipients
  };
}

function apiLine(key) {
  svcAllow(me_(store_(), key), 'head', 'x');
  return line_();
}

function apiLineSave(key, x, by) {
  by = svcAllow(me_(store_(), key), 'head', by);
  var token = String(x.token || '').trim(), emails = String(x.emails || '').split(',').map(trim).filter(Boolean);
  if (emails.some(function (m) { return !EMAIL.test(m); })) throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
  if (SUM_TIMES.indexOf(x.time) < 0) throw new Error('เวลาไม่ถูกต้อง');
  if (x.group && !groups_().some(function (g) { return g.id === x.group; })) throw new Error('ไม่พบกลุ่มนี้ กรุณาโหลดหน้าใหม่');
  if (token) {
    if (!/^[\x21-\x7e]{20,}$/.test(token)) throw new Error('token ไม่ถูกต้อง กรุณาคัดลอกใหม่ทั้งหมด');
    /* ถามชื่อบัญชีจาก LINE เพื่อตรวจ token โดยไม่ส่งข้อความ */
    var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/info', { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('LINE ไม่รับ token นี้ (ตอบ ' + r.getResponseCode() + ') จึงยังใช้ค่าเดิม');
  }
  return locked_(function () {
    if (token) setProp_('LINE_TOKEN', token);
    if (x.group) setProp_('GROUP_ID', x.group);
    setProp_('EMAILS', emails.join(','));
    setProp_('N_STOP', x.stop ? 'yes' : 'no');
    setProp_('N_REPAIR', x.repair ? 'yes' : 'no');
    setProp_('N_STEP', x.step ? 'yes' : 'no');
    if (x.time !== sumTime_()) { setProp_('SUM_TIME', x.time); dailyTrigger_(); }
    log_('ตั้งค่า: ' + by + ' แก้ LINE OA' + (token ? ' และเปลี่ยน token' : ''));
    return line_();
  });
}

/* ส่งเข้ากลุ่มจริงหนึ่งข้อความ ใช้โควตาเท่าจำนวนคนในกลุ่ม */
function apiLineTest(key, by) {
  by = svcAllow(me_(store_(), key), 'head', by);
  var result = 'ส่งสำเร็จ', now = now_();
  if (!prop_('LINE_TOKEN') || !prop_('GROUP_ID')) throw new Error('กรุณาใส่ token และเลือกกลุ่มก่อน');
  try { push_('ทดสอบการแจ้งเตือนจากระบบเช็กอุปกรณ์ทันตกรรม'); } catch (e) { log_(e.message); result = 'ส่งไม่สำเร็จ ดูสาเหตุในแท็บ Log'; }
  setProp_('LINE_TEST', now.date + ' ' + now.time + ' ' + result);
  log_('ตั้งค่า: ' + by + ' ส่งข้อความทดสอบ: ' + result);
  return line_();
}

/* พิมพ์ "สรุป" ในกลุ่ม ระบบตอบด้วย reply ซึ่งไม่กินโควตา
   Apps Script อ่าน header ไม่ได้จึงตรวจลายเซ็นของ LINE ไม่ได้ ใช้กุญแจลับใน URL แทน */
function doPost(e) {
  var ok = ContentService.createTextOutput('ok');
  if (!e || !prop_('WEBHOOK_KEY') || e.parameter.key !== prop_('WEBHOOK_KEY')) return ok;
  var events = JSON.parse(e.postData.contents).events || [];
  events.forEach(function (ev) {
    var groupId = ev.source && ev.source.groupId;
    if (!groupId) return;
    var isText = ev.type === 'message' && ev.message.type === 'text';
    /* ใช้กลุ่มแรกเอง กลุ่มต่อไปแค่จำไว้ให้หัวหน้าเลือก: ตอนเชิญบัญชีเข้ากลุ่ม หรือเมื่อมีคนพิมพ์ "ลงทะเบียน" */
    var ask = isText && ev.message.text.trim() === 'ลงทะเบียน', first = !prop_('GROUP_ID');
    if (ev.type === 'join' || ask) {
      if (first) setProp_('GROUP_ID', groupId);
      if (first || groupId !== prop_('GROUP_ID')) addGroup_(groupId);
      if (!first && ask && groupId !== prop_('GROUP_ID')) linePost_('reply', { replyToken: ev.replyToken, messages: [{ type: 'text', text: 'จำกลุ่มนี้แล้ว ให้หัวหน้าเลือกที่ ตั้งค่า > LINE OA' }] });
      if (first) linePost_('reply', { replyToken: ev.replyToken, messages: [{ type: 'text', text: 'ลงทะเบียนกลุ่มแจ้งเตือนแล้ว พิมพ์ "สรุป" เพื่อดูสถานะอุปกรณ์' }] });
      return;
    }
    if (groupId !== prop_('GROUP_ID') || !isText || ev.message.text.trim() !== 'สรุป') return;
    var now = now_();
    var open = read_('Tickets').filter(function (t) { return t.status !== 'done'; });
    var cfg = config_();
    var text = buildMessage(cfg, '🦷 สถานะอุปกรณ์ ' + now.date + ' ' + now.time, open, uncheckedToday(store_(), now), prop_('WEBAPP_URL'));
    linePost_('reply', { replyToken: ev.replyToken, messages: [{ type: 'text', text: text }] });
  });
  return ok;
}
