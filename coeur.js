'use strict';
/* =====================================================================
   COEUR : configuration, appels à la base, état, rendu, images, outils
   ===================================================================== */
const VERSION = '1.1';
const CFG = window.VISSERIE_CONFIG || {};
const IMG = window.IMG || { line: {}, render: {} };
const $ = (s, e) => (e || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Stockage local, tolérant aux pannes (navigation privée, quota…)
const LS = {
  get(k, d) { try { const v = localStorage.getItem('vis_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('vis_' + k, JSON.stringify(v)); } catch (e) { /* ignoré */ } },
  del(k) { try { localStorage.removeItem('vis_' + k); } catch (e) { /* ignoré */ } }
};

// ---------- État de l'application
const S = {
  ecran: 'chargement',      // chargement | config | installation | connexion | borne | poste | erreur
  code: null, role: null,
  enLigne: true,
  pieces: [], byRef: {}, meubles: [], liens: [], params: {},
  demandes: [], demandesT: 0,
  leds: { controleurs: [], leds: [] }, lit: {},
  auteur: LS.get('auteur', ''),
  toast: null, modal: null, occupe: 0,
  form: {},                 // champs de formulaires (connexion, installation, réglages…)
  k: null,                  // état de la borne
  poste: { onglet: 'demandes', q: '', fiche: null, imp: null, csv: '', impMode: 'arrivage', neuf: {}, meuble: null, hist: 'mouvements', histLignes: null, stats: null, jours: 30, ledSel: null, ledPos: 0 }
};

// ---------- Appel d'une fonction de la base
async function api(fn, args, code) {
  const ctl = new AbortController();
  const minuterie = setTimeout(() => ctl.abort(), 15000);
  let res;
  try {
    res = await fetch(String(CFG.url).replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'apikey': CFG.cle, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code === undefined ? S.code : code, p_args: args || {} }),
      signal: ctl.signal, cache: 'no-store'
    });
  } catch (e) {
    majEnLigne(false);
    return { ok: false, err: 'reseau', msg: 'Connexion impossible. Vérifiez le wifi.' };
  } finally { clearTimeout(minuterie); }
  let j = null;
  try { j = await res.json(); } catch (e) { /* réponse non JSON */ }
  majEnLigne(true);
  if (!res.ok) {
    const c = (j && j.code) || '';
    if (res.status === 404 || c === 'PGRST202') return { ok: false, err: 'base', msg: 'La base de données n\'est pas installée ou pas à jour : relancez le script SQL dans Supabase.' };
    if (res.status === 401 || res.status === 403) return { ok: false, err: 'cle', msg: 'Clé Supabase refusée : vérifiez le fichier config.js.' };
    if (res.status >= 500) return { ok: false, err: 'serveur', msg: 'La base ne répond pas (projet Supabase en pause ?).' };
    return { ok: false, err: 'serveur', msg: (j && j.message) || ('Erreur ' + res.status) };
  }
  if (!j || typeof j !== 'object') return { ok: false, err: 'serveur', msg: 'Réponse inattendue de la base.' };
  if (j.ok === false && j.err === 'code' && code === undefined && S.code) deconnecter('Le code enregistré sur cet appareil n\'est plus valable.');
  return j;
}
function majEnLigne(v) { if (S.enLigne !== v) { S.enLigne = v; rendreDoux(); } }

// Appel d'une action qui modifie la base : chaque action porte une clé unique (« idem »).
// Si la connexion coupe, l'appel est renvoyé avec la même clé : la base ne l'exécute qu'une fois.
function cleUnique() {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* suite */ }
  const t = new Uint8Array(16); crypto.getRandomValues(t); return Array.from(t, x => x.toString(16).padStart(2, '0')).join('');
}
const pause = ms => new Promise(r => setTimeout(r, ms));
async function apiSure(fn, args, cle) {
  const a = Object.assign({}, args || {}, { idem: cle || cleUnique() });
  let j;
  for (const attente of [0, 800, 2000, 4000]) {
    if (attente) await pause(attente);
    j = await api(fn, a);
    if (j.ok || (j.err !== 'reseau' && j.err !== 'serveur')) return j;
  }
  return j;
}

// ---------- Session
function deconnecter(msg) {
  LS.del('session'); LS.del('cat');
  S.code = null; S.role = null; S.k = null; S.modal = null;
  S.ecran = 'connexion'; S.form = { msg: msg || '' };
  rendre();
}

// ---------- Catalogue
function recevoirCatalogue(j) {
  S.role = j.role;
  S.params = j.params || {};
  S.pieces = j.pieces || [];
  S.byRef = {};
  for (const p of S.pieces) { p.pl = (p.pl || []).slice().sort(triPlace); S.byRef[p.ref] = p; }
  S.meubles = j.meubles || [];
  S.liens = j.liens || [];
  if (S.role === 'borne') LS.set('cat', { pieces: S.pieces, meubles: S.meubles, liens: S.liens, params: S.params });
  Photos.synchroniser();
}
async function chargerCatalogue() {
  const j = await api('vis_catalogue');
  if (j.ok) recevoirCatalogue(j);
  return j;
}
const P = ref => S.byRef[ref];
const param = (k, d) => (S.params && S.params[k] != null ? S.params[k] : d);

// ---------- Outils d'affichage
const MAT = { zingue: 'Acier zingué', noir: 'Noir', bois: 'Bois', plastique: 'Plastique naturel', blanc: 'Blanc', transparent: 'Transparent', laiton: 'Laiton', autre: 'Autre' };
function triPlace(a, b) {
  const ma = /^([A-Z-]*)(\d*)(.*)$/.exec(a) || [], mb = /^([A-Z-]*)(\d*)(.*)$/.exec(b) || [];
  return (ma[1] || '').localeCompare(mb[1] || '') || (parseInt(ma[2] || '0', 10) - parseInt(mb[2] || '0', 10)) || a.localeCompare(b);
}
const nomPiece = p => p.f || (p.d ? p.d : 'Pièce');
function dimPiece(p) {
  const o = [];
  if (p.fil) o.push(p.fil);
  if (p.lon != null) o.push((p.dia != null ? 'ø' + fmtNum(p.dia) + ' × ' : '') + fmtNum(p.lon) + ' mm');
  else if (p.dia != null) o.push('ø' + fmtNum(p.dia) + ' mm');
  return o.join(' · ');
}
const fmtNum = n => String(Number(n)).replace('.', ',');
const heure = t => new Date(t * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dateHeure = t => new Date(t * 1000).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const jour = t => new Date(t * 1000).toLocaleDateString('fr-FR');
const ETAT = { ok: ['ok', 'Disponible'], warn: ['warn', 'À vérifier'], ko: ['ko', 'Indisponible'] };

// Image d'une pièce : photo réelle > rendu matière > dessin IKEA
function srcImage(p, vue) {
  const ref = p.ref;
  if (vue === 'dessin') return IMG.line[ref] || null;
  if (vue === 'rendu') return IMG.render[ref] || IMG.line[ref] || null;
  return (p.ph && Photos.cache[ref] && Photos.cache[ref].data) || IMG.render[ref] || IMG.line[ref] || null;
}
function imgPiece(p, vue) {
  const src = srcImage(p, vue);
  return src ? '<img src="' + src + '" alt="Pièce ' + esc(p.ref) + '" loading="lazy">' : '<span class="mut small">Sans image</span>';
}

// ---------- Photos : chargées à la demande et gardées sur l'appareil
const Photos = {
  cache: {},                // ref -> { ph, data }
  bdd: null, pret: false, enCours: false,
  ouvrir() {
    return new Promise(resolve => {
      try {
        const rq = indexedDB.open('visserie', 1);
        rq.onupgradeneeded = () => { rq.result.createObjectStore('photos'); };
        rq.onsuccess = () => {
          Photos.bdd = rq.result;
          try {
            const cur = Photos.bdd.transaction('photos').objectStore('photos').openCursor();
            cur.onsuccess = () => { const c = cur.result; if (c) { Photos.cache[c.key] = c.value; c.continue(); } else { Photos.pret = true; resolve(); } };
            cur.onerror = () => { Photos.pret = true; resolve(); };
          } catch (e) { Photos.pret = true; resolve(); }
        };
        rq.onerror = () => { Photos.pret = true; resolve(); };
      } catch (e) { Photos.pret = true; resolve(); }
    });
  },
  ecrire(ref, v) { try { if (Photos.bdd) Photos.bdd.transaction('photos', 'readwrite').objectStore('photos').put(v, ref); } catch (e) { /* ignoré */ } },
  async synchroniser() {
    if (!Photos.pret || Photos.enCours) return;
    const manquantes = S.pieces.filter(p => p.ph && (!Photos.cache[p.ref] || Photos.cache[p.ref].ph !== p.ph)).map(p => p.ref);
    if (!manquantes.length) return;
    Photos.enCours = true;
    try {
      for (let i = 0; i < manquantes.length; i += 20) {
        const lot = manquantes.slice(i, i + 20);
        const j = await api('vis_photos', { refs: lot });
        if (!j.ok) break;
        for (const ref of lot) {
          if (j.photos[ref] && P(ref)) { Photos.cache[ref] = { ph: P(ref).ph, data: j.photos[ref] }; Photos.ecrire(ref, Photos.cache[ref]); }
        }
        rendreDoux();
      }
    } finally { Photos.enCours = false; }
  }
};

// ---------- Rendu
const VUES = {};            // écran -> fonction qui renvoie du HTML
function rendre() {
  const app = $('#app'); if (!app) return;
  const actif = document.activeElement;
  const id = actif && actif.id, pos = actif && typeof actif.selectionStart === 'number' ? actif.selectionStart : null;
  const y = window.scrollY;
  let h = '';
  if (S.occupe > 0) h += '<div class="occupe"></div>';
  try { h += (VUES[S.ecran] || (() => ''))(); }
  catch (e) { console.error(e); h += '<main><div class="msg ko">Erreur d\'affichage : ' + esc(e.message) + '</div><button data-a="recharger">Recharger la page</button></main>'; }
  if (S.modal) h += vueModale();
  if (S.toast && Date.now() > S.toast.fin + 500) S.toast = null;
  if (S.toast) h += '<div class="toast ' + (S.toast.type || '') + '">' + esc(S.toast.msg) + '</div>';
  app.innerHTML = h;
  if (id) {
    const n = document.getElementById(id);
    if (n) { n.focus({ preventScroll: true }); if (pos != null) { try { n.setSelectionRange(pos, pos); } catch (e) { /* champ sans sélection */ } } }
  } else if (S.modal) {
    const n = $('.modale [data-focus]'); if (n) n.focus();
  }
  if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
}
// Rendu déclenché par un rafraîchissement automatique : on ne dérange pas une saisie en cours
function rendreDoux() {
  const a = document.activeElement;
  if (a && a.tagName === 'SELECT') return;
  rendre();
}
function toast(msg, type) {
  const duree = type === 'ko' ? 6000 : 3500;
  S.toast = { msg, type, fin: Date.now() + duree };
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { S.toast = null; rendre(); }, duree);
  rendre();
}
function erreur(j) { toast((j && j.msg) || 'Action impossible.', 'ko'); }

// ---------- Fenêtre de dialogue
let rappelModale = null;
function ouvrirModale(m, rappel) { S.modal = m; rappelModale = rappel || null; rendre(); }
function fermerModale() { S.modal = null; rappelModale = null; }
function vueModale() {
  const m = S.modal;
  let h = '<div class="voile" data-a="voile"><div class="modale" role="dialog" aria-modal="true"><h3>' + esc(m.titre) + '</h3>';
  if (m.texte) h += '<p>' + m.texte + '</p>';
  if (m.type === 'nombre') h += '<input id="modal_val" data-i="modalVal" data-focus inputmode="numeric" pattern="[0-9]*" value="' + esc(m.valeur || '') + '" placeholder="' + esc(m.aide || 'Quantité') + '" autocomplete="off" style="font-size:1.5rem;text-align:center">';
  if (m.type === 'texte') h += '<input id="modal_val" data-i="modalVal" data-focus type="' + (m.secret ? 'password' : 'text') + '" value="' + esc(m.valeur || '') + '" placeholder="' + esc(m.aide || '') + '" autocomplete="off">';
  if (m.msg) h += '<div class="msg ko">' + esc(m.msg) + '</div>';
  h += '<div class="row" style="margin-top:1rem;justify-content:flex-end"><button class="sec" data-a="modalNon">' + esc(m.non || 'Annuler') + '</button><button class="' + (m.danger ? 'ko' : '') + '" data-a="modalOui">' + esc(m.oui || 'Valider') + '</button></div></div></div>';
  return h;
}
function demanderNombre(titre, texte, rappel, opts) { ouvrirModale(Object.assign({ type: 'nombre', titre, texte, valeur: '' }, opts || {}), rappel); }
function demanderConfirmation(titre, texte, rappel, opts) { ouvrirModale(Object.assign({ type: 'confirmation', titre, texte }, opts || {}), rappel); }

// ---------- Actions : boutons [data-a], champs [data-i]
const A = {};
const enCours = new Set();
async function lancer(nom, v, el) {
  const f = A[nom]; if (!f) return;
  if (enCours.has(nom)) return;               // anti double-clic
  enCours.add(nom);
  let lent = setTimeout(() => { S.occupe++; lent = null; rendre(); }, 250);
  try { await f(v, el); }
  catch (e) { console.error(e); toast('Erreur : ' + e.message, 'ko'); }
  finally {
    if (lent) clearTimeout(lent); else S.occupe = Math.max(0, S.occupe - 1);
    enCours.delete(nom);
    rendre();
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  if (b.dataset.a === 'voile') { if (e.target === b) { fermerModale(); rendre(); } return; }
  activite();
  lancer(b.dataset.a, b.dataset.v, b);
});
document.addEventListener('input', e => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  activite();
  const f = A[b.dataset.i]; if (!f) return;
  f(b.type === 'checkbox' ? b.checked : b.value, b);
  if (b.dataset.rendu !== 'non') rendre();
});
document.addEventListener('keydown', e => {
  activite();
  if (e.key === 'Enter') {
    const t = e.target.closest('[data-entree]');
    if (t) { e.preventDefault(); lancer(t.dataset.entree, t.value, t); }
    else if (S.modal && e.target.id === 'modal_val') { e.preventDefault(); lancer('modalOui'); }
  } else if (e.key === 'Escape' && S.modal) { fermerModale(); rendre(); }
});
let activite = () => {};      // remplacée par la borne (minuterie d'inactivité)

Object.assign(A, {
  recharger() { location.reload(); },
  modalVal(v) { if (S.modal) S.modal.valeur = v; },
  modalNon() { fermerModale(); },
  async modalOui() {
    const m = S.modal, cb = rappelModale; if (!m) return;
    if (m.type === 'nombre') {
      const t = String(m.valeur || '').trim();
      if (!/^\d{1,7}$/.test(t)) { m.msg = 'Saisissez un nombre entier.'; return; }
      fermerModale(); if (cb) await cb(parseInt(t, 10));
    } else if (m.type === 'texte') {
      const t = String(m.valeur || ''); fermerModale(); if (cb) await cb(t);
    } else { fermerModale(); if (cb) await cb(); }
  },
  champ(v, el) { S.form[el.dataset.k] = v; },
  auteur(v) { S.auteur = v; LS.set('auteur', v); }
});

// ---------- Téléchargement d'un fichier fabriqué sur place
function telecharger(nom, contenu, type) {
  try {
    const url = URL.createObjectURL(new Blob([contenu], { type: type || 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { toast('Téléchargement impossible sur cet appareil.', 'ko'); }
}
function csv(lignes) {
  // un texte qui commence par = + - @ serait lu comme une formule par Excel : on le neutralise avec une apostrophe
  return '\ufeff' + lignes.map(l => l.map(c => {
    let s = String(c == null ? '' : c);
    if (typeof c === 'string' && /^[=+\-@]/.test(s)) s = "'" + s;
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(';')).join('\r\n');
}

// ---------- Lecture d'une désignation IKEA (famille, filetage, dimensions, matière)
const FAMILLES = [['THREADED PIN', 'Tige filetée'], ['WOOD DOWEL', 'Tourillon bois'], ['EUROSCREW', 'Vis Euro'], ['WOODSCREW', 'Vis à bois'],
  ['SCREW ASM', 'Vis d\'assemblage'], ['SCREW', 'Vis'], ['NUT ASM', 'Écrou d\'assemblage'], ['NUT LOCK', 'Écrou frein'], ['NUT TEE', 'Écrou à griffes'], ['NUT', 'Écrou'],
  ['WASHER', 'Rondelle'], ['SLEEVE', 'Douille'], ['ECC', 'Boîtier excentrique'], ['DOWEL ASM', 'Goujon d\'assemblage'], ['DOWEL KD', 'Goujon'],
  ['HOLD SHELF', 'Taquet d\'étagère'], ['HOLD PIN', 'Tige de maintien'], ['KEY HEXAGON', 'Clé hexagonale'], ['SOCKET', 'Douille'], ['SPACER', 'Entretoise'],
  ['HINGE', 'Charnière'], ['FOOT', 'Patin'], ['TUBE BRACKET', 'Support de tube'], ['SET BUMPER', 'Butées'], ['SET TAPE', 'Ruban'], ['POLYBAG', 'Sachet']];
function lireDesignation(d) {
  d = String(d || '').toUpperCase().trim();
  const o = {};
  for (const [k, v] of FAMILLES) if (d.startsWith(k)) { o.famille = v; break; }
  const mots = d.split(/[\s./]+/);
  if (d.includes('BIR/BEE/RUB')) o.matiere = 'bois'; else if (mots.includes('BL')) o.matiere = 'noir'; else if (mots.includes('ZN')) o.matiere = 'zingue'; else if (mots.includes('NAT')) o.matiere = 'plastique';
  const f = /(?:^|\s)M(\d+)(?=X|\s|$)/.exec(d); if (f) o.filetage = 'M' + f[1];
  if (/^(THREADED PIN|WOOD DOWEL|EUROSCREW|WOODSCREW|SCREW)/.test(d)) {
    const m = /(?:M|Ø)?\s?(\d+(?:[.,]\d+)?)X(\d+(?:[.,]\d+)?)/.exec(d);
    if (m) { o.diametre = m[1].replace(',', '.'); o.longueur = m[2].replace(',', '.'); }
  }
  return o;
}
