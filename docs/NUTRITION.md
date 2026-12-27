# Nutrition values

A recipe page shows approximate values for one serving. They are information, never pressure: no daily targets, tracking, streaks, warnings, red or green, no "light" or "high protein" labels, no sorting or filtering by calories. They are not on swipe cards, in the plan or in cooking mode, and Ayarlar › "Besin değerlerini göster" hides them everywhere.

## How a value is made

`packages/core/src/domain/nutrition.ts` (`nutritionOf`) adds up the ingredients and divides by the recipe's own servings. Catalog, imported, hand-written and owner-added recipes use the same function, on the phone too, without a server. Nothing is stored: a corrected amount corrects the value.

| File in `packages/core` | What it holds |
|---|---|
| `data/nutrition/foods.json` | FDC rows per 100 g. **Generated, never edited** |
| `data/nutrition/map.ts` | pantry key → FDC row (or a composition), piece weights, edible share |
| `data/nutrition/assumptions.ts` | frying oil, and what is eaten when it isn't what the list says |
| `scripts/fdc-extract.ts` | makes `foods.json`; run it after changing an id. No difference in git = every number equals its row |
| `scripts/nutrition-report.ts` | review list: without values, under 50 or over 1,000 kcal, lowest and highest 10 per category; or the recipes named |

```bash
cd packages/core
npx tsx scripts/fdc-extract.ts <SR Legacy csv folder> <Foundation csv folder>
npx tsx scripts/nutrition-report.ts [recipe-id …]
```

### Source

USDA FoodData Central, public domain (CC0), https://fdc.nal.usda.gov/

| Dataset | Used for | SHA-256 of the zip |
|---|---|---|
| Foundation Foods CSV, 2026-04-30 | a food with all seven values there | `70457ee9d9342f43bda2010318c85f04210c689fdeb9cd2da4c513b0e8dbc655` |
| SR Legacy CSV, 2018-04 | everything else | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |
| SR28 (ASCII) | refuse share: bone, peel, shell | `8308fd1d224ef1e5331093748007180da01a7ac713cbac6a1f5bc2a03e1ee70a` |

The Foundation release of 2026-10-29 was left out: its zip lacks `food.csv` and `food_nutrient.csv`. No other recipe or calorie site and not TürKomp: their terms don't allow it.

### Rules

- The row matches the state in the recipe: raw, dry, drained. Raw meat is counted raw; fat that melts out and is poured away is not subtracted, so fatty roasts read high.
- Only what is eaten counts: `edible` for bone, peel and shell. A note such as "kemiksiz" or "kabuğu soyulmuş" makes it the full weight.
- Piece weights (one onion, one slice) are edible grams of a medium piece, from the FDC portion where there is one, otherwise an estimate. Whole fish: about half is eaten (estimate).
- Spoons and glasses use the recipe units (15 ml, 200 ml …) and the FDC density.
- Alcohol: the ingredient on the list is counted, not its substitute, and as if nothing boiled off.
- Ingredients that are optional or "servis için" are not counted and are named on the screen.
- Salt and spices without an amount change nothing and don't block a value. There is no salt value: "to taste" can't be calculated.
- Anything else without an amount or without a known food: no values, and the screen says why. A secondary value (saturated fat, sugar, fibre) is left out when the source lacks it for more than about 15% of the total.
- Shown rounded to 10 kcal and 1 g.

### Frying oil

Oil in the pan isn't oil on the plate. `OIL_UPTAKE` gives the grams taken up by 100 g of raw food:

| Food | g | From |
|---|---|---|
| Potato | 7 | FDC 170698: fries have 14.7 g fat per 100 g; a raw potato loses about half its weight |
| Floured or breaded | 8 | FDC 174223 → 171982, squid raw and fried |
| Poultry with skin | 3 | FDC 172385 → 173624: it gives off about as much as it takes up |
| Fried dough | 15 | FDC 174992, doughnut, less the fat of the dough |
| Batter 12, filled pastry 12, sliced aubergine 18, whole aubergine 10, other vegetables 8, plain meatballs 4 | | estimates |

Never more than the recipe lists. Which recipe fries what is in `FRYING`; recipes with much oil that is all eaten are in `ALL_OIL_EATEN`, and a test keeps both complete. Any other recipe counts as frying from about a glass of oil, or from about 90 g when the note says so, at 8%.

### Other estimates

- Yufka: 150 g a sheet; recipes that layer 6 or more sheets for one dish mean the thin kind, 90 g.
- A puff-pastry lid takes 250 g, not the whole packet.
- About 40% of a flour or crumb coating stays on the plate; syrup and marinades that are left behind are in `USE` with their reason.

## Result (26 December 2026)

- **999 of 1,000** recipes have values. Without: `kelle-paca-corbasi` (no FDC row for lamb head and trotters).
- No recipe is more than 15% away from 4 × protein + 4 × carbohydrate + 9 × fat + 7 × alcohol. Single rows that are: cocoa, baking powder and vinegars (fibre, minerals and acids counted as carbohydrate); the unit test lists them.
- Under 50 kcal: `tursu` (vegetables in brine), `biber-kizartmasi` (peppers only).
- Over 1,000 kcal, read one by one and left as they are, because the recipe really is that rich: `eggs-benedict` and `steak-frites` (butter sauces, for 2), `cornish-pasty` (250 g butter, one big pasty each), `perde-pilavi`, `kuzu-kaburga-dolmasi` (fatty ribs, fat not subtracted).
- Servings corrected from the weight of all ingredients (27 December; amounts unchanged):

| Recipe | Ingredients | Before | Now | A serving now |
|---|---|---|---|---|
| `kunefe` | 1,560 g with the syrup | 4: 390 g, 1,205 kcal | 8 | 195 g, 602 kcal (a shop portion is about 150-200 g) |
| `pacanga-boregi` | 1,530 g with the oil taken up | 4: 382 g, 1,306 kcal | 8 | 190 g, 653 kcal (a börek portion is about 150-200 g; 12 rolls, sliced) |
| `findikli-kurabiye` | 863 g | 4: 216 g, 1,036 kcal | 12 | 72 g, 345 kcal (about 3 walnut-sized cookies) |

- Looked at the same way, listed only, for the owner to decide: `perde-pilavi` (541 g, 1,226 kcal; 6 would give 360 g, 817 kcal) and `puf-boregi` (229 g, 1,000 kcal; 6 would give 153 g, 667 kcal) look small for the amounts, `katmer` (229 g, 959 kcal) and `baklava` (232 g, 862 kcal) too. `kuzu-kaburga-dolmasi` (508 g, about half of it water and rice), `steak-frites` (655 g), `cornish-pasty` (458 g) and `eggs-benedict` (396 g) are big plates, but the count fits how they are served.

### Fifteen well-known dishes against published values

kcal per serving. Published: the list of the restaurateurs' chamber, from Baysal et al., *Türk Mutfağından Örnekler*, 2013 ([PDF](http://www.lokantacilarodasi.com/download/tesk/kalori_listesi.pdf)), used only for this comparison. It gives no portion weights, so the reasons come from our own amounts.

| Dish | Here | Published | Why it differs |
|---|---|---|---|
| Mercimek çorbası | 303 | 151 | more than 30%: 60 g of dry lentils and nearly half a potato a serving here; the list's portion is a light bowl |
| İzmir köfte | 491 | 314 | more than 30%: 125 g of mince and three quarters of a potato a serving; the list uses less of both |
| Karnıyarık | 476 | 218 | more than 30%: 1½ aubergines and 75 g of mince a serving, and the aubergines are fried (about 22 g of oil taken up each serving) |
| İmam bayıldı | 326 | 197 | more than 30%: 1½ aubergines and 23 g of olive oil a serving, twice the oil of a light portion |
| Menemen | 239 | 179 | more than 30%: 2 eggs a serving |
| Tereyağlı pirinç pilavı | 360 | 220 | more than 30%: 85 g of dry rice a serving |
| Zeytinyağlı taze fasulye | 191 | 200 | - |
| Etli nohut | 458 | 301 | more than 30%: 85 g of dry chickpeas and 75 g of beef a serving |
| Hünkâr beğendi | 451 | 469 | - |
| Mantı | 475 | 322 | more than 30%: 125 g of ready-made mantı and 100 g of strained yoghurt a serving |
| Lahmacun | 713 | 221 | more than 30%: two pieces a serving, so 356 each; the list counts one. Another source (gida.net) gives 296 for one of 130 g |
| Baklava | 862 | 425 | more than 30%: the tray of 6 servings holds about 1.3 kg: more than 200 g each, about twice a shop portion |
| Sütlaç | 279 | 299 | - |
| Fasulye piyazı | 294 | 284 | - |
| Humus | 275 | 478 | more than 30%: 4 servings from one tin of chickpeas, a starter portion. Per 100 g it is close to FDC's home-made hummus (177) and shop hummus (237) |

The recipes here are home portions for a main meal, and most are bigger than the list's. Where the portions are alike the values are too.

## Closest food instead of the food itself

The screen names these when a recipe uses one (spices excepted).

| Pantry key | Counted as |
|---|---|
| `rose-water` | flavoured water |
| `chilli-flakes` | red pepper row |
| `isot` | red pepper row |
| `sumac` | no sumac row; paprika |
| `nigella` | no nigella row; cumin seed |
| `garam-masala` | spice mix; curry powder |
| `black-cumin` | fenugreek seed |
| `meatball-spice` | spice mix; mostly cumin |
| `seven-spice` | spice mix; allspice |
| `za-atar` | thyme and sesame mix; thyme |
| `vanilla` | vanilla sugar; sugar |
| `stock-cube-vegetable` | bouillon cube row |
| `fresh-sage` | no fresh sage row; spearmint |
| `tarragon` | no fresh tarragon row; spearmint |
| `leaf-celery` | parsley |
| `lamb-tail-fat` | no tail fat row; beef tallow |
| `ayran` | composition: 60% yoghurt, 40% water |
| `strained-yoghurt` | Greek yoghurt |
| `labneh` | sour cream |
| `kaymak` | composition: 60% heavy cream, 40% butter (about 55% fat) |
| `mascarpone` | composition: 80% heavy cream, 20% butter (about 45% fat) |
| `white-cheese` | feta |
| `kasar-cheese` | provolone |
| `kolot-cheese` | provolone |
| `tulum-cheese` | feta |
| `cecil-cheese` | part-skim mozzarella |
| `halloumi` | queso fresco |
| `lor-cheese` | part-skim ricotta |
| `paneer` | queso fresco |
| `beef-cheek` | stewing beef |
| `beef-bacon` | chopped, cured, smoked beef |
| `sucuk` | composition: 80/20 minced beef that lost 30% of its weight while drying |
| `pastirma` | dried cured beef |
| `kavurma` | composition: 130 g raw beef cooked down, 15 g fat |
| `duck-breast` | roasted breast with skin; 100 g raw gives about 70 g |
| `sardine` | Atlantic herring |
| `sea-bream` | scup, the same family |
| `bonito` | fresh tuna |
| `red-mullet` | striped mullet |
| `lakerda` | salted mackerel |
| `yellow-lentil` | red lentils |
| `dried-chickpea-split` | dry chickpeas |
| `dried-borlotti-bean` | cranberry beans |
| `borlotti-fresh` | fresh pinto beans; about 45% pod |
| `starch-wheat` | corn starch |
| `baldo-rice` | long-grain white rice: the short-grain rows have no sugar or fibre |
| `osmancik-rice` | long-grain white rice: the medium-grain rows have no sugar or fibre |
| `arborio-rice` | long-grain white rice: the short-grain rows have no sugar or fibre |
| `basmati-rice` | long-grain white rice |
| `jasmine-rice` | long-grain white rice |
| `freekeh` | bulgur |
| `salep` | salep mix, mostly starch |
| `tarhana` | composition: 72% flour, 8% dried yoghurt (as milk powder), 5% dried tomato and pepper |
| `ready-tarhana-dough` | cracked wheat; bulgur |
| `kuskus-turkish` | pasta |
| `eriste` | egg noodles |
| `ready-made-manti` | composition: 62% flour, 15% minced beef, water |
| `pita` | white pita |
| `lavash` | white pita |
| `bazlama` | white pita |
| `simit` | composition: 90% bagel, 10% sesame |
| `pizza-dough` | composition: 60% flour, 2% olive oil, water |
| `yufka` | composition: 72% flour, water |
| `baklava-yufka` | composition: 75% flour, water |
| `kadayif` | composition: 80% flour, water |
| `rice-paper` | starch and flour sheets; rice flour |
| `biscuit` | plain biscuits; low-fat graham crackers |
| `spring-garlic-greens` | spring onions |
| `black-cabbage` | collards |
| `black-radish` | radish |
| `nettle` | blanched nettles |
| `mallow` | no mallow row; spinach |
| `dried-aubergine` | composition: 10 g raw aubergine gives 1 g dried |
| `dried-pepper` | sun-dried hot chile |
| `dried-okra` | composition: 8 g raw okra gives 1 g dried |
| `pepper-paste` | tomato paste |
| `roasted-red-pepper` | canned sweet red peppers |
| `rice-vinegar` | distilled vinegar |
| `sweet-chili-sauce` | tomato chili sauce |
| `sambal` | red hot chili sauce |
| `curry-paste` | red hot chili sauce |
| `shrimp-paste` | fish sauce |
| `sweet-soy-sauce` | composition: half soy sauce, half brown sugar |
| `pomegranate-molasses` | molasses |
| `pekmez` | molasses |
| `golden-syrup` | light corn syrup |
| `sprinkles` | sugar |
| `dried-mulberry` | raisins |
| `bitter-orange` | lemon juice |
| `green-plum` | plums |
| `frozen-berries` | raspberries |
| `grape-juice` | unsweetened grape juice, baby food row |
| `apple-juice` | unsweetened apple juice, baby food row |
| `turkish-coffee` | brewed coffee |
| `marsala` | sweet dessert wine |
| `sherry` | dry dessert wine |
| `port` | sweet dessert wine |
| `dry-vermouth` | dry dessert wine |
| `mirin` | sake |
| `cognac` | 80 proof spirit |
| `brandy` | 80 proof spirit |
| `raki` | 80 proof spirit |
| `orange-liqueur` | coffee liqueur, similar sugar and alcohol |
| `amaretto` | coffee liqueur |
