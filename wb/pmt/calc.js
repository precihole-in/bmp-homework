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

const FWAT = () => { const t = new Date((window.WB && window.WB.at) || Date.now()); const s = t.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); return s.slice(0, 7); };
const PMT_MON = (incl) => (bal, heads, cashw) => {
    const n = new Date();
    const cur = incl ? FWAT() : n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    const months = [...new Set(heads.map((r) => r.month))].filter((m) => (incl ? m <= cur : m < cur)).sort();
    const balMonths = [...new Set(bal.map((r) => r.month))].sort();
    const IN = { 'Advances': 'Advances from customers', 'Cash sales': 'Cash sales', 'Debts received': 'Debts received', 'Loans': 'Loans taken', 'Capital': 'Capital and investments', 'Investments': 'Capital and investments' };
    const OUT = { 'Suppliers': 'Suppliers (TVC)', 'Employees': 'Salaries, statutory and expenses (fixed cost)', 'Expenses paid directly': 'Salaries, statutory and expenses (fixed cost)', 'Statutory and other liabilities': 'Salaries, statutory and expenses (fixed cost)', 'Other': 'Salaries, statutory and expenses (fixed cost)', 'Interest': 'Interest', 'Loans': 'Loan repayments', 'Capital expenditure': 'Capital expenditure', 'Investments': 'Investments', 'Capital': 'Investments', 'Advances': 'Refunds to customers', 'Cash sales': 'Refunds to customers', 'Debts received': 'Refunds to customers', 'Other receipts': 'Salaries, statutory and expenses (fixed cost)' };
    const cum = {};
    const closeAt = {};
    balMonths.forEach((m) => {
      bal.filter((r) => r.month === m).forEach((r) => { cum[r.bucket] = (cum[r.bucket] || 0) + (+r.dr_net); });
      closeAt[m] = { ...cum };
    });
    const prevOf = (m) => { const i = balMonths.indexOf(m); return i > 0 ? closeAt[balMonths[i - 1]] : {}; };
    return months.map((m) => {
      const h = heads.filter((r) => r.month === m);
      const s = (c) => h.filter((r) => r.cls === c).reduce((a, r) => a + (+r.amount), 0);
      const c = closeAt[m] || {}, o = prevOf(m);
      const g = (x, k) => x[k] || 0;
      const money = (x) => g(x, 'cash') + g(x, 'bank') + g(x, 'cc');
      const row = {
        month: m, revenue: s('Revenue'), tvc: s('TVC'), fc: s('Fixed cost'), interest: s('Interest'), other_income: s('Other income'),
        open_cash: g(o, 'cash'), open_bank: g(o, 'bank'), open_cc: -g(o, 'cc'), open_money: money(o),
        close_cash: g(c, 'cash'), close_bank: g(c, 'bank'), close_cc: -g(c, 'cc'), close_money: money(c),
        ap: -g(c, '25'), ar: g(c, '15'), inv: g(c, '14'),
        fa: g(c, '11'), invest: g(c, '12'), oca: g(c, '13') + g(c, '17'),
        ocl: -(g(c, '24') + g(c, 'Cu')), lt_debt: -g(c, '21'), st_debt: -g(c, '22') - g(c, 'cc') * 0, lt_other: -(g(c, '23') + g(c, '28')),
        share_cap: -g(c, '31'), reserves: -g(c, '32'),
        ytd_profit: -(g(c, 'revenue') + g(c, 'opex') + g(c, 'interest') + g(c, 'other_income'))
      };
      row.cc_debt = -g(c, 'cc');
      const flows = {};
      cashw.filter((r) => r.month === m).forEach((r) => {
        const ci = +r.cash_in, co = +r.cash_out;
        if (ci) { const k = 'in:' + (IN[r.flow] || 'Other receipts'); flows[k] = (flows[k] || 0) + ci; }
        if (co) { const k = 'out:' + (OUT[r.flow] || 'Salaries, statutory and expenses (fixed cost)'); flows[k] = (flows[k] || 0) + co; }
      });
      row.flows = JSON.stringify(flows);
      row.cash_in = Object.entries(flows).filter(([k]) => k.startsWith('in:')).reduce((a, [, v]) => a + v, 0);
      row.cash_out = Object.entries(flows).filter(([k]) => k.startsWith('out:')).reduce((a, [, v]) => a + v, 0);
      // capital employed: total assets less payables and other current liabilities (money accounts sit in 16 and 22)
      const ta = row.fa + row.invest + row.oca + row.inv + row.ar + row.close_cash + row.close_bank;
      row.ce = ta - row.ap - row.ocl;
      row.equity = row.share_cap + row.reserves + row.ytd_profit;
      row.debt = row.lt_debt + (-g(c, '22')) + row.cc_debt;
      return row;
    });
  };

dash.calc('mon', {
  inputs: ['bal', 'heads', 'cashw'],
  title: 'Month by month figures',
  description: 'For each closed month: P&L by class, month-end balances (money, receivables, payables, inventory, capital) and cash in and out by kind, in rupees.',
  fn: PMT_MON(false)
});

dash.calc('monall', {
  inputs: ['bal', 'heads', 'cashw'],
  title: 'Month by month figures, including this month so far',
  description: 'The same figures as the month by month table, with the current part month added as the last row.',
  fn: PMT_MON(true)
});

dash.calc('ytd', {
  inputs: ['mon', 'bal'],
  title: 'Year to date summary',
  description: 'Totals and ratios for the closed months: revenue, margins, break-even, working capital, cash, inventory turns and ROCE.',
  fn: (mon, bal) => {
    if (!mon.length) return [];
    const NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const L = (v) => Math.round(v / 1e4) / 10;
    const r1 = (v) => Math.round(v * 10) / 10;
    const s = (k) => mon.reduce((a, r) => a + r[k], 0);
    const n = mon.length;
    const rev = s('revenue'), tvc = s('tvc'), fc = s('fc'), int = s('interest'), oth = s('other_income');
    const gp = rev - tvc, gpp = gp / rev;
    const last = mon[n - 1];
    const opening = bal.filter((r) => r.month === '2026-03');
    const og = (k) => opening.filter((r) => r.bucket === k).reduce((a, r) => a + (+r.dr_net), 0);
    const openInv = og('14');
    const openCE = og('11') + og('12') + og('13') + og('17') + og('14') + og('15') + og('cash') + og('bank') + og('25') + og('24') + og('Cu');
    const avgInv = (openInv + s('inv')) / (n + 1);
    const avgCE = (openCE + s('ce')) / (n + 1);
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
      ['sec_open', 'Opening balance', null, 'sec'], ['open_cash', 'Cash', 'open_cash'], ['open_bank', 'Bank (current accounts and flexi FD)', 'open_bank'], ['open_cc', 'CC / OD used', 'open_cc'], ['open_money', 'Total (cash + bank − CC used)', 'open_money', 'tot'],
      ['sec_acc', 'Accrued accounts', null, 'sec'], ['revenue', 'Revenue', 'revenue'], ['tvc', 'TVC = VC', 'tvc'], ['gp', 'Gross profit', 'gp', 'tot'], ['gpp', 'Gross profit %', 'gpp', 'pct'], ['fc', 'Fixed cost', 'fc'], ['np', 'Net profit margin (before interest)', 'np', 'tot'], ['npp', 'Net profit margin %', 'npp', 'pct'], ['bep', 'Break-even point', 'bep'], ['interest', 'Interest and loan charges', 'interest'], ['other_income', 'Other income', 'other_income'], ['pbt', 'Profit before tax', 'pbt', 'tot'],
      ['ap', 'Account payable', 'ap'], ['ar', 'Account receivable', 'ar'], ['inv', 'Inventory', 'inv'], ['wc', 'Working capital (receivable + inventory − payable)', 'wc', 'tot'],
      ['sec_in', 'Actual cash flow · cash inflow', null, 'sec'], ['i_adv', 'Advances', 'i_adv'], ['i_sales', 'Sales (cash)', 'i_sales'], ['i_debts', 'Debts received', 'i_debts'], ['i_loans', 'Loans', 'i_loans'], ['i_cap', 'Capital and investments', 'i_cap'], ['i_oth', 'Other receipts', 'i_oth'], ['cash_in', 'Total cash inflow', 'cash_in', 'tot'],
      ['sec_out', 'Cash outflow', null, 'sec'], ['o_fc', 'Fixed cost (salaries, statutory, expenses)', 'o_fc'], ['o_tvc', 'TVC (supplier payments)', 'o_tvc'], ['o_int', 'Interest', 'o_int'], ['o_loan', 'Loan repayments', 'o_loan'], ['o_capex', 'Capital expenditure', 'o_capex'], ['o_inv', 'Investments', 'o_inv'], ['o_ref', 'Refunds to customers', 'o_ref'], ['cash_out', 'Total cash outflow', 'cash_out', 'tot'], ['ncf', 'Net cash flow', 'ncf', 'tot'],
      ['sec_close', 'Closing balance', null, 'sec'], ['close_cash', 'Cash', 'close_cash'], ['close_bank', 'Bank (current accounts and flexi FD)', 'close_bank'], ['close_cc', 'CC / OD used', 'close_cc'], ['close_money', 'Total (cash + bank − CC used)', 'close_money', 'tot']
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
      return a + ((OUT[x.flow] || 'Salaries, statutory and expenses (fixed cost)') === line ? +x.cash_out : 0);
    }, 0);
    const flows = JSON.parse(r.flows);
    const inLines = ['Advances from customers', 'Cash sales', 'Debts received', 'Loans taken', 'Capital and investments', 'Other receipts'];
    const outLines = ['Salaries, statutory and expenses (fixed cost)', 'Suppliers (TVC)', 'Interest', 'Loan repayments', 'Capital expenditure', 'Investments', 'Refunds to customers'];
    const wsum = (w, dir) => (dir === 'in' ? inLines : outLines).reduce((a, l) => a + wkv(w, dir, l), 0);
    const pin = p.cash_in === undefined || p.cash_in === '' || p.cash_in === null ? null : +p.cash_in * 1e5;
    const pout = p.cash_out === undefined || p.cash_out === '' || p.cash_out === null ? null : +p.cash_out * 1e5;
    const rows = [];
    let run = r.open_money;
    const wopen = [], wclose = [];
    [1, 2, 3, 4].forEach((w) => { wopen.push(run); run += wsum(w, 'in') - wsum(w, 'out'); wclose.push(run); });
    rows.push({ line: 'open', label: 'Opening balance (cash + bank − CC used)', kind: 'tot', plan: null, actual: L(r.open_money), w: wopen });
    rows.push({ line: 'sec_in', label: 'Cash inflow', kind: 'sec' });
    inLines.forEach((l, i) => rows.push({ line: 'in' + i, label: l, plan: null, actual: L(flows['in:' + l] || 0), w: [1, 2, 3, 4].map((w) => wkv(w, 'in', l)) }));
    rows.push({ line: 'cash_in', label: 'Total cash inflow', kind: 'tot', plan: L(pin), actual: L(r.cash_in), w: [1, 2, 3, 4].map((w) => wsum(w, 'in')) });
    rows.push({ line: 'sec_out', label: 'Cash outflow', kind: 'sec' });
    outLines.forEach((l, i) => rows.push({ line: 'out' + i, label: l, plan: null, actual: L(flows['out:' + l] || 0), w: [1, 2, 3, 4].map((w) => wkv(w, 'out', l)) }));
    rows.push({ line: 'cash_out', label: 'Total cash outflow', kind: 'tot', plan: L(pout), actual: L(r.cash_out), w: [1, 2, 3, 4].map((w) => wsum(w, 'out')) });
    rows.push({ line: 'ncf', label: 'Net cash flow', kind: 'tot', plan: pin !== null && pout !== null ? L(pin - pout) : null, actual: L(r.cash_in - r.cash_out), w: [1, 2, 3, 4].map((w) => wsum(w, 'in') - wsum(w, 'out')) });
    rows.push({ line: 'close', label: 'Closing balance (cash + bank − CC used)', kind: 'tot', plan: null, actual: L(r.close_money), w: wclose });
    rows.push({ line: 'close_cc', label: 'of which CC / OD used', plan: null, actual: L(r.close_cc), w: [null, null, null, null] });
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
      ['Suppliers', 'Supplier payments (material, job work)', 'Variable'],
      ['Employees', 'Payments to employees', 'Fixed'],
      ['Statutory and other liabilities', 'Statutory dues, salaries and other payables', 'Fixed'],
      ['Expenses paid directly', 'Expenses paid directly from bank', 'Fixed'],
      ['Other', 'Other payments', 'Fixed'],
      ['Interest', 'Interest', 'Finance'],
      ['Loans', 'Loan repayments', 'Finance'],
      ['Capital expenditure', 'Capital expenditure', 'Capital'],
      ['Investments', 'Investments made', 'Capital']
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

dash.calc('gpp', {
  inputs: ['props'],
  title: 'G.P. by product line',
  description: 'Revenue, variable cost and gross profit for each business property, closed months, in rupees lakh.',
  fn: (props) => {
    const L = (v) => Math.round(v / 1e4) / 10;
    const r1 = (v) => Math.round(v * 10) / 10;
    const skip = ['(blank)', 'Others', 'Corporate'];
    const m = new Map();
    props.filter((r) => !skip.includes(r.property)).forEach((r) => {
      const o = m.get(r.property) || { p: r.property, rev: 0, vc: 0 };
      o.rev += +r.revenue; o.vc += +r.tvc; m.set(r.property, o);
    });
    const L2 = [...m.values()].filter((o) => Math.abs(o.rev) > 1e5);
    const tr = L2.reduce((a, o) => a + o.rev, 0), tg = L2.reduce((a, o) => a + o.rev - o.vc, 0), tv = L2.reduce((a, o) => a + o.vc, 0);
    const rows = L2.sort((a, b) => b.rev - a.rev).map((o) => ({ line: o.p, label: o.p, kind: '', rev_l: L(o.rev), rev_share: r1(o.rev / tr * 100), vc_l: L(o.vc), vc_pct: r1(o.vc / o.rev * 100), gp_pct: r1((o.rev - o.vc) / o.rev * 100), gp_l: L(o.rev - o.vc), gp_share: r1((o.rev - o.vc) / tg * 100) }));
    rows.push({ line: 'TOTAL', label: 'Total', kind: 'tot', rev_l: L(tr), rev_share: 100, vc_l: L(tv), vc_pct: r1(tv / tr * 100), gp_pct: r1(tg / tr * 100), gp_l: L(tg), gp_share: 100 });
    return rows;
  }
});

dash.calc('gpc', {
  inputs: ['items'],
  title: 'Sales by client type',
  description: 'Invoiced sales by customer group for the closed months, in rupees lakh.',
  fn: (items) => {
    const L = (v) => Math.round(v / 1e4) / 10;
    const m = new Map();
    items.forEach((r) => { const k = r.customer_group || 'Not set'; const o = m.get(k) || { label: k, amt: 0, inv: 0 }; o.amt += +r.amount; o.inv += +r.invoices; m.set(k, o); });
    const t = [...m.values()].reduce((a, o) => a + o.amt, 0);
    return [...m.values()].sort((a, b) => b.amt - a.amt).map((o) => ({ label: o.label, rev_l: L(o.amt), rev_share: Math.round(o.amt / t * 1000) / 10, invoices: o.inv }));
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

dash.calc('bepl', {
  inputs: ['props', 'items'],
  title: 'Break-even by product line',
  description: 'Per business property: sales, variable cost %, GP %, direct fixed cost, a sales-based share of overheads, BEP sales, margin of safety and BEP in units, closed months.',
  fn: (props, items) => {
    const L = (v) => (v === null || isNaN(v) ? null : Math.round(v / 1e4) / 10);
    const r1 = (v) => (v === null || isNaN(v) ? null : Math.round(v * 10) / 10);
    const skip = ['(blank)', 'Others', 'Corporate'];
    const m = new Map();
    let overhead = 0, otherRev = 0;
    props.forEach((r) => {
      const R = +r.revenue, T = +r.tvc, F = +r.fixed_cost;
      if (skip.includes(r.property) || !['Machine Tools Division', 'Components Division'].includes(r.division)) { overhead += T + F; otherRev += R; return; }
      const o = m.get(r.property) || { p: r.property, rev: 0, vc: 0, dfc: 0 };
      o.rev += R; o.vc += T; o.dfc += F; m.set(r.property, o);
    });
    const lines = [...m.values()].filter((o) => o.rev > 1e5);
    lines.forEach((o) => { if (o.rev <= 0) overhead += o.vc + o.dfc; });
    const tr = lines.reduce((a, o) => a + o.rev, 0);
    const out = lines.sort((a, b) => b.rev - a.rev).map((o) => {
      const gpp = (o.rev - o.vc) / o.rev;
      const oh = overhead * o.rev / tr;
      const fc = o.dfc + oh;
      const bep = gpp > 0 ? fc / gpp : null;
      const it = items.filter((x) => x.property === o.p);
      const qty = it.reduce((a, x) => a + (+x.qty), 0), amt = it.reduce((a, x) => a + (+x.amount), 0);
      const price = qty ? amt / qty : null;
      return { line: o.p, label: o.p, kind: '', sales_l: L(o.rev), vc_pct: r1(o.vc / o.rev * 100), gp_pct: r1(gpp * 100), direct_fc_l: L(o.dfc), oh_l: L(oh), fc_l: L(fc), bep_l: L(bep), mos_pct: bep === null ? null : r1((o.rev - bep) / o.rev * 100), units: qty ? Math.round(qty) : null, price_l: price ? Math.round(price / 1e3) / 100 : null, bep_units: bep !== null && price ? Math.round(bep / price) : null };
    });
    const tv = lines.reduce((a, o) => a + o.vc, 0), td = lines.reduce((a, o) => a + o.dfc, 0);
    const gpp = (tr - tv) / tr, fc = td + overhead, bep = fc / gpp;
    out.push({ line: 'Company', label: 'Company (current mix)', kind: 'tot', sales_l: L(tr), vc_pct: r1(tv / tr * 100), gp_pct: r1(gpp * 100), direct_fc_l: L(td), oh_l: L(overhead), fc_l: L(fc), bep_l: L(bep), mos_pct: r1((tr - bep) / tr * 100), units: null, price_l: null, bep_units: null });
    return out;
  }
});

const fwDivRows = (props, divled) => (Array.isArray(divled) && divled.length ? divled.map((r) => ({ division: r.division, revenue: r.cls === 'Revenue' ? +r.amount : 0, tvc: r.cls === 'TVC' ? +r.amount : 0, fixed_cost: r.cls === 'Fixed cost' ? +r.amount : 0 })) : props);

dash.calc('bepd', {
  inputs: ['props', 'mon', 'divled'],
  title: 'Break-even by division',
  description: 'Machine Tools Division, Components Division and the two combined, closed months. Each division carries its own tagged costs plus a sales-based share of costs booked with no division, to Corporate or to Common (tools and consumables). Rupees lakh.',
  fn: (props0, mon, divled) => {
    const props = fwDivRows(props0, divled);
    const L = (v) => (v === null || isNaN(v) ? null : Math.round(v / 1e4) / 10);
    const r1 = (v) => (v === null || isNaN(v) ? null : Math.round(v * 10) / 10);
    const n = mon.length || 1;
    const DIV = [['Machine Tools Division', 'Machine Tools'], ['Components Division', 'Components']];
    const own = {}; DIV.forEach(([k]) => { own[k] = { rev: 0, vc: 0, fc: 0 }; });
    const sh = new Map();
    props.forEach((r) => {
      const R = +r.revenue, T = +r.tvc, F = +r.fixed_cost;
      if (own[r.division]) { const o = own[r.division]; o.rev += R; o.vc += T; o.fc += F; return; }
      const k = r.division === '(blank)' ? 'No division tagged' : r.division;
      const o = sh.get(k) || { label: k, rev: 0, vc: 0, fc: 0 }; o.rev += R; o.vc += T; o.fc += F; sh.set(k, o);
    });
    const S = [...sh.values()].reduce((a, o) => ({ rev: a.rev + o.rev, vc: a.vc + o.vc, fc: a.fc + o.fc }), { rev: 0, vc: 0, fc: 0 });
    const tr = DIV.reduce((a, [k]) => a + own[k].rev, 0);
    const row = (line, label, kind, o, share) => {
      const rev = o.rev + S.rev * share, vc = o.vc + S.vc * share, fc = o.fc + S.fc * share;
      const gp = rev - vc, gpp = rev > 0 ? gp / rev : null;
      const bep = gpp && gpp > 0 ? fc / gpp : null;
      const ogpp = o.rev > 0 ? (o.rev - o.vc) / o.rev : null;
      const obep = ogpp && ogpp > 0 ? o.fc / ogpp : null;
      return { line, label, kind, share_pct: r1(share * 100), sales_l: L(rev), vc_l: L(vc), vc_pct: rev ? r1(vc / rev * 100) : null, gp_l: L(gp), gp_pct: gpp === null ? null : r1(gpp * 100), own_fc_l: L(o.fc), sh_fc_l: L(S.fc * share), fc_l: L(fc), bep_l: L(bep), own_bep_m_l: L(obep === null ? null : obep / n), bep_m_l: L(bep === null ? null : bep / n), sales_m_l: L(rev / n), mos_pct: bep === null || rev <= 0 ? null : r1((rev - bep) / rev * 100), months: n };
    };
    const out = DIV.map(([k, label]) => row(k, label, '', own[k], tr ? own[k].rev / tr : 0));
    const all = DIV.reduce((a, [k]) => ({ rev: a.rev + own[k].rev, vc: a.vc + own[k].vc, fc: a.fc + own[k].fc }), { rev: 0, vc: 0, fc: 0 });
    out.push(row('Combined', 'Combined (PMT)', 'tot', all, 1));
    return out;
  }
});

dash.calc('bepd_sh', {
  inputs: ['props', 'divled'],
  title: 'Common cost shared between the divisions',
  description: 'Sales and costs booked with no division, to Corporate or to Common, closed months, and how much of each goes to each division by share of sales. Rupees lakh.',
  fn: (props0, divled) => {
    const props = fwDivRows(props0, divled);
    const L = (v) => Math.round(v / 1e4) / 10 || 0;
    const DIV = ['Machine Tools Division', 'Components Division'];
    const tr = props.filter((r) => DIV.includes(r.division)).reduce((a, r) => a + (+r.revenue), 0);
    const mt = props.filter((r) => r.division === DIV[0]).reduce((a, r) => a + (+r.revenue), 0) / (tr || 1);
    const m = new Map();
    props.filter((r) => !DIV.includes(r.division)).forEach((r) => {
      const k = r.division === '(blank)' ? 'No division tagged' : r.division;
      const o = m.get(k) || { rev: 0, vc: 0, fc: 0 }; o.rev += +r.revenue; o.vc += +r.tvc; o.fc += +r.fixed_cost; m.set(k, o);
    });
    const out = [];
    let t = { rev: 0, vc: 0, fc: 0 };
    [...m.entries()].sort((a, b) => (b[1].vc + b[1].fc) - (a[1].vc + a[1].fc)).forEach(([k, o]) => {
      t = { rev: t.rev + o.rev, vc: t.vc + o.vc, fc: t.fc + o.fc };
      out.push({ line: k, label: k, kind: '', rev_l: L(o.rev), vc_l: L(o.vc), fc_l: L(o.fc), mt_l: L((o.vc + o.fc) * mt), comp_l: L((o.vc + o.fc) * (1 - mt)) });
    });
    out.push({ line: 'TOTAL', label: 'Total common', kind: 'tot', rev_l: L(t.rev), vc_l: L(t.vc), fc_l: L(t.fc), mt_l: L((t.vc + t.fc) * mt), comp_l: L((t.vc + t.fc) * (1 - mt)) });
    return out;
  }
});

dash.calc('bepd_led', {
  inputs: ['divled'],
  title: 'Ledger by ledger split between the divisions',
  description: 'Each sales and cost ledger for the closed months: the amount tagged to Machine Tools, to Components and to neither (no division, Corporate or Common), and how the untagged part is shared by share of sales. Rupees lakh.',
  fn: (divled) => {
    const L = (v) => Math.round(v / 1e4) / 10 || 0;
    const D = Array.isArray(divled) ? divled : [];
    const MT = 'Machine Tools Division', CO = 'Components Division';
    const salesOf = (d) => D.filter((r) => r.cls === 'Revenue' && r.division === d).reduce((a, r) => a + (+r.amount), 0);
    const sm = salesOf(MT), sc = salesOf(CO), sh = sm + sc ? sm / (sm + sc) : 0;
    const m = new Map();
    D.forEach((r) => {
      const k = r.cls + '|' + r.account;
      const o = m.get(k) || { cls: r.cls, acc: r.account, mt: 0, co: 0, cm: 0 };
      const a = +r.amount;
      if (r.division === MT) o.mt += a; else if (r.division === CO) o.co += a; else o.cm += a;
      m.set(k, o);
    });
    const out = [];
    [['Revenue', 'Sales'], ['TVC', 'Variable cost'], ['Fixed cost', 'Fixed cost']].forEach(([cls, name]) => {
      const rows = [...m.values()].filter((o) => o.cls === cls && (Math.abs(o.mt) + Math.abs(o.co) + Math.abs(o.cm)) >= 500);
      rows.sort((a, b) => Math.abs(b.mt + b.co + b.cm) - Math.abs(a.mt + a.co + a.cm));
      const t = { mt: 0, co: 0, cm: 0 };
      out.push({ line: 'h_' + cls, label: name, kind: 'sec', cls });
      rows.forEach((o) => {
        t.mt += o.mt; t.co += o.co; t.cm += o.cm;
        const tot = o.mt + o.co + o.cm;
        out.push({ line: cls + '|' + o.acc, label: o.acc.replace(/ - PMTPL$/, ''), kind: '', cls, mt_tag_l: L(o.mt), co_tag_l: L(o.co), cm_l: L(o.cm), tot_l: L(tot), cm_mt_l: L(o.cm * sh), cm_co_l: L(o.cm * (1 - sh)), mt_l: L(o.mt + o.cm * sh), co_l: L(o.co + o.cm * (1 - sh)), untag_pct: tot ? Math.round(o.cm / tot * 100) : null });
      });
      out.push({ line: 't_' + cls, label: 'Total ' + name.toLowerCase(), kind: 'tot', cls, mt_tag_l: L(t.mt), co_tag_l: L(t.co), cm_l: L(t.cm), tot_l: L(t.mt + t.co + t.cm), cm_mt_l: L(t.cm * sh), cm_co_l: L(t.cm * (1 - sh)), mt_l: L(t.mt + t.cm * sh), co_l: L(t.co + t.cm * (1 - sh)), untag_pct: (t.mt + t.co + t.cm) ? Math.round(t.cm / (t.mt + t.co + t.cm) * 100) : null });
    });
    out.share_mt = sh;
    return out.map((r) => Object.assign(r, { share_mt_pct: Math.round(sh * 1000) / 10 }));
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

dash.calc('ce_assets', {
  inputs: ['mon'],
  title: 'Capital employed, asset side',
  description: 'Closing balances at the last closed month end, in rupees lakh.',
  fn: (mon) => {
    if (!mon.length) return [];
    const l = mon[mon.length - 1];
    const L = (v) => Math.round(v / 1e4) / 10;
    return [
      { line: 'fa', label: 'Net block (fixed assets)', amt_l: L(l.fa) }, { line: 'invest', label: 'Investments', amt_l: L(l.invest) }, { line: 'inv', label: 'Inventory', amt_l: L(l.inv) },
      { line: 'ar', label: 'Sundry debtors', amt_l: L(l.ar) }, { line: 'cash', label: 'Cash and bank', amt_l: L(l.close_cash + l.close_bank) }, { line: 'oca', label: 'Loans, advances and other current assets', amt_l: L(l.oca) },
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
    const st = l.debt - l.lt_debt;
    return [
      { line: 'sc', label: 'Share capital', amt_l: L(l.share_cap) }, { line: 'res', label: 'Reserves and surplus', amt_l: L(l.reserves) }, { line: 'ytd', label: 'Profit this year so far', amt_l: L(l.ytd_profit) },
      { line: 'ltd', label: 'Term loans (long-term)', amt_l: L(l.lt_debt) }, { line: 'std', label: 'Short-term loans, CC and OD', amt_l: L(st) }, { line: 'lto', label: 'Other long-term liabilities and deferred tax', amt_l: L(l.lt_other) },
      { line: 'ce', label: 'Capital employed, closing', amt_l: L(l.equity + l.debt + l.lt_other), kind: 'tot' }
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
