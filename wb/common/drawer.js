window.FWDR = (() => {
  const F = window.FW;
  const X = () => window.FWX;
  const QM = { Q1: ['04', '05', '06'], Q2: ['07', '08', '09'], Q3: ['10', '11', '12'], Q4: ['01', '02', '03'] };
  const monthEnd = (m) => { const [y, mm] = m.split('-').map(Number); return m + '-' + String(new Date(y, mm, 0).getDate()).padStart(2, '0'); };
  const dayBefore = (d) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
  const today = () => new Date().toISOString().slice(0, 10);
  const months = () => { const d = dash.data('mon'); return d.status === 'ok' ? d.data.map((r) => r.month) : []; };
  const L = (v) => (v === null || v === undefined || isNaN(v) ? '' : '₹' + F.fmtL(v / 1e5) + ' L');
  const pct = (v) => (v === null || v === undefined || !isFinite(v) ? '' : d3.format('.1f')(v) + '%');

  const range = (col, month) => {
    const ms = months();
    if (!ms.length) return null;
    const mk = (list, label) => ({ from: list[0] + '-01', to: monthEnd(list[list.length - 1]), months: list, rlabel: label });
    if (/^p\d{4}_\d{2}$/.test(col || '')) { const m = col.slice(1).replace('_', '-'); return mk([m], F.label(m)); }
    if (/^pQ\d$/.test(col || '')) { const q = col.slice(1); const l = ms.filter((m) => QM[q].includes(m.slice(5))); return l.length ? mk(l, q + ' FY 2026-27') : null; }
    if (/^w[1-4]$/.test(col || '') && month) {
      const w = +col[1], s = (w - 1) * 7 + 1, e = w < 4 ? w * 7 : +monthEnd(month).slice(8);
      return { from: month + '-' + String(s).padStart(2, '0'), to: month + '-' + String(e).padStart(2, '0'), months: [month], rlabel: 'Week ' + w + ' of ' + F.label(month) };
    }
    if (month) return mk([month], F.label(month));
    if (col === 'last6') { const l = ms.slice(-6); return mk(l, 'Last 6 closed months'); }
    if (col === 'last') { const m = ms[ms.length - 1]; return mk([m], F.label(m)); }
    return mk(ms, 'Apr 2026 to ' + F.label(ms[ms.length - 1]));
  };

  const FS = {
    revenue: ['pl', 'Revenue'], tvc: ['pl', 'TVC'], fc: ['pl', 'Fixed cost'], interest: ['pl', 'Interest'], other_income: ['pl', 'Other income'],
    ap: ['bal', 'ap'], ar: ['bal', 'ar'], inv: ['bal', 'inv'],
    open_cash: ['bal', 'cash', 'open'], open_bank: ['bal', 'bank', 'open'], open_cc: ['bal', 'cc', 'open'], open_money: ['bal', 'money', 'open'],
    close_cash: ['bal', 'cash'], close_bank: ['bal', 'bank'], close_cc: ['bal', 'cc'], close_money: ['bal', 'money'],
    i_adv: ['cash', 'adv'], i_sales: ['cash', 'sales'], i_debts: ['cash', 'debts'], i_loans: ['cash', 'loans'], i_cap: ['cash', 'cap'], i_oth: ['cash', 'oth_in'],
    o_fc: ['cash', 'fc'], o_emp: ['cash', 'emp'], o_tvc: ['cash', 'tvc'], o_int: ['cash', 'int'], o_loan: ['cash', 'loan_out'], o_capex: ['cash', 'capex'], o_inv: ['cash', 'inv'], o_ref: ['cash', 'ref']
  };
  const fromKey = (key, r, extra) => {
    const m = FS[key];
    if (!m) return { kind: 'info', concept: key, ...extra };
    if (m[0] === 'pl') return { kind: 'pl', cls: m[1], head: '', concept: key, ...extra };
    if (m[0] === 'cash') return { kind: 'cash', flow: m[1], concept: key, ...extra };
    return { kind: 'bal', bucket: m[1], open: m[2] === 'open', concept: m[1], ...extra };
  };
  const rowOf = (src, key) => { const d = dash.data(src); return d.status === 'ok' && Array.isArray(d.data) ? d.data.find((r) => String(r.line ?? r.bucket ?? r.customer ?? r.label ?? r.step) === key) : null; };

  const specFor = (src, key, col, shown) => {
    const row = rowOf(src, key) || {};
    const label = row.label || row.bucket || row.customer || key;
    const base = { src, key, col: col || '', label, shown };
    if (src === 'fs') { const r = range(col); return { ...fromKey(key, row, base), ...r, sheet: 'Financial Summary' }; }
    if (src === 'acc') {
      const r = range(col === 'plan' || col === 'var' ? '' : col, row.month);
      const s = fromKey(key, row, base);
      return { ...s, ...r, sheet: 'Accrued Accounts', kind: col === 'plan' || col === 'var' ? 'info' : s.kind };
    }
    if (src === 'cfm') {
      const r = range(col === 'plan' ? '' : col, row.month);
      const m = (X().cfm || {})[key];
      const s = m ? fromKey(m, row, base) : { kind: 'info', concept: key, ...base };
      return { ...s, ...r, sheet: 'Cash Flow' };
    }
    if (src === 'afv' || src === 'split') {
      if (String(key).startsWith('sec_')) return null;
      const r = range(src === 'split' ? '' : col);
      if (String(key).startsWith('tot_')) return { kind: 'pl', cls: key.slice(4), head: '', ...base, ...r, sheet: src === 'afv' ? 'Accrued FC & VC' : 'Break-even step 1', concept: 'head' };
      const [cls, head] = String(key).split('|');
      return { kind: 'pl', cls, head, ...base, ...r, sheet: src === 'afv' ? 'Accrued FC & VC' : 'Break-even step 1', concept: 'head' };
    }
    if (src === 'bud') { const r = range(col === 'bench' ? '' : col); return { kind: 'pl', cls: 'Fixed cost', head: key, ...base, ...r, sheet: 'Budgeting', concept: 'budget' }; }
    if (src === 'cuts') { const r = range('last6'); return { kind: 'pl', cls: 'Fixed cost', head: row.head || row.label || key, ...base, ...r, sheet: 'Cost Cutting', concept: 'cut' }; }
    if (src === 'cfv') {
      if (String(key).startsWith('tot_')) return { kind: 'info', concept: 'cfv_tot', ...base, ...range(col), sheet: 'Cash FC & VC' };
      const m = (X().cfv || {})[key];
      const r = range(col);
      return { ...(m ? { kind: 'cash', flow: m } : { kind: 'info' }), concept: 'cfv', ...base, ...r, sheet: 'Cash FC & VC' };
    }
    if (src === 'recb' || src === 'rect') return { kind: 'bal', bucket: 'ar', concept: 'ar', today: true, ...base, from: today(), to: today(), months: [], sheet: 'Receivables', rlabel: 'As of today' };
    if (src === 'ce_assets') { const r = range('last'); const map = { fa: 'fa', invest: 'invest', inv: 'inv', ar: 'ar', cash: 'money', oca: 'oca', ap: 'ap', ocl: 'ocl' }; return { ...(map[key] ? { kind: 'bal', bucket: map[key] } : { kind: 'info' }), concept: map[key] || 'ce', ...base, ...r, sheet: 'ROCE', rlabel: 'At ' + (r ? r.rlabel : '') + ' month end' }; }
    if (src === 'ytd') {
      const r = range('');
      const m = { revenue_l: 'revenue', np_l: 'np', gp_pct: 'gpp', bep_month_l: 'bep', wc_l: 'wc', ncf_l: 'ncf', roce_pct: 'roce', ebit_l: 'ebit', avg_ce_l: 'ce', ce_l: 'ce', inv_turns: 'turns', inv_turns_rm: 'turns', avg_inv_l: 'inv', period: 'period' }[key] || key;
      const s = m === 'revenue' ? { kind: 'pl', cls: 'Revenue', head: '' } : m === 'inv' ? { kind: 'bal', bucket: 'inv' } : { kind: 'info' };
      return { ...s, concept: m, ...base, label: shown && shown.label ? shown.label : key, ...r, sheet: 'Summary' };
    }
    const r = range('');
    return { kind: 'info', concept: src, ...base, ...r, sheet: { gpp: 'G.P. Sheet', gpc: 'G.P. Sheet', bepl: 'Break-even', bepw: 'Break-even', ce_funds: 'ROCE', roce_is: 'ROCE' }[src] || '' };
  };

  const EXPLAIN = {
    revenue: 'Revenue is the value of everything we sold and billed in this period, before any cost. It is the top line: every other number is measured against it.',
    tvc: 'TVC (total variable cost) is cost that moves with production: material, job work, direct labour and factory running cost. Sell more, and it grows; sell less, and it shrinks.',
    fc: 'Fixed cost is what we spend whether we sell or not: office salaries, rent, depreciation, admin and selling overheads. It is the bill that has to be paid every month.',
    gp: 'Gross profit is revenue minus variable cost. It is the money left after making the product, available to pay fixed cost and then to become profit.',
    gpp: 'Gross profit % is the share of every rupee of sales left after variable cost. At 40%, every ₹100 sold leaves ₹40 to pay fixed cost.',
    np: 'Net profit margin here is gross profit minus fixed cost, before interest and tax. It shows whether the business itself makes money.',
    npp: 'Net profit % is net profit as a share of sales. The BMP benchmark is 10%.',
    bep: 'The break-even point is the sales needed so that gross profit exactly pays fixed cost. Below it we lose money; every rupee above it adds profit at the GP %.',
    interest: 'Interest is what we pay lenders for the money we borrowed. It is kept apart from break-even because it depends on how we are financed, not on how we operate.',
    other_income: 'Other income is money not earned from selling our products, such as interest on deposits or mutual fund gains.',
    pbt: 'Profit before tax is everything earned minus everything spent, including interest, before income tax.',
    ap: 'Accounts payable is what we owe suppliers for goods and services already received. It is credit given to us.',
    ar: 'Accounts receivable is what customers owe us for goods already billed. Until it is collected, it is profit on paper but not cash in the bank.',
    inv: 'Inventory is money sitting on the shelf as raw material, work in progress and finished goods. It has been spent but not yet sold.',
    wc: 'Working capital = receivables + inventory − payables. It is the cash tied up in running the business day to day. Lower is better, as long as we can still deliver.',
    cash: 'Cash in hand at the end of the day.', bank: 'Balances in our bank accounts.',
    cc: 'The part of the cash-credit or overdraft limit we are using. It is borrowed money and costs interest.',
    money: 'Our usable money: cash plus bank, less the overdraft we are using.',
    adv: 'Advances are money customers paid before we delivered.', sales: 'Cash sales are money received on the same invoice.', debts: 'Money received from customers against invoices.',
    loans: 'Money borrowed and received in the bank.', cap: 'Capital put in, or money coming back from investments.', oth_in: 'Other money that came into the bank.',
    fc_out: 'Money paid out for salaries, statutory dues and expenses.', tvc_out: 'Money paid to suppliers for material and job work.',
    head: 'This is one cost head, built from the ledger accounts listed below.',
    budget: 'The benchmark is the monthly average of this cost so far this year. A month far above it deserves a question.',
    cut: 'Pick a realistic % to reduce, name one person accountable and a date. The saving goes straight to profit, because fixed cost does not depend on sales.',
    ncf: 'Net cash flow is money in minus money out. Profit and cash are different: a profitable month can still drain cash if customers have not paid.',
    roce: 'ROCE (return on capital employed) tells how many rupees of profit before interest every ₹100 of capital earns in a year. Compare it with the interest rate we pay: ROCE should be well above it.',
    ebit: 'EBIT is profit before interest and tax, the return the business earns on all the capital in it.',
    ce: 'Capital employed is the money working in the business: what we own less what suppliers and others fund for free. It is funded by owners and lenders.',
    turns: 'Inventory turns tell how many times a year the stock is sold and replaced. More turns means less money stuck on the shelf.',
    fa: 'Net block is machines, buildings and equipment, at cost less depreciation.', invest: 'Investments, mutual funds and fixed deposits.',
    oca: 'Advances, deposits, taxes to recover and other current assets.', ocl: 'Statutory dues, provisions and other short-term liabilities other than suppliers.',
    gpp_line: 'Gross profit by product line shows which products earn the most for every rupee sold.', bepl: 'Break-even by product line shows the sales each line needs to carry its share of fixed cost.',
    cfv: 'What actually left the bank for this kind of payment.', cfv_tot: 'Total cash paid out, grouped as fixed or variable.'
  };

  const seriesFor = (s) => {
    const ms = months();
    const out = {};
    if (s.kind === 'pl') {
      const h = dash.data('heads');
      if (h.status !== 'ok') return null;
      ms.forEach((m) => { out[m] = h.data.filter((r) => r.month === m && r.cls === s.cls && (!s.head || r.head === s.head)).reduce((a, r) => a + (+r.amount), 0); });
      return out;
    }
    if (s.kind === 'cash') return X().cashSeries ? X().cashSeries(s, ms) : null;
    if (s.kind === 'bal') {
      const mon = dash.data('mon');
      if (mon.status !== 'ok') return null;
      const f = { ar: 'ar', ap: 'ap', inv: 'inv', cash: 'close_cash', bank: 'close_bank', cc: 'close_cc', money: 'close_money', fa: 'fa', invest: 'invest', oca: 'oca', ocl: 'ocl' }[s.bucket];
      if (!f) return null;
      mon.data.forEach((r) => { out[r.month] = r[f]; });
      return out;
    }
    return null;
  };
  const revenueFor = (list) => { const h = dash.data('heads'); if (h.status !== 'ok') return null; return h.data.filter((r) => list.includes(r.month) && r.cls === 'Revenue').reduce((a, r) => a + (+r.amount), 0); };

  const insights = (s, ser) => {
    const out = [];
    if (!ser || !s.months) return out;
    const ms = months().filter((m) => ser[m] !== undefined);
    const val = s.kind === 'bal' ? ser[s.months[s.months.length - 1]] : s.months.reduce((a, m) => a + (ser[m] || 0), 0);
    if (s.kind !== 'bal' && s.from && s.to && /^w/.test(s.col || '')) return out;
    if (val === undefined || val === null) return out;
    if (s.kind === 'pl' || s.kind === 'cash') {
      const rev = revenueFor(s.months);
      if (rev && !(s.kind === 'pl' && s.cls === 'Revenue')) out.push(['Share of sales', pct(val / rev * 100), 'Of every ₹100 sold in this period, ₹' + d3.format('.1f')(val / rev * 100) + ' went here.']);
      const avg = ms.reduce((a, m) => a + ser[m], 0) / (ms.length || 1);
      if (s.months.length === 1) {
        const i = ms.indexOf(s.months[0]);
        if (i > 0) { const p = ser[ms[i - 1]]; out.push(['Against last month', (val >= p ? '+' : '') + pct(p ? (val - p) / Math.abs(p) * 100 : null), F.label(ms[i - 1]) + ' was ' + L(p) + '.']); }
        out.push(['Against monthly average', (val >= avg ? '+' : '') + pct(avg ? (val - avg) / Math.abs(avg) * 100 : null), 'Average month this year: ' + L(avg) + '.']);
      } else out.push(['Monthly average', L(val / s.months.length), 'Over ' + s.months.length + ' months.']);
      const hi = ms.reduce((a, m) => (ser[m] > ser[a] ? m : a), ms[0]), lo = ms.reduce((a, m) => (ser[m] < ser[a] ? m : a), ms[0]);
      if (ms.length > 1) out.push(['Highest and lowest', F.label(hi).slice(0, 3) + ' / ' + F.label(lo).slice(0, 3), 'Highest ' + L(ser[hi]) + ', lowest ' + L(ser[lo]) + '.']);
      const bench = { Revenue: null, TVC: 70, 'Fixed cost': 20 }[s.cls];
      if (s.kind === 'pl' && !s.head && bench && rev) out.push(['BMP benchmark', bench + '% of sales', val / rev * 100 > bench ? 'We are above the benchmark by ' + d3.format('.1f')(val / rev * 100 - bench) + ' points.' : 'We are within the benchmark.']);
    }
    if (s.kind === 'bal') {
      const first = ser[ms[0]], last = ser[ms[ms.length - 1]];
      if (ms.length > 1) out.push(['Change this year', (last >= first ? '+' : '') + L(last - first), F.label(ms[0]) + ' end: ' + L(first) + '.']);
      const h = dash.data('heads');
      if (h.status === 'ok' && ['ar', 'ap', 'inv'].includes(s.bucket)) {
        const rev = h.data.filter((r) => r.cls === 'Revenue' && ms.includes(r.month)).reduce((a, r) => a + (+r.amount), 0);
        const tvc = h.data.filter((r) => r.cls === 'TVC' && ms.includes(r.month)).reduce((a, r) => a + (+r.amount), 0);
        const days = ms.length * 30.4;
        const base = s.bucket === 'ar' ? rev : tvc;
        if (base > 0) out.push([s.bucket === 'ar' ? 'Days of sales' : s.bucket === 'ap' ? 'Days of purchases' : 'Days of stock', d3.format('.0f')(last / (base / days)) + ' days', s.bucket === 'ar' ? 'Customers take this long to pay, on average.' : s.bucket === 'ap' ? 'We take this long to pay suppliers, on average.' : 'Stock on hand would last this long at the current rate of use.']);
      }
    }
    return out;
  };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  const spark = (box, ser, sel) => {
    const ms = months().filter((m) => ser[m] !== undefined);
    if (ms.length < 2) return;
    const W = Math.max(260, box.clientWidth || 360), H = 110, m = { l: 6, r: 6, t: 12, b: 18 };
    const x = d3.scaleBand().domain(ms).range([m.l, W - m.r]).padding(0.2);
    const vals = ms.map((k) => ser[k]);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals))]).nice().range([H - m.b, m.t]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const tip = el('div', 'fw-tip'); tip.hidden = true; box.append(tip);
    ms.forEach((k) => {
      const v = ser[k];
      svg.append('rect').attr('x', x(k)).attr('width', x.bandwidth()).attr('y', Math.min(y(v), y(0))).attr('height', Math.abs(y(v) - y(0))).attr('rx', 3)
        .style('fill', (sel || []).includes(k) ? '#c9a227' : '#1f3a8a')
        .on('pointerenter pointermove', (ev) => { tip.textContent = F.label(k) + ': ' + L(v); tip.hidden = false; const [px, py] = d3.pointer(ev, box); tip.style.left = Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, px + 8)) + 'px'; tip.style.top = Math.max(0, py - 30) + 'px'; })
        .on('pointerleave', () => { tip.hidden = true; });
      svg.append('text').attr('x', x(k) + x.bandwidth() / 2).attr('y', H - 4).attr('text-anchor', 'middle').text(F.NAMES[+k.slice(5) - 1].slice(0, 1)).style('font-size', '10px').style('fill', 'var(--cds-text-secondary)');
    });
  };

  const bars = (box, rows, total, neg) => {
    const mx = d3.max(rows, (r) => Math.abs(r.amount)) || 1;
    rows.forEach((r) => {
      const v = neg ? -r.amount : r.amount;
      const line = el('div', 'fw-bar');
      const top = el('div', 'fw-bar-t');
      top.append(el('span', '', r.name), el('b', '', L(v) + (total ? '  ·  ' + pct(Math.abs(r.amount) / Math.abs(total) * 100) : '')));
      const trk = el('div', 'fw-bar-k'); const fill = el('i'); fill.style.width = Math.max(2, Math.abs(r.amount) / mx * 100) + '%'; trk.append(fill);
      line.append(top, trk); box.append(line);
    });
  };

  dash.draw('drawer', (root) => {
    let s = null;
    try { s = JSON.parse(dash.params().d_spec || 'null'); } catch (e) { s = null; }
    root.hidden = !s;
    root.replaceChildren();
    if (!s) return;
    const head = el('div', 'fw-dr-head');
    const t = el('div');
    t.append(el('div', 'fw-eyebrow', [s.sheet, s.rlabel].filter(Boolean).join(' · ')), el('h2', 'fw-dr-title', s.label));
    const close = el('button', 'fw-dr-x', '×'); close.setAttribute('aria-label', 'Close'); close.addEventListener('click', () => dash.setParams({ d_spec: '' }));
    head.append(t, close);
    root.append(head);
    if (s.shown) root.append(el('div', 'fw-dr-big', s.shown.text || ''));
    const ex = EXPLAIN[s.concept] || EXPLAIN[s.flow === 'fc' ? 'fc_out' : s.flow === 'tvc' ? 'tvc_out' : s.flow] || (s.kind === 'pl' && s.head ? EXPLAIN.head : '');
    if (ex) root.append(el('p', 'fw-dr-explain', ex));
    const ser = seriesFor(s);
    const ins = insights(s, ser);
    if (ins.length) {
      const g = el('div', 'fw-dr-ins');
      ins.forEach(([k, v, note]) => { const c = el('div', 'fw-dr-in'); c.append(el('div', 'k', k), el('div', 'v', v), el('div', 'n', note)); g.append(c); });
      root.append(g);
    }
    if (ser) { root.append(el('h3', 'fw-h3', 'Month by month')); const b = el('div', 'fw-dr-spark'); root.append(b); spark(b, ser, s.months); }
    if (s.kind === 'info') { root.append(el('p', 'fw-note', 'This figure is worked out from other lines; tap those lines to see their ledgers.')); return; }
    const led = X().ledger(s);
    if (!led) return;
    if (led.status === 'loading') { root.append(el('p', 'fw-note', 'Fetching the ledger from ERPNext…')); return; }
    if (led.status !== 'ok') { root.append(el('p', 'fw-err', led.message || 'The ledger did not load from ERPNext.')); return; }
    if (led.note) root.append(el('p', 'fw-note', led.note));
    const tot = led.accounts.reduce((a, r) => a + r.amount, 0);
    if (led.accounts.length) {
      root.append(el('h3', 'fw-h3', 'By ledger account'));
      const b = el('div', 'fw-bars'); root.append(b); bars(b, led.accounts.slice(0, 12), tot, led.neg);
      const top = led.accounts[0];
      if (top && tot && led.accounts.length > 1) root.append(el('p', 'fw-note', 'The biggest account, ' + top.name + ', is ' + pct(Math.abs(top.amount) / Math.abs(tot) * 100) + ' of the total.'));
    }
    if (led.parties && led.parties.length) {
      root.append(el('h3', 'fw-h3', led.partyTitle || 'By party'));
      const b = el('div', 'fw-bars'); root.append(b); bars(b, led.parties.slice(0, 10), tot || led.parties.reduce((a, r) => a + r.amount, 0), led.neg);
    }
    if (led.entries && led.entries.length) {
      root.append(el('h3', 'fw-h3', 'Biggest entries (' + led.entries.length + (led.more ? '+' : '') + ')'));
      const wrap = el('div', 'fw-wrap'); const tb = el('table', 'fw-t fw-led');
      const hr = el('tr'); ['Date', 'Voucher', 'Account / party', 'Amount'].forEach((h) => hr.append(el('th', '', h)));
      const th = el('thead'); th.append(hr); tb.append(th);
      const body = el('tbody');
      led.entries.slice(0, 150).forEach((r) => {
        const tr = el('tr');
        tr.append(el('td', '', String(r.date || '').slice(0, 10)));
        const v = el('td'); v.append(el('div', '', r.vno || ''), el('div', 'fw-sm', r.vtype || '')); tr.append(v);
        const a = el('td'); a.append(el('div', '', r.party && r.party !== '(no party)' ? r.party : (r.account || '')), el('div', 'fw-sm', (r.party && r.party !== '(no party)' ? r.account + ' · ' : '') + String(r.remarks || '').slice(0, 110))); tr.append(a);
        tr.append(el('td', (led.neg ? -r.amount : r.amount) < 0 ? 'neg' : '', L(led.neg ? -r.amount : r.amount)));
        body.append(tr);
      });
      tb.append(body); wrap.append(tb); root.append(wrap);
    } else if (!led.accounts.length) root.append(el('p', 'fw-note', 'No ledger entries for this period.'));
  });

  const open = (s) => { if (!s) return; dash.setParams({ ...(s.kind !== 'info' && X().params ? X().params(s) : {}), d_spec: JSON.stringify(s) }); };
  document.querySelector('.fw').addEventListener('click', (ev) => {
    if (ev.target.closest('.fw-drawer, input, button, select, label')) return;
    const kpi = ev.target.closest('[data-source="ytd"][data-field]');
    if (kpi) { const card = kpi.closest('.fw-kpi'); open(specFor('ytd', kpi.dataset.field, '', { text: kpi.textContent, label: card ? card.querySelector('.k').textContent : kpi.dataset.field })); return; }
    const td = ev.target.closest('td');
    if (!td) return;
    const tr = td.closest('tr[data-key]'), table = td.closest('table[data-source]');
    if (!tr || !table || tr.classList.contains('sec')) return;
    open(specFor(table.dataset.source, tr.dataset.key, td.dataset.col || '', { text: td.textContent.trim() || tr.firstChild.textContent }));
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && dash.params().d_spec) dash.setParams({ d_spec: '' }); });
  return { range, specFor };
})();
