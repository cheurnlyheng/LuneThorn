// Optional offline rebuild for maintainers with the private field recordings.
// Keep this separate from npm run build so deployment needs only delivery files.
import { execFileSync } from "node:child_process";
if (process.argv.length > 2) {
  throw Error(
    "Edit scripts/field/collection.py to change an excerpt, then run node scripts/master.mjs without arguments.",
  );
}
execFileSync(
  process.env.PYTHON || (process.platform === "win32" ? "python" : "python3"),
  ["-B", "scripts/field/collection.py"],
  { stdio: "inherit" },
);
