import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const origin = process.argv[2] || "http://127.0.0.1:5183";
const db = new DatabaseSync("data/media.sqlite", {readOnly:true});
let count = 0;
for (const {path,mime,digest} of db.prepare("SELECT path,mime,digest FROM site_assets").all()) {
  const response = await fetch(origin + path);
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get("content-type"), mime);
  assert.equal(createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex"),digest,path);
  count++;
}
db.close();
console.log(count,"media files verified");
