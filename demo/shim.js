/* ฐานข้อมูลจำลองในเบราว์เซอร์ ใช้ตรรกะเดียวกับระบบจริง ไม่ส่งข้อความใด ๆ */
{
  const pad = n => String(n).padStart(2, '0');
  const now = () => {
    const d = new Date();
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return { date, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, stamp: String(d.getTime()) };
  };
  const copy = rows => rows.map(r => r.slice());
  let raw = { Types: copy(DEFAULT_TYPES), Machines: copy(DEFAULT_MACHINES), Checklist: copy(DEFAULT_CHECKLIST), Staff: [] };
  let list, cfg;
  const reload = () => { list = checklistFromRows(raw.Checklist); cfg = configFrom(raw.Types, raw.Machines, list); };
  reload();
  /* จำลองการพิมพ์แถวใหม่ในชีต รายการ Rotary เป็นตัวอย่างสมมติเท่านั้น */
  const addExample = () => {
    if (raw.Types.some(t => t[0] === 'rotary')) return;
    raw.Types.push(['rotary', 'เครื่อง Rotary', 'Rotary', 'central', 'yes', 'yes']);
    raw.Machines.push(['S3', 'surg', '3', '', 'yes'], ['R1', 'rotary', '1', '', 'yes']);
    raw.Checklist.push(['rotary', 'r1', 'ตัวอย่าง: เปิดเครื่อง', 'เปิดติด ไม่มีรหัสผิดพลาด', 'stop', ''], ['rotary', 'r2', 'ตัวอย่าง: แบตเตอรี่', 'ชาร์จเต็ม', 'repair', '']);
    reload();
  };
  const names = who => [...'กขคงจฉชซฌญฎฏ'].map(c => who + 'สมมติ ' + c);
  const staff = names('ผู้ช่วย');
  const viewers = [...names('ทันตแพทย์'), 'หัวหน้าสมมติ'];
  raw.Staff = [...staff.map(n => [n, 'ผู้ช่วย', '', n.slice(-1)]), ...viewers.map(n => [n, n.startsWith('หัวหน้า') ? 'หัวหน้า' : 'ทันตแพทย์'])];
  const seed = () => {
    const t = now().date;
    const back = n => { const d = new Date(t + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
    const db = { checks: [], details: [], tickets: [], bases: [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ machine: 'L' + n, value: 1000, date: t, by: 'หัวหน้าสมมติ' })) };
    const bad = { U2: ['U07', 'ดูดแรงสูงเบามาก'], L5: ['L03', 'ปลายแท่งร้าว'], U7: ['U10', 'โคมไฟติด ๆ ดับ ๆ'] };
    const round = lastRound('month', {}, t, []);
    const check = (date, loc, s, time) => machinesFor(cfg, loc).forEach(m => {
      const measured = date === round && loc !== 'room-3';
      const items = itemsFor(list, m).filter(i => !i.input || measured);
      const f = date === t && bad[m.id], light = m.type === 'light' && measured ? 960 : '';
      const item = f && items.find(i => i.id === f[0]);
      db.checks.push({ date, time, loc, machine: m.id, by: staff[s], result: item ? item.level : 'ok', fails: item ? `${item.name} (${f[1]})` : '', light, passed: items.length - (item ? 1 : 0), total: items.length });
      items.forEach(i => db.details.push({ date, time, loc, machine: m.id, machineName: m.name, item: i.id, itemName: i.name, result: i === item ? 'ไม่ผ่าน' : 'ผ่าน', note: i === item ? f[1] : i.input ? light + ' mW/cm²' : '', by: staff[s] }));
    });
    /* วัดแสงรอบเดือนนี้ไปแล้วทุกห้อง ยกเว้นห้อง 3 ให้เห็นข้อที่ยังค้างรอบ */
    if (round < back(9)) locations(cfg).filter(l => l !== 'room-3').forEach((loc, i) => check(round, loc, i % 12, '08:' + pad(5 + i * 3)));
    [9, 8, 7, 6, 5, 4, 3, 2, 1].filter(n => isOpen(back(n), [])).forEach(n => locations(cfg).forEach((loc, i) => check(back(n), loc, i % 12, '08:' + pad(5 + i * 3))));
    [['room-1', 0, '08:05'], ['room-2', 1, '08:11'], ['room-4', 2, '08:02'], ['room-5', 3, '08:20'], ['room-7', 0, '08:14'], ['surg-1', 1, '08:25']]
      .forEach(([loc, s, time]) => check(t, loc, s, time));
    const add = (machine, item, note, status, who) => {
      const i = list[{ U: 'unit', L: 'light', S: 'surg' }[machine[0]]].find(x => x.id === item);
      db.tickets.push({ id: 'seed-' + machine + item, machine, item, text: i.name, level: i.level, note, openedAt: t + ' 08:15', openedBy: who, status, sentAt: status === 'sent' ? t + ' 08:40 หัวหน้าสมมติ' : '', closedAt: '', closedBy: '', notified: '', photo: '' });
    };
    add('U2', 'U07', 'ดูดแรงสูงเบามาก', 'open', staff[1]);
    add('L5', 'L03', 'ปลายแท่งร้าว', 'sent', staff[3]);
    add('U7', 'U10', 'โคมไฟติด ๆ ดับ ๆ', 'open', staff[0]);
    return db;
  };
  let db;
  try { db = JSON.parse(sessionStorage.getItem('demo-db11')); } catch (e) {}
  if (!db || db.day !== now().date) { db = seed(); db.day = now().date; }
  if (db.raw) { raw = db.raw; reload(); }
  window.demoAddExample = () => { addExample(); db.raw = raw; persist(); };
  const persist = () => { try { sessionStorage.setItem('demo-db11', JSON.stringify(db)); } catch (e) {} };
  const store = {
    getConfig: () => cfg,
    getChecklist: () => list,
    getStaff: () => staffFrom(store.getRaw('Staff')),
    getSettings: () => ({ min: 400, drop: 20 }),
    getBaselines: () => db.bases,
    addBaseline: r => db.bases.push(r),
    getHolidays: () => [],
    getDetails: (from, to) => db.details.filter(d => d.date >= from && d.date <= to),
    getRaw: name => raw[name].map(r => Object.fromEntries(SETTING_COLS[name].map((k, i) => [k, r[i] ?? '']))),
    addRow: (name, row) => { raw[name].push(SETTING_COLS[name].map(k => row[k] ?? '')); db.raw = raw; reload(); },
    editRow: (name, match, patch) => {
      const at = store.getRaw(name).findIndex(r => Object.keys(match).every(k => r[k] === match[k]));
      Object.entries(patch).forEach(([k, v]) => { raw[name][at][SETTING_COLS[name].indexOf(k)] = v; });
      db.raw = raw; reload();
    },
    getChecks: () => db.checks,
    getRecent: () => db.checks,
    getSeen: date => lastSeen(db.details.filter(d => d.date < date)),
    getTickets: () => db.tickets.map(t => ({ ...t })),
    addChecks: r => db.checks.push(...r),
    addDetails: r => db.details.push(...r),
    addTickets: r => db.tickets.push(...r),
    updateTicket: (id, patch) => Object.assign(db.tickets.find(t => t.id === id), patch)
  };
  const api = {
    apiCheckData: loc => svcCheckData(store, loc, now()),
    apiSubmit: (loc, k, payload) => {
      const out = svcSubmit(store, loc, payload, now());
      out.photos.forEach(p => store.updateTicket(p.id, { photo: p.data }));
      delete out.photos;
      if (out.added.some(t => t.level === 'stop')) out.notified = 'demo';
      return out;
    },
    apiPhoto: (pin, id) => db.tickets.find(t => t.id === id).photo,
    apiDashboard: pin => { if (pin !== '1234') throw new Error('PIN ไม่ถูกต้อง (หน้าทดลองใช้ 1234)'); return svcDashboard(store, now()); },
    apiStart: pin => { const t = now().date; return { dash: api.apiDashboard(pin), hist: svcHistory(store, addDays(t, -6), t, now()), conf: api.apiSettings() }; },
    apiHistory: (pin, from, to) => svcHistory(store, from, to, now()),
    apiHistoryDetail: (pin, date, time, machine, by) => itemsOf(db.details, { date, time, machine, by }),
    apiReport: (pin, kind, period, machine) => svcReport(store, kind, period, machine, now()),
    apiSettings: () => ({ ...svcSettings(store, now()), qr: qr(), line: false, emails: 0, demo: true }),
    apiWarm: () => {},
    apiSave: (pin, kind, input, by) => {
      svcSave(store, kind, input, by);
      return api.apiSettings();
    },
    apiTicket: (pin, id, action, by) => { svcTicket(store, id, action, by, now()); return svcDashboard(store, now()); },
    apiBaseline: (pin, machine, value, by) => { svcBaseline(store, machine, value, by, now()); return svcDashboard(store, now()); }
  };
  const qr = () => locations(cfg).map(loc => ({ title: locTitle(cfg, loc), url: 'https://example.invalid/demo?loc=' + loc }));
  window.demoBackend = (name, ...args) => new Promise((res, rej) => setTimeout(() => {
    try { const out = api[name](...JSON.parse(JSON.stringify(args))); persist(); res(out); } catch (e) { rej(e); }
  }, window.demoDelay || 150));
}
