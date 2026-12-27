"""The owner's local page with every picture: python preview.py catalog.json → ~/aksama-gorsel/onizleme/index.html"""
import html
import json
import os
import sys

import specs

HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = {'soup': 'Çorba', 'pilaf': 'Pilav ve tane', 'pasta': 'Makarna', 'plate': 'Tabakta parça', 'stew': 'Sulu yemek', 'heap': 'Salata, sote, kızartma yığını', 'stack': 'Sıra ya da yığın', 'eggs': 'Yumurta', 'dip': 'Ezme', 'bake': 'Fırın kabında', 'flat': 'Pide, pizza, ekmek', 'pudding': 'Kâsede tatlı'}


def main():
    root = os.path.expanduser(sys.argv[2] if len(sys.argv) > 2 else '~/aksama-gorsel')
    cat = json.load(open(os.path.expanduser(sys.argv[1])))
    made, _ = specs.build(sys.argv[1])
    t = {s['slug']: s['template'] for s in made}
    weak = dict(l.strip().split(' ', 1) for l in open(os.path.join(HERE, 'weak.txt')) if l.strip() and l[0] != '#')
    rows, missing, size = [], [], [0, 0]
    for r in cat:
        s = r['slug']
        p = [os.path.join(root, 'out', f'{s}-{z}.webp') for z in (800, 400)]
        if not all(map(os.path.exists, p)):
            missing.append(r['title']['tr'])
            continue
        size = [a + os.path.getsize(b) for a, b in zip(size, p)]
        rows.append((s not in weak, r['title']['tr'], s, t.get(s, '?'), weak.get(s, '')))
    rows.sort(key=lambda q: (q[0], q[3], q[1]))
    count = {}
    for q in rows:
        count[q[3]] = count.get(q[3], 0) + 1
    opts = ''.join(f'<option value="{k}">{html.escape(NAMES.get(k, k))} ({n})</option>' for k, n in sorted(count.items(), key=lambda q: -q[1]))
    cards = '\n'.join(f'<a class="c{"" if ok else " w"}" data-t="{tp}" data-n="{html.escape(name.lower() + " " + s, True)}" href="../out/{s}-800.webp" target="_blank"><img loading="lazy" width="400" height="400" src="../out/{s}-400.webp" alt=""><b>{html.escape(name)}</b><small>{html.escape(why) or tp}</small></a>' for ok, name, s, tp, why in rows)
    page = f'''<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarif görselleri önizleme</title>
<style>
body{{margin:0;background:#f4ebdd;color:#2b211a;font:16px/1.4 system-ui,sans-serif}}
header{{position:sticky;top:0;background:#f4ebdde8;backdrop-filter:blur(8px);padding:14px 20px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;z-index:1;border-bottom:1px solid #dccdb4}}
h1{{font-size:20px;margin:0}} p{{margin:0;color:#6d5a45}}
select,input[type=search]{{font:inherit;padding:9px 12px;border-radius:12px;border:1px solid #cdbb9d;background:#fffaf1;color:inherit}}
label{{display:flex;gap:6px;align-items:center}}
main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px;padding:20px}}
.c{{background:#fffaf1;border:1px solid #dccdb4;border-radius:18px;overflow:hidden;color:inherit;text-decoration:none;display:flex;flex-direction:column;padding-bottom:10px}}
.c img{{width:100%;height:auto;display:block}} .c b{{padding:10px 14px 0}} .c small{{padding:0 14px;color:#6d5a45}}
.w{{border:3px solid #b5361f}} .w small{{color:#b5361f;font-weight:600}} [hidden]{{display:none!important}}
</style>
<header><h1>Tarif görselleri</h1><p>{len(rows)} görsel · {len(weak)} zayıf (önde, kırmızı çerçeveli) · {len(missing)} eksik · 800 px {size[0] / 1e6:.1f} MB, 400 px {size[1] / 1e6:.1f} MB</p>
<select id="t" aria-label="Şablon"><option value="">Bütün şablonlar</option>{opts}</select><input id="q" type="search" placeholder="Tarif ara" aria-label="Tarif ara"><label><input id="w" type="checkbox">Yalnız zayıflar</label><p id="n"></p></header>
{"<p style='padding:20px'>Görseli olmayanlar: " + html.escape(", ".join(missing)) + "</p>" if missing else ""}
<main>{cards}</main>
<script>
const c=[...document.querySelectorAll('.c')],e=i=>document.getElementById(i);
function f(){{let n=0;const q=e('q').value.toLocaleLowerCase('tr');for(const x of c){{const s=(!e('t').value||x.dataset.t===e('t').value)&&(!q||x.dataset.n.includes(q))&&(!e('w').checked||x.classList.contains('w'));x.hidden=!s;n+=s}}e('n').textContent=n+' gösteriliyor'}}
for(const i of['t','q','w'])e(i).addEventListener('input',f);f()
</script></html>'''
    d = os.path.join(root, 'onizleme')
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w').write(page)
    print(f'{len(rows)} pictures, {len(count)} templates, {len(weak)} weak, {len(missing)} missing; 800 px {size[0] / 1e6:.1f} MB, 400 px {size[1] / 1e6:.1f} MB, together {sum(size) / 1e6:.1f} MB → {d}/index.html')


if __name__ == '__main__':
    main()
