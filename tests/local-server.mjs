import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.LUNETHORN_DATA = mkdtempSync(join(tmpdir(), "lunethorn-tests-"));
await import("../scripts/serve.mjs");
