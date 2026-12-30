/* แจ้งเตือนผ่าน LINE Messaging API และอีเมลสำรอง */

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
  if (!prop_('LINE_TOKEN') || !prop_('GROUP_ID')) return { remaining: null, recipients: 0 };
  try {
    var quota = lineGet_('message/quota');
    var used = lineGet_('message/quota/consumption').totalUsage;
    var members = lineGet_('group/' + prop_('GROUP_ID') + '/members/count').count;
    return { remaining: quota.type === 'limited' ? quota.value - used : 1e9, recipients: members };
  } catch (e) {
    log_(e.message);
    return { remaining: null, recipients: 0 };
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
  var url = prop_('WEBAPP_URL');
  var text = buildMessage(config_(), heading, tickets, unchecked, url);
  var q = lineQuota_();
  var channel = chooseChannel(kind, q.remaining, q.recipients, Number(prop_('URGENT_RESERVE') || 5));
  if (channel === 'line') {
    try {
      linePost_('push', { to: prop_('GROUP_ID'), messages: [{ type: 'text', text: text }] });
    } catch (e) {
      log_(e.message);
      channel = 'email';
    }
  }
  if (channel === 'email' && !email_(heading, text)) return '';
  markNotified_(tickets);
  return channel;
}

/* เรียกโดยตัวตั้งเวลา วันทำการเวลาประมาณ 09:15 */
function dailyJob(e) {
  if (!ownTrigger_(e)) ownerOnly_();
  var now = now_();
  if (now.weekday > 5 || read_('Holidays').some(function (h) { return h.date === now.date; })) return;
  var pending = read_('Tickets').filter(function (t) { return t.status !== 'done' && !t.notified; });
  var cfg = config_();
  var unchecked = uncheckedToday(cfg, read_('Checks'), now.date);
  if (pending.length) {
    notify_('daily', '🦷 สรุปเช็กอุปกรณ์ ' + now.date, pending, unchecked);
  } else if (unchecked.length) {
    /* ห้องที่ยังไม่เช็กอย่างเดียว ส่งอีเมล ไม่ใช้โควตา LINE */
    email_('ยังไม่เช็กอุปกรณ์ ' + now.date, buildMessage(cfg, '🦷 ยังเช็กไม่ครบ ' + now.date, [], unchecked, prop_('WEBAPP_URL')));
  }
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
    /* จำกลุ่มแรกเท่านั้น: ตอนเชิญบัญชีเข้ากลุ่ม หรือเมื่อมีคนพิมพ์ "ลงทะเบียน" */
    if (!prop_('GROUP_ID') && (ev.type === 'join' || (isText && ev.message.text.trim() === 'ลงทะเบียน'))) {
      setProp_('GROUP_ID', groupId);
      linePost_('reply', { replyToken: ev.replyToken, messages: [{ type: 'text', text: 'ลงทะเบียนกลุ่มแจ้งเตือนแล้ว พิมพ์ "สรุป" เพื่อดูสถานะอุปกรณ์' }] });
      return;
    }
    if (groupId !== prop_('GROUP_ID') || !isText || ev.message.text.trim() !== 'สรุป') return;
    var now = now_();
    var open = read_('Tickets').filter(function (t) { return t.status !== 'done'; });
    var cfg = config_();
    var text = buildMessage(cfg, '🦷 สถานะอุปกรณ์ ' + now.date + ' ' + now.time, open, uncheckedToday(cfg, read_('Checks'), now.date), prop_('WEBAPP_URL'));
    linePost_('reply', { replyToken: ev.replyToken, messages: [{ type: 'text', text: text }] });
  });
  return ok;
}
