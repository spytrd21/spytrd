/* ฐานข้อมูลจำลองในเบราว์เซอร์ ใช้ตรรกะเดียวกับระบบจริง ไม่ส่งข้อความใด ๆ */
{
  const pad = n => String(n).padStart(2, '0');
  const now = () => {
    const d = new Date();
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return { date, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, stamp: String(d.getTime()) };
  };
  const list = checklistFromRows(DEFAULT_CHECKLIST);
  const staff = ['ผู้ช่วยสมมติ ก', 'ผู้ช่วยสมมติ ข', 'ผู้ช่วยสมมติ ค', 'ผู้ช่วยสมมติ ง'];
  const seed = () => {
    const t = now().date;
    const db = { checks: [], tickets: [] };
    [['room-1', 0, '08:05'], ['room-2', 1, '08:11'], ['room-4', 2, '08:02'], ['room-5', 3, '08:20'], ['room-7', 0, '08:14'], ['surg-1', 1, '08:25']]
      .forEach(([loc, s, time]) => machinesFor(loc).forEach(m => db.checks.push({ date: t, time, loc, machine: m.id, by: staff[s], result: 'ok', fails: '' })));
    const add = (machine, item, note, status, who) => {
      const i = list[{ U: 'unit', L: 'light', S: 'surg' }[machine[0]]].find(x => x.id === item);
      db.tickets.push({ id: 'seed-' + machine + item, machine, item, text: i.text, level: i.level, note, openedAt: t + ' 08:15', openedBy: who, status, sentAt: status === 'sent' ? t + ' 08:40 หัวหน้าสมมติ' : '', closedAt: '', closedBy: '', notified: '' });
    };
    add('U2', 'u4', 'ดูดแรงสูงเบามาก', 'open', staff[1]);
    add('L5', 'l2', 'ปลายแท่งบิ่น', 'sent', staff[3]);
    add('U7', 'u7', 'โคมไฟติด ๆ ดับ ๆ', 'open', staff[0]);
    return db;
  };
  let db;
  try { db = JSON.parse(sessionStorage.getItem('demo-db')); } catch (e) {}
  if (!db || db.day !== now().date) { db = seed(); db.day = now().date; }
  const persist = () => { try { sessionStorage.setItem('demo-db', JSON.stringify(db)); } catch (e) {} };
  const store = {
    getChecklist: () => list,
    getStaff: () => staff,
    getChecks: () => db.checks,
    getTickets: () => db.tickets.map(t => ({ ...t })),
    addChecks: r => db.checks.push(...r),
    addTickets: r => db.tickets.push(...r),
    updateTicket: (id, patch) => Object.assign(db.tickets.find(t => t.id === id), patch)
  };
  const api = {
    apiCheckData: loc => svcCheckData(store, loc, now()),
    apiSubmit: (loc, k, payload) => svcSubmit(store, loc, payload, now()),
    apiDashboard: pin => { if (pin !== '1234') throw new Error('PIN ไม่ถูกต้อง (หน้าทดลองใช้ 1234)'); return svcDashboard(store, now()); },
    apiTicket: (pin, id, action, by) => { svcTicket(store, id, action, by, now()); return svcDashboard(store, now()); },
    apiQr: () => locations().map(loc => ({ title: locTitle(loc), url: 'https://example.invalid/demo?loc=' + loc }))
  };
  window.demoBackend = (name, ...args) => new Promise((res, rej) => setTimeout(() => {
    try { const out = api[name](...JSON.parse(JSON.stringify(args))); persist(); res(out); } catch (e) { rej(e); }
  }, 150));
}
