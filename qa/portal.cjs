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
require("fs").writeFileSync(fixture,media.prepare("select body from site_assets where path='/art0.webp'").get().body);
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
  let p = await page("home");
  assert.equal(await p.getByText(/^admin( console)?$/i).count(), 0);
  assert.equal(await p.locator(".homeSpotlight .primary, .orbitPlay:not(.gmArcade *)").count(), 7);
  await p.screenshot({ path: "qa/home2.png" });
  for (let i of [0, 1, 2, 3, 4, 5, 6]) {
    await p.locator(".homeSpotlight .primary, .orbitPlay:not(.gmArcade *)").nth(i).click();
    await p
      .locator(".player canvas,.tiles button,.original button")
      .first()
      .click();
    await p.waitForTimeout(220);
    await p.click("[title=Close]");
  }
  await p.click(".studioLink");
  await p.screenshot({ path: "qa/dev.png" });
  for (let width of [320, 390, 800]) {
    await p.setViewportSize({ width, height: 850 });
    if (await p.evaluate(() => document.body.scrollWidth > innerWidth))
      throw Error("overflow " + width);
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  async function register(p, user, key) {
    if (key) await p.fill("[name=key]", key);
    await p.fill("[name=studio]", user);
    await p.fill("[name=email]", user + "@example.test");
    await p.fill("[name=password]", "examplepassword");
    await p.click("form .primary");
    await p.waitForSelector(".stats");
  }
  await register(p, "Developer");
  await p.getByRole("button", { name: "Upload", exact: true }).click();
  await p.fill("[name=title]", "Test release");
  await p.fill("[name=controls]", "Tap");
  await p.fill("[name=details]", "Tap to test");
  await p.setInputFiles("[name=build]", {
    name: "game.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({
        "index.html": Buffer.from(
          '<script src="playvolt.js"></script><script src="go.js"></script>',
        ),
        "playvolt.js": fs.readFileSync("public/playvolt.js"),
        "go.js": Buffer.from(
          'PlayVolt.storage.save({level:2}).then(()=>PlayVolt.storage.load()).then(v=>{if(v.level===2)document.documentElement.dataset.ready="yes"})',
        ),
      }),
    ),
  });
  await p.setInputFiles("[name=cover]", fixture);
  await p.check("[name=rights]");
  await p.click("form .primary");
  await p.click(".row button");
  await p
    .frameLocator("iframe")
    .locator("html[data-ready=yes]")
    .waitFor({ state: "attached" });
  await p.click("[title=Close]");
  const post = (p, path, body) =>
    p.evaluate(
      async ([path, body]) => {
        let r = await fetch("/api/" + path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return r.status;
      },
      [path, body],
    );
  const state = (p) =>
    p.evaluate(() => fetch("/api/state").then((r) => r.json()));
  let action = { id: 8, version: 8, action: "publish" };
  assert.equal(await post(p, "review", action), 403);
  const d = await page("developer");
  await register(d, "Second");
  assert.equal((await state(d)).builds.length, 0);
  const denied = await browser.newPage({storageState:await p.context().storageState()});
  await denied.goto(base + "/admin");
  await denied.getByText(/Owner access required/).waitFor({timeout:5000});
  assert.equal(await denied.getByText("Review queue",{exact:true}).count(),0);
  await denied.close();
  const a = await page("admin");
  await a.waitForURL(base + "/admin");
  assert.equal(await a.locator(".destinations, .homeSpotlight, .studioLink").count(),0);
  await register(a, "Owner", fs.readFileSync(dir + "/owner-key.txt", "utf8"));
  await a.screenshot({ path: "qa/admin.png" });
  await a.getByText("Publish", { exact: true }).click();
  await a.waitForSelector(".row", { state: "detached" });
  assert.equal((await state(d)).games.length, 8);
  let update = {
    id: 8,
    title: "Test v2",
    genre: "Action",
    details: "Updated",
    rights: true,
    data: Buffer.from("new").toString("base64"),
    cover: (await state(p)).builds[0].cover,
  };
  assert.equal(await post(d, "upload", update), 403);
  assert.equal(await post(p, "upload", update), 200);
  assert.equal((await state(d)).games.find((g) => g.id === 8).version, 8);
  assert.equal(await post(a, "review", { ...action, version: 9 }), 200);
  assert.equal((await state(d)).games.find((g) => g.id === 8).version, 9);
  assert.equal(await post(a, "review", action), 200);
  assert.equal((await state(d)).games.find((g) => g.id === 8).version, 8);
  assert.equal(
    await post(a, "settings", { ads: true, uploads: true, share: 60 }),
    200,
  );
  const basic = await page("game/8");
  assert.equal(await basic.locator(".adbox").count(), 0);
  assert.equal(
    await post(a, "income", { id: 8, gross: 100, reference: "blocked" }),
    403,
  );
  assert.equal(await post(p, "upload", { ...update, stage: "Full" }), 403);
  assert.equal(
    await post(a, "settings", {
      ads: true,
      uploads: true,
      share: 60,
      days: 0,
      players: 0,
      score: 0,
    }),
    200,
  );
  const sharp = require("sharp"),
    form = {
      meta: JSON.stringify({ ...update, zip: true, initial: 1, stage: "Full" }),
      build: {
        name: "game.zip",
        mimeType: "application/zip",
        buffer: Buffer.from(
          zipSync({
            "index.html": Buffer.from(
              '<script src="playvolt.js"></script><script>PlayVolt.gameplay.start()</script>',
            ),
            "playvolt.js": fs.readFileSync("public/playvolt.js"),
          }),
        ),
      },
    };
  for (const [name, w, h] of [
    ["portrait", 90, 160],
    ["square", 90, 90],
  ])
    form[name] = {
      name: name + ".png",
      mimeType: "image/png",
      buffer: await sharp(fixture).resize(w, h).png().toBuffer(),
    };
  for (const [name, size] of [
    ["wideVideo", "160x90"],
    ["tallVideo", "90x160"],
  ]) {
    const file = dir + "/" + name + ".mp4";
    require("child_process").execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=size=" + size + ":rate=2:duration=16",
      "-movflags",
      "faststart",
      file,
    ]);
    form[name] = {
      name: name + ".mp4",
      mimeType: "video/mp4",
      buffer: fs.readFileSync(file),
    };
  }
  const result = await p.request.post(base + "/api/upload", {
    headers: { origin: base },
    multipart: form,
  });
  assert.equal(result.status(), 200, await result.text());
  assert.equal(await post(a, "review", { ...action, version: 10 }), 200);
  assert.equal(
    await post(a, "income", { id: 8, gross: 10000, reference: "Example" }),
    200,
  );
  assert.equal((await state(p)).income[0].earned, 6000);
  assert.equal((await state(d)).income.length, 0);
  const direct={id:8,gross:10000,reference:"Direct receipt",traffic:"direct"};
  assert.equal(await post(a,"income",direct),200);
  assert.equal((await state(p)).income.find(i=>i.reference===direct.reference).earned,10000);
  assert.equal(await post(a,"income",direct),409);
  assert.equal(await post(p,"admin/ads",{}),403);
  assert.equal((await state(p)).adsManager,undefined);
  await a.goto(base+"/admin/ads");
  await a.waitForSelector(".pvNetworks",{timeout:6000});
  assert.equal(await a.locator(".pvNetworks section").count(),9);
  await a.getByText("Check this host",{exact:true}).click();
  await a.getByText(/Both seller records found/).waitFor({timeout:5000});
  await a.fill('[aria-label="Website domain"]',"games.example.org");
  await a.getByText("Add domain",{exact:true}).click();
  await a.fill('[aria-label="GameMonetize game ID"]',"sampletestid");
  await a.getByText("Save settings",{exact:true}).click();
  await a.getByText("Ads settings saved",{exact:true}).waitFor({timeout:5000});
  const options=(await state(a)).adsManager.providers[6].options;
  assert.equal(options.sites[0].domain,"games.example.org");
  assert.ok(Object.values(options.games).includes("sampletestid"));
  for(const btn of await a.locator(".pvNetworks button").all()){
    await btn.click();
    await a.getByText("Complete test",{exact:true}).click();
  }
  await a.locator(".pvNetworks a").first().click();
  await a.waitForSelector(".pvMock",{timeout:5000});
  assert.equal(await a.locator(".pvMock").count(),4);
  await a.goto(base+"/admin/ads");
  const cfg=(await state(a)).adsManager;
  cfg.providers[0].priority=17;
  assert.equal(await post(a,"admin/ads",cfg),200);
  assert.equal((await state(a)).adsManager.providers[0].priority,17);
  cfg.providers[0].enabled=true;
  assert.equal(await post(a,"admin/ads",cfg),400);
  const detail = await page("game/2");
  const titles = await detail
    .locator(".nextGrid button:visible")
    .allTextContents();
  assert.equal(new Set(titles).size, 7);
  assert(!titles.includes("Sunstone Circuit"));
  await detail.screenshot({ path: "qa/detail.png" });
  await require("sharp")("qa/detail.png")
    .resize(750)
    .toFile("qa/detailSmall.png");
  assert.equal(await detail.locator(".rightRail .nextGrid button").count(), 4);
  assert.equal(
    await detail.locator(".leftNext .nextGrid button:visible").count(),
    3,
  );
  await detail.locator(".leftNext .nextGrid button").first().click();
  await detail.waitForURL((url) => url.hash !== "#game/2");
  assert.equal(
    await post(a, "edit", {
      ...update,
      version: 8,
      sponsor: "Sample sponsor",
      url: "https://example.org",
    }),
    200,
  );
  const sponsored = await page("game/8");
  assert.equal(
    await sponsored.locator('a[href="https://example.org"]').count(),
    4,
  );
  for (const width of [320, 390, 800, 960, 1366]) {
    await sponsored.setViewportSize({ width, height: 820 });
    assert.equal(
      await sponsored.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const ad = await sponsored.locator(".rightRail .sideAd").boundingBox(),
      game = await sponsored.locator(".player").boundingBox();
    assert.ok(
      width >= 761 ? ad.x >= game.x + game.width : ad.y >= game.y + game.height,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Passed portal checks");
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



