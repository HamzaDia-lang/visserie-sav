'use strict';
/* =====================================================================
   DÉMARRAGE : configuration, installation, connexion, boucles de mise à jour
   ===================================================================== */
VUES.chargement = () => '<div class="accueil center"><p class="mut">Chargement…</p></div>';
VUES.config = () => '<div class="accueil"><div class="card"><h2>Configuration manquante</h2><p>Le fichier <code>config.js</code> doit contenir l\'adresse du projet Supabase et sa clé publique.</p><p class="small mut">Voir le guide d\'installation, étape « Relier le site à la base ».</p></div></div>';
VUES.erreur = () => '<div class="accueil"><div class="card"><h2>Connexion à la base impossible</h2><div class="msg ko">' + esc(S.form.msg || '') + '</div><button data-a="recharger">Réessayer</button></div></div>';
VUES.connexion = function () {
  const f = S.form;
  return '<div class="accueil"><div class="card"><h2>Visserie SAV</h2><p class="mut">Saisissez le code de cet appareil : code borne, code collaborateur ou code responsable.</p>' +
    '<input id="cx_code" type="password" data-i="champ" data-k="code" data-entree="connexion" data-rendu="non" value="' + esc(f.code || '') + '" placeholder="Code" autocomplete="off" autocapitalize="off" spellcheck="false" style="font-size:1.3rem;text-align:center">' +
    (f.msg ? '<div class="msg ko">' + esc(f.msg) + '</div>' : '') + '<button class="xl" data-a="connexion" style="margin-top:.8rem;width:100%">Entrer</button></div></div>';
};
VUES.installation = function () {
  const f = S.form;
  const champ = (k, lib, aide) => '<label style="margin-top:.7rem">' + lib + '<input id="in_' + k + '" data-i="champ" data-k="' + k + '" data-rendu="non" value="' + esc(f[k] || '') + '" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="small mut" style="margin:.2rem 0 0">' + aide + '</p>';
  return '<div class="accueil"><div class="card"><h2>Première installation</h2><p class="mut">Choisissez les trois codes d\'accès. Notez-les : ils ne peuvent pas être relus ensuite, seulement remplacés.</p>' +
    champ('admin', 'Code responsable', '8 caractères ou plus. Donne accès aux réglages. À garder pour vous.') +
    champ('poste', 'Code collaborateur', '6 caractères ou plus. À saisir une fois sur la tablette du comptoir.') +
    champ('borne', 'Code borne', '8 caractères ou plus. À saisir une fois sur la tablette client.') +
    (f.msg ? '<div class="msg ko">' + esc(f.msg) + '</div>' : '') +
    '<div class="row" style="margin-top:1rem"><button class="sec" data-a="proposerCodes">Proposer des codes</button><button data-a="installer">Installer</button></div></div></div>';
};

function codeAleatoire(n, alphabet) {
  const a = alphabet || 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const t = new Uint32Array(n);
  crypto.getRandomValues(t); return Array.from(t, x => a[x % a.length]).join('');
}
let verrouEcran = null;
async function garderEcranAllume() {
  try { if (navigator.wakeLock && document.visibilityState === 'visible') verrouEcran = await navigator.wakeLock.request('screen'); } catch (e) { /* non disponible */ }
}
document.addEventListener('visibilitychange', () => { if (S.ecran === 'borne' || S.ecran === 'poste') garderEcranAllume(); });

async function entrer() {
  S.form = {};
  if (S.role === 'borne' && !/[?&]classique\b/.test(location.search)) {
    // nouvelle borne client (recherche par meuble, 3D) : même session, page borne/ ; l'ancienne reste disponible avec ?classique
    location.replace('borne/'); return;
  }
  if (S.role === 'borne') {
    S.k = borneNeuve(); S.ecran = 'borne';
    Veille.dernier = Date.now(); Veille.cat = Date.now();
    activite = () => { Veille.dernier = Date.now(); };
  } else {
    S.ecran = 'poste'; activite = () => {};
    await Promise.all([Leds.charger(), rafraichirDemandes()]);
  }
  garderEcranAllume();
  rendre();
}

Object.assign(A, {
  async connexion() {
    const z = $('#cx_code'); const code = String((z && z.value) || S.form.code || '').trim();
    if (!code) { S.form.msg = 'Saisissez un code.'; return; }
    const j = await api('vis_connexion', {}, code);
    if (!j.ok) { S.form = { code: '', msg: j.msg || 'Code refusé.' }; return; }
    S.code = j.jeton; LS.set('session', { jeton: j.jeton });
    const c = await chargerCatalogue();
    if (!c.ok) { S.form = { msg: c.msg || 'Chargement impossible.' }; S.code = null; LS.del('session'); return; }
    await entrer();
  },
  proposerCodes() { S.form.admin = codeAleatoire(12); S.form.poste = codeAleatoire(6, '0123456789'); S.form.borne = 'BORNE-' + codeAleatoire(8); S.form.msg = ''; },
  async installer() {
    for (const k of ['admin', 'poste', 'borne']) { const z = $('#in_' + k); if (z) S.form[k] = z.value.trim(); }
    const f = S.form;
    const j = await api('vis_installer', { admin: f.admin, poste: f.poste, borne: f.borne }, null);
    if (!j.ok) { f.msg = j.msg || 'Installation impossible.'; return; }
    const cx = await api('vis_connexion', {}, f.admin);
    if (!cx.ok) { S.ecran = 'connexion'; S.form = { msg: 'Installation faite. Saisissez maintenant le code responsable.' }; return; }
    S.code = cx.jeton; LS.set('session', { jeton: cx.jeton });
    const c = await chargerCatalogue();
    if (!c.ok) { S.ecran = 'connexion'; S.form = { msg: c.msg }; return; }
    await entrer(); toast('Installation terminée. Notez bien vos trois codes.', 'ok');
  }
});

// Mise à jour automatique du poste collaborateur
let tour = 0, boucleOccupee = false;
setInterval(async () => {
  if (S.ecran !== 'poste' || document.visibilityState !== 'visible' || boucleOccupee || enCours.size) return;
  boucleOccupee = true;
  try {
    tour++;
    const avant = JSON.stringify(S.demandes) + '|' + S.enLigne;
    await rafraichirDemandes();
    let change = (JSON.stringify(S.demandes) + '|' + S.enLigne) !== avant;
    if (tour % 5 === 0) { const a = JSON.stringify(S.pieces); await chargerCatalogue(); change = change || JSON.stringify(S.pieces) !== a; }
    if (tour % 15 === 0) { const a = JSON.stringify(S.leds); await Leds.charger(); change = change || JSON.stringify(S.leds) !== a; }   // réglages LED faits sur un autre appareil
    if (change && !enCours.size) rendreDoux();
  } finally { boucleOccupee = false; }
}, 4000);

async function demarrer() {
  if (!CFG.url || !CFG.cle || !/^https?:\/\//i.test(String(CFG.url))) { S.ecran = 'config'; rendre(); return; }
  rendre();
  await Photos.ouvrir();
  const ses = LS.get('session', null);
  if (ses && ses.jeton) {
    S.code = ses.jeton;
    const j = await chargerCatalogue();
    if (j.ok) { await entrer(); return; }
    if (S.ecran === 'connexion') return;                       // code enregistré devenu invalide
    if (j.err === 'reseau' || j.err === 'serveur') {
      const cat = LS.get('cat', null);
      if (cat) {                                               // borne : on démarre sur le dernier catalogue connu
        recevoirCatalogue(Object.assign({ role: 'borne' }, cat)); await entrer(); return;
      }
    }
    if (j.err === 'bloque') { S.code = null; S.ecran = 'connexion'; S.form = { msg: j.msg }; rendre(); return; }
    S.ecran = 'erreur'; S.form = { msg: j.msg }; rendre(); return;
  }
  const e = await api('vis_etat', {}, null);
  if (!e.ok) { S.ecran = 'erreur'; S.form = { msg: e.msg }; rendre(); return; }
  S.ecran = e.installe ? 'connexion' : 'installation'; S.form = {}; rendre();
}
demarrer();
