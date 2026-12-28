const { chromium } = require("../node_modules/playwright"),
  fs = require("fs"),
  { spawn } = require("child_process"),
  assert = require("assert/strict"),
  { zipSync } = require("fflate");
const dir = fs.mkdtempSync(require("os").tmpdir() + "/playvolt-"),
  port = 5192,
  base = "http://127.0.0.1:" + port;
const fixture = dir + "/art.webp";
const media = new (require("node:sqlite").DatabaseSync)("data/media.sqlite", {readOnly:true});
require("fs").writeFileSync(fixture,media.prepare("select body from site_assets where path='/art1.webp'").get().body);
media.close();
const server = spawn(process.execPath, ["server/server.mjs"], {
  env: { ...process.env, PORT: String(port), DATA_DIR: dir },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
async function check() {
  await require("events").once(server.stdout, "data");
  browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
  });
  const errors = [];
  async function page(hash) {
    let p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    p.setDefaultTimeout(3500);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 130));
    });
    await p.goto(base + "/#" + hash, { waitUntil: "networkidle" });
    return p;
  }
  const p = await page("library");
  await p.waitForSelector(".edition");
  assert.equal(await p.locator(".edition").count(), 3);
  await p.locator(".edition button.hot").first().click();
  await p.waitForSelector(".leaf img");
  await p.goto(base + "/#marketplace");
  await p.waitForSelector(".edition");
  for (const width of [320, 390, 800, 1366]) {
    await p.setViewportSize({ width, height: 850 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Marketplace width " + width,
    );
  }
  const call = (t, p, endpoint = "worlds") =>
    t.evaluate(
      async ([p, endpoint]) => {
        const r = await fetch("/api/" + endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(p),
        });
        return { status: r.status, ...(await r.json()) };
      },
      [p, endpoint],
    );
  async function join(t, name, key) {
    assert.equal(
      (
        await call(
          t,
          {
            mode: key ? "owner" : "player",
            key,
            studio: name,
            email: name + "@example.org",
            password: "examplepassword",
          },
          "account",
        )
      ).status,
      200,
    );
  }
  await join(p, "artist");
  const buyer = await page("library"),
    owner = await page("library");
  await join(buyer, "reader");
  await join(owner, "manager", fs.readFileSync(dir + "/owner-key.txt", "utf8"));
  const post = {
    action: "submit",
    kind: "Novel",
    title: "The river",
    chapter: "One",
    genre: "Mystery",
    lang: "English",
    summary: "A test",
    price: 45,
    pages: ["First page", "Last page"],
    rights: true,
  };
  assert.equal((await call(p, post)).status, 200);
  const id = (await call(p, { action: "browse" })).items[0].id;
  assert.equal((await call(buyer, { action: "read", id })).status, 403);
  assert.equal(
    (await call(p, { action: "review", status: "Live", id })).status,
    403,
  );
  assert.equal(
    (await call(owner, { action: "review", status: "Live", id })).status,
    200,
  );
  assert.equal((await call(buyer, { action: "read", id })).status, 403);
  await call(buyer, { action: "order", id });
  const settle = { action: "settle", receipt: "qa", id: 1 };
  assert.equal((await call(buyer, settle)).status, 403);
  assert.equal((await call(owner, settle)).status, 200);
  assert.equal((await call(owner, settle)).status, 409);
  assert.deepEqual(
    (await call(buyer, { action: "read", id })).pages,
    post.pages,
  );
  await call(buyer, { action: "order", id: 0 });
  assert.equal(
    (await call(owner, { ...settle, id: 2, receipt: "sub" })).status,
    200,
  );
  assert((await call(buyer, { action: "browse" })).premium > Date.now());
  const duel = await call(p, { action: "duel" });
  await call(buyer, { action: "duel", code: duel.code, join: true });
  assert.equal(
    (
      await call(p, {
        action: "duel",
        code: duel.code,
        answers: duel.pairs.map(([x, y]) => x * y),
      })
    ).score,
    5,
  );
  assert.equal(
    (
      await call(buyer, {
        action: "duel",
        code: duel.code,
        answers: [0, 0, 0, 0, 0],
      })
    ).other,
    5,
  );
  const before = (await call(buyer, { action: "browse" })).days;
  assert.equal(before.length, 1);
  const state = await buyer.evaluate(() =>
    fetch("/api/state").then((r) => r.json()),
  );
  assert.equal(state.wallet.quests.find((q) => q.name === "Daily reader").n, 1);
  await buyer.goto(base + "/#game/1");
  await buyer.reload();
  await buyer.waitForSelector(".player");
  assert.equal(await buyer.locator(".adbox,.pgSkyBox").count(), 0);
  await p.goto(base + "/#playroom");
  await p.waitForSelector(".seedBoard");
  await p.locator(".seedBoard button:enabled").first().click();
  await p.getByText("Chai Stand", { exact: true }).first().click();
  await p.getByText("Open stall", { exact: true }).click();
  await p.getByText(/Day 2/).waitFor();
  await p.goto(base + "/#creator");
  await p.reload();
  await p.locator("summary").filter({ hasText: "Submit a chapter" }).click();
  for (const [key, val] of Object.entries({
    title: "Art",
    chapter: "01",
    lang: "English",
    genre: "Landscape",
    summary: "Original art",
  }))
    await p.fill("[name=" + key + "]", val);
  await p.setInputFiles("[name=pictures]", fixture);
  await p.check(".world [type=checkbox]");
  await p.getByText("Submit for review", { exact: true }).click();
  await p.getByText("Submitted for owner review", { exact: false }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Worlds passed");
}
check()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    server.kill();
  });
