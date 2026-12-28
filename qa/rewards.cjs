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
  const p = await page("pixels/account");
  await p.getByText("Create player account").click();
  await p.fill("[name=studio]", "Tester");
  await p.fill("[name=email]", "p@example.org");
  await p.fill("[name=password]", "playvolt-test-987");
  await p.getByText("Join PlayVolt").click();
  await p.waitForSelector(".rg");
  const state = () =>
    p.evaluate(() =>
      fetch("/api/state")
        .then((r) => r.json())
        .then((s) => s.wallet),
    );
  assert.equal((await state()).balance, 60);
  await p.locator(".rtabs button").nth(1).click();
  await p.locator(".artlist button").first().click();
  await p.locator(".board button").first().click();
  await p.waitForSelector(".board button:disabled");
  const post = (page, data) =>
    page.evaluate(async (data) => {
      let r = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return r.json();
    }, data);
  const reveal = {
    action: "reveal",
    card: 0,
    indices: Array.from({ length: 49 }, (_, i) => i),
  };
  await post(p, reveal);
  await post(p, reveal);
  assert.equal((await state()).balance, 41);
  await p.reload();
  await p.getByText("View in Hall of Arts").click();
  await p.locator(".artlist button").click();
  await p.waitForSelector("dialog");
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 840 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  const friend = await page("home");
  await friend.evaluate(
    (ref) =>
      fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "player",
          studio: "new",
          email: "friend@example.org",
          password: "friend00000",
          ref,
        }),
      }),
    (await state()).code,
  );
  for (let i = 0; i < 2; i++) await post(friend, { action: "pulse", game: 1 });
  assert.equal((await state()).balance, 91);
  await p.goto(base + "/#game/1");
  await p.click("[title=Like]");
  await p.click("[title=Comments]");
  await p.fill("[name=comment]", "Hello");
  await p.click(".social .rb");
  await p.waitForSelector(".social section p");
  assert.equal((await post(friend, { game: 1 })).social.up, 1);
  assert.deepEqual(errors, []);
  console.log("Rewards checks passed");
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
