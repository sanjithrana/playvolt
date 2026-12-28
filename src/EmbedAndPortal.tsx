import React, { useEffect, useState } from "react";
import {
  X,
  Copy,
  Check,
  Code,
  Share2,
  Flag,
  Play,
  ExternalLink,
  Volume2,
  Sparkles,
} from "lucide-react";

const PRESETS = [
  { label: "Responsive 16:9", w: "100%", h: "100%", wrap: true },
  { label: "800 × 600", w: "800", h: "600", wrap: false },
  { label: "1280 × 720 (HD)", w: "1280", h: "720", wrap: false },
  { label: "640 × 480", w: "640", h: "480", wrap: false },
  { label: "360 × 640 (Portrait)", w: "360", h: "640", wrap: false },
];

export function EmbedModal({ game, close, lang = "en" }) {
  const [preset, setPreset] = useState(0);
  const [sid, setSid] = useState(localStorage.pvAffSid || "");
  const [lazy, setLazy] = useState(false);
  const [copied, setCopied] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const p = PRESETS[preset];
  const qs = new URLSearchParams();
  if (sid.trim()) qs.set("sid", sid.trim());
  if (lang && lang !== "en") qs.set("lang", lang);
  const qStr = qs.toString() ? "?" + qs.toString() : "";
  const embedUrl = `${location.origin}/embed/${game.id}${qStr}`;
  const gameUrl = `${location.origin}/${qStr}#game/${game.id}`;
  const oembedUrl = `${location.origin}/api/oembed?url=${encodeURIComponent(embedUrl)}`;

  const rawIframe = p.wrap
    ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;">
  <iframe src="${embedUrl}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen allow="autoplay; fullscreen; gamepad" title="${game.title}"></iframe>
</div>`
    : `<iframe src="${embedUrl}" width="${p.w}" height="${p.h}" frameborder="0" allowfullscreen allow="autoplay; fullscreen; gamepad" title="${game.title}"></iframe>`;

  const lazySnippet = `<div id="pv-lazy-${game.id}" style="position:relative;width:${p.wrap ? "100%" : p.w + "px"};aspect-ratio:${p.w === "360" ? "9/16" : "16/9"};background:#0a0b14 url('${location.origin + game.cover}') center/cover;border-radius:12px;display:grid;place-items:center;cursor:pointer;" onclick="this.innerHTML='<iframe src=\\'${embedUrl}\\' style=\\'width:100%;height:100%;border:0;\\' allowfullscreen allow=\\'autoplay; fullscreen; gamepad\\'></iframe>';this.onclick=null;">
  <button style="padding:12px 24px;border:0;border-radius:999px;background:#48eed1;color:#0a0b14;font-weight:800;font-size:16px;cursor:pointer;">▶ Play ${game.title}</button>
</div>`;

  const snippet = lazy ? lazySnippet : rawIframe;

  async function copy(text, tag) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      prompt("Copy", text);
    }
    setCopied(tag);
    setTimeout(() => setCopied((v) => (v === tag ? "" : v)), 2000);
  }

  return (
    <div className="pvModalShade" onClick={close}>
      <div
        className="pvModal"
        role="dialog"
        aria-label={"Embed " + game.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pvModalHead">
          <h3>
            <Code size={20} /> Embed &amp; Share — {game.title}
          </h3>
          <button aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>

        <div className="pvFieldRow">
          <label>
            Publisher / Affiliate ID (<code>sid</code>, optional)
            <input
              value={sid}
              placeholder="e.g. pv_mysite"
              onChange={(e) => {
                setSid(e.target.value);
                localStorage.pvAffSid = e.target.value;
              }}
            />
          </label>
          <label>
            Size preset
            <select
              value={preset}
              onChange={(e) => setPreset(Number(e.target.value))}
            >
              {PRESETS.map((x, i) => (
                <option key={x.label} value={i}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="pvCheck">
          <input
            type="checkbox"
            checked={lazy}
            onChange={(e) => setLazy(e.target.checked)}
          />
          Click-to-load lazy embed (recommended for fast page speed &amp; audio)
        </label>

        <div className="pvCodeBlock">
          <textarea readOnly value={snippet} rows={lazy ? 5 : 4} />
          <button className="primary" onClick={() => copy(snippet, "embed")}>
            {copied === "embed" ? <Check size={16} /> : <Copy size={16} />}
            {copied === "embed" ? "Copied" : "Copy embed code"}
          </button>
        </div>

        <div className="pvLinkGrid">
          <div>
            <small>Direct game URL</small>
            <div className="pvCopyLine">
              <input readOnly value={gameUrl} />
              <button onClick={() => copy(gameUrl, "game")}>
                {copied === "game" ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
          </div>
          <div>
            <small>Standalone embed URL</small>
            <div className="pvCopyLine">
              <input readOnly value={embedUrl} />
              <button onClick={() => copy(embedUrl, "url")}>
                {copied === "url" ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
          </div>
        </div>

        <div className="chips">
          <a
            className="pvShareBtn"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent("Play " + game.title + " free on PlayVolt!")}&url=${encodeURIComponent(gameUrl)}`}
          >
            <Share2 size={14} /> Share on X
          </a>
          <a
            className="pvShareBtn"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent("Play " + game.title + " — " + gameUrl)}`}
          >
            WhatsApp
          </a>
          <a
            className="pvShareBtn"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://www.reddit.com/submit?url=${encodeURIComponent(gameUrl)}&title=${encodeURIComponent(game.title)}`}
          >
            Reddit
          </a>
          <a
            className="pvShareBtn"
            target="_blank"
            rel="noopener noreferrer"
            href={oembedUrl}
          >
            <ExternalLink size={14} /> oEmbed JSON
          </a>
          <button onClick={() => setShowPreview(!showPreview)}>
            <Play size={14} /> {showPreview ? "Hide preview" : "Live preview"}
          </button>
        </div>

        {showPreview && (
          <div className="pvEmbedPreview">
            <iframe
              src={embedUrl}
              title={"Preview " + game.title}
              allow="autoplay; fullscreen; gamepad"
              allowFullScreen
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function ReportModal({ game, api, close, notify }) {
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      await api("report", {
        id: game.id,
        reason: String(fd.get("reason") || ""),
        details: String(fd.get("details") || ""),
      });
      notify("Report submitted. Thank you for helping keep PlayVolt safe.");
      close();
    } catch (err: any) {
      notify(err.message || "Could not submit report");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pvModalShade" onClick={close}>
      <div className="pvModal pvModalSm" onClick={(e) => e.stopPropagation()}>
        <div className="pvModalHead">
          <h3>
            <Flag size={18} /> Report issue — {game.title}
          </h3>
          <button aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <form className="pvForm" onSubmit={submit}>
          <label>
            Reason
            <select name="reason" required>
              <option>Game won&apos;t load or freezes</option>
              <option>Broken controls / mobile layout</option>
              <option>Wrong category or age rating</option>
              <option>Inappropriate content / safety</option>
              <option>Copyright / unauthorized upload</option>
              <option>Other</option>
            </select>
          </label>
          <label>
            Details
            <textarea
              name="details"
              required
              maxLength={500}
              placeholder="Describe what happened..."
            />
          </label>
          <button className="primary" disabled={busy}>
            Submit report
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdBreakOverlay({ ad, onDone }) {
  const isRewarded = ad.type === "rewarded";
  const [left, setLeft] = useState(isRewarded ? 5 : 3);
  useEffect(() => {
    const t = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          clearInterval(t);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const paid = !!(ad.game?.sponsor && ad.game?.url);
  return (
    <div className="pvAdBreak pgVignette">
      <button
        className="pgVigClose"
        disabled={isRewarded && left > 0}
        onClick={() => onDone(!isRewarded)}
      >
        {isRewarded && left > 0 ? `Close in ${left}s` : "Close ×"}
      </button>
      <div className="pvAdCard pgVigCard">
        <span className="pvBadge">
          {isRewarded
            ? "REWARDED AD · PLAYVOLT AD SDK"
            : `${(ad.type || "interstitial").toUpperCase()} VIGNETTE · AD SDK`}
        </span>
        <h2>
          {paid
            ? ad.game.sponsor
            : isRewarded
              ? "Claim your in-game reward"
              : "Make Every Break Fun"}
        </h2>
        <p>
          {paid
            ? "Sponsored message · Gameplay is paused and audio muted during this break."
            : "Simulated Playgama-style vignette / rewarded ad break. Live SDK fires pause/mute and interstitialStateChanged / rewardedStateChanged events."}
        </p>
        <div className="chips">
          {paid && (
            <a
              className="pvShareBtn"
              href={ad.game.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
            >
              Visit sponsor ↗
            </a>
          )}
          <button
            className="primary"
            disabled={left > 0}
            onClick={() => onDone(true)}
          >
            {left > 0
              ? `Continue in ${left}s`
              : isRewarded
                ? "Claim reward & resume →"
                : "Resume game →"}
          </button>
          {isRewarded && (
            <button onClick={() => onDone(false)}>Skip reward</button>
          )}
        </div>
        <small>
          <Volume2 size={13} /> Placement:{" "}
          <code>{ad.placement || "default"}</code> · Events:{" "}
          <code>pause</code> / <code>mute</code> /{" "}
          <code>
            {isRewarded ? "rewardedStateChanged" : "interstitialStateChanged"}
          </code>
        </small>
      </div>
    </div>
  );
}

export function WhiteLabelPortal({ slug, api, play, go }) {
  const [state, setState] = useState<any>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");

  useEffect(() => {
    setErr("");
    setState(null);
    api("portal/" + encodeURIComponent(slug))
      .then(setState)
      .catch((e) => setErr(e.message || "Portal not found"));
  }, [slug]);

  if (err)
    return (
      <section className="biz">
        <h2>White-label portal unavailable</h2>
        <p>{err}</p>
        <button className="primary" onClick={() => go("Publishers")}>
          Open Publisher Hub
        </button>
      </section>
    );
  if (!state) return <section className="biz">Loading portal…</section>;

  const { portal, games } = state;
  const genres = [...new Set<string>(games.map((g) => g.genre))];
  const filtered = games.filter(
    (g) =>
      (!cat || g.genre === cat) &&
      (!q.trim() ||
        [g.title, g.genre, g.studio, g.details]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase())),
  );

  return (
    <section
      className="wlPortal"
      style={{ ["--wl-accent" as any]: portal.accent || "#48eed1" }}
    >
      <div className="wlBanner">
        <div>
          <span className="pvBadge">
            <Sparkles size={12} /> WHITE-LABEL PORTAL · {portal.locale?.toUpperCase()}
          </span>
          <h1>{portal.name}</h1>
          <p>
            {portal.tagline ||
              "Curated HTML5 browser games powered by PlayVolt."}
          </p>
        </div>
        <div className="chips">
          {!!portal.child_only && <span className="pvChipTag">Child friendly</span>}
          {!!portal.no_blood && <span className="pvChipTag">No blood</span>}
          <button onClick={() => go("Publishers")}>Manage portals</button>
        </div>
      </div>

      <div className="chips">
        <input
          className="wlSearch"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search this portal..."
        />
        <button aria-pressed={!cat} onClick={() => setCat("")}>
          All ({games.length})
        </button>
        {genres.map((g) => (
          <button
            key={g}
            aria-pressed={cat === g}
            onClick={() => setCat(cat === g ? "" : g)}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="grid">
        {filtered.map((g) => (
          <article key={g.id}>
            <button
              className="card"
              onClick={() => {
                if (portal.sid)
                  api("affiliate/track", {
                    sid: portal.sid,
                    event: "click",
                    id: g.id,
                  }).catch(() => {});
                play(g);
              }}
            >
              <div className="art">
                <img src={g.cover} alt="" />
              </div>
              <span>
                {g.title}
                <small>
                  {g.genre} · {g.orientation} · {g.plays} plays
                </small>
              </span>
              <p>{g.details}</p>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
