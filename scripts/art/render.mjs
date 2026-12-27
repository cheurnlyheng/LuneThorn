import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { defs, reset, rand, repeat, glow, tree } from "./ink.mjs";
import { valley, framing } from "./valley.mjs";
import { cottage, tower, beacon, ruins } from "./landmarks.mjs";
import { library, dragon, fire, grove } from "./interiors.mjs";

const palettes = {
  violet: "100f29 343671 9178ae f5ac96 665683 403c6a 292948 8177ac",
  midnight: "100f27 283c70 4767a8 dbabdb 504e91 343471 22204b 6276b9",
  ember: "231431 70325b cf6547 ffb375 a14447 6a2742 3b1733 d06069",
  jade: "0a1825 155062 469590 fedb9b 527c7e 295866 143445 569888",
  mist: "100e2a 44478d a789cc ffd5b1 796697 443665 2a2449 8476bc",
};
// Palette, moon, subject, foreground and focal point.
const scenes = {
  home: ["mist", 685, 176, 54, () => cottage(933, 0.86), true],
  rain: ["midnight", 418, 130, 62, () => cottage(664, 1.19)],
  tower: ["midnight", 474, 168, 105, tower],
  library: ["violet", 601, 141, 53, library],
  dragon: ["ember", 721, 170, 108, dragon],
  grove: ["violet", 338, 149, 53, grove],
  forest: [
    "jade",
    565,
    177,
    78,
    () =>
      repeat(19, (i) =>
        tree(
          i % 2 ? 800 + rand(420) : rand(442),
          446,
          90 + rand(430),
          "#0d2c38",
        ),
      ) + glow(579, 302, 313, 308, 0.52, "mist"),
  ],
  ruins: ["midnight", 599, 199, 80, ruins],
  fire: ["ember", 375, 158, 60, fire],
  tavern: ["ember", 796, 180, 66, () => cottage(556, 1.62)],
  beacon: ["violet", 812, 196, 77, beacon],
};
mkdirSync("public/scenery", { recursive: true });
for (const [i, [name, [palette, x, y, size, paint, hero]]] of Object.entries(
  scenes,
).entries()) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  reset(i * 73 + 94);
  const colors = palettes[palette].split(" ").map((c) => "#" + c);
  const width = hero ? 2400 : 1200,
    height = width / 2;
  const border =
    hero || !["library", "fire"].includes(name) ? framing("#0c0d1b", hero) : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 1200 600">
 <defs>${defs()}</defs>
 ${valley(colors, x, y, size, hero ? 930 : 600, ["tower", "tavern", "grove"].includes(name) ? "crescent" : ["forest", "library", "ruins"].includes(name) ? "hidden" : "full")}
 ${paint()}
 ${border}
 ${glow(0, 280, hero ? 720 : 300, 700, 0.84, "shade") + glow(1200, 307, 189, 580, 0.65, "shade")}
 </svg>`;
  const pixels = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
  // Fine monochrome paper grain shared across the illustrations.
  for (let j = 0; j < pixels.length; j += 3) {
    const shade = (rand(1) + rand(1) - 1) * 18;
    for (let c = j; c < j + 3; c++)
      pixels[c] = Math.max(0, Math.min(255, pixels[c] + shade));
  }
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: hero ? 88 : 83 })
    .toFile(`public/scenery/${name}.webp`);
}
