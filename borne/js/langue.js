/* Langue de la borne : français (texte de la page) ou anglais.
   La page reste écrite en français. En anglais, chaque texte affiché est remplacé au moment où il arrive à l'écran
   (table EN pour l'interface, data/en.json pour les noms de pièces, types, couleurs et titres de notice).
   Un texte sans traduction reste en français : rien n'est inventé.
   window.LANGUE = { lang, mettre(l), t(texte), requete(q) } ; évènement "langue" sur window. */
(function () {
  'use strict';
  const EN = {
    /* barre du haut, accueil */
    "Service après-vente": "After-sales service",
    "Une vis vous manque ?": "Missing a screw?",
    "Trouvez votre pièce ici en moins d'une minute. Si nous l'avons, un collaborateur vous l'apporte.": "Find your part here in under a minute. If we have it, a co-worker brings it to you.",
    "Votre ticket": "Your ticket", "Le numéro ou le meuble": "The number or the furniture", "C'est réglé": "All done",
    "Touchez pour commencer": "Touch to start",
    /* ticket */
    "Quel est votre numéro de ticket ?": "What is your ticket number?",
    "Il est imprimé sur le ticket pris à l'entrée du service après-vente.": "It is printed on the ticket you took at the entrance of the after-sales service.",
    "Tapez le numéro imprimé sur votre ticket.": "Enter the number printed on your ticket.",
    "Mon ticket a une lettre": "My ticket has a letter", "Revenir aux chiffres": "Back to digits",
    "Touchez OK pour continuer.": "Touch OK to continue.", "Tapez le numéro de votre ticket.": "Enter your ticket number.",
    "8 chiffres maximum.": "8 digits maximum.",
    /* choix */
    "Comment trouver votre pièce ?": "How do you want to find your part?",
    "Exemple de notice": "Example from the instructions",
    "J'ai son numéro": "I have its number",
    "6 chiffres, écrits sous le dessin de la pièce dans la notice de montage.": "6 digits, written under the drawing of the part in the assembly instructions.",
    "Taper le numéro": "Enter the number",
    "Je cherche par meuble": "I search by furniture",
    "Son nom (KALLAX…) ou son type (étagère, armoire…). Vous touchez ensuite la pièce sur le meuble.": "Its name (KALLAX…) or its type (shelving unit, wardrobe…). Then you touch the part on the furniture.",
    "Chercher le meuble": "Find the furniture",
    /* référence */
    "Tapez la référence de votre pièce": "Enter the reference of your part",
    "6 chiffres pour une pièce, 8 chiffres pour l'article du meuble.": "6 digits for a part, 8 digits for the furniture article number.",
    "La pièce apparaît dès que la référence est complète.": "The part appears as soon as the reference is complete.",
    "Où trouver le numéro ?": "Where is the number?",
    "Dans la notice, sous ou à côté du dessin de la pièce, écrit à la verticale.": "In the instructions, under or next to the drawing of the part, written vertically.",
    "Voir": "View", "Voir le meuble": "View the furniture",
    "C'est un meuble : touchez-le pour voir ses pièces.": "This is a piece of furniture: touch it to see its parts.",
    "Touchez la pièce ou OK pour continuer.": "Touch the part or OK to continue.",
    "Touchez la pièce ou OK pour la commander en ligne.": "Touch the part or OK to order it online.",
    "Cette référence n'est pas dans notre base. Vérifiez-la sur la notice.": "This reference is not in our database. Check it in the instructions.",
    "Continuez si votre référence a 8 chiffres.": "Keep going if your reference has 8 digits.",
    "Tapez la référence de votre pièce.": "Enter the reference of your part.",
    "pas au comptoir": "not at the counter",
    /* fiche de la pièce */
    "Quantité": "Quantity", "C'est bien cette pièce ?": "Is this the right part?",
    "Laquelle avez-vous ?": "Which one do you have?", "Touchez votre pays. Le premier choix est celui de ce magasin.": "Tap your country. The first choice is this store's.", "Regardez la pièce que vous avez en main, puis touchez celle qui lui ressemble.": "Look at the part you have in hand, then tap the one that looks like it.", "Pas de pièce séparée": "No separate part",
    "Oui, c'est elle": "Yes, that's it", "Non, autre référence": "No, another reference", "Non, revenir au meuble": "No, back to the furniture",
    "Dimensions": "Dimensions", "Matière": "Material", "Référence": "Reference", "Désignation": "Description", "Couleur": "Colour",
    "aucune pour cette couleur": "none for this colour", "Pièce": "Part", "Notice": "Instructions",
    "Un collaborateur vous indique la marche à suivre.": "A co-worker will tell you what to do.",
    /* résultats */
    "On l'a ! On vous l'apporte.": "We have it! We'll bring it to you.",
    "On vérifie le bac et on vous appelle.": "We'll check the bin and call you.",
    "Gardez votre ticket": "Keep your ticket",
    ". Un collaborateur prépare votre pièce et vous appelle.": ". A co-worker is preparing your part and will call you.",
    ". Un collaborateur regarde si cette pièce détachée est au SAV et vous appelle.": ". A co-worker is checking whether this spare part is at the after-sales desk and will call you.",
    "Une autre pièce": "Another part", "Terminer": "Finish",
    "Bac du mural de visserie": "Bin on the fittings wall",
    "● Pas en stock au SAV": "● Not in stock at the after-sales desk", "● Pas au comptoir du SAV": "● Not at the after-sales counter",
    "Commandez-la gratuitement, livrée chez vous.": "Order it for free, delivered to your home.",
    "Scannez le code avec votre téléphone : la page de commande s'ouvre déjà sur la pièce": "Scan the code with your phone: the order page opens directly on part",
    ". Votre ticket": ". Your ticket", "sera clôturé.": "will be closed.",
    "Scannez pour commander": "Scan to order",
    "C'est noté. On vérifie pour vous.": "Noted. We'll check for you.",
    "Pièce détachée": "Spare part",
    /* recherche */
    "Quel meuble montez-vous ?": "Which furniture are you assembling?",
    "Effacer": "Clear", "Masquer le clavier": "Hide the keyboard", "Rechercher": "Search", "Démontage 3D": "3D disassembly", "Touchez ici pour écrire": "Tap here to type", "Espace": "Space",
    "Meuble, pièce ou référence": "Furniture, part or reference",
    "Meubles enregistrés": "Furniture on file", "Meuble": "Furniture", "Visserie": "Fittings",
    "Vérifiez l'orthographe ou la référence, essayez son type (étagère, armoire…) ou demandez à un collaborateur.": "Check the spelling or the reference, try its type (shelving unit, wardrobe…) or ask a co-worker.",
    /* meuble */
    "Chargement du meuble…": "Loading the furniture…", "Pièces": "Parts",
    "Meuble 3D indisponible pour le moment.": "3D furniture unavailable for the moment.",
    "Touchez le meuble pour le démonter": "Touch the furniture to take it apart",
    "Touchez une vis ou une pièce pour voir sa référence": "Touch a screw or a part to see its reference",
    "Que cherchez-vous ?": "What are you looking for?",
    "Touchez une vis ou son étiquette. À côté : tout revoir.": "Touch a screw or its label. Beside it: see everything.",
    "Avec le démontage en 3D": "With 3D disassembly",
    "Sans la 3D pour l'instant": "No 3D yet",
    "Vis et pièces détachées seulement": "Screws and spare parts only",
    "Monté": "Assembled", "Démonté": "Taken apart", "Démonter": "Take apart", "Remonter": "Reassemble", "Démontage": "Disassembly",
    "Mesures réelles de chaque panneau. Vis placées d'après la notice. Teintes indicatives.": "Real measurements of each panel. Screws placed according to the instructions. Colours are indicative.",
    "Cotes des dessins techniques IKEA (PDoc). Démontage dans l'ordre inverse de la notice. Teintes indicatives.": "Dimensions from IKEA technical drawings (PDoc). Disassembly in the reverse order of the instructions. Colours are indicative.",
    "Cotes des dessins techniques IKEA (PDoc). La porte est montrée avec la poignée en haut du côté libre, comme sur les photos. Teintes indicatives.": "Dimensions from IKEA technical drawings (PDoc). The door is shown with the handle at the top of the free side, as in the photos. Colours are indicative.",
    "Panneaux, rails et profilés : cotes des dessins techniques IKEA (PDoc). Roulettes, guides et sections des profilés : dessinés d'après la notice. Le caisson PAX n'est pas dessiné. Démontage dans l'ordre inverse de la notice. Teintes indicatives.": "Panels, rails and profiles: dimensions from IKEA technical drawings (PDoc). Castors, guides and profile sections: drawn from the instructions. The PAX frame is not drawn. Disassembly in the reverse order of the instructions. Colours are indicative.",
    "Visserie au comptoir": "Fittings at the counter", "Pièces détachées du meuble": "Spare parts of the furniture",
    "Aussi dans le sachet · pas au comptoir": "Also in the bag · not at the counter",
    "Chaque panneau a sa référence, différente selon la couleur du meuble. Les mesures, elles, sont les mêmes.": "Each panel has its own reference, which changes with the colour of the furniture. The measurements stay the same.",
    "Meuble 3D : mesures réelles de chaque panneau ; position des vis d'après la notice.": "3D furniture: real measurements of each panel; screw positions according to the instructions.",
    "Touchez un numéro sur la notice ou dans la liste.": "Touch a number on the instructions or in the list.",
    "pièce détachée": "spare part", "sans référence pour cette couleur": "no reference for this colour",
    "Pas rangée au comptoir. Touchez la pièce pour la commander gratuitement sur IKEA.fr.": "Not kept at the counter. Touch the part to order it for free on IKEA.fr.",
    "Aucune vis de ce meuble n'est rangée au comptoir.": "None of the screws of this furniture are kept at the counter.",
    "Pas de photo de ce meuble sur ikea.com": "No photo of this furniture on ikea.com",
    "Démontage 3D : en préparation pour ce meuble": "3D disassembly: in preparation for this furniture",
    "Notice de montage : ce meuble n'est pas dans la base des notices.": "Assembly instructions: this furniture is not in the instructions database.",
    "Notice de montage : pas encore enregistrée pour ce meuble.": "Assembly instructions: not on file yet for this furniture.",
    "créée par un magasin": "created by a store",
    "Référence créée par un magasin IKEA : un collaborateur la vérifie avec vous.": "Reference created by an IKEA store: a co-worker will check it with you.",
    /* veille, hors ligne, sortie */
    "Toujours là ?": "Still there?", "L'écran revient à l'accueil dans": "The screen returns to the start in", "s.": "s.",
    "Continuer": "Continue", "Recommencer": "Start again",
    "Hors ligne. Reconnexion en cours…": "Offline. Reconnecting…",
    "Connexion impossible pour le moment. Adressez-vous à un collaborateur.": "No connection for the moment. Please ask a co-worker.",
    "Le numéro de ticket n'est pas reconnu. Revenez en arrière et retapez-le.": "The ticket number is not recognised. Go back and enter it again."
  };
  /* phrases à trous : [modèle, fabrique]. tr() traduit un morceau (nom de meuble et couleur, titre…) */
  const s2 = n => (+n > 1 ? 's' : '');
  const refs = x => x.replace(/\bla (\d)/g, '$1').replace(/ et /g, ' and ').replace(/\(au comptoir\)/g, '(at the counter)');
  const PAT = [
    [/^Retour à l'accueil dans (\d+) s$/, m => 'Back to start in ' + m[1] + ' s'],
    [/^Encore (\d+) chiffres?\.$/, m => m[1] + ' more digit' + s2(m[1]) + '.'],
    [/^(\d+) caractères maximum\.$/, m => m[1] + ' characters maximum.'],
    [/^(\d+) résultats? pour « (.*) »$/, m => m[1] + ' result' + s2(m[1]) + ' for “' + m[2] + '”'],
    [/^Aucun meuble trouvé pour « (.*) »$/, m => 'No furniture found for “' + m[1] + '”'],
    [/^… et (\d+) autres\. Ajoutez la couleur ou la dimension pour affiner\.$/, m => '… and ' + m[1] + ' more. Add the colour or the size to narrow down.'],
    [/^Et dans (\d+) autres? meubles?$/, m => 'And in ' + m[1] + ' other item' + s2(m[1])],
    [/^Dans (.+)$/, m => 'In ' + tr(m[1])],
    [/^Quincaillerie de : (.+)$/, m => 'Hardware for: ' + tr(m[1])],
    [/^× (\S+) ou (.+)$/, m => '× ' + m[1] + ' or ' + m[2].replace(/ ou /g, ' or ')],
    [/^Réf\. (.+)$/, m => 'Ref. ' + tr(m[1])],
    [/^n° (.+)$/, m => 'no. ' + m[1]],
    [/^(\d+) couleurs$/, m => m[1] + ' colours'],
    [/^La référence (\d+) n'est pas dans notre base\. Vérifiez-la sur la notice\.$/, m => 'Reference ' + m[1] + ' is not in our database. Check it in the instructions.'],
    [/^Notice (.+?) · (.+)$/, m => m[1] + ' instructions · ' + tr(m[2])],
    [/^Notice, (.+)$/, m => 'Instructions, ' + tr(m[1])],
    [/^Notice de montage : (\d+) éditions? enregistrées?\. Un collaborateur peut vous l'imprimer\.$/, m => 'Assembly instructions: ' + m[1] + ' edition' + s2(m[1]) + ' on file. A co-worker can print it for you.'],
    [/^Meuble 3D : cotes des dessins techniques IKEA \(PDoc\) ; démontage dans l'ordre inverse de la notice (.+)\.$/, m => '3D furniture: dimensions from IKEA technical drawings (PDoc); disassembly in the reverse order of instructions ' + m[1] + '.'],
    [/^Le code ouvre la (\d+)\. Si votre pièce porte un autre numéro \((.+)\), tapez-le sur la page\.$/, m => 'The code opens ' + m[1] + '. If your part carries another number (' + m[2] + '), type it on the page.'],
    [/^Pour votre (.+), IKEA donne aussi (.+) : la même pièce, compatible\.$/, m => 'For your ' + tr(m[1]) + ', IKEA also lists ' + refs(m[2]) + ': the same part, compatible.'],
    [/^Pour votre (.+), IKEA donne la (\d+) et la (\d+) : la même pièce, compatible\. Le comptoir a la (\d+)\.$/, m => 'For your ' + tr(m[1]) + ', IKEA lists ' + m[2] + ' and ' + m[3] + ': the same part, compatible. The counter has ' + m[4] + '.'],
    [/^Pour votre (.+), la notice donne la (\d+) : la même vis, en finition zinguée\. Le comptoir a la (\d+), en noir\.$/, m => 'For your ' + tr(m[1]) + ', the instructions list ' + m[2] + ': the same screw, in a galvanised finish. The counter has ' + m[3] + ', in black.'],
    [/^Pour votre (.+), la référence est la (\d+), qui n'est pas au comptoir\. Un collaborateur vous indique la marche à suivre\.$/, m => 'For your ' + tr(m[1]) + ', the reference is ' + m[2] + ', which is not at the counter. A co-worker will tell you what to do.'],
    [/^Pas au comptoir\. Pour votre (.+), IKEA donne la clé 100092 : même clé de 4 mm, plus longue\. Elle est au comptoir\.$/, m => 'Not at the counter. For your ' + tr(m[1]) + ', IKEA lists Allen key 100092: the same 4 mm key, longer. It is at the counter.'],
    [/^Voir la (\d+)$/, m => 'View ' + m[1]],
    [/^Pas rangée au comptoir\. Pour votre (.+), IKEA donne aussi (.+) : la même pièce, compatible, pas au comptoir non plus\. Touchez la pièce pour la commander gratuitement sur IKEA\.fr\.$/, m => 'Not kept at the counter. For your ' + tr(m[1]) + ', IKEA also lists ' + refs(m[2]) + ': the same part, compatible, not at the counter either. Touch the part to order it for free on IKEA.fr.'],
    [/^au comptoir en noir : (\d+)$/, m => 'at the counter in black: ' + m[1]],
    [/^au comptoir, compatible : (\d+)$/, m => 'at the counter, compatible: ' + m[1]],
    [/^compatible aussi : (.+)$/, m => 'also compatible: ' + m[1]],
    [/^IKEA n'a pas de référence de panneau pour la couleur « (.+) »\. Un collaborateur vous indique la marche à suivre\.$/, m => 'IKEA has no panel reference for the colour “' + tr(m[1]) + '”. A co-worker will tell you what to do.'],
    [/^IKEA n'a pas de référence pour cette pièce en « (.+) »\. Un collaborateur vous indique la marche à suivre\.$/, m => 'IKEA has no reference for this part in “' + tr(m[1]) + '”. A co-worker will tell you what to do.'],
    [/^Référence créée par un magasin IKEA : un collaborateur la vérifie avec vous\. Autres codes pour cette pièce : (.+)\.$/, m => 'Reference created by an IKEA store: a co-worker will check it with you. Other codes for this part: ' + m[1] + '.'],
    [/^Une demande est déjà en cours pour le ticket (.+)\. Un collaborateur vous appelle\.$/, m => 'A request is already in progress for ticket ' + m[1] + '. A co-worker will call you.'],
    [/^Étapes? ([\d\s,à et-]+)$/, m => (/[^\d]/.test(m[1].trim()) ? 'Steps ' : 'Step ') + m[1].replace(/ et /g, ' and ').replace(/ à /g, ' to ')]
  ];

  let lang = 'fr', DATA = {}, BAS = {}, INV = null, charge = null;
  const suivi = new WeakMap();
  const SAUT = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CANVAS)$/;
  const sansAcc = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const norme = s => s.replace(/ /g, ' ').replace(/’/g, "'");

  /* un morceau de texte (déjà sans espaces autour) -> anglais, ou null s'il n'y a pas de traduction */
  function un(s) {
    if (s.length < 2 || !/[A-Za-zÀ-ÿ]/.test(s)) return null;
    if (EN[s] !== undefined) return EN[s];
    if (DATA[s] !== undefined) return DATA[s];
    for (const [re, f] of PAT) { const m = re.exec(s); if (m) return f(m); }
    for (const sep of [' · ', ', ']) if (s.includes(sep)) {
      let vu = false; const out = s.split(sep).map(p => { const t = un(p.trim()); if (t != null) vu = true; return t != null ? t : p; });
      if (vu) return out.join(sep);
    }
    /* suite de mots connus (nom de meuble + type + couleur) : plus long morceau d'abord */
    const mots = s.split(' '); if (mots.length > 12) return null;
    let vu = false; const out = [];
    for (let i = 0; i < mots.length;) { let ok = false;
      for (let j = mots.length; j > i; j--) { const k = mots.slice(i, j).join(' '), t = DATA[k] !== undefined ? DATA[k] : BAS[k.toLowerCase()];
        if (t !== undefined && (j - i > 1 || k.length > 2)) { out.push(t); i = j; ok = vu = true; break; } }
      if (!ok) out.push(mots[i++]); }
    /* un mot français resté au milieu : on ne mélange pas les deux langues, le texte reste tel quel */
    if (vu && out.some((x, i) => x === mots[i] && /^[a-zà-ÿ'’-]{3,}$/.test(x))) return null;
    return vu ? out.join(' ') : null;
  }
  function tr(s) { const t = un(norme(String(s)).trim()); return t != null ? t : s; }
  function texte(v) { const n = norme(v), m = /^(\s*)([\s\S]*?)(\s*)$/.exec(n), t = un(m[2]); return t == null ? null : m[1] + t + m[3]; }

  function poser(n) {
    const p = n.parentNode; if (!p || (p.nodeType === 1 && (SAUT.test(p.nodeName) || p.closest('[data-notr],#g-q,#g-ticket,#g-ref,#kb,#abc,.keys')))) return;
    const v = n.nodeValue, r = suivi.get(n);
    if (lang === 'en') { if (r && r.en === v) return; const t = texte(v); if (t != null && t !== v) { suivi.set(n, { fr: v, en: t }); n.nodeValue = t; } else suivi.delete(n); }
    else if (r) { if (r.en === v) n.nodeValue = r.fr; suivi.delete(n); }
  }
  function parcourir(racine) {
    if (racine.nodeType === 3) return poser(racine);
    if (racine.nodeType !== 1 && racine.nodeType !== 9 && racine.nodeType !== 11) return;
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); const L = []; let n; while ((n = w.nextNode())) L.push(n); L.forEach(poser);
  }
  new MutationObserver(L => { for (const m of L) { if (m.type === 'characterData') poser(m.target); else m.addedNodes.forEach(parcourir); } })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true });

  function charger() {
    if (!charge) charge = fetch('data/en.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
      DATA = d; BAS = {}; INV = {}; Object.keys(d).forEach(k => { BAS[k.toLowerCase()] = d[k].charAt(0).toLowerCase() + d[k].slice(1); INV[sansAcc(d[k])] = k; });
      if (lang === 'en' && document.body) parcourir(document.body);
    }).catch(() => { charge = null; });
    return charge;
  }
  /* mots courants tapés en anglais dans la recherche -> mot français de la base */
  const MOTS = { shelf: 'etagere', shelving: 'etagere', bookcase: 'bibliotheque', wardrobe: 'armoire', chest: 'commode', drawers: 'tiroirs', drawer: 'tiroir', bed: 'lit', desk: 'bureau', door: 'porte', doors: 'portes',
    cabinet: 'element', sofa: 'canape', chair: 'chaise', bench: 'banc', storage: 'rangement', frame: 'structure', wall: 'mural', mirror: 'miroir', white: 'blanc', black: 'noir', grey: 'gris', gray: 'gris', oak: 'chene',
    brown: 'brun', blue: 'bleu', green: 'vert', pink: 'rose', yellow: 'jaune', red: 'rouge', birch: 'bouleau', pine: 'pin', walnut: 'noyer', glass: 'verre', screw: 'vis', dowel: 'tourillon', hinge: 'charniere',
    nut: 'ecrou', washer: 'rondelle', key: 'cle', leg: 'pied', unit: '', of: '', with: 'avec', and: '' };
  function requete(q) {
    if (lang !== 'en' || !q) return q; const n = sansAcc(q).trim();
    if (INV && INV[n]) return INV[n];
    return n.split(/\s+/).map(w => (MOTS[w] !== undefined ? MOTS[w] : w)).filter(Boolean).join(' ') || q;
  }
  function mettre(l) {
    l = l === 'en' ? 'en' : 'fr'; if (l === lang) return; lang = l; document.documentElement.lang = l;
    if (l === 'en') charger(); if (document.body) parcourir(document.body);
    window.dispatchEvent(new CustomEvent('langue', { detail: l }));
  }
  window.LANGUE = { get lang() { return lang; }, mettre, t: s => (lang === 'en' ? tr(s) : s), requete, charger };
  /* la table des données se charge au repos, pour que le passage en anglais soit immédiat */
  window.addEventListener('load', () => setTimeout(charger, 2500));
})();
