'use strict';
/* =====================================================================
   LED : pilotage des contrôleurs WLED depuis la tablette du collaborateur.
   Le contrôleur est sur le wifi local ; la tablette lui parle directement.
   WLED : POST http://<adresse>/json/state  — pilotage LED par LED avec "seg.i".
   ===================================================================== */
const PALETTE = ['00FF00', '00B0FF', 'FF00C8', 'FFB000'];   // une couleur par demande
const Leds = {
  etat: {},                 // id contrôleur -> { ok, msg, t }
  url(adresse) { const a = String(adresse || '').trim().replace(/\/+$/, ''); return !a ? '' : (/^https?:\/\//i.test(a) ? a : 'http://' + a); },
  async requete(url, opts) {
    const ctl = new AbortController(); const m = setTimeout(() => ctl.abort(), 4000);
    const o = Object.assign({ signal: ctl.signal, cache: 'no-store' }, opts || {});
    // Adresse IP ou nom en .local : Chrome sait seul que la cible est sur le réseau local.
    // Pour un autre nom d'hôte, on le lui indique.
    let hote = ''; try { hote = new URL(url).hostname; } catch (e) { /* adresse invalide : fetch le dira */ }
    if (!/^[\d.]+$/.test(hote) && !/\.local$/i.test(hote) && hote !== 'localhost' && !hote.startsWith('[')) o.targetAddressSpace = 'local';
    try { return await fetch(url, o);
    } finally { clearTimeout(m); }
  },
  async poster(c, corps) {
    const r = await Leds.requete(Leds.url(c.adresse) + '/json/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    if (!r.ok) throw new Error('réponse ' + r.status);
  },
  async charger() {
    const j = await api('vis_leds');
    if (j.ok) S.leds = { controleurs: j.controleurs, leds: j.leds };
    return j;
  },
  carte() { const m = {}; for (const l of S.leds.leds) m[l.place] = l; return m; },
  configure() { return S.leds.controleurs.some(c => c.adresse); },
  // Avant d'allumer, on regarde l'état du contrôleur. S'il vient d'être rebranché (éteint, ou effet en cours),
  // on l'allume et on met toute la bande au noir. Sinon on ne touche qu'aux LED concernées :
  // deux tablettes peuvent ainsi allumer des cases en même temps sans s'effacer l'une l'autre.
  async preparer(c) {
    const r = await Leds.requete(Leds.url(c.adresse) + '/json/state');
    if (!r.ok) throw new Error('réponse ' + r.status);
    const e = await r.json();
    const fige = e && e.seg && e.seg[0] && e.seg[0].frz === true;
    if (!e || e.on !== true || !fige) {
      await Leds.poster(c, { on: true, bri: 255, tt: 0 });
      await Leds.poster(c, { seg: { id: 0, i: [0, Math.max(1, c.nb_leds || 1), '000000'] } });
    }
  },
  // plages : [{ debut, fin, couleur }] pour un contrôleur
  async envoyer(c, plages, sansPreparation) {
    if (!c || !c.adresse || !plages.length) return true;
    const nb = Math.max(1, c.nb_leds || 1), i = [];
    for (const p of plages) i.push(Math.max(0, Math.min(p.debut, nb - 1)), Math.max(1, Math.min(p.fin + 1, nb)), p.couleur);
    try {
      if (!sansPreparation) await Leds.preparer(c);
      await Leds.poster(c, { seg: { id: 0, i } });
      Leds.etat[c.id] = { ok: true, t: Date.now() };
      return true;
    } catch (e) {
      Leds.etat[c.id] = { ok: false, t: Date.now(), msg: e.name === 'AbortError' ? 'pas de réponse' : (e.message || 'injoignable') };
      return false;
    }
  },
  // Regroupe des places par contrôleur et envoie la couleur demandée ('000000' = éteint)
  async peindre(places, couleurDe) {
    const carte = Leds.carte(), parCtrl = {};
    for (const pl of places) { const l = carte[pl]; if (l) (parCtrl[l.controleur] = parCtrl[l.controleur] || []).push({ debut: l.debut, fin: l.fin, couleur: couleurDe(pl) }); }
    for (const c of S.leds.controleurs) if (parCtrl[c.id]) await Leds.envoyer(c, parCtrl[c.id]);
  },
  async allumer(places, couleur) {
    const duree = Math.max(5, Number(param('led_duree_s', 30)) || 30) * 1000;
    for (const p of places) S.lit[p] = { fin: Date.now() + duree, couleur: couleur || String(param('led_couleur', '00FF00')) };
    if (Leds.configure()) await Leds.peindre(places, pl => S.lit[pl].couleur);
  },
  async eteindre(places) {
    if (places) {
      for (const p of places) delete S.lit[p];
      if (Leds.configure()) await Leds.peindre(places, () => '000000');
    } else {                      // tout éteindre : la bande entière au noir
      S.lit = {};
      for (const c of S.leds.controleurs) if (c.adresse) await Leds.envoyer(c, [{ debut: 0, fin: Math.max(1, c.nb_leds || 1) - 1, couleur: '000000' }]);
    }
  },
  // LED blanche de repérage pendant le réglage : on éteint l'ancienne position, on allume la nouvelle
  async curseur(cid, pos) {
    const c = S.leds.controleurs.find(x => x.id === cid); if (!c) return;
    const plages = [];
    if (Leds.dernierCurseur && Leds.dernierCurseur.cid === cid && Leds.dernierCurseur.pos !== pos) plages.push({ debut: Leds.dernierCurseur.pos, fin: Leds.dernierCurseur.pos, couleur: '000000' });
    plages.push({ debut: pos, fin: pos, couleur: 'FFFFFF' });
    await Leds.envoyer(c, plages);
    Leds.dernierCurseur = { cid, pos };
  },
  // Extinction automatique à l'échéance
  tic() {
    const maintenant = Date.now(), finies = Object.keys(S.lit).filter(p => S.lit[p].fin < maintenant);
    if (!finies.length) return;
    for (const p of finies) delete S.lit[p];
    if (Leds.configure()) Leds.peindre(finies, () => '000000').then(rendreDoux); else rendreDoux();
  },
  async tester(c) {
    try {
      const r = await Leds.requete(Leds.url(c.adresse) + '/json/info');
      if (!r.ok) throw new Error('réponse ' + r.status);
      const j = await r.json();
      return { ok: true, nom: j.name, version: j.ver, nb: j.leds && j.leds.count };
    } catch (e) {
      return { ok: false, msg: e.name === 'AbortError' ? 'pas de réponse en 4 secondes' : (e.message || 'injoignable') };
    }
  }
};
setInterval(() => { if (S.ecran === 'poste') Leds.tic(); }, 1000);

// ---------- Onglet « Mural LED »
function vueMural() {
  const carte = Leds.carte();
  const parPlace = {};
  for (const p of S.pieces) if (p.actif !== false) for (const pl of p.pl) (parPlace[pl] = parPlace[pl] || []).push(p);
  const places = [...new Set(Object.keys(parPlace).concat(Object.keys(carte)))].sort(triPlace);
  const zones = {};
  for (const pl of places) { const z = (/^[A-Z-]+/.exec(pl) || ['Autres'])[0]; (zones[z] = zones[z] || []).push(pl); }
  const lit = Object.keys(S.lit).filter(p => S.lit[p].fin > Date.now()).sort(triPlace);
  const pannes = S.leds.controleurs.filter(c => Leds.etat[c.id] && !Leds.etat[c.id].ok);
  let h = '<div class="card"><h2>Mural de visserie</h2>';
  if (!Leds.configure()) h += '<div class="msg info">Aucun contrôleur LED n\'est configuré. Les cases s\'allument seulement à l\'écran. ' + (S.role === 'admin' ? 'Réglez les LED plus bas.' : 'Le responsable règle les LED depuis cet onglet.') + '</div>';
  for (const c of pannes) h += '<div class="msg ko">Contrôleur « ' + esc(c.nom || c.id) + ' » injoignable (' + esc(Leds.etat[c.id].msg) + '). La place reste affichée à l\'écran.</div>';
  if (lit.length) h += '<div class="msg ok"><span class="place">' + esc(lit.join(' · ')) + '</span> allumée' + (lit.length > 1 ? 's' : '') + ' <button class="sec sm" data-a="ledEteindre">Tout éteindre</button></div>';
  h += '<p class="small mut">Touchez une case pour l\'allumer. Jaune : plusieurs références à la même place. Pointillés : pas de LED associée.</p>';
  for (const z of Object.keys(zones).sort()) {
    h += '<h3>Zone ' + esc(z) + '</h3><div class="wall">';
    for (const pl of zones[z]) {
      const ps = parPlace[pl] || [];
      h += '<button class="cell ' + (ps.length ? 'full ' : '') + (ps.length > 1 ? 'two ' : '') + (carte[pl] ? '' : 'sansled ') + (S.lit[pl] && S.lit[pl].fin > Date.now() ? 'lit' : '') + '" data-a="ledCase" data-v="' + esc(pl) + '">' + esc(pl) + '<span>' + (ps.map(p => esc(p.ref)).join('<br>') || '—') + '</span></button>';
    }
    h += '</div>';
  }
  const sans = S.pieces.filter(p => p.actif !== false && !p.pl.length);
  if (sans.length) h += '<p class="small mut">Sans place : ' + sans.map(p => esc(p.ref)).join(', ') + '</p>';
  h += '</div>';
  if (S.role === 'admin') h += vueReglageLeds(places, carte);
  return h;
}

function vueReglageLeds(places, carte) {
  const f = S.poste;
  if (!f.ctrls) f.ctrls = S.leds.controleurs.length ? S.leds.controleurs.map(c => Object.assign({}, c)) : [{ id: 1, nom: 'Mural 1', adresse: '', nb_leds: 0 }];
  let h = '<div class="card"><h3>Réglage des LED — contrôleurs</h3><p class="small mut">Adresse IP du contrôleur WLED sur le wifi (exemple : 192.168.1.50). La tablette doit être sur le même wifi.</p>';
  f.ctrls.forEach((c, i) => {
    const t = f.ctrlTest && f.ctrlTest[i];
    h += '<div class="champs" style="margin-bottom:.6rem"><label>Nom<input id="c_nom' + i + '" data-i="ctrlChamp" data-k="nom" data-n="' + i + '" value="' + esc(c.nom) + '"></label>' +
      '<label>Adresse IP<input id="c_adr' + i + '" data-i="ctrlChamp" data-k="adresse" data-n="' + i + '" value="' + esc(c.adresse) + '" inputmode="decimal" autocomplete="off"></label>' +
      '<label>Nombre de LED<input id="c_nb' + i + '" data-i="ctrlChamp" data-k="nb_leds" data-n="' + i + '" value="' + esc(c.nb_leds || '') + '" inputmode="numeric"></label>' +
      '<div class="row" style="align-items:end"><button class="sec sm" data-a="ctrlTester" data-v="' + i + '">Tester</button>' + (f.ctrls.length > 1 ? '<button class="sec sm" data-a="ctrlRetirer" data-v="' + i + '">Retirer</button>' : '') + '</div></div>';
    if (t) h += '<div class="msg ' + (t.ok ? 'ok' : 'ko') + '">' + (t.ok ? 'Contrôleur trouvé : ' + esc(t.nom || '') + ', WLED ' + esc(t.version || '?') + ', ' + esc(t.nb) + ' LED.' : 'Contrôleur injoignable : ' + esc(t.msg) + '. Vérifiez l\'adresse, le wifi, et l\'autorisation « réseau local » de Chrome pour ce site.') + '</div>';
  });
  h += '<div class="row"><button class="sec sm" data-a="ctrlAjouter">Ajouter un contrôleur</button><button data-a="ctrlEnregistrer">Enregistrer les contrôleurs</button></div></div>';

  if (S.leds.controleurs.length) {
    const sel = f.ledSel || places.find(p => !carte[p]) || places[0] || '';
    const cid = f.ledCtrl || S.leds.controleurs[0].id;
    const actuel = carte[sel];
    h += '<div class="card"><h3>Réglage des LED — associer une place à ses LED</h3>' +
      '<p class="small mut">Choisissez une place, déplacez la LED blanche jusqu\'au bac, puis marquez le début et la fin.</p>' +
      '<div class="champs"><label>Place<select id="led_place" data-i="ledPlace">' + places.map(p => '<option value="' + esc(p) + '"' + (p === sel ? ' selected' : '') + '>' + esc(p) + (carte[p] ? ' — LED ' + carte[p].debut + ' à ' + carte[p].fin : ' — à régler') + '</option>').join('') + '</select></label>' +
      '<label>Contrôleur<select id="led_ctrl" data-i="ledCtrl">' + S.leds.controleurs.map(c => '<option value="' + c.id + '"' + (c.id === cid ? ' selected' : '') + '>' + esc(c.nom || ('n° ' + c.id)) + '</option>').join('') + '</select></label></div>' +
      '<div class="row" style="margin:1rem 0"><button class="sec" data-a="ledPos" data-v="-10">−10</button><button class="sec" data-a="ledPos" data-v="-1">−1</button><b class="place">LED ' + f.ledPos + '</b><button class="sec" data-a="ledPos" data-v="1">+1</button><button class="sec" data-a="ledPos" data-v="10">+10</button></div>' +
      '<div class="row"><button class="sec" data-a="ledDebut">Début = ' + f.ledPos + '</button><button class="sec" data-a="ledFin">Fin = ' + f.ledPos + '</button>' +
      '<span>Début <b>' + (f.ledDebut == null ? '—' : f.ledDebut) + '</b> · Fin <b>' + (f.ledFin == null ? '—' : f.ledFin) + '</b></span>' +
      '<button data-a="ledEnregistrer"' + (f.ledDebut == null || f.ledFin == null || !sel ? ' disabled' : '') + '>Enregistrer ' + esc(sel) + '</button>' +
      (actuel ? '<button class="sec" data-a="ledRetirer" data-v="' + esc(sel) + '">Retirer l\'association</button>' : '') + '</div></div>';
  }
  return h;
}

Object.assign(A, {
  async ledCase(pl) {
    if (S.lit[pl] && S.lit[pl].fin > Date.now()) await Leds.eteindre([pl]); else await Leds.allumer([pl]);
  },
  async ledEteindre() { await Leds.eteindre(); },
  async ledPiece(ref) {
    const p = P(ref); if (!p) return;
    if (!p.pl.length) { toast('Cette référence n\'a pas de place enregistrée.', 'ko'); return; }
    await Leds.allumer(p.pl);
    const sansLed = p.pl.filter(x => !Leds.carte()[x]);
    toast('Place ' + p.pl.join(' + ') + (Leds.configure() && sansLed.length ? ' (pas de LED pour ' + sansLed.join(', ') + ')' : ''), 'ok');
  },
  ctrlChamp(v, el) { const c = S.poste.ctrls[+el.dataset.n]; c[el.dataset.k] = el.dataset.k === 'nb_leds' ? (parseInt(v, 10) || 0) : v; },
  ctrlAjouter() { const l = S.poste.ctrls; l.push({ id: Math.max(0, ...l.map(c => c.id)) + 1, nom: 'Mural ' + (l.length + 1), adresse: '', nb_leds: 0 }); },
  ctrlRetirer(i) { S.poste.ctrls.splice(+i, 1); },
  async ctrlTester(i) {
    const c = S.poste.ctrls[+i]; S.poste.ctrlTest = S.poste.ctrlTest || {};
    if (!c.adresse) { S.poste.ctrlTest[i] = { ok: false, msg: 'adresse vide' }; return; }
    const t = await Leds.tester(c); S.poste.ctrlTest[i] = t;
    if (t.ok && t.nb) c.nb_leds = t.nb;
  },
  async ctrlEnregistrer() {
    const j = await api('vis_leds_enregistrer', { controleurs: S.poste.ctrls });
    if (!j.ok) return erreur(j);
    await Leds.charger(); S.poste.ctrls = null; toast('Contrôleurs enregistrés.', 'ok');
  },
  ledPlace(v) { const f = S.poste; f.ledSel = v; const l = Leds.carte()[v]; f.ledDebut = l ? l.debut : null; f.ledFin = l ? l.fin : null; if (l) { f.ledPos = l.debut; f.ledCtrl = l.controleur; } },
  ledCtrl(v) { S.poste.ledCtrl = +v; },
  async ledPos(d) {
    const f = S.poste; const cid = f.ledCtrl || (S.leds.controleurs[0] && S.leds.controleurs[0].id);
    const c = S.leds.controleurs.find(x => x.id === cid); const max = Math.max(0, ((c && c.nb_leds) || 1) - 1);
    f.ledPos = Math.min(max, Math.max(0, f.ledPos + (+d)));
    await Leds.curseur(cid, f.ledPos);
  },
  ledDebut() { S.poste.ledDebut = S.poste.ledPos; },
  ledFin() { S.poste.ledFin = S.poste.ledPos; },
  async ledEnregistrer() {
    const f = S.poste; const carte = Leds.carte();
    const places = [...new Set(S.pieces.flatMap(p => p.pl).concat(Object.keys(carte)))].sort(triPlace);
    const sel = f.ledSel || places.find(p => !carte[p]) || places[0];
    const cid = f.ledCtrl || S.leds.controleurs[0].id;
    const debut = Math.min(f.ledDebut, f.ledFin), fin = Math.max(f.ledDebut, f.ledFin);
    const conflit = S.leds.leds.find(l => l.place !== sel && l.controleur === cid && l.debut <= fin && l.fin >= debut);
    const j = await api('vis_leds_enregistrer', { leds: [{ place: sel, controleur: cid, debut, fin }] });
    if (!j.ok) return erreur(j);
    await Leds.charger();
    const suivante = places.slice(places.indexOf(sel) + 1).find(p => !Leds.carte()[p]);
    f.ledSel = suivante || sel; f.ledDebut = null; f.ledFin = null; f.ledPos = fin + 1;
    toast(sel + ' : LED ' + debut + ' à ' + fin + (conflit ? ' — attention, chevauche ' + conflit.place : ''), conflit ? 'ko' : 'ok');
    await Leds.curseur(cid, f.ledPos);
  },
  async ledRetirer(pl) {
    const j = await api('vis_leds_enregistrer', { retirer: [pl] });
    if (!j.ok) return erreur(j);
    await Leds.charger(); S.poste.ledDebut = null; S.poste.ledFin = null; toast('Association retirée.', 'ok');
  }
});
