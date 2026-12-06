dash.calc('cutled', {
  inputs: ['heads'],
  title: 'Fixed cost by ledger account and month',
  description: 'Each fixed-cost ledger account with its cost head, by month, in rupees, taken from the P&L by cost head. Feeds the ledger rows of the Cost Cutting tab.',
  fn: (heads) => heads.filter((r) => r.cls === 'Fixed cost' && r.account).map((r) => ({ month: r.month, account: r.account, head: r.head, amount: r.amount }))
});

dash.calc('cuts', {
  inputs: ['cutled', 'cutstore'],
  title: 'Cost cutting plan by ledger',
  description: 'Fixed-cost heads and, under each, its ledger accounts with their monthly average over the last six closed months, joined to the target, owner, due date and progress saved on the page for each ledger. Head rows add up their ledgers.',
  fn: (cutled, cutstore) => {
    const n = new Date();
    const cur = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const months = [...new Set(cutled.filter((r) => r.month < cur).map((r) => r.month))].sort().slice(-6);
    const nm = months.length || 1;
    const L = (v) => Math.round(v / 1e4) / 10;
    const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
    const heads = new Map();
    cutled.filter((r) => months.includes(r.month)).forEach((r) => {
      const h = heads.get(r.head) || new Map();
      h.set(r.account, (h.get(r.account) || 0) + (+r.amount));
      heads.set(r.head, h);
    });
    const tot = (m) => [...m.values()].reduce((a, v) => a + v, 0);
    const out = [];
    [...heads.entries()].sort((a, b) => tot(b[1]) - tot(a[1])).forEach(([head, accts]) => {
      const led = [...accts.entries()].filter(([, v]) => Math.abs(v) >= 1).sort((a, b) => b[1] - a[1]).map(([acct, v]) => {
        const id = 'a-' + slug(acct);
        const c = cutstore.find((x) => x.id === id) || {};
        const t = c.target_pct === undefined || c.target_pct === '' || c.target_pct === null ? null : +c.target_pct;
        const avg = v / nm;
        return { line: id, kind: 'led', head, account: acct, label: String(acct).replace(/ - [A-Z0-9]+$/, ''), avg6_l: L(avg), target_pct: t, saving_l: t === null ? null : L(avg * t / 100), owner: c.owner || '', due: c.due || '', progress: c.progress || '' };
      });
      if (!led.length) return;
      const withT = led.filter((r) => r.target_pct !== null);
      const sav = withT.reduce((a, r) => a + (r.saving_l || 0), 0);
      out.push({ line: 'h-' + slug(head), kind: 'head', head, account: '', label: head, avg6_l: L(tot(accts) / nm), target_pct: null, saving_l: withT.length ? Math.round(sav * 10) / 10 : null, owner: '', due: '', progress: led.length + (led.length === 1 ? ' ledger' : ' ledgers') + (withT.length ? ', ' + withT.length + ' with targets' : '') });
      led.forEach((r) => out.push(r));
    });
    return out;
  }
});

window.FWCUT = window.FWCUT || { open: new Set() };
window.FWCUT.set = (head, expand) => {
  const open = window.FWCUT.open;
  document.querySelectorAll('[data-draw="cut_body"]').forEach((body) => {
    body.querySelectorAll('.fw-cut-tog').forEach((x) => {
      const h = x.dataset.head;
      if (head !== null && h !== head) return;
      if (expand) open.add(h); else open.delete(h);
      x.setAttribute('aria-expanded', expand ? 'true' : 'false');
    });
    body.querySelectorAll('tr.fw-cut-led').forEach((tr) => { if (head === null || tr.dataset.head === head) tr.hidden = !open.has(tr.dataset.head); });
  });
};

dash.draw('cut_body', (el) => {
  const a = document.activeElement;
  if (a && a.tagName === 'INPUT' && el.contains(a)) return;
  const d = dash.data('cuts');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') window.FWD.msg(el, 8, 'Cost ledgers did not load from ERPNext.', true); return; }
  if (!d.data.length) { window.FWD.msg(el, 8, 'No fixed-cost entries in the last six closed months.'); return; }
  const open = window.FWCUT.open;
  const td = window.FWD.td, num = window.FWD.num;
  const mk = (type, val, w) => {
    const c = document.createElement('td'); const i = document.createElement('input');
    i.type = type; i.value = val === null || val === undefined ? '' : val; i.style.width = w; i.style.font = 'inherit'; i.style.padding = '4px 6px';
    i.style.border = '1px solid var(--color-border-line)'; i.style.borderRadius = '6px'; i.style.background = 'var(--color-bg)'; i.style.color = 'var(--color-fg)';
    c.append(i); return [c, i];
  };
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.line;
    if (r.kind === 'head') {
      tr.className = 'fw-cut-head';
      const c = document.createElement('td');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fw-cut-tog';
      b.dataset.head = r.head; b.textContent = r.label; b.setAttribute('aria-expanded', open.has(r.head) ? 'true' : 'false');
      b.addEventListener('click', () => window.FWCUT.set(r.head, !open.has(r.head)));
      c.append(b);
      const pc = td(r.progress, 'fw-cut-sum'); pc.colSpan = 4;
      tr.append(c, td(num(r.avg6_l)), td(''), td(num(r.saving_l)), pc);
      el.append(tr);
      return;
    }
    tr.className = 'fw-cut-led'; tr.dataset.head = r.head; tr.hidden = !open.has(r.head);
    const name = td(r.label, 'fw-cut-name'); name.title = r.account;
    const [c1, t] = mk('number', r.target_pct, '70px');
    const sv = td(num(r.saving_l));
    const [c2, o] = mk('text', r.owner, '140px');
    const [c3, du] = mk('date', r.due, '140px');
    const [c4, pr] = mk('text', r.progress, '180px');
    const cb = document.createElement('td'); const b = document.createElement('button'); b.type = 'button'; b.className = 'fw-btn'; b.textContent = 'Save'; cb.append(b);
    b.addEventListener('click', async () => {
      try {
        const db = await claude.use('db');
        if (!db) throw new Error('no db');
        await db.doc('data/plans/cost_cutting/' + r.line).set({ head: r.head, account: r.account, target_pct: t.value === '' ? null : Number(t.value), owner: o.value, due: du.value, progress: pr.value });
        b.textContent = 'Saved';
      } catch (e) { b.textContent = 'Not saved'; b.title = 'Only editors of this page can save.'; }
    });
    tr.append(name, td(num(r.avg6_l)), c1, sv, c2, c3, c4, cb);
    el.append(tr);
  });
});

dash.draw('cut_tools', (el) => {
  el.replaceChildren();
  [['Open all heads', true], ['Close all heads', false]].forEach(([t, expand]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fw-pcancel'; b.textContent = t;
    b.addEventListener('click', () => { window.FWCUT.set(null, expand); });
    el.append(b);
  });
});

dash.draw('cut_note', (el) => {
  const d = dash.data('cuts');
  if (d.status !== 'ok') { el.textContent = ''; return; }
  const led = d.data.filter((r) => r.kind === 'led');
  const set = led.filter((r) => r.target_pct !== null);
  const tot = set.reduce((a, r) => a + (r.saving_l || 0), 0);
  el.textContent = set.length ? set.length + ' of ' + led.length + ' ledgers have targets, saving about ₹' + window.FW.fmtL(tot) + ' L a month.' : 'No targets saved yet. Open a head and set a target on the ledgers you want to cut.';
});
