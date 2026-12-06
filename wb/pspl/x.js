window.FWX = (() => {
  const KEYS = ['apr_2026', 'may_2026', 'jun_2026', 'jul_2026', 'aug_2026', 'sep_2026', 'oct_2026', 'nov_2026', 'dec_2026', 'jan_2027', 'feb_2027', 'mar_2027'];
  const ym = (k) => k.slice(4) + '-' + String(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(k.slice(0, 3)) + 1).padStart(2, '0');
  const keyOf = (m) => KEYS.find((k) => ym(k) === m);
  const HEADS = [
    ['Non- operating Income Group', 'Other income', 'Other income'], ['Sales-Export Group', 'Revenue', 'Export sales'], ['Sales - Domestic Group', 'Revenue', 'Domestic sales'], ['Sales Discounts Group', 'Revenue', 'Sales discounts'], ['Income Group', 'Revenue', 'Other operating income'],
    ['Financial Expenses Group', 'Interest', null], ['Depreciation Manufacturing Group', 'Fixed cost', 'Depreciation'], ['Lease Rent Group', 'Fixed cost', 'Lease rent'],
    ['Material Consumption Group', 'TVC', 'Material consumption'], ['Outside Labour Group', 'TVC', 'Outside labour (job work)'], ['Internal labour Group', 'TVC', 'Internal labour'], ['Factory Over Heads Group', 'TVC', 'Factory overheads'],
    ['Other Direct/Manufacturing cost Group', 'TVC', 'Other manufacturing cost'], ['Direct Expense/Manufacturing Expenses Group', 'TVC', 'Other manufacturing cost'], ['Purchase Expenses Group', 'TVC', 'Purchase expenses (freight, clearing)'],
    ['Tax Expenses Group', 'TVC', 'Duties and taxes on purchase'], ['Direct Expenses Group', 'TVC', 'Other direct expenses'], ['Salary - Direct cost Group', 'TVC', 'Direct salaries (factory)'],
    ['Depreciations Group', 'Fixed cost', 'Depreciation'], ['Director Remuneration Finance Group', 'Fixed cost', 'Director remuneration'], ['Director Remuneration Manufacturing Group', 'Fixed cost', 'Director remuneration'],
    ['Incentive Expenses Group', 'Fixed cost', 'Incentives'], ['Provident Fund/ESIC - Employer Contribution Group', 'Fixed cost', 'PF and ESIC'], ['Salary - Marketing Group', 'Fixed cost', 'Marketing salaries'],
    ['Employee Benefit Expenses Group', 'Fixed cost', 'Salaries (admin and other)'], ['Conveyance/Motor Vehicle Expenses Group', 'Fixed cost', 'Conveyance and vehicles'], ['Insurance Group', 'Fixed cost', 'Insurance'],
    ['Legal & Professional Fees Group', 'Fixed cost', 'Legal and professional fees'], ['Maintenance & Repairs Group', 'Fixed cost', 'Repairs and maintenance'], ['Property Expenses Group', 'Fixed cost', 'Property expenses'],
    ['Utilities Group', 'Fixed cost', 'Utilities'], ['Welfare Expenses Group', 'Fixed cost', 'Staff welfare'], ['Administration Expenses Group', 'Fixed cost', 'Office and other admin'], ['Marketing Expenses', 'Fixed cost', 'Marketing'],
    ['Commission on Sale (Foreign) Group', 'Fixed cost', 'Commission on sale'], ['Commission on Sale (Local) Group', 'Fixed cost', 'Commission on sale'], ['Transport & Octroi on Sale Group', 'Fixed cost', 'Freight on sale'],
    ['Travel & Entertainment Group', 'Fixed cost', 'Travel and entertainment'], ['Selling Expenses Group', 'Fixed cost', 'Other selling expenses'], ['Expenses Group', 'Fixed cost', 'Other indirect expenses']
  ];
  const ancMap = (rows) => { const p = new Map(rows.filter((r) => r.account).map((r) => [r.account, r.parent_account || ''])); return (a) => { const o = []; let x = p.get(a); let n = 0; while (x && n < 25) { o.push(x.replace(/ - PSPL$/, '')); x = p.get(x); n++; } return o; }; };
  const plAccounts = (cls, head) => {
    const d = dash.data('pl');
    if (d.status !== 'ok') return null;
    const anc = ancMap(d.data);
    return d.data.filter((r) => r.account && !r.is_group && r.parent_account).map((r) => {
      const A = anc(r.account);
      const h = HEADS.find(([g]) => A.includes(g));
      if (!h) return null;
      const hd = h[2] || (A.includes('Loan Processing Fees Group') ? 'Loan processing fees' : A.includes('Interest Paid Group') ? 'Loan interest' : 'Bank and finance charges');
      return h[1] === cls && (!head || hd === head) ? r : null;
    }).filter(Boolean);
  };
  const BAL = {
    cash: ['Petty Cash Group'], bank: ['Bank Accounts Group'], cc: ['Bank OD A/c'], money: ['Cash & Cash Equivalents Group', 'Bank OD A/c'], ar: ['Trade Receivables Group'], ap: ['Accounts Payable Group'],
    inv: ['Stock in Hand Group - PSPL'], fa: ['Fixed Assets Group'], invest: ['Non-Current Investment Group', 'Current Investment Group', 'Investments Group', 'Bank Fixed Deposits Group'],
    oca: ['Loans and Advances (Assets) Groups', 'Tax Assets Group', 'Securities and Deposits Group', 'Temporary Accounts'], ocl: ['Accruals & Deferred Income Group', 'Other Current Liability Group', 'Short Term Provision Group', 'Stock Liabilities Group']
  };
  const NEG = ['ap', 'cc', 'ocl'];
  const PE = { debts: ['Receive', 'Customer'], tvc: ['Pay', 'Supplier'], emp: ['Pay', 'Employee'] };
  const st = (d) => (d.status === 'loading' || d.refreshing ? 'loading' : d.status);
  return {
    cfm: { open: 'open_money', in0: 'i_debts', in1: 'i_oth', out0: 'o_tvc', out1: 'o_emp', out2: 'o_fc', close: 'close_money', close_cc: 'close_cc', cash_in: 'cash_in', cash_out: 'cash_out', ncf: 'ncf' },
    cfv: { Suppliers: 'tvc', Employees: 'emp' },
    params: (s) => {
      if (s.kind === 'pl') {
        const acc = plAccounts(s.cls, s.head) || [];
        const inc = s.cls === 'Revenue' || s.cls === 'Other income';
        return { d_accts: acc.map((r) => r.account).join(','), d_from: s.from, d_to: s.to, d_order: inc ? 'credit desc' : 'debit desc', d_gorder: inc ? 'sum_credit desc' : 'sum_debit desc' };
      }
      if (s.kind === 'cash' && PE[s.flow]) return { d_ptype: PE[s.flow][0], d_pparty: PE[s.flow][1], d_from: s.from, d_to: s.to };
      return {};
    },
    ledger: (s) => {
      if (s.kind === 'pl') {
        const acc = plAccounts(s.cls, s.head);
        if (!acc) return { status: 'loading' };
        const ks = (s.months || []).map(keyOf).filter(Boolean);
        const weekly = /^w/.test(s.col || '');
        const accounts = weekly ? [] : acc.map((r) => ({ name: r.account, amount: ks.reduce((a, k) => a + (+(r[k] || 0)), 0) })).filter((r) => Math.abs(r.amount) >= 1).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
        const gl = dash.data('led_gl'), gp = dash.data('led_party');
        if (st(gl) === 'loading') return { status: 'loading' };
        if (gl.status !== 'ok') return { status: gl.status, message: gl.message };
        const inc = s.cls === 'Revenue' || s.cls === 'Other income';
        const sign = (dr, cr) => (inc ? (+cr || 0) - (+dr || 0) : (+dr || 0) - (+cr || 0));
        const entries = gl.data.map((r) => ({ date: r.posting_date, vtype: r.voucher_type, vno: r.voucher_no, account: r.account, party: r.party || '(no party)', remarks: r.remarks, amount: sign(r.debit, r.credit) }));
        const parties = gp.status === 'ok' ? gp.data.filter((r) => r.group_value).map((r) => ({ name: r.group_value, amount: sign(r.sum_debit, r.sum_credit) })) : [];
        return { status: 'ok', accounts, parties, entries, more: entries.length >= 300, neg: false };
      }
      if (s.kind === 'cash') {
        if (!PE[s.flow]) return null;
        const e = dash.data('led_pe'), p = dash.data('led_pe_party');
        if (st(e) === 'loading') return { status: 'loading' };
        if (e.status !== 'ok') return { status: e.status, message: e.message };
        const entries = e.data.map((r) => ({ date: r.posting_date, vtype: (r.mode_of_payment || 'Payment Entry'), vno: r.name, account: r.reference_no ? 'Ref ' + r.reference_no : '', party: r.party_name, remarks: '', amount: +r.base_paid_amount || 0 }));
        const parties = p.status === 'ok' ? p.data.filter((r) => r.group_value).map((r) => ({ name: r.group_value, amount: +r.sum_base_paid_amount || 0 })) : [];
        return { status: 'ok', accounts: [], parties, entries, more: entries.length >= 300, neg: false, note: 'Payment entries in this period, biggest first.', partyTitle: PE[s.flow][1] === 'Customer' ? 'By customer' : PE[s.flow][1] === 'Supplier' ? 'By supplier' : 'By employee' };
      }
      if (s.kind === 'bal') {
        const d = dash.data('bs');
        if (st(d) === 'loading') return { status: 'loading' };
        if (d.status !== 'ok') return { status: d.status, message: d.message };
        const anc = ancMap(d.data);
        const groups = BAL[s.bucket] || [];
        const m = s.today ? null : s.months && s.months[s.months.length - 1];
        let idx = m ? KEYS.indexOf(keyOf(m)) : KEYS.findIndex((k) => ym(k) === new Date().toISOString().slice(0, 7));
        if (s.open && m) idx -= 1;
        const bal = (r) => { let v = +(r.opening_balance || 0); for (let j = 0; j <= idx; j++) v += +(r[KEYS[j]] || 0); return v; };
        const parents = new Set(d.data.map((r) => r.parent_account).filter(Boolean));
        const leaf = d.data.filter((r) => r.account && !parents.has(r.account) && groups.some((g) => r.account.replace(/ - PSPL$/, '') === g || anc(r.account).includes(g)));
        const sgn = s.bucket === 'money' ? (r) => (anc(r.account).includes('Bank OD A/c') || r.account.replace(/ - PSPL$/, '') === 'Bank OD A/c' ? -1 : 1) : () => 1;
        const accounts = leaf.map((r) => ({ name: r.account, amount: bal(r) * sgn(r) * (NEG.includes(s.bucket) ? -1 : 1) })).filter((r) => Math.abs(r.amount) >= 1).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
        let parties = [];
        if (s.bucket === 'ar') {
          const rv = dash.data('recv');
          if (rv.status === 'ok') { const mp = new Map(); rv.data.forEach((r) => mp.set(r.customer, (mp.get(r.customer) || 0) + (+r.amount))); parties = [...mp.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount); }
        }
        return { status: 'ok', accounts, parties, entries: [], neg: NEG.includes(s.bucket), note: 'Balance of each account ' + (s.open ? 'at the start of ' : 'at the end of ') + (m ? window.FW.label(m) : 'this month so far') + ', from the Balance Sheet report.' + (s.bucket === 'ar' ? ' Customers: unpaid invoices as of today.' : ''), partyTitle: 'By customer (unpaid invoices today)' };
      }
      return null;
    },
    cashSeries: (s, ms) => {
      const d = dash.data('cashw');
      const f = { debts: ['Debts received', 'cash_in'], tvc: ['Suppliers', 'cash_out'], emp: ['Employees', 'cash_out'] }[s.flow];
      if (d.status !== 'ok' || !f) return null;
      const out = {};
      ms.forEach((m) => { out[m] = d.data.filter((r) => r.month === m && r.flow === f[0]).reduce((a, r) => a + (+r[f[1]]), 0); });
      return out;
    }
  };
})();
