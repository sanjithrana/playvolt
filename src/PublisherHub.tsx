import React, { useState } from "react";
import {
  BriefcaseBusiness,
  Code,
  Rss,
  Globe,
  TrendingUp,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  Download,
} from "lucide-react";
import { LOCALES } from "./locales";
import { Requests } from "./Catalog";

const ALL_CATEGORIES = [
  "Action",
  "Puzzle",
  "Racing",
  "Arcade",
  "Adventure",
  "Strategy",
  "Sports",
  "Simulation",
  "Match 3",
  "Bubble Shooter",
  "Cards",
  "Quiz",
  "Jump & Run",
  "Multiplayer",
];

export function PublisherHub({ cat, games, me, data, mutate, go, busy }) {
  const [tab, setTab] = useState<
    "shortlist" | "affiliate" | "feeds" | "whitelabel" | "revenue" | "license"
  >("shortlist");
  const [calcMonthly, setCalcMonthly] = useState(100000);
  const [calcDirectPct, setCalcDirectPct] = useState(30);
  const [calcPlatformShare, setCalcPlatformShare] = useState(
    Number(data?.settings?.share) || 50,
  );
  const [copied, setCopied] = useState("");
  const [feedCat, setFeedCat] = useState("");
  const [feedCol, setFeedCol] = useState("");
  const [feedOri, setFeedOri] = useState("");
  const [feedLang, setFeedLang] = useState("");
  const [feedSort, setFeedSort] = useState("rkscore");
  const [feedChild, setFeedChild] = useState(false);
  const [feedNoBlood, setFeedNoBlood] = useState(false);
  const [feedExcl, setFeedExcl] = useState(false);
  const [feedMobile, setFeedMobile] = useState(false);
  const [feedLimit, setFeedLimit] = useState("25");
  const [feedPreview, setFeedPreview] = useState("");

  const myAff = data?.affiliates?.[0];
  const [feedSid, setFeedSid] = useState(
    myAff?.sid || localStorage.pvAffSid || "",
  );

  const chosen = games.filter((g) => cat.short.includes(g.id));
  const activeSid = feedSid.trim() || myAff?.sid || "";

  const feedParams = new URLSearchParams();
  if (feedCat) feedParams.set("category", feedCat);
  if (feedCol) feedParams.set("collection", feedCol);
  if (feedOri) feedParams.set("orientation", feedOri);
  if (feedLang) feedParams.set("lang", feedLang);
  if (feedSort) feedParams.set("sort", feedSort);
  if (feedChild) feedParams.set("child_friendly", "1");
  if (feedNoBlood) feedParams.set("no_blood", "1");
  if (feedExcl) feedParams.set("exclusive", "1");
  if (feedMobile) feedParams.set("mobile", "1");
  if (feedLimit) feedParams.set("limit", feedLimit);
  if (activeSid) feedParams.set("sid", activeSid);
  const qStr = feedParams.toString() ? "?" + feedParams.toString() : "";
  const jsonUrl = `${location.origin}/api/feed.json${qStr}`;
  const rssUrl = `${location.origin}/api/feed.rss${qStr}`;

  async function copy(text, tag) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      prompt("Copy", text);
    }
    setCopied(tag);
    setTimeout(() => setCopied((v) => (v === tag ? "" : v)), 2000);
  }

  async function loadPreview() {
    try {
      const r = await fetch(jsonUrl);
      const j = await r.json();
      setFeedPreview(JSON.stringify(j, null, 2).slice(0, 4500));
    } catch (e: any) {
      setFeedPreview("Error loading feed: " + e.message);
    }
  }

  function exportCsv() {
    const header = [
      "id",
      "title",
      "genre",
      "studio",
      "orientation",
      "childFriendly",
      "noBlood",
      "exclusive",
      "rkScore",
      "plays",
      "embedUrl",
      "gameUrl",
    ];
    const rows = (chosen.length ? chosen : games).map((g) => [
      g.id,
      g.title,
      g.genre,
      g.studio,
      g.orientation,
      g.childFriendly,
      g.noBlood,
      g.exclusive,
      g.rkScore,
      g.plays,
      `${location.origin}/embed/${g.id}${activeSid ? "?sid=" + activeSid : ""}`,
      `${location.origin}/${activeSid ? "?sid=" + activeSid : ""}#game/${g.id}`,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((x) => `"${String(x ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = "playvolt-catalog.csv";
    a.click();
  }

  return (
    <section className="biz pubHub">
      <div className="pubHead">
        <div>
          <span className="pvBadge">
            <BriefcaseBusiness size={12} /> B2B DISTRIBUTION · ADS · AFFILIATE · WHITE-LABEL
          </span>
          <h2>Grow Your Business With Gaming</h2>
          <p>
            Monetize traffic, reach players, embed HTML5 games via iframe /
            JSON / RSS feeds, launch custom white-label portals, or request
            advergames.
          </p>
        </div>
      </div>

      <div className="pgBizGrid">
        <button className="pgBizCard" onClick={() => setTab("feeds")}>
          <strong>For Publishers</strong>
          <small>
            Access instant HTML5 feeds, smart ad slots (100%×90, 300×300,
            300×600, Vignette) &amp; iframe embeds.
          </small>
          <span>PlayVolt Ad →</span>
        </button>
        <button className="pgBizCard" onClick={() => setTab("license")}>
          <strong>For Advertisers</strong>
          <small>
            Sponsor game pages, run vignette/rewarded placements, or request
            branded advergames &amp; reskins.
          </small>
          <span>Sponsor slots →</span>
        </button>
        <button className="pgBizCard" onClick={() => setTab("affiliate")}>
          <strong>Partner Program</strong>
          <small>
            Earn revenue share with zero hosting or coding via tracking{" "}
            <code>sid</code> links &amp; white-label portals.
          </small>
          <span>Get affiliate ID →</span>
        </button>
        <button className="pgBizCard" onClick={() => go("Developer")}>
          <strong>Publish Game</strong>
          <small>
            Submit HTML5, Phaser, or Unity WebGL builds with PlayVolt Ad SDK
            v2.1 (Playgama-compatible).
          </small>
          <span>Developer Hub →</span>
        </button>
      </div>

      <div className="pubTabs">
        {[
          ["shortlist", "Catalog & Shortlist", BriefcaseBusiness],
          ["affiliate", "Affiliate Program", TrendingUp],
          ["feeds", "JSON & RSS Feed API", Rss],
          ["whitelabel", "White-Label Portal", Globe],
          ["revenue", "Revenue Split", TrendingUp],
          ["license", "Licensing & Reskins", Code],
        ].map(([id, label, Icon]: any) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {tab === "shortlist" && (
        <div>
          <p>
            Select games below with <b>+ Shortlist</b> to bundle embed codes,
            export CSV/JSON metadata, or submit a licensing inquiry.
          </p>
          <div className="chips">
            {chosen.map((g) => (
              <button key={g.id} onClick={() => cat.toggle(g.id)}>
                {g.title} ×
              </button>
            ))}
          </div>
          <div className="chips">
            <button onClick={exportCsv}>
              <Download size={15} /> Export{" "}
              {chosen.length ? `shortlist (${chosen.length})` : "all"} CSV
            </button>
            {chosen.length > 0 && (
              <>
                <a
                  className="pvShareBtn"
                  download="playvolt-shortlist.json"
                  href={
                    "data:application/json;charset=utf-8," +
                    encodeURIComponent(
                      JSON.stringify(
                        chosen.map((g) => ({
                          id: g.id,
                          title: g.title,
                          genre: g.genre,
                          studio: g.studio,
                          orientation: g.orientation,
                          languages: g.languages,
                          childFriendly: g.childFriendly,
                          noBlood: g.noBlood,
                          exclusive: g.exclusive,
                          embedUrl: `${location.origin}/embed/${g.id}${activeSid ? "?sid=" + activeSid : ""}`,
                          gameUrl: `${location.origin}/#game/${g.id}`,
                        })),
                        null,
                        2,
                      ),
                    )
                  }
                >
                  Download JSON ↓
                </a>
                <button
                  onClick={() =>
                    copy(
                      chosen
                        .map(
                          (g) =>
                            `<!-- ${g.title} -->\n<iframe src="${location.origin}/embed/${g.id}${activeSid ? "?sid=" + activeSid : ""}" width="${g.width || 1280}" height="${g.height || 720}" frameborder="0" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe>`,
                        )
                        .join("\n\n"),
                      "bulk",
                    )
                  }
                >
                  {copied === "bulk" ? <Check size={15} /> : <Copy size={15} />}
                  {copied === "bulk" ? "Copied all iframes" : "Copy all embed codes"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "affiliate" && (
        <div className="split">
          <div>
            <h3>Register your publisher site</h3>
            <p>
              Generate a unique <code>sid</code> to track referrals from your
              JSON/RSS feeds, iframe embeds, and white-label portals.
            </p>
            {!me ? (
              <button
                className="primary"
                onClick={() => go("pixels/account")}
              >
                Sign in to create affiliate ID
              </button>
            ) : (
              <form
                className="pvForm"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const ok = await mutate(
                    "affiliate",
                    Object.fromEntries(fd),
                    "Affiliate site saved",
                  );
                  if (ok && fd.get("sid")) {
                    const s = String(fd.get("sid"));
                    setFeedSid(s);
                    localStorage.pvAffSid = s;
                  }
                }}
              >
                <label>
                  Site / Portal Name
                  <input
                    name="siteName"
                    required
                    maxLength={80}
                    defaultValue={myAff?.site_name}
                    placeholder="My Awesome Arcade"
                  />
                </label>
                <label>
                  Website Domain
                  <input
                    name="domain"
                    required
                    maxLength={150}
                    defaultValue={myAff?.domain}
                    placeholder="https://example.com"
                  />
                </label>
                <label>
                  Monthly Traffic Tier
                  <select
                    name="traffic"
                    defaultValue={myAff?.traffic || "50k–250k/mo"}
                  >
                    <option>Under 50k/mo</option>
                    <option>50k–250k/mo</option>
                    <option>250k–1M/mo</option>
                    <option>1M+/mo</option>
                  </select>
                </label>
                <label>
                  Custom Publisher ID (optional)
                  <input
                    name="sid"
                    pattern="[a-zA-Z0-9_-]{4,24}"
                    defaultValue={myAff?.sid}
                    placeholder="Leave blank to auto-generate"
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Save affiliate site
                </button>
              </form>
            )}
          </div>
          <div>
            <h3>Your affiliate sites</h3>
            {!data?.affiliates?.length ? (
              <p>
                {me
                  ? "No affiliate sites registered yet."
                  : "Sign in to view your affiliate stats."}
              </p>
            ) : (
              data.affiliates.map((a) => (
                <div className="pvStatCard" key={a.sid}>
                  <strong>
                    {a.site_name} · <code>{a.sid}</code>
                  </strong>
                  <small>
                    {a.domain} · {a.traffic}
                  </small>
                  <div className="pvMiniStats">
                    <div>
                      <span>Feed views</span>
                      <b>{a.views}</b>
                    </div>
                    <div>
                      <span>Clicks</span>
                      <b>{a.clicks}</b>
                    </div>
                    <div>
                      <span>Embed plays</span>
                      <b>{a.plays}</b>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setFeedSid(a.sid);
                      localStorage.pvAffSid = a.sid;
                      copy(a.sid, "sid-" + a.sid);
                    }}
                  >
                    {copied === "sid-" + a.sid ? "Copied!" : "Copy sid"}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "feeds" && (
        <div>
          <p>
            Pull PlayVolt&apos;s live catalog dynamically into your website,
            mobile app, or CMS — with category, safety (
            <code>child_friendly</code>, <code>no_blood</code>), orientation,
            language, and affiliate <code>sid</code> filters.
          </p>
          <div className="chips">
            <select
              value={feedCat}
              onChange={(e) => setFeedCat(e.target.value)}
            >
              <option value="">All categories</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={feedCol}
              onChange={(e) => setFeedCol(e.target.value)}
            >
              <option value="">All collections</option>
              {[
                "Top performer",
                "Best new",
                "Hidden gem",
                "Cannot stop playing",
                "Exclusive",
                "Staff pick",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={feedOri}
              onChange={(e) => setFeedOri(e.target.value)}
            >
              <option value="">Any orientation</option>
              <option>Landscape</option>
              <option>Portrait</option>
              <option>Both</option>
            </select>
            <select
              value={feedLang}
              onChange={(e) => setFeedLang(e.target.value)}
            >
              <option value="">Any language</option>
              {LOCALES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.code})
                </option>
              ))}
            </select>
            <select
              value={feedSort}
              onChange={(e) => setFeedSort(e.target.value)}
            >
              <option value="rkscore">Sort: Rank score</option>
              <option value="popular">Sort: Most played</option>
              <option value="newest">Sort: Newest</option>
              <option value="rating">Sort: Best rated</option>
              <option value="title">Sort: Title</option>
            </select>
            <input
              style={{ maxWidth: 160 }}
              placeholder="Affiliate sid"
              value={feedSid}
              onChange={(e) => setFeedSid(e.target.value)}
            />
            <input
              style={{ maxWidth: 85 }}
              type="number"
              min="1"
              max="100"
              value={feedLimit}
              onChange={(e) => setFeedLimit(e.target.value)}
            />
          </div>
          <div className="chips">
            <button
              aria-pressed={feedChild}
              onClick={() => setFeedChild(!feedChild)}
            >
              Child friendly
            </button>
            <button
              aria-pressed={feedNoBlood}
              onClick={() => setFeedNoBlood(!feedNoBlood)}
            >
              No blood
            </button>
            <button
              aria-pressed={feedExcl}
              onClick={() => setFeedExcl(!feedExcl)}
            >
              Exclusive only
            </button>
            <button
              aria-pressed={feedMobile}
              onClick={() => setFeedMobile(!feedMobile)}
            >
              Mobile / Touch
            </button>
          </div>
          <div className="pvLinkGrid">
            <div>
              <small>JSON Feed API</small>
              <div className="pvCopyLine">
                <input readOnly value={jsonUrl} />
                <button onClick={() => copy(jsonUrl, "json")}>
                  {copied === "json" ? <Check size={15} /> : <Copy size={15} />}
                </button>
                <a className="pvShareBtn" href={jsonUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
            <div>
              <small>RSS 2.0 XML Feed</small>
              <div className="pvCopyLine">
                <input readOnly value={rssUrl} />
                <button onClick={() => copy(rssUrl, "rss")}>
                  {copied === "rss" ? <Check size={15} /> : <Copy size={15} />}
                </button>
                <a className="pvShareBtn" href={rssUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
          </div>
          <div className="chips">
            <button className="primary" onClick={loadPreview}>
              Load live JSON preview
            </button>
          </div>
          {feedPreview && <pre className="pvJsonPre">{feedPreview}</pre>}
        </div>
      )}

      {tab === "whitelabel" && (
        <div className="split">
          <div>
            <h3>Create a white-label portal</h3>
            <p>
              Launch a free turnkey HTML5 gaming portal with your own brand
              name, accent color, default locale, and safety filters.
            </p>
            {!me ? (
              <button
                className="primary"
                onClick={() => go("pixels/account")}
              >
                Sign in to build a portal
              </button>
            ) : (
              <form
                className="pvForm"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  mutate(
                    "whitelabel",
                    {
                      slug: fd.get("slug"),
                      name: fd.get("name"),
                      tagline: fd.get("tagline"),
                      accent: fd.get("accent"),
                      locale: fd.get("locale"),
                      categories: fd.get("categories"),
                      sid: fd.get("sid"),
                      childOnly: !!fd.get("childOnly"),
                      noBlood: !!fd.get("noBlood"),
                      showAds: !!fd.get("showAds"),
                    },
                    "White-label portal saved",
                  );
                }}
              >
                <label>
                  Portal slug (URL: <code>#portal/your-slug</code>)
                  <input
                    name="slug"
                    required
                    minLength={3}
                    maxLength={32}
                    placeholder="kids-arcade"
                  />
                </label>
                <label>
                  Brand / Portal name
                  <input
                    name="name"
                    required
                    maxLength={60}
                    placeholder="Sunny Kids Arcade"
                  />
                </label>
                <label>
                  Tagline
                  <input
                    name="tagline"
                    maxLength={140}
                    placeholder="Safe, instant-play browser games"
                  />
                </label>
                <div className="pvFieldRow">
                  <label>
                    Accent color
                    <input type="color" name="accent" defaultValue="#48eed1" />
                  </label>
                  <label>
                    Default locale
                    <select name="locale" defaultValue="en">
                      {LOCALES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Allowed categories (comma-separated, blank for all)
                  <input
                    name="categories"
                    placeholder="Puzzle, Racing, Adventure"
                  />
                </label>
                <label>
                  Affiliate tracking ID (optional)
                  <input name="sid" defaultValue={activeSid} />
                </label>
                <label className="pvCheck">
                  <input type="checkbox" name="childOnly" defaultChecked />
                  Child-friendly games only
                </label>
                <label className="pvCheck">
                  <input type="checkbox" name="noBlood" defaultChecked />
                  No blood / violence filter
                </label>
                <label className="pvCheck">
                  <input type="checkbox" name="showAds" defaultChecked />
                  Enable ad / sponsor slots
                </label>
                <button className="primary" disabled={busy}>
                  Save &amp; launch portal
                </button>
              </form>
            )}
          </div>
          <div>
            <h3>Your white-label portals</h3>
            {!data?.whitelabels?.length ? (
              <p>No white-label portals created yet.</p>
            ) : (
              data.whitelabels.map((p) => (
                <div className="pvStatCard" key={p.slug}>
                  <strong style={{ color: p.accent }}>{p.name}</strong>
                  <small>
                    #portal/{p.slug} · {p.locale?.toUpperCase()}{" "}
                    {p.child_only ? "· Child friendly" : ""}{" "}
                    {p.no_blood ? "· No blood" : ""}
                  </small>
                  <p>{p.tagline}</p>
                  <div className="chips">
                    <button
                      className="primary"
                      onClick={() => go("portal/" + p.slug)}
                    >
                      Open portal ↗
                    </button>
                    <button
                      onClick={() =>
                        copy(
                          `${location.origin}/#portal/${p.slug}`,
                          "wl-" + p.slug,
                        )
                      }
                    >
                      {copied === "wl-" + p.slug ? "Copied" : "Copy link"}
                    </button>
                    <button
                      onClick={() =>
                        confirm(`Delete portal "${p.name}"?`) &&
                        mutate("whitelabel", { slug: p.slug, delete: true }, "Deleted")
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "revenue" && (() => {
        const directRev = Math.round(calcMonthly * (calcDirectPct / 100));
        const platformGross = Math.max(0, calcMonthly - directRev);
        const platformDev = Math.round(platformGross * (calcPlatformShare / 100));
        const platformKeep = platformGross - platformDev;
        const devTotal = directRev + platformDev;
        const fmt = (n: number) => "₹" + n.toLocaleString("en-IN");
        return (
          <div>
            <h3>Direct vs. Platform Traffic Revenue Split</h3>
            <p>
              Modeled on Poki&apos;s transparent traffic split: players arriving via
              your <b>direct links, search, or community</b> credit <b>100%</b> to
              your studio, while players discovered via <b>PlayVolt home,
              category pages, and user acquisition</b> follow the configured
              platform share ({data?.settings?.share ?? 70}% developer default;
              Poki benchmark is 50/50).
            </p>
            <div className="pvSplitCalc">
              <div className="pvSplitRow">
                <label>
                  Monthly gross ad revenue (₹)
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={calcMonthly}
                    onChange={(e) =>
                      setCalcMonthly(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </label>
                <label>
                  Direct traffic share: <b>{calcDirectPct}%</b>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={calcDirectPct}
                    onChange={(e) => setCalcDirectPct(Number(e.target.value))}
                  />
                </label>
                <label>
                  Platform traffic dev share: <b>{calcPlatformShare}%</b>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    step={5}
                    value={calcPlatformShare}
                    onChange={(e) =>
                      setCalcPlatformShare(Number(e.target.value))
                    }
                  />
                </label>
              </div>
              <div className="pvSplitRow">
                <div className="pvSplitBox">
                  <small>Direct traffic (100% to Studio)</small>
                  <strong>{fmt(directRev)}</strong>
                  <small>{calcDirectPct}% of monthly revenue</small>
                </div>
                <div className="pvSplitBox">
                  <small>Platform traffic ({calcPlatformShare}% to Studio)</small>
                  <strong>{fmt(platformDev)}</strong>
                  <small>PlayVolt share: {fmt(platformKeep)}</small>
                </div>
                <div className="pvSplitBox">
                  <small>Total estimated Studio payout</small>
                  <strong>{fmt(devTotal)}</strong>
                  <small>
                    Effective rate:{" "}
                    {calcMonthly
                      ? ((devTotal / calcMonthly) * 100).toFixed(1)
                      : "0.0"}
                    %
                  </small>
                </div>
              </div>
              <small style={{ color: "#9faad0" }}>
                Use <code>?sid=your_id</code> tracking links or direct embeds to
                attribute direct traffic cleanly. Final payouts depend on verified
                ad/sponsorship receipts logged in the Developer ledger.
              </small>
            </div>
          </div>
        );
      })()}

      {tab === "license" && (
        <div>
          <p>
            Request commercial licensing, non-exclusive distribution, white-label
            rental, custom branding, or branded <b>advergames / reskins</b> for
            campaigns. Shortlist games first, then send your brief.
          </p>
          <div className="chips">
            {chosen.map((g) => (
              <button key={g.id} onClick={() => cat.toggle(g.id)}>
                {g.title} ×
              </button>
            ))}
          </div>
          {!me ? (
            <button className="primary" onClick={() => go("pixels/account")}>
              Sign in to request terms
            </button>
          ) : (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (
                    await mutate(
                      "license",
                      {
                        games: chosen.map((g) => g.id),
                        ...Object.fromEntries(new FormData(form)),
                      },
                      "Request sent to PlayVolt",
                    )
                  )
                    form.reset();
                }}
              >
                <select name="kind" aria-label="License type">
                  <option>License</option>
                  <option>Rental</option>
                  <option>Custom branding</option>
                  <option>Advergame / Reskin</option>
                  <option>Exclusive distribution</option>
                </select>
                <input
                  required
                  name="brief"
                  placeholder="Website, audience, campaign goals and intended use"
                  maxLength={500}
                />
                <button disabled={busy || !chosen.length}>Request terms</button>
              </form>
              <Requests {...{ data, mutate, busy }} />
            </>
          )}
        </div>
      )}
    </section>
  );
}
