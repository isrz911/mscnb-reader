/* access/stats.js (r44, 10.12.2026): the Usage, Stats and Person tabs of the owner's panel (access.html).
   Everything is counted here, in the owner's browser, from the rows of the log: server op "usage" gives every open and every
   data download of the other people since the very first entry; the owner's own addresses are left out on the server, so no
   number here contains them. Names, jobs, addresses and device lines were typed by other people: they reach the page only
   through esc(). Rome time throughout. */
(function () {
  'use strict';
  const CSS = `
.sx{--gold:#C9A86A;--bar:#000A3C;--bar2:#C9A86A;--c1:#3457c9;--c1l:#b7c4ee;--c2:#1f9a8a;--c3:#c27c10;--c4:#b04a9c;--cn:#c9c4b8;--well:#f1eee8;--warn2:#8a5200}
nav{overflow-x:auto;scrollbar-width:none}nav::-webkit-scrollbar{display:none}nav button{flex:none}
.sx h3{margin:0;font-size:17px;line-height:1.25;text-wrap:balance}.sx .sub{margin:3px 0 0;font-size:13px;color:var(--mut)}.sx .src{margin:8px 0 0;font-size:12px;color:var(--mut);line-height:1.4}
.sx section.c{padding:14px 14px 12px}.sx .upd{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:var(--mut);margin:0 0 8px}
.sx .upd button{all:unset;cursor:pointer;color:var(--ink);font-weight:600;padding:6px 0}
.sx .seg{display:flex;gap:6px;flex-wrap:wrap}
.sx .seg button,.sx .chip{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:18px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer;min-height:40px}
.sx .seg button.on,.sx .chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}.sx .seg .k{opacity:.65;margin-left:3px}
.sx .days{display:flex;gap:6px;overflow-x:auto;margin-top:8px;padding-bottom:4px;scrollbar-width:none}.sx .days::-webkit-scrollbar{display:none}.sx .days .chip{flex:none;padding:8px 10px}
.sx .flt{display:flex;flex-direction:column;gap:6px;margin-top:10px}.sx .sm2 button{padding:7px 12px;min-height:36px;font-size:13px}
.sx .kpi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
.sx .kpi .c{margin:0}.sx .kpi b{display:block;font-size:clamp(26px,8vw,34px);line-height:1.1;font-variant-numeric:tabular-nums}.sx .kpi small{display:block;color:var(--mut);font-size:13px}
.sx .strip{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:3px;align-items:end;height:120px;margin-top:6px}
.sx .strip button{border:0;background:none;padding:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;cursor:pointer;color:var(--mut);font:inherit;font-size:10px;border-radius:5px 5px 0 0}
.sx .strip button.off{background:linear-gradient(to top,var(--well),transparent)}
.sx .strip i{display:block;width:70%;max-width:24px;background:var(--bar);border-radius:4px 4px 0 0;opacity:.35}
.sx .strip button.sel i{opacity:1}.sx .strip em{font-style:normal;font-size:12px;color:var(--ink);font-weight:600}
.sx .rank{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:4px 10px;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer;align-items:center}
.sx .rank:last-child{border:0}.sx .rank .n{color:var(--mut);font-size:13px;text-align:right}
.sx .rank .nm{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.sx .jb{display:block;font-weight:400;font-size:13px;color:var(--mut);overflow:hidden;text-overflow:ellipsis}.sx .rank .v{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:14px}
.sx .rank .bars{grid-column:2/4;display:flex;gap:3px;height:6px}.sx .rank .bars i{display:block;border-radius:3px;background:var(--bar)}.sx .rank .bars i+i{background:var(--bar2)}
.sx .tag{font-size:11px;border-radius:6px;padding:1px 6px;margin-left:6px;font-weight:600;vertical-align:1px}
.sx .t-new{background:#fff1cc;color:#6b4a00}.sx .t-dev{background:#e8ebf6;color:var(--mut)}.sx .t-cl{background:#f6e3e1;color:var(--err)}
.sx .legend{display:flex;gap:14px;font-size:12px;color:var(--mut);margin-top:6px}.sx .legend i{display:inline-block;width:10px;height:6px;border-radius:3px;background:var(--bar);margin-right:4px}.sx .legend i.g{background:var(--bar2)}
.sx .note{background:#fff4d6;color:#4a3500;border-radius:8px;padding:10px 12px;font-size:14px;margin:10px 0}
.sx .hero{background:#000A3C;color:#fff;border-radius:14px;padding:16px 16px 14px;margin:0 0 10px;display:grid;grid-template-columns:minmax(0,1fr) 130px;gap:6px 14px;align-items:end}
.sx .hn b{display:block;font-size:64px;line-height:.9;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.sx .hn span{display:block;font-size:15px;opacity:.85;margin-top:6px;line-height:1.3}
.sx .spark{height:64px;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:2px;align-items:end}.sx .spark i{display:block;background:rgba(255,255,255,.38);border-radius:2px 2px 0 0;min-height:2px}.sx .spark i.o{background:rgba(255,255,255,.14)}.sx .spark i.t{background:#C9A86A}
.sx .hs{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;opacity:.85;border-top:1px solid rgba(255,255,255,.18);padding-top:10px;margin-top:6px}.sx .hs b{font-size:15px;color:#fff}
.sx .orgs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 10px}
.sx .og{all:unset;cursor:pointer;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}.sx .og span{display:block;font-size:13px;color:var(--mut)}.sx .og b{display:block;font-size:26px;line-height:1.15;font-variant-numeric:tabular-nums}.sx .og small{font-size:12px;color:var(--mut)}.sx .og.z b{color:var(--mut)}
.sx .bp{margin-top:12px}.sx .pa{position:relative;height:calc(var(--h) + 20px)}
.sx .pa::after{content:'';position:absolute;left:24px;right:0;bottom:0;border-top:1.5px solid #8d8a82}
.sx .gr{position:absolute;left:24px;right:0;border-top:1px dashed var(--line);height:0}.sx .gr span{position:absolute;left:-24px;top:-7px;width:20px;text-align:right;font:10px/1 system-ui;color:var(--mut)}
.sx .bcs{position:absolute;left:24px;right:0;top:0;bottom:0;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:3px;align-items:end}
.sx .bc{all:unset;cursor:pointer;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border-radius:6px 6px 0 0}
.sx .bc.off{background:linear-gradient(to top,var(--well),rgba(241,238,232,.35))}.sx .bc em{font-style:normal;font-size:11px;font-weight:700;line-height:1;margin-bottom:3px;white-space:nowrap;font-variant-numeric:tabular-nums}.sx .bc.hi em{font-size:13px}
.sx .stk{display:flex;flex-direction:column-reverse;gap:2px;width:62%;max-width:24px}.sx .stk i{display:block;min-height:2px}.sx .stk i:last-child{border-radius:4px 4px 0 0}
.sx .bc.hit .stk{outline:2px solid var(--ink);outline-offset:2px;border-radius:4px 4px 0 0}.sx .bc:focus-visible{outline:2px solid var(--gold)}
.sx .xs{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:3px;margin:4px 0 0 24px}.sx .xs small{font-size:10px;line-height:1.2;color:var(--mut);text-align:center;white-space:nowrap}.sx .xs small b{display:block;font-weight:500}.sx .xs small.hi{color:var(--ink);font-weight:700}.sx .xs small.hi b{font-weight:700}.sx .xs small.off{opacity:.6}
.sx .tip{font-size:13px;color:var(--mut);min-height:19px;margin:8px 0 0}
.sx .lg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--mut);margin-top:8px}.sx .lg i,.sx .sw{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}.sx .lg span{white-space:nowrap}
.sx .hb{all:unset;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,10.5em) minmax(0,1fr) 2em;gap:10px;align-items:center;font-size:14px;padding:6px 0;width:100%;cursor:pointer;border-bottom:1px solid var(--line)}
.sx .hb .tr{display:block;height:10px;background:var(--well);border-radius:5px}.sx .hb .tr i{display:block;height:100%;border-radius:5px}.sx .hb b{text-align:right;font-variant-numeric:tabular-nums}.sx .hb.hit{background:var(--well)}.sx .wn{color:var(--warn2)}
.sx .cg{display:grid;grid-template-columns:74px repeat(var(--n),minmax(0,1fr));gap:3px;margin-top:12px;align-items:center}.sx .cg small{font-size:10px;color:var(--mut);text-align:center}.sx .cg small.off{opacity:.5}.sx .cg .cgl{text-align:left;white-space:nowrap;font-size:11px}
.sx .cg button{all:unset;aspect-ratio:1;border-radius:4px;cursor:pointer;font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;color:var(--ink)}.sx .cg button.lt{color:#fff}.sx .cg button.hit{outline:2px solid var(--ink)}
.sx .tb{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}.sx .tb th{font-weight:600;color:var(--mut);text-align:right;padding:4px 4px 6px;font-size:11px;vertical-align:bottom;line-height:1.25}.sx .tb th:first-child,.sx .tb td:first-child{text-align:left}.sx .tb td{text-align:right;padding:8px 4px;border-top:1px solid var(--line);font-variant-numeric:tabular-nums;white-space:nowrap}.sx .tb tr.z td{color:var(--mut)}
.sx .scroll{overflow-x:auto}
.sx .bar1{display:flex;gap:2px;height:28px;margin-top:12px;border-radius:7px;overflow:hidden}.sx .bar1 button{all:unset;cursor:pointer;min-width:6px}
.sx details.at{border-top:1px solid var(--line);padding:2px 0}.sx details.at:first-of-type{margin-top:8px}.sx details.at summary{list-style:none;display:flex;gap:10px;align-items:center;padding:9px 0;cursor:pointer;font-size:15px}.sx details.at summary::-webkit-details-marker{display:none}
.sx details.at summary::after{content:'\\203A';margin-left:auto;color:var(--mut);font-size:20px;transition:transform .15s}.sx details.at[open] summary::after{transform:rotate(90deg)}.sx details.at p{margin:0 0 8px;font-size:14px}
.sx .cnt{min-width:30px;height:26px;border-radius:13px;background:var(--well);display:inline-flex;align-items:center;justify-content:center;font-size:14px;font-variant-numeric:tabular-nums}
.sx .pn{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis}.sx .pj{display:block;font-weight:400;font-size:12px;color:var(--mut);overflow:hidden;text-overflow:ellipsis}
.sx .fn{margin-top:10px}.sx .fs{display:grid;grid-template-columns:2.4em minmax(0,1fr) 3em;gap:2px 10px;align-items:center;padding:6px 0}.sx .fs b{font-size:22px;grid-row:span 2;font-variant-numeric:tabular-nums}.sx .fl{font-size:14px}.sx .fb{grid-column:2;display:block;height:8px;background:var(--well);border-radius:4px}.sx .fb i{display:block;height:100%;background:var(--c1);border-radius:4px}.sx .fp{grid-row:1/span 2;grid-column:3;text-align:right;color:var(--mut);font-size:13px}
.sx .empty h3{color:var(--mut)}.sx details.c.id summary{cursor:pointer;font-weight:600;font-size:15px}.sx details.c.id summary b{display:inline-block;min-width:22px;color:var(--mut)}.sx details.c.id p{font-size:14px;margin:6px 0 0}
.sx .al{margin:0 0 6px}.sx .ar{display:flex;justify-content:space-between;gap:10px;padding:7px 0 7px 40px;border-top:1px dashed var(--line);font-size:14px;cursor:pointer}.sx .ar span+span{color:var(--mut);font-size:13px;white-space:nowrap}
.sx .sbw{position:relative;margin:0 0 10px}
.sx .sb{width:100%;font:inherit;font-size:17px;padding:12px 14px 12px 44px;border:1.5px solid var(--line);border-radius:12px;color:var(--ink);min-height:50px;margin:0;-webkit-appearance:none;appearance:none;background:var(--card) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238a8f9e' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5 21 21'/%3E%3C/svg%3E") no-repeat 14px 50%/20px}
.sx .sb:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px rgba(201,168,106,.3)}
.sx .dl{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:0 12px 2px;margin:10px 0}
.sx .dd{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:4;max-height:62vh;overflow:auto;margin:0;box-shadow:0 14px 34px rgba(0,10,60,.22)}
.sx .dlh{margin:0;padding:9px 0 7px;font-size:12px}
.sx .pr{all:unset;box-sizing:border-box;display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;padding:10px 0;border-top:1px solid var(--line);cursor:pointer}
.sx .pr:active{background:var(--well)}.sx .pr.me{cursor:default;opacity:.85}
.sx .av{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:15px;letter-spacing:.02em}
.sx .av.lg{width:56px;height:56px;font-size:20px;flex:none;box-shadow:0 0 0 2px rgba(255,255,255,.25)}
.sx .pt{min-width:0}.sx .pt b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sx .pt small{display:block;font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sx .ps{text-align:right;font-size:14px}.sx .ps small{display:block;color:var(--mut);font-size:12px;white-space:nowrap}.sx .ps small i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:1px}.sx .ps span{font-variant-numeric:tabular-nums;font-weight:600}
.sx mark{background:rgba(201,168,106,.5);color:inherit;border-radius:3px;padding:0 1px}
.sx .c.phx{background:#000A3C;color:#fff;border:0;border-radius:16px;padding:16px 16px 12px}
.sx .pht{display:flex;gap:12px;align-items:center}.sx .pht>div{flex:1;min-width:0}.sx .pht h3{color:#fff;font-size:22px}.sx .pht p{margin:2px 0 0;font-size:14px;opacity:.8;overflow-wrap:anywhere}
.sx .pic{all:unset;cursor:pointer;font-size:13px;font-weight:600;border:1px solid rgba(255,255,255,.4);border-radius:16px;padding:7px 12px;align-self:flex-start}
.sx .pst{margin:14px 0 0;font-size:14px;line-height:1.4}.sx .pst i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:7px;vertical-align:0}.sx .pst b{color:#fff}
.sx .pnum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:14px;border-top:1px solid rgba(255,255,255,.18);padding-top:12px}
.sx .pnum b{display:block;font-size:26px;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}.sx .pnum b small{font-size:15px;opacity:.65;font-weight:500}.sx .pnum span{display:block;font-size:12px;opacity:.75;line-height:1.25;margin-top:3px}
.sx .pbar{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:3px;height:86px;margin-top:16px;border-bottom:1px solid rgba(255,255,255,.35)}
.sx .pbar button{all:unset;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative;border-radius:6px 6px 0 0}
.sx .pbar button.o small{opacity:.4}.sx .pbar i{display:block;width:62%;max-width:22px;background:rgba(255,255,255,.88);border-radius:4px 4px 0 0}.sx .pbar .t i{background:#C9A86A}
.sx .pbar em{font-style:normal;font-size:11px;font-weight:700;margin-bottom:3px}.sx .pbar u{display:block;width:7px;height:7px;border-radius:50%;background:#C9A86A;margin-bottom:3px}
.sx .pbar small{position:absolute;top:calc(100% + 4px);font-size:10px;line-height:1.15;opacity:.7;text-align:center}.sx .pbar .pre small{opacity:.3}.sx .pbar .t small{opacity:1;font-weight:700;color:#C9A86A}
.sx .pbar button.hit{background:rgba(255,255,255,.16)}
.sx .phtip{color:rgba(255,255,255,.78)!important;margin-top:34px!important}
.sx .tl{margin-top:12px}.sx .tlr{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:center;height:28px}.sx .tlr>small{font-size:11px;color:var(--mut);white-space:nowrap}
.sx .tlr .ln{position:relative;height:100%;border-bottom:1px solid var(--line)}.sx .tlr.off .ln{background:var(--well)}.sx .tlr.off>small{opacity:.6}
.sx .hl{position:absolute;top:0;bottom:0;border-left:1px dashed var(--line)}
.sx .mk{all:unset;position:absolute;top:50%;width:22px;height:24px;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;cursor:pointer}
.sx .mk i,.sx .lg i.lk{display:block;width:10px;height:10px;border-radius:50%;background:var(--c1);box-shadow:0 0 0 2px var(--card)}
.sx .mk.f i,.sx .lg i.lk.f{background:var(--card);border:2px solid var(--c1);width:6px;height:6px}
.sx .mk.u i,.sx .lg i.lk.u{border-radius:1px;transform:rotate(45deg);background:var(--c2);width:8px;height:8px}
.sx .mk.s i,.sx .lg i.lk.s{border-radius:2px;background:var(--c3);width:10px;height:10px}
.sx .mk.r i,.sx .lg i.lk.r{background:var(--cn);width:7px;height:7px}
.sx .mk.hit i{outline:2px solid var(--ink);outline-offset:2px}.sx .lg i.lk{display:inline-block;box-shadow:none;margin-right:6px;vertical-align:0}
.sx .tlx{height:18px}.sx .tlx .ln{border:0}.sx .tlx .ln span{position:absolute;transform:translateX(-50%);font-size:10px;color:var(--mut);top:3px}
.sx .dph{margin:12px 0 0;font-size:13px;font-weight:600}
.sx .dp{position:relative;margin:6px 8px 0;border-bottom:1.5px solid #8d8a82}
.sx .dt{all:unset;position:absolute;width:8px;height:8px;border-radius:50%;background:var(--cn);transform:translateX(-50%);cursor:pointer}
.sx .dt::before{content:'';position:absolute;inset:-3px}.sx .dt.me{background:var(--c1);width:12px;height:12px;z-index:1;box-shadow:0 0 0 2px var(--card)}.sx .dt.hit{outline:2px solid var(--ink);outline-offset:1px}
.sx .dpx{position:relative;height:14px;margin:3px 8px 0;font-size:10px;color:var(--mut)}.sx .dpx span{position:absolute;transform:translateX(-50%)}.sx .dpx span.me{color:var(--c1);font-weight:700}
.sx .dvr{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:10px;align-items:start;padding:10px 0;border-top:1px solid var(--line);font-size:14px}.sx .dvr:first-of-type{border:0;margin-top:4px}
.sx .dvr .sw{margin:5px 0 0}.sx .dvr small{display:block;color:var(--mut);font-size:12.5px}.sx .dvr small.wn{color:var(--warn2)}.sx .dvr em{font-style:normal;font-variant-numeric:tabular-nums;color:var(--mut);white-space:nowrap;font-size:13px}.sx .dvr.rp{opacity:.55}
.sx .kv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;margin-top:8px;font-size:14px}.sx .kv>span,.sx .kv>b{padding:8px 0;border-top:1px solid var(--line)}.sx .kv>b{text-align:right;font-variant-numeric:tabular-nums}
.sx details.at.dy summary>span:first-child{flex:1}.sx details.at.dy summary::after{margin-left:6px}.sx .dr{color:var(--mut);font-size:13px;font-variant-numeric:tabular-nums}
.sx .dln{display:grid;grid-template-columns:96px minmax(0,1fr);gap:8px;padding:6px 0;border-top:1px dashed var(--line);font-size:13.5px}.sx .dln b{font-variant-numeric:tabular-nums;font-weight:600}.sx .dln.u{color:var(--mut)}.sx .dln.u b{font-weight:500}
.sxo{position:fixed;inset:0;z-index:20;background:rgba(0,5,30,.75);display:flex;align-items:center;justify-content:center;padding:18px}
.sxo .ovb{background:#fff;border-radius:16px;padding:14px;max-width:420px;width:100%;text-align:center;max-height:100%;overflow:auto}.sxo img{width:100%;border-radius:8px;display:block;-webkit-touch-callout:default}
.sxo p{font-size:14px;color:#5c6275;margin:10px 0}.sxo .r2{display:flex;gap:8px;justify-content:center}
@media (prefers-reduced-motion:reduce){.sx details.at summary::after{transition:none}}`;

  /* ---------------------------------------------------------------- small helpers */
  const two = (n) => (n < 10 ? '0' : '') + n;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const ago = (h) => h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 48 ? Math.round(h) + ' h' : Math.round(h / 24) + ' days';
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const uniq = (a) => [...new Set(a)];
  const niceMax = (v) => [2, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 5000].find((x) => x >= v) || v;
  const fmtN = (v, o) => (o && o.pct) ? Math.round(v) + '%' : (o && o.min) ? Math.round(v) + ' min' : String(Math.round(v * 10) / 10);

  /* Rome time: the offset is asked once per hour of UTC (summer time changes on a full hour) */
  const FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const OFF = {};
  function offAt(t) {
    const k = Math.floor(t / 3600000);
    if (OFF[k] === undefined) { const o = {}; for (const p of FMT.formatToParts(new Date(k * 3600000))) o[p.type] = p.value; OFF[k] = Date.UTC(+o.year, o.month - 1, +o.day, +o.hour % 24, +o.minute) - k * 3600000; }
    return OFF[k];
  }
  function rome(t) { const x = new Date(t + offAt(t)), s = x.toISOString(); return { d: s.slice(0, 10), hm: s.slice(11, 16), h: x.getUTCHours() + x.getUTCMinutes() / 60 }; }
  function romeAt(y, mo, d, h, mi) { const u = Date.UTC(y, mo - 1, d, h, mi); return u - offAt(u - offAt(u)); }
  const DOWS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const wdN = (k) => new Date(k + 'T12:00:00Z').getUTCDay();
  const addD = (k, n) => { const x = new Date(k + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const dd = (k) => k.slice(8, 10) + '.' + k.slice(5, 7);
  const dow = (k) => DOWS[wdN(k)];
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return y + '-' + two(mo) + '-' + two(da);
  }
  /* Saturday, Sunday, the Italian holidays and San Giovanni (Genoa): shaded in the charts, left out of "working days" */
  const FIX = { '01-01': 'New Year', '01-06': 'Epiphany', '04-25': 'Liberation Day', '05-01': 'Labour Day', '06-02': 'Republic Day', '06-24': 'San Giovanni, Genoa', '08-15': 'Ferragosto', '11-01': 'All Saints', '12-08': 'Immacolata, holiday', '12-25': 'Christmas', '12-26': 'Santo Stefano' };
  function offName(k) { const w = wdN(k); return w === 6 ? 'Saturday' : w === 0 ? 'Sunday' : FIX[k.slice(5)] || (k === addD(easter(+k.slice(0, 4)), 1) ? 'Easter Monday' : ''); }

  /* company from the domain of the address; device kind from the line the browser gave at the request: system, browser, screen */
  const ORGN = { fc: 'Fincantieri', rina: 'RINA', msc: 'MSC', oth: 'Other' }, ORGK = ['fc', 'rina', 'msc', 'oth'], OC = { fc: 'var(--c1)', rina: 'var(--c2)', msc: 'var(--c3)', oth: 'var(--cn)' }, OCX = { fc: '#3457c9', rina: '#1f9a8a', msc: '#c27c10', oth: '#8d8a82' };
  function orgOf(m) { const d = String(m).split('@')[1] || ''; return /(^|\.)fincantieri\./.test(d) ? 'fc' : /(^|\.)rina\./.test(d) ? 'rina' : /^msc|\.msc/.test(d) ? 'msc' : 'oth'; }
  const PL = { ip: 'iPhone', and: 'Android', ipad: 'iPad', wt: 'Windows tablet', wp: 'Windows PC', mac: 'Mac', oth: 'Other device' }, PLK = ['ip', 'and', 'ipad', 'wt', 'wp', 'mac', 'oth'];
  const PC = { ip: 'var(--c1)', and: 'var(--c2)', wt: 'var(--c3)', wp: 'var(--c4)', ipad: 'var(--cn)', mac: 'var(--cn)', oth: 'var(--cn)' };
  const STD = { ip: 'Safari', and: 'Chrome', ipad: 'Safari', wt: 'Edge', wp: 'Edge' };      // the browser the guides ask for
  function uaOf(ua) {
    const a = String(ua || '').split(', '), os = a[0] || '', sc = String(a[2] || '').split(/[×x]/).map(Number), big = Math.max(sc[0] || 0, sc[1] || 0);
    /* a Windows device that reports a screen of 1280 or less on its long side is a tablet (FZ-G2: 1280×800); laptops report more */
    const p = os === 'iPhone' ? 'ip' : os === 'Android' ? 'and' : os === 'iPad' ? 'ipad' : os === 'Windows' ? (big && big <= 1280 ? 'wt' : 'wp') : os === 'Mac' ? 'mac' : 'oth';
    return { p, br: a[1] || '?', scr: a[2] || '' };
  }
  function roleOf(job) {
    const j = norm(job);
    if (!j) return 'Not given';
    if (/capo|head|responsabil|manager|direttor/.test(j)) return 'Head of area';
    if (/supervis|superior|preposto|assistent/.test(j)) return 'Supervisor';
    if (/surveyor|ispettor|inspector/.test(j)) return 'Surveyor or inspector';
    if (/\bcab\b/.test(j)) return 'CAB';
    if (/impiegat|office|ufficio|tecnic|engineer|ingegner/.test(j)) return 'Office and engineering';
    return String(job).trim().slice(0, 40);
  }
  const opens = (r) => r.kind === 'open' || r.kind === 'off';
  /* used the app that day = opened it, or a new data version reached it while it ran (a repeat of the same download does not count) */
  const used = (r) => opens(r) || r.kind === 'upd' || r.kind === 'first';

  /* ---------------------------------------------------------------- the model: built from the rows of the log and the devices */
  let U = null, GOT = 0, TRY = 0, BUSY = null, ERR = '', MD = null, MDU = null, MDD = null;
  function model(D) {
    if (MD && MDU === U && MDD === D) return MD;
    const own = new Set((U.own || []).map((x) => String(x).toLowerCase())), T = rome(U.now).d, PM = {}, DV = {};
    const person = (m) => PM[m] || (PM[m] = { mail: m, name: '', org: orgOf(m), jobs: [], dev: [], rs: [], pst: '' });
    (D.devices || []).forEach((x) => {
      const m = String(x.mail || '').toLowerCase();
      if (!m || own.has(m)) return;
      const v = Object.assign({}, x, uaOf(x.ua), { day: x.allowed ? rome(x.allowed).d : '' }), p = person(m);
      DV[x.id] = v; p.dev.push(v);
      if (!p.name && x.name) p.name = x.name;
      if (x.job && p.jobs.indexOf(x.job) < 0) p.jobs.push(x.job);
    });
    (D.people || []).forEach((x) => { const m = String(x.mail || '').toLowerCase(); if (!m || own.has(m) || !PM[m]) return; PM[m].pst = x.st; if (x.name) PM[m].name = x.name; });
    const R = [], LH = {};
    for (const a of U.rows || []) {
      const m = a[4];
      if (!m || own.has(m)) continue;
      const z = rome(a[1]), x = /(\d\d)\.(\d\d)\.(\d{4})\D+(\d\d):(\d\d)/.exec(a[6] || ''), ver = x ? x[3] + '-' + x[2] + '-' + x[1] + ' ' + x[4] + ':' + x[5] : '';
      if (x && LH[ver] === undefined) LH[ver] = romeAt(+x[3], +x[2], +x[1], +x[4], +x[5]);
      const ev = a[5], dv = DV[a[3]];
      R.push({ id: a[0], t: a[1], d: z.d, hm: z.hm, h: z.h, ed: a[2], did: a[3], w: m, ev, ver, lh: x ? LH[ver] : 0, p: dv ? dv.p : 'oth',
        kind: ev === 'data' ? 'data' : ev === 'open-off' ? 'off' : 'open', how: ev === 'data' ? '' : ((/(?:^| )(app|tab)$/.exec(a[6] || '') || [])[1] || '') });
    }
    R.sort((a, b) => a.t - b.t || a.id - b.id);
    /* a device's first data file is its first connection (the big download); a new version later is an update; the same version
       again is a repeat (a download that broke off, or a phone that stopped it) */
    const seen = {}, sv = {}, byDD = {};
    for (const r of R) {
      if (r.kind === 'data') { r.kind = !seen[r.did] ? 'first' : sv[r.did + '|' + r.ver] ? 'retry' : 'upd'; seen[r.did] = 1; sv[r.did + '|' + r.ver] = 1; }
      else (byDD[r.did + r.d] = byDD[r.did + r.d] || []).push(r);
      person(r.w).rs.push(r);
    }
    /* a visit: the opens of one device on one day less than 10 minutes apart (reloads, the app opened again at once) */
    for (const k in byDD) { let last = -1e15, cur = null; for (const r of byDD[k]) { if (r.t - last > 600000) { r.vs = 1; r.vn = 1; cur = r; } else cur.vn++; last = r.t; } }
    const P = Object.values(PM).filter((p) => p.dev.some((x) => x.allowed) || p.rs.length);
    P.forEach((p) => {
      p.name = String(p.name || p.mail);
      p.ds = uniq(p.rs.filter(used).map((r) => r.d)).sort();
      p.join = p.dev.filter((x) => x.day).map((x) => x.day).concat(p.rs.length ? [p.rs[0].d] : []).sort()[0] || T;
      p.live = p.dev.filter((x) => x.st === 'ok' || x.st === 'dup');
      p.closed = p.pst === 'blocked' || !p.live.length;
      p.plats = uniq((p.live.length ? p.live : p.dev).map((x) => x.p));
      p.job = p.jobs.join(' · ');
      p.role = roleOf(p.jobs[0]);
      p.last = p.rs.filter(used).pop() || null;
      p.seen = Math.max(0, ...p.dev.map((x) => +x.seen || 0));
    });
    P.sort((a, b) => norm(a.name).localeCompare(norm(b.name)) || a.mail.localeCompare(b.mail));
    P.forEach((p, i) => { p.i = i; });
    const start = [T].concat(R.length ? [R[0].d] : [], P.map((p) => p.join)).sort()[0];
    const ALL = []; for (let k = start; k <= T && ALL.length < 4000; k = addD(k, 1)) ALL.push(k);
    const DAYS = ALL.slice(-14), W7 = addD(T, -6);
    const work = (a, b) => ALL.filter((k) => k >= a && k <= b && !offName(k));
    P.forEach((p) => {
      p.wk = work(p.join, T); p.a = p.wk.filter((k) => p.ds.indexOf(k) >= 0).length;
      p.idle = p.last ? work(addD(p.last.d, 1), T).length : p.wk.length;
      p.st = p.join === T && p.ds.length <= 1 ? 'new' : !p.ds.length ? 'none' : p.ds.length >= 2 && p.a / Math.max(1, p.wk.length) >= 0.75 ? 'daily' : p.ds.length >= 2 ? 'back' : 'once';
    });
    const ownNames = uniq((D.devices || []).filter((x) => own.has(String(x.mail || '').toLowerCase()) && x.name).map((x) => x.name));
    MD = { T, R, P, PM, DV, ALL, DAYS, W7, start, own: [...own], ownNames, work };
    MDU = U; MDD = D;
    return MD;
  }

  /* ---------------------------------------------------------------- chart kit */
  function bars(lab, series, o) {
    o = o || {};
    const n = lab.length, tot = lab.map((_, i) => series.reduce((s, x) => s + (x.v[i] || 0), 0)), mx = o.max || niceMax(Math.max(1, ...tot)), H = o.h || 130;
    const hi = o.hi === undefined ? -1 : o.hi, best = tot.indexOf(Math.max(...tot)), tl = o.tl || lab;
    const tip = (i) => esc(String(tl[i]).replace(/<[^>]+>/g, ' ').trim() + (o.off && o.off[i] ? ' (' + o.off[i] + ')' : '') + ': ' + (series.length > 1 ? series.filter((s) => s.v[i]).map((s) => s.n + ' ' + fmtN(s.v[i], o)).join(', ') + ' · total ' + fmtN(tot[i], o) : fmtN(tot[i], o) + (o.unit ? ' ' + o.unit : '')));
    return `<div class="bp" style="--n:${n};--h:${H}px"><div class="pa">${[1, 0.5].map((g) => `<i class="gr" style="bottom:${g * H}px"><span>${fmtN(mx * g, { pct: o.pct })}</span></i>`).join('')}
  <div class="bcs">${lab.map((l, i) => `<button class="bc${o.off && o.off[i] ? ' off' : ''}${i === hi ? ' hi' : ''}" data-tip="${tip(i)}"><em>${tot[i] && (o.all || i === hi || i === best || i === n - 1) ? fmtN(tot[i], o) : ''}</em><span class="stk" style="height:${Math.min(1, tot[i] / mx) * H}px">${series.map((s) => s.v[i] ? `<i style="flex:${s.v[i]};background:${s.c}"></i>` : '').join('')}</span></button>`).join('')}</div></div>
  <div class="xs">${lab.map((l, i) => `<small class="${i === hi ? 'hi' : ''}${o.off && o.off[i] ? ' off' : ''}">${l}</small>`).join('')}</div></div>
  ${series.length > 1 ? `<div class="lg">${series.map((s) => `<span><i style="background:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div>` : ''}<p class="tip">${o.hint || 'Tap a column for its numbers.'}</p>`;
  }
  function hbars(items, o) {            // [label (html), value, colour, details (text)]
    const mx = Math.max(1, ...items.map((x) => x[1]));
    return items.map(([l, v, c, n]) => `<button class="hb" data-tip="${esc(String(l).replace(/<[^>]+>/g, '') + ': ' + v + (n ? ' · ' + n : ''))}"><span>${l}</span><span class="tr"><i style="width:${v / mx * 100}%;background:${c || 'var(--c1)'}"></i></span><b>${v}</b></button>`).join('') + `<p class="tip">${(o && o.hint) || 'Tap a row for details.'}</p>`;
  }
  const card = (title, sub, body, src) => `<section class="c"><h3>${title}</h3>${sub ? `<p class="sub">${sub}</p>` : ''}${body}${src ? `<p class="src">${src}</p>` : ''}</section>`;
  const who = (p) => `<span class="pn">${esc(p.name)}</span><span class="pj">${esc(ORGN[p.org])}${p.job ? ' · ' + esc(p.job) : ''}</span>`;
  const ini = (n) => { const a = String(n).replace(/['’]/g, '').split(/\s+/).filter(Boolean); return a.length ? (a[0][0] + (a.length > 1 ? a[a.length - 1][0] : '')).toUpperCase() : '?'; };

  /* ---------------------------------------------------------------- state of the three tabs */
  const S = { PER: 'today', DAY: '', SUB: 'ov', FIL: 'all', ORGF: 'all', PQ: '', PST: 'all', WHO: -1, WANT: '' };
  let CTX = null, M = null;
  const okP = (p) => S.FIL === 'all' || (S.FIL === 'ph' ? (p === 'ip' || p === 'and') : (p === 'wt' || p === 'wp'));
  const okO = (w) => S.ORGF === 'all' || orgOf(w) === S.ORGF;
  const rowsF = () => M.R.filter((r) => okP(r.p) && okO(r.w));
  /* people with access now, by the filters: a person counts for "Phones" if one of his or her devices is a phone */
  const people = () => M.P.filter((p) => !p.closed && okO(p.mail) && p.plats.some(okP));
  const daysOf = (R, w) => uniq(R.filter((r) => r.w === w && used(r)).map((r) => r.d)).sort();
  const dayLab = () => M.DAYS.map((k) => `<b>${dow(k)}</b>${k.slice(8)}`), offs = () => M.DAYS.map(offName);
  const offNote = () => { const o = M.DAYS.filter((k) => offName(k) && wdN(k) % 6 !== 0); return 'Shaded: Saturday, Sunday' + (o.length ? ', ' + o.map((k) => dd(k) + ' ' + offName(k)).join(', ') : '') + '.'; };
  const span = () => dd(M.DAYS[0]) + ' to ' + dd(M.T);

  /* ---------------------------------------------------------------- Usage */
  function usage() {
    const T = M.T, DAYS = M.DAYS;
    if (!S.DAY || DAYS.indexOf(S.DAY) < 0) S.DAY = T;
    const inPer = (d) => S.PER === 'today' ? d === T : S.PER === 'week' ? d >= M.W7 : S.PER === 'day' ? d === S.DAY : true;
    const perName = S.PER === 'today' ? 'today, ' + dd(T) : S.PER === 'week' ? 'last 7 days, ' + dd(M.W7) + ' to ' + dd(T) : S.PER === 'day' ? dow(S.DAY) + ' ' + dd(S.DAY) : 'all, since ' + dd(M.start);
    const agg = (f) => {
      const by = {};
      for (const r of M.R) {
        if (!f(r.d) || !used(r) && r.kind !== 'retry') continue;
        const o = by[r.w] || (by[r.w] = { p: M.PM[r.w], opens: 0, vis: 0, upd: 0, first: 0, days: {} });
        if (opens(r)) o.opens++; if (r.vs) o.vis++; if (r.kind === 'upd') o.upd++; if (r.kind === 'first') o.first++; if (used(r)) o.days[r.d] = 1;
      }
      return Object.values(by).filter((x) => Object.keys(x.days).length).sort((a, b) => b.vis - a.vis || b.upd - a.upd || b.opens - a.opens);
    };
    const A = agg(inPer), mem = M.P.filter((p) => !p.closed), vis = A.reduce((s, x) => s + x.vis, 0), upd = A.reduce((s, x) => s + x.upd, 0), nw = A.filter((x) => x.first).length;
    const perDay = DAYS.map((d) => agg((x) => x === d).length), mx = Math.max(1, ...perDay), top = Math.max(1, ...A.map((x) => x.vis + x.upd));
    const quiet = mem.filter((p) => !A.some((x) => x.p === p)).sort((a, b) => (b.last ? b.last.t : 0) - (a.last ? a.last.t : 0));
    return `<div class="seg">${[['today', 'Today'], ['week', '7 days'], ['day', 'Pick a day'], ['all', 'All']].map(([k, t]) => `<button data-p="${k}" class="${S.PER === k ? 'on' : ''}">${t}</button>`).join('')}</div>
  ${S.PER === 'day' ? `<div class="days">${DAYS.slice().reverse().map((d) => `<button class="chip ${d === S.DAY ? 'on' : ''}" data-d="${d}">${dow(d)} ${dd(d)}</button>`).join('')}</div>` : ''}
  <p class="m" style="margin:10px 0 0">Other people only, ${esc(perName)}. Your own addresses and devices are in no number.</p>
  <div class="kpi">
    <div class="c"><b>${A.length}<span class="m" style="font-size:15px"> / ${mem.length}</span></b><small>people used the app</small></div>
    <div class="c"><b>${vis}</b><small>visits (opens within 10 min = 1)</small></div>
    <div class="c"><b>${upd}</b><small>data updates received</small></div>
    <div class="c"><b>${nw}</b><small>first connections (new device)</small></div>
  </div>
  <h2>People who used it, per day</h2>
  <div class="c"><div class="strip" style="--n:${DAYS.length}">${DAYS.map((d, i) => `<button data-d="${d}" class="${inPer(d) ? 'sel' : ''}${offName(d) ? ' off' : ''}" aria-label="${dd(d)}: ${perDay[i]} people"><em>${perDay[i] || ''}</em><i style="height:${perDay[i] ? Math.max(4, perDay[i] / mx * 80) : 0}px"></i>${d.slice(8)}</button>`).join('')}</div>
  <p class="m" style="margin:6px 0 0">Tap a day to see it. ${esc(offNote())}</p></div>
  <h2>Who used it most</h2>
  <div class="c">${A.length ? A.map((x, i) => `<div class="rank" data-w="${x.p.i}"><span class="n">${i + 1}</span><span class="nm">${esc(x.p.name)}${x.first ? (inPer(x.p.join) ? '<span class="tag t-new">joined</span>' : '<span class="tag t-dev">+ device</span>') : ''}${x.p.closed ? '<span class="tag t-cl">closed</span>' : ''}<small class="jb">${esc(x.p.job || ORGN[x.p.org])}</small></span><span class="v">${pl(x.vis, 'visit')} · ${x.upd} upd</span><span class="bars"><i style="width:${x.vis / top * 100}%"></i><i style="width:${x.upd / top * 100}%"></i></span></div>`).join('') : '<p class="m">Nobody in this period.</p>'}
  <div class="legend"><span><i></i>visits</span><span><i class="g"></i>updates received</span></div></div>
  ${quiet.length ? `<h2>Have access, not used ${S.PER === 'all' ? 'yet' : 'in this period'} (${quiet.length})</h2><div class="c">${quiet.map((p) => `<div class="rank" data-w="${p.i}"><span class="n"></span><span class="nm" style="font-weight:400">${esc(p.name)}<small class="jb">${esc(p.job || ORGN[p.org])}</small></span><span class="v m">last ${p.last ? dd(p.last.d) : 'never'}</span></div>`).join('')}</div>` : ''}`;
  }

  /* ---------------------------------------------------------------- Stats */
  function stats() {
    const subs = [['ov', 'Overview'], ['co', 'Companies'], ['dv', 'Devices'], ['ad', 'Adoption'], ['tc', 'Technical'], ['mo', 'Ideas']];
    const orgs = ['fc', 'rina', 'msc'].concat(M.P.some((p) => p.org === 'oth') ? ['oth'] : []);
    const R = rowsF();
    return `<div class="days" style="margin-top:0">${subs.map(([k, t]) => `<button class="chip ${S.SUB === k ? 'on' : ''}" data-s="${k}">${t}</button>`).join('')}</div>
  ${S.SUB === 'mo' ? '' : `<div class="flt"><div class="seg sm2">${[['all', 'All companies']].concat(orgs.map((k) => [k, ORGN[k]])).map(([k, t]) => `<button data-o="${k}" class="${S.ORGF === k ? 'on' : ''}">${t}</button>`).join('')}</div>
  <div class="seg sm2">${[['all', 'All devices'], ['ph', 'Phones'], ['win', 'Windows']].map(([k, t]) => `<button data-f="${k}" class="${S.FIL === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`}
  <p class="m" style="margin:8px 0 12px">Colleagues only: your addresses and devices are in no number. Every log entry since ${dd(M.start)}; the charts show the last ${M.DAYS.length} days.</p>` +
      (S.SUB !== 'mo' && !people().length ? `<section class="c empty"><h3>Nobody here yet</h3><p class="sub">No colleague with access matches these filters. The first one who asks for access and is allowed appears here.</p></section>` : ({ ov, co, dv, ad, tc, mo })[S.SUB](R));
  }
  function ov(R) {
    const ppl = people(), DAYS = M.DAYS, T = M.T, act = DAYS.map((d) => new Set(R.filter((r) => r.d === d && used(r)).map((r) => r.w)));
    const first = {}; for (const p of M.P) first[p.mail] = daysOf(R, p.mail)[0];
    const ret = DAYS.map((d, i) => [...act[i]].filter((w) => first[w] !== d).length), nw = DAYS.map((d, i) => [...act[i]].filter((w) => first[w] === d).length);
    const before = DAYS.slice(0, -1).filter((d) => !offName(d) && d >= M.start), avg = before.reduce((s, d) => s + act[DAYS.indexOf(d)].size, 0) / Math.max(1, before.length);
    const w7 = new Set(R.filter((r) => r.d >= M.W7 && used(r)).map((r) => r.w)).size, today = act[act.length - 1].size, mx = Math.max(1, ...act.map((a) => a.size));
    const V = R.filter((r) => r.vs && r.d >= M.W7), top = {}; for (const r of V) top[r.w] = (top[r.w] || 0) + 1;
    const top5 = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5), tmx = top5.length ? top5[0][1] : 1;
    const HRS = []; for (let h = 6; h <= 22; h++) HRS.push(h);
    const hb = (r) => Math.min(22, Math.max(6, Math.floor(r.h))), byH = HRS.map((h) => R.filter((r) => r.vs && hb(r) === h).length), pk = HRS[byH.indexOf(Math.max(...byH))];
    /* things to act on */
    const once = ppl.filter((p) => { const ds = daysOf(R, p.mail); return ds.length === 1 && M.work(addD(ds[0], 1), T).length >= 2; });
    const odd = ppl.flatMap((p) => p.live.filter((x) => okP(x.p) && STD[x.p] && x.br !== STD[x.p]).map((x) => [p, x]));
    const reps = {}; for (const r of R.filter((r) => r.d === T && r.kind === 'retry')) reps[r.w] = (reps[r.w] || 0) + 1; for (const w in reps) if (reps[w] < 3) delete reps[w];
    const stale = {}; for (const r of R.filter((r) => r.d >= M.W7 && opens(r) && r.lh && r.t - r.lh >= 72 * 3600000)) stale[r.w] = Math.max(stale[r.w] || 0, (r.t - r.lh) / 3600000);
    const ar = (p, t) => `<div class="ar" data-w="${p.i}"><span>${esc(p.name)}</span><span>${t}</span></div>`;
    const att = [[once.length, 'Used it on one day, not back since', once.map((p) => ar(p, 'only ' + dd(daysOf(R, p.mail)[0]))).join(''), 'Call them: did the app work?'],
      [odd.length, 'Not on the browser the guide asks for', odd.map(([p, x]) => ar(p, esc(PL[x.p] + ' · ' + x.br))).join(''), 'Safari on iPhone, Chrome on Android, Edge on Windows.'],
      [Object.keys(reps).length, 'Downloads breaking off today', Object.entries(reps).map(([w, n]) => ar(M.PM[w], n + ' repeats')).join(''), 'Weak network where they are, or a phone that stops the download.'],
      [Object.keys(stale).length, 'Opened data older than 3 days, last 7 days', Object.entries(stale).map(([w, h]) => ar(M.PM[w], Math.round(h / 24) + ' days old')).join(''), 'The app had not been opened for days; the update usually comes right after.']].filter((a) => a[0]);
    const orgTiles = S.ORGF === 'all' ? `<div class="orgs">${['fc', 'rina', 'msc'].map((k) => { const pk = ppl.filter((p) => p.org === k), t = pk.filter((p) => act[act.length - 1].has(p.mail)).length; return `<button class="og${pk.length ? '' : ' z'}" data-o="${k}"><span>${ORGN[k]}</span><b>${pk.length}</b><small>${pk.length ? t + ' today' : 'nobody yet'}</small></button>`; }).join('')}</div>` : '';
    return `<section class="hero"><div class="hn"><b>${today}</b><span>of ${pl(ppl.length, 'colleague')} used it today</span></div>
    <div class="spark" style="--n:${DAYS.length}">${DAYS.map((d, i) => `<i class="${d === T ? 't' : ''}${offName(d) ? ' o' : ''}" style="height:${act[i].size / mx * 100}%"></i>`).join('')}</div>
    <div class="hs"><span><b>${avg.toFixed(1)}</b> a working day before today</span><span><b>${w7}</b> different people in 7 days</span></div></section>` + orgTiles +
      card('Who used it each day', 'People coming back and people on their first day', bars(dayLab(), [{ n: 'came back', c: 'var(--c1)', v: ret }, { n: 'first day', c: 'var(--c1l)', v: nw }], { hi: DAYS.length - 1, off: offs(), tl: DAYS.map(dd) }), '“Used” = opened the app, or the app received a new data version while it ran. ' + esc(offNote())) +
      (att.length ? `<section class="c"><h3>Needs attention</h3>${att.map(([n, t, l, h]) => `<details class="at"><summary><b class="cnt">${n}</b><span>${t}</span></summary><div class="al">${l}</div><p class="m">${h}</p></details>`).join('')}</section>` : '') +
      card('Most active in the last 7 days', 'Visits, ' + dd(M.W7) + ' to ' + dd(T), top5.length ? top5.map(([w, n], i) => `<div class="rank" data-w="${M.PM[w].i}"><span class="n">${i + 1}</span><span class="nm">${who(M.PM[w])}</span><span class="v">${n}</span><span class="bars"><i style="width:${n / tmx * 100}%"></i></span></div>`).join('') + '<p class="src">Visit = opens less than 10 minutes apart on one device. Full list in Usage.</p>' : '<p class="m">No visit in the last 7 days.</p>', '') +
      (byH.some((x) => x) ? card(`Busiest at ${pk}:00`, 'Visits by hour of the day, Rome time, since ' + dd(M.start), bars(HRS.map(String), [{ n: 'visits', c: 'var(--c1)', v: byH }], { h: 90, tl: HRS.map((h) => h + ':00 to ' + h + ':59'), hi: HRS.indexOf(pk) }), 'Before 6:00 counts as 6, after 22:59 as 22.') : '');
  }
  function co(R) {
    const ppl = people(), V = R.filter((r) => r.vs), T = M.T, orgs = ORGK.filter((k) => k !== 'oth' || ppl.some((p) => p.org === k));
    const tr = orgs.map((k) => {
      const pk = ppl.filter((p) => p.org === k), v7 = V.filter((r) => orgOf(r.w) === k && r.d >= M.W7).length, u = (p) => daysOf(R, p.mail);
      return `<tr class="${pk.length ? '' : 'z'}"><td><i class="sw" style="background:${OC[k]}"></i>${ORGN[k]}</td><td>${pk.length}</td><td>${pk.filter((p) => u(p).indexOf(T) >= 0).length}</td><td>${pk.filter((p) => u(p).some((d) => d >= M.W7)).length}</td><td>${v7}</td><td>${pk.length ? (v7 / pk.length).toFixed(1) : '–'}</td></tr>`;
    }).join('');
    const roles = uniq(ppl.map((p) => p.role)).map((r) => [r, ppl.filter((p) => p.role === r)]).sort((a, b) => b[1].length - a[1].length);
    const has = orgs.filter((k) => ppl.some((p) => p.org === k));
    return card('Companies', has.map((k) => ORGN[k] + ' ' + ppl.filter((p) => p.org === k).length).join(', '), `<div class="scroll"><table class="tb"><thead><tr><th>Company</th><th>People</th><th>Today</th><th>7 days</th><th>Visits 7 d</th><th>Visits per person</th></tr></thead><tbody>${tr}</tbody></table></div>`, 'Company = the domain of the address: fincantieri.it, rina.org, an MSC domain.') +
      card('Who used it each day, by company', '', bars(dayLab(), has.map((k) => ({ n: ORGN[k], c: OC[k], v: M.DAYS.map((d) => new Set(R.filter((r) => r.d === d && used(r) && orgOf(r.w) === k).map((r) => r.w)).size) })), { hi: M.DAYS.length - 1, off: offs(), tl: M.DAYS.map(dd) }), '') +
      card('Roles', 'As people typed their job at the request, grouped', hbars(roles.map(([r, ps]) => [esc(r), ps.length, 'var(--c1)', ps.map((p) => p.name + ' (' + ORGN[p.org] + ')').join(', ')])), 'Supervisor: Supervisor, Supervisore, Superiore. Head of area: Capocentro, Capo officina. Other jobs stay as typed.');
  }
  function dv(R) {
    const V = R.filter((r) => r.vs), live = people().flatMap((p) => p.live.filter((x) => okP(x.p)).map((x) => [p, x])), ks = PLK.filter((k) => okP(k) && (live.some((a) => a[1].p === k) || R.some((r) => r.p === k)));
    const tr = ks.map((k) => {
      const pv = V.filter((r) => r.p === k && r.d >= M.W7), ps = uniq(live.filter((a) => a[1].p === k).map((a) => a[0].mail)), O = R.filter((r) => r.p === k && opens(r)), off = O.filter((r) => r.kind === 'off').length, mk = O.filter((r) => r.how), app = mk.filter((r) => r.how === 'app').length;
      return `<tr><td><i class="sw" style="background:${PC[k]}"></i>${PL[k]}</td><td>${live.filter((a) => a[1].p === k).length}</td><td>${pv.length}</td><td>${ps.length ? (pv.length / ps.length).toFixed(1) : '–'}</td><td>${O.length ? Math.round(off / O.length * 100) + '%' : '–'}</td><td>${mk.length ? Math.round(app / mk.length * 100) + '%' : '–'}</td></tr>`;
    }).join('');
    const br = {}; for (const [p, x] of live) { const k = PL[x.p] + ' · ' + x.br; (br[k] = br[k] || { n: 0, p: x.p, who: [], std: !STD[x.p] || x.br === STD[x.p] }).n++; br[k].who.push(p.name); }
    const marked = R.filter((r) => opens(r) && r.how).length;
    return card('Each kind of device', 'Devices in use and what they did', `<div class="scroll"><table class="tb"><thead><tr><th>Device</th><th>In use</th><th>Visits 7 d</th><th>Visits per person 7 d</th><th>Opened without network</th><th>In the installed app</th></tr></thead><tbody>${tr}</tbody></table></div>`,
      '“Opened without network”: opens with no connection, from the copy the device keeps. “In the installed app”: share of opens from the icon rather than a browser tab; ' + (marked ? 'counted on ' + pl(marked, 'open') + ' that carry the mark (since r43).' : 'recorded from r43 on, no open carries it yet.')) +
      card('Visits per day, by device', '', bars(dayLab(), ks.map((k) => ({ n: PL[k], c: PC[k], v: M.DAYS.map((d) => V.filter((r) => r.d === d && r.p === k).length) })), { hi: M.DAYS.length - 1, off: offs(), tl: M.DAYS.map(dd) }), '') +
      card('Browsers', '⚠ = not the browser the guide asks for; tap for names', hbars(Object.entries(br).sort((a, b) => PLK.indexOf(a[1].p) - PLK.indexOf(b[1].p) || b[1].n - a[1].n).map(([k, v]) => [esc(k) + (v.std ? '' : ' <span class="wn">⚠</span>'), v.n, PC[v.p], v.who.join(', ')])), '') +
      card('How a tablet is told from a PC', `Windows devices that report a screen of 1280 or less on the long side count as tablets (${live.filter((a) => a[1].p === 'wt').length}): a 10-inch Windows tablet such as the FZ-G2 reports 1280×800. Laptops report 1366 or more.`, '', 'It comes from the line the browser gives once, at the request: system, browser, screen.');
  }
  function ad(R) {
    const ppl = people(), T = M.T, DAYS = M.DAYS, u = {}, cls = {}; for (const p of ppl) u[p.mail] = daysOf(R, p.mail);
    const back3 = M.work(M.start, T).slice(-3)[0] || T;
    const f = [['Access given', ppl.length], ['Used it at least once', ppl.filter((p) => u[p.mail].length).length], ['Came back on another day', ppl.filter((p) => u[p.mail].length > 1).length],
      ['Came back in the last 3 working days', ppl.filter((p) => u[p.mail].slice(1).some((d) => d >= back3)).length], ['Came back today', ppl.filter((p) => u[p.mail].slice(1).indexOf(T) >= 0).length]];
    for (const p of ppl) (cls[p.st] = cls[p.st] || []).push(p);
    const K = ST_KEYS.filter((k) => cls[k]);
    /* cohorts: the people who joined on one day of the window (earlier joiners together) and how many of them used it on each later day */
    const w0 = DAYS[0], coh = uniq(ppl.map((p) => p.join < w0 ? 'before' : p.join)).sort((a, b) => a === 'before' ? -1 : b === 'before' ? 1 : a.localeCompare(b));
    const cols = DAYS.slice(1);
    const grid = `<div class="cg" style="--n:${cols.length}"><span></span>${cols.map((d) => `<small class="${offName(d) ? 'off' : ''}">${d.slice(8)}</small>`).join('')}${coh.map((c) => {
      const g = ppl.filter((p) => c === 'before' ? p.join < w0 : p.join === c);
      return `<small class="cgl">${c === 'before' ? 'before ' + dd(w0) : dd(c)} · ${g.length}</small>` + cols.map((d) => {
        if (c !== 'before' && d <= c) return '<span></span>';
        const n = g.filter((p) => u[p.mail].indexOf(d) >= 0).length, s = n / g.length;
        return `<button data-tip="${esc((c === 'before' ? 'Joined before ' + dd(w0) : 'Joined ' + dd(c)) + ': ' + n + ' of ' + g.length + ' used it on ' + dd(d))}" style="background:${n ? `rgba(52,87,201,${(0.2 + s * 0.8).toFixed(2)})` : 'var(--well)'}" class="${s > 0.5 ? 'lt' : ''}">${n || ''}</button>`;
      }).join('');
    }).join('')}</div><p class="tip">Tap a cell.</p>`;
    return card('From access to habit', 'Each step counts only people from the step before; “came back” = a day after their first', `<div class="fn">${f.map(([l, v], i) => `<div class="fs"><b>${v}</b><span class="fl">${l}</span><span class="fb"><i style="width:${v / Math.max(1, f[0][1]) * 100}%"></i></span><span class="fp">${i ? Math.round(v / Math.max(1, f[0][1]) * 100) + '%' : ''}</span></div>`).join('')}</div>`, '') +
      card('Who stays', `${(cls.daily || []).length} almost every working day, ${(cls.once || []).length} only on one day`, `<div class="bar1">${K.map((k) => `<button style="flex:${cls[k].length};background:${ST[k][1]}" data-tip="${esc(ST[k][0] + ': ' + cls[k].length)}"></button>`).join('')}</div><div class="lg">${K.map((k) => `<span><i style="background:${ST[k][1]}"></i>${ST[k][0]} ${cls[k].length}</span>`).join('')}</div><p class="tip">Tap a part.</p>` +
        K.map((k) => `<details class="at"><summary><b class="cnt">${cls[k].length}</b><span>${ST[k][0]}</span></summary>${cls[k].sort((a, b) => (b.last ? b.last.t : 0) - (a.last ? a.last.t : 0)).map((p) => `<div class="rank" data-w="${p.i}"><span class="n"></span><span class="nm">${who(p)}</span><span class="v m">last ${p.last ? dd(p.last.d) : 'never'}</span></div>`).join('')}</details>`).join(''),
      'Active = used on at least 3 of 4 working days since joining. Phones may be counted too low: an app brought back to the front is not an open yet (Ideas, 1).') +
      card('Do they come back?', 'Each row: the people who joined that day. Each cell: how many of them used the app on that later day.', grid, esc(offNote()));
  }
  function tc(R) {
    const O = R.filter((r) => opens(r) && r.lh), B = [['< 1 h', 0, 1], ['1–3 h', 1, 3], ['3–8 h', 3, 8], ['8–24 h', 8, 24], ['1–3 d', 24, 72], ['> 3 d', 72, 1e9]];
    const age = B.map(([, a, b]) => O.filter((r) => (r.t - r.lh) / 3600000 >= a && (r.t - r.lh) / 3600000 < b).length), fresh = Math.round((age[0] + age[1]) / Math.max(1, O.length) * 100);
    const vm = {}; for (const r of R.filter((r) => r.kind === 'upd' && r.lh && r.d >= M.DAYS[0])) { const v = vm[r.ver] || (vm[r.ver] = { ver: r.ver, lh: r.lh, up: 1e15 }); v.up = Math.min(v.up, r.t); }
    const vs = Object.values(vm).sort((a, b) => a.lh - b.lh).map((v) => ({ l: dd(v.ver.slice(0, 10)) + ' ' + v.ver.slice(11), d: v.ver.slice(8, 10), min: Math.max(0, (v.up - v.lh) / 60000) }));
    const md = median(vs.map((v) => v.min)), ret = M.DAYS.map((d) => R.filter((r) => r.d === d && r.kind === 'retry').length);
    let L = -9; const vlab = vs.map((v, i) => { if ((i && vs[i - 1].d === v.d) || i - L < 3) return ''; L = i; return v.d; });
    return card(O.length ? `${fresh}% of opens showed data under 3 hours old` : 'Age of the data at an open', 'Age of the data on the device when the app was opened, since ' + dd(M.start), bars(B.map((b) => b[0]), [{ n: 'opens', c: 'var(--c1)', v: age }], { all: 1, h: 100 }), 'After an old open a new version usually arrives within a minute.') +
      (vs.length ? card(`An update reaches the first colleague in ${Math.round(md)} min (median)`, `From the time of the data version to the first colleague who received it; ${vs.length} versions in the last ${M.DAYS.length} days`, bars(vlab, [{ n: 'minutes', c: 'var(--c1)', v: vs.map((v) => v.min) }], { min: 1, h: 100, tl: vs.map((v) => 'Version ' + v.l) }), 'Long bars: evenings and weekends, when nobody had the app open. It measures the chain and the people together.') : '') +
      card(`${ret.reduce((a, b) => a + b, 0)} repeated downloads, ${ret[ret.length - 1]} of them today`, 'The same data version downloaded again on the same device', bars(dayLab(), [{ n: 'repeats', c: 'var(--cn)', v: ret }], { hi: M.DAYS.length - 1, off: offs(), tl: M.DAYS.map(dd) }), 'Not use, and not counted anywhere else.');
  }
  function mo() {
    const I = [['Back to the app without reloading (“resume”)', 'On an iPhone the app stays in memory: coming back to it is not an open today, so phones are counted too low.', 'One small entry per return after 10 minutes away.', 'Visits on phones become true.'],
      ['One line per device per day on the server', 'Every background check adds to that day’s count.', 'One row per device per day, updated, not added.', '“Had the app running” even with no new open; minutes the app was alive.'],
      ['Which page inside the app', 'Project Health, Deck Map, defects, inspections: only the name of the page.', 'One entry per page change, grouped per visit.', 'Which parts of the report people use; what to improve first.'],
      ['Which hull', '6322, 6333 or 6334 chosen in the filters.', 'Part of the page entry.', 'Who follows which ship.'],
      ['Time in the app', 'Seconds the page was in front, sent with the next check.', 'One number per visit.', 'Short looks vs long work sessions.'],
      ['Photos opened', 'How many defect photos a person opened (not which).', 'One counter per visit.', 'Whether the photos are worth their download.'],
      ['Screen and touch on every check', 'System, browser, screen and touch screen, sent again on each check (installed app or browser tab is already marked on every open since r43).', 'Kept on the device row, not as new entries.', 'Sure tablets vs PCs, also after a browser changes.'],
      ['Download speed and size', 'Seconds and bytes of each data file.', 'Already measured by the app, only to send.', 'Weak-network places and people; how long a first connection takes.']];
    const lg = U.log || {};
    return `<div class="note">The log is never cut: all ${lg.n || 0} entries${lg.since ? ' since ' + dd(rome(lg.since).d) : ''} are kept for good, and the Log tab pages back to the very first one.</div>` +
      I.map(([t, w, c, g], i) => `<details class="c id"><summary><b>${i + 1}</b> ${esc(t)}</summary><p class="m">${esc(w)}</p><p><b>Gives:</b> ${esc(g)}</p><p class="m">Cost: ${esc(c)}</p></details>`).join('') +
      '<p class="m">People were told at the request that entries are logged. If pages, time and hulls are added, that notice should say so too.</p>';
  }

  /* ---------------------------------------------------------------- Person: one colleague, found by name */
  const ST = { daily: ['Active', 'var(--c1)', '#3457c9'], back: ['Now and then', 'var(--c1l)', '#b7c4ee'], once: ['Only one day', 'var(--cn)', '#c9c4b8'], new: ['New today', 'var(--c3)', '#c27c10'], none: ['Not used yet', '#e4e0d7', '#8d8a82'] };
  const ST_KEYS = ['daily', 'back', 'once', 'new', 'none'];
  const lastTxt = (r) => !r ? 'never' : r.d === M.T ? 'today ' + r.hm : dow(r.d) + ' ' + dd(r.d);
  function statusTxt(p) {
    return p.st === 'daily' ? `used on ${p.a} of ${p.wk.length} working days since ${dd(p.join)}`
      : p.st === 'new' ? `access given today${p.rs[0] ? ', first connection at ' + p.rs[0].hm : ''}`
        : p.st === 'none' ? `access since ${dd(p.join)}, not used yet`
          : p.st === 'back' ? `used on ${p.ds.length} days, last ${lastTxt(p.last)}${p.idle ? ', ' + pl(p.idle, 'working day') + ' ago' : ''}`
            : `used only on ${dd(p.last ? p.last.d : p.join)}${p.idle ? ', not back for ' + pl(p.idle, 'working day') : ''}`;
  }
  function dirRows() {
    const q = norm(S.PQ.trim()), L = M.P.filter((p) => S.WHO >= 0 || S.PST === 'all' || p.st === S.PST);
    const sc = (p) => {
      if (!q) return 1;
      const n = norm(p.name);
      if (n.startsWith(q) || n.indexOf(' ' + q) >= 0) return 3;
      if (n.indexOf(q) >= 0 || p.mail.indexOf(q) >= 0) return 2;
      return norm([p.job, ORGN[p.org]].concat(p.dev.map((x) => PL[x.p] + ' ' + x.br)).join(' ')).indexOf(q) >= 0 ? 1 : 0;
    };
    const hit = L.map((p) => [p, sc(p)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1] || (b[0].last ? b[0].last.t : 0) - (a[0].last ? a[0].last.t : 0)).map((x) => x[0]);
    const hl = (n) => { const i = q ? norm(n).indexOf(q) : -1; return i < 0 || norm(n).length !== n.length ? esc(n) : esc(n.slice(0, i)) + '<mark>' + esc(n.slice(i, i + q.length)) + '</mark>' + esc(n.slice(i + q.length)); };
    const row = (p) => { const s = ST[p.st]; return `<button class="pr" data-w="${p.i}"><span class="av" style="background:${OC[p.org]}">${esc(ini(p.name))}</span><span class="pt"><b>${hl(p.name)}</b><small>${esc(ORGN[p.org])}${p.job ? ' · ' + esc(p.job) : ''} · ${esc(p.plats.map((k) => PL[k]).join(' + '))}</small><small>${esc(p.mail)}</small></span><span class="ps"><small><i style="background:${s[1]}"></i>${p.closed ? 'Closed' : s[0]}</small><span>${p.last ? (p.last.d === M.T ? 'today' : dd(p.last.d)) : 'never'}</span></span></button>`; };
    const me = q.length >= 3 && M.ownNames.some((n) => norm(n).split(/\s+/).some((x) => x.startsWith(q)));
    return `<p class="m dlh">${q ? `${hit.length} match “${esc(S.PQ.trim())}”` : `${pl(hit.length, 'person')}, last used first`.replace('persons', 'people')}</p>` + hit.map(row).join('') +
      (me ? '<div class="pr me"><span class="av" style="background:var(--cn)">' + esc(ini(M.ownNames[0])) + '</span><span class="pt"><b>' + esc(M.ownNames[0]) + ' (you)</b><small>In no statistic. Your entries are in Log, filter “Mine”.</small></span><span></span></div>' : '') +
      (!hit.length && !me ? '<p class="m" style="padding:6px 0 10px">Nobody. Try part of a first name or surname, or the address.</p>' : '');
  }
  function personTab() {
    const cnt = { all: M.P.length }; for (const p of M.P) cnt[p.st] = (cnt[p.st] || 0) + 1;
    if (S.WANT) { const w = M.PM[S.WANT]; S.WANT = ''; if (w && w.i !== undefined) { S.WHO = w.i; S.PQ = ''; } }
    const sb = `<div class="sbw"><input id="sx-q" class="sb" type="search" enterkeyhint="go" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="${S.WHO >= 0 ? 'Find another person' : 'Name, address, job or company'}" value="${esc(S.PQ)}" aria-label="Find a person">`;
    if (S.WHO < 0 || !M.P[S.WHO]) {
      S.WHO = -1;
      return sb + `</div><div class="days" style="margin-top:0">${[['all', 'All']].concat(ST_KEYS.filter((k) => cnt[k]).map((k) => [k, ST[k][0]])).map(([k, t]) => `<button class="chip ${S.PST === k ? 'on' : ''}" data-ps="${k}">${t} <span style="opacity:.6">${cnt[k] || 0}</span></button>`).join('')}</div>
    <div id="sx-dl" class="dl">${dirRows()}</div><p class="m">Two people with the same first name: the lines under the name tell them apart (company, job, devices, address).</p>`;
    }
    return sb + `<div id="sx-dl" class="dl dd${S.PQ.trim() ? '' : ' hide'}">${S.PQ.trim() ? dirRows() : ''}</div></div>` + profile(M.P[S.WHO]);
  }
  function profile(p) {
    const s = ST[p.st], nm = p.name, all = M.P.filter((x) => !x.closed || x === p), T = M.T, DAYS = M.DAYS;
    const V = p.rs.filter((r) => r.vs), vd = DAYS.map((d) => V.filter((r) => r.d === d).length), ud = DAYS.map((d) => p.rs.filter((r) => r.d === d && r.kind === 'upd').length), mx = Math.max(1, ...vd);
    const hero = `<section class="c phx"><div class="pht"><span class="av lg" style="background:${OC[p.org]}">${esc(ini(nm))}</span><div><h3>${esc(nm)}</h3><p>${esc(ORGN[p.org])}${p.job ? ' · ' + esc(p.job) : ''}</p><p>${esc(p.mail)}</p></div><button class="pic" data-pic="${p.i}">Picture</button></div>
    <p class="pst"><i style="background:${s[2]}"></i><b>${p.closed ? 'Access closed' : s[0]}</b> · ${esc(statusTxt(p))}</p>
    <div class="pnum"><div><b>${p.a}<small>/${p.wk.length}</small></b><span>working days used</span></div><div><b>${V.length}</b><span>visits</span></div><div><b>${p.rs.filter((r) => r.kind === 'upd').length}</b><span>updates received</span></div><div><b>${p.last ? (p.last.d === T ? p.last.hm : dd(p.last.d)) : '–'}</b><span>last used${p.last && p.last.d === T ? ' today' : ''}</span></div></div>
    <div class="pbar" style="--n:${DAYS.length}">${DAYS.map((d, i) => { const pre = d < p.join, o = offName(d); return `<button class="${pre ? 'pre' : ''}${o ? ' o' : ''}${d === T ? ' t' : ''}" data-tip="${esc(dow(d) + ' ' + dd(d) + (pre ? ': before the access' : ': ' + pl(vd[i], 'visit') + ', ' + pl(ud[i], 'update') + (o ? ' (' + o + ')' : '')))}"><em>${vd[i] || ''}</em>${!vd[i] && ud[i] ? '<u></u>' : ''}<i style="height:${vd[i] / mx * 62}px"></i><small>${dow(d)}<br>${d.slice(8)}</small></button>`; }).join('')}</div>
    <p class="tip phtip">Visits per day, last ${DAYS.length} days; gold dot = only an update. Tap a day.</p></section>`;
    /* when: every open and every data download on a day × hour line */
    const K = { open: ['', 'opened the app'], off: ['f', 'opened without network'], upd: ['u', 'new data received'], first: ['s', 'first connection, full data'], retry: ['r', 'same data downloaded again'] };
    const pos = (h) => Math.min(100, Math.max(0, (h - 6) / 18 * 100)), g = {}; for (const r of p.rs) { const k = r.d + r.hm + r.kind; (g[k] = g[k] || []).push(r); }
    const hc = {}; for (const v of V) { const h = Math.floor(v.h); hc[h] = (hc[h] || 0) + 1; } const hb = Object.entries(hc).sort((a, b) => b[1] - a[1])[0];
    const days = DAYS.filter((d) => d >= p.join), has = new Set(p.rs.filter((r) => r.d >= DAYS[0]).map((r) => r.kind));
    const tl = days.length ? `<div class="tl">${days.map((d) => `<div class="tlr${offName(d) ? ' off' : ''}"><small>${dow(d)} ${dd(d)}</small><div class="ln">${[8, 12, 16, 20].map((h) => `<i class="hl" style="left:${pos(h)}%"></i>`).join('')}${Object.values(g).filter((a) => a[0].d === d).map((a) => {
      const r = a[0], k = K[r.kind], dv = M.DV[r.did];
      return `<button class="mk ${k[0]}" style="top:${opens(r) ? 38 : 72}%;left:${pos(r.h)}%" data-tip="${esc(dow(d) + ' ' + dd(d) + ' ' + r.hm + ': ' + k[1] + (a.length > 1 ? ' ×' + a.length : '') + ' · ' + PL[r.p] + (dv ? ' ' + dv.br : '') + (opens(r) && r.how ? ' · ' + (r.how === 'app' ? 'installed app' : 'browser tab') : '') + (opens(r) && r.lh ? ' · data ' + ago((r.t - r.lh) / 3600000) + ' old' : r.kind === 'upd' && r.ver ? ' · version ' + dd(r.ver.slice(0, 10)) + ' ' + r.ver.slice(11) : ''))}"><i></i></button>`;
    }).join('')}</div></div>`).join('')}
    <div class="tlr tlx"><span></span><div class="ln">${[8, 12, 16, 20].map((h) => `<span style="left:${pos(h)}%">${h}:00</span>`).join('')}</div></div></div>
    <div class="lg">${Object.keys(K).filter((k) => has.has(k)).map((k) => `<span><i class="lk ${K[k][0]}"></i>${K[k][1].replace(', full data', '')}</span>`).join('')}</div><p class="tip">Tap a mark.</p>` : '<p class="m">No day in the last ' + DAYS.length + ' days.</p>';
    /* compared with the colleagues */
    const v7 = (x) => x.rs.filter((r) => r.vs && r.d >= M.W7).length, my = v7(p), rk = 1 + all.filter((x) => v7(x) > my).length, tie = all.filter((x) => v7(x) === my).length > 1;
    const dw = (x) => x.ds.filter((d) => d >= DAYS[0]).length;
    const dots = (f, unit) => {
      const vals = all.map((x) => [x, f(x)]), m = Math.max(1, ...vals.map((v) => v[1])), cols = {};
      for (const [x, v] of vals.sort((a, b) => (b[0] === p) - (a[0] === p))) (cols[v] = cols[v] || []).push(x);
      const H = Math.max(1, ...Object.values(cols).map((c) => c.length));
      return `<div class="dp" style="height:${H * 10 + 6}px">${Object.entries(cols).map(([v, xs]) => xs.map((x, i) => `<button class="dt${x === p ? ' me' : ''}" style="left:${v / m * 100}%;bottom:${i * 10 + 2}px" data-tip="${esc(x.name + ': ' + pl(+v, unit) + (x === p ? '' : ' · ' + xs.length + ' people here'))}"></button>`).join('')).join('')}</div><div class="dpx">${Object.keys(cols).map((v) => `<span style="left:${v / m * 100}%" class="${cols[v].indexOf(p) >= 0 ? 'me' : ''}">${v}</span>`).join('')}</div>`;
    };
    const cmp = card(my ? `#${rk}${tie ? ' (shared)' : ''} of ${all.length} by visits in the last 7 days` : 'No visit in the last 7 days', `Each dot is a colleague; ${esc(nm.split(' ')[0])} is the big blue one`,
      `<p class="dph">Visits, ${dd(M.W7)} to ${dd(T)}</p>${dots(v7, 'visit')}<p class="dph">Days used, ${span()}</p>${dots(dw, 'day')}<p class="tip">Tap a dot.</p>`, '');
    /* devices */
    const dvc = card('Devices', `Last contact ${p.seen ? esc(lastTxt({ d: rome(p.seen).d, hm: rome(p.seen).hm })) : 'never'}: the app checks in with the server while it runs`, p.dev.map((x) => {
      const old = !(x.st === 'ok' || x.st === 'dup'), nv = V.filter((r) => r.did === x.id).length;
      return `<div class="dvr${old ? ' rp' : ''}"><i class="sw" style="background:${PC[x.p]}"></i><span><b>${esc(PL[x.p] + ' · ' + x.br)}</b>${STD[x.p] && x.br !== STD[x.p] ? `<small class="wn">⚠ the guide asks for ${STD[x.p]}</small>` : ''}<small>screen ${esc(x.scr || '?')} · ${x.day ? 'allowed ' + dd(x.day) : 'not allowed'}${old ? ' · ' + ({ off: 'closed', no: 'refused', wait: 'waiting', code: 'not confirmed' }[x.st] || x.st) : ''}</small></span><em>${pl(nv, 'visit')}</em></div>`;
    }).join(''), '');
    /* first connection and the data they saw */
    const F = p.rs.filter((r) => r.kind === 'first'), O = p.rs.filter((r) => opens(r) && r.lh), ages = O.map((r) => (r.t - r.lh) / 3600000), fresh = Math.round(ages.filter((a) => a < 3).length / Math.max(1, ages.length) * 100);
    const retry = p.rs.filter((r) => r.kind === 'retry').length, mk = p.rs.filter((r) => opens(r) && r.how);
    const fc = F.length ? card(`First connection ${dow(F[0].d)} ${dd(F[0].d)} at ${F[0].hm}`, 'The big data download of a new device; counted apart, not as use', `<div class="kv">${F.map((r) => `<span>${dd(r.d)} ${r.hm} · ${esc(PL[r.p])}</span><b>full data</b>`).join('')}</div>`, '') : '';
    const da = card(ages.length ? `${fresh}% of opens showed data under 3 hours old` : 'Data on the device', '',
      `<div class="kv"><span>Median age of the data at an open</span><b>${ages.length ? ago(median(ages)) : '–'}</b><span>Updates received</span><b>${p.rs.filter((r) => r.kind === 'upd').length}</b><span>Opened without network</span><b>${p.rs.filter((r) => r.kind === 'off').length}</b><span>Same data downloaded again</span><b>${retry}${retry >= 3 ? ' <span class="wn">⚠</span>' : ''}</b>${mk.length ? `<span>Opened in the installed app</span><b>${mk.filter((r) => r.how === 'app').length} of ${mk.length}</b>` : ''}</div>`,
      retry >= 3 ? 'Many repeats: weak network where this person works, or a phone that stops downloads.' : '');
    /* day by day */
    const dl = p.ds.slice().reverse().slice(0, 30).map((d, di) => {
      const rs = p.rs.filter((r) => r.d === d), L = []; let cur = null;
      for (const r of rs) {
        if (opens(r)) { if (cur && cur.k === 'v' && cur.did === r.did && r.t - cur.lt <= 600000) { cur.n++; cur.lt = r.t; cur.t2 = r.hm; cur.off += r.kind === 'off'; } else { cur = { k: 'v', t: r.hm, t2: r.hm, lt: r.t, n: 1, p: r.p, did: r.did, off: +(r.kind === 'off'), age: r.lh ? (r.t - r.lh) / 3600000 : -1, how: r.how }; L.push(cur); } }
        else if (r.kind === 'retry' && L.length && L[L.length - 1].k === 'retry') { L[L.length - 1].n++; L[L.length - 1].t2 = r.hm; }
        else { cur = null; L.push({ k: r.kind, t: r.hm, t2: r.hm, n: 1, p: r.p, ver: r.ver }); }
      }
      const nv = L.filter((x) => x.k === 'v').length, nu = L.filter((x) => x.k === 'upd').length, tt = (x) => x.t + (x.t2 !== x.t ? '–' + x.t2 : '');
      const line = (x) => x.k === 'v' ? `<div class="dln"><b>${tt(x)}</b><span>Visit · ${pl(x.n, 'open')} · ${esc(PL[x.p])}${x.how ? (x.how === 'app' ? ' · app' : ' · browser tab') : ''}${x.off ? ' · without network' : ''}${x.age >= 0 ? ' · data ' + ago(x.age) + ' old' : ''}</span></div>`
        : x.k === 'upd' ? `<div class="dln u"><b>${x.t}</b><span>New data received${x.ver ? ' · version ' + dd(x.ver.slice(0, 10)) + ' ' + x.ver.slice(11) : ''}</span></div>`
          : x.k === 'first' ? `<div class="dln u"><b>${x.t}</b><span>First connection · full data · ${esc(PL[x.p])}</span></div>`
            : `<div class="dln u"><b>${tt(x)}</b><span>Same data downloaded again${x.n > 1 ? ' ×' + x.n : ''}</span></div>`;
      return `<details class="at dy"${di ? '' : ' open'}><summary><span><b>${dow(d)} ${dd(d)}</b> <span class="m">· ${pl(nv, 'visit')}${nu ? ' · ' + pl(nu, 'update') : ''}</span></span><span class="dr">${rs[0].hm}–${rs[rs.length - 1].hm}</span></summary>${L.map(line).join('')}</details>`;
    }).join('');
    return '<button class="x" data-back="1" style="margin-bottom:10px">‹ All people</button>' + hero +
      card(hb && hb[1] >= 2 ? `Visits most often start between ${hb[0]}:00 and ${+hb[0] + 1}:00` : 'When the app was used', 'Every open and every data download, Rome time, last ' + DAYS.length + ' days', tl, '') +
      cmp + card('Day by day', 'Newest first; opens less than 10 minutes apart on one device are one visit', dl || '<p class="m">Not used yet.</p>', (p.ds.length > 30 ? 'The 30 newest days; the older ones are in the Log. ' : '') + 'What this person looks at inside the app (pages, hull, time) is not logged: Ideas 3 to 5 in Stats would add it.') +
      dvc + fc + da + `<p><button class="x" data-log="${p.i}">This person in the Log</button></p>`;
  }
  /* picture: the card as a PNG to save or send */
  function picture(p) {
    const s = ST[p.st], nm = p.name, W = 1080, H = 1350, C = document.createElement('canvas'); C.width = W; C.height = H;
    const x = C.getContext('2d'), F = (z, b) => `${b ? 700 : 400} ${z}px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif`;
    const txt = (t, X, Y, z, b, col, mw) => { x.font = F(z, b); while (mw && x.measureText(t).width > mw && z > 18) { z -= 2; x.font = F(z, b); } x.fillStyle = col; x.fillText(t, X, Y); };
    const rr = (X, Y, w2, h2, r) => { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w2, h2, r); else x.rect(X, Y, w2, h2); x.fill(); };
    const DAYS = M.DAYS, T = M.T, V = p.rs.filter((r) => r.vs), eds = uniq(p.rs.map((r) => r.ed)).map((e) => (CTX.ED && CTX.ED[e]) || e);
    x.fillStyle = '#F4F2EE'; x.fillRect(0, 0, W, H); x.fillStyle = '#000A3C'; x.fillRect(0, 0, W, 480); x.fillStyle = '#C9A86A'; x.fillRect(0, 480, W, 8);
    txt((eds.join(', ') || 'MSC') + ' · use of the app · ' + dd(DAYS[0]) + ' to ' + dd(T) + '.' + T.slice(0, 4), 72, 100, 30, 0, 'rgba(255,255,255,.65)', W - 144);
    txt(nm, 72, 215, 84, 1, '#fff', W - 144); txt(ORGN[p.org] + (p.job ? ' · ' + p.job : ''), 72, 280, 40, 0, 'rgba(255,255,255,.82)', W - 144);
    x.fillStyle = s[2]; x.beginPath(); x.arc(90, 365, 15, 0, 7); x.fill(); txt(p.closed ? 'Access closed' : s[0], 122, 380, 42, 1, '#fff'); txt(statusTxt(p), 72, 435, 32, 0, 'rgba(255,255,255,.82)', W - 144);
    const N = [[p.a + '/' + p.wk.length, 'working days', 'used'], [String(V.length), 'visits', 'since ' + dd(p.join)], [String(p.rs.filter((r) => r.kind === 'upd').length), 'updates', 'received'], [p.last ? (p.last.d === T ? 'today' : dd(p.last.d)) : '–', 'last used', p.last && p.last.d === T ? p.last.hm : '']];
    N.forEach(([v, a, b], i) => { const X = 72 + i * 240; x.fillStyle = '#fff'; rr(X, 540, 216, 230, 20); txt(v, X + 24, 650, 72, 1, '#000A3C', 168); txt(a, X + 24, 705, 28, 0, '#5c6275'); txt(b, X + 24, 740, 28, 0, '#5c6275'); });
    txt('Visits per day', 72, 850, 36, 1, '#000A3C');
    const vd = DAYS.map((d) => V.filter((r) => r.d === d).length), m = Math.max(1, ...vd), cw = (W - 144) / DAYS.length, B = 1170, PH = 230;
    DAYS.forEach((d, i) => {
      const X = 72 + i * cw, c = X + cw / 2;
      if (vd[i]) { const h = vd[i] / m * PH; x.fillStyle = d === T ? '#C9A86A' : '#3457c9'; rr(X + cw * 0.22, B - h, cw * 0.56, h, 8); x.font = F(28, 1); x.fillStyle = '#000A3C'; x.textAlign = 'center'; x.fillText(String(vd[i]), c, B - h - 14); x.textAlign = 'left'; }
      x.textAlign = 'center'; x.font = F(24, 0); x.fillStyle = offName(d) ? '#aaa69c' : '#5c6275'; x.fillText(dow(d), c, B + 44); x.font = F(24, 1); x.fillStyle = d === T ? '#000A3C' : '#5c6275'; x.fillText(d.slice(8), c, B + 78); x.textAlign = 'left';
    });
    x.fillStyle = '#000A3C'; x.fillRect(72, B, W - 144, 3);
    txt('Visit = opens less than 10 minutes apart on one device. Grey days: weekend or holiday.', 72, 1310, 24, 0, '#5c6275', W - 144);
    const url = C.toDataURL('image/png'), o = document.createElement('div'); o.className = 'sxo';
    o.innerHTML = `<div class="ovb"><img alt="Usage card of ${esc(nm)}"><p>Press and hold the picture to save or send it.</p><div class="r2"><button class="x" data-share="1" hidden>Share</button><button class="x" data-close="1">Close</button></div></div>`;
    o.querySelector('img').src = url;
    let file = null;
    o.onclick = (e) => {
      const b = e.target.closest('button');
      if (e.target === o || (b && b.dataset.close)) o.remove();
      else if (b && b.dataset.share && file) navigator.share({ files: [file] }).catch(() => {});
    };
    document.body.appendChild(o);
    C.toBlob((b) => { file = new File([b], nm.replace(/[^A-Za-z]+/g, '_') + '_usage.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [file] })) o.querySelector('[data-share]').hidden = false; } catch (e) {} });
  }

  /* ---------------------------------------------------------------- drawing into the panel */
  function showTip(b) {
    const c = b.closest('.c'); if (!c) return;
    const t = [...c.querySelectorAll('.tip')].find((x) => b.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (t) t.textContent = b.dataset.tip;
    c.querySelectorAll('.hit').forEach((x) => x.classList.remove('hit')); b.classList.add('hit');
  }
  function fetchU(force) {
    if (BUSY) return BUSY;
    if (!force && ((U && Date.now() - GOT < 60000) || Date.now() - TRY < 60000)) return Promise.resolve();
    TRY = Date.now();
    BUSY = CTX.call('usage', {}).then((r) => { U = r; GOT = Date.now(); ERR = ''; }, (e) => { ERR = e.message || String(e); }).then(() => { BUSY = null; if (CTX && /^(use|st|pr)$/.test(CTX.tab())) CTX.redraw(); });
    return BUSY;
  }
  function view(tab, m, ctx) {
    CTX = ctx;
    if (!document.getElementById('sx-css')) { const st = document.createElement('style'); st.id = 'sx-css'; st.textContent = CSS; document.head.appendChild(st); }
    fetchU();
    const box = document.createElement('div'); box.className = 'sx'; m.appendChild(box);
    if (!U) { box.innerHTML = ERR ? `<p class="m">Could not load the log: ${esc(ERR)}</p><p><button class="x" data-re="1">Try again</button></p>` : '<p class="m">Loading the log…</p>'; wire(box, tab, m); return; }
    M = model(ctx.D);
    const head = `<div class="upd"><span>Counted ${esc(rome(U.now).hm)} from ${pl((U.rows || []).length, 'log entry').replace('entrys', 'entries')}${ERR ? ' · <span class="wn">refresh failed</span>' : ''}</span><button data-re="1">Refresh</button></div>`;
    box.innerHTML = head + (tab === 'use' ? usage() : tab === 'st' ? stats() : personTab());
    wire(box, tab, m);
  }
  function wire(box, tab, m) {
    const again = () => { m.textContent = ''; view(tab, m, CTX); };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button,[data-w]'); if (!b || !box.contains(b)) return;
      const d = b.dataset;
      if (d.tip !== undefined) { showTip(b); return; }
      if (d.re) { fetchU(true); return; }
      if (d.pic) { picture(M.P[+d.pic]); return; }
      if (d.log) { CTX.log(M.P[+d.log].mail); return; }
      if (d.s) S.SUB = d.s;
      else if (d.f) S.FIL = d.f;
      else if (d.o) { S.ORGF = d.o; if (tab !== 'st') return; }
      else if (d.p) S.PER = d.p;
      else if (d.d) { S.DAY = d.d; S.PER = 'day'; }
      else if (d.ps) S.PST = d.ps;
      else if (d.w !== undefined) { S.WHO = +d.w; S.PQ = ''; if (tab !== 'pr') { CTX.go('pr'); return; } scrollTo(0, 0); }
      else if (d.back) { S.WHO = -1; S.PQ = ''; }
      else return;
      again();
    });
    box.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('[data-tip]'); if (b) showTip(b); });
    const q = box.querySelector('#sx-q');
    if (!q) return;
    const dl = box.querySelector('#sx-dl');
    q.addEventListener('input', () => { S.PQ = q.value; dl.innerHTML = dirRows(); if (S.WHO >= 0) dl.classList.toggle('hide', !S.PQ.trim()); });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const f = dl.querySelector('[data-w]'); if (f) f.click(); }
      else if (e.key === 'Escape') { q.value = ''; S.PQ = ''; dl.innerHTML = dirRows(); if (S.WHO >= 0) dl.classList.add('hide'); }
    });
    box.addEventListener('pointerdown', (e) => { if (S.WHO >= 0 && !e.target.closest('.sbw')) dl.classList.add('hide'); });
  }
  /* a name tapped in another tab opens it here */
  window.MSCSTATS = { view, open: (mail) => { S.WANT = String(mail || '').toLowerCase(); }, reset: () => { S.WHO = -1; S.PQ = ''; } };
})();
