/* Cost Cutting: "Dig in" under each ledger. Shows, for the last six closed months, who we paid, what we bought,
   the biggest bills, the department (cost centre) split and the month trend, from WB.inputs.cutdig (built nightly). */
(() => {
  const css = `
.fw-dig-btn{margin-left:8px;border:1px solid var(--color-border-line,#d9dee8);background:var(--color-bg,#fff);color:#2b55c7;border-radius:999px;padding:1px 9px;font:600 11.5px/18px inherit;cursor:pointer;white-space:nowrap}
.fw-dig-btn[aria-expanded="true"]{background:#2b55c7;color:#fff;border-color:#2b55c7}
tr.fw-dig>td{padding:0!important;background:#f6f8fd}
.fw-dg{position:sticky;left:0;box-sizing:border-box;padding:14px 16px 16px;display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr));font-size:12.5px}
.fw-dg .hd{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;color:#2a3450}
.fw-dg .hd b{font-size:14px}
.fw-dg .bars{display:flex;gap:4px;align-items:flex-end;height:34px}
.fw-dg .bars i{display:block;width:22px;background:#9bb3ee;border-radius:3px 3px 0 0;position:relative}
.fw-dg .bars i span{position:absolute;bottom:-15px;left:50%;transform:translateX(-50%);font-size:9.5px;color:#7a8396;font-style:normal}
.fw-dg .box{background:#fff;border:1px solid #e3e7ef;border-radius:12px;padding:10px 12px;min-width:0}
.fw-dg .box.w{grid-column:1/-1}
.fw-dg h5{margin:0 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#5b6478}
.fw-dg table{width:100%;border-collapse:collapse}
.fw-dg td,.fw-dg th{padding:4px 6px;border-bottom:1px solid #f0f2f7;text-align:left;vertical-align:top;font-weight:400}
.fw-dg th{font-size:11px;color:#7a8396!important;font-weight:600;background:transparent!important;border-bottom:1px solid #e3e7ef;text-transform:none;letter-spacing:0;position:static!important}
.fw-dg td{background:transparent;color:#14213d;font-size:12.5px}
.fw-dg td.n,.fw-dg th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.fw-dg .sh{display:inline-block;height:6px;border-radius:3px;background:#2b55c7;opacity:.7;vertical-align:middle;margin-right:6px}
.fw-dg tr.pick{cursor:pointer}.fw-dg tr.pick:hover td{background:#f3f6ff}.fw-dg tr.on td{background:#e8efff;font-weight:600}
.fw-dg .mut{color:#7a8396}
.fw-dg div,.fw-dg td{white-space:normal}.fw-dg td.n{white-space:nowrap}
.fw-dg .note{grid-column:1/-1;color:#5b6478;font-size:12px}
.fw-dg .rm{color:#5b6478;font-size:11.5px}
.fw-dg .nar{font-size:10px;color:#8a6d1f;background:#fbf3dc;border-radius:999px;padding:0 6px;white-space:nowrap}
@media (max-width:760px){.fw-dg{grid-template-columns:minmax(0,1fr)}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const D = () => (window.WB && WB.inputs && WB.inputs.cutdig) || null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L = (v) => (v < 0 ? '−' : '') + '₹' + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' L';
  const Lk = (v) => { const r = Math.abs(v) * 1e5; return (v < 0 ? '−' : '') + '₹' + (r >= 1e5 ? (r / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' L' : Math.round(r).toLocaleString('en-IN')); };
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mlab = (m) => MN[+m.slice(5) - 1] || m;
  const fd = (d) => { const p = String(d).split('-'); return p.length === 3 ? +p[2] + ' ' + MN[+p[1] - 1] : d; };
  const open = new Set();
  const KINDS = /^(Month-end provisions|Provisions reversed|Corrections and transfers|Prepaid cost|Depreciation \(book|Staff reimbursements|Entered and reversed)/;

  function panel(acct, o, d, ncols){
    const tr = document.createElement('tr'); tr.className = 'fw-dig'; tr.dataset.acct = acct;
    const td = document.createElement('td'); td.colSpan = ncols; tr.append(td);
    const g = document.createElement('div'); g.className = 'fw-dg'; td.append(g);
    const wrap = document.querySelector('#cut .fw-wrap'); if (wrap) g.style.width = (wrap.clientWidth - 2) + 'px';
    if (!o) { g.innerHTML = `<div class="note">No bill detail for this ledger. ${/salar|wage|incentive|esic|provident|pension|bonus|remuneration|leave|director/i.test(acct) ? 'Salary ledgers show only the department split, and these entries carry no department tag in ERPNext yet.' : 'It had no entries in the last six closed months, or it is a book entry such as depreciation.'}</div>`; return tr; }
    const ms = d.months || [];
    const mv = ms.map((m) => o.mo[m] || 0), mx = Math.max(0.0001, ...mv.map(Math.abs));
    const avg = o.total / (ms.length || 1);
    const sup = o.sup || [], top3 = sup.filter((s) => !/^\(|^Others/.test(s[0])).slice(0, 3).reduce((a, s) => a + s[1], 0);
    const hd = document.createElement('div'); hd.className = 'hd';
    hd.innerHTML = `<b>${esc(acct.replace(/ - [A-Z0-9]+$/, ''))}</b><span>${mlab(d.from)} to ${mlab(d.to)}: <b>${L(o.total)}</b>, about ${L(avg)} a month${o.nbills ? ', ' + o.nbills + ' bills' : ''}${top3 && o.total > 0 ? ', top 3 payees ' + Math.round(top3 / o.total * 100) + '%' : ''}</span>`;
    const bars = document.createElement('div'); bars.className = 'bars'; bars.title = 'Month by month';
    ms.forEach((m, i) => { const b = document.createElement('i'); b.style.height = Math.max(2, Math.abs(mv[i]) / mx * 30) + 'px'; if (mv[i] < 0) b.style.background = '#e7a3ad'; b.title = mlab(m) + ': ' + L(mv[i]); b.innerHTML = `<span>${mlab(m)[0]}</span>`; bars.append(b); });
    hd.append(bars); g.append(hd);

    if (o.sal) {
      g.insertAdjacentHTML('beforeend', `<div class="note">Salary ledger: shown by department only, no names or individual amounts.</div>`);
      g.append(ccBox(o, true));
      return tr;
    }
    let pick = '';
    const supB = document.createElement('div'); supB.className = 'box';
    const itemsB = document.createElement('div'); itemsB.className = 'box';
    const billsB = document.createElement('div'); billsB.className = 'box w';
    const drawSup = () => {
      const pos = Math.max(0.0001, ...sup.map((s) => s[1]));
      supB.innerHTML = `<h5>Who we paid</h5><table><tr><th>Payee</th><th class="n">Amount</th><th class="n">Bills</th></tr>${sup.map((s) => `<tr class="pick${pick === s[0] ? ' on' : ''}" data-s="${esc(s[0])}"><td><span class="sh" style="width:${Math.max(2, Math.max(0, s[1]) / pos * 46)}px"></span>${KINDS.test(s[0]) ? '<i class="mut">' + esc(s[0]) + '</i>' : esc(s[0])}${s[3] && !KINDS.test(s[0]) ? ' <span class="nar" title="Payee read from the bill narration">from narration</span>' : ''}</td><td class="n">${L(s[1])}</td><td class="n">${s[2] || ''}</td></tr>`).join('')}</table><div class="mut" style="margin-top:6px">Tap a payee to see only their items and bills. Where a bill had no payee, it is read from the narration: a supplier named in it, or the kind of entry (provision, reversal, correction).</div>`;
      supB.querySelectorAll('tr.pick').forEach((r) => r.addEventListener('click', () => { pick = pick === r.dataset.s ? '' : r.dataset.s; drawSup(); drawItems(); drawBills(); }));
    };
    const drawItems = () => {
      const it = (o.items || []).filter((x) => !pick || x[1] === pick);
      if (!(o.items || []).length) { itemsB.innerHTML = `<h5>What we bought</h5><div class="mut">No item lines on these bills. The remark on each bill below says what it was for.</div>`; return; }
      itemsB.innerHTML = `<h5>What we bought</h5><table><tr><th>Item</th><th class="n">Qty</th><th class="n">Amount</th><th class="n">Avg rate</th></tr>${it.map((x) => `<tr><td>${esc(x[0])}<div class="rm">${esc(x[1])}</div></td><td class="n">${x[2] ? x[2].toLocaleString('en-IN') + ' ' + esc(x[3]) : ''}</td><td class="n">${L(x[4])}</td><td class="n">${x[2] ? Lk(x[4] / x[2]) : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="mut">No item lines for this payee.</td></tr>'}</table>${o.itemsMore && !pick ? `<div class="mut">and ${o.itemsMore} smaller item lines</div>` : ''}`;
    };
    const drawBills = () => {
      const bl = (o.bills || []).filter((b) => !pick || b[2] === pick);
      billsB.innerHTML = `<h5>Biggest bills${d.note ? ` <span class="mut" style="text-transform:none;letter-spacing:0;font-weight:400">(${esc(d.note)})</span>` : ''}</h5><table><tr><th>Date</th><th>Bill</th><th>Paid to</th><th>What for</th><th class="n">Amount</th></tr>${bl.map((b) => `<tr><td>${fd(b[0])}</td><td class="mut">${esc(b[1])}<div class="rm">${esc(b[5] || '')}</div></td><td>${b[6] === 'kind' ? '<i class="mut">' + esc(b[2]) + '</i>' : (b[6] ? '<span title="Read from the narration">≈ </span>' : '') + esc(b[2] || '–')}</td><td class="rm">${esc(b[4] || '')}</td><td class="n">${L(b[3])}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">No bills for this payee in the top list.</td></tr>'}</table>${o.nbills > (o.bills || []).length && !pick ? `<div class="mut">Showing the ${o.bills.length} biggest of ${o.nbills}.</div>` : ''}`;
    };
    drawSup(); drawItems(); drawBills();
    g.append(supB, itemsB, billsB, ccBox(o));
    return tr;
  }
  function ccBox(o, wide){
    const b = document.createElement('div'); b.className = 'box' + (wide ? ' w' : ' w');
    const cc = o.cc || [], tot = cc.reduce((a, c) => a + c[1], 0) || 1;
    const main = cc.filter((c) => /^main$|^\(none\)$/i.test(c[0])).reduce((a, c) => a + c[1], 0);
    b.innerHTML = `<h5>By department (cost centre)</h5><table>${cc.map((c) => `<tr><td><span class="sh" style="width:${Math.max(2, Math.max(0, c[1]) / Math.abs(tot) * 120)}px"></span>${esc(c[0])}</td><td class="n">${L(c[1])}</td><td class="n mut">${Math.round(c[1] / tot * 100)}%</td></tr>`).join('')}</table>${main / tot > 0.6 ? `<div class="mut" style="margin-top:6px">Most of this sits in "Main", so ERPNext cannot say which department spent it. Tagging a cost centre on bills and journals would show who to talk to.</div>` : ''}`;
    return b;
  }

  function decorate(body){
    const d = D(); if (!d) return;
    const ncols = (body.closest('table').querySelector('thead tr') || {}).children ? body.closest('table').querySelector('thead tr').children.length : 8;
    body.querySelectorAll('tr.fw-cut-led').forEach((tr) => {
      const name = tr.querySelector('.fw-cut-name'); if (!name || name.querySelector('.fw-dig-btn')) return;
      const acct = name.title; if (!acct) return;
      const o = d.acc[acct];
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fw-dig-btn'; b.textContent = 'Dig in'; b.title = 'Who we paid, what we bought and the biggest bills';
      b.setAttribute('aria-expanded', open.has(acct) ? 'true' : 'false');
      const toggle = () => {
        const nx = tr.nextElementSibling;
        if (nx && nx.classList.contains('fw-dig')) { nx.remove(); open.delete(acct); b.setAttribute('aria-expanded', 'false'); return; }
        tr.after(panel(acct, o, d, ncols)); open.add(acct); b.setAttribute('aria-expanded', 'true');
      };
      b.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
      name.append(b);
      if (open.has(acct) && !(tr.nextElementSibling && tr.nextElementSibling.classList.contains('fw-dig'))) { tr.after(panel(acct, o, d, ncols)); b.setAttribute('aria-expanded', 'true'); }
    });
    /* hide panels whose ledger row is hidden (head closed) */
    body.querySelectorAll('tr.fw-dig').forEach((p) => { const prev = p.previousElementSibling; const h = !prev || prev.hidden; if (p.hidden !== h) p.hidden = h; });
  }
  const watch = () => document.querySelectorAll('[data-draw="cut_body"]').forEach((body) => {
    if (body.__digWatch) return; body.__digWatch = true;
    new MutationObserver(() => decorate(body)).observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    decorate(body);
  });
  watch(); new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
})();
