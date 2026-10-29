/**
 * Made-up items for the Eyetest's item comparison (gear → Eyetest → Item):
 * one of each kind the painters draw, then described ones (a material, an
 * aura, where it is worn). From the painter-data exporter's synthetic
 * things: no Bestiary entry, no game text, no player data (rule 1). Each
 * is the fields both painters read: Coupler's `item_art::Thing` and the
 * engine's `drawThing`.
 */
export interface Thing {
  name: string;
  material?: string;
  description?: string;
  container?: boolean;
  auras?: string[];
  worn?: string;
  terrain?: string;
}

export const THINGS: Thing[] = [
  {"name": "a sword"},
  {"name": "a dagger"},
  {"name": "a axe"},
  {"name": "a mace"},
  {"name": "a hammer"},
  {"name": "a spear"},
  {"name": "a staff"},
  {"name": "a wand"},
  {"name": "a bow"},
  {"name": "a arrow"},
  {"name": "a shield"},
  {"name": "a helmet"},
  {"name": "a crown"},
  {"name": "a hood"},
  {"name": "a hat"},
  {"name": "a armor"},
  {"name": "a robe"},
  {"name": "a pants"},
  {"name": "a boots"},
  {"name": "a gloves"},
  {"name": "a cloak"},
  {"name": "a belt"},
  {"name": "a ring"},
  {"name": "a amulet"},
  {"name": "a bracelet"},
  {"name": "a potion"},
  {"name": "a scroll"},
  {"name": "a book"},
  {"name": "a bag"},
  {"name": "a chest"},
  {"name": "a barrel"},
  {"name": "a cup"},
  {"name": "a goblet"},
  {"name": "a bread"},
  {"name": "a apple"},
  {"name": "a meat"},
  {"name": "a cheese"},
  {"name": "a fish"},
  {"name": "a coins"},
  {"name": "a gem"},
  {"name": "a key"},
  {"name": "a torch"},
  {"name": "a lantern"},
  {"name": "a candle"},
  {"name": "a lute"},
  {"name": "a drum"},
  {"name": "a horn"},
  {"name": "a flute"},
  {"name": "a pick"},
  {"name": "a shovel"},
  {"name": "a rock"},
  {"name": "a steel helmet", "material": "steel", "worn": "worn on head"},
  {"name": "a pair of leather boots", "material": "leather"},
  {"name": "a bag of gold coins"},
  {"name": "a red potion", "material": "glass", "auras": ["glowing red"]},
  {"name": "a black wool hood", "material": "wool", "worn": "worn on head"},
  {"name": "an oak staff", "material": "oak", "worn": "wielded", "auras": ["magical aura"]},
  {"name": "a mithril ring", "material": "mithril", "worn": "worn on finger", "auras": ["metallic aura"]},
  {"name": "a rusty iron key", "material": "iron"},
  {"name": "a dented round shield", "material": "oak", "worn": "held"},
  {"name": "a fine silver goblet", "material": "silver", "auras": ["invisible"]},
  {"name": "a ruby", "auras": ["glowing"]},
  {"name": "a sack", "auras": ["hidden"]},
];
