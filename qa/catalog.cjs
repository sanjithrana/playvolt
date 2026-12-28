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
  const p = await page("discovery");
  await p.selectOption('select[aria-label="All tags"]', "Puzzle");
  assert.equal(await p.locator(".card").count(), 3);
  await p.click('.chips button:has-text("Reset")');
  assert.equal(await p.locator(".card").count(), 7);
  await p.goto(base + "/#publishers");
  await p.click(".choice");
  for (const width of [320, 390, 800, 1366]) {
    await p.setViewportSize({ width, height: 850 });
    assert(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      "width " + width,
    );
  }
  async function join(t, name, key) {
    await t.evaluate(
      ({ name, key }) =>
        fetch("/api/account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: key ? "owner" : "player",
            key,
            studio: name,
            email: name + "@example.org",
            password: "catalog-test-123",
          }),
        }),
      { name, key },
    );
    await t.reload();
  }
  await join(p, "client");
  await p.getByText("Licensing & Reskins", { exact: true }).first().click();
  await p.fill("[name=brief]", "Quiz games for a classroom");
  await p.getByText("Request terms", { exact: true }).click();
  await p.waitForSelector(".requests summary");
  const other = await page("publishers");
  await join(other, "other");
  assert.equal(
    (await other.evaluate(() => fetch("/api/state").then((r) => r.json())))
      .requests.length,
    0,
  );
  const owner = await page("admin");
  await join(owner, "owner", fs.readFileSync(dir + "/owner-key.txt", "utf8"));
  await owner.click(".requests summary");
  await owner.fill("[name=reply]", "Under review");
  await owner.click(".requests button");
  await owner.waitForSelector('.requests summary:has-text("Reviewing")');
  await p.reload();
  await p.getByText("Licensing & Reskins", { exact: true }).first().click();
  await p.click(".requests summary");
  await p.waitForSelector('.requests p:has-text("Under review")');
  assert.deepEqual(errors, []);
  console.log("Catalog checks passed");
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
