/**
 * Made-up creatures for the Eyetest's face comparison (gear → Eyetest →
 * Face): one race for each head shape, then some described ones (a beard
 * and a scar, a halo, horns, worn things, a place). Written by hand from
 * the painter-data exporter's synthetic sitters: no Bestiary entry, no
 * game text, no player data (rule 1). Each is the fields both painters
 * read: Coupler's `face::Sitter` and the engine's `drawCreatureFace`.
 */
export interface Sitter {
  name: string;
  race: string;
  category: string;
  sex?: string;
  description?: string;
  /** Where it's worn and what ("worn on head", "a steel helmet"). */
  wears?: [string, string][];
  terrain?: string;
  alignment?: string;
  skilled?: boolean;
}

export const SITTERS: Sitter[] = [
  {"name": "a aarakocran", "race": "Aarakocran", "category": "Avian"},
  {"name": "a air elemental", "race": "Air Elemental", "category": "Elemental"},
  {"name": "a alligator", "race": "Alligator", "category": "Reptile"},
  {"name": "a angelfish", "race": "Angelfish", "category": "Fish"},
  {"name": "a animal", "race": "Animal", "category": "Animal"},
  {"name": "a arachnid", "race": "Arachnid", "category": "Arachnid"},
  {"name": "a ash mephit", "race": "Ash Mephit", "category": "Mephit"},
  {"name": "a badger", "race": "Badger", "category": "Mustelid"},
  {"name": "a bat", "race": "Bat", "category": "Pteropine"},
  {"name": "a blob", "race": "Blob", "category": "Slime"},
  {"name": "a buffalo", "race": "Buffalo", "category": "Bovine"},
  {"name": "a bullywug", "race": "Bullywug", "category": "Amphibian"},
  {"name": "a centipede", "race": "Centipede", "category": "Insect"},
  {"name": "a clay golem", "race": "Clay Golem", "category": "Stone Golem"},
  {"name": "a cobra", "race": "Cobra", "category": "Ophidian"},
  {"name": "a deer", "race": "Deer", "category": "Equine"},
  {"name": "a draconian", "race": "Draconian", "category": "Dragon"},
  {"name": "a earth elemental", "race": "Earth Elemental", "category": "Elemental"},
  {"name": "a fire elemental", "race": "Fire Elemental", "category": "Elemental"},
  {"name": "a flower", "race": "Flower", "category": "Vegetation"},
  {"name": "a giant worm", "race": "Giant Worm", "category": "Worm"},
  {"name": "a goat", "race": "Goat", "category": "Ovine"},
  {"name": "a lich", "race": "Lich", "category": "Undead"},
  {"name": "a water elemental", "race": "Water Elemental", "category": "Elemental"},
  {"name": "an old dwarven smith", "race": "Dwarf", "category": "Humanoid", "sex": "male", "description": "An old dwarf with a long red beard and a scar. He has blue eyes."},
  {"name": "a pale elven maiden", "race": "Elf", "category": "Humanoid", "sex": "female", "description": "A pale elf with long silver hair and green eyes."},
  {"name": "a bald orc", "race": "Orc", "category": "Porcine", "sex": "male", "description": "A bald, tusked orc with glowing red eyes and a tattoo."},
  {"name": "a black wolf", "race": "Wolf", "category": "Canine", "description": "A black wolf with yellow eyes."},
  {"name": "a demon", "race": "Demon", "category": "Demon", "description": "A horned demon with fangs and burning eyes."},
  {"name": "an angel", "race": "Angel", "category": "Celestial", "description": "A radiant being with a halo."},
  {"name": "a dark knight", "race": "Human", "category": "Humanoid", "sex": "male", "description": "A grim man.", "terrain": "woods", "alignment": "evil", "wears": [["worn on head", "a steel helmet"], ["worn around neck", "a gold amulet"], ["worn about body", "a black cloak"]], "skilled": true},
  {"name": "a silver trout", "race": "Trout", "category": "Fish", "terrain": "underwater"},
  {"name": "a stray dog", "race": "Dog", "category": "Canine", "description": "A brown dog.", "terrain": "city"},
];
