// Small drawing vocabulary in a 1200 × 600 viewBox. The seed is per illustration.
let seed;
export function reset(value) {
  seed = value;
}
export function rand(n = 1) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed / 4294967296) * n;
}
export const r = (n) => Math.round(rand(n));
export const repeat = (n, fn) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
export const path = (d, fill, opacity = 1) =>
  `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`;
export const pen = (d, color, width = 1, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round"/>`;
export const dot = (x, y, size, color, opacity = 1) =>
  `<circle cx="${x}" cy="${y}" r="${size}" fill="${color}" opacity="${opacity}"/>`;
export const glow = (x, y, w, h = w, opacity = 1, id = "lamp") =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="url(#${id})" opacity="${opacity}"/>`;
export const group = (transform, body, opacity = 1) =>
  `<g transform="${transform}" opacity="${opacity}">${body}</g>`;
export const linear = (id, colors) =>
  `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
export const halo = (id, color) =>
  `<radialGradient id="${id}"><stop stop-color="${color}"/><stop offset=".4" stop-color="${color}" stop-opacity=".38"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
export function diamonds(x, y, s) {
  return group(
    `translate(${x} ${y}) scale(${s})`,
    path("M0-10Q.6-1 6 0Q.6 1 0 10Q-.6 1-6 0Q-.6-1 0-10", "#ffefca") +
      glow(0, 0, 21, 21, 0.35),
  );
}
// Three different fir silhouettes with broken boughs, reused at several depths.
function fir(i) {
  let d = "M-2 0L0-199L2 0Z";
  for (let j = 0; j < 42; j++) {
    const y = -192 + j * 4.3;
    for (const side of [1, -1]) {
      const w = (2 + (j / 42) ** 0.8 * (28 + 7 * i)) * (0.48 + rand(0.69));
      const drop = w * 0.48 + rand(7);
      d += `M0 ${y.toFixed(1)}`;
      for (let k = 1; k < 9; k++)
        d += `L${((side * w * k) / 8).toFixed(1)} ${(y + (drop * k) / 8 + r(3)).toFixed(1)}`;
      for (let k = 8; k >= 0; k--)
        d += `L${(side * ((w * k) / 8 - r(3))).toFixed(1)} ${(y + (drop * k) / 8 + 3 + r(8)).toFixed(1)}`;
      d += "Z";
    }
  }
  return `<path id="fir${i}" d="${d}"/>`;
}
export const tree = (x, y, h, color) =>
  `<use xlink:href="#fir${r(2)}" fill="${color}" transform="translate(${x} ${y}) scale(${(h / 200).toFixed(3)})"/>`;
export const defs = () =>
  repeat(3, fir) +
  halo("lamp", "#ff9c3d") +
  halo("cream", "#ffe4a1") +
  halo("shade", "#060715") +
  linear("glass", ["#ffa649", "#fff3b6", "#f79734"]);
export function stars(n) {
  return (
    repeat(n, () =>
      dot(
        r(1200),
        r(341),
        (0.25 + rand(1)).toFixed(1),
        "#fff5e3",
        0.2 + rand(0.7),
      ),
    ) + repeat(13, () => diamonds(r(1200), r(280), 0.35 + rand(0.55)))
  );
}
export function motes(n, x, y, w, h) {
  return repeat(n, () => {
    const a = x + r(w),
      b = y + r(h),
      s = rand(2);
    return (
      dot(a, b, s, "#ffdf94", 0.35 + rand(0.6)) + glow(a, b, s * 6, s * 6, 0.46)
    );
  });
}
export function windowAt(x, y, w, h) {
  return group(
    `translate(${x} ${y}) scale(${w / 20} ${h / 32})`,
    path("M-13 3V-22Q0-47 13-22V3Z", "#1a1121") +
      path("M-10 0V-21Q0-41 10-21V0Z", "url(#glass)") +
      pen("M0 0V-31M-11-17H11M-11-9H11", "#522536", 1.6) +
      pen("M-13 2H13", "#ffad56", 1.4) +
      glow(0, -13, 44, 49, 0.74) +
      glow(0, -12, 16, 24, 0.43, "cream"),
  );
}
