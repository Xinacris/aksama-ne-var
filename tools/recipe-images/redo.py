"""Second look (28 December 2026): pieces for the dishes that didn't read well the first time."""
import math

import numpy as np

import core
import items as I
from core import R, TAU, ax, blob, cap, hx, mix, nz, outline, oval, shade, shift, slab, tube, turn
from items import alias, browned
from pieces import P, Piece



# ---- chicken wings: the two cuts as they are served
def drumette(c='c47a2c', d='7a3a12'):
    f = lambda t, a: browned(c, d, t * 3, np.cos(a), np.sin(a), 2.4, .3)
    r = lambda t: .19 * np.exp(-((t - .3) / .22) ** 2) + .085 * cap(9)(t) + .045 * np.exp(-((t - .93) / .05) ** 2)
    return [ax(1.0, r, lambda t, a: mix(f(t, a), hx('f0e2c4'), np.clip((t - .86) * 14, 0, 1)), 'gloss', .92, .02, .1, 46, 24)]


def wingflat(c='c47a2c', d='7a3a12'):
    f = lambda t, a: shade(browned(c, d, t * 3, np.cos(a), np.sin(a), 2.4, .3), 1 - .3 * np.exp(-(np.sin(a) / .22) ** 2) * (np.cos(a) > 0) * np.clip(np.sin(np.pi * t) * 1.5, 0, 1))
    r = lambda t: .2 * cap(6)(t) * (1.06 - .2 * np.sin(np.pi * t) ** 2)
    out = [ax(.92, r, f, 'gloss', .52, .06, .1, 40, 26)]
    for y in (-.075, .075):             # the ends of its two thin bones
        out.append(shift(blob((.05, .05, .045), hx('f0e2c4'), 'dairy', .1), 0, .46, y))
    return out


for n, q in (('', ()), ('_hot', ('cc4a16', '7a2208')), ('_bbq', ('7e2e14', '3a1208'))):
    alias('drumette' + n, lambda q=q: drumette(*q), (.5, .22, .2), 'kanat', .7, .04)
    alias('wingflat' + n, lambda q=q: wingflat(*q), (.48, .22, .13), 'kanat', .7, .04)


# ---- vegetables
def spear(L=2.3, r=.078):
    c, d, e = hx('7f9c42'), hx('ccd292'), hx('5b6236')
    f = lambda t: r * np.where(t > .8, (1 + .38 * np.sin(np.clip((t - .8) / .2, 0, 1) * np.pi * .8)) * np.clip((1 - t) * 11, 0, 1) ** .6, 1) * np.clip(t * 60, .7, 1)
    col = lambda t, a: mix(mix(d, c, np.clip(t * 4, 0, 1)), e, np.clip((t - .8) * 5, 0, .75) + .12 * nz(t * 9, a))
    b = R.uniform(-.07, .07)
    out = [ax(L, f, col, 'wet', 1, b, .05, 80, 14)]
    at = [(t, R.random() * TAU) for t in (.22, .36, .5, .62, .72)] + [(t, i * 2.4) for i, t in enumerate(np.linspace(.8, .96, 13))]
    for t, a in at:                     # scales: a few on the stalk, a tight bud at the tip
        k = .8 if t > .79 else 1.
        q = blob((.095 * k, .05 * k, .014), mix(hx('7a7d4a'), hx('6a4f58'), np.array([R.random() * .6]))[0], 'wet', .05, 2, 10, 6)
        q = turn(shift(turn(q, (0, -.22, 0)), float(f(np.array(t))) * .97), (a, 0, 0))
        out.append(shift(q, 0, (t - .5) * L, b * (1 - (2 * t - 1) ** 2)))
    return out


alias('spear', spear, (1.15, .1, .085), 'kuşkonmaz', .4, .05)
alias('boat_carrot', lambda: I.boat('e0741c', 1.25, .33, 'mince', 'b85614', 'f2a04a', False), (1.25, .33, .28), 'havuç', 0)


def halfmoon(r=.46, h=.15):
    B = outline([(r * math.cos(a), r * math.sin(a) - r * .4) for a in np.linspace(0, math.pi, 22)], 90, 2)
    c, d = hx('f0e3b4'), hx('d9bd78')
    return shift(slab(B, h, lambda b, x, y: mix(c, d, nz(x * 4, y * 4, 1) * .35 + .2 + .6 * (b > .9)), lambda q, s: hx('dcc384'), 'wet', .02, .35, .02), -h / 2)


alias('celeriac_h', halfmoon, (.44, .27, .08), 'kereviz', .8, .1)


def artslice():
    a = np.linspace(-1.15, 1.15, 16)
    B = outline([(.42 * math.sin(q), .42 * math.cos(q) - .3) for q in a] + [(.2 * math.sin(q), .2 * math.cos(q) - .24) for q in a[::-1]], 80, 2)
    c, d = hx('e6dcac'), hx('a8a860')
    return shift(slab(B, .07, lambda b, x, y: mix(c, d, np.clip(nz(x * 5, y * 5) * .3 + .15 + .7 * (b > .86), 0, 1)), lambda q, s: hx('c4be80'), 'wet', .01, .3, .02), -.035)


alias('artichoke_sl', artslice, (.38, .2, .045), 'enginar', .85, .08)


def eyebean():
    c, e, o = hx('e2c896'), hx('24160f'), R.random() * 9
    return ax(.28, lambda t: .077 * cap(2.6)(t), lambda t, a: mix(shade(c, 1 + .12 * nz(t * 4 + o, a)), e, np.clip(1.6 - np.hypot((t - .5) * 5.2, np.minimum(a % TAU, TAU - a % TAU) * 1.1) * 2.1, 0, .92)), 'wet', .9, .03, .03, 24, 18)


P['bean_eye'].make = eyebean


# ---- fish
def fishflake():
    """Chunk of white fish: chevron flakes on top, the grey skin at the bottom edge."""
    B = outline([(-.36, -.15), (-.1, -.23), (.3, -.2), (.37, .05), (.28, .2), (-.2, .23), (-.34, .1)], 90, 3)
    c, d = hx('fbecd0'), hx('cf9c5c')
    w = lambda x, y: np.sin(x * 23 + 16 * np.abs(y + .02) + 1.5 * nz(x * 4, y * 4, 3))

    def top(b, x, y):
        q = browned(c, d, x * 3, y * 3, 0, 1.8, .3 + 0)
        return shade(mix(q, d, .5 * (b > .85)), 1 - .34 * np.clip((w(x, y) - .7) * 4, 0, 1))
    return shift(slab(B, .19, top, lambda q, s: mix(hx('7d8684'), hx('f0deba'), np.clip(q * 4 - .8, 0, 1)), 'dairy', .06, .6, .03, 44, zf=lambda b, x, y: -.022 * np.clip((w(x, y) - .4) * 1.6, 0, 1)), -.1)


alias('fish_fl', fishflake, (.34, .22, .11), 'balık|levrek|mezgit|alabalık|morina|merluza|çipura|palamut|kalkan', .7, .1)


def mackerel():
    """Whole, lying on its side, dark bars on the back only, the belly open and full."""
    out = I.fishwhole(3.1, .5, '3f5f6b', 'e4ddc6', False)
    for i, x in enumerate(np.linspace(-.85, 1.0, 13)):
        t = np.linspace(0, 1, 10)
        y = .06 + .3 * t
        out.append(tube(np.c_[x + .05 * np.sin(t * 6 + i), y, .165 * np.sqrt(np.maximum(0, 1 - (y / .5) ** 2)) + .012], .02, hx('1d3038'), 'gloss', .4, 6))
    cols = [hx(q) for q in ('e6cc92', 'd9b06a', 'c98f4a', '7a9a3c', 'efe0b0')]
    for _ in range(120):
        x = R.uniform(-.8, .75)
        w = .13 * math.sqrt(max(0, 1 - (x / .85) ** 2))
        out.append(shift(turn(blob((.055, .035, .032), R.choice(cols), 'wet', .3, 2, 8, 6), (0, 0, R.random() * 6)), .12 + R.uniform(0, .07), x, -.24 + R.uniform(-w, w)))
    return out


alias('mackerel_st', mackerel, (1.75, .5, .19), 'uskumru', .1, .02)


def hamsi():
    """Fried anchovy: slim, silver-brown back, golden belly, small tail. The head is taken off, as it is cooked."""
    c, d = hx('75664c'), hx('e6b45c')
    f = lambda t: .135 * np.clip(t * 9 + .45, 0, 1) ** .5 * (1 - .72 * np.clip(t - .25, 0, 1) ** 1.2)
    body = ax(1.0, f, lambda t, a: mix(d, c, np.clip(np.sin(a) * 1.3 + .35 + .3 * nz(t * 7, a), 0, 1)), 'crust', .6, .04, .05, 44, 20)
    tail = slab(outline([(.44, -.03), (.64, -.13), (.58, 0), (.64, .13), (.44, .03)], 40, 1), .03, lambda b, x, y: hx('a87a3a'), None, 'crust', nb=4, ns=1)
    return [body, tail]


alias('hamsi_fr', hamsi, (.56, .14, .08), 'hamsi', .7, .05)


# ---- meat
def _rice_face(x, y, r):
    q = mix(hx('f0dfb0'), hx('d9b878'), nz(x * 11, y * 11, 2) * .6 + .4)
    q = np.where((nz(x * 9, y * 9, 6) > .36)[:, None], hx('7a4526'), q)
    return np.where((r > .88)[:, None], hx('c9905a'), q)


def mumbarslice():
    h = R.uniform(.16, .24)
    out = [shift(slab(oval(.36, .33, 50, wob=.06), h, lambda b, x, y: _rice_face(x, y, b), lambda q, s: browned('cf9660', '9a5c30', s * 9, q * 2), 'gloss', .03, .3, .03), -h / 2)]
    for _ in range(26):
        a, r = R.random() * TAU, .28 * math.sqrt(R.random())
        out.append(shift(turn(blob((.06, .026, .022), hx(R.choice(('f6e8c0', 'ecd9a4', 'e6c88c'))), 'dairy', .1, 2, 8, 6), (0, 0, R.random() * 6)), h / 2 + .03, r * math.cos(a), r * math.sin(a)))
    return out


alias('mumbar_sl', mumbarslice, (.36, .33, .11), 'bağırsağı', .7, .03)
alias('mumbar_link', lambda: ax(1.9, lambda t: .31 * cap(8)(t) * (1 + .04 * np.sin(t * 21)), lambda t, a: mix(browned('cf9660', '9a5c30', t * 5, np.cos(a), np.sin(a)), hx('f0dcb0'), np.clip((nz(t * 22, a * 3, 2) - .35) * 2, 0, .5)), 'gloss', .95, .16, .05, 60, 26), (.95, .34, .29), 'bağırsağı', .2, .02)


def wellslice():
    B = outline(oval(.68, .52, 120, 3.2), 120, 1)

    def top(b, x, y):
        meat = mix(hx('c2554a'), hx('7d4030'), np.clip((b - .25) * 2.2, 0, 1) + .12 * nz(x * 9, y * 9))
        q = np.where((b > .66)[:, None], mix(hx('4a301e'), hx('2f1d12'), nz(x * 12, y * 12) * .5 + .4), meat)
        q = np.where((b > .79)[:, None], hx('e8b8a0'), q)
        return np.where((b > .835)[:, None], browned('ecc06a', 'c08434', x * 6, y * 6), q)
    return shift(slab(B, .3, top, lambda q, s: browned('d99a40', 'a5641f', s * 12, q), 'crust', 0, .15, .015, 40), -.15)


def wellloaf():
    def col(t, a):
        q = browned('dd9e42', 'a8651f', t * 5, np.cos(a), np.sin(a), 1.6, .2)
        return shade(q, 1 - .38 * ((np.abs(np.sin(t * 15 + a * 2.6)) < .09) | (np.abs(np.sin(t * 15 - a * 2.6)) < .09)))
    return [ax(2.3, lambda t: .6 * cap(12)(t), col, 'gloss', .82, 0, .03, 110, 60)]


alias('well_sl', wellslice, (.68, .52, .15), 'milföy', .3, .02)
alias('well_loaf', wellloaf, (1.15, .6, .49), 'milföy', 0, .02)


# ---- sweets
def bezeq():
    """A poached spoonful of meringue: three soft faces, pointed ends."""
    c = hx('fffaf0')
    r = lambda t: .4 * np.sin(np.pi * np.clip(t, 0, 1)) ** .62
    return ax(1.3, r, lambda t, a: shade(np.broadcast_to(c, (len(t), 3)), .97 + .05 * np.cos(a * 3 + t * 2)), 'dairy', .8, .05, .1, 50, 36)


alias('bezeq', bezeq, (.62, .4, .31), 'yumurta', .1, .22)


def loafslice(rx, ry, face, side, h, m):
    B = outline([(-rx, -ry), (rx, -ry), (rx * .9, ry), (-rx * .9, ry)], 130, 3)
    return slab(B, h, face, side, m, 0, .2, .02, 34)


def semi():
    out = [shift(loafslice(.8, .56, lambda b, x, y: mix(hx('fdf3da'), hx('f3e0b4'), nz(x * 3, y * 3) * .5 + .4), lambda q, s: hx('f7e8c4'), .3, 'dairy'), -.15)]
    for _ in range(34):                 # chopped chocolate through the slice
        out.append(shift(turn(blob((R.uniform(.02, .06), .025, .02), hx('3a1d10'), 'gloss', .3, 2, 7, 5, .5), (0, 0, R.random() * 6)), .145, R.uniform(-.66, .66), R.uniform(-.45, .4)))
    for _ in range(70):                 # pistachios on what was the top of the loaf
        out.append(shift(turn(blob((.05, .035, .035), hx(R.choice(('7f9a3a', '9db04c', '6a7f30'))), 'matte', .3, 2, 7, 5), (0, 0, R.random() * 6)), R.uniform(-.13, .15), R.uniform(-.7, .7), .55 + R.uniform(-.03, .04)))
    return out


alias('semi_sl', semi, (.8, .58, .16), 'krem', .5, .02)


def mosaic():
    """Chocolate with broken biscuits: angular light pieces in a dark slice."""
    q = np.array([(R.uniform(-.8, .8), R.uniform(-.6, .8)) for _ in range(26)])
    light = np.array([R.random() < .84 for _ in q])
    gap = np.array([R.uniform(.05, .11) for _ in q])

    def top(b, x, y):
        d = np.hypot(x[:, None] - q[None, :, 0], y[:, None] - q[None, :, 1])
        i = np.argsort(d, 1)[:, :2]
        a, e = d[np.arange(len(x)), i[:, 0]], d[np.arange(len(x)), i[:, 1]]
        k = (e - a > gap[i[:, 0]]) & light[i[:, 0]] & (b < .93)
        return np.where(k[:, None], mix(hx('ecc98a'), hx('cf9c56'), nz(x * 9, y * 9) * .5 + .4), hx('3a1c10'))
    B = outline([(-.82, -.55), (.82, -.55), (0, .82)], 180, 3)
    return shift(slab(B, .26, top, lambda k, s: np.where((nz(s * 34, k) > .3)[:, None], hx('d9ae6c'), hx('2f160c')), 'gloss', 0, .15, .0, 70), -.13)


alias('mosaic_sl', mosaic, (.7, .58, .13), 'bisküvi', .5, .02)


def applepie():
    """Slice of a closed apple pie: thin crusts, a thick layer of apple slices between them."""
    L, a, H = 2.0, .7, .62
    crust = ('dda24a', 'a2601e')

    def fill(q, s):
        c = mix(hx('ecc264'), hx('b87424'), nz(s * 40, q * 7) * .8 + .35)
        return np.where(((q < .12) | (q > .86))[:, None], browned(*crust, s * 20, q), c)
    B = outline([(0, -L * .55)] + [(L * math.sin(q), L * math.cos(q) - L * .55) for q in np.linspace(-a / 2, a / 2, 11)], 180, 1)

    def top(b, x, y):
        q = browned(*crust, x * 3, y * 3, 0, 1.5, .15)
        cut = np.abs(np.sin(y * 5 + .6)) < .07
        return mix(q, hx('6d3a12'), (cut & (np.abs(x) < .17) & (y > -.6)) * .8)
    out = [slab(B, H, top, fill, 'crust', .05, .1, .02, 40, 34, lambda b, x, y: .1 * np.exp(-((np.hypot(x, y + L * .55) - L * .93) / .07) ** 2) * (1 + .5 * np.sin(np.arctan2(x, y + L * .55) * 60)))]
    for s in (-1, 1):                   # apple slices sticking out of the two cuts
        n = np.array([math.cos(a / 2), -math.sin(a / 2)]) * (s, 1)
        for k in range(16):
            u = R.uniform(.2, .9) * L
            x, y = u * math.sin(a / 2) * s, u * math.cos(a / 2) - L * .55
            z = R.uniform(.17, .45)
            q = ax(R.uniform(.26, .42), lambda t: .075 * np.sin(np.pi * np.clip(t, 0, 1)) ** .6, lambda t, w: browned('f2d07c', 'c98a34', t * 4, w), 'syrup', .7, .05, .06, 18, 12)
            q = turn(q, (0, R.uniform(-.25, .25), math.pi / 2 - s * a / 2))
            out.append(shift(q, z, x + n[0] * .01, y + n[1] * .01))
    return [shift(q, -H / 2) for q in out]


alias('applepie', applepie, (.68, 1.0, .33), 'elma', 0, .0)
alias('kemalpasa', lambda: [blob((.27, .27, .19), lambda x, y, z: mix(browned('cf8a34', '94521a', x, y, z, 1.6, .2), hx('f0cc84'), np.clip(.5 - np.abs(z + .1) * 3, 0, .5)), 'syrup', .1, 2.2, 34, 22)], (.27, .27, .18), 'un|irmik|peynir', .2)


# ---- cooked versions for the stews: softer, without the glare of a flat wet slice
def _soft(name):
    def make():
        me = P[name].make()
        for q in me if isinstance(me, (list, tuple)) else [me]:
            q.materials[0] = core.M['dairy']
        return me
    return make


for n, q in (('carrot', 'havuç'), ('leek', 'pırasa'), ('zucchini', 'kabak'), ('mushroom', 'mantar'), ('chili_r', 'biber')):
    P[n.replace('_r', '') + '_c'] = Piece(_soft(n), P[n].size, q, False, .9, P[n].sink)


def potatochunk():
    o = R.random() * 9
    c, d = hx('f1dc98'), hx('d8b258')
    return blob((.21, .165, .13), lambda x, y, z: mix(c, d, nz(x + o, y, z, 1.7) * .8 + .3), 'dairy', .1, 1.3, 24, 15, .5, .12)


P['potato_c'] = Piece(potatochunk, (.21, .165, .13), 'patates', False, .8, .15)
