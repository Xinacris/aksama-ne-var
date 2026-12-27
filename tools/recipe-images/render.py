"""Renders specs in one process: python render.py specs.json out_dir [resolution samples]. Prints one line per picture."""
import json
import os
import sys
import time
import traceback
import zlib

import core
import engine

CAM = {'bowl': dict(tgt=(0, -.12, .45), dist=9.9), 'glass': dict(tgt=(0, 0, 1.0), dist=9.6), 'cup': dict(tgt=(0, 0, .5), dist=7.4),
       'pan': dict(tgt=(.45, 0, .3), dist=11.6), 'dish': dict(tgt=(0, -.05, .4), dist=11.3), 'board': dict(tgt=(0, -.05, .3), dist=10.6)}


def seed_of(spec):
    return zlib.crc32((spec['slug'] + str(spec.get('salt', ''))).encode())


def render(spec, out, res=1000, spp=64):
    core.start(seed_of(spec))
    engine.Dish(spec)
    cam = dict(dict(tgt=(0, -.05, .35), dist=10.2), **CAM.get(spec['vessel'], {}))
    cam.update(spec.get('cam', {}))
    core.light_and_shoot(out, cam['tgt'], cam['dist'], 62, res, spp)


def attempt(s, d, res, spp):
    t = time.time()
    try:
        tmp = os.path.join(d, s['slug'] + '.part.png')
        render(s, tmp, res, spp)
        os.replace(tmp, os.path.join(d, s['slug'] + '.png'))
        print('RENDERED', s['slug'], round(time.time() - t, 1), flush=True)
    except Exception:
        print('FAILED', s['slug'], traceback.format_exc().replace('\n', ' | ')[-700:], flush=True)


if __name__ == '__main__':
    if sys.argv[1] == '--serve':            # one spec per line on stdin, used by batch.py
        for line in sys.stdin:
            attempt(json.loads(line), sys.argv[2], 1000, 64)
    else:
        res, spp = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1000, 64)
        for s in json.load(open(sys.argv[1])):
            attempt(s, sys.argv[2], res, spp)
