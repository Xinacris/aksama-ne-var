"""Plates, bowls, pans, trays and glasses. Each leaves its inner surface in the height map."""
import math

import numpy as np

import core
from core import Height, R, TAU, grid, hx, mix, nz, oval, outline, put, shade, slab, tube

GLAZE = {'teal': ('5f8f95', 'b98a5a'), 'cream': ('eee6d6', 'b98a5a'), 'sage': ('8fa283', 'a87c50'), 'blue': ('45617f', 'c9b58c'),
         'sand': ('d9c39c', '9a6c40'), 'terra': ('b5673f', '8c4a2a'), 'white': ('f1ece1', 'c9b9a0'), 'plum': ('7d5a6b', 'c2a07a'),
         'indigo': ('3f4d72', 'b98a5a'), 'clay': ('a8552f', '7c3a1e')}


class Vessel:
    """R: radius of the food area, level: usual height of the filling, sx, sy: stretch, p: 2 round, 8 square."""

    def __init__(s, R_, level, prof, sx=1., sy=1., p=2.):
        s.R, s.level, s.sx, s.sy, s.p = R_, level, sx, sy, p
        s.hm = Height(0)
        r = s.rad(s.hm.X, s.hm.Y)
        s.hm.H = np.interp(r, [q[0] for q in prof], [q[1] for q in prof], right=0)

    def rad(s, x, y):
        return (np.abs(np.asarray(x) / s.sx) ** s.p + np.abs(np.asarray(y) / s.sy) ** s.p) ** (1 / s.p)

    def xy(s, r, a):
        f = (np.abs(np.cos(a)) ** s.p + np.abs(np.sin(a)) ** s.p) ** (-1 / s.p)
        return r * f * np.cos(a) * s.sx, r * f * np.sin(a) * s.sy


def lathe(prof, col, m, sx=1., sy=1., p=2., n=128, wob=.006, at=(0, 0, 0), k=1.):
    P = np.array(prof, float)
    t, q = np.linspace(0, 1, len(P)), np.linspace(0, 1, 90)
    P = np.c_[np.interp(q, t, P[:, 0]), np.interp(q, t, P[:, 1])]
    for _ in range(4):
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4

    def fn(u, w):
        i = np.round(w * 89).astype(int)
        r, z, a = P[i, 0], P[i, 1], u * TAU
        f = (np.abs(np.cos(a)) ** p + np.abs(np.sin(a)) ** p) ** (-1 / p) * (1 + wob * np.sin(3 * a + 1))
        return (r * f * np.cos(a) * sx, r * f * np.sin(a) * sy, z), col(r, z, a)
    put(grid(fn, n, 90, m, cu=True), at, s=k)


def glaze(name, rim):
    c, e = (hx(q) for q in GLAZE[name])
    return lambda r, z, a: np.where(rim(r, z)[:, None], e, shade(c, 1 + .13 * nz(r * 2, z * 5, a, 1.5)))


BOWL = [(0, 0), (.8, 0), (.85, .12), (1.2, .25), (1.65, .6), (1.92, 1.0), (2.02, 1.2), (1.98, 1.25), (1.92, 1.2), (1.82, .98), (1.5, .6), (1, .35), (0, .3)]
PLATE = [(0, 0), (1.6, 0), (1.7, .1), (2.4, .2), (2.95, .42), (3.0, .47), (2.93, .5), (2.4, .3), (1.75, .17), (0, .15)]
DEEP = [(0, 0), (1.3, 0), (1.4, .1), (2.0, .4), (2.7, .78), (2.78, .84), (2.7, .87), (2.1, .6), (1.85, .3), (1.5, .2), (0, .18)]


def bowl(g='teal', k=1., at=(0, 0, 0)):
    lathe(BOWL, glaze(g, lambda r, z: (r > 1.93) & (z > 1.0)), 'cer', at=at, k=k)
    return Vessel(1.835, .99, [(0, .3), (1, .35), (1.5, .6), (1.82, .98), (1.95, 1.22), (2.02, 1.2)])


def plate(g='cream', sx=.86, sy=.86):
    lathe(PLATE, glaze(g, lambda r, z: r > 2.9), 'cer', sx, sy)
    return Vessel(2.42, .2, [(0, .15), (1.75, .17), (2.4, .3), (2.93, .5), (3, .47)], sx, sy)


def platter(g='cream'):
    return plate(g, .95, .76)


def deep(g='cream'):
    lathe(DEEP, glaze(g, lambda r, z: r > 2.68), 'cer', .92, .92)
    return Vessel(2.14, .45, [(0, .18), (1.5, .2), (1.85, .3), (2.1, .6), (2.7, .87)], .92, .92)


def guvec(g='clay'):
    pr = [(0, 0), (1.5, 0), (1.75, .1), (2.05, .5), (2.15, .85), (2.2, .98), (2.12, 1.02), (2.0, .95), (1.92, .6), (1.7, .25), (0, .2)]
    lathe(pr, glaze(g, lambda r, z: (r > 2.05) & (z > .85)), 'cer')
    for s in (-1, 1):
        t = np.linspace(-.36, .36, 16)
        put(tube(np.c_[s * (2.12 + .33 * np.cos(t / .36 * 1.57)), t * 1.0, t * 0 + .78], .1, hx('9a4c2a'), 'cer', .8))
    return Vessel(1.95, .8, [(0, .2), (1.7, .25), (1.92, .6), (2.0, .95), (2.2, .98)])


def _metalbowl(c, m, z, loops, handle):
    pr = [(0, 0), (1.9, 0), (2.05, .06), (2.28, z), (2.33, z + .03), (2.26, z + .04), (2.0, .16), (1.85, .1), (0, .1)]
    lathe(pr, lambda r, z_, a: shade(np.broadcast_to(c, (len(r), 3)), 1 + .15 * nz(r * 3, a * 2)), m)
    if loops:
        for s in (-1, 1):
            t = np.linspace(-1.5, 1.5, 18)
            put(tube(np.c_[s * (2.27 + .33 * np.cos(t)), .3 * np.sin(t), .18 * np.cos(t) + z], .055, hx('c9984a'), m))
    if handle:
        t = np.linspace(0, 1, 14)
        put(tube(np.c_[2.25 + t * 1.9, .75 * t + .2 * t * 0, z - .03 + .16 * t], lambda u: .13 + .05 * u, hx('3a2a22'), 'iron', .5))
    return Vessel(2.0, .3, [(0, .1), (1.85, .1), (2.05, .2), (2.26, z), (2.33, z)])


def pan(g=None):
    return _metalbowl(hx('33302f'), 'iron', .5, False, True)


def sahan(g=None):
    return _metalbowl(hx('c98450'), 'metal', .42, True, False)


def tray(g=None):
    return _metalbowl(hx('8f8b85'), 'metal', .34, False, False)


def dish(g='white', sx=1.22, sy=.92):
    """Square-ish oven dish."""
    pr = [(0, 0), (1.85, 0), (2.0, .08), (2.12, .75), (2.24, .82), (2.22, .88), (2.05, .84), (1.93, .25), (1.8, .14), (0, .14)]
    lathe(pr, glaze(g, lambda r, z: (r > 2.1) & (z > .7)), 'cer', sx, sy, 6)
    return Vessel(1.98, .66, [(0, .14), (1.8, .14), (1.95, .3), (2.05, .84), (2.24, .82)], sx, sy, 6)


def board(g=None):
    c, d = hx('b98452'), hx('8a5a32')
    top = lambda b, x, y: mix(c, d, .45 + .5 * nz(x * .7, y * 7, 3) + .25 * np.sin(y * 9 + nz(x, y) * 2))
    B = outline(oval(2.75, 1.95, 160, 7), 160, 1)
    put(slab(B, .2, top, lambda q, s: d, 'wood', bev=.4))
    v = Vessel(1.8, .2, [(0, .2), (1.93, .2), (1.96, 0)], 1.42, 1.0, 7)
    return v


def cup(g='white', at=(0, 0, 0), k=1.):
    """Straight-sided ramekin."""
    pr = [(0, 0), (1.15, 0), (1.25, .08), (1.35, 1.05), (1.4, 1.1), (1.34, 1.13), (1.26, 1.05), (1.2, .3), (0, .25)]
    ribs = lambda r, z, a: shade(np.broadcast_to(hx(GLAZE[g][0]), (len(r), 3)), 1 - .12 * (np.sin(a * 36) > .5) * (r > 1.15) * (z < .95))
    lathe(pr, ribs, 'cer', at=at, k=k)
    return Vessel(1.24, .92, [(0, .25), (1.2, .3), (1.26, 1.05), (1.4, 1.1)])


def glass(g=None):
    """Tall dessert glass; the filling is modelled from outside, so the wall is only a thin shell."""
    pr = [(0, 0), (.86, 0), (.9, .05), (.88, .14), (.88, .3), (1.16, 2.3), (1.17, 2.34), (1.13, 2.33)]
    lathe(pr, lambda r, z, a: np.broadcast_to(np.array([.93, .97, .97]), (len(r), 3)), 'glass')
    return Vessel(1.08, 2.05, [(0, .2), (.8, .2), (1.12, 2.3), (1.17, 2.2)])


ALL = dict(bowl=bowl, plate=plate, platter=platter, deep=deep, guvec=guvec, pan=pan, sahan=sahan, tray=tray, dish=dish, board=board, cup=cup, glass=glass)
