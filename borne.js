'use strict';
/* =====================================================================
   BORNE CLIENT : ticket → recherche → fiche → sélection → résultat
   ===================================================================== */
const TXT = {
  fr: {
    bonjour: 'Bonjour. Saisissez le numéro de votre ticket', ticketAide: 'Il est imprimé sur le ticket pris à la borne d\'accueil.',
    sansTicket: 'Je n\'ai pas de ticket', effacer: 'Effacer', valider: 'Valider',
    ticket: 'Ticket', consultation: 'Sans ticket : prenez un ticket à la borne d\'accueil pour être servi',
    selection: 'Ma sélection', terminer: 'Terminer', quelle: 'Quelle pièce cherchez-vous ?',
    chercher: 'Numéro de pièce (ex. 100136), type (vis, tourillon…) ou meuble', toutes: 'Toutes',
    numAide: 'Le numéro de pièce à 6 chiffres figure dans la notice de montage, à côté du dessin de la pièce.',
    meubles: 'Meubles', piecesDe: 'Pièces du meuble', retirerFiltre: 'Retirer le filtre',
    aucune: 'Aucune pièce trouvée pour', verifNotice: 'Vérifiez le numéro dans votre notice, ou demandez à un collaborateur.',
    pasTrouve: 'Je ne trouve pas ma pièce : voir un collaborateur', pieces: 'pièce(s)', affiner: 'Affinez la recherche pour voir la suite.',
    retour: '← Retour aux résultats', photo: 'Photo', rendu: 'Rendu', dessin: 'Dessin IKEA',
    numPiece: 'N° de pièce', designation: 'Désignation IKEA', filetage: 'Filetage', dimensions: 'Diamètre × longueur', matiere: 'Matière / finition',
    ajouter: 'C\'est ma pièce : l\'ajouter', majSel: 'Mettre à jour ma sélection', max: 'Maximum {n} par pièce',
    attention: 'Attention : {n} pièces se ressemblent dans cette famille', comparer: 'Comparez le diamètre et la longueur avec votre pièce ou votre notice avant de valider.',
    affichee: 'affichée', voir: 'Voir', longueur: 'Longueur', diametre: 'Diamètre', finition: 'Finition',
    remplacee: 'Cette pièce est remplacée par la pièce', selVide: 'Votre sélection est vide', chercherPiece: 'Chercher une pièce',
    retirer: 'Retirer', autre: 'Ajouter une autre pièce', verifier: 'Vérifier la disponibilité',
    dispo: 'Disponible', indispo: 'Indisponible', aVerifier: 'À vérifier par un collaborateur',
    transmise: 'Votre demande est transmise.', gardez: 'Gardez votre ticket {t} : vos pièces seront prêtes quand votre numéro sera appelé.',
    prenezTicket: 'Prenez un ticket à la borne d\'accueil pour être appelé.',
    partieIndispo: 'Une partie de votre sélection est indisponible en magasin. Vous pouvez la commander sur ikea.com, rubrique « Pièces détachées ».',
    toutIndispo: 'Ces pièces ne sont pas disponibles dans ce magasin aujourd\'hui.', commander: 'Vous pouvez les commander sur ikea.com, rubrique « Pièces détachées » :',
    liberer: 'Souhaitez-vous libérer votre place dans la file ?', libererTxt: 'Votre ticket {t} sera annulé. Vérifiez que c\'est bien le numéro imprimé sur votre ticket.',
    oui: 'Oui, annuler mon ticket {t}', non: 'Non, je préfère voir un collaborateur',
    libere: 'C\'est noté : votre ticket {t} va être annulé. Merci de votre visite.', reste: 'Vous restez dans la file. Un collaborateur vous recevra à l\'appel de votre ticket.',
    aide: 'Un collaborateur va vous aider.', aideTxt: 'Votre recherche lui est transmise.',
    dejaEnCours: 'Une demande est déjà en cours pour ce ticket. Attendez votre appel.',
    horsLigne: 'Connexion momentanément indisponible. Adressez-vous à un collaborateur.',
    toujoursLa: 'Êtes-vous toujours là ?', finDans: 'La borne se remet à zéro dans {n} secondes.', continuer: 'Je continue',
    ticketCourt: 'Saisissez le numéro de votre ticket.', gardezCourt: 'Gardez votre ticket {t}.'
  },
  en: {
    bonjour: 'Hello. Enter your ticket number', ticketAide: 'It is printed on the ticket from the welcome kiosk.',
    sansTicket: 'I don\'t have a ticket', effacer: 'Delete', valider: 'OK',
    ticket: 'Ticket', consultation: 'No ticket: take a ticket at the welcome kiosk to be served',
    selection: 'My selection', terminer: 'Finish', quelle: 'Which part are you looking for?',
    chercher: 'Part number (e.g. 100136), type (screw, dowel…) or furniture', toutes: 'All',
    numAide: 'The 6-digit part number is in the assembly instructions, next to the drawing of the part.',
    meubles: 'Furniture', piecesDe: 'Parts for', retirerFiltre: 'Remove filter',
    aucune: 'No part found for', verifNotice: 'Check the number in your instructions, or ask a co-worker.',
    pasTrouve: 'I can\'t find my part: see a co-worker', pieces: 'part(s)', affiner: 'Refine your search to see more.',
    retour: '← Back to results', photo: 'Photo', rendu: 'Rendering', dessin: 'IKEA drawing',
    numPiece: 'Part number', designation: 'IKEA description', filetage: 'Thread', dimensions: 'Diameter × length', matiere: 'Material / finish',
    ajouter: 'This is my part: add it', majSel: 'Update my selection', max: 'Maximum {n} per part',
    attention: 'Careful: {n} parts look alike in this family', comparer: 'Compare diameter and length with your part or your instructions before confirming.',
    affichee: 'shown', voir: 'View', longueur: 'Length', diametre: 'Diameter', finition: 'Finish',
    remplacee: 'This part is replaced by part', selVide: 'Your selection is empty', chercherPiece: 'Search for a part',
    retirer: 'Remove', autre: 'Add another part', verifier: 'Check availability',
    dispo: 'Available', indispo: 'Not available', aVerifier: 'To be checked by a co-worker',
    transmise: 'Your request has been sent.', gardez: 'Keep your ticket {t}: your parts will be ready when your number is called.',
    prenezTicket: 'Take a ticket at the welcome kiosk to be called.',
    partieIndispo: 'Part of your selection is not available in store. You can order it on ikea.com, under "Spare parts".',
    toutIndispo: 'These parts are not available in this store today.', commander: 'You can order them on ikea.com, under "Spare parts":',
    liberer: 'Would you like to leave the queue?', libererTxt: 'Your ticket {t} will be cancelled. Check that it is the number printed on your ticket.',
    oui: 'Yes, cancel my ticket {t}', non: 'No, I would rather see a co-worker',
    libere: 'Noted: your ticket {t} will be cancelled. Thank you for your visit.', reste: 'You stay in the queue. A co-worker will see you when your ticket is called.',
    aide: 'A co-worker will help you.', aideTxt: 'Your search has been passed on.',
    dejaEnCours: 'A request is already in progress for this ticket. Please wait to be called.',
    horsLigne: 'Connection temporarily unavailable. Please ask a co-worker.',
    toujoursLa: 'Are you still there?', finDans: 'The kiosk will reset in {n} seconds.', continuer: 'Continue',
    ticketCourt: 'Enter your ticket number.', gardezCourt: 'Keep your ticket {t}.'
  }
};
const FAM_EN = { 'Tige filetée': 'Threaded pin', 'Tourillon bois': 'Wood dowel', 'Vis Euro': 'Euro screw', 'Vis à bois': 'Wood screw', 'Vis d\'assemblage': 'Assembly screw', 'Vis': 'Screw',
  'Écrou d\'assemblage': 'Assembly nut', 'Écrou frein': 'Lock nut', 'Écrou à griffes': 'Tee nut', 'Écrou': 'Nut', 'Rondelle': 'Washer', 'Douille': 'Sleeve',
  'Boîtier excentrique': 'Cam lock', 'Goujon d\'assemblage': 'Assembly dowel', 'Goujon': 'Dowel', 'Taquet d\'étagère': 'Shelf support', 'Tige de maintien': 'Holding pin',
  'Clé hexagonale': 'Hex key', 'Entretoise': 'Spacer', 'Charnière': 'Hinge', 'Patin': 'Foot pad', 'Support de tube': 'Tube bracket', 'Butées': 'Bumpers', 'Ruban': 'Tape', 'Sachet': 'Bag', 'Pièce': 'Part' };
const MAT_EN = { zingue: 'Zinc-plated steel', noir: 'Black', bois: 'Wood', plastique: 'Natural plastic', blanc: 'White', transparent: 'Transparent', laiton: 'Brass', autre: 'Other' };
function t(k, v) { const l = (S.k && S.k.lang) || 'fr'; let s = (TXT[l] && TXT[l][k]) || TXT.fr[k] || k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; }
const famLang = f => ((S.k && S.k.lang) === 'en' ? (FAM_EN[f] || f) : f);
const matLang = m => ((S.k && S.k.lang) === 'en' ? (MAT_EN[m] || m) : (MAT[m] || m));
const nomBorne = p => famLang(p.f || 'Pièce');

function borneNeuve(lang) {
  return { etape: 0, ticket: null, saisie: '', q: '', fam: '', ref: null, meuble: null, panier: [], vue: 'auto', qteSel: 1, res: null, msg: '', lang: lang || 'fr', alerte: 0 };
}

// ---------- Inactivité : remise à zéro automatique
const Veille = {
  dernier: Date.now(),
  tic() {
    if (S.ecran !== 'borne' || !S.k) return;
    const k = S.k, limite = Math.max(30, Number(param('inactivite_s', 90)) || 90);
    const repos = k.etape === 0 && !k.saisie;
    const ecoule = (Date.now() - Veille.dernier) / 1000;
    if (repos) {
      if (k.alerte) { k.alerte = 0; rendre(); }
      // au repos : on rafraîchit le catalogue de temps en temps, et la page une fois par heure
      if (ecoule > 3600) {       // une fois par heure, au repos : on recharge la page pour prendre la dernière version du site
        Veille.dernier = Date.now();
        fetch(location.href.split('#')[0], { cache: 'no-store' }).then(r => { if (r.ok) location.reload(); }).catch(() => {});
        return;
      }
      if (Date.now() - (Veille.cat || 0) > 60000) { Veille.cat = Date.now(); chargerCatalogue().then(j => { if (j.ok) rendreDoux(); }); }
      return;
    }
    if (ecoule > limite + 15) { S.k = borneNeuve(); Veille.dernier = Date.now(); rendre(); }
    else if (ecoule > limite) { const r = Math.ceil(limite + 15 - ecoule); if (k.alerte !== r) { k.alerte = r; rendre(); } }
    else if (k.alerte) { k.alerte = 0; rendre(); }
  }
};
setInterval(Veille.tic, 1000);

// ---------- Recherche
function chercherPieces(q, fam, actifsSeulement) {
  q = String(q || '').trim().toLowerCase().replace(/\s+/g, ' ');
  let r = S.pieces;
  if (actifsSeulement) r = r.filter(p => p.actif !== false);
  if (fam) r = r.filter(p => p.f === fam);
  if (q) {
    const chiffres = q.replace(/[\s.]/g, '');
    const estNum = /^\d+$/.test(chiffres);
    r = r.filter(p => (estNum && p.ref.includes(chiffres)) ||
      (p.d + ' ' + p.f + ' ' + (FAM_EN[p.f] || '') + ' ' + (MAT[p.m] || '') + ' ' + (MAT_EN[p.m] || '')).toLowerCase().includes(q) ||
      (p.fil || '').toLowerCase() === q);
  }
  return r;
}
function voisins(p) {
  if (!p.f) return [];
  return S.pieces.filter(x => x.f === p.f && x.actif !== false).sort((a, b) => (a.dia || 0) - (b.dia || 0) || (a.lon || 0) - (b.lon || 0) || a.ref.localeCompare(b.ref));
}

// ---------- Vues
VUES.borne = function () {
  const k = S.k; if (!k) return '';
  let h = '<header class="barre"><h1 data-a="sortieBorne">' + esc(param('magasin', 'Visserie SAV')) + '</h1><div class="droite">' +
    '<span class="toggle"><button class="' + (k.lang === 'fr' ? 'on' : '') + '" data-a="langue" data-v="fr">FR</button><button class="' + (k.lang === 'en' ? 'on' : '') + '" data-a="langue" data-v="en">EN</button></span></div></header>';
  if (!S.enLigne) h += '<div class="horsligne">' + esc(t('horsLigne')) + '</div>';
  h += '<main><div class="kiosk">' + '<div class="steps">' + [0, 1, 2, 3].map(i => '<i class="' + (i <= k.etape ? 'on' : '') + '"></i>').join('') + '</div>';
  if (k.etape === 0) h += vueTicket();
  else if (k.etape === 1) h += bandeau() + (k.ref && P(k.ref) ? vueFiche() : vueRecherche());
  else if (k.etape === 2) h += bandeau() + vuePanier();
  else h += vueResultat();
  h += '</div></main>';
  if (k.alerte) h += '<div class="voile"><div class="modale center"><h3>' + esc(t('toujoursLa')) + '</h3><p>' + esc(t('finDans', { n: k.alerte })) + '</p><button class="xl" data-a="continuer">' + esc(t('continuer')) + '</button></div></div>';
  return h;
};
function vueTicket() {
  const k = S.k, lettres = param('ticket_lettres', true) !== false;
  let h = '<div class="card center"><h2>' + esc(t('bonjour')) + '</h2><p class="mut">' + esc(t('ticketAide')) + '</p>' +
    '<div class="bigin" aria-live="polite">' + (esc(k.saisie) || '<span class="mut">———</span>') + '</div>' +
    '<div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(x => '<button data-a="touche" data-v="' + x + '">' + x + '</button>').join('') +
    '<button data-a="touche" data-v="del" aria-label="' + esc(t('effacer')) + '">⌫</button><button data-a="touche" data-v="0">0</button><button class="yel" data-a="touche" data-v="ok" style="font-size:1.1rem">' + esc(t('valider')) + '</button></div>';
  if (lettres) h += '<div class="lettres">' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(x => '<button data-a="touche" data-v="' + x + '">' + x + '</button>').join('') + '</div>';
  if (k.msg) h += '<div class="msg ko">' + esc(k.msg) + '</div>';
  h += '<button class="sec" data-a="sansTicket">' + esc(t('sansTicket')) + '</button></div>';
  return h;
}
function bandeau() {
  const k = S.k, n = k.panier.reduce((a, l) => a + l.qte, 0);
  return '<div class="row entre" style="margin-bottom:.6rem"><span>' + (k.ticket ? esc(t('ticket')) + ' <b class="ticket">' + esc(k.ticket) + '</b>' : '<span class="tag warn" style="white-space:normal">' + esc(t('consultation')) + '</span>') + '</span>' +
    '<span class="row"><button class="sec" data-a="voirPanier">' + esc(t('selection')) + ' (' + n + ')</button><button class="sec" data-a="finSession">' + esc(t('terminer')) + '</button></span></div>';
}
function vueRecherche() {
  const k = S.k, q = k.q.trim().toLowerCase();
  const fams = [...new Set(S.pieces.map(p => p.f).filter(Boolean))].sort((a, b) => famLang(a).localeCompare(famLang(b)));
  const meubles = q.length > 1 && !k.meuble ? S.meubles.filter(m => (m.nom + ' ' + m.ref).toLowerCase().includes(q) || m.ref.includes(q.replace(/[\s.]/g, ''))) : [];
  let res;
  if (k.meuble) res = S.liens.filter(l => l.meuble === k.meuble).map(l => P(l.piece)).filter(Boolean);
  else res = chercherPieces(k.q, k.fam, true);
  let h = '<div class="card"><h2>' + esc(t('quelle')) + '</h2>' +
    '<input id="b_q" data-i="bQ" value="' + esc(k.q) + '" placeholder="' + esc(t('chercher')) + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
    '<div class="chips"><button class="chip ' + (!k.fam && !k.meuble ? 'on' : '') + '" data-a="bFam" data-v="">' + esc(t('toutes')) + '</button>' +
    fams.map(f => '<button class="chip ' + (k.fam === f ? 'on' : '') + '" data-a="bFam" data-v="' + esc(f) + '">' + esc(famLang(f)) + '</button>').join('') + '</div>' +
    '<p class="small mut">' + esc(t('numAide')) + '</p></div>';
  if (meubles.length) h += '<div class="card"><h3>' + esc(t('meubles')) + '</h3><div class="row">' + meubles.slice(0, 12).map(m => '<button class="sec" data-a="bMeuble" data-v="' + esc(m.ref) + '">' + esc(m.nom) + ' <span class="mut small">' + esc(m.ref) + '</span></button>').join('') + '</div></div>';
  if (k.meuble) { const m = S.meubles.find(x => x.ref === k.meuble); h += '<div class="msg info">' + esc(t('piecesDe')) + ' <b>' + esc(m ? m.nom : k.meuble) + '</b> <button class="sec sm" data-a="bMeuble" data-v="">' + esc(t('retirerFiltre')) + '</button></div>'; }
  if (!res.length) {
    h += '<div class="card center"><h3>' + esc(t('aucune')) + ' « ' + esc(k.q) + ' »</h3><p class="mut">' + esc(t('verifNotice')) + '</p></div>';
  } else {
    h += '<p class="small mut">' + res.length + ' ' + esc(t('pieces')) + '</p><div class="grid">' + res.slice(0, 60).map(p =>
      '<button class="part" data-a="bOuvrir" data-v="' + esc(p.ref) + '"><div class="pic">' + imgPiece(p) + '</div><b>' + esc(nomBorne(p)) + '</b><small>' + esc(dimPiece(p) || p.d || '—') + '</small><small>N° ' + esc(p.ref) + (p.m ? ' · ' + esc(matLang(p.m)) : '') + '</small></button>').join('') + '</div>' +
      (res.length > 60 ? '<p class="small mut">' + esc(t('affiner')) + '</p>' : '');
  }
  h += '<div class="center" style="margin:1.2rem 0"><button class="sec" data-a="bAide">' + esc(t('pasTrouve')) + '</button></div>';
  return h;
}
function vueFiche() {
  const k = S.k, p = P(k.ref), v = voisins(p);
  const aPhoto = !!(p.ph && Photos.cache[p.ref]), aRendu = !!IMG.render[p.ref], aDessin = !!IMG.line[p.ref];
  const vues = []; if (aPhoto) vues.push(['auto', t('photo')]); if (aRendu) vues.push([aPhoto ? 'rendu' : 'auto', t('rendu')]); if (aDessin) vues.push(['dessin', t('dessin')]);
  const vue = vues.some(x => x[0] === k.vue) ? k.vue : (vues[0] ? vues[0][0] : 'auto');
  const dans = k.panier.find(l => l.ref === p.ref), max = Math.max(1, Number(param('qte_max', 6)) || 6);
  let h = '<div class="card"><button class="sec" data-a="bRetour">' + esc(t('retour')) + '</button>' +
    '<div class="detail" style="margin-top:.8rem"><div><div class="bigpic">' + imgPiece(p, vue) + '</div>' +
    (vues.length > 1 ? '<div class="center" style="margin-top:.5rem"><span class="toggle">' + vues.map(x => '<button class="' + (x[0] === vue ? 'on' : '') + '" data-a="bVue" data-v="' + x[0] + '">' + esc(x[1]) + '</button>').join('') + '</span></div>' : '') + '</div>' +
    '<div><h2>' + esc(nomBorne(p)) + '</h2><table><tr><th>' + esc(t('numPiece')) + '</th><td><b style="font-size:1.2rem">' + esc(p.ref) + '</b></td></tr>' +
    (p.d ? '<tr><th>' + esc(t('designation')) + '</th><td>' + esc(p.d) + '</td></tr>' : '') +
    (p.fil ? '<tr><th>' + esc(t('filetage')) + '</th><td>' + esc(p.fil) + '</td></tr>' : '') +
    (p.lon != null ? '<tr><th>' + esc(t('dimensions')) + '</th><td>' + (p.dia != null ? fmtNum(p.dia) + ' × ' : '') + fmtNum(p.lon) + ' mm</td></tr>' : '') +
    (p.m ? '<tr><th>' + esc(t('matiere')) + '</th><td>' + esc(matLang(p.m)) + '</td></tr>' : '') + '</table>';
  if (p.rp && P(p.rp)) h += '<div class="msg info">' + esc(t('remplacee')) + ' <button class="sec sm" data-a="bOuvrir" data-v="' + esc(p.rp) + '">' + esc(p.rp) + '</button></div>';
  h += '<div class="row" style="margin-top:1rem"><span class="qty"><button class="sec" data-a="bQte" data-v="-1" aria-label="moins">−</button><b>' + k.qteSel + '</b><button class="sec" data-a="bQte" data-v="1" aria-label="plus">+</button></span>' +
    '<button class="yel xl" data-a="bAjouter">' + esc(dans ? t('majSel') : t('ajouter')) + '</button></div><p class="small mut">' + esc(t('max', { n: max })) + '</p></div></div></div>';
  if (v.length > 1) {
    h += '<div class="card sib"><h3>' + esc(t('attention', { n: v.length })) + '</h3><p class="small mut">' + esc(t('comparer')) + '</p><div class="tablewrap"><table><tr><th></th><th>N°</th><th>' + esc(t('filetage')) + '</th><th>' + esc(t('diametre')) + '</th><th>' + esc(t('longueur')) + '</th><th>' + esc(t('finition')) + '</th><th></th></tr>' +
      v.map(x => '<tr><td class="' + (x.ref === p.ref ? 'me' : '') + '"><div class="mini">' + imgPiece(x) + '</div></td><td class="' + (x.ref === p.ref ? 'me' : '') + '">' + esc(x.ref) + '</td><td>' + esc(x.fil || '—') + '</td><td>' + (x.dia != null ? fmtNum(x.dia) : '—') + '</td><td>' + (x.lon != null ? fmtNum(x.lon) + ' mm' : '—') + '</td><td>' + esc(matLang(x.m) || '—') + '</td><td>' +
        (x.ref === p.ref ? '<span class="tag">' + esc(t('affichee')) + '</span>' : '<button class="sec sm" data-a="bOuvrir" data-v="' + esc(x.ref) + '">' + esc(t('voir')) + '</button>') + '</td></tr>').join('') + '</table></div></div>';
  }
  return h;
}
function vuePanier() {
  const k = S.k;
  if (!k.panier.length) return '<div class="card center"><h3>' + esc(t('selVide')) + '</h3><button data-a="bRecherche">' + esc(t('chercherPiece')) + '</button></div>';
  let h = '<div class="card"><h2>' + esc(t('selection')) + '</h2><table>' + k.panier.map(l => {
    const p = P(l.ref); if (!p) return '';
    return '<tr><td style="width:60px"><div class="mini">' + imgPiece(p) + '</div></td><td><b>' + esc(nomBorne(p)) + '</b><br><span class="small mut">N° ' + esc(p.ref) + ' ' + esc(dimPiece(p)) + '</span></td><td>× ' + l.qte + '</td><td><button class="sec sm" data-a="bRetirer" data-v="' + esc(l.ref) + '">' + esc(t('retirer')) + '</button></td></tr>';
  }).join('') + '</table>';
  if (k.msg) h += '<div class="msg ko">' + esc(k.msg) + '</div>';
  h += '<div class="row" style="margin-top:1rem"><button class="sec" data-a="bRecherche">' + esc(t('autre')) + '</button><button class="yel xl" data-a="bVerifier">' + esc(t('verifier')) + '</button></div></div>';
  return h;
}
function vueResultat() {
  const k = S.k, r = k.res; if (!r) return '';
  const lib = { ok: ['ok', t('dispo')], warn: ['warn', t('aVerifier')], ko: ['ko', t('indispo')] };
  let h = '<div class="card">';
  if (r.issue === 'aide') {
    h += '<div class="msg info"><b>' + esc(t('aide')) + '</b> ' + esc(t('aideTxt')) + ' ' + esc(k.ticket ? t('gardezCourt', { t: k.ticket }) : t('prenezTicket')) + '</div>';
  } else {
    h += '<table>' + r.lignes.map(l => { const p = P(l.ref) || { ref: l.ref, f: '' }; return '<tr><td><b>' + esc(nomBorne(p)) + '</b> <span class="small mut">N° ' + esc(l.ref) + ' × ' + l.qte + '</span></td><td><span class="tag ' + lib[l.etat][0] + '" style="white-space:normal">' + esc(lib[l.etat][1]) + '</span></td></tr>'; }).join('') + '</table>';
    const url = String(param('url_commande', '')).replace(/^https?:\/\//, '');
    if (r.issue === 'transmise') {
      h += '<div class="msg ok"><b>' + esc(t('transmise')) + '</b> ' + esc(k.ticket ? t('gardez', { t: k.ticket }) : t('prenezTicket')) + '</div>';
      if (r.lignes.some(l => l.etat === 'ko')) h += '<div class="msg warn">' + esc(t('partieIndispo')) + '</div>';
    } else {
      h += '<div class="msg ko"><b>' + esc(t('toutIndispo')) + '</b> ' + esc(t('commander')) + '<br><b>' + esc(url) + '</b></div>';
      if (r.etat === 'libere') h += '<div class="msg info">' + esc(t('libere', { t: k.ticket })) + '</div>';
      else if (r.etat === 'reste') h += '<div class="msg info">' + esc(t('reste')) + '</div>';
      else if (k.ticket && param('cloture_proposee', true) !== false) {
        h += '<div class="card" style="border-color:var(--ink)"><h3>' + esc(t('liberer')) + '</h3><p>' + esc(t('libererTxt', { t: k.ticket })) + '</p><p class="center ticket">' + esc(k.ticket) + '</p>' +
          '<div class="row"><button class="ko" data-a="bLiberer">' + esc(t('oui', { t: k.ticket })) + '</button><button class="sec" data-a="bRester">' + esc(t('non')) + '</button></div></div>';
        return h + '</div>';
      }
    }
  }
  return h + '<div class="center"><button class="xl" data-a="finSession">' + esc(t('terminer')) + '</button></div></div>';
}

// ---------- Actions
let tapsSortie = [];
Object.assign(A, {
  langue(v) { S.k.lang = v; },
  continuer() { Veille.dernier = Date.now(); S.k.alerte = 0; },
  touche(v) {
    const k = S.k, max = Math.min(12, Math.max(1, Number(param('ticket_longueur', 6)) || 6));
    k.msg = '';
    if (v === 'del') { k.saisie = k.saisie.slice(0, -1); return; }
    if (v !== 'ok') { if (k.saisie.length < max) k.saisie += v; return; }
    if (!k.saisie) { k.msg = t('ticketCourt'); return; }
    k.ticket = k.saisie; k.etape = 1; window.scrollTo(0, 0);
  },
  sansTicket() { const k = S.k; k.ticket = null; k.saisie = ''; k.etape = 1; k.msg = ''; },
  bQ(v) { const k = S.k; k.q = v; k.meuble = null; noterSansResultat(); },
  bFam(v) { S.k.fam = v; S.k.meuble = null; },
  bMeuble(v) { const k = S.k; k.meuble = v || null; k.fam = ''; if (v) k.q = ''; },
  bOuvrir(ref) {
    const k = S.k; if (!P(ref)) return;
    k.ref = ref; k.qteSel = (k.panier.find(l => l.ref === ref) || {}).qte || 1; k.vue = 'auto';
    api('vis_evenement', { type: 'recherche', ref });        // statistique, sans attendre la réponse
    window.scrollTo(0, 0);
  },
  bRetour() { S.k.ref = null; },
  bVue(v) { S.k.vue = v; },
  bQte(d) { const max = Math.max(1, Number(param('qte_max', 6)) || 6); S.k.qteSel = Math.min(max, Math.max(1, S.k.qteSel + (+d))); },
  bAjouter() { const k = S.k; const l = k.panier.find(x => x.ref === k.ref); if (l) l.qte = k.qteSel; else k.panier.push({ ref: k.ref, qte: k.qteSel }); k.ref = null; k.etape = 2; k.msg = ''; window.scrollTo(0, 0); },
  voirPanier() { S.k.etape = 2; S.k.ref = null; S.k.msg = ''; },
  bRecherche() { S.k.etape = 1; S.k.ref = null; },
  bRetirer(ref) { S.k.panier = S.k.panier.filter(l => l.ref !== ref); },
  async bVerifier() {
    const k = S.k; if (!k.panier.length) return;
    // même sélection, même ticket = même clé : un nouvel appui après une coupure retrouve la demande déjà faite
    const empreinte = JSON.stringify([k.ticket, k.panier]);
    if (!k.cle || k.empreinte !== empreinte) { k.cle = cleUnique(); k.empreinte = empreinte; }
    const j = await apiSure('vis_demander', { ticket: k.ticket, lignes: k.panier }, k.cle);
    if (!j.ok) { k.msg = j.err === 'deja_en_cours' ? t('dejaEnCours') : j.err === 'reseau' || j.err === 'serveur' ? t('horsLigne') : (j.msg || t('horsLigne')); if (j.err === 'inconnue') { await chargerCatalogue(); k.panier = k.panier.filter(l => P(l.ref)); } return; }
    k.res = { id: j.id, issue: j.issue, lignes: j.lignes, etat: null }; k.etape = 3; window.scrollTo(0, 0);
  },
  async bLiberer() {
    const k = S.k; const j = await apiSure('vis_liberer', { id: k.res.id, ticket: k.ticket });
    k.res.etat = j.ok ? 'libere' : 'reste';
  },
  bRester() { S.k.res.etat = 'reste'; },
  async bAide() {
    const k = S.k; const j = await apiSure('vis_aide', { ticket: k.ticket, texte: k.q });
    if (!j.ok && (j.err === 'reseau' || j.err === 'serveur')) { toast(t('horsLigne'), 'ko'); return; }
    k.res = { issue: 'aide', lignes: [] }; k.etape = 3; window.scrollTo(0, 0);
  },
  finSession() { S.k = borneNeuve(); Veille.dernier = Date.now(); window.scrollTo(0, 0); },
  // Sortie du mode borne : 5 appuis rapides sur le titre, puis un code collaborateur ou responsable
  sortieBorne() {
    const m = Date.now(); tapsSortie = tapsSortie.filter(x => m - x < 3000); tapsSortie.push(m);
    if (tapsSortie.length < 5) return;
    tapsSortie = [];
    ouvrirModale({ type: 'texte', secret: true, titre: 'Quitter le mode borne', texte: 'Code collaborateur ou responsable :', oui: 'Quitter' }, async code => {
      const j = await api('vis_connexion', { verifier: true }, code);
      if (j.ok && (j.role === 'poste' || j.role === 'admin')) deconnecter(''); else toast(j.msg || 'Code refusé.', 'ko');
    });
  }
});

// Une recherche restée sans résultat pendant 3 secondes est comptée une fois
let minuterieSans = null; const dejaNotes = new Set();
function noterSansResultat() {
  clearTimeout(minuterieSans);
  minuterieSans = setTimeout(() => {
    const k = S.k; if (!k || k.etape !== 1 || k.ref) return;
    const q = k.q.trim().toLowerCase();
    if (q.length < 3 || dejaNotes.has(q)) return;
    if (chercherPieces(q, '', true).length || S.meubles.some(m => (m.nom + ' ' + m.ref).toLowerCase().includes(q))) return;
    dejaNotes.add(q); if (dejaNotes.size > 200) dejaNotes.clear();
    api('vis_evenement', { type: 'sans_resultat', q });
  }, 3000);
}
