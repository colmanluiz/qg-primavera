/* Grade do Primavera Sound SP 2026 (fonte: imprensa; não conferida no site oficial). */
(function () {
  "use strict";
  const QG = window.QG;
  if (!QG) return;
  const STAGES = ["Heineken", "Visa BB", "São Paulo", "Nobody Is Normal"];
  const STAGE_SLUG = { "Heineken": "heineken", "Visa BB": "visabb", "São Paulo": "saopaulo", "Nobody Is Normal": "nin" };
  const STAGE_COLOR = { "Heineken": "--c-role", "Visa BB": "--c-transporte", "São Paulo": "--c-comida", "Nobody Is Normal": "--c-bebida" };
  const FEST_DAYS = ["05", "06"];
  const DAY_BTN = { "05": "Sáb 05", "06": "Dom 06" };
  // [início, artista, fim conhecido?, headliner?]
  const RAW = {
    "05": {
      "Heineken": [["13:45", "Josyara"], ["15:25", "Zé Ibarra"], ["17:10", "Courtney Barnett"], ["19:20", "FKA twigs", "20:45"], ["22:15", "The Strokes", "23:30", true]],
      "Visa BB": [["14:35", "Johnny Hooker"], ["16:20", "Cara Delevingne"], ["18:10", "CMAT"], ["20:55", "Lily Allen", "22:00", true]],
      "São Paulo": [["15:35", "Gab Ferreira"], ["17:00", "Black Pantera"], ["18:40", "A confirmar (Terno Rei?)"], ["20:50", "Model/Actriz"], ["22:30", "Danny L Harle"]],
      "Nobody Is Normal": [["14:30", "LARINHX"], ["16:20", "Metrika"], ["17:50", "Los Thuthanaka"], ["19:45", "Nick León"], ["20:50", "John Talabot"]],
    },
    "06": {
      "Heineken": [["13:40", "Melly"], ["15:20", "Ana Frango Elétrico"], ["17:15", "Ebony"], ["19:35", "Yung Lean"], ["22:00", "Gorillaz", "23:30", true]],
      "Visa BB": [["14:30", "Juana Molina"], ["16:15", "Gaby Amarantos"], ["18:25", "underscores"], ["20:45", "Arca"]],
      "São Paulo": [["14:15", "Julia Mestre"], ["15:20", "Duquesa"], ["16:35", "This Is Lorelei"], ["18:25", "Ecco2k"], ["20:45", "ATARASHII GAKKO!"]],
      "Nobody Is Normal": [["14:30", "Carlos do Complexo"], ["15:50", "Paulete Lindacelva"], ["17:35", "Sophia Stel"], ["19:25", "Smerz"], ["20:45", "DJ Ramon Sucesso"], ["22:30", "Machine Girl"]],
    },
  };
  const SHOWS = [];
  for (const day of FEST_DAYS) {
    for (const stage of STAGES) {
      for (const r of RAW[day][stage]) {
        const s = { id: day + "-" + STAGE_SLUG[stage] + "-" + r[0].replace(":", ""), day, stage, start: r[0], end: r[2] || null, artist: r[1] };
        if (r[3]) s.head = true;
        SHOWS.push(s);
      }
    }
  }
  QG.SHOWS = SHOWS;
  QG.STAGE_COLOR = STAGE_COLOR;
})();
