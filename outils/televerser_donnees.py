"""Envoie les données lourdes de la borne (borne/meubles, data, images, photos, vign) dans Supabase Storage, espace « borne ».
N'envoie que les fichiers nouveaux ou changés (liste gardée dans l'espace lui-même : _etat.json). Vérifie ensuite que chaque fichier
est bien lisible en public.
La clé secrète du projet n'est jamais écrite dans un fichier : elle est lue dans la variable d'environnement SUPABASE_SERVICE_KEY
(secret GitHub du dépôt, ou variable posée à la main avant de lancer le script).
Usage : SUPABASE_SERVICE_KEY=… python3 outils/televerser_donnees.py [--essai]     (--essai : liste ce qui partirait, sans rien envoyer)"""
import os, sys, json, hashlib, pathlib, mimetypes, urllib.request, urllib.error, concurrent.futures as cf

URL = 'https://eoarxregfmsuhaibckbw.supabase.co'
ESPACE = 'borne'
RACINE = pathlib.Path(__file__).resolve().parent.parent / 'borne'
DOSSIERS = ('meubles', 'data', 'images', 'photos', 'vign')
CLE = os.environ.get('SUPABASE_SERVICE_KEY', '').strip()
ESSAI = '--essai' in sys.argv
TYPES = {'.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.md': 'text/markdown; charset=utf-8'}

def appel(methode, chemin, corps=None, entetes=None, public=False):
    h = {} if public else {'Authorization': 'Bearer ' + CLE, 'apikey': CLE}
    h.update(entetes or {})
    r = urllib.request.Request(URL + chemin, data=corps, method=methode, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=120) as x: return x.status, x.read()
    except urllib.error.HTTPError as e: return e.code, e.read()

def empreinte(f): return hashlib.sha256(f.read_bytes()).hexdigest()

def main():
    fichiers = sorted(f for d in DOSSIERS for f in (RACINE / d).rglob('*') if f.is_file())
    local = {f.relative_to(RACINE).as_posix(): empreinte(f) for f in fichiers}
    if not CLE and not ESSAI: sys.exit('Variable SUPABASE_SERVICE_KEY absente : rien envoyé.')
    st, b = appel('GET', '/storage/v1/object/public/%s/_etat.json' % ESPACE, public=True)
    distant = json.loads(b) if st == 200 else {}
    a_envoyer = [p for p, h in local.items() if distant.get(p) != h]
    en_trop = [p for p in distant if p not in local]
    print('%d fichiers locaux, %d à envoyer, %d déjà à jour, %d présents là-bas mais plus ici (laissés en place)' % (len(local), len(a_envoyer), len(local) - len(a_envoyer), len(en_trop)))
    if ESSAI: print('\n'.join(a_envoyer[:40])); return
    def envoyer(p):
        f = RACINE / p; t = TYPES.get(f.suffix.lower()) or mimetypes.guess_type(p)[0] or 'application/octet-stream'
        for essai in range(3):
            st, b = appel('POST', '/storage/v1/object/%s/%s' % (ESPACE, urllib.request.quote(p)), f.read_bytes(),
                          {'Content-Type': t, 'x-upsert': 'true', 'cache-control': 'max-age=3600'})
            if st in (200, 201): return p, None
        return p, '%s %s' % (st, b[:120])
    rates = []
    with cf.ThreadPoolExecutor(6) as ex:
        for i, (p, e) in enumerate(ex.map(envoyer, a_envoyer), 1):
            if e: rates.append((p, e))
            if i % 50 == 0: print(i, '/', len(a_envoyer), flush=True)
    if rates:
        for p, e in rates[:20]: print('ÉCHEC', p, e)
        sys.exit('%d fichiers non envoyés : _etat.json non mis à jour, relancez.' % len(rates))
    # contrôle : chaque fichier envoyé est relu en public et comparé
    def relire(p):
        # relecture par l'accès authentifié (sans le cache public d'une heure, qui peut encore servir l'ancienne version d'un fichier remplacé)
        st, b = appel('GET', '/storage/v1/object/authenticated/%s/%s' % (ESPACE, urllib.request.quote(p)))
        return p, st == 200 and hashlib.sha256(b).hexdigest() == local[p]
    faux = []
    with cf.ThreadPoolExecutor(8) as ex:
        for p, bon in ex.map(relire, a_envoyer):
            if not bon: faux.append(p)
    if faux: sys.exit('%d fichiers relus différents de l\'original (%s…) : _etat.json non mis à jour.' % (len(faux), faux[0]))
    st, b = appel('POST', '/storage/v1/object/%s/_etat.json' % ESPACE, json.dumps(local).encode(), {'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'no-cache'})
    if st not in (200, 201): sys.exit('liste _etat.json non enregistrée : %s %s' % (st, b[:120]))
    print('Terminé : %d fichiers envoyés et relus à l\'identique. Adresse publique : %s/storage/v1/object/public/%s/' % (len(a_envoyer), URL, ESPACE))
main()
