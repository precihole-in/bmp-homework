window.FWX = (() => {
  const IN = ['Advances', 'Cash sales', 'Debts received', 'Loans', 'Capital', 'Investments'];
  const ALL = ['Advances', 'Cash sales', 'Debts received', 'Suppliers', 'Employees', 'Loans', 'Interest', 'Capital expenditure', 'Investments', 'Capital', 'Statutory and other liabilities', 'Expenses paid directly', 'Other receipts', 'Other'];
  const FLOWS = {
    adv: [['Advances'], 'in'], sales: [['Cash sales'], 'in'], debts: [['Debts received'], 'in'], loans: [['Loans'], 'in'], cap: [['Capital', 'Investments'], 'in'],
    oth_in: [ALL.filter((f) => !IN.includes(f)), 'in'],
    fc: [['Employees', 'Statutory and other liabilities', 'Expenses paid directly', 'Other', 'Other receipts'], 'out'], tvc: [['Suppliers'], 'out'], int: [['Interest'], 'out'],
    loan_out: [['Loans'], 'out'], capex: [['Capital expenditure'], 'out'], inv: [['Investments', 'Capital'], 'out'], ref: [['Advances', 'Cash sales', 'Debts received'], 'out']
  };
  const flowOf = (k) => (k.startsWith('raw:') ? [[k.slice(4)], 'out'] : FLOWS[k]);
  const BUCKETS = { cash: 'cash', bank: 'bank', cc: 'cc', money: 'cash,bank,cc', ar: '15', ap: '25', inv: '14', fa: '11', invest: '12', oca: '13,17', ocl: '24,Cu' };
  const NEG = ['ap', 'cc', 'ocl'];
  const rowsBy = (d, k) => d.data.filter((r) => r.k === k);
  const pack = (d, neg, extra) => {
    if (d.status === 'loading' || d.refreshing) return { status: 'loading' };
    if (d.status !== 'ok') return { status: d.status, message: d.message };
    const n = (r) => ({ name: r.name, amount: +r.amount, n: +r.n });
    const entries = rowsBy(d, 'entry').map((r) => ({ date: r.posting_date, vtype: r.voucher_type, vno: r.voucher_no, account: r.name, party: r.party, remarks: r.remarks, amount: +r.amount }));
    return { status: 'ok', accounts: rowsBy(d, 'acct').map(n), parties: rowsBy(d, 'party').map(n).filter((r) => r.name !== '(no party)'), entries, more: entries.length >= 200, neg, ...extra };
  };
  return {
    cfm: { open: 'open_money', in0: 'i_adv', in1: 'i_sales', in2: 'i_debts', in3: 'i_loans', in4: 'i_cap', in5: 'i_oth', out0: 'o_fc', out1: 'o_tvc', out2: 'o_int', out3: 'o_loan', out4: 'o_capex', out5: 'o_inv', out6: 'o_ref', close: 'close_money', close_cc: 'close_cc', cash_in: 'cash_in', cash_out: 'cash_out', ncf: 'ncf' },
    cfv: { Suppliers: 'raw:Suppliers', Employees: 'raw:Employees', 'Statutory and other liabilities': 'raw:Statutory and other liabilities', 'Expenses paid directly': 'raw:Expenses paid directly', Other: 'raw:Other', Interest: 'raw:Interest', Loans: 'raw:Loans', 'Capital expenditure': 'raw:Capital expenditure', Investments: 'raw:Investments' },
    params: (s) => {
      if (s.kind === 'pl') return { d_cls: s.cls, d_head: s.head || '', d_from: s.from, d_to: s.to };
      if (s.kind === 'cash') { const f = flowOf(s.flow); return f ? { d_flow: f[0].join(','), d_dir: f[1], d_from: s.from, d_to: s.to } : {}; }
      if (s.kind === 'bal') return { d_bucket: BUCKETS[s.bucket] || '', d_to: s.open ? (() => { const t = new Date(s.from + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); })() : s.to };
      return {};
    },
    ledger: (s) => {
      if (s.kind === 'pl') return pack(dash.data('led_pl'), false);
      if (s.kind === 'cash') return pack(dash.data('led_cash'), false, { note: 'Money ' + (flowOf(s.flow) || [[], ''])[1] + ', by the account on the other side of each bank or cash voucher.' });
      if (s.kind === 'bal') return pack(dash.data('led_bal'), NEG.includes(s.bucket), { note: 'Closing balance of each account' + (s.bucket === 'ar' || s.bucket === 'ap' ? ', and of each party,' : '') + ' on ' + (s.open ? 'the day before ' + s.from : s.to) + '.', partyTitle: s.bucket === 'ar' ? 'By customer' : s.bucket === 'ap' ? 'By supplier' : 'By party' });
      return null;
    },
    cashSeries: (s, ms) => {
      const d = dash.data('cashw');
      const f = flowOf(s.flow);
      if (d.status !== 'ok' || !f) return null;
      const out = {};
      ms.forEach((m) => { out[m] = d.data.filter((r) => r.month === m && f[0].includes(r.flow)).reduce((a, r) => a + (+(f[1] === 'in' ? r.cash_in : r.cash_out)), 0); });
      return out;
    }
  };
})();
