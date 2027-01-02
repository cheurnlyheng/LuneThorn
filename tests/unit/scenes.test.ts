import { expect, test } from "vitest";
import { sound } from "../../src/lib/catalog";
import { mixSchema } from "../../src/lib/mix";
import { asMix, scenes } from "../../src/lib/presets";

test.each(scenes)(
  "$name starts with a full mix and leaves room to customize",
  (scene) => {
    const { layers } = mixSchema.parse(asMix(scene));
    const clips = layers.map((part) => sound(part.soundId));
    expect(new Set(clips.map((clip) => clip.id)).size).toBe(layers.length);
    expect(layers.length).toBeGreaterThanOrEqual(5);
    expect(layers.length).toBeLessThan(10);
    expect(clips[0].event).toBe(false);
    const loops = layers.filter(
      (part, i) => !clips[i].event && !part.mute && part.level > 0,
    );
    expect(loops.length).toBeGreaterThanOrEqual(3);
    expect(loops.some((part) => part.fadeIn <= 0.4 && part.level >= 50)).toBe(
      true,
    );
    expect(loops.some((part) => part.pan < 0)).toBe(true);
    expect(loops.some((part) => part.pan > 0)).toBe(true);
    expect(clips.map((clip) => clip.id)).not.toContain("sharp-crack");
  },
);
