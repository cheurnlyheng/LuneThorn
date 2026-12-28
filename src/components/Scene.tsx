import { memo } from "react";

import { illustrations, scenes } from "../lib/presets";
import { useCollection } from "../stores/collection";

// Pre-rendered vector scenes keep the live mixer free of thousands of SVG nodes.
export const Scene = memo(function Scene({
  art,
  photo,
}: {
  art: string;
  photo?: string;
}) {
  useCollection();
  const key = scenes.find((p) => p.art === art)?.artwork ?? art;
  const name = Object.hasOwn(illustrations, key) ? key : "home";
  return (
    <span
      aria-hidden="true"
      className="scene"
      data-art={name}
      style={{
        backgroundImage: photo
          ? 'url("' + photo + '")'
          : "url(/scenery/" + name + ".webp)",
      }}
    >
      <span className="mist" />
      <span className="stars" />
    </span>
  );
});
