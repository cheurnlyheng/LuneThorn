import { memo } from "react";

const artNames = new Set([
  "home",
  "rain",
  "library",
  "tower",
  "fire",
  "forest",
  "tavern",
  "dragon",
  "grove",
  "beacon",
  "ruins",
]);

// Pre-rendered vector scenes keep the live mixer free of thousands of SVG nodes.
export const Scene = memo(function Scene({ art }: { art: string }) {
  const name = artNames.has(art) ? art : "home";
  return (
    <span
      aria-hidden="true"
      className="scene"
      data-art={name}
      style={{ backgroundImage: "url(/scenery/" + name + ".webp)" }}
    >
      <span className="mist" />
      <span className="stars" />
    </span>
  );
});
