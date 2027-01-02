/* node --test tests/  : รันไฟล์ Apps Script จริงกับบริการ Google และ LINE จำลอง */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

function world(opts = {}) {
  const sheets = {}, props = {}, sent = { line: [], mail: [] }, cache = {};
  const w = { sheets, props, sent, quota: 300, used: 0, members: 13, pushFails: false, date: '2027-01-04', weekday: 1, email: 'owner@x', cold: true };
  const sheet = () => {
    const rows = [];
    const api = {
      rows,
      getLastRow: () => rows.length,
      getMaxRows: () => 1000,
      getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
      setFrozenRows() {},
      deleteRow: n => rows.splice(n - 1, 1),
      getRange(r, c, nr = 1, nc = 1) {
        const range = {
          setNumberFormat: () => range,
          setFontWeight: () => range,
          setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] ||= []; row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); }); return range; },
          setValue(x) { return range.setValues([[x]]); },
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? ''))
        };
        return range;
      }
    };
    return api;
  };
  const files = {};
  const folder = {
    getId: () => 'F1',
    createFile(b) {
      if (w.driveFails) throw new Error('drive');
      const id = 'f' + (Object.keys(files).length + 1);
      files[id] = b;
      return { getId: () => id };
    }
  };
  const ctx = {
    console: { log() {} },
    DriveApp: {
      createFolder: () => folder,
      getFolderById: () => folder,
      getFileById: id => ({ getBlob: () => ({ getBytes: () => files[id] }) })
    },
    SpreadsheetApp: { getActive: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = sheet()) }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    /* ปกติปิดแคช เพราะหลายข้อแก้ชีตตรง ๆ โดยไม่ผ่าน onEdit ข้อที่ทดสอบแคชตั้ง w.cold = false */
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, getAll: ks => w.cold ? {} : Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => w.email }), getEffectiveUser: () => ({ getEmail: () => 'owner@x' }) },
    Utilities: {
      base64Decode: x => Buffer.from(x, 'base64'),
      base64Encode: x => Buffer.from(x).toString('base64'),
      newBlob: bytes => bytes,
      computeHmacSha256Signature: (t, k) => crypto.createHmac('sha256', k).update(t).digest(),
      base64EncodeWebSafe: b => b.toString('base64url'),
      getUuid: () => (++w.ids || (w.ids = 1)) + '234abcd-1234-abcd-1234-abcd1234abcd',
      formatDate: (d, tz, f) => ({ 'yyyy-MM-dd': w.date, 'HH:mm': '08:10', yyyyMMddHHmmss: w.date.replace(/-/g, '') + '081000', u: String(w.weekday) })[f]
    },
    ScriptApp: {
      getProjectTriggers: () => [{ getHandlerFunction: () => 'dailyJob', getUniqueId: () => 'T1' }], deleteTrigger() { w.trigger = null; },
      newTrigger: () => { const t = { timeBased: () => t, everyDays: () => t, atHour: h => { t.h = h; return t; }, nearMinute: m => { t.m = m; return t; }, inTimezone: () => t, create() { w.trigger = [t.h, t.m]; } }; return t; },
      getService: () => ({ getUrl: () => 'https://script.example/exec' })
    },
    MailApp: { sendEmail: (to, subject, body) => sent.mail.push({ to, subject, body }) },
    ContentService: { createTextOutput: s => s },
    UrlFetchApp: {
      fetch(url, o) {
        const reply = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
        if (url.endsWith('/quota')) return reply(200, { type: 'limited', value: w.quota });
        if (url.endsWith('/consumption')) return reply(200, { totalUsage: w.used });
        if (url.endsWith('/members/count')) return reply(200, { count: w.members });
        if (url.endsWith('/bot/info')) return reply(o.headers.Authorization.includes('bad') ? 401 : 200, {});
        if (url.endsWith('/summary')) return reply(200, { groupName: 'กลุ่มทดสอบ' });
        if (url.includes('calendar.google.com')) return { getResponseCode: () => w.ics ? 200 : 404, getContentText: () => w.ics };
        if (url.endsWith('/push') && w.pushFails) return reply(429, {});
        sent.line.push({ url, body: JSON.parse(o.payload) });
        return reply(200, {});
      }
    }
  };
  vm.createContext(ctx);
  for (const f of ['Core', 'Code', 'Notify', 'Setup']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', f + '.gs'), 'utf8'), ctx);
  }
  w.gs = ctx;
  ctx.setup();
  Object.assign(props, { PIN: '4321', LINE_TOKEN: 't', GROUP_ID: 'G1', EMAILS: 'head@x' }, opts);
  w.key = props.CHECK_KEY;
  return w;
}

function answers(w, loc, fails = [], notes = {}) {
  const data = w.gs.apiCheckData(loc, w.key);
  const a = {};
  for (const m of data.machines) a[m.id] = Object.fromEntries(Array.from(m.items, i => [i.id, i.input === 'number' ? (fails.includes(i.id) ? '300' : '1000') : (fails.includes(i.id) ? 'fail' : 'ok')]));
  for (const m of data.machines) for (const id of fails) if (a[m.id][id] === 'fail') { notes[m.id] ||= {}; notes[m.id][id] ||= 'อาการทดสอบ'; }
  return { by: 'ผู้ช่วย', answers: a, notes };
}
const submit = (w, loc, fails, notes) => w.gs.apiSubmit(loc, w.key, answers(w, loc, fails, notes));

test('ห้องมียูนิตกับเครื่องฉายแสง จุดผ่าฟันคุดมีเครื่องเดียว', () => {
  const w = world();
  assert.deepStrictEqual(Array.from(w.gs.apiCheckData('room-3', w.key).machines, m => m.id), ['U3', 'L3']);
  assert.deepStrictEqual(Array.from(w.gs.apiCheckData('surg-2', w.key).machines, m => m.id), ['S2']);
  assert.throws(() => w.gs.apiCheckData('room-9', w.key));
});

test('ไม่มีกุญแจหรือ PIN ผิด เข้าไม่ได้', () => {
  const w = world();
  assert.throws(() => w.gs.apiCheckData('room-1', 'x'));
  assert.throws(() => w.gs.apiSubmit('room-1', '', {}));
  assert.throws(() => w.gs.apiDashboard('0000'));
  assert.throws(() => w.gs.apiSettings('0000'));
  for (let i = 0; i < 10; i++) assert.throws(() => w.gs.apiDashboard('0000'));
  assert.throws(() => w.gs.apiDashboard('4321'), /รอ 10 นาที/);
});

test('ผู้ใช้หน้าเว็บเรียกฟังก์ชันของเจ้าของไม่ได้', () => {
  const w = world();
  w.email = '';
  assert.throws(() => w.gs.setup());
  assert.throws(() => w.gs.dailyJob());
  assert.throws(() => w.gs.checkSettings());
  assert.throws(() => w.gs.dailyJob({ triggerUid: 'fake' }));
  w.gs.dailyJob({ triggerUid: 'T1' });
});

test('ต้องตอบครบทุกข้อ และต้องมีชื่อ', () => {
  const w = world();
  const p = answers(w, 'room-1');
  delete p.answers.U1.U03;
  assert.throws(() => w.gs.apiSubmit('room-1', w.key, p), /ยังเช็กไม่ครบ/);
  assert.throws(() => w.gs.apiSubmit('room-1', w.key, { ...answers(w, 'room-1'), by: ' ' }));
  assert.strictEqual(w.sheets.Checks.rows.length, 1);
});

test('ปกติ: ไม่มีข้อความออก', () => {
  const w = world();
  submit(w, 'room-1');
  assert.strictEqual(w.sent.line.length + w.sent.mail.length, 0);
});

test('ห้ามใช้ ส่ง LINE ทันทีครั้งเดียว เช็กซ้ำไม่ส่งซ้ำ และเช็กว่าปกติไม่ปิดเรื่อง', () => {
  const w = world();
  const r = submit(w, 'room-2', ['U07', 'U10', 'L06']);
  assert.strictEqual(r.machines[0].status, 'stop');
  assert.strictEqual(r.machines[1].status, 'repair');
  assert.strictEqual(w.sent.line.length, 1);
  assert.match(w.sent.line[0].body.messages[0].text, /ห้ามใช้/);
  submit(w, 'room-2', ['U07']);
  const after = submit(w, 'room-2');
  assert.strictEqual(w.sent.line.length, 1);
  assert.strictEqual(after.machines[0].status, 'stop');
  assert.strictEqual(w.sheets.Tickets.rows.length, 4);
});

test('แจ้งซ่อมอย่างเดียว รอรวมในสรุปประจำวัน และไม่ส่งซ้ำวันถัดไป', () => {
  const w = world();
  submit(w, 'room-4', ['U08']);
  assert.strictEqual(w.sent.line.length, 0);
  w.gs.dailyJob();
  assert.strictEqual(w.sent.line.length, 1);
  assert.match(w.sent.line[0].body.messages[0].text, /ยังไม่เช็ก/);
  w.date = '2027-01-05';
  w.gs.dailyJob();
  assert.strictEqual(w.sent.line.length, 1);
  assert.strictEqual(w.sent.mail.length, 1);
});

test('วันหยุดไม่ส่งอะไร', () => {
  const w = world();
  w.weekday = 6;
  w.gs.dailyJob();
  w.weekday = 1;
  w.sheets.Holidays.rows.push([w.date]);
  w.gs.dailyJob();
  assert.strictEqual(w.sent.line.length + w.sent.mail.length, 0);
});

test('โควตาไม่พอหรือ LINE ล้มเหลว ใช้อีเมล', () => {
  for (const change of [w => { w.used = 290; }, w => { w.pushFails = true; }, w => { w.props.LINE_TOKEN = ''; }]) {
    const w = world();
    change(w);
    assert.strictEqual(submit(w, 'surg-1', ['S04']).notified, 'email');
    assert.strictEqual(w.sent.mail.length, 1);
    assert.strictEqual(w.sent.line.length, 0);
  }
});

test('โควตาที่กันไว้: สรุปประจำวันไปอีเมล แต่เรื่องด่วนยังไป LINE', () => {
  const w = world();
  w.used = 300 - 40;
  submit(w, 'room-1', ['U08']);
  w.gs.dailyJob();
  assert.deepStrictEqual([w.sent.line.length, w.sent.mail.length], [0, 1]);
  submit(w, 'room-5', ['L03']);
  assert.strictEqual(w.sent.line.length, 1);
});

test('ส่งไม่ได้ทั้งสองทาง เรื่องยังค้างให้ส่งใหม่', () => {
  const w = world({ EMAILS: '', LINE_TOKEN: '' });
  assert.strictEqual(submit(w, 'room-1', ['U01']).notified, '');
  w.props.LINE_TOKEN = 't';
  w.gs.dailyJob();
  assert.strictEqual(w.sent.line.length, 1);
});

test('ส่งซ่อมแล้วยังห้ามใช้ จนกว่าจะกดซ่อมเสร็จ', () => {
  const w = world();
  const id = submit(w, 'room-6', ['L03']).added[0].id;
  let d = w.gs.apiTicket('4321', id, 'sent', { by: 'หัวหน้า', repairer: 'ช่าง' });
  assert.strictEqual(d.tickets[0].status, 'sent');
  assert.strictEqual(d.locations[5].machines[1].status, 'stop');
  d = w.gs.apiTicket('4321', id, 'done', { by: 'หัวหน้า' });
  assert.strictEqual(d.tickets.length, 0);
  assert.strictEqual(d.locations[5].machines[1].status, 'ok');
  assert.throws(() => w.gs.apiTicket('4321', id, 'done', { by: 'หัวหน้า' }));
});

test('webhook: กุญแจผิดถูกเมิน, จำกลุ่มแรกเท่านั้น, "สรุป" ตอบด้วย reply', () => {
  const w = world({ GROUP_ID: '' });
  const post = (events, key = w.props.WEBHOOK_KEY) => w.gs.doPost({ parameter: { key }, postData: { contents: JSON.stringify({ events }) } });
  const say = (groupId, text) => ({ type: 'message', replyToken: 'r', source: { groupId }, message: { type: 'text', text } });
  post([{ type: 'join', replyToken: 'r', source: { groupId: 'BAD' } }], 'wrong');
  assert.strictEqual(w.props.GROUP_ID, '');
  post([{ type: 'join', replyToken: 'r', source: { groupId: 'G1' } }]);
  post([{ type: 'join', replyToken: 'r', source: { groupId: 'G2' } }, say('G2', 'สรุป')]);
  assert.strictEqual(w.props.GROUP_ID, 'G1');
  assert.strictEqual(w.sent.line.length, 1);
  post([say('G1', 'สรุป')]);
  assert.match(w.sent.line[1].url, /reply$/);
});

test('ความเข้มแสง: ต่ำกว่า 400 หรือลดจากค่าตั้งต้นเกิน 20% = ห้ามใช้', () => {
  const w = world();
  const run = (loc, value) => {
    const p = answers(w, loc);
    p.answers['L' + loc.slice(-1)].L04 = value;
    return w.gs.apiSubmit(loc, w.key, p).machines[1].status;
  };
  assert.strictEqual(run('room-1', '400'), 'ok');
  assert.strictEqual(run('room-2', '399'), 'stop');
  w.gs.apiBaseline('4321', 'L3', '1000', 'หัวหน้า');
  w.gs.apiBaseline('4321', 'L4', '1000', 'หัวหน้า');
  assert.strictEqual(run('room-3', '800'), 'ok');
  assert.strictEqual(run('room-4', '799'), 'stop');
  assert.throws(() => run('room-5', ''), /ตัวเลข/);
  assert.throws(() => w.gs.apiBaseline('0000', 'L1', '900', 'x'));
  assert.throws(() => w.gs.apiBaseline('4321', 'U1', '900', 'x'));
  assert.strictEqual(w.gs.apiDashboard('4321').lights[2].baseline, 1000);
});

test('ระดับ tell (เพิ่มเองในชีต): บอกให้แจ้งทันตแพทย์ ไม่เปิดเรื่องซ่อม', () => {
  const w = world();
  w.sheets.Checklist.rows.find(r => r[1] === 'S06')[4] = 'tell';
  const r = submit(w, 'surg-1', ['S06']);
  assert.strictEqual(r.notices.length, 1);
  assert.strictEqual(r.machines[0].status, 'ok');
  assert.strictEqual(r.added.length + w.sent.line.length, 0);
});

test('เครื่องผ่าฟันคุดกด "ไม่ได้ใช้วันนี้" นับว่าเช็กแล้ว แต่ห้องธรรมดาข้ามไม่ได้', () => {
  const w = world();
  const r = w.gs.apiSubmit('surg-2', w.key, { by: 'ผู้ช่วย', unused: { S2: true } });
  assert.strictEqual(r.machines[0].unused, true);
  const loc = w.gs.apiDashboard('4321').locations[9];
  assert.ok(loc.checked && loc.machines[0].unused);
  assert.throws(() => w.gs.apiSubmit('room-1', w.key, { by: 'ผู้ช่วย', unused: { U1: true, L1: true } }), /ยังเช็กไม่ครบ/);
});

const addRows = (w, tab, ...rows) => w.sheets[tab].rows.push(...rows);
const setCell = (w, tab, id, col, value) => {
  const rows = w.sheets[tab].rows;
  rows.find(r => r[0] === id)[rows[0].indexOf(col)] = value;
};
const locs = w => Array.from(w.gs.apiDashboard('4321').locations, l => l.loc);

test('setup เขียนค่าเริ่มต้น: ห้อง 1-8 และเครื่องผ่าฟันคุด 2 เครื่อง', () => {
  const w = world();
  assert.deepStrictEqual(locs(w), [1, 2, 3, 4, 5, 6, 7, 8].map(n => 'room-' + n).concat('surg-1', 'surg-2'));
  assert.strictEqual(w.gs.apiDashboard('4321').problems.length, 0);
});

test('เพิ่มเครื่อง ห้อง และชนิดใหม่จากชีตโดยไม่แก้โค้ด', () => {
  const w = world();
  addRows(w, 'Types', ['rotary', 'เครื่อง Rotary', 'Rotary', 'central', 'yes', 'yes']);
  addRows(w, 'Checklist', ['rotary', 'r1', 'เปิดเครื่อง', 'ติด', 'stop', '']);
  addRows(w, 'Machines', ['S3', 'surg', '3', '', 'yes'], ['R1', 'rotary', '1', '', 'yes'], ['U9', 'unit', '9', '', 'yes'], ['L9', 'light', '9', '', 'yes']);
  assert.deepStrictEqual(locs(w).slice(8), ['room-9', 'surg-1', 'surg-2', 'surg-3', 'rotary-1']);
  assert.strictEqual(w.gs.apiSettings('4321').qr.length, 13);
  const r = submit(w, 'rotary-1', ['r1']);
  assert.strictEqual(r.machines[0].status, 'stop');
  assert.match(w.sent.line[0].body.messages[0].text, /เครื่อง Rotary 1/);
  w.gs.apiBaseline('4321', 'L9', '900', 'หัวหน้า');
});

test('ชนิดใหม่ที่ยังไม่มี checklist ไม่ถูกเช็กผ่าน และมีคำเตือน', () => {
  const w = world();
  addRows(w, 'Types', ['rotary', 'เครื่อง Rotary', '', 'central', 'no', 'yes']);
  addRows(w, 'Machines', ['R1', 'rotary', '1', '', 'yes']);
  assert.ok(!locs(w).includes('rotary-1'));
  assert.match(w.gs.apiDashboard('4321').problems.join(), /ยังไม่มีรายการ/);
  assert.throws(() => w.gs.apiSubmit('rotary-1', w.key, { by: 'x' }));
});

test('เลิกใช้: หายจากจุดเช็ก แต่เรื่องซ่อมค้างยังเห็นและปิดได้', () => {
  const w = world();
  const id = submit(w, 'surg-2', ['S04']).added[0].id;
  setCell(w, 'Machines', 'S2', 'active', 'no');
  assert.ok(!locs(w).includes('surg-2'));
  assert.throws(() => w.gs.apiCheckData('surg-2', w.key));
  assert.match(w.gs.apiDashboard('4321').tickets[0].name, /ไม่อยู่ในรายการใช้งาน/);
  assert.strictEqual(w.gs.apiTicket('4321', id, 'done', { by: 'หัวหน้า' }).tickets.length, 0);
  setCell(w, 'Types', 'light', 'active', 'no');
  assert.deepStrictEqual(Array.from(w.gs.apiCheckData('room-1', w.key).machines, m => m.id), ['U1']);
});

test('แถวผิดในชีตถูกรายงาน ไม่ทำให้ระบบล่ม', () => {
  const w = world();
  addRows(w, 'Machines', ['U1', 'unit', '1', '', 'yes'], ['X1', 'nope', '1', '', 'yes'], ['U10', 'unit', 'สิบ', '', 'yes'], ['S9', 'surg', '1', '', 'yes']);
  addRows(w, 'Types', ['room', 'x', 'x', 'room', '', ''], ['y', 'y', 'y', 'ที่อื่น', '', '']);
  assert.strictEqual(w.gs.apiDashboard('4321').problems.length, 6);
  assert.strictEqual(locs(w).length, 10);
});

test('checklist ค่าเริ่มต้น: ยูนิต 12, ฉายแสง 6, ผ่าฟันคุด 10', () => {
  const w = world();
  assert.deepStrictEqual(Array.from(w.gs.apiCheckData('room-1', w.key).machines, m => m.items.length), [12, 6]);
  assert.strictEqual(w.gs.apiCheckData('surg-1', w.key).machines[0].items.length, 10);
});

test('ข้อที่ไม่ผ่านต้องอธิบายอาการ', () => {
  const w = world();
  const p = answers(w, 'room-1');
  p.answers.U1.U07 = 'fail';
  assert.throws(() => w.gs.apiSubmit('room-1', w.key, p), /อธิบายอาการ/);
});

test('รูปแนบ: เก็บในไดรฟ์ ดูได้ด้วย PIN และรูปพังไม่ทำให้ผลเช็กหาย', () => {
  const w = world();
  const p = answers(w, 'room-1', ['U07']);
  p.photos = { U1: { U07: 'data:image/jpeg;base64,QUJD' } };
  const id = w.gs.apiSubmit('room-1', w.key, p).added[0].id;
  assert.ok(w.gs.apiDashboard('4321').tickets[0].photo);
  assert.strictEqual(w.gs.apiPhoto('4321', id), 'data:image/jpeg;base64,QUJD');
  assert.throws(() => w.gs.apiPhoto('0000', id));
  w.driveFails = true;
  const q = answers(w, 'room-2', ['U07']);
  q.photos = { U2: { U07: 'data:image/jpeg;base64,QUJD' } };
  assert.strictEqual(w.gs.apiSubmit('room-2', w.key, q).added.length, 1);
});

test('Staff: ผู้ช่วยขึ้นในหน้าเช็ก ทันตแพทย์และหัวหน้าขึ้นในหน้าสรุปหลังใส่ PIN', () => {
  const w = world();
  const rows = w.sheets.Staff.rows;
  assert.deepStrictEqual(['ผู้ช่วย', 'ทันตแพทย์', 'หัวหน้า'].map(x => rows.filter(r => r[1] === x).length), [12, 12, 1]);
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).staff.length, 0);
  rows.splice(1, rows.length - 1, ['ก', 'ผู้ช่วย'], ['ข', 'ผู้ช่วยทันตแพทย์'], ['ค', ''], ['ง', 'ทันตแพทย์'], ['จ', 'หัวหน้า'], ['', 'ทันตแพทย์']);
  assert.deepStrictEqual(Array.from(w.gs.apiCheckData('room-1', w.key).staff), ['ก', 'ข', 'ค']);
  assert.deepStrictEqual(Array.from(w.gs.apiDashboard('4321').viewers), ['ง', 'จ']);
});

const plain = x => JSON.parse(JSON.stringify(x));
const itemsAt = (w, date, machine) => plain(w.gs.apiHistoryDetail('4321', date, '08:10', machine, 'ผู้ช่วย'));

test('ประวัติ: เก็บผลรายข้อพร้อมชื่อเดิม แม้แก้ Checklist ภายหลัง', () => {
  const w = world();
  submit(w, 'room-1', ['U07']);
  w.sheets.Checklist.rows.find(r => r[1] === 'U07')[2] = 'ชื่อใหม่';
  w.date = '2027-01-05';
  submit(w, 'room-1');
  const rows = itemsAt(w, '2027-01-04', 'U1'), bad = rows.filter(r => r.result === 'ไม่ผ่าน');
  assert.strictEqual(rows.length, 12);
  assert.deepStrictEqual([bad.length, bad[0].itemName, bad[0].note], [1, 'Suction และ High power suction', 'อาการทดสอบ']);
  assert.strictEqual(itemsAt(w, '2027-01-04', 'L1').find(r => r.item === 'L04').note, '1000 mW/cm²');
  submit(w, 'room-1');
  assert.strictEqual(itemsAt(w, '2027-01-05', 'U1').length, 12);
});

test('ประวัติ: ช่วงวันที่ วันหยุด วันที่ไม่ได้เช็ก และจำนวนข้อที่ผ่าน', () => {
  const w = world();
  w.sheets.Holidays.rows.push(['2027-01-06']);
  submit(w, 'room-1', ['U08']);
  w.date = '2027-01-05';
  submit(w, 'room-1');
  w.gs.apiSubmit('surg-1', w.key, { by: 'ก', unused: { S1: true } });
  w.date = '2027-01-09';
  const h = plain(w.gs.apiHistory('4321', '2027-01-04', '2027-01-31'));
  assert.strictEqual(h.to, '2027-01-09');
  assert.deepStrictEqual(h.days.map(d => d.cells['room-1']), ['closed', 'repair', 'ok', 'closed', 'miss', 'miss', 'closed']);
  assert.strictEqual(h.days[0].date, '2027-01-03');
  assert.strictEqual(h.days[2].cells['surg-1'], 'unused');
  assert.strictEqual(h.days[1].cells['room-2'], 'miss');
  assert.deepStrictEqual(h.rows.map(r => r.machine), ['S1', 'L1', 'U1', 'L1', 'U1']);
  assert.deepStrictEqual([h.rows[4].passed, h.rows[4].total], ['11', '12']);
  assert.strictEqual(plain(w.gs.apiHistory('4321', '2026-12-28', '2027-01-04')).days[0].cells['room-1'], '');
  assert.throws(() => w.gs.apiHistory('4321', '2026-01-01', '2027-01-04'), /3 เดือน/);
  assert.throws(() => w.gs.apiHistory('4321', 'x', '2027-01-04'), /วันที่/);
});

test('ตั้งค่า: ลบข้อและจัดการรายชื่อ', () => {
  const w = world(), save = (kind, x, by = 'หัวหน้า') => plain(w.gs.apiSave('4321', kind, x, by));
  const unit = c => c.types.find(t => t.type === 'unit').items;
  assert.strictEqual(unit(save('delete-item', { type: 'unit', id: 'U12' })).length, 11);
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).machines[0].items.length, 11);
  assert.strictEqual(submit(w, 'room-1').machines.length, 2);
  assert.strictEqual(unit(save('item', { type: 'unit', name: 'ใหม่', level: 'tell' })).at(-1).id, 'U13');
  assert.throws(() => save('delete-item', { type: 'unit', id: 'U12' }), /ไม่พบ/);
  for (const n of [1, 2, 3, 4, 5]) save('delete-item', { type: 'light', id: 'L0' + n });
  assert.throws(() => save('delete-item', { type: 'light', id: 'L06' }), /อย่างน้อย 1 ข้อ/);

  const size = w.sheets.Staff.rows.length;
  save('staff', { name: 'ก', role: 'ผู้ช่วย' });
  save('staff', { name: 'ข', role: 'ทันตแพทย์' });
  assert.strictEqual(w.sheets.Staff.rows.length, size);
  assert.throws(() => save('staff', { name: ' ก ', role: 'หัวหน้า' }, 'ข'), /แล้ว/);
  assert.throws(() => save('staff', { name: 'ใหม่', role: 'ผู้ช่วย' }), /ไม่มีสิทธิ์/);
  save('staff', { name: 'ค', role: 'ทันตแพทย์', old: { name: 'ข', role: 'ทันตแพทย์' } }, 'ข');
  assert.deepStrictEqual(Array.from(w.gs.apiDashboard('4321').viewers), ['ค']);
  assert.deepStrictEqual(Array.from(w.gs.apiCheckData('room-1', w.key).staff), ['ก']);
  assert.deepStrictEqual(save('delete-staff', { name: 'ก', role: 'ผู้ช่วย' }, 'ค').staff.map(s => s.name), ['ค']);
  assert.throws(() => save('delete-staff', { name: '', role: 'ผู้ช่วย' }, 'ค'), /ไม่พบ/);
  for (let i = 0; i < 13; i++) save('staff', { name: 'ผ' + i, role: 'ผู้ช่วย' }, 'ค');
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).staff.length, 13);
});

test('ตั้งค่ารายเครื่อง: ข้อมูลเครื่อง ข้อเฉพาะเครื่อง และการลบ', () => {
  const w = world(), save = (kind, x) => plain(w.gs.apiSave('4321', kind, x, 'หัวหน้า'));
  const get = (c, id) => c.machines.find(m => m.id === id);
  /* ชีตรุ่นก่อนไม่มีคอลัมน์ใหม่ ต้องเติมหัวเองและไม่กระทบข้อมูลเดิม */
  w.sheets.Machines.rows[0].length = 5;
  const u1 = get(save('machine', { id: 'U1', no: 1, name: '', active: true, asset: 'ทดสอบ-1', model: 'รุ่น A', since: '2020-05-01' }), 'U1');
  assert.deepStrictEqual([u1.asset, u1.model, u1.since, u1.locTitle], ['ทดสอบ-1', 'รุ่น A', '2020-05-01', 'ห้อง 1']);
  assert.deepStrictEqual(Array.from(w.sheets.Machines.rows[0]).slice(5), ['asset', 'model', 'since', 'freq', 'weekday', 'freqs']);
  assert.strictEqual(get(save('machine', { id: 'U1', active: false }), 'U1').asset, 'ทดสอบ-1');
  save('machine', { id: 'U1', active: true });
  assert.throws(() => save('machine', { id: 'U1', since: 'เมื่อวาน' }), /วันที่/);

  assert.strictEqual(get(save('item', { type: '@U1', name: 'ท่อน้ำทิ้ง', level: 'repair' }), 'U1').items[0].id, 'U1_X01');
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).machines[0].items.length, 13);
  assert.strictEqual(w.gs.apiCheckData('room-2', w.key).machines[0].items.length, 12);
  submit(w, 'room-1', ['U1_X01']);
  assert.strictEqual(w.gs.apiDashboard('4321').tickets[0].text, 'ท่อน้ำทิ้ง');
  assert.strictEqual(plain(w.gs.apiReport('4321', 'day', '2027-01-04', 'U1')).pages[0].items[12].level, 'repair');
  const seen = get(plain(w.gs.apiSettings('4321')), 'U1');
  assert.deepStrictEqual([seen.status, seen.last[0].passed, seen.last[0].total], ['repair', '12', '13']);
  assert.strictEqual(get(save('delete-item', { type: '@U1', id: 'U1_X01' }), 'U1').items.length, 0);
  assert.strictEqual(get(save('item', { type: '@U1', name: 'อีกข้อ', level: 'stop' }), 'U1').items[0].id, 'U1_X02');
  assert.throws(() => save('item', { type: '@ZZ', name: 'x', level: 'stop' }), /ไม่พบ/);

  const after = save('delete-machine', { id: 'U1' });
  assert.deepStrictEqual([get(after, 'U1'), after.problems.length], [undefined, 0]);
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).machines.length, 1);
  assert.strictEqual(plain(w.gs.apiHistory('4321', '2027-01-04', '2027-01-04')).rows.find(r => r.machine === 'U1').name, 'ยูนิต 1');
  assert.ok(!plain(w.gs.apiDashboard('4321')).machines.some(m => m.id === 'U1'));
  assert.throws(() => save('delete-machine', { id: 'U1' }), /ไม่พบ/);
  assert.ok(get(save('machine', { type: 'unit', no: 1 }), 'U1_2'));

  const t = save('type', { type: 'unit', name: 'ยูนิตทันตกรรม', skippable: true, active: true }).types[0];
  assert.deepStrictEqual([t.name, t.skippable], ['ยูนิตทันตกรรม', true]);
  assert.throws(() => save('type', { type: 'unit', name: 'Light cure', active: true }), /แล้ว/);
  assert.throws(() => save('toString', {}), /คำสั่ง/);
});

test('รอบการเช็ก: ความเข้มแสงเดือนละครั้ง พลาดแล้วยังขึ้น และเช็กซ้ำหลังซ่อม', () => {
  const w = world(), save = (kind, x) => plain(w.gs.apiSave('4321', kind, x, 'หัวหน้า'));
  const ids = (loc, n) => Array.from(w.gs.apiCheckData(loc, w.key).machines[n].items, i => i.id);
  const on = (date, weekday) => Object.assign(w, { date, weekday });
  w.sheets.Checklist.rows[0].length = 6;
  assert.ok(ids('room-1', 1).includes('L04'));
  submit(w, 'room-1');
  assert.ok(ids('room-1', 1).includes('L04'), 'ส่งซ้ำวันเดิมยังมีครบ');
  submit(w, 'room-2', ['L04']);
  on('2027-01-05', 2);
  assert.ok(!ids('room-1', 1).includes('L04'));
  assert.ok(!ids('room-2', 1).includes('L04'), 'รอซ่อมอยู่');
  assert.ok(ids('room-3', 1).includes('L04'), 'พลาดวันครบรอบ');
  assert.strictEqual(submit(w, 'room-1').machines[1].light, '');
  assert.strictEqual(w.sheets.Checks.rows.at(-1).at(-1), '5');
  const t = w.gs.apiDashboard('4321').tickets.find(x => x.item === 'L04');
  w.gs.apiTicket('4321', t.id, 'done', { by: 'หัวหน้า' });
  assert.ok(ids('room-2', 1).includes('L04'), 'ซ่อมเสร็จต้องวัดใหม่');
  on('2027-01-29', 5);
  assert.ok(!ids('room-1', 1).includes('L04'));
  on('2027-02-01', 1);
  assert.ok(ids('room-1', 1).includes('L04'));

  /* รายข้อของเครื่องทับรอบของหมวด และรอบเริ่มต้นของเครื่อง */
  const m = save('machine', { id: 'U1', freq: 'week', weekday: 3, freqs: { U01: 'day', U02: 'month', ZZ: 'day', U03: 'x' } }).machines.find(x => x.id === 'U1');
  assert.deepStrictEqual([m.freq, m.weekday, m.freqs, m.when], ['week', 3, { U01: 'day', U02: 'month' }, { week: '2027-02-03', month: '2027-02-01' }]);
  submit(w, 'room-1');
  on('2027-02-02', 2);
  assert.deepStrictEqual(ids('room-1', 0), ['U01']);
  on('2027-02-03', 3);
  assert.strictEqual(ids('room-1', 0).length, 11);
  assert.strictEqual(save('item', { type: 'light', id: 'L04', name: 'วัดแสง', level: 'stop', freq: 'day' }).types[1].items[3].freq, 'day');
  assert.ok(ids('room-1', 1).includes('L04'));
});

test('รอบการเช็ก: วันหยุดเลื่อนไปวันทำการ และจุดที่ไม่ถึงรอบไม่นับว่าขาด', () => {
  const w = world(), g = w.gs, at = (f, d, h = []) => [g.lastRound(f, { weekday: 1 }, d, h), g.nextRound(f, { weekday: 1 }, d, h)];
  assert.deepStrictEqual(at('month', '2027-01-04', ['2027-01-01']), ['2027-01-04', '2027-01-04']);
  assert.deepStrictEqual(at('month', '2027-01-02', ['2027-01-01']), ['2026-12-01', '2027-01-04']);
  assert.deepStrictEqual(at('week', '2027-01-11', ['2027-01-11']), ['2027-01-04', '2027-01-12']);
  assert.deepStrictEqual(at('week', '2027-01-10'), ['2027-01-04', '2027-01-11']);
  const save = x => g.apiSave('4321', 'machine', x, 'หัวหน้า');
  save({ id: 'S1', freq: 'week' });
  assert.strictEqual(submit(w, 'surg-1').machines.length, 1);
  Object.assign(w, { date: '2027-01-05', weekday: 2 });
  assert.strictEqual(g.apiCheckData('surg-1', w.key).machines.length, 0);
  assert.throws(() => submit(w, 'surg-1'), /ไม่มีข้อที่ถึงรอบ/);
  const loc = id => plain(g.apiDashboard('4321')).locations.find(l => l.loc === id);
  assert.deepStrictEqual([loc('surg-1').rest, loc('surg-2').rest], [true, false]);
  w.gs.dailyJob({ triggerUid: 'T1' });
  assert.ok(!w.sent.mail.at(-1).body.includes('ผ่าฟันคุด 1') && w.sent.mail.at(-1).body.includes('ผ่าฟันคุด 2'));
  Object.assign(w, { date: '2027-01-12', weekday: 2 });
  const days = plain(g.apiHistory('4321', '2027-01-04', '2027-01-12')).days.map(d => d.cells['surg-1']);
  assert.deepStrictEqual(days, ['ok', '', '', '', '', 'closed', 'closed', 'miss', '']);
  assert.deepStrictEqual(plain(g.apiReport('4321', 'month', '2027-01', 'S1')).pages[0].days.filter(d => d.state === 'miss').map(d => d.date), ['2027-01-11']);
});

test('ผู้ใช้งาน: สิทธิ์รายคน อีเมล และสถิติ', () => {
  const w = world(), save = (x, by = 'หมอ') => plain(w.gs.apiSave('4321', 'staff', x, by)).staff;
  const names = loc => plain(w.gs.apiCheckData(loc, w.key)).staff;
  w.sheets.Staff.rows[0].length = 2;
  save({ name: 'หมอ', role: 'ทันตแพทย์' });
  save({ name: 'ก', role: 'ผู้ช่วย', phone: '000-secret', email: 'k@x.example', initials: 'กก' });
  save({ name: 'ข', role: 'ผู้ช่วย', rights: ['check'] });
  save({ name: 'ค', role: 'ผู้ช่วย' });
  assert.deepStrictEqual([names('room-1'), names('room-2'), names('surg-1')], [['ก', 'ข', 'ค'], ['ก', 'ข', 'ค'], ['ก', 'ข', 'ค']]);
  assert.ok(!JSON.stringify(w.gs.apiCheckData('room-1', w.key)).includes('secret'));
  assert.ok(!JSON.stringify(w.sheets.Log.rows).includes('secret') && !JSON.stringify(w.sheets.Log.rows).includes('k@x'));
  const old = { name: 'ค', role: 'ผู้ช่วย' };
  save({ old, active: false });
  assert.deepStrictEqual(names('room-1'), ['ก', 'ข']);
  assert.throws(() => save({ old, email: 'a@b.co,evil' }), /อีเมล/);
  assert.throws(() => save({ old, rights: ['email'] }), /ใส่อีเมล/);

  save({ old: { name: 'ก', role: 'ผู้ช่วย' }, rights: ['check', 'repair', 'email', 'ปลอม'] });
  submit(w, 'room-1', ['U07']);
  const id = w.gs.apiDashboard('4321').tickets[0].id;
  assert.throws(() => w.gs.apiTicket('4321', id, 'done', { by: 'ข' }), /ไม่มีสิทธิ์/);
  w.gs.apiTicket('4321', id, 'sent', { by: 'ก', repairer: 'ช่าง' });
  assert.throws(() => save({ name: 'ง', role: 'ผู้ช่วย' }, 'ก'), /ไม่มีสิทธิ์/);
  assert.throws(() => save({ old: { name: 'หมอ', role: 'ทันตแพทย์' }, rights: ['repair'] }), /อย่างน้อย 1 คน/);
  assert.throws(() => save({ old: { name: 'หมอ', role: 'ทันตแพทย์' }, active: false }), /อย่างน้อย 1 คน/);
  assert.throws(() => w.gs.apiSave('4321', 'delete-staff', { name: 'หมอ', role: 'ทันตแพทย์' }, 'หมอ'), /อย่างน้อย 1 คน/);
  assert.strictEqual(w.gs.emails_().length, 2);

  const p = answers(w, 'room-2');
  p.by = 'ข';
  w.gs.apiSubmit('room-2', w.key, p);
  assert.deepStrictEqual(plain(w.gs.apiSettings('4321')).staff.find(s => s.name === 'ข').stat, { days: 1, of: 1, bad: 0, avg: '08:10' });
  assert.strictEqual(plain(w.gs.apiReport('4321', 'month', '2027-01', 'U1')).initials['ก'], 'กก');
  w.gs.apiSave('4321', 'delete-staff', { name: 'ก', role: 'ผู้ช่วย' }, 'หมอ');
  assert.ok(!JSON.stringify(w.sheets.Staff.rows).includes('secret'));
});

test('คอลัมน์ตั้งค่าใน Core ตรงกับแท็บในชีต', () => {
  const w = world(), g = require('vm').runInContext('JSON.stringify([SHEETS, SETTING_COLS])', w.gs), [sheets, cols] = JSON.parse(g);
  for (const k of Object.keys(cols)) assert.deepStrictEqual(cols[k], sheets[k]);
});

test('ใบพิมพ์รายวันและรายเดือน', () => {
  const w = world();
  submit(w, 'room-1', ['U07']);
  const id = w.gs.apiDashboard('4321').tickets[0].id;
  const day = plain(w.gs.apiReport('4321', 'day', '2027-01-04', ''));
  assert.deepStrictEqual(day.pages.map(p => p.id), ['U1', 'L1']);
  assert.strictEqual(day.missing.length, 16);
  assert.deepStrictEqual([day.pages[0].items.length, day.pages[0].items[6].result, day.pages[0].items[6].level], [12, 'ไม่ผ่าน', 'stop']);
  assert.strictEqual(day.pages[0].tickets.length, 1);
  w.date = '2027-01-05';
  w.gs.apiTicket('4321', id, 'done', { by: 'หัวหน้า' });
  assert.strictEqual(w.gs.apiDashboard('4321').closed.length, 1);
  submit(w, 'room-1');
  const m = plain(w.gs.apiReport('4321', 'month', '2027-01', 'U1')).pages[0];
  assert.strictEqual(m.days.length, 31);
  assert.deepStrictEqual(m.days.slice(0, 6).map(d => d.state), ['', 'closed', 'closed', 'stop', 'ok', '']);
  assert.deepStrictEqual(m.items[6].marks, { '2027-01-04': 'fail', '2027-01-05': 'ok' });
  assert.ok(m.tickets[0].closedAt);
  assert.strictEqual(plain(w.gs.apiReport('4321', 'month', '2027-02', 'U1')).pages[0].days.length, 28);
});

test('ประวัติ: ต้องมี PIN และชีตรุ่นก่อนยังส่งผลได้', () => {
  const w = world();
  for (const f of ['apiHistory', 'apiHistoryDetail', 'apiReport', 'apiStart', 'apiSettings', 'apiSave']) assert.throws(() => w.gs[f]('0000', '2027-01-04', '2027-01-04'), /PIN/);
  delete w.sheets.History;
  w.sheets.Checks.rows[0].length = 8;
  assert.strictEqual(itemsAt(w, '2027-01-04', 'U1').length, 0);
  submit(w, 'room-1');
  assert.strictEqual(w.sheets.History.rows.length, 19);
  assert.deepStrictEqual(Array.from(w.sheets.Checks.rows[0]).slice(8), ['passed', 'total']);
  assert.strictEqual(w.gs.apiDashboard('4321').key, w.key);
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).key, undefined);
});

test('ตั้งค่า: เพิ่มเครื่อง ชนิด และข้อ โดยไม่ใช้รหัสซ้ำ', () => {
  const w = world(), save = (kind, x) => plain(w.gs.apiSave('4321', kind, x, 'หัวหน้า'));
  assert.ok(save('machine', { type: 'surg', no: 3 }).machines.some(m => m.id === 'S3'));
  assert.throws(() => save('machine', { type: 'surg', no: 3 }), /เลขซ้ำ/);
  assert.throws(() => save('machine', { type: 'surg', no: 0 }));
  assert.throws(() => save('machine', { type: 'ไม่มี', no: 1 }));
  save('machine', { id: 'S3', no: 3, name: '=HACK', active: false });
  assert.ok(save('machine', { type: 'surg', no: 3 }).machines.some(m => m.id === 'S3_2'));
  assert.strictEqual(w.gs.apiCheckData('surg-3', w.key).machines[0].id, 'S3_2');
  const fresh = (name, x) => save('machine', { no: 1, newType: { name, place: 'central', skippable: true, level: 'stop', items: 'เปิดเครื่อง\n\n แบตเตอรี่ ', ...x } });
  const t = fresh('เครื่อง Rotary').types.at(-1);
  assert.deepStrictEqual([t.type, t.items.map(i => i.id)], ['rotary', ['ROTARY_01', 'ROTARY_02']]);
  const seen = w.gs.apiCheckData('rotary-1', w.key).machines[0];
  assert.deepStrictEqual([seen.id, seen.skippable, seen.items.length], ['ROTARY_1', true, 2]);
  assert.strictEqual(save('machine', { type: 'rotary', no: 2 }).machines.at(-1).id, 'ROTARY_2');
  const size = w.sheets.Types.rows.length;
  assert.throws(() => fresh('เครื่อง Rotary'), /แล้ว/);
  assert.throws(() => fresh('X', { items: ' \n ' }), /อย่างน้อย 1 ข้อ/);
  assert.throws(() => fresh('X', { level: '' }));
  assert.throws(() => save('machine', { no: 0, newType: { name: 'X', items: 'a', level: 'stop' } }));
  assert.strictEqual(w.sheets.Types.rows.length, size);
  assert.deepStrictEqual(['เครื่องขูด', 'เครื่องปั่น', 'Rotary!', 'Room', 'constructor'].map(n => fresh(n).types.at(-1).type), ['type1', 'type2', 'rotary2', 'room2', 'type3']);
  assert.strictEqual(fresh('Apex', { place: 'room' }).types.at(-1).place, 'room');
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).machines.length, 3);
  save('item', { type: 'unit', name: 'ข้อใหม่', level: 'repair' });
  assert.strictEqual(w.sheets.Checklist.rows.at(-1)[1], 'U13');
  save('item', { type: 'light', id: 'L04', name: 'วัดแสง', pass: 'x', level: 'stop' });
  assert.strictEqual(w.gs.apiCheckData('room-1', w.key).machines[1].items[3].input, 'number');
  assert.throws(() => save('item', { type: 'unit', name: 'x', level: 'อื่น' }));
  assert.throws(() => w.gs.apiSave('4321', 'item', {}, ''), /ผู้บันทึก/);
  assert.ok(w.sheets.Log.rows.some(r => String(r[1]).includes('หัวหน้า')));
});

test('แคช: ผลเหมือนไม่ใช้แคชทุกขั้น และแก้ชีตแล้วเห็นทันที', () => {
  const run = cold => {
    const w = world(), out = [], g = w.gs, P = '4321';
    w.cold = cold;
    const look = () => out.push(plain([g.apiCheckData('room-1', w.key), g.apiDashboard(P), g.apiHistory(P, '2027-01-04', '2027-01-31'), g.apiSettings(P), g.apiStart(P), g.apiReport(P, 'month', '2027-01', 'L1')]));
    look(); look();
    submit(w, 'room-1', ['U07', 'L04']); look();
    g.apiTicket(P, g.apiDashboard(P).tickets[0].id, 'done', { by: 'หัวหน้า' }); look();
    g.apiBaseline(P, 'L2', 900, 'หัวหน้า'); look();
    for (const [k, x] of [['machine', { id: 'U1', freq: 'week', model: 'x' }], ['item', { type: 'unit', id: 'U02', name: 'ใหม่', level: 'stop' }], ['staff', { name: 'ผู้ช่วยใหม่', role: 'ผู้ช่วยทันตแพทย์' }]]) { g.apiSave(P, k, x, 'หัวหน้า'); look(); }
    setCell(w, 'Checklist', 'unit', 'name', 'พิมพ์ในชีต'); g.onEdit(); look();
    Object.assign(w, { date: '2027-01-05', weekday: 2 }); look();
    submit(w, 'room-1'); look();
    return out;
  };
  const a = run(true), b = run(false);
  a.forEach((x, i) => assert.deepStrictEqual(b[i], x, 'ขั้นที่ ' + i));
});

test('แคช: คำขอที่อ่านชีตก่อนการแก้ไข ไม่ทำให้ค่าเก่าค้าง และค่าที่ใหญ่เกินไม่ทำให้พัง', () => {
  const w = world(), g = w.gs, rows = w.sheets.Machines.rows;
  w.cold = false;
  let n = 0;
  const v = g.cached_('x', 60, () => { n++; g.stale_(); return 'เก่า'; });
  assert.strictEqual(v, 'เก่า');
  assert.strictEqual(g.cached_('x', 60, () => { n++; return 'ใหม่'; }), 'ใหม่');
  assert.strictEqual(g.cached_('x', 60, () => { n++; }), 'ใหม่');
  assert.strictEqual(n, 2);
  assert.ok(g.apiNames());
  assert.ok(rows.length);
});

test('ผลเช็กจำนวนมาก: อ่านเฉพาะช่วงล่าสุด แต่แถวไม่เรียงหรือแสงเก่ายังถูกต้อง', () => {
  const w = world(), rows = w.sheets.Checks.rows, L = id => plain(w.gs.apiDashboard('4321')).lights.find(x => x.id === id);
  rows.push(['2026-01-05', '08:00', 'room-1', 'L1', 'ก', 'ok', '', '777', '6', '6']);
  for (let i = 0; i < 1500; i++) rows.push(['2026-12-01', '08:00', 'room-2', 'U2', 'ก', 'ok', '', '', '12', '12']);
  assert.strictEqual(L('L1').last.value, 777);
  submit(w, 'room-1');
  assert.strictEqual(w.gs.recent_(() => 'ทั้งหมด').length, 1200);
  assert.ok(w.gs.apiDashboard('4321').locations[0].checked);
  rows.splice(1, 0, rows.pop());
  rows.push(['2026-11-01', '08:00', 'room-2', 'U2', 'ก', 'ok', '', '', '12', '12']);
  assert.strictEqual(w.gs.recent_(() => 'ทั้งหมด'), 'ทั้งหมด');
});

test('หน้าเช็ก: ข้อมูลมากับหน้าเว็บเมื่อกุญแจถูกเท่านั้น', () => {
  const w = world();
  let t;
  w.gs.HtmlService = { createTemplateFromFile: () => (t = { evaluate: () => ({ setTitle() { return this; }, addMetaTag() { return this; } }) }) };
  const boot = p => { w.gs.doGet({ parameter: p }); return JSON.parse(t.boot); };
  assert.strictEqual(boot({ loc: 'room-1', k: w.key }).data.machines.length, 2);
  assert.strictEqual(boot({ loc: 'room-1', k: 'x' }).data, undefined);
  assert.strictEqual(boot({}).data, undefined);
});

test('เปิดครั้งแรก: ชุดรวมเท่ากับเรียกแยก แม้มีผลเช็กเป็นปี', () => {
  const w = world(), g = w.gs, P = '4321', rows = w.sheets.Checks.rows;
  for (let t = Date.parse('2026-01-01'); t < Date.parse('2027-01-20'); t += 864e5) for (const m of w.sheets.Machines.rows.slice(1)) {
    if (m[0] === 'S2' && t > Date.parse('2026-03-01')) continue;
    rows.push([new Date(t).toISOString().slice(0, 10), '08:00', m[1] === 'surg' ? 'surg-' + m[2] : 'room-' + m[2], m[0], 'ก', 'ok', '', m[1] === 'light' ? '900' : '', '5', '5']);
  }
  w.date = '2027-01-20';
  const all = () => plain([g.apiStart(P), g.apiDashboard(P), g.apiHistory(P, '2027-01-14', '2027-01-20'), g.apiSettings(P), g.apiHistory(P, '2026-12-01', '2027-01-20')]);
  const [start, ...each] = all();
  assert.deepStrictEqual([start.dash, start.hist, start.conf], each.slice(0, 3));
  assert.strictEqual(start.conf.machines.find(m => m.id === 'S2').last.length, 3);
  const noN = x => JSON.parse(JSON.stringify(x, (k, v) => k === 'n' ? 0 : v));
  w.gs.recent_ = f => f();
  assert.deepStrictEqual(noN(all().slice(1)), noN(each));
});

/* ---------- บัญชีส่วนตัว งานซ่อมแบบใหม่ LINE OA และวันหยุด ---------- */
const P = '4321';
function people(w, rows = [['ผู้ช่วย', 'ผู้ช่วย'], ['หมอ ก', 'ทันตแพทย์'], ['หมอ ข', 'ทันตแพทย์'], ['หัวหน้า', 'หัวหน้า']]) { w.sheets.Staff.rows.splice(1, Infinity, ...rows); return w; }
/* หัวหน้าตั้ง PIN ให้ตัวเองก่อน แล้วเข้าระบบไปตั้งให้คนอื่น */
function signed(w) {
  people(w).gs.apiSave(P, 'pin', { name: 'หัวหน้า', pin: '905173' }, 'หัวหน้า');
  const head = w.gs.apiLogin('หัวหน้า', '905173', true).key;
  w.gs.apiSave(head, 'pin', { name: 'หมอ ก', pin: '771204' });
  return { head, doc: w.gs.apiLogin('หมอ ก', '771204', false).key };
}

test('บัญชีส่วนตัว: ก่อนหัวหน้าตั้ง PIN ใช้ PIN ฝ่ายตั้งค่าได้ หลังจากนั้นไม่ได้', () => {
  const w = people(world()), g = w.gs;
  assert.deepStrictEqual(plain(g.apiNames()), ['หมอ ก', 'หมอ ข', 'หัวหน้า']);
  assert.throws(() => g.apiLogin('หัวหน้า', '905173', true), /ครั้งแรกให้เข้าด้วย PIN ของฝ่าย/);
  assert.ok(g.apiStart(P).conf);
  for (const pin of ['12345', 'abcdef', '111111', '123456', '']) assert.throws(() => g.apiSave(P, 'pin', { name: 'หัวหน้า', pin }, 'หัวหน้า'), /PIN/);
  assert.throws(() => g.apiSave(P, 'pin', { name: 'ผู้ช่วย', pin: '905173' }, 'หัวหน้า'), /ไม่พบบัญชี/);
  const { head, doc } = signed(w);
  for (const f of [() => g.apiSettings(P), () => g.apiSave(P, 'item', {}, 'หัวหน้า'), () => g.apiBaseline(P, 'L1', 900, 'หัวหน้า'), () => g.apiLine(P), () => g.apiHolidayList(P, 2027), () => g.apiSave(P, 'pin', { name: 'หมอ ก', pin: '905174' }, 'หัวหน้า')]) assert.throws(f, /สิทธิ์|เข้าสู่ระบบ/);
  assert.strictEqual(g.apiStart(P).conf, null);
  assert.deepStrictEqual(plain(g.apiStart(head).dash.me), { name: 'หัวหน้า', first: false, repair: true, settings: true, head: true, viewers: ['หัวหน้า'], editors: ['หัวหน้า'] });
  /* ทันตแพทย์ตั้งค่าได้ แต่แตะเรื่องของหัวหน้าไม่ได้ */
  for (const f of [() => g.apiLine(doc), () => g.apiLineSave(doc, {}), () => g.apiLineTest(doc), () => g.apiSave(doc, 'pin', { name: 'หัวหน้า', pin: '905174' }),
    () => g.apiSave(doc, 'staff', { old: { name: 'หัวหน้า', role: 'หัวหน้า' }, active: false }), () => g.apiSave(doc, 'delete-staff', { name: 'หัวหน้า', role: 'หัวหน้า' }),
    () => g.apiSave(doc, 'staff', { old: { name: 'หมอ ก', role: 'ทันตแพทย์' }, role: 'หัวหน้า' })]) assert.throws(f, /สิทธิ์|เฉพาะหัวหน้า/);
  g.apiSave(doc, 'staff', { name: 'ผู้ช่วยใหม่', role: 'ผู้ช่วย' });
});

test('บัญชีส่วนตัว: PIN และ hash ไม่หลุดไปหน้าเว็บ ชีต หรือ Log', () => {
  const w = world(), { head } = signed(w), hash = JSON.parse(w.props.PINS)['หัวหน้า'].hash;
  const seen = JSON.stringify([w.gs.apiStart(head), w.gs.apiNames(), w.sheets.Log.rows, w.sheets.Staff.rows]);
  for (const x of ['905173', '771204', hash, w.props.SESSION_KEY]) assert.ok(!seen.includes(x));
  assert.ok(!w.props.PINS.includes('905173'));
  assert.deepStrictEqual(plain(w.gs.apiSettings(head)).staff.map(s => s.pin), [false, true, false, true]);
});

test('บัญชีส่วนตัว: กุญแจปลอม หมดอายุ ตั้ง PIN ใหม่ ปิดบัญชี เปลี่ยนชื่อ', () => {
  const w = world(), g = w.gs, { head, doc } = signed(w), [id, until, sig] = doc.split('.');
  for (const k of [`${id}.${Number(until) + 9e9}.${sig}`, `${head.split('.')[0]}.${until}.${sig}`, `${id}.${until}.x`, '..', 'a.b.c']) assert.throws(() => g.apiDashboard(k), /เข้าระบบ/);
  assert.throws(() => g.apiDashboard(g.key_(id, Date.now() - 1)), /หมดเวลา/);
  assert.ok(Math.abs(Number(head.split('.')[1]) - Date.now() - 30 * 864e5) < 6e4 && Math.abs(until - Date.now() - 432e5) < 6e4);
  /* เปลี่ยนชื่อแล้วยังใช้ต่อได้ */
  g.apiSave(head, 'staff', { old: { name: 'หมอ ก', role: 'ทันตแพทย์' }, name: 'หมอ  ใหม่' });
  assert.strictEqual(g.apiDashboard(doc).me.name, 'หมอ ใหม่');
  g.apiSave(head, 'staff', { old: { name: 'หมอ ใหม่', role: 'ทันตแพทย์' }, active: false });
  assert.throws(() => g.apiDashboard(doc), /เข้าระบบ/);
  assert.throws(() => g.apiLogin('หมอ ใหม่', '771204'), /ปิดใช้งาน/);
  g.apiSave(head, 'staff', { old: { name: 'หมอ ใหม่', role: 'ทันตแพทย์' }, active: true });
  g.apiSave(head, 'pin', { name: 'หมอ ใหม่', pin: '662019' });
  assert.throws(() => g.apiDashboard(doc), /เข้าระบบ/);
  /* ตั้ง PIN ของตัวเองใหม่ได้กุญแจใหม่ทันที */
  const fresh = g.apiSave(head, 'pin', { name: 'หัวหน้า', pin: '550218' }).key;
  assert.throws(() => g.apiDashboard(head), /เข้าระบบ/);
  assert.strictEqual(g.apiDashboard(fresh).me.head, true);
  g.apiSave(fresh, 'delete-staff', { name: 'หมอ ใหม่', role: 'ทันตแพทย์' });
  assert.deepStrictEqual(Object.keys(JSON.parse(w.props.PINS)), ['หัวหน้า']);
  for (let i = 0; i < 10; i++) assert.throws(() => g.apiLogin('หัวหน้า', '000000'), /ไม่ถูกต้อง/);
  assert.throws(() => g.apiLogin('หัวหน้า', '550218'), /รอ 10 นาที/);
  g.clearPins();
  assert.strictEqual(g.apiDashboard(P).me.first, true);
  w.email = '';
  assert.throws(() => g.clearPins());
});

test('งานซ่อม: บันทึกผู้รับซ่อม รายละเอียด วันที่ และใช้ชื่อบัญชีเสมอ', () => {
  const w = world(), g = w.gs, { doc } = signed(w), id = submit(w, 'room-1', ['U03']).added[0].id;
  assert.throws(() => g.apiTicket(doc, id, 'sent', {}), /ผู้รับซ่อม/);
  assert.throws(() => g.apiTicket(doc, id, 'sent', { repairer: 'ช่าง', date: '2027-01-05' }), /ไม่เกินวันนี้/);
  assert.throws(() => g.apiTicket(doc, id, 'sent', { repairer: 'ช่าง', date: '2027-01-03' }), /ก่อนวันที่แจ้ง/);
  assert.throws(() => g.apiTicket(P, id, 'sent', { by: 'หมอ ก', repairer: 'ช่าง' }), /รหัสส่วนตัว/);
  let t = g.apiTicket(doc, id, 'sent', { by: 'ปลอม', repairer: '=ช่าง', note: 'เลข 1' }).tickets[0];
  assert.deepStrictEqual([t.sentAt, t.repairer, t.details], ['2027-01-04 08:10 หมอ ก', '=ช่าง', 'เลข 1']);
  assert.throws(() => g.apiTicket(doc, id, 'sent', { repairer: 'ช่าง' }), /คำสั่ง/);
  Object.assign(w, { date: '2027-01-07', weekday: 4 });
  /* หมอ ข ยังไม่มี PIN ส่วนตัว จึงใช้ PIN ฝ่ายได้ไปก่อน */
  assert.deepStrictEqual(plain(g.apiDashboard(P).viewers), ['หมอ ข']);
  t = g.apiTicket(P, id, 'done', { by: 'หมอ ข', repairer: 'บริษัท', note: 'เปลี่ยนฝา', date: '2027-01-06' }).closed[0];
  assert.deepStrictEqual([t.closedAt, t.closedBy, t.repairer, t.details, t.result], ['2027-01-06 --:--', 'หมอ ข', 'บริษัท', 'เลข 1', 'เปลี่ยนฝา']);
  assert.strictEqual(w.sent.line.length, 0);
});

test('LINE OA: token ไม่ส่งกลับ ตรวจก่อนบันทึก และตั้งเวลาใหม่', () => {
  const w = world(), g = w.gs, { head } = signed(w), good = 'x'.repeat(40), base = { emails: 'a@b.co, c@d.co', stop: true, repair: true, step: false, time: '09:15' };
  assert.deepStrictEqual(w.trigger, [9, 15]);
  let s = plain(g.apiLine(head));
  assert.deepStrictEqual([s.token, s.ok, s.group, s.count, s.used, s.limit, s.time, s.stop, s.repair, s.step], [true, true, 'G1', 13, 0, 300, '09:15', true, true, false]);
  assert.strictEqual(s.groups[0].name, 'กลุ่มทดสอบ');
  assert.throws(() => g.apiLineSave(head, { ...base, token: 'bad' + good }), /ไม่รับ token/);
  assert.throws(() => g.apiLineSave(head, { ...base, emails: 'x' }), /อีเมล/);
  assert.throws(() => g.apiLineSave(head, { ...base, group: 'G9' }), /กลุ่ม/);
  assert.throws(() => g.apiLineSave(head, { ...base, time: '03:00' }), /เวลา/);
  assert.strictEqual(w.props.LINE_TOKEN, 't');
  s = g.apiLineSave(head, { ...base, token: good, time: '10:00' });
  assert.deepStrictEqual([w.props.LINE_TOKEN, w.props.EMAILS, ...w.trigger], [good, 'a@b.co,c@d.co', 10, 0]);
  assert.ok(!JSON.stringify([s, w.sheets.Log.rows, g.apiSettings(head)]).includes(good));
  g.apiLineSave(head, base);
  assert.strictEqual(w.props.LINE_TOKEN, good);
  assert.strictEqual(w.sent.line.length, 0);
  assert.match(g.apiLineTest(head).test, /^2027-01-04 08:10 ส่งสำเร็จ$/);
  assert.strictEqual(w.sent.line.length, 1);
  w.pushFails = true;
  assert.match(g.apiLineTest(head).test, /ไม่สำเร็จ/);
});

test('LINE OA: สวิตช์แต่ละเรื่องมีผล และใกล้เต็มโควตาส่งเฉพาะห้ามใช้', () => {
  const run = (props, fails, then) => { const w = world(props); const r = submit(w, 'room-1', fails); w.sent.line.length = then ? 0 : w.sent.line.length; if (then) then(w, r); return [r.notified, w.sent.line.length, w.sent.mail.length]; };
  const daily = w => w.gs.dailyJob({ triggerUid: 'T1' });
  assert.deepStrictEqual(run({ N_STOP: 'no' }, ['U01']), ['off', 0, 0]);
  assert.deepStrictEqual(run({ N_STOP: 'no' }, ['U01'], daily), ['off', 1, 0]);
  assert.deepStrictEqual(run({ N_REPAIR: 'no' }, ['U03'], daily), ['', 0, 1]);
  assert.deepStrictEqual(run({ SUM_TIME: 'off' }, ['U03'], daily), ['', 0, 0]);
  const step = (w, r) => w.gs.apiTicket(P, r.added[0].id, 'sent', { by: 'หัวหน้า', repairer: 'ช่าง ก' });
  assert.deepStrictEqual(run({}, ['U03'], step), ['', 0, 0]);
  assert.deepStrictEqual(run({ N_STEP: 'yes' }, ['U03'], (w, r) => { step(w, r); assert.match(w.sent.line[0].body.messages[0].text, /ส่งซ่อม[^]*ช่าง ก[^]*หัวหน้า/); }), ['', 1, 0]);
  assert.deepStrictEqual(run({ N_STEP: 'yes' }, ['U03'], (w, r) => { w.used = 240; step(w, r); }), ['', 0, 1]);
});

test('LINE OA: กลุ่มที่สองแค่จำไว้ให้หัวหน้าเลือก', () => {
  const w = world(), g = w.gs, { head } = signed(w);
  const say = (groupId, text) => g.doPost({ parameter: { key: w.props.WEBHOOK_KEY }, postData: { contents: JSON.stringify({ events: [{ type: 'message', replyToken: 'r', source: { groupId }, message: { type: 'text', text } }] }) } });
  say('G2', 'ลงทะเบียน'); say('G2', 'ลงทะเบียน'); say('G2', 'สรุป');
  assert.deepStrictEqual([w.props.GROUP_ID, w.sent.line.length], ['G1', 2]);
  assert.deepStrictEqual(plain(g.apiLine(head)).groups.map(x => x.id), ['G1', 'G2']);
  g.apiLineSave(head, { emails: '', stop: true, repair: true, step: false, time: '09:15', group: 'G2' });
  assert.strictEqual(w.props.GROUP_ID, 'G2');
});

test('วันหยุด: เพิ่มหลายวัน ลบ วันที่พิมพ์เองในชีตยังใช้ได้ และกฎเลื่อนรอบ', () => {
  const w = world(), g = w.gs, { doc } = signed(w), save = (k, x) => plain(g.apiSave(doc, k, x));
  w.sheets.Holidays.rows[0] = ['date'];
  w.sheets.Holidays.rows.push(['2027-04-06']);
  let c = save('holidays', { rows: [{ from: '2027-04-13', to: '2027-04-15', name: 'สงกรานต์', type: 'ราชการ' }] });
  assert.deepStrictEqual(plain(w.sheets.Holidays.rows[0]), ['date', 'name', 'type']);
  assert.deepStrictEqual(c.holidays.map(h => h.date), ['2027-04-06', '2027-04-13', '2027-04-14', '2027-04-15']);
  assert.throws(() => save('holidays', { rows: [{ from: '2027-04-14', name: 'ซ้ำ' }] }), /อยู่แล้ว/);
  assert.throws(() => save('holidays', { rows: [{ from: '2027-04-20', to: '2027-04-19', name: 'ก' }] }), /ก่อนวันแรก/);
  assert.throws(() => save('holidays', { rows: [{ from: '2027-04-20' }] }), /ชื่อ/);
  c = save('delete-holidays', { dates: ['2027-04-13', '2027-04-15'] });
  assert.deepStrictEqual(c.holidays.map(h => h.date), ['2027-04-06', '2027-04-14']);
  const h = ['2027-01-11'], at = d => [g.lastRound('week', { weekday: 1 }, d, h), g.nextRound('week', { weekday: 1 }, d, h)];
  assert.deepStrictEqual(at('2027-01-08'), ['2027-01-04', '2027-01-12']);
  h.back = true;
  assert.deepStrictEqual([at('2027-01-07'), at('2027-01-08'), at('2027-01-12')], [['2027-01-04', '2027-01-08'], ['2027-01-08', '2027-01-08'], ['2027-01-08', '2027-01-18']]);
  assert.strictEqual(save('holiday-rule', { rule: 'prev' }).rule, 'prev');
  assert.strictEqual(g.store_().getHolidays().back, true);
});

test('นำเข้าวันหยุด: เอาเฉพาะวันหยุดนักขัตฤกษ์วันจันทร์-ศุกร์ และยังไม่บันทึก', () => {
  const w = world(), { doc } = signed(w), ev = (d, n, k) => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${d}\r\nDESCRIPTION:${k}\r\nSUMMARY:${n}\r\nEND:VEVENT\r\n`;
  assert.throws(() => w.gs.apiHolidayList(doc, 2027), /เพิ่มเอง/);
  w.ics = ev('20270412', 'วันสำ\r\n คัญ', 'วันสำคัญ\\nหากต้องการซ่อน > วันหยุดในไทย') + ev('20270503', 'ชดเชยวันแรงงาน', 'วันหยุดนักขัตฤกษ์') + ev('20270406', 'วันจักรี\\, ก', 'วันหยุดนักขัตฤกษ์') + ev('20270501', 'เสาร์', 'วันหยุดนักขัตฤกษ์') + ev('20260406', 'ปีก่อน', 'วันหยุดนักขัตฤกษ์');
  assert.deepStrictEqual(plain(w.gs.apiHolidayList(doc, 2027)).map(h => [h.date, h.name, h.off]), [['2027-04-06', 'วันจักรี, ก', false], ['2027-05-03', 'ชดเชยวันแรงงาน', true]]);
  assert.strictEqual(w.sheets.Holidays.rows.length, 1);
});
