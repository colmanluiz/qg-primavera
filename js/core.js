/* QG Primavera SP: núcleo. Estado, banco, identidade e helpers. Ver CONTRACT.md. */
(function () {
  "use strict";

  const PEOPLE = [
    { id: "doglas", name: "Doglas" }, { id: "lorenzo", name: "Lorenzo" }, { id: "luiz", name: "Luiz" },
    { id: "forro", name: "Forro" }, { id: "zero", name: "Zero" },
  ];
  const DAYS = [
    { d: "02", wk: "qua" }, { d: "03", wk: "qui" }, { d: "04", wk: "sex" }, { d: "05", wk: "sáb", fest: true },
    { d: "06", wk: "dom", fest: true }, { d: "07", wk: "seg" }, { d: "08", wk: "ter" }, { d: "09", wk: "qua" },
  ];
  const SLOTS = [{ id: "manha", name: "Manhã" }, { id: "tarde", name: "Tarde" }, { id: "noite", name: "Noite" }];
  const CATS = [
    { id: "comida", name: "Comida" }, { id: "bebida", name: "Bebida" }, { id: "mercado", name: "Mercado" },
    { id: "transporte", name: "Transporte" }, { id: "festival", name: "Festival" }, { id: "role", name: "Rolê" },
    { id: "hospedagem", name: "Hospedagem" }, { id: "outros", name: "Outros" },
  ];
  const IDEA_CATS = [
    { id: "comer", name: "Comer" }, { id: "sair", name: "Beber e sair" }, { id: "cultura", name: "Cultura" },
    { id: "passeio", name: "Passeio" }, { id: "compras", name: "Compras" }, { id: "logistica", name: "Logística" },
  ];
  const TABS = ["inicio", "racha", "role", "mais"];
  const ALL_KEYS = ["me", "crew", "gastos", "acertos", "ideas", "todo", "lists", "access", "tab", "extras", "polls"];

  const S = {
    me: null, tab: "inicio", online: false, canWrite: true,
    crew: { here: null, pix: {} },
    gastos: [], acertos: [], ideas: [], todo: [], polls: [], lists: {}, extras: {},
  };
  let db = null;
  const modules = [];

  /* ---------- helpers ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = cents => {
    const n = Math.round(Number(cents) || 0);
    return (n < 0 ? "-" : "") + "R$ " + (Math.abs(n) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  function parseMoney(str) {
    let s = String(str == null ? "" : str).replace(/r\$/i, "").replace(/\s/g, "");
    if (!s || /[^\d.,]/.test(s)) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = Number(s);
    if (!isFinite(n)) return null;
    const c = Math.round(n * 100);
    return c > 0 ? c : null;
  }
  const person = pid => PEOPLE.find(p => p.id === pid) || { id: pid, name: "?" };
  const isPid = pid => PEOPLE.some(p => p.id === pid);
  const avatar = pid => {
    const p = person(pid);
    return `<span class="av" style="background:var(--p-${isPid(pid) ? pid : "none"})" title="${esc(p.name)}">${esc(p.name.slice(0, 2))}</span>`;
  };
  const avatars = pids => `<span class="avs">${(pids || []).map(avatar).join("")}</span>`;
  const names = pids => {
    const n = (pids || []).map(p => person(p).name);
    return n.length <= 1 ? (n[0] || "") : n.slice(0, -1).join(", ") + " e " + n[n.length - 1];
  };
  const hereIds = () => {
    const h = S.crew.here;
    if (!h) return PEOPLE.map(p => p.id);
    const ids = PEOPLE.filter(p => h[p.id]).map(p => p.id);
    return ids.length ? ids : PEOPLE.map(p => p.id);
  };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const dayLabel = d => { const x = DAYS.find(y => y.d === d); return x ? `${x.wk} ${x.d}` : String(d || ""); };
  function today() {
    if (QG._today !== undefined) return QG._today;
    try {
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-");
      if (parts[0] === "2026" && parts[1] === "12" && DAYS.some(x => x.d === parts[2])) return parts[2];
    } catch (e) { /* sem Intl: sem "hoje" */ }
    return null;
  }
  let toastT;
  function toast(msg) {
    const t = $("#toast"); if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3400);
  }
  const armed = new WeakMap();
  function confirmTap(btn) {
    if (!btn) return false;
    const a = armed.get(btn);
    if (a && Date.now() - a.at < 4000) { clearTimeout(a.t); btn.innerHTML = a.html; btn.classList.remove("armed"); armed.delete(btn); return true; }
    const html = btn.innerHTML;
    btn.textContent = btn.dataset.confirm || "Apagar?"; btn.classList.add("armed");
    const t = setTimeout(() => { if (armed.get(btn)) { btn.innerHTML = html; btn.classList.remove("armed"); armed.delete(btn); } }, 4000);
    armed.set(btn, { at: Date.now(), html, t });
    return false;
  }
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* aparelho sem storage */ } },
  };

  /* ---------- render ---------- */
  let pending = null;
  function emit() {
    const first = !pending;
    pending = pending || new Set();
    for (const k of arguments) pending.add(k);
    if (first) setTimeout(flush, 0);
  }
  function flush() {
    const keys = pending; pending = null;
    if (!keys) return;
    if (keys.has("me") || keys.has("access")) renderChrome();
    for (const m of modules) {
      if (!m._ready) continue;
      try { m.render(keys); } catch (e) { console.error("[QG] render " + m.id, e); }
    }
  }
  function module(m) { modules.push(m); }

  function renderChrome() {
    const b = $("#who-btn");
    if (b) b.innerHTML = S.me ? `${avatar(S.me)}<span>${esc(person(S.me).name)}</span>` : `<span>Quem é você?</span>`;
    const ban = $("#banner"); if (!ban) return;
    if (!S.online) { ban.hidden = false; ban.textContent = window.QG_OFFLINE_MSG || (window.QG_STANDALONE ? "Conectando aos dados do grupo…" : "Sem conexão com os dados do grupo. Abre pelo link do claude.ai, com a conta logada."); }
    else if (!S.canWrite) { ban.hidden = false; ban.textContent = "Você só consegue ver. Pra lançar, pede pro Luiz te convidar como editor."; }
    else ban.hidden = true;
  }

  /* ---------- identidade ---------- */
  function setMe(pid) {
    if (!isPid(pid)) return;
    S.me = pid; ls.set("qg.me", pid);
    closeWho(); emit("me");
  }
  function openWho() {
    const w = $("#who"); if (!w) return;
    $("#who-list").innerHTML = PEOPLE.map(p => `<button type="button" class="who-opt" data-who="${p.id}" aria-pressed="${S.me === p.id}">${avatar(p.id)}<span>${esc(p.name)}</span></button>`).join("");
    w.hidden = false;
    const first = $(".who-opt", w); if (first) first.focus();
  }
  function closeWho() { const w = $("#who"); if (w) w.hidden = true; }
  function guard() {
    if (!S.online) { toast(window.QG_OFFLINE_MSG || "Sem conexão com os dados do grupo."); return false; }
    if (!S.canWrite) { toast("Você tá no modo leitura. Peça pro Luiz te convidar como editor."); return false; }
    if (!S.me) { openWho(); toast("Antes, diz quem é você."); return false; }
    return true;
  }

  /* ---------- abas ---------- */
  function goTab(id) {
    if (!TABS.includes(id)) return;
    S.tab = id; ls.set("qg.tab", id);
    for (const t of TABS) { const el = $("#tab-" + t); if (el) el.hidden = t !== id; }
    $$(".tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === id)));
    const cur = $(`.tab[data-tab="${id}"]`);
    try { window.scrollTo(0, 0); } catch (e) { /* ok */ }
    emit("tab");
  }

  /* ---------- banco ---------- */
  const chains = {};
  function queue(key, fn) {
    const run = (chains[key] || Promise.resolve()).then(fn);
    chains[key] = run.catch(() => {});
    return run;
  }
  function fail(e) {
    const code = e && e.code;
    console.error("[QG] escrita", e);
    if (code === "quota_exceeded") toast("O banco do app encheu. Apaguem coisas antigas.");
    else if (code === "invalid_argument") toast("Não salvou: o item pode ter sido apagado, ou você tá sem permissão de edição.");
    else if (code === "revoked" || code === "not_granted") { S.online = false; emit("access"); toast("Perdeu o acesso aos dados. Recarregue a página."); }
    else toast("Não salvou. Tente de novo em instantes.");
  }
  const clean = o => JSON.parse(JSON.stringify(o));
  async function add(coll, data) {
    if (!db) { toast("Sem conexão com os dados do grupo."); return null; }
    try { const ref = db.collection(coll).doc(); await ref.set(clean(data)); return ref.id; } catch (e) { fail(e); return null; }
  }
  async function update(coll, id, patch) {
    if (!db) { toast("Sem conexão com os dados do grupo."); return false; }
    try { await queue(coll + "/" + id, () => db.doc(coll + "/" + id).update(clean(patch))); return true; } catch (e) { fail(e); return false; }
  }
  async function setDoc(path, data) {
    if (!db) { toast("Sem conexão com os dados do grupo."); return false; }
    try { await queue(path, () => db.doc(path).set(clean(data))); return true; } catch (e) { fail(e); return false; }
  }
  // Merge num documento que pode ainda não existir (ex.: extras/status).
  async function merge(coll, id, patch) {
    if (!db) { toast("Sem conexão com os dados do grupo."); return false; }
    const path = coll + "/" + id;
    try {
      await queue(path, async () => {
        try { await db.doc(path).update(clean(patch)); }
        catch (e) { if (e && e.code === "invalid_argument") await db.doc(path).set(clean(patch)); else throw e; }
      });
      return true;
    } catch (e) { fail(e); return false; }
  }
  async function replaceField(coll, id, field, value) {
    const cur = (S[coll] || []).find(x => x._id === id);
    if (!cur) { toast("Esse item não existe mais."); return false; }
    const full = Object.assign({}, cur, { [field]: value }); delete full._id;
    return setDoc(coll + "/" + id, full);
  }
  async function remove(coll, id) {
    if (!db) { toast("Sem conexão com os dados do grupo."); return false; }
    try { await queue(coll + "/" + id, () => db.doc(coll + "/" + id).delete()); return true; } catch (e) { fail(e); return false; }
  }
  const setCrew = patch => {
    const next = { here: Object.assign({}, S.crew.here || {}, patch.here || {}), pix: Object.assign({}, S.crew.pix || {}, patch.pix || {}) };
    return setDoc("trip/crew", next);
  };
  const setList = (pid, kind, items) => setDoc("listas/" + pid + "-" + kind, { items, at: Date.now() });

  async function connect() {
    const C = window.claude;
    if (!C || !C.use) { emit("access"); return; }
    let user = null;
    try { [db, user] = await Promise.all([C.use("db"), C.use("user")]); } catch (e) { db = null; }
    if (!db) { emit("access"); return; }
    S.online = true;
    try { if (user && (await user.can("data.write")) === false) S.canWrite = false; } catch (e) { /* sem resposta: deixa tentar */ }
    const rows = snap => snap.docs.map(d => Object.assign({}, d.data(), { _id: d.id }));
    const dead = e => { console.error("[QG] assinatura", e); if (e && (e.code === "revoked" || e.code === "unavailable")) { S.online = false; emit("access"); } };
    const sub = (coll, key, ok) => db.collection(coll).onSnapshot(s => { S[key] = rows(s).filter(ok); emit(key); }, dead);
    sub("gastos", "gastos", g => Number.isInteger(g.cents) && g.cents > 0);
    sub("acertos", "acertos", a => Number.isInteger(a.cents) && a.cents > 0);
    sub("ideas", "ideas", i => !!i.text);
    sub("todo", "todo", t => !!t.text);
    sub("polls", "polls", p => !!p.q);
    db.collection("listas").onSnapshot(s => {
      const L = {};
      for (const d of s.docs) L[d.id] = d.data().items || [];
      S.lists = L; emit("lists");
    }, dead);
    db.collection("extras").onSnapshot(s => {
      const X = {};
      for (const d of s.docs) X[d.id] = d.data();
      S.extras = X; emit("extras");
    }, dead);
    db.doc("trip/crew").onSnapshot(s => {
      const d = s.exists ? s.data() : {};
      S.crew = { here: d.here || null, pix: d.pix || {}, loaded: true }; emit("crew");
    }, dead);
    emit("access");
  }

  function start() {
    const hash = (location.hash || "").slice(1).toLowerCase();
    const saved = ls.get("qg.me");
    S.me = isPid(hash) ? hash : isPid(saved) ? saved : null;
    if (isPid(hash)) ls.set("qg.me", hash);
    document.addEventListener("click", e => {
      const t = e.target.closest("[data-tab], [data-who], #who-btn, [data-close-who], [data-go]");
      if (!t) return;
      if (t.dataset.who) setMe(t.dataset.who);
      else if (t.id === "who-btn") openWho();
      else if (t.dataset.closeWho != null) closeWho();
      else if (t.dataset.tab && t.classList.contains("tab")) goTab(t.dataset.tab);
      else if (t.dataset.go) goTab(t.dataset.go);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeWho(); });
    for (const m of modules) {
      try { m.init(); m._ready = true; } catch (e) { console.error("[QG] init " + m.id, e); }
    }
    const tab = ls.get("qg.tab");
    goTab(TABS.includes(tab) ? tab : "inicio");
    emit.apply(null, ALL_KEYS);
    if (!S.me) openWho();
    const go = () => connect().catch(e => { console.error("[QG] connect", e); emit("access"); });
    if (location.hostname === "localhost" && !window.claude) {
      const s = document.createElement("script"); s.src = "js/dev-mock.js"; s.onload = go; s.onerror = go; document.head.appendChild(s);
    } else go();
  }

  const QG = window.QG = {
    PEOPLE, DAYS, SLOTS, CATS, IDEA_CATS, S,
    $, $$, esc, brl, parseMoney, person, avatar, avatars, names, hereIds, toast, confirmTap, uid, dayLabel, today, ls,
    module, add, update, merge, remove, replaceField, setDoc, setCrew, setList, guard, goTab, setMe, openWho, emit, start,
    APP_URL: "https://claude.ai/artifact/PVNqZ9tsA91pgKAxFKTJ4K",
  };
})();
