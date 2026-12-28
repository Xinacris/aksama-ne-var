# Recipe pictures

Every catalog recipe has its own painted-looking picture, drawn by code: Blender models the dish, a brush-stroke filter paints over it. No image AI, no paid service, no photos, models or textures from outside. Code: `tools/recipe-images/`. Pictures, masters and the virtual environment live outside the repo in `~/aksama-gorsel/`; **no picture file is ever committed**.

## What the app does

| | |
|---|---|
| Files | `<recipe-id>-400.webp` (lists and cards) and `<recipe-id>-800.webp` (top of a recipe) |
| Where from | One public base address, read at build time: `NEXT_PUBLIC_RECIPE_IMAGE_BASE` (web), `EXPO_PUBLIC_RECIPE_IMAGE_BASE` (phone). **Unset = no picture is requested and every screen is as before** |
| Which recipes | Catalog recipes only (`catalogId`, no `householdId`). A household's own, imported and edited recipes keep their look. Logic: `packages/core/src/domain/recipeImage.ts` |
| Web | `components/ui/RecipePicture.tsx`, a plain `<img>` laid over the striped box that was always there. Not `next/image`: the files are already in their sizes, and the optimizer would keep second copies on the server's disk |
| Phone | `components/RecipePicture.tsx`, React Native's own `Image` with `cache: "force-cache"` (kept on disk, shown offline). No new package |
| Missing, slow, offline | The box keeps its size and its old look until the picture has fully arrived; after an error it stays that way. On the phone's recipe page and tonight's card, where there was no box before, the place is kept while loading and disappears if the picture can't be had |
| Alt text | The recipe's name in the current language |

New pictures always go to a **new folder** (`v1` → `v2`) and the base address changes with it: files are cached for a year and by phones without asking again.

## Making pictures

```bash
cd tools/recipe-images
PY=~/aksama-gorsel/venv/bin/python        # Python 3.13: bpy==5.3.1 numpy opencv-python-headless pillow jsonschema
$PY specs.py catalog.json specs.json       # compile and check all specs, draws nothing
$PY batch.py catalog.json --render 1 --paint 11            # everything that isn't up to date; run it again to resume
$PY batch.py catalog.json --only karniyarik manti
$PY preview.py catalog.json                # ~/aksama-gorsel/onizleme/index.html
$PY upload.py ~/aksama-gorsel/out          # dry run; --confirm really sends
```

`catalog.json` is all recipes of `packages/core/data/recipes/<cuisine>/*.json` in one list.

1. **`plan/*.txt`**: one line per recipe, e.g. `mercimek-corbasi soup c=e08a2c sw=c4300f g=teal`: template, vessel, colours, pieces with their share, garnish.
2. **`templates.py`, `special.py`** turn the line into a JSON spec (`spec.schema.json`). **`specs.py`** checks the schema, that all recipes are planned exactly once, and that every visible piece exists in the recipe's ingredients: each piece says what it needs (`pieces.py`, `items.py`, `more.py`).
3. **`engine.py`** builds the dish in Blender from the spec, **`render.py`** photographs it (1000 px, fixed camera and light), **`paint.py`** is the brush filter the owner approved.
4. **`batch.py`** runs both, seeded by the recipe id, writes one lossless master per recipe and the two WebP files (quality 80), deletes the raw render, retries a failure once. It skips a picture whose spec and versions (`versions.py`) haven't changed.

To change one dish, edit its line. To change a piece for every dish, edit the piece and raise its number in `versions.py`. `weak.txt` lists pictures we aren't happy with and why.

The same spec gives the same arrangement. The graphics card itself may differ by one grey level out of 255 between two runs.

## Hosting (live since 27 December 2026)

The pictures are in the public bucket **`catalog-images`**, folder `v2/` (the first set is kept in `v1/`), of the app's own Supabase Storage. Checked read-only on 27 December 2026: Storage and its disk store (MinIO) run and answer through `aksama-ne-var-db.mustafalieren.tr`; the server has 23 GB free of 48. It holds one copy, needs no new service, and a new web deploy doesn't touch it. The existing bucket `recipe-images` stays for households' own photos: it is private and its access rules belong to that.

Against the alternatives: a persistent volume on the web container needs a change in Coolify and its own upload path; inside the Docker image every deploy would store all pictures again.

How it was done, and how to do it again for a new set (`--folder v3`):

1. `SUPABASE_URL=… SUPABASE_SERVICE_KEY=… $PY upload.py ~/aksama-gorsel/out --confirm` (creates the bucket, never overwrites or deletes, can be run again).
2. Base address `https://aksama-ne-var-db.mustafalieren.tr/storage/v1/object/public/catalog-images/v2`: in Coolify as the build variable `NEXT_PUBLIC_RECIPE_IMAGE_BASE`, on the phone in `apps/mobile/eas.json` as `EXPO_PUBLIC_RECIPE_IMAGE_BASE`.
3. Merge the branch, deploy, look at a recipe.

To take the pictures away again: empty the variable and deploy.
