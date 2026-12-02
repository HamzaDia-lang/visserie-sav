'use strict';
/* =====================================================================
   PILOTAGE : indicateurs, classements, recommandations de stock
   ===================================================================== */
function barres(lignes, cls, lib) {
  if (!lignes.length) return '<p class="mut small">Aucune donnée sur la période.</p>';
  const mx = Math.max(1, ...lignes.map(a => a[1]));
  return lignes.map(a => { const l = lib ? lib(a[0]) : a[0]; return '<div class="bar ' + (cls || '') + '"><span title="' + esc(l) + '">' + esc(l) + '</span><div><i style="width:' + (a[1] / mx * 100) + '%"></i></div><b>' + a[1] + '</b></div>'; }).join('');
}
function calculerStats() {
  const s = S.poste.stats; if (!s) return null;
  const tot = {}, parRef = {};
  for (const x of s.par_jour) tot[x.type] = (tot[x.type] || 0) + x.n;
  for (const x of s.par_ref) { (parRef[x.type] = parRef[x.type] || {})[x.ref] = x.n; }
  const tri = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
  const dem = parRef.demande || {};
  // jours réellement couverts par l'historique
  const anciennete = s.premier ? Math.max(1, Math.ceil((Date.now() / 1000 - s.premier) / 86400)) : 0;
  const jours = Math.max(1, Math.min(s.jours, anciennete || 1));
  // semaines (lundi)
  const sem = {};
  for (const x of s.par_jour) if (x.type === 'demande') { const d = new Date(x.j + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const k = d.toISOString().slice(0, 10); sem[k] = (sem[k] || 0) + x.n; }
  const semaines = Object.entries(sem).sort((a, b) => a[0].localeCompare(b[0])).map(a => ['Sem. du ' + a[0].slice(8, 10) + '/' + a[0].slice(5, 7), a[1]]);
  const meubles = S.meubles.map(m => [m.nom, S.liens.filter(l => l.meuble === m.ref && l.statut === 'verifie').reduce((a, l) => a + (dem[l.piece] || 0), 0)]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]);
  const actives = S.pieces.filter(p => p.actif !== false);
  const delai = Math.max(1, Number(param('delai_reappro_j', 7)) || 7), marge = Math.max(1, Number(param('marge', 1.5)) || 1.5);
  const reco = actives.map(p => { const dj = (dem[p.ref] || 0) / jours; return { p, dj, pc: Math.ceil(dj * delai * marge) }; })
    .filter(x => x.dj > 0 && x.p.q != null && x.p.q <= x.pc).sort((a, b) => b.dj - a.dj);
  const sur = actives.filter(p => p.q > 0).map(p => { const dj = (dem[p.ref] || 0) / jours; return { p, couv: dj ? p.q / dj : Infinity }; }).filter(x => x.couv > 365).sort((a, b) => b.p.q - a.p.q);
  return { tot, dem, jours, anciennete, semaines, meubles, reco, sur, delai, marge,
    top: tri(dem), ns: tri(parRef.non_satisfaite), jamais: actives.filter(p => !dem[p.ref]), sans: s.sans.map(x => [x.q, x.n]) };
}
function vuePilotage() {
  const f = S.poste, c = calculerStats();
  let h = '<div class="card"><div class="row entre"><h2 style="margin:0">Pilotage</h2><span class="row"><span class="toggle">' + [[7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [365, '1 an']].map(x => '<button class="' + (f.jours === x[0] ? 'on' : '') + '" data-a="statsJours" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</span><button class="sec sm" data-a="statsCharger">Actualiser</button><button class="sec sm" data-a="statsExport">Exporter (CSV)</button></span></div></div>';
  if (!c) return h + '<div class="card"><p class="mut">Chargement…</p></div>';
  const t = c.tot, rech = (t.recherche || 0) + (t.sans_resultat || 0), traitees = (t.distribuee || 0) + (t.non_satisfaite || 0);
  const lib = k => { const p = P(k); return p ? k + ' ' + nomPiece(p) + (dimPiece(p) ? ' ' + dimPiece(p) : '') : k; };
  if (!rech && !t.demande) h += '<div class="msg info">Aucune activité enregistrée sur cette période. Les indicateurs se remplissent dès les premières recherches sur la borne.</div>';
  else if (c.anciennete < 30) h += '<div class="msg warn small">L\'historique couvre ' + c.anciennete + ' jour' + (c.anciennete > 1 ? 's' : '') + '. Les recommandations de stock deviennent fiables après un mois d\'utilisation.</div>';
  h += '<div class="kpis"><div class="kpi"><b>' + rech + '</b><span>Recherches</span></div><div class="kpi"><b>' + (t.sans_resultat || 0) + '</b><span>dont sans résultat</span></div><div class="kpi"><b>' + (t.demande || 0) + '</b><span>Pièces demandées</span></div>' +
    '<div class="kpi"><b>' + (t.distribuee || 0) + '</b><span>Pièces distribuées</span></div><div class="kpi"><b>' + (t.non_satisfaite || 0) + '</b><span>Demandes non satisfaites</span></div><div class="kpi"><b>' + (traitees ? Math.round((t.distribuee || 0) / traitees * 100) + ' %' : '—') + '</b><span>Taux de service</span></div></div>' +
    '<div class="cols" style="margin-top:1rem"><div class="card"><h3>Pièces les plus demandées</h3>' + barres(c.top.slice(0, 10), '', lib) + '</div>' +
    '<div class="card"><h3>Demandes non satisfaites</h3>' + barres(c.ns.slice(0, 10), 'ko', lib) + '</div>' +
    '<div class="card"><h3>Recherches sans résultat</h3>' + barres(c.sans.slice(0, 12), 'ko') + '<p class="small mut">Ce que les clients cherchent et que le mural ne propose pas.</p></div>' +
    '<div class="card"><h3>Pièces demandées par semaine</h3>' + barres(c.semaines.slice(-12)) + '</div>' +
    '<div class="card"><h3>Meubles générant le plus de demandes</h3>' + (S.meubles.length ? barres(c.meubles.slice(0, 10)) : '<p class="mut small">Aucun lien pièce-meuble vérifié pour l\'instant.</p>') + '</div>' +
    '<div class="card"><h3>Jamais demandées : ' + c.jamais.length + ' références</h3><p class="small">' + c.jamais.slice(0, 60).map(p => esc(p.ref)).join(', ') + (c.jamais.length > 60 ? '…' : '') + '</p></div></div>';
  h += '<div class="card"><h3>À réapprovisionner (' + c.reco.length + ')</h3><p class="small mut">Point de commande = demande par jour × délai (' + c.delai + ' j) × marge (' + fmtNum(c.marge) + '). Une référence apparaît quand son stock passe sous ce point. Délai et marge se changent dans Réglages.</p>' +
    (c.reco.length ? '<div class="tablewrap"><table><tr><th>Réf.</th><th>Pièce</th><th>Place</th><th>Stock</th><th>Demande / jour</th><th>Point de commande</th></tr>' + c.reco.slice(0, 40).map(x => '<tr><td><b>' + esc(x.p.ref) + '</b></td><td>' + esc(nomPiece(x.p)) + ' ' + esc(dimPiece(x.p)) + '</td><td>' + esc(x.p.pl.join(' + ')) + '</td><td>' + x.p.q + '</td><td>' + fmtNum(x.dj.toFixed(2)) + '</td><td>' + x.pc + '</td></tr>').join('') + '</table></div>' : '<p class="mut">Aucune.</p>') + '</div>';
  h += '<div class="card"><h3>Stocks potentiellement surdimensionnés (' + c.sur.length + ')</h3><p class="small mut">Plus d\'un an de couverture au rythme observé, ou aucune demande sur la période.</p>' +
    (c.sur.length ? '<div class="tablewrap"><table><tr><th>Réf.</th><th>Pièce</th><th>Stock</th><th>Couverture</th></tr>' + c.sur.slice(0, 40).map(x => '<tr><td><b>' + esc(x.p.ref) + '</b></td><td>' + esc(nomPiece(x.p)) + ' ' + esc(dimPiece(x.p)) + '</td><td>' + x.p.q + '</td><td>' + (x.couv === Infinity ? 'aucune demande' : Math.round(x.couv / 30) + ' mois') + '</td></tr>').join('') + '</table></div>' : '<p class="mut">Aucun.</p>') + '</div>';
  return h;
}
Object.assign(A, {
  async statsCharger() { const j = await api('vis_stats', { jours: S.poste.jours }); if (j.ok) S.poste.stats = j; else erreur(j); },
  statsJours(v) { S.poste.jours = +v; S.poste.stats = null; return A.statsCharger(); },
  statsExport() {
    const c = calculerStats(); if (!c) return;
    const s = S.poste.stats, t = {}; for (const x of s.par_ref) { (t[x.ref] = t[x.ref] || {})[x.type] = x.n; }
    telecharger('statistiques-visserie-' + new Date().toISOString().slice(0, 10) + '.csv', csv([['reference', 'piece', 'places', 'stock', 'recherches', 'demandes', 'distribuees', 'non_satisfaites', 'demande_par_jour', 'point_de_commande']].concat(
      S.pieces.filter(p => p.actif !== false).map(p => { const x = t[p.ref] || {}; const dj = (x.demande || 0) / c.jours; return [p.ref, nomPiece(p) + ' ' + dimPiece(p), p.pl.join(' + '), p.q == null ? '' : p.q, x.recherche || 0, x.demande || 0, x.distribuee || 0, x.non_satisfaite || 0, fmtNum(dj.toFixed(3)), Math.ceil(dj * c.delai * c.marge)]; }))), 'text/csv;charset=utf-8');
  }
});
