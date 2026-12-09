/* Precihole Autopilot: (i) buttons that explain numbers in plain English.
   Load explain/glossary.js first (it sets window.EXPLAIN_GLOSSARY), then this file.
   It finds labels on the page whose text matches a glossary entry, puts a small (i) next to them,
   and on click shows: what it is, why it matters, how it is worked out (with the numbers on this page
   where it can read them), what good looks like, and a tip. It keeps watching the page, so labels that
   appear later (tab switches, redraws) get their (i) too. */
(function(){
  "use strict";
  if (window.__explainLoaded) return; window.__explainLoaded = true;
  const G = window.EXPLAIN_GLOSSARY || [];
  const SEL = "h2,h3,h4,th,.k,.l,.fw-hc-name,.fw-hc-sec-t>span,td:first-child,td.l,dt,.lbl,.label,.ch>b,.jt";
  const CSS = `
.xi{display:inline-grid;place-items:center;width:16px;height:16px;margin:0 0 0 5px;border-radius:50%;border:1.3px solid currentColor;background:transparent;color:inherit;opacity:.55;font:italic 700 10.5px/1 Georgia,serif;cursor:pointer;vertical-align:middle;padding:0;flex:none;transition:opacity .15s,transform .15s}
.xi:hover,.xi:focus-visible{opacity:1;transform:scale(1.12);outline:none}
.xi-pop{position:fixed;z-index:2147483000;width:min(400px,calc(100vw - 24px));max-height:min(78vh,620px);overflow:auto;background:#fff;color:#14213d;border-radius:16px;box-shadow:0 24px 60px -18px rgba(10,20,45,.45),0 0 0 1px rgba(20,33,61,.08);font:14px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left;letter-spacing:0;text-transform:none;font-style:normal;font-weight:400;animation:xiIn .18s ease-out}
@keyframes xiIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.xi-pop .xh{display:flex;align-items:flex-start;gap:10px;padding:14px 16px 10px;border-bottom:1px solid #eef1f6;position:sticky;top:0;background:#fff}
.xi-pop .xh b{font:600 17px/1.25 "Source Serif 4",Georgia,serif;flex:1}
.xi-pop .xh button{border:0;background:#f1f3f8;border-radius:50%;width:28px;height:28px;cursor:pointer;font-size:16px;line-height:1;color:#5b6478;flex:none}
.xi-pop .xb{padding:10px 16px 14px}
.xi-pop .xs{margin:0 0 10px}
.xi-pop .xs i{display:block;font-style:normal;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7a8396;margin-bottom:2px}
.xi-pop .xs p{margin:0}
.xi-pop .xl{background:#f4f7ff;border:1px solid #dbe5ff;border-radius:12px;padding:9px 11px;margin:0 0 10px}
.xi-pop .xl i{color:#2b55c7}
.xi-pop .xg{background:#effaf5;border:1px solid #cdeedd;border-radius:12px;padding:9px 11px}
.xi-pop .xg i{color:#0d7a5f}
.xi-pop .xt{color:#5b6478;font-size:13px}
@media (max-width:560px){.xi-pop{left:12px!important;right:12px;bottom:12px;top:auto!important;width:auto;max-height:70vh}}
@media print{.xi,.xi-pop{display:none!important}}`;
  const st = document.createElement("style"); st.textContent = CSS; (document.head || document.documentElement).append(st);

  const norm = (t) => String(t || "").replace(/\s+/g, " ").replace(/^\s*(\d+[A-Z]?|[★✚])\s*[·.]\s*/, "").replace(/\s*·\s*\d[\d,]*\s+accounts?$/i, "").replace(/\s*\((?:₹|rs\.?)\s*lakh[^)]*\)\s*$/i, "").replace(/[:\s]+$/, "").trim();
  const own = (el) => { let s = ""; el.childNodes.forEach((n) => { if (n.nodeType === 3) s += n.nodeValue; else if (n.nodeType === 1 && /^(B|STRONG|EM|I|SPAN|A|ABBR)$/.test(n.tagName) && !n.classList.contains("xi") && !n.querySelector("svg") && !/^(fw-sm|note|n|pill)$/.test(n.className)) s += n.textContent; }); return norm(s); };
  const find = (label, el) => { if (!label || label.length > 80) return null; const l = label.toLowerCase(); for (const g of G) { if (g.sel && !el.matches(g.sel)) continue; for (const r of g.m) if (r.test(l)) return g; } return null; };

  /* ---------- reading numbers from the page ---------- */
  const NUM = /[−-]?\s?(?:₹|Rs\.?\s?)?\s?[−-]?\d[\d,]*(?:\.\d+)?\s?(?:%|x|L|Cr|days?|months?)?/i;
  const txt = (e) => e ? e.textContent.replace(/\s+/g, " ").trim() : "";
  function valueOf(el){
    if (!el) return "";
    if (el.matches(".k,.l")) { const card = el.parentElement && (el.parentElement.closest(".fw-kpi,.kpi,.k") || el.parentElement); const v = card && card.querySelector(".v"); if (v) return txt(v); }
    const hc = el.closest("summary"); if (el.matches(".fw-hc-name") && hc) { const v = hc.querySelector(".fw-hc-val"); if (v) return txt(v) + (hc.querySelector(".fw-hc-pill") ? " (" + txt(hc.querySelector(".fw-hc-pill")) + ")" : ""); }
    if (el.matches(".fw-hc-sec-t>span")) { const b = el.parentElement.querySelector("b"); return txt(b); }
    const td = el.closest("td");
    if (td && td.parentElement) {
      const tr = td.parentElement, cells = [...tr.children];
      const y = tr.querySelector("td.y"); if (y && txt(y)) return txt(y) + yLabel(tr);
      const later = cells.slice(cells.indexOf(td) + 1).filter((c) => NUM.test(txt(c)));
      if (!later.length) return "";
      const head = headOf(tr, later[later.length - 1]);
      if (later.length === 1 || /total|year|ytd|change|now|tonight/i.test(head)) return txt(later[later.length - 1]) + (head ? " (" + head + ")" : "");
      const h0 = headOf(tr, later[0]);
      return txt(later[0]) + (h0 ? " (" + h0 + ")" : "") + (later.length > 1 ? ", then " + txt(later[later.length - 1]) + (head ? " (" + head + ")" : "") : "");
    }
    const sib = el.nextElementSibling; if (sib && NUM.test(txt(sib)) && txt(sib).length < 40) return txt(sib);
    return "";
  }
  function yLabel(tr){ const t = tr.closest("table"); const th = t && t.querySelector("thead th:last-child"); return th ? " (" + txt(th) + ")" : ""; }
  function headOf(tr, cell){ const t = tr.closest("table"); if (!t) return ""; const i = [...tr.children].indexOf(cell); const hr = t.querySelector("thead tr:last-child") || t.querySelector("tr"); const th = hr && hr.children[i]; return th && th.tagName === "TH" ? txt(th).slice(0, 30) : ""; }
  const parse = (s) => { if (s == null) return NaN; const m = String(s).replace(/−/g, "-").replace(/,/g, "").match(/-?\d+(?:\.\d+)?/); return m ? +m[0] : NaN; };

  /* look up another label's value in the same area of the page */
  function scopeOf(el){ return el.closest(".fw > section.fw-card, section, .panel, .box, .card, main") || document.body; }
  function lookup(scope, re){
    const pick = (root) => { for (const e of root.querySelectorAll(SEL)) { const t = own(e).toLowerCase(); if (t && re.test(t)) { const v = valueOf(e); if (v) return v; } } return ""; };
    return pick(scope) || (scope !== document.body ? pick(document.body) : "");
  }
  const fmtL = (n) => (n < 0 ? "−" : "") + "₹" + Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 1 }) + " L";
  const fmtP = (n) => (Math.round(n * 10) / 10).toLocaleString("en-IN") + "%";

  /* ---------- popover ---------- */
  let pop = null, popFor = null;
  function close(){ if (pop) { pop.remove(); pop = null; popFor = null; } }
  function open(btn, g, label){
    if (popFor === btn) { close(); return; }
    close();
    const el = btn.__label, scope = scopeOf(el); let here = valueOf(el); if (!/\d/.test(here)) here = "";
    const L = { here, n: parse(here), label, get: (re) => lookup(scope, re), num: (re) => parse(lookup(scope, re)), L: fmtL, P: fmtP, company: (window.WB && WB.company) || (new URLSearchParams(location.search).get("co")) || "" };
    let live = "";
    try { live = g.live ? g.live(L) : ""; } catch (e) { live = ""; }
    if (!live && here) live = "Shown here: <b>" + esc(here) + "</b>.";
    else if (live && here && live.indexOf(here) < 0 && !/^</.test(live)) live = "Shown here: <b>" + esc(here) + "</b>. " + live;
    pop = document.createElement("div"); pop.className = "xi-pop"; pop.setAttribute("role", "dialog");
    const sec = (k, v, cls) => v ? `<div class="xs ${cls || ""}"><i>${k}</i><p>${v}</p></div>` : "";
    pop.innerHTML = `<div class="xh"><b>${esc(g.t || label)}</b><button type="button" aria-label="Close">×</button></div><div class="xb">${sec("What it is", g.what)}${sec("Why it matters", g.why)}${sec("How it is worked out", g.how)}${live ? sec("On this page", live, "xl") : ""}${sec("What good looks like", g.good, "xg")}${g.tip ? `<div class="xs xt" style="margin-top:10px"><i>Tip</i><p>${g.tip}</p></div>` : ""}</div>`;
    pop.querySelector(".xh button").onclick = close;
    document.body.append(pop); popFor = btn;
    place(btn);
  }
  function place(btn){
    if (!pop) return;
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = Math.min(Math.max(12, r.left - 20), vw - w - 12), y = r.bottom + 8;
    if (y + h > vh - 12) y = Math.max(12, r.top - h - 8);
    pop.style.left = x + "px"; pop.style.top = y + "px";
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  document.addEventListener("click", (e) => { if (pop && !pop.contains(e.target) && !e.target.closest(".xi")) close(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  addEventListener("scroll", () => { if (popFor) place(popFor); }, true);
  addEventListener("resize", close);

  /* ---------- attaching ---------- */
  function attach(root){
    (root || document).querySelectorAll(SEL).forEach((el) => {
      if (el.__xi || el.closest(".xi-pop,.fw-tabs,nav,button,select,option,.xi-skip")) return;
      el.__xi = true;
      const label = own(el); const g = find(label, el); if (!g) return;
      if (el.querySelector(":scope > .xi")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "xi"; b.textContent = "i"; b.title = "What does this mean?"; b.setAttribute("aria-label", "Explain " + label);
      b.__label = el;
      b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); open(b, g, label); });
      ["pointerdown", "mousedown", "dragstart"].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation()));
      /* put it right after the label's own text, before any value or sub line */
      const after = [...el.childNodes].reverse().find((n) => (n.nodeType === 3 && n.nodeValue.trim()) || (n.nodeType === 1 && /^(B|STRONG|SPAN|A)$/.test(n.tagName) && !n.querySelector("svg")));
      if (el.matches(".fw-hc-name")) { const sm = el.querySelector(".fw-sm"); sm ? el.insertBefore(b, sm) : el.append(b); }
      else if (after && after.nextSibling) el.insertBefore(b, after.nextSibling); else el.append(b);
    });
  }
  let t = null;
  const mo = new MutationObserver((ms) => { if (ms.every((m) => [...m.addedNodes].every((n) => n.nodeType !== 1 || n.classList.contains("xi") || n.classList.contains("xi-pop")))) return; clearTimeout(t); t = setTimeout(() => attach(document), 120); });
  const go = () => { attach(document); mo.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  window.Explain = { attach, glossary: G };
})();
