import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { Scene } from "../../components/Scene";

// Decode and re-encode locally. Never save the original file or its EXIF data.
async function thumbnail(file: File) {
  // Mobile pickers sometimes leave File.type empty. Identify the bytes instead.
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const magic = String.fromCharCode(...bytes);
  const type = magic.startsWith("\xff\xd8\xff")
    ? "image/jpeg"
    : magic.startsWith("\x89PNG\r\n\x1a\n")
      ? "image/png"
      : magic.startsWith("RIFF") && magic.slice(8) === "WEBP"
        ? "image/webp"
        : null;
  if (!type || file.size > 12000000)
    throw Error("Choose a JPEG, PNG or WebP up to 12 MB.");
  const image = new Image();
  image.src = URL.createObjectURL(file.slice(0, file.size, type));
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    for (const width of [640, 480, 320, 224]) {
      canvas.width = width;
      canvas.height = (width * 9) / 16;
      const scale = Math.max(
        width / image.naturalWidth,
        canvas.height / image.naturalHeight,
      );
      const w = image.naturalWidth * scale,
        h = image.naturalHeight * scale;
      canvas
        .getContext("2d")!
        .drawImage(image, (width - w) / 2, (canvas.height - h) / 2, w, h);
      const result = canvas.toDataURL("image/jpeg", 0.78);
      if (result.startsWith("data:image/jpeg;") && result.length <= 24000)
        return result;
    }
  } finally {
    URL.revokeObjectURL(image.src);
  }
  throw Error("Choose a smaller photo.");
}
export function MixPhoto({
  art,
  photo,
  change,
  wait,
}: {
  art: string;
  photo?: string;
  change: (photo?: string) => void;
  wait: (value: boolean) => void;
}) {
  const [error, fail] = useState("");
  return (
    <div className="stack mix-photo">
      <strong>Cover image</strong>
      <div className="row">
        <div className="mix-thumbnail">
          <Scene art={art} photo={photo} />
        </div>
        <label className="soft btn">
          <ImagePlus size={16} />
          {photo ? "Replace" : "Upload image"}
          <input
            type="file"
            aria-label="Cover image"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              wait(true);
              fail("");
              try {
                change(await thumbnail(file));
              } catch (err) {
                fail(
                  err instanceof Error && err.name === "Error"
                    ? err.message
                    : "Couldn’t open this image. Try another photo.",
                );
              } finally {
                wait(false);
              }
            }}
          />
        </label>
      </div>
      {photo && (
        <button
          className="accent"
          type="button"
          onClick={() => change(undefined)}
        >
          Remove photo
        </button>
      )}
      {error && <small role="alert">{error}</small>}
      <small>
        Shared links use the default artwork, keeping your photo private.
      </small>
    </div>
  );
}
