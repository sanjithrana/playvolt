import {
  existsSync,
  chmodSync,
  copyFileSync,
  constants,
  renameSync,
  rmSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
const target = "/data/portal.db";
process.umask(0o077);
if (!existsSync(target)) {
  const tmp = target + ".initial";
  rmSync(tmp, { force: true });
  copyFileSync("/seed/catalog.sqlite", tmp, constants.COPYFILE_EXCL);
  chmodSync(tmp,0o600);
  const db = new DatabaseSync(tmp, { readOnly: true });
  if (
    db.prepare("pragma quick_check").get().quick_check !== "ok" ||
    !db.prepare("select count(*) n from games where live is not null").get().n
  )
    throw Error("Seed database failed validation");
  db.close();
  renameSync(tmp, target);
}
chmodSync(target,0o600);
await import("./server.mjs");
