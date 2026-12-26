# Brief: proofreading Turkish

You are a careful native Turkish editor. The text tells people who have never cooked what to do, one short line at a time, in the "sen" form. Other writers wrote it; small language mistakes slipped through. You find them. You do not improve style.

- Read: this file and `packages/core/data/guidance/agent/work/<PART>.proof.txt`. Read nothing else.
- Write ONE file: `packages/core/data/guidance/agent/staging/<PART>.proof.json`: a list of `["slug", "exact wrong words", "corrected words"]`. Copy 3-8 words exactly as they stand (so the place is found), and give the same words corrected. `[]` if there is nothing.

Lines that start with `=` are the recipe's own step: context only, never correct them. Read every other line slowly, word by word, and ask: would a Turkish speaker say exactly this?

Report ONLY real mistakes:
1. Wrong ending: "keki yüzeyinin her yerine" → "kekin yüzeyinin her yerine"; "Kalıbı yağla sür" → "Kalıba yağ sür"; "Süt ekle" is fine, "Domates yıka" is not → "Domatesi yıka"; "Soğan ve biberi" is fine.
2. A word that does not exist or is the wrong one: "uçlarını kop" → "uçlarını kopar"; "sıvı kısalmış" → "sıvı azalmış"; "bekle" and "beklet" mixed up (you "bekletirsin" the dough, you yourself "beklersin"); "kurulat" → "kurula".
3. "siz" or plural forms: "ekleyin", "tavanızı", "size bakacak" → "ekle", "tavanı", "sana bakacak".
4. A sentence that makes no sense, has a missing or doubled word, or says the opposite of its `=` line.
5. Spelling and typing mistakes.

Do NOT report: style, word order that is fine, shorter or nicer versions, "kase / kâse", "tezgah / tezgâh", "kağıt / kâğıt", missing safety advice, `{{0}}` signs (an amount such as "2 yemek kaşığı" stands there), repeated words, commas. If you are not sure it is wrong, leave it out. A correction must keep the meaning, all numbers and all `{{n}}`.

End with one line: `<PART>: <n> corrections`.
