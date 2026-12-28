import { layer, type Mix } from "./mix.ts";
export type Preset = Mix & { use: string; artwork?: string };
// A preset's art key is its stable identity in existing mixes and favorites.
// New scenes can reference any bundled illustration independently.
export const illustrations: Record<string, string> = {
  nighttrain: "Night train",
  glasshouse: "Rainy glasshouse",
  aurora: "Northern lights",
  canal: "Willow canal",
  observatory: "Sky observatory",
  koi: "Koi garden",
  home: "Moonlit cabin",
  library: "Library",
  tower: "Wizard’s tower",
  dragon: "Sleeping dragon",
  forest: "Forgotten forest",
  rain: "Alchemist’s window",
  tavern: "Last tavern",
  ruins: "Moonlit ruins",
  grove: "Mushroom grove",
  fire: "Fireplace",
  beacon: "Lighthouse",
};
function scene(
  art: string,
  name: string,
  use: string,
  ...layers: [string, number, number?, number?][]
): Preset {
  return {
    art,
    name,
    use,
    version: 1,
    layers: layers.map(([s, v, a, b], i) => layer(s, v, art + "-" + i, a, b)),
  };
}
export const scenes = [
  scene(
    "library",
    "The Witch’s Library",
    "Focus",
    ["Library hush", 35],
    ["Window rain", 50],
    ["Page turn", 10, 60, 150],
  ),
  scene(
    "tower",
    "Midnight at the Wizard’s Tower",
    "Relax",
    ["Rooftop rain", 55],
    ["Window draft", 18],
    ["Rolling thunder", 20, 45, 100],
  ),
  scene(
    "dragon",
    "The Sleeping Dragon",
    "Sleep",
    ["Dragon breath", 18],
    ["Glowing embers", 35],
    ["Brown noise", 18],
  ),
  scene(
    "forest",
    "Forgotten Forest",
    "Focus",
    ["Woodland stream", 45],
    ["Forest wind", 22],
    ["Dawn birds", 14, 35, 90],
  ),
  scene(
    "rain",
    "Rain at the Alchemist’s",
    "Relax",
    ["Glasshouse rain", 55],
    ["Simmering kettle", 18],
    ["Candle crackle", 22],
  ),
  scene(
    "tavern",
    "The Last Tavern",
    "Focus",
    ["Tavern chatter", 25],
    ["Fireplace", 45],
    ["Log pop", 8, 35, 80],
  ),
  scene(
    "ruins",
    "Moonlit Ruins",
    "Relax",
    ["Gentle breeze", 35],
    ["Crystal hum", 14],
    ["Cavern drip", 12, 8, 24],
  ),
  scene(
    "grove",
    "Enchanted Mushroom Grove",
    "Relax",
    ["Enchanted grove", 35],
    ["Crickets", 18],
    ["Fairy bells", 8, 70, 150],
  ),
  scene(
    "fire",
    "A Fireplace Beyond the Mist",
    "Sleep",
    ["Fireplace", 36],
    ["Light drizzle", 35],
    ["Pink noise", 12],
  ),
  scene(
    "beacon",
    "The Lonely Lighthouse",
    "Sleep",
    ["Ocean waves", 45],
    ["Coastal wind", 16],
    ["Indoor thunder", 8, 120, 240],
  ),
];
export const asMix = ({ name, art, layers, version }: Mix): Mix => ({
  name,
  art,
  layers,
  version,
});
