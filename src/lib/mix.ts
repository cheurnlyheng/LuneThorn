import { z } from "zod";
import { slug } from "./catalog.ts";
const level = z.number().min(0).max(100);
export const key = z.string().regex(/^[a-z0-9-]{1,80}$/);
export const layerSchema = z
  .strictObject({
    id: key,
    soundId: key,
    level,
    mute: z.boolean(),
    min: z.number().min(2).max(600),
    max: z.number().min(2).max(600),
    distance: level,
    pan: z.number().min(-100).max(100),
    pitch: z.number().min(-12).max(12),
    speed: z.number().min(0.5).max(2),
    reverb: level,
    environment: z.enum(["outdoors", "indoors"]),
    fadeIn: z.number().min(0).max(30),
    fadeOut: z.number().min(0).max(30),
    timer: z.number().int().min(0).max(86400),
  })
  .refine((l) => l.max >= l.min);
export const mixSchema = z
  .strictObject({
    version: z.literal(1),
    name: z.string().trim().min(1).max(90),
    art: key,
    photo: z
      .string()
      .max(24000)
      .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/)
      .optional(),
    layers: z.array(layerSchema).max(10),
  })
  .refine((m) => new Set(m.layers.map((l) => l.id)).size === m.layers.length);
export type Mix = z.infer<typeof mixSchema>;
export type Layer = z.infer<typeof layerSchema>;
export const neutral = {
  distance: 0,
  pan: 0,
  pitch: 0,
  speed: 1,
  reverb: 0,
  environment: "outdoors" as const,
  fadeIn: 0.15,
  fadeOut: 1,
};
export function layer(
  name: string,
  level = 45,
  id: string = crypto.randomUUID(),
  min = 8,
  max = 20,
): Layer {
  return {
    id,
    soundId: slug(name),
    level,
    mute: false,
    min,
    max,
    ...neutral,
    timer: 0,
  };
}
export function migrate(value: unknown): Mix {
  const old = z
    .object({
      version: z.literal(1),
      levels: z.object({ rain: level, wind: level, thunder: level }),
      windSeconds: z.number(),
    })
    .safeParse(value);
  if (old.success) {
    const { rain, wind, thunder } = old.data.levels;
    return mixSchema.parse({
      version: 1,
      art: "rain",
      name: "Window storm",
      layers: [
        layer("Window rain", rain, "rain"),
        { ...layer("Forest wind", wind, "wind"), timer: old.data.windSeconds },
        layer("Distant rumble", thunder, "thunder", 6, 14),
      ],
    });
  }
  return mixSchema.parse(value);
}
export const starter = migrate({
  version: 1,
  levels: { rain: 55, wind: 35, thunder: 28 },
  windSeconds: 0,
});
