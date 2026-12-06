/*
 * A small stand-in for the Claude workbook page, so the workbook's own formula and
 * drawing files run unchanged inside the hub. Data comes from the hub (refreshed
 * every evening); plans and cost cutting targets are saved to the hub sheet.
 */
(function () {
  'use strict';
  const WB = (window.WB = window.WB || {});
  const calcs = {}, loaders = {}, draws = {}, onData = [];
  let params = {}, memo = {};
  const NO_LEDGER = 'Voucher-level detail is not kept in the hub. Open ERPNext, or the workbook in Claude, for the entries.';

  const storeRows = (kind) => (WB.plans || []).filter((p) => p.path.indexOf('data/plans/' + kind + '/') === 0)
    .map((p) => Object.assign({}, p.data, { id: p.path.split('/').pop() }));

  const get = (name, seen) => {
    if (name in memo) return memo[name];
    seen = seen || {};
    if (seen[name]) throw new Error('Loop in formulas at ' + name);
    seen[name] = true;
    let v;
    if (name === 'plans') v = storeRows('monthly');
    else if (name === 'cutstore') v = storeRows('cost_cutting');
    else if (WB.inputs && name in WB.inputs) v = loaders[name] ? loaders[name].fn({ answer: WB.inputs[name] }) : WB.inputs[name];
    else if (calcs[name]) v = calcs[name].fn(...calcs[name].inputs.map((i) => get(i, seen)));
    else if (/^led_/.test(name)) throw new Error(NO_LEDGER);
    else throw new Error('No data for ' + name);
    memo[name] = v;
    return v;
  };

  const runDraw = (name) => {
    const fn = draws[name];
    if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      try { fn(el); } catch (e) { console.error('Drawing ' + name + ' failed', e); }
    });
  };
  const renderAll = () => {
    Object.keys(draws).forEach(runDraw);
    onData.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  };

  window.dash = {
    calc: (n, o) => { calcs[n] = o; },
    loader: (n, o) => { loaders[n] = o; },
    draw: (n, fn) => { if (fn) draws[n] = fn; else runDraw(n); },
    data: (n) => { try { return { status: 'ok', data: get(n) }; } catch (e) { return { status: 'error', message: e.message }; } },
    params: () => Object.assign({}, params),
    setParams: (o) => { params = Object.assign({}, params, o); memo = {}; renderAll(); },
    setLink: () => {},
    onData: (f) => { onData.push(f); }
  };

  window.claude = {
    use: async (what) => {
      if (what !== 'db' || !WB.canEdit) return null;
      return {
        doc: (path) => ({
          set: async (data) => {
            await WB.savePlan(path, data);
            const rest = (WB.plans || []).filter((p) => p.path !== path);
            WB.plans = rest.concat([{ path, data }]);
            memo = {};
            setTimeout(renderAll, 0);
          }
        })
      };
    }
  };

  WB.renderAll = renderAll;
  WB.reset = () => { memo = {}; };
})();
