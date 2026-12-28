import { DatabaseSync } from "node:sqlite";

export function installMedia(db) {
  const source = new DatabaseSync(new URL("../data/media.sqlite", import.meta.url), {readOnly:true});
  try {
    db.exec("PRAGMA busy_timeout=10000; BEGIN IMMEDIATE");
    db.exec(`CREATE TABLE IF NOT EXISTS site_assets(
      path TEXT PRIMARY KEY, mime TEXT NOT NULL, body BLOB NOT NULL, digest TEXT NOT NULL
    )`);
    const save = db.prepare(`INSERT INTO site_assets(path,mime,body,digest)
      VALUES(?,?,?,?) ON CONFLICT(path) DO UPDATE SET body=excluded.body,digest=excluded.digest
      WHERE excluded.path LIKE '/originals/%/index.html' AND excluded.digest<>site_assets.digest`);
    for (const row of source.prepare("SELECT * FROM site_assets").iterate())
      save.run(row.path,row.mime,row.body,row.digest);
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  } finally {
    source.close();
  }
}
