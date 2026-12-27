"""Scene, materials, mesh helpers and the height map every dish is stacked on.

Units: one unit is about 4.5 cm on the table (a soup bowl has radius 2)."""
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

R = random.Random(0)
TAU = 2 * math.pi
_T = np.random.RandomState(7).rand(32, 32, 32) * 2 - 1
M = {}
S = None


def hx(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return np.array([x / 12.92 if x < .04 else ((x + .055) / 1.055) ** 2.4 for x in c])


def nz(x, y, z=0., s=1., o=2):
    """Smooth value noise in about -1..1, for whole arrays."""
    x, y, z = np.broadcast_arrays(np.asarray(x, float) * s, np.asarray(y, float) * s, np.asarray(z, float) * s)
    out, amp = 0, 1.
    for k in range(o):
        p = [q * 2 ** k + 13.7 * k + 100 for q in (x, y, z)]
        i = [np.floor(q).astype(int) for q in p]
        f = [q - j for q, j in zip(p, i)]
        f = [t * t * (3 - 2 * t) for t in f]
        v = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
                    v = v + w * _T[(i[0] + a) % 32, (i[1] + b) % 32, (i[2] + c) % 32]
        out = out + v * amp
        amp *= .5
    return out * 1.3


def mix(a, b, t):
    t = np.clip(np.asarray(t, float), 0, 1)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def shade(c, k):
    return np.asarray(c) * np.clip(np.asarray(k, float), 0, 3)[..., None]


def _mat(name, rough=.5, coat=0., sss=0., metal=0., trans=0., bump=0., bs=14):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    n = t.nodes
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    a = n.new('ShaderNodeVertexColor')
    a.layer_name = 'C'
    o = n.new('ShaderNodeObjectInfo')
    x = n.new('ShaderNodeVectorMath')
    x.operation = 'MULTIPLY'
    t.links.new(a.outputs[0], x.inputs[0])
    t.links.new(o.outputs['Color'], x.inputs[1])
    t.links.new(x.outputs[0], b.inputs['Base Color'])
    for k, v in (('Roughness', rough), ('Coat Weight', coat), ('Subsurface Weight', sss),
                 ('Subsurface Scale', .08), ('Metallic', metal), ('Transmission Weight', trans), ('Coat Roughness', .2 if name in ('wet', 'gloss', 'syrup') else .03)):
        b.inputs[k].default_value = v
    if bump:
        q = n.new('ShaderNodeTexNoise')
        q.inputs['Scale'].default_value = bs
        u = n.new('ShaderNodeBump')
        u.inputs['Strength'].default_value = bump
        u.inputs['Distance'].default_value = .05
        g = n.new('ShaderNodeNewGeometry')
        t.links.new(g.outputs['Position'], q.inputs['Vector'])
        t.links.new(q.outputs[0], u.inputs['Height'])
        t.links.new(u.outputs[0], b.inputs['Normal'])
    M[name] = m


CLEARERS = []


def start(seed):
    global S
    R.seed(seed)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    M.clear()
    for c in CLEARERS:
        c.clear()
    _mat('cer', .3, .3)
    _mat('matte', .9)
    _mat('wet', .34, .4, .15)
    _mat('gloss', .32, .6)
    _mat('meat', .5, .25, bump=.35)
    _mat('leaf', .5, .1)
    _mat('soup', .35, .25, .2)
    _mat('dairy', .45, .1, .25)
    _mat('crust', .7, .05, bump=.5, bs=9)
    _mat('syrup', .3, .7, bump=.4, bs=11)
    _mat('metal', .35, 0, metal=.85)
    _mat('iron', .55, .15)
    _mat('glass', .06, 0, trans=1.)
    _mat('wood', .65, .05)
    ground = hx('f3e3c6')
    put(mesh([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], ground, 'matte'))


def mesh(v, f, c, m, smooth=True):
    v = np.asarray(v, float)
    me = bpy.data.meshes.new('m')
    me.from_pydata(v.tolist(), [], f)
    a = me.color_attributes.new('C', 'FLOAT_COLOR', 'POINT')
    c = np.clip(np.broadcast_to(np.asarray(c, float), (len(v), 3)), 0, 1)
    a.data.foreach_set('color', np.c_[c, np.ones(len(v))].astype('f4').ravel())
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.materials.append(M[m])
    return me


_faces = {}


def grid(fn, nu, nv, m, cu=False, cv=False):
    """fn(U, W) -> (x, y, z), colours; U and W run 0..1 over the whole grid."""
    U, W = np.meshgrid(np.arange(nu) / (nu if cu else nu - 1), np.arange(nv) / (nv if cv else nv - 1), indexing='ij')
    U, W = U.ravel(), W.ravel()
    (x, y, z), c = fn(U, W)
    v = np.stack(np.broadcast_arrays(x + U * 0, y + U * 0, z + U * 0), 1)
    k = (nu, nv, cu, cv)
    if k not in _faces:
        _faces[k] = [(i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv)
                     for i in range(nu if cu else nu - 1) for j in range(nv if cv else nv - 1)]
    return mesh(v, _faces[k], c, m)


def put(me, loc=(0, 0, 0), rot=(0, 0, 0), s=1., tint=1.):
    """Place a mesh, or the list of meshes one piece is made of. rot is an Euler tuple or a matrix."""
    out = []
    if np.ndim(tint) == 0:
        tint = (tint,) * 3
    if np.ndim(s) == 0:
        s = (s,) * 3
    mr = rot if isinstance(rot, Matrix) else Euler(rot).to_matrix()
    mw = Matrix.Translation(Vector([float(q) for q in loc])) @ mr.to_4x4() @ Matrix.Diagonal((*s, 1))
    for q in me if isinstance(me, (list, tuple)) else [me]:
        o = bpy.data.objects.new('o', q)
        o.matrix_world = mw
        o.color = (*tint, 1)
        S.collection.objects.link(o)
        out.append(o)
    return out


# ---------------------------------------------------------------- basic shapes

def blob(r, col, m, amp=.1, fs=2., nu=20, nv=13, e=1., speck=.25):
    """Ellipsoid (e=1) to rounded box (e=.35) with an uneven surface."""
    off = R.random() * 50
    pw = lambda q: np.sign(q) * np.abs(q) ** e

    def fn(u, w):
        a, b = u * TAU, w * math.pi
        x, y, z = pw(np.sin(b)) * pw(np.cos(a)), pw(np.sin(b)) * pw(np.sin(a)), pw(np.cos(b))
        k = 1 + amp * nz(x + off, y, z, fs)
        c = col(x, y, z) if callable(col) else col
        return (x * r[0] * k, y * r[1] * k, z * r[2] * k), shade(c, 1 + speck * nz(x + off, y, z, 3))
    return grid(fn, nu, nv, m, cu=True)


def tube(pts, rad, col, m, flat=1., n=9, ring=False):
    P = np.asarray(pts, float)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    s = np.cross(t, (0, 0, 1.))
    s /= np.linalg.norm(s, axis=1)[:, None] + 1e-6
    up = np.cross(s, t)
    N = len(P)

    def fn(u, w):
        i = np.round(u * (N - 1)).astype(int)
        a = w * TAU
        r = rad(u) if callable(rad) else rad
        if not ring:
            r = r * np.minimum(1, np.minimum(u, 1 - u) * (N - 1) * .8 + .15)
        q = P[i] + s[i] * (r * np.cos(a))[:, None] + up[i] * (r * np.sin(a) * flat)[:, None]
        return (q[:, 0], q[:, 1], q[:, 2]), (col(u, a) if callable(col) else col)
    return grid(fn, N, n, m, cv=True)


def ax(L, r, col, m, flat=1., bend=0., amp=.04, nu=40, nv=28, seed=None):
    """Body along x: r(t) is its radius from end to end, col(t, a) its colour (a=0 is the top)."""
    off = R.random() * 50 if seed is None else seed

    def fn(u, w):
        a = w * TAU
        k = r(u) * (1 + amp * nz(u * 5 + off, np.cos(a), np.sin(a), 1.4))
        k = np.where((u < 1e-6) | (u > 1 - 1e-6), 0, k)          # close both ends
        return ((u - .5) * L, k * np.sin(a) + bend * (1 - (2 * u - 1) ** 2), k * np.cos(a) * flat), (col(u, a) if callable(col) else col)
    return grid(fn, nu, nv, m, cv=True)


def cap(p=2.6, k=0.):
    """Radius profile with rounded ends."""
    return lambda t: np.maximum(0, 1 - np.abs(2 * t - 1) ** p) ** .5 * (1 + k * (2 * t - 1))


def outline(pts, n=96, smooth=2):
    P = np.asarray(pts, float)
    Q = np.r_[P, P[:1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    s = np.arange(n) / n * d[-1]
    B = np.c_[np.interp(s, d, Q[:, 0]), np.interp(s, d, Q[:, 1])]
    for _ in range(smooth):
        B = (np.roll(B, 1, 0) + 2 * B + np.roll(B, -1, 0)) / 4
    return B


def oval(rx, ry, n=96, p=2., wob=0.):
    a = np.arange(n) / n * TAU
    f = (np.abs(np.cos(a)) ** p + np.abs(np.sin(a)) ** p) ** (-1 / p)
    f = f * (1 + wob * nz(np.cos(a) * 1.5 + R.random() * 40, np.sin(a) * 1.5))
    return np.c_[rx * f * np.cos(a), ry * f * np.sin(a)]


def slab(B, h, top, side=None, m='crust', dome=0., bev=.12, amp=.0, nb=22, ns=8, zf=None):
    """Flat thing with outline B and height h. top(b, x, y): b is 0 in the middle, 1 at the edge.
    side(q, s): q is 0 at the bottom, 1 at the top, s runs around. zf(b, x, y) shapes the top."""
    N = len(B)
    off = R.random() * 50
    rows = nb + ns + 2

    def fn(u, w):
        i = np.round(u * N).astype(int) % N
        j = np.round(w * (rows - 1)).astype(int)
        b = np.minimum(j / (nb - 1), 1)
        sd = np.clip((j - nb + 1) / ns, 0, 1)
        k = np.where(j < nb, b * (1 - bev * .25), 1 - bev * .25 * (1 - np.minimum(sd * 4, 1)))
        k = np.where(j == rows - 1, 0, k)
        x, y = B[i, 0] * k, B[i, 1] * k
        zt = h + dome * (1 - b ** 2.5) + amp * nz(x + off, y, 0, 2.5) - bev * h * np.maximum(0, (b - .9) / .1) ** 2
        if zf is not None:
            zt = zt + zf(b, x, y)
        z = zt * (1 - sd)
        c = np.array(np.broadcast_to(top(b, x, y), (len(u), 3)))
        if side is not None:
            q = j >= nb
            c[q] = np.broadcast_to(side(1 - sd, u), (len(u), 3))[q]
        return (x, y, z), c
    return grid(fn, N, rows, m, cu=True)


def disc(r, h, col, side, m='wet', n=36, wob=.05):
    """Vegetable slice, centred on the origin. col(b, a) paints the cut face."""
    me = slab(oval(r, r, n, wob=wob), 2 * h, lambda b, x, y: col(b, np.arctan2(y, x) % TAU),
              lambda q, s: side, m, nb=12, ns=2, bev=.3)
    shift(me, -h)
    return me


def shift(me, dz, dx=0., dy=0.):
    v = np.empty(len(me.vertices) * 3, 'f4')
    me.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3) + np.array([dx, dy, dz], 'f4')
    me.vertices.foreach_set('co', v.ravel())
    return me


def turn(me, rot):
    me.transform(Euler(rot).to_matrix().to_4x4())
    return me


# ---------------------------------------------------------------- height map

class Height:
    """What is already on the table, seen from above. Pieces rest on it, so nothing floats."""
    E = 3.75
    N = 250

    def __init__(self, z=0.):
        g = (np.arange(self.N) + .5) / self.N * 2 * self.E - self.E
        self.X, self.Y = np.meshgrid(g, g, indexing='ij')
        self.H = np.full((self.N, self.N), float(z))

    def ij(self, x, y):
        f = lambda q: np.clip(((np.asarray(q) + self.E) / (2 * self.E) * self.N).astype(int), 0, self.N - 1)
        return f(x), f(y)

    def at(self, x, y):
        i, j = self.ij(x, y)
        return self.H[i, j]

    def _foot(self, x, y, rx, ry, rot):
        q = max(rx, ry)
        (i0, j0), (i1, j1) = self.ij(x - q, y - q), self.ij(x + q, y + q)
        sl = np.s_[i0:i1 + 1, j0:j1 + 1]
        dx, dy = self.X[sl] - x, self.Y[sl] - y
        c, s = math.cos(rot), math.sin(rot)
        d = ((dx * c + dy * s) / rx) ** 2 + ((dy * c - dx * s) / ry) ** 2
        return sl, dx, dy, d

    def rest(self, x, y, rx, ry, rot, tilt):
        sl, dx, dy, d = self._foot(x, y, rx, ry, rot)
        k = d < 1
        h = self.H[sl][k]
        if len(h) < 4:
            return float(self.at(x, y)), 0., 0.
        A = np.c_[np.ones(len(h)), dx[k], dy[k]]
        a, b, c = np.linalg.lstsq(A, h, rcond=None)[0]
        b, c = np.clip(b * tilt, -.8, .8), np.clip(c * tilt, -.8, .8)
        res = h - (b * dx[k] + c * dy[k])
        return float(np.percentile(res, 82)), float(b), float(c)

    def cover(self, x, y, rx, ry, rot, zc, rz, b=0., c=0., p=.5):
        sl, dx, dy, d = self._foot(x, y, rx, ry, rot)
        t = zc + b * dx + c * dy + rz * np.maximum(0, 1 - d) ** p
        self.H[sl] = np.where(d < 1, np.maximum(self.H[sl], t), self.H[sl])

    def smooth(self, k=6):
        h = self.H.copy()
        for _ in range(k):
            h = (h + np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1)) / 5
        return h


def aligned(b, c, rz):
    """Rotation: spin rz, then lean the piece so that it follows the slope (b, c)."""
    n = Vector((-b, -c, 1)).normalized()
    return Vector((0, 0, 1)).rotation_difference(n).to_matrix() @ Matrix.Rotation(rz, 3, 'Z')


# ---------------------------------------------------------------- light, camera, render

def light_and_shoot(out, tgt=(0, -.1, .45), dist=11., lens=62, res=1000, spp=64):
    cam = bpy.data.cameras.new('c')
    cam.lens = lens
    co = bpy.data.objects.new('c', cam)
    S.collection.objects.link(co)
    S.camera = co
    el = math.radians(52)
    t = Vector(tgt)
    co.location = t + Vector((0, -math.cos(el), math.sin(el))) * dist
    co.rotation_euler = (t - co.location).to_track_quat('-Z', 'Y').to_euler()

    def area(loc, size, e, col):
        li = bpy.data.lights.new('l', 'AREA')
        li.size, li.energy, li.color = size, e, col
        o = bpy.data.objects.new('l', li)
        o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        S.collection.objects.link(o)
    area((-11, 8.2, 13), 4.6, 2350, (1, .93, .82))
    area((6, -3, 6), 6, 170, (.85, .92, 1))
    w = bpy.data.worlds.new('w')
    S.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (1, .95, .88, 1)
    bg.inputs[1].default_value = .5
    S.render.engine = 'CYCLES'
    use_gpu()
    c = S.cycles
    c.samples = spp
    c.use_adaptive_sampling = False
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_use_gpu = True
    c.max_bounces = 6
    S.render.resolution_x = S.render.resolution_y = res
    S.view_settings.view_transform = 'Standard'
    S.render.filepath = out
    bpy.ops.render.render(write_still=True)


def use_gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            p.compute_device_type = kind
            p.get_devices()
        except TypeError:
            continue
        hit = [d for d in p.devices if d.type == kind]
        if hit:
            for d in p.devices:
                d.use = d.type == kind
            S.cycles.device = 'GPU'
            return kind
    S.cycles.device = 'CPU'
    return 'CPU'
