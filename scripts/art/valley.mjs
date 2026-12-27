import {
  dot,
  glow,
  group,
  halo,
  linear,
  motes,
  path,
  pen,
  r,
  rand,
  repeat,
  stars,
  tree,
} from "./ink.mjs";

// Jagged ridges and stand lines. The sky gets progressively warmer toward the water.
export function valley(palette, mx, my, moon, focus = 600, phase = "full") {
  const [night, blue, rose, haze, ridge, middle, bank, water] = palette;
  const sky =
    linear("sky", [night, blue, rose, haze]) +
    linear("water", [water, middle, night]) +
    halo("mist", haze) +
    halo("cloud", rose);
  const clouds = repeat(38, () => {
    const x = r(1200),
      y = 75 + r(213),
      w = 45 + r(230);
    return group(
      `translate(${x} ${y}) rotate(-5)`,
      glow(0, 0, w, 4 + r(17), 0.26, "cloud") +
        path(
          "M-" +
            w +
            " 0q" +
            w +
            " -3 " +
            w * 2 +
            " 0q-" +
            w +
            " 9 -" +
            w * 2 +
            " 0",
          haze,
          0.08,
        ),
    );
  });
  const hills = repeat(4, (k) => {
    const color = [ridge, middle, bank, night][k];
    const base = 236 + k * 52;
    const elevation = (x) =>
      base +
      Math.sin(x / 65 + k * 4) * 24 +
      Math.sin(x / 117 + k) * 33 +
      Math.sin(x / 24) * 7 +
      Math.sin(x / 11 + k) * 3 +
      44 * Math.exp(-(((x - mx) / 130) ** 2));
    const contour = repeat(
      402,
      (i) => `L${i * 3} ${Math.round(elevation(i * 3) + r(6))}`,
    );
    return (
      path("M-4 465" + contour + "V470Z", color) +
      (k === 0
        ? ""
        : repeat(202, (i) =>
            tree(
              i * 6,
              Math.round(elevation(i * 6)) + 13,
              14 + r(8 + k * k * 4),
              color,
            ),
          )) +
      glow(mx, base + 34, 720, 67, 0.24, "mist") +
      glow(focus + 140, base + 44, 480, 20, 0.18, "mist")
    );
  });
  return `<defs>${sky}</defs><g id="valley">
 ${path("M0 0H1200V414H0Z", "url(#sky)") + glow(mx, my, 383, 323, 0.43, "mist") + stars(490)}
 ${glow(mx, my, moon * 3.7, moon * 3.7, 0.38, "cream") + glow(mx, my, moon * 1.6, moon * 1.6, 0.38, "cream")}
 ${
   phase === "crescent"
     ? group(
         `translate(${mx} ${my}) rotate(-22) scale(${moon / 100})`,
         path("M35-94A100 100 0 1 0 92 40A88 88 0 0 1 35-94", "#fff1cc"),
       )
     : phase === "full"
       ? dot(mx, my, moon, "#fff1cc") +
         repeat(70, () => {
           const a = rand(6.283),
             v = rand(0.87) * moon;
           return dot(
             mx + Math.cos(a) * v,
             my + Math.sin(a) * v,
             rand(moon * 0.13),
             "#ffc780",
             rand(0.13),
           );
         })
       : ""
 }
 ${clouds + hills}
 ${repeat(95, (i) => tree(i * 13, 422, 14 + r(29) + Math.abs(i * 13 - mx) * 0.1, bank))}
 ${glow(mx, 393, 500, 38, 0.43, "mist") + glow(mx + 91, 384, 220, 9, 0.3, "mist")}
 </g>
 ${path("M0 411H1200V600H0Z", "url(#water)")}
 <use xlink:href="#valley" transform="translate(0 822) scale(1 -1)" opacity=".38"/>
 ${glow(mx, 427, 130, 92, 0.33, "cream")}
 ${repeat(440, (i) => {
   const x = r(1200),
     y = 411 + r(189);
   return pen(
     `M${x} ${y}l${r(69)} -.6`,
     i % 2 ? haze : night,
     0.5 + rand(1.7),
     rand(0.31),
   );
 })}
 ${reflection(mx, 411, 150, 66, "#ffe1b2")}
 `;
}
export function reflection(x, y, h, w, color) {
  return repeat(98, () => {
    const d = rand(1);
    return pen(
      `M${x + Math.round((rand(2) - 1) * w * (d + 0.18))} ${(y + d * h).toFixed(1)}h${2 + r(35)}`,
      color,
      0.5 + rand(2.3),
      rand(0.72) * (1 - d),
    );
  });
}
export function shore(x, y, color) {
  const hill = path(
    `M${x - 216} ${y + 16}q50-16 126-24l110-5 81 3 63 -14 118-35H1300V${y + 26}H${x + 56}l-130-5Z`,
    color,
  );
  const boughs = repeat(54, (i) =>
    tree(x + 89 + i * 6, y + 4 - r(24), 50 + r(195) + i * 3, color),
  );
  return (
    hill +
    boughs +
    repeat(19, (i) => tree(x - 155 + i * 5, y + 8, 40 + r(99), color))
  );
}
export function framing(dark = "#0c0e1c", hero = false) {
  const edges = repeat(
    14,
    (i) =>
      tree(i * 13, 600, 200 + rand(310) + (14 - i) * 12, dark) +
      tree(1200 - i * 7, 556 + r(80), 110 + rand(258) + (14 - i) * 16, dark),
  );
  const land = path(
    "M0 431Q212 512 260 507T419 554Q690 655 1200 485V613H0Z",
    dark,
  );
  const reeds = repeat(360, () => {
    const x = r(1200),
      y = 505 + Math.sin((x / 1200) * Math.PI) * 93;
    return path(`M${x} ${y}l${r(32) - 15} -${r(37)}l${r(17) - 5} 44Z`, dark);
  });
  return (
    edges +
    land +
    reeds +
    (hero ? tree(175, 551, 687, dark) + tree(1167, 485, 628, dark) : "") +
    motes(87, 15, 356, 1180, 224)
  );
}
