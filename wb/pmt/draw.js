(() => {
  const TABS = ['ins', 'hc', 'now', 'fs', 'acc', 'cf', 'afv', 'cfv', 'rec', 'bud', 'cut', 'gp', 'bep', 'bepd', 'roce'];
  const show = (id) => {
    const t = TABS.includes(id) ? id : 'fs';
    document.querySelectorAll('.fw > section').forEach((s) => { s.hidden = s.id !== t; });
    document.querySelectorAll('.fw-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    dash.setLink(t);
  };
  window.FWTAB = show;
  document.querySelectorAll('.fw-tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  show((location.hash || '').replace('#', ''));
  window.addEventListener('beforeprint', () => document.querySelectorAll('.fw > section').forEach((s) => { s.hidden = false; }));
  window.addEventListener('afterprint', () => show((document.querySelector('.fw-tabs button.on') || {}).dataset ? document.querySelector('.fw-tabs button.on').dataset.tab : 'fs'));
})();

window.FWD = (() => {
  const F = window.FW;
  const order = (k) => {
    if (k === 'pYTD') return 'z';
    const q = { pQ1: '2026-06-9', pQ2: '2026-09-9', pQ3: '2026-12-9', pQ4: '2027-03-9' }[k];
    if (q) return q;
    return k.slice(1).replace('_', '-') + '-0';
  };
  const pkeys = (rows) => {
    const s = new Set();
    rows.forEach((r) => Object.keys(r).forEach((k) => { if (/^p(\d{4}_\d{2}|Q\d|YTD)$/.test(k)) s.add(k); }));
    return [...s].sort((a, b) => (order(a) < order(b) ? -1 : 1));
  };
  const plabel = (k) => (k === 'pYTD' ? 'Year to date' : /^pQ/.test(k) ? k.slice(1) : F.NAMES[+k.slice(6) - 1]);
  const pclass = (k) => (k === 'pYTD' ? 'y' : /^pQ/.test(k) ? 'q' : '');
  const th = (text, field, cls) => { const e = document.createElement('th'); e.textContent = text; if (field) e.dataset.field = field; if (cls) e.className = cls; return e; };
  const td = (text, cls) => { const e = document.createElement('td'); e.textContent = text; if (cls) e.className = cls; return e; };
  const msg = (el, cols, text, err) => { const tr = document.createElement('tr'); const c = td(text, err ? 'fw-err' : 'fw-note'); c.colSpan = cols; tr.append(c); el.append(tr); };
  const num = (v, pct) => (v === null || v === undefined || v === '' ? '' : pct ? F.fmtP(v) : F.fmtL(v));
  const pivot = (src, headName, bodyName, first, extra) => {
    dash.draw(headName, (el) => {
      const d = dash.data(src);
      el.replaceChildren();
      el.append(th(first, 'label'));
      (extra.pre || []).forEach(([t, f]) => el.append(th(t, f)));
      if (d.status === 'ok') pkeys(d.data).forEach((k) => el.append(th(plabel(k), k, pclass(k))));
      (extra.post || []).forEach(([t, f]) => el.append(th(t, f)));
    });
    dash.draw(bodyName, (el) => {
      const d = dash.data(src);
      el.replaceChildren();
      if (d.status !== 'ok') { if (d.status === 'error') msg(el, 6, 'These figures did not load from ERPNext.', true); return; }
      const ks = pkeys(d.data);
      d.data.forEach((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = r.line;
        if (r.kind) tr.className = r.kind;
        tr.append(td(r.label));
        if (r.kind === 'sec') { tr.firstChild.colSpan = 1 + (extra.pre || []).length + ks.length + (extra.post || []).length; el.append(tr); return; }
        (extra.pre || []).forEach(([, f, fmt]) => tr.append(fmt ? fmt(r[f], r) : td(r[f] === undefined ? '' : r[f])));
        ks.forEach((k) => {
          const v = r[k];
          let cls = pclass(k);
          if (typeof v === 'number' && v < 0) cls += ' neg';
          if (extra.cell) cls += ' ' + extra.cell(r, k, v);
          tr.append(td(num(v, r.kind === 'pct'), cls.trim()));
        });
        (extra.post || []).forEach(([, f, fmt]) => tr.append(fmt ? fmt(r[f], r) : td(num(r[f], false))));
        el.append(tr);
      });
    });
  };
  return { pivot, th, td, msg, num, pkeys, plabel };
})();

// lede and KPI figures
[['period', 'period', (v) => v], ['l_rev', 'revenue_l', 'L'], ['l_np', 'np_l', 'L'], ['l_roce', 'roce_pct', 'P'],
 ['k_rev', 'revenue_l', 'L'], ['k_gpp', 'gp_pct', 'P'], ['k_bep', 'bep_month_l', 'L'], ['k_wc', 'wc_l', 'L'], ['k_ncf', 'ncf_l', 'L'],
 ['k_turns', 'inv_turns', 'X'], ['k_turns_rm', 'inv_turns_rm', 'X'], ['k_avginv', 'avg_inv_l', 'L'],
 ['k_roce', 'roce_pct', 'P'], ['k_ebit', 'ebit_l', 'L'], ['k_avgce', 'avg_ce_l', 'L'], ['k_ce', 'ce_l', 'L']].forEach(([name, field, fmt]) => {
  dash.draw(name, (el) => {
    const d = dash.data('ytd');
    if (d.status === 'loading') { el.textContent = ''; el.classList.add('dash-skeleton'); return; }
    el.classList.remove('dash-skeleton');
    const r = d.status === 'ok' && d.data && d.data[0];
    if (!r) { el.textContent = 'n/a'; return; }
    const v = r[field];
    el.textContent = typeof fmt === 'function' ? fmt(v) : fmt === 'L' ? '₹' + window.FW.fmtL(v) + ' L' : fmt === 'P' ? window.FW.fmtP(v) : d3.format('.2f')(v) + 'x';
  });
});

// 1 Financial Summary
window.FWD.pivot('fs', 'fs_head', 'fs_body', 'Monthly', { pre: [['Benchmark', 'bench']] });

// 4 Accrued FC & VC
window.FWD.pivot('afv', 'afv_head', 'afv_body', 'Cost head', { post: [['% of sales', 'pct', (v) => window.FWD.td(v === null || v === undefined ? '' : window.FW.fmtP(v))]] });

// 5 Cash FC & VC
window.FWD.pivot('cfv', 'cfv_head', 'cfv_body', 'Paid out', { pre: [['Type', 'tag', (v) => { const c = document.createElement('td'); if (v) { const s = document.createElement('span'); s.className = 'fw-chip' + (v === 'Variable' ? ' vc' : ''); s.textContent = v; c.append(s); } return c; }]] });

// 7 Budgeting
window.FWD.pivot('bud', 'bud_head', 'bud_body', 'Fixed cost head', {
  pre: [['Benchmark (monthly average)', 'bench', (v) => window.FWD.td(window.FW.fmtL(v))]],
  cell: (r, k, v) => (r.bench && typeof v === 'number' ? (v > r.bench * 1.1 ? 'bad' : v < r.bench * 0.9 ? 'good' : '') : '')
});

// month pickers for Accrued Accounts and Cash Flow
[['acc_month', 'acc_month'], ['cf_month', 'cf_month']].forEach(([name, param]) => {
  dash.draw(name, (sel) => {
    const d = dash.data('mon');
    const months = d.status === 'ok' ? d.data.map((r) => r.month) : [];
    sel.replaceChildren(...months.map((m) => new Option(window.FW.label(m), m)));
    sel.value = dash.params()[param] || months[months.length - 1] || '';
    sel.onchange = () => dash.setParams({ [param]: sel.value });
  });
});

// 2 Accrued Accounts and 3 Cash Flow tables
[['acc', 'acc_body', true], ['cfm', 'cf_body', false]].forEach(([src, name, hasVar]) => {
  dash.draw(name, (el) => {
    const d = dash.data(src);
    el.replaceChildren();
    if (d.status !== 'ok') { if (d.status === 'error') window.FWD.msg(el, 8, 'These figures did not load from ERPNext.', true); return; }
    d.data.forEach((r) => {
      const tr = document.createElement('tr'); tr.dataset.key = r.line; if (r.kind) tr.className = r.kind;
      tr.append(window.FWD.td(r.label));
      if (r.kind === 'sec') { tr.firstChild.colSpan = hasVar ? 8 : 7; el.append(tr); return; }
      const pct = r.kind === 'pct';
      const cells = hasVar ? ['plan', 'actual', 'var', 'w1', 'w2', 'w3', 'w4'] : ['plan', 'actual', 'w1', 'w2', 'w3', 'w4'];
      cells.forEach((f) => {
        const v = r[f];
        let cls = typeof v === 'number' && v < 0 ? 'neg' : '';
        if (f === 'var' && typeof v === 'number') cls = (['tvc', 'fc'].includes(r.line) ? v <= 0 : v >= 0) ? 'good' : 'bad';
        tr.append(window.FWD.td(window.FWD.num(v, pct), cls));
      });
      el.append(tr);
    });
  });
});

// plan editors
const fwPlanEditor = (name, param, fields) => dash.draw(name, (el) => {
  if (el.contains(document.activeElement)) return;
  const mon = dash.data('mon');
  const month = dash.params()[param] || (mon.status === 'ok' && mon.data.length ? mon.data[mon.data.length - 1].month : '');
  const plans = dash.data('plans');
  const p = plans.status === 'ok' ? (plans.data.find((x) => x.id === month) || {}) : {};
  el.replaceChildren();
  const inputs = {};
  fields.forEach(([key, label]) => {
    const lab = document.createElement('label'); lab.textContent = label;
    const inp = document.createElement('input'); inp.type = 'number'; inp.step = '0.1'; inp.inputMode = 'decimal';
    inp.value = p[key] === undefined || p[key] === null ? '' : p[key];
    lab.append(inp); el.append(lab); inputs[key] = inp;
  });
  const btn = document.createElement('button'); btn.className = 'fw-btn'; btn.textContent = 'Save plan';
  const st = document.createElement('span'); st.className = 'fw-saved';
  el.append(btn, st);
  btn.addEventListener('click', async () => {
    if (!month) return;
    const row = { month };
    ['revenue', 'tvc', 'fixed_cost', 'cash_in', 'cash_out'].forEach((k) => { if (p[k] !== undefined) row[k] = p[k]; });
    fields.forEach(([key]) => { const v = inputs[key].value; row[key] = v === '' ? null : Number(v); });
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('no db');
      await db.doc('data/plans/monthly/' + month).set(row);
      st.textContent = 'Saved for ' + window.FW.label(month);
    } catch (e) { st.textContent = 'Not saved. Only editors of this page can save plans.'; }
  });
});
fwPlanEditor('acc_plan', 'acc_month', [['revenue', 'Revenue'], ['tvc', 'TVC'], ['fixed_cost', 'Fixed cost']]);
fwPlanEditor('cf_plan', 'cf_month', [['cash_in', 'Total cash inflow'], ['cash_out', 'Total cash outflow']]);

// cash chart
dash.draw('cf_chart', (el) => {
  const d = dash.data('mon');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data.length) return;
  const rows = d.data;
  const W = Math.max(300, el.clientWidth), H = 220, m = { t: 20, r: 10, b: 24, l: 54 };
  const x = d3.scaleBand().domain(rows.map((r) => r.month)).range([m.l, W - m.r]).padding(0.25);
  const xi = d3.scaleBand().domain(['in', 'out']).range([0, x.bandwidth()]).padding(0.08);
  const mx = d3.max(rows, (r) => Math.max(r.cash_in, r.cash_out)) / 1e5;
  const mn = Math.min(0, d3.min(rows, (r) => (r.cash_in - r.cash_out) / 1e5));
  const y = d3.scaleLinear().domain([mn, mx * 1.1]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => '₹' + v + ' L')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${y(0)})`).call(d3.axisBottom(x).tickFormat((k) => window.FW.NAMES[+k.slice(5) - 1]).tickSizeOuter(0));
  const tip = document.createElement('div'); tip.className = 'fw-tip'; tip.hidden = true; el.append(tip);
  rows.forEach((r) => {
    [['in', r.cash_in, '#1f7a5a'], ['out', r.cash_out, '#a4243b']].forEach(([k, v, c]) => {
      svg.append('rect').attr('x', x(r.month) + xi(k)).attr('width', xi.bandwidth()).attr('y', y(v / 1e5)).attr('height', y(0) - y(v / 1e5)).attr('rx', 3).style('fill', c)
        .on('pointerenter pointermove', (ev) => { tip.textContent = window.FW.label(r.month) + ': cash ' + k + ' ₹' + window.FW.fmtL(v / 1e5) + ' L'; tip.hidden = false; const [px, py] = d3.pointer(ev, el); tip.style.left = Math.max(0, Math.min(el.clientWidth - tip.offsetWidth, px + 10)) + 'px'; tip.style.top = Math.max(0, py - 30) + 'px'; })
        .on('pointerleave', () => { tip.hidden = true; });
    });
  });
  svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.month) + x.bandwidth() / 2).y((r) => y((r.cash_in - r.cash_out) / 1e5))).style('fill', 'none').style('stroke', '#c9a227').attr('stroke-width', 3);
  svg.append('text').attr('x', m.l).attr('y', 12).text('Green: cash in · Crimson: cash out · Gold line: net cash flow').style('font-size', '11px').style('fill', 'var(--cds-text-secondary)');
});

// 6 Receivables
dash.draw('rec_kpis', (el) => {
  const d = dash.data('recb');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const colors = ['#1f7a5a', '#c9a227', '#6b2d5c', '#a4243b', '#1f3a8a'];
  d.data.filter((r) => r.amount_l !== null).forEach((r, i) => {
    const k = document.createElement('div'); k.className = 'fw-kpi'; k.style.setProperty('--k', colors[i % colors.length]);
    const a = document.createElement('div'); a.className = 'k'; a.textContent = r.bucket + ' · ' + r.accounts + ' accounts';
    const b = document.createElement('div'); b.className = 'v'; b.textContent = '₹' + window.FW.fmtL(r.amount_l) + ' L';
    k.append(a, b); el.append(k);
  });
});
dash.draw('rec_body', (el) => {
  const d = dash.data('recb');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') window.FWD.msg(el, 6, 'Receivables did not load from ERPNext.', true); return; }
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.bucket; if (r.bucket === 'Total receivables') tr.className = 'tot';
    [r.bucket, r.accounts === null ? 'enter manually' : String(r.accounts), r.invoices === null ? '' : String(r.invoices), window.FWD.num(r.amount_l), r.share_pct === null ? '' : window.FW.fmtP(r.share_pct), window.FWD.num(r.group_l)].forEach((v, i) => tr.append(window.FWD.td(v, i === 3 && r.bucket === 'More than 90 days' ? 'bad' : '')));
    el.append(tr);
  });
});
dash.draw('rect_body', (el) => {
  const d = dash.data('rect');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.customer;
    tr.append(window.FWD.td(r.customer + (r.group ? '  (group company)' : '')));
    [r.total_l, r.b30, r.b60, r.b90, r.b90p].forEach((v, i) => tr.append(window.FWD.td(window.FWD.num(v), i === 4 && v > 0 ? 'bad' : '')));
    tr.append(window.FWD.td(r.oldest));
    el.append(tr);
  });
});

// 8 Cost Cutting
dash.draw('cut_body_v1_unused', (el) => {
  if (el.contains(document.activeElement)) return;
  const d = dash.data('cuts');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') window.FWD.msg(el, 8, 'Cost heads did not load from ERPNext.', true); return; }
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.line;
    tr.append(window.FWD.td(r.label), window.FWD.td(window.FWD.num(r.avg6_l)));
    const mk = (type, val, w) => { const c = document.createElement('td'); const i = document.createElement('input'); i.type = type; i.value = val === null || val === undefined ? '' : val; i.style.width = w; i.style.font = 'inherit'; i.style.padding = '4px 6px'; i.style.border = '1px solid var(--color-border-line)'; i.style.borderRadius = '6px'; i.style.background = 'var(--color-bg)'; i.style.color = 'var(--color-fg)'; c.append(i); return [c, i]; };
    const [c1, t] = mk('number', r.target_pct, '70px');
    const sv = window.FWD.td(window.FWD.num(r.saving_l));
    const [c2, o] = mk('text', r.owner, '140px');
    const [c3, du] = mk('date', r.due, '140px');
    const [c4, pr] = mk('text', r.progress, '180px');
    const cb = document.createElement('td'); const b = document.createElement('button'); b.className = 'fw-btn'; b.textContent = 'Save'; cb.append(b);
    b.addEventListener('click', async () => {
      try {
        const db = await claude.use('db');
        if (!db) throw new Error('no db');
        await db.doc('data/plans/cost_cutting/' + r.line).set({ head: r.label, target_pct: t.value === '' ? null : Number(t.value), owner: o.value, due: du.value, progress: pr.value });
        b.textContent = 'Saved';
      } catch (e) { b.textContent = 'Not saved'; b.title = 'Only editors of this page can save.'; }
    });
    tr.append(c1, sv, c2, c3, c4, cb);
    el.append(tr);
  });
});
dash.draw('cut_note_v1_unused', (el) => {
  const d = dash.data('cuts');
  if (d.status !== 'ok') { el.textContent = ''; return; }
  const tot = d.data.reduce((a, r) => a + (r.saving_l || 0), 0);
  el.textContent = tot ? 'Targets set so far would save about ₹' + window.FW.fmtL(tot) + ' L a month.' : 'No targets saved yet.';
});

// 9 G.P. Sheet
dash.draw('gp_body', (el) => {
  const d = dash.data('gpp');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') window.FWD.msg(el, 8, 'These figures did not load from ERPNext.', true); return; }
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.line; if (r.kind) tr.className = r.kind;
    tr.append(window.FWD.td(r.label));
    [[r.rev_l], [r.rev_share, 1], [r.vc_l], [r.vc_pct, 1], [r.gp_pct, 1], [r.gp_l], [r.gp_share, 1]].forEach(([v, p]) => tr.append(window.FWD.td(window.FWD.num(v, p), typeof v === 'number' && v < 0 ? 'neg' : '')));
    el.append(tr);
  });
});
dash.draw('gpc_body', (el) => {
  const d = dash.data('gpc');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.label;
    tr.append(window.FWD.td(r.label), window.FWD.td(window.FWD.num(r.rev_l)), window.FWD.td(window.FW.fmtP(r.rev_share)), window.FWD.td(String(r.invoices)));
    el.append(tr);
  });
});

// 10 Break-even
const fwSimple = (name, src, cols) => dash.draw(name, (el) => {
  const d = dash.data(src);
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') window.FWD.msg(el, cols.length + 1, 'These figures did not load from ERPNext.', true); return; }
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.line || r.step || r.label; if (r.kind) tr.className = r.kind;
    cols.forEach(([f, fmt]) => {
      const v = r[f];
      const text = fmt === 'L' ? window.FWD.num(v) : fmt === 'P' ? window.FWD.num(v, true) : fmt === 'N' ? (v === null || v === undefined ? '' : new Intl.NumberFormat('en-IN').format(v)) : (v === null || v === undefined ? '' : String(v));
      tr.append(window.FWD.td(text, typeof v === 'number' && v < 0 ? 'neg' : ''));
    });
    el.append(tr);
  });
});
fwSimple('split_body', 'split', [['label'], ['amt_l', 'L'], ['pct_sales', 'P'], ['nature']]);
fwSimple('bepl_body', 'bepl', [['label'], ['sales_l', 'L'], ['vc_pct', 'P'], ['gp_pct', 'P'], ['direct_fc_l', 'L'], ['oh_l', 'L'], ['fc_l', 'L'], ['bep_l', 'L'], ['mos_pct', 'P'], ['units', 'N'], ['price_l', 'L'], ['bep_units', 'N']]);
fwSimple('bepw_body', 'bepw', [['step'], ['what'], ['value']]);
fwSimple('cea_body', 'ce_assets', [['label'], ['amt_l', 'L']]);
fwSimple('cef_body', 'ce_funds', [['label'], ['amt_l', 'L']]);
fwSimple('roce_body', 'roce_is', [['label'], ['value']]);

fwSimple('bepd_body', 'bepd', [['label'], ['share_pct', 'P'], ['sales_l', 'L'], ['vc_l', 'L'], ['vc_pct', 'P'], ['gp_l', 'L'], ['gp_pct', 'P'], ['own_fc_l', 'L'], ['sh_fc_l', 'L'], ['fc_l', 'L'], ['bep_l', 'L'], ['mos_pct', 'P']]);
fwSimple('bepdm_body', 'bepd', [['label'], ['sales_m_l', 'L'], ['bep_m_l', 'L'], ['own_bep_m_l', 'L']]);
fwSimple('bepdsh_body', 'bepd_sh', [['label'], ['rev_l', 'L'], ['vc_l', 'L'], ['fc_l', 'L'], ['mt_l', 'L'], ['comp_l', 'L']]);

dash.draw('bepd_cards', (el) => {
  const d = dash.data('bepd');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const C = { 'Machine Tools Division': '#1f3a8a', 'Components Division': '#6b2d5c', Combined: '#14213d' };
  d.data.forEach((r) => {
    const k = document.createElement('div'); k.className = 'fw-kpi'; k.style.setProperty('--k', C[r.line] || '#1f3a8a');
    const ok = r.mos_pct !== null && r.mos_pct >= 0;
    k.innerHTML = '<div class="k"></div><div class="v"></div><div class="fw-sm"></div>';
    k.children[0].textContent = r.label + ': break-even per month';
    k.children[1].textContent = r.bep_m_l === null ? 'No break-even' : '₹' + window.FWD.num(r.bep_m_l) + ' L';
    k.children[2].textContent = 'Average sales ₹' + window.FWD.num(r.sales_m_l) + ' L a month, ' + (r.mos_pct === null ? 'GP is not positive' : (ok ? Math.round(r.mos_pct) + '% above break-even' : Math.round(-r.mos_pct) + '% below break-even'));
    k.children[2].style.color = ok ? '#1f7a5a' : '#a4243b';
    el.append(k);
  });
});

dash.draw('bepd_chart', (el) => {
  const d = dash.data('bepd');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data.length) return;
  const rows = d.data;
  el.style.minHeight = 'auto';
  const W = Math.max(300, el.clientWidth || ((el.closest('.fw') || {}).clientWidth || 800) - 48), rowH = 40, H = rows.length * rowH + 30, padL = W < 500 ? 110 : 160, padR = 60;
  const mx = d3.max(rows, (r) => Math.max(r.sales_m_l || 0, r.bep_m_l || 0));
  const x = d3.scaleLinear().domain([0, mx * 1.05]).range([padL, W - padR]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`);
  svg.append('text').attr('x', 0).attr('y', 12).text(W < 500 ? 'Bar: sales a month · Gold: break-even (₹ L)' : 'Bar: average sales a month · Gold mark: break-even a month (₹ lakh)').style('font-size', '11px').style('fill', 'var(--cds-text-secondary)');
  rows.forEach((r, i) => {
    const y = 26 + i * rowH;
    svg.append('text').attr('x', 0).attr('y', y + 16).text(r.label).style('font-size', '12px').style('font-weight', r.kind === 'tot' ? '600' : '400').style('fill', 'var(--color-fg)');
    const ok = r.bep_m_l !== null && r.sales_m_l >= r.bep_m_l;
    svg.append('rect').attr('x', x(0)).attr('y', y).attr('width', Math.max(0, x(r.sales_m_l) - x(0))).attr('height', 24).attr('rx', 4).style('fill', ok ? '#1f7a5a' : '#a4243b');
    if (r.bep_m_l !== null) svg.append('rect').attr('x', Math.min(x(r.bep_m_l), W - padR) - 2).attr('y', y - 4).attr('width', 5).attr('height', 32).style('fill', '#c9a227');
    svg.append('text').attr('x', Math.min(x(Math.max(r.sales_m_l, r.bep_m_l || 0)), W - padR) + 8).attr('y', y + 16).text(r.mos_pct === null ? 'no BEP' : (r.mos_pct >= 0 ? '+' : '') + r.mos_pct.toFixed(0) + '%').style('font-size', '11px').style('fill', ok ? '#1f7a5a' : '#a4243b');
  });
});

dash.draw('bepdled_body', (el) => {
  const d = dash.data('bepd_led');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const box = el.closest('section').querySelector('.fw-led-q');
  const q = box ? box.value.trim().toLowerCase() : '';
  const F = (v) => window.FWD.num(v);
  d.data.forEach((r) => {
    if (q && r.kind === '' && !r.label.toLowerCase().includes(q)) return;
    const tr = document.createElement('tr'); tr.dataset.key = r.line; if (r.kind) tr.className = r.kind;
    if (r.kind === 'sec') { const td = document.createElement('td'); td.colSpan = 10; td.textContent = r.label; td.className = 'fw-led-h'; tr.append(td); el.append(tr); return; }
    [r.label, F(r.tot_l), F(r.mt_tag_l), F(r.co_tag_l), F(r.cm_l), r.untag_pct === null ? '' : r.untag_pct + '%', F(r.cm_mt_l), F(r.cm_co_l), F(r.mt_l), F(r.co_l)].forEach((t, i) => {
      const v = [null, r.tot_l, r.mt_tag_l, r.co_tag_l, r.cm_l, null, r.cm_mt_l, r.cm_co_l, r.mt_l, r.co_l][i];
      const td = window.FWD.td(t, typeof v === 'number' && v < 0 ? 'neg' : '');
      if (i === 4 && r.cm_l) td.style.color = '#a4243b';
      tr.append(td);
    });
    el.append(tr);
  });
  if (box && !box.dataset.wired) { box.dataset.wired = '1'; box.addEventListener('input', () => dash.draw('bepdled_body')); }
});

dash.draw('bepd_share', (el) => {
  const d = dash.data('bepd_led');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data.length) return;
  const s = d.data[0].share_mt_pct;
  el.textContent = 'Untagged amounts are shared ' + s.toFixed(1) + '% to Machine Tools and ' + (100 - s).toFixed(1) + '% to Components, the two divisions’ share of tagged sales.';
});

dash.draw('bep_chart', (el) => {
  const d = dash.data('bepl');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const rows = d.data.filter((r) => r.kind !== 'tot');
  if (!rows.length) return;
  const W = Math.max(300, el.clientWidth), rowH = 34, H = rows.length * rowH + 30, padL = 150, padR = 60;
  const mx = d3.max(rows, (r) => Math.max(r.sales_l || 0, r.bep_l || 0));
  const x = d3.scaleLinear().domain([0, mx * 1.05]).range([padL, W - padR]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.append('text').attr('x', 0).attr('y', 12).text('Bar: sales · Gold mark: break-even sales (₹ lakh)').style('font-size', '11px').style('fill', 'var(--cds-text-secondary)');
  rows.forEach((r, i) => {
    const y = 24 + i * rowH;
    svg.append('text').attr('x', 0).attr('y', y + 15).text(r.label).style('font-size', '12px').style('fill', 'var(--color-fg)');
    const ok = r.bep_l !== null && r.sales_l >= r.bep_l;
    svg.append('rect').attr('x', x(0)).attr('y', y).attr('width', Math.max(0, x(r.sales_l) - x(0))).attr('height', 22).attr('rx', 4).style('fill', ok ? '#1f7a5a' : '#a4243b');
    if (r.bep_l !== null) svg.append('rect').attr('x', Math.min(x(r.bep_l), W - padR) - 2).attr('y', y - 4).attr('width', 5).attr('height', 30).style('fill', '#c9a227');
    svg.append('text').attr('x', Math.min(x(Math.max(r.sales_l, r.bep_l || 0)), W - padR) + 8).attr('y', y + 15).text(r.mos_pct === null ? 'no BEP' : (r.mos_pct >= 0 ? '+' : '') + r.mos_pct.toFixed(0) + '%').style('font-size', '11px').style('fill', ok ? '#1f7a5a' : '#a4243b');
  });
});
