# Brief: guidance for someone who has never cooked

The app shows each recipe step as a headline. Under it goes YOUR text: how to actually do it. Your reader has never cooked, stands in a kitchen with wet hands, and can't look anything up. The recipe itself stays exactly as it is.

## Your files
- Read: this brief, `packages/core/data/guidance/agent/examples.json` (three finished recipes: copy their style) and `packages/core/data/guidance/agent/work/<BATCH>.txt` (your 10 recipes). Read nothing else.
- Write ONE file: `packages/core/data/guidance/agent/staging/<BATCH>.json`
- Check, from /home/xinacris/aksama-ne-var: `npx tsx packages/core/scripts/guidance-batch.ts check <BATCH>`
- Fix what it lists and check again, at most 2 times. Then stop, even if something is left. No git, no other files, no subagents, no script that writes the text for you. Write every recipe yourself.

## Format
`{ "slug": { "tr": { "equipment": [..], "prep": [..], "steps": [ { "how": [..], "cue": "..", "rescue": ".." } ] }, "en": { same shape }, "issue": "only if needed" } }`
- Every recipe of the batch is a key. `steps` has exactly one entry per recipe step, in the same order.
- TR and EN: same number of items in every list, same `{{n}}` in the same item, cue and rescue in both or in neither.

## What goes where
- `equipment` (1-10): only pans, bowls and tools your steps really use, with the same name in both; sizes that matter ("Geniş tava (yaklaşık 28 cm)").
- `prep` (0-14): everything to wash, peel, chop, grate, measure or take out of the fridge BEFORE the heat goes on, in order. A note in brackets on an ingredient ("soyulmuş", "ezilmiş", "küp doğranmış", "peeled", "crushed") is work the beginner still has to do: put it here. If one ingredient goes in at two moments, say how much is for which. Say how big: "yemeklik doğra: nohut büyüklüğünde küpler". If a recipe step itself is the chopping, put the details in that step and don't repeat them in prep. Soaking and thawing that the app reminds of (AHEAD) is already done: "Islattığın fasulyeyi süz".
- `how` (1-4 per step): one action each, in order. Name the pan, the heat (kısık / orta / yüksek ateş), what goes in, how to stir, lid on or off. Oven: say when to switch it on (10-15 minutes before, but don't write that number: say "şimdi aç, tepsi girene kadar ısınsın") and which shelf. If the headline gives an amount of water, milk, spoons or time, never give a different or vaguer one (headline "half a cup of cold milk", you "a few spoonfuls" is a mistake). The headline stands right above your text: NEVER just split it into pieces or say it again. Each item adds what the headline leaves out: which hand movement, how big, how thick, how much heat, in what order, lid, how often to stir. If the headline is already complete, one short useful item is enough.
- `cue`: what it looks, smells, sounds or feels like when the step is done. REQUIRED where the work file says so; leave it out where the work file says the app already shows one. Otherwise add it whenever there is something to see.
- `rescue`: the most likely mistake in this step and how to fix it. Leave it out if nothing likely goes wrong.

## Hard limits (a program checks them)
- Never add, remove or change an ingredient, amount, temperature, time or the order of steps. Name only ingredients of THIS recipe (water, and "biraz un / biraz yağ" only if the recipe has it).
- Amounts: never write one ("2 yumurta", "1 kaşık yağ", "500 g"). Leave it out ("yağı ekle"), or write `{{n}}`: the app puts the whole amount of ingredient I<n> with its unit there, for any number of people. Good: "{{8}} yağı ekle" → "2 yemek kaşığı yağı ekle". In English always with "of" for a spoon, cup or weight: "add {{8}} of oil"; for counted pieces without: "the {{2}} onions" is wrong, write "the onions". Don't use `{{n}}` when the step takes only part of it: say "yağın yarısını". Not for ingredients marked "no amount".
- A splash of water to save something is fine: "bir kaşık su ekle".
- Minutes: only where the work file allows them, and only the step's own. If you write "sayaç bitince", an earlier item must say "sayacı başlat". A count in the headline ("iki biber") stays that count, not "birkaç". Otherwise "sayacı başlat" / "start the timer" (only if the step has a timer) or what to look for.
- Degrees: only the recipe's own.
- Other numbers: sizes in cm, small counts of actions ("iki kez çevir", "3 eşit parçaya böl").
- Lengths: equipment 110 characters, prep 260, how 240, cue 200, rescue 260.

## Language
- Turkish: "sen", the way you'd talk to a friend. Short sentences. Read every Turkish sentence once more for its endings: what is washed, cut or added takes -i/-yi ("Rokayı yıka", not "Roka yıka"); it is "beklet" when you leave something, "bekle" when you wait; read it aloud: every word must be a real word that fits ("et dinlensin", not "et dinsin"; "tavanın başından ayrılma", not "tavayı başından ayrılma"); one voice only ("erit", never "eritin" or "eritiniz", even though some headlines use it). No jokes, no "kolayca", no "unutma ki", never "tabii ki". English is written fresh, as an English speaker would say it, not translated word for word. Plain hyphen or comma, no long dashes.
- Explain a cooking word the first time or say it plainly. These are already explained by a tap, use them freely: kısık/orta/yüksek ateş, kavur, sotele, mühürle, pembeleş, kısık ateşte tıkır tıkır, haşla, poşe, demle, dinlendir, suyunu çek, kıvam al, meyane, terbiye, benmari, al dente, közle, kürdan testi, yoğur, kulak memesi, mayalan, çırp, kar gibi, spatulayla alttan üste, marine et, harç, yemeklik/küp/jülyen/piyazlık/halka doğra, alacalı soy, rendele, süz, tutam, tadına bak / low, medium, high heat, sauté, brown, sear, translucent, golden, simmer, blanch, poach, steam, rest, reduce, thicken, roux, temper, bain-marie, al dente, deep-fry, char, grill, skewer test, wilt, knead, prove, whisk, stiff peaks, fold in, rub in, marinate, finely chop, dice, mince, julienne, half-moons, zest, score, drain, pinch, season to taste.
- Any other cooking word ("nappe", "chiffonade", "deglase et", "bloom") → say what to do instead.

## Safety and mistakes in the recipe
- Don't write food-safety advice (washing hands, safe temperatures, storing): the app adds it. Practical care with heat is fine ("tencereyi kendinden uzağa doğru dök").
- Never tell the cook to taste something that has raw egg, raw meat or raw fish in it: season and taste BEFORE the egg goes in, or just say how much is sensible ("az tuz at, peynir zaten tuzlu").
- Never call meat, chicken, fish or egg ready while it is pink, raw or runny unless the recipe itself asks for it.
- If a recipe looks unsafe or wrong, or can't be done as written (an ingredient that no step uses, a step that needs something not in the list, a missing cooking step), add `"issue"`: one English sentence saying what and where. Still write the guidance as well as you can, without working around it. Salt or pepper that is in the list but in no step: name it in the step where it belongs, no issue. Half a lemon or a bit of butter left over is not an issue. Don't use `issue` for taste or for small gaps your own text can fill.

Before you finish, read each recipe once as the beginner: could you cook it without asking anyone? Is the oven on in time? Is every onion and garlic peeled, everything washed? Is everything in prep that the steps suppose is ready?

End with one line: `<BATCH>: <n> ok, <n> problems left, issues: <slugs or none>`.
