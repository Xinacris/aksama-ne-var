# Guidance for a first-time cook (Round 3.9)

A layer next to the recipe. The recipe's own steps are never rewritten; guidance adds what to have ready, how to do each step, how to tell it is done, and what to do when it goes wrong.

| Part | Where |
|---|---|
| Shape, fingerprint, amounts | `packages/core/src/domain/guidance.ts` |
| Data: one file per about 20 recipes and language | `packages/core/data/guidance/{cuisine}/{category}-{n}.{tr,en}.json`, index `data/guidance/index.ts` (generated) |
| Loading | `packages/core/src/recipes/guidance.ts`: the file follows from cuisine, category and catalog id |
| Rules a text must pass | `packages/core/src/recipes/guidanceValidate.ts` |
| Glossary and heat guide, written by hand | `data/guidance/glossary.ts`, found in texts by `domain/glossary.ts` |
| Food-safety notes, written by hand, attached by ingredient | `data/guidance/safety.ts`, `domain/safety.ts` |
| Writing in batches | `scripts/guidance-batch.ts`, `data/guidance/agent/BRIEF.md`, examples in `examples.json` |

**When nothing is shown.** A recipe without guidance, a household's own or imported recipe, and a recipe whose servings, ingredients or steps changed since (the fingerprint differs) look exactly as before: no box, no switch.

**Changing a catalog recipe** makes its guidance stale and `tests/unit/domain/guidance.test.ts` fail until it is written again (`guidance-batch.ts retry <NEW> <slug>`, then `check` and `merge`) or taken out (`drop <slug>`).

**Amounts.** `{{3}}` is the whole amount of the fourth ingredient (counting from 0), rounded by the same code as the ingredient list. It is right for any number of people, and a step already begun keeps its number.

**Food safety.** Centre temperatures are the USDA FSIS minimums: poultry 74°C, minced meat 71°C, whole cuts 63°C and 3 minutes' rest, fish 63°C, leftovers reheated to 74°C. Dried beans: soaked at least 5 hours, fresh water, boiled hard for at least 10 minutes. Where the recipe names a centre temperature at least as high, or fewer days in the fridge, the note leaves its own number out.

**Added recipes.** The owner can write guidance by hand in the admin editor; it is stored in `catalog_additions.guidance` and published through `aksama.published_guidance()`. No AI call is involved.
