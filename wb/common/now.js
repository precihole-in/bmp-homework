/*
 * Current status: the year to date up to the last refresh, including the current
 * part month, on the same basis as ERPNext's own Profit and Loss dashboard.
 * Uses 'monall' (month figures with this month so far), 'heads' and 'plweek'.
 */
dash.calc('now', {
  inputs: ['monall', 'heads', 'plweek'],
  title: 'Current status',
  description: 'Closed months, this month so far and the year to date up to the last refresh, with balances today, money in and out this month, sales pace and the biggest entries this month.',
  fn: (monall, heads, plweek) => {
    if (!monall.length) return null;
    const at = new Date((window.WB && window.WB.at) || Date.now());
    const ist = at.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const cur = ist.slice(0, 7), day = +ist.slice(8, 10);
    const dim = new Date(+cur.slice(0, 4), +cur.slice(5, 7), 0).getDate();
    const closed = monall.filter((r) => r.month < cur);
    const now = monall.find((r) => r.month === cur) || null;
    const all = monall.filter((r) => r.month <= cur);
    const S = (rows, k) => rows.reduce((a, r) => a + (+r[k] || 0), 0);
    const pl = (rows) => {
      const rev = S(rows, 'revenue'), tvc = S(rows, 'tvc'), fc = S(rows, 'fc'), int = S(rows, 'interest'), oth = S(rows, 'other_income');
      const gp = rev - tvc;
      return { revenue: rev, tvc, gp, gpp: rev ? gp / rev * 100 : null, fc, np: gp - fc, npp: rev ? (gp - fc) / rev * 100 : null, interest: int, other_income: oth, pbt: gp - fc - int + oth };
    };
    const n = closed.length;
    const C = pl(closed), M = pl(now ? [now] : []), Y = pl(all);
    const A = {}; Object.keys(C).forEach((k) => { A[k] = n ? (/pp$/.test(k) ? C[k] : C[k] / n) : null; });
    const LINES = [['revenue', 'Revenue (sales)'], ['tvc', 'TVC = variable cost'], ['gp', 'Gross profit', 'tot'], ['gpp', 'Gross profit %', 'pct'], ['fc', 'Fixed cost'], ['np', 'Net profit before interest', 'tot'], ['npp', 'Net profit %', 'pct'], ['interest', 'Interest and loan charges'], ['other_income', 'Other income'], ['pbt', 'Profit before tax', 'tot']];
    const plRows = LINES.map(([k, label, kind]) => ({ line: k, label, kind: kind || '', closed: C[k], avg: A[k], mtd: M[k], ytd: Y[k] }));

    const last = closed[n - 1] || null;
    const bal = (r) => r ? { close_cash: r.close_cash, close_bank: r.close_bank, close_cc: r.close_cc, close_money: r.close_money, ar: r.ar, ap: r.ap, inv: r.inv, wc: r.ar + r.inv - r.ap } : {};
    const P = bal(last), T = bal(now);
    const BL = [['close_cash', 'Cash'], ['close_bank', 'Bank accounts'], ['close_cc', 'Bank OD used'], ['close_money', 'Money (cash + bank − OD used)', 'tot'], ['ar', 'Receivables (customers owe us)'], ['ap', 'Payables (we owe suppliers)'], ['inv', 'Inventory'], ['wc', 'Working capital (receivables + inventory − payables)', 'tot']];
    const balRows = BL.map(([k, label, kind]) => ({ line: k, label, kind: kind || '', prev: P[k], now: T[k], chg: P[k] === undefined || T[k] === undefined ? null : T[k] - P[k] }));

    const flows = now ? JSON.parse(now.flows || '{}') : {};
    const cashRows = [];
    Object.entries(flows).filter(([k, v]) => k.startsWith('in:') && v).forEach(([k, v]) => cashRows.push({ label: k.slice(3), dir: 'in', amount: v }));
    Object.entries(flows).filter(([k, v]) => k.startsWith('out:') && v).forEach(([k, v]) => cashRows.push({ label: k.slice(4), dir: 'out', amount: v }));
    const cashIn = now ? +now.cash_in : 0, cashOut = now ? +now.cash_out : 0;

    const wk = [1, 2, 3, 4].map((w) => plweek.filter((r) => r.month === cur && +r.week === w && (r.cls || 'Revenue') === 'Revenue').reduce((a, r) => a + (+r.amount), 0));
    const inv = wk.reduce((a, b) => a + b, 0);
    const avgRev = n ? C.revenue / n : null;
    const pace = day ? inv / day * dim : null;

    const H = heads.filter((r) => r.month === cur);
    const Hc = heads.filter((r) => r.month < cur);
    const byHead = new Map();
    H.forEach((r) => {
      const k = r.cls + '|' + r.head;
      const o = byHead.get(k) || { cls: r.cls, head: r.head, amount: 0, acc: new Map() };
      o.amount += +r.amount;
      if (r.account) o.acc.set(r.account, (o.acc.get(r.account) || 0) + (+r.amount));
      byHead.set(k, o);
    });
    const COST = ['TVC', 'Fixed cost', 'Interest'];
    const tops = [...byHead.values()].map((o) => {
      const main = [...o.acc.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
      const avg = n ? Hc.filter((r) => r.cls === o.cls && r.head === o.head).reduce((a, r) => a + (+r.amount), 0) / n : null;
      const odd = COST.includes(o.cls) && o.amount < -1e5;
      return { cls: o.cls, head: o.head, amount: o.amount, avg, main: main ? main[0].replace(/ - (PSPL|PMT)$/, '') : '', mainAmt: main ? main[1] : null, odd };
    }).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 12);

    const L = (v) => (v === null || v === undefined ? '' : (v < 0 ? 'minus ' : '') + '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(Math.abs(v) / 1e5) + ' L');
    const flags = [];
    COST.forEach((c) => { const v = c === 'TVC' ? M.tvc : c === 'Fixed cost' ? M.fc : M.interest; if (v < -1e5) flags.push({ t: 'r', s: c + ' for this month is negative so far (' + L(v) + '). A cost line below zero usually means a reversal, a credit note or income booked against a cost account. Worth a check with Accounts.' }); });
    tops.filter((x) => x.odd).forEach((x) => flags.push({ t: 'r', s: x.head + ' shows ' + L(x.amount) + ' this month' + (x.main ? ', mostly in "' + x.main + '"' : '') + '. This credit lifts this month\'s profit; confirm it is a real reversal or receipt.' }));
    if (n && M.revenue > 0 && C.revenue > 0) {
      const a = C.tvc / C.revenue * 100, b = M.tvc / M.revenue * 100;
      if (Math.abs(a - b) >= 15) flags.push({ t: 'g', s: 'Variable cost is ' + Math.round(b) + '% of sales this month against ' + Math.round(a) + '% in the closed months. ' + (b < a ? 'Material and job-work costs may not be fully booked yet, so gross profit looks higher than it will end.' : 'Costs are running ahead of sales so far this month.') });
    }
    if (n && A.fc > 0 && M.fc >= 0) {
      const share = M.fc / A.fc * 100;
      if (share < 70) flags.push({ t: 'g', s: 'Fixed cost so far is ' + Math.round(share) + '% of a normal month. Salaries, depreciation and provisions are usually booked at month end, so this month\'s profit will come down once they are in.' });
    }
    if (pace !== null && avgRev) flags.push({ t: pace >= avgRev ? 'ok' : 'g', s: 'Sales invoiced so far: ' + L(inv) + ' in ' + day + ' days. At this pace the month ends near ' + L(pace) + ', against an average month of ' + L(avgRev) + '.' });

    const NM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mname = (m) => NM[+m.slice(5) - 1];
    return {
      cur, day, dim, monthName: mname(cur) + ' ' + cur.slice(0, 4), asOf: day + ' ' + mname(cur) + ' ' + cur.slice(0, 4),
      closedLabel: n ? (n === 1 ? mname(closed[0].month) : mname(closed[0].month) + ' to ' + mname(last.month)) + ' ' + last.month.slice(0, 4) : 'none yet',
      lastClosed: last ? mname(last.month) + ' ' + last.month.slice(0, 4) : '',
      erp: { income: Y.revenue + Y.other_income, expense: Y.tvc + Y.fc + Y.interest, net: Y.pbt },
      plRows, balRows, cashRows, cashIn, cashOut, wk, inv, avgRev, pace, tops, flags, months: n
    };
  }
});

dash.draw('now_all', (el) => {
  const d = dash.data('now');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data) { el.innerHTML = '<p class="fw-err">The current figures did not load.</p>'; return; }
  const x = d.data, F = window.FW;
  const l = (v) => (v === null || v === undefined || isNaN(v) ? '' : F.fmtL(Math.round(v / 1e4) / 10));
  const p = (v) => (v === null || v === undefined || isNaN(v) ? '' : (Math.round(v * 10) / 10).toFixed(1) + '%');
  const rs = (v) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(v));
  const cr = (v) => '₹' + (v / 1e7).toFixed(2) + ' Cr';
  const neg = (v) => (typeof v === 'number' && v < 0 ? ' neg' : '');
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const table = (heads, rows) => {
    const w = h('div', 'fw-wrap'), t = h('table', 'fw-t');
    t.append(h('thead', '', '<tr>' + heads.map((c, i) => '<th' + (c[1] ? ' class="' + c[1] + '"' : '') + '>' + c[0] + '</th>').join('') + '</tr>'));
    const b = h('tbody'); rows.forEach((r) => b.append(r)); t.append(b); w.append(t); return w;
  };
  const tr = (cells, kind) => { const r = h('tr', kind || ''); cells.forEach(([v, c]) => r.append(h('td', c || '', v))); return r; };

  const kp = h('div', 'fw-kpis');
  [['Income, 1 Apr to ' + x.asOf, cr(x.erp.income), '#1f3a8a'], ['Expense, same period', cr(x.erp.expense), '#a4243b'], ['Net profit / loss', cr(x.erp.net), x.erp.net >= 0 ? '#1f7a5a' : '#a4243b']].forEach(([k, v, c]) => {
    const e = h('div', 'fw-kpi'); e.style.setProperty('--k', c); e.append(h('div', 'k', esc(k)), h('div', 'v', v)); kp.append(e);
  });
  el.append(h('h3', 'fw-h3', 'Year to date, as ERPNext shows it'));
  el.append(kp);
  el.append(h('p', 'fw-note', 'Same basis as the Income, Expense and Net Profit cards on ERPNext\'s accounting dashboard: every entry posted from 1 April up to the last refresh, including this part month. Exact: ' + rs(x.erp.income) + ' income, ' + rs(x.erp.expense) + ' expense, ' + rs(x.erp.net) + ' net (small rupee rounding is possible).'));

  if (x.flags.length) {
    el.append(h('h3', 'fw-h3', 'What to know about ' + x.monthName + ' so far'));
    const ul = h('div', 'fw-now-flags');
    x.flags.forEach((f) => ul.append(h('div', 'fw-now-flag ' + f.t, esc(f.s))));
    el.append(ul);
  }

  el.append(h('h3', 'fw-h3', 'Profit and loss: closed months, this month so far, year to date'));
  el.append(table([['Line'], ['Closed months<br>' + x.closedLabel], ['Average closed month'], ['This month so far<br>1 to ' + x.day + ' ' + x.monthName.split(' ')[0], 'q'], ['Year to date<br>as on ' + x.asOf, 'y']],
    x.plRows.map((r) => {
      const f = r.kind === 'pct' ? p : l;
      return tr([[esc(r.label)], [f(r.closed), neg(r.closed)], [f(r.avg), neg(r.avg)], [f(r.mtd), 'q' + neg(r.mtd)], [f(r.ytd), 'y' + neg(r.ytd)]], r.kind);
    })));
  el.append(h('p', 'fw-note', '₹ lakh. The Financial Summary and the other sheets use closed months only; this sheet adds the month in progress. A part month is never final: costs booked at month end are still missing.'));

  el.append(h('h3', 'fw-h3', 'Balances today against the last month end'));
  el.append(table([['Balance'], ['End of ' + x.lastClosed], ['As on ' + x.asOf, 'y'], ['Change']],
    x.balRows.map((r) => tr([[esc(r.label)], [l(r.prev), neg(r.prev)], [l(r.now), 'y' + neg(r.now)], [(r.chg > 0 ? '+' : '') + l(r.chg), neg(r.chg)]], r.kind))));

  el.append(h('h3', 'fw-h3', 'Money in and out this month so far'));
  const cr2 = x.cashRows.map((r) => tr([[(r.dir === 'in' ? 'In · ' : 'Out · ') + esc(r.label)], [l(r.dir === 'in' ? r.amount : -r.amount), r.dir === 'in' ? '' : 'neg']]));
  cr2.push(tr([['Net cash flow, 1 to ' + x.day + ' ' + x.monthName.split(' ')[0]], [l(x.cashIn - x.cashOut), neg(x.cashIn - x.cashOut)]], 'tot'));
  el.append(table([['Flow'], ['₹ lakh', 'y']], cr2));

  el.append(h('h3', 'fw-h3', 'Sales invoiced this month, by week'));
  const wr = ['1 to 7', '8 to 14', '15 to 21', '22 to month end'].map((w, i) => tr([['Week ' + (i + 1) + ' (days ' + w + ')'], [l(x.wk[i])]]));
  wr.push(tr([['Invoiced so far'], [l(x.inv), 'y']], 'tot'));
  wr.push(tr([['At this pace, full month (' + x.dim + ' days)'], [l(x.pace)]]));
  wr.push(tr([['Average closed month'], [l(x.avgRev)]]));
  el.append(table([['Week'], ['₹ lakh', 'y']], wr));

  el.append(h('h3', 'fw-h3', 'Biggest heads this month'));
  el.append(table([['Head'], ['Class'], ['This month so far', 'y'], ['Average closed month'], ['Main account']],
    x.tops.map((r) => tr([[(r.odd ? '⚠ ' : '') + esc(r.head)], [esc(r.cls)], [l(r.amount), 'y' + neg(r.amount)], [l(r.avg), neg(r.avg)], [r.main ? esc(r.main) + ' (' + l(r.mainAmt) + ')' : '', 'fw-note']], r.odd ? 'fw-now-odd' : ''))));
  el.append(h('p', 'fw-note', '⚠ marks a cost head that is in credit (below zero) this month. Costs are shown as positive numbers; income as positive too.'));
});
