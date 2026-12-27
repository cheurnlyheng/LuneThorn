import {
  dot,
  glow,
  group,
  motes,
  path,
  pen,
  r,
  rand,
  repeat,
  windowAt,
} from "./ink.mjs";
import { reflection, shore } from "./valley.mjs";

function gable(x, y, w, h, light = false) {
  const outline = "M-70-42Q-34-62 0-158Q24-75 67-42";
  return group(
    `translate(${x} ${y}) scale(${w / 140} ${h / 158})`,
    path("M-52 0V-50L0-150 52-49V0Z", light ? "#56303a" : "#302039") +
      repeat(10, (i) => pen(`M-50 -${i * 5}H51`, "#1f1526", 2, 0.6)) +
      pen(
        "M-38 0V-55M38 0V-55M-46 -48H44M-20-88H22M0-88V-136M-42-50l28-36M42-51l-28-36",
        "#291929",
        5,
      ) +
      windowAt(0, -60, 17, 27) +
      windowAt(0, -7, 27, 36) +
      pen(outline, "#0e0c1c", 14) +
      pen(outline, "#907384", 3) +
      pen("M-70-47Q-35-68 0-164Q26-78 67-47", "#da9b81", 1.8) +
      pen("M0-145V-184", "#110e20", 3) +
      dot(0, -177, 4, "#151328"),
  );
}
export function cottage(x, scale = 1) {
  const wood = "#151325";
  const roof = "M-169-43 Q-120-78-91-145 L54-156 Q82-93 155-59L40-36Z";
  const pier =
    pen("M-206 16h143m-130 0v23m20-23v23m80-23v13m-39-13v16", wood, 5) +
    pen("M-210 14h150", "#af7c72", 1);
  const main =
    path("M-140 0V-64L124-86V0Z", "#3b2130") +
    repeat(12, (i) => pen(`M-139 -${i * 5}H122`, "#211325", 2)) +
    path(roof, wood) +
    pen("M-166-43Q-120-80-91-145L54-156", "#cea7a0", 2.8) +
    repeat(12, (i) =>
      pen(`M${-90 + i * 11} -145l${-58 + i * 4} 99`, "#715071", 1.6, 0.36),
    ) +
    path("M-103-128v-49h-3v-9h25v8h-3v51Z", wood) +
    repeat(15, (i) =>
      glow(
        -93 - i * 2.5 + Math.sin(i * 0.43) * 13,
        -188 - i * 7,
        6 + i * 2,
        13 + i,
        0.23 - i * 0.014,
        "mist",
      ),
    ) +
    windowAt(-65, -12, 17, 26) +
    windowAt(-32, -10, 20, 30) +
    windowAt(108, -10, 19, 31) +
    gable(-119, 1, 89, 97) +
    gable(30, 1, 161, 179, true) +
    gable(82, 1, 80, 98) +
    pen("M-152 0H142M-151 4H138", wood, 6) +
    pier +
    pen("M-182 13V-23h12", wood, 3) +
    dot(-171, -16, 3, "#ffd180") +
    glow(-171, -16, 23, 23, 0.89);
  return (
    shore(x, 408, "#151426") +
    group(`translate(${x} 404) scale(${scale})`, main) +
    glow(x, 402, 138, 21, 0.37) +
    reflection(x + 26, 434, 150, 28, "#ff9e45") +
    reflection(x - 91, 432, 80, 18, "#e58b47") +
    motes(24, x - 140, 350, 310, 110)
  );
}
function turret(x, y, size) {
  return group(
    `translate(${x} ${y}) scale(${size})`,
    path("M-52 0L-38-177H41L54 0Z", "#1d1830") +
      path("M-41-153L-53-176H50L39-151Z", "#120e21") +
      path("M-44-177V-241H46V-177Z", "#302137") +
      windowAt(-21, -188, 11, 31) +
      windowAt(1, -188, 12, 31) +
      windowAt(23, -188, 11, 31) +
      path("M-77-221Q-26-266 0-406Q17-278 75-221Z", "#141128") +
      pen("M-78-220Q-24-265 0-407", "#cea6c4", 3) +
      pen("M-64-221H65M0-382V-451", "#161123", 5) +
      path("M0-449q27-12 66 6q-33-1-66 12", "#7e3d59") +
      windowAt(-12, -106, 10, 26) +
      windowAt(13, -59, 12, 23) +
      windowAt(-21, -23, 10, 16),
  );
}
export function tower() {
  return (
    shore(655, 417, "#100e25") +
    path("M392 511L474 376 672 283 823 395 932 497Z", "#161329") +
    turret(700, 330, 0.6) +
    turret(645, 347, 0.72) +
    turret(739, 357, 0.4) +
    turret(578, 359, 0.35) +
    gable(642, 358, 142, 128) +
    repeat(18, (i) =>
      glow(650 + Math.sin(i * 0.27) * 64, 367 + i * 5, 10, 3, 0.82),
    )
  );
}
export function beacon() {
  return (
    shore(724, 412, "#161927") +
    path("M612 405L650 148H693L735 405Z", "#cab8b9") +
    path("M676 405L676 146H694L735 405Z", "#514363") +
    path("M640 212H702L708 248H635ZM624 317H720L726 353H619Z", "#863751") +
    path("M624 151H721V140H624ZM632 94L672 52 717 94Z", "#251a32") +
    path("M645 139V94H698V139", "#fff2ab") +
    pen("M647 140V91M673 140V91M697 140V91M672 60V28", "#211732", 6) +
    path("M662 110L0 12V232Z", "#ffedc6", 0.36) +
    glow(672, 117, 152, 134, 0.97, "cream") +
    windowAt(662, 292, 10, 19) +
    reflection(648, 441, 112, 31, "#eebd90")
  );
}
export function ruins() {
  return repeat(5, (i) => {
    const h = [262, 324, 391, 318, 260][i];
    return group(
      `translate(${225 + i * 148} 440)`,
      pen(
        `M0 0V-${h - 95}Q12-${h - 45} 74-${h}Q136-${h - 45} 148-${h - 95}V0`,
        "#162139",
        30,
      ) +
        pen(`M-24-${h - 102}h48M-21-10h42`, "#13162b", 19) +
        repeat(37, () =>
          pen(
            `M${r(42) - 21} -${h - 121 + r(26)}l${r(21) - 11} ${r(128)}`,
            "#0c1826",
            2,
          ),
        ) +
        repeat(12, () => treeVine(r(122), -h + 61 + r(31))),
    );
  });
}
const treeVine = (x, y) =>
  pen(`M${x} ${y}q-7 33 0 ${r(114)}`, "#17192b", 3, 0.62);
