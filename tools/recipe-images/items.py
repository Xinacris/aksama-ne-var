"""Large pieces: meat, fish, stuffed vegetables, pastry, bread and sweets. They join the table in pieces.py."""
import math

import numpy as np

import core
from core import R, TAU, ax, blob, cap, disc, grid, hx, mix, nz, oval, outline, put, shade, shift, slab, tube, turn
from pieces import P, Piece, get, leafmesh, tomface


def item(name, size, needs='', tilt=.5, sink=.05):
    def deco(f):
        P[name] = Piece(f, size, needs, False, tilt, sink)
        return f
    return deco


def alias(name, f, size, needs='', tilt=.5, sink=.05):
    P[name] = Piece(f, size, needs, False, tilt, sink)


def browned(c, d, x, y, z=0., f=2., k=.3):
    """Two tones of a cooked surface; hx strings or colours."""
    c, d = (hx(q) if isinstance(q, str) else q for q in (c, d))
    o = R.random() * 60
    t = np.clip(nz(x + o, y, z, f * 1.1, 2) * .5 + .5, 0, 1)
    t = t * t * (3 - 2 * t)                    # wide soft patches, no hard-edged spots
    return mix(c, d, (t - .5) * .62 + k + .09 + .09 * nz(x + o, y, z, f * 7, 2))


# ------------------------------------------------------------- minced meat
def kofte(L=.95, r=.24, c='9c5c32', d='61331a', marks=True, flat=.75):
    def col(t, a):
        q = browned(c, d, t * 4, np.cos(a), np.sin(a), 2, .25)
        if marks:
            q = mix(q, hx('24100a'), (np.sin(t * 34) > .72) * (np.cos(a) > -.1) * .75)
        return q
    return ax(L, lambda t: r * cap(4)(t), col, 'meat', flat, R.uniform(-.03, .03), .1, 60, 26)


alias('kofte', kofte, (.47, .24, .18), 'kıyma|köfte')
alias('kofte_plain', lambda: kofte(marks=False, c='85492a'), (.47, .24, .18), 'kıyma|köfte|kuzu')
alias('kofte_fish', lambda: kofte(c='d79a48', d='9a5a22', marks=False), (.47, .24, .18), 'balık|palamut|mezgit|levrek|somon|hamsi')
alias('kofte_chicken', lambda: kofte(c='d8a052', d='9c5e26', marks=False), (.47, .24, .18), 'tavuk')
alias('kofte_potato', lambda: kofte(c='e0a744', d='a8651f', marks=False), (.47, .24, .18), 'patates')
alias('croquette', lambda: kofte(.8, .2, 'd99a3c', 'a35f1f', False, .95), (.4, .2, .19), 'galeta|un|ekmek|irmik|nişasta')
alias('kofte_lentil', lambda: kofte(.8, .2, 'c96a26', '9a4516', False, .8), (.4, .2, .16), 'mercimek')
alias('kofte_raw', lambda: kofte(.72, .19, '9a3518', '6d1f0c', False, .8), (.36, .19, .15), 'bulgur')
alias('kofte_egg', lambda: kofte(c='e4ae42', d='a8661f', marks=False), (.47, .24, .18), 'yumurta')
alias('kebap', lambda: kofte(2.5, .2, '7f3d1e', '3c190b', True, .6), (1.25, .2, .12), 'kıyma|kuzu|dana', .2)
alias('kebap_nut', lambda: [kofte(2.5, .2, '7f4a22', '3f210e', True, .6)], (1.25, .2, .12), 'kıyma|kuzu', .2)
alias('icli', lambda: ax(1.05, lambda t: .27 * np.sin(np.pi * np.clip(t, 0, 1)) ** .85, lambda t, a: browned('b5682c', '7a3c14', t * 4, np.cos(a), np.sin(a)), 'crust', 1, 0, .05), (.52, .27, .26), 'bulgur')
alias('arancini', lambda: blob((.4, .4, .38), lambda x, y, z: browned('d9963a', '9a5719', x, y, z, 3), 'crust', .06, 5, 34, 22), (.4, .4, .37), 'pirin', .2)


@item('patty', (.44, .42, .14), 'kıyma|köfte|bulgur|patates|kabak|et')
def patty(r=.44, h=.26, c='74402a', d='3a1c10', marks=True):
    o = R.random() * TAU

    def top(b, x, y):
        q = browned(c, d, x * 3, y * 3, 0, 2, .3)
        return mix(q, hx('24100a'), ((np.sin((x * math.cos(o) + y * math.sin(o)) * 30) > .7) * .7) if marks else 0 * b)
    return shift(slab(oval(r, r * .95, 60, wob=.08), h, top, lambda q, s: browned(c, d, s * 9, q), 'meat', .04, .35, .05), -h / 2)


alias('fritter', lambda: patty(.42, .2, 'cf9a3c', '8a5a20', False), (.42, .4, .1), 'kabak|patates|havuç|un')
alias('potatopatty', lambda: patty(.42, .22, 'e0ab48', 'a5641f', False), (.42, .4, .11), 'patates')


@item('schnitzel', (.95, .7, .1), 'galeta|un|ekmek', .3)
def schnitzel(rx=.95, ry=.7, c='dba043', d='a3601f'):
    return shift(slab(oval(rx, ry, 110, 2.2, .13), .15, lambda b, x, y: browned(c, d, x * 3, y * 3, 0, 2.5, .25), lambda q, s: browned(c, d, s * 20, q), 'crust', .05, .4, .05), -.1)


@item('steak', (.95, .62, .16), 'biftek|dana|antrikot|bonfile|kuzu|et', .3)
def steak(rx=.95, ry=.62, c='6d3520', d='34160c'):
    def top(b, x, y):
        q = browned(c, d, x * 2, y * 2, 0, 2, .35)
        q = mix(q, hx('1d0c07'), ((np.sin((x + y * .8) * 17) > .75) | (np.sin((x - y * .8) * 17) > .8)) * .75)
        return np.where((b > .93)[:, None], hx('caa070'), q)
    return shift(slab(oval(rx, ry, 100, 2.3, .16), .3, top, lambda q, s: browned('8a4a30', '4a2415', s * 12, q), 'meat', .03, .3, .03), -.16)


def sliced(c, d, rim, n=5, w=.62, h=.42, m='meat'):
    """Roast cut across: overlapping slices."""
    out = []
    for i in range(n):
        q = slab(oval(w, h, 70, 2.3, .08), .11, lambda b, x, y: np.where((b > .9)[:, None], hx(rim), browned(c, d, x * 4, y * 2, 0, 2, .3)), lambda q, s: hx(rim), m, bev=.3)
        turn(q, (-1.0, 0, 0))
        out.append(shift(q, .06 * R.random() + .1, (i - (n - 1) / 2) * .02, (i - (n - 1) / 2) * -.33))
    return [turn(q, (0, 0, math.pi / 2)) for q in out]


alias('roast_beef', lambda: sliced('a8604a', '80402c', '4a2414'), (.95, .6, .3), 'dana|kuzu|et|rosto', .1)
alias('roast_turkey', lambda: sliced('ecd3a8', 'd9b27c', 'a8692a'), (.95, .6, .3), 'hindi|tavuk|ördek', .1)
alias('meatloaf', lambda: sliced('8a5034', '63341e', 'a83218', 4, .6, .5), (.8, .6, .35), 'kıyma', .1)
alias('dalyan', lambda: sliced('8a5438', '63381f', '6a3a20', 4, .55, .5), (.8, .6, .35), 'kıyma', .1)


# ------------------------------------------------------------- meat on the bone, poultry
BONE = 'ecdcb8'


@item('drumstick', (.72, .3, .27), 'tavuk|hindi|kanat|baget', .3)
def drumstick(c='c07a30', d='7a3f14', L=1.3, r=.31):
    prof = lambda t: r * np.where(t < .62, np.sin(np.pi * np.clip((t + .02) / .95, 0, 1)) ** .6, 1) * np.where(t > .4, np.clip(1 - (t - .4) * 1.55, .26, 1), 1) * np.minimum(1, (1 - t) * 18) * np.minimum(1, t * 14) ** .5
    return [ax(L, prof, lambda t, a: browned(c, d, t * 3, np.cos(a), np.sin(a), 2, .25), 'gloss', .9, 0, .06),
            turn(shift(blob((.1, .085, .08), hx(BONE), 'dairy', .25), 0, L / 2 + .02), (0, 0, 0))]


alias('drum_dark', lambda: drumstick('8a3f18', '4a1c0a'), (.72, .3, .27), 'tavuk', .3)
alias('drum_red', lambda: drumstick('b5431a', '6a1e0a'), (.72, .3, .27), 'tavuk', .3)
alias('drum_pale', lambda: drumstick('e3c08a', 'c89a5c'), (.72, .3, .27), 'tavuk', .3)


@item('thigh', (.86, .46, .26), 'tavuk|hindi|ördek|bıldırcın|kaz', .1)
def thigh(c='c98838', d='85481a', m='gloss'):
    """Whole leg: thigh, drumstick and the bone end."""
    leg = drumstick(c, d, 1.25, .31)
    out = [shift(turn(blob((.56, .4, .27), lambda x, y, z: browned(c, d, x, y, z, 1.8, .2), m, .06, 1.1, 44, 26), (0, 0, .5)), 0, -.3, -.04)]
    out += [shift(turn(q, (0, 0, .42)), -.02, .22, .06) for q in leg]
    return out


alias('thigh_red', lambda: thigh('b5481c', '6d200c'), (.86, .46, .26), 'tavuk', .3)
alias('thigh_pale', lambda: thigh('e6c896', 'cca066'), (.86, .46, .26), 'tavuk|hindi', .3)
alias('thigh_dark', lambda: thigh('8a4a22', '4a220e'), (.86, .46, .26), 'tavuk|ördek', .3)
alias('meatchunk', lambda: blob((.55, .44, .24), lambda x, y, z: browned('9c5e34', '61331a', x, y, z, 2.2, .25), 'meat', .2, 1.8, 40, 24), (.55, .44, .22), 'dana|kuzu|et ', .3)


@item('wing', (.55, .4, .2), 'kanat|tavuk', .4)
def wing(c='c47428', d='7a3a12'):
    """Flat and drumette, joined at the elbow; the end of the drumette is bare bone."""
    f = lambda t, a: browned(c, d, t * 3, np.cos(a), np.sin(a), 2, .45)
    knob = lambda t, a: mix(f(t, a), hx('efe0c0'), t > .9)
    dr = ax(.86, lambda t: .12 * cap(8)(t) * np.where(t > .86, .62 + 3.2 * np.maximum(0, t - .9), 1) + .14 * np.exp(-((t - .32) / .24) ** 2), knob, 'gloss', .9, 0, .07, 44, 24)
    fl = ax(.74, lambda t: .165 * cap(5)(t) * (1.08 - .16 * np.sin(np.pi * t)), f, 'gloss', .6, .02, .09, 30, 22)
    return [shift(turn(dr, (0, 0, .85)), .02, -.2, 0), shift(turn(fl, (0, 0, -.55)), -.02, -.52, -.04)]


alias('wing_red', lambda: wing('c4501a', '6e2008'), (.55, .4, .2), 'kanat|tavuk', .4)


@item('breast', (.8, .42, .18), 'tavuk|hindi|ördek', .3)
def breast(c='d9a45a', d='9a5c24', marks=True):
    def col(x, y, z):
        q = browned(c, d, x, y, z, 2, .2)
        return mix(q, hx('4a230e'), (np.sin((x * .8 + y * .5) * 15) > .72) * (z > 0) * .8) if marks else q
    return blob((.8, .42, .19), col, 'meat', .1, 1.2, 70, 26)


alias('breast_plain', lambda: breast(marks=False), (.8, .42, .18), 'tavuk|hindi', .3)


@item('chicken', (1.55, 1.1, .8), 'bütün|tavuk|hindi|bıldırcın|ördek', 0)
def chicken(c='c9802e', d='7d4214'):
    sk = lambda x, y, z: browned(c, d, x * 1.4, y * 1.4, z, 2, .2)
    out = [blob((1.25, .92, .72), sk, 'gloss', .06, 1.2, 60, 36), shift(blob((.75, .36, .38), sk, 'gloss', .05, 1.5, 30, 20), .42, -.3, .27), shift(blob((.75, .36, .38), sk, 'gloss', .05, 1.5, 30, 20), .42, -.3, -.27)]
    for s in (-1, 1):
        leg = drumstick(c, d, 1.45, .38)
        out += [shift(turn(q, (0, -.25, s * .22)), .0, .95, s * .62) for q in leg]
        out.append(shift(turn(blob((.5, .17, .17), sk, 'gloss', .08), (0, .2, s * .5)), .05, -.55, s * .9))
    return out


@item('shank', (.95, .5, .45), 'incik|kuzu|dana|paça', .1)
def shank(c='7a4022', d='431e0d'):
    prof = lambda t: .5 * np.where(t < .55, np.sin(np.pi * np.clip(t / 1.05 + .03, 0, 1)) ** .6, np.clip(1 - (t - .55) * 1.9, .22, 1)) * np.minimum(1, (1 - t) * 14) * np.minimum(1, t * 14) ** .5
    return [ax(1.9, prof, lambda t, a: np.where((t > .9)[:, None], hx(BONE), browned(c, d, t * 3, np.cos(a), np.sin(a), 2.4, .3)), 'gloss', .9, 0, .12), shift(blob((.15, .13, .12), hx(BONE), 'dairy', .25), 0, .97)]


@item('legroast', (1.7, .85, .62), 'but|kol|kuzu', 0)
def legroast(c='85441f', d='46200c'):
    prof = lambda t: .82 * np.where(t < .5, np.sin(np.pi * np.clip(t / 1.02 + .03, 0, 1)) ** .6, np.clip(1 - (t - .5) * 1.85, .16, 1)) * np.minimum(1, (1 - t) * 20) * np.minimum(1, t * 14) ** .5
    return [ax(3.3, prof, lambda t, a: np.where((t > .93)[:, None], hx(BONE), browned(c, d, t * 5, np.cos(a) * 2, np.sin(a) * 2, 2, .3)), 'gloss', .78, .12, .08, 70, 40), shift(blob((.2, .17, .15), hx(BONE), 'dairy', .25), 0, 1.66)]


@item('chop', (.78, .48, .14), 'pirzola|kuzu', .4)
def chop(c='7d4526', d='3f1d0e'):
    def top(b, x, y):
        q = browned(c, d, x * 3, y * 3, 0, 2, .3)
        q = mix(q, hx('24100a'), (np.sin((x + y) * 22) > .74) * .7)
        return np.where(((b > .88) & (x < .1))[:, None], hx('d0a874'), q)
    eye = shift(slab(oval(.52, .47, 60, 2, .12), .26, top, lambda q, s: hx('8a5a38'), 'meat', .03, .35), -.13, -.26)
    return [eye, tube([(.05, .12, 0), (.35, .2, .02), (.6, .19, .03), (.78, .14, .03)], .085, hx(BONE), 'dairy', .8)]


@item('ribs', (1.0, .62, .18), 'kaburga', .2)
def ribs(c='6f2c14', d='35120a'):
    out = [slab(outline([(-1, -.5), (1, -.5), (1, .5), (-1, .5)], 100, 3), .28, lambda b, x, y: browned(c, d, x * 3, y * 3, 0, 2, .3), lambda q, s: browned(c, d, s * 12, q), 'gloss', .02, .3, zf=lambda b, x, y: .06 * np.sin(x * 15.7))]
    for i in range(5):
        out.append(tube([(-.8 + i * .4, -.7, .12), (-.8 + i * .4, 0, .16), (-.8 + i * .4, .68, .12)], .065, hx(BONE), 'dairy', .8))
    return [shift(q, -.14) for q in out]


def skewer(kinds, L=2.7, n=9, stick=True):
    """Pieces threaded on a wooden stick."""
    from pieces import P as T
    out = []
    if stick:
        out.append(tube([(-L / 2 - .3, 0, 0), (0, 0, 0), (L / 2 + .1, 0, 0)], .028, hx('b98a55'), 'wood'))
    x = -L / 2 + .15
    i = 0
    while x < L / 2 - .1:
        k = kinds[i % len(kinds)]
        me = T[k].make()
        w = T[k].size[0]
        for q in me if isinstance(me, list) else [me]:
            turn(q, (R.random() * 6, R.uniform(-.15, .15), 0) if T[k].size[2] > .08 else (math.pi / 2 + R.uniform(-.2, .2), 0, math.pi / 2))
            out.append(shift(q, 0, x + (w if T[k].size[2] > .08 else .06), 0))
        x += 2 * w * .9 if T[k].size[2] > .08 else .13
        i += 1
    return out


alias('sis_lamb', lambda: skewer(['lamb'] * 3 + ['pepsq_g']), (1.4, .22, .17), 'kuzu|dana|kuşbaşı', .1)
alias('sis_chick', lambda: skewer(['chick_red', 'chick'] * 2 + ['pepsq_r']), (1.4, .22, .17), 'tavuk', .1)
alias('sis_small', lambda: skewer(['beef_s'], 2.3), (1.2, .16, .12), 'kuzu|dana|et', .1)
alias('sis_chsmall', lambda: skewer(['chick'], 2.3), (1.2, .16, .14), 'tavuk', .1)
alias('sis_liver', lambda: skewer(['liver'], 2.3), (1.2, .16, .1), 'ciğer', .1)
alias('sis_egg', lambda: skewer(['patty_s', 'eggplant'], 2.8), (1.4, .25, .2), 'patlıcan', .1)
alias('sis_onion', lambda: skewer(['patty_s', 'shallot'], 2.8), (1.4, .25, .2), 'soğan|arpacık', .1)
alias('patty_s', lambda: blob((.24, .23, .17), lambda x, y, z: browned('7a4224', '3f1e0e', x, y, z), 'meat', .12), (.24, .23, .17), 'kıyma')
alias('pepsq_g', lambda: blob((.05, .19, .17), hx('5f9a2e'), 'gloss', .08, 2, 14, 9, .5), (.07, .19, .17), 'biber')
alias('pepsq_r', lambda: blob((.05, .19, .17), hx('c9351a'), 'gloss', .08, 2, 14, 9, .5), (.07, .19, .17), 'biber|domates')


# ------------------------------------------------------------- fish
@item('fishwhole', (1.75, .48, .17), 'balık|levrek|çipura|lüfer|palamut|alabalık|istavrit|sardalya|uskumru|mezgit|barbunya', .1)
def fishwhole(L=3.1, H=.5, c='8f9693', d='d9d3c0', marks=True, crust=False):
    """Lying on its side: back towards the far edge, tail at the right."""
    c, d = hx(c), hx(d)
    o = R.random() * 9
    prof = lambda t: H * np.sin(np.pi * np.clip(t * .86 + .06, 0, 1)) ** .72 * np.where(t > .78, np.clip(1 - (t - .78) * 1.5, .3, 1), 1)

    def col(t, a):
        q = mix(d, c, np.sin(a) * .9 + .45 + .25 * nz(t * 9 + o, a, 0, 2))
        if marks:
            q = mix(q, hx('3a2415'), (np.sin(t * 40 + np.sin(a) * 1.4) > .6) * (t > .24) * (t < .86) * .75)
        q = mix(q, hx('5e4a3a'), (np.abs(t - .2 - .03 * np.sin(a) ** 2) < .012) * .85)
        return mix(q, c * .8, (t < .06) * .5)
    body = ax(L, prof, col, 'crust' if crust else 'gloss', .34, .03, .02, 90, 34)
    fin = lambda b, x, y: shade(np.broadcast_to(c * .75, (len(x), 3)), 1 + .3 * np.sin(np.arctan2(y, x - L / 2 + .2) * 40))
    tail = slab(outline([(L / 2 - .18, -.09), (L / 2 + .32, -H * .95), (L / 2 + .2, 0), (L / 2 + .32, H * .95), (L / 2 - .18, .09)], 60, 1), .05, fin, None, 'gloss', nb=6, ns=1)
    dors = slab(outline([(-.35, H * .8), (-.15, H * 1.22), (.5, H * 1.02), (.75, H * .6)], 40, 1), .04, fin, None, 'gloss', nb=5, ns=1)
    bell = slab(outline([(.1, -H * .75), (.3, -H * 1.2), (.62, -H * .7)], 30, 1), .04, fin, None, 'gloss', nb=5, ns=1)
    eye = [shift(blob((.062, .062, .03), hx('f4efe2'), 'gloss', 0), H * .3, -L / 2 + .27, .08), shift(blob((.036, .036, .03), hx('15120f'), 'gloss', 0), H * .3 + .015, -L / 2 + .27, .08)]
    pect = shift(turn(leafmesh(.5, .3, '9a8f7c', .1, .1), (.2, 0, -.35)), .17, -L * .14, -.1)
    return [body, tail, dors, bell, pect] + eye


alias('fishtrout', lambda: fishwhole(3.1, .46, '8a7a55', 'e0c9a0', False), (1.75, .46, .16), 'alabalık|levrek|balık', .1)
alias('fishsteam', lambda: fishwhole(3.1, .5, 'a7aba4', 'e9e2d0', False), (1.75, .48, .17), 'levrek|balık|palamut|çipura', .1)
alias('fishsmall', lambda: fishwhole(1.9, .26, '6f7f8a', 'd9d3c0'), (1.0, .26, .1), 'sardalya|istavrit|uskumru|barbunya|mezgit|lüfer', .2)
alias('fishfried', lambda: fishwhole(1.9, .26, 'b87a2c', 'e0ae5a', False, True), (1.0, .26, .1), 'istavrit|mezgit|barbunya|alabalık|balık|sardalya', .2)


@item('fillet', (.95, .42, .13), 'fileto|levrek|mezgit|balık|morina|merluza|kalkan|alabalık', .3)
def fillet(c='f0dcb4', d='cf9a50', m='meat', rx=.95, ry=.42):
    def top(b, x, y):
        q = browned(c, d, x * 2, y * 2, 0, 1.6, .15)
        return shade(q, 1 - .22 * (np.sin((x * 9 + np.abs(y) * 9)) > .8))
    return shift(slab(oval(rx, ry, 90, 2.5, .1), .2, top, lambda q, s: hx(c), m, .07, .4), -.13)


alias('fillet_salmon', lambda: fillet('ee8f62', 'd9703c', 'dairy', .9, .4), (.9, .4, .13), 'somon', .3)
alias('fillet_glazed', lambda: fillet('c8622c', '7a2f12', 'gloss', .9, .4), (.9, .4, .13), 'somon', .3)
alias('fillet_batter', lambda: fillet('dda03c', 'ad6a20', 'crust', 1.15, .44), (1.15, .44, .13), 'balık|morina|mezgit', .3)
alias('fishsteak', lambda: [shift(slab(oval(.55, .45, 70, 2, .08), .28, lambda b, x, y: np.where((b > .9)[:, None], hx('59636a'), np.where((np.hypot(x, y - .1) < .07)[:, None], hx('e9dcc0'), browned('dcb68a', 'b07c4c', x * 3, y * 3))), lambda q, s: hx('6a747a'), 'meat', bev=.25), -.14)], (.55, .45, .14), 'palamut|balık|lüfer|kalkan', .3)


# ------------------------------------------------------------- rolled and stuffed vegetables
@item('sarma', (.44, .15, .14), 'yaprak|yaprağı|asma|pazı', .4)
def sarma(c='5d6526', d='454d1a', L=.88, r=.145):
    c, d = hx(c), hx(d)
    o = R.random() * TAU

    def col(t, a):
        v = np.abs(np.sin(t * 5 + a * 1.0 + o))
        return mix(mix(d, c, nz(t * 5 + o, a) + .6), c * 1.5, (v < .07) * .6)
    return ax(L, lambda t: r * cap(9)(t), col, 'gloss', .92, .015, .08, 30, 20)


alias('sarma_pale', lambda: sarma('c3c47c', 'a5ab58', 1.05, .2), (.52, .2, .18), 'lahana', .4)
alias('sarma_kale', lambda: sarma('33521f', '223c15', .9, .16), (.45, .16, .15), 'lahana|pazı|yaprağı', .4)


FILL = {'rice': ('dcb477', ('f0dcaa', 'e6c88c', 'e9cf98')), 'bulgur': ('a8622a', ('c07a38', 'b0682c', 'cf8c48')), 'mix': ('b88350', ('f0dcaa', 'e6c88c', 'e9cf98')),
        'mince': ('5c2e18', ('7a4022', '8c4b27', '6a3319', '9c5a30', 'a8431f'))}


def filling(rx, ry, z, kind='rice', n=46):
    """Visible top of a stuffing: rice, bulgur, rice with mince, browned mince, or melted cheese."""
    if kind == 'none':
        return []
    if kind == 'cheese':
        return [shift(blob((rx, ry, .14), lambda x, y, q: browned('f3cf74', 'b8701f', x, y, q, 3, .15), 'gloss', .12, 4, 30, 18), z)]
    c0, cols = FILL[kind]
    out = [shift(blob((rx, ry, .1), hx(c0), 'meat' if kind == 'mince' else 'dairy', .3 if kind == 'mince' else .12, 6), z)]
    for i in range(n):
        a, r = R.random() * TAU, math.sqrt(R.random()) * .93
        meat = kind == 'mince' or kind == 'mix' and i % 3 == 0
        if meat:
            s = R.uniform(.045, .08)
            g = blob((s * 1.2, s, s * .8), hx(R.choice(FILL['mince'][1])), 'meat', .4, 2, 9, 6)
        elif kind == 'bulgur':
            g = blob((.045, .038, .034), hx(R.choice(cols)), 'wet', .1, 2, 7, 5)
        else:
            g = blob((.062, .024, .022), hx(R.choice(cols)), 'dairy', .1, 2, 7, 5)
        turn(g, (0, 0, R.random() * 6))
        out.append(shift(g, z + .1 * math.sqrt(max(0, 1 - r * r)), rx * r * math.cos(a), ry * r * math.sin(a)))
    return out


def upright(c, r, h, kind, lid=None, ribs=0, m='gloss', wall=.05, d=None, flare=0.):
    """Hollow vegetable standing up, open at the top, filling showing."""
    c = hx(c)
    e = hx(d) if d else c * 1.35

    def fn(u, w):
        a = u * TAU
        q = np.clip(w / .8, 0, 1)
        rr = r * (np.sin(np.pi * (q * .72 + .14)) ** .45 + flare * q) * (1 + ribs * np.abs(np.sin(a * 2)) * .5)
        k = np.clip((w - .8) / .2, 0, 1)
        rr = rr * (1 - .28 * k)
        z = h * q - .1 * k
        return (rr * np.cos(a), rr * np.sin(a), z), np.where((k > .1)[:, None], e, shade(c, 1 + .2 * nz(a, q * 3)))
    top = r * (np.sin(np.pi * .86) ** .45 + flare)
    out = [grid(fn, 48, 26, m, cu=True)] + filling(top * .86, top * .86, h - .07, kind)
    if lid == 'tomato':
        out.append(turn(shift(slab(oval(top * .8, top * .8, 40, wob=.05), .07, lambda b, x, y: tomface(b, np.arctan2(y, x) % TAU, 4), lambda q, s: hx('c8281a'), 'gloss', dome=.07), h + .03), (.08, 0, 0)))
    return [shift(q, -h / 2) for q in out]


alias('pepper_st', lambda: upright('6f9a34', .42, .74, 'rice', 'tomato', .22), (.45, .45, .37), 'dolmalık biber|biber', .15)
alias('pepper_open', lambda: upright('6f9a34', .42, .74, 'rice', None, .22), (.45, .45, .37), 'dolmalık biber|biber', .15)
alias('pepper_dry', lambda: upright('8a2a18', .36, .7, 'rice', None, .2), (.38, .38, .35), 'kuru biber|biber|patlıcan', .15)
alias('tomato_st', lambda: upright('cc2f1c', .46, .62, 'rice', None, .06), (.48, .48, .31), 'domates', .15)
alias('zucchini_st', lambda: upright('6d9640', .3, .78, 'rice', None, .0, 'wet', d='dfe3a4'), (.32, .32, .39), 'kabak', .15)
alias('eggplant_st', lambda: upright('3a1a3f', .33, .74, 'rice', None, .0, d='c79a5a'), (.34, .34, .37), 'patlıcan', .15)
alias('onion_st', lambda: upright('d9a860', .4, .58, 'mince', None, .0, 'wet', d='ecd0a0'), (.42, .42, .29), 'soğan', .15)
alias('celeriac_st', lambda: upright('e2d3a4', .48, .5, 'mince', None, .0, 'wet', d='f0e6c4', flare=.05), (.5, .5, .25), 'kereviz', .15)
alias('quince_st', lambda: upright('d8923c', .5, .52, 'mince', None, .05, 'wet', d='ecc070', flare=.05), (.52, .52, .26), 'ayva', .15)
alias('carrot_st', lambda: upright('e2721a', .22, .7, 'mince', None, .0, 'wet'), (.24, .24, .35), 'havuç', .15)
alias('artichoke_st', lambda: upright('a9ab62', .55, .3, 'mince', None, .0, 'wet', d='c9c98a', flare=.15), (.62, .62, .16), 'enginar', .15)
alias('mushroom_st', lambda: upright('b98a5a', .36, .3, 'mince', None, .0, 'wet', d='8c5f38', flare=.12), (.4, .4, .16), 'mantar', .15)


def boat(c, L, r, kind='mince', d='b98042', rim='d9a960', stem=True, tops=()):
    """Vegetable laid down, slit open and filled: the approved aubergine, made general."""
    c, d, rim = hx(c), hx(d), hx(rim)
    o = R.random() * 20
    rad = lambda t: r * np.maximum(0, 1 - np.abs(t) ** 2.6) ** .5 * (1 - .17 * t)
    slit = lambda t: .72 * r * np.maximum(0, 1 - (t / .8) ** 2) ** .6

    def body(u, w):
        t, a = w * 2 - 1, u * TAU
        k = rad(t) * (1 + .035 * nz(t * 3 + o, np.cos(a) * 2, np.sin(a) * 2))
        y, z = k * np.sin(a), k * np.cos(a) * .82
        s = slit(t)
        col = shade(c, 1 + .4 * nz(t * 4 + o, a))
        q = (z > 0) & (abs(y) < s)
        z = np.where(q, z * (1 - .42 * np.minimum(1, (1 - abs(y) / np.maximum(s, 1e-6)) * 3)), z)
        col = np.where(((z > 0) & (abs(y) < s + .13 * r))[:, None], rim, col)
        return (t * L, y, z), np.where(q[:, None], d, col)
    out = [grid(body, 90, 80, 'gloss', cu=True)]
    n = int(330 * L * r)
    cols = FILL['mince'][1] if kind == 'mince' else ('f0dcaa', 'e6c88c', 'dcb477') if kind == 'rice' else ('c9793a', 'e0b070', 'c8401f', 'd9a860', '9c5a30')
    vs = [blob((.095, .075, .06) if kind != 'rice' else (.07, .035, .03), hx(k) * 1.05, 'meat' if kind == 'mince' else 'wet', .5, 1.8, 9, 6) for k in cols for _ in range(2)]
    for _ in range(n):
        t = R.uniform(-.76, .76)
        s = float(slit(np.array(t))) * .97
        y = R.uniform(-1, 1) * s
        h = float(rad(np.array(t))) * .62 + .2 * (1 - (y / s) ** 2) * max(0, 1 - (t / .8) ** 4) * r / .6 + R.uniform(-.05, .03)
        me = R.choice(vs).copy()
        me.transform(core.Matrix.Rotation(R.random() * 6, 4, 'Z'))
        out.append(shift(me, h, t * L, y))
    zt = r * .62 + .2 * r / .6
    if 'tomato' in tops:
        for x in (-.42, -.05):
            out.append(turn(shift(disc(r * .46, .03, lambda b, a: tomface(b, a, 3), hx('c8281a'), 'gloss'), zt + .06, x * L, .02), (0, 0, 0)))
    if 'pepper' in tops:
        t = np.linspace(0, 1, 30)
        out.append(tube(np.c_[(.18 + .55 * t) * L, .1 * np.sin(t * 3.4) * r / .6, zt + .06 - .2 * r * t ** 2 + .04 * np.sin(t * 3)], lambda u: .17 * r * (1 - u ** 3 * .9) * np.minimum(1, .55 + u * 4), hx('5f9a2e'), 'gloss'))
    if stem:
        t = np.linspace(0, 1, 13)
        out.append(tube(np.c_[-L * (.93 + .2 * t), t * 0, .16 * t ** 2], lambda u: .5 * r * (1 - u) ** 1.6 + .06, hx('6f7f35'), 'leaf'))
    return out


alias('boat_eggplant', lambda: boat('38183f', 1.45, .52, 'mince', tops=('tomato', 'pepper')), (1.5, .52, .45), 'patlıcan', 0)
alias('boat_imam', lambda: boat('38183f', 1.45, .52, 'veg', tops=('tomato',)), (1.5, .52, .45), 'patlıcan', 0)
alias('boat_zucchini', lambda: boat('5d8a35', 1.1, .4, 'mince', 'dfe3a4', 'e6e8b4', False), (1.1, .4, .33), 'kabak', 0)
alias('boat_pepper', lambda: boat('6f9a34', 1.0, .4, 'rice', 'a9c05a', 'a9c05a', True), (1.05, .4, .33), 'biber', 0)
alias('boat_fish', lambda: boat('66757f', 1.45, .42, 'rice', 'd9cdb4', 'c9c4b4', False), (1.5, .42, .34), 'uskumru', 0)
alias('blossom', lambda: [ax(1.15, lambda t: .06 + .2 * np.sin(np.pi * np.clip(t * .9, 0, 1)) ** .8 * (t < .97), lambda t, a: mix(hx('eda31c'), hx('8a9a3a'), np.clip(1 - t * 3, 0, 1) + (np.sin(a * 5) > .8) * .35), 'leaf', .85, .03, .1)], (.57, .24, .2), 'çiçeği', .3)


# ------------------------------------------------------------- pastry and bread
CR, CD = 'dfa648', 'a8641f'


def flaky(c=CR, d=CD, f=3.):
    return lambda b, x, y: mix(browned(c, d, x * f, y * f, 0, 1.6, .15), hx(d), b ** 8 * .5)


@item('triangle', (.5, .42, .13), 'yufka|milföy|un|hamur', .4)
def triangle(s=.55, h=.2, c=CR, d=CD, puff=.1):
    a = [(s * math.cos(q), s * math.sin(q)) for q in (math.pi / 2, math.pi / 2 + TAU / 3, math.pi / 2 - TAU / 3)]
    return shift(slab(outline(a, 90, 3), h, flaky(c, d), lambda q, r: browned(c, d, r * 12, q * 3), 'crust', puff, .4, .02), -h / 2 - .02)


alias('samosa', lambda: triangle(.58, .34, 'd99a3e', '9a5a1c', .2), (.5, .45, .25), 'un|hamur', .3)
alias('cigar', lambda: ax(1.35, lambda t: .175 * cap(14)(t), lambda t, a: browned(CR, CD, t * 6, np.cos(a), np.sin(a), 2, .2) * (1 - .4 * (np.abs(np.sin(a * .5 + t * 9)) < .07))[:, None], 'crust', .95, .02, .06), (.68, .175, .165), 'yufka|un', .3)
alias('bigroll', lambda: ax(1.5, lambda t: .22 * cap(14)(t), lambda t, a: browned(CR, CD, t * 6, np.cos(a), np.sin(a), 2, .2), 'crust', .8, .02, .06), (.75, .22, .18), 'yufka|un', .3)


@item('halfmoon', (.85, .5, .1), 'un|yufka|hamur', .3)
def halfmoon(s=.85, c='e2aa4c', d='a8651f'):
    a = np.linspace(0, math.pi, 24)
    B = outline([(s * math.cos(q), s * 1.02 * math.sin(q) - .4 * s) for q in a], 110, 2)
    f = flaky(c, d)

    def top(b, x, y):
        q = f(b, x, y)
        return mix(q, hx(d), (np.sin(np.arctan2(y, x) * 34) > .3) * (b > .86) * (y > -.3 * s) * .6)
    return shift(slab(B, .1, top, lambda q, r: hx(c), 'crust', .16, .3, .05), -.12)


@item('pillow', (.55, .5, .24), 'milföy|un|yufka', .2)
def pillow(rx=.55, ry=.5, h=.3, c='d99b3d', d='9a5a1c'):
    B = outline([(-rx, -ry), (rx, -ry), (rx, ry), (-rx, ry)], 100, 4)
    lay = lambda q, r: mix(hx('efcf8c'), hx('b87a30'), (np.sin(q * 40) > 0) * .8)
    return shift(slab(B, h, flaky(c, d), lay, 'crust', .16, .25, .04), -h / 2 - .05)


def square(layers, topc, rx=.62, ry=.62, m='crust', topz=None, dome=.0, amp=.03, bev=.06):
    """Portion cut from a tray: its sides show the layers, bottom first: [(share, colour), ...]."""
    H = sum(q[0] for q in layers)
    e = np.cumsum([0] + [q[0] for q in layers]) / H
    cols = np.array([hx(q[1]) for q in layers])

    def side(q, s):
        w = q + .02 * nz(s * 40, q * 3)
        i = np.clip(np.searchsorted(e, w, side='right') - 1, 0, len(cols) - 1)
        return shade(cols[i], 1 + .22 * nz(s * 60, q * 20))
    B = outline([(-rx, -ry), (rx, -ry), (rx, ry), (-rx, ry)], 160, 1)
    return shift(slab(B, H, topc if callable(topc) else lambda b, x, y: browned(topc[0], topc[1], x * 3, y * 3, 0, 1.6, .2), side, m, dome, bev, amp, ns=26, nb=24, zf=topz), -H / 2)


def many(a, b, n, t):
    return [q for _ in range(n) for q in ((t, a), (t, b))]


alias('sq_borek', lambda: square(many('eecd8a', 'c98f42', 2, .05) + [(.1, 'f6eed6')] + many('eecd8a', 'c98f42', 2, .05), ('dca043', '9c5a1c')), (.62, .62, .26), 'yufka|un', 0)
alias('sq_su', lambda: square(many('f3dfae', 'dfb870', 2, .05) + [(.09, 'fbf4e0')] + many('f3dfae', 'dfb870', 2, .05), ('e3b256', 'b0702a'), amp=.05), (.62, .62, .25), 'yufka|un', 0)
alias('sq_borek_meat', lambda: square(many('eecd8a', 'c98f42', 2, .05) + [(.11, '7a4224')] + many('eecd8a', 'c98f42', 2, .05), ('dca043', '9c5a1c')), (.62, .62, .26), 'kıyma', 0)
alias('sq_borek_chick', lambda: square(many('eecd8a', 'c98f42', 2, .05) + [(.12, 'f3e2bd')] + many('eecd8a', 'c98f42', 2, .05), ('dca043', '9c5a1c')), (.62, .62, .26), 'tavuk', 0)
alias('sq_borek_green', lambda: square(many('eecd8a', 'c98f42', 2, .05) + [(.12, '4a6f2a')] + many('eecd8a', 'c98f42', 2, .05), ('dca043', '9c5a1c')), (.62, .62, .26), 'ıspanak|pırasa|kabak|patlıcan', 0)
alias('sq_borek_veg', lambda: square(many('eecd8a', 'c98f42', 2, .05) + [(.12, 'b9c07a')] + many('eecd8a', 'c98f42', 2, .05), ('dca043', '9c5a1c')), (.62, .62, .26), 'pırasa|kabak', 0)
alias('sq_lasagna', lambda: square([(.08, 'a8361c'), (.05, 'f0d48c'), (.1, '8a3a1c'), (.05, 'f0d48c'), (.07, 'f6ead0'), (.1, 'a03a1c'), (.05, 'f0d48c'), (.06, 'f8ecd0')], ('e6ab48', 'b8501c'), .75, .7, 'gloss', amp=.06), (.75, .7, .29), 'lazanya|makarna|yufka', 0)
alias('sq_lasagna_veg', lambda: square([(.08, 'b8481c'), (.05, 'f0d48c'), (.1, '7d8f3a'), (.05, 'f0d48c'), (.07, 'f6ead0'), (.1, 'c8782c'), (.05, 'f0d48c'), (.06, 'f8ecd0')], ('e9b650', 'b8601c'), .75, .7, 'gloss', amp=.06), (.75, .7, .29), 'lazanya|makarna', 0)
alias('sq_pastitsio', lambda: square([(.3, 'eccf88'), (.05, 'dcb068'), (.12, 'f5e6bc')], ('e6ab48', 'a85f1f'), .72, .66, 'crust', amp=.05), (.72, .66, .24), 'makarna', 0)
alias('sq_moussaka', lambda: square([(.1, '6b4a2a'), (.05, '38183f'), (.17, '7a3c1e'), (.07, '8a5a30'), (.17, 'f3e2b4')], ('e3ac4c', 'a35a1e'), .72, .68, 'gloss', amp=.05), (.72, .68, .28), 'patlıcan', 0)
alias('sq_moussaka_p', lambda: square([(.13, 'e6c060'), (.17, '7a3c1e'), (.09, 'e6c060'), (.17, 'f3e2b4')], ('e3ac4c', 'a35a1e'), .72, .68, 'gloss', amp=.05), (.72, .68, .28), 'patates|kabak|karnabahar', 0)
alias('sq_parm', lambda: square([(.08, '6b3a20'), (.07, 'b8301a'), (.05, 'f3e0b0'), (.08, '7a4a2a'), (.07, 'b8301a'), (.05, 'f3e0b0'), (.06, 'b8301a')], ('eec060', 'c23a1a'), .72, .68, 'gloss', amp=.06), (.72, .68, .24), 'patlıcan', 0)
alias('sq_shepherd', lambda: square([(.26, '6b3a20'), (.24, 'f0d99a')], ('e8c068', 'b07026'), .75, .7, 'crust', amp=.05, topz=lambda b, x, y: .035 * np.sin(y * 24)), (.75, .7, .26), 'patates', 0)
alias('sq_corn', lambda: square([(.42, 'edc04c')], ('d9982c', 'a5611c'), .55, .5, dome=.04), (.55, .5, .22), 'mısır', 0)
alias('sq_gratin', lambda: square(many('f3dc9c', 'e6c878', 4, .055), ('e6b04a', 'a8611e'), .7, .66, 'dairy', amp=.05), (.7, .66, .24), 'patates', 0)


@item('coil', (.85, .85, .2), 'yufka|milföy|hamur|un', 0)
def coil(turns=2.6, r=.17, c=CR, d=CD):
    t = np.linspace(0, 1, 150)
    a = t * turns * TAU
    q = .1 + t * turns * r * 1.72
    k = R.random() * 9
    return tube(np.c_[q * np.cos(a), q * np.sin(a), t * 0], r, lambda u, w: browned(c, d, u * 26 + k, np.cos(w), np.sin(w), 1.4, .2), 'crust', 1.05, 14)


alias('coil_s', lambda: coil(1.9, .12), (.5, .5, .13), 'yufka|un', 0)


@item('bread', (.62, .42, .07), 'ekmek|ekmeğ|baget|pide|lavaş|bazlama|un$', .4)
def bread(rx=.62, ry=.42, h=.13, c='ecca8c', d='c08a45', rim='9a5a24'):
    return shift(slab(oval(rx, ry, 80, 2.6, .05), h, lambda b, x, y: np.where((b > .9)[:, None], hx(rim), browned(c, d, x * 5, y * 5, 0, 2.4, .1)), lambda q, s: hx(rim), 'crust', bev=.3, amp=.015), -h / 2)


alias('toastslice', lambda: shift(slab(outline([(-.62, -.62), (.62, -.62), (.62, .62), (-.62, .62)], 110, 4), .16, lambda b, x, y: np.where((b > .92)[:, None], hx('a86a2c'), browned('ddA95c'.lower(), 'a8692c', x * 3, y * 3, 0, 2, .2)), lambda q, s: hx('b87a38'), 'crust', bev=.3), -.08), (.62, .62, .08), 'ekmek|ekmeğ|un$|kek|pandispanya', .3)
alias('pitawedge', lambda: shift(slab(outline([(-.5, 0)] + [(.45 * math.cos(q) - .02, .62 * math.sin(q)) for q in np.linspace(-.8, .8, 9)], 70, 2), .1, lambda b, x, y: browned('edca88', 'b8783a', x * 4, y * 4, 0, 2, .15), lambda q, s: hx('d9a860'), 'crust', bev=.4), -.05), (.45, .42, .05), 'pide|lavaş|ekmek|bazlama|un$|tortilla|yufka', .4)


def flat(r=1.9, c='eccb8c', d='b8783a', spots='7a3f18', h=.09, ry=None, dome=.0, amp=.05, p=2., B=None, rim=0., topc=None):
    """Flatbread lying on the plate."""
    o = R.random() * 9

    def top(b, x, y):
        q = topc(b, x, y) if topc else browned(c, d, x * 1.5, y * 1.5, 0, 1.5, .05)
        q = mix(q, hx(spots), np.clip((nz(x * 6 + o, y * 6, 0, 1, 3) - .5) * 3, 0, .6)) if spots else q
        return mix(q, hx(d), (b > .93) * .5)
    return slab(oval(r, ry or r, 150, p, .05) if B is None else B, h, top, lambda q, s: hx(d), 'crust', dome, .4, amp, 40, zf=(lambda b, x, y: rim * np.exp(-((b - .92) / .06) ** 2)) if rim else None)


alias('pancake', lambda: shift(flat(1.05, 'd99a45', 'b8702a', None, .15, amp=.01), -.07), (1.05, 1.05, .08), 'un', 0)
alias('naan', lambda: shift(flat(1.35, 'efd29a', 'c98f4c', '7a4520', .1, .8, .05, .06), -.06), (1.35, .8, .08), 'un', .1)
alias('disc_bread', lambda: shift(flat(.85, 'ecca8c', 'c08a45', '8a4f22', .2, amp=.03, dome=.06), -.12), (.85, .85, .13), 'un', .1)
alias('paratha', lambda: shift(flat(1.3, 'e6bd74', 'b87a34', '7a4218', .06, amp=.05), -.04), (1.3, 1.3, .05), 'un', .05)
alias('foldcrepe', lambda: shift(slab(outline([(0, -.75)] + [(1.15 * math.sin(q), 1.25 * math.cos(q) - .75) for q in np.linspace(-.72, .72, 12)], 120, 3), .16, lambda b, x, y: browned('ecc678', 'b8722c', x * 3, y * 3, 0, 1.8, .2), lambda q, s: mix(hx('f0d594'), hx('b87a34'), (np.sin(q * 26) > 0) * 1.), 'crust', .03, .2, .03), -.1), (.75, .72, .1), 'un', .1)
alias('foldsquare', lambda: shift(slab(outline([(-.95, -.8), (.95, -.8), (.95, .8), (-.95, .8)], 130, 3), .17, lambda b, x, y: mix(browned('ecc988', 'c08a45', x * 2, y * 2, 0, 1.6, .1), hx('7a4218'), np.clip((nz(x * 7, y * 7, 7, 1, 3) - .4) * 3, 0, .6)), lambda q, s: mix(hx('f0d9a4'), hx('b87a34'), (np.sin(q * 26) > 0) * 1.), 'crust', .03, .2, .04), -.1), (.95, .8, .1), 'un|yufka', .1)
alias('bun', lambda: [shift(blob((.42, .4, .28), lambda x, y, z: mix(hx('efcf92'), browned('d3893a', 'a55c1e', x, y, z), z * 2 + .6), 'gloss', .04, 1.5, 34, 20), 0)], (.42, .4, .25), 'un', .1)
alias('biscuit', lambda: shift(slab(oval(.45, .45, 60, wob=.04), .42, lambda b, x, y: browned('dfaa55', 'b87530', x * 3, y * 3), lambda q, s: mix(hx('f0d9a8'), hx('dcb270'), nz(s * 30, q * 9) + .4), 'crust', .05, .2, .04), -.22), (.45, .45, .24), 'un', .1)
alias('popover', lambda: upright('cc8a34', .42, .5, 'none', None, .0, 'crust', d='e6b860', flare=.3)[:1] + [shift(blob((.44, .44, .09), lambda x, y, z: browned('eec878', 'cf9540', x * 3, y * 3), 'crust', .1), .06)], (.55, .55, .25), 'un', .1)


# ------------------------------------------------------------- sandwiches and wraps
def burger(patties, extra=()):
    """Bottom bun, layers, lid. Layers are (piece colour, radius, height)."""
    out = [slab(oval(.98, .98, 90, wob=.02), .26, lambda b, x, y: hx('f0d9a4'), lambda q, s: browned('d79a4a', 'b8702a', s * 9, q), 'crust', bev=.5)]
    z = .26
    for i in range(0 if 'shred' in extra else 9):
        a = i / 9 * TAU
        lf = P['lettuce'].make()
        turn(lf, (0, 0, a - math.pi / 2))
        out.append(shift(lf, z + .0, .84 * math.cos(a), .84 * math.sin(a)))
    z += .1
    for c, r, h, m in patties:
        out.append(shift(slab(oval(r, r, 90, wob=.05), h, lambda b, x, y: browned(c[0], c[1], x * 3, y * 3), lambda q, s: browned(c[0], c[1], s * 14, q), m, .02, .3, .03), z))
        z += h
    if 'shred' in extra:                # pulled or loose meat hanging out all round
        for i in range(120):
            a, k = R.random() * TAU, R.uniform(.82, 1.06)
            q = P['meatshred'].make() if extra[0] == 'shred' else P['mince'].make()
            out.append(shift(turn(q, (0, R.uniform(-.5, .5), a + R.uniform(-1, 1))), z - h * R.uniform(-.1, 1.0), k * math.cos(a), k * math.sin(a)))
    if 'cheese' in extra:
        out.append(shift(slab(outline([(-.95, -.95), (.95, -.95), (.95, .95), (-.95, .95)], 90, 2), .05, lambda b, x, y: hx('f0a828'), lambda q, s: hx('e89a1c'), 'gloss', zf=lambda b, x, y: -.22 * np.maximum(0, np.hypot(x, y) - .98)), z))
        z += .05
    if 'tomato' in extra:
        for i in range(4):
            a = i / 4 * TAU + .5
            out.append(shift(P['tomato'].make(), z + .05, .7 * math.cos(a), .7 * math.sin(a)))
            out.append(shift(turn(blob((.36, .36, .05), hx('c8281a'), 'gloss', .02), (0, 0, 0)), z + .05, .7 * math.cos(a), .7 * math.sin(a)))
        z += .1
    lid = slab(oval(.95, .95, 90, wob=.02), .22, lambda b, x, y: browned('cf8636', 'a3591c', x * 2, y * 2, 0, 1.3, .15), lambda q, s: hx('e2b060'), 'gloss', .3, .5)
    out.append(shift(turn(lid, (.1, 0, 0)), z + .06, 0, .1))
    if 'sesame' in extra:
        for _ in range(70):
            a, r = R.random() * TAU, math.sqrt(R.random()) * .8
            out.append(shift(turn(blob((.045, .027, .016), hx('f3e2b8'), 'dairy', 0, 2, 7, 5), (0, 0, R.random() * 6)), z + .29 + .3 * (1 - r ** 2.5) + .1 * r * math.sin(a), r * math.cos(a), .1 + r * math.sin(a)))
    return [shift(q, -.55) for q in out]


alias('burger', lambda: burger([(('6d3820', '3a1a0d'), 1.0, .26, 'meat')], ('cheese', 'tomato')), (1.05, 1.05, .6), 'hamburger|ekmek', 0)
alias('burger_ch', lambda: burger([(('dba043', 'a3601f'), 1.02, .28, 'crust')], ('tomato',)), (1.05, 1.05, .6), 'hamburger|ekmek', 0)
alias('burger_pull', lambda: burger([(('8a4222', '4f200e'), 1.02, .34, 'gloss')], ('shred',)), (1.05, 1.05, .6), 'dana döş', 0)
alias('burger_joe', lambda: burger([(('9a3a1c', '5f200e'), 1.0, .3, 'gloss')], ('mince', 'shred')), (1.05, 1.05, .6), 'kıyma', 0)


def wrap(fill, L=1.5, r=.34, c='edd19a', d='b8783a'):
    """Rolled flatbread cut across, the filling showing at the near end."""
    body = ax(L, lambda t: r * np.ones_like(t), lambda t, a: mix(browned(c, d, t * 4, np.cos(a), np.sin(a), 1.6, .05), hx('8a4f22'), (nz(t * 9, a * 3, 4) > .55) * .6), 'crust', .85, 0, .05, 40, 30)
    out = [body]
    for s in (-1, 1):
        for i in range(2):
            t = np.linspace(0, TAU, 30)
            q = r * (.93 - i * .16)
            out.append(tube(np.c_[t * 0 + s * L / 2, q * np.sin(t), q * .85 * np.cos(t)], .035, hx(c), 'crust'))
        for i in range(34):
            a, q = R.random() * TAU, math.sqrt(R.random()) * r * .7
            k = R.choice(fill)
            me = blob((.09, .085, .07), hx(k), 'wet', .3, 2, 9, 7)
            out.append(shift(me, q * .85 * math.cos(a), s * (L / 2 + R.uniform(-.06, .05)), q * math.sin(a)))
    return out


alias('wrap_meat', lambda: wrap(('75401f', '8a4e28', '5f8f30', 'cf3a1c', 'e6d9b0')), (.78, .34, .3), 'lavaş|yufka|tortilla|dürüm|un$', .1)
alias('wrap_chick', lambda: wrap(('dca45c', 'e6c08a', '5f8f30', 'cf3a1c', 'c98f45')), (.78, .34, .3), 'lavaş|yufka|tortilla|dürüm|un$', .1)


def sandwich(fill, rx=.95, ry=.62, c='d99a45', d='9a5a22', h=.17, tri=False):
    B = outline([(-rx, -ry), (rx, -ry), (rx, ry), (-rx, ry)], 130, 3) if not tri else outline([(-1.0, -.55), (1.0, -.55), (0, .62)], 130, 2)
    out = []
    z = 0
    crust = lambda b, x, y: mix(browned(c, d, x * 3, y * 3, 0, 1.6, .2), hx('6d3814'), (np.sin((x + y) * 16) > .82) * .6)
    side = lambda q, s: browned('f3dfb0', 'd9a860', s * 20, q)
    out.append(slab(B, h, crust, side, 'crust', bev=.3))
    z = h
    for k, t in fill:
        out.append(shift(slab(B * R.uniform(.99, 1.05), t, lambda b, x, y: hx(k), lambda q, s: shade(np.broadcast_to(hx(k), (len(s), 3)), 1 + .3 * nz(s * 40, q * 4)), 'gloss', bev=.5, amp=.02), z))
        z += t
    out.append(shift(slab(B, h, crust, side, 'crust', .02, .3), z))
    return [shift(q, -(z + h) / 2) for q in out]


alias('toast_ch', lambda: sandwich([('f3c04a', .1)], tri=True), (.9, .58, .24), 'ekme|bazlama', .2)
alias('toast_mix', lambda: sandwich([('f3c04a', .07), ('a8341c', .07), ('f3c04a', .04)], tri=True), (.9, .58, .28), 'ekme|bazlama', .2)
alias('croque', lambda: sandwich([('d9917c', .07), ('f3c860', .07)], .85, .8, 'e6b04a', 'a8611e'), (.85, .8, .26), 'ekme', .1)
alias('sand_kofte', lambda: sandwich([('7dab3c', .06), ('6d3820', .2), ('d8301c', .06)], 1.25, .55, 'dca557', 'b0722f', .24), (1.25, .55, .42), 'ekmek', .1)


def taco(fill):
    def shell(u, w):
        a = (u - .5) * 2.1
        return ((w - .5) * 1.5 * np.cos(a * .85), .42 * np.sin(a), .45 * (1 - np.cos(a)) * 1.55), browned('eec673', 'c08a3c', u * 4, w * 5)
    out = [grid(shell, 24, 24, 'crust')]
    for k, n in fill:
        for _ in range(n):
            x = R.uniform(-.6, .6)
            me = P[k].make()
            for q in me if isinstance(me, list) else [me]:
                turn(q, (0, 0, R.random() * 6))
                out.append(shift(q, .3 + .28 * (1 - abs(x) / .8) + R.uniform(-.08, .1), x, R.uniform(-.13, .13)))
    return [shift(q, -.3) for q in out]


alias('taco_beef', lambda: taco([('mince', 40), ('wilted', 5), ('tomd', 7), ('cheeseshred', 14)]), (.75, .42, .38), 'tortilla', .1)
alias('taco_fish', lambda: taco([('fish', 6), ('cabbage', 14), ('redonion', 8)]), (.75, .42, .38), 'tortilla', .1)


# ------------------------------------------------------------- sweets
def threads(rx, ry, z, n=150, c='dc9a32', d='a5601a'):
    """Fine shreds of kadayıf over a square."""
    out = []
    for _ in range(n):
        a, L = R.random() * TAU, R.uniform(.08, .2)
        t = np.linspace(-1, 1, 5)
        x, y = R.uniform(-rx, rx) * .86, R.uniform(-ry, ry) * .86
        out.append(tube(np.c_[x + L * t * math.cos(a), y + L * t * math.sin(a), z + .012 + .02 * (1 - t * t)], .013, mix(hx(c) * 1.15, hx(d), np.array([R.random()])), 'syrup', n=4))
    return out


@item('baklava', (.5, .34, .2), 'yufka|baklava', 0)
def baklava(c='d9952f', d='a05a18'):
    B = outline([(-.58, 0), (0, -.36), (.58, 0), (0, .36)], 130, 1)
    lay = lambda q, s: mix(mix(hx('eab95a'), hx('a8661f'), (np.sin(q * 60) > 0) * 1.), hx('6f7f2c'), (np.abs(q - .45) < .12) * .8)
    return shift(slab(B, .34, flaky(c, d, 4), lay, 'syrup', .03, .1, .02, ns=24), -.17)


alias('revani', lambda: square([(.36, 'e9b84c')], ('dc9a30', 'b06a1c'), .45, .45, 'syrup', dome=.02), (.45, .45, .19), 'irmik|un|hindistan', 0)
alias('cakesq', lambda: square([(.42, 'd9a450')], ('c98836', '96561c'), .5, .45, dome=.04), (.5, .45, .22), 'un', 0)
alias('cakesq_dark', lambda: square([(.42, '7a4a26')], ('6b3d1e', '4a260f'), .5, .45, dome=.03), (.5, .45, .22), 'un', 0)
alias('brownie', lambda: square([(.4, '2f160c')], ('4a2612', '2c140a'), .5, .48, 'crust', amp=.03), (.5, .48, .2), 'kakao|çikolata', 0)
alias('wetcake', lambda: square([(.4, '3a1d10')], ('3a1c0e', '220e07'), .5, .48, 'wet'), (.5, .48, .2), 'kakao', 0)
alias('trilece', lambda: square([(.4, 'f0d79c'), (.07, 'fbf3e0'), (.05, 'b8651c')], ('bd6a1c', '8f460f'), .62, .5, 'gloss', amp=0), (.62, .5, .26), 'süt', 0)
alias('kadayif', lambda: threads(.53, .48, .19) + [square([(.14, 'd99a35'), (.09, '7a5a2c'), (.14, 'd99a35')], ('dc9a32', 'a5601a'), .55, .5, 'syrup', amp=.05)], (.55, .5, .19), 'kadayıf', 0)
alias('ekmekkad', lambda: square([(.26, 'a8480f')], ('b8520f', '7d2c08'), .6, .5, 'gloss', amp=.03), (.6, .5, .13), 'kadayıf|ekmek', 0)
alias('mozaik', lambda: shift(slab(outline([(-.62, -.42), (.62, -.42), (0, .55)], 110, 2), .2, lambda b, x, y: np.where((nz(x * 6, y * 6, 3) > .33)[:, None], hx('e6c080'), hx('2f160c')), lambda q, s: hx('2f160c'), 'gloss', bev=.2), -.1), (.6, .48, .1), 'bisküvi', .3)
alias('cezerye', lambda: blob((.24, .24, .2), lambda x, y, z: mix(browned('a83a10', '7d2208', x, y, z), hx('f6efe0'), (nz(x * 9, y * 9, z * 9) > .45) * .7), 'gloss', .03, 2, 40, 26, .4), (.24, .24, .19), 'havuç', .2)
alias('muhsq', lambda: square([(.3, 'fbf4e4')], lambda b, x, y: browned('fcf6e8', 'f0e2c4', x, y), .5, .46, 'dairy', amp=0), (.5, .46, .15), 'nişasta', 0)
alias('kazandibi', lambda: [ax(1.35, lambda t: .28 * cap(12)(t), lambda t, a: browned('b8661f', '6d300c', t * 4, np.cos(a), np.sin(a), 2, .3), 'gloss', .75, 0, .04)], (.67, .28, .2), 'süt', 0)
alias('laz', lambda: square(many('e9b85a', 'b8742a', 2, .04) + [(.16, 'f8ebc6')] + many('e9b85a', 'b8742a', 2, .04), ('dc9a35', 'a05a18'), .56, .5), (.56, .5, .24), 'yufka', 0)
alias('helva', lambda: ax(1.05, lambda t: .3 * np.sin(np.pi * np.clip(t, 0, 1)) ** .7, lambda t, a: browned('cf9448', 'a5682a', t * 6, np.cos(a) * 2, np.sin(a) * 2, 3, .2), 'crust', .8, 0, .05), (.52, .3, .23), 'un|irmik|peynir', .2)
alias('helva_yellow', lambda: ax(1.05, lambda t: .3 * np.sin(np.pi * np.clip(t, 0, 1)) ** .7, lambda t, a: browned('dfa93c', 'b8792a', t * 6, np.cos(a) * 2, np.sin(a) * 2, 3, .2), 'crust', .8, 0, .05), (.52, .3, .23), 'un|irmik|peynir', .2)


def ball(c, d, r=(.3, .3, .24), m='syrup', amp=.05, tops=None):
    out = [blob(r, lambda x, y, z: browned(c, d, x, y, z, 1.6, .2), m, amp, 2, 34, 22)]
    if tops:
        out.append(shift(blob((.1, .08, .05), hx(tops), 'crust', .1), r[2]))
    return out


alias('sekerpare', lambda: ball('dc9a35', 'b06c1e', (.36, .34, .2), tops='b87a42'), (.36, .34, .2), 'un|irmik', .2)
alias('kemalpasa', lambda: ball('b8691f', '84430f', (.27, .27, .2)), (.27, .27, .2), 'un|irmik|peynir', .2)
alias('lokma', lambda: ball('cf8627', '9a5212', (.25, .25, .24), 'gloss'), (.25, .25, .23), 'un', .2)
alias('gulab', lambda: ball('7d3a14', '4f1f08', (.3, .3, .28), 'gloss'), (.3, .3, .27), 'süt', .2)
alias('choux', lambda: ball('d99a42', 'a8641f', (.36, .36, .3), 'crust', .14), (.36, .36, .28), 'un', .2)
alias('lortat', lambda: ball('e2ab4c', 'b8762c', (.32, .32, .2)), (.32, .32, .2), 'lor|peynir', .2)
alias('tulumba', lambda: ax(.85, lambda t: .15 * cap(8)(t), lambda t, a: shade(browned('cf8a28', '99540f', t * 4, a), .8 + .35 * np.abs(np.cos(a * 4))), 'gloss', 1, 0, .02, 30, 48), (.42, .15, .15), 'un', .3)
alias('churro', lambda: ax(1.7, lambda t: .13 * cap(12)(t) * 1, lambda t, a: shade(browned('d1914a', '9c5c22', t * 6, a), .75 + .45 * np.abs(np.cos(a * 4))), 'crust', 1, .06, .02, 46, 48), (.85, .16, .13), 'un', .3)
alias('kalbura', lambda: ax(.95, lambda t: .28 * cap(3)(t), lambda t, a: shade(browned('d3903a', 'a0601c', t * 4, a), .85 + .25 * (np.sin(t * 40) * np.sin(a * 12) > 0)), 'syrup', .75, 0, .04, 50, 40), (.47, .28, .2), 'un', .2)
alias('burma', lambda: ax(1.05, lambda t: .2 * cap(12)(t) * (1 + .06 * np.sin(t * 50)), lambda t, a: browned('d99a35', 'a5601a', t * 30, a * 3, 0, 1, .2), 'syrup', .9, 0, .07, 70, 30), (.52, .2, .18), 'kadayıf|yufka', .3)
alias('pistroll', lambda: [ax(.6, lambda t: .19 * cap(12)(t), lambda t, a: browned('d9b04a', 'a8781f', t * 9, a), 'syrup', .95, 0, .05), ax(.62, lambda t: .14 * cap(20)(t), hx('5f8a26'), 'crust', .95, 0, .1)], (.31, .19, .18), 'yufka', .3)
alias('nuriye', lambda: baklava('ecca84', 'c99345'), (.5, .34, .2), 'yufka|baklava', 0)
alias('sarayroll', lambda: [shift(slab(oval(.42, .42, 60), .3, lambda b, x, y: np.where((np.sin(b * 17 - np.arctan2(y, x)) > .0)[:, None], hx('f8efdc'), hx('8a5a2c')), lambda q, s: browned('f6ead0', 'e0c090', s * 9, q), 'dairy', bev=.2), -.15)], (.42, .42, .15), 'irmik|süt|kaymak', .1)
alias('gul', lambda: [coil(1.4, .13, 'dc9a35', 'a05a18')], (.42, .42, .14), 'yufka|baklava', 0)


def cookie(c, d, r=.42, h=.17, chips=None, m='crust', dome=.06, crack=False, n=14):
    out = [slab(oval(r, r, 70, wob=.05), h, lambda b, x, y: mix(browned(c, d, x * 4, y * 4, 0, 1.6, .1), hx(d), b ** 6 * .6 + ((nz(x * 7, y * 7, 2) > .5) * .4 if crack else 0)), lambda q, s: hx(d), m, dome, .6, .02)]
    if chips:
        for _ in range(n):
            a, q = R.random() * TAU, math.sqrt(R.random()) * r * .82
            out.append(shift(blob((.055, .045, .035), hx(chips), 'gloss' if chips < '6' else 'crust', .2, 2, 9, 7), h + dome * .8, q * math.cos(a), q * math.sin(a)))
    return [shift(q, -h / 2) for q in out]


alias('ck_choc', lambda: cookie('d0944c', 'a5672c', chips='2f160c'), (.42, .42, .1), 'un', .3)
alias('ck_white', lambda: cookie('fbf4e2', 'efdcb4', .36, .24, dome=.08), (.36, .36, .15), 'un', .2)
alias('ck_nut', lambda: cookie('d3a05a', 'aa6f34', .38, .19, '9c6a3a'), (.38, .38, .12), 'un', .3)
alias('ck_tahini', lambda: cookie('d3a864', 'aa7a3c', .38, .2, crack=True), (.38, .38, .12), 'un', .3)
alias('ck_almond', lambda: cookie('d9a55c', 'a86c2c', .4, .2, crack=True), (.4, .4, .12), 'badem', .3)
alias('scone', lambda: P['biscuit'].make(), (.45, .45, .24), 'un', .1)
alias('biscotti', lambda: shift(slab(oval(.78, .26, 80, 2.6, .05), .2, lambda b, x, y: np.where((b > .9)[:, None], hx('a86a2c'), mix(browned('e6bf7c', 'c8924a', x * 4, y * 4), hx('8a5428'), (nz(x * 6, y * 6, 5) > .45) * .8)), lambda q, s: hx('b87a38'), 'crust', bev=.2), -.1), (.78, .26, .1), 'un', .3)
alias('madeleine', lambda: ax(.78, lambda t: .26 * np.sin(np.pi * np.clip(t * .82 + .12, 0, 1)) ** .7, lambda t, a: shade(browned('dca04a', 'a8651f', t * 3, a), .82 + .28 * np.abs(np.sin(a * 6))), 'crust', .6, 0, .01, 36, 60), (.39, .26, .15), 'un', .3)
alias('cannolo', lambda: [ax(1.25, lambda t: .24 * np.ones_like(t), lambda t, a: browned('b8702c', '7d3f12', t * 6, np.cos(a), np.sin(a), 2.4, .2), 'crust', 1, 0, .08), shift(blob((.16, .23, .23), hx('fbf4e6'), 'dairy', .12), 0, .62), shift(blob((.16, .23, .23), hx('fbf4e6'), 'dairy', .12), 0, -.62)], (.75, .25, .24), 'un|ricotta', .1)
alias('elmali', lambda: [halfmoon(.5, 'e3b768', 'b57a35')], (.5, .3, .1), 'un', .3)


def cake(layers, topc, a=.62, L=1.9, m='crust', sidec=None, amp=.02):
    """Wedge of a round cake, the point towards the viewer."""
    H = sum(q[0] for q in layers)
    e = np.cumsum([0] + [q[0] for q in layers]) / H
    cols = np.array([hx(q[1]) for q in layers])
    B = outline([(0, -L * .55)] + [(L * math.sin(q), L * math.cos(q) - L * .55) for q in np.linspace(-a / 2, a / 2, 9)], 170, 1)

    def side(q, s):
        i = np.clip(np.searchsorted(e, q + .012 * nz(s * 50, 0), side='right') - 1, 0, len(cols) - 1)
        c = shade(cols[i], 1 + .2 * nz(s * 70, q * 22))
        if sidec:
            j = np.round(s * len(B)).astype(int) % len(B)
            c = np.where((np.hypot(B[j, 0], B[j, 1] + L * .55) > L * .97)[:, None], hx(sidec), c)
        return c
    return shift(slab(B, H, topc if callable(topc) else lambda b, x, y: browned(topc[0], topc[1], x * 3, y * 3, 0, 1.5, .15), side, m, bev=.04, amp=amp, ns=30, nb=30), -H / 2)


alias('wedge_cheese', lambda: cake([(.13, 'a8713a'), (.5, 'f8e9c0')], ('f3d998', 'dcae5a'), m='dairy'), (.6, .95, .32), 'peynir|ricotta', 0)
alias('wedge_apple', lambda: cake([(.09, 'd9a450'), (.13, 'f0d58a'), (.05, 'b9742c'), (.13, 'ecc873'), (.05, 'b9742c'), (.07, 'd9a450')], ('cf8f3c', '8f5018')), (.6, .95, .27), 'elma', 0)
alias('wedge_pumpkin', lambda: cake([(.09, 'd3a052'), (.36, 'c8701f')], ('b85f18', '8f420e'), m='dairy', sidec='d3a052'), (.6, .95, .23), 'kabağı', 0)
alias('wedge_carrot', lambda: cake([(.24, 'a8662c'), (.08, 'fbf4e2'), (.24, 'a8662c'), (.08, 'fbf4e2')], ('fbf5e6', 'f1e2c0'), m='dairy', sidec='fbf4e2'), (.6, .95, .32), 'havuç', 0)
alias('wedge_quiche', lambda: cake([(.09, 'd3a052'), (.14, 'f3d888'), (.06, '9c3f28'), (.16, 'f3d888')], ('edc566', 'a85f1c'), sidec='cf9a48'), (.6, .95, .25), 'yumurta', 0)
alias('wedge_lemon', lambda: cake([(.09, 'd9a85a'), (.3, 'f6cf3c')], ('f6cc34', 'e9b41c'), m='gloss', sidec='d9a450'), (.6, .95, .2), 'limon', 0)
alias('wedge_nonna', lambda: cake([(.09, 'd9a85a'), (.32, 'f8e6a8'), (.08, 'd9a85a')], ('dcae5c', 'b07a32')), (.6, .95, .25), 'krema|süt|ricotta', 0)
alias('wedge_ricotta', lambda: cake([(.6, 'f8edcc')], ('dfae5a', 'a8682a'), m='dairy'), (.6, .95, .3), 'ricotta', 0)
alias('wedge_tortilla', lambda: cake([(.08, 'cf9a3c'), (.1, 'f0d070'), (.06, 'e6bd58'), (.1, 'f3da84'), (.06, 'e6bd58'), (.08, 'cf9a3c')], ('dfa63c', '9a5a18'), .8, 1.7), (.6, .9, .24), 'patates|yumurta', 0)
alias('rollcake', lambda: [shift(turn(slab(oval(.55, .5, 90), .34, lambda b, x, y: np.where((np.sin(b * 15 - np.arctan2(y, x)) > .25)[:, None], hx('fbf3de'), browned('d9a654', 'b87f34', x * 5, y * 5)), lambda q, s: browned('c98f42', '9a5f24', s * 9, q), 'crust', bev=.1), (.9, 0, 0)), -.05)], (.56, .42, .42), 'un', 0)
alias('puddingcake', lambda: [upright('6b3514', .62, .55, 'none', None, 0, 'crust')[0], shift(blob((.58, .58, .1), hx('7a3a10'), 'gloss', .04), .27)], (.62, .62, .32), 'hurma', 0)
alias('scoop', lambda: blob((.4, .4, .36), hx('fbf0d4'), 'dairy', .12, 3.5, 40, 26), (.4, .4, .33), 'krema|dondurma|kaymak|süt|yumurta|yoğurt|sakız|krem', .1)
alias('scoop_pist', lambda: blob((.4, .4, .36), hx('d9dc9c'), 'dairy', .12, 3.5, 40, 26), (.4, .4, .33), 'fıstı', .1)
alias('meringue', lambda: blob((.62, .52, .34), hx('fdf8ec'), 'dairy', .1, 1.3, 44, 28), (.62, .52, .3), 'yumurta', .1)
alias('kaymak', lambda: [shift(blob((.24 - .05 * i, .17 - .035 * i, .07), hx('fdf7e8'), 'dairy', .16, 2.4), .05 * i, .02 * i, -.02 * i) for i in range(3)], (.25, .17, .07), 'kaymak|krema|krem|yoğurt', .4)
alias('flanpud', lambda: [upright('ecc26c', .85, .62, 'none', None, 0, 'gloss')[0], shift(slab(oval(.62, .62, 80), .05, lambda b, x, y: browned('9a4a10', '6d2a06', x, y), lambda q, s: hx('8a3c0c'), 'gloss', bev=.5), .28)], (.85, .85, .33), 'yumurta|süt', 0)
alias('pannacotta', lambda: [upright('fbf3e2', .8, .62, 'none', None, 0, 'dairy')[0], shift(slab(oval(.6, .6, 80), .04, lambda b, x, y: hx('fbf3e2'), None, 'dairy', bev=.5), .28)], (.8, .8, .33), 'krema', 0)
alias('semislice', lambda: square([(.5, 'fbf0d6')], lambda b, x, y: mix(hx('fbf0d6'), hx('9c6a3a'), (nz(x * 9, y * 9) > .45) * .7), .75, .4, 'dairy'), (.75, .4, .25), 'krem', 0)
alias('ladyfinger', lambda: ax(1.1, lambda t: .15 * cap(5)(t), lambda t, a: browned('e0b464', 'b98238', t * 6, a), 'crust', .75, 0, .05), (.55, .15, .11), 'kedidili', .3)


def half(c, d, r=.62, hole='8a3a1c', m='gloss', flatk=.55):
    """Half of a poached fruit, cut side up."""
    def top(b, x, y):
        return np.where((np.hypot(x, y) < .16 * r / .62)[:, None], hx(hole), browned(c, d, x * 2, y * 2, 0, 1.5, .2))
    return shift(slab(oval(r, r * .88, 80, wob=.05), r * flatk, top, lambda q, s: shade(browned(d, c, s * 7, q), .55 + .5 * q), m, 0, .35, .02, zf=lambda b, x, y: -.05 * np.exp(-(np.hypot(x, y) / .13) ** 2)), -r * flatk / 2)


alias('quince_half', lambda: half('c8351f', '94200f'), (.62, .55, .18), 'ayva', .1)
alias('apple_half', lambda: half('e8b860', 'c07a28', .55), (.55, .5, .17), 'elma', .1)
alias('pear_half', lambda: half('ecd58a', 'd0a850', .5), (.5, .45, .15), 'armut', .1)
alias('pumpkin_slab', lambda: blob((.55, .36, .16), lambda x, y, z: browned('e0740f', 'b04a08', x, y, z, 1.4, .2), 'gloss', .06, 1.5, 40, 24, .55), (.55, .36, .15), 'kabağı', .2)
alias('fig_st', lambda: [blob((.27, .27, .24), lambda x, y, z: browned('7a5230', '4a2c16', x, y, z, 2.5), 'gloss', .1), shift(P['walnut'].make(), .22)], (.27, .27, .24), 'incir', .1)
alias('apricot_st', lambda: [shift(blob((.29, .23, .09), hx('d97a18'), 'gloss', .08), -.06), shift(blob((.24, .18, .09), hx('fdf7e8'), 'dairy', .15), .03), shift(turn(blob((.29, .23, .06), hx('df841f'), 'gloss', .08), (.5, 0, 0)), .12, 0, .1), shift(blob((.07, .06, .03), hx('6f8f2c'), 'crust', .3), .12, 0, -.08)], (.29, .24, .15), 'kayısı', .2)


# ------------------------------------------------------------- eggs and the rest
@item('friedegg', (.62, .58, .06), 'yumurta', .7, 0)
def friedegg(k=1.):
    out = [slab(oval(.62 * k, .57 * k, 90, wob=.2), .07, lambda b, x, y: mix(hx('fdfaf0'), hx('d9a050'), np.clip((b - .93) * 9, 0, .6)), lambda q, s: hx('ecc890'), 'gloss', .04, .5, .03)]
    out.append(shift(blob((.21 * k, .21 * k, .13 * k), hx('f3a21a'), 'gloss', .02, speck=.06), .1, .04, .02))
    return out


@item('poached', (.42, .38, .2), 'yumurta', .3)
def poached():
    return [blob((.42, .38, .2), hx('fdf9ee'), 'dairy', .16, 2, 34, 22, speck=.05), shift(blob((.21, .2, .12), hx('f4a828'), 'gloss', .05, speck=.05), .15)]


alias('omelet', lambda: shift(slab(outline([(1.5 * math.cos(q), 1.35 * math.sin(q) - .5) for q in np.linspace(0, math.pi, 24)], 150, 3), .2, lambda b, x, y: browned('f3cb55', 'c98a2c', x * 2, y * 2, 0, 1.6, .05), lambda q, s: browned('f8dc80', 'd9a23c', s * 20, q), 'dairy', .16, .4, .04), -.18), (1.5, .65, .18), 'yumurta', 0)
alias('bacon', lambda: grid(lambda u, w: (((u - .5) * 1.5, (w - .5) * .36 + .03 * np.sin(u * 9), .07 + .05 * np.sin(u * 15)), mix(hx('8a2c22'), hx('5e1a14'), np.clip(abs(w - .5) * 2.6 - .5, 0, 1))), 60, 14, 'gloss'), (.75, .18, .07), 'füme|pastırma', .4)
alias('pastirma', lambda: grid(lambda u, w: (((u - .5) * .9, (w - .5) * .42, .05 * np.sin(u * 9 + w * 3)), np.where(((w < .1) | (w > .93))[:, None], hx('8a4a14'), browned('9a2c1c', '6d160e', u * 4, w * 2))), 26, 14, 'gloss'), (.45, .21, .05), 'pastırma', .6)
alias('lakerda', lambda: shift(slab(oval(.45, .35, 60, wob=.08), .1, lambda b, x, y: np.where((b > .92)[:, None], hx('4a5a66'), browned('b8564a', 'dba08c', x * 4, y * 4)), lambda q, s: hx('6a747a'), 'gloss', bev=.3), -.05), (.45, .35, .05), 'lakerda|balık', .4)
alias('cheeseslab', lambda: blob((.48, .4, .12), hx('fbf4e2'), 'dairy', .05, 2, 34, 20, .3), (.48, .4, .12), 'peynir|feta', .3)
alias('mozzslice', lambda: shift(slab(oval(.4, .4, 50, wob=.04), .11, lambda b, x, y: hx('fdf8ec'), lambda q, s: hx('fbf3e0'), 'dairy', bev=.5, dome=.02), -.05), (.4, .4, .06), 'mozzarella', .5)
alias('goat_toast', lambda: bread(.5, .42) and [bread(.5, .42), shift(blob((.33, .33, .1), lambda x, y, z: browned('fbf3de', 'dca85c', x, y, z, 2, .1), 'dairy', .05), .12)], (.5, .42, .13), 'keçi', .4)
alias('bigpotato', lambda: ax(3.0, lambda t: .95 * cap(2.5)(t), lambda t, a: np.where(((np.abs(np.sin(a) * cap(2.5)(t)) < .55) & (np.cos(a) > 0))[:, None], browned('f3d98c', 'e6bd58', t * 5, a), browned('9a6a35', '6b431c', t * 7, np.cos(a), np.sin(a), 2.5)), 'crust', .62, 0, .04, 70, 46), (1.5, .95, .58), 'patates', 0)
alias('corncob', lambda: ax(1.9, lambda t: .28 * cap(5)(t) * (1 + .05 * np.sin(t * 95)), lambda t, a: mix(shade(np.broadcast_to(hx('f0bd2c'), (len(t), 3)), .72 + .4 * (np.sin(a * 14) * .5 + .5)), hx('7a4210'), (nz(t * 9, a * 2, 1) > .55) * .7), 'gloss', 1, 0, .01, 110, 60), (.95, .28, .27), 'mısır', .2)
alias('greenpepper', lambda: [tube(np.c_[np.linspace(-.6, .6, 30), .1 * np.sin(np.linspace(0, 3, 30)), np.zeros(30)], lambda u: .1 * (1 - u ** 3 * .85) * np.minimum(1, .5 + u * 5), lambda u, a: mix(hx('5c8f2c'), hx('3a2a14'), (nz(u * 9, a) > .45) * .6), 'gloss'), tube([(-.72, -.02, .03), (-.66, -.01, .01), (-.58, 0, 0)], .035, hx('7f9a4a'), 'leaf')], (.62, .12, .1), 'biber', .6)
alias('redpepper_r', lambda: [grid(lambda u, w: (((u - .5) * 1.1, (w - .5) * .5 * np.sin(np.pi * (.1 + .84 * u)) ** .55 + .07 * np.sin(u * 3), .13 * np.sin(np.pi * w) * np.sin(np.pi * (.06 + .88 * u)) ** .5 + .025 * nz(u * 4, w * 3)), mix(hx('c8281c'), hx('4a1a12'), np.clip(nz(u * 5, w * 4, 7) * 2.2 - .75, 0, .75))), 34, 20, 'gloss')], (.55, .2, .07), 'biber', .7)
alias('greenpepper_r', lambda: [grid(lambda u, w: (((u - .5) * 1.0, (w - .5) * .36 * (1 - .3 * u), .06 * nz(u * 4, w * 3) + .04), mix(hx('6f8a35'), hx('3a3a18'), nz(u * 6, w * 5) * .8 + .1)), 26, 14, 'gloss')], (.5, .18, .07), 'biber', .7)
alias('eggplantfan', lambda: [grid(lambda u, w: (((u - .5) * 1.3, (w - .5) * .5, .07 * nz(u * 4, w * 3) + .05), browned('b98a4a', '6b4420', u * 6, w * 3)), 26, 14, 'gloss')], (.65, .25, .07), 'patlıcan', .7)
alias('lemonwedge', lambda: _wedge('f2c21c', 'fff3c4', 'f9d648', 'fdf0a8'), (.66, .3, .28), 'limon', 0)
alias('limewedge', lambda: _wedge('5f9a2c', 'eef3c4', 'b5d058', 'e6f0b4'), (.66, .3, .28), 'misket|lime', 0)


def _wedge(rind, pith, fl, mem, Rr=.56, h=.52):
    """The approved lemon wedge, lying on its peel."""
    rind, pith, fl, mem = (hx(q) for q in (rind, pith, fl, mem))

    def shape(r, b, a):
        x, q = r * Rr * 1.18 * np.cos(b), r * Rr * np.sin(b)
        return x, q * np.sin(a), -q * np.cos(a) + .3
    out = [grid(lambda u, w: (shape(1 + .01 * nz(u * 9, w * 9), w * math.pi, (u * 2 - 1) * h), rind), 20, 40, 'wet')]
    for s in (-1, 1):
        def face(u, w, s=s):
            b = w * math.pi
            c = shade(np.broadcast_to(fl, (len(u), 3)), .86 + .3 * np.abs(nz(u * 2, w * 14, s)))
            c = np.where((np.abs((w * 5 + .5) % 1 - .5) < .05)[:, None], mem, c)
            c = np.where((u > .87)[:, None], pith, c)
            return shape(u, b, s * h), np.where((u > .965)[:, None], rind, c)
        out.append(grid(face, 40, 90, 'wet'))
    return [turn(q, (.55, 0, 0)) for q in out]
