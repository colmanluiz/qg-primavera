/* Versão fora do claude.ai: liga o app ao Firestore. A chave do grupo vem no link (#k-...) e fica guardada no aparelho. */
(function () {
  "use strict";
  const QG = window.QG;
  if (!QG) return;
  window.QG_STANDALONE = true;

  const m = (location.hash || "").match(/k-[a-z0-9]{8,}/i);
  let key = m ? m[0] : null;
  if (key) QG.ls.set("qg.room", key); else key = QG.ls.get("qg.room");
  QG.shareLink = () => location.origin + location.pathname + "#" + (key || "");

  const cfg = window.QG_FIREBASE;
  if (!cfg || !cfg.projectId) { window.QG_OFFLINE_MSG = "O app ainda não foi ligado ao banco de dados."; return; }
  if (!key) { window.QG_OFFLINE_MSG = "Abre pelo link que o Luiz mandou no grupo. Esse endereço sozinho não mostra os dados."; return; }
  if (!window.firebase || !firebase.firestore) { window.QG_OFFLINE_MSG = "Não deu pra carregar o banco de dados. Confere a internet e recarrega."; return; }

  let fs;
  try { firebase.initializeApp(cfg); fs = firebase.firestore(); }
  catch (e) { console.error("[QG] firebase", e); window.QG_OFFLINE_MSG = "Não deu pra abrir o banco de dados. Recarrega a página."; return; }

  const root = "rooms/" + key + "/";
  const CODES = { "permission-denied": "not_granted", "not-found": "invalid_argument", "resource-exhausted": "quota_exceeded", "unavailable": "unavailable" };
  const mapErr = e => Object.assign(new Error((e && e.message) || "erro"), { code: CODES[e && e.code] || (e && e.code) || "unknown" });
  // O Firestore aplica a escrita na hora no aparelho e sincroniza depois; por isso não esperamos o servidor
  // (com sinal ruim o app continua respondendo). Se o servidor recusar, avisa.
  const fire = p => { p.catch(e => { console.error("[QG] escrita", e); QG.toast(e && e.code === "permission-denied" ? "Sem permissão pra salvar. Abre pelo link do grupo." : "Uma alteração não foi salva. Recarrega e confere."); }); return Promise.resolve(); };
  const wrapSnap = (cb, err) => [cb, e => { if (err) err(mapErr(e)); }];
  function docRef(ref) {
    return {
      id: ref.id,
      set: v => fire(ref.set(v)),
      update: v => fire(ref.set(v, { merge: true })), // merge recursivo, como o app espera
      delete: () => fire(ref.delete()),
      onSnapshot: (cb, err) => ref.onSnapshot(...wrapSnap(cb, err)),
    };
  }
  const db = {
    doc: path => docRef(fs.doc(root + path)),
    collection: name => {
      const c = fs.collection(root + name);
      return { doc: id => docRef(id ? c.doc(id) : c.doc()), onSnapshot: (cb, err) => c.onSnapshot(...wrapSnap(cb, err)) };
    },
  };
  window.claude = { use: async name => (name === "db" ? db : { can: async () => true }) };
})();
