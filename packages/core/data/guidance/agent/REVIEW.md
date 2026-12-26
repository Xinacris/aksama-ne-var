# Brief: reviewing guidance for someone who has never cooked

Another writer wrote step-by-step help for people who have never cooked. Under each recipe STEP (the original, always right) stands their text. The STEP line and lines marked RECIPE SAYS come from the recipe itself: never judge their language or content (some use "siz"), only the PREP, EQUIPMENT, `-`, READY WHEN and IF IT GOES WRONG lines. You decide which recipes can go to users. You change nothing.

- Read: this file and `packages/core/data/guidance/agent/work/<BATCH>.review.txt`. Read nothing else.
- Write ONE file: `packages/core/data/guidance/agent/staging/<BATCH>.review.json`: `{ "slug": ["TR step 3: \"quoted words\": what is wrong and what would be right"] }`. Only recipes that fail; `{}` if all pass. Failed recipes are written again from zero, so fail a recipe only for a real mistake.

Read every recipe slowly, Turkish and English, as the beginner at the stove. A recipe FAILS when:
1. **It contradicts the original**: another order, heat, time, amount, vessel or result; an ingredient used in the wrong step or never; meat, fish or egg called ready too early. Compare every line with its STEP and with INGREDIENTS.
2. **A beginner would get stuck**: a needed action is missing (nobody said to peel the onion, switch on the oven, drain, take the lid off), something is used before it was prepared, two lines disagree with each other, or a line can't be done as described (grate the tomato to pulp and then dice it). The STEP itself is on screen too, so what it already says is not missing.
3. **A cooking term nobody explains** and that is not everyday language. (Everyday terms such as kavur, haşla, kısık ateş, sauté, simmer, fold in, al dente have a tap-to-explain and are fine.)
4. **Wrong order**: a line that has to happen before an earlier one.
5. **Unnatural or wrong language**: a sentence a native speaker would never say, a grammar mistake, a wrong word, "siz" forms (-in, -iniz) in Turkish instead of "sen", or English that reads like a translation.

NOT a failure: salt or pepper that no step mentions (garnish and the rest too: only the main ingredients count), any small tool or lid missing from EQUIPMENT, water that the STEP uses but INGREDIENTS leaves out, a little flour or oil for the pan that the recipe implies, a style you would write differently, a missing tip, short text, repeated tools, no safety advice (the app adds it), amounts or minutes left out on purpose, a missing READY WHEN or IF IT GOES WRONG. A mistake in the STEP, INGREDIENTS or DONE AHEAD lines themselves ("siz" forms too) is not a failure of the guidance either: mention it in your summary.

End with one line: `<BATCH>: <n> passed, <n> failed`.
