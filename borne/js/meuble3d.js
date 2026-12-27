/* =====================================================================
   MEUBLE EN 3D : démontage animé, pièces cliquables, synchronisé avec la borne.
   Chargé en module. Expose window.M3D. La borne garde le même canevas entre deux rendus.
   ===================================================================== */
import * as THREE from '../lib/three/build/three.module.js';
import { OrbitControls } from '../lib/three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from '../lib/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../lib/three/examples/jsm/environments/RoomEnvironment.js';

const doux = t => t * t * (3 - 2 * t);   /* départ et arrivée en douceur, sans pointe de vitesse au milieu */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

class Helice extends THREE.Curve {
  constructor(r, len, pas) { super(); this.r = r; this.len = len; this.tours = len / pas; }
  getPoint(t, o = new THREE.Vector3()) { const a = t * this.tours * Math.PI * 2; return o.set(Math.cos(a) * this.r, this.len / 2 - t * this.len, Math.sin(a) * this.r); }
}
function texMelamine() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f6f6f3'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 236 + Math.random() * 16 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 3) + ',.35)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 230; i++) { const x0 = Math.random() * 512, a = 1.5 + Math.random() * 5, f = .004 + Math.random() * .01, v = 196 + Math.random() * 40 | 0;
    g.strokeStyle = 'rgba(' + v + ',' + (v - 4) + ',' + (v - 10) + ',' + (.18 + Math.random() * .3) + ')'; g.lineWidth = .6 + Math.random() * 2.2; g.beginPath();
    for (let y = 0; y <= 512; y += 8) { const x = x0 + Math.sin(y * f + i) * a; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ombreContact() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  r.addColorStop(0, 'rgba(20,35,55,.30)'); r.addColorStop(.55, 'rgba(20,35,55,.10)'); r.addColorStop(1, 'rgba(20,35,55,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}
function fabriquerVis({ len, d, mat, tete }) {
  const g = new THREE.Group(), rot = new THREE.Group(); g.add(rot);
  rot.add(new THREE.Mesh(new THREE.CylinderGeometry(d * .33, d * .29, len, 24), mat));
  const pointe = new THREE.Mesh(new THREE.ConeGeometry(d * .29, d * .55, 24), mat); pointe.rotation.x = Math.PI; pointe.position.y = -len / 2 - d * .27; rot.add(pointe);
  const pas = d * .42, lf = len * (tete === 'euro' ? .8 : .86);
  const filet = new THREE.Mesh(new THREE.TubeGeometry(new Helice(d * .37, lf, pas), Math.round(lf / pas) * 18, d * .075, 6, false), mat); filet.position.y = -(len - lf) / 2; rot.add(filet);
  const sombre = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: .6, metalness: .4 });
  if (tete === 'fraisee') { const h = new THREE.Mesh(new THREE.CylinderGeometry(d * .78, d * .33, d * .5, 32), mat); h.position.y = len / 2 + d * .25; rot.add(h); const s6 = new THREE.Mesh(new THREE.CylinderGeometry(d * .3, d * .3, d * .06, 6), sombre); s6.position.y = len / 2 + d * .51; rot.add(s6); }
  else { const h = new THREE.Mesh(new THREE.CylinderGeometry(d * .85, d * .85, d * .32, 32), mat); h.position.y = len / 2 + d * .16; rot.add(h); const s6 = new THREE.Mesh(new THREE.CylinderGeometry(d * .28, d * .28, d * .06, 6), sombre); s6.position.y = len / 2 + d * .33; rot.add(s6); }
  const zone = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(d * 1.2, 1.1), Math.max(d * 1.2, 1.1), len + d * 1.4, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); g.add(zone);
  g.traverse(o => { if (o.isMesh && o !== zone) o.castShadow = true; }); g.userData.rot = rot; return g;
}

/* =====================================================================
   MODÈLE GÉNÉRIQUE : chaque meuble est décrit en JSON (data/m3d/<notice>.json).
   Repère : x = largeur (gauche → droite, vu de face), y = hauteur (sol = 0), z = profondeur (avant du meuble vers +z). Unité : cm.
   Quincaillerie : son axe local +Y = "dir" = sens dans lequel elle sort au démontage.
   ===================================================================== */
function evaluateur(desc, geom) {
  const P = Object.assign({}, desc.params || {}, geom || {});
  const f = expr => { const k = Object.keys(P); try { return Function(...k, '"use strict";return (' + expr + ');')(...k.map(n => P[n])); } catch (e) { console.warn('m3d : expression illisible', expr, e.message); return 0; } };
  Object.entries(desc.calc || {}).forEach(([k, e]) => { P[k] = typeof e === 'string' ? f(e) : e; });
  const ev = x => typeof x === 'string' ? f(x) : Array.isArray(x) ? x.map(ev) : x;
  return { P, ev };
}
function matieres() {
  const M = (c, r, m, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: e || 1 });
  const verre = new THREE.MeshStandardMaterial({ color: 0xd6e4ea, roughness: .05, metalness: .1, envMapIntensity: 1.6, transparent: true, opacity: .32 });
  return { zinc: M(0xc9ced5, .3, 1, 1.3), acier: M(0xe3e6ea, .3, 1, 1.2), noir: M(0x2a2d31, .35, .85, 1.2), laiton: M(0xc9a45a, .3, 1, 1.2), alu: M(0xd5d8dc, .35, .9, 1.1),
    gris_metal: M(0xa9aeb5, .4, .9, 1.1), plastique_blanc: M(0xf1f1ec, .45, 0), plastique_gris: M(0xb9bec5, .45, 0), plastique_noir: M(0x26282b, .5, 0),
    plastique_transparent: new THREE.MeshStandardMaterial({ color: 0xe8eef0, roughness: .2, metalness: 0, transparent: true, opacity: .55 }),
    bois_clair: M(0xd9b680, .85, 0), bois_brut: M(0xc8a77c, .8, 0), sombre: M(0x2a2621, .95, 0), verre, tissu: M(0x8a8f96, .95, 0), mousse: M(0xe9e1c8, .95, 0), caoutchouc: M(0x1e1f21, .8, 0) };
}
const zonePick = r => new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
/* Bibliothèque de quincaillerie. Origine et sens : voir data/m3d/LISEZMOI.md. */
const QUINC = {
  vis: (o, m) => fabriquerVis({ len: o.len || 1.6, d: o.d || .4, mat: m, tete: o.tete || 'euro' }),
  tourillon: (o, m) => { const g = new THREE.Group(), d = o.d || .8, l = o.len || 3.2;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l - .3, 16), m); g.add(c);
    [-1, 1].forEach(s => { const b = new THREE.Mesh(new THREE.CylinderGeometry(s > 0 ? d * .38 : d / 2, s > 0 ? d / 2 : d * .38, .15, 16), m); b.position.y = s * (l / 2 - .075); g.add(b); });
    g.add(zonePick(Math.max(1.3, l / 2))); return g; },
  goujon: (o, m) => { const g = new THREE.Group(), rot = new THREE.Group(); g.add(rot); const fl = o.filet || 1.1, l = o.len || 3.03, d = o.d || .7;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(d * .4, d * .4, fl, 16), m); t.position.y = -fl / 2; rot.add(t);
    const th = new THREE.Mesh(new THREE.TubeGeometry(new Helice(d * .47, fl * .9, .1), 120, .05, 5, false), m); th.position.y = -fl / 2; rot.add(th);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l - .75, 16), m); c.position.y = (l - .75) / 2; rot.add(c);
    const cou = new THREE.Mesh(new THREE.CylinderGeometry(d * .29, d * .29, .3, 12), m); cou.position.y = l - .6; rot.add(cou);
    const tete = new THREE.Mesh(new THREE.SphereGeometry(d * .48, 16, 12), m); tete.position.y = l - .3; rot.add(tete);
    g.add(zonePick(1.6)); g.userData.rot = rot; return g; },
  excentrique: (o, m, S) => { const g = new THREE.Group(), rot = new THREE.Group(); g.add(rot); const d = o.d || 1.5, h = o.h || 1.4;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, h, 28), m); c.position.y = -h / 2 + .03; rot.add(c);
    const f = new THREE.Mesh(new THREE.BoxGeometry(d * .6, .06, d * .1), S.sombre); f.position.y = .04; rot.add(f);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(d * .08, d * .17, 3), S.sombre); fl.rotation.z = -Math.PI / 2; fl.position.set(d * .33, .045, d * .23); rot.add(fl);
    const ouv = new THREE.Mesh(new THREE.BoxGeometry(d * .33, h * .36, .2), S.sombre); ouv.position.set(0, -h * .55, d / 2 - .05); rot.add(ouv);
    g.add(zonePick(1.3)); g.userData.rot = rot; return g; },
  taquet: (o, m, S) => { const g = new THREE.Group(), d = o.d || .35, l = o.len || 1.0;
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l, 12), o.tige ? S[o.tige] : S.zinc); tige.position.y = -l / 2; g.add(tige);
    const corps = new THREE.Mesh(new RoundedBoxGeometry(.92, .9, .46, 2, .08), m); corps.position.set(0, .45, -.23); g.add(corps);
    const plot = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .45, 12), m); plot.rotation.x = Math.PI / 2; plot.position.set(0, .45, .22); g.add(plot);
    g.add(zonePick(1.1)); return g; },
  clou: (o, m) => { const g = new THREE.Group(), d = o.d || 1.1, l = o.len || 2.1;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, .12, 20), m); t.position.y = .06; g.add(t);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d * .25, d * .2, l, 12), m); c.position.y = -l / 2; g.add(c); g.add(zonePick(1.1)); return g; },
  cheville: (o, m, S) => { const g = new THREE.Group(), d = o.d || 1.0, l = o.len || 2.1;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d * .45, l, 16), m); c.position.y = -l / 2; g.add(c);
    const b = new THREE.Mesh(new THREE.CircleGeometry(d * .24, 12), S.sombre); b.rotation.x = -Math.PI / 2; b.position.y = .01; g.add(b); g.add(zonePick(1.2)); return g; },
  rondelle: (o, m, S) => { const g = new THREE.Group(), d = o.d || 1.6, e = o.e || .1; g.add(new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, e, 24), m));
    const t = new THREE.Mesh(new THREE.CylinderGeometry(d * .16, d * .16, e + .02, 12), S.sombre); g.add(t); g.add(zonePick(1)); return g; },
  equerre: (o, m, S) => { const g = new THREE.Group(), a = o.a || 4, b = o.b || 4, w = o.larg || 1.5, e = o.e || .15;
    const A = new THREE.Mesh(new RoundedBoxGeometry(w, e, a, 2, Math.min(.05, e / 2.5)), m); A.position.set(0, e / 2, a / 2); g.add(A);
    const B = new THREE.Mesh(new RoundedBoxGeometry(w, b, e, 2, Math.min(.05, e / 2.5)), m); B.position.set(0, e - b / 2, -e / 2); g.add(B);
    if (o.fente !== false) { const f = new THREE.Mesh(new THREE.BoxGeometry(w * .3, e + .02, a * .45), S.sombre); f.position.set(0, e / 2, a * .58); g.add(f); }
    g.add(zonePick(Math.max(a, b) * .6)); return g; },
  charniere: (o, m, S) => { const g = new THREE.Group(), d = o.d || 3.5, l = o.len || 5.2;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, 1.2, 28), m); cup.position.y = -.6; g.add(cup);
    const cf = new THREE.Mesh(new THREE.CylinderGeometry(d / 2 + .5, d / 2 + .5, .12, 28), m); cf.position.y = .06; g.add(cf);
    const bras = new THREE.Mesh(new RoundedBoxGeometry(1.4, .9, l, 2, .12), m); bras.position.set(0, .55, l / 2 + d / 4); g.add(bras);
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.8, .25, 4.2, 2, .08), m); base.position.set(0, .95, l + d / 4); base.rotation.x = Math.PI / 2; g.add(base);
    g.add(zonePick(3)); return g; },
  coulisse: (o, m) => { const g = new THREE.Group(), l = o.len || 40, h = o.h || 3.5, e = o.e || .9;
    const r = new THREE.Mesh(new RoundedBoxGeometry(e, h, l, 2, .12), m); g.add(r); g.add(zonePick(Math.min(6, l / 3))); return g; },
  pied: (o, m) => { const g = new THREE.Group(), d = o.d || 3, h = o.h || 10, d2 = o.d2 || d;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d2 / 2, h, 24), m); c.position.y = h / 2; g.add(c); g.add(zonePick(Math.max(1.5, h / 2))); return g; },
  roulette: (o, m, S) => { const g = new THREE.Group(), d = o.d || 4;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(d * .45, d * .45, .3, 20), m); p.position.y = .15; g.add(p);
    const roue = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, d * .45, 24), S.caoutchouc); roue.rotation.z = Math.PI / 2; roue.position.y = .3 + d / 2; g.add(roue);
    g.add(zonePick(d)); return g; },
  poignee: (o, m) => { const g = new THREE.Group(), l = o.len || 12.8, h = o.h || 3, d = o.d || 1;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l + d, 16), m); bar.rotation.z = Math.PI / 2; bar.position.y = h; g.add(bar);
    [-1, 1].forEach(s => { const p = new THREE.Mesh(new THREE.CylinderGeometry(d * .4, d * .4, h, 12), m); p.position.set(s * l / 2, h / 2, 0); g.add(p); });
    g.add(zonePick(Math.max(3, l / 2))); return g; },
  bouton: (o, m) => { const g = new THREE.Group(), d = o.d || 3, h = o.h || 2.5;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(d * .2, d * .3, h * .6, 16), m); t.position.y = h * .3; g.add(t);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, h * .4, 24), m); k.position.y = h * .8; g.add(k); g.add(zonePick(Math.max(1.5, d))); return g; },
  tube: (o, m) => { const g = new THREE.Group(), d = o.d || 2, l = o.len || 50; g.add(new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l, 24), m)); g.add(zonePick(Math.min(6, l / 3))); return g; },
  cylindre: (o, m) => { const g = new THREE.Group(), d = o.d || 1, l = o.len || 1; g.add(new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l, 20), m)); g.add(zonePick(Math.max(1, l / 2, d))); return g; },
  boite: (o, m) => { const g = new THREE.Group(), d = o.dims || [1, 1, 1]; g.add(new THREE.Mesh(new RoundedBoxGeometry(d[0], d[1], d[2], 2, Math.min(.08, Math.min(...d) / 3)), m)); g.add(zonePick(Math.max(1, Math.max(...d) / 2))); return g; },
  /* pièce composée : liste "elements" de formes simples (repère local de la pièce), pour les pièces plastiques ou spéciales sans type dédié */
  assemblage: (o, m, S) => { const g = new THREE.Group(), rot = new THREE.Group(); g.add(rot); let tourne = false, ext = 1;
    (o.elements || []).forEach(e => { let geo; const f = e.forme || 'boite';
      if (f === 'boite') { const d = e.dims || [1, 1, 1]; geo = new RoundedBoxGeometry(d[0], d[1], d[2], 2, Math.max(.005, Math.min(e.arrondi ?? .06, Math.min(...d) / 2 - .005))); ext = Math.max(ext, ...d); }
      else if (f === 'cylindre' || f === 'cone') { const d = e.d || 1, l = e.len || 1; geo = new THREE.CylinderGeometry((f === 'cone' ? (e.d2 ?? 0) : (e.d2 ?? d)) / 2, d / 2, l, e.segments || 24, 1, !!e.ouvert); ext = Math.max(ext, d, l); }
      else if (f === 'sphere') { geo = new THREE.SphereGeometry((e.d || 1) / 2, 20, 14); ext = Math.max(ext, e.d || 1); }
      /* "courbe" : tube ou fil cintré qui suit les points donnés (courbe lissée ; "droit": true = segments droits ; "ferme": true = boucle) */
      else if (f === 'courbe' && (e.points || []).length > 1) { const P = e.points.map(q => V(q[0], q[1], q[2] || 0)), c = new THREE.CatmullRomCurve3(P, !!e.ferme, 'catmullrom', e.droit ? 0 : (e.tension ?? .5));
        geo = new THREE.TubeGeometry(c, e.segments || Math.min(200, P.length * 10), (e.d || 1) / 2, 10, !!e.ferme); geo.computeBoundingBox(); { const z = geo.boundingBox.getSize(V(0, 0, 0)); ext = Math.max(ext, z.x, z.y, z.z); } }
      /* "tour" : pièce tournée autour de l'axe y, "profil" = [[rayon, hauteur], …] du bas vers le haut ("lisse": true = profil arrondi) */
      else if (f === 'tour' && (e.profil || []).length > 1) { let Q = e.profil.map(q => new THREE.Vector2(Math.max(0, q[0]), q[1])); if (e.lisse) Q = new THREE.SplineCurve(Q).getPoints(Q.length * 6).map(q => new THREE.Vector2(Math.max(0, q.x), q.y));
        geo = new THREE.LatheGeometry(Q, e.segments || 28); geo.computeBoundingBox(); { const z = geo.boundingBox.getSize(V(0, 0, 0)); ext = Math.max(ext, z.x, z.y, z.z); } }
      else if (f === 'tore') { geo = new THREE.TorusGeometry((e.d || 1) / 2, (e.e || .1) / 2, 10, 28); ext = Math.max(ext, e.d || 1); }
      else return;
      let mat = m; if (e.matiere || e.couleur) { mat = (S[e.matiere] || m).clone(); if (e.couleur) mat.color.set(e.couleur); }
      const me = new THREE.Mesh(geo, mat); if (e.pos) me.position.set(...e.pos); if (e.rot) me.rotation.set(...e.rot.map(a => a * Math.PI / 180));
      /* "teinte": true (sur l'élément, ou sur la pièce sauf "teinte": false sur l'élément) : plastique à la couleur choisie (cache, support, clip) */
      if (e.teinte === true || (o.teinte === true && e.teinte !== false && !/zinc|acier|laiton|metal/.test(e.matiere || ''))) { if (me.material === m) me.material = m.clone(); me.userData.teinte = 'plast'; }
      if (e.tourne) { rot.add(me); tourne = true; } else g.add(me); });
    g.add(zonePick(Math.max(1, ext / 2))); if (tourne) g.userData.rot = rot; return g; }
};
const MAT_DEFAUT = { vis: 'zinc', tourillon: 'bois_clair', goujon: 'zinc', excentrique: 'gris_metal', taquet: 'plastique_gris', clou: 'plastique_blanc', cheville: 'plastique_blanc', rondelle: 'zinc', equerre: 'acier',
  charniere: 'acier', coulisse: 'zinc', pied: 'plastique_noir', roulette: 'plastique_noir', poignee: 'alu', bouton: 'alu', tube: 'alu', cylindre: 'plastique_gris', boite: 'plastique_gris', assemblage: 'plastique_gris' };

/* fil du bois : coordonnées de texture tirées de la géométrie, la veine suit l'axe "fil" */
function uvBois(g, fil) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, ax = { x: 0, y: 1, z: 2 }[fil || 'x'];
  for (let i = 0; i < pos.count; i++) { const c = [pos.getX(i), pos.getY(i), pos.getZ(i)], n = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const a = n[0] >= n[1] && n[0] >= n[2] ? 0 : n[1] >= n[2] ? 1 : 2, pl = [0, 1, 2].filter(k => k !== a);
    const vA = pl.includes(ax) ? ax : pl[0], uA = pl.find(k => k !== vA); uv.setXY(i, c[uA] / 40, c[vA] / 40); }
  uv.needsUpdate = true; return g;
}
function geoPanneau(d, ev) {
  if (d.forme === 'profil') { const pr = d.profil, s = new THREE.Shape(), ep = ev(pr.ep);
    pr.points.forEach((q, i) => { if (q.q) { const v = ev(q.q); s.quadraticCurveTo(v[0], v[1], v[2], v[3]); } else { const v = ev(q); i ? s.lineTo(v[0], v[1]) : s.moveTo(v[0], v[1]); } }); s.closePath();
    const bev = Math.min(.1, ep / 4), g = new THREE.ExtrudeGeometry(s, { depth: ep - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 12 });
    g.translate(0, 0, -(ep - 2 * bev) / 2); if (pr.plan === 'zy') g.rotateY(-Math.PI / 2); else if (pr.plan === 'xz') g.rotateX(Math.PI / 2); return g; }
  if (d.forme === 'cylindre') { const r = ev(d.r), h = ev(d.h); const g = new THREE.CylinderGeometry(r, ev(d.r2 ?? d.r), h, 32); if (d.axe === 'x') g.rotateZ(Math.PI / 2); if (d.axe === 'z') g.rotateX(Math.PI / 2); return g; }
  const dm = ev(d.dims), r = Math.min(d.arrondi ?? .12, Math.min(...dm) / 2 - .01); return new RoundedBoxGeometry(dm[0], dm[1], dm[2], 2, Math.max(.01, r));
}
function orienter(obj, dir, haut) {
  const Y = V(...dir).normalize(); let H = haut ? V(...haut) : (Math.abs(Y.y) > .9 ? V(0, 0, 1) : V(0, 1, 0));
  const Z = H.clone().sub(Y.clone().multiplyScalar(H.dot(Y))).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
function construireGenerique(scene, ajouter, F) {
  const desc = F.m3d, { P, ev } = evaluateur(desc, F.geom), S = matieres(), N = Math.max(1, (desc.etapes || []).length), parCle = {}, liste = [];
  const bois = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texMelamine(), roughness: .55, metalness: 0, envMapIntensity: .9 });
  const fusion = (a, b) => { const o = Object.assign({}, a, b); if (a.demontage || b.demontage) o.demontage = Object.assign({}, a.demontage, b.demontage); delete o.copies; return o; };
  (desc.pieces || []).forEach(d => (d.copies ? d.copies.map(c => fusion(d, c)) : [d]).forEach((x, i) => liste.push(Object.assign({ _i: d.copies ? i : 0 }, x))));
  const cadres = [];
  /* étapes sans pièce pour cette taille (ex. traverses basses des seuls modèles hauts) : retirées de la frise, sans trou */
  const kDe = d => Math.min(N, Math.max(1, ev((d.demontage || {}).etape) || N));
  const vus = [...new Set(liste.filter(d => d.si === undefined || ev(d.si)).map(kDe))].sort((a, b) => a - b), rang = {};
  /* 27/12 — une vis ou une pièce portée par un tiroir (« suit ») ne sort pas tant que le tiroir est dans le meuble : elle traverserait le caisson.
     L'étape « sortir le tiroir » passe donc devant l'étape de ses vis : le tiroir sort, puis il se démonte. */
  { const parD = {}; liste.forEach(d => { if (d.cle) parD[d.cle] = d; });
    const avance = d => { const o = (d.demontage || {}).depl; if (!Array.isArray(o)) return false; try { const v = ev(o); return v[2] >= 25; } catch (e) { return false; } };
    const porteur = d => { let x = d, n = 0; while (x && x.suit && n++ < 6) { x = parD[x.suit]; if (x && avance(x)) return x; } return null; };
    liste.forEach(d => { if (d.si !== undefined && !ev(d.si)) return; const L = porteur(d); if (!L) return; const kf = kDe(d), kL = kDe(L), iL = vus.indexOf(kL), iF = vus.indexOf(kf);
      if (iL < 0 || iF < 0 || iL <= iF) return; vus.splice(iL, 1); vus.splice(vus.indexOf(kf), 0, kL); }); }
  vus.forEach((k, i) => { rang[k] = i + 1; }); const NE = Math.max(1, vus.length);
  /* 26/12 — douceur. Un meuble à portes ou à tiroirs a 25 à 40 étapes : chaque pièce n'avait que 0,15 s pour sortir, elle « sautait ».
     Chaque pièce garde maintenant au moins un quart du trajet (les sorties se chevauchent) et le démontage complet dure plus longtemps. */
  /* 27/12 — vitesse limitée. Aucune pièce ne doit « partir en éclats » : chaque pièce a le temps qu'il faut pour sa distance
     (VREF cm par seconde en moyenne, la vitesse jugée bonne sur les tiroirs du caisson ALEX). DM[étape] = plus long trajet de l'étape. */
  const VREF = 50, distDe = d => { const dm = d.demontage || {}; let v = 0; try { if (Array.isArray(dm.depl)) { const o = ev(dm.depl); v = Math.hypot(o[0], o[1], o[2]); } v += Math.abs(ev(dm.sortie) || 0); } catch (e) { /* cote illisible : ignorée */ } return v || 0; };
  const DM = {}; let DMAX = 0; liste.forEach(d => { if (d.si !== undefined && !ev(d.si)) return; const k = rang[kDe(d)] || kDe(d), v = distDe(d); if (v > (DM[k] || 0)) DM[k] = v; if (v > DMAX) DMAX = v; });
  const WF = Math.max(.9 / NE * 1.6, .27), ETAL = NE > 5 ? 1 - WF - .05 : .9, DUREE = Math.max(NE > 5 ? Math.min(4.8, 2.8 + (NE - 5) * .1) : 2.8, Math.min(8, DMAX / VREF / .5));
  /* 27/12 — les grandes pièces d'une même étape (5 tiroirs, 2 portes, 4 tablettes) ne partent plus toutes ensemble :
     elles sortent l'une après l'autre, de haut en bas. GN[étape] = combien de grandes pièces dans l'étape. */
  const GN = {}; { const G = {}; liste.forEach(d => { const dm = d.demontage || {}; if ((d.type && d.type !== 'panneau') || d.suit || dm.t0 !== undefined || !Array.isArray(dm.depl)) return;
      let v; try { v = ev(dm.depl); } catch (e) { return; } if (!(Math.hypot(v[0], v[1], v[2]) >= 25)) return; const k = rang[kDe(d)] || kDe(d); (G[k] = G[k] || []).push(d); });
    const hy = d => { try { return ev(d.pos || [0, 0, 0])[1] || 0; } catch (e) { return 0; } };
    Object.keys(G).forEach(k => { const L = G[k]; GN[k] = L.length; if (L.length < 2) return; L.sort((a, b) => hy(b) - hy(a)); L.forEach((d, i) => { d._g = i; d._gn = L.length; }); }); }
  liste.forEach(d => {
    if (d.si !== undefined && !ev(d.si)) return;
    let obj; const panneau = !d.type || d.type === 'panneau';
    if (panneau) {
      const g = geoPanneau(d, ev), mb = d.matiere && d.matiere !== 'bois';
      if (!mb) uvBois(g, d.fil);
      /* "teinte": false = panneau en bois qui garde sa couleur (ex. caisson blanc, seule la porte prend la couleur choisie) */
      const fixe = !mb && d.teinte === false, mat = mb ? (S[d.matiere] || S.plastique_gris).clone() : fixe ? bois.clone() : bois;
      if (d.couleur && mat !== bois) mat.color.set(d.couleur);
      obj = new THREE.Mesh(g, mat); obj.castShadow = obj.receiveShadow = !(d.matiere === 'verre');
      /* contour fin : deux panneaux de même couleur (porte blanche sur caisson blanc) restent distincts */
      obj.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x4a5260, transparent: true, opacity: .32 }))); if (!mb && !fixe) obj.userData.teinte = 'bois';
      (d.trous || []).forEach(t => { if (t.si !== undefined && !ev(t.si)) return; const pts = []; if (t.pts) ev(t.pts).forEach(p => pts.push(V(...p)));
        if (t.grille) { const G = t.grille, d0 = ev(G.depart), p1 = ev(G.pas), n1 = ev(G.n), p2 = G.pas2 ? ev(G.pas2) : [0, 0, 0], n2 = G.n2 ? ev(G.n2) : 1;
          for (let j = 0; j < n2; j++) for (let k = 0; k < n1; k++) pts.push(V(d0[0] + k * p1[0] + j * p2[0], d0[1] + k * p1[1] + j * p2[1], d0[2] + k * p1[2] + j * p2[2])); }
        if (!pts.length) return; const nv = { '+x': V(1, 0, 0), '-x': V(-1, 0, 0), '+y': V(0, 1, 0), '-y': V(0, -1, 0), '+z': V(0, 0, 1), '-z': V(0, 0, -1) }[t.normale] || V(0, 0, 1);
        const im = new THREE.InstancedMesh(new THREE.CircleGeometry(ev(t.r) || .19, 14), S.sombre, pts.length), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), nv), m4 = new THREE.Matrix4();
        pts.forEach((p, i) => im.setMatrixAt(i, m4.compose(p.add(nv.clone().multiplyScalar(.02)), q, V(1, 1, 1)))); obj.add(im); });
      if (d.rot) obj.rotation.set(...ev(d.rot).map(a => a * Math.PI / 180));
    } else {
      const fab = QUINC[d.type]; if (!fab) { console.warn('m3d : type inconnu', d.type); return; }
      const o = {}; ['len', 'd', 'd2', 'h', 'a', 'b', 'larg', 'e', 'filet', 'dims'].forEach(k => { if (d[k] !== undefined) o[k] = ev(d[k]); }); o.tete = d.tete; o.fente = d.fente; o.tige = d.tige; o.teinte = d.teinte;
      if (d.elements) o.elements = d.elements.map(e => { const x = Object.assign({}, e); ['dims', 'd', 'd2', 'len', 'e', 'pos', 'rot'].forEach(k => { if (x[k] !== undefined) x[k] = ev(x[k]); }); return x; });
      const mat = (S[d.matiere || MAT_DEFAUT[d.type]] || S.zinc).clone(); if (d.couleur) mat.color.set(d.couleur);
      obj = fab(o, mat, S); obj.traverse(x => { if (x.isMesh && x.material.opacity !== 0) x.castShadow = true; });
      if (d.oriente || d.dir) orienter(obj, ev(d.oriente || d.dir), d.haut ? ev(d.haut) : null); else if (d.rot) obj.rotation.set(...ev(d.rot).map(a => a * Math.PI / 180));
    }
    const dm = d.demontage || {}, k = rang[kDe(d)] || kDe(d), gn = d._gn || 1, g = d._g || 0;
    let t0, t1, s0, s1; const Wi = Math.min(.6, Math.max(WF, distDe(d) / (VREF * DUREE)));   /* part du démontage laissée à cette pièce */
    /* pas à pas : chaque étape a sa tranche ; dans la tranche, les grandes pièces sortent l'une après l'autre */
    { const a = (k - 1) / NE, w = 1 / NE, f = 1 / (1 + (gn - 1) * .75); s0 = a + (gn > 1 ? g * .75 * f * w : Math.min(.35 * w, d._i * .05 * w)); s1 = gn > 1 ? s0 + f * w : k / NE; }
    if (dm.t0 !== undefined) { t0 = ev(dm.t0); t1 = dm.t1 !== undefined ? ev(dm.t1) : Math.min(1, t0 + WF); }
    else { t0 = (k - 1) / NE * ETAL + Math.min(.05, d._i * .004) + (gn > 1 ? g * WF * .45 * Math.min(1, 4 / (gn - 1)) : 0); t0 = Math.min(t0, Math.max(0, 1 - Wi)); t1 = dm.t1 !== undefined ? ev(dm.t1) : Math.min(1, t0 + Wi); }
    /* démontage continu : la pièce portée par un tiroir attend que le tiroir soit sorti */
    if (dm.t0 === undefined && d.suit) { let L = parCle[d.suit], n = 0; while (L && !(L.off && L.off.z >= 25) && L.suit && n++ < 6) L = L.suit;
      if (L && L.off && L.off.z >= 25 && L.t1 > t0) { t0 = Math.min(L.t1, 1 - Wi * .5); t1 = Math.min(1, t0 + Wi); } }
    const dirv = (d.dir || dm.dir) ? V(...ev(d.dir || dm.dir)).normalize() : V(0, 1, 0) /* sens de sortie : "dir" de la pièce, sinon "demontage.dir" */, sortie = ev(dm.sortie) || 0;
    const ech = dm.echelle !== undefined ? ev(dm.echelle) : (panneau ? undefined : 2.4), vis = !panneau || sortie > 0;
    const p = ajouter(obj, { id: d.id, base: V(...ev(d.pos || [0, 0, 0])), off: V(...ev(dm.depl || [0, 0, 0])), t0, t1, s0, s1, vis, axe: dirv, sortie, echelle: ech, tours: dm.tours !== undefined ? ev(dm.tours) : (obj.userData.rot ? 6 : 0),
      ligne: dm.ligne !== undefined ? dm.ligne : !panneau, suit: d.suit ? parCle[d.suit] : undefined, ancre: d.ancre ? parCle[d.ancre] : undefined });
    if (d.suit && !parCle[d.suit]) console.warn('m3d : "suit" inconnu (doit être déclaré avant)', d.suit);
    if (d.cle) parCle[d.cle] = p; p.etiquette = !!d.etiquette; p.outil = !!d.outil; p.panneau = panneau; cadres.push(p);
  });
  /* position finale de chaque pièce (meuble démonté), pour cadrer la caméra et poser les étiquettes */
  const fin = new Map(); const calcFin = () => { fin.clear(); cadres.forEach(p => { const v = p.base.clone().addScaledVector(p.axe, p.sortie || 0).add(p.off); if (p.suit && fin.has(p.suit)) v.add(fin.get(p.suit)).sub(p.suit.base); fin.set(p, v); }); }; calcFin();
  const ancres = {}; const prises = [];
  const calcAncres = () => { Object.keys(ancres).forEach(k => delete ancres[k]); prises.length = 0; [...new Set(cadres.map(p => p.id))].forEach(id => { const L = cadres.filter(p => p.id === id); if (!L.length) return; const imp = L.find(p => p.etiquette); if (imp) { ancres[id] = imp; prises.push(fin.get(imp)); return; }
    const tri = L.slice().sort((a, b) => { const A = fin.get(a), B = fin.get(b); return (B.x + .5 * B.z + .15 * B.y) - (A.x + .5 * A.z + .15 * A.y); });
    ancres[id] = tri.find(p => prises.every(q => q.distanceTo(fin.get(p)) > 9)) || tri[0]; prises.push(fin.get(ancres[id])); }); }; calcAncres();
  /* boîte de ce qui se VOIT : les zones de toucher (invisibles, larges autour des pièces longues) ne comptent pas,
     sinon un lit ou une étagère en tubes est cadré deux fois trop loin */
  const boiteVue = o => { const bx = new THREE.Box3(); o.updateWorldMatrix(true, true); o.traverse(m => { if (!m.isMesh && !m.isLine) return; const mt = m.material; if (mt && !Array.isArray(mt) && mt.opacity === 0) return; if (m.visible === false) return; bx.expandByObject(m); }); return bx.isEmpty() ? new THREE.Box3().setFromObject(o) : bx; };
  const boite = (etat) => { const b = new THREE.Box3(), L = [], sav = [];
    cadres.forEach(p => { sav.push([p.obj.position.clone(), p.obj.scale.clone()]); if (etat) { p.obj.position.copy(fin.get(p)); if (p.echelle) p.obj.scale.setScalar(p.echelle); } p.obj.updateMatrixWorld(true); if (etat || !p.outil) { const bp = boiteVue(p.obj); if (!bp.isEmpty()) { b.union(bp); L.push(bp); } } });
    cadres.forEach((p, i) => { p.obj.position.copy(sav[i][0]); p.obj.scale.copy(sav[i][1]); p.obj.updateMatrixWorld(true); }); b.L = L; return b; };
  const b0 = boite(false); let b1 = boite(true);
  /* la vue 3D de la borne est en hauteur (≈ 0,72) : le champ horizontal est le plus étroit, c'est lui qui fixe la distance */
  /* 16/12 : la forme réelle de la vue est prise en compte dès qu'elle est connue (recadre), pour remplir l'écran sur toutes les tablettes */
  let forme = .72;
  /* cadrage exact : on projette les 8 coins de la boîte et on recule juste assez pour qu'ils tiennent tous dans le champ */
  /* cadrage serré : on projette les coins de CHAQUE pièce (pas ceux de la boîte d'ensemble, souvent vide aux coins),
     on recentre sur la silhouette, puis on recule juste assez pour que tout tienne dans le champ */
  const vise = (b, dir, marge) => { const d = V(...dir).normalize(), f = d.clone().negate();
    const R = new THREE.Vector3().crossVectors(f, V(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, f), tv = Math.tan(17 * Math.PI / 180) * .84, th = Math.tan(17 * Math.PI / 180) * forme * .96; /* .84 : en haut le bandeau, en bas les boutons */
    const pts = []; (b.L && b.L.length ? b.L : [b]).forEach(x => { for (let i = 0; i < 8; i++) pts.push(V(i & 1 ? x.max.x : x.min.x, i & 2 ? x.max.y : x.min.y, i & 4 ? x.max.z : x.min.z)); });
    const c = b.getCenter(new THREE.Vector3()); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pts.forEach(p => { const q = p.clone().sub(c), x = q.dot(R), y = q.dot(U); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    c.addScaledVector(R, (x0 + x1) / 2).addScaledVector(U, (y0 + y1) / 2); let dist = 0;
    pts.forEach(p => { const q = p.clone().sub(c), a = q.dot(d); dist = Math.max(dist, a + Math.abs(q.dot(R)) / th, a + Math.abs(q.dot(U)) / tv); });
    return { cam: c.clone().addScaledVector(d, dist * marge), tgt: c }; };
  /* 16/12 — aération du démonté. Un meuble haut et étroit (armoire) ne remplissait qu'un quart de la largeur de la vue : les pièces
     restaient serrées et illisibles sur la tablette. On mesure la silhouette du démonté vue par la caméra ; si elle est bien plus
     étroite que la vue, on allonge les déplacements des pièces dans le sens où il reste de la place (côtés et profondeur, ou hauteur).
     Seuls les DÉPLACEMENTS sont allongés : les pièces gardent leur taille, leur sens de sortie et leur ordre.
     "aere": false dans le modèle coupe ce réglage ; "aere": 1.5 impose un facteur. */
  if (desc.aere !== false) {
    const dD = V(...((desc.vue || {}).demonte || [.52, .42, .74])).normalize(), fD = dD.clone().negate();
    const RD = new THREE.Vector3().crossVectors(fD, V(0, 1, 0)).normalize(), UD = new THREE.Vector3().crossVectors(RD, fD);
    const mes = b => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; (b.L && b.L.length ? b.L : [b]).forEach(x => { for (let i = 0; i < 8; i++) { const q = V(i & 1 ? x.max.x : x.min.x, i & 2 ? x.max.y : x.min.y, i & 4 ? x.max.z : x.min.z), a = q.dot(RD), c = q.dot(UD); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); } }); return [x1 - x0, y1 - y0]; };
    const etirer = (k, vertical) => cadres.forEach(p => { const s = (p.sortie || 0) * (k - 1);
      if (vertical) { p.off.y = p.off.y * k + p.axe.y * s; } else { p.off.x = p.off.x * k + p.axe.x * s; p.off.z = p.off.z * k + p.axe.z * s; } });
    const FA = .86 * .96, FV = .84; /* forme moyenne de la vue (tablette en paysage ou en portrait) ; le cadrage exact se refait ensuite */
    if (typeof desc.aere === 'number') { etirer(desc.aere, false); calcFin(); b1 = boite(true); }
    else for (let it = 0; it < 3; it++) { const [ex, ey] = mes(b1), rx = ex / FA, ry = ey / FV; let k = 1, vert = false;
      if (rx < ry * .8) k = Math.min(1.7, ry * .92 / rx); else if (ry < rx * .55) { k = Math.min(1.5, rx * .7 / ry); vert = true; }
      if (k < 1.06) break; etirer(k, vert); calcFin(); b1 = boite(true); }
    calcAncres();
  }
  /* "vue" (facultatif) : sens de la caméra, ex. {"demonte": [.3, .45, .85]} quand un côté cache l'intérieur */
  const VU = desc.vue || {}, A = vise(b0, VU.monte || [.42, .3, .86], 1.1), B = vise(b1, VU.demonte || [.52, .42, .74], 1.16);
  /* la vue change de forme (autre tablette, écran tourné) : les deux cadrages sont recalculés sur place */
  const recadre = a => { a = Math.max(.5, Math.min(1.7, a)); if (Math.abs(a - forme) < .02) return false; forme = a;
    const A2 = vise(b0, VU.monte || [.42, .3, .86], 1.1), B2 = vise(b1, VU.demonte || [.52, .42, .74], 1.16);
    A.cam.copy(A2.cam); A.tgt.copy(A2.tgt); B.cam.copy(B2.cam); B.tgt.copy(B2.tgt); return true; };
  return { recadre, duree: DUREE, gn: GN, dm: DM, NE, ordre: vus, CAM0: A.cam, TGT0: A.tgt, CAM1: B.cam, TGT1: B.tgt, sol: desc.sol !== undefined ? desc.sol : Math.min(40, Math.max(0, -b1.min.y + 3)), ancres,
    cadre(_, { camera, controls, sol, contact, plan }) { const e = Math.max(b1.max.x - b1.min.x, b1.max.z - b1.min.z, b1.max.y);
      /* meuble haut (colonne, armoire) : lumière plus haute, sinon son ombre au sol part loin derrière et ressemble à un panneau gris qui flotte */
      if (b0.max.y > 150) sol.position.set(140, 300 * b0.max.y / 150, 190);
      controls.maxDistance = Math.max(650, A.cam.distanceTo(A.tgt) * 2.2, B.cam.distanceTo(B.tgt) * 1.6); camera.far = Math.max(3000, controls.maxDistance * 3); camera.updateProjectionMatrix();
      Object.assign(sol.shadow.camera, { left: -Math.max(180, e), right: Math.max(180, e), top: Math.max(260, b1.max.y + 60), bottom: -Math.max(80, e * .5), far: Math.max(800, e * 4) }); sol.shadow.camera.updateProjectionMatrix();
      /* 16/12 — meuble sur pieds (table, chaise, bureau) : l'ombre nette du plateau tombait au sol entre les pieds et ressemblait à une
         tablette basse qui n'existe pas. Plus le dessous de la première grande pièce est haut, plus cette ombre s'efface (12 cm : entière,
         37 cm et plus : aucune). L'ombre douce de contact, elle, reste : elle suffit à poser le meuble au sol. */
      if (plan) { const aire = (b0.max.x - b0.min.x) * (b0.max.z - b0.min.z); let bas = 1e9; (b0.L || []).forEach(x => { if ((x.max.x - x.min.x) * (x.max.z - x.min.z) > aire * .25) bas = Math.min(bas, x.min.y); });
        const vide = bas === 1e9 ? 0 : bas - b0.min.y; plan.material.opacity = .10 * (1 - Math.max(0, Math.min(1, (vide - 12) / 25))); }
      contact.scale.set(Math.max(.4, (b0.max.x - b0.min.x + 40) / 150), Math.max(.4, (b0.max.z - b0.min.z + 40) / 95), 1); contact.position.x = (b0.min.x + b0.max.x) / 2; contact.position.z = (b0.min.z + b0.max.z) / 2; } };
}

/* ---------- Modèles : un constructeur par type de meuble (dimensions officielles + ce que dit la notice) */
const MODELES = {
  generique: construireGenerique,
  'kallax-2x4'(scene, ajouter, F) {
    /* Mesures réelles des panneaux (Spartacus) : le dessus et le dessous font toute la largeur,
       les côtés se placent entre eux ; 3 tablettes pleine largeur et 4 séparations au centre. */
    const G = F.geom, L = G.dessus.l, P = G.dessus.p, c = G.dessus.e, HC = G.cote.l, ec = G.cote.e;
    const s = G.tablette.e, cell = (HC - 3 * s) / 4, H = c + HC + c, xc = L / 2 - ec / 2;
    const bois = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texMelamine(), roughness: .55, metalness: 0, envMapIntensity: .9 });
    const panneau = (w, h, d, base, off, t0, t1, id) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, .28), bois); m.castShadow = m.receiveShadow = true; m.userData.teinte = 'bois'; return ajouter(m, { base, off, t0, t1, id }); };
    const n = {};
    n.dessous = panneau(L, c, P, V(0, c / 2, 0), V(0, 0, 0), 0, 1, 'pd-dessus');
    n.dessus = panneau(L, c, P, V(0, H - c / 2, 0), V(0, 30, 0), .28, .62, 'pd-dessus');
    n.gauche = panneau(ec, HC, G.cote.p, V(-xc, c + HC / 2, 0), V(-32, 0, 0), .42, .78, 'pd-cote');
    n.droit = panneau(ec, HC, G.cote.p, V(xc, c + HC / 2, 0), V(32, 0, 0), .42, .78, 'pd-cote');
    for (let i = 1; i <= 3; i++) panneau(G.tablette.l, s, G.tablette.p, V(0, c + i * cell + (i - .5) * s, 0), V(0, 2 * i, 34 + i * 7), .6 + i * .05, .9 + i * .03, 'pd-tablette');
    for (let j = 0; j < 4; j++) panneau(G.separation.e, G.separation.h, G.separation.p, V(0, c + j * (cell + s) + G.separation.h / 2, 0), V(0, j * 1.5, 16 + j * 2), .56 + j * .04, .86 + j * .03, 'pd-separation');
    const noir = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: .32, metalness: .9, envMapIntensity: 1.2 });
    const zinc = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: .22, metalness: 1, envMapIntensity: 1.3 });
    const acier = new THREE.MeshStandardMaterial({ color: 0xe3e6ea, roughness: .3, metalness: 1, envMapIntensity: 1.2 });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], ci) => [-G.cote.p / 4, G.cote.p / 4].forEach((z, zi) => {
      const v = fabriquerVis({ len: 7, d: .7, mat: noir, tete: 'fraisee' }); if (sy < 0) v.rotation.x = Math.PI;
      v.traverse(o => { if (o.isMesh && o.material === noir) o.userData.teinte = 'vis'; });
      const haut = sy > 0, y0 = haut ? H - 3.85 : 3.85;   // tête affleurante (vis 7 cm, tête fraisée)
      ajouter(v, { id: '104322', ancre: haut ? n.dessus : n.dessous, vis: true, axe: V(0, sy, 0), sortie: haut ? 8.5 : 9, base: V(sx * xc, y0, z),
        off: haut ? V(sx * 26, 24, z * .5) : V(sx * 20, .85, z * .5), t0: (haut ? 0 : .2) + ci * .02 + zi * .02, t1: (haut ? .5 : .56) + ci * .02, echelle: haut ? 2.6 : 2 });
    }));
    [-L / 4, L / 4].forEach((x, k) => {
      const eq = new THREE.Group(); eq.add(new THREE.Mesh(new RoundedBoxGeometry(5, .3, 4.4, 2, .1), acier));
      const b = new THREE.Mesh(new RoundedBoxGeometry(5, 4.4, .3, 2, .1), acier); b.position.set(0, 2.05, -2.05); eq.add(b);
      eq.add(new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })));
      eq.traverse(o => { if (o.isMesh && o.material.opacity !== 0) o.castShadow = true; });
      ajouter(eq, { id: '115753', base: V(x, H + .15, -P / 2 + 2.4), off: V(x * .25, 52, -4), t0: .18, t1: .55 });
      [-1.3, 1.3].forEach(dx => { const ve = fabriquerVis({ len: 1.7, d: .62, mat: zinc, tete: 'euro' });
        ajouter(ve, { id: '100372', ancre: n.dessus, vis: true, axe: V(0, 1, 0), sortie: 2.4, base: V(x + dx, H + 1.15, -P / 2 + 3.2), off: V(x * .25 + dx * 3.2, 66, 8), t0: .02 + k * .04, t1: .42 + k * .04, echelle: 3.2 }); });
      const pl = new THREE.Group(); pl.add(new THREE.Mesh(new RoundedBoxGeometry(3, 2.1, .22, 2, .08), acier));
      const fente = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.1, .24), new THREE.MeshStandardMaterial({ color: 0x8c939b, roughness: .5, metalness: .8 })); fente.position.y = .2; pl.add(fente);
      const cr = new THREE.Mesh(new THREE.TorusGeometry(.55, .13, 10, 20, Math.PI), acier); cr.rotation.y = Math.PI / 2; cr.position.set(0, -.6, .35); pl.add(cr);
      pl.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })));
      pl.traverse(o => { if (o.isMesh && o.material.opacity !== 0) o.castShadow = true; });
      ajouter(pl, { id: '103693', base: V(x, H + 3.4, -P / 2 - .5), off: V(x * .25, 58, -30), t0: .08, t1: .5, echelle: 2.6 });
    });
    return { CAM0: V(110, 118, 290), TGT0: V(0, 73, 0), CAM1: V(175, 215, 480), TGT1: V(0, 100, 0), sol: 15, ancres: { 'pd-dessus': n.dessus } };
  },

  billy(scene, ajouter, F) {
    /* Cotes des dessins techniques IKEA (PDoc) : côtés 2287832 / 2287833, dessus 2287841, tablettes 2287821 / 2287830,
       plinthe 2287842, fond 2287819. Démontage : la notice lue à l'envers. Unités : cm ; avant du meuble en z = +P/2. */
    const G = F.geom, L = G.L, Li = G.Li, H = G.H, P = G.P, ec = G.ec, et = G.et, te = G.tab_e;
    const xs = L / 2 - ec / 2, xi = Li / 2, AV = P / 2 - .4, zFond = -P / 2 + 1.35;
    const haut106 = G.haut === 'dessus', yHaut = haut106 ? H - .3 - et / 2 : G.fixes[G.fixes.length - 1];
    const secs = haut106 ? G.fixes : G.fixes.slice(0, -1);          // sections à trous de taquets, comptées depuis chaque tablette fixe
    const M = (c, r, m, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: e || 1 });
    const bois = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texMelamine(), roughness: .55, metalness: 0, envMapIntensity: .9 });
    const zinc = M(0xc9ced5, .3, 1, 1.3), acier = M(0xe3e6ea, .3, 1, 1.2), plast = M(0xf1f1ec, .45, 0), gris = M(0xb9bec5, .45, 0), hetre = M(0xd9b680, .85, 0);
    const sombre = new THREE.MeshStandardMaterial({ color: 0x2a2621, roughness: .95, metalness: 0 });
    const zone = r => new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    const ombre = g => { g.traverse(o => { if (o.isMesh && o.material.opacity !== 0) o.castShadow = true; }); return g; };
    const fil = g => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); return g; };   // fil du bois dans la longueur
    const trous = (parent, pts, r, n) => { const im = new THREE.InstancedMesh(new THREE.CircleGeometry(r, 14), sombre, pts.length), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), m4 = new THREE.Matrix4();
      pts.forEach((p, i) => im.setMatrixAt(i, m4.compose(p, q, V(1, 1, 1)))); parent.add(im); };
    const panneau = (w, h, d, long) => { const m = new THREE.Mesh(long ? fil(new RoundedBoxGeometry(w, h, d, 2, .12)) : new RoundedBoxGeometry(w, h, d, 2, .08), bois);
      m.castShadow = m.receiveShadow = true; m.userData.teinte = 'bois'; return m; };

    /* --- côtés : 106 ou 202 × 28 × 1,8 ; découpe arrière-bas 83 × 20 mm (R21,5) pour la plinthe du mur ;
           trous de taquets ø3,5 au pas de 32 : rangée avant à 37 mm (26 trous dès 85,5 mm au-dessus d'une tablette fixe),
           rangée arrière à 229 mm (22 trous dès 149,5 mm) */
    const profil = new THREE.Shape(), zd = -P / 2 + 2.0, hd = 8.3;
    profil.moveTo(P / 2, 0); profil.lineTo(P / 2, H); profil.lineTo(-P / 2, H); profil.lineTo(-P / 2, hd); profil.quadraticCurveTo(zd, hd, zd, hd - 2.15); profil.lineTo(zd, 0); profil.closePath();
    const gCote = new THREE.ExtrudeGeometry(profil, { depth: ec - .2, bevelEnabled: true, bevelThickness: .1, bevelSize: .1, bevelOffset: -.1, bevelSegments: 2, curveSegments: 10 });
    gCote.translate(0, 0, -(ec - .2) / 2); gCote.rotateY(-Math.PI / 2);
    { const uv = gCote.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 40, uv.getY(i) / 40); }
    const n = { fixes: [] };
    [-1, 1].forEach(sx => { const m = new THREE.Mesh(gCote, bois); m.castShadow = m.receiveShadow = true; m.userData.teinte = 'bois'; const pts = [], fx = -sx * (ec / 2 + .02);
      secs.forEach(yf => { for (let k = 0; k < 26; k++) pts.push(V(fx, yf + 8.55 + 3.2 * k, P / 2 - 3.7)); for (let k = 0; k < 22; k++) pts.push(V(fx, yf + 14.95 + 3.2 * k, P / 2 - 22.9)); });
      trous(m, pts, .19, V(-sx, 0, 0));
      n[sx < 0 ? 'g' : 'd'] = ajouter(m, { id: sx < 0 ? 'pd-cote-g' : 'pd-cote-d', base: V(sx * xs, 0, 0), off: V(sx * 28, 0, 0), t0: sx < 0 ? .66 : .6, t1: sx < 0 ? .88 : .82 }); });

    /* --- panneaux horizontaux : excentriques ø15 à 34 mm des bouts et à 50,5 / 210,5 mm de l'avant, côté intérieur du meuble */
    const camPts = (yc, bas) => { const pts = [], y = bas ? -et / 2 - .01 : et / 2 + .01; [-1, 1].forEach(s => [AV - 5.05, AV - 21.05].forEach(z => pts.push(V(s * (xi - 3.4), y, z)))); return pts; };
    const hz = (w, d, yc, zc, bas, cfg) => { const m = panneau(w, et, d, true); trous(m, camPts(yc, bas).map(p => p.setZ(p.z - zc)), .75, V(0, bas ? -1 : 1, 0)); return ajouter(m, Object.assign({ base: V(0, yc, zc) }, cfg)); };
    if (haut106) n.dessus = hz(Li, 27.6, yHaut, AV - 13.8, true, { id: 'pd-dessus', off: V(0, 24, 0), t0: .7, t1: .92 });
    G.fixes.forEach((yf, i) => { const dernier = !haut106 && i === G.fixes.length - 1;
      n.fixes.push(hz(Li, 26.1, yf, AV - 13.05, dernier, { id: 'pd-fixe', off: dernier ? V(0, 24, 0) : V(0, 0, 0), t0: .7, t1: .92 })); });
    const hautP = haut106 ? n.dessus : n.fixes[n.fixes.length - 1];
    n.socle = ajouter(panneau(Li, 7.55, 1.8, true), { id: 'pd-socle', base: V(0, .2 + 7.55 / 2, P / 2 - 3.8), off: V(0, 0, 22), t0: .7, t1: .92 });
    n.fond = ajouter(panneau(Li + 1.0, G.fond_h, .2, false), { id: 'pd-fond', vis: true, ligne: false, axe: V(0, -1, 0), sortie: 16, base: V(0, 7.8 + G.fond_h / 2, zFond), off: V(0, 16, -42), t0: .34, t1: .62 });

    /* --- tablettes réglables : posées sur les trous n° 8 et n° 18 de chaque section (mêmes hauteurs que la notice) */
    const tabs = []; secs.forEach(yf => [yf + 30.95, yf + 62.95].forEach(y => tabs.push(y)));
    tabs.slice(0, G.mob).forEach((y, i) => ajouter(panneau(Li, te, 26.1, true), { id: 'pd-tablette', base: V(0, y + te / 2, P / 2 - .1 - 13.05), off: V(0, 2, 46), t0: i * .035, t1: .26 + i * .035 }));

    /* --- quincaillerie (géométries partagées) */
    const gTh = new THREE.TubeGeometry(new Helice(.33, 1.0, .1), 160, .05, 5, false);
    const goujon = () => { const g = new THREE.Group(), rot = new THREE.Group(); g.add(rot);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, 1.1, 18), zinc); t.position.y = -1.515; rot.add(t); const th = new THREE.Mesh(gTh, zinc); th.position.y = -1.515; rot.add(th);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 2.45, 18), zinc); c.position.y = .26; rot.add(c);
      const cou = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .3, 14), zinc); cou.position.y = 1.63; rot.add(cou);
      const tete = new THREE.Mesh(new THREE.SphereGeometry(.34, 18, 12), zinc); tete.position.y = 1.85; rot.add(tete);
      g.add(zone(1.6)); g.userData.rot = rot; return ombre(g); };
    const excentrique = () => { const g = new THREE.Group(), rot = new THREE.Group(); g.add(rot);
      rot.add(new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 1.4, 28), gris));
      const f = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .14), sombre); f.position.y = .7; rot.add(f);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(.12, .25, 3), sombre); fl.rotation.z = -Math.PI / 2; fl.position.set(.5, .71, .35); rot.add(fl);
      const ouv = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .2), sombre); ouv.position.set(0, -.1, .7); rot.add(ouv);
      g.add(zone(1.3)); g.userData.rot = rot; return ombre(g); };
    const tourillon = () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 3.2, 16), hetre); m.rotation.z = Math.PI / 2; g.add(m);
      [-1, 1].forEach(s => { const b = new THREE.Mesh(new THREE.CylinderGeometry(s < 0 ? .4 : .3, s < 0 ? .3 : .4, .15, 16), hetre); b.rotation.z = Math.PI / 2; b.position.x = s * 1.675; g.add(b); });
      g.add(zone(1.4)); return ombre(g); };
    const taquet = sx => { const g = new THREE.Group();
      const tige = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, 1.0, 12), zinc); tige.rotation.z = Math.PI / 2; tige.position.x = sx * .5; g.add(tige);
      const corps = new THREE.Mesh(new RoundedBoxGeometry(.9, .46, .92, 2, .08), gris); corps.position.set(-sx * .45, -.23, 0); g.add(corps);
      const plot = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .45, 12), gris); plot.position.set(-sx * .45, .22, 0); g.add(plot);
      g.add(zone(1.1)); return ombre(g); };
    const clou = () => { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .12, 20), plast); t.rotation.x = Math.PI / 2; t.position.z = -.06; g.add(t);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.28, .22, 2.0, 12), plast); c.rotation.x = Math.PI / 2; c.position.z = 1.0; g.add(c); g.add(zone(1.1)); return ombre(g); };
    const cheville = () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(.5, .45, 2.1, 16), plast); c.rotation.x = Math.PI / 2; g.add(c);
      const b = new THREE.Mesh(new THREE.CircleGeometry(.24, 12), sombre); b.position.z = -1.06; b.rotation.y = Math.PI; g.add(b); g.add(zone(1.2)); return ombre(g); };
    const rondelle = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .1, 24), zinc));
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .12, 12), sombre); g.add(t); g.add(zone(1)); return ombre(g); };
    const equerre = () => { const g = new THREE.Group();
      const a = new THREE.Mesh(new RoundedBoxGeometry(1.5, .15, 7.5, 2, .05), acier); a.position.z = 3.75; g.add(a);
      const fente = new THREE.Mesh(new THREE.BoxGeometry(.45, .17, 3.4), sombre); fente.position.z = 4.3; g.add(fente);
      const b = new THREE.Mesh(new RoundedBoxGeometry(1.5, 2.6, .15, 2, .05), acier); b.position.set(0, -1.22, .07); g.add(b);
      const tr = new THREE.Mesh(new THREE.CircleGeometry(.3, 14), sombre); tr.position.set(0, -1.5, .16); g.add(tr);
      g.add(zone(2.6)); return ombre(g); };

    /* --- 1. équerres murales (étapes 9 à 12) : vis + rondelle sous le dessus, puis on éloigne le meuble du mur */
    const yb = yHaut - et / 2;
    [-1, 1].forEach((s, k) => { const x = s * (xi - 9);
      const eq = ajouter(equerre(), { id: '106989', base: V(x, yb - .075, -P / 2 - .25), off: V(0, 6, -24), t0: .12 + k * .03, t1: .38 + k * .03, echelle: 1.6 });
      const v = fabriquerVis({ len: 1.3, d: .4, mat: zinc, tete: 'euro' }); v.rotation.x = Math.PI;
      ajouter(v, { id: '109041', ancre: hautP, vis: true, axe: V(0, -1, 0), sortie: 1.8, base: V(x, yb + .4, -P / 2 + 3.8), off: V(s * 3, -9, 4), t0: .02 + k * .03, t1: .3 + k * .03, echelle: 3 });
      ajouter(rondelle(), { id: '100823', ancre: hautP, vis: true, axe: V(0, -1, 0), sortie: 1.6, base: V(x, yb - .2, -P / 2 + 3.8), off: V(s * 3, -6, 4), t0: .04 + k * .03, t1: .32 + k * .03, echelle: 2.6 });
      const r2 = rondelle(); r2.rotation.x = Math.PI / 2;
      ajouter(r2, { id: '100823', suit: eq, base: V(x, yb - 1.6, -P / 2 - .1), off: V(0, 0, 3), t0: .36, t1: .5, echelle: 2.2 }); });

    /* --- 2. tablettes réglables (déjà réglées plus haut) puis leurs taquets : on les retire des trous des côtés */
    tabs.slice(0, G.mob).forEach((y, i) => [-1, 1].forEach(sx => [P / 2 - 3.7, P / 2 - 22.9].forEach((z, zi) => { const sideX = sx * xi;
      const pt = ajouter(taquet(sx), { id: '131372', ancre: sx < 0 ? n.g : n.d, vis: true, axe: V(-sx, 0, 0), sortie: 1.4, base: V(sideX, y, z), off: V(-sx * 4, -1, 26 + zi * 3), t0: .14 + i * .03, t1: .4 + i * .03, echelle: 3 }); if (i === G.mob - 1 && sx > 0 && zi === 0) n.lab131372 = pt; })));

    /* --- 3. attaches du fond : clou-pression à travers le fond, cheville dans le chant arrière de chaque tablette fixe */
    G.fixes.forEach((yf, i) => G.clous.forEach((x, j) => {
      ajouter(clou(), { id: '151705', ancre: n.fixes[i], vis: true, axe: V(0, 0, -1), sortie: 2.2, base: V(x, yf, zFond - .1), off: V(0, 0, -24), t0: .2 + j * .008, t1: .42 + j * .008, echelle: 2.4 });
      ajouter(cheville(), { id: '151706', ancre: n.fixes[i], suit: n.fixes[i], vis: true, axe: V(0, 0, -1), sortie: 2.4, base: V(x, yf, AV - 26.1 + 1.0), off: V(0, 0, -15), t0: .5 + j * .008, t1: .72 + j * .008, echelle: 2.4 }); }));

    /* --- 4. excentriques : un demi-tour puis on les sort de leur logement */
    const avecCams = [haut106 ? [n.dessus, yHaut, true] : null, ...n.fixes.map((p, i) => [p, G.fixes[i], !haut106 && i === n.fixes.length - 1])].filter(Boolean);
    avecCams.forEach(([pp, yc, bas], pi) => camPts(yc, bas).forEach((pt, ci) => { const c = excentrique(); if (bas) c.rotation.x = Math.PI;
      if (pi === 0 && ci === 2) n.lab119081 = c;
      ajouter(c, { id: '119081', ancre: pp, suit: pp, vis: true, axe: V(0, bas ? -1 : 1, 0), sortie: 1.8, base: V(pt.x, yc + (bas ? -et / 2 + .67 : et / 2 - .67), pt.z), off: V(0, bas ? -6 : 6, 0), t0: .46 + ci * .015, t1: .64 + ci * .015, echelle: 2.4, tours: 1 }); }));

    /* --- 5. goujons d'excentrique : restent dans le côté qu'on retire, puis on les dévisse */
    avecCams.forEach(([pp, yc], pi) => [-1, 1].forEach(sx => [AV - 5.05, AV - 21.05].forEach((z, zi) => { const g = goujon(); g.rotation.z = sx * Math.PI / 2;
      if (pi === Math.floor(avecCams.length / 2) && sx > 0 && zi === 0) n.lab118331 = g;
      ajouter(g, { id: '118331', ancre: sx < 0 ? n.g : n.d, suit: sx < 0 ? n.g : n.d, vis: true, axe: V(-sx, 0, 0), sortie: 2.2, base: V(sx * (xi - .965), yc, z), off: V(-sx * 6, 0, 0), t0: .84, t1: 1, echelle: 2.4 }); })));

    /* --- 6. tourillons : restent dans les panneaux (étape 1), puis on les tire */
    const dow = [...avecCams.map(([pp, yc]) => [pp, yc, [AV - 1.85, AV - 24.25]]), [n.socle, 1.5, null], [n.socle, 4.7, null]];
    dow.forEach(([pp, yc, zz]) => [-1, 1].forEach(sx => (zz || [P / 2 - 3.8]).forEach(z => { const tw = tourillon(); if (pp === n.socle && yc > 4 && sx > 0) n.lab101351 = tw;
      ajouter(tw, { id: '101351', ancre: pp, suit: pp, vis: true, axe: V(sx, 0, 0), sortie: 1.6, base: V(sx * (xi - .25), yc, z), off: V(sx * 5, 0, 0), t0: .86, t1: 1, echelle: 1.6 }); })));

    const T0 = V(0, H / 2, 0), d0 = Math.max(H, L) * 2.05 + 25, T1 = V(0, H / 2 + 4, -4);
    return { CAM0: T0.clone().add(V(.42, .3, .86).normalize().multiplyScalar(d0)), TGT0: T0, CAM1: T1.clone().add(V(.52, .42, .74).normalize().multiplyScalar(d0 * (H > 150 ? 1.2 : 1.42))), TGT1: T1, sol: 15,
      ancres: Object.assign({ 'pd-fixe': n.fixes[0] }, ...['131372', '119081', '118331', '101351'].map(id => { const o = n['lab' + id]; return o ? { [id]: o.obj ? o : o.userData.p } : {}; })) };
  }
};

/* ---------- Une vue 3D par meuble, créée une fois puis réutilisée */
const vues = {}, ordre = [];
/* image d'une pièce du meuble (vignette de la liste, page de la pièce) : la pièce 3D elle-même, photographiée seule sur fond transparent */
let rV = null, sV = null, cV = null;
function imageDe(obj) {
  try {
    if (!rV) { rV = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rV.setPixelRatio(1); rV.setSize(512, 512, false);
      rV.toneMapping = THREE.ACESFilmicToneMapping; rV.outputColorSpace = THREE.SRGBColorSpace; sV = new THREE.Scene();
      sV.environment = new THREE.PMREMGenerator(rV).fromScene(new RoomEnvironment(), .04).texture; sV.add(new THREE.HemisphereLight(0xffffff, 0xd8dee6, .45));
      const l = new THREE.DirectionalLight(0xfff8f0, 1.2); l.position.set(2, 4, 3); sV.add(l); cV = new THREE.PerspectiveCamera(26, 1, .01, 9000); }
    const par = obj.parent, p0 = obj.position.clone(), s0 = obj.scale.clone(), mem = [];
    sV.add(obj); obj.position.set(0, 0, 0); obj.scale.setScalar(1); obj.updateMatrixWorld(true);
    const box = new THREE.Box3();
    obj.traverse(o => { if (!(o.isMesh || o.isLineSegments) || !o.material) return; mem.push([o, o.material.opacity, o.material.transparent, o.visible]);
      if (o.userData.ob === undefined && o.material.opacity === 0) { o.visible = false; return; }
      o.material.opacity = o.userData.ob ?? 1; o.material.transparent = o.material.opacity < 1;
      if (o.isMesh) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
    let url = '';
    if (!box.isEmpty()) { const c = box.getCenter(V(0, 0, 0)), r = Math.max(.05, box.getSize(V(0, 0, 0)).length() / 2), dist = r / Math.sin(13 * Math.PI / 180) * 1.04;
      cV.position.copy(c).add(V(.5, .42, .76).normalize().multiplyScalar(dist)); cV.near = Math.max(.01, dist - r * 2); cV.far = dist + r * 2; cV.updateProjectionMatrix(); cV.lookAt(c);
      rV.render(sV, cV); url = rV.domElement.toDataURL('image/webp', .9); }
    mem.forEach(([o, op, tr, vi]) => { o.material.opacity = op; o.material.transparent = tr; o.visible = vi; });
    sV.remove(obj); if (par) par.add(obj); obj.position.copy(p0); obj.scale.copy(s0); obj.updateMatrixWorld(true); return url;
  } catch (e) { console.warn('m3d : image de pièce', e); return ''; }
}
function creer(F, rappels) {
  const el = document.createElement('div'); el.className = 'm3d-vue';
  el.innerHTML = '<div class="m3d-consigne"><span>👆</span>' + esc3(F.txt.toucher) + '</div>' +
    '<div class="m3d-cmd"><button class="m3d-pill m3d-pas" aria-label="Étape précédente">◀</button><label class="m3d-pill m3d-curseur"><span>' + esc3(F.txt.monte) + '</span><input type="range" min="0" max="100" value="0" aria-label="' + esc3(F.txt.demontage) + '"><span>' + esc3(F.txt.demonte) + '</span></label><button class="m3d-pill m3d-pas" aria-label="Étape suivante">▶</button><button class="m3d-pill m3d-bleu"></button></div>' +
    '<div class="m3d-note">' + esc3(F.txt.note) + '</div>';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));   /* 1,5 suffit à l'œil et soulage les tablettes à écran très fin */ renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 3000);
  const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = .07; controls.minDistance = 40; controls.maxDistance = 650; controls.maxPolarAngle = Math.PI * .5; controls.autoRotateSpeed = .55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8dee6, .35));
  const sol = new THREE.DirectionalLight(0xfff8f0, 1.25); sol.position.set(140, 300, 190); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -180, right: 180, top: 260, bottom: -80, near: 50, far: 800 }); sol.shadow.bias = -.0003; sol.shadow.normalBias = .4; scene.add(sol);
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShadowMaterial({ opacity: .10 })); plan.rotation.x = -Math.PI / 2; plan.receiveShadow = true; scene.add(plan);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(150, 95), new THREE.MeshBasicMaterial({ map: ombreContact(), transparent: true, depthWrite: false })); contact.rotation.x = -Math.PI / 2; contact.position.y = .06; scene.add(contact);

  const pieces = [], lignes = [], etiquettes = [];
  const ajouter = (obj, cfg) => { scene.add(obj); obj.position.copy(cfg.base); const p = Object.assign({ obj, off: V(0, 0, 0), t0: 0, t1: 1 }, cfg); if (p.suit && !p.ancre) p.ancre = p.suit;
    obj.traverse(o => { if ((o.isMesh || o.isLineSegments) && o.material.opacity !== 0) { o.userData.ob = o.material.opacity; o.material = o.material.clone(); o.material.transparent = true; o.userData.op = 1; } });
    if (obj.isMesh && !p.vis && obj.userData.teinte === 'bois' && !obj.children.some(c => c.isLineSegments)) { obj.geometry.computeBoundingBox(); const bb = obj.geometry.boundingBox, sz = bb.getSize(new THREE.Vector3()), l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sz.x, sz.y, sz.z)), new THREE.LineBasicMaterial({ color: 0x4a5260, transparent: true, opacity: .32 })); bb.getCenter(l.position); l.userData.ob = .32; l.userData.op = 1; obj.add(l); }
    /* 16/12 : toute pièce détachée faite de plusieurs formes (tube, support, cadre, verre) reçoit aussi un contour.
       Sans lui, une pièce blanche ou transparente disparaît sur le fond clair une fois le meuble démonté. */
    else if (!p.vis && String(p.id || '').startsWith('pd-')) { let deja = false; obj.traverse(o => { if (o.isLineSegments) deja = true; });
      if (!deja) { const ms = []; obj.traverse(o => { if (o.isMesh && o.material && o.material.opacity !== 0 && o.geometry) ms.push(o); });
        if (ms.length <= 40) ms.forEach(m => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 35), new THREE.LineBasicMaterial({ color: 0x4a5260, transparent: true, opacity: .32 })); l.userData.ob = .32; l.userData.op = 1; l.raycast = () => {}; m.add(l); }); } }
    obj.userData.p = p; pieces.push(p); return p; };
  const M = MODELES[F.modele](scene, ajouter, F);
  if (M.cadre) M.cadre(pieces, { camera, controls, sol, contact, plan });
  camera.position.copy(M.CAM0); controls.target.copy(M.TGT0);
  const COUL = id => F.pieces[id] && (F.pieces[id].mural || F.pieces[id].genre === 'pd') ? F.pieces[id].couleur : null;
  pieces.filter(p => p.vis && p.ligne !== false).forEach(p => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p.base.clone(), p.base.clone()]), new THREE.LineDashedMaterial({ color: new THREE.Color(COUL(p.id) || '#999'), dashSize: 1.4, gapSize: 1, transparent: true, opacity: 0, depthWrite: false })); scene.add(l); lignes.push({ l, p }); });
  pieces.forEach(p => { const c = COUL(p.id); if (!c) return; const col = new THREE.Color(c); p.obj.traverse(o => { if (o.isMesh && o.material.emissive) { o.material.emissive = col; o.material.emissiveIntensity = 0; } }); });
  /* étiquettes : texte + trait fin vers la pièce + point sur la pièce (calque SVG sous les étiquettes) */
  const NS = 'http://www.w3.org/2000/svg', calque = document.createElementNS(NS, 'svg'); calque.setAttribute('class', 'm3d-traits'); el.appendChild(calque);
  Object.keys(F.pieces).filter(COUL).forEach(id => { const cible = (M.ancres && M.ancres[id]) || pieces.find(p => p.id === id); if (!cible) return;
    const d = document.createElement('div'); d.className = 'm3d-etiq off'; d.style.setProperty('--c', COUL(id)); const p = F.pieces[id];
    d.textContent = p.genre === 'vis' ? id + (p.place ? ' · ' + p.place : '') : p.nom; el.appendChild(d);
    const trait = document.createElementNS(NS, 'line'), point = document.createElementNS(NS, 'circle'); trait.setAttribute('stroke', COUL(id)); point.setAttribute('fill', COUL(id)); point.setAttribute('r', '3.6');
    trait.style.opacity = point.style.opacity = 0; calque.append(trait, point); d.dataset.id = id;
    etiquettes.push({ el: d, id, cible, txt0: d.textContent, trait, point }); });
  /* 16/12 — zone touchée : les pièces qui ne sont pas au comptoir ont aussi une étiquette (grise), montrée seulement dans la zone */
  Object.keys(F.pieces).filter(id => !COUL(id) && F.pieces[id].genre === 'vis').forEach(id => { const cible = pieces.find(p => p.id === id); if (!cible) return;
    const d = document.createElement('div'); d.className = 'm3d-etiq off'; d.style.setProperty('--c', '#7b8494'); const nom = ''; /* le nom est dans la liste à côté : l'étiquette reste courte pour tenir à côté du meuble */ d.textContent = nom + id; d.dataset.id = id; el.appendChild(d);
    const trait = document.createElementNS(NS, 'line'), point = document.createElementNS(NS, 'circle'); trait.setAttribute('stroke', '#7b8494'); point.setAttribute('fill', '#7b8494'); point.setAttribute('r', '3.6');
    trait.style.opacity = point.style.opacity = 0; calque.append(trait, point);
    etiquettes.push({ el: d, id, cible, txt0: nom + id, nom, trait, point, zs: true }); });

  const st = { eclat: 0, cible: 0, touche: false, glisse: false, vol: null, apres: null, choix: null, focus: null, survol: null, zone: null };
  const voler = (p, t, d = 1.1) => { st.vol = { p0: camera.position.clone(), t0: controls.target.clone(), p1: p.clone(), t1: t.clone(), k: 0, d }; };
  const demonter = cb => { st.vit = null; if (st.eclat <= 0 || st.eclat >= 1) st.pas = false; if (st.cible < 1) voler(M.CAM1, M.TGT1, (M.duree || 2.8) - .2); st.cible = 1; st.apres = cb || null; };
  const remonter = () => { st.vit = null; if (st.eclat <= 0 || st.eclat >= 1) st.pas = false; fermerMenu(); finZone(); st.cible = 0; st.touche = false; voler(M.CAM0, M.TGT0, (M.duree || 2.8) - .4); rappels.choisir(null); };
  /* 16/12 — ZONE TOUCHÉE. Sur un meuble démonté, toute la quincaillerie est visible d'un coup : sur un gros meuble, c'est trop.
     Le client touche une pièce (panneau, porte, tiroir) : la vue s'approche, cette pièce reste nette, sa quincaillerie seule reste
     allumée avec ses étiquettes, le reste s'efface. Il touche une vis ou une étiquette : sa fiche. Il touche à côté : tout revient.
     Quincaillerie d'une pièce = celle qui la suit au démontage ("suit", "ancre") ou qui la touche quand le meuble est monté. */
  const ZONE_MIN = 1, bz = new THREE.Box3();
  const boiteP = (o, b) => { b.makeEmpty(); o.updateWorldMatrix(true, true); o.traverse(m => { if (m.isMesh && m.visible !== false && m.userData.ob !== undefined) b.expandByObject(m); }); return b; };
  const bb0 = new Map(); pieces.forEach(p => bb0.set(p, boiteP(p.obj, new THREE.Box3())));
  const quinc = p => !p.outil && !!(F.pieces[p.id] && F.pieces[p.id].genre === 'vis');
  const zoneDe = X => { const B = bb0.get(X).clone().expandByScalar(.6); return pieces.filter(h => quinc(h) && (h.suit === X || h.ancre === X || (!bb0.get(h).isEmpty() && B.intersectsBox(bb0.get(h))))); };
  const finZone = () => { if (!st.zone) return false; st.zone = null; el.classList.remove('zone'); etiquettes.forEach(e => { e.w = 0; }); if (rappels.zone) rappels.zone(); return true; };
  const entrerZone = (X, Z) => { const cib = {}; cib[X.id] = X; Z.forEach(h => { if (!cib[h.id] || (M.ancres && M.ancres[h.id] === h)) cib[h.id] = h; });
    st.zone = { pan: X, set: new Set(Z), cib }; el.classList.add('zone'); etiquettes.forEach(e => { e.w = 0; }); st.touche = true;
    const b = boiteP(X.obj, new THREE.Box3()); Z.forEach(h => b.expandByPoint(h.obj.getWorldPosition(new THREE.Vector3())));
    const sph = b.getBoundingSphere(new THREE.Sphere()), dir = camera.position.clone().sub(controls.target).normalize();
    const dist = Math.max(110, sph.radius * 3.3 / Math.min(1, camera.aspect * .95) * 1.12), c = sph.center.clone(); c.y -= dist * .03; voler(c.clone().add(dir.multiplyScalar(dist)), c); if (rappels.zone) rappels.zone(); };
  /* une pièce détachée touchée : sa zone d'abord ; touchée une 2e fois (ou sans quincaillerie) : sa fiche */
  const versPiece = X => { if (st.zone && st.zone.pan === X) return rappels.choisir(X.id); const Z = zoneDe(X); if (Z.length < ZONE_MIN) return rappels.choisir(X.id); entrerZone(X, Z); };
  const viser = id => { st.touche = true; const pts = pieces.filter(p => p.id === id).map(p => p.obj.getWorldPosition(new THREE.Vector3())); if (!pts.length) return;
    const sph = new THREE.Sphere().setFromPoints(pts), dir = camera.position.clone().sub(controls.target).normalize();
    const dist = Math.max(110, sph.radius * 3.4 + (F.pieces[id] && F.pieces[id].genre === 'pd' ? 120 : 0)); const c = sph.center.clone(); c.y -= dist * .04; voler(c.clone().add(dir.multiplyScalar(dist)), c); };
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  /* Toucher. Les panneaux sont estompés quand le meuble est démonté : le doigt les traverse.
     - une vis sous le doigt (ou à moins de 26 px), rien de choisissable devant elle → la vis ;
     - une pièce détachée devant une vis → la borne demande laquelle (menu à 2 boutons) ;
     - un panneau seul → le panneau. */
  const estVis = id => !!(F.pieces[id] && F.pieces[id].genre === 'vis'), rac = o => { while (o && !o.userData.p) o = o.parent; return o; }, v3 = new THREE.Vector3();
  const toucher = e => { const r = renderer.domElement.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; pt.x = (mx / r.width) * 2 - 1; pt.y = -(my / r.height) * 2 + 1; ray.setFromCamera(pt, camera);
    const hits = ray.intersectObjects(pieces.filter(p => p.obj.visible).map(p => p.obj), true), vus = new Set(), zs = st.zone && st.zone.set; let vis = null, pan = null, premier = null;
    /* Chaque vis a autour d'elle une zone de toucher invisible, large. Sur un gros meuble démonté ces zones couvrent presque toute la vue :
       le doigt posé sur un panneau ouvrait la fiche d'une vis voisine. Hors zone ouverte, une vis touchée seulement par sa zone invisible
       ne compte donc que si le doigt n'est sur aucune pièce, ou s'il est à moins de 24 px d'elle. Touchée sur son dessin, elle compte toujours. */
    let vS = null, dS = 1e9, tS = 0, tPan = 0;
    for (const h of hits) { const x = rac(h.object); if (!x) continue; if (!premier) premier = x; const id = x.userData.p.id;
      if (estVis(id)) { if (zs && !zs.has(x.userData.p)) continue;
        if (!zs && h.object.userData.ob === undefined) { x.getWorldPosition(v3).project(camera); const d = Math.hypot((v3.x + 1) / 2 * r.width - mx, (1 - v3.y) / 2 * r.height - my); if (d < dS) { dS = d; vS = x; tS = h.distance; } continue; }
        vis = x; break; }
      if (vus.has(x)) continue; vus.add(x); if (!pan && F.pieces[id]) { pan = x; tPan = h.distance; } if (vus.size >= 8) break; }
    if (!vis && vS && (!pan || dS < 24)) { vis = vS; if (pan && tPan > tS) pan = null; /* la vis est devant la pièce : c'est elle que le client vise */ }
    /* vis « à moins de 26 px » : seulement si le doigt n'est sur aucune pièce (ou dans une zone ouverte). Sur une pièce, le doigt
       ouvre la zone de cette pièce : sur un gros meuble, la vis voisine prise à sa place n'était presque jamais celle que le client visait. */
    if (!vis && (!pan || zs) && st.eclat > .95) { let dm = 26; pieces.forEach(p => { if (!estVis(p.id) || !p.obj.visible || (zs && !zs.has(p))) return; p.obj.getWorldPosition(v3).project(camera); if (v3.z > 1) return;
      const d = Math.hypot((v3.x + 1) / 2 * r.width - mx, (1 - v3.y) / 2 * r.height - my); if (d < dm) { dm = d; vis = p.obj; } }); }
    return { vis, pan, premier, un: vis || pan || premier, mx, my }; };
  const menu = document.createElement('div'); menu.className = 'm3d-choix'; el.appendChild(menu);
  const fermerMenu = () => { menu.style.display = 'none'; };
  const nomDe = id => { const p = F.pieces[id], e = etiquettes.find(x => x.id === id); return p.genre === 'vis' ? p.nom + ' ' + (e ? e.el.textContent.split(' · ')[0] : id) : p.nom; };
  const ouvrirMenu = (ids, x, y) => { menu.innerHTML = '<p>' + esc3(F.txt.quoi || 'Que cherchez-vous ?') + '</p>' + ids.map(id => '<button data-id="' + esc3(id) + '"><i style="background:' + (COUL(id) || '#8a909b') + '"></i><span>' + esc3(nomDe(id)) + '</span></button>').join('');
    menu.style.display = 'flex'; const w = menu.offsetWidth, h = menu.offsetHeight; menu.style.left = Math.max(8, Math.min(el.clientWidth - w - 8, x - w / 2)) + 'px'; menu.style.top = Math.max(8, Math.min(el.clientHeight - h - 74, y + 16)) + 'px'; };
  menu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; fermerMenu(); const X = menu._pan; if (X && X.id === b.dataset.id) versPiece(X); else rappels.choisir(b.dataset.id); });
  /* en zone, les étiquettes se touchent comme les pièces */
  el.addEventListener('click', e => { const t = e.target.closest('.m3d-etiq'); if (t && st.zone && t.dataset.id) rappels.choisir(t.dataset.id); });
  const cv = renderer.domElement, p0 = {};
  cv.addEventListener('pointerdown', e => { p0.x = e.clientX; p0.y = e.clientY; fermerMenu(); });
  /* dernier geste du client : pendant un geste (et 1,5 s après) la vue est dessinée à chaque image, sinon une image sur deux */
  let geste = performance.now(), saut = false; ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'touchmove'].forEach(n => cv.addEventListener(n, () => { geste = performance.now(); }, { passive: true }));
  cv.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - p0.x, e.clientY - p0.y) > 6) { st.touche = true; st.vol = null; return; }
    const c = toucher(e); if (!c.un) { if (finZone()) voler(M.CAM1, M.TGT1, 1.1); return; } if (st.cible < 1 || st.eclat < .95) { demonter(); return; }
    if (st.zone) { if (c.vis) return rappels.choisir(c.vis.userData.p.id); if (c.pan) versPiece(c.pan.userData.p); else if (finZone()) voler(M.CAM1, M.TGT1, 1.1); return; }
    if (c.vis && c.pan) { menu._pan = c.pan.userData.p; return ouvrirMenu([c.vis.userData.p.id, c.pan.userData.p.id], c.mx, c.my); }
    if (c.vis) rappels.choisir(c.vis.userData.p.id); else if (c.pan) versPiece(c.pan.userData.p); });
  cv.addEventListener('wheel', () => { st.touche = true; st.vol = null; }, { passive: true });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const o = toucher(e).un; st.survol = o ? o.userData.p.id : null; cv.style.cursor = o ? 'pointer' : 'grab'; });
  cv.addEventListener('pointerleave', () => { st.survol = null; });
  const bouton = el.querySelector('.m3d-bleu'), cur = el.querySelector('input');
  bouton.onclick = () => { if (st.cible > .5) remonter(); else demonter(); };
  cur.addEventListener('input', () => { st.glisse = st.touche = true; st.vol = null; st.eclat = st.cible = cur.value / 100; });
  cur.addEventListener('change', () => { st.glisse = false; });
  /* accroches pour un pilotage étape par étape (maquette du démontage pas à pas) */
  /* démontage étape par étape : les flèches avancent ou reculent d'une étape de la notice, lentement */
  /* les trajets réels dépendent de la forme de l'écran (le cadrage les allonge ou les raccourcit) : après chaque cadrage,
     chaque pièce reçoit le temps qu'il faut pour son trajet réel (50 cm par seconde en moyenne au plus) */
  const ajusterVitesse = () => { if (!M.NE) return; const D = M.duree || 2.8, dm = {};
    pieces.forEach(p => { if (p.s1 === undefined) return; if (p.t0b === undefined) { p.t0b = p.t0; p.t1b = p.t1; }
      const d = p.off.length() + (p.sortie || 0), besoin = Math.min(.7, d / (50 * D)); let a = p.t0b, b = p.t1b;
      if (b - a < besoin) { b = Math.min(1, a + besoin); if (b - a < besoin) a = Math.max(0, b - besoin); } p.t0 = a; p.t1 = b;
      const k = Math.min(M.NE, Math.floor(p.s1 * M.NE - 1e-9) + 1); if (d > (dm[k] || 0)) dm[k] = d; });
    M.dm = dm; };
  ajusterVitesse();
  const dureePas = k => { const n = (M.gn && M.gn[k]) || 1, T = Math.min(3.6, Math.max(n > 1 ? 1.9 : 1.7, ((M.dm && M.dm[k]) || 0) / 45)); return n > 1 ? T * (1 + (n - 1) * .75) : T; };
  const pas = s => { if (!M.NE) return; const NE = M.NE; fermerMenu(); finZone();
    if (!st.pas) { st.pas = true; st.eclat = Math.round(st.eclat * NE) / NE; }
    const ici = s > 0 ? Math.floor(st.cible * NE + 1e-6) : Math.ceil(st.cible * NE - 1e-6), but = Math.min(NE, Math.max(0, ici + s)); if (but === ici && st.cible === st.eclat) return;
    if (but > 0 && st.cible === 0) voler(M.CAM1, M.TGT1, 1.8); if (but === 0) { voler(M.CAM0, M.TGT0, 1.8); rappels.choisir(null); }
    st.vit = (1 / NE) / dureePas(Math.max(ici, but)); st.cible = but / NE; st.touche = but > 0; st.apres = null; };
  const fl = el.querySelectorAll('.m3d-pas'); if (fl.length === 2) { if (!M.NE) fl.forEach(b => b.style.display = 'none'); fl[0].onclick = () => pas(-1); fl[1].onclick = () => pas(1); }
  el.__pas = pas; el.__etape = () => M.NE ? Math.round(st.cible * M.NE) : 0; el.__ne = () => M.NE || 0; el.__mesure = () => ({ duree: M.duree || 2.8, NE: M.NE || 0, gn: M.gn || {}, dm: M.dm || {}, pieces: pieces.map(p => ({ id: p.id, d: p.off.length() + (p.sortie || 0), t0: p.t0, t1: p.t1, s0: p.s0, s1: p.s1, pan: !!p.panneau, suit: !!p.suit })) }); el.__ordre = () => M.ordre || []; el.__lire = () => st.eclat;
  el.__poser = x => { st.pas = true; st.vit = null; st.touche = x > 0; st.eclat = st.cible = clamp(x); };
  el.__aller = n => { if (!M.NE) return; if (!st.pas) { st.pas = true; st.eclat = Math.round(st.eclat * M.NE) / M.NE; } const but = Math.min(M.NE, Math.max(0, n)); if (but === 0) { voler(M.CAM0, M.TGT0, 1.8); rappels.choisir(null); } else if (st.cible === 0) voler(M.CAM1, M.TGT1, 1.8); st.vit = null; st.cible = but / M.NE; st.touche = but > 0; };
  el.__cam = b => voler(b ? M.CAM1 : M.CAM0, b ? M.TGT1 : M.TGT0, 1.6);

  /* Étiquettes jamais posées sur le meuble : elles se rangent dans l'espace libre à côté (gauche, droite, sinon au-dessus),
     reliées à leur pièce par un trait fin. Meuble démonté sans page de notice ouverte : aucune étiquette, les pièces brillent dans leur couleur. */
  const pans0 = pieces.filter(p => !p.outil && (p.panneau !== undefined ? p.panneau : !p.vis)), pans = pans0.length ? pans0 : pieces.filter(p => !p.outil), /* panneaux du meuble (même ceux qui ont une « sortie ») */ bx = new THREE.Box3(), vv = new THREE.Vector3(), BAS = 66; /* BAS : curseur et bouton en bas de la vue */
  const zone = (liste, W, H) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    liste.forEach(p => { if (!p || !p.obj.visible) return; bx.setFromObject(p.obj); if (bx.isEmpty()) return;
      for (let i = 0; i < 8; i++) { vv.set(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).project(camera); if (vv.z > 1) continue;
        const x = (vv.x + 1) / 2 * W, y = (1 - vv.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    return x1 > x0 ? { x0: Math.max(0, x0), y0: Math.max(0, y0), x1: Math.min(W, x1), y1: Math.min(H, y1) } : null; };
  function placer(W, H, choix, fp) {
    const vues = [];
    const zn = st.zone;
    etiquettes.forEach(e => { let ok = zn ? st.eclat > .9 && !!zn.cib[e.id] : !e.zs && (st.eclat > .9 && (choix ? choix === e.id : fp ? fp.includes(e.id) : false) || (st.survol === e.id && st.eclat > .9));
      e.c = (zn && zn.cib[e.id]) || e.cible;
      if (ok) { if (zn && e.c === zn.pan) boiteP(e.c.obj, bz).getCenter(vv); else e.c.obj.getWorldPosition(vv); vv.project(camera); ok = vv.z < 1; e.ax = (vv.x + 1) / 2 * W; e.ay = (1 - vv.y) / 2 * H; }
      e.el.classList.toggle('off', !ok); e.trait.style.opacity = e.point.style.opacity = ok ? .95 : 0;
      if (ok) { if (!e.w) { e.w = e.el.offsetWidth; e.h = e.el.offsetHeight; } vues.push(e); } });
    if (!vues.length) return vues;
    /* zone à ne pas couvrir : tout le meuble ; s'il remplit la vue (zoom), seulement les pièces étiquetées */
    const libre = Z => Z && vues.every(e => Z.x0 - 18 >= e.w || W - Z.x1 - 18 >= e.w || Z.y0 - 14 >= e.h);
    let Z = zone(zn ? [zn.pan, ...zn.set] : pans, W, H); if (!libre(Z)) Z = zone(vues.map(e => e.c), W, H) || { x0: W / 2, x1: W / 2, y0: H / 2, y1: H / 2 };
    const cx = (Z.x0 + Z.x1) / 2, col = { g: [], d: [], h: [] };
    vues.forEach(e => { const g = Z.x0 - 18 >= e.w, d = W - Z.x1 - 18 >= e.w; e.cote = e.ax < cx ? (g ? 'g' : d ? 'd' : 'h') : (d ? 'd' : g ? 'g' : 'h'); col[e.cote].push(e); });
    /* la consigne du haut est affichée (zone touchée) : les étiquettes restent en dessous */
    const haut = consigne.classList.contains('off') ? 6 : consigne.offsetTop + consigne.offsetHeight + 8;
    ['g', 'd'].forEach(c => { const L = col[c].sort((a, b) => a.ay - b.ay); let y = haut + 2;
      L.forEach(e => { e.lx = c === 'g' ? Math.max(6, Z.x0 - 14 - e.w) : Math.min(W - 6 - e.w, Z.x1 + 14); e.ly = Math.max(y, e.ay - e.h / 2); y = e.ly + e.h + 6; });
      let lim = H - BAS; for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.ly = Math.max(haut, Math.min(e.ly, lim - e.h)); lim = e.ly - 6; } });
    let x = 6, rang = 0; col.h.sort((a, b) => a.ax - b.ax).forEach(e => { if (x + e.w > W - 6) { rang++; x = 6; }
      e.lx = Math.max(x, Math.min(W - 6 - e.w, e.ax - e.w / 2)); x = e.lx + e.w + 8; e.ly = Math.max(haut + (zn ? rang * (e.h + 6) : 0), Z.y0 - 14 - e.h - rang * (e.h + 6)); });
    vues.forEach(e => { e.el.style.left = e.lx + 'px'; e.el.style.top = e.ly + 'px';
      e.trait.setAttribute('x1', e.cote === 'g' ? e.lx + e.w : e.cote === 'd' ? e.lx : e.lx + e.w / 2); e.trait.setAttribute('y1', e.cote === 'h' ? e.ly + e.h : e.ly + e.h / 2);
      e.trait.setAttribute('x2', e.ax); e.trait.setAttribute('y2', e.ay); e.point.setAttribute('cx', e.ax); e.point.setAttribute('cy', e.ay); });
    return vues;
  }
  const consigne = el.querySelector('.m3d-consigne');
  /* zone ouverte : toucher la consigne ramène aussi la vue d'ensemble (sur un petit écran il reste peu de vide « à côté ») */
  consigne.addEventListener('click', () => { if (finZone()) voler(M.CAM1, M.TGT1, 1.1); });
  const horloge = new THREE.Clock(); let taille = '', grain = null;
  let vivant = true;
  function boucle() {
    if (!vivant) return;
    requestAnimationFrame(boucle);
    if (!el.isConnected || st.pause || document.hidden) return;   // la borne affiche autre chose : on ne calcule rien, on ne dessine rien
    /* rien ne bouge sous le doigt : 30 images par seconde suffisent (pulsation des vis, rotation lente) */
    if (!st.vol && !st.glisse && st.eclat === st.cible && performance.now() - geste > 1500) { saut = !saut; if (saut) return; }
    const W = el.clientWidth, H = el.clientHeight; if (W + 'x' + H !== taille && W && H) { taille = W + 'x' + H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
      /* le cadrage suit la forme de la vue ; la caméra n'est replacée que si le client ne l'a pas déplacée */
      if (M.recadre && M.recadre(W / H)) { ajusterVitesse(); if (M.cadre) M.cadre(pieces, { camera, controls, sol, contact, plan });
        if (!st.touche && !st.choix && !st.focus) { st.vol = null; const dem = st.cible >= 1; camera.position.copy(dem ? M.CAM1 : M.CAM0); controls.target.copy(dem ? M.TGT1 : M.TGT0); } } }
    const dt = Math.min(horloge.getDelta(), .05), t = horloge.elapsedTime;
    if (!st.glisse) st.eclat += Math.sign(st.cible - st.eclat) * Math.min(Math.abs(st.cible - st.eclat), st.pas ? dt * (st.vit || 1 / Math.min(12, (M.NE || 4) * .8)) : dt / (M.duree || 2.8));
    if (st.apres && st.eclat >= 1) { const f = st.apres; st.apres = null; f(); }
    if (M.sol) { const ds = M.sol * ease(clamp(st.eclat / .3)); plan.position.y = -ds; contact.position.y = .06 - ds; }
    cur.value = Math.round(st.eclat * 100); bouton.textContent = st.cible > .5 ? F.txt.remonter : F.txt.demonter;
    if (st.zone && (st.cible < 1 || st.eclat < .9)) finZone();
    const choix = st.choix, fp = st.focus, zn = st.zone;
    pieces.forEach(p => { const pp = st.pas && p.s1 !== undefined, k = pp ? clamp((st.eclat - p.s0) / (p.s1 - p.s0)) : clamp((st.eclat - p.t0) / (p.t1 - p.t0));
      if (p.vis) { const k1 = easeOut(clamp(k / .45)), k2 = ease(clamp((k - .45) / .55)); p.obj.position.copy(p.base).addScaledVector(p.axe, p.sortie * k1).addScaledVector(p.off, k2); if (p.obj.userData.rot) p.obj.userData.rot.rotation.y = -k1 * Math.PI * (p.tours ?? 6); if (p.echelle) p.obj.scale.setScalar(1 + (p.echelle - 1) * k2); }
      else if (p.panneau && !p.suit && Math.abs(p.off.z) >= 12 && Math.hypot(p.off.x, p.off.y) >= 12) {   /* tiroir, porte : d'abord vers l'avant, comme on l'ouvre, puis sur le côté */
        const ka = doux(clamp(k / .55)), kb = doux(clamp((k - .45) / .55)); p.obj.position.set(p.base.x + p.off.x * kb, p.base.y + p.off.y * kb, p.base.z + p.off.z * ka); if (p.echelle) p.obj.scale.setScalar(1 + (p.echelle - 1) * kb); }
      else { const kk = p.panneau ? doux(k) : ease(k); p.obj.position.copy(p.base).addScaledVector(p.off, kk); if (p.echelle) p.obj.scale.setScalar(1 + (p.echelle - 1) * kk); }
      if (p.suit) p.obj.position.add(p.suit.obj.position).sub(p.suit.base);
      /* "outil": true (clé fournie) : invisible tant que le meuble est monté, apparaît à son étape */
      if (p.outil) p.obj.visible = k > .001;
      /* meuble démonté, rien de choisi : les panneaux s'éclaircissent pour que toute la quincaillerie reste visible, même derrière un côté */
      const pan = p.panneau !== undefined ? p.panneau : (String(p.id || '').startsWith('pd-') || (!p.vis && !estVis(p.id) && !/^\d+$/.test(p.id || '')));
      const dansZ = zn && (p === zn.pan || zn.set.has(p));
      const voile = zn ? (p === zn.pan ? .7 : 1) : pan && !p.outil && !choix && !fp ? 1 - .28 * ease(clamp((st.eclat - .5) / .45)) : 1;
      const col = !!COUL(p.id), actif = zn ? dansZ : choix ? choix === p.id : fp ? fp.includes(p.id) : true, op = zn ? (p === zn.pan ? voile : dansZ ? 1 : pan ? .13 : .05) : actif ? voile : (choix ? .14 : .3);
      const pulse = (Math.sin(t * 3.2) + 1) / 2, fort = col && (choix === p.id || st.survol === p.id), visu = F.pieces[p.id] && F.pieces[p.id].genre === 'vis';
      p.obj.traverse(o => { if (!(o.isMesh || o.isLineSegments) || o.userData.op === undefined) return; const opc = o.isLineSegments && voile < 1 ? 1 + (1 - voile) * 6.4 : op; /* le contour reste net sur un panneau éclairci */ o.userData.op += (opc - o.userData.op) * Math.min(1, dt * 7); o.material.opacity = Math.min(1, o.userData.op * o.userData.ob); o.material.depthWrite = o.userData.op > .98 && o.userData.ob > .98;
        if (o.userData.ombre === undefined) o.userData.ombre = o.castShadow; o.castShadow = o.userData.ombre && o.userData.op > .6 && st.eclat < .55; /* démonté : plus d'ombres portées, elles brouillent les panneaux éclaircis */
        if (col && o.material.emissive) { const base = visu ? st.eclat * (.25 + pulse * .3) : (fp && actif ? .18 + pulse * .12 : 0); o.material.emissiveIntensity = zn && !dansZ ? 0 : fort ? (visu ? .85 : .32) : (choix ? 0 : base); } }); });
    lignes.forEach(({ l, p }) => { const a = l.geometry.attributes.position, tr = p.ancre ? p.ancre.obj.position.clone().sub(p.ancre.base).add(p.base) : p.base;
      a.setXYZ(0, tr.x, tr.y, tr.z); a.setXYZ(1, p.obj.position.x, p.obj.position.y, p.obj.position.z); a.needsUpdate = true; l.computeLineDistances();
      l.material.opacity = clamp((st.eclat - .3) / .4) * (zn ? (zn.set.has(p) ? .9 : 0) : (!choix && (!fp || fp.includes(p.id))) || choix === p.id ? .9 : .08); });
    if (st.vol) { const v = st.vol; v.k = Math.min(1, v.k + dt / v.d); const k = ease(v.k); camera.position.lerpVectors(v.p0, v.p1, k); controls.target.lerpVectors(v.t0, v.t1, k); if (v.k >= 1) st.vol = null; }
    controls.autoRotate = !st.touche && st.eclat === 0 && !st.vol; controls.update(); renderer.render(scene, camera);
    const vues = placer(W, H, choix, fp);
    /* consigne en haut : « Touchez le meuble… » monté ; « Touchez une pièce… » démonté sans étiquette ; rien sinon */
    const etat = st.cible < .5 ? 0 : zn ? 3 : !vues.length && F.txt.piece && st.eclat > .9 ? 1 : 2;
    if (etat !== st.cons) { st.cons = etat; consigne.classList.toggle('off', etat === 2); consigne.classList.toggle('z', etat === 3);
      if (etat !== 2) consigne.lastChild.textContent = etat === 3 ? (F.txt.zone || 'Touchez une vis ou son étiquette. À côté : tout revoir.') : etat ? F.txt.piece : F.txt.toucher; }
  }
  boucle();
  // le navigateur a repris la carte graphique (trop de vues 3D, veille de la tablette) : cette vue est morte, la suivante sera refaite
  // (three.js relance seul la vue quand le navigateur rend la carte graphique. Si rien n'est revenu après 3 s, la vue est abandonnée
  //  et la borne est prévenue pour la refaire.)
  let perdu = 0;
  cv.addEventListener('webglcontextlost', () => { perdu = Date.now(); setTimeout(() => { if (!perdu || !vivant) return; vivant = false;
    if (vues[F.ref] && vues[F.ref].el === el) delete vues[F.ref]; window.dispatchEvent(new CustomEvent('m3d-perdu', { detail: F.ref })); }, 3000); });
  cv.addEventListener('webglcontextrestored', () => { perdu = 0; taille = ''; });
  return {
    el,
    get vivant() { return vivant; },
    /* la borne montre un autre écran : la vue ne dessine plus rien tant qu'elle n'est pas rappelée */
    pause(v) { st.pause = !!v; if (!v) geste = performance.now(); },
    /* zone touchée en cours : la pièce et les références de sa quincaillerie (pour la liste de la borne), ou null */
    /* contrôle (essais) : combien de pièces détachées ont une zone, et quelle quincaillerie n'est dans aucune zone */
    diagZones() { const pd = pieces.filter(p => F.pieces[p.id] && F.pieces[p.id].genre === 'pd' && !p.outil), dans = new Set(), vides = [];
      pd.forEach(X => { const Z = zoneDe(X); if (!Z.length) vides.push(X.id); Z.forEach(h => dans.add(h)); }); const q = pieces.filter(quinc);
      return { pd: pd.length, pdSansZone: vides, quinc: q.length, quincHorsZone: [...new Set(q.filter(h => !dans.has(h)).map(h => h.id))], boitesVides: pieces.filter(p => bb0.get(p).isEmpty()).map(p => p.id) }; },
    zoneInfo() { return st.zone ? { id: st.zone.pan.id, ids: [...new Set([...st.zone.set].map(h => h.id))] } : null; },
    /* les images des pièces, une à la fois, pour ne jamais bloquer les appuis du client ; fin(images) ou fin(null) si la vue a disparu */
    vignettesLent(fin) { const out = {}, file = pieces.filter(p => p.id); let i = 0;
      const pas = () => { if (!vivant) return fin(null); while (i < file.length && out[file[i].id]) i++;
        if (i >= file.length) return fin(out); const u = imageDe(file[i].obj); if (u) out[file[i].id] = u; else out[file[i].id] = ''; i++; setTimeout(pas, 60); };
      setTimeout(pas, 60); },
    /* libère la carte graphique de cette vue (la borne en garde peu à la fois) */
    detruire() { vivant = false; try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* déjà libérée */ } el.remove(); },
    /* une image par pièce du meuble (id -> image), aux couleurs choisies */
    vignettes() { const out = {}; pieces.forEach(p => { if (p.id && !out[p.id]) { const u = imageDe(p.obj); if (u) out[p.id] = u; } }); return out; },
    /* couleur choisie par le client : panneaux à la bonne teinte, vis zinguées ou noires */
    teinte(v) { if (!v) return; const col = new THREE.Color(v.hex), zinc = v.vis === '104321';
      /* étiquettes des vis : la référence réelle de cette couleur (table visMap, Spartacus) */
      etiquettes.forEach(e => { const m = v.visMap && v.visMap[e.id]; e.el.textContent = m ? (e.zs ? e.nom + m.ref : m.ref + (m.place ? ' · ' + m.place : '')) : e.txt0; e.w = 0; });
      scene.traverse(o => { if (!o.isMesh || !o.userData.teinte) return;
        if (o.userData.teinte === 'bois') { if (!o.userData.map0) o.userData.map0 = o.material.map; const m = v.bois ? (grain || (grain = texGrain())) : o.userData.map0;
          if (o.material.map !== m) { o.material.map = m; o.material.needsUpdate = true; }
          o.material.color.copy(col); o.material.roughness = v.brillant ? .12 : .55; o.material.envMapIntensity = v.brillant ? 1.4 : .9; }
        else if (o.userData.teinte === 'plast') o.material.color.copy(col);
        else { o.material.color.set(zinc ? 0xd9dde2 : 0x2a2d31); o.material.roughness = zinc ? .22 : .32; } }); },
    /* appelé par la borne après chaque rendu : pièce choisie et pièces de la page de notice ouverte */
    sync(choix, focus) {
      const fkey = focus ? focus.join(',') : '';
      if (choix !== st.choix) { fermerMenu(); st.choix = choix; if (choix) { if (st.cible < 1) demonter(() => viser(choix)); else viser(choix); } else if (st.cible >= 1) voler(M.CAM1, M.TGT1, 1.1); }
      if (fkey !== st.fkey) { st.fkey = fkey; st.focus = focus; if (focus) finZone(); if (focus && !choix) { if (st.cible < 1) demonter(); else voler(M.CAM1, M.TGT1, 1.2); } }
    }
  };
}
function esc3(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

window.M3D = {
  pret: true,
  /* Une vue par meuble, gardée tant qu'elle sert. La borne tourne toute la journée : on ne garde que les 3 dernières,
     car un navigateur n'accepte qu'une quinzaine de vues 3D à la fois et coupe les plus anciennes sans prévenir. */
  vue(F, rappels) {
    let v = vues[F.ref];
    if (v && !v.vivant) { delete vues[F.ref]; v = null; }
    if (!v) {
      for (const k of ordre.splice(0, Math.max(0, ordre.length - 2))) { const o = vues[k]; delete vues[k]; if (o) o.detruire(); }
      v = vues[F.ref] = creer(F, rappels);
    }
    const i = ordre.indexOf(F.ref); if (i >= 0) ordre.splice(i, 1); ordre.push(F.ref);
    return v;
  },
  /* fin d'un parcours client : la borne rend toutes ses vues 3D à la tablette. À l'accueil il ne reste aucune vue à perdre,
     et le client suivant repart avec une carte graphique libre. Les images de pièces déjà faites sont gardées par la page. */
  liberer() {
    for (const k of ordre.splice(0)) { const o = vues[k]; delete vues[k]; if (o) o.detruire(); }
    for (const k of Object.keys(vues)) { const o = vues[k]; delete vues[k]; if (o) o.detruire(); }
    if (rV) { try { rV.dispose(); rV.forceContextLoss(); } catch (e) { /* déjà libérée */ } rV = sV = cV = null; }
  }
};
window.dispatchEvent(new Event('m3d-pret'));
