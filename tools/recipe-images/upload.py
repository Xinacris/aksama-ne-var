"""Puts the finished pictures into a public bucket of the app's own Supabase Storage.

    python upload.py ~/aksama-gorsel/out                  # dry run: checks the files, says what it would do, no network at all
    SUPABASE_URL=… SUPABASE_SERVICE_KEY=… python upload.py ~/aksama-gorsel/out --confirm

Only after the owner has seen the pictures and said yes. It creates the bucket when it is missing, never
deletes or overwrites: a file already there with the same size is skipped, one with another size stops the
run (new pictures go to a new folder: --folder v2). So it can be run again after an interruption.
"""
import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

BUCKET = 'catalog-images'
YEAR = 'max-age=31536000'


def local(folder):
    """Pairs that are complete, and what is wrong with the rest."""
    files, bad = {}, []
    for f in sorted(os.listdir(folder)):
        p = os.path.join(folder, f)
        m = re.fullmatch(r'([a-z0-9-]+)-(400|800)\.webp', f)
        if not m:
            bad.append(f'{f}: not a picture name')
            continue
        head = open(p, 'rb').read(12)
        if head[:4] != b'RIFF' or head[8:] != b'WEBP':
            bad.append(f'{f}: not a WebP file')
        elif os.path.getsize(p) > 400_000:
            bad.append(f'{f}: {os.path.getsize(p)} bytes is too large')
        else:
            files.setdefault(m[1], {})[m[2]] = p
    bad += [f'{s}: only one of its two sizes' for s, q in files.items() if len(q) < 2]
    return files, bad


class Storage:
    def __init__(self, url, key):
        self.url, self.key = url.rstrip('/') + '/storage/v1', key

    def call(self, method, path, body=None, headers=None):
        h = {'Authorization': f'Bearer {self.key}', 'apikey': self.key, **(headers or {})}
        if isinstance(body, (dict, list)):
            body, h['Content-Type'] = json.dumps(body).encode(), 'application/json'
        q = urllib.request.Request(self.url + path, data=body, method=method, headers=h)
        with urllib.request.urlopen(q, timeout=60) as r:
            return json.loads(r.read() or b'null')

    def bucket(self):
        for b in self.call('GET', '/bucket'):
            if b['id'] == BUCKET:
                if not b['public']:
                    sys.exit(f'The bucket {BUCKET} exists but is not public. Stopped, nothing changed.')
                return False
        self.call('POST', '/bucket', {'id': BUCKET, 'name': BUCKET, 'public': True, 'file_size_limit': 400_000, 'allowed_mime_types': ['image/webp']})
        return True

    def sizes(self, folder):
        out, at = {}, 0
        while True:
            page = self.call('POST', f'/object/list/{BUCKET}', {'prefix': folder, 'limit': 1000, 'offset': at, 'sortBy': {'column': 'name', 'order': 'asc'}})
            out.update({f['name']: (f.get('metadata') or {}).get('size') for f in page})
            at += len(page)
            if len(page) < 1000:
                return out

    def put(self, folder, p):
        self.call('POST', f'/object/{BUCKET}/{folder}/{os.path.basename(p)}', open(p, 'rb').read(), {'Content-Type': 'image/webp', 'Cache-Control': YEAR, 'x-upsert': 'false'})


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('out')
    a.add_argument('--folder', default='v1')
    a.add_argument('--confirm', action='store_true', help='really upload')
    a = a.parse_args()
    files, bad = local(os.path.expanduser(a.out))
    paths = [p for q in files.values() for p in q.values()]
    size = sum(map(os.path.getsize, paths))
    print(f'{len(files)} recipes, {len(paths)} files, {size / 1e6:.1f} MB → bucket "{BUCKET}" (public), folder {a.folder}/')
    for b in bad[:20]:
        print('  PROBLEM', b)
    if bad:
        sys.exit(f'{len(bad)} problems. Stopped.')
    if not a.confirm:
        print('DRY RUN: nothing was sent and no connection was opened. Base address for the app afterwards:')
        print(f'  <SUPABASE_URL>/storage/v1/object/public/{BUCKET}/{a.folder}')
        return
    url, key = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_KEY')
    if not url or not key:
        sys.exit('SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in the environment.')
    st = Storage(url, key)
    print('bucket created' if st.bucket() else 'bucket is already there')
    there = st.sizes(a.folder)
    other = [p for p in paths if there.get(os.path.basename(p)) not in (None, os.path.getsize(p))]
    if other:
        sys.exit(f'{len(other)} files are there with other contents, e.g. {os.path.basename(other[0])}. Nothing overwritten; use a new --folder.')
    todo = [p for p in paths if os.path.basename(p) not in there]
    print(f'{len(paths) - len(todo)} already there, {len(todo)} to send')
    failed = []

    def one(p):
        try:
            st.put(a.folder, p)
        except (urllib.error.URLError, OSError) as e:
            failed.append(f'{os.path.basename(p)}: {e}')
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(one, todo))
    print(f'sent {len(todo) - len(failed)}, failed {len(failed)}')
    for f in failed[:20]:
        print('  FAILED', f)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
