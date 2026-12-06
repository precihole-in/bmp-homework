dash.calc('ins', {
  inputs: ['mon', 'heads', 'ytd', 'recv', 'gpp', 'bepl', 'cuts'],
  title: 'Insights',
  description: 'Findings worked out from every sheet: break-even cover, margins against the BMP benchmarks, rising costs, cash against profit, collections, stock, product lines, interest and ROCE, with levers to act on.',
  fn: (mon, heads, ytd, recv, gpp, bepl, cuts) => {
    if (!mon || !mon.length || !ytd || !ytd.length) return [];
    const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const ml = (m) => NAMES[+m.slice(5) - 1];
    const fL = (v) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(Math.round(v / 1e4) / 10) + ' L';
    const p1 = (v) => (Math.round(v * 10) / 10).toFixed(1) + '%';
    const sum = (a, f) => a.reduce((s, r) => s + (+f(r) || 0), 0);
    const avg = (a, f) => (a.length ? sum(a, f) / a.length : 0);
    const n = mon.length, y = ytd[0];
    const rev = sum(mon, (r) => r.revenue), tvc = sum(mon, (r) => r.tvc), fc = sum(mon, (r) => r.fc), int = sum(mon, (r) => r.interest), oth = sum(mon, (r) => r.other_income);
    const gp = rev - tvc, gpr = gp / rev;
    const out = [];
    const add = (o) => out.push({ spark: '', ...o, id: o.id });
    const series = (f) => JSON.stringify(mon.map((r) => [ml(r.month), Math.round(f(r) * 10) / 10]));

    // 1 Break-even cover
    const bepM = fc / gpr / n, avgS = rev / n, cover = avgS / bepM;
    const below = mon.filter((r) => { const g = (r.revenue - r.tvc) / r.revenue; return !(g > 0) || r.revenue < r.fc / g; });
    add({ id: 'bep', area: 'Profitability', tab: 'bep', level: cover >= 1.15 ? 'good' : cover >= 1 ? 'watch' : 'act', title: 'Break-even cover',
      metric: (cover >= 1 ? '+' : '') + p1((cover - 1) * 100) + ' vs break-even',
      finding: 'Average sales of ' + fL(avgS) + ' a month against a break-even of ' + fL(bepM) + '. ' + (below.length ? below.length + ' of ' + n + ' months were below break-even (' + below.map((r) => ml(r.month)).join(', ') + ').' : 'Every month so far has been above break-even.'),
      action: 'Each ₹1 L cut from fixed cost lowers monthly break-even by about ' + fL(1e5 / gpr) + '. Each extra point of GP % lowers it by about ' + fL(bepM - (fc / n) / (gpr + 0.01)) + '.',
      spark: series((r) => r.revenue / 1e5) });

    // 2 GP % trend
    const gpm = mon.map((r) => ({ m: r.month, g: r.revenue ? (r.revenue - r.tvc) / r.revenue * 100 : 0 }));
    const k = Math.min(3, Math.floor(n / 2)) || 1;
    const early = avg(gpm.slice(0, k), (r) => r.g), late = avg(gpm.slice(-k), (r) => r.g);
    const best = gpm.reduce((a, b) => (b.g > a.g ? b : a)), worst = gpm.reduce((a, b) => (b.g < a.g ? b : a));
    add({ id: 'gp', area: 'Profitability', tab: 'fs', level: gpr * 100 < 25 ? 'act' : late < early - 3 ? 'watch' : 'good', title: 'Gross profit %',
      metric: p1(gpr * 100) + ' this year', finding: 'GP % averaged ' + p1(late) + ' in the last ' + k + ' months against ' + p1(early) + ' in the first ' + k + '. Best month ' + ml(best.m) + ' (' + p1(best.g) + '), weakest ' + ml(worst.m) + ' (' + p1(worst.g) + '). The BMP benchmark is 30%.',
      action: late < early ? 'Margin is slipping: check material prices, job-work rates and discounts on recent orders.' : 'Margin is holding or improving: protect pricing on the lines that drive it.',
      spark: series((r) => (r.revenue ? (r.revenue - r.tvc) / r.revenue * 100 : 0)) });

    // 3 Variable cost vs benchmark
    const tvh = {}; heads.filter((r) => r.cls === 'TVC' && mon.some((m) => m.month === r.month)).forEach((r) => { tvh[r.head] = (tvh[r.head] || 0) + (+r.amount); });
    const topV = Object.entries(tvh).sort((a, b) => b[1] - a[1]).slice(0, 2);
    const tvcp = tvc / rev * 100;
    add({ id: 'tvc', area: 'Costs', tab: 'afv', level: tvcp <= 70 ? 'good' : tvcp <= 75 ? 'watch' : 'act', title: 'Variable cost against the 70% benchmark',
      metric: p1(tvcp) + ' of sales', finding: 'Variable cost is ' + fL(tvc) + ' this year. The biggest heads are ' + topV.map(([h, v]) => h.toLowerCase() + ' (' + p1(v / rev * 100) + ' of sales)').join(' and ') + '.',
      action: tvcp > 70 ? 'Every point brought back to 70% adds about ' + fL(rev / n / 100) + ' of profit a month.' : 'Within benchmark. Keep the material and job-work rates under watch.' });

    // 4 Fixed cost vs benchmark and rising heads
    const fch = {}; const fcm = {};
    heads.filter((r) => r.cls === 'Fixed cost' && mon.some((m) => m.month === r.month)).forEach((r) => { fch[r.head] = (fch[r.head] || 0) + (+r.amount); (fcm[r.head] = fcm[r.head] || {})[r.month] = (fcm[r.head][r.month] || 0) + (+r.amount); });
    const fcp = fc / rev * 100;
    const topF = Object.entries(fch).sort((a, b) => b[1] - a[1]).slice(0, 3);
    add({ id: 'fc', area: 'Costs', tab: 'bud', level: fcp <= 20 ? 'good' : fcp <= 25 ? 'watch' : 'act', title: 'Fixed cost against the 20% benchmark',
      metric: p1(fcp) + ' of sales', finding: 'Fixed cost is ' + fL(fc / n) + ' a month. The biggest heads, ' + topF.map(([h]) => h.toLowerCase()).join(', ') + ', are ' + p1(sum(topF, (r) => r[1]) / fc * 100) + ' of it.',
      action: 'Use the Cost Cutting sheet to set a target and an owner for these three heads first.', spark: series((r) => r.fc / 1e5) });
    if (n >= 4) {
      const ms = mon.map((r) => r.month), a = ms.slice(0, k), b = ms.slice(-k);
      const rise = Object.keys(fcm).map((h) => { const x = avg(a, (m) => fcm[h][m] || 0), z = avg(b, (m) => fcm[h][m] || 0); return { h, x, z, d: z - x }; }).filter((r) => r.d > 1e5 && r.z > r.x * 1.2).sort((p, q) => q.d - p.d).slice(0, 3);
      if (rise.length) add({ id: 'rise', area: 'Costs', tab: 'bud', level: 'watch', title: 'Fixed costs that are climbing',
        metric: '+' + fL(sum(rise, (r) => r.d)) + ' a month', finding: rise.map((r) => r.h + ' rose from ' + fL(r.x) + ' to ' + fL(r.z) + ' a month').join('; ') + ' (first ' + k + ' months against the last ' + k + ').',
        action: 'Ask the owner of each head what changed. Some may be one-off provisions; the rest belong in the budget review.' });
    }

    // 5 Sales momentum
    if (n >= 4) {
      const a = avg(mon.slice(-k), (r) => r.revenue), b = avg(mon.slice(-2 * k, -k), (r) => r.revenue);
      const g = b ? (a - b) / b * 100 : 0;
      add({ id: 'sales', area: 'Sales', tab: 'fs', level: g > 5 ? 'good' : g < -10 ? 'act' : 'watch', title: 'Sales momentum',
        metric: (g >= 0 ? '+' : '') + p1(g), finding: 'The last ' + k + ' months averaged ' + fL(a) + ' a month against ' + fL(b) + ' in the ' + k + ' before. Year to date: ' + fL(rev) + '.',
        action: g < 0 ? 'Review the order book and open quotations for the next two months.' : 'Make sure capacity and material are lined up for the higher run rate.', spark: series((r) => r.revenue / 1e5) });
    }

    // 6 Net margin and interest
    const np = gp - fc, ebit = np + oth;
    add({ id: 'np', area: 'Profitability', tab: 'fs', level: np / rev >= 0.1 ? 'good' : np > 0 ? 'watch' : 'act', title: 'Net profit before interest',
      metric: p1(np / rev * 100) + ' of sales', finding: 'Net profit before interest is ' + fL(np) + ' this year against the BMP benchmark of 10% (' + fL(rev * 0.1) + ').',
      action: np / rev < 0.1 ? 'The gap to 10% is ' + fL(rev * 0.1 - np) + ' this year: about ' + fL((rev * 0.1 - np) / n) + ' a month to find in margin or fixed cost.' : 'Above benchmark.' });
    if (int > 0) {
      const cover = ebit / int;
      add({ id: 'int', area: 'Finance', tab: 'fs', level: cover >= 3 ? 'good' : cover >= 1.5 ? 'watch' : 'act', title: 'Interest cover',
        metric: (Math.round(cover * 10) / 10) + 'x', finding: 'Interest and loan charges are ' + fL(int) + ', ' + p1(int / gp * 100) + ' of gross profit. Profit before interest covers them ' + (Math.round(cover * 10) / 10) + ' times.',
        action: cover < 3 ? 'Bring borrowing down: collecting overdue receivables and releasing stock are the cheapest sources.' : 'Comfortable.' });
    }

    // 7 Cash against profit
    const cin = sum(mon, (r) => r.cash_in), cout = sum(mon, (r) => r.cash_out), ncf = cin - cout, negM = mon.filter((r) => r.cash_in < r.cash_out);
    add({ id: 'cash', area: 'Cash', tab: 'cf', level: ncf >= 0 ? 'good' : np > 0 ? 'act' : 'watch', title: 'Profit against cash',
      metric: 'Net cash ' + (ncf >= 0 ? '+' : '−') + fL(Math.abs(ncf)), finding: 'The books show ' + fL(np) + ' of profit before interest, while net cash flow is ' + fL(ncf) + '. Cash went out more than it came in during ' + negM.length + ' of ' + n + ' months.',
      action: ncf < 0 && np > 0 ? 'Profit is not turning into cash: the money is going into receivables, stock or loan repayments. See the working capital insight below.' : 'Cash is following profit.', spark: series((r) => (r.cash_in - r.cash_out) / 1e5) });

    // 8 Receivables
    const last = mon[n - 1], first = mon[0];
    const dso = last.ar / (rev / (n * 30.4)), dso0 = first.ar / (first.revenue / 30.4);
    const tot = sum(recv, (r) => r.amount), o90 = sum(recv.filter((r) => r.bucket === 'More than 90 days'), (r) => r.amount);
    const byC = {}; recv.forEach((r) => { byC[r.customer] = (byC[r.customer] || 0) + (+r.amount); });
    const topC = Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const grp = sum(Object.entries(byC).filter(([c]) => /precihole/i.test(c)), (r) => r[1]);
    add({ id: 'ar', area: 'Working capital', tab: 'rec', level: o90 / tot > 0.3 || dso > 90 ? 'act' : dso > 60 ? 'watch' : 'good', title: 'Collections',
      metric: Math.round(dso) + ' days of sales', finding: 'Customers owe ' + fL(tot) + ' today; ' + p1(o90 / tot * 100) + ' of it (' + fL(o90) + ') is over 90 days old. The top three, ' + topC.map(([c, v]) => c + ' ' + fL(v)).join(', ') + ', hold ' + p1(sum(topC, (r) => r[1]) / tot * 100) + '.' + (grp ? ' Group companies owe ' + fL(grp) + '.' : ''),
      action: 'Collecting the over-90-day amount would release ' + fL(o90) + ' of cash' + (int > 0 ? ', worth about ' + fL(o90 * 0.1 / 12) + ' a month of interest at 10%' : '') + '.', spark: series((r) => r.ar / 1e5) });

    // 9 Inventory
    const sd = last.inv / (tvc / (n * 30.4));
    add({ id: 'inv', area: 'Working capital', tab: 'gp', level: sd > 120 ? 'act' : sd > 75 ? 'watch' : 'good', title: 'Stock on hand',
      metric: Math.round(sd) + ' days of variable cost', finding: 'Inventory is ' + fL(last.inv) + ', ' + (last.inv >= first.inv ? 'up ' : 'down ') + fL(Math.abs(last.inv - first.inv)) + ' since ' + ml(first.month) + '. Stock turns about ' + y.inv_turns + ' times a year at sales value.',
      action: 'Every 10 days of stock cut releases about ' + fL(tvc / (n * 30.4) * 10) + ' of cash. Start with slow and non-moving items.', spark: series((r) => r.inv / 1e5) });

    // 10 Working capital
    const wc0 = first.ar + first.inv - first.ap, wc1 = last.ar + last.inv - last.ap;
    add({ id: 'wc', area: 'Working capital', tab: 'fs', level: wc1 > wc0 * 1.1 ? 'watch' : 'good', title: 'Money tied up in working capital',
      metric: (wc1 >= wc0 ? '+' : '−') + fL(Math.abs(wc1 - wc0)) + ' since ' + ml(first.month), finding: 'Receivables plus stock minus payables is ' + fL(wc1) + ', against ' + fL(wc0) + ' at the end of ' + ml(first.month) + '. Payables are ' + fL(last.ap) + (last.ap < 0 ? ', a debit balance: advances paid to suppliers are larger than bills owed.' : '.'),
      action: 'Working capital is the bridge between profit and cash. Each rupee less here is a rupee less borrowed.', spark: series((r) => (r.ar + r.inv - r.ap) / 1e5) });

    // 11 Product lines
    const lines = gpp.filter((r) => r.kind !== 'tot');
    if (lines.length > 1) {
      const bestL = lines.reduce((a, b) => (b.gp_pct > a.gp_pct ? b : a)), worstL = lines.reduce((a, b) => (b.gp_pct < a.gp_pct ? b : a)), topL = lines[0];
      add({ id: 'mix', area: 'Products', tab: 'gp', level: topL.rev_share > 60 ? 'watch' : 'good', title: 'Product mix',
        metric: topL.label + ': ' + p1(topL.rev_share) + ' of sales', finding: 'Highest margin: ' + bestL.label + ' at ' + p1(bestL.gp_pct) + ' GP. Lowest: ' + worstL.label + ' at ' + p1(worstL.gp_pct) + '. ' + topL.label + ' brings ' + p1(topL.gp_share) + ' of all gross profit.',
        action: 'Push the high-margin lines in sales reviews, and check pricing or cost on ' + worstL.label + '.' });
    }
    const weak = bepl.filter((r) => r.kind !== 'tot' && r.mos_pct !== null && r.mos_pct < 0);
    if (bepl.length) add({ id: 'lines', area: 'Products', tab: 'bep', level: weak.length ? 'act' : 'good', title: 'Product lines below break-even',
      metric: weak.length ? weak.length + ' line' + (weak.length > 1 ? 's' : '') : 'None', finding: weak.length ? weak.map((r) => r.label + ' needs ' + fL(r.bep_l * 1e5) + ' of sales against ' + fL(r.sales_l * 1e5)).join('; ') + ', after its share of fixed cost.' : 'Every product line covers its share of fixed cost.',
      action: weak.length ? 'For each line: raise price, cut its variable cost, or stop carrying its share of overheads by growing volume.' : 'Keep watching the margin of safety on the smaller lines.' });

    // 12 ROCE against cost of debt
    const debt = avg(mon, (r) => r.debt || 0);
    if (debt > 0 && int > 0) {
      const rate = int * 12 / n / debt * 100;
      add({ id: 'roce', area: 'Finance', tab: 'roce', level: y.roce_pct > rate + 5 ? 'good' : y.roce_pct > rate ? 'watch' : 'act', title: 'Return on capital against cost of borrowing',
        metric: 'ROCE ' + p1(y.roce_pct) + ' vs ' + p1(rate), finding: 'Each ₹100 of capital earns ' + p1(y.roce_pct) + ' a year before interest. Borrowings of about ' + fL(debt) + ' cost roughly ' + p1(rate) + ' a year.',
        action: y.roce_pct < rate ? 'Capital earns less than it costs to borrow: reduce stock and receivables before taking more debt.' : 'Capital earns more than it costs, so growth funded by debt adds value.' });
    }

    // 13 Cost cutting progress
    const set = cuts.filter((r) => r.target_pct);
    const save = sum(set, (r) => r.saving_l) * 1e5;
    add({ id: 'cut', area: 'Levers', tab: 'cut', level: 'idea', title: 'Cost cutting plan',
      metric: set.length ? fL(save) + ' a month' : 'No targets yet', finding: set.length ? set.length + ' ledgers have targets, saving ' + fL(save) + ' a month and lowering break-even by about ' + fL(save / gpr) + ' a month.' : 'No head has a reduction target yet. A 10% cut on the top three fixed heads would save about ' + fL(sum(topF, (r) => r[1]) / n * 0.1) + ' a month.',
      action: 'Set a target, owner and date for each head on the Cost Cutting sheet; progress shows here.' });
    return out;
  }
});

dash.calc('ins_kpi', {
  inputs: ['ytd', 'ins'],
  title: 'Health scorecard',
  description: 'The headline ratios with the BMP benchmarks, and how many findings need action.',
  fn: (ytd, ins) => {
    if (!ytd || !ytd.length) return [];
    const y = ytd[0];
    const c = (l) => ins.filter((r) => r.level === l).length;
    return [
      { k: 'act', label: 'Act now', value: String(c('act')) }, { k: 'watch', label: 'Watch', value: String(c('watch')) }, { k: 'good', label: 'Going well', value: String(c('good')) },
      { k: 'gp', label: 'GP % (benchmark 30%)', value: y.gp_pct.toFixed(1) + '%' }, { k: 'np', label: 'Net profit % (benchmark 10%)', value: y.np_pct.toFixed(1) + '%' }, { k: 'roce', label: 'ROCE, annualised', value: y.roce_pct.toFixed(1) + '%' }
    ];
  }
});

window.FWI = { filter: 'all' };
dash.draw('ins_score', (el) => {
  const d = dash.data('ins_kpi');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const col = { act: '#a4243b', watch: '#c9a227', good: '#1f7a5a', gp: '#1f3a8a', np: '#6b2d5c', roce: '#14213d' };
  d.data.forEach((r) => {
    const k = document.createElement('div'); k.className = 'fw-kpi'; k.style.setProperty('--k', col[r.k] || '#1f3a8a');
    const a = document.createElement('div'); a.className = 'k'; a.textContent = r.label;
    const b = document.createElement('div'); b.className = 'v'; b.textContent = r.value; b.dataset.source = 'ins_kpi'; b.dataset.field = 'value'; b.dataset.where = 'k=' + r.k;
    k.append(a, b); el.append(k);
  });
});
dash.draw('ins_cards', (el) => {
  const d = dash.data('ins');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') { const p = document.createElement('p'); p.className = 'fw-err'; p.textContent = 'The insights could not be worked out because a sheet did not load.'; el.append(p); } return; }
  const LV = { act: ['Act now', '#a4243b'], watch: ['Watch', '#c9a227'], good: ['Going well', '#1f7a5a'], idea: ['Lever', '#1f3a8a'] };
  const TAB = { fs: 'Financial Summary', afv: 'Accrued FC & VC', bud: 'Budgeting', cf: 'Cash Flow', rec: 'Receivables', gp: 'G.P. Sheet', bep: 'Break-even', roce: 'ROCE', cut: 'Cost Cutting' };
  const bar = document.createElement('div'); bar.className = 'fw-ins-filter';
  [['all', 'All'], ['act', 'Act now'], ['watch', 'Watch'], ['good', 'Going well'], ['idea', 'Levers']].forEach(([k, t]) => {
    const b = document.createElement('button'); b.textContent = t + (k === 'all' ? '' : ' (' + d.data.filter((r) => r.level === k).length + ')'); b.className = window.FWI.filter === k ? 'on' : '';
    b.addEventListener('click', () => { window.FWI.filter = k; dash.draw('ins_cards'); });
    bar.append(b);
  });
  el.append(bar);
  const order = { act: 0, watch: 1, idea: 2, good: 3 };
  const grid = document.createElement('div'); grid.className = 'fw-ins-grid';
  d.data.filter((r) => window.FWI.filter === 'all' || r.level === window.FWI.filter).sort((a, b) => order[a.level] - order[b.level]).forEach((r) => {
    const [lt, lc] = LV[r.level] || LV.idea;
    const c = document.createElement('article'); c.className = 'fw-ins'; c.style.setProperty('--l', lc); c.id = 'ins-' + r.id;
    const top = document.createElement('div'); top.className = 'fw-ins-top';
    const chip = document.createElement('span'); chip.className = 'fw-ins-chip'; chip.textContent = lt;
    const area = document.createElement('span'); area.className = 'fw-sm'; area.textContent = r.area;
    top.append(chip, area);
    const h = document.createElement('h3'); h.textContent = r.title;
    const m = document.createElement('div'); m.className = 'fw-ins-metric'; m.textContent = r.metric; m.dataset.source = 'ins'; m.dataset.field = 'metric'; m.dataset.where = 'id=' + r.id;
    const f = document.createElement('p'); f.textContent = r.finding;
    c.append(top, h, m);
    if (r.spark) {
      const pts = JSON.parse(r.spark);
      const box = document.createElement('div'); box.className = 'fw-ins-spark'; c.append(box);
      const W = 300, H = 46, mx = d3.max(pts, (p) => Math.abs(p[1])) || 1, bw = W / pts.length;
      const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').attr('height', H);
      const tip = document.createElement('div'); tip.className = 'fw-tip'; tip.hidden = true; box.append(tip);
      pts.forEach((p, i) => {
        const hgt = Math.abs(p[1]) / mx * (H / 2 - 2), up = p[1] >= 0;
        svg.append('rect').attr('x', i * bw + 2).attr('width', bw - 4).attr('y', up ? H / 2 - hgt : H / 2).attr('height', Math.max(1, hgt)).attr('rx', 2).style('fill', up ? lc : '#a4243b').style('opacity', i === pts.length - 1 ? 1 : 0.55)
          .on('pointerenter pointermove', (ev) => { tip.textContent = p[0] + ': ' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(p[1]); tip.hidden = false; const [px, py] = d3.pointer(ev, box); tip.style.left = Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, px + 8)) + 'px'; tip.style.top = Math.max(0, py - 30) + 'px'; })
          .on('pointerleave', () => { tip.hidden = true; });
      });
    }
    const a = document.createElement('p'); a.className = 'fw-ins-act'; const ab = document.createElement('b'); ab.textContent = 'What to do: '; a.append(ab, document.createTextNode(r.action));
    const go = document.createElement('button'); go.className = 'fw-ins-go'; go.textContent = 'Open ' + (TAB[r.tab] || 'sheet') + ' →';
    go.addEventListener('click', () => { if (window.FWTAB) window.FWTAB(r.tab); });
    c.append(f, a, go);
    grid.append(c);
  });
  el.append(grid);
});
