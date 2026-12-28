"""Visual templates. Each turns a recipe and a few settings into the list of steps the engine carries out."""
import math
import random
import re
import zlib

from pieces import P
import items  # noqa: F401
import more  # noqa: F401

T = {}
low = lambda s: s.replace('I', 'ı').replace('İ', 'i').lower()


class Recipe:
    def __init__(s, r):
        s.slug = r['slug']
        s.names = [low(i['name']['tr']) for i in r['ingredients']]
        s.raw = r
        s.rng = random.Random(zlib.crc32(s.slug.encode()))

    def has(s, pat):
        return any(re.search(pat, n) for n in s.names)


def template(f):
    T[f.__name__] = f
    return f


def mixof(t):
    """'bean:9,carrotd:2' -> {'bean': 9, 'carrotd': 2}"""
    out = {}
    for q in filter(None, (t or '').split(',')):
        n, _, w = q.partition(':')
        out[n] = float(w or 1)
    return out


AUTO = [('kırmızı fasulye|konserve kırmızı', 'bean_red', 5), ('barbunya$', 'bean_brown', 6), ('taze börülce', 'greenbean', 4), ('börülce', 'bean_eye', 6),
        ('taze fasulye|ayşe|yeşil fasulye', 'greenbean', 5), ('kuru fasulye|beyaz fasulye|kuru beyaz', 'bean', 6), ('nohut$|nohut \\(', 'chickpea', 6), ('bezelye', 'pea', 7),
        ('bakla$', 'fava', 6), ('yeşil mercimek|kahverengi merc', 'lentil_g', 12), ('kırmızı mercimek', 'lentil_r', 8), ('sarı mercimek', 'lentil_y', 8), ('maş', 'mung', 9),
        ('buğday$|arpa$|inci arpa|yulaf', 'wheat', 8), ('konserve mısır|dondurulmuş mısır', 'corn', 6), ('tatlı patates', 'sweetpotato', 4), ('^patates|yeni patates', 'potato', 4),
        ('havuç', 'carrotd', 4), ('bal kaba', 'pumpkin', 5), ('^kabak$', 'zuccd', 4), ('sap kereviz|kereviz sap', 'celerybit', 3), ('^kereviz', 'celeriac', 4), ('pırasa', 'leek', 5),
        ('patlıcan', 'eggplant', 4), ('^domates$|olgun domates|konserve domates|çeri|kiraz domates', 'tomd', 3), ('kapya|tatlı kırmızı biber|közlenmiş kır', 'rpepd', 3),
        ('sivri|dolmalık biber|yeşil biber|çarliston', 'gpepd', 3), ('mantar', 'mushroom', 4), ('ıspanak|pazı$|semizotu|ısırgan|ebegümeci|kuzukulağı', 'wilted', 5),
        ('kara ?lahana', 'kale', 5), ('lahana', 'cabbagepiece', 5), ('karnabahar', 'floret', 4), ('brokoli', 'broccoli', 4), ('enginar', 'artichoke', 4), ('bamya', 'okra', 6),
        ('yer elması', 'jerusalem', 5), ('pancar', 'beet', 5), ('kestane', 'chestnut', 4), ('ayva', 'quince', 4), ('kuşkonmaz', 'asparagus', 3), ('arpacık', 'shallot', 4),
        ('kuzu (kuşbaşı|omuz|gerdan|but|incik|kol|kaburga)', 'lamb', 5), ('(dana kuşbaşı|gulaş|kuşbaşı dana|dana (döş|incik|bonfile|antrikot|kuyruk))', 'beef', 5),
        ('tavuk (but|göğsü|baget)|bütün tavuk|tavuk budu|hindi (göğsü|but)', 'chick_s', 5), ('kıyma', 'mince', 14), ('karides', 'shrimp', 4), ('midye', 'mussel', 3), ('kalamar', 'squidring', 4),
        ('somon', 'salmon', 4), ('mezgit|levrek|alabalık|balık|morina|çipura', 'fish', 4), ('arpa şehriye', 'orzo', 8), ('tel şehriye', 'noodle_s', 6), ('erişte|noodle', 'eriste', 6)]


def auto(r, but=(), more=None, soup=False):
    """Pieces that follow from the ingredient list."""
    out = {}
    for n in r.names:
        for pat, p, w in AUTO:
            if re.search(pat, n):
                if p not in but:
                    out[p] = w
                break
    if soup and 'chick_s' in out:
        out['chshred'] = 7
        del out['chick_s']
    if soup:
        for a, b in (('beef', 'beef_s'), ('lamb', 'beef_s'), ('potato', 'potato_s')):
            if a in out:
                out[b] = out.pop(a)
    out.update(more or {})
    return out


def mix_for(r, m, soup=False):
    """'auto', 'auto-mince,+smallball:4' or a plain list."""
    if not m:
        return {}
    if not m.startswith('auto'):
        return mixof(m)
    but, more = [], {}
    for q in m.split(',')[0][4:].split('-') + m.split(',')[1:]:
        q = q.strip()
        if q.startswith('+'):
            more.update(mixof(q[1:]))
        elif q:
            but.append(q.lstrip('-'))
    return auto(r, but, more, soup)


def herbs(r, n=26, o=None, kinds='pdmcbo'):
    """Sprinkled greens and spices the recipe really has."""
    o = o or {}
    out = []
    if r.has('maydanoz|kişniş$|taze kişniş') and 'p' in kinds:
        out.append(['scatter', 'parsleybit', n, o])
    if r.has('dereotu') and 'd' in kinds:
        out.append(['scatter', 'dillbit', n, o])
    if r.has('taze nane') and 'm' in kinds:
        out.append(['scatter', 'mintbit', int(n * .6), o])
    if r.has('fesleğen') and 'b' in kinds:
        out.append(['scatter', 'basilbit', int(n * .5), o])
    if r.has('yeşil soğan|frenk') and 'o' in kinds:
        out.append(['scatter', 'greenonion', int(n * .5), o])
    return out


def spices(r, n=30, o=None):
    o = o or {}
    out = []
    if r.has('pul biber|isot'):
        out.append(['scatter', 'pul', n, o])
    if r.has('kuru nane'):
        out.append(['scatter', 'drymint', n, o])
    if r.has('karabiber'):
        out.append(['scatter', 'pepper', n // 2, o])
    return out


def sprig(r, at, k=1.):
    for w, h in (('maydanoz|kişniş$|taze kişniş', 'parsley'), ('fesleğen', 'basil'), ('taze nane', 'mint')):
        if r.has(w):
            return [['sprig', h, [[*at, k]]]]
    if r.has('dereotu'):
        return [['dill', [[at[0] - .1, at[1], 30, k], [at[0] + .1, at[1], 120, k]]]]
    return []


BOWLS = ['teal', 'cream', 'sage', 'blue', 'sand', 'indigo', 'white', 'plum']
PLATES = ['cream', 'white', 'cream', 'sand', 'sage', 'teal']


def glaze_for(r, p, names):
    return p.get('g') or r.rng.choice(names)


def side_lemon(r, kind='lemonwedge', right=False):
    q = r.rng.random()
    if q < .5 or right:
        return [['side', kind, [[1.62, -2.12, 14, 1.0]]]]
    return [['side', kind, [[-2.05, -2.05, -20, .95]]]]


def finish(r, p, ops, vessel, glaze=None):
    s = dict(slug=r.slug, template=p['t'], vessel=vessel, ops=ops)
    # Things on the table stay whole inside the picture and off the plate.
    wide = 2.2 * {'bowl': 9.9, 'pan': 11.6, 'dish': 11.3, 'board': 10.6, 'glass': 9.6, 'cup': 7.4}.get(vessel, 10.2) / 9.9
    for o in ops:
        if o[0] == 'side':
            over = max(0, max(abs(q[0]) + .46 * (q[3] if len(q) > 3 else 1.) * P[o[1]].size[0] / .5 for q in o[2]) - wide)
            for q in o[2]:
                q[0] = round(math.copysign(max(0, abs(q[0]) - over), q[0]), 3)
                if vessel != 'bowl' and math.hypot(q[0], q[1]) < 2.72:
                    q[1] = round(-math.sqrt(2.72 ** 2 - q[0] ** 2), 3)
    if glaze:
        s['glaze'] = glaze
    if 'cam' in p:
        x, y, z, d = map(float, p['cam'].split(','))
        s['cam'] = dict(tgt=[x, y, z], dist=d)
    if 'salt' in p:
        s['salt'] = p['salt']
    return s


def extra(p, ops):
    """top=piece:count,... sprinkled at the end; put=piece@x/y/turn/scale+x/y;..."""
    for n, w in mixof(p.get('top')).items():
        ops.append(['scatter', n, w, {'mid': float(p['mid'])} if 'mid' in p else {}])
    for q in filter(None, p.get('put', '').split(';')):
        n, _, at = q.partition('@')
        ops.append(['place', n, [[float(z) for z in a.split('/')] for a in at.split('+')]])
    for q in filter(None, p.get('side', '').split(';')):
        n, _, at = q.partition('@')
        if n == 'lemon' and at:
            n = 'lemonwedge'
        ops.append(['side', n, [[float(z) for z in a.split('/')] for a in at.split('+')]])


# ------------------------------------------------------------------ templates
@template
def soup(r, p):
    """c: colour, m: pieces in it, sw: swirl colour, oil: fat eyes, lemon: 0/1"""
    lv = {}
    for k in ('c2', 'speck', 'oil'):
        if k in p:
            lv[k] = p[k]
    ops = [['liquid', p['c'], lv]]
    m = mix_for(r, p.get('m'), True)
    if m:
        tot, want = sum(m.values()), float(p.get('n', 46))
        big = sum(w * P[q].size[0] * P[q].size[1] for q, w in m.items()) / tot
        want = want * min(1.8, max(.45, .024 / big))
        ops.append(['float', {q: max(2, round(w / tot * want)) for q, w in sorted(m.items(), key=lambda z: -P[z[0]].size[0])}, {'sink': float(p.get('sink', .34))}])
    if 'sw' in p and p['sw'] != '0':
        ops.append(['swirl', p['sw'], {'r': .95 + r.rng.random() * .3, 'turns': 1.6 + r.rng.random(), 'm': 'dairy' if p['sw'] > 'ee' else 'gloss'}])
    if 'dr' in p:
        ops.append(['drops', p['dr'], {'n': 40, 's': 1.3}])
    if 'cr' in p:
        ops.append(['quenelle', p['cr'], [[.1, .1, 1.1]]])
    ops += spices(r, 34, {'mid': .5})
    if p.get('herb') != '0':
        ops += herbs(r, 26, {'mid': .7})
        if not m or r.rng.random() < .4:
            ops += sprig(r, (.1, .05), .95)
    extra(p, ops)
    if p.get('lemon', '1' if r.has('^limon$') else '0') == '1':
        ops += side_lemon(r)
    return finish(r, p, ops, p.get('v', 'bowl'), glaze_for(r, p, BOWLS) if p.get('v', 'bowl') != 'guvec' else None)


LEAVES = ('wilted', 'kale', 'cabbagepiece', 'redleaf')
PULSES = ('bean', 'bean_brown', 'bean_red', 'bean_eye', 'chickpea', 'lentil_g', 'pea', 'greenbean', 'okra')
SMALL = {'beef': 'beef_s', 'lamb': 'beef_s'}
COOKED = {'tomd': 'tom_soft', 'greenbean': 'greenbean_c', 'fish': 'fish_fl', 'potato': 'potato_c', 'potato_s': 'potato_c', 'carrot': 'carrot_c', 'leek': 'leek_c', 'zucchini': 'zucchini_c', 'mushroom': 'mushroom_c', 'chili_r': 'chili_c'}


@template
def stew(r, p):
    """Pieces in sauce, served in a deep plate, casserole or pan. c: sauce, m: pieces, h: height"""
    v = p.get('v') or r.rng.choice(['deep', 'deep', 'bowl', 'guvec'])
    L = {'deep': .5, 'bowl': .86, 'guvec': .74, 'pan': .27, 'sahan': .24, 'plate': .22, 'dish': .55, 'platter': .22}[v]
    m = mix_for(r, p.get('m', 'auto'))
    if any(q in m for q in PULSES):             # meat among beans is cut small, or it hides them
        m = {SMALL.get(q, q): n * .5 if q in SMALL else n for q, n in m.items()}
    m = {COOKED.get(q, q): n for q, n in m.items()}
    wet = v not in ('plate', 'platter')
    big = sum(n for q, n in m.items() if max(P[q].size[:2]) > .2 and P[q].size[1] > .15 and q not in LEAVES) > .5 * sum(m.values())     # chunks: fewer and deeper, so the sauce shows
    lo = {'c2': p['c2']} if 'c2' in p else {}
    rgb = [int(p['c'][i:i + 2], 16) for i in (0, 2, 4)]
    oil = '%02x%02x%02x' % tuple(int(a + (b - a) * .42) for a, b in zip(rgb, (0xf0, 0xa0, 0x38)))
    ops = [['liquid', p['c'], {'m': 'gloss', 'level': L, 'amp': .035, 'seal': 1, 'oil': p.get('oil', oil), 'oilf': 3.4, **lo}] if wet else ['pool', p['c'], {'m': 'gloss', 'k': .8, 'h': .035, **lo}]]
    o = {'h': float(p.get('h', .07 if big and wet else .13 if wet else .3)), 'base': L - (.02 if wet else .04), 'k': float(p.get('k', .95 if wet else .84)), 'dens': float(p.get('dens', 1.7 if big and wet else 3.4 if wet else 2.6)), 'sink': float(p.get('sink', .22)), 's': float(p.get('s', 1.12)),
         'lump': float(p.get('lump', .05)), 'coat': [p['c'], float(p.get('coat', .5))], 'wade': ([.4, .74] if big else [.5, .8]) if wet else [.2, .45]}
    if 'dir' in p or 'greenbean_c' in m:
        o['dir'] = [float(p.get('dir', 12)), 26]
    ops.append(['heap', m, o])
    if 'sw' in p:
        ops.append(['drizzle', p['sw'], {'n': 3, 'm': 'dairy' if p['sw'] > 'ee' else 'gloss'}])
    if 'drape' in p:
        ops.append(['drape', p['drape'], {'k': .5}])
    if p.get('herb') != '0':
        ops += herbs(r, 34) + spices(r, 14)
        if r.rng.random() < .5:
            ops += sprig(r, (.15, .1))
    extra(p, ops)
    if p.get('lemon') == '1':
        ops += side_lemon(r)
    return finish(r, p, ops, v, glaze_for(r, p, BOWLS) if v in ('deep', 'bowl', 'plate', 'dish', 'platter') else None)


@template
def pilaf(r, p):
    """gr: grain, m: pieces mixed in (counts), big: large pieces on top"""
    v = p.get('v') or r.rng.choice(['plate', 'deep', 'plate'])
    ops = [['grain', p.get('gr', 'rice'), {'k': float(p.get('k', .86 if v == 'plate' else 1.)), 'h': float(p.get('h', .7))}]]
    for n, w in mixof(p.get('m')).items():
        ops.append(['scatter', n, w, {'k': .8}])
    if 'mm' in p:
        ops.append(['heap', mixof(p['mm']), {'k': float(p.get('mk', .5)), 'h': .2} if 'mk' not in p else {'k': float(p['mk']), 'h': .12, 'dens': 1.1}])
    if p.get('herb') != '0':
        ops += herbs(r, 24) + spices(r, 12)
    extra(p, ops)
    if p.get('sprig', '1') == '1' and p.get('herb') != '0' and not p.get('put'):
        ops += sprig(r, (.1, .15))
    if p.get('lemon') == '1':
        ops += side_lemon(r)
    return finish(r, p, ops, v, glaze_for(r, p, PLATES) if v in ('plate', 'deep', 'bowl', 'platter') else None)


@template
def heap(r, p):
    """Loose pile: salad, sauté, fried pieces. c: a little sauce below, m: pieces"""
    v = p.get('v') or r.rng.choice(['bowl', 'plate', 'deep'])
    base = {'bowl': .72, 'guvec': .5, 'deep': .25, 'dish': .4}.get(v)
    ops = []
    if 'c' in p:
        ops.append(['pool', p['c'], {'k': .84}] if v in ('plate', 'platter', 'deep', 'pan', 'sahan') else ['liquid', p['c'], {'level': base - .04, 'm': 'gloss'}])
    o = {'h': float(p.get('h', .5)), 'dens': float(p.get('dens', 2.8)), 's': float(p.get('s', 1.12)), 'k': float(p.get('k', .84 if v != 'bowl' else .9))}
    if base:
        o['base'] = base
    ops.append(['heap', mix_for(r, p.get('m', 'auto')), o])
    if 'drape' in p:
        ops.append(['drape', p['drape'], {'k': float(p.get('dk', .55)), 'm': p.get('dm', 'dairy')}])
    if 'sw' in p:
        ops.append(['drizzle', p['sw'], {'n': 4, 'm': 'dairy' if p['sw'] > 'ee' else 'gloss'}])
    if p.get('herb') != '0':
        ops += herbs(r, 28) + spices(r, 22)
    extra(p, ops)
    if p.get('lemon') == '1':
        ops += side_lemon(r)
    return finish(r, p, ops, v, glaze_for(r, p, BOWLS) if v in ('plate', 'deep', 'bowl', 'platter', 'dish') else None)


@template
def dip(r, p):
    """Spread, purée or yoghurt in a shallow dish. c: colour, sw: oil, bits: pieces folded in"""
    v = p.get('v') or r.rng.choice(['deep', 'plate', 'bowl'])
    lo = {'c2': p['c2']} if 'c2' in p else {}
    if v in ('bowl', 'cup'):
        ops = [['liquid', p['c'], {'m': 'dairy', 'amp': .07, **lo, **({'speck': p['speck']} if 'speck' in p else {})}]]
        if p.get('groove', '1') == '1':
            ops.append(['mound', p['c'], {'k': .86, 'h': .12, 'groove': .035, 'amp': .03, **lo}])
    else:
        ops = [['mound', p['c'], {'k': .82, 'h': float(p.get('h', .42)), 'groove': .05 if p.get('groove', '1') == '1' else 0, 'amp': float(p.get('amp', .06)), 'm': p.get('mat', 'dairy'), 'pw': 3.2, **lo}]]
    b = mixof(p.get('bits'))
    for n, w in b.items():
        ops.append(['scatter', n, w, {'k': .76}])
    if 'sw' in p:
        ops.append(['swirl', p['sw'], {'r': .9, 'turns': 1.7, 'w': 1.2}])
        ops.append(['drops', p['sw'], {'n': 14, 's': 1.4, 'k': .5}])
    if p.get('herb') != '0':
        ops += herbs(r, 16, {'mid': .6}) + spices(r, 26, {'mid': .5})
        ops += sprig(r, (.1, .1))
    extra(p, ops)
    return finish(r, p, ops, v, glaze_for(r, p, BOWLS))


@template
def pasta(r, p):
    """k: strand look (spag, tag) or a piece name; c: sauce; m: pieces on top"""
    v = p.get('v') or r.rng.choice(['deep', 'plate', 'deep'])
    kind = p.get('k', 'spag')
    pc = p.get('pc', 'ecc873')
    ops = []
    if kind in ('spag', 'tag', 'noodle'):
        o = {'spag': {'w': .042}, 'tag': {'w': .095, 'flat': .22, 'n': 90}, 'noodle': {'w': .038, 'n': 130}}[kind]
        ops.append(['noodles', pc, {'k': {'plate': .84, 'bowl': .74}.get(v, .92), **o}])
    else:
        if 'c' in p and p.get('coat', '1') == '1':
            ops.append(['pool' if v in ('plate', 'deep') else 'liquid', p['c'], {'k': .86} if v in ('plate', 'deep') else {'m': 'gloss'}])
        ops.append(['heap', {kind: 10, **mix_for(r, p.get('mm'))}, {'h': float(p.get('h', .55)), 'k': .86, 's': float(p.get('s', 1.1)), 'dens': 3., **({'base': .25} if v == 'deep' else {})}])
    if 'c' in p and p.get('drape', '1') == '1':
        ops.append(['drape', p['c'], {'k': float(p.get('dk', .5)), 'm': p.get('dm', 'gloss'), 'h': .05, 'lob': .35, 'c2': p.get('c2', p['c'])}])
    if 'sw' in p:
        ops.append(['drizzle', p['sw'], {'n': 4, 'k': .6}])
    for n, w in mixof(p.get('m')).items():
        ops.append(['scatter', n, w, {'mid': float(p.get('mid', .45))} if p.get('mid') != '0' else {'k': .75}])
    if p.get('herb') != '0':
        ops += herbs(r, 20, None, 'pdmo') + spices(r, 20)
        if r.has('fesleğen'):
            ops.append(['place', 'basil', [[0, .1, 80], [.25, 0, 200], [-.2, -.05, 320]]])
        elif r.rng.random() < .6:
            ops += sprig(r, (.05, .1))
    extra({k: q for k, q in p.items() if k != 'mid'}, ops)
    return finish(r, p, ops, v, glaze_for(r, p, BOWLS) if v in ('plate', 'deep', 'bowl') else None)


def lay(name, n, k=1., cx=0., cy=.1, ang=None, gap=1.08, rows=None):
    """n equal pieces side by side, in one or two rows."""
    rx, ry, _ = (q * k for q in P[name].size)
    longish = rx / ry > 1.35
    ang = (62 if longish and rx < 1.1 else 8 if longish else 0) if ang is None else ang
    a = math.radians(ang)
    if longish:
        step, per = 2 * ry * gap, (-math.sin(a), math.cos(a))
        rows = rows or (1 if rx > .75 or n <= 4 else 2)
        out, each = [], math.ceil(n / rows)
        for i in range(n):
            row, j = divmod(i, each)
            cnt = min(each, n - row * each)
            u = (j - (cnt - 1) / 2) * step
            w = (row - (rows - 1) / 2) * 2 * rx * 1.06
            # rows stand one behind the other along the piece, neighbours next to each other across it
            out.append([cx + per[0] * u + math.cos(a) * w, cy + per[1] * u + math.sin(a) * w, ang, k])
        return out
    rows = rows or (1 if n <= 2 else 2 if n <= 6 else 3)
    out, left = [], n
    for i in range(rows):
        c = math.ceil(left / (rows - i))
        left -= c
        for j in range(c):
            out.append([cx + (j - (c - 1) / 2) * 2 * rx * gap, cy + ((rows - 1) / 2 - i) * 2 * ry * gap * .96, ang, k])
    return out


ROOM = {'platter': (1.95, 1.3), 'plate': (1.72, 1.6), 'deep': (1.5, 1.4), 'bowl': (1.45, 1.4), 'guvec': (1.7, 1.6), 'dish': (2.1, 1.5), 'pan': (1.75, 1.7), 'sahan': (1.75, 1.7), 'tray': (1.75, 1.7), 'board': (2.35, 1.6)}


def fitted(name, at, room, cx, cy, lo=.6, hi=2.3):
    """Scales a group of equal pieces so that together they fill the room they have."""
    rx, ry, _ = P[name].size
    ex = ey = 0
    x0, y0 = (sum(q[i] for q in at) / len(at) for i in (0, 1))
    for q in at:
        a, k = math.radians(q[2] if len(q) > 2 else 0), q[3] if len(q) > 3 else 1.
        ex = max(ex, abs(q[0] - x0) + k * math.hypot(rx * math.cos(a), ry * math.sin(a)))
        ey = max(ey, abs(q[1] - y0) + k * math.hypot(rx * math.sin(a), ry * math.cos(a)))
    k0 = max(q[3] if len(q) > 3 else 1. for q in at)
    f = max(lo, min(room[0] / ex, room[1] / ey, hi / k0))
    return [[round(cx + (q[0] - x0) * f, 3), round(cy + (q[1] - y0) * f, 3), q[2] if len(q) > 2 else 0, round((q[3] if len(q) > 3 else 1.) * f, 3)] for q in at]


def best(name, n, room, cx, cy, p, k=1., gap=1.06):
    """Tries directions and rows and keeps the arrangement in which the pieces come out largest."""
    rx, ry, _ = P[name].size
    angs = [float(p['ang'])] if 'ang' in p else [12, 35, 62, 80] if rx / ry > 1.35 else [0]
    rows = [int(p['rows'])] if 'rows' in p else [q for q in (1, 2, 3) if q <= n]
    got = None
    for q in rows:
        for a in angs:
            at = fitted(name, lay(name, n, k, 0, 0, a, float(p.get('gap', gap)), q), room, cx, cy)
            if got is None or at[0][3] > got[0][3] * 1.04:
                got = at
    return got


SIDES = {'pilav': ['grain', 'rice_b', .42], 'fries': ['heap', {'fry': 1}, .42], 'rice': ['grain', 'rice', .42], 'bulgur': ['grain', 'bulgur', .42], 'potato': ['heap', {'potato_roast': 1}, .2],
         'potatob': ['heap', {'potato_big': 1}, .3], 'mash': ['mound', 'f3dfa0', .32], 'onion': ['heap', {'redonion': 5, 'parsleybit': 3}, .2], 'wonion': ['heap', {'onion': 5, 'parsleybit': 3}, .2],
         'salad': ['heap', {'lettuce': 2, 'tomwedge': 1}, .28], 'green': ['heap', {'arugula': 1}, .25], 'lettuce': ['heap', {'lettuce': 1}, .2], 'tomato': ['heap', {'tomwedge': 1}, .2],
         'tom': ['heap', {'tomhalf': 1}, .14], 'carrot': ['heap', {'carrot_big': 1}, .22], 'pea': ['heap', {'pea': 1}, .2], 'yogurt': ['mound', 'fdf8ec', .2], 'slaw': ['heap', {'cabbage': 4, 'carrotstick': 1}, .3],
         'pide': ['heap', {'pitawedge': 1}, .2], 'cucumber': ['heap', {'cucumber': 1}, .16], 'pickle': ['heap', {'pickle': 1}, .16], 'mush': ['heap', {'mushroom': 1}, .2], 'eggplant': ['mound', 'd3b277', .25],
         'shallot': ['heap', {'shallot': 1}, .2], 'cherry': ['heap', {'cherrytom': 1}, .16], 'asp': ['heap', {'asparagus': 1}, .18], 'beans': ['heap', {'greenbean': 1}, .22], 'pepper': ['heap', {'gpep': 2, 'rpep': 2}, .18],
         'spinach': ['heap', {'wilted': 1}, .16], 'riceb': ['grain', 'basmati', .42], 'cabbage': ['heap', {'redcabbage': 1}, .22], 'bread': ['heap', {'bread': 1}, .2], 'olive': ['heap', {'olive_b': 1}, .12],
         'beansauce': ['heap', {'bean': 1}, .14], 'onionb': ['heap', {'onionbrown': 1}, .16], 'greenp': ['heap', {'pepring_g': 1}, .12]}


@template
def plate(r, p):
    """Main pieces side by side with small heaps next to them.
    i: piece:count (several with +), at: explicit places, c: sauce under, sd: side heaps, over: sauce over"""
    v = p.get('v') or r.rng.choice(['platter', 'plate', 'platter'])
    sides = [q for q in p.get('sd', '').split(',') if q]
    ops = []
    if 'bed' in p:                      # one large bed under everything
        k = SIDES[p['bed']]
        ops.append([k[0], k[1], {'k': .84, 'h': .25 if k[0] != 'heap' else .12}])
    if 'c' in p:
        ops.append(['pool', p['c'], {'k': .74, **({'c2': p['c2']} if 'c2' in p else {})}] if v not in ('guvec', 'bowl', 'dish', 'pan') else ['liquid', p['c'], {'m': 'gloss', 'level': {'guvec': .5, 'bowl': .8, 'dish': .34, 'pan': .22}[v]}])
    if sides:
        spots = {1: [(1.25, -.55)], 2: [(1.45, .45), (1.0, -.95)], 3: [(1.45, .55), (1.4, -.6), (-1.2, -1.05)]}[len(sides)]
        size = {1: (.85, .72), 2: (.66, .58), 3: (.6, .5)}[len(sides)]
    cx, cy = (0, .05) if not sides else (-.55, .1) if len(sides) == 1 else (-.55, .15)
    cx, cy = float(p.get('cx', cx)), float(p.get('cy', cy))
    for (x, y), q in zip(spots if sides else [], sides):
        k = SIDES[q]
        ops.append([k[0], k[1], {'cx': x, 'cy': y * (.8 if v == 'platter' else 1), 'rx': size[0], 'ry': size[1], 'h': k[2]}])
    room = ROOM[v] if not sides else (1.45 if v == 'platter' else 1.25, 1.25 if v == 'platter' else 1.35)
    if 'm' in p and v in ('dish', 'deep', 'guvec', 'platter', 'pan'):
        room = (room[0] * .86, room[1] * .8)
    room = tuple(q * float(p.get('fit', 1)) for q in room)
    main = p.get('i', '').split('+')
    for j, q in enumerate(filter(None, main)):
        n, _, w = q.partition(':')
        k = float(p.get('s', 1.))
        if len(main) > 1:
            dy = (j - (len(main) - 1) / 2) * -1.1
        else:
            dy = 0
        if len(main) > 1:
            at = lay(n, int(w or 1), k, cx, cy + dy, float(p['ang']) if 'ang' in p else None, float(p.get('gap', 1.06)), int(p['rows']) if 'rows' in p else None)
        else:
            at = best(n, int(w or 1), room, cx, cy, p)
        ops.append(['place', n, at])
    if 'at' in p:
        n, _, at = p['at'].partition('@')
        at = [[float(z) for z in a.split('/')] for a in at.split('+')]
        if p.get('i'):
            ops.append(['place', n, at])
        else:
            x0, y0 = (sum(q[i] for q in at) / len(at) for i in (0, 1))
            ops.append(['place', n, fitted(n, at, (room[0] * .88, room[1] * .88) if len(at) == 1 else room, x0 * .7 if not sides else cx, y0 * .8 if not sides else cy, .55, 2.6)])
    if 'over' in p:
        ops.append(['drape', p['over'], {'cx': cx, 'cy': cy, 'rx': float(p.get('orx', .9)), 'ry': float(p.get('ory', .6)), 'm': 'dairy' if p['over'] > 'ee' else 'gloss', 'h': .05, 'lob': .5}])
    if 'sw' in p:
        ops.append(['drizzle', p['sw'], {'n': 3, 'cx': cx, 'cy': cy, 'rx': 1.1, 'ry': .75, 'm': 'dairy' if p['sw'] > 'ee' else 'gloss'}])
    if 'm' in p:                        # pieces strewn around and over the main one
        if p.get('i') or 'at' in p:
            ops.append(['heap', mix_for(r, p['m']), {'k': .9, 'h': .05, 'around': 1, 'dens': float(p.get('md', 1.1))}])
        else:
            ops.append(['heap', mix_for(r, p['m']), {'k': .84, 'h': float(p.get('mh', .1)), 'dens': 1.8}])
    if p.get('herb') != '0':
        ops += herbs(r, 22, {'k': .7}) + spices(r, 16, {'k': .7})
    extra(p, ops)
    if p.get('lemon', '0') == '1':
        ops.append(['place', 'lemonwedge', [[-1.5, -1.0 if v == 'platter' else -1.25, 20, .9]]])
    if p.get('sprig', '1') == '1' and p.get('herb') != '0':
        ops += sprig(r, (1.9 if v == 'platter' else 1.6, .1) if not sides else (-1.75, .55), .9)
    if 'dip' in p:
        c, _, t = p['dip'].partition('/')
        ops.append(['smallbowl', *((-2.05, -2.45) if v == 'dish' else (-1.72, -2.52)), c, {'table': 1, 'k': .3, 'glaze': 'sage', 'm': 'dairy' if c > 'ee' else 'gloss', **({'top': {t: 14}} if t else {})}])
    return finish(r, p, ops, v, glaze_for(r, p, PLATES) if v in ('plate', 'platter', 'deep', 'bowl', 'dish') else None)


@template
def stack(r, p):
    """Many equal small things in a loose pile (rolls, balls, cookies, filled leaves). i: piece:weight"""
    v = p.get('v') or r.rng.choice(['plate', 'platter', 'plate'])
    ops = []
    if 'c' in p:
        ops.append(['pool', p['c'], {'k': .8}] if v in ('plate', 'platter', 'tray', 'deep') else ['liquid', p['c'], {'m': 'gloss', 'level': .5}])
    kinds = mixof(p['i'])
    b = max(P[q].size[0] for q in kinds)
    n = int(p.get('n', 0)) or None
    if p.get('neat', '0') == '1':
        q = list(kinds)[0]
        at = best(q, n or 9, ROOM[v], 0, .05, p, 1., 1.02)
        ops.append(['place', q, at])
        if 'up' in p:
            ops.append(['place', q, lay(q, int(p['up']), at[0][3], .05, .1, float(p['ang']) if 'ang' in p else None, 1.02)])
    else:
        ops.append(['heap', kinds, {'k': float(p.get('k', .8)), 'h': float(p.get('h', .45 if b < .5 else .4)), 's': float(p.get('s', 1.)), 'dens': 2.6, 'sink': .06}])
    if 'over' in p:
        ops.append(['drape', p['over'], {'k': .45, 'm': p.get('om', 'dairy' if p['over'] > 'ee' else 'gloss'), 'lob': .5}])
    if 'sw' in p:
        ops.append(['drizzle', p['sw'], {'n': 4, 'm': 'dairy' if p['sw'] > 'ee' else 'gloss'}])
    if p.get('herb') != '0':
        ops += herbs(r, 12)
    extra(p, ops)
    if p.get('lemon') == '1':
        ops += side_lemon(r, right='dip' in p)
    if 'dip' in p:
        c, _, t = p['dip'].partition('/')
        ops.append(['smallbowl', *((-2.05, -2.45) if v == 'dish' else (-1.72, -2.52)), c, {'table': 1, 'k': .3, 'glaze': 'sage', 'm': 'dairy' if c > 'ee' else 'gloss', **({'top': {t: 14}} if t else {})}])
    return finish(r, p, ops, v, glaze_for(r, p, PLATES) if v in ('plate', 'platter', 'deep', 'bowl') else None)


@template
def flat(r, p):
    """Pide, pizza, tart, gözleme. top/top2: covering colours, m: pieces on it, boat, cut"""
    v = p.get('v', 'board')
    o = {}
    for k in ('top', 'top2', 'c', 'd'):
        if k in p:
            o[k] = p[k]
    for k in ('rx', 'ry', 'h', 'rim', 'rw', 'f', 'cut'):
        if k in p:
            o[k] = float(p[k])
    for k in ('boat', 'square'):
        if k in p:
            o[k] = 1
    n = int(p.get('n', 1))
    ops = []
    ys = [0] if n == 1 else [.78, -.78]
    for y in ys:
        q = dict(o, cy=y)
        q.setdefault('rx', 1.9 if v == 'board' else 1.95)
        q.setdefault('ry', q['rx'] * .97)
        ops.append(['flat', q])
        rg = {'cx': 0, 'cy': y, 'rx': q['rx'] * .8, 'ry': q['ry'] * (.8 if 'boat' not in p else .62)}
        for k, w in mixof(p.get('m')).items():
            ops.append(['scatter', k, w / n, rg])
        if p.get('herb') != '0':
            ops += [[a, b, max(4, int(c / n)), rg] for a, b, c, _ in herbs(r, 26)]
            ops += [[a, b, max(4, int(c / n)), rg] for a, b, c, _ in spices(r, 16)]
    if 'sw' in p:
        ops.append(['drizzle', p['sw'], {'n': 4}])
    extra(dict((k, q) for k, q in p.items() if k != 'top'), ops)
    if p.get('lemon') == '1':
        ops += side_lemon(r)
    return finish(r, p, ops, v, glaze_for(r, p, PLATES) if v in ('plate', 'platter') else None)


@template
def bake(r, p):
    """Oven dish with a browned top. c, c2: top colours, ridge: forked mash, m: pieces pressed in"""
    v = p.get('v', 'dish')
    o = {'c2': p.get('c2', 'a5611e'), 'amp': float(p.get('amp', .06)), 'm': p.get('mat', 'gloss')}
    if 'ridge' in p:
        o['ridge'] = .045
    ops = [['crust', p['c'], o]]
    if 'm' in p:
        m = mixof(p['m'])
        ops.append(['float', m, {'sink': float(p.get('sink', .35)), 'k': .86}])
    if p.get('herb') != '0':
        ops += herbs(r, 26) + spices(r, 14)
    extra(p, ops)
    return finish(r, p, ops, v, glaze_for(r, p, ['white', 'cream', 'teal', 'sand', 'terra']) if v in ('dish', 'cup', 'bowl', 'guvec') else None)


@template
def eggs(r, p):
    """Eggs in a pan. c: base colour, m: pieces in it, e: fried eggs on top"""
    v = p.get('v', 'sahan')
    ops = []
    if 'c' in p:
        ops.append(['crust' if p.get('set') else 'liquid', p['c'], {'level': .3, 'm': 'gloss', 'amp': .07, 'c2': p.get('c2', p['c'])}])
    m = mix_for(r, p.get('m'))
    if m:
        e = int(p.get('e', 0))
        if e:                           # pieces sit in the egg white
            tot = sum(m.values())
            big = sum(w * P[q].size[0] * P[q].size[1] for q, w in m.items()) / tot
            ops.append(['float', {q: max(2, round(w / tot * min(60, 1.5 / big))) for q, w in m.items()}, {'sink': .3, 's': 1.25, 'k': .88}])
        else:
            ops.append(['heap', m, {'h': float(p.get('h', .16)), 'k': .9, 'base': .26, 'dens': float(p.get('dens', 2.0)), 'sink': .25, 's': 1.1}])
    e = int(p.get('e', 0))
    if e:
        at = {1: [[0, 0, 0, 1.4]], 2: [[-.72, .1, 20, 1.15], [.72, -.1, 200, 1.15]], 3: [[-.75, .4, 10, 1.05], [.75, .35, 120, 1.05], [0, -.75, 240, 1.05]]}[e]
        ops.append(['place', 'friedegg', at])
    if p.get('herb') != '0':
        ops += herbs(r, 24) + spices(r, 34)
    extra(p, ops)
    return finish(r, p, ops, v, glaze_for(r, p, PLATES) if v in ('plate', 'platter') else None)


@template
def pudding(r, p):
    """Smooth sweet in a bowl, ramekin or glass. c: colour, c2: burnt patches, top: sprinkle"""
    v = p.get('v', 'cup')
    if v == 'glass':
        ops = [['wall', [[float(b or 1), a] for a, _, b in (q.partition(':') for q in p['lay'].split(','))], {'top': p.get('c', p['lay'].split(',')[-1].split(':')[0]), 'dome': float(p.get('dome', .06))}]]
    else:
        o = {'m': 'gloss' if p.get('shiny') else 'dairy', 'amp': float(p.get('amp', .02)), 'c2': p.get('c2', p['c'])}
        ops = [['crust', p['c'], {**o, 'amp': .03, 'dome': .02, 'm': 'gloss'}] if p.get('burnt') else ['liquid', p['c'], o]]
    if 'm' in p:
        ops.append(['float', mixof(p['m']), {'sink': float(p.get('sink', .3)), 'k': .8}])
    if 'q' in p:
        ops.append(['quenelle', p['q'], [[.0, .05, float(p.get('qk', 1.3))]]])
    q = dict(p)
    q.setdefault('mid', '.45')
    if 'dust' in p:
        ops.append(['scatter', p['dust'], 420, {'mid': .4}])
    extra(q, ops)
    if p.get('herb') == '1':
        ops += sprig(r, (.1, .1), .9)
    return finish(r, p, ops, v, glaze_for(r, p, ['white', 'cream', 'sage', 'teal', 'sand']) if v in ('cup', 'bowl', 'deep') else None)


@template
def disc(r, p):
    """Künefe and other round sweets of threads or crumbs."""
    v = p.get('v', 'tray')
    ops = [['shreds', p['c'], {'c2': p.get('c2', '9a4f12'), 'k': .92, 'h': .22}]]
    extra(dict({'mid': '.35'}, **p), ops)
    if 'q' in p:
        ops.append(['quenelle', p['q'], [[.0, .05, 1.3]]])
    return finish(r, p, ops, v)
