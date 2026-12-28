import type { Metadata } from "next";

export const site = "https://www.lunethorn.rest";
export const production = process.env.VERCEL_ENV === "production";
export const searchablePages = {
  home: {
    path: "/",
    title: "Lunethorn · Ambient soundscapes for focus and sleep",
    description:
      "Listen to rain, forest winds and crackling fires, or explore fantasy soundscapes for reading, relaxation and sleep.",
  },
  studio: {
    path: "/studio",
    title: "Ambient sound mixer · Lunethorn Studio",
    description:
      "Layer rain, thunder and other ambient sounds. Adjust each layer’s volume and timing, then save or share your own soundscape.",
  },
} as const;

export function searchMetadata(page: keyof typeof searchablePages): Metadata {
  const { path, title, description } = searchablePages[page];
  return {
    title,
    description,
    alternates: { canonical: site + path },
    robots: { index: production, follow: production },
  };
}
