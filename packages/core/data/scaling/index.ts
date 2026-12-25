// One import per label file (Metro and Next can't glob at runtime). Written by scripts/scaling-batch.ts.
import american_dessert from "./american/dessert.json";
import american_main from "./american/main.json";
import american_salad from "./american/salad.json";
import american_side from "./american/side.json";
import american_soup from "./american/soup.json";
import british_dessert from "./british/dessert.json";
import british_main from "./british/main.json";
import british_side from "./british/side.json";
import french_dessert from "./french/dessert.json";
import french_main from "./french/main.json";
import french_salad from "./french/salad.json";
import french_side from "./french/side.json";
import french_soup from "./french/soup.json";
import indian_dessert from "./indian/dessert.json";
import indian_main from "./indian/main.json";
import indian_side from "./indian/side.json";
import indian_soup from "./indian/soup.json";
import indonesian_main from "./indonesian/main.json";
import indonesian_salad from "./indonesian/salad.json";
import indonesian_soup from "./indonesian/soup.json";
import italian_dessert from "./italian/dessert.json";
import italian_main from "./italian/main.json";
import italian_salad from "./italian/salad.json";
import italian_side from "./italian/side.json";
import italian_soup from "./italian/soup.json";
import spanish_dessert from "./spanish/dessert.json";
import spanish_main from "./spanish/main.json";
import spanish_salad from "./spanish/salad.json";
import spanish_side from "./spanish/side.json";
import spanish_soup from "./spanish/soup.json";
import turkish_dessert from "./turkish/dessert.json";
import turkish_main from "./turkish/main.json";
import turkish_salad from "./turkish/salad.json";
import turkish_side from "./turkish/side.json";
import turkish_soup from "./turkish/soup.json";

/** Recipe id → { hash, labels }, by cuisine and category. */
export const SCALING_FILES: Record<string, unknown> = {
  "american/dessert": american_dessert,
  "american/main": american_main,
  "american/salad": american_salad,
  "american/side": american_side,
  "american/soup": american_soup,
  "british/dessert": british_dessert,
  "british/main": british_main,
  "british/side": british_side,
  "french/dessert": french_dessert,
  "french/main": french_main,
  "french/salad": french_salad,
  "french/side": french_side,
  "french/soup": french_soup,
  "indian/dessert": indian_dessert,
  "indian/main": indian_main,
  "indian/side": indian_side,
  "indian/soup": indian_soup,
  "indonesian/main": indonesian_main,
  "indonesian/salad": indonesian_salad,
  "indonesian/soup": indonesian_soup,
  "italian/dessert": italian_dessert,
  "italian/main": italian_main,
  "italian/salad": italian_salad,
  "italian/side": italian_side,
  "italian/soup": italian_soup,
  "spanish/dessert": spanish_dessert,
  "spanish/main": spanish_main,
  "spanish/salad": spanish_salad,
  "spanish/side": spanish_side,
  "spanish/soup": spanish_soup,
  "turkish/dessert": turkish_dessert,
  "turkish/main": turkish_main,
  "turkish/salad": turkish_salad,
  "turkish/side": turkish_side,
  "turkish/soup": turkish_soup,
};
