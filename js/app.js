/* QG Primavera SP: toda a interface (Início, Racha, Rolê, Mais e as telas de lançar/editar). */
(function () {
  "use strict";
  const QG = window.QG, R = window.Racha;
  if (!QG || !R) return;
  const { $, $$, esc, brl, S, PEOPLE, DAYS, CATS, avatar, avatars } = QG;
  const IDS = PEOPLE.map(p => p.id);
  const nm = pid => QG.person(pid).name;
  const obj = o => (o && typeof o === "object" ? o : {});
  const FEST = ["05", "06"];
  const SLOT_ORD = { manha: 0, tarde: 1, noite: 2 };
  const SLOT_NAME = { manha: "manhã", tarde: "tarde", noite: "noite" };
  const KINDS = [["afazeres", "Afazeres"], ["festival", "Festival"], ["mala", "Mala"], ["mochila", "Mochila"]];
  const CASA = [["end", "Endereço"], ["wifi", "Wi-Fi (rede)"], ["senha", "Wi-Fi (senha)"], ["chave", "Chave / portaria"], ["checkout", "Check-out"], ["obs", "Recados"]];
  const KIT = ["Ingresso no app Ingresse (baixar antes)", "Documento com foto", "Celular carregado + power bank", "Cartão e um pouco de dinheiro",
    "Bolsa pequena (até 20×30 cm)", "Capa de chuva (guarda-chuva não entra)", "Protetor solar", "Garrafa vazia ou copo (tem água grátis)",
    "Tênis confortável", "Casaco leve pra noite", "Protetor de ouvido", "Bilhete Único / cartão pro metrô com saldo"];
  const GUESS = [
    ["transporte", /uber|\b99\b|t[aá]xi|metr[oô]|[oô]nibus|gasolina|estacion|trem|passagem|bilhete|ped[aá]gio/],
    ["festival", /primavera|festival|ingresso/],
    ["mercado", /mercado|carrefour|a[cç][uú]car|feira|atacad|oxxo/],
    ["bebida", /cerveja|breja|\bbar\b|drink|chopp?e?\b|vinho|gelo|bebida|caipi|gin\b|vodka|whisk/],
    ["comida", /almo[cç]o|jant|pizza|lanche|caf[eé]|padaria|restaurante|ifood|burg|sushi|a[cç]a[ií]|comida|rod[ií]zio|pastel|coxinha|sorvete/],
    ["hospedagem", /airbnb|aluguel|hosped|hotel/],
    ["role", /balada|museu|masp|cinema|rol[eê]|festa|entrada/],
  ];

  async function copy(text, ok) {
    try { await navigator.clipboard.writeText(text); QG.toast(ok || "Copiado."); }
    catch (e) { QG.toast("Não deu pra copiar: " + text); }
  }
  QG.copy = copy;
  const day0 = () => QG.today() || "02";
  const fans = i => IDS.filter(p => obj(i.fans)[p] === true);
  const partIds = g => Object.keys(R.shares(g));
  // Dívidas caso a caso: só se compensa o que é entre as mesmas duas pessoas (nunca com terceiros).
  function money() {
    const bal = R.balances(IDS, S.gastos, S.acertos);
    const pairs = R.direct(S.gastos, S.acertos).filter(t => IDS.includes(t.from) && IDS.includes(t.to));
    return { bal, pairs, tr: pairs.filter(t => t.cents > 0) };
  }

  /* ================= linhas compartilhadas ================= */
  const locks = new Set();
  function trRow(t, personal) {
    const me = S.me, pix = obj(S.crew.pix)[t.to], key = t.from + ">" + t.to;
    const txt = personal && t.from === me ? `Você paga ${esc(nm(t.to))}` : personal && t.to === me ? `${esc(nm(t.from))} te paga` : `${esc(nm(t.from))} paga ${esc(nm(t.to))}`;
    const lab = personal && t.from === me ? "Já paguei" : personal && t.to === me ? "Recebi" : "Pago";
    return `<li class="tr">${avatar(t.from === me && personal ? t.to : t.from)}
      <div class="tr-txt"><span>${txt}</span><b class="num">${brl(t.cents)}</b></div>
      <div class="tr-act">${pix && (!personal || t.from === me) ? `<button type="button" class="btn small" data-act="copy" data-v="${esc(pix)}" data-ok="Pix de ${esc(nm(t.to))} copiado.">Copiar Pix</button>` : ""}
      <button type="button" class="btn small primary" data-act="acerto" data-from="${t.from}" data-to="${t.to}" data-cents="${t.cents}" data-confirm="Confirmar?" ${locks.has(key) ? "disabled" : ""}>${lab}</button></div></li>`;
  }
  function gRow(g) {
    const sh = R.shares(g), ps = Object.keys(sh), me = S.me;
    let sub = `${esc(nm(g.paidBy))} pagou`;
    if (me && sh[me] != null && ps.length > 1) sub += ` · sua parte ${brl(sh[me])}`;
    else if (ps.length === 1) sub += ` · só pra ${esc(nm(ps[0]))}`;
    else sub += ` · ${ps.length} pessoas`;
    return `<li><button type="button" class="row" data-act="edit-gasto" data-id="${esc(g._id)}">
      <span class="cdot" style="background:var(--c-${CATS.some(c => c.id === g.cat) ? g.cat : "outros"})"></span>
      <span class="row-b"><b>${esc(g.desc || "Gasto")}</b><small>${sub}</small></span>
      <span class="row-v">${brl(g.cents)}</span></button></li>`;
  }
  function planItems(day) {
    return S.ideas.filter(i => i.day === day).sort((a, b) =>
      ((a.hora ? 0 : 1) - (b.hora ? 0 : 1)) || String(a.hora || "").localeCompare(String(b.hora || "")) ||
      ((SLOT_ORD[a.slot] ?? 3) - (SLOT_ORD[b.slot] ?? 3)) || ((a.order || 0) - (b.order || 0)) || ((a.at || 0) - (b.at || 0)));
  }
  function planRow(i) {
    const f = fans(i), inn = !!S.me && f.includes(S.me);
    const sub = [i.where, i.note].filter(Boolean).map(esc).join(" · ");
    return `<li class="row"><button type="button" class="row" style="padding:0;min-height:0;flex:1;min-width:0" data-act="edit-idea" data-id="${esc(i._id)}">
      ${i.day ? `<span class="t">${esc(i.hora || SLOT_NAME[i.slot] || "")}</span>` : ""}
      <span class="row-b"><b>${esc(i.text)}</b>${sub ? `<small>${sub}</small>` : ""}${f.length ? avatars(f) : ""}</span></button>
      <button type="button" class="tog" data-act="join" data-id="${esc(i._id)}" aria-pressed="${inn}">${inn ? "Tô dentro ✓" : "Tô dentro"}</button></li>`;
  }
  function shows(day) {
    const fx = obj(obj(S.extras.shows).fix), mk = obj(obj(S.extras.shows).marks);
    return (QG.SHOWS || []).filter(s => s.day === day).map(s => {
      const f = obj(fx[s.id]);
      return Object.assign({}, s, { start: f.hora || s.start, off: f.off === true, who: IDS.filter(p => obj(mk[s.id])[p] === true) });
    }).sort((a, b) => a.start.localeCompare(b.start));
  }
  function showRow(s) {
    const mine = !!S.me && s.who.includes(S.me);
    return `<li class="row ${s.off ? "off" : ""}"><span class="t">${esc(s.start)}</span>
      <span class="row-b"><b>${esc(s.artist)}</b><small><span class="cdot" style="width:9px;height:9px;border-radius:50%;background:var(${QG.STAGE_COLOR[s.stage] || "--muted"})"></span> ${esc(s.stage)}${s.off ? " · cancelado" : ""}</small>${s.who.length ? avatars(s.who) : ""}</span>
      ${s.off ? "" : `<button type="button" class="tog" data-act="show" data-id="${esc(s.id)}" aria-pressed="${mine}">${mine ? "Vou ver ✓" : "Quero ver"}</button>`}</li>`;
  }

  /* ================= Início ================= */
  function renderHome() {
    const me = S.me, { bal, tr } = money();
    let h = "";
    if (!me) {
      h += `<div class="card"><h1>Oi! Quem é você?</h1><p class="muted">Escolhe seu nome pra ver seu saldo e lançar gastos.</p><button type="button" class="btn primary big" data-act="who">Escolher</button></div>`;
    } else {
      const b = bal[me] || { net: 0, share: 0 }, mine = tr.filter(t => t.from === me || t.to === me);
      h += `<h1>Oi, ${esc(nm(me))}</h1><div class="card saldo">`;
      const owe = mine.filter(t => t.from === me).reduce((t, x) => t + x.cents, 0), owed = mine.filter(t => t.to === me).reduce((t, x) => t + x.cents, 0);
      if (!S.gastos.length) h += `<div><div class="lbl">Seu saldo</div><div class="big">R$ 0,00</div></div><p class="muted">Ninguém lançou gasto ainda. Pagou alguma coisa? Lança aí que o app divide.</p>`;
      else if (owe && owed) h += `<div style="display:flex;gap:16px;flex-wrap:wrap"><div style="flex:1;min-width:120px"><div class="lbl">Você deve</div><div class="big neg" style="font-size:32px">${brl(owe)}</div></div><div style="flex:1;min-width:120px"><div class="lbl">Te devem</div><div class="big pos" style="font-size:32px">${brl(owed)}</div></div></div>`;
      else if (owe) h += `<div><div class="lbl">Você deve</div><div class="big neg">${brl(owe)}</div></div>`;
      else if (owed) h += `<div><div class="lbl">Você tem a receber</div><div class="big pos">${brl(owed)}</div></div>`;
      else h += `<div><div class="lbl">Seu saldo</div><div class="big">Zerado</div></div><p class="muted">Você não deve nada e ninguém te deve.</p>`;
      if (mine.length) h += `<ul>${mine.map(t => trRow(t, true)).join("")}</ul>`;
      if (S.gastos.length) h += `<p class="muted" style="font-size:14px">Sua parte nos gastos até agora: <b class="num">${brl(b.share)}</b></p>`;
      if (!S.gastos.length) h += `<button type="button" class="btn primary big" data-act="novo-gasto">Lançar gasto</button>`;
      h += `</div>`;
    }
    const d = QG.today();
    if (d) {
      const fest = FEST.includes(d), pl = planItems(d), my = fest && me ? shows(d).filter(s => !s.off && s.who.includes(me)) : [];
      const p = fest ? obj(obj(S.extras.plano)[d]) : {};
      const comb = [p.sai && "Saída " + p.sai, p.encontro && "Encontro: " + p.encontro, p.volta && "Volta " + p.volta].filter(Boolean);
      h += `<div class="sec"><div class="sec-h"><h2>Hoje, ${esc(QG.dayLabel(d))}</h2><button type="button" class="link" data-act="ver-dia" data-day="${d}">Abrir o dia</button></div><div class="card">`;
      if (fest) h += `<p><b>Dia de Primavera Sound.</b>${comb.length ? " " + esc(comb.join(" · ")) : " Combinem saída e ponto de encontro no Rolê."}</p>`;
      if (my.length) h += `<ul class="rows">${my.map(s => `<li class="row"><span class="t">${esc(s.start)}</span><span class="row-b"><b>${esc(s.artist)}</b><small>${esc(s.stage)}</small></span></li>`).join("")}</ul>`;
      if (pl.length) h += `<ul class="rows">${pl.map(planRow).join("")}</ul>`;
      if (!pl.length && !my.length && !fest) h += `<p class="empty">Nada combinado pra hoje ainda.</p>`;
      h += `</div></div>`;
    }
    const last = S.gastos.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
    if (last.length) h += `<div class="sec"><div class="sec-h"><h2>Últimos gastos</h2><button type="button" class="link" data-tab-go="racha">Ver todos</button></div><div class="card"><ul class="rows">${last.map(gRow).join("")}</ul></div></div>`;
    $("#tab-inicio").innerHTML = h;
  }

  /* ================= Racha ================= */
  // A conta entre `me` e cada outra pessoa, item por item (o mesmo cálculo de "Quem paga quem").
  function directHtml(me, pairs) {
    const mine = pairs.filter(t => t.from === me || t.to === me);
    if (!mine.length) return `<p class="empty">Você ainda não tem conta com ninguém.</p>`;
    return mine.map(t => {
      const other = t.from === me ? t.to : t.from;
      const head = !t.cents ? `<span class="row-v muted">quites</span>` : t.to === me ? `<span class="row-v pos">te deve ${brl(t.cents)}</span>` : `<span class="row-v neg">você deve ${brl(t.cents)}</span>`;
      return `<div><div class="row" style="min-height:0;padding:10px 0 4px">${avatar(other)}<span class="row-b"><b>${esc(nm(other))}</b></span>${head}</div>
        <ul style="padding-left:40px">${(t.items || []).map(i => {
          const plus = i.creditor === me;
          const desc = i.kind === "acerto" ? (plus ? "Você pagou " + nm(other) : nm(other) + " te pagou") : (i.desc || "Gasto");
          return `<li style="display:flex;gap:8px;padding:3px 0;font-size:14.5px"><span style="flex:1;min-width:0;overflow-wrap:anywhere" class="muted">${esc(desc)}</span><span class="num ${plus ? "pos" : "neg"}">${plus ? "+" : "−"} ${brl(i.cents)}</span></li>`;
        }).join("")}</ul></div>`;
    }).join("") + `<p class="muted" style="font-size:13.5px">Verde é o que a pessoa te deve, vermelho é o que você deve a ela. Só entra o que é entre vocês dois.</p>`;
  }
  let directOpen = false;
  function renderRacha() {
    const dEl = $("#ra-direct"); if (dEl) directOpen = dEl.open;
    const { bal, tr, pairs } = money(), total = S.gastos.reduce((s, g) => s + g.cents, 0);
    let h = `<h1>Racha</h1>`;
    if (!S.gastos.length && !S.acertos.length) {
      h += `<div class="card"><p class="muted">Aqui aparece quem deve pra quem. Lança o primeiro gasto pra começar.</p><button type="button" class="btn primary big" data-act="novo-gasto">Lançar gasto</button></div>`;
      $("#tab-racha").innerHTML = h; return;
    }
    h += `<div class="sec"><h2>Quem paga quem</h2><div class="card">${tr.length ? `<ul>${tr.map(t => trRow(t, false)).join("")}</ul><p class="muted" style="font-size:13.5px">Cada dívida é só entre as duas pessoas. Ninguém paga a conta de outro.</p>` : `<p class="empty">Tudo certo. Ninguém deve nada.</p>`}</div></div>`;
    h += `<div class="sec"><h2>Cada um</h2><div class="card"><ul class="rows">${IDS.map(p => {
      const b = bal[p] || { net: 0, paid: 0, share: 0 };
      const st = b.net > 0 ? `<span class="row-v pos">+ ${brl(b.net)}</span>` : b.net < 0 ? `<span class="row-v neg">− ${brl(-b.net)}</span>` : `<span class="row-v muted">zerado</span>`;
      return `<li class="row">${avatar(p)}<span class="row-b"><b>${esc(nm(p))}</b><small>pagou ${brl(b.paid)} · consumiu ${brl(b.share)}</small></span>${st}</li>`;
    }).join("")}</ul></div></div>`;
    if (S.me) h += `<details class="card" id="ra-direct" ${directOpen ? "open" : ""}><summary><span>Sua conta com cada um</span><small>gasto a gasto</small></summary><div class="in">${directHtml(S.me, pairs)}</div></details>`;
    const items = S.gastos.map(g => ({ k: "g", x: g })).concat(S.acertos.map(a => ({ k: "a", x: a })))
      .sort((a, b) => String(b.x.day || "").localeCompare(String(a.x.day || "")) || ((b.x.at || 0) - (a.x.at || 0)));
    let list = "", curDay = null;
    for (const it of items) {
      if (it.x.day !== curDay) { if (curDay !== null) list += `</ul>`; curDay = it.x.day; list += `<div class="dayh">${esc(QG.dayLabel(curDay) || "sem dia")}</div><ul class="rows">`; }
      list += it.k === "g" ? gRow(it.x) : `<li class="row"><span class="cdot" style="background:var(--good);border-radius:50%"></span><span class="row-b"><b>${esc(nm(it.x.from))} pagou ${esc(nm(it.x.to))}</b><small>acerto</small></span><span class="row-v">${brl(it.x.cents)}</span><button type="button" class="x" data-act="del-acerto" data-id="${esc(it.x._id)}" data-confirm="Apagar?" aria-label="Apagar acerto">×</button></li>`;
    }
    if (curDay !== null) list += `</ul>`;
    h += `<div class="sec"><div class="sec-h"><h2>Gastos</h2><span class="muted num" style="margin-left:auto">total ${brl(total)}</span></div><div class="card" style="gap:0">${list}</div></div>`;
    const by = R.byCategory(S.gastos), cats = CATS.filter(c => by[c.id] > 0).sort((a, b) => by[b.id] - by[a.id]), max = cats.length ? by[cats[0].id] : 1;
    if (cats.length) h += `<div class="sec"><h2>Onde foi o dinheiro</h2><div class="card">${cats.map(c => `<div style="display:grid;gap:5px"><div style="display:flex;gap:8px;align-items:center"><span class="cdot" style="background:var(--c-${c.id})"></span><span style="flex:1">${esc(c.name)}</span><b class="num">${brl(by[c.id])}</b></div><div class="bar"><span style="width:${Math.max(3, Math.round(by[c.id] / max * 100))}%;background:var(--c-${c.id})"></span></div></div>`).join("")}</div></div>`;
    $("#tab-racha").innerHTML = h;
  }

  /* ================= Rolê ================= */
  const rl = { day: null, mine: false };
  function initRole() {
    $("#tab-role").innerHTML = `<h1>Rolê</h1>
      <div class="days" id="r-days" role="group" aria-label="Dia"></div>
      <div id="r-fest" class="sec" hidden>
        <div class="sec-h"><h2>Shows</h2></div>
        <div class="seg" role="group" aria-label="Quais shows"><button type="button" data-act="mine" data-v="0">Todos</button><button type="button" data-act="mine" data-v="1">Só os meus</button></div>
        <div class="card" style="gap:0"><ul class="rows" id="r-shows"></ul></div>
        <div class="card"><h2>Combinado do festival</h2><div class="plan3">
          <div class="field"><label for="r-sai">Saída de casa</label><input id="r-sai" maxlength="60" placeholder="Ex.: 13h"></div>
          <div class="field"><label for="r-enc">Se alguém se perder, encontra em</label><input id="r-enc" maxlength="80" placeholder="Ex.: torre de som do palco Heineken"></div>
          <div class="field"><label for="r-vol">Volta</label><input id="r-vol" maxlength="60" placeholder="Ex.: depois do Strokes, trem"></div></div></div>
        <details class="card"><summary><span>Bom saber antes de ir</span></summary><div class="in"><ul class="info">
          <li>Portões abrem 12h30. Primeiros shows 13h40.</li>
          <li>Entrada pelo Portão G (Av. Jacinto Júlio). Carro de app: Portão 8.</li>
          <li>Ingresso no app Ingresse + documento com foto. Abre o ingresso antes de chegar, o sinal lá é ruim.</li>
          <li>Bolsa só até 20×30 cm. Não entra guarda-chuva, vape, bebida nem pau de selfie.</li>
          <li>Tem água grátis lá dentro.</li>
          <li>Trem: Linha 4 até Pinheiros, depois Linha 9 sentido sul até a estação Autódromo.</li></ul>
          <p class="muted" style="font-size:13.5px">Horários e regras vieram da imprensa. Confiram no app oficial no dia.</p></div></details>
      </div>
      <div class="sec"><div class="sec-h"><h2 id="r-title"></h2></div>
        <div class="card"><ul class="rows" id="r-list"></ul>
        <form class="addline" id="r-add"><input id="r-new" maxlength="120" aria-label="Novo plano" autocomplete="off"><input id="r-new-h" type="time" aria-label="Horário (opcional)"><button class="btn primary" type="submit">Pôr</button></form></div>
      </div>`;
  }
  function renderRole(scroll) {
    if (!rl.day) rl.day = day0();
    const t = QG.today(), nIdeas = S.ideas.filter(i => !i.day).length;
    $("#r-days").innerHTML = DAYS.map(d => `<button type="button" class="day ${d.fest ? "fest" : ""} ${d.d === t ? "today" : ""}" data-act="day" data-day="${d.d}" aria-pressed="${rl.day === d.d}">${d.d === t ? "hoje" : d.wk}<b>${d.d}</b></button>`).join("") +
      `<button type="button" class="day" data-act="day" data-day="ideias" aria-pressed="${rl.day === "ideias"}">ideias<b>${nIdeas}</b></button>`;
    if (scroll) { const c = $('#r-days [aria-pressed="true"]'); if (c) try { c.scrollIntoView({ block: "nearest", inline: "center" }); } catch (e) { /* ok */ } }
    const fest = FEST.includes(rl.day), ideias = rl.day === "ideias";
    $("#r-fest").hidden = !fest;
    if (fest) {
      const p = obj(obj(S.extras.plano)[rl.day]);
      [["r-sai", "sai"], ["r-enc", "encontro"], ["r-vol", "volta"]].forEach(([id, k]) => { const el = $("#" + id); if (document.activeElement !== el) el.value = p[k] || ""; });
      $$('#r-fest [data-act="mine"]').forEach(b => b.setAttribute("aria-pressed", String((b.dataset.v === "1") === rl.mine)));
      let ls = shows(rl.day); if (rl.mine) ls = ls.filter(s => S.me && s.who.includes(S.me));
      $("#r-shows").innerHTML = ls.length ? ls.map(showRow).join("") : `<li class="empty" style="padding:12px 0">Você ainda não marcou nenhum show. Toca em “Todos” e marca os que quer ver.</li>`;
    }
    const list = ideias ? S.ideas.filter(i => !i.day).sort((a, b) => fans(b).length - fans(a).length || ((b.at || 0) - (a.at || 0))) : planItems(rl.day);
    $("#r-title").textContent = ideias ? "Ideias sem dia" : fest ? "Além do festival" : "Plano de " + QG.dayLabel(rl.day);
    $("#r-list").innerHTML = list.length ? list.map(planRow).join("") : `<li class="empty" style="padding:4px 0 12px">${ideias ? "Nenhuma ideia solta. Escreve aí embaixo o que você quer fazer em SP." : "Nada combinado pra esse dia. Põe a primeira coisa aí embaixo."}</li>`;
    $("#r-new").placeholder = ideias ? "Quero fazer…" : "O que vai rolar?";
    $("#r-new-h").hidden = ideias;
  }

  /* ================= Mais ================= */
  let kind = "afazeres", casaEdit = false;
  const draft = {}, pend = {};
  const STANDALONE_LINKS = `<p class="muted" style="font-size:14.5px">É um link só pra todo mundo. Cada um abre, escolhe o nome e pronto. Não precisa de conta.</p>
        <button type="button" class="btn primary" data-act="copy-link">Copiar link do app</button>
        <p class="muted" style="font-size:14.5px">Quem tem o link consegue ver e editar tudo. Manda só no grupo.</p>`;
  const claudeLinks = () => `<p class="muted" style="font-size:14.5px">Cada um tem um link que já abre no nome dele.</p>
        <ul class="rows">${PEOPLE.map(p => `<li class="row">${avatar(p.id)}<span class="row-b"><b>${esc(p.name)}</b></span><button type="button" class="btn small" data-act="copy" data-v="${QG.APP_URL}#${p.id}" data-ok="Link de ${esc(p.name)} copiado.">Copiar link</button></li>`).join("")}</ul>
        <p class="muted" style="font-size:14.5px"><b>Amigo abre e não consegue lançar?</b> Ele precisa entrar com uma conta do claude.ai e o Luiz precisa convidar o e-mail dele como editor no botão Share.</p>`;
  function initMais() {
    $("#tab-mais").innerHTML = `<h1>Mais</h1>
      <details class="card" open id="m-d-casa"><summary><span>A casa</span></summary><div class="in">
        <div id="m-casa"></div>
        <form id="m-casa-form" style="display:grid;gap:12px" hidden>${CASA.map(([k, n]) => `<div class="field"><label for="m-c-${k}">${n}</label>${k === "obs" ? `<textarea id="m-c-${k}" rows="3" maxlength="400"></textarea>` : `<input id="m-c-${k}" maxlength="160" autocomplete="off">`}</div>`).join("")}
          <p class="muted" style="font-size:13.5px">Todo mundo com acesso ao app vê isso.</p>
          <div style="display:flex;gap:8px"><button class="btn primary" type="submit" style="flex:1">Salvar</button><button type="button" class="btn" data-act="casa-cancel">Cancelar</button></div></form>
      </div></details>
      <details class="card" id="m-d-pix"><summary><span>Pix da galera</span></summary><div class="in"><div id="m-pix"></div></div></details>
      <details class="card" id="m-d-todo"><summary><span>Lista da galera</span><small id="m-todo-n"></small></summary><div class="in">
        <div id="m-todo"></div>
        <form class="addline" id="m-todo-form"><input id="m-todo-in" maxlength="120" placeholder="Ex.: comprar água e café" aria-label="Nova tarefa do grupo" autocomplete="off"><button class="btn primary" type="submit">Pôr</button></form>
      </div></details>
      <details class="card" id="m-d-my"><summary><span>Minhas listas</span><small id="m-my-n"></small></summary><div class="in">
        <div class="seg" id="m-kinds" role="group" aria-label="Qual lista">${KINDS.map(([id, n]) => `<button type="button" data-act="kind" data-kind="${id}">${n}</button>`).join("")}</div>
        <div id="m-my"></div>
        <form class="addline" id="m-my-form"><input id="m-my-in" maxlength="120" placeholder="Novo item" aria-label="Novo item da minha lista" autocomplete="off"><button class="btn primary" type="submit">Pôr</button></form>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn small" data-act="kit" id="m-kit">Pôr o kit do festival</button><button type="button" class="btn small danger" data-act="clear-done" data-confirm="Tirar os marcados?">Tirar os marcados</button></div>
      </div></details>
      <details class="card" id="m-d-links"><summary><span>Mandar o app pros amigos</span></summary><div class="in">
        ${window.QG_STANDALONE ? STANDALONE_LINKS : claudeLinks()}
      </div></details>`;
  }
  function renderCasa() {
    const c = obj(S.extras.casa), rows = CASA.filter(([k]) => c[k]);
    $("#m-casa-form").hidden = !casaEdit; $("#m-casa").hidden = casaEdit;
    if (casaEdit) return;
    $("#m-casa").innerHTML = (rows.length ? rows.map(([k, n]) => `<div class="kv"><div><div class="lbl">${n}</div><b>${esc(c[k])}</b></div>${k !== "obs" ? `<button type="button" class="btn small" data-act="copy" data-v="${esc(c[k])}">Copiar</button>` : ""}</div>`).join("") : `<p class="empty">Anota aqui o endereço, o Wi-Fi e como pegar a chave.</p>`) +
      `<button type="button" class="btn small" data-act="casa-edit" style="justify-self:start;margin-top:8px">${rows.length ? "Editar" : "Anotar"}</button>`;
  }
  function renderPix() {
    if (document.activeElement && document.activeElement.id === "m-pix-me") return;
    const pix = obj(S.crew.pix), me = S.me;
    $("#m-pix").innerHTML = `<ul class="rows">${PEOPLE.map(p => p.id === me
      ? `<li class="row">${avatar(p.id)}<span class="row-b"><label for="m-pix-me">Sua chave Pix</label><input id="m-pix-me" maxlength="120" value="${esc(pix[me] || "")}" placeholder="CPF, celular, e-mail…" autocomplete="off"></span></li>`
      : `<li class="row">${avatar(p.id)}<span class="row-b"><b>${esc(p.name)}</b><small>${pix[p.id] ? esc(pix[p.id]) : "ainda não pôs a chave"}</small></span>${pix[p.id] ? `<button type="button" class="btn small" data-act="copy" data-v="${esc(pix[p.id])}" data-ok="Pix de ${esc(p.name)} copiado.">Copiar</button>` : ""}</li>`).join("")}</ul>`;
  }
  function renderTodo() {
    const list = S.todo.slice().sort((a, b) => (!!a.done - !!b.done) || ((a.at || 0) - (b.at || 0)));
    $("#m-todo-n").textContent = list.length ? `${list.filter(t => !t.done).length} pendente${list.filter(t => !t.done).length === 1 ? "" : "s"}` : "";
    $("#m-todo").innerHTML = list.length ? list.map(t => `<label class="chk ${t.done ? "done" : ""}"><input type="checkbox" data-todo="${esc(t._id)}" ${t.done ? "checked" : ""}><span>${esc(t.text)}</span><button type="button" class="x" data-act="del-todo" data-id="${esc(t._id)}" data-confirm="Apagar?" aria-label="Apagar tarefa">×</button></label>`).join("")
      : `<p class="empty">Coisas que alguém do grupo precisa resolver. Qualquer um marca como feito.</p>`;
  }
  const lkey = () => S.me + "-" + kind;
  const myItems = () => (S.me ? (draft[lkey()] || S.lists[lkey()] || []) : []);
  async function saveList(items) {
    const k = lkey(); draft[k] = items; pend[k] = (pend[k] || 0) + 1; renderMy();
    await QG.setList(S.me, kind, items);
    if (--pend[k] <= 0) { pend[k] = 0; setTimeout(() => { if (!pend[k]) { delete draft[k]; renderMy(); } }, 600); }
  }
  function renderMy() {
    $$("#m-kinds button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
    $("#m-kit").hidden = kind !== "festival";
    const items = myItems(), left = items.filter(i => !i.done).length;
    $("#m-my-n").textContent = S.me ? "de " + nm(S.me) : "";
    if (!S.me) { $("#m-my").innerHTML = `<p class="empty">Escolhe quem é você pra ver suas listas.</p>`; return; }
    if (!items.length) { $("#m-my").innerHTML = `<p class="empty">${kind === "festival" ? "Vazia. Toca em “Pôr o kit do festival” pra começar com o básico." : "Vazia. Põe o primeiro item aí embaixo."}</p>`; return; }
    const groups = [];
    items.forEach((i, idx) => { const g = i.g || ""; let G = groups.find(x => x.g === g); if (!G) groups.push(G = { g, items: [] }); G.items.push([i, idx]); });
    $("#m-my").innerHTML = `<p class="muted" style="font-size:14px">${left ? `Falta${left === 1 ? "" : "m"} ${left} de ${items.length}` : "Tudo marcado."}</p>` + groups.map(G => (G.g ? `<div class="grp">${esc(G.g)}</div>` : "") + G.items.map(([i, idx]) =>
      `<label class="chk ${i.done ? "done" : ""}"><input type="checkbox" data-my="${idx}" ${i.done ? "checked" : ""}><span>${esc(i.t)}</span><button type="button" class="x" data-act="del-my" data-i="${idx}" aria-label="Tirar item">×</button></label>`).join("")).join("");
  }

  /* ================= telas cheias: gasto e plano ================= */
  const gs = { id: null, paidBy: null, parts: new Set(), cat: "outros", catTouched: false, saving: false };
  const is = { id: null, day: null };
  function initSheets() {
    $("#sheets").innerHTML = `
    <div class="sheet" id="sh-gasto" hidden role="dialog" aria-modal="true" aria-labelledby="g-title"><form id="g-form" novalidate>
      <div class="sheet-h"><button type="button" class="btn small" data-act="close-sheet">Cancelar</button><h2 id="g-title">Lançar gasto</h2><button class="btn small primary" type="submit" data-save>Salvar</button></div>
      <div class="money"><span>R$</span><input id="g-valor" inputmode="decimal" placeholder="0,00" aria-label="Valor em reais" autocomplete="off" maxlength="10"></div>
      <div class="field"><label for="g-desc">O que foi?</label><input id="g-desc" maxlength="80" placeholder="Ex.: Uber pro bar, mercado, pizza" autocomplete="off"></div>
      <div class="chips scroll" id="g-cats" role="group" aria-label="Categoria">${CATS.map(c => `<button type="button" class="chip" data-act="g-cat" data-cat="${c.id}"><span class="cdot" style="background:var(--c-${c.id})"></span>${esc(c.name)}</button>`).join("")}</div>
      <div class="field"><span class="lbl">Quem pagou?</span><div class="chips" id="g-pagou" role="group" aria-label="Quem pagou">${PEOPLE.map(p => `<button type="button" class="chip p" data-act="g-pay" data-p="${p.id}">${avatar(p.id)}${esc(p.name)}</button>`).join("")}</div></div>
      <div class="field"><div style="display:flex;align-items:center"><span class="lbl" style="flex:1">Dividir entre</span><button type="button" class="link" data-act="g-all">Todo mundo</button></div>
        <div class="chips" id="g-quem" role="group" aria-label="Dividir entre">${PEOPLE.map(p => `<button type="button" class="chip p" data-act="g-part" data-p="${p.id}">${avatar(p.id)}${esc(p.name)}</button>`).join("")}</div></div>
      <div class="seg" id="g-mode" role="group" aria-label="Como dividir"><button type="button" data-act="g-mode" data-v="igual">Partes iguais</button><button type="button" data-act="g-mode" data-v="valor">Valores diferentes</button></div>
      <div id="g-vals" hidden></div>
      <div class="each" id="g-each" aria-live="polite"></div>
      <div class="field"><label for="g-day">Dia</label><select id="g-day">${DAYS.map(d => `<option value="${d.d}">${d.wk} ${d.d}</option>`).join("")}</select></div>
      <button class="btn primary big" type="submit" data-save>Lançar</button>
      <button type="button" class="btn danger" id="g-del" data-act="g-del" data-confirm="Apagar mesmo?" hidden>Apagar esse gasto</button>
    </form></div>
    <div class="sheet" id="sh-idea" hidden role="dialog" aria-modal="true" aria-labelledby="i-title"><form id="i-form" novalidate>
      <div class="sheet-h"><button type="button" class="btn small" data-act="close-sheet">Cancelar</button><h2 id="i-title">Editar plano</h2><button class="btn small primary" type="submit">Salvar</button></div>
      <div class="field"><label for="i-text">O quê</label><input id="i-text" maxlength="120" autocomplete="off"></div>
      <div class="field"><label for="i-where">Onde (opcional)</label><input id="i-where" maxlength="80" autocomplete="off" placeholder="Bairro, endereço ou nome do lugar"></div>
      <div class="field"><span class="lbl">Que dia?</span><div class="chips" id="i-days" role="group" aria-label="Dia">
        <button type="button" class="chip" data-act="i-day" data-day="">Sem dia</button>${DAYS.map(d => `<button type="button" class="chip" data-act="i-day" data-day="${d.d}">${d.wk} ${d.d}</button>`).join("")}</div></div>
      <div class="field"><label for="i-hora">Horário (opcional)</label><input id="i-hora" type="time"></div>
      <button class="btn primary big" type="submit">Salvar</button>
      <button type="button" class="btn danger" data-act="i-del" data-confirm="Apagar mesmo?">Apagar</button>
    </form></div>`;
  }
  function showSheet(id) { $$(".sheet").forEach(s => { s.hidden = s.id !== id; }); document.body.style.overflow = id ? "hidden" : ""; const s = id && $("#" + id); if (s) s.scrollTop = 0; }
  // Divide `cents` conforme a tela. Em "valores diferentes", quem ficou em branco racha o resto por igual.
  function split(cents) {
    const ps = IDS.filter(p => gs.parts.has(p));
    if (!ps.length) return { err: "Escolhe pelo menos uma pessoa." };
    if (gs.mode !== "valor") return { parts: Object.fromEntries(ps.map(p => [p, 1])), blank: ps };
    const out = {}, blank = []; let sum = 0;
    for (const p of ps) {
      const raw = String(gs.vals[p] || "").trim();
      if (!raw) { blank.push(p); continue; }
      const c = QG.parseMoney(raw);
      if (c == null) return { err: "O valor de " + nm(p) + " não tá certo. Pra tirar alguém, desmarca o nome." };
      out[p] = c; sum += c;
    }
    if (!cents) return { blank, sum };
    const rest = cents - sum;
    if (rest < 0) return { err: "Os valores passam do total em " + brl(-rest) + ".", blank };
    if (!blank.length) { if (rest > 0) return { err: "Faltam " + brl(rest) + " pra fechar o total.", blank }; }
    else {
      if (rest < blank.length) return { err: "Não sobrou nada pra " + QG.names(blank) + ". Ajusta os valores ou desmarca.", blank };
      const each = Math.floor(rest / blank.length); let extra = rest - each * blank.length;
      for (const q of blank) { out[q] = each + (extra > 0 ? 1 : 0); if (extra > 0) extra--; }
    }
    return { parts: out, blank, rest };
  }
  function renderVals() {
    const ps = IDS.filter(p => gs.parts.has(p));
    $("#g-vals").innerHTML = ps.map(p => `<div style="display:flex;align-items:center;gap:10px;padding:5px 0">${avatar(p)}<label for="g-v-${p}" style="flex:1;color:var(--ink);font-size:16px">${esc(nm(p))}</label><input id="g-v-${p}" data-val="${p}" inputmode="decimal" autocomplete="off" maxlength="10" style="width:128px;text-align:right" value="${esc(gs.vals[p] || "")}"></div>`).join("");
  }
  function paintGasto() {
    $$("#g-cats .chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cat === gs.cat)));
    $$("#g-pagou .chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.p === gs.paidBy)));
    $$("#g-quem .chip").forEach(b => b.setAttribute("aria-pressed", String(gs.parts.has(b.dataset.p))));
    $$("#g-mode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === gs.mode)));
    const valor = gs.mode === "valor";
    $("#g-vals").hidden = !valor;
    const c = QG.parseMoney($("#g-valor").value), n = gs.parts.size, el = $("#g-each"), r = split(c);
    if (valor) $$("#g-vals input").forEach(i => { const v = r.parts && r.blank.includes(i.dataset.val) ? r.parts[i.dataset.val] : null; i.placeholder = v != null ? brl(v).replace("R$ ", "") : "resto"; });
    if (r.err) el.textContent = r.err;
    else if (valor) {
      if (!c) el.textContent = "Põe o total lá em cima e o valor de quem é diferente. Quem ficar em branco racha o resto.";
      else if (r.blank.length === n) el.textContent = "Preenche só quem é diferente. Quem ficar em branco racha o resto por igual.";
      else if (r.blank.length) el.textContent = "O resto (" + brl(r.rest) + ") fica " + (r.blank.length === 1 ? "com " + nm(r.blank[0]) : "dividido entre " + QG.names(r.blank)) + ".";
      else el.textContent = "Fechou o total.";
    }
    else if (!c) el.textContent = n === 1 ? "Só pra " + nm([...gs.parts][0]) : "Dividido igual entre " + n;
    else el.textContent = n === 1 ? brl(c) + " só pra " + nm([...gs.parts][0]) : brl(Math.round(c / n)) + " pra cada um (" + n + ")";
  }
  function openGasto(id) {
    if (!QG.guard()) return;
    const g = id ? S.gastos.find(x => x._id === id) : null;
    if (id && !g) { QG.toast("Esse gasto não existe mais."); return; }
    gs.id = g ? g._id : null; gs.saving = false; gs.mode = "igual"; gs.vals = {};
    if (g) {
      gs.paidBy = g.paidBy; gs.parts = new Set(partIds(g)); gs.cat = g.cat || "outros"; gs.catTouched = true;
      const sh = R.shares(g), w = Object.values(sh);
      if (w.some(x => Math.abs(x - w[0]) > 1)) { gs.mode = "valor"; for (const q in sh) gs.vals[q] = (sh[q] / 100).toFixed(2).replace(".", ","); }
      $("#g-valor").value = (g.cents / 100).toFixed(2).replace(".", ","); $("#g-desc").value = g.desc || ""; $("#g-day").value = g.day || day0();
    } else {
      const last = S.gastos.slice().sort((a, b) => (b.at || 0) - (a.at || 0))[0];
      const def = last ? partIds(last).filter(p => IDS.includes(p)) : IDS.slice();
      gs.paidBy = S.me; gs.parts = new Set(def.length ? def : IDS); gs.parts.add(S.me); gs.cat = "outros"; gs.catTouched = false;
      $("#g-valor").value = ""; $("#g-desc").value = ""; $("#g-day").value = day0();
    }
    $("#g-title").textContent = g ? "Editar gasto" : "Lançar gasto";
    $$("#g-form [data-save]").forEach(b => { b.disabled = false; b.textContent = g ? "Salvar" : "Lançar"; });
    $("#g-del").hidden = !g;
    renderVals(); paintGasto(); showSheet("sh-gasto");
    if (!g) { try { $("#g-valor").focus(); } catch (e) { /* ok */ } }
  }
  QG.openGasto = openGasto;
  async function saveGasto() {
    if (gs.saving || !QG.guard()) return;
    const cents = QG.parseMoney($("#g-valor").value);
    if (!cents) { QG.toast("Põe o valor."); $("#g-valor").focus(); return; }
    const sp = split(cents);
    if (sp.err) { QG.toast(sp.err); return; }
    const cur = gs.id ? S.gastos.find(x => x._id === gs.id) : null;
    if (gs.id && !cur) { QG.toast("Esse gasto foi apagado por outra pessoa."); showSheet(null); return; }
    const parts = sp.parts;
    const desc = $("#g-desc").value.trim() || QG.CATS.find(c => c.id === gs.cat).name;
    const data = { desc, cents, cat: gs.cat, paidBy: gs.paidBy, parts, day: $("#g-day").value || day0() };
    const bad = R.validate(Object.assign({}, data), IDS);
    if (bad) { QG.toast(bad); return; }
    gs.saving = true; $$("#g-form [data-save]").forEach(b => { b.disabled = true; });
    let ok;
    if (cur) { const full = Object.assign({}, cur, data, { editBy: S.me, editAt: Date.now() }); delete full._id; ok = await QG.setDoc("gastos/" + gs.id, full); }
    else ok = !!(await QG.add("gastos", Object.assign(data, { by: S.me, at: Date.now() })));
    gs.saving = false; $$("#g-form [data-save]").forEach(b => { b.disabled = false; });
    if (!ok) return;
    showSheet(null);
    QG.toast(cur ? "Gasto atualizado." : "Lançado: " + brl(cents) + (gs.parts.size > 1 ? ", dividido entre " + gs.parts.size + "." : "."));
  }
  function openIdea(id) {
    if (!QG.guard()) return;
    const i = S.ideas.find(x => x._id === id);
    if (!i) { QG.toast("Esse plano não existe mais."); return; }
    is.id = id; is.day = i.day || "";
    $("#i-text").value = i.text || ""; $("#i-where").value = i.where || ""; $("#i-hora").value = /^\d\d:\d\d$/.test(i.hora || "") ? i.hora : "";
    paintIdea(); showSheet("sh-idea");
  }
  function paintIdea() { $$("#i-days .chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.day === is.day))); }
  async function saveIdea() {
    const text = $("#i-text").value.trim();
    if (!text) { QG.toast("Escreve o que é."); return; }
    if (!QG.guard()) return;
    const hora = is.day ? ($("#i-hora").value || null) : null;
    if (await QG.update("ideas", is.id, { text, where: $("#i-where").value.trim(), day: is.day || null, hora })) { showSheet(null); QG.toast("Salvo."); }
  }

  /* ================= eventos ================= */
  async function onClick(e) {
    const go = e.target.closest("[data-tab-go]");
    if (go) { QG.goTab(go.dataset.tabGo); return; }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const a = b.dataset.act, d = b.dataset;
    if (a === "who") QG.openWho();
    else if (a === "novo-gasto") openGasto(null);
    else if (a === "edit-gasto") openGasto(d.id);
    else if (a === "copy") copy(d.v || "", d.ok);
    else if (a === "copy-link") copy(QG.shareLink ? QG.shareLink() : QG.APP_URL, "Link copiado. Cola no grupo.");
    else if (a === "close-sheet") showSheet(null);
    else if (a === "ver-dia") { rl.day = d.day; QG.goTab("role"); renderRole(true); }
    else if (a === "acerto") {
      const key = d.from + ">" + d.to;
      if (locks.has(key) || !QG.guard() || !QG.confirmTap(b)) return;
      locks.add(key); b.disabled = true;
      const ok = await QG.add("acertos", { from: d.from, to: d.to, cents: Number(d.cents), day: day0(), by: S.me, at: Date.now() });
      setTimeout(() => { locks.delete(key); if (!ok) { renderHome(); renderRacha(); } }, 2500);
      if (ok) QG.toast("Anotado: " + nm(d.from) + " pagou " + nm(d.to) + ".");
    }
    else if (a === "del-acerto") { if (QG.guard() && QG.confirmTap(b)) await QG.remove("acertos", d.id); }
    else if (a === "g-cat") { gs.cat = d.cat; gs.catTouched = true; paintGasto(); }
    else if (a === "g-pay") { gs.paidBy = d.p; paintGasto(); }
    else if (a === "g-part") { gs.parts.has(d.p) ? gs.parts.delete(d.p) : gs.parts.add(d.p); renderVals(); paintGasto(); }
    else if (a === "g-all") { gs.parts = new Set(IDS); renderVals(); paintGasto(); }
    else if (a === "g-mode") { gs.mode = d.v; paintGasto(); if (d.v === "valor") { const i = $("#g-vals input"); if (i) try { i.focus(); } catch (err) { /* ok */ } } }
    else if (a === "g-del") { if (QG.guard() && QG.confirmTap(b) && await QG.remove("gastos", gs.id)) { showSheet(null); QG.toast("Gasto apagado."); } }
    else if (a === "day") { rl.day = d.day; renderRole(); }
    else if (a === "mine") { rl.mine = d.v === "1"; renderRole(); }
    else if (a === "join") {
      if (!QG.guard()) return;
      const i = S.ideas.find(x => x._id === d.id); if (!i) return;
      await QG.update("ideas", d.id, { fans: { [S.me]: !fans(i).includes(S.me) } });
    }
    else if (a === "show") {
      if (!QG.guard()) return;
      const on = b.getAttribute("aria-pressed") === "true";
      b.setAttribute("aria-pressed", String(!on));
      await QG.merge("extras", "shows", { marks: { [d.id]: { [S.me]: !on } } });
    }
    else if (a === "edit-idea") openIdea(d.id);
    else if (a === "i-day") { is.day = d.day; paintIdea(); }
    else if (a === "i-del") { if (QG.guard() && QG.confirmTap(b) && await QG.remove("ideas", is.id)) { showSheet(null); QG.toast("Apagado."); } }
    else if (a === "casa-edit") { if (!QG.guard()) return; casaEdit = true; const c = obj(S.extras.casa); CASA.forEach(([k]) => { $("#m-c-" + k).value = c[k] || ""; }); renderCasa(); }
    else if (a === "casa-cancel") { casaEdit = false; renderCasa(); }
    else if (a === "kind") { kind = d.kind; QG.ls.set("qg.kind", kind); renderMy(); }
    else if (a === "del-todo") { e.preventDefault(); if (QG.guard() && QG.confirmTap(b)) await QG.remove("todo", d.id); }
    else if (a === "del-my") { e.preventDefault(); if (QG.guard()) await saveList(myItems().filter((_, i) => i !== Number(d.i))); }
    else if (a === "kit") { if (!QG.guard()) return; const have = new Set(myItems().map(i => i.t)); await saveList(myItems().concat(KIT.filter(t => !have.has(t)).map(t => ({ id: QG.uid(), t, done: false })))); }
    else if (a === "clear-done") {
      if (!myItems().some(i => i.done)) { QG.toast("Nada marcado ainda."); return; }
      if (QG.guard() && QG.confirmTap(b)) await saveList(myItems().filter(i => !i.done));
    }
  }
  async function onSubmit(e) {
    e.preventDefault();
    const id = e.target.id;
    if (id === "g-form") return saveGasto();
    if (id === "i-form") return saveIdea();
    if (id === "r-add") {
      const inp = $("#r-new"), text = inp.value.trim();
      if (!text) { inp.focus(); return; }
      if (!QG.guard()) return;
      const ideias = rl.day === "ideias", hora = ideias ? null : ($("#r-new-h").value || null);
      inp.value = ""; $("#r-new-h").value = "";
      if (!(await QG.add("ideas", { text, cat: "passeio", by: S.me, fans: { [S.me]: true }, day: ideias ? null : rl.day, hora, at: Date.now() }))) inp.value = text;
    } else if (id === "m-todo-form") {
      const inp = $("#m-todo-in"), text = inp.value.trim();
      if (!text) { inp.focus(); return; }
      if (!QG.guard()) return;
      inp.value = "";
      if (!(await QG.add("todo", { text, done: false, by: S.me, at: Date.now() }))) inp.value = text;
    } else if (id === "m-my-form") {
      const inp = $("#m-my-in"), t = inp.value.trim();
      if (!t) { inp.focus(); return; }
      if (!QG.guard()) return;
      inp.value = ""; await saveList(myItems().concat([{ id: QG.uid(), t, done: false }]));
    } else if (id === "m-casa-form") {
      if (!QG.guard()) return;
      const patch = {}; CASA.forEach(([k]) => { patch[k] = $("#m-c-" + k).value.trim(); });
      if (await QG.merge("extras", "casa", patch)) { casaEdit = false; renderCasa(); QG.toast("Casa salva."); }
    }
  }
  async function onChange(e) {
    const t = e.target;
    if (t.dataset.todo) { if (!QG.guard()) { t.checked = !t.checked; return; } await QG.update("todo", t.dataset.todo, { done: t.checked, doneBy: t.checked ? S.me : null }); }
    else if (t.dataset.my != null) { if (!QG.guard()) { t.checked = !t.checked; return; } const n = Number(t.dataset.my); await saveList(myItems().map((i, k) => (k === n ? Object.assign({}, i, { done: t.checked }) : i))); }
    else if (t.id === "m-pix-me") { if (!QG.guard()) return; if (await QG.merge("trip", "crew", { pix: { [S.me]: t.value.trim() } })) QG.toast("Pix salvo."); }
    else if (t.id === "r-sai" || t.id === "r-enc" || t.id === "r-vol") {
      if (!FEST.includes(rl.day) || !QG.guard()) return;
      const k = { "r-sai": "sai", "r-enc": "encontro", "r-vol": "volta" }[t.id];
      if (await QG.merge("extras", "plano", { [rl.day]: { [k]: t.value.trim() } })) QG.toast("Combinado salvo.");
    }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === "g-valor") paintGasto();
    else if (t.dataset.val) { gs.vals[t.dataset.val] = t.value; paintGasto(); }
    else if (t.id === "g-desc" && !gs.catTouched) {
      const s = t.value.toLowerCase(), hit = GUESS.find(([, re]) => re.test(s));
      const cat = hit ? hit[0] : "outros";
      if (cat !== gs.cat) { gs.cat = cat; paintGasto(); }
    }
  }

  QG.module({
    id: "app",
    init() {
      const k = QG.ls.get("qg.kind"); if (KINDS.some(x => x[0] === k)) kind = k;
      initRole(); initMais(); initSheets();
      document.addEventListener("click", e => { onClick(e).catch(err => console.error("[QG] clique", err)); });
      document.addEventListener("submit", e => { onSubmit(e).catch(err => console.error("[QG] envio", err)); });
      document.addEventListener("change", e => { onChange(e).catch(err => console.error("[QG] mudança", err)); });
      document.addEventListener("input", onInput);
      document.addEventListener("keydown", e => { if (e.key === "Escape") showSheet(null); });
    },
    render(keys) {
      const has = (...ks) => ks.some(k => keys.has(k));
      const safe = fn => { try { fn(); } catch (e) { console.error("[QG] render", e); } };
      if (has("me", "gastos", "acertos", "ideas", "extras", "crew")) safe(renderHome);
      if (has("me", "gastos", "acertos", "crew")) safe(renderRacha);
      if (has("me", "ideas", "extras")) safe(() => renderRole(keys.has("tab")));
      else if (keys.has("tab") && S.tab === "role") safe(() => renderRole(true));
      if (has("extras")) safe(renderCasa);
      if (has("me", "crew")) safe(renderPix);
      if (has("todo")) safe(renderTodo);
      if (has("me", "lists")) safe(renderMy);
    },
  });
})();
