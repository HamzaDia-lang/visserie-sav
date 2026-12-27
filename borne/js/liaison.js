'use strict';
/* =====================================================================
   LIAISON : relie la borne client (meuble 3D, recherche) à la base Supabase du site.
   - Session : la même que le site (code borne saisi une fois sur index.html).
   - Catalogue réel : quelles vis sont au comptoir, dans quelle case.
   - Demande du client : envoyée au poste collaborateur (vis_demander), qui allume la case.
   Sans config.js (dans l'artefact de démonstration), LIAISON reste inactive et la borne
   garde ses données de démonstration.
   ===================================================================== */
(function () {
  const CFG = window.VISSERIE_CONFIG || {};
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('vis_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('vis_' + k, JSON.stringify(v)); } catch (e) { /* ignoré */ } },
    del(k) { try { localStorage.removeItem('vis_' + k); } catch (e) { /* ignoré */ } }
  };
  const configure = !!(CFG.url && CFG.cle && /^https?:\/\//i.test(String(CFG.url)));
  const ses = LS.get('session', null);
  let jeton = (ses && ses.jeton) || null;
  const SITE = new URL('../', location.href).href;            // la page de connexion du site
  const demo = /[?&]demo\b/.test(location.search);

  // Site configuré mais appareil pas connecté : retour à la page du code (sauf ?demo)
  if (configure && !jeton && !demo) { location.replace(SITE); return; }

  const actif = configure && !!jeton;
  const MAT = { zingue: 'Acier zingué', noir: 'Noir', bois: 'Bois', plastique: 'Plastique naturel', blanc: 'Blanc', transparent: 'Transparent', laiton: 'Laiton', autre: 'Autre' };
  const fmtNum = n => String(Number(n)).replace('.', ',');
  function dimPiece(p) {
    const o = [];
    if (p.fil) o.push(p.fil);
    if (p.lon != null) o.push((p.dia != null ? 'ø' + fmtNum(p.dia) + ' × ' : '') + fmtNum(p.lon));
    else if (p.dia != null) o.push('ø' + fmtNum(p.dia));
    return o.join(' · ');
  }
  function triPlace(a, b) {
    const ma = /^([A-Z-]*)(\d*)(.*)$/.exec(a) || [], mb = /^([A-Z-]*)(\d*)(.*)$/.exec(b) || [];
    return (ma[1] || '').localeCompare(mb[1] || '') || (parseInt(ma[2] || '0', 10) - parseInt(mb[2] || '0', 10)) || a.localeCompare(b);
  }

  let enLigne = true;
  const ecouteurs = [];
  function majEnLigne(v) { if (enLigne !== v) { enLigne = v; ecouteurs.forEach(f => { try { f(v); } catch (e) { /* ignoré */ } }); } }

  async function api(fn, args, code) {
    if (!configure) return { ok: false, err: 'config', msg: 'Site non configuré.' };
    const ctl = new AbortController();
    const minuterie = setTimeout(() => ctl.abort(), 15000);
    let res;
    try {
      res = await fetch(String(CFG.url).replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, {
        method: 'POST',
        headers: { 'apikey': CFG.cle, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_code: code === undefined ? jeton : code, p_args: args || {} }),
        signal: ctl.signal, cache: 'no-store'
      });
    } catch (e) { majEnLigne(false); return { ok: false, err: 'reseau', msg: 'Connexion impossible. Vérifiez le wifi.' }; }
    finally { clearTimeout(minuterie); }
    let j = null;
    try { j = await res.json(); } catch (e) { /* réponse non JSON */ }
    majEnLigne(true);
    if (!res.ok) {
      const c = (j && j.code) || '';
      if (res.status === 404 || c === 'PGRST202') return { ok: false, err: 'base', msg: 'La base de données n\'est pas à jour.' };
      if (res.status === 401 || res.status === 403) return { ok: false, err: 'cle', msg: 'Clé Supabase refusée.' };
      return { ok: false, err: 'serveur', msg: (j && j.message) || ('Erreur ' + res.status) };
    }
    if (!j || typeof j !== 'object') return { ok: false, err: 'serveur', msg: 'Réponse inattendue de la base.' };
    // code enregistré devenu invalide : on renvoie l'appareil à la page du code
    if (j.ok === false && j.err === 'code' && code === undefined && jeton) { LS.del('session'); LS.del('cat'); jeton = null; location.replace(SITE); }
    return j;
  }
  function cleUnique() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* suite */ }
    const t = new Uint8Array(16); crypto.getRandomValues(t); return Array.from(t, x => x.toString(16).padStart(2, '0')).join('');
  }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  // Action qui modifie la base : même clé « idem » à chaque nouvel essai, la base ne l'exécute qu'une fois.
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

  let cat = actif ? LS.get('cat', null) : null;                // dernier catalogue connu (enregistré par le site)
  let demande = null;                                           // { empreinte, cle } : même sélection + même ticket = même clé

  const L = window.LIAISON = {
    actif, version: '1.0',
    get enLigne() { return enLigne; },
    surEnLigne(f) { ecouteurs.push(f); },
    param(k, d) { const p = (cat && cat.params) || {}; return p[k] != null ? p[k] : d; },
    aCatalogue() { return !!(cat && Array.isArray(cat.pieces)); },

    /* Met la liste des vis du comptoir (PARTS) et les ruptures confirmées (OUT) d'accord avec la base.
       PARTS : { ref: [nom, dimension, matière, case] }. Renvoie un bilan, ou null si la base n'est pas connue. */
    appliquer(PARTS, OUT, origine) {
      if (!actif || !L.aCatalogue()) return null;
      const bilan = { base: 0, ajoutees: [], retirees: [], ruptures: [] };
      const vus = new Set();
      for (const p of cat.pieces) {
        if (!p || !p.ref || p.actif === false) continue;
        const ref = String(p.ref); vus.add(ref); bilan.base++;
        const pl = (p.pl || []).slice().sort(triPlace), cas = pl[0] || '';
        const o = origine[ref];
        if (o) PARTS[ref] = [o[0], o[1], o[2], cas || o[3]];
        else { PARTS[ref] = [p.f || p.d || 'Pièce de visserie', dimPiece(p), MAT[p.m] || '', cas]; bilan.ajoutees.push(ref); }
        if (p.etat === 'ko') bilan.ruptures.push(ref);
      }
      for (const ref of Object.keys(PARTS)) if (!vus.has(ref)) { delete PARTS[ref]; bilan.retirees.push(ref); }
      OUT.clear(); bilan.ruptures.forEach(r => OUT.add(r));
      L.bilan = bilan;
      return bilan;
    },

    /* Recharge le catalogue. Renvoie true s'il a changé. */
    async rafraichir() {
      if (!actif) return false;
      const j = await api('vis_catalogue');
      if (!j.ok) return false;
      const neuf = { pieces: j.pieces || [], meubles: j.meubles || [], liens: j.liens || [], params: j.params || {} };
      const change = JSON.stringify(neuf.pieces) !== JSON.stringify((cat && cat.pieces) || null) || JSON.stringify(neuf.params) !== JSON.stringify((cat && cat.params) || null);
      cat = neuf; LS.set('cat', cat);
      return change;
    },

    /* Le client confirme sa pièce. Réponse : { ok, etat: 'ok' | 'warn' | 'ko', id, issue } ou { ok:false, err, msg }.
       ok / warn : la demande est partie au poste collaborateur. ko : rien au comptoir, à commander. */
    async demander(ticket, ref, qte) {
      if (!actif) return { ok: true, etat: 'demo' };
      const lignes = [{ ref: String(ref), qte: Math.max(1, qte || 1) }];
      const t = ticket ? String(ticket) : null;
      const empreinte = JSON.stringify([t, lignes]);
      if (!demande || demande.empreinte !== empreinte) demande = { empreinte, cle: cleUnique() };
      const j = await apiSure('vis_demander', { ticket: t, lignes }, demande.cle);
      if (!j.ok) return j;
      demande = null;
      const l = (j.lignes || []).find(x => String(x.ref) === String(ref)) || (j.lignes || [])[0] || {};
      return { ok: true, etat: l.etat || (j.issue === 'transmise' ? 'warn' : 'ko'), id: j.id, issue: j.issue };
    },
    /* Tout est indisponible : le client libère sa place dans la file. */
    async liberer(id, ticket) { if (!actif || id == null || !ticket) return { ok: false }; return apiSure('vis_liberer', { id, ticket: String(ticket) }); },
    /* Le client demande un collaborateur (pièce détachée, pièce introuvable). */
    async aide(ticket, texte) { if (!actif) return { ok: true }; return apiSure('vis_aide', { ticket: ticket ? String(ticket) : null, texte: String(texte || '').slice(0, 120) }); },
    /* Statistiques : 'recherche' (une référence consultée) ou 'sans_resultat' (une recherche sans réponse). Sans attendre. */
    evenement(type, v) { if (!actif) return; const a = { type }; if (type === 'recherche') a.ref = String(v || '').slice(0, 12); else a.q = String(v || '').slice(0, 60); api('vis_evenement', a); },

    /* Sortie du mode borne : un code collaborateur ou responsable ramène à la page du site. */
    async quitter(code) {
      if (!actif) return { ok: false, msg: 'Borne de démonstration.' };
      const j = await api('vis_connexion', { verifier: true }, String(code || '').trim());
      if (j.ok && (j.role === 'poste' || j.role === 'admin')) { LS.del('session'); LS.del('cat'); location.replace(SITE); return { ok: true }; }
      return { ok: false, msg: j.msg || 'Code refusé.' };
    },
    /* Au repos, une fois par heure : reprendre la dernière version du site. */
    recharger() { fetch(location.href.split('#')[0], { cache: 'no-store' }).then(r => { if (r.ok) location.reload(); }).catch(() => {}); }
  };

  // Données lourdes ailleurs que sur le site (Supabase Storage) : config.js -> donnees: "https://…/storage/v1/object/public/borne/"
  // La balise <base> est posée par index.html, après le chargement des scripts du site.
  L.donnees = (CFG.donnees && /^https:\/\//i.test(String(CFG.donnees))) ? String(CFG.donnees).replace(/\/*$/, '/') : '';

  /* Copie locale sur la tablette : ce qui a été chargé une fois est resservi sans réseau (sw.js).
     Au repos sur l'accueil, la borne charge le reste des images et des meubles, un fichier à la fois. */
  try {
    if ('serviceWorker' in navigator && window.isSecureContext && !L.donnees) {
      navigator.serviceWorker.register(new URL('sw.js', location.href.split(/[?#]/)[0]).href).catch(() => {});
      /* Nouvelle version mise en ligne : la copie neuve vient de prendre la main. La page affichée date de l'ancienne :
         on la recharge tout de suite si personne ne s'en sert (accueil), sinon au prochain retour à l'accueil. */
      const avait = !!navigator.serviceWorker.controller; let fait = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!avait || fait) return; fait = true;
        const acc = document.getElementById('v-splash');
        if (acc && acc.classList.contains('on')) L.recharger();
        else { try { S.recharge = true; } catch (e) { setTimeout(() => L.recharger(), 60000); } }
      });
      const repos = () => { const v = document.getElementById('v-splash'); return !!v && v.classList.contains('on') && navigator.onLine !== false; };
      const chauffer = async () => {
        await navigator.serviceWorker.ready;
        const m = await fetch('prechauffe.json', { cache: 'no-store' }).then(r => r.json());
        let i = (LS.get('chauffe', {})[m.version]) || 0;
        const pas = async () => {
          if (i >= m.fichiers.length) return;
          if (!repos()) return void setTimeout(pas, 5000);
          try { const u = m.fichiers[i]; if (!(await caches.match(u))) await fetch(u); i++; if (i % 10 === 0 || i === m.fichiers.length) LS.set('chauffe', { [m.version]: i }); setTimeout(pas, 150); }
          catch (e) { setTimeout(pas, 20000); }
        };
        pas();
      };
      window.addEventListener('load', () => setTimeout(() => chauffer().catch(() => {}), 15000));
      /* Préchargement complet à la demande, pour les bornes : 5 appuis rapides sur « Service après-vente » de l'accueil.
         Rien n'est visible pour le client. Le responsable valide, la tablette copie tous les fichiers une bonne fois. */
      const panneau = () => {
        if (document.getElementById('pc-tout')) return;
        const d = document.createElement('div'); d.id = 'pc-tout';
        d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,28,46,.55);display:flex;align-items:center;justify-content:center;font-family:inherit';
        d.innerHTML = '<div style="background:#fff;border-radius:22px;padding:26px 28px;width:min(520px,88vw);box-shadow:0 30px 60px -20px rgba(15,28,46,.5);color:#0F1C2E">' +
          '<div style="font-size:21px;font-weight:800;margin-bottom:8px">Préchargement de la tablette</div>' +
          '<div id="pc-txt" style="font-size:15px;line-height:1.45;color:#44505F;margin-bottom:16px">Copie tous les meubles sur cette tablette, une bonne fois. À faire sur le wifi, tablette branchée.</div>' +
          '<div style="height:12px;border-radius:6px;background:#E9ECF1;overflow:hidden;margin-bottom:8px"><div id="pc-bar" style="height:100%;width:0;background:#0058A3;border-radius:6px;transition:width .3s"></div></div>' +
          '<div id="pc-num" style="font-size:13px;color:#5B6675;min-height:18px;margin-bottom:18px"></div>' +
          '<div style="display:flex;gap:10px;justify-content:flex-end"><button id="pc-non" style="height:52px;padding:0 20px;border-radius:14px;border:1.5px solid #D9D5CB;background:#fff;font-size:16px;font-weight:700">Fermer</button>' +
          '<button id="pc-oui" style="height:52px;padding:0 22px;border-radius:14px;border:0;background:#0058A3;color:#fff;font-size:16px;font-weight:700">Tout précharger</button></div></div>';
        document.body.appendChild(d);
        const $ = i => document.getElementById(i); let stop = false, enCours = false;
        const fr = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        $('pc-non').onclick = () => { stop = true; d.remove(); };
        $('pc-oui').onclick = async () => {
          if (enCours) return; enCours = true; $('pc-oui').style.opacity = '.4'; $('pc-txt').textContent = 'Copie en cours. Laissez cet écran ouvert. Vous pouvez fermer : la copie reprendra où elle s\'est arrêtée.';
          try {
            await navigator.serviceWorker.ready;
            const m = await fetch('prechauffe.json', { cache: 'no-store' }).then(r => r.json()), F = m.fichiers, N = F.length;
            let i = 0, fait = 0, rate = [];
            const montrer = () => { if (stop || !$('pc-bar')) return; $('pc-bar').style.width = (fait / N * 100) + '%'; $('pc-num').textContent = fr(fait) + ' fichiers sur ' + fr(N) + (rate.length ? ' · ' + fr(rate.length) + ' à reprendre' : ''); };
            const un = async u => { try { if (!(await caches.match(u))) { const r = await fetch(u); if (!r.ok) throw 0; } fait++; } catch (e) { rate.push(u); } };
            const ouvrier = async L => { while (!stop) { const k = i++; if (k >= L.length) return; await un(L[k]); if (k % 20 === 0) montrer(); } };
            let L = F; for (let tour = 0; tour < 3 && L.length && !stop; tour++) { i = 0; rate = []; await Promise.all([0, 1, 2, 3, 4, 5].map(() => ouvrier(L))); L = rate.slice(); if (L.length) await new Promise(z => setTimeout(z, 3000)); }
            montrer(); if (stop) return;
            if (!rate.length) { LS.set('chauffe', { [m.version]: N }); $('pc-txt').textContent = 'Terminé. Tous les meubles sont sur cette tablette.'; }
            else $('pc-txt').textContent = 'Presque terminé : ' + fr(rate.length) + ' fichiers n\'ont pas pu être copiés (réseau ou mémoire de la tablette). Relancez plus tard.';
          } catch (e) { $('pc-txt').textContent = 'La copie n\'a pas pu démarrer sur cet appareil.'; }
          enCours = false; $('pc-oui').style.opacity = '1';
        };
      };
      /* Un appui sur l'accueil lance le parcours du client. Sur ces deux mots seulement, on attend 0,9 s pour voir si d'autres appuis suivent :
         5 appuis rapides ouvrent le panneau ; sinon le parcours démarre comme d'habitude. */
      { let n = 0, t = 0, att = 0; const ici = e => e.target && e.target.closest && e.target.closest('#v-splash .eyebrow');
        document.addEventListener('click', e => { if (!ici(e) || e.isTrusted === false && e.detail === -1) return; e.stopPropagation(); e.preventDefault();
          const h = Date.now(); n = h - t < 900 ? n + 1 : 1; t = h; clearTimeout(att);
          if (n >= 5) { n = 0; panneau(); return; }
          att = setTimeout(() => { n = 0; const v = document.getElementById('v-splash'); if (v && v.classList.contains('on') && !document.getElementById('pc-tout')) v.dispatchEvent(new MouseEvent('click', { bubbles: false, detail: -1 })); }, 900); }, true); }
    }
  } catch (e) { /* pas de copie locale sur cet appareil : la borne marche comme avant */ }

  try { if (navigator.wakeLock) { const garder = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').catch(() => {}); }; garder(); document.addEventListener('visibilitychange', garder); } } catch (e) { /* non disponible */ }
})();
