dash.calc('health', {
  inputs: ['mon', 'heads', 'ytd'],
  title: 'Financial health check',
  description: 'Standard ratios for liquidity, borrowing, profitability, efficiency and cash, each scored against a benchmark: green 100, gold 50, red 0. Balance ratios use the last closed month end; profit ratios use the year so far.',
  fn: (mon, heads, ytd) => {
    if (!mon || !mon.length || !ytd || !ytd.length) return [];
    const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const ml = (m) => NAMES[+m.slice(5) - 1];
    const sum = (a, f) => a.reduce((s, r) => s + (+f(r) || 0), 0);
    const n = mon.length, y = ytd[0], last = mon[n - 1];
    const eq = (r) => (r.equity !== undefined ? r.equity : (r.base_equity || 0) + (r.ytd_profit || 0));
    const st = (r) => (r.lt_debt !== undefined ? Math.max(0, (r.debt || 0) - r.lt_debt) : (r.close_cc || 0));
    const cash = (r) => (r.close_cash || 0) + (r.close_bank || 0);
    const ca = (r) => (r.ar || 0) + (r.inv || 0) + (r.oca || 0) + cash(r);
    const cl = (r) => (r.ap || 0) + (r.ocl || 0) + st(r);
    const t3 = (i, f) => { const L = mon.slice(Math.max(0, i - 2), i + 1); return sum(L, f) / L.length; };
    const dep = sum(heads.filter((r) => r.head === 'Depreciation' && mon.some((m) => m.month === r.month)), (r) => r.amount);
    const rev = sum(mon, (r) => r.revenue), tvc = sum(mon, (r) => r.tvc), fc = sum(mon, (r) => r.fc), int = sum(mon, (r) => r.interest), oth = sum(mon, (r) => r.other_income);
    const gp = rev - tvc, np = gp - fc, ebit = np + oth, pbt = ebit - int, ann = 12 / n;
    const ser = (f) => JSON.stringify(mon.map((r, i) => [ml(r.month), Math.round(f(r, i) * 100) / 100]));
    const out = [];
    const lv = (v, good, watch, hi) => (v === null || !isFinite(v) ? 'na' : hi ? (v >= good ? 'good' : v >= watch ? 'watch' : 'act') : (v <= good ? 'good' : v <= watch ? 'watch' : 'act'));
    const add = (o) => out.push({ spark: '', tab: 'fs', ...o, score: { good: 100, watch: 50, act: 0 }[o.level] ?? null });
    const x2 = (v) => (isFinite(v) ? (Math.round(v * 100) / 100).toFixed(2) + 'x' : 'n/a');
    const pc = (v) => (isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) + '%' : 'n/a');
    const dd = (v) => (isFinite(v) ? Math.round(v) + ' days' : 'n/a');
    const mo = (v) => (isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) + ' months' : 'n/a');

    const cr = ca(last) / cl(last);
    add({ id: 'cr', section: 'Liquidity', name: 'Current ratio', value: cr, disp: x2(cr), bench: '1.33x or more', level: lv(cr, 1.33, 1, true), tab: 'roce',
      formula: 'Current assets (receivables, stock, advances, cash) ÷ current liabilities (suppliers, other dues, short-term borrowing)',
      meaning: 'For every ₹1 we must pay in the next year, we hold ₹' + (Math.round(cr * 100) / 100) + ' that turns into cash within the year. Below 1 means short-term bills are bigger than short-term assets.', spark: ser((r) => ca(r) / cl(r)) });
    const qr = ((last.ar || 0) + cash(last)) / cl(last);
    add({ id: 'qr', section: 'Liquidity', name: 'Quick ratio', value: qr, disp: x2(qr), bench: '1.0x or more', level: lv(qr, 1, 0.7, true), tab: 'rec',
      formula: '(Receivables + cash and bank) ÷ current liabilities',
      meaning: 'The same test without stock, because stock takes time to sell. It shows whether we could pay short-term bills from money already owed to us and in the bank.', spark: ser((r) => ((r.ar || 0) + cash(r)) / cl(r)) });
    const cc = cash(last) / (fc / n);
    add({ id: 'cash', section: 'Liquidity', name: 'Cash cover of fixed cost', value: cc, disp: mo(cc), bench: '1 month or more', level: lv(cc, 1, 0.5, true), tab: 'cf',
      formula: 'Cash and bank at month end ÷ average monthly fixed cost',
      meaning: 'How many months of salaries, rent and overheads we could pay from money in hand if sales stopped. Overdraft headroom is not counted.', spark: ser((r) => cash(r) / (r.fc || 1)) });

    const de = (last.debt || 0) / eq(last);
    add({ id: 'de', section: 'Borrowing', name: 'Debt to equity', value: de, disp: x2(de), bench: '1.0x or less', level: eq(last) > 0 ? lv(de, 1, 2, false) : 'act', tab: 'roce',
      formula: 'All borrowings (term loans, short-term loans, CC and OD used) ÷ owners’ equity (capital, reserves and this year’s profit)',
      meaning: 'For every ₹1 the owners have in the business, lenders have ₹' + (Math.round(de * 100) / 100) + '. Higher means more risk and more interest.', spark: ser((r) => (r.debt || 0) / (eq(r) || 1)) });
    const ic = int > 0 ? ebit / int : Infinity;
    add({ id: 'ic', section: 'Borrowing', name: 'Interest cover', value: ic, disp: isFinite(ic) ? x2(ic) : 'No interest', bench: '3.0x or more', level: isFinite(ic) ? lv(ic, 3, 1.5, true) : 'good', tab: 'fs',
      formula: 'Profit before interest and tax (EBIT) ÷ interest and loan charges, year to date',
      meaning: 'How many times our operating profit pays the interest bill. Below 1.5 means a small dip in profit puts interest payments at risk.', spark: ser((r) => (r.interest ? (r.revenue - r.tvc - r.fc + r.other_income) / r.interest : 0)) });
    const ebitda = (ebit + dep) * ann, dte = (last.debt || 0) / ebitda;
    add({ id: 'debitda', section: 'Borrowing', name: 'Debt to yearly EBITDA', value: dte, disp: ebitda > 0 ? x2(dte) : 'n/a', bench: '3.0x or less', level: ebitda > 0 ? lv(dte, 3, 5, false) : 'act', tab: 'roce',
      formula: 'Borrowings ÷ (EBIT + depreciation), scaled to a year',
      meaning: 'Roughly how many years of cash profit it would take to repay all borrowings. Banks look at this first.' });

    const gpp = gp / rev * 100;
    add({ id: 'gp', section: 'Profitability', name: 'Gross profit %', value: gpp, disp: pc(gpp), bench: '30% or more', level: lv(gpp, 30, 25, true), tab: 'gp',
      formula: '(Sales − variable cost) ÷ sales, year to date',
      meaning: 'Of every ₹100 sold, ₹' + Math.round(gpp) + ' is left after material, job work and direct labour to pay fixed cost and make profit.', spark: ser((r) => (r.revenue ? (r.revenue - r.tvc) / r.revenue * 100 : 0)) });
    const npp = np / rev * 100;
    add({ id: 'np', section: 'Profitability', name: 'Net profit % before interest', value: npp, disp: pc(npp), bench: '10% or more', level: lv(npp, 10, 5, true), tab: 'fs',
      formula: '(Gross profit − fixed cost) ÷ sales, year to date',
      meaning: 'What the business keeps from every ₹100 of sales after all operating costs, before interest and tax.', spark: ser((r) => (r.revenue ? (r.revenue - r.tvc - r.fc) / r.revenue * 100 : 0)) });
    add({ id: 'roce', section: 'Profitability', name: 'Return on capital employed', value: y.roce_pct, disp: pc(y.roce_pct), bench: '15% or more', level: lv(y.roce_pct, 15, 10, true), tab: 'roce',
      formula: 'EBIT scaled to a year ÷ average capital employed',
      meaning: 'What every ₹100 of capital in the business earns in a year before interest. It should comfortably beat the interest rate on loans.' });
    const roe = pbt * ann / eq(last) * 100;
    add({ id: 'roe', section: 'Profitability', name: 'Return on equity (before tax)', value: roe, disp: eq(last) > 0 ? pc(roe) : 'n/a', bench: '15% or more', level: eq(last) > 0 ? lv(roe, 15, 8, true) : 'act', tab: 'roce',
      formula: 'Profit before tax scaled to a year ÷ owners’ equity',
      meaning: 'What the owners earn on their own money in the business, before tax. Compare it with what the same money would earn in a fixed deposit.' });

    const dso = (r, i) => (r.ar || 0) / (t3(i, (z) => z.revenue) / 30.4);
    const dio = (r, i) => (r.inv || 0) / (t3(i, (z) => z.tvc) / 30.4);
    const dpo = (r, i) => (r.ap || 0) / (t3(i, (z) => z.tvc) / 30.4);
    const D = (f) => f(last, n - 1);
    add({ id: 'dso', section: 'Efficiency', name: 'Debtor days', value: D(dso), disp: dd(D(dso)), bench: '60 days or less', level: lv(D(dso), 60, 90, false), tab: 'rec',
      formula: 'Receivables ÷ average daily sales of the last three months',
      meaning: 'How long customers take to pay, on average. Every day cut here is cash in the bank.', spark: ser(dso) });
    add({ id: 'dio', section: 'Efficiency', name: 'Stock days', value: D(dio), disp: dd(D(dio)), bench: '75 days or less', level: lv(D(dio), 75, 120, false), tab: 'gp',
      formula: 'Inventory ÷ average daily variable cost of the last three months',
      meaning: 'How long material and finished goods sit before they are sold. Long stock days lock up cash and hide slow-moving items.', spark: ser(dio) });
    const dp = D(dpo);
    add({ id: 'dpo', section: 'Efficiency', name: 'Creditor days', value: dp, disp: dd(dp), bench: '30 to 90 days', level: dp < 0 ? 'act' : dp >= 30 && dp <= 90 ? 'good' : 'watch', tab: 'fs',
      formula: 'Payables ÷ average daily variable cost of the last three months',
      meaning: dp < 0 ? 'Negative: we have paid suppliers more in advance than we owe them, so suppliers are using our money.' : 'How long we take to pay suppliers. Too short gives away free credit; too long strains supplier trust.', spark: ser(dpo) });
    const ccc = D(dso) + D(dio) - dp;
    add({ id: 'ccc', section: 'Efficiency', name: 'Cash conversion cycle', value: ccc, disp: dd(ccc), bench: '90 days or less', level: lv(ccc, 90, 150, false), tab: 'fs',
      formula: 'Debtor days + stock days − creditor days',
      meaning: 'How long each rupee spent on material takes to come back as cash from a customer. The longer it is, the more working capital and borrowing we need.', spark: ser((r, i) => dso(r, i) + dio(r, i) - dpo(r, i)) });
    const at = rev * ann / (last.ce || 1);
    add({ id: 'at', section: 'Efficiency', name: 'Capital turnover', value: at, disp: x2(at), bench: '1.5x or more', level: lv(at, 1.5, 1, true), tab: 'roce',
      formula: 'Sales scaled to a year ÷ capital employed',
      meaning: 'How many rupees of yearly sales each ₹1 of capital produces. More sales from the same capital means a higher ROCE.' });

    const ncf = sum(mon, (r) => r.cash_in - r.cash_out);
    add({ id: 'ncf', section: 'Cash', name: 'Net cash flow, year to date', value: ncf, disp: (ncf < 0 ? '−' : '') + '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(Math.abs(Math.round(ncf / 1e4) / 10)) + ' L', bench: 'Positive', level: ncf >= 0 ? 'good' : ncf > -fc / n ? 'watch' : 'act', tab: 'cf',
      formula: 'All money received − all money paid, April to the last closed month',
      meaning: 'Whether the bank balance is growing or shrinking. A business can show profit and still run short of cash.', spark: ser((r) => (r.cash_in - r.cash_out) / 1e5) });
    const neg = mon.filter((r) => r.cash_in < r.cash_out).length;
    add({ id: 'negm', section: 'Cash', name: 'Months with more cash out than in', value: neg, disp: neg + ' of ' + n, bench: 'Two or fewer', level: neg <= 2 ? 'good' : neg <= n / 2 ? 'watch' : 'act', tab: 'cf',
      formula: 'Count of closed months where money paid exceeded money received',
      meaning: 'An occasional outflow month is normal (tax, capex, a big supplier). Most months in the red means the business is living on its overdraft.' });
    const bc = (rev / n) / ((fc / n) / (gp / rev));
    add({ id: 'bep', section: 'Cash', name: 'Sales over break-even', value: (bc - 1) * 100, disp: (bc >= 1 ? '+' : '') + pc((bc - 1) * 100), bench: '15% or more above', level: lv((bc - 1) * 100, 15, 0, true), tab: 'bep',
      formula: 'Average monthly sales ÷ monthly break-even sales − 1',
      meaning: 'The safety margin: how far sales could fall before the business stops covering its fixed cost.', spark: ser((r) => { const g = (r.revenue - r.tvc) / r.revenue; return g > 0 && r.fc ? (r.revenue / (r.fc / g) - 1) * 100 : 0; }) });
    return out;
  }
});

dash.calc('health_sum', {
  inputs: ['health'],
  title: 'Health scores',
  description: 'The average score of the ratios in each section, and overall (green 100, gold 50, red 0).',
  fn: (health) => {
    const sec = ['Liquidity', 'Borrowing', 'Profitability', 'Efficiency', 'Cash'];
    const sc = (L) => { const v = L.filter((r) => r.score !== null); return v.length ? Math.round(v.reduce((a, r) => a + r.score, 0) / v.length) : null; };
    const band = (s) => (s === null ? '' : s >= 70 ? 'Healthy' : s >= 45 ? 'Needs attention' : 'At risk');
    const rows = sec.map((s) => { const v = sc(health.filter((r) => r.section === s)); return { k: s, label: s, score: v, band: band(v) }; });
    const all = sc(health);
    rows.unshift({ k: 'Overall', label: 'Overall health', score: all, band: band(all) });
    return rows;
  }
});

dash.draw('hc_gauge', (el) => {
  const d = dash.data('health_sum');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data.length) return;
  const o = d.data[0];
  const col = (s) => (s >= 70 ? '#1f7a5a' : s >= 45 ? '#c9a227' : '#a4243b');
  const W = 300, H = 180, R = 120, cx = W / 2, cy = 150;
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'fw-hc-g').attr('role', 'img').attr('aria-label', 'Overall health score ' + o.score + ' out of 100');
  const arc = d3.arc().innerRadius(R - 24).outerRadius(R);
  const a = (v) => -Math.PI / 2 + Math.PI * v / 100;
  [[0, 45, '#a4243b'], [45, 70, '#c9a227'], [70, 100, '#1f7a5a']].forEach(([s, e, c]) => svg.append('path').attr('transform', `translate(${cx},${cy})`).attr('d', arc({ startAngle: a(s), endAngle: a(e) })).style('fill', c).style('opacity', 0.22));
  const fg = svg.append('path').attr('transform', `translate(${cx},${cy})`).style('fill', col(o.score));
  const end = a(o.score);
  if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) fg.transition().duration(1100).ease(d3.easeCubicOut).attrTween('d', () => (t) => arc({ startAngle: a(0), endAngle: a(0) + (end - a(0)) * t }));
  else fg.attr('d', arc({ startAngle: a(0), endAngle: end }));
  svg.append('text').attr('x', cx).attr('y', cy - 22).attr('text-anchor', 'middle').text(o.score).style('font-family', 'var(--font-anthropic-serif)').style('font-size', '56px').style('fill', col(o.score));
  svg.append('text').attr('x', cx).attr('y', cy + 2).attr('text-anchor', 'middle').text('out of 100').style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
  const b = document.createElement('div'); b.className = 'fw-hc-band'; b.style.color = col(o.score); b.textContent = o.band; b.dataset.source = 'health_sum'; b.dataset.field = 'band'; b.dataset.where = 'k=Overall';
  el.append(b);
});
dash.draw('hc_secs', (el) => {
  const d = dash.data('health_sum');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const col = (s) => (s >= 70 ? '#1f7a5a' : s >= 45 ? '#c9a227' : '#a4243b');
  d.data.slice(1).forEach((r) => {
    const row = document.createElement('a'); row.className = 'fw-hc-sec'; row.href = '#hc-' + r.k.toLowerCase();
    const t = document.createElement('div'); t.className = 'fw-hc-sec-t';
    const n = document.createElement('span'); n.textContent = r.label;
    const v = document.createElement('b'); v.textContent = r.score === null ? 'n/a' : r.score + ' · ' + r.band; v.style.color = col(r.score); v.dataset.source = 'health_sum'; v.dataset.field = 'score'; v.dataset.where = 'k=' + r.k;
    t.append(n, v);
    const k = document.createElement('div'); k.className = 'fw-bar-k'; const i = document.createElement('i'); i.style.width = (r.score || 0) + '%'; i.style.background = col(r.score); k.append(i);
    row.append(t, k);
    row.addEventListener('click', (ev) => { ev.preventDefault(); const tgt = document.getElementById('hc-' + r.k.toLowerCase()); if (tgt) tgt.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    el.append(row);
  });
});
dash.draw('hc_list', (el) => {
  const d = dash.data('health');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') { const p = document.createElement('p'); p.className = 'fw-err'; p.textContent = 'The health check could not be worked out because a sheet did not load.'; el.append(p); } return; }
  const LV = { good: ['Healthy', '#1f7a5a'], watch: ['Watch', '#c9a227'], act: ['At risk', '#a4243b'], na: ['n/a', '#5b6b8c'] };
  const TAB = { fs: 'Financial Summary', cf: 'Cash Flow', rec: 'Receivables', gp: 'G.P. Sheet', bep: 'Break-even', roce: 'ROCE' };
  ['Liquidity', 'Borrowing', 'Profitability', 'Efficiency', 'Cash'].forEach((s) => {
    const rows = d.data.filter((r) => r.section === s);
    if (!rows.length) return;
    const h = document.createElement('h3'); h.className = 'fw-h3'; h.id = 'hc-' + s.toLowerCase(); h.textContent = s;
    el.append(h);
    const box = document.createElement('div'); box.className = 'fw-hc-rows';
    rows.forEach((r) => {
      const [lt, lc] = LV[r.level] || LV.na;
      const det = document.createElement('details'); det.className = 'fw-hc-row'; det.style.setProperty('--l', lc);
      const sm = document.createElement('summary');
      const nm = document.createElement('div'); nm.className = 'fw-hc-name'; nm.textContent = r.name;
      const bn = document.createElement('div'); bn.className = 'fw-sm'; bn.textContent = 'Benchmark: ' + r.bench; nm.append(bn);
      const vl = document.createElement('div'); vl.className = 'fw-hc-val'; vl.textContent = r.disp; vl.dataset.source = 'health'; vl.dataset.field = 'disp'; vl.dataset.where = 'id=' + r.id;
      const sp = document.createElement('div'); sp.className = 'fw-hc-spark';
      if (r.spark) {
        const pts = JSON.parse(r.spark);
        const W = 140, H = 34, vals = pts.map((p) => p[1]).filter((v) => isFinite(v));
        const lo = Math.min(0, d3.min(vals)), hi = Math.max(0, d3.max(vals)) || 1;
        const x = d3.scaleLinear().domain([0, pts.length - 1]).range([3, W - 3]), y = d3.scaleLinear().domain([lo, hi]).range([H - 3, 3]);
        const svg = d3.select(sp).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').attr('height', H).attr('aria-hidden', 'true');
        svg.append('path').datum(pts).attr('d', d3.line().defined((p) => isFinite(p[1])).x((p, i) => x(i)).y((p) => y(p[1]))).style('fill', 'none').style('stroke', lc).attr('stroke-width', 2);
        const lp = pts[pts.length - 1];
        if (isFinite(lp[1])) svg.append('circle').attr('cx', x(pts.length - 1)).attr('cy', y(lp[1])).attr('r', 3).style('fill', lc);
        sp.title = pts.map((p) => p[0] + ' ' + p[1]).join(' · ');
      }
      const pill = document.createElement('span'); pill.className = 'fw-hc-pill'; pill.textContent = lt;
      sm.append(nm, sp, vl, pill);
      const body = document.createElement('div'); body.className = 'fw-hc-body';
      const m = document.createElement('p'); m.textContent = r.meaning;
      const f = document.createElement('p'); f.className = 'fw-sm'; f.textContent = 'How it is worked out: ' + r.formula;
      const go = document.createElement('button'); go.className = 'fw-ins-go'; go.textContent = 'Open ' + (TAB[r.tab] || 'sheet') + ' →';
      go.addEventListener('click', () => { if (window.FWTAB) window.FWTAB(r.tab); });
      body.append(m, f, go);
      det.append(sm, body);
      box.append(det);
    });
    el.append(box);
  });
});
