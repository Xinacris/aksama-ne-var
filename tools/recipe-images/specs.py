"""Compiles the plan (one line per recipe) into one JSON spec per recipe and checks every spec.

python specs.py catalog.json out.json [slug …]   exits with 1 when a spec is not valid.
Checks: schema, every recipe planned exactly once, every visible piece and sauce colour is backed by an ingredient."""
import colorsys
import glob
import json
import os
import re
import sys

import jsonschema

import special
import templates as t
from engine import Dish
from pieces import P

HERE = os.path.dirname(os.path.abspath(__file__))
NOTES = []


def plan():
    out = {}
    for f in sorted(glob.glob(os.path.join(HERE, 'plan', '*.txt'))):
        for i, line in enumerate(open(f), 1):
            line = line.split('#')[0].split()
            if not line:
                continue
            slug, tpl, *kv = line
            if slug in out:
                raise SystemExit(f'{f}:{i} {slug} is planned twice')
            out[slug] = dict([q.split('=', 1) for q in kv], t=tpl)
    return out


def compile_one(raw, p):
    r = t.Recipe(raw)
    p = {k: v for k, v in p.items() if v != '' or k in ('m', 'sd')}
    if p.get('t2') in special.S:
        ops, vessel, glaze = special.S[p['t2']](r, p)
        p['t'] = 'special-' + p['t2']
        s = t.finish(r, p, ops, vessel, t.glaze_for(r, p, t.PLATES) if vessel not in ('guvec', 'pan', 'sahan', 'tray', 'board', 'glass') else None)
    else:
        s = t.T[p['t']](r, p)
    if p.get('onions') == '1':
        s['ops'].append(['heap', {'redonion': 5, 'parsleybit': 3} if r.has('maydanoz') else {'redonion': 1}, {'cx': 1.45, 'cy': -.62, 'rx': .55, 'ry': .42, 'h': .18}])
    return json.loads(json.dumps(s))


# ---- what a colour says about the recipe
MILK = 'yoğurt|krema|süt|mayonez|labne|kaymak|tahin|peynir|mozzarella|parmesan|cheddar|ricotta|mascarpone|krem |şanti|tarator|yumurta|dondurma|ayran|un$'
RED = 'biber|salça|domates|ketçap|sos|harissa|sambal|sumak|nar |acı|isot|köri|soya|çilek|vişne|ahududu|kiraz|reçel|safran|zerdeçal|pancar|tikka|garam|gochujang|füme'
FAT = 'yağ|tereyağ|sos|limon|safran|bal$|pekmez|şurup|şeker|yumurta|hardal|peynir|parmesan|cheddar'
DARK = 'çikolata|kakao|soya|kahve|et suyu|bulyon|pekmez|şeker|nar ekşi|kuyruk|dana|barbekü|worcester|teriyaki|ceviz|karamel|patlıcan|kuzu|kuru soğan|bal$'


def colour_needs(c):
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    if v > .85 and s < .32:
        return MILK, 'pale'
    if v < .5:
        return DARK + '|' + RED, 'dark'
    if h < .07 or h > .95:
        return RED + '|' + DARK, 'red'
    return FAT + '|' + RED + '|' + MILK, 'gold'


def pieces_of(ops):
    for o in ops:
        if o[0] in ('heap', 'float'):
            yield from o[1]
        elif o[0] in ('place', 'side', 'scatter'):
            yield o[1]
        elif o[0] == 'smallbowl' and len(o) > 4:
            yield from o[4].get('top', {})


GRAIN = dict(irmik='irmik', rice='pirin', basmati='pirin', bulgur='bulgur|firik', couscous='kuskus', wheat='buğday|arpa', orzo='şehriye', risotto='pirin', quinoa='kinoa')


def problems(s, raw, p):
    r = t.Recipe(raw)
    out = []
    for n in dict.fromkeys(pieces_of(s['ops'])):
        if n not in P:
            out.append(f'no piece called {n}')
        elif P[n].needs and not r.has(P[n].needs):
            out.append(f'{n} is not in the recipe (needs {P[n].needs})')
    for o in s['ops']:
        if o[0] in ('swirl', 'drizzle', 'drops', 'drape', 'quenelle') and p.get('swreq') != '0':
            pat, name = colour_needs(o[1])
            if not r.has(pat):
                out.append(f'{o[0]} {o[1]}: nothing {name} in the recipe')
        if o[0] == 'smallbowl' and not r.has(colour_needs(o[3])[0]):
            out.append(f'smallbowl {o[3]} has no ingredient')
        if o[0] == 'grain':
            if o[1] not in Dish.GR:
                out.append(f'no grain {o[1]}')
            elif not r.has(GRAIN[o[1].split('_')[0]]):
                out.append(f'grain {o[1]} is not in the recipe')
        if o[0] in ('sprig', 'dill'):
            pat = {'parsley': 'maydanoz|kişniş', 'mint': 'nane', 'basil': 'fesleğen'}[o[1]] if o[0] == 'sprig' else 'dereotu'
            if not r.has(pat):
                out.append(f'{o[0]} {o[1] if o[0] == "sprig" else ""} is not in the recipe')
    return out


def build(catalog, only=None):
    cat = {r['slug']: r for r in json.load(open(catalog))}
    pl = plan()
    schema = jsonschema.Draft202012Validator(json.load(open(os.path.join(HERE, 'spec.schema.json'))))
    bad = [(q, ['in the catalog but not planned']) for q in cat if q not in pl] + [(q, ['planned but not in the catalog']) for q in pl if q not in cat]
    out = []
    for slug, p in pl.items():
        if slug not in cat or only and slug not in only:
            continue
        try:
            s = compile_one(cat[slug], dict(p))
        except Exception as e:
            bad.append((slug, [f'does not compile: {type(e).__name__} {e}']))
            continue
        e = [f'schema: {x.message[:120]}' for x in schema.iter_errors(s)] + problems(s, cat[slug], p)
        if e:
            bad.append((slug, e))
        out.append(s)
    return out, bad


if __name__ == '__main__':
    done, bad = build(sys.argv[1], set(sys.argv[3:]))
    json.dump(done, open(sys.argv[2], 'w'), ensure_ascii=False)
    for slug, e in bad:
        print(slug, '|', '; '.join(e))
    print(len(done), 'specs,', len(bad), 'with problems,', len({s['template'] for s in done}), 'templates')
    sys.exit(bool(bad))
