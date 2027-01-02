import { fieldBytes, version3 } from "./fieldBytes.ts";

export const families = {
  Rain: [
    "Window rain",
    "Rooftop rain",
    "Tent rain",
    "Tropical rain",
    "Light drizzle",
    "Forest rain",
    "Car roof rain",
    "Glasshouse rain",
  ],
  Thunder: [
    "*Distant rumble",
    "*Rolling thunder",
    "*Sharp crack",
    "*Low boom",
    "*Mountain echo",
    "*Indoor thunder",
    "*Dry thunder",
    "*Storm swell",
  ],
  Wind: [
    "Forest wind",
    "Window draft",
    "Gentle breeze",
    "Winter wind",
    "Coastal wind",
    "Bamboo leaves",
    "*Wind gust",
  ],
  Fire: [
    "Fireplace",
    "Campfire",
    "Glowing embers",
    "Candle crackle",
    "*Log pop",
  ],
  Water: [
    "Ocean waves",
    "Woodland stream",
    "Waterfall",
    "Lake shore",
    "Underwater hush",
    "Courtyard fountain",
    "*Cavern drip",
  ],
  Wildlife: [
    "Crickets",
    "Summer cicadas",
    "Frog chorus",
    "Cat purr",
    "*Night owl",
    "*Dawn birds",
    "*Raven call",
  ],
  City: ["Distant traffic", "City rooftop", "Quiet street"],
  Indoors: [
    "Library hush",
    "Café murmur",
    "Tavern chatter",
    "Simmering kettle",
  ],
  Transport: ["Night train", "Airplane cabin", "Car interior"],
  Objects: [
    "Clock ticking",
    "*Page turn",
    "*Pen strokes",
    "*Timber creaks",
    "*Wind chimes",
  ],
  Fantasy: ["Dragon breath", "Enchanted grove", "Crystal hum", "*Fairy bells"],
  Noise: ["White noise", "Pink noise", "Brown noise", "Green noise"],
};
export type Sound = {
  id: string;
  name: string;
  category: string;
  event: boolean;
  files: string[];
  version: number;
  tags: string;
  level: number;
  art?: string;
  bytes?: number;
  defaults?: { min: number; max: number; fadeIn: number; fadeOut: number };
};
export const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const builtins: Sound[] = Object.entries(families).flatMap(
  ([category, names]) =>
    names.map((n) => {
      const name = n.replace("*", ""),
        id = slug(name),
        event = n.startsWith("*"),
        version = category === "Noise" ? 1 : version3.has(id) ? 3 : 2,
        sizes = version === 1 ? [384000] : fieldBytes[id];
      if (sizes?.length !== (event ? 3 : 1))
        throw Error("Missing delivery metadata for " + id);
      return {
        id,
        name,
        category,
        event,
        tags: category + " " + name,
        version,
        bytes: sizes.reduce((total, size) => total + size, 0),
        level: event ? 28 : 45,
        files: sizes.map((_, i) => `/sounds/${id}-${version}-${i}.pcm`),
      };
    }),
);
export const catalog = new Map(builtins.map((s) => [s.id, s]));
export function sound(id: string) {
  const s = catalog.get(id);
  if (!s) throw Error("Sound unavailable · " + id);
  return s;
}
