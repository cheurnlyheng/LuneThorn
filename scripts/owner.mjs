import { store } from "./storage.mjs";
const id = process.argv[2];
if (!id || !(await store.list("account:")).some((r) => r.value.id === id))
  throw Error("Supply the local account ID shown in Profile.");
const old = await store.get("config:owner");
if (old && old.value !== id)
  throw Error("A different owner already exists. No access changed.");
if (!old) await store.put("config:owner", id, 0);
console.log("Local owner verified. Reload /admin.");
