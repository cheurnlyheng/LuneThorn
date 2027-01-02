import { layer, type Layer, type Mix } from "./mix.ts";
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
// Keep the lead close and introduce the other loops gradually. Gaps are
// measured from the end of a one-shot, independently of the loop fades.
type Placement = Partial<
  Pick<Layer, "pan" | "distance" | "fadeIn" | "environment" | "reverb">
> & { gap?: [number, number] };
type Part = [sound: string, level: number, placement?: Placement];

function scene(
  art: string,
  name: string,
  use: string,
  ...parts: Part[]
): Preset {
  return {
    art,
    name,
    use,
    version: 1,
    layers: parts.map(([sound, level, { gap, ...placement } = {}], i) => ({
      ...layer(sound, level, art + "-" + i, gap?.[0], gap?.[1]),
      ...placement,
    })),
  };
}

export const scenes = [
  scene(
    "library",
    "The Witch’s Library",
    "Focus",
    ["Window rain", 65, { pan: -19 }],
    ["Library hush", 59, { fadeIn: 0.4 }],
    ["Campfire", 44, { pan: 28, distance: 14, fadeIn: 0.8 }],
    ["Clock ticking", 15, { pan: -32, environment: "indoors", fadeIn: 1.6 }],
    ["Page turn", 26, { pan: 12, gap: [12, 32] }],
    ["Pen strokes", 20, { pan: -14, gap: [6, 21] }],
  ),
  scene(
    "tower",
    "Midnight at the Wizard’s Tower",
    "Relax",
    ["Rooftop rain", 57, { pan: 12 }],
    ["Window draft", 47, { pan: -27, fadeIn: 0.55 }],
    ["Crystal hum", 38, { pan: 24, fadeIn: 1.6 }],
    ["Distant rumble", 36, { pan: -12, gap: [7, 23] }],
    ["Wind chimes", 21, { pan: -34, distance: 20, gap: [28, 64] }],
  ),
  scene(
    "dragon",
    "The Sleeping Dragon",
    "Sleep",
    ["Dragon breath", 58, { pan: -8, fadeIn: 0.35 }],
    ["Glowing embers", 46, { pan: 19, fadeIn: 0.6 }],
    ["Campfire", 43, { pan: -23, distance: 19, fadeIn: 1.1 }],
    ["Gentle breeze", 40, { pan: 32, fadeIn: 0.75 }],
    ["Cavern drip", 13, { pan: -34, distance: 30, gap: [26, 61] }],
  ),
  scene(
    "forest",
    "Forgotten Forest",
    "Focus",
    ["Woodland stream", 59, { pan: -22 }],
    ["Forest wind", 55, { pan: 21, fadeIn: 0.45 }],
    ["Waterfall", 34, { distance: 47, fadeIn: 1.4 }],
    ["Bamboo leaves", 23, { pan: -31, fadeIn: 1.8 }],
    ["Summer cicadas", 16, { pan: 34, fadeIn: 2 }],
    ["Dawn birds", 32, { pan: 17, gap: [7, 24] }],
  ),
  scene(
    "rain",
    "Rain at the Alchemist’s",
    "Relax",
    ["Light drizzle", 68, { pan: -14 }],
    ["Simmering kettle", 61, { pan: 27, fadeIn: 0.35 }],
    ["Candle crackle", 32, { pan: -31, fadeIn: 0.8 }],
    [
      "Glasshouse rain",
      23,
      { distance: 25, environment: "indoors", fadeIn: 1.2 },
    ],
    ["Cavern drip", 30, { pan: 14, reverb: 13, gap: [4, 13] }],
    ["Indoor thunder", 28, { gap: [25, 56] }],
  ),
  scene(
    "tavern",
    "The Last Tavern",
    "Focus",
    ["Tavern chatter", 65, { pan: -16, environment: "indoors", distance: 12 }],
    ["Fireplace", 59, { pan: 18, fadeIn: 0.45 }],
    [
      "Café murmur",
      37,
      { pan: -32, distance: 35, environment: "indoors", fadeIn: 1.3 },
    ],
    ["Light drizzle", 38, { pan: 33, distance: 15, fadeIn: 0.9 }],
    ["Log pop", 21, { pan: 20, gap: [11, 36] }],
  ),
  scene(
    "ruins",
    "Moonlit Ruins",
    "Relax",
    ["Lake shore", 56, { pan: -19 }],
    ["Crystal hum", 47, { reverb: 16, fadeIn: 1.4 }],
    ["Gentle breeze", 65, { pan: 25, fadeIn: 0.5 }],
    ["Cavern drip", 31, { pan: 30, gap: [5, 16] }],
    ["Night owl", 22, { pan: -32, distance: 24, gap: [30, 79] }],
  ),
  scene(
    "grove",
    "Enchanted Mushroom Grove",
    "Relax",
    ["Enchanted grove", 76],
    ["Crickets", 21, { pan: -25, fadeIn: 1.2 }],
    ["Forest rain", 53, { pan: 19, fadeIn: 0.4 }],
    ["Frog chorus", 19, { pan: 34, distance: 30, fadeIn: 1.7 }],
    ["Fairy bells", 29, { pan: -21, gap: [13, 39] }],
  ),
  scene(
    "fire",
    "A Fireplace Beyond the Mist",
    "Sleep",
    ["Fireplace", 55, { pan: 13, environment: "indoors", fadeIn: 0.25 }],
    ["Light drizzle", 57, { pan: -24, fadeIn: 0.55 }],
    ["Glowing embers", 36, { pan: 27, fadeIn: 0.85 }],
    ["Forest wind", 33, { pan: -14, environment: "indoors", fadeIn: 1.6 }],
    ["Pink noise", 13, { distance: 24, fadeIn: 2.2 }],
  ),
  scene(
    "beacon",
    "The Lonely Lighthouse",
    "Sleep",
    ["Ocean waves", 63, { pan: -10, fadeIn: 0.3 }],
    ["Coastal wind", 43, { pan: 27, fadeIn: 0.7 }],
    ["Lake shore", 26, { pan: -35, distance: 16, fadeIn: 1.1 }],
    ["Underwater hush", 27, { fadeIn: 1.8 }],
    ["Storm swell", 17, { distance: 25, gap: [45, 95] }],
  ),
];
export const asMix = ({ name, art, layers, version }: Mix): Mix => ({
  name,
  art,
  layers,
  version,
});
