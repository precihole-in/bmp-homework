/*
 * Break-even: books view against management view.
 * Management adjustments (saved by admins at data/plans/monthly/mgmt):
 *   { items: [ { label, key, to_fixed, addback: { 'YYYY-MM': lakh, ... } } ] }
 * key = an account (PSPL books carry accounts) or "cls|head" (PMT carries heads only).
 * to_fixed = the cost does not move with sales, so move it from variable to fixed cost.
 * addback = cost carried for another company; a month with no figure takes the last figure before it.
 */
(function () {
  'use strict';
  const base = (a) => String(a || '').replace(/ - (PSPL|PMT|PMTPL|PAPL)$/, '');
  const DEFAULTS = {
    PSPL: [
      { label: 'PAPL design fee (Professional Fees Technical)', key: 'Professional Fees Technical', to_fixed: true,
        addback: { '2026-04': 25, '2026-07': 25, '2026-10': 12.5 } },
      { label: 'Plot A-197 used by PAPL (in Lease Rent)', key: 'Lease Rent', to_fixed: false,
        addback: { '2026-04': 9.2 } }
    ],
    PMT: []
  };
  const items = (plans) => {
    const p = (plans || []).find((x) => x.id === 'mgmt');
    return p && Array.isArray(p.items) ? p.items : (DEFAULTS[(window.WB && WB.company) || ''] || []);
  };
  const monthAmt = (it, m) => {
    const ks = Object.keys(it.addback || {}).filter((k) => k <= m && it.addback[k] !== null && it.addback[k] !== '').sort();
    return ks.length ? Number(it.addback[ks[ks.length - 1]]) || 0 : 0;
  };
  const rowKey = (r) => (r.account ? base(r.account) : r.cls + '|' + r.head);
  window.FWM = { base, items, monthAmt, rowKey };

  dash.calc('mgmt_adj', {
    inputs: ['mon', 'heads', 'plans'],
    title: 'Management adjustments',
    description: 'Each adjustment for the closed months: the cost moved from variable to fixed, and the amount added back as carried for another company, in rupees lakh.',
    fn: (mon, heads, plans) => {
      const months = mon.map((r) => r.month);
      const L = (v) => Math.round(v / 1e4) / 10;
      return items(plans).map((it, i) => {
        const tvc = heads.filter((r) => r.cls === 'TVC' && months.includes(r.month) && rowKey(r) === it.key).reduce((a, r) => a + (+r.amount), 0);
        const booked = heads.filter((r) => (r.cls === 'TVC' || r.cls === 'Fixed cost') && months.includes(r.month) && rowKey(r) === it.key).reduce((a, r) => a + (+r.amount), 0);
        const add = months.reduce((a, m) => a + monthAmt(it, m), 0);
        return { line: 'adj' + i, label: it.label || it.key, key: it.key, booked_l: L(booked), moved_l: it.to_fixed ? L(tvc) : 0, addback_l: Math.round(add * 10) / 10 };
      });
    }
  });

  dash.calc('bepv', {
    inputs: ['mon', 'mgmt_adj'],
    title: 'Break-even: books view and management view',
    description: 'Sales, gross profit, fixed cost and break-even for the closed months as booked, and after the management adjustments, in rupees lakh.',
    fn: (mon, adj) => {
      if (!mon.length) return [];
      const n = mon.length, s = (k) => mon.reduce((a, r) => a + r[k], 0) / 1e5;
      const rev = s('revenue'), tvc = s('tvc'), fc = s('fc');
      const moved = adj.reduce((a, r) => a + r.moved_l, 0), add = adj.reduce((a, r) => a + r.addback_l, 0);
      const view = (t, f) => { const gp = rev - t, g = gp / rev, bep = g > 0 ? f / g : null; return { t, f, gp, g, bep, op: gp - f }; };
      const b = view(tvc, fc), m = view(tvc - moved, fc + moved - add);
      const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
      const row = (line, label, bv, mv, kind, pct) => ({ line, label, books: r1(bv), mgmt: r1(mv), diff: bv === null || mv === null ? null : r1(mv - bv), kind: kind || '', pct: !!pct });
      return [
        row('rev', 'Sales', rev, rev),
        row('vc', 'Variable cost', b.t, m.t),
        row('gp', 'Gross profit', b.gp, m.gp, 'tot'),
        row('gpp', 'Gross profit %', b.g * 100, m.g * 100, '', true),
        row('fc', 'Fixed cost', b.f, m.f),
        row('op', 'Operating profit (before interest)', b.op, m.op, 'tot'),
        row('opp', 'Operating profit %', b.op / rev * 100, m.op / rev * 100, '', true),
        row('bep', 'Break-even sales for ' + n + ' months', b.bep, m.bep),
        row('bepm', 'Break-even per month', b.bep === null ? null : b.bep / n, m.bep === null ? null : m.bep / n, 'tot'),
        row('avg', 'Average sales per month', rev / n, rev / n),
        row('head', 'Headroom over break-even', b.bep ? (rev / b.bep - 1) * 100 : null, m.bep ? (rev / m.bep - 1) * 100 : null, 'tot', true)
      ];
    }
  });

  const fl = (v) => (v === null || v === undefined ? '' : new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v));
  const td = (t, cls) => { const e = document.createElement('td'); e.textContent = t; if (cls) e.className = cls; return e; };

  dash.draw('bepv_body', (el) => {
    const d = dash.data('bepv');
    el.replaceChildren();
    if (d.status !== 'ok') return;
    d.data.forEach((r) => {
      const tr = document.createElement('tr'); tr.dataset.key = r.line; if (r.kind) tr.className = r.kind;
      const f = (v) => (v === null ? '' : r.pct ? fl(v) + '%' : fl(v));
      const df = r.diff === null || Math.abs(r.diff) < 0.05 ? '' : (r.diff > 0 ? '+' : '') + f(r.diff).replace('%', r.pct ? ' pts' : '');
      tr.append(td(r.label), td(f(r.books)), td(f(r.mgmt)), td(df));
      el.append(tr);
    });
  });

  dash.draw('bepv_chart', (el) => {
    const d = dash.data('bepv');
    el.replaceChildren();
    if (d.status !== 'ok' || !d.data.length) return;
    const g = (k) => d.data.find((r) => r.line === k);
    const avg = g('avg').books, rows = [['Books view', g('bepm').books, g('head').books], ['Management view', g('bepm').mgmt, g('head').mgmt]];
    const W = Math.max(320, el.clientWidth), H = 120, padL = 140, padR = 150;
    const x = d3.scaleLinear().domain([0, Math.max(avg, rows[0][1] || 0, rows[1][1] || 0) * 1.08]).range([padL, W - padR]);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    svg.append('text').attr('x', 0).attr('y', 12).text('Bar: break-even sales a month · Line: average sales a month (₹ lakh)').style('font-size', '11px').style('fill', 'var(--cds-text-secondary)');
    rows.forEach(([lab, v, h], i) => {
      const y = 30 + i * 40;
      svg.append('text').attr('x', 0).attr('y', y + 15).text(lab).style('font-size', '12px').style('fill', 'var(--color-fg)');
      if (v === null) return;
      svg.append('rect').attr('x', x(0)).attr('y', y).attr('width', x(v) - x(0)).attr('height', 22).attr('rx', 4).style('fill', i ? '#1f3a8a' : '#9aa3b5');
      svg.append('text').attr('x', x(v) - 6).attr('y', y + 15).attr('text-anchor', 'end').text(fl(v)).style('font-size', '11px').style('fill', '#fff');
      svg.append('text').attr('x', x(avg) + 8).attr('y', y + 15).text((h >= 0 ? '+' : '') + Math.round(h) + '% headroom').style('font-size', '11px').style('fill', h >= 15 ? '#1f7a5a' : h >= 0 ? '#9a6b00' : '#a4243b');
    });
    svg.append('line').attr('x1', x(avg)).attr('x2', x(avg)).attr('y1', 24).attr('y2', 30 + 40 + 26).style('stroke', 'var(--color-fg)').style('stroke-width', 2);
    svg.append('text').attr('x', x(avg)).attr('y', H - 4).attr('text-anchor', 'middle').text('Average ' + fl(avg)).style('font-size', '11px').style('fill', 'var(--color-fg)');
  });

  // adjustments: a read-only list for viewers, an editor for admins
  dash.draw('mgmt_edit', (el) => {
    if (el.contains(document.activeElement)) return;
    const mon = dash.data('mon'), heads = dash.data('heads'), plans = dash.data('plans'), adj = dash.data('mgmt_adj');
    el.replaceChildren();
    if (mon.status !== 'ok' || heads.status !== 'ok') return;
    const months = mon.data.map((r) => r.month);
    const its = JSON.parse(JSON.stringify(items(plans.status === 'ok' ? plans.data : [])));
    const edit = !!(window.WB && WB.canEdit);
    const opts = [...new Set(heads.data.filter((r) => r.cls === 'TVC' || r.cls === 'Fixed cost').map(rowKey))].sort();
    const ml = (m) => (window.FW && window.FW.label ? window.FW.label(m) : m);
    const tbl = document.createElement('table'); tbl.className = 'fw-t';
    const hr = document.createElement('tr');
    ['Adjustment', 'Account or head', 'Variable → fixed', 'Booked', 'Moved', ...months.map(ml), 'Added back', ''].forEach((h) => { const th = document.createElement('th'); th.textContent = h; hr.append(th); });
    const th = document.createElement('thead'); th.append(hr); tbl.append(th);
    const tb = document.createElement('tbody'); tbl.append(tb);
    const draw = () => {
      tb.replaceChildren();
      if (!its.length) { const tr = document.createElement('tr'); const c = td('No adjustments. The management view equals the books view.'); c.colSpan = months.length + 8; c.style.textAlign = 'left'; tr.append(c); tb.append(tr); }
      its.forEach((it, i) => {
        const a = (adj.status === 'ok' && adj.data[i] && adj.data[i].key === it.key) ? adj.data[i] : null;
        const tr = document.createElement('tr');
        if (edit) {
          const c1 = document.createElement('td'); const lab = document.createElement('input'); lab.value = it.label || ''; lab.style.width = '240px'; lab.oninput = () => { it.label = lab.value; }; c1.append(lab);
          const c2 = document.createElement('td'); const sel = document.createElement('select'); sel.style.maxWidth = '240px';
          ['', ...opts].forEach((o) => { const op = document.createElement('option'); op.value = o; op.textContent = o ? o.replace('|', ': ') : 'Choose…'; if (o === it.key) op.selected = true; sel.append(op); });
          sel.onchange = () => { it.key = sel.value; };
          c2.append(sel);
          const c3 = document.createElement('td'); const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!it.to_fixed; cb.onchange = () => { it.to_fixed = cb.checked; }; c3.append(cb);
          tr.append(c1, c2, c3, td(a ? fl(a.booked_l) : ''), td(a ? fl(a.moved_l) : ''));
          months.forEach((m) => {
            const c = document.createElement('td'); const inp = document.createElement('input'); inp.type = 'number'; inp.step = '0.1'; inp.style.width = '64px';
            const own = it.addback && it.addback[m] !== undefined && it.addback[m] !== null ? it.addback[m] : '';
            inp.value = own; inp.placeholder = fl(monthAmt(it, m));
            inp.oninput = () => { it.addback = it.addback || {}; if (inp.value === '') delete it.addback[m]; else it.addback[m] = Number(inp.value); };
            c.append(inp); tr.append(c);
          });
          tr.append(td(a ? fl(a.addback_l) : ''));
          const c9 = document.createElement('td'); const del = document.createElement('button'); del.type = 'button'; del.className = 'fw-btn'; del.textContent = 'Remove'; del.style.padding = '4px 10px';
          del.onclick = () => { its.splice(i, 1); draw(); }; c9.append(del); tr.append(c9);
        } else {
          tr.append(td(it.label || it.key), td(String(it.key || '').replace('|', ': ')), td(it.to_fixed ? 'Yes' : 'No'), td(a ? fl(a.booked_l) : ''), td(a ? fl(a.moved_l) : ''));
          months.forEach((m) => tr.append(td(fl(monthAmt(it, m)))));
          tr.append(td(a ? fl(a.addback_l) : ''), td(''));
        }
        tb.append(tr);
      });
    };
    draw();
    const wrap = document.createElement('div'); wrap.className = 'fw-wrap'; wrap.append(tbl); el.append(wrap);
    if (!edit) return;
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap';
    const addB = document.createElement('button'); addB.type = 'button'; addB.className = 'fw-btn'; addB.textContent = '+ Add adjustment';
    addB.onclick = () => { its.push({ label: '', key: '', to_fixed: false, addback: {} }); draw(); };
    const save = document.createElement('button'); save.type = 'button'; save.className = 'fw-btn'; save.textContent = 'Save adjustments';
    const st = document.createElement('span'); st.className = 'fw-saved';
    save.onclick = async () => {
      const clean = its.filter((it) => it.key).map((it) => ({ label: it.label || it.key, key: it.key, to_fixed: !!it.to_fixed, addback: it.addback || {} }));
      st.textContent = 'Saving…';
      try {
        const db = await claude.use('db');
        if (!db) throw new Error('no db');
        await db.doc('data/plans/monthly/mgmt').set({ items: clean });
        st.textContent = 'Saved. The management view is updated.';
      } catch (e) { st.textContent = 'Not saved. Only admins can save adjustments.'; }
    };
    const note = document.createElement('span'); note.className = 'fw-sub'; note.style.margin = '0';
    note.textContent = 'A blank month takes the figure of the month before it (shown faded).';
    bar.append(addB, save, st, note); el.append(bar);
  });
})();
