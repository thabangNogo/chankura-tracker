(function () {
  "use strict";
  var START = "2026-12-01";
  var MS = 86400000;
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var days = {};          // date -> report
  var order = [];         // reported dates sorted
  var state = { week: 1, day: null, slipF: "all", legF: "all", q: "" };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ts(d) { var p = d.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
  function weekOf(d) { return Math.floor((ts(d) - ts(START)) / MS / 7) + 1; }
  function weekDates(w) { var s = ts(START) + (w - 1) * 7 * MS, a = []; for (var i = 0; i < 7; i++) a.push(iso(s + i * MS)); return a; }
  function nice(d, withDow) { var t = new Date(ts(d)); return (withDow === false ? "" : DOW[t.getUTCDay()] + " ") + t.getUTCDate() + " " + MON[t.getUTCMonth()]; }
  function todayLocal() { var n = new Date(); return n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0"); }

  function r2(x) { return Math.round(x * 100) / 100; }
  function money(x) {
    var f = Math.abs(x).toFixed(2).split(".");
    return "R" + f[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + f[1];
  }
  function smoney(x) { x = r2(x); return (x > 0 ? "+" : x < 0 ? "-" : "") + money(x); }
  function pct(x) { return (x > 0 ? "+" : x < 0 ? "-" : "") + Math.abs(x * 100).toFixed(1) + "%"; }
  function cls(x) { x = r2(x); return x > 0 ? "pos" : x < 0 ? "neg" : "zero"; }
  function verdict(p) { p = r2(p); return p > 0 ? ["PROFIT", "profit"] : p < 0 ? ["LOSS", "loss"] : ["BREAK-EVEN", "even"]; }
  function setBadge(el, p, n) {
    if (!n) { el.textContent = "PENDING"; el.className = "badge pending"; return; }
    var v = verdict(p); el.textContent = v[0]; el.className = "badge " + v[1];
  }

  // ---- aggregation ----
  function dayStats(r) {
    var s = r.day_summary || {};
    return {
      staked: +s.total_staked_zar || 0, ret: +s.total_return_zar || 0, profit: +s.total_profit_zar || 0,
      legs: +s.legs || 0, won: +s.legs_won || 0
    };
  }
  function agg(list) {
    var a = { n: list.length, staked: 0, ret: 0, profit: 0, legs: 0, won: 0 };
    list.forEach(function (d) { var s = dayStats(days[d]); a.staked += s.staked; a.ret += s.ret; a.profit += s.profit; a.legs += s.legs; a.won += s.won; });
    a.staked = r2(a.staked); a.ret = r2(a.ret); a.profit = r2(a.profit);
    a.roi = a.staked ? a.profit / a.staked : 0;
    a.hit = a.legs ? a.won / a.legs : 0;
    return a;
  }
  function card(k, v, s, extra) {
    return '<div class="card ' + (extra || "") + '"><div class="k">' + esc(k) + '</div><div class="v ' + (extra && extra.indexOf("nocol") < 0 ? "" : "") + '">' + v + '</div>' + (s ? '<div class="s">' + s + "</div>" : "") + "</div>";
  }
  function colored(txt, val) { return '<span class="' + cls(val) + '">' + esc(txt) + "</span>"; }
  function summaryCards(a, hero) {
    var v = verdict(a.profit);
    return card("Days reported", a.n + (hero ? " / 7" : ""), "") +
      card("Total staked", esc(money(a.staked)), "") +
      card("Total returned", esc(money(a.ret)), "") +
      '<div class="card hero ' + (a.n ? v[1] : "") + '"><div class="k">Profit / loss</div><div class="v">' + (a.n ? colored(smoney(a.profit), a.profit) : "–") + '</div><div class="s">' + (a.n ? v[0] : "PENDING") + "</div></div>" +
      card("ROI", a.n ? colored(pct(a.roi), a.roi) : "–", "profit ÷ staked") +
      card("Leg hit rate", a.legs ? (a.hit * 100).toFixed(1) + "%" : "–", a.legs ? a.won + " of " + a.legs + " legs won" : "");
  }

  // ---- render ----
  function weekList() {
    var set = {}, cur = Math.max(1, weekOf(todayLocal()));
    set[1] = 1; set[cur] = 1;
    order.forEach(function (d) { var w = weekOf(d); if (w >= 1) set[w] = 1; });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }
  function renderWeekSel() {
    var sel = $("weekSel"), ws = weekList();
    sel.innerHTML = ws.map(function (w) {
      var d = weekDates(w);
      return '<option value="' + w + '"' + (w === state.week ? " selected" : "") + ">Week " + w + " (" + nice(d[0], false) + " – " + nice(d[6], false) + ")</option>";
    }).join("");
  }
  function renderWeek() {
    var dates = weekDates(state.week), rep = dates.filter(function (d) { return days[d]; });
    var a = agg(rep);
    $("wkTitle").textContent = "Week " + state.week;
    $("wkRange").textContent = nice(dates[0]) + " – " + nice(dates[6]) + " " + new Date(ts(dates[6])).getUTCFullYear();
    setBadge($("badge"), a.profit, a.n);
    $("cards").innerHTML = summaryCards(a, true);
    renderChart(dates);
    var cum = 0, rows = dates.map(function (d) {
      var r = days[d];
      if (!r) return '<tr class="pend"><td>' + esc(nice(d)) + '</td><td><span class="tag pending">Pending</span></td><td class="n">–</td><td class="n">–</td><td class="n">–</td><td class="n">–</td><td class="n">–</td><td class="n">–</td></tr>';
      var s = dayStats(r); cum = r2(cum + s.profit);
      var v = verdict(s.profit);
      return '<tr class="click' + (state.day === d ? " sel" : "") + '" data-d="' + d + '"><td><strong>' + esc(nice(d)) + '</strong></td><td><span class="badge ' + v[1] + '">' + v[0] + '</span></td><td class="n">' + money(s.staked) + '</td><td class="n">' + money(s.ret) + '</td><td class="n ' + cls(s.profit) + '">' + smoney(s.profit) + '</td><td class="n ' + cls(s.profit) + '">' + pct(s.staked ? s.profit / s.staked : 0) + '</td><td class="n">' + s.won + "/" + s.legs + '</td><td class="n ' + cls(cum) + '">' + smoney(cum) + "</td></tr>";
    });
    document.querySelector("#dayTbl tbody").innerHTML = rows.join("");
    Array.prototype.forEach.call(document.querySelectorAll("#dayTbl tr.click"), function (tr) {
      tr.addEventListener("click", function () { state.day = tr.getAttribute("data-d"); renderWeek(); renderDetail(); $("detail").scrollIntoView({ behavior: "smooth", block: "start" }); });
    });
    if (!state.day || weekOf(state.day) !== state.week || !days[state.day]) {
      var last = rep[rep.length - 1]; state.day = last || null;
      if (state.day) { Array.prototype.forEach.call(document.querySelectorAll("#dayTbl tr.click"), function (tr) { if (tr.getAttribute("data-d") === state.day) tr.classList.add("sel"); }); }
    }
    renderDetail();
  }
  function renderChart(dates) {
    var W = 720, H = 260, L = 70, R = 18, T = 26, B = 36, pts = [], cum = 0;
    dates.forEach(function (d, i) { if (days[d]) { cum = r2(cum + dayStats(days[d]).profit); pts.push({ i: i, d: d, v: cum }); } });
    var host = $("chart");
    if (!pts.length) { host.innerHTML = '<div class="empty">No days reported in this week yet.</div>'; return; }
    var vals = pts.map(function (p) { return p.v; }).concat([0]);
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mx === mn) { mx += 50; mn -= 50; }
    var rawStep = (mx - mn) / 4, mag = Math.pow(10, Math.floor(Math.log(rawStep) / Math.LN10)), step = mag;
    [1, 2, 2.5, 5, 10].some(function (m) { step = m * mag; return step >= rawStep; });
    mn = Math.floor((mn - step * 0.3) / step) * step; mx = Math.ceil((mx + step * 0.5) / step) * step;
    function X(i) { return L + 26 + (W - L - R - 52) * (i / 6); }
    function Y(v) { return T + (H - T - B) * (1 - (v - mn) / (mx - mn)); }
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet">';
    for (var gv = mn; gv <= mx + step / 2; gv += step) {
      var gy = Y(gv);
      s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '"/><text x="' + (L - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + esc(smoney(Math.round(gv))) + "</text>";
    }
    s += '<line class="zero" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>';
    dates.forEach(function (d, i) {
      s += '<text x="' + X(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + esc(nice(d)) + "</text>";
      if (!days[d]) s += '<circle class="pend" cx="' + X(i) + '" cy="' + Y(0) + '" r="5"/>';
    });
    var path = pts.map(function (p, k) { return (k ? "L" : "M") + X(p.i).toFixed(1) + " " + Y(p.v).toFixed(1); }).join(" ");
    if (pts.length > 1) s += '<path class="area" d="' + path + " L" + X(pts[pts.length - 1].i) + " " + Y(0) + " L" + X(pts[0].i) + " " + Y(0) + ' Z"/>';
    s += '<path class="line" d="' + path + '"/>';
    pts.forEach(function (p) {
      var c = p.v > 0 ? "p" : p.v < 0 ? "l" : "z";
      s += '<circle class="dot ' + c + '" cx="' + X(p.i) + '" cy="' + Y(p.v) + '" r="6"><title>' + esc(nice(p.d) + ": " + smoney(p.v)) + "</title></circle>";
      s += '<text class="val" x="' + X(p.i) + '" y="' + (Y(p.v) - 12) + '" text-anchor="middle">' + esc(smoney(p.v)) + "</text>";
    });
    host.innerHTML = s + "</svg>";
    host.setAttribute("aria-label", "Cumulative profit by day: " + pts.map(function (p) { return nice(p.d) + " " + smoney(p.v); }).join(", "));
  }

  function resTag(r) { return '<span class="tag ' + (r === "won" ? "won" : r === "lost" ? "lost" : "info") + '">' + esc(r || "–") + "</span>"; }
  function renderDetail() {
    var sec = $("detail"), r = state.day && days[state.day];
    if (!r) { sec.hidden = true; return; }
    sec.hidden = false;
    var s = dayStats(r), v = verdict(s.profit);
    $("dTitle").textContent = "Day detail: " + nice(state.day) + " " + state.day.slice(0, 4);
    setBadge($("dBadge"), s.profit, 1);
    $("dStatus").innerHTML = "<strong>Status:</strong> " + esc(r.status || "no status provided") +
      (r.day_summary && r.day_summary.failed_legs && r.day_summary.failed_legs.length ? "<br><strong>Failed legs:</strong> " + esc(r.day_summary.failed_legs.join(", ")) : "");
    $("dCards").innerHTML = card("Staked", money(s.staked), (r.day_summary.slips_counted || []).length + " slips counted") + card("Returned", money(s.ret), "") +
      '<div class="card hero ' + v[1] + '"><div class="k">Profit / loss</div><div class="v">' + colored(smoney(s.profit), s.profit) + '</div><div class="s">' + v[0] + "</div></div>" +
      card("ROI", colored(pct(s.staked ? s.profit / s.staked : 0), s.profit), "") + card("Legs won", s.won + " / " + s.legs, s.legs ? (s.won / s.legs * 100).toFixed(1) + "% hit rate" : "");

    var sg = r.singles_18_legs;
    $("singles").innerHTML = sg ? card("Staked", money(sg.staked_zar), "") + card("Returned", money(sg.return_zar), "") + card("Profit / loss", colored(smoney(sg.profit_zar), sg.profit_zar), "") + card("ROI", colored(pct(sg.roi), sg.roi), "") : '<div class="muted">Not provided.</div>';

    // slips
    var counted = {}; ((r.day_summary || {}).slips_counted || []).forEach(function (id) { counted[id] = 1; });
    var slips = (r.all_slips || []).filter(function (x) {
      var c = x.counts_in_day_total === true || counted[x.slip_id];
      return state.slipF === "all" || (state.slipF === "counted" && c) || state.slipF === x.result;
    });
    document.querySelector("#slipTbl tbody").innerHTML = slips.length ? slips.map(function (x) {
      var c = x.counts_in_day_total === true || counted[x.slip_id];
      return '<tr class="' + esc(x.result) + '"><td>' + esc(x.slip_id) + '</td><td class="wrapc">' + esc(x.name) + '</td><td class="n">' + (x.legs || []).length + '</td><td class="n">' + (+x.odds).toFixed(2) + "</td><td>" + resTag(x.result) + '</td><td class="n">' + money(x.stake_zar) + '</td><td class="n">' + money(x.return_zar) + '</td><td class="n ' + cls(x.profit_zar) + '">' + smoney(x.profit_zar) + '</td><td>' + (c ? '<span class="tag cnt">Counted</span>' : '<span class="tag info">Info only</span>') + "</td></tr>";
    }).join("") : '<tr><td colspan="9" class="empty">No slips match this filter.</td></tr>';

    // legs: [id, match, market, pick, odds, model_prob, result, score, note]
    var q = state.q.toLowerCase();
    var legs = (r.legs || []).filter(function (l) {
      return (state.legF === "all" || l[6] === state.legF) && (!q || (l[1] + " " + l[2] + " " + l[3] + " " + l[0]).toLowerCase().indexOf(q) >= 0);
    });
    document.querySelector("#legTbl tbody").innerHTML = legs.length ? legs.map(function (l) {
      return '<tr class="' + esc(l[6]) + '"><td>' + esc(l[0]) + '</td><td class="wrapc">' + esc(l[1]) + '</td><td>' + esc(l[2]) + '</td><td class="wrapc">' + esc(l[3]) + '</td><td class="n">' + (+l[4]).toFixed(2) + "</td><td>" + resTag(l[6]) + '</td><td class="wrapc">' + esc(l[7] || "") + "</td></tr>";
    }).join("") : '<tr><td colspan="7" class="empty">No legs match this filter.</td></tr>';

    var h = r.hindsight_only_not_a_strategy, m = h && h.multibet_of_14_winning_legs_zar;
    $("hind").innerHTML = h && m ? "<strong>Hindsight only, not a strategy:</strong> a multibet of just the winning legs would have returned " + esc(money(m.return)) + " (" + esc(smoney(m.profit)) + "). It can only be known after the results." : "";
  }

  function renderAll() {
    var a = agg(order);
    $("allCards").innerHTML = summaryCards(a, false);
    var ws = {}; order.forEach(function (d) { var w = weekOf(d); (ws[w] = ws[w] || []).push(d); });
    var keys = Object.keys(ws).map(Number).sort(function (x, y) { return x - y; });
    document.querySelector("#weekTbl tbody").innerHTML = keys.length ? keys.map(function (w) {
      var g = agg(ws[w]), dt = weekDates(w), v = verdict(g.profit);
      return '<tr class="click" data-w="' + w + '"><td><strong>Week ' + w + "</strong></td><td>" + esc(nice(dt[0], false) + " – " + nice(dt[6], false)) + '</td><td class="n">' + g.n + '/7</td><td class="n">' + money(g.staked) + '</td><td class="n">' + money(g.ret) + '</td><td class="n ' + cls(g.profit) + '">' + smoney(g.profit) + '</td><td class="n ' + cls(g.profit) + '">' + pct(g.roi) + '</td><td><span class="badge ' + v[1] + '">' + v[0] + "</span></td></tr>";
    }).join("") : '<tr><td colspan="8" class="empty">No data yet.</td></tr>';
    Array.prototype.forEach.call(document.querySelectorAll("#weekTbl tr.click"), function (tr) {
      tr.addEventListener("click", function () { state.week = +tr.getAttribute("data-w"); state.day = null; renderWeekSel(); renderWeek(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    });
    var f = [];
    if (order.length) {
      var best = order.slice().sort(function (x, y) { return dayStats(days[y]).profit - dayStats(days[x]).profit; });
      var pd = order.filter(function (d) { return dayStats(days[d]).profit > 0; }).length;
      f.push("Profitable days: " + pd + " of " + order.length + ". Best day: " + nice(best[0]) + " (" + smoney(dayStats(days[best[0]]).profit) + "). Worst day: " + nice(best[best.length - 1]) + " (" + smoney(dayStats(days[best[best.length - 1]]).profit) + ").");
      f.push("Last report: " + nice(order[order.length - 1]) + " " + order[order.length - 1].slice(0, 4) + ". The first reports are a test run; picks and odds are not verified on Betway ZA unless a day's status says so.");
    }
    $("foot").textContent = f.join(" ");
  }

  function wire() {
    $("weekSel").addEventListener("change", function (e) { state.week = +e.target.value; state.day = null; renderWeek(); });
    Array.prototype.forEach.call(document.querySelectorAll("#slipFilters button"), function (b) {
      b.addEventListener("click", function () { state.slipF = b.getAttribute("data-f"); Array.prototype.forEach.call(document.querySelectorAll("#slipFilters button"), function (x) { x.classList.toggle("on", x === b); }); renderDetail(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("#legFilters button"), function (b) {
      b.addEventListener("click", function () { state.legF = b.getAttribute("data-f"); Array.prototype.forEach.call(document.querySelectorAll("#legFilters button"), function (x) { x.classList.toggle("on", x === b); }); renderDetail(); });
    });
    $("legSearch").addEventListener("input", function (e) { state.q = e.target.value; renderDetail(); });
  }

  function fail(msg) { var e = $("loadErr"); e.hidden = false; e.textContent = msg; }

  fetch("data/index.json", { cache: "no-store" }).then(function (r) {
    if (!r.ok) throw new Error("index.json " + r.status); return r.json();
  }).then(function (idx) {
    START = idx.start_date || START;
    var list = (idx.days || []).slice().sort();
    return Promise.all(list.map(function (d) {
      return fetch("data/" + d + ".json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(d + " " + r.status); return r.json(); }).then(function (j) { days[d] = j; return d; }).catch(function () { fail("Could not load data for " + d + "."); return null; });
    }));
  }).then(function (loaded) {
    order = loaded.filter(Boolean).sort();
    var cur = Math.max(1, weekOf(todayLocal()));
    state.week = order.length ? Math.max(1, weekOf(order[order.length - 1])) : cur;
    wire(); renderWeekSel(); renderWeek(); renderAll();
  }).catch(function (e) {
    fail("Could not load the report data (" + e.message + "). If you opened this file directly, serve it over http (python3 -m http.server).");
    wire(); renderWeekSel(); renderWeek(); renderAll();
  });
})();
