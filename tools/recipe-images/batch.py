"""Draws, paints and exports every recipe that is not up to date yet.

python batch.py catalog.json [--only slug …] [--root ~/aksama-gorsel] [--render 2] [--paint 8]

root/raw/      1000 px renders, deleted as soon as they are painted
root/master/   one lossless painted picture per recipe
root/out/      <recipe-id>-800.webp and <recipe-id>-400.webp
root/state.json   what each finished picture was made from; root/batch.log   progress and failures"""
import argparse
import hashlib
import json
import os
import queue
import shutil
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

import specs
import versions

HERE = os.path.dirname(os.path.abspath(__file__))
QUALITY = 80


def key(s):
    v = [versions.PIPELINE, versions.TEMPLATES.get(s['template'], 1), versions.VESSELS.get(s['vessel'], 1)]
    v += [f'{n}{versions.PIECES[n]}' for n in sorted(set(specs.pieces_of(s['ops']))) if n in versions.PIECES]
    return hashlib.sha256(json.dumps([s, v], sort_keys=True).encode()).hexdigest()[:20]


def export(master, out, slug):
    im = Image.open(master).convert('RGB')
    kb = []
    for px in (800, 400):
        f = os.path.join(out, f'{slug}-{px}.webp')
        im.resize((px, px), Image.LANCZOS).save(f + '.part', 'WEBP', quality=QUALITY, method=6)
        os.replace(f + '.part', f)
        kb.append(os.path.getsize(f))
    return kb


def main():
    a = argparse.ArgumentParser()
    a.add_argument('catalog')
    a.add_argument('--only', nargs='*')
    a.add_argument('--root', default=os.path.expanduser('~/aksama-gorsel'))
    a.add_argument('--render', type=int, default=2)
    a.add_argument('--paint', type=int, default=8)
    a = a.parse_args()
    raw, master, out = (os.path.join(a.root, q) for q in ('raw', 'master', 'out'))
    for d in (raw, master, out):
        os.makedirs(d, exist_ok=True)
    if shutil.disk_usage(a.root).free < 8e9:
        raise SystemExit('Less than 8 GB free, stopping before the batch.')
    log = open(os.path.join(a.root, 'batch.log'), 'a', buffering=1)

    def say(*q):
        line = time.strftime('%H:%M:%S ') + ' '.join(str(z) for z in q)
        log.write(line + '\n')
        print(line, flush=True)
    done, bad = specs.build(a.catalog, set(a.only or []))
    if bad:
        for slug, e in bad:
            say('INVALID', slug, '; '.join(e))
    skip = {q for q, _ in bad}
    sf = os.path.join(a.root, 'state.json')
    state = json.load(open(sf)) if os.path.exists(sf) else {}
    lock = threading.Lock()

    def save():
        json.dump(state, open(sf + '.part', 'w'), indent=0, sort_keys=True)
        os.replace(sf + '.part', sf)

    def fresh(s):
        q = state.get(s['slug'])
        return q and q['key'] == key(s) and all(os.path.exists(os.path.join(d, f)) for d, f in ((master, s['slug'] + '.png'), (out, s['slug'] + '-800.webp'), (out, s['slug'] + '-400.webp')))
    todo = [s for s in done if s['slug'] not in skip and not fresh(s)]
    say(f'START {len(todo)} to draw, {len(done) - len(todo)} up to date or invalid')
    jobs, tries, failed, t0, count = queue.Queue(), {}, [], time.time(), [0]
    for s in todo:
        jobs.put(s)
    room = threading.Semaphore(a.paint * 3)         # finished renders waiting for paint
    left = threading.Semaphore(0)

    def again(s, why):
        tries[s['slug']] = tries.get(s['slug'], 0) + 1
        say('FAILED', s['slug'], f"try {tries[s['slug']]}", why)
        if tries[s['slug']] < 2:
            jobs.put(s)
        else:
            failed.append(s['slug'])
            left.release()

    def paint(s):
        slug = s['slug']
        try:
            src, dst = os.path.join(raw, slug + '.png'), os.path.join(master, slug + '.png')
            seed = str(int(hashlib.sha256((slug + s.get('salt', '')).encode()).hexdigest()[:8], 16))
            q = subprocess.run([sys.executable, os.path.join(HERE, 'paint.py'), src, dst + '.part.png', seed], capture_output=True, text=True, timeout=300)
            if q.returncode:
                raise RuntimeError(q.stderr[-300:])
            os.replace(dst + '.part.png', dst)
            kb = export(dst, out, slug)
            os.remove(src)
            with lock:
                state[slug] = dict(key=key(s), template=s['template'], b800=kb[0], b400=kb[1])
                save()
                count[0] += 1
                n = count[0]
            el = time.time() - t0
            say('DONE', slug, f'{n}/{len(todo)}', f'{(kb[0] + kb[1]) / 1024:.0f} KB', f'about {el / n * (len(todo) - n) / 60:.0f} min left')
            left.release()
        except Exception as e:
            again(s, repr(e)[:400])
        finally:
            room.release()

    def renderer(pool):
        p = None
        made = 0
        while True:
            s = jobs.get()
            if s is None:
                break
            room.acquire()
            if p is None or p.poll() is not None or made >= 120:     # a fresh process now and then keeps memory low
                if p and p.poll() is None:
                    p.stdin.close()
                    p.wait()
                p = subprocess.Popen([sys.executable, os.path.join(HERE, 'render.py'), '--serve', raw], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
                made = 0
            made += 1
            why = 'the render process died'
            try:
                p.stdin.write(json.dumps(s) + '\n')
                p.stdin.flush()
                for line in p.stdout:
                    if line.startswith(('RENDERED ', 'FAILED ')):
                        why = None if line[0] == 'R' else line.strip()
                        break
            except OSError as e:
                why = repr(e)
            if why:
                room.release()
                again(s, why)
            else:
                pool.submit(paint, s)
        if p and p.poll() is None:
            p.stdin.close()
            p.wait()
    with ThreadPoolExecutor(a.paint) as pool:
        ts = [threading.Thread(target=renderer, args=(pool,)) for _ in range(min(a.render, max(1, len(todo))))]
        for q in ts:
            q.start()
        for _ in todo:
            left.acquire()
        for _ in ts:
            jobs.put(None)
        for q in ts:
            q.join()
    have = [state[s['slug']] for s in done if s['slug'] in state]
    b8, b4 = sum(q['b800'] for q in have), sum(q['b400'] for q in have)
    say(f'END {count[0]} drawn, {len(failed)} failed {failed}, {(time.time() - t0) / 60:.1f} min; pictures {len(have)}: 800 px {b8 / 1e6:.1f} MB, 400 px {b4 / 1e6:.1f} MB, pair on average {(b8 + b4) / max(1, len(have)) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
