"""Small food pieces. Each has a size and the ingredient words that must be in the recipe before it may appear."""
import math

import numpy as np

import core
from core import R, TAU, ax, blob, cap, disc, grid, hx, mix, nz, oval, outline, shade, slab, tube

P = {}
_cache = {}
core.CLEARERS.append(_cache)
VARIANTS = 4


class Piece:
    def __init__(s, make, size, needs, spin=False, tilt=.8, sink=.12):
        s.make, s.size, s.needs, s.spin, s.tilt, s.sink = make, size, needs, spin, tilt, sink


def piece(name, size, needs, spin=False, tilt=.8, sink=.12):
    """spin: round enough to be turned any way up."""
    def deco(f):
        P[name] = Piece(f, size, needs, spin, tilt, sink)
        return f
    return deco


def get(name):
    if name not in _cache:
        _cache[name] = [P[name].make() for _ in range(VARIANTS)]
    return R.choice(_cache[name])


def ell(name, c, size, needs, m='wet', amp=.06, spin=True, e=1., speck=.2, sink=.12):
    c = hx(c)
    piece(name, size, needs, spin, sink=sink)(lambda: blob(size, c, m, amp, 2, 14, 9, e, speck))


def box(name, c, size, needs, m='wet', amp=.1, e=.42, c2=None, spin=False, sink=.14):
    c = hx(c)
    d = hx(c2) if c2 else c * .8

    def make():
        o = R.random() * 9
        return blob(size, lambda x, y, z: mix(c, d, nz(x + o, y, z, 1.3) * .9 + .25), m, amp, 1.6, 22, 13, e, .15)
    piece(name, size, needs, spin, sink=sink)(make)


# --- pulses and grains
ell('chickpea', 'e2bc78', (.125, .115, .11), 'nohut', amp=.12)
ell('pea', '6fa332', (.095, .095, .09), 'bezelye', amp=.03)
ell('lentil_g', '7d6a32', (.075, .075, .035), 'mercimek', spin=False)
ell('lentil_r', 'd9822f', (.065, .065, .035), 'mercimek', spin=False)
ell('lentil_y', 'dfae3e', (.07, .07, .045), 'mercimek|maş', spin=False)
ell('mung', '6d7a35', (.07, .06, .055), 'maş')
ell('wheat', 'd8b679', (.1, .06, .055), 'buğday|arpa|bulgur|yulaf|dövme')
ell('corn', 'efc02f', (.085, .07, .06), 'mısır', amp=.1, e=.7)
ell('hazelnut', 'b87a42', (.12, .12, .11), 'fındık', 'crust')
ell('peanut', 'c79456', (.12, .08, .07), 'fıstığı|yer fıst', 'crust')
ell('pine', 'ecd6a0', (.08, .035, .03), 'çam fıst|dolmalık fıst', 'dairy', spin=False)
ell('currant', '2d1a22', (.055, .05, .04), 'kuş üzümü|üzüm', 'gloss', amp=.25)
ell('raisin', '6b3a1c', (.1, .065, .05), 'üzüm', 'gloss', amp=.25)
ell('pomegranate', 'b3152b', (.075, .06, .055), 'nar$', 'gloss', amp=.12)
ell('caper', '5b6a30', (.07, .065, .06), 'kapari')
ell('olive_b', '231a22', (.16, .125, .12), 'zeytin$', 'gloss', amp=.03, speck=.1)
ell('olive_g', '7f8a38', (.16, .125, .12), 'zeytin$', 'gloss', amp=.03, speck=.1)
ell('grape', '8fa845', (.17, .14, .14), 'üzüm', 'gloss', amp=.02, speck=.1)
ell('cherry', '7a1020', (.16, .16, .15), 'kiraz|vişne', 'gloss', amp=.03, speck=.1)
ell('garlic', 'ecdcb4', (.13, .085, .08), 'sarımsak', amp=.08)
ell('shallot', 'd9a86c', (.2, .17, .16), 'arpacık|soğan', amp=.05)
ell('chestnut', 'b98146', (.2, .18, .13), 'kestane', amp=.12)
ell('smallball', '8a4c2a', (.13, .13, .125), 'kıyma|köfte|bulgur', 'meat', amp=.1)
ell('bulgurball', 'b8703a', (.15, .15, .145), 'bulgur|irmik', 'meat', amp=.08)
ell('doughball', 'e9d3a2', (.1, .09, .085), 'un|bulgur|pirinç|irmik', 'dairy', amp=.1)
ell('meatball', '7c4526', (.27, .26, .24), 'kıyma', 'meat', amp=.12, speck=.45)
ell('chickenball', 'c98f4c', (.26, .25, .22), 'tavuk', 'meat', amp=.12, speck=.35)
ell('paneerball', 'd99a4a', (.3, .28, .27), 'paneer', 'meat', amp=.08, speck=.3)


@piece('bean', (.15, .085, .075), 'fasulye|barbunya|börülce')
def _bean(c='efdfbb'):
    c = hx(c)
    return ax(.3, lambda t: .082 * cap(2.6)(t), lambda t, a: shade(c, 1 + .15 * nz(t * 4, a)), 'wet', .9, .035, .03, 14, 10)


P['bean_red'] = Piece(lambda: _bean('7a1f1c'), (.15, .085, .075), 'kırmızı fasulye', False, .8, .12)


def _borlotti():
    c, d, o = hx('d8ae88'), hx('8a3c28'), R.random() * 9
    return ax(.3, lambda t: .082 * cap(2.6)(t), lambda t, a: mix(c, d, np.clip((nz(t * 7 + o, np.cos(a) * 2, np.sin(a) * 2, 1.5) - .12) * 3, 0, .8)), 'wet', .9, .035, .03, 22, 14)


P['bean_brown'] = Piece(_borlotti, (.15, .085, .075), 'barbunya', False, .8, .12)
P['bean_eye'] = Piece(lambda: _bean('d9bd86'), (.14, .08, .07), 'börülce', False, .8, .12)
P['fava'] = Piece(lambda: _bean('86a045'), (.2, .12, .07), 'bakla|edamame', False, .8, .12)

# --- cubes and chunks
box('potato', 'eccb6c', (.24, .2, .17), 'patates')
box('potato_big', 'e9c364', (.36, .28, .23), 'patates', amp=.09, c2='d39a3f')
box('potato_roast', 'dda13f', (.33, .25, .21), 'patates', 'crust', c2='a8621f')
box('potato_s', 'eccb6c', (.15, .13, .12), 'patates')
box('sweetpotato', 'e07f2c', (.24, .2, .17), 'tatlı patates')
box('pumpkin', 'e88b25', (.25, .22, .18), 'bal kabağı')
box('celeriac', 'e9deb6', (.23, .2, .16), 'kereviz')
box('jerusalem', 'dcc48f', (.24, .19, .17), 'yer elması')
box('quince', 'd98a4a', (.27, .2, .17), 'ayva')
box('apple', 'eedc9a', (.2, .16, .13), 'elma')
box('beet', '8c1238', (.17, .15, .13), 'pancar', 'gloss', c2='5c0a26')
box('carrotd', 'e97a1c', (.105, .1, .09), 'havuç', amp=.07)
box('carrot_big', 'e6771c', (.25, .13, .12), 'havuç', amp=.07, e=.7)
box('tomd', 'd13a1c', (.14, .12, .1), 'domates', 'gloss', amp=.15, e=.6)
box('rpepd', 'c9251a', (.11, .09, .04), 'biber', 'gloss')
box('gpepd', '5f9a2e', (.11, .09, .04), 'biber', 'gloss')
box('cucd', 'b9d07c', (.12, .11, .1), 'salatalık', c2='4f8a35')
box('oniond', 'f0dfc6', (.1, .08, .035), 'soğan')
box('oniongold', 'd9a659', (.12, .08, .035), 'soğan')
box('redoniond', 'a84a72', (.11, .08, .035), 'soğan')
box('beef', '94562f', (.27, .22, .19), 'dana|et |kuşbaşı|kuzu|kavurma|gulaş|bonfile|ördek|antrikot|döş|kuyruk', 'meat', amp=.17, e=.6, c2='683719')
box('beef_s', '96592f', (.18, .14, .12), 'dana|et |kuşbaşı|kuzu|kavurma|ördek|kelle|paça', 'meat', amp=.17, e=.6, c2='6b3a1c')
box('lamb', 'a9683c', (.28, .22, .19), 'kuzu|kuşbaşı|dana', 'meat', amp=.17, e=.6, c2='7a4526')
box('chick', 'dca45c', (.25, .19, .16), 'tavuk|hindi', 'meat', amp=.16, e=.6, c2='b5702f')
box('chick_s', 'e6c592', (.17, .13, .11), 'tavuk|hindi', 'meat', amp=.16, e=.6, c2='cc9c5f')
box('chick_red', 'c4501f', (.27, .21, .18), 'tavuk', 'meat', amp=.16, e=.6, c2='7d2a10')
box('liver', '5d2c1c', (.2, .14, .08), 'ciğer|böbrek', 'meat', amp=.15, e=.6, c2='381509')
box('tripe', 'ddc49a', (.2, .12, .05), 'işkembe|dil', 'dairy', amp=.15)
box('tongue', 'a86a52', (.2, .14, .08), 'dil', 'meat', amp=.1)
box('fish', 'f0dfc0', (.27, .2, .13), 'balık|levrek|mezgit|alabalık|morina|merluza|çipura|palamut|somon|kalkan|hamsi', 'dairy', amp=.13, c2='dcb886')
box('salmon', 'ec8a5c', (.27, .2, .14), 'somon', 'dairy', amp=.1, c2='f3b48f')
box('paneer', 'f4e6c4', (.22, .2, .12), 'paneer', 'dairy', c2='e2bd7c')
box('tofu', 'e3b566', (.26, .22, .17), 'tofu', 'crust', c2='c48a3a')
box('feta', 'fbf5e6', (.14, .12, .1), 'peynir|feta', 'dairy', amp=.08)
box('cheeseorange', 'e9a536', (.14, .12, .1), 'peynir|cheddar', 'dairy')
box('mozz', 'fcf6e8', (.17, .16, .13), 'mozzarella', 'dairy', e=.9)
box('crouton', 'd49a4c', (.16, .15, .13), 'ekmek', 'crust', c2='a2622a')
box('breadchunk', 'dcab66', (.27, .23, .17), 'ekmek|pide|yufka|lavaş|un$', 'crust', c2='b0753a')
box('rusk', 'c98a48', (.2, .17, .12), 'ekmek|bisküvi|kek|pandispanya|kedidili', 'crust')
box('ham', 'd98a78', (.16, .13, .04), 'füme|hindi|salam|jambon', c2='c56f60')
box('baconbit', '9c3f28', (.17, .08, .04), 'füme|pastırma|kavurma', 'gloss', c2='6b2416')
box('avocado', 'b9c465', (.19, .14, .1), 'avokado', 'dairy', c2='86a040')
box('walnut', '9c6a3a', (.12, .1, .07), 'ceviz', 'crust', amp=.35, e=1.)
box('almond', 'e6c592', (.12, .07, .025), 'badem', 'dairy', e=1.)
box('cashew', 'ebd3a0', (.13, .07, .06), 'kaju', 'dairy', e=1.)
box('nutcrumb', '9c6a3a', (.045, .04, .03), 'ceviz|fındık|badem|bisküvi|galeta|ekmek|fıstı', 'crust', amp=.3)
box('pistcrumb', '7f9a3a', (.045, .04, .03), 'fıstı', 'crust', amp=.3, c2='5c7a28')
box('eggcrumb', 'f6d36a', (.08, .07, .05), 'yumurta', 'dairy', amp=.3, c2='fbf3dc')
box('scramble', 'f3c545', (.2, .16, .09), 'yumurta', 'dairy', amp=.35, e=1., c2='f8e09a')
box('mince', '915429', (.085, .07, .055), 'kıyma|et |kavurma', 'meat', amp=.4, e=1., c2='6d3a1b')
box('mince_r', 'ae5a2b', (.085, .07, .055), 'kıyma', 'meat', amp=.4, e=1., c2='83401d')
box('fetacrumb', 'fbf5e6', (.07, .06, .05), 'peynir|lor|ricotta', 'dairy', amp=.3)
box('choc', '3a1c10', (.08, .07, .05), 'çikolata|kakao', 'gloss')
box('quincered', 'c8432f', (.27, .2, .17), 'ayva', 'gloss')
box('turnip', 'efe6da', (.17, .15, .12), 'turp|şalgam', c2='e3cfd6')
box('artichoke', 'bdb977', (.24, .19, .09), 'enginar', c2='8f9550')
box('mushchunk', 'c79a68', (.18, .14, .09), 'mantar', c2='8c5f38')
box('zuccd', 'dfe3a4', (.17, .15, .12), 'kabak', c2='6d9640')
box('apricot', 'e08a24', (.17, .14, .07), 'kayısı', 'gloss', e=1.)
box('prune', '3a1a22', (.18, .14, .1), 'erik|incir|hurma', 'gloss', e=1., amp=.2)
box('plum', '7d8f3c', (.16, .15, .14), 'erik', 'gloss', e=1.)
box('orangeseg', 'f0921e', (.24, .11, .09), 'portakal', 'gloss', e=1., c2='f6b04c')
box('banana', 'f3dfa0', (.17, .17, .06), 'muz', 'dairy', e=.9)
box('pear', 'efe0a8', (.2, .16, .13), 'armut', e=.9)
box('garlicchip', 'dcae5c', (.09, .06, .02), 'sarımsak', 'crust')
box('gingerbit', 'e6c56a', (.1, .035, .03), 'zencefil')
box('chili_bit', 'c8201a', (.08, .07, .03), 'biber', 'gloss', e=.9)
box('jelly', 'c8432f', (.18, .18, .16), 'nişasta|jöle', 'gloss')


@piece('eggplant', (.27, .2, .15), 'patlıcan')
def _eggp():
    f, s = hx('c79a5a'), hx('35173a')
    o = R.random() * 9
    return blob((.27, .2, .15), lambda x, y, z: np.where((y > .55)[:, None], s, mix(f, hx('9c6a34'), nz(x + o, y, z, 2) + .3)), 'wet', .1, 1.6, 24, 15, .5, .15)


@piece('eggplant_r', (.3, .3, .06), 'patlıcan')
def _eggr():
    o = R.random() * 9
    return disc(.3, .055, lambda b, a: np.where((b > .9)[:, None], hx('35173a'), mix(hx('c99a55'), hx('8d5a28'), nz(b * 3 + o, a) + .4)), hx('35173a'))


def rnd(name, r, h, needs, face, side, m='wet'):
    piece(name, (r, r, h), needs)(lambda: disc(r, h, face, hx(side), m))


rnd('carrot', .16, .05, 'havuç', lambda b, a: np.where((b < .45)[:, None], hx('f39a35'), hx('e8741a')), 'dd6a16')
rnd('cucumber', .22, .035, 'salatalık|kornişon', lambda b, a: np.where((b > .88)[:, None], hx('3f7a30'), np.where(((b < .5) & (np.sin(a * 12) > .3))[:, None], hx('eaf0be'), hx('cfe09a'))), '3f7a30')
rnd('pickle', .15, .04, 'kornişon|turşu|salatalık', lambda b, a: np.where((b > .82)[:, None], hx('55702a'), hx('a9b45a')), '55702a')
rnd('zucchini', .23, .045, 'kabak', lambda b, a: np.where((b > .88)[:, None], hx('4f8a35'), shade(hx('e6e3a4'), 1 + .15 * np.sin(a * 9) * (b < .5))), '4f8a35')
rnd('zucchini_f', .27, .05, 'kabak', lambda b, a: np.where((b > .9)[:, None], hx('5b7a2c'), mix(hx('dfb458'), hx('a8692a'), nz(b * 3, a, 0, 1.5) + .4)), '5b7a2c', 'crust')
rnd('lemon', .27, .03, 'limon', lambda b, a: np.where((b > .9)[:, None], hx('f0c21c'), np.where(((b > .8) | (np.abs((a * 8 / TAU) % 1 - .5) > .43) | (b < .1))[:, None], hx('fdf3c0'), hx('f8d84c'))), 'f0c21c')
rnd('orange', .34, .035, 'portakal', lambda b, a: np.where((b > .9)[:, None], hx('ee8a14'), np.where(((b > .82) | (np.abs((a * 9 / TAU) % 1 - .5) > .44) | (b < .1))[:, None], hx('fbdca0'), hx('f49a22'))), 'ee8a14')
rnd('sucuk', .2, .05, 'sucuk|sosis', lambda b, a: mix(hx('a02a18'), hx('dd9068'), (nz(b * np.cos(a) * 9, b * np.sin(a) * 9, 3) > .45) * 1.), '6d180e', 'gloss')
rnd('radish', .15, .025, 'turp', lambda b, a: np.where((b > .87)[:, None], hx('c81e4c'), hx('fbf3ee')), 'c81e4c')
rnd('leek', .17, .09, 'pırasa', lambda b, a: mix(hx('eef0c4'), hx('8fb350'), (np.sin(b * 26) * .5 + .5) * (.3 + b * .7)), '8fb350')
rnd('okra_r', .09, .06, 'bamya', lambda b, a: np.where((b > .7)[:, None], hx('5c8a30'), hx('d6dca0')), '5c8a30')
rnd('chili_r', .1, .035, 'biber', lambda b, a: np.where((b > .72)[:, None], hx('cc1f16'), hx('f2c07a')), 'cc1f16', 'gloss')
rnd('gchili_r', .1, .035, 'biber', lambda b, a: np.where((b > .72)[:, None], hx('4d8a26'), hx('d8e09a')), '4d8a26', 'gloss')
rnd('fig', .24, .06, 'incir', lambda b, a: np.where((b > .85)[:, None], hx('6b4428'), mix(hx('b87a4a'), hx('e2b070'), nz(b * 8, a * 6) + .4)), '6b4428', 'gloss')
rnd('eggslice', .24, .035, 'yumurta', lambda b, a: np.where((b < .58)[:, None], hx('f3b52e'), hx('fdf9ee')), 'fdf9ee', 'dairy')
rnd('beetslice', .27, .04, 'pancar', lambda b, a: shade(hx('8c1238'), 1 + .25 * np.sin(b * 26)), '6a0c2a', 'gloss')
rnd('celerybit', .1, .05, 'kereviz', lambda b, a: hx('c9dc92'), '8fb350')
rnd('potato_r', .3, .045, 'patates', lambda b, a: mix(hx('eac765'), hx('b9772a'), nz(b * 3, a, 0, 2) * .8 + b ** 6), 'c98f3a')


def tomface(b, a, k=3, seed=0):
    sg = (a * k / TAU + .1) % 1
    c = np.where(((b < .18) | (np.abs(sg - .5) > .4))[:, None], hx('ea6a3e'), hx('d9481f'))
    c = np.where(((b > .3) & (b < .78) & (np.abs(sg - .5) < .34) & (nz(np.cos(a) * b * 9 + seed, np.sin(a) * b * 9) > .2))[:, None], hx('f3cf7e'), c)
    return np.where((b > .85)[:, None], hx('d8301c'), c)


rnd('tomato', .3, .045, 'domates', lambda b, a: tomface(b, a, 5), 'c8281a', 'gloss')


@piece('tomhalf', (.2, .2, .1), 'domates')
def _tomhalf():
    return core.shift(slab(oval(.2, .2, 36), .16, lambda b, x, y: tomface(b, np.arctan2(y, x) % TAU, 3), lambda q, s: hx('cf2a1a'), 'gloss', nb=12, ns=5, bev=.3), -.1)


@piece('cherrytom', (.19, .18, .17), 'domates', spin=True)
def _cherry():
    return blob((.19, .18, .17), hx('d2281a'), 'gloss', .02, speck=.08)


@piece('tomwedge', (.32, .15, .14), 'domates')
def _tomw():
    def fn(u, w):
        a, b = u * math.pi, (w - .5) * 1.0
        r = .3 * np.ones_like(u)
        return ((r * np.cos(a)), r * np.sin(a) * np.sin(b) * 1.0, r * np.sin(a) * np.cos(b) - .14), hx('d32c1a')

    def face(s):
        def f(u, w):
            a, b = u * math.pi, s * .5
            r = .3 * w
            c = np.where((w > .8)[:, None], hx('d8341e'), np.where((w > .35)[:, None], mix(hx('e2603a'), hx('f0c070'), (nz(u * 14, w * 9) > .3) * 1.), hx('ee8f62')))
            return (r * np.cos(a), r * np.sin(a) * np.sin(b), r * np.sin(a) * np.cos(b) - .14), c
        return f
    return [grid(fn, 18, 8, 'gloss'), grid(face(1), 18, 8, 'gloss'), grid(face(-1), 18, 8, 'gloss')]




@piece('tom_soft', (.17, .13, .06), 'domates', sink=.25)
def _tomsoft():
    """Tomato that has cooked down: flat, torn, paler flesh inside a red skin."""
    a, b, o = hx('c4391a'), hx('e07a40'), R.random() * 9
    return blob((.17, .13, .06), lambda x, y, z: mix(a, b, nz(x + o, y, z, 2.2) * .9 + .3), 'wet', .34, 1.7, 22, 11, .8, .2)


# --- sticks and strips
def stick(name, c, L, r, needs, m='wet', bend=.05, flat=1., c2=None, e=0.):
    c = hx(c)
    d = hx(c2) if c2 else c * .75

    def make():
        b = R.uniform(-bend, bend)
        o = R.random() * 9
        return ax(L, lambda t: r * cap(6)(t), lambda t, a: mix(c, d, nz(t * 4 + o, a) * .8 + .2), m, flat, b, .1, 18, 10)
    piece(name, (L / 2, r + bend * .5, r * flat), needs)(make)


stick('fry', 'eebc4c', .95, .075, 'patates', 'crust', .04, c2='cf8d2a')
stick('greenbean', '6f8f35', .75, .06, 'fasulye|börülce', bend=.12)


@piece('greenbean_c', (.5, .085, .05), 'fasulye|börülce', sink=.2)
def _greenbean_c():
    """Cooked green bean: flat pod, seeds showing as soft swellings, pointed ends."""
    c, d, o, b = hx('6d8a34'), hx('93a24e'), R.random() * 9, R.uniform(-.13, .13)
    L = R.uniform(.8, 1.05)
    return ax(L, lambda t: .072 * np.clip(np.minimum(t, 1 - t) * 7, 0, 1) ** .55 * (1 + .1 * np.sin(t * 34 + o)), lambda t, a: mix(c, d, nz(t * 5 + o, a) * .7 + .25 + .25 * (np.abs(np.sin(a)) > .93)), 'wet', .62, b, .06, 34, 12)


stick('okra', '6b8436', .42, .085, 'bamya', bend=.05)
stick('gpep', '5f9a2e', .42, .05, 'biber', 'gloss', .1, .6)
stick('rpep', 'c9251a', .42, .05, 'biber', 'gloss', .1, .6)
stick('ypep', 'e8b024', .42, .05, 'biber', 'gloss', .1, .6)
stick('onion', 'ecd8b0', .42, .035, 'soğan', bend=.14, flat=.6)
stick('onionbrown', 'b0692c', .4, .035, 'soğan', bend=.16, flat=.6, c2='6e3714')
stick('redonion', 'b2527f', .42, .035, 'soğan', bend=.16, flat=.6, c2='e6bccb')
stick('carrotstick', 'ea7a1c', .42, .035, 'havuç', bend=.06)
stick('cabbage', 'e4e6ac', .5, .05, 'lahana', bend=.14, flat=.4, c2='c2cd80')
stick('redcabbage', '7d2a68', .5, .045, 'lahana', bend=.14, flat=.5, c2='c58abf')
stick('celeriacstick', 'f0e8c8', .42, .035, 'kereviz', bend=.06)
stick('applestick', 'f4ecc0', .4, .035, 'elma', bend=.04, c2='c23a2a')
stick('beefstrip', '94562f', .5, .085, 'dana|et |kuzu|bonfile', 'meat', .1, .7, c2='6b3a1c')
stick('chickstrip', 'dca45c', .52, .1, 'tavuk|hindi', 'meat', .08, .8, c2='b5702f')
stick('chshred', 'ecd2a4', .42, .045, 'tavuk|hindi|ördek|bıldırcın', 'meat', .08, .8, c2='cfa46c')
stick('meatshred', '8a5232', .42, .05, 'kuzu|dana|et |kelle|kuyruk', 'meat', .08, .8, c2='5f3219')
stick('doner', '8c5230', .6, .1, 'dana|kuzu|et |tavuk|kıyma', 'meat', .1, .35, c2='5a2c15')
stick('donerchick', 'd79a52', .6, .1, 'tavuk', 'meat', .1, .35, c2='a8642a')
stick('livers', '5d2c1c', .5, .08, 'ciğer', 'meat', .1, .6, c2='381509')
stick('asparagus', '6f9238', 1.1, .06, 'kuşkonmaz', bend=.05)
stick('noodle_s', 'eedaa4', .4, .032, 'şehriye|erişte|noodle|makarna|un$|spagetti', 'dairy', .12)
stick('eriste', 'eed79c', .42, .055, 'erişte|un$|makarna|noodle', 'dairy', .08, .3)
stick('orzo', 'e8c98c', .18, .03, 'şehriye', 'dairy', .01)
stick('vermicelli', 'b9813f', .16, .022, 'şehriye|erişte', 'dairy', .01)
stick('dillstem', '5f8f36', .3, .014, 'dereotu|rezene', 'leaf', .1)
stick('chive', '5a8f35', .22, .02, 'frenk|yeşil soğan|soğan', 'leaf', .03)
stick('rosemary', '5d7a45', .16, .016, 'biberiye|kekik', 'leaf', .02)
stick('sprout', 'f2ead0', .5, .03, 'filiz', bend=.14)
stick('cheeseshred', 'f6d98a', .3, .025, 'peynir|parmesan|mozzarella|cheddar|gravyer|kaşar', 'dairy', .06)
stick('parmflake', 'f4e2ac', .34, .09, 'parmesan|gravyer|peynir', 'dairy', .04, .12)
stick('squidstrip', 'f3e6d6', .42, .07, 'kalamar|ahtapot', 'dairy', .12, .6)
stick('crab', 'f0e6d8', .3, .05, 'midye', 'dairy')
stick('coconut', 'fbf6ea', .16, .02, 'hindistan', 'dairy', .02)
stick('leekstrip', 'a9c465', .4, .04, 'pırasa', bend=.1, flat=.5, c2='e6ecb8')
stick('sausage', '9c4a2a', .95, .15, 'sosis', 'gloss', .08, c2='6e2c16')
stick('zestorange', 'ee8a14', .16, .018, 'portakal', 'wet', .04)
stick('cinnamonstick', '7a4522', .6, .06, 'tarçın', 'wood', .0)
stick('celery', 'b9d184', .3, .06, 'kereviz', bend=.05, flat=.6)
stick('spinachstem', '6d9a45', .3, .03, 'ıspanak|pazı|semizotu|hindiba', bend=.1)


# --- pasta and dumplings
@piece('penne', (.3, .09, .09), 'makarna|penne', tilt=.6)
def _penne():
    c = hx('eccb80')

    def fn(u, w):
        a = w * TAU
        r = .085 + .006 * np.sin(a * 10)
        return ((u - .5) * .56 + .07 * np.cos(a), r * np.sin(a), r * np.cos(a)), shade(c, 1 + .1 * np.sin(a * 10))

    def inn(u, w):
        a = w * TAU
        return ((u - .5) * .5 + .06 * np.cos(a), .06 * np.sin(a), .06 * np.cos(a)), c * .45
    return [grid(fn, 8, 30, 'dairy', cv=True), grid(inn, 8, 20, 'dairy', cv=True)]


@piece('macaroni', (.17, .12, .06), 'makarna|dirsek', tilt=.6)
def _mac():
    c = hx('efcb74')
    k = R.uniform(1.6, 2.2)
    t = np.linspace(-k / 2, k / 2, 12)
    return tube(np.c_[.15 * np.sin(t), .15 * np.cos(t) - .1, t * 0], .058, lambda u, a: np.where(((u < .08) | (u > .92))[:, None], c * .5, c), 'dairy')


@piece('fusilli', (.28, .1, .1), 'makarna|trofie|burgu', tilt=.6)
def _fus():
    c = hx('eccb80')

    def fn(u, w):
        a = u * 5.5 * math.pi
        r = (w - .5) * .2
        return ((u - .5) * .56, r * np.sin(a), r * np.cos(a)), shade(c, .8 + .8 * np.abs(w - .5))
    return grid(fn, 50, 6, 'dairy')


@piece('trofie', (.24, .05, .05), 'trofie|makarna', tilt=.6)
def _trofie():
    c = hx('eccf86')
    o = R.random() * 6
    t = np.linspace(0, 1, 26)
    return tube(np.c_[(t - .5) * .46, .035 * np.sin(t * 16 + o), .03 * np.cos(t * 16 + o)], lambda u: .045 * np.sin(np.pi * u) ** .5 + .008, c, 'dairy')


@piece('orecchiette', (.16, .15, .06), 'orecchiette|makarna', tilt=.8)
def _orec():
    c = hx('ecce88')
    return blob((.16, .15, .055), lambda x, y, z: shade(c, .75 + .5 * (x ** 2 + y ** 2)), 'dairy', .12)


@piece('gnocchi', (.19, .13, .11), 'gnocchi|patates|ricotta', tilt=.6)
def _gnoc():
    c = hx('f0d491')
    return ax(.36, lambda t: .125 * cap(2.6)(t) * (1 + .07 * np.sin(t * 40)), c, 'dairy', .85, 0, .06, 40, 16)


@piece('gnudi', (.24, .2, .16), 'ricotta', tilt=.6)
def _gnudi():
    return blob((.24, .2, .16), lambda x, y, z: mix(hx('f1ecd2'), hx('6f9040'), (nz(x * 4, y * 4, z * 4) > .35) * .8), 'dairy', .1, 2, 26, 16)


@piece('manti', (.18, .18, .12), 'mantı|un$', tilt=.7)
def _manti():
    """A small square of dough, its four corners pinched together on top."""
    c = hx('f1dba6')
    o = R.random() * 9
    B = oval(.17, .17, 40, 3.5)

    def zf(b, x, y):
        a = np.arctan2(y, x)
        return .10 * np.exp(-(b / .22) ** 2) + .035 * np.abs(np.cos(2 * a + .4)) * (1 - b) * (b > .05) * 2 + .02 * nz(x * 9 + o, y * 9)
    return core.shift(slab(B, .08, lambda b, x, y: shade(mix(c, hx('c89a5c'), (1 - b) * .45 * (b > .2) * (b < .75)), 1.02), lambda q, s: c, 'dairy', .04, .3, zf=zf, nb=14, ns=4), -.09)


@piece('ravioli', (.33, .33, .1), 'ravioli|un$|makarna', tilt=.7)
def _rav():
    c = hx('f0d489')
    n = 80
    B = outline([(-.31, -.31), (.31, -.31), (.31, .31), (-.31, .31)], n, 1) * (1 + .03 * np.sin(np.arange(n) * TAU / 5))[:, None]

    def top(b, x, y):
        return mix(c, hx('a9b35c'), np.exp(-((np.maximum(abs(x), abs(y))) / .2) ** 6) * .35)
    return core.shift(slab(B, .035, top, lambda q, s: c, 'dairy', zf=lambda b, x, y: .11 * np.maximum(0, 1 - (np.maximum(abs(x), abs(y)) / .22) ** 3) ** .7, nb=18, ns=3), -.07)


@piece('tortellini', (.18, .15, .1), 'tortellini|un$', tilt=.6)
def _tort():
    c = hx('eecb76')
    t = np.linspace(-2.5, 2.5, 22)
    return [tube(np.c_[.11 * np.sin(t), .1 * np.cos(t), t * 0], lambda u: .03 + .045 * np.sin(np.pi * u), c, 'dairy'),
            core.shift(blob((.1, .05, .08), c, 'dairy', .1), .02, 0, .13)]


# --- flowers, mushrooms, leaves
@piece('floret', (.24, .22, .2), 'karnabahar', tilt=.5)
def _floret(c='f3e8c6', d='d9c48c', stem='e6e2b0'):
    c, d = hx(c), hx(d)
    out = [ax(.26, lambda t: .07 + .03 * t, hx(stem), 'wet', nu=8, nv=10)]
    core.turn(out[0], (0, -math.pi / 2, 0))
    core.shift(out[0], -.06)
    for i in range(9):
        a, r = i * 2.4, .045 * math.sqrt(i) * 1.15
        q = blob((.085, .085, .075), lambda x, y, z: mix(d, c, z * .6 + .5), 'crust', .35, 4.5, 14, 9)
        out.append(core.shift(q, .11 - r * .45, r * math.cos(a), r * math.sin(a)))
    return out


P['broccoli'] = Piece(lambda: _floret('4a7d2c', '2c521a', '9cb860'), (.24, .22, .2), 'brokoli', False, .5, .12)
P['floret_f'] = Piece(lambda: _floret('dba24a', 'a8682a', 'dcb06a'), (.24, .22, .2), 'karnabahar', False, .5, .12)


@piece('mushroom', (.26, .2, .04), 'mantar')
def _mush():
    """Slice through the cap and the stem."""
    a = np.linspace(0, math.pi, 14)
    pts = [(.25 * math.cos(q), .02 + .19 * math.sin(q)) for q in a] + [(-.22, -.05), (-.08, -.03), (-.07, -.18), (.07, -.18), (.08, -.03), (.22, -.05)]

    def top(b, x, y):
        g = (abs(x) > .08) & (abs(x) < .2) & (y < .05) & (y > -.04)
        return np.where(g[:, None], hx('6d4428'), np.where((b > .9)[:, None], hx('8f5c32'), hx('dfc096')))
    return core.shift(slab(outline(pts, 60, 1), .05, top, lambda q, s: hx('b98454'), 'wet', bev=.3, ns=2, nb=12), -.025)


@piece('mushcap', (.24, .24, .16), 'mantar', tilt=.4)
def _mushcap():
    return blob((.24, .24, .16), lambda x, y, z: mix(hx('e6cda2'), hx('b07f4c'), nz(x, y, z, 1.5) + .4), 'wet', .05)


def leafmesh(L, wd, c, curl=.1, teeth=.16, m='leaf', nu=20, nv=9):
    c = hx(c)

    def fn(u, w):
        w = w * 2 - 1
        q = np.sin(np.pi * np.minimum(1, u * .96 + .02)) ** .8 * wd * (1 + teeth * np.sin(u * 28))
        z = curl * L * np.sin(u * 3) + np.abs(w) * curl * L + .02 * L * nz(u * 9, w * 4)
        return ((u - .5) * L, w * q * L, z), np.where((abs(w) > .12)[:, None], shade(c, .75 + .6 * abs(w)), c * 1.6)
    return grid(fn, nu, nv, m)


def leafp(name, c, L, wd, needs, curl=.1, teeth=.16, m='leaf'):
    piece(name, (L / 2, L * wd, .05), needs, sink=0)(lambda: leafmesh(L, wd, c, curl, teeth, m))


leafp('parsley1', '4c8a35', .36, .42, 'maydanoz|kişniş|kereviz')
leafp('mintleaf', '3f8a3c', .42, .34, 'nane', teeth=.06)
leafp('basil', '3f8f34', .5, .36, 'fesleğen', .16, .0, 'gloss')
leafp('bay', '66753a', .6, .17, 'defne', .05, .0)
leafp('sage', '7f9468', .5, .2, 'adaçayı', .08, .04)
leafp('arugula', '4a8a30', .85, .22, 'roka|marul|yeşillik|hindiba|kuzu kulağı|ıspanak', .12, .7)
leafp('babyspinach', '35742c', .62, .32, 'ıspanak|semizotu|roka|pazı|kuzukulağı|ebegümeci', .12, .03)
leafp('purslane', '5c9a3c', .26, .36, 'semizotu', .1, 0, 'gloss')
leafp('tarragon', '5d8a3c', .4, .1, 'tarhun|dereotu|rezene', .06, 0)
leafp('lime', '3f7a34', .42, .24, 'kaffir|kafir|köri yaprağı|yaprağı', .05, 0, 'gloss')


@piece('wilted', (.3, .22, .06), 'ıspanak|pazı|semizotu|ısırgan|ebegümeci|lahana|kuzukulağı|galdirik|hindiba|roka|asma|deniz|marul')
def _wilt(c='34621f'):
    c = hx(c)
    o = R.random() * 50

    def fn(u, w):
        x, y = u - .5, w - .5
        return (x * .62, y * .44, .11 * nz(x * 3 + o, y * 3, 0, 1.4)), shade(c, 1.1 + .7 * nz(x * 5 + o, y * 5, 2))
    return grid(fn, 16, 12, 'wet')


P['kale'] = Piece(lambda: _wilt('23491c'), (.3, .22, .06), 'lahana|pazı', False, .8, .12)
P['cabbagepiece'] = Piece(lambda: _wilt('cfd892'), (.3, .22, .06), 'lahana', False, .8, .12)
P['redleaf'] = Piece(lambda: _wilt('7a2a5c'), (.3, .22, .06), 'lahana|marul', False, .8, .12)


@piece('lettuce', (.48, .36, .12), 'marul|kıvırcık|yeşillik|hindiba|salata|roka|göbek', sink=.0)
def _lett(c='79ab3c', d='c9dc84'):
    c, d = hx(c), hx(d)
    o = R.random() * 50

    def fn(u, w):
        a = (u - .5) * 3.6
        r = w
        ruf = .11 * np.sin(u * 34 + o) * w ** 3 + .06 * nz(u * 9 + o, w * 3)
        return (.52 * r * np.sin(a), .5 * r * np.cos(a) - .15, .16 * w ** 2 + ruf), shade(mix(d, c, w * 1.4 - .15), 1 + .35 * nz(u * 14 + o, w * 5))
    return grid(fn, 60, 12, 'leaf')


P['romaine'] = Piece(lambda: _lett('6d9c38', 'e2e8b0'), (.48, .36, .12), 'marul', False, .8, .0)


# --- seafood
@piece('shrimp', (.27, .22, .08), 'karides')
def _shrimp():
    a0 = R.uniform(-.2, .2)
    t = np.linspace(-1.9, 2.0, 30)
    c, d = hx('f0885a'), hx('fbd3b4')
    return tube(np.c_[.19 * np.cos(t), .19 * np.sin(t) + a0 * .05, t * 0], lambda u: .1 * (1 - u) ** .5 + .02 + .03 * (u > .95),
                lambda u, a: mix(d, c, (np.sin(u * 42) > .2) * .8 + .15), 'gloss', .9, 14)


@piece('mussel', (.33, .19, .12), 'midye', tilt=.5)
def _mussel():
    s, i, me = hx('1d1c2b'), hx('8e8fa8'), hx('e58f35')

    def sh(k):
        def fn(u, w):
            a = u * TAU
            r = w
            x = .33 * r * np.cos(a)
            y = .19 * r * np.sin(a) * (1 - .35 * np.cos(a))
            z = -.13 * (1 - r ** 2.2) * k
            return (x, y, z), np.where((r > .93)[:, None], s, i if k == 1 else s)
        return grid(fn, 30, 10, 'gloss', cu=True)
    lid = core.turn(sh(1.05), (-1.9, 0, 0))
    return [sh(1), core.shift(sh(1.12), -.01), core.shift(lid, .15, 0, .17), core.shift(blob((.19, .1, .07), me, 'gloss', .15), .0)]


@piece('clam', (.24, .2, .1), 'midye|vongole', tilt=.5)
def _clam():
    c = hx('cfae85')

    def fn(u, w):
        a = u * TAU
        return (.24 * w * np.cos(a), .2 * w * np.sin(a), -.1 * (1 - w ** 2.2)), shade(c, .9 + .25 * np.sin(w * 40))
    a, b = grid(fn, 30, 12, 'cer', cu=True), grid(fn, 30, 12, 'cer', cu=True)
    return [a, core.shift(core.turn(b, (-1.8, 0, 0)), .14, 0, .16), blob((.12, .08, .05), hx('eec08a'), 'gloss', .15)]


@piece('squidring', (.24, .24, .07), 'kalamar')
def _squid(c='f6ece0', m='dairy'):
    c = hx(c)
    t = np.linspace(0, TAU, 32)
    w = R.uniform(.8, 1.05)
    return tube(np.c_[.18 * np.cos(t), .18 * w * np.sin(t), .02 * np.sin(t * 2)], .062, lambda u, a: shade(c, 1 + .2 * nz(u * 20, a)), m, ring=True)


P['squidfried'] = Piece(lambda: _squid('dfa242', 'crust'), (.25, .25, .08), 'kalamar', False, .8, .05)
P['onionring'] = Piece(lambda: [_scale(_squid('dd9c3c', 'crust'), 1.75)], (.42, .42, .12), 'soğan', False, .8, .05)
P['redring'] = Piece(lambda: _thinring('b2527f'), (.22, .22, .03), 'soğan', False, .8, .0)
P['whitering'] = Piece(lambda: _thinring('f1e6d0'), (.22, .22, .03), 'soğan', False, .8, .0)
P['pepring_g'] = Piece(lambda: _thinring('5f9a2e'), (.2, .2, .03), 'biber', False, .8, .0)
P['pepring_r'] = Piece(lambda: _thinring('cc2a1a'), (.2, .2, .03), 'biber', False, .8, .0)


def _scale(me, k):
    from mathutils import Matrix
    me.transform(Matrix.Scale(k, 4))
    return me


def _thinring(c):
    c = hx(c)
    t = np.linspace(0, TAU, 30)
    r = R.uniform(.14, .2)
    return tube(np.c_[r * np.cos(t), r * np.sin(t), .012 * np.sin(t * 2)], .026, c, 'wet', 1.4, ring=True)


@piece('octopus', (.5, .2, .09), 'ahtapot')
def _octo():
    c, d = hx('8f3a4a'), hx('e6b0a4')
    k = R.uniform(1.5, 3.5)
    t = np.linspace(0, 1, 34)
    arm = tube(np.c_[(t - .45) * .95, .16 * np.sin(t * k + 1) - .1, t * 0], lambda u: .1 * (1 - u) + .03, lambda u, a: mix(c, d, (np.cos(a) < -.2) * .9), 'gloss')
    return [arm]


@piece('anchovy', (.42, .09, .05), 'hamsi|ançüez')
def _anch(c='8d9aa6', d='e6e4da', m='gloss'):
    c, d = hx(c), hx(d)
    return [ax(.84, lambda t: .1 * np.sin(np.pi * np.clip(t * .93 + .07, 0, 1)) ** .7, lambda t, a: mix(d, c, np.sin(a) * 2), m, .55, .03, .03, 24, 12),
            slab(outline([(-.52, -.1), (-.38, 0), (-.52, .1), (-.46, 0)], 24, 0), .02, lambda b, x, y: c, None, m, nb=3, ns=1)]


P['anchovy_f'] = Piece(lambda: _anch('cf9040', 'e3b566', 'crust'), (.42, .09, .05), 'hamsi|istavrit|barbunya', False, .8, .05)


# --- eggs
@piece('egghalf', (.27, .21, .12), 'yumurta', tilt=.6)
def _egghalf():
    def top(b, x, y):
        d = np.hypot((x + .03) / .15, y / .135)
        return np.where((d < 1)[:, None], shade(hx('f2ae26'), 1.05 - .2 * d), hx('fdf9ee'))
    return core.shift(slab(oval(.27, .2, 48), .15, top, lambda q, s: hx('fbf6ea'), 'dairy', bev=.35, zf=lambda b, x, y: .02 * (np.hypot((x + .03) / .15, y / .135) < 1)), -.11)


@piece('eggwhole', (.27, .21, .2), 'yumurta', tilt=.4)
def _eggw():
    return blob((.27, .21, .2), hx('fbf4e4'), 'dairy', .0, speck=.03)


# --- crumbs, flakes and dust (placed flat, in large numbers)
def dust(name, cols, size, needs, m='matte'):
    cols = [hx(c) for c in cols]
    piece(name, size, needs, sink=0, tilt=1)(lambda: blob(size, R.choice(cols), m, .3, 3, 7, 5))


dust('pul', ['8e1f12', 'b3301a', 'c4401c'], (.032, .024, .01), 'pul biber|kırmızı biber|isot|acı|toz biber|paprika', 'gloss')
dust('pepper', ['2c2320', '4a3b30'], (.017, .015, .01), 'karabiber|beyaz biber')
dust('drymint', ['4e5f2c', '6a7a3a', '3d4d22'], (.03, .02, .008), 'nane')
dust('oregano', ['5d6a35', '7a8248'], (.028, .02, .008), 'kekik|biberiye|köri|maydanoz')
dust('sumac', ['6e1428', '8a1f35'], (.022, .02, .01), 'sumak')
dust('cinnamon', ['8f5626', 'a66a34'], (.013, .012, .006), 'tarçın|muskat|yenibahar|kakao')
dust('cocoa', ['3c1f12', '55301c'], (.02, .018, .008), 'kakao|çikolata')
dust('cumin', ['8a6430', '6f4c22'], (.032, .012, .01), 'kimyon|kişniş|çörek|garam')
dust('sesame', ['f0dfb4', 'e6cd94'], (.04, .024, .014), 'susam', 'dairy')
dust('nigella', ['17141a', '26222a'], (.03, .02, .016), 'çörek')
dust('parsleybit', ['3f7d2c', '56993a', '4c8a35'], (.06, .042, .01), 'maydanoz|kişniş|kereviz|semizotu|roka|frenk|taze soğan|yeşil soğan|tarhun|pazı', 'leaf')
dust('dillbit', ['4f8a30', '6aa03f'], (.075, .013, .01), 'dereotu|rezene', 'leaf')
dust('mintbit', ['3f8a3c', '549c48'], (.06, .042, .01), 'nane', 'leaf')
dust('basilbit', ['3f8f34', '2f7a2c'], (.075, .05, .01), 'fesleğen', 'leaf')
dust('sugar', ['fffaf0'], (.02, .02, .008), 'şeker')
dust('zest', ['f0c21c'], (.05, .012, .01), 'limon', 'wet')
dust('gratedcheese', ['f7e6b0', 'fbf0cc'], (.05, .02, .014), 'parmesan|peynir|gravyer|kaşar|cheddar|mozzarella', 'dairy')
dust('mustardseed', ['c99a35', '8a5a22'], (.026, .026, .024), 'hardal')
dust('caramelbit', ['8a4a16'], (.03, .03, .01), 'şeker', 'gloss')
dust('greenonion', ['7fb04a', 'cfe09a', '5a9438'], (.055, .05, .025), 'yeşil soğan|frenk|pırasa', 'leaf')
dust('redbit', ['c9251a', 'd8481a'], (.06, .05, .02), 'biber|domates', 'gloss')
dust('rice_s', ['f8f0dc'], (.085, .03, .028), 'pirinç', 'dairy')
dust('bulgur_s', ['c98f4a', 'b87d3c'], (.05, .042, .035), 'bulgur|firik|buğday|kuskus', 'dairy')
