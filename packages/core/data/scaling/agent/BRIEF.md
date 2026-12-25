# Brief: scaling labels for recipes

An app cooks each recipe for 1 to 12 people. Code does all arithmetic. You only LABEL: how each thing behaves when the number of people changes. Never change recipe text, never calculate a new amount.

## Your files
- Read: `packages/core/data/scaling/agent/work/<BATCH>.txt` (your 20 recipes). Read nothing else.
- Write ONE file: `packages/core/data/scaling/agent/staging/<BATCH>.json`
- Check: `npx tsx packages/core/scripts/scaling-batch.ts check <BATCH>` (from /home/xinacris/aksama-ne-var)
- Fix what it lists and check again, at most 2 times. Then stop, even if something is left. No git, no other files, no scripts that write labels for you, no subagents: read each recipe and decide.

## Format
```json
{
 "slug-of-recipe": {
  "ingredients": { "4": "pan" },
  "steps": {
   "2": { "time": "batch", "servingsPerBatch": 2, "cue": { "tr": "iki yüzü de kızarınca", "en": "browned on both sides" } },
   "3": { "time": "fixed", "amounts": [ { "i": 5, "amount": 200, "unit": "ml", "tr": "200 ml", "en": "200 ml" } ] }
  },
  "minServings": 4
 }
}
```
Every recipe of the batch is a key, with everything under REQUIRED. Leave out what doesn't apply.

## 1. ingredients: only where the [default] is wrong
The default is in brackets. Most recipes need 0 or 1 change. Types: `linear` (grows with people), `seasoning` (salt, spices, strong flavours), `pan` (fat that only coats or fills a pan or tray), `whole` (counted pieces), `fixed` (same for any number).
- Vegetable/sunflower oil defaults to `pan`. Change to `linear` when it goes INTO something: a dough, batter, dressing, marinade, sauce, cake.
- Olive oil and butter default to `linear`. Change to `pan` ONLY when it is just for greasing a tray or frying things in a pan. Keep `linear` when it is part of the dish: stews, soups, zeytinyağlı, pilav, sauce, topping, dough, onions softened at the start of a pot dish.
- Oil for deep-frying is `pan`.
- Flour only for dusting a surface is `fixed`.
- Don't touch salt, spices, eggs, meat, vegetables, water.

## 2. time: for every step listed under REQUIRED
Ask: with twice the food, does the MAIN (longest) time in this step change?
- `fixed` — no. This is most steps: sautéing onions, boiling pasta/rice/eggs/vegetables, simmering soup, stew, beans or sauce, resting, marinating, soaking, chilling, rising, kneading, blending, frying spices, melting, soaking bulgur, baking single pieces side by side (köfte, cookies, chicken pieces, börek rolls) in one tray.
- `mass` — yes, one big thick mass heats through more slowly: a whole chicken, a joint or roast, a whole big fish, meat loaf, a deep tray (güveç in the oven, lasagne, moussaka, tray börek, gratin), a cake, a big pudding baked in one dish. Only the step where it cooks through, not a pre-heating or resting step.
- `batch` — the pan or grill holds only part of it, so you repeat: frying or grilling köfte, cutlets, fish fillets, pancakes, gözleme, crêpes, mücver, falafel, deep-frying. Needs `servingsPerBatch`: how many PEOPLE's portions fit in one ordinary large pan (usually 2; small pieces or deep-frying 2-4; one crêpe/gözleme/omelette at a time 1). Never more than the recipe serves. If the recipe cooks everything in ONE go (one big omelette, one pan for all), servingsPerBatch is the recipe's own number of servings, not 1.
- A cooking time written per side or per piece in a pan is `batch`; browning meat pieces at the start of a stew is `fixed`.

## 3. cue: how to tell it is done
Needed with every `mass` and `batch`. Also needed at least once when the recipe cooks meat, poultry, fish or egg: put it on the step where that is cooked through (that step may be `fixed`).
- Short: 2 to 8 words, no full stop, lowercase start, no time and no amount. TR and EN say the same.
- Match the food in THAT step: a stewed bean dish with some meat still needs a meat cue, but a step that only fries onions needs none. Copy the examples only when they fit.
- Never a cue that says mince, poultry, liver or fish is ready while still pink or raw, even if the recipe text says so: use "suyu berrak akınca / juices run clear".
- What you see, touch or check. Safe for the food: chicken/turkey → "en kalın yerinden berrak su çıkınca" / "juices run clear at the thickest part"; minced meat → "içinde pembelik kalmayınca" / "no pink left inside"; fish → "çatalla kolayca ayrılınca" / "flakes easily with a fork"; stewed meat → "et çatalla kolayca dağılınca" / "meat falls apart with a fork"; cake → "batırılan kürdan temiz çıkınca" / "a skewer comes out clean"; egg custard → "ortası hafif titrerken" / "just a slight wobble in the middle".
- It must fit THIS step. Good Turkish: "-ınca/-ince" or "-ken" forms.

## 4. amounts or keep: for every step listed under REQUIRED
The step text repeats an ingredient amount. Point at it:
- `i`: ingredient number (I5 → 5). `amount` and `unit`: what the words say. `tr` / `en`: the EXACT words copied from the text, number and unit only ("200 ml", "2 yemek kaşığı", "2 tablespoons", "yarım su bardağı", "half a cup"), only real amounts.
- unit is one of: g, kg, ml, l, adet, demet, diş, dilim, paket, kavanoz, kutu, yemek kaşığı, tatlı kaşığı, çay kaşığı, su bardağı, çay bardağı, tutam. For a bare counted number ("2 yumurtayı", "two eggs") use `"unit": null` and copy ONLY the number word: "2" / "two".
- The words must stand only once in that text ("2" inside "20" doesn't count). If a bare number stands there twice, use keep "one-language".
- Mark EVERY amount in the step: several amounts, several entries. If one of them can't be marked (per piece, or stated in one language only), mark the others and add `"keep"` for the rest.
- Water (or another liquid) that is not in the list but grows with the dish: use the `i` of the main `linear` ingredient (e.g. the lentils in a soup).
- Never point at times, temperatures, sizes (2 cm), numbers of pieces to cut or shape ("8 parçaya böl"), or how often.
Use `"keep"` instead when nothing can be pointed at:
- `"per-piece"`: the amount is per piece or per batch, so it is right for any number of people ("her yaprağa bir kaşık iç koy", "put a spoonful on each"). NOT when a count in the step grows with the people ("make four wells and crack an egg into each", "divide the dough into 10 pieces and fill each", "juice of one lemon"): mark that number with `amounts` if it is an ingredient, otherwise use `"one-language"`, which shows the cook a note.
- `"one-language"`: only one of the two texts states the amount, or it is not an amount of a listed ingredient.

## 5. minServings: only when a smaller one makes no sense

Oven dishes that work in a smaller dish (karnıyarık, musakka, güveç, gratin, cottage pie): 2, not 4. Yeast or baking powder in packets: ingredient type `linear`.
One cake, tart, lasagne, tray of börek, baklava, loaf, whole chicken or joint, a pudding baked in one dish: 4 (or the recipe's servings if fewer). Never more than the recipe serves. Soups, stews, pasta, köfte, salads, fried things: leave out.
