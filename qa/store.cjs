const { chromium } = require("../node_modules/playwright"),
  fs = require("fs"),
  { spawn } = require("child_process"),
  assert = require("assert/strict"),
  { zipSync } = require("fflate");
const dir = fs.mkdtempSync(require("os").tmpdir() + "/playvolt-"),
  port = 5192,
  base = "http://127.0.0.1:" + port;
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
  const p = await page("store");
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
  const get = (t, url) =>
    t.evaluate(async (url) => (await fetch("/api/" + url)).json(), url);
  const path = "admin/sponsors/campaigns";
  const offer = {
    action: "create",
    source: "Direct",
    brand: "Demo",
    title: "Test deal",
    terms: "Test only",
    category: "Books",
    url: "https://example.org/shop",
    expiry: "2099-01-01",
    code: "PRIVATE123",
    stock: 1,
    cost: 10,
  };
  assert.equal((await call(p, offer, path)).status, 403);
  assert.equal((await call(owner, offer, path)).status, 200);
  const id = (await get(owner, "admin/rewards/revenue")).offers[0].id;
  assert.equal((await get(p, "rewards")).length, 2);
  assert.equal(
    (
      await call(
        owner,
        { action: "publish", approved: true, id, cost: 10, stock: 1 },
        path,
      )
    ).status,
    200,
  );
  assert(!JSON.stringify(await get(p, "rewards")).includes("PRIVATE123"));
  const claim = (t) => call(t, {}, "rewards/" + id + "/claim");
  assert.equal((await claim(p)).status, 409);
  await call(p, { action: "read", id: -1 });
  await call(buyer, { action: "read", id: -1 });
  assert.equal((await get(p, "wallet/balance")).loyalty, 10);
  assert.equal((await claim(p)).status, 200);
  assert.equal((await claim(buyer)).status, 409);
  assert.equal((await get(p, "rewards/my-coupons"))[0].code, "PRIVATE123");
  assert.equal((await get(buyer, "wallet/balance")).loyalty, 10);
  assert.equal((await get(p, "wallet/balance")).loyalty, 0);
  await buyer.goto(base + "/#store");
  await buyer.reload();
  await buyer.waitForSelector(".shopGrid article");
  for (const width of [320, 390, 800, 1366]) {
    await buyer.setViewportSize({ width, height: 850 });
    assert(
      await buyer.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "store width " + width,
    );
  }
  await buyer
    .locator(".shopGrid article")
    .filter({ hasText: "One day" })
    .getByText("Redeem", { exact: true })
    .click();
  await buyer.getByText("Spend 50 Pixels").click();
  await buyer.getByText("Membership details").waitFor();
  assert.equal((await get(buyer, "wallet/balance")).pixels, 15);
  assert.equal((await call(buyer, {}, "rewards/-1/claim")).status, 409);
  assert((await get(buyer, "state")).worlds.premium > Date.now());
  assert.equal(
    (
      await call(
        owner,
        { action: "commission", id, ref: "duplicate", paise: 100 },
        path,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        owner,
        { action: "commission", id, ref: "duplicate", paise: 100 },
        path,
      )
    ).status,
    409,
  );
  await p.goto(base + "/#game/1");
  await p.waitForSelector(".adbox");
  await p.waitForTimeout(400);
  assert((await get(owner, "admin/rewards/revenue")).delivery.length > 0);
  await owner.goto(base + "/admin/store");
  await owner.reload();
  await owner.getByText("Ad reports").click();
  await owner.waitForSelector(".shopTable");
  assert.deepEqual(errors, []);
  console.log("Store passed");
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
