"""Second set of pieces: variants the plan asks for by name."""
import math

import numpy as np

import core
import items as I
from core import R, TAU, ax, blob, cap, grid, hx, mix, nz, oval, outline, shade, shift, slab, tube, turn
from items import alias, browned, square, many, cake
from pieces import P, Piece, box, dust, ell, get, rnd, stick, tomface, _manti, _floret, _wilt, leafmesh

ell('bulgurbit', 'c07a38', (.055, .046, .04), 'bulgur|irmik', speck=.3)
ell('firik', '8d8238', (.075, .045, .042), 'firik')
ell('couscousp', 'edcf90', (.075, .072, .07), 'kuskus', 'dairy', amp=.03)
ell('lentil_dk', '4a3020', (.075, .075, .04), 'mercimek', spin=False)
ell('dimple', 'c98a3c', (.09, .09, .02), 'un', 'crust', spin=False)
ell('pickle_w', '7d8a3a', (.36, .15, .14), 'salatalık|kornişon', 'gloss', amp=.12, spin=False)
box('icli_s', 'b5682c', (.3, .18, .17), 'bulgur', 'crust', e=1., c2='7a3c14')
box('fava_b', 'a5713a', (.2, .13, .08), 'bakla', e=.9, c2='7a4e24')
box('livercube', '6d3a20', (.22, .19, .15), 'ciğer', 'crust', amp=.14, e=.6, c2='3f1c0e')
box('pickled', '7f8f3a', (.1, .09, .07), 'kornişon|turşu|salatalık', c2='5f7028')
box('ezme', 'b32a14', (.1, .08, .06), 'domates', 'gloss', amp=.35, e=1., c2='7d160a')
box('eggplantmash', 'cfae74', (.24, .16, .08), 'patlıcan', amp=.35, e=1., c2='a5803f')
box('bulgurclump', 'b8602a', (.15, .13, .1), 'bulgur', 'meat', amp=.4, e=1., c2='d08840')
box('firikclump', '94803a', (.15, .13, .1), 'firik', 'meat', amp=.4, e=1., c2='6d6428')
box('eggchunk', 'f7e08c', (.2, .16, .12), 'yumurta', 'dairy', amp=.2, e=.8, c2='fdf6e4')
box('chickglz', '8a3f14', (.24, .19, .15), 'tavuk', 'gloss', amp=.16, e=.6, c2='5a220a')
box('vealchunk', 'd9b48a', (.27, .22, .18), 'dana', 'meat', amp=.17, e=.6, c2='bd9266')
box('paneer_t', 'e9b060', (.23, .21, .13), 'paneer', 'dairy', c2='b8601f')
box('potato_t', 'e9b838', (.24, .2, .17), 'patates', c2='c98a1c')
box('potato_wedge', 'dda040', (.45, .2, .17), 'patates', 'crust', amp=.09, c2='a5611f')
box('tuna', 'd3a884', (.2, .15, .1), 'ton bal', 'meat', amp=.3, e=.8, c2='b88460')
box('fishflake', 'ecb888', (.24, .18, .08), 'balık', 'meat', amp=.25, e=.8, c2='d39a64')
box('mushfried', 'd39a40', (.26, .23, .19), 'mantar', 'crust', amp=.15, e=.8, c2='a5661f')
box('polentafry', 'edb93c', (.42, .15, .13), 'mısır unu|polenta', 'crust', c2='c98420')
box('redpepper_s', 'b81f18', (.38, .14, .05), 'biber', 'gloss', amp=.25, e=.8, c2='6d120e')
box('musselfried', 'd39a3c', (.2, .13, .11), 'midye', 'crust', amp=.2, e=1., c2='a5641c')
box('almondsl', 'f0dcb0', (.13, .075, .014), 'badem', 'dairy', e=1.)
stick('beanbit', '6f8f35', .3, .055, 'fasulye', bend=.02)
stick('asptip', '6f9238', .42, .07, 'kuşkonmaz')
stick('greenonionp', '8fb858', .4, .05, 'yeşil soğan', c2='dfe6b0')
stick('ypeppkl', 'c9b83c', .6, .075, 'biber', 'gloss', .1, c2='a59428')
stick('zuccshred', 'cfd692', .34, .03, 'kabak', bend=.1, c2='7d9a44')
stick('greenbean_t', '4f7a2a', .8, .045, 'fasulye|börülce', bend=.18)
stick('celeriacstick_f', 'e9efc8', .45, .045, 'rezene', bend=.14, flat=.6, c2='c5d690')
stick('cuminseed', '7a5426', .09, .014, 'kimyon', 'matte', .01)
stick('orzo_b', 'b87a34', .18, .03, 'şehriye', 'dairy', .01)
stick('chilidry', '8a1c10', .7, .06, 'kırmızı biber', 'gloss', .12, .7)
stick('squidstrip_o', 'd9a094', .4, .075, 'ahtapot', 'gloss', .12, c2='9a4450')
dust('paprika', ['b3301a', 'c4481c'], (.024, .02, .008), 'biber|kimyon')
dust('coconut_d', ['fdf9f0'], (.03, .022, .01), 'hindistan')
rnd('corncoin', .26, .11, 'mısır', lambda b, a: np.where((b < .4)[:, None], hx('f3e6b4'), shade(hx('f0c236'), .85 + .3 * np.abs(np.sin(a * 9)))), 'e9b42c')
rnd('potato_g', .34, .03, 'patates', lambda b, a: mix(hx('f0d078'), hx('9a5a1c'), b ** 5 * .9 + .25 * nz(b * 4, a)), 'c98a34', 'gloss')
rnd('eggplant_f', .3, .06, 'patlıcan', lambda b, a: np.where((b > .9)[:, None], hx('2c1220'), mix(hx('b8803a'), hx('6d3e18'), nz(b * 3 * np.cos(a), b * 3 * np.sin(a), 0, 1.6) + .35)), '2c1220', 'gloss')
rnd('zucc_f', .25, .05, 'kabak', lambda b, a: np.where((b > .9)[:, None], hx('55752a'), mix(hx('dfb458'), hx('a8692a'), nz(b * 3, a, 0, 1.5) + .3)), '55752a', 'gloss')
rnd('salami', .3, .025, 'salam|sucuk', lambda b, a: mix(hx('b8493a'), hx('f0c8b0'), (nz(b * np.cos(a) * 11, b * np.sin(a) * 11, 3) > .5) * 1.), '8a2c20', 'gloss')
rnd('pastirma_s', .2, .02, 'pastırma', lambda b, a: np.where((b > .85)[:, None], hx('8a4a14'), mix(hx('9a2c1c'), hx('e0a890'), (nz(b * np.cos(a) * 6, b * np.sin(a) * 6, 3) > .5) * .8)), '6d160e', 'gloss')

alias('cherryhalf', lambda: shift(slab(oval(.17, .16, 34), .12, lambda b, x, y: tomface(b, np.arctan2(y, x) % TAU, 2), lambda q, s: hx('cf2a1a'), 'gloss', nb=12, ns=4, bev=.3), -.06), (.17, .16, .06), 'çeri|kiraz domates|domates', .8, .1)
alias('cherryhalf2', lambda: P['cherryhalf'].make(), (.17, .16, .06), 'domates')
alias('manti_s', lambda: I.shift(_scaled(_manti(), .72), .0), (.13, .13, .085), 'mantı|un$|un \\(', .7, .12)


def _scaled(me, k):
    me.transform(core.Matrix.Scale(k, 4))
    return me


def _brown_manti():
    me = _manti()
    a = me.color_attributes['C']
    v = np.empty(len(me.vertices) * 3, 'f4')
    me.vertices.foreach_get('co', v)
    z = v.reshape(-1, 3)[:, 2]
    c = np.empty(len(a.data) * 4, 'f4')
    a.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    c[:, :3] = mix(hx('e6bd78'), hx('a5621f'), (z - z.min()) / np.ptp(z) * .9)
    a.data.foreach_set('color', c.ravel())
    return me


alias('manti_b', _brown_manti, (.18, .18, .12), 'mantı', .7, .12)


def _dumpsq():
    c = hx('f1dba6')
    o = R.random() * 9
    B = outline([(-.27, -.25), (.27, -.25), (.27, .25), (-.27, .25)], 60, 1)
    return shift(slab(B, .05, lambda b, x, y: shade(np.broadcast_to(c, (len(b), 3)), .95 + .1 * nz(x * 9 + o, y * 9)), lambda q, s: c, 'dairy', .0, .3, zf=lambda b, x, y: .09 * np.exp(-(np.hypot(x, y) / .13) ** 2) + .04 * nz(x * 5 + o, y * 5), nb=14, ns=3), -.05)


alias('dumpsq', _dumpsq, (.27, .25, .07), 'un', .8, .1)
alias('herbclump', lambda: [turn(shift(leafmesh(.26, .42, R.choice(('4c8a35', '3f7a2c', '5f9a40')), .16), .02 * i, .09 * math.cos(i * 1.7), .09 * math.sin(i * 1.7)), (0, 0, i * 1.7)) for i in range(5)], (.24, .24, .08), 'maydanoz|dereotu|nane|roka', .8, .05)


def _eggquarter():
    def cut(s):
        def f(u, w):
            a = u * math.pi
            x, q = .27 * w * np.cos(a), .2 * w * np.sin(a)
            d = np.hypot(x / .14, (q) / .13)
            return (x, q * math.sin(.72) * s, .18 - (q * math.cos(.72)) * -1 - .2), np.where((d < 1)[:, None], hx('f2ae26'), hx('fdf9ee'))
        return f

    def back(u, w):
        a, b = u * math.pi, (w - .5) * 1.44
        return (.27 * np.cos(a), .2 * np.sin(a) * np.sin(b), -.02 + .2 * np.sin(a) * np.cos(b)), hx('fbf6ea')
    out = [grid(cut(1), 30, 16, 'dairy'), grid(cut(-1), 30, 16, 'dairy'), grid(back, 30, 12, 'dairy')]
    return [turn(q, (math.pi, 0, 0)) for q in out]


alias('eggquarter', _eggquarter, (.27, .15, .1), 'yumurta', .6, .1)
alias('floret_t', lambda: _floret('e9be4c', 'c08a1c', 'e0c870'), (.24, .22, .2), 'karnabahar', .5, .12)
alias('greenpepper_s', lambda: [_scaled(q, .7) for q in P['greenpepper'].make()], (.44, .09, .07), 'biber', .7)
alias('greenpepper_p', lambda: ax(.7, lambda t: .15 * cap(2.6, -.3)(t), lambda t, a: mix(hx('4f7a28'), hx('2c3014'), nz(t * 9, a * 2, 1) * .9 + .15), 'gloss', .75, .03, .16), (.35, .15, .11), 'biber', .7)
alias('bean_l', lambda: ax(.44, lambda t: .115 * cap(2.6)(t), lambda t, a: shade(hx('f0dfb8'), 1 + .12 * nz(t * 4, a)), 'wet', .85, .04, .03, 16, 12), (.22, .12, .1), 'fasulye', .8, .12)
alias('thigh_xs', lambda: _scaledlist(I.thigh('a5602c', '6d3414'), .55), (.47, .26, .15), 'tavuk', .5, .1)


def _scaledlist(q, k):
    return [_scaled(m, k) for m in q]


# ---- stuffed, mince filled
def up(c, r, h, kind, **k):
    return lambda: I.upright(c, r, h, kind, **k)


alias('zucchini_mst', up('6d9640', .32, .78, 'mix', m='wet', d='dfe3a4'), (.34, .34, .39), 'kabak', .15)
alias('eggplant_mst', up('3a1a3f', .35, .74, 'mix', d='c79a5a'), (.36, .36, .37), 'patlıcan', .15)
alias('tomato_mst', up('cc2f1c', .46, .62, 'mix', ribs=.06), (.48, .48, .31), 'domates', .15)
alias('celeriac_rst', up('e2d3a4', .55, .5, 'rice', m='wet', d='f0e6c4', flare=.05), (.57, .57, .25), 'kereviz', .15)
alias('pepper_bst', up('6f9a34', .42, .74, 'bulgur', ribs=.22), (.45, .45, .37), 'biber', .15)
alias('mushroom_ch', up('b98a5a', .36, .3, 'cheese', m='wet', d='8c5f38', flare=.12), (.4, .4, .16), 'mantar', .15)


def _artveg():
    out = I.upright('a9ab62', .55, .28, 'none', None, 0, 'wet', d='c9c98a', flare=.15)[:1]
    out.append(shift(blob((.46, .46, .12), hx('b9bb78'), 'wet', .05), .06))
    for k, n in (('carrotd', 7), ('pea', 13), ('potato_s', 5)):
        for _ in range(n):
            a, r = R.random() * TAU, .38 * math.sqrt(R.random())
            out.append(shift(P[k].make(), .16 + .12 * (1 - r / .4) + R.uniform(-.03, .03), r * math.cos(a), r * math.sin(a)))
    return out


alias('artichoke_veg', _artveg, (.62, .62, .2), 'enginar', .15)

# ---- meat and fish
alias('chicken_s', lambda: _scaledlist(I.chicken('b87a34', '6d3a14'), .62), (.95, .68, .46), 'bıldırcın', 0)
alias('patty_g', lambda: blob((.42, .4, .3), lambda x, y, z: browned('8f5a34', '54301a', x, y, z, 2.2), 'gloss', .12, 2.4, 34, 22), (.42, .4, .27), 'ciğer|kıyma', .2)
alias('tongueslices', lambda: I.sliced('b0705a', '96584a', '8a4a3a', 6, .6, .4), (.95, .6, .3), 'dil', .1)
alias('mumbar', lambda: ax(1.2, lambda t: .2 * cap(7)(t), lambda t, a: mix(browned('c98f58', '9a6030', t * 4, np.cos(a), np.sin(a)), hx('f0dcb0'), (nz(t * 16, a * 3, 2) > .55) * .5), 'gloss', .95, .14, .07), (.6, .28, .19), 'bağırsağı', .3)
alias('kofte_s', lambda: I.kofte(.8, .16), (.4, .16, .12), 'kıyma', .5)
alias('kofte_thin', lambda: I.kofte(1.35, .15), (.67, .15, .11), 'kıyma', .4)
alias('kofte_lentil2', lambda: I.kofte(.62, .19, 'b04a1c', '7d2c0e', False, .9), (.31, .19, .17), 'bulgur', .5)


def _hasan():
    out = [I.patty(.48, .24)]
    out.append(shift(blob((.36, .36, .2), lambda x, y, z: mix(hx('f6e0a0'), hx('d9a044'), np.clip(z * 1.2 - .2 + .3 * np.sin(np.arctan2(y, x) * 2 + z * 14), 0, 1) * .7), 'dairy', .08, 2, 34, 22), .24))
    return out


alias('hasanpasa', _hasan, (.48, .46, .16), 'kıyma', .1)
alias('hamsikusu', lambda: [ax(.95, lambda t: .2 * cap(3, -.2)(t), lambda t, a: browned('d39a40', '9a5a1c', t * 5, np.cos(a), np.sin(a)), 'crust', .7, .02, .1), slab(outline([(.4, 0), (.68, .16), (.6, 0), (.68, -.16)], 30, 1), .04, lambda b, x, y: hx('9a6a34'), None, 'crust', nb=4, ns=1)], (.55, .2, .14), 'hamsi', .4)
alias('fillet_fried', lambda: I.fillet('dba24a', 'a5621f', 'crust', .95, .36), (.95, .36, .13), 'fileto|mezgit|balık', .3)
alias('fishsteak_f', lambda: I.fillet('d9a04c', 'a05e20', 'crust', .62, .5), (.62, .5, .13), 'kalkan|balık', .3)
alias('fishgrill', lambda: I.fishwhole(3.1, .5, '8a4420', 'c8642c'), (1.75, .48, .17), 'çipura|balık', .1)
alias('chroll', lambda: [shift(turn(slab(oval(.42, .4, 70), .24, lambda b, x, y: np.where((np.abs(b - .55) < .12)[:, None], hx('466f2a'), np.where((b < .4)[:, None], hx('f6dc94'), browned('ecd0a0', 'd3a870', x * 4, y * 4))), lambda q, s: browned('c98f48', '96602a', s * 9, q), 'meat', bev=.15), (1.0, 0, 0)), -.1)], (.42, .34, .36), 'tavuk', .1)
alias('friedchicken', lambda: [blob((.6, .42, .27), lambda x, y, z: browned('d0882f', '8f4f14', x, y, z, 3, .25), 'crust', .22, 3.4, 46, 28)], (.6, .42, .25), 'tavuk', .3)
alias('thigh_tan', lambda: I.thigh('c8481a', '7a1c0a', 'meat'), (.86, .46, .26), 'tavuk', .1)
alias('cutlet', lambda: shift(slab(oval(.75, .5, 90, 2.2, .14), .14, lambda b, x, y: browned('d9a558', 'a5682a', x * 3, y * 3), lambda q, s: hx('b87a38'), 'meat', .04, .4, .04), -.09), (.75, .5, .09), 'tavuk|dana', .3)
alias('saltim', lambda: [P['cutlet'].make(), shift(slab(oval(.55, .36, 60, 2.2, .14), .03, lambda b, x, y: browned('c8705c', '964434', x * 4, y * 4), None, 'gloss', .03, zf=lambda b, x, y: .03 * np.sin(x * 9)), .08), shift(leafmesh(.5, .2, '6f8458', .06, .03), .15)], (.75, .5, .11), 'tavuk', .3)
alias('chparm', lambda: [I.schnitzel(.95, .66), shift(slab(oval(.72, .46, 80, 2, .2), .05, lambda b, x, y: hx('b8301a'), None, 'gloss', .02), .07), shift(slab(oval(.6, .38, 80, 2, .2), .05, lambda b, x, y: browned('f8e4ac', 'd99a48', x * 4, y * 4), None, 'dairy', .04), .11)], (.95, .66, .14), 'tavuk', .2)


def _osso():
    B = oval(.66, .6, 80, 2, .12)
    top = lambda b, x, y: np.where((np.hypot(x, y) < .11)[:, None], hx('f0cf98'), np.where((np.hypot(x, y) < .2)[:, None], hx('efe4cc'), browned('8f5230', '54280f', x * 4, y * 4)))
    return shift(slab(B, .36, top, lambda q, s: browned('8f5230', '54280f', s * 12, q), 'gloss', .02, .3, .03), -.18)


alias('ossobuco', _osso, (.66, .6, .18), 'dana', .2)


def _well():
    B = outline([(-.6, -.42), (.6, -.42), (.6, .42), (-.6, .42)], 100, 7)

    def top(b, x, y):
        c = np.where((b < .62)[:, None], browned('b0503c', '8a3526', x * 4, y * 4), hx('4a2c1a'))
        return np.where((b > .82)[:, None], browned('e2ae54', 'b87830', x * 6, y * 6), c)
    q = slab(B, .26, top, lambda k, s: browned('d99a40', 'a5641f', s * 12, k), 'crust', bev=.1)
    return [shift(turn(q, (.95, 0, 0)), -.1, 0, 0)]


alias('wellington', _well, (.62, .34, .4), 'milföy', .05)
S = I.skewer
alias('sis_chtik', lambda: S(['chick_red'] * 3 + ['pepsq_on']), (1.4, .22, .17), 'tavuk', .1)
alias('pepsq_on', lambda: blob((.05, .18, .15), hx('c07a94'), 'gloss', .08, 2, 14, 9, .5), (.07, .18, .15), 'soğan')
alias('sis_satch', lambda: S(['chickglz'], 2.1), (1.15, .18, .13), 'tavuk', .1)
alias('sis_satlb', lambda: S(['beef_s'], 2.1), (1.15, .16, .12), 'kuzu', .1)

# ---- pastry, bread, sandwiches
CR, CD = 'dfa648', 'a8641f'
alias('pillow_s', lambda: [I.pillow()] + [shift(turn(blob((.04, .024, .014), hx('f3e2b8'), 'dairy', 0, 2, 7, 5), (0, 0, R.random() * 6)), .13, R.uniform(-.4, .4), R.uniform(-.35, .35)) for _ in range(22)], (.55, .5, .22), 'milföy|un|yufka', .1)
alias('puff', lambda: I.pillow(.5, .42, .22, 'e2aa48', 'a8661f'), (.5, .42, .2), 'milföy|un', .1)
alias('halfgoz', lambda: _halfgoz(), (1.3, .75, .1), 'ıspanak', .1)
alias('halfgoz_m', lambda: _halfgoz('9a5a30', '7a4224'), (1.3, .75, .1), 'kıyma', .1)


def _halfgoz(tint='6f8a45', edge='8a9a50'):
    a = np.linspace(0, math.pi, 24)
    B = outline([(1.3 * math.cos(q), 1.3 * math.sin(q) - .55) for q in a], 130, 2)

    def top(b, x, y):
        q = browned('ecca8a', 'c48c48', x * 2, y * 2, 0, 1.6, .1)
        q = mix(q, hx(tint), np.clip((nz(x * 3, y * 3, 4) - .3) * 2, 0, .35))
        return mix(q, hx('7a4218'), np.clip((nz(x * 7, y * 7, 7, 1, 3) - .4) * 3, 0, .6))
    return shift(slab(B, .15, top, lambda q, s: mix(hx('f0d9a4'), hx(edge), (np.abs(q - .5) < .2) * 1.), 'crust', .03, .2, .04), -.09)


alias('pitawedge_f', lambda: shift(slab(outline([(-.55, 0)] + [(.5 * math.cos(q) + .02, .62 * math.sin(q)) for q in np.linspace(-.8, .8, 9)], 80, 2), .16, lambda b, x, y: browned('ecca88', 'b87a38', x * 4, y * 4, 0, 2, .15), lambda q, s: np.where((np.abs(q - .5) < .22)[:, None], hx('fbf3de'), hx('d9a55a')), 'crust', .02, .2), -.08), (.5, .42, .08), 'un|yufka', .3)
alias('pancake_g', lambda: ax(2.0, lambda t: .32 * cap(9)(t), lambda t, a: mix(browned('f0ce6c', 'c98f38', t * 6, np.cos(a), np.sin(a)), hx('5f8a35'), (nz(t * 16, a * 3, 3) > .6) * .7), 'dairy', .6, .02, .06, 60, 30), (1.0, .32, .19), 'yumurta', .2)
alias('zucc_oturtma', lambda: [P['zucchini_big'].make()] + [shift(m, .14) for m in I.filling(.3, .3, 0, 'mince', 34)], (.42, .42, .14), 'kabak', .1)
rnd('zucchini_big', .42, .1, 'kabak', lambda b, a: np.where((b > .9)[:, None], hx('55802e'), hx('dfd68c')), '55802e')
alias('frenchtoast', lambda: P['toastslice'].make(), (.62, .62, .1), 'ekmek', .3)
alias('pisi', lambda: blob((.46, .42, .2), lambda x, y, z: browned('dfa246', 'b06c22', x, y, z, 1.6), 'crust', .13, 1.6, 40, 24), (.46, .42, .18), 'un', .3)
alias('fritter_g', lambda: shift(slab(oval(.42, .4, 60, wob=.16), .17, lambda b, x, y: mix(browned('d09a3a', '8f5a1c', x * 4, y * 4), hx('6f8f35'), (nz(x * 9, y * 9, 2) > .4) * .7), lambda q, s: hx('a8702a'), 'crust', .05, .4, .05), -.1), (.42, .4, .1), 'kabak', .5)
alias('pacanga', lambda: [ax(1.45, lambda t: .21 * cap(14)(t), lambda t, a: browned(CR, CD, t * 6, np.cos(a), np.sin(a), 2, .2), 'crust', .7, 0, .06), shift(blob((.05, .15, .1), hx('8a2c1a'), 'gloss', .1), 0, .71), shift(blob((.05, .15, .1), hx('8a2c1a'), 'gloss', .1), 0, -.71)], (.73, .21, .15), 'yufka', .3)
alias('kete', lambda: blob((.62, .42, .26), lambda x, y, z: mix(hx('efcf92'), browned('d08a38', '9a561c', x, y, z), z * 2 + .5), 'gloss', .05, 1.6, 40, 24), (.62, .42, .24), 'un', .1)
alias('simitbun', lambda: P['bun'].make() + [shift(turn(blob((.035, .021, .012), hx('ecd49c'), 'dairy', 0, 2, 7, 5), (0, 0, R.random() * 6)), .28 * math.sqrt(max(0, 1 - r * r)), .42 * r * math.cos(a), .4 * r * math.sin(a)) for a, r in ((R.random() * TAU, math.sqrt(R.random()) * .85) for _ in range(75))], (.42, .4, .25), 'un', .1)
alias('empanadilla', lambda: I.halfmoon(.62, 'e2a84a', 'a8651f'), (.62, .37, .1), 'un', .2)
alias('pasty', lambda: [blob((1.0, .52, .34), lambda x, y, z: browned('dca24a', 'a0601f', x, y, z, 1.6), 'crust', .06, 1.6, 50, 28)] + [shift(blob((.1, .085, .08), hx('b8762c'), 'crust', .1), .3 * math.sqrt(max(0, 1 - (x / 1.02) ** 2)), x) for x in np.linspace(-.92, .92, 14)], (1.0, .52, .32), 'un', .1)
alias('quesadilla', lambda: [shift(slab(outline([(0, -.55)] + [(.75 * math.sin(q), .95 * math.cos(q) - .5) for q in np.linspace(-.7, .7, 10)], 100, 2), h, (lambda b, x, y: browned('ecc886', 'a8682c', x * 5, y * 5, 0, 2, .15)), (lambda q, s: hx(c)), 'crust', bev=.2), z) for z, h, c in ((-.13, .07, 'dcb06a'), (-.06, .08, 'f3c04a'), (.02, .07, 'dcb06a'))], (.62, .5, .12), 'tortilla', .2)
alias('hashbrown', lambda: shift(slab(oval(.55, .46, 80, 2.4, .16), .18, lambda b, x, y: browned('e0a840', '96561a', x * 7, y * 7, 0, 2, .3), lambda q, s: browned('dca23c', '96561a', s * 30, q), 'crust', .04, .4, .07), -.11), (.55, .46, .11), 'patates', .2)


def _sub():
    out = [ax(3.0, lambda t: .62 * cap(5)(t), lambda t, a: browned('d9a04a', 'a5641f', t * 5, np.cos(a), np.sin(a)), 'crust', .5, 0, .03, 70, 36)]
    out.append(shift(slab(oval(1.35, .5, 110, 3), .06, lambda b, x, y: hx('f0d9a4'), None, 'crust'), .24))
    out.append(shift(slab(oval(1.3, .46, 110, 3, .1), .06, lambda b, x, y: hx('b8301a'), None, 'gloss'), .28))
    for i in range(4):
        out.append(shift(P['meatball'].make(), .52, -.95 + i * .63, .02))
    out.append(shift(slab(oval(1.15, .3, 110, 2.6, .35), .05, lambda b, x, y: browned('fbeec8', 'eec878', x * 4, y * 4), None, 'dairy', .05), .72))
    for x in (-.6, .1, .7):
        out.append(shift(turn(leafmesh(.42, .36, '3f8f34', .14, 0, 'gloss'), (0, 0, x * 3)), .86, x, .02))
    return [shift(q, -.3) for q in out]


alias('subball', _sub, (1.5, .62, .33), 'ekmek', 0)


def topped(f, *tops):
    def make():
        a = f()
        a = list(a) if isinstance(a, list) else [a]
        for k, n, rx, ry, z in tops:
            for _ in range(n):
                q, r = R.random() * TAU, math.sqrt(R.random())
                m = P[k].make()
                for w in m if isinstance(m, list) else [m]:
                    turn(w, (0, 0, R.random() * 6))
                    a.append(shift(w, z + R.uniform(0, .05), rx * r * math.cos(q), ry * r * math.sin(q)))
        return a
    return make


alias('bruschetta', topped(lambda: I.bread(.66, .44), ('tomd', 11, .46, .28, .12), ('basilbit', 5, .4, .25, .24)), (.66, .44, .1), 'ekmek|ekmeğ', .2)
alias('garlicbread', topped(lambda: I.bread(.6, .42, c='efc870', d='c08a38'), ('parsleybit', 12, .45, .3, .075), ('gratedcheese', 10, .45, .3, .08)), (.6, .42, .08), 'ekmek', .2)
alias('pantomate', lambda: [I.bread(.66, .44), shift(slab(oval(.54, .34, 70, 2.2, .12), .03, lambda b, x, y: browned('d8481f', 'b0280f', x * 7, y * 7), None, 'gloss', .02, amp=.03), .07)], (.66, .44, .09), 'ekmek', .2)
alias('rarebit', lambda: [I.bread(.72, .5), shift(slab(oval(.64, .43, 70, 2.4, .1), .05, lambda b, x, y: browned('eeb040', '96501a', x * 5, y * 5, 0, 2, .25), None, 'gloss', .04, amp=.03), .07)], (.72, .5, .11), 'ekmek', .2)
alias('cheesetoast', lambda: [I.bread(.62, .5), shift(slab(oval(.6, .48, 70, 2.4, .16), .06, lambda b, x, y: browned('f3cf74', 'b0681f', x * 5, y * 5, 0, 2, .15), None, 'gloss', .05, amp=.04), .06)], (.62, .5, .11), 'ekmek', .2)
alias('cannelloni', lambda: ax(1.5, lambda t: .25 * cap(16)(t), lambda t, a: mix(hx('f0d696'), hx('d9b060'), nz(t * 6, a) * .5 + .3), 'dairy', .85, 0, .04), (.75, .25, .22), 'lazanya', .2)
alias('suppli', lambda: ax(.95, lambda t: .3 * cap(2.6)(t), lambda t, a: browned('cf7f2c', '8f4a14', t * 4, np.cos(a), np.sin(a), 3), 'crust', .95, 0, .05), (.47, .3, .28), 'pirinci', .2)
alias('blossom_f', lambda: [ax(1.15, lambda t: .06 + .2 * np.sin(np.pi * np.clip(t * .9, 0, 1)) ** .8 * (t < .97), lambda t, a: mix(browned('e0a23c', 'a8661f', t * 5, np.cos(a), np.sin(a)), hx('7f9a3a'), np.clip(1 - t * 5, 0, 1)), 'crust', .85, .03, .14)], (.57, .24, .2), 'çiçeği', .3)
alias('pakora', lambda: blob((.36, .3, .24), lambda x, y, z: mix(browned('d39230', '96561a', x, y, z, 3), hx('4f7a2c'), (nz(x * 5, y * 5, z * 5) > .55) * .6), 'crust', .42, 3.2, 36, 24), (.36, .3, .22), 'nohut unu', .4)


def _bhaji():
    out = [blob((.38, .34, .2), lambda x, y, z: browned('c98428', '85450f', x, y, z, 3), 'crust', .3, 3, 30, 20)]
    for _ in range(22):
        a, r = R.random() * TAU, R.uniform(.1, .34)
        t = np.linspace(-1, 1, 7)
        b = R.random() * TAU
        out.append(tube(np.c_[r * math.cos(a) + .2 * t * math.cos(b), r * math.sin(a) + .2 * t * math.sin(b), .2 * math.sqrt(max(0, 1 - (r / .4) ** 2)) + .05 - .07 * t * t], .026, hx(R.choice(('c97a20', '96500f', 'dba03c'))), 'crust', n=6))
    return out


alias('bhaji', _bhaji, (.4, .36, .2), 'soğan', .4)

# ---- eggs, potatoes, seafood extras
alias('deviled', lambda: [P['egghalf'].make(), shift(blob((.15, .14, .1), lambda x, y, z: shade(np.broadcast_to(hx('f4c648'), (len(x), 3)), .85 + .25 * np.abs(np.sin(np.arctan2(y, x) * 4))), 'dairy', .05), .1), shift(blob((.03, .02, .01), hx('5f9a35'), 'leaf'), .2)], (.27, .21, .14), 'yumurta', .3)
alias('jacket', lambda: ax(1.9, lambda t: .62 * cap(2.5)(t), lambda t, a: np.where(((np.abs(np.sin(a) * cap(2.5)(t)) < .5) & (np.cos(a) > 0))[:, None], browned('f3d98c', 'e6bd58', t * 5, a), browned('9a6a35', '6b431c', t * 7, np.cos(a), np.sin(a), 2.5)), 'crust', .7, 0, .04, 60, 44), (.95, .62, .42), 'patates', 0)


def _musselrice():
    out = P['mussel'].make()[:2]
    for m in I.filling(.24, .13, -.02, 'rice', 26):
        out.append(m)
    return out


alias('musselrice', _musselrice, (.33, .19, .12), 'midye', .3)

# ---- sweets
for n, c, d in (('scoop_irmik', 'e2b468', 'b8803a'), ('scoop_dark', '6b3a1a', '48220c'), ('scoop_pekmez', '9a6030', '6d3c18')):
    alias(n, (lambda c, d: lambda: ax(1.15, lambda t: .4 * np.sin(np.pi * np.clip(t, 0, 1)) ** .6, lambda t, a: browned(c, d, t * 7, np.cos(a) * 2, np.sin(a) * 2, 3, .15), 'crust', .75, 0, .05))(c, d), (.57, .4, .29), 'irmik|un', .1)
alias('gullac', lambda: [square(many('fdfaf0', 'f0e6d0', 4, .035) + [(.05, '8a5a34')] + many('fdfaf0', 'f0e6d0', 4, .035), ('fdfaf0', 'f3e8d2'), .72, .6, 'dairy', amp=.05)], (.72, .6, .17), 'pirinç kâğıdı', 0)
alias('apple_bk', lambda: [shift(I.half('dca24c', 'a8641f', .55), 0), shift(blob((.2, .19, .1), lambda x, y, z: browned('8a5a30', '54301a', x, y, z, 4), 'crust', .4, 4), .17)], (.55, .5, .2), 'elma', .1)
alias('hurmatat', lambda: ax(.85, lambda t: .26 * cap(2.4)(t), lambda t, a: shade(browned('b8702a', '82430f', t * 4, a), .85 + .25 * (np.sin(t * 40 + a * 3) > 0)), 'syrup', .8, 0, .04, 50, 40), (.42, .26, .2), 'un|irmik', .2)
alias('burma_y', lambda: ax(.95, lambda t: .19 * cap(12)(t) * (1 + .07 * np.sin(t * 60)), lambda t, a: browned('e0a83c', 'a8641f', t * 12, a * 2, 0, 1, .2), 'syrup', .9, 0, .05, 80, 30), (.47, .19, .17), 'yufka', .3)
alias('kadolma', lambda: P['burma'].make(), (.52, .2, .18), 'kadayıf', .3)


def loaf(c, d, fl):
    def make():
        B = outline([(-.52, -.38), (.52, -.38), (.54, .2), (.36, .44), (0, .5), (-.36, .44), (-.54, .2)], 100, 2)

        def top(b, x, y):
            q = mix(browned(c, d, x * 6, y * 6), hx(fl), (nz(x * 9, y * 9, 4) > .5) * .75)
            return np.where((b > .92)[:, None], hx('9a5a22'), q)
        q = slab(B, .2, top, lambda k, s: hx('a5662a'), 'crust', bev=.15)
        return [shift(turn(q, (.95, 0, 0)), -.1)]
    return make


alias('loafslice_o', loaf('eec468', 'dca848', 'e8902c'), (.54, .42, .42), 'un', 0)
alias('loafslice_c', loaf('b8763a', '9a5c28', 'dd7420'), (.54, .42, .42), 'un', 0)
alias('vbread', lambda: square([(.3, '8a1c2c')], ('9a2030', '6b0f1e'), .6, .52, 'gloss', amp=.04), (.6, .52, .16), 'ekmek', 0)


def _rose():
    out = []
    for k, n, r in ((0, 6, .3), (1, 5, .19), (2, 3, .09)):
        for i in range(n):
            a = i / n * TAU + k * .5
            q = turn(blob((.17 - .03 * k, .07, .16), lambda x, y, z: browned('dfa040', 'a8621c', x, y, z, 2), 'syrup', .05), (-.5 + .15 * k, 0, 0))
            out.append(shift(turn(q, (0, 0, a - math.pi / 2)), .02 + .05 * k, r * math.cos(a), r * math.sin(a)))
    return out


alias('rosepastry', _rose, (.38, .38, .16), 'un|irmik', .1)
alias('revani_o', lambda: square([(.36, 'eda83c')], ('e0922a', 'b8661a'), .45, .45, 'syrup', dome=.02), (.45, .45, .19), 'irmik', 0)
alias('ck_hazel', lambda: I.cookie('ddab62', 'b0743a', .36, .2, '8a5228'), (.36, .36, .12), 'fındık', .3)
alias('kadmuh', lambda: I.threads(.5, .48, .24) + [square([(.12, 'c98428'), (.24, 'fdf6e4'), (.12, 'd3913a')], ('d99a3a', '9a5a18'), .52, .5, 'syrup', amp=.05)], (.52, .5, .24), 'kadayıf', 0)
alias('ck_acib', lambda: I.cookie('d9a558', 'a5682a', .4, .16, crack=True) + [shift(blob((.13, .075, .03), hx('f0dcb0'), 'dairy', .05), .1)], (.4, .4, .11), 'badem', .2)
alias('kulfi', lambda: [ax(1.35, lambda t: (.3 - .1 * t) * cap(9)(t), lambda t, a: mix(hx('fbeed0'), hx('8a9a4a'), (nz(t * 12, a * 3) > .6) * .6), 'dairy', .95, 0, .03), tube([(-1.05, 0, 0), (-.8, 0, 0), (-.55, 0, 0)], .05, hx('c99a62'), 'wood', .5)], (.72, .3, .26), 'süt', .1)


def _tira():
    return square([(.13, '7a4a26'), (.17, 'fbf0d6'), (.13, '6b3d1e'), (.17, 'fbf3de')], lambda b, x, y: browned('54301c', '3a1e10', x * 5, y * 5, 0, 2.5, .3), .78, .55, 'dairy', amp=.03)


alias('tiramisu', _tira, (.78, .55, .3), 'mascarpone', 0)

# ---- pieces for the dishes in special.py
rnd('lemonround', .34, .04, 'limon', lambda b, a: np.where((b > .86)[:, None], hx('f2c81e'), np.where((b > .76)[:, None], hx('fdf6d8'), mix(hx('f8e264'), hx('fdf4b8'), (np.abs(np.sin(a * 4.5)) < .14) * .9))), 'f2c81e', 'gloss')
rnd('tomato_cap', .44, .11, 'domates', lambda b, a: tomface(b, a, 6), 'c4281a', 'gloss')
rnd('potato_disc', .36, .07, 'patates', lambda b, a: mix(hx('f3dc92'), hx('e2bf66'), nz(b * 3 * np.cos(a), b * 3 * np.sin(a)) + .4), 'd9b45c')
rnd('octoslice', .24, .09, 'ahtapot', lambda b, a: mix(hx('f6e8dc'), hx('9a4450'), np.clip((b - .6) * 3.2, 0, 1)), '8a3844', 'gloss')
rnd('muffinhalf', .72, .22, 'bazlama|ekmek', lambda b, a: mix(browned('f3dfae', 'c99048', b * 5 * np.cos(a), b * 5 * np.sin(a)), hx('c08a40'), np.clip((b - .8) * 4, 0, 1)), 'd9ab64', 'crust')
stick('zuccstick', 'c5d284', .5, .05, 'kabak', bend=.02, c2='7d9a44')
stick('matchstick', 'e8b44c', .5, .03, 'patates', 'crust', .05, c2='b87a24')
stick('beef_strip', '6d3a20', .5, .085, 'dana', 'meat', .1, .6, c2='8f5230')
stick('hamstrip', 'd98a78', .42, .07, 'füme|salam', 'gloss', .08, .4, c2='b8604e')
stick('halwabit', 'dd5f1c', .3, .045, 'havuç', 'gloss', .06, c2='b8440e')
stick('shortnoodle', 'dba040', .34, .032, 'spagetti|şehriye', 'wet', .08, c2='b87820')
stick('sproutx', 'f6efd9', .5, .035, 'filiz', 'wet', .16, c2='ecd98a')
stick('anchovystrip', '8a4a34', .6, .055, 'ançüez', 'gloss', .08, .5, c2='c98a6c')
stick('boqfillet', 'f3ece0', .82, .11, 'hamsi', 'gloss', .03, .35, c2='8fa0ac')
dust('ricebit', ['f3e2b8', 'e9d29c'], (.09, .032, .03), 'pirin')
box('pitasq', 'e6be7c', (.24, .22, .07), 'pide|ekme', 'crust', amp=.08, c2='c08a44')
box('soakbread', 'cf6a34', (.36, .3, .09), 'ekmek', 'wet', amp=.08, c2='a8431c')
box('bean_sauce', 'c4561f', (.14, .095, .08), 'fasulye', 'gloss', e=.95, c2='a03c12')
alias('sausage_big', lambda: ax(1.5, lambda t: .22 * cap(5)(t), lambda t, a: browned('a85a2c', '6d3014', t * 5, np.cos(a), np.sin(a), 2, .2), 'gloss', .95, .05, .02), (.75, .22, .2), 'sosis', .1)


def _lean(n):
    """A round slice leaning on its neighbour, for rows of overlapping slices."""
    def make():
        m = P[n].make()
        m = m if isinstance(m, list) else [m]
        return [turn(turn(shift(q, .0), (0, .95, 0)), (0, 0, math.pi / 2)) for q in m]
    return make


for _n, _w in (('eggplant_r', 'patlıcan'), ('zucchini', 'kabak'), ('tomato', 'domates')):
    alias('lean_' + _n, _lean(_n), (.2, .12, .22), _w, .2)

alias('lavas', lambda: shift(slab(oval(1.85, 1.1, 130, 2.4, .05), .035, lambda b, x, y: mix(browned('f3dcae', 'dcae6c', x * 3, y * 3), hx('9a5a24'), np.clip((nz(x * 6, y * 6, 5) - .5) * 2.5, 0, .7)), None, 'crust', .02, zf=lambda b, x, y: .035 * np.sin(x * 4 + y * 3)), -.02), (1.6, .95, .035), 'lavaş', 0)


def _beyti():
    out = [ax(.5, lambda t: .4 * cap(12)(t), lambda t, a: browned('e6bd78', 'b0702c', t * 4, np.cos(a), np.sin(a)), 'crust', .95, 0, .04)]
    for s in (-1, 1):
        q = slab(oval(.34, .32, 50), .04, lambda b, x, y: browned('8f4a24', '5f2a12', x * 7, y * 7), None, 'meat', .04)
        out.append(shift(turn(q, (0, s * math.pi / 2, 0)), 0, s * .24))
    return out


alias('beytislice', _beyti, (.26, .4, .38), 'kuzu', .05)


def _paper():
    B = oval(1.95, 1.3, 170, 2.6, .05)

    def zf(b, x, y):
        a = np.arctan2(y, x)
        return .5 * np.clip((b - .68) / .32, 0, 1) ** 1.3 * (1 + .22 * np.sin(a * 17) + .15 * np.sin(a * 29 + 1))
    return shift(slab(B, .03, lambda b, x, y: shade(mix(hx('e2c08c'), hx('c79a5e'), nz(x * 3, y * 3) * .6 + .2), .92 + .16 * np.sin(np.arctan2(y, x) * 17) * (b > .7)), None, 'crust', nb=30, zf=zf), -.02)


alias('paperbag', _paper, (1.3, .8, .03), '', 0)


def _perde():
    out = [blob((1.25, 1.1, 1.15), lambda x, y, z: browned('e6b055', '9a5a1c', x, y, z, 1.8, .1), 'crust', .04, 1.6, 90, 50)]
    for _ in range(46):
        a, e = R.random() * TAU, R.uniform(.1, 1.4)
        q = P['pinex'].make()
        q = turn(q, (0, 0, R.random() * 6))
        q = turn(q, (0, math.pi / 2 - e, a))
        out.append(shift(q, 1.16 * math.sin(e), 1.26 * math.cos(e) * math.cos(a), 1.11 * math.cos(e) * math.sin(a)))
    return [shift(q, -.0) for q in out]


ell('pinex', 'f3e0ae', (.085, .045, .04), 'fıstı', 'dairy', spin=False)
alias('perdedome', _perde, (1.25, 1.1, .1), 'yufka', 0)


def _pslice():
    B = outline([(-.62, -.42), (.62, 0), (-.62, .42)], 90, 3)
    q = slab(B, .5, lambda b, x, y: browned('e6b055', '9a5a1c', x * 3, y * 3), lambda k, s: np.where(((k > .85) | (k < .1))[:, None], hx('d3963c'), mix(hx('e2c284'), hx('b0783c'), (nz(s * 60, k * 12, 2) > .4) * .8)), 'crust', .02, bev=.05)
    return [shift(q, -.25)]


alias('perdeslice', _pslice, (.62, .42, .25), 'pirin', 0)
alias('favapiece', lambda: square([(.34, 'd3c98a')], ('dcd296', 'c4b870'), .62, .42, 'dairy', amp=.02, dome=.02), (.62, .42, .18), 'bakla', 0)


def _trayborek():
    def top(b, x, y):
        q = browned('eab458', 'a05c1a', x * 1.6, y * 1.6, 0, 1.6, .12)
        g = np.minimum(np.abs(((x + .02 * np.sin(y * 9)) / .78 + .5) % 1 - .5), np.abs(((y + .02 * np.sin(x * 9)) / .78 + .5) % 1 - .5)) * .78
        return mix(q, hx('6d3a10'), (g < .018) * .8)
    zf = lambda b, x, y: .03 * nz(x * 2.4, y * 2.4, 3) + .03 * np.abs(np.sin(x * 2.2 + 2 * np.sin(y * 1.7))) - .05 * (np.minimum(np.abs((x / .78 + .5) % 1 - .5), np.abs((y / .78 + .5) % 1 - .5)) * .78 < .022)
    return shift(slab(oval(1.9, 1.9, 170), .34, top, lambda q, s: many_side(q), 'crust', .02, bev=.05, nb=90, zf=zf), -.17)


def many_side(q):
    return mix(hx('f0d9a0'), hx('b87830'), (np.sin(q * 40) > 0) * .8)


alias('trayborek', _trayborek, (1.6, 1.6, .17), 'yufka', 0)


def _jopen():
    sk = lambda t, a: browned('9a6a35', '6b431c', t * 7, np.cos(a), np.sin(a), 2.5)
    out = [ax(3.3, lambda t: .95 * cap(2.6)(t), sk, 'crust', .55, 0, .04, 80, 50)]
    out.append(shift(slab(oval(1.38, .62, 110, 2.2, .07), .12, lambda b, x, y: browned('f6dc8c', 'e6bd58', x * 5, y * 5), None, 'dairy', .05, .4, .1), .42))
    return [shift(q, -.0) for q in out]


alias('jacket_open', _jopen, (1.3, .6, .5), 'patates', 0)
alias('applewedge_c', lambda: ax(1.05, lambda t: .28 * np.sin(np.pi * np.clip(t, 0, 1)) ** .7, lambda t, a: browned('d98a2c', '8f430f', t * 4, np.cos(a), np.sin(a), 1.5), 'syrup', .6, .22, .04), (.52, .28, .17), 'elma', .15)


def lid(rx, ry, pw):
    def make():
        def top(b, x, y):
            q = browned('e6ac4c', 'a05c1a', x * 1.8, y * 1.8, 0, 1.7, .12)
            a = np.arctan2(y / ry, x / rx)
            q = mix(q, hx('6d3408'), ((np.abs(np.sin(a * 2)) < .06) & (b > .1) & (b < .34)) * .85)
            return shade(q, 1 - .18 * (b > .86) * (np.sin(a * 44) > .2))
        zf = lambda b, x, y: .2 * (1 - b ** 2) + .05 * (b > .86) * (1 + np.sin(np.arctan2(y / ry, x / rx) * 44)) + .02 * nz(x * 4, y * 4)
        out = [slab(oval(rx, ry, 200, pw), .16, top, lambda q, s: hx('c4873a'), 'gloss', 0, bev=.1, nb=60, zf=zf)]
        for i in range(5):
            out.append(shift(turn(turn(leafmesh(.6, .26, 'c98532', .08, .05, 'gloss'), (0, -.12, 0)), (0, 0, i * TAU / 5)), .38, .24 * math.cos(i * TAU / 5), .24 * math.sin(i * TAU / 5)))
        return out
    return make


alias('pielid', lid(1.9, 1.9, 2), (1.9, 1.9, .1), 'milföy', 0)
alias('pielid_o', lid(2.3, 1.6, 4), (1.9, 1.4, .1), 'milföy', 0)


def _galette():
    a = np.linspace(0, TAU, 5)[:-1] + math.pi / 4
    B = outline([(1.72 * math.cos(q), 1.72 * math.sin(q)) for q in a], 170, 4)

    def top(b, x, y):
        q = mix(browned('a8743c', '6d4420', x * 3, y * 3), hx('4a2c14'), (nz(x * 14, y * 14, 4) > .6) * .6)
        return mix(q, hx('5f3c1c'), (np.abs(b - .6) < .03) * .7)
    return shift(slab(B, .08, top, lambda q, s: hx('8a5a2c'), 'crust', zf=lambda b, x, y: .13 * np.exp(-((b - .8) / .14) ** 2) + .02 * nz(x * 4, y * 4), nb=40), -.05)


alias('galettebase', _galette, (1.1, 1.1, .05), 'karabuğday', 0)
box('goatbit', 'fbf6ea', (.2, .16, .13), 'keçi', 'dairy', amp=.2, e=.7)
box('fennel', 'e6ecc0', (.2, .17, .13), 'rezene', c2='c0cf88')
alias('mozzmelt', lambda: shift(slab(oval(.36, .34, 60, wob=.14), .07, lambda b, x, y: browned('fdf6e4', 'eec888', x * 5, y * 5, 0, 2, .05), None, 'dairy', .03, .5, .05), -.02), (.34, .32, .04), 'mozzarella', .4)
alias('greenpepper_c', lambda: ax(1.25, lambda t: .13 * cap(3, -.3)(t) * (1 - .55 * t), lambda t, a: mix(hx('6f9a35'), hx('38351a'), np.clip(nz(t * 7, np.cos(a) * 2, 1) * 1.1 + .1, 0, .85)), 'gloss', .7, .08, .1), (.6, .13, .1), 'biber', .6)


def _berry():
    out = [ax(.42, lambda t: .17 * np.sin(np.pi * np.clip(t * .86 + .1, 0, 1)) ** .7 * (1.05 - .55 * t), lambda t, a: np.where(((np.sin(t * 34 + 1.6 * np.round(a * 1.6)) > .86) & (np.sin(a * 10) > .5))[:, None], hx('f3c060'), hx('d0201c')), 'gloss', 1, 0, .02, 34, 40)]
    for i in range(5):
        out.append(shift(turn(turn(leafmesh(.16, .08, '4f8f30', .02), (0, -1.0, 0)), (i * TAU / 5, 0, 0)), 0, -.2))
    return out


alias('strawberry', _berry, (.22, .15, .14), 'çilek', .7)
alias('hamround', lambda: shift(slab(oval(.62, .58, 60, wob=.06), .05, lambda b, x, y: browned('c8705c', '9a4838', x * 4, y * 4), lambda q, s: hx('8a3c2c'), 'gloss', .03, zf=lambda b, x, y: .04 * np.sin(x * 9 + y * 4) * b), -.03), (.6, .56, .04), 'füme', .2)
alias('hollandaise', lambda: shift(slab(oval(.44, .4, 80, wob=.2), .05, lambda b, x, y: hx('f5c94e'), None, 'gloss', .1, bev=.6, zf=lambda b, x, y: -.3 * b ** 3), -.02), (.42, .4, .05), 'yumurta', .3)
alias('quince_k', lambda: [half_q(), shift(P['kaymak'].make()[0], .22), shift(P['kaymak'].make()[1], .28)], (.62, .55, .2), 'ayva', .1)


def half_q():
    return I.half('d8482c', 'a82a14')


def _tentacle():
    """One grilled octopus arm, curled at the tip, with rows of suckers."""
    t = np.linspace(0, 1, 60)
    a = .3 + 3.9 * t ** 2.2
    st = np.cumsum(np.c_[np.cos(a), np.sin(a)] * .038, 0)
    st -= st.mean(0)
    P3 = np.c_[st, np.zeros(60)]
    r = lambda u: .2 * (1 - u) ** .8 + .035
    out = [tube(P3, r, lambda u, w: mix(browned('b8606a', '7a2c38', u * 6, w), hx('3a1a18'), (nz(u * 14, w, 4) > .55) * .7), 'gloss', .85, 16)]
    for i in range(2, 52, 3):
        d = P3[i + 1] - P3[i - 1]
        n = np.array([-d[1], d[0]]) / (np.hypot(d[0], d[1]) + 1e-6)
        k = r(t[i])
        for s in (.25, .75):
            out.append(shift(blob((k * .28, k * .28, k * .14), hx('f3d8c8'), 'wet', .03, 2, 10, 6), k * .8 * (1.05 - s * .35), P3[i][0] - n[0] * k * s, P3[i][1] - n[1] * k * s))
    return out


alias('tentacle', _tentacle, (.85, .5, .17), 'ahtapot', .1)
