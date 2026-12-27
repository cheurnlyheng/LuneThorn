import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
export const directory =
  process.env.LUNETHORN_DATA ||
  join(process.env.LOCALAPPDATA || homedir(), "Lunethorn", "local-test");
mkdirSync(directory, { recursive: true });
const db = new DatabaseSync(join(directory, "studio.sqlite"));
db.exec(
  "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, rev INTEGER, value TEXT)",
);
const decode = (row) =>
  row ? { rev: row.rev, value: JSON.parse(row.value) } : null;
export const store = {
  async get(id) {
    return decode(db.prepare("select * from records where id=?").get(id));
  },
  async list(prefix) {
    return db
      .prepare("select * from records where substr(id,1,?)=?")
      .all(prefix.length, prefix)
      .map(decode);
  },
  async put(id, value, rev) {
    const data = JSON.stringify(value);
    return (
      (rev
        ? db
            .prepare(
              "update records set rev=rev+1,value=? where id=? and rev=?",
            )
            .run(data, id, rev)
        : db
            .prepare("insert or ignore into records values(?,1,?)")
            .run(id, data)
      ).changes === 1
    );
  },
};
