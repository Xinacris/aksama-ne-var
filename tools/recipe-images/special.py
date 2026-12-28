"""Dishes with an arrangement of their own. Each returns (steps, vessel, glaze or None)."""
import math

import templates as t
from templates import SIDES, herbs, mixof, side_lemon, spices, sprig

S = {}


def dish(f):
    S[f.__name__] = f
    return f


def ring(n, r, a0=0., k=1., sq=1., cx=0., cy=0., turn=90, frm=0, to=360):
    """n places on a circle; each piece is turned to follow it."""
    out = []
    for i in range(n):
        a = math.radians(a0 + frm + (to - frm) * i / (n if to - frm == 360 else max(1, n - 1)))
        out.append([round(cx + r * math.cos(a), 3), round(cy + r * sq * math.sin(a), 3), round(math.degrees(a) + turn, 1), k])
    return out


def zoom(ops, f):
    """The same arrangement, f times as large."""
    out = []
    for o in ops:
        o = [dict(q) if isinstance(q, dict) else q for q in o]
        for q in o:
            if isinstance(q, dict):
                for k in ('cx', 'cy', 'rx', 'ry', 's'):
                    if k in q:
                        q[k] = round(q[k] * f, 3)
        if o[0] == 'place':
            o[2] = [[round(a[0] * f, 3), round(a[1] * f, 3), a[2], round(a[3] * f, 3)] for a in o[2]]
        if o[0] == 'heap' and len(o) > 2:
            o[2].setdefault('s', f)
        out.append(o)
    return out


def part(kind, cx, cy, rx, ry, h=None):
    q = SIDES[kind]
    return [q[0], q[1], {'cx': cx, 'cy': cy, 'rx': rx, 'ry': ry, 'h': h or q[2]}]


def pile(kinds, cx, cy, rx, ry, h=.25, **o):
    return ['heap', kinds, dict({'cx': cx, 'cy': cy, 'rx': rx, 'ry': ry, 'h': h}, **o)]


def small(r, n=22, **o):
    return herbs(r, n, o) + spices(r, n // 2, o)


@dish
def begendi(r, p):
    m = mixof(p['m'])
    return [['mound', 'e6d3a0', {'k': .86, 'h': .3, 'groove': .045, 'pw': 3.4, 'c2': 'cdb478'}], ['pool', 'b0451c', {'rx': 1.05, 'ry': .85, 'cx': 0, 'cy': .02}],
            pile(m, 0, 0, 1.05, .9, .32, s=1.1, sink=.15)] + small(r, 18, rx=1., ry=.8) + sprig(r, (.1, .1), .9), 'plate', p.get('g')


@dish
def anchovyfan(r, p):
    ops = [['place', 'anchovy_f', ring(15, 1.12, 0, 1.12, 1, turn=0)], ['place', 'anchovy_f', ring(9, .72, 12, .95, 1, turn=0), {'lift': .02}]]
    ops += [pile({'arugula': 1}, 0, 0, .42, .42, .12), ['place', 'lemonwedge', [[0, 0, 20, .95]]], ['scatter', 'redonion', 7, {'k': .3}]]
    return zoom(ops, 1.12), 'tray', None


@dish
def cilbir(r, p):
    return [['mound', 'fdf8ec', {'k': .84, 'h': .26, 'groove': .04, 'pw': 3.4, 'c2': 'f2e6cc'}], ['place', 'poached', [[-.62, .02, 10, 1.25], [.12, .5, 100, 1.2], [.5, -.35, 60, 1.25]]],
            ['drizzle', 'c4300f', {'n': 4, 'w': .045}], ['drops', 'c4300f', {'n': 40, 's': 1.5}], ['scatter', 'pul', 90, {'mid': .7}]], 'deep', p.get('g')


@dish
def mihlama(r, p):
    v = p.get('v', 'sahan')
    ops = [['crust', p['c'], {'c2': 'c8821a', 'amp': .07, 'dome': .05, 'level': .3 if v == 'pan' else None, 'm': 'gloss'}]]
    ops[0][2] = {k: q for k, q in ops[0][2].items() if q is not None}
    ops += [['drape', 'f6d878', {'k': .8, 'm': 'gloss', 'lob': .1, 'h': .03, 'c2': 'e8ac34'}], ['drops', 'e0921c', {'n': 60, 's': 1.7}]]
    if r.has('ekmek'):
        ops.append(['side', 'bread', [[-1.8, -2.4, 25, .9]]])
    return ops, v, None


@dish
def kebap(r, p):
    ops = [['place', 'lavas', [[-.1, .1, 6, 1.]]], ['place', 'kebap', [[-.25, .62, 5, 1.08], [-.2, .02, 3, 1.08]]], pile({'redonion': 5, 'parsleybit': 4}, 1.35, -.75, .62, .42, .22),
           ['place', 'tomhalf', [[-1.35, -.8, 0, 1.25], [-.75, -.95, 40, 1.25]]], ['place', 'greenpepper_c', [[.2, -.8, 8, 1.]]], ['scatter', 'sumac', 40, {'cx': 1.35, 'cy': -.75, 'rx': .5, 'ry': .35}]]
    return ops + herbs(r, 14, {'k': .7}), 'platter', p.get('g')


@dish
def iskender(r, p):
    doner = 'doner' in p['m']
    v = 'platter' if doner else 'deep'
    ops = [pile({'pitasq': 1}, -.1, 0, 1.75 if doner else 1.55, 1.12 if doner else 1.45, .16)]
    if not doner:
        ops.append(['drape', 'fdf8ec', {'rx': 1.45, 'ry': 1.35, 'h': .08, 'lob': .4}])
    ops += [pile({'doner' if doner else 'lamb': 1}, -.25 if doner else 0, .05, 1.4 if doner else .95, .9, .34, s=1.05), ['drape', 'c43a14', {'cx': -.3 if doner else 0, 'cy': .1, 'rx': .85 if doner else .6, 'ry': .5, 'm': 'gloss', 'lob': .8, 'h': .04}],
            ['drizzle', 'b8380c', {'n': 3, 'rx': 1.1, 'ry': .7}]]
    if doner:
        ops += [['mound', 'fdf8ec', {'cx': 1.62, 'cy': -.35, 'rx': .55, 'ry': .62, 'h': .3, 'groove': .03}], ['place', 'greenpepper_c', [[-.6, -1.05, 6, 1.]]], ]
    else:
        ops += [['place', 'greenpepper_c', [[.95, -.75, 40, .9]]], ['place', 'tomhalf', [[-1.0, -.85, 0, 1.1]]]]
    return ops + spices(r, 40, {'k': .7}), v, p.get('g')


@dish
def beyti(r, p):
    at = [[-1.5 + i * .62, .42 + .02 * i, 12, 1.12] for i in range(6)] + [[-1.5 + i * .62, -.55 + .02 * i, 12, 1.12] for i in range(3)]
    ops = [['place', 'beytislice', at], ['drizzle', 'c43a14', {'n': 3, 'cx': -.1, 'cy': .2, 'rx': 1.3, 'ry': .6}], ['mound', 'fdf8ec', {'cx': 1.35, 'cy': -.72, 'rx': .7, 'ry': .48, 'h': .28, 'groove': .03}],
           ['drops', 'c4300f', {'cx': 1.35, 'cy': -.72, 'rx': .45, 'ry': .3, 'n': 10}], ['place', 'greenpepper_c', [[.25, -1.02, 6, .9]]]]
    return ops + small(r, 18, k=.7), 'platter', p.get('g')


@dish
def alinazik(r, p):
    return [['mound', 'ecdcb4', {'k': .86, 'h': .3, 'groove': .05, 'pw': 3.4, 'c2': 'd3bd86'}], pile({'lamb': 1}, 0, 0, .95, .8, .34), ['swirl', 'c4300f', {'r': 1.4, 'turns': 1.2, 'w': 1.1}],
            ['drops', 'c4300f', {'n': 26, 's': 1.4}]] + small(r, 20, k=.7) + sprig(r, (.1, .1), .9), 'plate', p.get('g')


@dish
def paper(r, p):
    ops = [['place', 'paperbag', [[0, 0, 4, 1.]]], pile(mixof(p['m']), 0, .02, 1.2, .82, .4, s=1.1), ['scatter', 'oregano', 60, {'rx': 1.1, 'ry': .75}]]
    return ops, 'board', None


@dish
def papillote(r, p):
    ops = [['place', 'paperbag', [[0, 0, -4, 1.]]], pile({'carrotstick': 4, 'zuccstick': 4, 'leek': 2}, 0, 0, 1.2, .72, .14), ['place', 'fillet_salmon', [[0, .05, 6, 1.4]]],
           ['place', 'lemonround', [[-.42, .1, 10, .8], [.1, .06, 60, .8], [.6, .08, 100, .8]]], ['dill', [[-.1, -.1, 20, .9], [.3, .25, 150, .8]]]]
    return ops, 'board', None


@dish
def tepsi(r, p):
    ops = [['pool', 'b8481c', {'k': .85}], ['place', 'kebabdisc', [[0, 0, 0, 1.]]], ['place', 'tomhalf', ring(7, 1.22, 10, 1.25)], ['place', 'greenpepper_c', ring(4, .72, 40, .8)], ['drops', 'c4300f', {'n': 20}]]
    ops[1] = pile({'lamb': 1}, 0, 0, 1.75, 1.75, .2, s=1.05)
    return ops + small(r, 26, k=.7), 'tray', None


@dish
def hamsili(r, p):
    ops = [['grain', 'rice_b', {'k': .86, 'h': .5, 'pw': 3.5}], ['place', 'hamsi_fr', ring(14, 1.08, 0, 1.15, 1, turn=0)]]
    return ops + [['scatter', 'pine', 26, {'k': .3}], ['scatter', 'currant', 20, {'k': .3}], ['dill', [[0, 0, 30, 1.], [.1, .05, 130, .9]]]], 'tray', None


@dish
def fishgreens(r, p):
    ops = [pile({'arugula': 1}, 1.15, -.75, .8, .4, .16), ['place', 'fishwhole', [[-.05, .3, 5, 1.08]]], ['place', 'greenpepper_c', [[-.35, -.75, 4, 1.]]], ['place', 'tomhalf', [[-1.15, -.75, 0, 1.2]]], ['place', 'lemonwedge', [[1.55, -.75, 20, .9]]]]
    return ops, 'platter', p.get('g')


@dish
def perde(r, p):
    return [['place', 'perdedome', [[-.5, .1, 0, 1.15]]], ['place', 'perdeslice', [[1.55, -.35, -24, 1.1]]], ['scatter', 'ricebit', 40, {'cx': 1.45, 'cy': -.55, 'rx': .5, 'ry': .3}]], 'platter', p.get('g')


@dish
def tirit(r, p):
    v = p.get('v', 'deep')
    ry = 1.5 if v == 'deep' else 1.05
    ops = [pile({'breadchunk': 1}, 0, 0, 1.6 if v == 'deep' else 2., ry if v == 'deep' else 1.25, .22), pile({'chshred': 1}, 0, 0, 1.05 if v == 'deep' else 1.4, ry * .75, .34)]
    if r.has('yoğurt'):
        ops.append(['drape', 'fdf8ec', {'rx': .85, 'ry': ry * .5, 'lob': .7}])
    ops += [['drizzle', 'c4300f', {'n': 3, 'rx': 1.1, 'ry': ry * .65}]]
    if r.has('havuç'):
        ops.append(['scatter', 'carrotd', 16, {'k': .7}])
    if r.has('limon'):
        ops.append(['place', 'lemonwedge', [[1.5, -.75, 20, .85]] if v == 'deep' else [[1.75, -1., 20, .85]]])
    return ops + small(r, 34, k=.7), v, p.get('g')


@dish
def islama(r, p):
    ops = [['pool', 'c4502a', {'k': .72}], pile({'soakbread': 1}, -.1, .05, 1.65, .95, .12), ['place', 'kofte', t.lay('kofte', 5, 1., -.35, .1, 66)], ['mound', 'fdf8ec', {'cx': 1.45, 'cy': -.45, 'rx': .55, 'ry': .5, 'h': .25, 'groove': .03}]]
    return zoom(ops, 1.1) + small(r, 26, k=.7) + sprig(r, (-1.6, -.6), .8), 'platter', p.get('g')


@dish
def cokertme(r, p):
    ops = [pile({'matchstick': 1}, 0, 0, 1.75, 1.15, .4), pile({'beef_strip': 1}, -.1, .05, 1., .65, .26), ['drape', 'c43a14', {'cx': -.1, 'cy': .05, 'rx': .6, 'ry': .35, 'm': 'gloss', 'lob': .8, 'h': .03}],
           ['place', 'greenpepper_c', [[1.35, -.65, 40, .9]]], ['place', 'tomhalf', [[-1.45, -.65, 0, 1.1]]]]
    return zoom(ops, 1.18) + small(r, 20, k=.6), 'platter', p.get('g')


@dish
def roundomelet(r, p):
    m = mixof(p['m'])
    ops = [['crust', 'f2c24a', {'c2': 'b8701f', 'level': .34, 'dome': .16, 'amp': .05, 'm': 'dairy'}]]
    ops += [['float', {k: w}, {'sink': .42, 'k': .84}] for k, w in m.items()]
    if r.has('parmesan'):
        ops.append(['scatter', 'gratedcheese', 60, {}])
    return ops + small(r, 34, k=.8) + sprig(r, (.1, .1), .9), 'pan', None


@dish
def favaslab(r, p):
    ops = [['place', 'favapiece', [[-.95, .42, 6, 1.], [.35, .5, -4, 1.], [-.35, -.55, 3, 1.], [.95, -.45, -6, 1.]]], ['drops', 'b9a83a', {'n': 26, 's': 1.5}], ['dill', [[-.95, .42, 20, .8], [.35, .5, 120, .8], [-.35, -.55, 60, .8], [.95, -.45, 10, .8]]], ['scatter', 'dillbit', 24, {'k': .7}],
           ['place', 'lemonwedge', [[1.75, .3, 60, .8]]]]
    return zoom(ops, 1.25), 'platter', p.get('g')


@dish
def sogus(r, p):
    ops = [['place', 'tomato', [[-1.4 + i * .42, .52, 0, 1.15] for i in range(7)]], ['place', 'cucumber', [[-1.5 + i * .33, -.12, 0, 1.2] for i in range(9)]], ['place', 'greenpepper', [[-.75, -.72, 6, 1.], [.3, -.72, 3, 1.]]],
           ['scatter', 'redring', 5, {'k': .55}], ['place', 'lemonwedge', [[1.4, -.62, 30, .9]]], ['drops', 'c9b53a', {'n': 26}]]
    return zoom(ops, 1.22) + small(r, 26, k=.7) + sprig(r, (1.7, .1), .9), 'platter', p.get('g')


@dish
def tepsiborek(r, p):
    ops = [['crust', 'e6ae50', {'c2': 'a05c1a', 'amp': .05, 'dome': .04, 'm': 'crust'}]]
    ops = [['place', 'trayborek', [[0, 0, 0, 1.]]]]
    return ops, 'tray', None


@dish
def kumpir(r, p):
    ops = [['place', 'jacket_open', [[0, .05, 5, 1.]]], pile({'cheeseshred': 1}, 0, .1, 1.0, .4, .1, sink=.1, s=1.), pile({'corn': 1}, -.78, .1, .4, .42, .3, sink=.08, s=1.25), pile({'pickled': 1}, -.22, .12, .34, .42, .32, sink=.08, s=1.25),
           pile({'olive_b': 1}, .32, .12, .34, .42, .3, sink=.08, s=1.05), pile({'corn': 1}, .82, .12, .34, .38, .26, sink=.08, s=1.25), ['drizzle', 'fbf3dc', {'n': 2, 'rx': .85, 'ry': .3, 'm': 'dairy', 'w': .05}], ['drizzle', 'b8200e', {'n': 2, 'cy': .06, 'rx': .8, 'ry': .24, 'w': .04}],
           pile({'arugula': 1}, 1.35, -.72, .45, .3, .12, s=1.)]
    return zoom(ops, 1.3), 'platter', p.get('g')


@dish
def wings(r, p):
    """A pile of both cuts of the wing. k: which glaze"""
    k = p.get('k', '')
    dr = [[-1.05, .5, 205, 1.22], [-.1, .62, 160, 1.22], [.95, .45, -20, 1.22], [-.75, -.42, 215, 1.25], [.55, -.5, -35, 1.25]]
    fl = [[-.6, .12, 35, 1.22], [.42, .16, -30, 1.22], [-.1, -.42, 80, 1.2], [1.2, -.12, 60, 1.18], [-1.45, -.05, 100, 1.15]]
    ops = [['place', 'drumette' + k, dr, {'jit': .06}], ['place', 'wingflat' + k, fl, {'jit': .06}], ['place', 'drumette' + k, [[.02, .12, 190, 1.2]]]] + herbs(r, 26, {'k': .7})
    for q in filter(None, p.get('top', '').split(',')):
        n, _, w = q.partition(':')
        ops.append(['scatter', n, int(w), {'k': .66}])
    if p.get('lemon') == '1':
        ops.append(['place', 'lemonwedge', [[-1.75, -.75, 20, .95], [1.8, -.6, -30, .95]]])
    if 'dip' in p:
        ops.append(['smallbowl', -1.72, -2.52, p['dip'], {'table': 1, 'k': .3, 'glaze': 'sage', 'm': 'dairy'}])
    return ops, 'platter', p.get('g')


@dish
def asparagusoil(r, p):
    rows = [[round(R0, 2), round(y, 3), a, 1.12] for R0, y, a in ((-.05, .62, 2), (.08, .4, -2), (-.1, .19, 1), (.05, -.02, -1), (-.04, -.23, 2), (.1, -.44, -2), (-.08, -.64, 1), (0, .5, -3), (.04, .1, 3), (-.02, -.33, -1))]
    ops = [['pool', 'c9b04a', {'rx': 1.75, 'ry': 1.0, 'h': .03}], ['place', 'spear', rows], pile({'tom_soft': 3, 'onion': 2}, -.25, 0, .5, .85, .1, s=1.05, sink=.12), ['dill', [[.7, .1, 40, .8], [-.95, -.2, 150, .7]]]]
    return zoom(ops, 1.32) + side_lemon(r), 'platter', p.get('g')


@dish
def islands(r, p):
    return [['liquid', 'f3d888', {'m': 'dairy', 'level': .84}], ['place', 'bezeq', [[-.55, .42, 25, 1.08], [.6, .38, -35, 1.05], [.02, -.5, 5, 1.1]]], ['drizzle', 'b0601a', {'n': 4, 'rx': 1.15, 'ry': .85, 'w': .035}], ['scatter', 'almondsl', 22, {'k': .62}]], 'bowl', p.get('g')


@dish
def mackerel(r, p):
    return [['pool', 'd9a94c', {'rx': 1.9, 'ry': 1.05, 'h': .03}], ['place', 'mackerel_st', [[-.02, .5, 3, 1.05], [.04, -.52, 0, 1.05]]]] + herbs(r, 26, {'k': .7}) + side_lemon(r), 'platter', p.get('g')


@dish
def mumbar(r, p):
    return [['pool', 'd98a34', {'rx': 1.75, 'ry': 1.0, 'h': .03}], ['place', 'mumbar_link', [[-.05, .62, 4, 1.]]], ['place', 'mumbar_sl', [[x, y, a, 1.12] for x, y, a in ((-1.15, -.2, 10), (-.55, -.32, 70), (.08, -.22, 130), (.7, -.32, 30), (1.28, -.15, 90), (-.25, -.85, 20), (.42, -.88, 60))]]] + herbs(r, 20, {'k': .7}), 'platter', p.get('g')


@dish
def wellington(r, p):
    return [['place', 'well_loaf', [[-.25, .62, 4, 1.08]]], ['place', 'well_sl', [[-.72, -.55, 6, 1.12], [.72, -.6, -8, 1.12]]]], 'platter', p.get('g')


@dish
def jacket(r, p):
    ops = []
    for x, y, a in ((-.55, .5, 8), (.5, -.5, 4)):
        ops += [['place', 'jacket', [[x, y, a, .98]]], pile({'cheeseshred': 1}, x, y, .5, .3, .12, sink=.1), ['quenelle', 'fdf8ec', [[x + .05, y, .75]]], ['scatter', 'baconbit', 14, {'cx': x, 'cy': y, 'rx': .6, 'ry': .32}], ['scatter', 'greenonion', 16, {'cx': x, 'cy': y, 'rx': .6, 'ry': .32}]]
    return zoom(ops, 1.12), 'platter', p.get('g')


@dish
def mounddessert(r, p):
    return [['mound', p['c'], {'k': .72, 'h': .55, 'amp': .1, 'groove': .03, 'pw': 2.6, 'c2': 'b8782a', 'm': 'gloss'}], ['scatter', 'pistcrumb', 170, {'mid': .5}]], 'plate', p.get('g')


@dish
def halwa(r, p):
    ops = [['liquid', p['c'], {'level': .8, 'm': 'gloss'}], ['heap', {'halwabit': 1}, {'k': .86, 'h': .42, 'base': .76, 'dens': 2.4}]]
    for q in p['top'].split(','):
        n, w = q.split(':')
        ops.append(['scatter', n, float(w), {'mid': .45}])
    return ops, 'bowl', p.get('g')


@dish
def tatin(r, p):
    ops = [['flat', {'rx': 1.75, 'ry': 1.28, 'h': .2, 'rim': .04, 'rw': .9, 'top': 'a8541a', 'top2': '6d2c0a', 'm': 'syrup'}], ['place', 'applewedge_c', ring(12, 1.12, 0, 1.2, .74), {'z': .33}], ['place', 'applewedge_c', ring(5, .45, 20, 1.1, .74), {'z': .36}],
           ['drape', 'c46a1c', {'rx': 1.4, 'ry': 1.0, 'm': 'syrup', 'h': .015, 'soft': 3}], ['quenelle', 'fdf8ec', [[0, .05, 1.1]]]]
    ops.pop(3)
    return ops, 'platter', p.get('g')


@dish
def potpie(r, p):
    v = p.get('v', 'guvec')
    ops = [['place', 'pielid_o' if v == 'dish' else 'pielid', [[0, 0, 0, 1.]]]]
    return ops, v, p.get('g') if v != 'guvec' else None


@dish
def pancakes(r, p):
    ops = [['place', 'pancake', [[.02 * i, .03 * (i % 2), i * 50, 1.32]]] for i in range(4)]
    ops += [['drape', 'a8561a', {'rx': .85, 'ry': .8, 'm': 'syrup', 'h': .03, 'lob': .9}], ['quenelle', 'f6dc80', [[.05, .05, .6]]], ['place', 'strawberry', [[1.55, -.45, 30, 1.35], [1.75, -.05, 90, 1.25], [-1.55, -.7, 0, 1.3], [.0, .5, 40, 1.1]]]]
    return ops, 'plate', p.get('g')


@dish
def benedict(r, p):
    ops = []
    for x in (-.85, .85):
        ops += [['place', 'muffinhalf', [[x, .05, 0, 1.]]], ['place', 'hamround', [[x, .05, 20, 1.]]], ['place', 'poached', [[x, .05, 30, 1.15]]], ['place', 'hollandaise', [[x, .04, 30, 1.]]],
                ['scatter', 'greenonion', 12, {'cx': x, 'cy': 0, 'rx': .5, 'ry': .45}], ['scatter', 'paprika', 40, {'cx': x, 'cy': 0, 'rx': .5, 'ry': .45}]]
    return zoom(ops, 1.2), 'platter', p.get('g')


@dish
def cobb(r, p):
    ops = [['heap', {'lettuce': 1}, {'k': .9, 'h': .04, 'base': .72, 's': 1.1}]]
    for i, k in enumerate(('chickstrip', 'cherryhalf', 'avocado', 'goatbit')):
        x = -1.0 + i * .66
        ops.append(pile({k: 1}, x, .05 * (-1) ** i, .3, 1.25 - .28 * abs(i - 1.5), .3, base=1.0, dens=2.6))
    ops.append(['place', 'egghalf', [[-1.42, .1, 80, 1.1], [1.45, .1, 100, 1.1], [1.4, -.55, 60, 1.1], [-1.4, -.5, 110, 1.1]]])
    return ops + [['scatter', 'greenonion', 26, {}], ['scatter', 'pepper', 20, {}]], 'bowl', p.get('g')


@dish
def bangers(r, p):
    ops = [['mound', 'f3dc98', {'cx': -.1, 'cy': .35, 'rx': 1.35, 'ry': .95, 'h': .5, 'groove': .05, 'c2': 'e2c272'}], ['pool', '7a3c14', {'cx': .1, 'cy': -.7, 'rx': 1.4, 'ry': .75}], ['place', 'sausage_big', [[-.55, .05, 62, 1.], [0, -.02, 68, 1.], [.55, .02, 74, 1.]]],
           pile({'onionbrown': 1}, .1, -.95, .8, .35, .1)]
    return ops + small(r, 18, k=.6), 'plate', p.get('g')


@dish
def english(r, p):
    ops = [pile({'bean_sauce': 1}, 1.2, .5, .72, .48, .14), ['place', 'friedegg', [[-1.15, .3, 10, 1.05]]], ['place', 'sausage_big', [[-.2, .55, 76, .78], [.18, .52, 80, .78]]], ['place', 'bacon', [[-.4, -.75, 10, 1.], [-.2, -1.0, 5, 1.]]],
           ['place', 'tomhalf', [[.75, -.45, 0, 1.2], [1.25, -.55, 0, 1.2]]], pile({'mushroom': 1}, 1.75, -.35, .32, .45, .14), ['side', 'toastslice', [[-2.1, -2.35, 25, .7]]], ['scatter', 'pepper', 14, {}]]
    return zoom(ops, 1.22), 'platter', p.get('g')


@dish
def ratatouille(r, p):
    ops = [['liquid', 'b8361a', {'m': 'gloss', 'level': .5}]]
    names = ['eggplant_r', 'zucchini', 'tomato', 'zucchini']
    for i in range(4):
        for j in range(21):
            ops.append(['place', 'lean_' + names[(i + j) % 4], [[-2.0 + j * .2, 1.2 - i * .8, -90, 1.35]], {'jit': .015, 'z': .42}])
    return ops + small(r, 22, k=.7) + [['place', 'basil', [[0, 0, 40, 1.], [.2, .05, 160, .9]]], ['drops', 'd9a53a', {'n': 26}]], 'dish', p.get('g')


@dish
def galette(r, p):
    ops = [['place', 'galettebase', [[0, .02, 12, 1.]]], pile({'cheeseshred': 1}, 0, .02, .8, .8, .06), pile({'hamstrip': 1}, 0, .02, .75, .7, .08), ['place', 'friedegg', [[0, .02, 10, 1.05]]], ['scatter', 'pepper', 30, {'k': .4}]]
    return zoom(ops, 1.25), 'plate', p.get('g')


@dish
def nicoise(r, p):
    ops = [pile({'lettuce': 1}, 0, 0, 1.85, 1.2, .12), pile({'potato': 1}, -1.15, .4, .55, .42, .24), pile({'greenbean': 1}, .0, .62, .55, .34, .22), pile({'tomwedge': 1}, 1.2, .4, .55, .42, .2), pile({'tuna': 1}, 0, -.12, .62, .38, .32),
           ['place', 'egghalf', [[-1.25, -.45, 20, 1.15], [-.75, -.75, 60, 1.15], [.75, -.75, 130, 1.15], [1.3, -.45, 160, 1.15]]], ['scatter', 'olive_b', 10, {'k': .75}], ['place', 'anchovystrip', [[-.2, -.1, 20, 1.], [.2, -.1, -30, 1.]]], ['scatter', 'redring', 4, {'k': .6}]]
    return zoom(ops, 1.18), 'platter', p.get('g')


@dish
def eggcurry(r, p):
    v = p.get('v', 'bowl')
    L = {'bowl': .86, 'deep': .5}[v]
    ops = [['liquid', p['c'], {'level': L, 'm': 'gloss', 'amp': .04, 'oil': 'e8501a' if r.has('hindistan') else None, 'c2': None}]]
    ops[0][2] = {k: q for k, q in ops[0][2].items() if q}
    ops += [pile({'onionbrown': 2, 'tomd': 1}, 0, 0, 1.4, 1.4, .06), ['place', 'egghalf', [[-.65, .5, 20, 1.5], [.55, .55, 130, 1.5], [-.75, -.4, 250, 1.5], [.7, -.45, 70, 1.5], [0, .02, 10, 1.5]], {'sink': .25}]]
    if v == 'deep':
        ops.append(['scatter', 'chili_r', 9, {'k': .8}])
    return ops + small(r, 30) + sprig(r, (.1, -.75), .9), v, p.get('g')


def ricedome(kind, x=-.35, y=.15, rx=1.05, ry=.85, h=.75):
    return ['grain', kind, {'cx': x, 'cy': y, 'rx': rx, 'ry': ry, 'h': h}]


@dish
def nasigoreng(r, p):
    ops = [['grain', 'rice_b', {'cx': -.2, 'cy': .1, 'rx': 1.5, 'ry': 1.3, 'h': .6}], ['scatter', 'chick_s', 16, {'k': .55}], ['scatter', 'carrotd', 26, {'k': .55}], ['place', 'friedegg', [[-.2, .1, 20, 1.15]]], ['scatter', 'greenonion', 26, {'k': .5}],
           ['place', 'cucumber', [[1.35, -.6, 0, 1.15], [1.2, -.9, 0, 1.15], [1.5, -.28, 0, 1.15], [.95, -1.15, 0, 1.15]]]]
    return zoom(ops, 1.12), 'plate', p.get('g')


@dish
def nasikuning(r, p):
    ops = [ricedome('basmati_y'), ['place', 'thigh', [[1.2, .25, 30, .95]]], ['place', 'cucumber', [[.75, -.85, 0, 1.1], [1.05, -.8, 0, 1.1], [1.35, -.72, 0, 1.1]]], ['scatter', 'oniongold', 34, {'cx': -.35, 'cy': .15, 'rx': .7, 'ry': .55}]]
    return zoom(ops, 1.35), 'platter', p.get('g')


@dish
def nasiuduk(r, p):
    ops = [ricedome('basmati'), ['place', 'drumstick', [[1.25, .3, 60, .9]]], ['place', 'egghalf', [[.75, -.72, 20, 1.2], [1.25, -.72, 160, 1.2]]], ['place', 'cucumber', [[-1.35, -.7, 0, 1.1], [-1.05, -.85, 0, 1.1], [-.72, -.92, 0, 1.1]]], ['scatter', 'oniongold', 34, {'cx': -.35, 'cy': .15, 'rx': .7, 'ry': .55}]]
    return zoom(ops, 1.35), 'platter', p.get('g')


@dish
def gadogado(r, p):
    ops = [pile({'potato': 1}, -1.25, .35, .55, .5, .24), pile({'greenbean': 1}, -.2, .6, .6, .36, .22), pile({'sproutx': 1}, .95, .55, .6, .4, .26), pile({'tofu': 1}, 1.4, -.25, .48, .45, .22), pile({'cucumber': 1}, -1.2, -.5, .5, .42, .14),
           ['place', 'egghalf', [[.35, -.75, 20, 1.2], [.9, -.8, 150, 1.2]]], ['drape', 'b5782e', {'cx': 0, 'cy': 0, 'rx': 1.0, 'ry': .5, 'm': 'gloss', 'lob': .8, 'h': .06}], ['scatter', 'peanut', 14, {'rx': .8, 'ry': .4}]]
    return zoom(ops, 1.22), 'platter', p.get('g')


@dish
def polenta(r, p):
    return [['liquid', 'f0c650', {'level': .5, 'm': 'dairy', 'amp': .05, 'c2': 'dda930'}], pile({'mushroom': 1}, 0, 0, 1.15, 1.1, .36, s=1.15), ['scatter', 'parmflake', 8, {'k': .5}], ['scatter', 'oregano', 50, {'k': .6}], ['scatter', 'pepper', 24, {}]], 'deep', p.get('g')


@dish
def caprese(r, p):
    ops = []
    for y, n, x0 in ((.42, 5, -1.42), (-.45, 5, -1.25)):
        for i in range(n):
            ops += [['place', 'tomato_cap', [[x0 + i * .66, y, 0, 1.0]], {'jit': .02}], ['place', 'mozzslice', [[x0 + .33 + i * .66, y - .03, 0, 1.0]], {'jit': .02}]]
            if i % 2 == 0:
                ops.append(['place', 'basil', [[x0 + .3 + i * .66, y + .05, 60 + 40 * i, 1.1]]])
    return zoom(ops, 1.15) + [['drops', '9a9a2c', {'n': 40, 's': 1.4}], ['scatter', 'pepper', 40, {}]], 'platter', p.get('g')


@dish
def fideua(r, p):
    ops = [['liquid', 'd9962c', {'level': .24, 'm': 'gloss'}], ['heap', {'shortnoodle': 1}, {'k': .94, 'h': .16, 'base': .24, 'dens': 5}], ['place', 'shrimp', ring(7, 1.15, 0, 1.35)], ['scatter', 'squidring', 7, {'k': .6}], ['scatter', 'gpepd', 16, {}], ['scatter', 'tomd', 12, {}],
           ['place', 'lemonwedge', [[0, .1, 30, .85]]]]
    return ops + small(r, 26), 'pan', None


@dish
def huevos(r, p):
    ops = [pile({'fry': 1}, 0, 0, 1.75, 1.12, .32), pile({'hamstrip': 1}, 0, -.1, 1.3, .75, .14), ['place', 'friedegg', [[-.65, .12, 20, 1.12], [.7, -.05, 200, 1.12]]], ['scatter', 'paprika', 60, {'k': .7}]]
    return zoom(ops, 1.15) + small(r, 20, k=.7), 'platter', p.get('g')


@dish
def boquerones(r, p):
    at = [[-1.5 + i * .3, .42, 80 + (i % 3) * 3, .9] for i in range(11)] + [[-1.4 + i * .3, -.48, 80 + (i % 3) * 3, .9] for i in range(10)]
    return [['pool', 'd9c878', {'k': .8, 'h': .03}], ['place', 'boqfillet', at], ['scatter', 'garlicchip', 18, {'k': .75}], ['scatter', 'parsleybit', 60, {'k': .78}], ['drops', 'c9b040', {'n': 30}], ['scatter', 'pul', 30, {}]], 'platter', p.get('g')


@dish
def pulpo(r, p):
    ops = [['place', 'potato_disc', [[x, y, 0, 1.1] for x, y in ((-1.1, .6), (-.4, .75), (.35, .72), (1.05, .55), (-1.35, -.02), (-.65, .1), (.05, .1), (.75, .02), (1.4, -.1), (-1.0, -.65), (-.3, -.55), (.4, -.6), (1.05, -.7))]],
           ['heap', {'octoslice': 1}, {'rx': 1.45, 'ry': .95, 'h': .2, 'dens': 1.7}], ['scatter', 'paprika', 260, {'rx': 1.5, 'ry': 1.0}], ['drops', 'c98a2c', {'n': 40, 'rx': 1.4, 'ry': .9}]]
    return zoom(ops, 1.25), 'board', None


@dish
def lattice(r, p):
    """Lozenges cut from the tray, still lying in their pattern."""
    k = 1.12
    at = [[x * k, y * k + .05, 0, k] for y, xs in ((.78, (-1.24, 0, 1.24)), (.39, (-.62, .62)), (0, (-1.24, 0, 1.24)), (-.39, (-.62, .62)), (-.78, (0, 1.24))) for x in xs]
    ops = [['pool', p['c'], {'k': .72}]] if 'c' in p else []
    z = .17
    return ops + [['place', p['i'].split(':')[0], at, {'z': z, 'jit': .015}], ['scatter', 'pistcrumb', 110, {'rx': 1.75, 'ry': 1.0}]], 'platter', p.get('g')
