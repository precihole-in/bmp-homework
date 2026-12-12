window.FW = (() => {
  const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const QTR = { '04': 'Q1', '05': 'Q1', '06': 'Q1', '07': 'Q2', '08': 'Q2', '09': 'Q2', '10': 'Q3', '11': 'Q3', '12': 'Q3', '01': 'Q4', '02': 'Q4', '03': 'Q4' };
  const lakh = (v) => (v === null || v === undefined || isNaN(v) ? null : Math.round(v / 1e4) / 10);
  const fmtL = (v) => (v === null || v === undefined || isNaN(v) ? '' : new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v));
  const fmtP = (v) => (v === null || v === undefined || isNaN(v) ? '' : d3.format('.1f')(v) + '%');
  const label = (m) => NAMES[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
  const cur = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0'); };
  return { NAMES, QTR, lakh, fmtL, fmtP, label, cur };
})();

dash.calc('fs', {
  inputs: ['mon'],
  title: 'Financial Summary sheet',
  description: 'The Financial Summary lines for each month, quarter and the year to date, in rupees lakh (percent lines in percent).',
  fn: (mon) => {
    const QTR = { '04': 'Q1', '05': 'Q1', '06': 'Q1', '07': 'Q2', '08': 'Q2', '09': 'Q2', '10': 'Q3', '11': 'Q3', '12': 'Q3', '01': 'Q4', '02': 'Q4', '03': 'Q4' };
    const L = (v) => Math.round(v / 1e4) / 10;
    const r1 = (v) => Math.round(v * 10) / 10;
    const periods = [];
    mon.forEach((r, i) => {
      periods.push({ id: 'p' + r.month.replace('-', '_'), rows: [r] });
      const q = QTR[r.month.slice(5)];
      const next = mon[i + 1];
      if (!next || QTR[next.month.slice(5)] !== q) periods.push({ id: 'p' + q, rows: mon.filter((x) => QTR[x.month.slice(5)] === q) });
    });
    periods.push({ id: 'pYTD', rows: mon });
    const agg = (rows) => {
      const s = (k) => rows.reduce((a, r) => a + r[k], 0);
      const f = rows[0], l = rows[rows.length - 1];
      const fl = (k) => rows.reduce((a, r) => a + (JSON.parse(r.flows)[k] || 0), 0);
      const rev = s('revenue'), tvc = s('tvc'), fc = s('fc');
      const gp = rev - tvc;
      return {
        open_cash: f.open_cash, open_bank: f.open_bank, open_cc: f.open_cc, open_money: f.open_money,
        revenue: rev, tvc, gp, gpp: rev ? gp / rev * 100 : null, fc, np: gp - fc, npp: rev ? (gp - fc) / rev * 100 : null,
        bep: gp > 0 ? fc / (gp / rev) : null, interest: s('interest'), other_income: s('other_income'), pbt: gp - fc - s('interest') + s('other_income'),
        ap: l.ap, ar: l.ar, inv: l.inv, wc: l.ar + l.inv - l.ap,
        i_adv: fl('in:Advances from customers'), i_sales: fl('in:Cash sales'), i_debts: fl('in:Debts received'), i_loans: fl('in:Loans taken'), i_cap: fl('in:Capital and investments'), i_oth: fl('in:Other receipts'),
        cash_in: s('cash_in'),
        o_tvc: fl('out:Suppliers (TVC)'), o_fc: fl('out:Salaries, statutory and expenses (fixed cost)'), o_int: fl('out:Interest'), o_loan: fl('out:Loan repayments'), o_capex: fl('out:Capital expenditure'), o_inv: fl('out:Investments'), o_ref: fl('out:Refunds to customers'),
        cash_out: s('cash_out'), ncf: s('cash_in') - s('cash_out'),
        close_cash: l.close_cash, close_bank: l.close_bank, close_cc: l.close_cc, close_money: l.close_money
      };
    };
    const vals = periods.map((p) => ({ id: p.id, v: agg(p.rows) }));
    const LINES = [
      ['sec_open', 'Opening balance', null, 'sec'], ['open_cash', 'Cash', 'open_cash'], ['open_bank', 'Bank accounts', 'open_bank'], ['open_cc', 'Bank OD used', 'open_cc'], ['open_money', 'Total (cash + bank − OD used)', 'open_money', 'tot'],
      ['sec_acc', 'Accrued accounts', null, 'sec'], ['revenue', 'Revenue', 'revenue'], ['tvc', 'TVC = VC', 'tvc'], ['gp', 'Gross profit', 'gp', 'tot'], ['gpp', 'Gross profit %', 'gpp', 'pct'], ['fc', 'Fixed cost', 'fc'], ['np', 'Net profit margin (before interest)', 'np', 'tot'], ['npp', 'Net profit margin %', 'npp', 'pct'], ['bep', 'Break-even point', 'bep'], ['interest', 'Interest and loan charges', 'interest'], ['other_income', 'Other income', 'other_income'], ['pbt', 'Profit before tax', 'pbt', 'tot'],
      ['ap', 'Account payable', 'ap'], ['ar', 'Account receivable', 'ar'], ['inv', 'Inventory', 'inv'], ['wc', 'Working capital (receivable + inventory − payable)', 'wc', 'tot'],
      ['sec_in', 'Actual cash flow · cash inflow', null, 'sec'], ['i_debts', 'Received from customers', 'i_debts'], ['i_oth', 'Other receipts and loans (net)', 'i_oth'], ['cash_in', 'Total cash inflow', 'cash_in', 'tot'],
      ['sec_out', 'Cash outflow', null, 'sec'], ['o_tvc', 'TVC (supplier payments)', 'o_tvc'], ['o_fc', 'Salaries, statutory, loans and other payments (net)', 'o_fc'], ['cash_out', 'Total cash outflow', 'cash_out', 'tot'], ['ncf', 'Net cash flow', 'ncf', 'tot'],
      ['sec_close', 'Closing balance', null, 'sec'], ['close_cash', 'Cash', 'close_cash'], ['close_bank', 'Bank accounts', 'close_bank'], ['close_cc', 'Bank OD used', 'close_cc'], ['close_money', 'Total (cash + bank − OD used)', 'close_money', 'tot']
    ];
    const BENCH = { revenue: '100%', tvc: '70%', gp: '30%', gpp: '30%', fc: '20%', np: '10%', npp: '10%' };
    return LINES.map(([line, label, key, kind]) => {
      const row = { line, label, kind: kind || '', bench: BENCH[line] || '' };
      vals.forEach(({ id, v }) => {
        const x = key ? v[key] : null;
        row[id] = x === null || x === undefined ? null : kind === 'pct' ? r1(x) : L(x);
      });
      return row;
    });
  }
});

dash.calc('acc', {
  inputs: ['mon', 'plweek', 'plans'],
  title: 'Accrued Accounts sheet',
  description: 'Plan, actual and weekly actual for the month picked on the page, in rupees lakh.',
  fn: (mon, plweek, plans) => {
    if (!mon.length) return [];
    const m = dash.params().acc_month || mon[mon.length - 1].month;
    const r = mon.find((x) => x.month === m) || mon[mon.length - 1];
    const p = plans.find((x) => x.id === r.month) || {};
    const L = (v) => (v === null || v === undefined || isNaN(v) ? null : Math.round(v / 1e4) / 10);
    const r1 = (v) => (v === null || v === undefined || isNaN(v) ? null : Math.round(v * 10) / 10);
    const wk = (w, c) => plweek.filter((x) => x.month === r.month && +x.week === w && x.cls === c).reduce((a, x) => a + (+x.amount), 0);
    const W = [1, 2, 3, 4].map((w) => { const rev = wk(w, 'Revenue'), tvc = wk(w, 'TVC'), fc = wk(w, 'Fixed cost'); return { rev, tvc, gp: rev - tvc, gpp: rev ? (rev - tvc) / rev * 100 : null, fc, np: rev - tvc - fc, npp: rev ? (rev - tvc - fc) / rev * 100 : null }; });
    const pr = p.revenue === undefined || p.revenue === null || p.revenue === '' ? null : +p.revenue * 1e5;
    const pt = p.tvc === undefined || p.tvc === null || p.tvc === '' ? null : +p.tvc * 1e5;
    const pf = p.fixed_cost === undefined || p.fixed_cost === null || p.fixed_cost === '' ? null : +p.fixed_cost * 1e5;
    const gp = r.revenue - r.tvc;
    const pgp = pr !== null && pt !== null ? pr - pt : null;
    const rows = [
      ['revenue', 'Revenue', pr, r.revenue, W.map((w) => w.rev)],
      ['tvc', 'TVC', pt, r.tvc, W.map((w) => w.tvc)],
      ['gp', 'Gross profit', pgp, gp, W.map((w) => w.gp)],
      ['gpp', 'Gross profit %', pgp !== null && pr ? pgp / pr * 100 : null, gp / r.revenue * 100, W.map((w) => w.gpp), 'pct'],
      ['fc', 'Fixed cost', pf, r.fc, W.map((w) => w.fc)],
      ['np', 'Net profit margin', pgp !== null && pf !== null ? pgp - pf : null, gp - r.fc, W.map((w) => w.np)],
      ['npp', 'Net profit margin %', pgp !== null && pf !== null && pr ? (pgp - pf) / pr * 100 : null, (gp - r.fc) / r.revenue * 100, W.map((w) => w.npp), 'pct'],
      ['bep', 'Break-even point', pgp !== null && pf !== null && pgp > 0 ? pf / (pgp / pr) : null, gp > 0 ? r.fc / (gp / r.revenue) : null, [null, null, null, null]],
      ['ap', 'Account payable (month end)', null, r.ap, [null, null, null, null]],
      ['ar', 'Account receivable (month end)', null, r.ar, [null, null, null, null]],
      ['inv', 'Inventory (month end)', null, r.inv, [null, null, null, null]],
      ['wc', 'Working capital', null, r.ar + r.inv - r.ap, [null, null, null, null]]
    ];
    return rows.map(([line, label, plan, actual, w, kind]) => {
      const f = kind === 'pct' ? r1 : L;
      return { line, label, month: r.month, kind: kind || '', plan: f(plan), actual: f(actual), var: plan === null || actual === null ? null : f(actual - plan), w1: f(w[0]), w2: f(w[1]), w3: f(w[2]), w4: f(w[3]) };
    });
  }
});

dash.calc('cfm', {
  inputs: ['mon', 'cashw', 'plans'],
  title: 'Cash Flow sheet',
  description: 'Money in and out for the month picked on the page, with weekly actuals and the plan, in rupees lakh.',
  fn: (mon, cashw, plans) => {
    if (!mon.length) return [];
    const m = dash.params().cf_month || mon[mon.length - 1].month;
    const r = mon.find((x) => x.month === m) || mon[mon.length - 1];
    const p = plans.find((x) => x.id === r.month) || {};
    const L = (v) => (v === null || v === undefined || isNaN(v) ? null : Math.round(v / 1e4) / 10);
    const IN = { 'Advances': 'Advances from customers', 'Cash sales': 'Cash sales', 'Debts received': 'Debts received', 'Loans': 'Loans taken', 'Capital': 'Capital and investments', 'Investments': 'Capital and investments' };
    const OUT = { 'Suppliers': 'Suppliers (TVC)', 'Interest': 'Interest', 'Loans': 'Loan repayments', 'Capital expenditure': 'Capital expenditure', 'Investments': 'Investments', 'Capital': 'Investments', 'Advances': 'Refunds to customers', 'Cash sales': 'Refunds to customers', 'Debts received': 'Refunds to customers' };
    const wkv = (w, dir, line) => cashw.filter((x) => x.month === r.month && +x.week === w).reduce((a, x) => {
      if (dir === 'in') return a + ((IN[x.flow] || 'Other receipts') === line ? +x.cash_in : 0);
      return a + ((OUT[x.flow] || 'Salaries, statutory, loans and other (net)') === line ? +x.cash_out : 0);
    }, 0);
    const flows = JSON.parse(r.flows);
    const inLines = ['Debts received', 'Other receipts'];
    const outLines = ['Suppliers (TVC)', 'Salaries, statutory, loans and other (net)'];
    const wsum = (w, dir) => (dir === 'in' ? inLines : outLines).reduce((a, l) => a + wkv(w, dir, l), 0);
    const pin = p.cash_in === undefined || p.cash_in === '' || p.cash_in === null ? null : +p.cash_in * 1e5;
    const pout = p.cash_out === undefined || p.cash_out === '' || p.cash_out === null ? null : +p.cash_out * 1e5;
    const rows = [];
    let run = r.open_money;
    const wopen = [], wclose = [];
    [1, 2, 3, 4].forEach((w) => { wopen.push(run); run += wsum(w, 'in') - wsum(w, 'out'); wclose.push(run); });
    rows.push({ line: 'open', label: 'Opening balance (cash + bank − OD used)', kind: 'tot', plan: null, actual: L(r.open_money), w: wopen });
    rows.push({ line: 'sec_in', label: 'Cash inflow', kind: 'sec' });
    inLines.forEach((l, i) => rows.push({ line: 'in' + i, label: { 'Debts received': 'Received from customers', 'Other receipts': 'Other receipts and loans (net, month only)' }[l] || l, plan: null, actual: L(flows['in:' + l] || 0), w: [1, 2, 3, 4].map((w) => wkv(w, 'in', l)) }));
    rows.push({ line: 'cash_in', label: 'Total cash inflow', kind: 'tot', plan: L(pin), actual: L(r.cash_in), w: [1, 2, 3, 4].map((w) => wsum(w, 'in')) });
    rows.push({ line: 'sec_out', label: 'Cash outflow', kind: 'sec' });
    outLines.forEach((l, i) => rows.push({ line: 'out' + i, label: { 'Salaries, statutory, loans and other (net)': 'Salaries, statutory, loans and other (net, month only)' }[l] || l, plan: null, actual: L(flows['out:' + l] || 0), w: [1, 2, 3, 4].map((w) => wkv(w, 'out', l)) }));
    rows.push({ line: 'cash_out', label: 'Total cash outflow', kind: 'tot', plan: L(pout), actual: L(r.cash_out), w: [1, 2, 3, 4].map((w) => wsum(w, 'out')) });
    rows.push({ line: 'ncf', label: 'Net cash flow', kind: 'tot', plan: pin !== null && pout !== null ? L(pin - pout) : null, actual: L(r.cash_in - r.cash_out), w: [1, 2, 3, 4].map((w) => wsum(w, 'in') - wsum(w, 'out')) });
    rows.push({ line: 'close', label: 'Closing balance (cash + bank − OD used)', kind: 'tot', plan: null, actual: L(r.close_money), w: wclose });
    rows.push({ line: 'close_cc', label: 'of which bank OD used', plan: null, actual: L(r.close_cc), w: [null, null, null, null] });
    return rows.map((x) => ({ line: x.line, label: x.label, month: r.month, kind: x.kind || '', plan: x.plan === undefined ? null : x.plan, actual: x.actual === undefined ? null : x.actual, w1: x.w ? L(x.w[0]) : null, w2: x.w ? L(x.w[1]) : null, w3: x.w ? L(x.w[2]) : null, w4: x.w ? L(x.w[3]) : null }));
  }
});

dash.calc('afv', {
  inputs: ['heads'],
  title: 'Accrued fixed and variable cost by head',
  description: 'Every cost head by closed month and year to date, in rupees lakh, grouped into fixed cost, variable cost and interest.',
  fn: (heads) => {
    const n = new Date();
    const cur = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const H = heads.filter((r) => r.month < cur);
    const months = [...new Set(H.map((r) => r.month))].sort();
    const L = (v) => Math.round(v / 1e4) / 10;
    const rev = H.filter((r) => r.cls === 'Revenue').reduce((a, r) => a + (+r.amount), 0);
    const out = [];
    [['Fixed cost', 'Fixed costs'], ['TVC', 'Variable costs (TVC)'], ['Interest', 'Interest (outside the BEP)']].forEach(([cls, title]) => {
      out.push({ line: 'sec_' + cls, label: title, kind: 'sec' });
      const hs = [...new Set(H.filter((r) => r.cls === cls).map((r) => r.head))];
      const ytd = (h) => H.filter((r) => r.cls === cls && r.head === h).reduce((a, r) => a + (+r.amount), 0);
      hs.sort((a, b) => ytd(b) - ytd(a)).forEach((h) => {
        const row = { line: cls + '|' + h, label: h, kind: '' };
        months.forEach((m) => { row['p' + m.replace('-', '_')] = L(H.filter((r) => r.month === m && r.cls === cls && r.head === h).reduce((a, r) => a + (+r.amount), 0)); });
        row.pYTD = L(ytd(h)); row.pct = rev ? Math.round(ytd(h) / rev * 1000) / 10 : null;
        out.push(row);
      });
      const tot = { line: 'tot_' + cls, label: 'Total ' + title.toLowerCase(), kind: 'tot' };
      months.forEach((m) => { tot['p' + m.replace('-', '_')] = L(H.filter((r) => r.month === m && r.cls === cls).reduce((a, r) => a + (+r.amount), 0)); });
      const t = H.filter((r) => r.cls === cls).reduce((a, r) => a + (+r.amount), 0);
      tot.pYTD = L(t); tot.pct = rev ? Math.round(t / rev * 1000) / 10 : null;
      out.push(tot);
    });
    return out;
  }
});

dash.calc('cfv', {
  inputs: ['cashw'],
  title: 'Cash fixed and variable cost',
  description: 'Money paid out by kind of payment for each closed month and the year to date, in rupees lakh, tagged fixed, variable, finance or capital.',
  fn: (cashw) => {
    const n = new Date();
    const cur = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const C = cashw.filter((r) => r.month < cur);
    const months = [...new Set(C.map((r) => r.month))].sort();
    const L = (v) => Math.round(v / 1e4) / 10;
    const MAP = [
      ['Suppliers', 'Supplier payments (payment entries)', 'Variable'],
      ['Employees', 'Payments to employees (payment entries)', 'Fixed'],
      ['Other', 'Salaries, statutory, loans and other payments (net)', 'Fixed'],
    ];
    const rows = MAP.map(([flow, label, tag]) => {
      const row = { line: flow, label, tag, kind: '' };
      months.forEach((m) => { row['p' + m.replace('-', '_')] = L(C.filter((r) => r.month === m && r.flow === flow).reduce((a, r) => a + (+r.cash_out), 0)); });
      row.pYTD = L(C.filter((r) => r.flow === flow).reduce((a, r) => a + (+r.cash_out), 0));
      return row;
    });
    ['Fixed', 'Variable'].forEach((tag) => {
      const fl = MAP.filter((x) => x[2] === tag).map((x) => x[0]);
      const row = { line: 'tot_' + tag, label: 'Total ' + (tag === 'Fixed' ? 'fixed cost paid' : 'variable cost paid'), tag, kind: 'tot' };
      months.forEach((m) => { row['p' + m.replace('-', '_')] = L(C.filter((r) => r.month === m && fl.includes(r.flow)).reduce((a, r) => a + (+r.cash_out), 0)); });
      row.pYTD = L(C.filter((r) => fl.includes(r.flow)).reduce((a, r) => a + (+r.cash_out), 0));
      rows.push(row);
    });
    return rows;
  }
});

dash.calc('recb', {
  inputs: ['recv'],
  title: 'Receivables by age',
  description: 'Unpaid sales invoices grouped by age from invoice date: customers, invoices, amount in rupees lakh and the part owed by group companies.',
  fn: (recv) => {
    const L = (v) => Math.round(v / 1e4) / 10;
    const B = ['Less than 30 days', '30 to 60 days', '60 to 90 days', 'More than 90 days'];
    const total = recv.reduce((a, r) => a + (+r.amount), 0);
    const grp = (c) => /precihole/i.test(c || '');
    const rows = B.map((b) => {
      const R = recv.filter((r) => r.bucket === b);
      const amt = R.reduce((a, r) => a + (+r.amount), 0);
      return { bucket: b, accounts: new Set(R.map((r) => r.customer)).size, invoices: R.reduce((a, r) => a + (+r.invoices), 0), amount_l: L(amt), share_pct: total ? Math.round(amt / total * 1000) / 10 : null, group_l: L(R.filter((r) => grp(r.customer)).reduce((a, r) => a + (+r.amount), 0)) };
    });
    rows.push({ bucket: 'Total receivables', accounts: new Set(recv.map((r) => r.customer)).size, invoices: recv.reduce((a, r) => a + (+r.invoices), 0), amount_l: L(total), share_pct: 100, group_l: L(recv.filter((r) => grp(r.customer)).reduce((a, r) => a + (+r.amount), 0)) });
    rows.push({ bucket: 'Disputed accounts', accounts: null, invoices: null, amount_l: null, share_pct: null, group_l: null });
    return rows;
  }
});

dash.calc('rect', {
  inputs: ['recv'],
  title: 'Top customers by amount due',
  description: 'The 15 customers owing the most, split by age, in rupees lakh.',
  fn: (recv) => {
    const L = (v) => Math.round(v / 1e4) / 10;
    const m = new Map();
    recv.forEach((r) => {
      const o = m.get(r.customer) || { customer: r.customer, total: 0, b: {}, oldest: r.oldest };
      o.total += +r.amount; o.b[r.bucket] = (o.b[r.bucket] || 0) + (+r.amount);
      if (String(r.oldest) < String(o.oldest)) o.oldest = r.oldest;
      m.set(r.customer, o);
    });
    return [...m.values()].sort((a, b) => b.total - a.total).slice(0, 15).map((o) => ({
      customer: o.customer, total_l: L(o.total), b30: L(o.b['Less than 30 days'] || 0), b60: L(o.b['30 to 60 days'] || 0), b90: L(o.b['60 to 90 days'] || 0), b90p: L(o.b['More than 90 days'] || 0), oldest: String(o.oldest).slice(0, 10), group: /precihole/i.test(o.customer) ? 'yes' : ''
    }));
  }
});

dash.calc('bud', {
  inputs: ['heads'],
  title: 'Budget against benchmark',
  description: 'Fixed-cost heads: benchmark (monthly average so far this year) and each closed month, in rupees lakh.',
  fn: (heads) => {
    const n = new Date();
    const cur = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const H = heads.filter((r) => r.month < cur && r.cls === 'Fixed cost');
    const months = [...new Set(heads.filter((r) => r.month < cur).map((r) => r.month))].sort();
    const L = (v) => Math.round(v / 1e4) / 10;
    const hs = [...new Set(H.map((r) => r.head))];
    const tot = (h) => H.filter((r) => r.head === h).reduce((a, r) => a + (+r.amount), 0);
    return hs.sort((a, b) => tot(b) - tot(a)).map((h) => {
      const row = { line: h, label: h, bench: L(tot(h) / months.length) };
      months.forEach((m) => { row['p' + m.replace('-', '_')] = L(H.filter((r) => r.month === m && r.head === h).reduce((a, r) => a + (+r.amount), 0)); });
      return row;
    });
  }
});

dash.calc('split', {
  inputs: ['heads'],
  title: 'Step 1: fixed and variable split',
  description: 'Each cost head for the closed months with its share of sales and how break-even treats it.',
  fn: (heads) => {
    const n = new Date();
    const cur = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const H = heads.filter((r) => r.month < cur);
    const L = (v) => Math.round(v / 1e4) / 10;
    const rev = H.filter((r) => r.cls === 'Revenue').reduce((a, r) => a + (+r.amount), 0);
    const out = [];
    [['TVC', 'Variable'], ['Fixed cost', 'Fixed']].forEach(([cls, nature]) => {
      const hs = [...new Set(H.filter((r) => r.cls === cls).map((r) => r.head))];
      const t = (h) => H.filter((r) => r.cls === cls && r.head === h).reduce((a, r) => a + (+r.amount), 0);
      hs.sort((a, b) => t(b) - t(a)).forEach((h) => out.push({ line: cls + '|' + h, label: h, amt_l: L(t(h)), pct_sales: Math.round(t(h) / rev * 1000) / 10, nature, kind: '' }));
      const tt = H.filter((r) => r.cls === cls).reduce((a, r) => a + (+r.amount), 0);
      out.push({ line: 'tot_' + cls, label: 'Total ' + nature.toLowerCase() + ' cost', amt_l: L(tt), pct_sales: Math.round(tt / rev * 1000) / 10, nature, kind: 'tot' });
    });
    return out;
  }
});

dash.calc('bepw', {
  inputs: ['mon'],
  title: 'Step 6: worked example',
  description: 'The company break-even worked step by step for the closed months, as in the revision deck.',
  fn: (mon) => {
    if (!mon.length) return [];
    const n = mon.length;
    const s = (k) => mon.reduce((a, r) => a + r[k], 0);
    const rev = s('revenue'), tvc = s('tvc'), fc = s('fc');
    const gp = rev - tvc, gpp = gp / rev, bep = fc / gpp;
    const fl = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.round(v / 1e4) / 10);
    return [
      { step: '1', what: 'Sales (₹ lakh)', value: fl(rev) },
      { step: '2', what: 'Variable cost (' + (tvc / rev * 100).toFixed(1) + '% × sales)', value: fl(tvc) },
      { step: '3', what: 'GP (1 − 2)', value: fl(gp) },
      { step: '4', what: 'GP % (3 ÷ 1)', value: (gpp * 100).toFixed(1) + '%' },
      { step: '5', what: 'Fixed cost (salaries, overheads, depreciation)', value: fl(fc) },
      { step: '6', what: 'BEP sales for ' + n + ' months (5 ÷ 4)', value: fl(bep) },
      { step: '7', what: 'BEP per month (6 ÷ ' + n + ')', value: fl(bep / n) },
      { step: '8', what: 'Margin of safety ((1 − 6) ÷ 1)', value: ((rev - bep) / rev * 100).toFixed(1) + '%' },
      { step: '9', what: 'Read it as', value: 'Of every ₹100 sold, ₹' + (gpp * 100).toFixed(0) + ' is left to pay fixed cost.' }
    ];
  }
});

dash.calc('roce_is', {
  inputs: ['ytd'],
  title: 'ROCE from the income statement',
  description: 'Sales down to EBIT for the closed months, then EBIT scaled to a year over average capital employed.',
  fn: (ytd) => {
    if (!ytd.length) return [];
    const y = ytd[0];
    const f = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
    return [
      { line: 'sales', label: 'Sales', value: f(y.revenue_l) }, { line: 'vc', label: 'Less: variable costs', value: '(' + f(y.tvc_l) + ')' }, { line: 'gp', label: 'GP', value: f(y.gp_l), kind: 'tot' },
      { line: 'fc', label: 'Less: fixed costs', value: '(' + f(y.fc_l) + ')' }, { line: 'oth', label: 'Add: other income', value: f(y.other_l) }, { line: 'ebit', label: 'EBIT (before interest)', value: f(y.ebit_l), kind: 'tot' },
      { line: 'ebit_ann', label: 'EBIT scaled to a year (× 12 ÷ ' + y.months + ')', value: f(y.ebit_ann_l) }, { line: 'ce', label: 'Average capital employed', value: f(y.avg_ce_l) },
      { line: 'roce', label: 'ROCE = EBIT ÷ average capital employed', value: y.roce_pct.toFixed(1) + '%', kind: 'tot' }
    ];
  }
});

const fwReport = (name) => ({
  description: 'Keeps the rows of ERPNext\'s ' + name + ' report. Stops with a message if ERPNext is still preparing it.',
  fn: ({ answer }) => {
    if (!answer || answer.success === false) throw new Error((answer && answer.error) || 'The ' + name + ' report did not run in ERPNext.');
    if (answer.status && answer.status !== 'completed') throw new Error('ERPNext is still preparing the ' + name + ' report. Refresh in a minute.');
    return answer.data || [];
  }
});
dash.loader('pl', fwReport('Profit and Loss'));
dash.loader('bs', fwReport('Balance Sheet'));
dash.loader('gp', fwReport('Gross Profit'));

window.FWP = {
  KEYS: ['apr_2026', 'may_2026', 'jun_2026', 'jul_2026', 'aug_2026', 'sep_2026', 'oct_2026', 'nov_2026', 'dec_2026', 'jan_2027', 'feb_2027', 'mar_2027'],
  ym: (k) => k.slice(4) + '-' + String(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(k.slice(0, 3)) + 1).padStart(2, '0')
};

dash.calc('heads', {
  inputs: ['pl'],
  title: 'P&L by cost head and month',
  description: 'Each P&L account from the Profit and Loss report, put into revenue, variable cost (TVC), fixed cost, interest or other income by its account group, and into a cost head, per month.',
  fn: (pl) => {
    const KEYS = ['apr_2026', 'may_2026', 'jun_2026', 'jul_2026', 'aug_2026', 'sep_2026', 'oct_2026', 'nov_2026', 'dec_2026', 'jan_2027', 'feb_2027', 'mar_2027'];
    const ym = (k) => k.slice(4) + '-' + String(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(k.slice(0, 3)) + 1).padStart(2, '0');
    const parent = new Map(pl.filter((r) => r.account).map((r) => [r.account, r.parent_account || '']));
    const anc = (a) => { const o = []; let x = parent.get(a); let n = 0; while (x && n < 25) { o.push(x.replace(/ - PSPL$/, '')); x = parent.get(x); n++; } return o; };
    const has = (A, g) => A.includes(g);
    const HEADS = [
      ['Non- operating Income Group', 'Other income', 'Other income'],
      ['Sales-Export Group', 'Revenue', 'Export sales'],
      ['Sales - Domestic Group', 'Revenue', 'Domestic sales'],
      ['Sales Discounts Group', 'Revenue', 'Sales discounts'],
      ['Income Group', 'Revenue', 'Other operating income'],
      ['Financial Expenses Group', 'Interest', null],
      ['Depreciation Manufacturing Group', 'Fixed cost', 'Depreciation'],
      ['Lease Rent Group', 'Fixed cost', 'Lease rent'],
      ['Material Consumption Group', 'TVC', 'Material consumption'],
      ['Outside Labour Group', 'TVC', 'Outside labour (job work)'],
      ['Internal labour Group', 'TVC', 'Internal labour'],
      ['Factory Over Heads Group', 'TVC', 'Factory overheads'],
      ['Other Direct/Manufacturing cost Group', 'TVC', 'Other manufacturing cost'],
      ['Direct Expense/Manufacturing Expenses Group', 'TVC', 'Other manufacturing cost'],
      ['Purchase Expenses Group', 'TVC', 'Purchase expenses (freight, clearing)'],
      ['Tax Expenses Group', 'TVC', 'Duties and taxes on purchase'],
      ['Direct Expenses Group', 'TVC', 'Other direct expenses'],
      ['Salary - Direct cost Group', 'TVC', 'Direct salaries (factory)'],
      ['Depreciations Group', 'Fixed cost', 'Depreciation'],
      ['Director Remuneration Finance Group', 'Fixed cost', 'Director remuneration'],
      ['Director Remuneration Manufacturing Group', 'Fixed cost', 'Director remuneration'],
      ['Incentive Expenses Group', 'Fixed cost', 'Incentives'],
      ['Provident Fund/ESIC - Employer Contribution Group', 'Fixed cost', 'PF and ESIC'],
      ['Salary - Marketing Group', 'Fixed cost', 'Marketing salaries'],
      ['Employee Benefit Expenses Group', 'Fixed cost', 'Salaries (admin and other)'],
      ['Conveyance/Motor Vehicle Expenses Group', 'Fixed cost', 'Conveyance and vehicles'],
      ['Insurance Group', 'Fixed cost', 'Insurance'],
      ['Legal & Professional Fees Group', 'Fixed cost', 'Legal and professional fees'],
      ['Maintenance & Repairs Group', 'Fixed cost', 'Repairs and maintenance'],
      ['Property Expenses Group', 'Fixed cost', 'Property expenses'],
      ['Utilities Group', 'Fixed cost', 'Utilities'],
      ['Welfare Expenses Group', 'Fixed cost', 'Staff welfare'],
      ['Administration Expenses Group', 'Fixed cost', 'Office and other admin'],
      ['Marketing Expenses', 'Fixed cost', 'Marketing'],
      ['Commission on Sale (Foreign) Group', 'Fixed cost', 'Commission on sale'],
      ['Commission on Sale (Local) Group', 'Fixed cost', 'Commission on sale'],
      ['Transport & Octroi on Sale Group', 'Fixed cost', 'Freight on sale'],
      ['Travel & Entertainment Group', 'Fixed cost', 'Travel and entertainment'],
      ['Selling Expenses Group', 'Fixed cost', 'Other selling expenses'],
      ['Expenses Group', 'Fixed cost', 'Other indirect expenses']
    ];
    const INT = (A) => (has(A, 'Loan Processing Fees Group') ? 'Loan processing fees' : has(A, 'Interest Paid Group') ? 'Loan interest' : 'Bank and finance charges');
    const agg = new Map();
    pl.filter((r) => r.account && !r.is_group && r.parent_account).forEach((r) => {
      const A = anc(r.account);
      const h = HEADS.find(([g]) => has(A, g));
      if (!h) return;
      const cls = h[1], head = h[2] || INT(A);
      KEYS.forEach((k) => {
        const v = +(r[k] || 0);
        if (!v) return;
        const key = ym(k) + '|' + cls + '|' + head + '|' + r.account;
        agg.set(key, (agg.get(key) || 0) + v);
      });
    });
    return [...agg.entries()].map(([k, amount]) => { const [month, cls, head, ...rest] = k.split('|'); return { month, cls, head, account: rest.join('|'), amount: Math.round(amount) }; }).filter((r) => Math.abs(r.amount) >= 1);
  }
});

dash.calc('plweek', {
  inputs: ['sinv_day'],
  title: 'Invoiced sales by week of month',
  description: 'Net sales on submitted sales invoices, by week of each month (days 1-7, 8-14, 15-21, 22 to month end).',
  fn: (sinv_day) => {
    const m = new Map();
    sinv_day.forEach((r) => {
      const d = String(r.group_value || '');
      if (d.length < 10) return;
      const key = d.slice(0, 7) + '|' + Math.min(Math.floor((+d.slice(8, 10) - 1) / 7) + 1, 4);
      m.set(key, (m.get(key) || 0) + (+r.sum_base_net_total || 0));
    });
    return [...m.entries()].map(([k, amount]) => ({ month: k.split('|')[0], week: +k.split('|')[1], cls: 'Revenue', amount: Math.round(amount) }));
  }
});

const FWAT = () => { const t = new Date((window.WB && window.WB.at) || Date.now()); const s = t.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); return s.slice(0, 7); };
const PSPL_MON = (incl) => (heads, bs, pe_cust, pe_supp, pe_emp) => {
    const KEYS = ['apr_2026', 'may_2026', 'jun_2026', 'jul_2026', 'aug_2026', 'sep_2026', 'oct_2026', 'nov_2026', 'dec_2026', 'jan_2027', 'feb_2027', 'mar_2027'];
    const ym = (k) => k.slice(4) + '-' + String(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(k.slice(0, 3)) + 1).padStart(2, '0');
    const n = new Date();
    const cur = incl ? FWAT() : n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const G = new Map(bs.filter((r) => r.account).map((r) => [r.account.replace(/ - PSPL$/, ''), r]));
    const prov = bs.find((r) => String(r.account || '').includes('Provisional')) || {};
    const bal = (name, i) => { const r = G.get(name); if (!r) return 0; let v = +(r.opening_balance || 0); for (let j = 0; j <= i; j++) v += +(r[KEYS[j]] || 0); return v; };
    const pp = (i) => { let v = 0; for (let j = 0; j <= i; j++) v += +(prov[KEYS[j]] || 0); return v; };
    const pe = (rows, m) => rows.filter((r) => String(r.group_value || '').slice(0, 7) === m);
    const peSum = (rows, m) => pe(rows, m).reduce((a, r) => a + (+r.sum_base_paid_amount || 0), 0);
    const bsAt = (i) => {
      const ta = bal('Assets', i), el = bal('Equity & Liabilities Group', i), cl = bal('Current Liabilities Group', i), nclg = bal('Non-Current Liabilities Group', i);
      const cashg = bal('Cash & Cash Equivalents Group', i), petty = bal('Petty Cash Group', i), bank = cashg - petty;
      const od = bal('Bank OD A/c', i) + Math.max(0, -cashg);
      const fa = bal('Fixed Assets Group', i);
      const invest = bal('Non-Current Investment Group', i) + bal('Current Investment Group', i) + bal('Investments Group', i) + bal('Bank Fixed Deposits Group', i);
      const inv = bal('Stock in Hand Group - PSPL', i), ar = bal('Trade Receivables Group', i), ap = bal('Accounts Payable Group', i);
      const cashPos = Math.max(0, cashg);
      const gross = ta + Math.max(0, -cashg);
      return {
        cash: petty, bank: Math.max(0, bank), od, money: petty + bank - bal('Bank OD A/c', i),
        fa, invest, inv, ar, ap, oca: gross - fa - invest - inv - ar - cashPos, ocl: cl - ap, ce: gross - cl,
        cashbank: cashPos, base_equity: el - cl - nclg, ytd_profit: pp(i), lt_other: bal('Other Long Term Liabilities Group', i),
        debt: nclg - bal('Other Long Term Liabilities Group', i) + Math.max(0, -cashg)
      };
    };
    const out = [];
    const open = bsAt(-1);
    KEYS.forEach((k, i) => {
      const m = ym(k);
      if (incl ? m > cur : m >= cur) return;
      const o = i === 0 ? open : bsAt(i - 1), c = bsAt(i);
      const h = heads.filter((r) => r.month === m);
      const s = (cl) => h.filter((r) => r.cls === cl).reduce((a, r) => a + (+r.amount), 0);
      const cin = peSum(pe_cust, m), sup = peSum(pe_supp, m), emp = peSum(pe_emp, m);
      const other = (c.money - o.money) - (cin - sup - emp);
      const flows = { 'in:Debts received': cin, 'out:Suppliers (TVC)': sup, 'out:Salaries, statutory, loans and other (net)': emp + Math.max(0, -other) };
      if (other > 0) flows['in:Other receipts'] = other;
      const row = {
        month: m, revenue: s('Revenue'), tvc: s('TVC'), fc: s('Fixed cost'), interest: s('Interest'), other_income: s('Other income'),
        open_cash: o.cash, open_bank: o.bank, open_cc: o.od, open_money: o.money,
        close_cash: c.cash, close_bank: c.bank, close_cc: c.od, close_money: c.money,
        ap: c.ap, ar: c.ar, inv: c.inv, fa: c.fa, invest: c.invest, oca: c.oca, ocl: c.ocl, cashbank: c.cashbank,
        ce: c.ce, base_equity: c.base_equity, ytd_profit: c.ytd_profit, lt_other: c.lt_other, debt: c.debt,
        open_ce: i === 0 ? open.ce : null, open_inv: i === 0 ? open.inv : null,
        flows: JSON.stringify(flows)
      };
      row.cash_in = cin + Math.max(0, other);
      row.cash_out = sup + emp + Math.max(0, -other);
      out.push(row);
    });
    return out;
  };

dash.calc('mon', {
  inputs: ['heads', 'bs', 'pe_cust', 'pe_supp', 'pe_emp'],
  title: 'Month by month figures',
  description: 'For each closed month: P&L by class, month-end balances from the Balance Sheet report, and money in and out. Customer, supplier and employee payment entries are shown as they are; everything else that moved the bank (salaries, statutory dues, loans, transfers) is the net difference to the change in cash and bank, in rupees.',
  fn: PSPL_MON(false)
});

dash.calc('monall', {
  inputs: ['heads', 'bs', 'pe_cust', 'pe_supp', 'pe_emp'],
  title: 'Month by month figures, including this month so far',
  description: 'The same figures as the month by month table, with the current part month added as the last row.',
  fn: PSPL_MON(true)
});

dash.calc('cashw', {
  inputs: ['mon', 'pe_cust', 'pe_supp', 'pe_emp'],
  title: 'Money in and out by kind and week',
  description: 'Payment entries from customers, to suppliers and to employees by week of month, plus each month\'s net other bank movement (week 0, as it has no dates).',
  fn: (mon, pe_cust, pe_supp, pe_emp) => {
    const m = new Map();
    const add = (rows, flow, dir) => rows.forEach((r) => {
      const d = String(r.group_value || '');
      if (d.length < 10) return;
      const key = d.slice(0, 7) + '|' + Math.min(Math.floor((+d.slice(8, 10) - 1) / 7) + 1, 4) + '|' + flow;
      const o = m.get(key) || { cash_in: 0, cash_out: 0 };
      o[dir] += +r.sum_base_paid_amount || 0; m.set(key, o);
    });
    add(pe_cust, 'Debts received', 'cash_in'); add(pe_supp, 'Suppliers', 'cash_out'); add(pe_emp, 'Employees', 'cash_out');
    const rows = [...m.entries()].map(([k, v]) => { const [month, week, flow] = k.split('|'); return { month, week: +week, flow, cash_in: Math.round(v.cash_in), cash_out: Math.round(v.cash_out) }; });
    mon.forEach((r) => {
      const f = JSON.parse(r.flows);
      const oth = f['in:Other receipts'] || 0;
      const outOth = (f['out:Salaries, statutory, loans and other (net)'] || 0) - rows.filter((x) => x.month === r.month && x.flow === 'Employees').reduce((a, x) => a + x.cash_out, 0);
      if (oth) rows.push({ month: r.month, week: 0, flow: 'Other receipts net', cash_in: Math.round(oth), cash_out: 0 });
      if (outOth > 0) rows.push({ month: r.month, week: 0, flow: 'Other', cash_in: 0, cash_out: Math.round(outOth) });
    });
    return rows;
  }
});

dash.calc('recv', {
  inputs: ['sinv_out'],
  title: 'Unpaid sales invoices by age',
  description: 'Outstanding amount on submitted sales invoices, by customer and age from invoice date, as of today.',
  fn: (sinv_out) => {
    const today = new Date();
    const m = new Map();
    sinv_out.forEach((r) => {
      const days = Math.floor((today - new Date(r.posting_date)) / 864e5);
      const bucket = days <= 30 ? 'Less than 30 days' : days <= 60 ? '30 to 60 days' : days <= 90 ? '60 to 90 days' : 'More than 90 days';
      const key = bucket + '|' + r.customer;
      const o = m.get(key) || { bucket, customer: r.customer, invoices: 0, amount: 0, oldest: r.posting_date };
      o.invoices += 1; o.amount += +r.outstanding_amount || 0;
      if (String(r.posting_date) < String(o.oldest)) o.oldest = r.posting_date;
      m.set(key, o);
    });
    return [...m.values()].map((o) => ({ ...o, amount: Math.round(o.amount) }));
  }
});

dash.calc('ytd', {
  inputs: ['mon'],
  title: 'Year to date summary',
  description: 'Totals and ratios for the closed months: revenue, margins, break-even, working capital, cash, inventory turns and ROCE.',
  fn: (mon) => {
    if (!mon.length) return [];
    const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const L = (v) => Math.round(v / 1e4) / 10;
    const r1 = (v) => Math.round(v * 10) / 10;
    const s = (k) => mon.reduce((a, r) => a + r[k], 0);
    const n = mon.length;
    const rev = s('revenue'), tvc = s('tvc'), fc = s('fc'), int = s('interest'), oth = s('other_income');
    const gp = rev - tvc, gpp = gp / rev;
    const last = mon[n - 1];
    const avgInv = (mon[0].open_inv + s('inv')) / (n + 1);
    const avgCE = (mon[0].open_ce + s('ce')) / (n + 1);
    const ebit = gp - fc + oth;
    const lm = last.month.split('-');
    return [{
      period: 'Apr 2026 to ' + NAMES[+lm[1] - 1] + ' ' + lm[0], months: n,
      revenue_l: L(rev), tvc_l: L(tvc), gp_l: L(gp), gp_pct: r1(gpp * 100), fc_l: L(fc), np_l: L(gp - fc), np_pct: r1((gp - fc) / rev * 100),
      interest_l: L(int), other_l: L(oth), pbt_l: L(gp - fc - int + oth),
      bep_l: L(fc / gpp), bep_month_l: L(fc / gpp / n), wc_l: L(last.ar + last.inv - last.ap), ncf_l: L(s('cash_in') - s('cash_out')),
      ebit_l: L(ebit), ebit_ann_l: L(ebit * 12 / n), avg_ce_l: L(avgCE), ce_l: L(last.ce), roce_pct: r1(ebit * 12 / n / avgCE * 100),
      avg_inv_l: L(avgInv), inv_turns: Math.round(rev * 12 / n / avgInv * 100) / 100, inv_turns_rm: Math.round(tvc * 12 / n / avgInv * 100) / 100
    }];
  }
});

dash.calc('gpp', {
  inputs: ['gp'],
  title: 'G.P. by product line',
  description: 'ERPNext\'s Gross Profit report by item group, year to date: selling amount, buying (stock valuation) amount and gross profit, in rupees lakh.',
  fn: (gp) => {
    const L = (v) => Math.round(v / 1e4) / 10;
    const r1 = (v) => Math.round(v * 10) / 10;
    const lines = gp.filter((r) => r.item_group && r.item_group !== 'Total' && Math.abs(+r.selling_amount) > 1e5);
    const tr = lines.reduce((a, o) => a + (+o.selling_amount), 0), tv = lines.reduce((a, o) => a + (+o.buying_amount), 0), tg = tr - tv;
    const rows = lines.sort((a, b) => b.selling_amount - a.selling_amount).map((o) => {
      const rv = +o.selling_amount, vc = +o.buying_amount;
      return { line: o.item_group, label: o.item_group, kind: '', rev_l: L(rv), rev_share: r1(rv / tr * 100), vc_l: L(vc), vc_pct: r1(vc / rv * 100), gp_pct: r1((rv - vc) / rv * 100), gp_l: L(rv - vc), gp_share: r1((rv - vc) / tg * 100) };
    });
    rows.push({ line: 'TOTAL', label: 'Total', kind: 'tot', rev_l: L(tr), rev_share: 100, vc_l: L(tv), vc_pct: r1(tv / tr * 100), gp_pct: r1(tg / tr * 100), gp_l: L(tg), gp_share: 100 });
    return rows;
  }
});

dash.calc('gpc', {
  inputs: ['sinv_grp'],
  title: 'Sales by client type',
  description: 'Net invoiced sales by customer group this financial year, in rupees lakh.',
  fn: (sinv_grp) => {
    const L = (v) => Math.round(v / 1e4) / 10;
    const rows = sinv_grp.map((r) => ({ label: r.group_value || 'Not set', amt: +r.sum_base_net_total || 0, inv: +r.count_name || 0 }));
    const t = rows.reduce((a, o) => a + o.amt, 0);
    return rows.sort((a, b) => b.amt - a.amt).map((o) => ({ label: o.label, rev_l: L(o.amt), rev_share: Math.round(o.amt / t * 1000) / 10, invoices: o.inv }));
  }
});

dash.calc('bepl', {
  inputs: ['gp', 'mon'],
  title: 'Break-even by product line',
  description: 'Each item group\'s share of the company\'s sales (from the Gross Profit report) applied to the P&L for the closed months. Variable cost is shared by each group\'s stock (buying) cost, fixed cost by its share of sales. Units at the report\'s average selling rate.',
  fn: (gp, mon) => {
    if (!mon.length) return [];
    const L = (v) => (v === null || isNaN(v) ? null : Math.round(v / 1e4) / 10);
    const r1 = (v) => (v === null || isNaN(v) ? null : Math.round(v * 10) / 10);
    const s = (k) => mon.reduce((a, r) => a + r[k], 0);
    const REV = s('revenue'), VC = s('tvc'), FC = s('fc');
    const lines = gp.filter((r) => r.item_group && r.item_group !== 'Total' && +r.selling_amount > 1e5);
    const ts = lines.reduce((a, o) => a + (+o.selling_amount), 0), tb = lines.reduce((a, o) => a + Math.max(0, +o.buying_amount), 0);
    const out = lines.sort((a, b) => b.selling_amount - a.selling_amount).map((o) => {
      const sh = +o.selling_amount / ts;
      const sales = REV * sh, vc = tb ? VC * Math.max(0, +o.buying_amount) / tb : VC * sh;
      const gpp = (sales - vc) / sales;
      const fc = FC * sh;
      const bep = gpp > 0 ? fc / gpp : null;
      const price = +o['avg._selling_rate'] || null;
      return { line: o.item_group, label: o.item_group, kind: '', sales_l: L(sales), vc_pct: r1(vc / sales * 100), gp_pct: r1(gpp * 100), direct_fc_l: 0, oh_l: L(fc), fc_l: L(fc), bep_l: L(bep), mos_pct: bep === null ? null : r1((sales - bep) / sales * 100), units: +o.qty ? Math.round(+o.qty) : null, price_l: price ? Math.round(price / 1e3) / 100 : null, bep_units: bep !== null && price ? Math.round(bep / price) : null };
    });
    const gpp = (REV - VC) / REV, bep = FC / gpp;
    out.push({ line: 'Company', label: 'Company (current mix)', kind: 'tot', sales_l: L(REV), vc_pct: r1(VC / REV * 100), gp_pct: r1(gpp * 100), direct_fc_l: 0, oh_l: L(FC), fc_l: L(FC), bep_l: L(bep), mos_pct: r1((REV - bep) / REV * 100), units: null, price_l: null, bep_units: null });
    return out;
  }
});

dash.calc('ce_assets', {
  inputs: ['mon'],
  title: 'Capital employed, asset side',
  description: 'Balances at the last closed month end from the Balance Sheet report, in rupees lakh.',
  fn: (mon) => {
    if (!mon.length) return [];
    const l = mon[mon.length - 1];
    const L = (v) => Math.round(v / 1e4) / 10;
    return [
      { line: 'fa', label: 'Net block (fixed assets)', amt_l: L(l.fa) }, { line: 'invest', label: 'Investments and fixed deposits', amt_l: L(l.invest) }, { line: 'inv', label: 'Inventory', amt_l: L(l.inv) },
      { line: 'ar', label: 'Sundry debtors', amt_l: L(l.ar) }, { line: 'cash', label: 'Cash and bank', amt_l: L(l.cashbank) }, { line: 'oca', label: 'Loans, advances, taxes and other current assets', amt_l: L(l.oca) },
      { line: 'ap', label: 'Less: creditors', amt_l: L(-l.ap) }, { line: 'ocl', label: 'Less: other current liabilities and provisions', amt_l: L(-l.ocl) },
      { line: 'ce', label: 'Capital employed, closing', amt_l: L(l.ce), kind: 'tot' }
    ];
  }
});

dash.calc('ce_funds', {
  inputs: ['mon'],
  title: 'Capital employed, funding side',
  description: 'How the closing capital employed is funded, in rupees lakh.',
  fn: (mon) => {
    if (!mon.length) return [];
    const l = mon[mon.length - 1];
    const L = (v) => Math.round(v / 1e4) / 10;
    return [
      { line: 'sc', label: 'Share capital and reserves', amt_l: L(l.base_equity) }, { line: 'ytd', label: 'Profit this year so far', amt_l: L(l.ytd_profit) },
      { line: 'debt', label: 'Loans and bank overdraft', amt_l: L(l.debt) }, { line: 'lto', label: 'Other long-term liabilities and deferred tax', amt_l: L(l.lt_other) },
      { line: 'ce', label: 'Capital employed, closing', amt_l: L(l.base_equity + l.ytd_profit + l.debt + l.lt_other), kind: 'tot' }
    ];
  }
});
