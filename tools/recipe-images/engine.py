"""Carries out the list of steps in a spec: pour, heap, place, drape, sprinkle."""
import math

import numpy as np

import core
import items  # noqa: F401  (adds the large pieces)
import more  # noqa: F401
import redo  # noqa: F401
import vessels
from core import R, TAU, aligned, grid, hx, mix, nz, put, shade, slab, tube
from pieces import P, blob, get

MEAT = ('beef', 'beef_s', 'lamb', 'chick_s', 'chick', 'chicken', 'smallball', 'meatball', 'mince', 'liver', 'beefstrip', 'chickstrip')      # brown already: takes on less of the sauce
HERBS = {'parsley': 'parsley1', 'mint': 'mintleaf', 'basil': 'basil'}


class Dish:
    def __init__(s, spec):
        s.spec = spec
        s.v = vessels.ALL[spec['vessel']](spec['glaze']) if spec.get('glaze') else vessels.ALL[spec['vessel']]()
        s.hm = s.v.hm
        for op in spec['ops']:
            getattr(s, 'op_' + op[0])(*op[1:])

    # ---- helpers
    def region(s, o):
        """Centre and radii of the area a step works on; the whole vessel by default."""
        k = o.get('k', .92)
        return o.get('cx', 0.), o.get('cy', 0.), o.get('rx', s.v.R * k * s.v.sx), o.get('ry', o.get('rx', s.v.R * k) if 'rx' in o and 'ry' not in o else s.v.R * k * s.v.sy)

    def inside(s, x, y, rx, ry, cx, cy):
        p = s.v.p if (cx, cy) == (0, 0) and rx > 1.5 else 2.
        return (abs((x - cx) / rx) ** p + abs((y - cy) / ry) ** p) ** (1 / p)

    def draw(s, cx, cy, rx, ry, n, edge=1.):
        p = s.v.p if (cx, cy) == (0, 0) and rx > 1.5 else 2.
        out = []
        while len(out) < n:
            x, y = R.uniform(-1, 1), R.uniform(-1, 1)
            if (abs(x) ** p + abs(y) ** p) < 1:
                out.append((cx + x * rx * edge, cy + y * ry * edge))
        return out

    def drop(s, name, x, y, rot=None, k=1., sink=None, tint=None, lift=0., cover=True, z0=None):
        q = P[name]
        rot = R.random() * TAU if rot is None else rot
        rx, ry, rz = (z * k for z in q.size)
        base, b, c = s.hm.rest(x, y, rx * .85, ry * .85, rot, q.tilt)
        if z0 is not None:
            base, b, c = z0, 0., 0.
        z = base + rz * (1 - 2 * (q.sink if sink is None else sink)) + lift
        if q.spin:
            m = core.Euler((R.random() * 6, R.random() * 6, R.random() * 6)).to_matrix()
        else:
            m = aligned(b, c, rot)
        put(get(name), (x, y, z), m, k, R.uniform(.88, 1.1) if tint is None else tint)
        if cover:
            s.hm.cover(x, y, rx, ry, rot, z, rz * .9, b, c)
        return z

    def surface(s, x, y, rx, ry, h, cx, cy, base, pw=2.):
        r = np.minimum(s.inside(x, y, rx, ry, cx, cy), 1)
        return base + h * (1 - r ** pw) ** .75

    # ---- steps
    def op_liquid(s, c, o={}):
        """Fill the vessel to a level with soup, sauce or pudding."""
        L = o.get('level', s.v.level)
        r = np.linspace(0, 2.4, 400)
        h = np.array([s.v.hm.at(q * s.v.sx, 0) for q in r])
        top = np.argmax(h > L) if (h > L).any() else np.argmax(r >= s.v.R)
        rad = r[top] + (.045 if o.get('seal') else -.012)      # seal: the edge dips into the wall, no gap shows
        c0 = hx(c)
        c1 = hx(o['c2']) if 'c2' in o else c0 * .82
        off, am = R.random() * 30, o.get('amp', .018)

        def fn(u, w):
            a = u * TAU
            x, y = s.v.xy(w * rad, a)
            col = mix(c0, c1, nz(x + off, y, 3, 1.7) * .55 + .3)
            if o.get('speck'):
                col = mix(col, hx(o['speck']), (nz(x * 9 + off, y * 9, 1) > .42) * .55)
            if o.get('oil'):
                f = o.get('oilf', 1.9)
                g = nz(x * f + off, y * f, 9, 1, 3)
                col = mix(col, hx(o['oil']), np.clip((g - .3) * 5, 0, .7))
            col = shade(col, np.where(w > .93, .88, 1))
            return (x, y, L + am * nz(x + off, y, 0, 2.2) + (-.09 if o.get('seal') else .03) * np.maximum(0, w - .94) / .06), col
        put(grid(fn, 220, 110, o.get('m', 'soup'), cu=True))
        k = s.v.rad(s.hm.X, s.hm.Y) < rad
        s.hm.H[k] = np.maximum(s.hm.H[k], L)
        s.fill = rad

    def op_pool(s, c, o={}):
        """Sauce lying on the plate with a wavy edge."""
        cx, cy, rx, ry = s.region(o)
        off = R.random() * 30
        c0 = hx(c)
        c1 = hx(o['c2']) if 'c2' in o else c0 * .75
        t = o.get('h', .05)

        def fn(u, w):
            a = u * TAU
            r = w * (1 + .13 * nz(np.cos(a) * 1.5 + off, np.sin(a) * 1.5, 1, 1.3))
            x, y = cx + rx * r * np.cos(a), cy + ry * r * np.sin(a)
            return (x, y, s.hm.at(x, y) + t * (1 - w ** 6) + .012 * nz(x + off, y, 0, 3) - .02 * (w > .98)), mix(c0, c1, nz(x + off, y, 5, 2) * .7 + .3)
        put(grid(fn, 130, 50, o.get('m', 'gloss'), cu=True))
        k = ((s.hm.X - cx) / rx) ** 2 + ((s.hm.Y - cy) / ry) ** 2 < .95
        s.hm.H[k] += t * .8

    def op_mound(s, c, o={}):
        """Soft body: mash, dip, pudding, or the ground under grains."""
        cx, cy, rx, ry = s.region(o)
        h, base = o.get('h', .5), float(np.median(s.hm.at([cx], [cy])))
        off, c0 = R.random() * 30, hx(c)
        c1 = hx(o['c2']) if 'c2' in o else c0 * .8
        am, pw, gr = o.get('amp', .05), o.get('pw', 2.2), o.get('groove', 0)

        def fn(u, w):
            a = u * TAU
            r = w * (1 + .05 * nz(np.cos(a) * 2 + off, np.sin(a) * 2, 1))
            x, y = cx + rx * r * np.cos(a), cy + ry * r * np.sin(a)
            z = base + h * np.maximum(0, 1 - w ** pw) ** .75 + am * nz(x + off, y, 0, 2.4) * (w < .96)
            g = 0
            if gr:
                g = np.sin(w * 13 - a) * np.minimum(1, w * 3) * (w < .9)
                z = z + gr * g
            z = np.maximum(z, s.hm.at(x, y) - .02)
            return (x, y, z), shade(mix(c0, c1, nz(x + off, y, 4, 1.8) * .6 + .25), 1 + .1 * g)
        put(grid(fn, 150, 60, o.get('m', 'dairy'), cu=True))
        r = np.hypot((s.hm.X - cx) / rx, (s.hm.Y - cy) / ry)
        z = base + h * np.maximum(0, 1 - np.minimum(r, 1) ** pw) ** .75
        if gr:
            a = np.arctan2((s.hm.Y - cy) / ry, (s.hm.X - cx) / rx)
            z = z + gr * np.sin(r * 13 - a) * np.minimum(1, r * 3) * (r < .9)
        s.hm.H = np.where(r < 1, np.maximum(s.hm.H, z), s.hm.H)

    GR = dict(rice=('efd9a6', 'dbbd7c', (.1, .034, .032), 'ffe4bc', 'dairy'), rice_y=('eeb23e', 'cf8620', (.11, .028, .026), 'f8c050', 'dairy'),
              rice_r=('e0823f', 'b8562a', (.098, .03, .028), 'e89350', 'dairy'), rice_b=('d9a86c', 'ab7a42', (.098, .03, .028), 'e6bd84', 'dairy'),
              basmati=('f0dcb4', 'dcc08a', (.15, .027, .026), 'ffeacb', 'dairy'), basmati_y=('eeb440', 'c98620', (.15, .025, .024), 'fbcb68', 'dairy'),
              bulgur=('c28440', '8a5522', (.058, .048, .042), 'cd9450', 'wet'), bulgur_r=('b85f2a', '7f3812', (.058, .048, .042), 'c8763c', 'wet'),
              bulgur_g=('93793a', '5f4d20', (.06, .05, .042), 'a1884a', 'wet'), couscous=('e6c47c', 'b98f45', (.05, .048, .046), 'edd092', 'dairy'),
              wheat=('d3ab6a', '9c7436', (.1, .06, .055), 'dcb87c', 'wet'), orzo=('e8c684', 'b88d44', (.17, .04, .038), 'edd094', 'dairy'),
              rice_g=('a9b060', '74802e', (.098, .03, .028), 'c3c67e', 'dairy'), risotto=('f1e0b2', 'dcc284', (.1, .05, .045), 'f5e8c4', 'wet'),
              risotto_y=('ecb93a', 'c98e18', (.1, .05, .045), 'f0c850', 'wet'), risotto_g=('c9cc80', '97a048', (.1, .05, .045), 'dfdca0', 'wet'),
              risotto_r=('e08a4c', 'b85a28', (.1, .05, .045), 'e89c60', 'wet'), risotto_b=('c9a270', '99713e', (.1, .05, .045), 'd6b484', 'wet'), irmik=('d29a52', 'a06a2c', (.045, .042, .036), 'dcaa62', 'wet'), irmik_d=('8a5428', '5c3414', (.045, .042, .036), '9c6434', 'wet'), quinoa=('d9b988', 'a8844c', (.045, .045, .035), 'e3c898', 'wet'))

    def op_grain(s, kind, o={}):
        """Pilav: thousands of separate grains lying on a mound."""
        c, d, size, g, m = s.GR[kind]
        cx, cy, rx, ry = s.region(o)
        h = o.get('h', .7)
        base = float(np.median(s.hm.at([cx], [cy])))
        s.op_mound(c, dict(cx=cx, cy=cy, rx=rx, ry=ry, h=h - .02, c2=d, amp=.015, pw=o.get('pw', 2.4), m='dairy'))
        ms = [blob(size, hx(g) * f, m, .12, 2, 8, 6) for f in (.92, .98, 1.02, 1.06)]
        n = int(rx * ry * math.pi / (size[0] * size[1] * .85) * o.get('dens', 1.))
        pw = o.get('pw', 2.4)
        H = s.hm.smooth(3)
        gx, gy = np.gradient(H, 2 * core.Height.E / core.Height.N)
        for x, y in s.draw(cx, cy, rx, ry, min(n, 9000), .99):
            i, j = s.hm.ij(x, y)
            q = aligned(float(np.clip(gx[i, j], -1.5, 1.5)), float(np.clip(gy[i, j], -1.5, 1.5)), R.random() * TAU) @ core.Euler((0, R.gauss(0, .35), 0)).to_matrix()
            put(R.choice(ms), (x, y, H[i, j] + R.uniform(-.01, .045)), q, R.uniform(.85, 1.15), R.uniform(.9, 1.06))
        s.hm.H = np.where(s.inside(s.hm.X, s.hm.Y, rx, ry, cx, cy) < 1, s.hm.H + .035, s.hm.H)

    def op_heap(s, kinds, o={}):
        """Pile pieces up to a dome of height h. Every next piece goes where the pile is lowest."""
        cx, cy, rx, ry = s.region(o)
        h, base = o.get('h', .35), o.get('base', float(np.median(s.hm.at([cx], [cy]))))
        kinds = {q: v for q, v in kinds.items() if v > 0}
        if not kinds:
            return
        around = o.get('around')
        if around:                      # lies next to the main piece, never on it
            base = float(np.quantile(s.hm.H[s.inside(s.hm.X, s.hm.Y, rx, ry, cx, cy) < .9], .12))
        k, pw = o.get('s', 1.), o.get('pw', 2.2)
        lump, wade = o.get('lump', 0.), o.get('wade')
        lo = R.random() * 30 if lump else 0.
        tint = None
        if 'coat' in o:                 # cooked in this sauce: every piece takes on some of its colour
            c = hx(o['coat'][0])
            tint = 1 - (c / max(c)) ** .4
        names = [q for q in kinds]
        area = [math.sqrt(P[q].size[0] * P[q].size[1]) for q in names]
        w = [kinds[q] * min(area) / a for q, a in zip(names, area)]        # small pieces come in larger numbers
        if max(w) < 6:
            w = [q * 6 / max(w) for q in w]
        deck = []
        mean = sum(math.pi * P[q].size[0] * P[q].size[1] * w[i] for i, q in enumerate(names)) / sum(w) * k * k
        n = int(o.get('n', min(900, math.pi * rx * ry / mean * o.get('dens', 2.6))))
        for _ in range(n):
            if not deck:
                deck = [q for i, q in enumerate(names) for _ in range(max(1, round(w[i])))]
                R.shuffle(deck)
            q = deck.pop()
            m = 1 - min(.6, max(P[q].size[:2]) * k / min(rx, ry) * .8)
            qx, qy, qz = (z * k for z in P[q].size)
            if around:
                for x, y in s.draw(cx, cy, rx, ry, 5, m):
                    if s.hm.rest(x, y, qx, qy, 0., 0.)[0] < base + .1:
                        s.drop(q, x, y, None, k * R.uniform(.86, 1.14), o.get('sink', .1))
                        break
                continue
            best = None
            for x, y in s.draw(cx, cy, rx, ry, 9, m):
                e = float(s.hm.at(x, y)) - float(s.surface(x, y, rx, ry, h, cx, cy, base, pw))
                if lump:
                    e -= lump * float(nz(x + lo, y, 0, 2.6))
                if best is None or e < best[0]:
                    best = (e, x, y)
            if best[0] > -.01 and 'n' not in o:
                continue
            _, x, y = best
            if 'n' not in o and s.hm.rest(x, y, qx * .85, qy * .85, 0., 0.)[0] > float(s.surface(x, y, rx, ry, h, cx, cy, base, pw)) + .7 * qz:
                continue                # it would stand on a neighbour and make a tower
            sink = o.get('sink')
            if wade and float(s.hm.at(x, y)) < base + .02:
                sink = R.uniform(*wade)         # lies in the sauce, not on it
            rot = None
            if 'dir' in o and qx > 2.5 * qy:    # long pieces lie roughly the same way
                rot = math.radians(R.gauss(*o['dir']))
            s.drop(q, x, y, rot, k * R.uniform(.86, 1.14), sink, None if tint is None else (1 - tint * o['coat'][1] * (.3 if q in MEAT else .6 if q[:6] == 'potato' else 1)) * R.uniform(.86, 1.12))

    def op_float(s, kinds, o={}):
        """Pieces showing above the surface of a soup or stew, spaced out, most of each under it."""
        cx, cy, rx, ry = s.region(dict({'k': .9}, **o))
        k, sk = o.get('s', 1.), o.get('sink', .38)
        done = []
        for q, n in kinds.items():
            for _ in range(int(n)):
                best = None
                rr = max(P[q].size[:2]) * k
                for x, y in s.draw(cx, cy, rx, ry, 6, 1 - min(.5, rr / min(rx, ry))):
                    d = min([math.hypot(x - a, y - b) - r for a, b, r in done] or [9]) - rr
                    if best is None or d > best[0]:
                        best = (d, x, y)
                    if d > .12 and R.random() < .5:
                        break
                _, x, y = best
                done.append((x, y, rr))
                s.drop(q, x, y, None, k * R.uniform(.88, 1.12), sk)

    def op_place(s, name, at, o={}):
        """Pieces at given spots: [x, y, turn in degrees, scale]."""
        for q in at:
            x, y, a, k = (list(q) + [R.random() * 360, 1.][len(q) - 2:])[:4]
            j = o.get('jit', .03)
            s.drop(name, x + R.uniform(-j, j), y + R.uniform(-j, j), math.radians(a) + R.uniform(-j, j) * 2, k, o.get('sink'), lift=o.get('lift', 0.), z0=o.get('z'))

    def op_side(s, name, at, o={}):
        """Things lying on the table next to the dish."""
        for q in at:
            x, y, a, k = (list(q) + [0, 1.][len(q) - 2:])[:4]
            if abs(x) > 2.2:            # keep it inside the picture
                x, y = math.copysign(2.15, x), min(y, -2.15)
            put(get(name), (x, y, P[name].size[2] * k + .005), (0, 0, math.radians(a)), k)

    def op_scatter(s, name, n, o={}):
        """Sprinkle on top; ball: thicker in the middle."""
        cx, cy, rx, ry = s.region(dict({'k': .86}, **o))
        for _ in range(int(n)):
            if o.get('mid'):
                best = None
                for _ in range(5):
                    a, r = R.random() * TAU, min(1, abs(R.gauss(0, o['mid'])) ** .7)
                    x, y = cx + rx * r * math.cos(a), cy + ry * r * math.sin(a)
                    if best is None or s.hm.at(x, y) < best[0]:
                        best = (s.hm.at(x, y), x, y)
                _, x, y = best
            else:
                x, y = s.draw(cx, cy, rx, ry, 1)[0]
            s.drop(name, x, y, None, o.get('s', 1.) * R.uniform(.75, 1.25), .1, lift=.006, cover=P[name].size[2] > .03)

    def op_sprig(s, kind, at, o={}):
        """Three leaves together."""
        for q in at:
            x, y, k = (list(q) + [1.])[:3]
            z = float(s.hm.at(x, y)) + .05 if not o.get('table') else .03
            a0 = R.random() * TAU
            for i in range(3):
                a = a0 + i * 2.1 + R.uniform(-.2, .2)
                L = P[HERBS[kind]].size[0] * k * 1.15
                put(get(HERBS[kind]), (x + L * math.cos(a), y + L * math.sin(a), z + .02 * i), (0, -.12, a), k * 1.15)

    def op_dill(s, at, o={}):
        """Feathery frond."""
        for q in at:
            x, y, a, k = (list(q) + [R.random() * 360, 1.][len(q) - 2:])[:4]
            a = math.radians(a)
            c = hx('5c9434')
            z = lambda px, py: (float(s.hm.at(px, py)) if not o.get('table') else 0) + .05
            line = [(x + k * t * math.cos(a), y + k * t * math.sin(a)) for t in np.linspace(-.4, .4, 9)]
            put(tube([(px, py, z(px, py)) for px, py in line], .013, c, 'leaf'))
            for i, (px, py) in enumerate(line[1:]):
                for sd in (-1, 1):
                    for f in (.5, .85, 1.15):
                        b = a + sd * f
                        L = k * .24 * (1.25 - i / 9)
                        qx, qy = px + L * math.cos(b), py + L * math.sin(b)
                        put(tube([(px, py, z(px, py)), ((px + qx) / 2, (py + qy) / 2, z(px, py) + .025), (qx, qy, z(qx, qy))], .009, c * R.uniform(.8, 1.3), 'leaf', n=5))

    def _on(s, pts, up):
        H = s.hm.smooth(4)
        i, j = s.hm.ij(pts[:, 0], pts[:, 1])
        return np.c_[pts, H[i, j] + up]

    def op_swirl(s, c, o={}):
        """Spiral of butter, cream or oil, as on the approved soup."""
        n, tn, r0 = 260, o.get('turns', 2.25), o.get('r', 1.12)
        t = np.linspace(0, 1, n)
        a = R.random() * 6 + t * tn * TAU
        r = .12 + r0 * t + .05 * np.sin(t * 31)
        pts = np.c_[r * np.cos(a) + o.get('cx', -.1), r * np.sin(a) * .95 + o.get('cy', .05)]
        w = o.get('w', 1.)
        put(tube(s._on(pts, .012), lambda u: w * (.028 + .022 * np.abs(np.sin(u * 23)) + .012 * np.sin(u * 57)) * np.minimum(1, (1 - u) * 8 + .15), hx(c), o.get('m', 'gloss'), .45, 12))

    def op_drizzle(s, c, o={}):
        """Thin zigzag lines and drops of sauce that follow what is under them."""
        cx, cy, rx, ry = s.region(dict({'k': .72}, **o))
        n = o.get('n', 5)
        w = o.get('w', .035)
        for i in range(n):
            t = np.linspace(-1, 1, 60)
            q = (i + .5) / n * 2 - 1
            half = math.sqrt(max(.05, 1 - q * q))
            x = cx + rx * half * t + .08 * np.sin(t * 7 + i)
            y = cy + ry * (q + .1 * np.sin(t * 5 + i * 2) + .12 * t)
            put(tube(s._on(np.c_[x, y], .02), lambda u: w * (.7 + .5 * np.abs(np.sin(u * 9 + i))), hx(c), o.get('m', 'gloss'), .6))
        s.op_drops(c, dict(cx=cx, cy=cy, rx=rx, ry=ry, n=n * 5, m=o.get('m', 'gloss')))

    def op_drops(s, c, o={}):
        cx, cy, rx, ry = s.region(dict({'k': .85}, **o))
        k = hx(c)
        for x, y in s.draw(cx, cy, rx, ry, o.get('n', 26)):
            q = R.uniform(.02, .055) * o.get('s', 1.)
            put(blob((q, q, .014), k, o.get('m', 'gloss'), 0, 2, 12, 6), (x, y, float(s.hm.at(x, y)) + .015))

    def op_drape(s, c, o={}):
        """Yoghurt, melted cheese or thick sauce poured over the top."""
        cx, cy, rx, ry = s.region(dict({'k': .6}, **o))
        H = s.hm.smooth(o.get('soft', 34 if o.get('m', 'dairy') == 'dairy' else 14))
        lie = np.hypot((s.hm.X - cx) / rx, (s.hm.Y - cy) / ry) < 1.1
        H = np.where(lie, np.minimum(H, np.quantile(H[lie], .93)), H)
        low = s.hm.smooth(5)            # beyond the pile the cream lies down instead of hanging in the air
        off, c0, t = R.random() * 30, hx(c), o.get('h', .07)
        c1 = hx(o['c2']) if 'c2' in o else c0 * .9
        lob = o.get('lob', .18)

        def fn(u, w):
            a = u * TAU
            r = w * (1 + lob * nz(np.cos(a) * 2.2 + off, np.sin(a) * 2.2, 1, 1.2))
            x, y = cx + rx * r * np.cos(a), cy + ry * r * np.sin(a)
            i, j = s.hm.ij(x, y)
            z = np.minimum(H[i, j], low[i, j] + .1) + t * np.maximum(0, 1 - w ** 5) ** .6 - .06 * (w > .97) + .02 * nz(x + off, y, 0, 4)
            return (x, y, z), mix(c0, c1, nz(x + off, y, 3, 2.6) * .8 + .2)
        put(grid(fn, 150, 60, o.get('m', 'dairy'), cu=True))
        q = np.hypot((s.hm.X - cx) / rx, (s.hm.Y - cy) / ry) < .92
        s.hm.H = np.where(q, np.maximum(s.hm.H, H + t), s.hm.H)

    def op_noodles(s, c, o={}):
        """A nest of long strands."""
        cx, cy, rx, ry = s.region(dict({'k': .85}, **o))
        h, w, fl, n = o.get('h', .75), o.get('w', .045), o.get('flat', 1.), o.get('n', 120)
        base = float(np.median(s.hm.at([cx], [cy])))
        c0 = hx(c)
        s.op_mound(c, dict(cx=cx, cy=cy, rx=rx * .93, ry=ry * .93, h=h * .82, c2=o.get('c2', c), pw=2.2))
        c1 = hx(o['c2']) if 'c2' in o else c0 * .8
        for i in range(n):
            m = 46
            t = np.linspace(0, 1, m)
            a = R.random() * TAU + t * R.uniform(2.2, 6) * R.choice((-1, 1))
            r = np.clip(R.uniform(.15, .9) + .28 * np.sin(t * R.uniform(3, 9) + R.random() * 6), .02, .98)
            ox, oy = R.uniform(-.25, .25), R.uniform(-.25, .25)
            x, y = r * np.cos(a) + ox * (1 - r), r * np.sin(a) + oy * (1 - r)
            q = np.minimum(np.hypot(x, y), 1)
            z = base + h * (1 - q ** 2.2) ** .75 * R.uniform(.86, 1.04) + .05 + .05 * np.sin(t * 17 + i) + R.uniform(-.02, .06)
            put(tube(np.c_[cx + x * rx, cy + y * ry, z], w, mix(c0, c1, np.array([R.random() * .7])), o.get('m', 'wet'), fl, 8), (0, 0, 0), (0, 0, 0), 1, R.uniform(.9, 1.06))
        k = s.inside(s.hm.X, s.hm.Y, rx, ry, cx, cy) < 1
        s.hm.H = np.where(k, s.hm.H + h * .18 + .08, s.hm.H)

    def op_crust(s, c, o={}):
        """Baked top that fills the whole dish: melted cheese, breadcrumbs, mash."""
        L, off = o.get('level', s.v.level), R.random() * 30
        c0, c1, am = hx(c), hx(o.get('c2', '9c5a1c')), o.get('amp', .06)
        rad = s.v.R - .01

        def fn(u, w):
            x, y = s.v.xy(w * rad, u * TAU)
            g = nz(x + off, y, 2, 2.4, 3)
            z = L + am * g + o.get('dome', .06) * (1 - w ** 2)
            if o.get('ridge'):
                z = z + o['ridge'] * np.sin(y * 15 + .5 * np.sin(x * 4))
                g = g + .5 * np.sin(y * 15 + .5 * np.sin(x * 4))
            return (x, y, z), mix(c0, c1, np.clip(g * .75 + .12 + .5 * np.maximum(0, w - .88) / .12, 0, .95))
        put(grid(fn, 240, 110, o.get('m', 'gloss'), cu=True))
        k = s.v.rad(s.hm.X, s.hm.Y) < rad
        s.hm.H[k] = np.maximum(s.hm.H[k], L + .06)

    def op_flat(s, o={}):
        """Pide, pizza, tart, lahmacun: a base, a rim and a topping colour."""
        cx, cy, rx, ry = s.region(dict({'k': .98}, **o))
        c, d, tc = hx(o.get('c', 'e6b86c')), hx(o.get('d', 'a8651f')), o.get('top')
        off, h, rim, rw = R.random() * 30, o.get('h', .1), o.get('rim', .12), o.get('rw', .88)
        base = float(np.max(s.hm.at([cx, cx + rx * .7, cx - rx * .7], [cy, cy, cy])))
        if o.get('boat'):
            t = np.linspace(-1, 1, 60)
            f = 1 - np.abs(t) ** 2.6
            B = np.r_[np.c_[t * rx, -ry * f], np.c_[t[::-1] * rx, ry * f][1:-1]]
        elif o.get('square'):
            B = core.oval(rx, ry, 150, 7)
        else:
            B = core.oval(rx, ry, 150, wob=.035)
        B = core.outline(B, 170, 1)
        t0, t1 = (hx(tc), hx(o.get('top2', tc))) if tc else (c, d)
        cut = o.get('cut', 0)

        def top(b, x, y):
            e = mix(c, d, nz(x + off, y, 0, 3, 3) * .6 + .25)
            q = mix(t0, t1, np.clip(nz(x + off, y, 5, o.get('f', 3.), 3) * 1.4 + .35, 0, 1)) if tc else e
            q = np.where((b > rw)[:, None], e, q)
            if cut:
                a = np.arctan2(y, x)
                q = mix(q, d * .4, (np.abs(np.sin(a * cut / 2)) * np.hypot(x, y) < .022) * .8)
            return q
        zf = lambda b, x, y: rim * np.exp(-((b - (rw + 1) / 2) / ((1 - rw) * .42)) ** 2) + .02 * nz(x * 5 + off, y * 5)
        put(slab(B, h, top, lambda q, a: mix(c, d, nz(a * 40, q * 3) * .5 + .45), o.get('m', 'crust'), 0, .4, .02, 46, zf=zf), (cx, cy, base - .02))
        k = ((s.hm.X - cx) / rx) ** 2 + ((s.hm.Y - cy) / ry) ** 2
        s.hm.H = np.where(k < (rw ** 2 if not o.get('boat') else .5), base + h, np.where(k < 1, np.maximum(s.hm.H, base + h * .6), s.hm.H))

    def op_shreds(s, c, o={}):
        """Künefe and kadayıf: fine threads pressed into a disc."""
        cx, cy, rx, ry = s.region(dict({'k': .9}, **o))
        base, h = float(s.hm.at(cx, cy)), o.get('h', .28)
        c0, c1 = hx(c), hx(o.get('c2', '9a4f12'))
        put(slab(core.oval(rx, ry, 150, wob=.02), h, lambda b, x, y: mix(c0, c1, nz(x, y, 0, 3, 3) * .6 + .4), lambda q, a: mix(c0, c1, nz(a * 90, q * 9) * .7 + .4), 'syrup', .02, .5, .03), (cx, cy, base))
        for x, y in s.draw(cx, cy, rx * .95, ry * .95, o.get('n', 900)):
            a, L = R.random() * TAU, R.uniform(.12, .3)
            t = np.linspace(-1, 1, 6)
            put(tube(np.c_[x + L * t * math.cos(a), y + L * t * math.sin(a), base + h + .025 + .03 * (1 - t * t)], .014, mix(c0 * 1.1, c1, np.array([R.random()])), 'syrup', n=5))
        k = ((s.hm.X - cx) / rx) ** 2 + ((s.hm.Y - cy) / ry) ** 2 < 1
        s.hm.H[k] = base + h + .05

    def op_smallbowl(s, x, y, c, o={}):
        """Little bowl of sauce or yoghurt beside the food."""
        k = o.get('k', .36)
        z = float(np.max(s.hm.at([x, x + .4, x - .4], [y, y, y]))) if not o.get('table') else 0.
        vessels.lathe(vessels.BOWL, vessels.glaze(o.get('glaze', 'white'), lambda r, q: (r > 1.93) & (q > 1.)), 'cer', at=(x, y, z), k=k)
        c0 = hx(c)
        put(grid(lambda u, w: ((x + 1.8 * k * w * np.cos(u * TAU), y + 1.8 * k * w * np.sin(u * TAU), z + 1.0 * k + .02 * np.sin(w * 9 - u * TAU)), mix(c0, c0 * .85, nz(u * 3, w * 4))), 60, 24, o.get('m', 'dairy'), cu=True))
        for q, n in o.get('top', {}).items():
            for _ in range(n):
                a, r = R.random() * TAU, 1.4 * k * math.sqrt(R.random())
                put(get(q), (x + r * math.cos(a), y + r * math.sin(a), z + 1.0 * k + .02), (0, 0, R.random() * 6))
        q = np.hypot(s.hm.X - x, s.hm.Y - y) < 2 * k
        s.hm.H[q] = z + 1.2 * k

    def op_quenelle(s, c, at, o={}):
        """Spoonful of yoghurt, cream or mash on top."""
        for x, y, k in at:
            z = float(s.hm.at(x, y))
            c0 = hx(c)
            q = blob((.36 * k, .33 * k, .17 * k), lambda a, b, d: shade(np.broadcast_to(c0, (len(a), 3)), 1 + .06 * np.sin(np.arctan2(b, a) * 2 + d * 6)), o.get('m', 'dairy'), .16, 1.8, 36, 22, speck=.05)
            put(q, (x, y, z + .08 * k))
            s.hm.cover(x, y, .33 * k, .3 * k, 0, z + .08 * k, .17 * k)

    def op_wall(s, layers, o={}):
        """Layers seen through a glass; the topmost colour also closes the glass."""
        v = s.v
        r, h = np.linspace(0, 1.4, 200), None
        zs = np.linspace(.2, o.get('level', 2.05), 40)
        prof = np.interp(zs, [.2, .3, 2.3], [.74, .84, 1.12]) - .015
        e = np.cumsum([q[0] for q in layers]) / sum(q[0] for q in layers)
        cols = np.array([hx(q[1]) for q in layers])
        off = R.random() * 20

        def fn(u, w):
            i = np.round(w * 39).astype(int)
            a = u * TAU
            j = np.clip(np.searchsorted(e, np.clip(w + .02 * nz(np.cos(a) * 3 + off, np.sin(a) * 3), 0, .999), side='right'), 0, len(cols) - 1)
            return (prof[i] * np.cos(a), prof[i] * np.sin(a), zs[i]), shade(cols[j], 1 + .15 * nz(np.cos(a) * 4, np.sin(a) * 4, w * 9))
        put(grid(fn, 90, 40, 'dairy', cu=True))
        L, rad = zs[-1], prof[-1]
        c0 = hx(o.get('top', layers[-1][1]))
        put(grid(lambda u, w: ((w * rad * np.cos(u * TAU), w * rad * np.sin(u * TAU), L + o.get('dome', .06) * (1 - w ** 2) + .015 * nz(w * 5 * np.cos(u * TAU), w * 5 * np.sin(u * TAU))), mix(c0, c0 * .85, nz(w * 3 * np.cos(u * TAU), w * 3 * np.sin(u * TAU)) * .6 + .2)), 90, 40, o.get('m', 'dairy'), cu=True))
        k = np.hypot(s.hm.X, s.hm.Y) < rad
        s.hm.H[k] = L + o.get('dome', .06) * .7
