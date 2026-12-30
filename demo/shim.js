/* ฐานข้อมูลจำลองในเบราว์เซอร์ ใช้ตรรกะเดียวกับระบบจริง ไม่ส่งข้อความใด ๆ */
{
  const pad = n => String(n).padStart(2, '0');
  const now = () => {
    const d = new Date();
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return { date, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, stamp: String(d.getTime()) };
  };
  const types = DEFAULT_TYPES.slice(), machines = DEFAULT_MACHINES.slice();
  const checkRows = DEFAULT_CHECKLIST.slice();
  let list, cfg;
  const reload = () => { list = checklistFromRows(checkRows); cfg = configFrom(types, machines, list); };
  reload();
  /* จำลองการพิมพ์แถวใหม่ในชีต รายการ Rotary เป็นตัวอย่างสมมติเท่านั้น */
  const addExample = () => {
    if (types.some(t => t[0] === 'rotary')) return;
    types.push(['rotary', 'เครื่อง Rotary', 'Rotary', 'central', 'yes', 'yes']);
    machines.push(['S3', 'surg', '3', '', 'yes'], ['R1', 'rotary', '1', '', 'yes']);
    checkRows.push(['rotary', 'r1', 'ตัวอย่าง: เปิดเครื่อง', 'เปิดติด ไม่มีรหัสผิดพลาด', 'stop', ''], ['rotary', 'r2', 'ตัวอย่าง: แบตเตอรี่', 'ชาร์จเต็ม', 'repair', '']);
    reload();
  };
  const names = who => [...'กขคงจฉชซฌญฎฏ'].map(c => who + 'สมมติ ' + c);
  const staff = names('ผู้ช่วย');
  const viewers = [...names('ทันตแพทย์'), 'หัวหน้าสมมติ'];
  const seed = () => {
    const t = now().date;
    const db = { checks: [], tickets: [], bases: [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ machine: 'L' + n, value: 1000, date: t, by: 'หัวหน้าสมมติ' })) };
    [['room-1', 0, '08:05'], ['room-2', 1, '08:11'], ['room-4', 2, '08:02'], ['room-5', 3, '08:20'], ['room-7', 0, '08:14'], ['surg-1', 1, '08:25']]
      .forEach(([loc, s, time]) => machinesFor(cfg, loc).forEach(m => db.checks.push({ date: t, time, loc, machine: m.id, by: staff[s], result: 'ok', fails: '', light: m.type === 'light' ? 960 : '' })));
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
  try { db = JSON.parse(sessionStorage.getItem('demo-db5')); } catch (e) {}
  if (!db || db.day !== now().date) { db = seed(); db.day = now().date; }
  if (db.extra) addExample();
  window.demoAddExample = () => { addExample(); db.extra = true; persist(); };
  const persist = () => { try { sessionStorage.setItem('demo-db5', JSON.stringify(db)); } catch (e) {} };
  const store = {
    getConfig: () => cfg,
    getChecklist: () => list,
    getStaff: () => ({ checkers: staff, viewers }),
    getSettings: () => ({ min: 400, drop: 20 }),
    getBaselines: () => db.bases,
    addBaseline: r => db.bases.push(r),
    getChecks: () => db.checks,
    getTickets: () => db.tickets.map(t => ({ ...t })),
    addChecks: r => db.checks.push(...r),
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
    apiTicket: (pin, id, action, by) => { svcTicket(store, id, action, by, now()); return svcDashboard(store, now()); },
    apiBaseline: (pin, machine, value, by) => { svcBaseline(store, machine, value, by, now()); return svcDashboard(store, now()); },
    apiQr: () => locations(cfg).map(loc => ({ title: locTitle(cfg, loc), url: 'https://example.invalid/demo?loc=' + loc }))
  };
  window.demoBackend = (name, ...args) => new Promise((res, rej) => setTimeout(() => {
    try { const out = api[name](...JSON.parse(JSON.stringify(args))); persist(); res(out); } catch (e) { rej(e); }
  }, 150));
}
