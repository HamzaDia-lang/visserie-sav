'use strict';
/* =====================================================================
   POSTE COLLABORATEUR : demandes, stock, inventaire, références, meubles,
   qualité des données, historique, réglages
   ===================================================================== */
const ONGLETS = [['demandes', 'Demandes'], ['stock', 'Stock'], ['inventaire', 'Inventaire'], ['ajout', 'Références'], ['meubles', 'Meubles'],
  ['mural', 'Mural LED'], ['pilotage', 'Pilotage'], ['donnees', 'Données'], ['historique', 'Historique'], ['reglages', 'Réglages']];

VUES.poste = function () {
  const f = S.poste, n = S.demandes.filter(d => d.etat === 'a_preparer').length, c = S.demandes.filter(d => d.cloture === 'a_faire').length;
  const collabs = Array.isArray(param('collaborateurs', [])) ? param('collaborateurs', []) : [];
  let h = '<header class="barre"><h1>Visserie SAV</h1><nav>' + ONGLETS.filter(o => o[0] !== 'reglages' || S.role === 'admin').map(o =>
    '<button class="' + (f.onglet === o[0] ? 'on' : '') + '" data-a="onglet" data-v="' + o[0] + '">' + o[1] + (o[0] === 'demandes' && (n + c) ? '<span class="pastille">' + (n + c) + '</span>' : '') + '</button>').join('') + '</nav>' +
    '<div class="droite">' + (collabs.length ? '<select id="auteur" data-i="auteur" aria-label="Collaborateur"><option value="">Qui êtes-vous ?</option>' + collabs.map(x => '<option' + (x === S.auteur ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>' : '') +
    '<button class="sec sm" data-a="verrouiller">Verrouiller</button></div></header>';
  if (!S.enLigne) h += '<div class="horsligne">Connexion perdue : les informations affichées peuvent être anciennes.</div>';
  h += '<main>';
  if (f.fiche && P(f.fiche)) h += vueFichePoste();
  else h += ({ demandes: vueDemandes, stock: vueStock, inventaire: vueInventaire, ajout: vueAjout, meubles: vueMeubles, mural: vueMural, pilotage: vuePilotage, donnees: vueDonnees, historique: vueHistorique, reglages: vueReglages }[f.onglet] || vueDemandes)();
  return h + '</main>';
};

async function rafraichirDemandes() {
  const j = await api('vis_demandes');
  if (!j.ok) return j;
  const avant = new Set(S.demandes.filter(d => d.etat === 'a_preparer').map(d => d.id));
  const neuves = j.demandes.filter(d => d.etat === 'a_preparer' && !avant.has(d.id));
  const premier = !S.demandesT;
  S.demandes = j.demandes; S.demandesT = j.t;
  if (neuves.length && !premier) { bip(); toast('Nouvelle demande : ticket ' + (neuves[0].ticket || 'sans ticket'), 'ok'); }
  return j;
}
async function rafraichirTout() { await Promise.all([rafraichirDemandes(), chargerCatalogue()]); }
let audio = null;
/* Son des nouvelles demandes. Sur iPad et iPhone, Safari n'autorise le son qu'après un appui sur l'écran :
   le son est donc préparé au premier appui (la saisie du code suffit), et réveillé à chaque appui suivant. */
function sonPret() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
    if (!audio.ouvert) { const s = audio.createBufferSource(); s.buffer = audio.createBuffer(1, 1, 22050); s.connect(audio.destination); s.start(0); audio.ouvert = true; }
  } catch (e) { /* son indisponible */ }
}
['pointerdown', 'touchend', 'keydown'].forEach(n => document.addEventListener(n, sonPret, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (audio && document.visibilityState === 'visible' && audio.state !== 'running') audio.resume().catch(() => {}); });
function bip() {
  try {
    sonPret(); const t = audio.currentTime;
    [[880, 0], [1175, .2], [880, .55], [1175, .75]].forEach(([f, d]) => {            // deux doubles notes, audibles dans le bruit du SAV
      const o = audio.createOscillator(), g = audio.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.5, t + d + .02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + .18);
      o.connect(g); g.connect(audio.destination); o.start(t + d); o.stop(t + d + .2);
    });
  } catch (e) { /* son indisponible */ }
}

// ---------- Demandes
function ligneImage(p) { return '<div class="mini">' + (p ? imgPiece(p) : '') + '</div>'; }
function vueDemandes() {
  const aPreparer = S.demandes.filter(d => d.etat === 'a_preparer'), aCloturer = S.demandes.filter(d => d.cloture === 'a_faire');
  const finies = S.demandes.filter(d => d.etat !== 'a_preparer' && d.cloture !== 'a_faire').slice(0, 20);
  let h = '';
  if (!aPreparer.length && !aCloturer.length) h += '<div class="card"><h3>Aucune demande en attente</h3><p class="mut">Les demandes faites sur la borne client apparaissent ici en quelques secondes.</p></div>';
  for (const d of aCloturer) {
    h += '<div class="card demande cloture"><div class="row entre"><span><span class="tag ko">Ticket à clôturer dans Väntar</span> <span class="ticket">' + esc(d.ticket) + '</span></span><span class="small mut">' + heure(d.t) + '</span></div>' +
      '<p>Le client a choisi de libérer sa place : pièces indisponibles (' + d.lignes.map(l => esc(l.ref)).join(', ') + ').</p>' +
      '<div class="row"><button data-a="ticketCloture" data-v="' + d.id + ':faite">Ticket clôturé dans Väntar</button><button class="sec" data-a="ticketCloture" data-v="' + d.id + ':non">Ne pas clôturer</button></div></div>';
  }
  for (const d of aPreparer) {
    const couleur = PALETTE[d.id % PALETTE.length];
    h += '<div class="card demande"><div class="row entre"><span><i style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#' + couleur + ';vertical-align:middle"></i> ' +
      (d.ticket ? 'Ticket <span class="ticket">' + esc(d.ticket) + '</span>' : '<span class="tag warn">Sans ticket</span>') + '</span><span class="small mut">' + heure(d.t) + '</span></div>';
    if (d.libre != null) {
      h += '<div class="msg info">Le client n\'a pas trouvé sa pièce.' + (d.libre ? ' Recherche saisie : « ' + esc(d.libre) + ' »' : '') + '</div><button data-a="demandeClore" data-v="' + d.id + ':servie">Client pris en charge</button>';
    } else {
      h += '<div class="tablewrap"><table>' + d.lignes.map(l => {
        const p = P(l.ref);
        return '<tr><td>' + ligneImage(p) + '</td><td><b>' + esc(l.ref) + '</b> ' + esc(p ? nomPiece(p) : '') + '<br><span class="small mut">' + esc(p ? (dimPiece(p) || p.d) : 'référence supprimée') + '</span>' +
          (l.etat === 'warn' && !l.fait ? '<br><span class="tag warn">Stock à vérifier</span>' : '') + '</td>' +
          '<td><span class="place">' + esc(p && p.pl.length ? p.pl.join(' + ') : '—') + '</span></td><td><b>× ' + l.qte + '</b></td><td>' +
          (l.fait ? '<span class="tag ' + (l.fait === 'ok' ? 'ok' : 'ko') + '">' + (l.fait === 'ok' ? 'Prélevé' : 'Indisponible') + '</span>' :
            '<div class="row"><button class="sec" data-a="ledDemande" data-v="' + esc(l.ref) + ':' + couleur + '">💡 Allumer</button><button class="vert" data-a="ligne" data-v="' + l.id + ':preleve">Prélevé</button><button class="sec" data-a="ligne" data-v="' + l.id + ':vide">Bac vide</button></div>') + '</td></tr>';
      }).join('') + '</table></div>' +
        '<div style="margin-top:.6rem"><button class="sec sm" data-a="demandeAnnuler" data-v="' + d.id + '">Annuler la demande (client absent)</button></div>';
    }
    h += '</div>';
  }
  if (finies.length) {
    const lib = { servie: ['ok', 'Servie'], non_satisfaite: ['ko', 'Non satisfaite'], annulee: ['gris', 'Annulée'], expiree: ['gris', 'Expirée'] };
    h += '<div class="card"><h3>Dernières demandes traitées</h3><div class="tablewrap"><table><tr><th>Heure</th><th>Ticket</th><th>Pièces</th><th>Issue</th><th>Par</th></tr>' +
      finies.map(d => '<tr><td>' + heure(d.t) + '</td><td>' + esc(d.ticket || '—') + '</td><td>' + (d.libre != null ? 'Aide : ' + esc(d.libre || '—') : d.lignes.map(l => esc(l.ref) + '×' + l.qte).join(', ')) + '</td><td><span class="tag ' + (lib[d.etat] || ['gris'])[0] + '">' + (lib[d.etat] || ['', d.etat])[1] + '</span>' + (d.cloture === 'faite' ? ' <span class="tag gris">ticket clôturé</span>' : '') + '</td><td>' + esc(d.auteur || '') + '</td></tr>').join('') + '</table></div></div>';
  }
  return h;
}

// ---------- Stock
function tagEtat(p) {
  if (p.actif === false) return '<span class="tag gris">Désactivée</span>';
  const e = ETAT[p.etat] || ETAT.warn;
  let pourquoi = '';
  if (p.etat === 'warn') pourquoi = p.av ? 'référence à vérifier' : p.cpt == null ? 'jamais comptée' : (p.q || 0) === 0 ? 'zéro non confirmé' : 'stock faible';
  return '<span class="tag ' + e[0] + '">' + e[1] + '</span>' + (pourquoi ? '<br><span class="small mut">' + pourquoi + '</span>' : '');
}
function vueStock() {
  const q = S.poste.q.trim();
  let r = chercherPieces(q, '', false);
  if (q) { const pl = q.toUpperCase().replace(/\s/g, ''); r = r.concat(S.pieces.filter(p => p.pl.includes(pl))).filter((p, i, a) => a.indexOf(p) === i); }
  let h = '<div class="card"><div class="row"><input id="sq" data-i="stockQ" value="' + esc(S.poste.q) + '" placeholder="Référence, désignation ou place (ex. B14). Un lecteur de codes-barres fonctionne ici." style="flex:1;min-width:220px" autocomplete="off" autocapitalize="off" spellcheck="false">' +
    '<span class="small mut">' + r.length + ' référence' + (r.length > 1 ? 's' : '') + '</span></div>' +
    '<div class="tablewrap" style="margin-top:.7rem"><table><tr><th></th><th>Réf.</th><th>Pièce</th><th>Place</th><th>Stock</th><th>État borne</th><th>Actions</th></tr>' +
    r.slice(0, 80).map(p => '<tr><td>' + ligneImage(p) + '</td><td><b>' + esc(p.ref) + '</b></td><td>' + esc(nomPiece(p)) + '<br><span class="small mut">' + esc(p.d || 'désignation à compléter') + '</span></td>' +
      '<td><b>' + esc(p.pl.join(' + ') || '—') + '</b></td><td><b style="font-size:1.1rem">' + (p.q == null ? '?' : p.q) + '</b>' + (p.res ? '<br><span class="small mut">dont ' + p.res + ' réservé' + (p.res > 1 ? 's' : '') + '</span>' : '') + '</td><td>' + tagEtat(p) + '</td>' +
      '<td><div class="row"><button class="sec sm" data-a="stockDelta" data-v="' + esc(p.ref) + ':-1">−1</button><button class="sec sm" data-a="stockDelta" data-v="' + esc(p.ref) + ':1">+1</button>' +
      '<button class="sec sm" data-a="stockArrivage" data-v="' + esc(p.ref) + '">Arrivage</button><button class="sec sm" data-a="stockCompter" data-v="' + esc(p.ref) + '">Compter</button>' +
      '<button class="sec sm" data-a="stockVide" data-v="' + esc(p.ref) + '">Bac vide</button><button class="sec sm" data-a="ledPiece" data-v="' + esc(p.ref) + '">💡</button><button class="sm" data-a="fiche" data-v="' + esc(p.ref) + '">Fiche</button></div></td></tr>').join('') +
    '</table></div>' + (r.length > 80 ? '<p class="small mut">80 premières références affichées : affinez la recherche.</p>' : '') + (!r.length ? '<p class="mut">Aucune référence ne correspond.</p>' : '') + '</div>';
  return h;
}

// ---------- Fiche d'une pièce
function ouvrirFiche(ref) {
  const p = P(ref); if (!p) return;
  S.poste.fiche = ref; S.poste.ficheMouv = null; S.poste.ficheLien = { meuble: '', qte: '1' };
  S.poste.ficheForm = { designation: p.d || '', famille: p.f || '', filetage: p.fil || '', diametre: p.dia != null ? String(p.dia) : '', longueur: p.lon != null ? String(p.lon) : '',
    matiere: p.m || '', places: p.pl.join(', '), seuil: p.seuil != null ? String(p.seuil) : '', remarque: p.rem || '', a_verifier: !!p.av, actif: p.actif !== false, remplacee_par: p.rp || '' };
  api('vis_historique', { type: 'mouvements', ref, limite: 30 }).then(j => { if (j.ok && S.poste.fiche === ref) { S.poste.ficheMouv = j.lignes; rendreDoux(); } });
  window.scrollTo(0, 0);
}
function champFiche(k, lib, extra) { const v = S.poste.ficheForm[k]; return '<label>' + lib + '<input id="ff_' + k + '" data-i="ficheChamp" data-k="' + k + '" value="' + esc(v) + '" autocomplete="off" ' + (extra || '') + '></label>'; }
function vueFichePoste() {
  const p = P(S.poste.fiche), f = S.poste.ficheForm, liens = S.liens.filter(l => l.piece === p.ref);
  const aPhoto = !!(p.ph && Photos.cache[p.ref]);
  let h = '<div class="card"><div class="row entre"><button class="sec" data-a="ficheFermer">← Retour</button><span>' + tagEtat(p).replace('<br>', ' ') + '</span></div>' +
    '<div class="detail" style="margin-top:.8rem"><div><div class="bigpic">' + imgPiece(p) + '</div>' +
    '<div class="row" style="margin-top:.6rem;justify-content:center"><label class="sec" style="margin:0"><input type="file" id="photo_input" accept="image/*" capture="environment" style="display:none"><span class="chip" style="display:inline-block;cursor:pointer">📷 ' + (aPhoto ? 'Remplacer la photo' : 'Ajouter une photo') + '</span></label>' +
    (p.ph ? '<button class="sec sm" data-a="photoRetirer">Retirer la photo</button>' : '') + '</div>' +
    '<p class="small mut center">Photo de la pièce réelle, sur fond clair. Elle remplace le dessin sur la borne.</p></div>' +
    '<div><h2>' + esc(p.ref) + ' — ' + esc(nomPiece(p)) + '</h2><p>Stock : <b>' + (p.q == null ? 'inconnu' : p.q) + '</b>' + (p.res ? ' (dont ' + p.res + ' réservé' + (p.res > 1 ? 's' : '') + ')' : '') +
    ' · Dernier comptage : <b>' + (p.cpt ? jour(p.cpt) : 'jamais') + '</b></p>' +
    '<div class="row"><button class="sec sm" data-a="stockArrivage" data-v="' + esc(p.ref) + '">Arrivage</button><button class="sec sm" data-a="stockCompter" data-v="' + esc(p.ref) + '">Compter</button><button class="sec sm" data-a="stockVide" data-v="' + esc(p.ref) + '">Bac vide</button><button class="sec sm" data-a="ledPiece" data-v="' + esc(p.ref) + '">💡 Allumer</button></div></div></div></div>';
  h += '<div class="card"><h3>Informations</h3><div class="champs">' + champFiche('designation', 'Désignation IKEA') + champFiche('famille', 'Famille (nom affiché au client)') + champFiche('filetage', 'Filetage (ex. M6)') +
    champFiche('diametre', 'Diamètre (mm)', 'inputmode="decimal"') + champFiche('longueur', 'Longueur (mm)', 'inputmode="decimal"') +
    '<label>Matière / finition<select id="ff_matiere" data-i="ficheChamp" data-k="matiere"><option value="">—</option>' + Object.keys(MAT).map(k => '<option value="' + k + '"' + (f.matiere === k ? ' selected' : '') + '>' + MAT[k] + '</option>').join('') + '</select></label>' +
    champFiche('places', 'Place(s), séparées par une virgule', 'autocapitalize="characters"') + champFiche('seuil', 'Seuil de sécurité (vide = ' + param('seuil_defaut', 3) + ')', 'inputmode="numeric"') +
    champFiche('remplacee_par', 'Remplacée par (référence)', 'inputmode="numeric"') + '</div>' +
    '<label style="margin-top:.8rem">Remarque<textarea id="ff_remarque" data-i="ficheChamp" data-k="remarque" rows="2">' + esc(f.remarque) + '</textarea></label>' +
    '<div class="row" style="margin-top:.8rem"><label class="ligne"><input type="checkbox" id="ff_av" data-i="ficheChamp" data-k="a_verifier"' + (f.a_verifier ? ' checked' : '') + '> Référence à vérifier (la borne répond « à vérifier »)</label>' +
    '<label class="ligne"><input type="checkbox" id="ff_actif" data-i="ficheChamp" data-k="actif"' + (f.actif ? ' checked' : '') + '> Visible sur la borne</label></div>' +
    '<div class="row" style="margin-top:1rem"><button data-a="ficheEnregistrer">Enregistrer</button><button class="sec" data-a="ficheLire">Remplir depuis la désignation</button>' +
    (S.role === 'admin' ? '<button class="sec" data-a="ficheSupprimer" style="margin-left:auto;color:var(--ko)">Supprimer la référence</button>' : '') + '</div></div>';
  h += '<div class="card"><h3>Meubles compatibles</h3>' + (liens.length ? '<div class="tablewrap"><table><tr><th>Meuble</th><th>Qté par meuble</th><th>Statut</th><th></th></tr>' + liens.map(l => {
    const m = S.meubles.find(x => x.ref === l.meuble);
    return '<tr><td>' + esc(m ? m.nom : l.meuble) + ' <span class="small mut">' + esc(l.meuble) + '</span></td><td>' + l.qte + '</td><td><span class="tag ' + (l.statut === 'verifie' ? 'ok' : 'warn') + '">' + (l.statut === 'verifie' ? 'Vérifié' + (l.par ? ' par ' + esc(l.par) : '') : 'À vérifier') + '</span></td><td><div class="row">' +
      (l.statut !== 'verifie' ? '<button class="sm" data-a="lienVerifier" data-v="' + esc(l.piece + ':' + l.meuble + ':' + l.qte) + '">Vérifié, notice en main</button>' : '') + '<button class="sec sm" data-a="lienRetirer" data-v="' + esc(l.piece + ':' + l.meuble) + '">Retirer</button></div></td></tr>';
  }).join('') + '</table></div>' : '<p class="mut">Aucun meuble associé.</p>') +
    (S.meubles.length ? '<div class="row" style="margin-top:.6rem"><select id="fl_meuble" data-i="ficheLienChamp" data-k="meuble" style="flex:1;min-width:200px"><option value="">Associer un meuble…</option>' + S.meubles.map(m => '<option value="' + esc(m.ref) + '"' + (S.poste.ficheLien.meuble === m.ref ? ' selected' : '') + '>' + esc(m.nom) + ' (' + esc(m.ref) + ')</option>').join('') + '</select>' +
      '<input id="fl_qte" data-i="ficheLienChamp" data-k="qte" value="' + esc(S.poste.ficheLien.qte) + '" inputmode="numeric" style="width:90px" aria-label="Quantité par meuble"><button class="sec" data-a="lienAjouter">Associer</button></div>' : '<p class="small mut">Créez d\'abord le meuble dans l\'onglet « Meubles ».</p>') +
    '<p class="small mut">Seuls les liens vérifiés apparaissent sur la borne client.</p></div>';
  h += '<div class="card"><h3>Derniers mouvements</h3>' + tableMouvements(S.poste.ficheMouv, true) + '</div>';
  return h;
}
function tableMouvements(l, sansRef) {
  if (!l) return '<p class="mut">Chargement…</p>';
  if (!l.length) return '<p class="mut">Aucun mouvement.</p>';
  return '<div class="tablewrap"><table><tr><th>Date</th>' + (sansRef ? '' : '<th>Réf.</th>') + '<th>Variation</th><th>Stock après</th><th>Motif</th><th>Par</th></tr>' +
    l.map(m => '<tr><td>' + dateHeure(m.t) + '</td>' + (sansRef ? '' : '<td>' + esc(m.ref) + '</td>') + '<td>' + (m.delta > 0 ? '+' : '') + m.delta + '</td><td>' + (m.apres == null ? '?' : m.apres) + '</td><td>' + esc(m.motif) + '</td><td>' + esc(m.auteur) + '</td></tr>').join('') + '</table></div>';
}

// ---------- Inventaire tournant
function vueInventaire() {
  const z = S.poste.invZone || '';
  const zones = [...new Set(S.pieces.flatMap(p => p.pl.map(x => (/^[A-Z-]+/.exec(x) || [''])[0])))].filter(Boolean).sort();
  let r = S.pieces.filter(p => p.actif !== false && (!z || p.pl.some(x => x.startsWith(z))));
  r = r.slice().sort((a, b) => (a.cpt || 0) - (b.cpt || 0) || triPlace(a.pl[0] || 'ZZZ', b.pl[0] || 'ZZZ'));
  const jamais = S.pieces.filter(p => p.actif !== false && p.cpt == null).length;
  return '<div class="card"><h2>Inventaire</h2><p class="mut">Comptez quelques bacs à chaque fois. Les références jamais comptées, puis les comptages les plus anciens, sont en tête. ' +
    '<b>' + jamais + '</b> référence' + (jamais > 1 ? 's' : '') + ' jamais comptée' + (jamais > 1 ? 's' : '') + '.</p>' +
    '<div class="chips"><button class="chip ' + (!z ? 'on' : '') + '" data-a="invZone" data-v="">Toutes les zones</button>' + zones.map(x => '<button class="chip ' + (z === x ? 'on' : '') + '" data-a="invZone" data-v="' + esc(x) + '">Zone ' + esc(x) + '</button>').join('') + '</div>' +
    '<div class="tablewrap"><table><tr><th>Place</th><th></th><th>Réf.</th><th>Pièce</th><th>Stock estimé</th><th>Dernier comptage</th><th></th></tr>' +
    r.slice(0, 60).map(p => '<tr><td><span class="place">' + esc(p.pl.join(' + ') || '—') + '</span></td><td>' + ligneImage(p) + '</td><td><b>' + esc(p.ref) + '</b></td><td>' + esc(nomPiece(p)) + '<br><span class="small mut">' + esc(dimPiece(p) || p.d || '') + '</span></td><td>' + (p.q == null ? '?' : p.q) + '</td><td>' + (p.cpt ? jour(p.cpt) : '<span class="tag warn">jamais</span>') + '</td>' +
      '<td><div class="row"><button class="sec sm" data-a="ledPiece" data-v="' + esc(p.ref) + '">💡</button><button data-a="stockCompter" data-v="' + esc(p.ref) + '">Compter</button><button class="sec sm" data-a="stockVide" data-v="' + esc(p.ref) + '">Vide</button></div></td></tr>').join('') + '</table></div></div>';
}

// ---------- Références : création et import
function vueAjout() {
  const n = S.poste.neuf, im = S.poste.imp;
  let h = '<div class="card"><h3>Nouvelle référence</h3><div class="champs">' +
    '<label>Référence IKEA<input id="n_ref" data-i="neufChamp" data-k="ref" value="' + esc(n.ref || '') + '" inputmode="numeric" placeholder="6 ou 8 chiffres" autocomplete="off"></label>' +
    '<label>Désignation IKEA<input id="n_des" data-i="neufChamp" data-k="designation" value="' + esc(n.designation || '') + '" placeholder="ex. SCREW M6x40 4.8 ZN" autocomplete="off"></label>' +
    '<label>Place<input id="n_place" data-i="neufChamp" data-k="place" value="' + esc(n.place || '') + '" placeholder="ex. C35" autocapitalize="characters" autocomplete="off"></label>' +
    '<label>Quantité comptée (facultatif)<input id="n_qte" data-i="neufChamp" data-k="qte" value="' + esc(n.qte || '') + '" inputmode="numeric" autocomplete="off"></label></div>';
  const lu = lireDesignation(n.designation);
  if (n.designation && (lu.famille || lu.filetage || lu.longueur || lu.matiere)) h += '<p class="small mut">Lu dans la désignation : ' + [lu.famille, lu.filetage, lu.longueur ? 'ø' + lu.diametre + ' × ' + lu.longueur + ' mm' : '', MAT[lu.matiere]].filter(Boolean).map(esc).join(' · ') + '</p>';
  if (n.msg) h += '<div class="msg ' + n.msg[0] + '">' + esc(n.msg[1]) + '</div>';
  h += '<button data-a="neufCreer" style="margin-top:.6rem">Créer la référence</button> <span class="small mut">La photo et les meubles s\'ajoutent ensuite dans la fiche.</span></div>';

  h += '<div class="card"><h3>Import en masse</h3><p class="small mut">Copiez les cellules depuis Excel et collez-les ici, ou choisissez un fichier CSV. Colonnes reconnues : <code>reference</code>, <code>place</code>, <code>designation</code>, <code>quantite</code>. Rien n\'est enregistré avant le contrôle.</p>' +
    '<textarea id="csv" data-i="impTexte" data-rendu="non" rows="6" placeholder="reference;place;designation;quantite" spellcheck="false">' + esc(S.poste.csv) + '</textarea>' +
    '<div class="row" style="margin-top:.6rem"><label class="ligne">La quantité est <select id="imp_mode" data-i="impMode" style="width:auto"><option value="arrivage"' + (S.poste.impMode === 'arrivage' ? ' selected' : '') + '>un arrivage (elle s\'ajoute au stock)</option><option value="comptage"' + (S.poste.impMode === 'comptage' ? ' selected' : '') + '>un comptage (elle remplace le stock)</option></select></label></div>' +
    '<div class="row" style="margin-top:.6rem"><button data-a="impControler">Contrôler</button><input type="file" id="fichier_csv" accept=".csv,.txt,.tsv,text/csv,text/plain" style="max-width:280px"></div></div>';
  if (im) {
    const ok = im.filter(l => l.statut !== 'ko').length;
    h += '<div class="card"><h3>Aperçu : ' + im.length + ' ligne' + (im.length > 1 ? 's' : '') + ', ' + ok + ' importable' + (ok > 1 ? 's' : '') + '</h3><div class="tablewrap"><table><tr><th>Ligne</th><th>Réf.</th><th>Place</th><th>Désignation</th><th>Qté</th><th>Contrôle</th></tr>' +
      im.slice(0, 300).map(l => '<tr><td>' + l.n + '</td><td>' + esc(l.ref) + '</td><td>' + esc(l.place) + '</td><td>' + esc(l.designation) + '</td><td>' + esc(l.qte) + '</td><td><span class="tag ' + (l.statut === 'ok' ? 'ok' : l.statut === 'maj' ? 'warn' : 'ko') + '" style="white-space:normal">' + esc(l.msg) + '</span></td></tr>').join('') + '</table></div>' +
      (im.length > 300 ? '<p class="small mut">300 premières lignes affichées.</p>' : '') +
      '<div class="row" style="margin-top:.7rem"><button data-a="impImporter"' + (ok ? '' : ' disabled') + '>Importer les ' + ok + ' lignes valides</button><button class="sec" data-a="impAnnuler">Annuler</button></div></div>';
  }
  return h;
}
// Lecture d'un texte CSV ou collé depuis Excel (séparateur ; , ou tabulation, guillemets gérés)
function lireTableau(txt) {
  txt = String(txt || '').replace(/^﻿/, '');
  const premiere = txt.split(/\r?\n/)[0] || '';
  const sep = premiere.includes('\t') ? '\t' : premiere.includes(';') ? ';' : ',';
  const lignes = []; let champ = '', ligne = [], guillemets = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (guillemets) { if (c === '"') { if (txt[i + 1] === '"') { champ += '"'; i++; } else guillemets = false; } else champ += c; }
    else if (c === '"' && champ === '') guillemets = true;
    else if (c === sep) { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; ligne.push(champ); champ = ''; if (ligne.some(x => x.trim() !== '')) lignes.push(ligne); ligne = []; }
    else champ += c;
  }
  ligne.push(champ); if (ligne.some(x => x.trim() !== '')) lignes.push(ligne);
  return lignes.map(l => l.map(x => x.trim()));
}
function controlerImport(txt) {
  const lignes = lireTableau(txt); if (!lignes.length) return [];
  const sansAccent = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let tete = lignes[0].map(sansAccent);
  const aTete = tete.some(x => /ref|place|empl|desc|desig|quant|qte|stock/.test(x));
  if (!aTete) tete = ['reference', 'place', 'designation', 'quantite'];
  const col = re => tete.findIndex(x => re.test(x));
  const ci = { ref: col(/ref/), place: col(/place|empl/), designation: col(/desc|desig/), qte: col(/quant|qte|stock/) };
  const vus = {};
  return lignes.slice(aTete ? 1 : 0).map((c, i) => {
    const g = k => (ci[k] >= 0 ? (c[ci[k]] || '') : '');
    const o = { n: i + (aTete ? 2 : 1), ref: g('ref').replace(/[\s.]/g, ''), place: g('place').toUpperCase().replace(/\s/g, ''), designation: g('designation'), qte: g('qte').replace(/\s/g, '') };
    const existe = P(o.ref);
    if (!/^\d{5,10}$/.test(o.ref)) { o.statut = 'ko'; o.msg = 'Référence invalide (5 à 10 chiffres)'; }
    else if (vus[o.ref]) { o.statut = 'ko'; o.msg = 'Doublon dans le fichier (ligne ' + vus[o.ref] + ')'; }
    else if (o.qte && !/^\d+$/.test(o.qte)) { o.statut = 'ko'; o.msg = 'Quantité non numérique'; }
    else if (o.place && !/^[A-Z0-9-]{1,8}$/.test(o.place)) { o.statut = 'ko'; o.msg = 'Place invalide'; }
    else if (existe) { o.statut = 'maj'; o.msg = 'Existe déjà : mise à jour' + (o.place && !existe.pl.includes(o.place) ? ' (place ' + o.place + ' ajoutée)' : ''); }
    else {
      const occupant = o.place && S.pieces.find(p => p.pl.includes(o.place));
      o.statut = 'ok'; o.msg = 'Nouvelle référence' + (!o.place ? ' (sans place)' : occupant ? ' — place déjà utilisée par ' + occupant.ref : '');
    }
    if (!vus[o.ref]) vus[o.ref] = o.n;
    return o;
  });
}

// ---------- Meubles
function vueMeubles() {
  const f = S.poste, m = f.meuble && S.meubles.find(x => x.ref === f.meuble);
  if (m) {
    const liens = S.liens.filter(l => l.meuble === m.ref);
    f.lienNeuf = f.lienNeuf || { piece: '', qte: '1', source: '' };
    return '<div class="card"><button class="sec" data-a="meubleOuvrir" data-v="">← Tous les meubles</button><h2 style="margin-top:.8rem">' + esc(m.nom) + ' <span class="mut small">' + esc(m.ref) + '</span></h2>' +
      (liens.length ? '<div class="tablewrap"><table><tr><th></th><th>Pièce</th><th>Qté par meuble</th><th>Source</th><th>Statut</th><th></th></tr>' + liens.map(l => {
        const p = P(l.piece);
        return '<tr><td>' + ligneImage(p) + '</td><td><b>' + esc(l.piece) + '</b> ' + esc(p ? nomPiece(p) : '') + '</td><td>' + l.qte + '</td><td>' + esc(l.source || '') + '</td><td><span class="tag ' + (l.statut === 'verifie' ? 'ok' : 'warn') + '">' + (l.statut === 'verifie' ? 'Vérifié' + (l.par ? ' par ' + esc(l.par) : '') : 'À vérifier') + '</span></td><td><div class="row">' +
          (l.statut !== 'verifie' ? '<button class="sm" data-a="lienVerifier" data-v="' + esc(l.piece + ':' + l.meuble + ':' + l.qte) + '">Vérifié, notice en main</button>' : '') + '<button class="sec sm" data-a="lienRetirer" data-v="' + esc(l.piece + ':' + l.meuble) + '">Retirer</button></div></td></tr>';
      }).join('') + '</table></div>' : '<p class="mut">Aucune pièce associée pour l\'instant.</p>') +
      '<h3 style="margin-top:1rem">Associer une pièce</h3><div class="champs"><label>Référence de la pièce<input id="ln_piece" data-i="lienNeufChamp" data-k="piece" value="' + esc(f.lienNeuf.piece) + '" inputmode="numeric" autocomplete="off"></label>' +
      '<label>Quantité par meuble<input id="ln_qte" data-i="lienNeufChamp" data-k="qte" value="' + esc(f.lienNeuf.qte) + '" inputmode="numeric"></label>' +
      '<label>Source (ex. notice page 3)<input id="ln_source" data-i="lienNeufChamp" data-k="source" value="' + esc(f.lienNeuf.source) + '"></label></div>' +
      (f.lienNeuf.piece && P(f.lienNeuf.piece.replace(/[\s.]/g, '')) ? '<p class="small mut">' + esc(nomPiece(P(f.lienNeuf.piece.replace(/[\s.]/g, '')))) + ' ' + esc(dimPiece(P(f.lienNeuf.piece.replace(/[\s.]/g, '')))) + '</p>' : '') +
      '<div class="row" style="margin-top:.6rem"><button data-a="lienCreer">Associer (à vérifier)</button><button class="sec" data-a="meubleSupprimer" data-v="' + esc(m.ref) + '" style="margin-left:auto;color:var(--ko)">Supprimer le meuble</button></div>' +
      '<p class="small mut">Un lien « à vérifier » reste invisible sur la borne. Il devient visible quand un collaborateur le valide, notice en main.</p></div>';
  }
  f.meubleNeuf = f.meubleNeuf || { ref: '', nom: '' };
  return '<div class="card"><h3>Nouveau meuble</h3><div class="champs"><label>Référence article<input id="mn_ref" data-i="meubleNeufChamp" data-k="ref" value="' + esc(f.meubleNeuf.ref) + '" placeholder="ex. 702.145.72" inputmode="decimal" autocomplete="off"></label>' +
    '<label>Nom<input id="mn_nom" data-i="meubleNeufChamp" data-k="nom" value="' + esc(f.meubleNeuf.nom) + '" placeholder="ex. Armoire 2 portes" autocomplete="off"></label></div><button data-a="meubleCreer" style="margin-top:.6rem">Créer le meuble</button></div>' +
    '<div class="card"><h3>Meubles (' + S.meubles.length + ')</h3>' + (S.meubles.length ? '<div class="tablewrap"><table><tr><th>Meuble</th><th>Référence</th><th>Pièces</th><th>Vérifiées</th><th></th></tr>' + S.meubles.map(x => {
      const l = S.liens.filter(y => y.meuble === x.ref);
      return '<tr><td><b>' + esc(x.nom) + '</b></td><td>' + esc(x.ref) + '</td><td>' + l.length + '</td><td>' + l.filter(y => y.statut === 'verifie').length + '</td><td><button class="sm" data-a="meubleOuvrir" data-v="' + esc(x.ref) + '">Ouvrir</button></td></tr>';
    }).join('') + '</table></div>' : '<p class="mut">Aucun meuble. Sans lien pièce-meuble vérifié, la borne propose seulement la recherche par pièce.</p>') + '</div>';
}

// ---------- Qualité des données
function vueDonnees() {
  const A_ = S.pieces.filter(p => p.actif !== false), carte = Leds.carte(), parPlace = {};
  for (const p of A_) for (const pl of p.pl) (parPlace[pl] = parPlace[pl] || []).push(p.ref);
  const listes = [
    ['Référence à vérifier', A_.filter(p => p.av), p => p.ref + (p.rem ? ' — ' + p.rem : '')],
    ['Sans désignation', A_.filter(p => !p.d), p => p.ref],
    ['Sans place', A_.filter(p => !p.pl.length), p => p.ref],
    ['Jamais comptées', A_.filter(p => p.cpt == null), p => p.ref],
    ['Sans image ni photo', A_.filter(p => !srcImage(p)), p => p.ref]
  ];
  if (Leds.configure()) listes.push(['Place sans LED', A_.filter(p => p.pl.some(x => !carte[x])), p => p.ref + ' (' + p.pl.filter(x => !carte[x]).join(', ') + ')']);
  const partagees = Object.entries(parPlace).filter(x => x[1].length > 1).sort((a, b) => triPlace(a[0], b[0]));
  let h = '<div class="card"><h2>Qualité des données</h2><div class="kpis"><div class="kpi"><b>' + A_.length + '</b><span>références actives</span></div>' +
    listes.map(l => '<div class="kpi"><b>' + l[1].length + '</b><span>' + esc(l[0].toLowerCase()) + '</span></div>').join('') + '<div class="kpi"><b>' + partagees.length + '</b><span>places partagées</span></div></div>' +
    '<div class="row" style="margin-top:1rem"><button class="sec" data-a="exportStock">Exporter le stock (CSV)</button></div></div><div class="cols">';
  for (const l of listes) if (l[1].length) h += '<div class="card"><h3>' + esc(l[0]) + ' (' + l[1].length + ')</h3>' + l[1].slice(0, 60).map(p => '<button class="chip" data-a="fiche" data-v="' + esc(p.ref) + '" style="margin:.15rem;white-space:normal;text-align:left">' + esc(l[2](p)) + '</button>').join('') + (l[1].length > 60 ? '<p class="small mut">…et ' + (l[1].length - 60) + ' autres.</p>' : '') + '</div>';
  if (partagees.length) h += '<div class="card"><h3>Places partagées (' + partagees.length + ')</h3><p class="small mut">Plusieurs références à la même place : la LED désigne le bac, pas la pièce.</p><table>' + partagees.map(x => '<tr><td><b>' + esc(x[0]) + '</b></td><td>' + x[1].map(esc).join(' + ') + '</td></tr>').join('') + '</table></div>';
  return h + '</div>';
}

// ---------- Historique
function vueHistorique() {
  const f = S.poste, l = f.histLignes;
  let h = '<div class="card"><div class="row entre"><span class="toggle"><button class="' + (f.hist === 'mouvements' ? 'on' : '') + '" data-a="histType" data-v="mouvements">Mouvements de stock</button><button class="' + (f.hist === 'journal' ? 'on' : '') + '" data-a="histType" data-v="journal">Journal des actions</button></span><button class="sec sm" data-a="histCharger">Actualiser</button></div><div style="margin-top:.8rem">';
  if (f.hist === 'mouvements') h += tableMouvements(l, false);
  else if (!l) h += '<p class="mut">Chargement…</p>';
  else h += '<div class="tablewrap"><table><tr><th>Date</th><th>Action</th><th>Détail</th><th></th><th>Par</th></tr>' + l.map(j => '<tr><td>' + dateHeure(j.t) + '</td><td>' + esc(j.action) + '</td><td>' + esc(j.detail) + '</td><td><span class="tag ' + (j.ok ? 'ok' : 'ko') + '">' + (j.ok ? 'fait' : 'refusé') + '</span></td><td>' + esc(j.auteur) + '</td></tr>').join('') + '</table></div>';
  return h + '</div></div>';
}

// ---------- Réglages (responsable)
const REGLAGES = [['magasin', 'Nom affiché sur la borne', 'texte'], ['qte_max', 'Quantité maximale par pièce et par demande', 'nombre'], ['seuil_defaut', 'Seuil de sécurité par défaut (en dessous : « à vérifier »)', 'nombre'],
  ['expire_h', 'Une demande non traitée expire après (heures)', 'nombre'], ['inactivite_s', 'Remise à zéro de la borne après inactivité (secondes)', 'nombre'], ['ticket_longueur', 'Longueur maximale du numéro de ticket', 'nombre'],
  ['ticket_lettres', 'Le numéro de ticket peut contenir des lettres', 'bool'], ['cloture_proposee', 'Proposer au client de libérer sa place quand tout est indisponible', 'bool'],
  ['led_duree_s', 'Durée d\'allumage d\'une LED (secondes)', 'nombre'], ['led_couleur', 'Couleur des LED hors demande (hexadécimal, ex. 00FF00)', 'texte'],
  ['delai_reappro_j', 'Délai de réapprovisionnement (jours)', 'nombre'], ['marge', 'Marge de sécurité du réapprovisionnement (ex. 1,5)', 'texte'], ['url_commande', 'Adresse de commande en ligne affichée au client', 'texte'],
  ['pays', 'Pays de la borne, pour les pièces électriques : EU (France, Europe), UK, US, AU, JP, KR, CN ou IN', 'texte']];
function vueReglages() {
  const f = S.poste;
  if (!f.regl) { f.regl = {}; for (const r of REGLAGES) f.regl[r[0]] = param(r[0], r[2] === 'bool' ? true : ''); if (!f.regl.pays) f.regl.pays = 'EU'; f.regl.collaborateurs = (Array.isArray(param('collaborateurs', [])) ? param('collaborateurs', []) : []).join('\n'); }
  f.codes = f.codes || { poste: '', borne: '', admin: '' };
  let h = '<div class="card"><h2>Réglages</h2><div class="champs">' + REGLAGES.filter(r => r[2] !== 'bool').map(r => '<label>' + esc(r[1]) + '<input id="rg_' + r[0] + '" data-i="reglChamp" data-k="' + r[0] + '" value="' + esc(String(f.regl[r[0]] == null ? '' : f.regl[r[0]]).replace(r[0] === 'marge' ? '.' : '\u0000', ',')) + '"' + (r[2] === 'nombre' ? ' inputmode="numeric"' : '') + ' autocomplete="off"></label>').join('') + '</div>' +
    '<div style="margin-top:.8rem">' + REGLAGES.filter(r => r[2] === 'bool').map(r => '<label class="ligne" style="margin:.4rem 0"><input type="checkbox" id="rg_' + r[0] + '" data-i="reglChamp" data-k="' + r[0] + '"' + (f.regl[r[0]] !== false ? ' checked' : '') + '> ' + esc(r[1]) + '</label>').join('') + '</div>' +
    '<label style="margin-top:.8rem">Collaborateurs (un prénom par ligne) : sert à signer les mouvements de stock<textarea id="rg_collab" data-i="reglChamp" data-k="collaborateurs" rows="5">' + esc(f.regl.collaborateurs) + '</textarea></label>' +
    '<button data-a="reglEnregistrer" style="margin-top:.8rem">Enregistrer les réglages</button></div>';
  h += '<div class="card"><h3>Codes d\'accès</h3><p class="small mut">Changer un code déconnecte les appareils qui utilisaient l\'ancien.</p><div class="champs">' +
    [['poste', 'Nouveau code collaborateur (6 caractères ou plus)'], ['borne', 'Nouveau code borne (8 caractères ou plus)'], ['admin', 'Nouveau code responsable (8 caractères ou plus)']].map(c =>
      '<div><label>' + c[1] + '<input id="cd_' + c[0] + '" data-i="codeChamp" data-k="' + c[0] + '" value="' + esc(f.codes[c[0]]) + '" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button class="sec sm" data-a="codeChanger" data-v="' + c[0] + '" style="margin-top:.4rem">Changer</button></div>').join('') + '</div></div>';
  h += '<div class="card"><h3>Sauvegarde</h3><p class="small mut">L\'offre gratuite de Supabase ne fait pas de sauvegarde automatique. Téléchargez ce fichier régulièrement : il contient les références, les places, le stock, les LED, les meubles et les 5 000 derniers mouvements. Les photos n\'y sont pas.</p><button class="sec" data-a="sauvegarde">Télécharger la sauvegarde</button>' +
    '<p class="small mut" style="margin-top:1rem">Version du site : ' + VERSION + '</p></div>';
  h += vueRestauration();
  return h;
}

// Restauration d'une sauvegarde : choix du fichier, aperçu des changements, confirmation
function apercuRestauration(d) {
  const sauv = {}; for (const p of d.pieces) sauv[p.ref] = p;
  const base = S.pieces;
  return {
    date: String(d.date || '').slice(0, 10), nb: d.pieces.length,
    stocks: base.filter(p => sauv[p.ref] && (sauv[p.ref].qte == null ? null : sauv[p.ref].qte) !== (p.q == null ? null : p.q)).map(p => ({ ref: p.ref, avant: p.q, apres: sauv[p.ref].qte })),
    recreees: d.pieces.filter(p => !P(p.ref)).map(p => p.ref),
    absentes: base.filter(p => !sauv[p.ref]).map(p => p.ref)
  };
}
function vueRestauration() {
  const r = S.poste.resto;
  let h = '<div class="card"><h3>Restaurer une sauvegarde</h3><p class="small mut">Remet les références, le stock, les places, les LED, les meubles et les réglages dans l\'état du fichier choisi. Les photos et l\'historique sont conservés. Une copie de l\'état actuel est téléchargée juste avant.</p>' +
    '<input type="file" id="fichier_sauvegarde" accept=".json,application/json" style="max-width:320px">';
  if (r && r.erreur) h += '<div class="msg ko">' + esc(r.erreur) + '</div>';
  if (r && r.apercu) {
    const a = r.apercu;
    h += '<div class="msg info" style="margin-top:.8rem"><b>Sauvegarde du ' + esc(a.date || '?') + '</b> : ' + a.nb + ' références.</div><table>' +
      '<tr><td>Stocks qui vont changer</td><td><b>' + a.stocks.length + '</b></td><td class="small">' + a.stocks.slice(0, 12).map(x => esc(x.ref) + ' : ' + (x.avant == null ? '?' : x.avant) + ' → ' + (x.apres == null ? '?' : x.apres)).join(', ') + (a.stocks.length > 12 ? '…' : '') + '</td></tr>' +
      '<tr><td>Références recréées (absentes aujourd\'hui)</td><td><b>' + a.recreees.length + '</b></td><td class="small">' + a.recreees.slice(0, 20).map(esc).join(', ') + '</td></tr>' +
      '<tr><td>Références créées depuis la sauvegarde</td><td><b>' + a.absentes.length + '</b></td><td class="small">' + a.absentes.slice(0, 20).map(esc).join(', ') + '</td></tr></table>' +
      (a.absentes.length ? '<label class="ligne" style="margin:.8rem 0"><input type="checkbox" id="resto_suppr" data-i="restoSuppr"' + (r.supprimer ? ' checked' : '') + '> Supprimer aussi ces ' + a.absentes.length + ' références créées depuis la sauvegarde (avec leurs photos)</label>' : '') +
      '<div class="row" style="margin-top:.8rem"><button class="ko" data-a="restoLancer">Restaurer cette sauvegarde</button><button class="sec" data-a="restoAnnuler">Annuler</button></div>';
  }
  return h + '</div>';
}

// ---------- Actions
Object.assign(A, {
  restoSuppr(v) { S.poste.resto.supprimer = !!v; },
  restoAnnuler() { S.poste.resto = null; },
  restoLancer() {
    const r = S.poste.resto; if (!r || !r.donnees) return;
    demanderConfirmation('Restaurer la sauvegarde du ' + (r.apercu.date || '?') + ' ?', esc(r.apercu.stocks.length + ' stocks vont changer.' + (r.supprimer ? ' ' + r.apercu.absentes.length + ' références seront supprimées.' : '')) + '<br>Une copie de l\'état actuel est téléchargée avant.', async () => {
      const avant = await api('vis_export');
      if (!avant.ok) return erreur(avant);
      delete avant.ok; telecharger('avant-restauration-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json', JSON.stringify(avant, null, 1), 'application/json');
      const d = r.donnees;
      const j = await api('vis_restaurer', { donnees: { date: d.date, pieces: d.pieces, places: d.places, controleurs: d.controleurs, leds: d.leds, meubles: d.meubles, liens: d.liens, parametres: d.parametres }, supprimer_absentes: !!r.supprimer, auteur: S.auteur });
      if (!j.ok) return erreur(j);
      S.poste.resto = null; S.poste.regl = null; S.poste.ctrls = null;
      await Promise.all([chargerCatalogue(), Leds.charger()]);
      toast('Sauvegarde restaurée : ' + j.stocks + ' stock' + (j.stocks > 1 ? 's' : '') + ' modifié' + (j.stocks > 1 ? 's' : '') + (j.supprimees ? ', ' + j.supprimees + ' référence' + (j.supprimees > 1 ? 's' : '') + ' supprimée' + (j.supprimees > 1 ? 's' : '') : '') + '.', 'ok');
    }, { oui: 'Restaurer', danger: true });
  },
  async onglet(v) {
    const f = S.poste; f.onglet = v; f.fiche = null; window.scrollTo(0, 0);
    if (v === 'historique') await A.histCharger();
    if (v === 'pilotage') await A.statsCharger();
    if (v === 'mural') await Leds.charger();
    if (v === 'reglages') { f.regl = null; f.resto = null; }
  },
  verrouiller() { demanderConfirmation('Verrouiller ce poste ?', 'Il faudra ressaisir le code pour revenir.', async () => { await api('vis_deconnexion'); deconnecter(''); }, { oui: 'Verrouiller' }); },
  async ledDemande(v) { const [ref, couleur] = v.split(':'); const p = P(ref); if (!p || !p.pl.length) { toast('Cette référence n\'a pas de place enregistrée.', 'ko'); return; } await Leds.allumer(p.pl, couleur); },
  async ligne(v) {
    const [id, action] = v.split(':');
    const d = S.demandes.find(x => x.lignes.some(l => String(l.id) === id)), l = d && d.lignes.find(x => String(x.id) === id);
    const j = await apiSure('vis_ligne', { ligne: +id, action, auteur: S.auteur });
    if (!j.ok) erreur(j);
    else if (l && P(l.ref)) await Leds.eteindre(P(l.ref).pl);
    await rafraichirTout();
  },
  async demandeClore(v) { const [id, etat] = v.split(':'); const j = await apiSure('vis_demande_clore', { id: +id, etat, auteur: S.auteur }); if (!j.ok) erreur(j); await rafraichirTout(); },
  demandeAnnuler(id) {
    demanderConfirmation('Annuler cette demande ?', 'Les pièces réservées redeviennent disponibles.', async () => { const j = await apiSure('vis_demande_clore', { id: +id, etat: 'annulee', auteur: S.auteur }); if (!j.ok) erreur(j); await rafraichirTout(); }, { oui: 'Annuler la demande', non: 'Retour', danger: true });
  },
  async ticketCloture(v) { const [id, resultat] = v.split(':'); const j = await apiSure('vis_ticket_cloture', { id: +id, resultat, auteur: S.auteur }); if (!j.ok) erreur(j); await rafraichirDemandes(); },

  stockQ(v) { S.poste.q = v; },
  async stockDelta(v) { const [ref, d] = v.split(':'); const j = await apiSure('vis_stock', { ref, delta: +d, auteur: S.auteur, motif: +d > 0 ? 'Ajout manuel' : 'Retrait manuel' }); if (!j.ok) return erreur(j); await chargerCatalogue(); },
  stockArrivage(ref) {
    demanderNombre('Arrivage — ' + ref, 'Quantité reçue, ajoutée au stock :', async n => { if (!n) return; const j = await apiSure('vis_stock', { ref, delta: n, auteur: S.auteur, motif: 'Arrivage' }); if (!j.ok) return erreur(j); toast('Stock ' + ref + ' : ' + j.qte, 'ok'); await chargerCatalogue(); });
  },
  stockCompter(ref) {
    const p = P(ref);
    demanderNombre('Comptage — ' + ref, esc(p ? nomPiece(p) + ' ' + dimPiece(p) : '') + (p && p.pl.length ? '<br>Place <b>' + esc(p.pl.join(' + ')) + '</b>' : '') + '<br>Quantité réellement présente dans le bac :',
      async n => { const j = await apiSure('vis_stock', { ref, compte: n, auteur: S.auteur }); if (!j.ok) return erreur(j); toast('Stock ' + ref + ' : ' + j.qte, 'ok'); await chargerCatalogue(); });
  },
  stockVide(ref) {
    demanderConfirmation('Bac vide — ' + ref, 'Le stock passe à zéro confirmé : la borne répondra « indisponible ».', async () => { const j = await apiSure('vis_stock', { ref, compte: 0, auteur: S.auteur }); if (!j.ok) return erreur(j); await chargerCatalogue(); }, { oui: 'Confirmer le bac vide', danger: true });
  },

  fiche(ref) { ouvrirFiche(ref); },
  ficheFermer() { S.poste.fiche = null; },
  ficheChamp(v, el) { S.poste.ficheForm[el.dataset.k] = v; },
  ficheLienChamp(v, el) { S.poste.ficheLien[el.dataset.k] = v; },
  ficheLire() { const f = S.poste.ficheForm, lu = lireDesignation(f.designation); let n = 0; for (const k of ['famille', 'filetage', 'diametre', 'longueur', 'matiere']) if (lu[k] && !f[k]) { f[k] = lu[k]; n++; } toast(n ? n + ' champ' + (n > 1 ? 's' : '') + ' rempli' + (n > 1 ? 's' : '') + '. Vérifiez puis enregistrez.' : 'Rien à ajouter : les champs sont déjà remplis ou la désignation n\'est pas reconnue.', n ? 'ok' : ''); },
  async ficheEnregistrer() {
    const f = S.poste.ficheForm, ref = S.poste.fiche;
    const j = await api('vis_piece', { ref, designation: f.designation, famille: f.famille, filetage: f.filetage, diametre: f.diametre.trim(), longueur: f.longueur.trim(), matiere: f.matiere,
      places: f.places.split(/[,;+]/).map(x => x.trim()).filter(Boolean), seuil: f.seuil.trim(), remarque: f.remarque, a_verifier: f.a_verifier, actif: f.actif, remplacee_par: f.remplacee_par, auteur: S.auteur });
    if (!j.ok) return erreur(j);
    await chargerCatalogue(); ouvrirFiche(ref);
    toast(j.partagees && j.partagees.length ? 'Enregistré. Attention : place ' + j.partagees.map(x => x.place + ' déjà utilisée par ' + x.ref).join(', ') : 'Enregistré.', j.partagees && j.partagees.length ? 'ko' : 'ok');
  },
  ficheSupprimer() {
    const ref = S.poste.fiche;
    demanderConfirmation('Supprimer ' + ref + ' ?', 'La référence, sa photo et ses liens sont supprimés définitivement. Pour la masquer sans la perdre, décochez plutôt « Visible sur la borne ».', async () => {
      const j = await api('vis_piece_supprimer', { ref, auteur: S.auteur }); if (!j.ok) return erreur(j); S.poste.fiche = null; await chargerCatalogue(); toast('Référence supprimée.', 'ok');
    }, { oui: 'Supprimer définitivement', danger: true });
  },
  async photoRetirer() { const ref = S.poste.fiche; const j = await api('vis_photo', { ref, data: null }); if (!j.ok) return erreur(j); delete Photos.cache[ref]; await chargerCatalogue(); },
  async lienAjouter() { const l = S.poste.ficheLien; if (!l.meuble) { toast('Choisissez un meuble.', 'ko'); return; } const j = await api('vis_lien', { piece: S.poste.fiche, meuble: l.meuble, qte: l.qte, auteur: S.auteur }); if (!j.ok) return erreur(j); S.poste.ficheLien = { meuble: '', qte: '1' }; await chargerCatalogue(); },
  async lienVerifier(v) { const [piece, meuble, qte] = v.split(':'); if (!S.auteur && (param('collaborateurs', []) || []).length) { toast('Choisissez d\'abord votre prénom en haut à droite.', 'ko'); return; } const j = await api('vis_lien', { piece, meuble, qte, statut: 'verifie', auteur: S.auteur }); if (!j.ok) return erreur(j); await chargerCatalogue(); },
  async lienRetirer(v) { const [piece, meuble] = v.split(':'); const j = await api('vis_lien', { piece, meuble, supprimer: true }); if (!j.ok) return erreur(j); await chargerCatalogue(); },

  invZone(v) { S.poste.invZone = v; },

  neufChamp(v, el) { S.poste.neuf[el.dataset.k] = v; S.poste.neuf.msg = null; },
  async neufCreer() {
    const n = S.poste.neuf, ref = String(n.ref || '').replace(/[\s.]/g, ''), lu = lireDesignation(n.designation);
    if (!/^\d{5,10}$/.test(ref)) { n.msg = ['ko', 'Référence invalide : 5 à 10 chiffres.']; return; }
    if (n.qte && !/^\d+$/.test(String(n.qte).trim())) { n.msg = ['ko', 'Quantité invalide.']; return; }
    const j = await api('vis_piece', { ref, nouveau: true, designation: n.designation || '', famille: lu.famille || '', filetage: lu.filetage || '', diametre: lu.diametre || '', longueur: lu.longueur || '', matiere: lu.matiere || '', places: n.place ? [n.place] : [], auteur: S.auteur });
    if (!j.ok) { n.msg = ['ko', j.msg || 'Création impossible.']; return; }
    if (n.qte) await apiSure('vis_stock', { ref, compte: +String(n.qte).trim(), auteur: S.auteur, motif: 'Création' });
    await chargerCatalogue();
    S.poste.neuf = { msg: [j.partagees && j.partagees.length ? 'warn' : 'ok', 'Référence ' + ref + ' créée.' + (j.partagees && j.partagees.length ? ' Attention : place ' + j.partagees[0].place + ' déjà utilisée par ' + j.partagees[0].ref + '.' : '')] };
  },
  impTexte(v) { S.poste.csv = v; },
  impMode(v) { S.poste.impMode = v; },
  impControler() { const z = $('#csv'); if (z) S.poste.csv = z.value; S.poste.imp = controlerImport(S.poste.csv); if (!S.poste.imp.length) toast('Rien à contrôler : collez des lignes ou choisissez un fichier.', 'ko'); },
  impAnnuler() { S.poste.imp = null; },
  async impImporter() {
    const lignes = S.poste.imp.filter(l => l.statut !== 'ko').map(l => Object.assign({ ref: l.ref, place: l.place, designation: l.designation, qte: l.qte }, lireDesignation(l.designation)));
    let cree = 0, maj = 0, err = 0;
    for (let i = 0; i < lignes.length; i += 500) {
      const j = await apiSure('vis_importer', { lignes: lignes.slice(i, i + 500), mode: S.poste.impMode, auteur: S.auteur });
      if (!j.ok) { erreur(j); break; }
      cree += j.creees; maj += j.maj; err += j.erreurs;
    }
    await chargerCatalogue(); S.poste.imp = null; S.poste.csv = '';
    toast(cree + ' créée' + (cree > 1 ? 's' : '') + ', ' + maj + ' mise' + (maj > 1 ? 's' : '') + ' à jour' + (err ? ', ' + err + ' refusée' + (err > 1 ? 's' : '') : '') + '.', 'ok');
  },

  meubleNeufChamp(v, el) { S.poste.meubleNeuf[el.dataset.k] = v; },
  async meubleCreer() { const m = S.poste.meubleNeuf; const j = await api('vis_meuble', { ref: m.ref, nom: m.nom }); if (!j.ok) return erreur(j); S.poste.meubleNeuf = { ref: '', nom: '' }; await chargerCatalogue(); S.poste.meuble = j.ref; },
  meubleOuvrir(v) { S.poste.meuble = v || null; S.poste.lienNeuf = null; },
  meubleSupprimer(ref) { demanderConfirmation('Supprimer ce meuble ?', 'Ses liens avec les pièces sont supprimés.', async () => { const j = await api('vis_meuble', { ref, supprimer: true }); if (!j.ok) return erreur(j); S.poste.meuble = null; await chargerCatalogue(); }, { oui: 'Supprimer', danger: true }); },
  lienNeufChamp(v, el) { S.poste.lienNeuf[el.dataset.k] = v; },
  async lienCreer() { const l = S.poste.lienNeuf; const j = await api('vis_lien', { piece: l.piece, meuble: S.poste.meuble, qte: l.qte, source: l.source, auteur: S.auteur }); if (!j.ok) return erreur(j); S.poste.lienNeuf = null; await chargerCatalogue(); },

  histType(v) { S.poste.hist = v; return A.histCharger(); },
  async histCharger() { S.poste.histLignes = null; const j = await api('vis_historique', { type: S.poste.hist, limite: 300 }); if (j.ok) S.poste.histLignes = j.lignes; else { S.poste.histLignes = []; erreur(j); } },

  exportStock() {
    telecharger('stock-visserie-' + new Date().toISOString().slice(0, 10) + '.csv', csv([['reference', 'designation', 'famille', 'places', 'stock', 'reserve', 'dernier_comptage', 'etat_borne', 'a_verifier', 'remarque']].concat(
      S.pieces.map(p => [p.ref, p.d, p.f, p.pl.join(' + '), p.q == null ? '' : p.q, p.res || 0, p.cpt ? new Date(p.cpt * 1000).toISOString().slice(0, 10) : '', p.actif === false ? 'désactivée' : (ETAT[p.etat] || ['', ''])[1], p.av ? 'oui' : '', p.rem || '']))), 'text/csv;charset=utf-8');
  },

  reglChamp(v, el) { S.poste.regl[el.dataset.k] = v; },
  async reglEnregistrer() {
    const r = S.poste.regl, params = {};
    for (const d of REGLAGES) {
      let v = r[d[0]];
      if (d[2] === 'nombre') { v = parseInt(String(v).trim(), 10); if (!(v >= 0)) { toast('Valeur invalide : ' + d[1], 'ko'); return; } }
      else if (d[0] === 'marge') { v = parseFloat(String(v).replace(',', '.')); if (!(v > 0)) { toast('Marge invalide.', 'ko'); return; } }
      else if (d[0] === 'led_couleur') { v = String(v).trim().replace('#', '').toUpperCase(); if (!/^[0-9A-F]{6}$/.test(v)) { toast('Couleur invalide : 6 caractères hexadécimaux.', 'ko'); return; } }
      else if (d[0] === 'pays') { v = String(v).trim().toUpperCase() || 'EU'; if (!['EU', 'UK', 'US', 'AU', 'JP', 'KR', 'CN', 'IN'].includes(v)) { toast('Pays invalide : EU, UK, US, AU, JP, KR, CN ou IN.', 'ko'); return; } }
      else if (d[2] === 'bool') v = v !== false;
      else v = String(v).trim();
      params[d[0]] = v;
    }
    params.collaborateurs = String(r.collaborateurs || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 80);
    const j = await api('vis_parametres_enregistrer', { params, auteur: S.auteur });
    if (!j.ok) return erreur(j);
    await chargerCatalogue(); S.poste.regl = null; toast('Réglages enregistrés.', 'ok');
  },
  codeChamp(v, el) { S.poste.codes[el.dataset.k] = v; },
  async codeChanger(role) {
    const code = S.poste.codes[role];
    const j = await api('vis_codes', { role, code, auteur: S.auteur });
    if (!j.ok) return erreur(j);
    S.poste.codes[role] = '';
    toast('Code modifié. Les autres appareils de ce type devront saisir le nouveau code.', 'ok');
  },
  async sauvegarde() { const j = await api('vis_export'); if (!j.ok) return erreur(j); delete j.ok; telecharger('sauvegarde-visserie-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(j, null, 1), 'application/json'); }
});

// ---------- Fichiers choisis : photo d'une pièce, fichier d'import
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'fichier_csv' && el.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { S.poste.csv = String(fr.result); S.poste.imp = controlerImport(S.poste.csv); rendre(); };
    fr.onerror = () => toast('Lecture du fichier impossible.', 'ko');
    fr.readAsText(el.files[0]);
  }
  if (el.id === 'photo_input' && el.files[0]) envoyerPhoto(el.files[0], S.poste.fiche);
  if (el.id === 'fichier_sauvegarde' && el.files[0]) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const d = JSON.parse(String(fr.result));
        if (!d || !Array.isArray(d.pieces) || !d.pieces.length || !d.pieces.every(p => p && /^\d{5,10}$/.test(String(p.ref)))) throw new Error('format');
        S.poste.resto = { donnees: d, apercu: apercuRestauration(d), supprimer: false };
      } catch (err) { S.poste.resto = { erreur: 'Ce fichier n\'est pas une sauvegarde du site (fichier « sauvegarde-visserie-….json » attendu).' }; }
      rendre();
    };
    fr.onerror = () => { S.poste.resto = { erreur: 'Lecture du fichier impossible.' }; rendre(); };
    fr.readAsText(el.files[0]);
  }
});
// La photo est réduite sur la tablette avant l'envoi (640 px, environ 40 Ko)
function reduireImage(fichier) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fichier), im = new Image();
    im.onload = () => {
      try {
        const k = Math.min(1, 640 / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        let d = c.toDataURL('image/webp', 0.8);
        if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.8);
        resolve(d);
      } catch (err) { reject(err); } finally { URL.revokeObjectURL(url); }
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image illisible')); };
    im.src = url;
  });
}
async function envoyerPhoto(fichier, ref) {
  S.occupe++; rendre();
  try {
    const data = await reduireImage(fichier);
    const j = await api('vis_photo', { ref, data });
    if (!j.ok) return erreur(j);
    await chargerCatalogue();
    if (P(ref)) { Photos.cache[ref] = { ph: P(ref).ph, data }; Photos.ecrire(ref, Photos.cache[ref]); }
    toast('Photo enregistrée.', 'ok');
  } catch (e) { toast('Photo refusée : ' + e.message, 'ko'); }
  finally { S.occupe = Math.max(0, S.occupe - 1); rendre(); }
}
