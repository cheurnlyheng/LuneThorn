import { join } from "node:path";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { directory } from "./storage.mjs";
export const media = {
  async put(path, bytes) {
    const file = join(directory, path);
    await mkdir(join(file, ".."), { recursive: true });
    await writeFile(file, bytes, { flag: "wx" });
  },
  async get(path) {
    try {
      return await readFile(join(directory, path));
    } catch {
      return null;
    }
  },
};
