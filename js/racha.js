/* racha.js — lógica pura de divisão de gastos (sem DOM, sem dependências).
 * Tudo em centavos inteiros. Navegador: window.Racha. Node: module.exports.
 */
(function () {
  "use strict";

  var has = Object.prototype.hasOwnProperty;

  function isCents(n) {
    return typeof n === "number" && Number.isSafeInteger(n) && n > 0;
  }
  function isPid(p) {
    return typeof p === "string" && p !== "";
  }
  function isWeight(w) {
    return typeof w === "number" && isFinite(w) && w > 0;
  }
  function list(a) {
    return Array.isArray(a) ? a : [];
  }
  function cmpStr(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  // [[pid, peso]] só com pesos válidos, em ordem alfabética de pid.
  function validParts(parts) {
    var out = [];
    if (!parts || typeof parts !== "object") return out;
    Object.keys(parts).sort(cmpStr).forEach(function (pid) {
      if (isPid(pid) && isWeight(parts[pid])) out.push([pid, parts[pid]]);
    });
    return out;
  }

  // {pid: cents}; soma exata = gasto.cents. {} se o gasto não dá pra dividir.
  function shares(gasto) {
    var out = {};
    if (!gasto || typeof gasto !== "object" || !isCents(gasto.cents)) return out;
    var ps = validParts(gasto.parts);
    if (!ps.length) return out;

    var cents = gasto.cents;
    var total = 0;
    var allInt = true;
    ps.forEach(function (p) {
      total += p[1];
      if (!Number.isSafeInteger(p[1])) allInt = false;
    });
    if (!isFinite(total) || total <= 0) return out;
    // Caminho exato (aritmética inteira) quando os pesos são inteiros e o produto cabe em 2^53.
    var exact = allInt && ps.every(function (p) { return Number.isSafeInteger(cents * p[1]); });

    var rows = ps.map(function (p) {
      var base, rem;
      if (exact) {
        var prod = cents * p[1];
        rem = prod % total;
        base = (prod - rem) / total;
      } else {
        // cents * peso pode estourar pra Infinity com pesos absurdos; aí divide antes.
        var fp = cents * p[1];
        var q = isFinite(fp) ? fp / total : cents * (p[1] / total);
        base = Math.floor(q);
        if (!(base >= 0)) base = 0;
        if (base > cents) base = cents;
        rem = q - base;
      }
      return { pid: p[0], base: base, rem: rem };
    });

    var used = 0;
    rows.forEach(function (r) { used += r.base; });
    var left = cents - used;

    // Maior resto primeiro; empate por pid alfabético.
    var order = rows.slice().sort(function (a, b) {
      return b.rem - a.rem || cmpStr(a.pid, b.pid);
    });
    var i = 0;
    while (left > 0) {
      order[i % order.length].base += 1;
      left -= 1;
      i += 1;
    }
    // Só acontece por erro de ponto flutuante com pesos fracionários: devolve o excesso.
    i = order.length - 1;
    var guard = 0;
    while (left < 0 && guard < 1e6) {
      var r = order[((i % order.length) + order.length) % order.length];
      if (r.base > 0) { r.base -= 1; left += 1; }
      i -= 1;
      guard += 1;
    }

    rows.forEach(function (r) { out[r.pid] = r.base; });
    return out;
  }

  // Gasto que entra nas contas: valor válido, pagador válido e pelo menos um peso válido.
  // Devolve as shares ou null.
  function usable(g) {
    if (!g || typeof g !== "object" || !isCents(g.cents) || !isPid(g.paidBy)) return null;
    var sh = shares(g);
    return Object.keys(sh).length ? sh : null;
  }
  function usableAcerto(a) {
    return !!a && typeof a === "object" && isCents(a.cents) &&
      isPid(a.from) && isPid(a.to) && a.from !== a.to;
  }

  function balances(pids, gastos, acertos) {
    var out = {};
    function row(pid) {
      if (!has.call(out, pid)) out[pid] = { paid: 0, share: 0, sent: 0, received: 0, net: 0 };
      return out[pid];
    }
    list(pids).forEach(function (pid) { if (isPid(pid)) row(pid); });

    list(gastos).forEach(function (g) {
      var sh = usable(g);
      if (!sh) return;
      row(g.paidBy).paid += g.cents;
      Object.keys(sh).forEach(function (pid) { row(pid).share += sh[pid]; });
    });
    list(acertos).forEach(function (a) {
      if (!usableAcerto(a)) return;
      row(a.from).sent += a.cents;
      row(a.to).received += a.cents;
    });
    Object.keys(out).forEach(function (pid) {
      var r = out[pid];
      r.net = r.paid - r.share + r.sent - r.received;
    });
    return out;
  }

  // Aceita {pid: net} ou o retorno de balances ({pid: {net}}).
  function settle(netByPid) {
    var debt = [];   // {pid, v} quem deve (v > 0)
    var cred = [];   // {pid, v} quem recebe (v > 0)
    if (netByPid && typeof netByPid === "object") {
      Object.keys(netByPid).sort(cmpStr).forEach(function (pid) {
        var v = netByPid[pid];
        if (v && typeof v === "object") v = v.net;
        if (typeof v !== "number" || !isFinite(v)) return;
        v = Math.round(v);
        if (v < 0) debt.push({ pid: pid, v: -v });
        else if (v > 0) cred.push({ pid: pid, v: v });
      });
    }
    // Listas já estão em ordem de pid: o primeiro máximo encontrado ganha o empate.
    function top(arr) {
      var best = -1;
      for (var i = 0; i < arr.length; i++) {
        if (arr[i].v > 0 && (best < 0 || arr[i].v > arr[best].v)) best = i;
      }
      return best < 0 ? null : arr[best];
    }
    var out = [];
    for (;;) {
      var d = top(debt);
      var c = top(cred);
      if (!d || !c) break;
      var x = Math.min(d.v, c.v);   // sempre >= 1; zera pelo menos um dos dois
      d.v -= x;
      c.v -= x;
      out.push({ from: d.pid, to: c.pid, cents: x });
    }
    return out;
  }

  function sumBy(gastos, pid, keyOf) {
    var out = {};
    var mine = isPid(pid);
    list(gastos).forEach(function (g) {
      var sh = usable(g);
      if (!sh) return;
      var v = mine ? (has.call(sh, pid) ? sh[pid] : 0) : g.cents;
      if (!v) return;
      var k = keyOf(g);
      out[k] = (has.call(out, k) ? out[k] : 0) + v;
    });
    return out;
  }
  function byCategory(gastos, pid) {
    return sumBy(gastos, pid, function (g) { return isPid(g.cat) ? g.cat : "outros"; });
  }
  function byDay(gastos, pid) {
    return sumBy(gastos, pid, function (g) { return isPid(g.day) ? g.day : "?"; });
  }

  function statement(pid, gastos, acertos) {
    var out = [];
    if (!isPid(pid)) return out;
    function at(x) { return typeof x.at === "number" && isFinite(x.at) ? x.at : 0; }
    function str(v) { return typeof v === "string" ? v : ""; }
    function id(x) { return x._id == null ? null : x._id; }
    function day(x) { return isPid(x.day) ? x.day : null; }

    list(gastos).forEach(function (g) {
      var sh = usable(g);
      if (!sh) return;
      var paid = g.paidBy === pid ? g.cents : 0;
      var inParts = has.call(sh, pid);
      if (!paid && !inParts) return;
      var share = inParts ? sh[pid] : 0;
      out.push({
        kind: "gasto", id: id(g), at: at(g), day: day(g), desc: str(g.desc),
        paid: paid, share: share, delta: paid - share,
        cents: g.cents, cat: isPid(g.cat) ? g.cat : "outros", paidBy: g.paidBy
      });
    });
    list(acertos).forEach(function (a) {
      if (!usableAcerto(a) || (a.from !== pid && a.to !== pid)) return;
      var sent = a.from === pid;
      out.push({
        kind: "acerto", id: id(a), at: at(a), day: day(a),
        desc: sent ? "Pagou pra " + a.to : "Recebeu de " + a.from,
        paid: 0, share: 0, delta: sent ? a.cents : -a.cents,
        cents: a.cents, from: a.from, to: a.to
      });
    });
    // Mais recente primeiro; desempate estável e determinístico.
    out.forEach(function (it, i) { it._i = i; });
    out.sort(function (a, b) {
      return b.at - a.at || cmpStr(String(a.id), String(b.id)) || a._i - b._i;
    });
    out.forEach(function (it) { delete it._i; });
    return out;
  }

  // Acerto caso a caso: uma entrada por par de pessoas com movimento entre elas.
  // Nunca cruza dívida com terceiro; só compensa o que é entre as mesmas duas pessoas.
  // Devolve [{from, to, cents, items}] — `from` deve `cents` (>= 0) pra `to`.
  // items (mais antigo primeiro): {kind, id, desc, day, at, debtor, creditor, cents > 0}.
  //   gasto pago por P com parte s de Q (Q != P): debtor Q, creditor P, cents s.
  //   acerto de X pra Y: abate o que X deve a Y, então debtor Y, creditor X.
  function direct(gastos, acertos) {
    var pairs = Object.create(null);
    var seq = 0;
    function add(debtor, creditor, cents, kind, x, desc) {
      if (debtor === creditor || !isCents(cents)) return;
      var a = debtor < creditor ? debtor : creditor;
      var b = debtor < creditor ? creditor : debtor;
      var key = JSON.stringify([a, b]);
      var p = pairs[key] || (pairs[key] = { a: a, b: b, net: 0, items: [] });
      p.net += debtor === a ? cents : -cents;   // net > 0: a deve pra b
      p.items.push({
        kind: kind,
        id: x._id == null ? null : x._id,
        desc: desc,
        day: isPid(x.day) ? x.day : null,
        at: typeof x.at === "number" && isFinite(x.at) ? x.at : 0,
        debtor: debtor, creditor: creditor, cents: cents,
        _i: seq++
      });
    }

    list(gastos).forEach(function (g) {
      var sh = usable(g);
      if (!sh) return;
      var desc = typeof g.desc === "string" ? g.desc : "";
      Object.keys(sh).sort(cmpStr).forEach(function (pid) {
        if (pid !== g.paidBy) add(pid, g.paidBy, sh[pid], "gasto", g, desc);
      });
    });
    list(acertos).forEach(function (a) {
      if (usableAcerto(a)) add(a.to, a.from, a.cents, "acerto", a, "");
    });

    var out = Object.keys(pairs).map(function (key) {
      var p = pairs[key];
      // Mais antigo primeiro; desempate por id e, por último, ordem de entrada.
      p.items.sort(function (x, y) {
        return x.at - y.at || cmpStr(String(x.id), String(y.id)) || x._i - y._i;
      });
      p.items.forEach(function (it) { delete it._i; });
      return p.net < 0
        ? { from: p.b, to: p.a, cents: -p.net, items: p.items }
        : { from: p.a, to: p.b, cents: p.net, items: p.items };
    });
    out.sort(function (x, y) {
      return y.cents - x.cents || cmpStr(x.from, y.from) || cmpStr(x.to, y.to);
    });
    return out;
  }

  function validate(gasto, pids) {
    var g = gasto && typeof gasto === "object" ? gasto : {};
    var known = list(pids).filter(isPid);
    function ok(pid) { return !known.length || known.indexOf(pid) >= 0; }

    if (!isCents(g.cents)) return "Coloque um valor";
    if (!isPid(g.paidBy) || !ok(g.paidBy)) return "Escolha quem pagou";
    var ps = validParts(g.parts).filter(function (p) { return ok(p[0]); });
    if (!ps.length) return "Escolha pelo menos uma pessoa no racha";
    if (typeof g.desc !== "string" || !g.desc.trim()) return "Diga o que foi";
    return null;
  }

  var Racha = {
    shares: shares,
    balances: balances,
    settle: settle,
    direct: direct,
    byCategory: byCategory,
    byDay: byDay,
    statement: statement,
    validate: validate
  };

  if (typeof module !== "undefined" && module && module.exports) module.exports = Racha;
  if (typeof window !== "undefined") window.Racha = Racha;
})();
