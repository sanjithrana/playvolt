import {Arcade} from "./Arcade";
import {Walkthrough} from "./GameMonetize";
import { TopLinks, Destination } from "./Destinations";
import { Profile } from "./Profile";
import { Settings2, UserRound } from "lucide-react";

import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Flame,
  Sparkles,
  Heart,
  History,
  Gamepad2,
  Swords,
  Car,
  Puzzle,
  Search,
  Dices,
  ChevronRight,
  ChevronLeft,
  Play,
  X,
  Maximize,
  Share2,
  Menu,
  Zap,
  RotateCcw,
  Code,
  Shield,
  Grid2X2,
  Upload,
  BookOpen,
  Check,
  Coins,
  Users,
  LogOut,
  Joystick,
  Star,
  Flag,
  Volume2,
  VolumeX,
  Pause,
  Minimize2,
  Maximize2,
  ShieldCheck,
  Smartphone,
  Globe,
} from "lucide-react";
import "@fontsource-variable/outfit";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "./style.css";
import "./portal.css";
import "./motion.css";
import "./features.css";
import "./edition.css";
import "./orbit.css";
import { Cover } from "./Cover";
function LibraryHighlights({ go }) {
  const [books, set] = state<any[]>([]);
  useEffect(() => {
    let alive = true;
    if (!staticMode)
      api("worlds", { action: "shelves" })
        .then((rows) => {
          if (alive && Array.isArray(rows)) set(rows);
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!books.length) return null;
  return (
    <section className="newShelf">
      <h2>Read & listen</h2>
      <div>
        {["text", "audio", "text", "audio", "text", "audio"].map((mode, i) => {
          const x = books.filter((b) => b.format === mode)[Math.floor(i / 2)];
          return (
            x && (
              <button
                key={x.id}
                onClick={() =>
                  go(
                    "library/catalog/" +
                      (mode === "text" ? "novels" : "audio") +
                      "/" +
                      x.id,
                  )
                }
              >
                <Cover x={x} />
                <small>{mode === "audio" ? "Audiobook" : "Book"}</small>
              </button>
            )
          );
        })}
      </div>
    </section>
  );
}
import { LOCALES, tr } from "./locales";
import {
  extra,
  symbols,
  tags,
  label,
  useCatalog,
  selectGames,
  Toolbar,
  Help,
  Requests,
} from "./Catalog";
import { PublisherHub } from "./PublisherHub";
import {
  EmbedModal,
  ReportModal,
  AdBreakOverlay,
  WhiteLabelPortal,
} from "./EmbedAndPortal";
import { RewardMenu, Hub, Social } from "./Rewards";
const Original = React.lazy(() => import("./Originals"));
const Game = React.lazy(() => import("./Game"));
import { AdsManager, NetworkUnit, configureAds } from "./AdsManager";
import { showAd } from "./ad-router";
import { Store, PenTool, BrainCircuit, Crown, UsersRound } from "lucide-react";
const Worlds = React.lazy(() => import("./Worlds"));
const worldsList = [
  "Library",
  "Marketplace",
  "Creator",
  "AI Studio",
  "Premium",
  "Playroom",
];
const worldIcons = [BookOpen, Store, PenTool, BrainCircuit, Crown, UsersRound];
const genres = [
  "Traditional",
  "Educational",
  "Story",
  "AI-assisted",
  "Casual",
  "Action",
  "Puzzle",
  "Racing",
  "Arcade",
  "Strategy",
  "Adventure",
  "Sports",
  "Simulation",
  "Multiplayer",
  "Other",
];
const adminPage = ["/admin","/admin/","/admin/store","/admin/ads"].includes(location.pathname);
if (adminPage) document.title = "PlayVolt · Admin";
function readRoute() {
  if (adminPage) return location.pathname === "/admin/store" ? "store" : "admin";
  const route = decodeURIComponent(location.hash.slice(1));
  if (route.split("?")[0].toLowerCase() === "admin") {
    location.replace("/admin");
    return "home";
  }
  const legacy = /^game\/(16[5-9]|17[0-3])$/.exec(route);
  if(legacy){
    const n=Number(legacy[1]);
    return "arcade/"+(n===166?-1:n===168?-2:-n);
  }
  return route;
}
const pages = [
  "Home",
  "Trending",
  "New Games",
  "Favorites",
  "Recently Played",
  "All Games",
  "Action",
  "Puzzle",
  "Racing",
  "Developer",
  "Admin",
  ...extra,
];
const icons = [
  House,
  Flame,
  Sparkles,
  Heart,
  History,
  Grid2X2,
  Swords,
  Puzzle,
  Car,
  Code,
  Shield,
  ...symbols,
];
const read = (k: string) => JSON.parse(localStorage.getItem("pv2" + k) || "[]");
function store(k: string, v: any) {
  localStorage.setItem("pv2" + k, JSON.stringify(v));
  return v;
}
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
const encode = (f: File) =>
  new Promise<string>((ok, fail) => {
    let r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(f);
  });
const compressCover = (f: File) =>
  new Promise<string>((ok, fail) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      try {
        const maxW = 1280;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d")!.drawImage(img, 0, 0, w, h);
        const webp = c.toDataURL("image/webp", 0.85);
        ok(webp.length < 1400000 ? webp : c.toDataURL("image/jpeg", 0.82));
      } catch (e) {
        fail(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      fail(new Error("Could not read cover image"));
    };
    img.src = url;
  });
let staticMode = false;
function readStaticRatings(): Record<
  string,
  { sum: number; count: number; mine: number }
> {
  try {
    return JSON.parse(localStorage.getItem("pvStaticRatings") || "{}");
  } catch {
    return {};
  }
}
const api = async (path: string, body?: any) => {
  if (!staticMode) {
    try {
      const r = await fetch(
        "/api/" + path,
        body
          ? {
              method: "POST",
              ...(body instanceof FormData
                ? { body }
                : {
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                  }),
            }
          : {},
      );
      const ct = r.headers.get("content-type") || "";
      if (path === "state" && r.status === 503) {
        staticMode = true;
      } else if (ct.includes("application/json")) {
        const v = await r.json();
        if (!r.ok) throw Error(v.error || "Request failed");
        return v;
      } else if (path === "state") {
        staticMode = true;
      }
    } catch (e: any) {
      throw e;
    }
  }
  // Seamless Cloudflare Pages static fallback mode
  if (path === "state") {
    const r = await fetch("/catalog.json");
    if (!r.ok) {
      throw Error(
        "Database (DB) is not connected or seeded yet. Bind playvolt-db as DB in Cloudflare Workers Settings and run schema.sql + seed-d1.sql.",
      );
    }
    const d = await r.json();
    const ratings = readStaticRatings();
    return {
      games: (d.games || []).map((g: any) => {
        const loc = ratings[g.id];
        return loc
          ? {
              ...g,
              avgStars: Math.round((loc.sum / loc.count) * 10) / 10,
              ratingCount: loc.count,
            }
          : g;
      }),
      settings: d.settings || {
        share: 70,
        ads: 0,
        uploads: 0,
        days: 7,
        players: 500,
        score: 16,
      },
      me: null,
      setup: false,
      wallet: null,
      requests: [],
      builds: [],
      income: [],
      developers: [],
      affiliates: [],
      whitelabels: [],
      reports: [],
      staticMode: true,
    };
  }
  if (path === "credits") {
    const r = await fetch("/credits.json");
    return r.json();
  }
  if (path === "rate" && body?.id) {
    const ratings = readStaticRatings();
    const cur = ratings[body.id] || { sum: 0, count: 0, mine: 0 };
    if (cur.mine) cur.sum -= cur.mine;
    else cur.count += 1;
    cur.mine = Number(body.stars) || 5;
    cur.sum += cur.mine;
    ratings[body.id] = cur;
    localStorage.setItem("pvStaticRatings", JSON.stringify(ratings));
    return {
      ok: true,
      avgStars: Math.round((cur.sum / cur.count) * 10) / 10,
      ratingCount: cur.count,
    };
  }
  if (path === "rewards") {
    return { social: { up: 0, down: 0, vote: 0, comments: [] } };
  }
  if (["play", "event", "affiliate/track"].includes(path)) {
    return { ok: true };
  }
  if (path === "report") {
    return { ok: true };
  }
  throw Error("This feature requires the PlayVolt Node/Workers backend.");
};
const visitor = (localStorage.pvVisitor ||= crypto.randomUUID());
function track(id, event, ms = 0) {
  api("event", { id, event, visitor, ms }).catch(() => {});
}
function Metrics({ b, settings, admin, act }) {
  const m = b.stats;
  if (!m) return null;
  const c2p = Number(m.c2p || 0);
  const targetPlayers = Number(settings.players || 500);
  const playerPct = Math.min(
    100,
    Math.round((m.players / Math.max(1, targetPlayers)) * 100),
  );
  const avgPct = Math.min(100, Math.round((m.avg / 180) * 100));
  const c2pPct = Math.min(100, Math.round((c2p / 65) * 100));
  const ctrPct = Math.min(100, Math.round((m.ctr / 8) * 100));
  const stage2Done = [
    "Live",
    "Archived",
    "Changes requested",
    "Hidden",
  ].includes(b.status);
  const stage3Done = m.players >= targetPlayers && m.avg >= 180;
  const stage4Done =
    m.eligible || (c2p >= 65 && m.ctr >= 4 && m.retention >= 10);
  const stage5Done = b.stage === "Full" && b.status === "Live";
  const stages = [
    {
      name: "1. Submitted",
      note: `Build #${b.version}`,
      status: "done",
      pct: 100,
    },
    {
      name: "2. Content Check",
      note: b.status === "Pending" ? "In moderation" : b.status,
      status: stage2Done ? "done" : "active",
      pct: stage2Done ? 100 : 50,
    },
    {
      name: "3. Player Fit",
      note: `${m.players}/${targetPlayers} · ${m.avg.toFixed(0)}s avg`,
      status: stage3Done ? "done" : stage2Done ? "active" : "",
      pct: Math.round((playerPct + avgPct) / 2),
    },
    {
      name: "4. Web Fit (C2P)",
      note: `C2P ${c2p.toFixed(0)}% · CTR ${m.ctr.toFixed(1)}%`,
      status: stage4Done ? "done" : stage3Done ? "active" : "",
      pct: Math.round((c2pPct + ctrPct) / 2),
    },
    {
      name: "5. Global Release",
      note: stage5Done ? "Live Full" : "Pending QA",
      status: stage5Done ? "done" : stage4Done ? "active" : "",
      pct: stage5Done ? 100 : stage4Done ? 70 : 0,
    },
  ];
  return (
    <details className="metrics">
      <summary>
        {b.stage} launch · {m.score}/20 · {m.players} browsers · C2P{" "}
        {c2p.toFixed(0)}% · {m.days} days{" "}
        {m.eligible ? " · Eligible for full review" : ""}
      </summary>
      <div className="pvPipeline" aria-label="5-stage launch pipeline">
        {stages.map((s) => (
          <div className={`pvStage ${s.status}`} key={s.name}>
            <strong>{s.name}</strong>
            <small>{s.note}</small>
            <div className="pvStageBar">
              <i style={{ width: `${Math.max(4, s.pct)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p>
        {b.engine || "HTML5"} · {b.devices || "Browser"} · {b.controls}
      </p>
      <p>
        Targets · {settings.days} days · {settings.players} browsers ·{" "}
        {settings.score}/20 points · C2P ≥65% (gameLoadingFinished →
        gameplayStart) · Avg playtime ≥180s
      </p>
      <p>
        Card CTR {m.ctr.toFixed(1)}% · C2P {c2p.toFixed(1)}% ({m.started || 0}/
        {m.loaded || 0}) · 24h return {m.retention.toFixed(1)}% · Average
        visible time {m.avg.toFixed(0)}s · Load {m.load.toFixed(2)}s · Reported
        errors {m.crash.toFixed(1)}%
      </p>
      <p>
        Each metric contributes up to four points. Full points at 8% CTR, 20%
        returns, 120 seconds, load within 5 seconds and no reported errors.
        Scores round down.
      </p>
      {b.assets
        ?.split(",")
        .map((n) =>
          n.endsWith("Video") ? (
            <video key={n} controls muted src={"/media/" + b.code + "/" + n} />
          ) : (
            <img key={n} alt={n} src={"/media/" + b.code + "/" + n} />
          ),
        )}
      {admin && b.stage === "Basic" && (
        <button
          onClick={() =>
            confirm("Reset testing data for all versions of this game?") &&
            act("reset")
          }
        >
          Reset test statistics
        </button>
      )}
    </details>
  );
}
const activeFramePorts = new WeakMap<HTMLIFrameElement, MessagePort>();
function emitFrameEvent(
  frame: HTMLIFrameElement | null,
  event: string,
  payload?: any,
) {
  if (!frame) return;
  const port = activeFramePorts.get(frame);
  if (port) {
    try {
      port.postMessage({ event, payload });
    } catch {}
  }
}
function connectFrame(
  frame: HTMLIFrameElement,
  id: number,
  preview: boolean,
  opts: {
    lang?: string;
    onAd?: (type: string, placement?: string) => Promise<boolean | null>;
    onBanner?: (show: boolean) => void;
    onHappy?: () => void;
    onInspector?: (ev: {
      name: string;
      level: string;
      detail?: string;
      ts: string;
    }) => void;
  } = {},
) {
  const bridge = new MessageChannel(),
    prefix = "pv-save-" + (preview ? "test-" : "live-") + id;
  activeFramePorts.set(frame, bridge.port1);
  bridge.port1.onmessage = async ({ data, ports }) => {
    const reply = ports[0];
    if (!reply) return;
    try {
      let result: any = null;
      switch (data.type) {
        case "inspector":
          if (data.value?.name) opts.onInspector?.(data.value);
          result = true;
          break;
        case "error":
          if (!preview) track(id, "error");
          opts.onInspector?.({
            name: "runtimeError",
            level: "err",
            detail: "Uncaught error reported inside iframe",
            ts: new Date().toLocaleTimeString(),
          });
          result = true;
          break;
        case "loaded":
          if (!preview) track(id, "loaded", data.value);
          result = true;
          break;
        case "start":
          if (!preview) track(id, "load", data.value);
          result = true;
          break;
        case "stop":
        case "pause":
        case "resume":
          result = true;
          break;
        case "happy":
          opts.onHappy?.();
          result = true;
          break;
        case "lang":
          result = opts.lang || "en";
          break;
        case "banner": {
          const show = !!(data.value?.show ?? data.value);
          opts.onBanner?.(show);
          result = { shown: show };
          break;
        }
        case "ad": {
          const rawType =
            typeof data.value === "string" ? data.value : data.value?.type;
          const placement =
            typeof data.value === "object" ? data.value?.placement : "default";
          const adType = [
            "preroll",
            "midroll",
            "interstitial",
            "rewarded",
          ].includes(rawType)
            ? rawType
            : "interstitial";
          if (opts.onAd) {
            const rewarded = await opts.onAd(adType, placement);
            result = {
              shown: rewarded !== null,
              type: adType,
              rewarded: rewarded === true,
              placement,
            };
          } else {
            result = { shown: false, type: adType, rewarded: false, placement };
          }
          break;
        }
        case "preview":
          result = preview;
          break;
        case "load":
          result = JSON.parse(localStorage.getItem(prefix) || "null");
          break;
        case "save": {
          const json = JSON.stringify(data.value);
          if (json.length > 32000) throw Error();
          localStorage.setItem(prefix, json);
          result = true;
          break;
        }
        case "best":
          if (!Number.isSafeInteger(data.value) || data.value < 0)
            throw Error();
          result = Math.max(
            data.value,
            Number(localStorage.getItem(prefix + "score") || 0),
          );
          localStorage.setItem(prefix + "score", String(result));
          break;
        default:
          throw Error();
      }
      reply.postMessage({ result });
    } catch {
      reply.postMessage({ error: "Invalid request or save limit exceeded" });
    } finally {
      reply.close();
    }
  };
  frame.contentWindow?.postMessage("PlayVolt:connect", "*", [bridge.port2]);
}
const RewardsStore = React.lazy(() => import("./RewardsStore"));
function AdPlacement(props) {
  if(props.testNetwork)return <div className="adbox pvMock">TEST AD · {props.testNetwork.name}<br/>{props.banner?"Below game":"Side panel"}</div>;
  return <NetworkUnit {...props}><HousePlacement {...props}/></NetworkUnit>
}
function HousePlacement({ game, banner = false, variant = 0 }) {
  const paid = !!(game.sponsor && game.url);
  const slot = banner
    ? variant
      ? "companion"
      : "lower"
    : variant
      ? "left"
      : "right";
  const ref = React.useRef<HTMLAnchorElement>(null);
  const log = (event) =>
    api("ads/events", {
      event,
      game: game.id,
      slot,
      provider: paid ? "Sponsor" : "PlayVolt",
    }).catch(() => {});
  useEffect(() => {
    if (!game.id || !ref.current) return;
    log("request");
    log("fill");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.intersectionRatio >= 0.5)) {
          log("view");
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [game.id, slot, paid]);
  const sizeLabel = banner && !variant ? "728×90 slot" : "300×250 slot";
  const isPromoPurple = variant === 1 || (banner && !variant);
  return (
    <div
      className={
        banner
          ? variant === 2
            ? "adbox bannerAd companionAd"
            : "adbox bannerAd leaderAd"
          : "adbox sideAd"
      }
    >
      <a
        ref={ref}
        onClick={() => log("click")}
        className={
          isPromoPurple && !paid
            ? "creative cgPromoPurple"
            : paid
              ? "creative cgPaid"
              : "creative cgPromoTeal"
        }
        href={
          paid
            ? game.url
            : variant === 1
              ? "#trending"
              : variant === 2
                ? "#publishers"
                : banner
                  ? "#all%20games"
                  : "#developer"
        }
        target={paid ? "_blank" : undefined}
        rel={paid ? "noopener noreferrer sponsored" : undefined}
      >
        <Gamepad2 className="adArt" strokeWidth={1.6} />
        <div>
          <strong>
            {paid
              ? "SPONSOR SPOTLIGHT"
              : banner && !variant
                ? "PLAYVOLT INSTANT ARCADE"
                : variant === 2
                  ? "ADVERTISE ON PLAYVOLT"
                  : "PLAYVOLT EVERYWHERE"}
          </strong>
          <div className="headline">
            {paid
              ? game.sponsor
              : variant === 1
                ? "TRENDING GAMES"
                : variant === 2
                  ? "Sponsor this placement"
                  : banner
                    ? "EXPLORE THE ARCADE"
                    : "Built a game?"}
          </div>
          {!paid && (variant === 0 || variant === 2) && (
            <div className="adCopy">
              {variant === 2
                ? "Reach players across PlayVolt."
                : "Publish & earn revenue share."}
            </div>
          )}
        </div>
        <span>
          {paid
            ? "Visit ↗"
            : variant === 2
              ? "Partner →"
              : banner
                ? "Explore →"
                : variant === 1
                  ? "Trending →"
                  : "Submit →"}
        </span>
      </a>
      <div className="adCaption">
        {paid ? "Advertisement" : `PlayVolt promotion · ${sizeLabel}`}
      </div>
    </div>
  );
}
function thumb(url: string) {
  if (/^\/(art|cover)\d+\.webp$/.test(url)) return "/thumb-" + url.slice(1);
  if (url.startsWith("/pv-covers/")) return url + "?v=live5";
  return url;
}
function PlayNext({ games, current, play, left = false }) {
  const [wide, W] = state(() => matchMedia("(min-width:1050px)").matches);
  useEffect(() => {
    const media = matchMedia("(min-width:1050px)"),
      update = () => W(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const split = wide && games.length > 2;
  if (left && (!split || games.length < 3)) return null;
  return games.length > 1 ? (
    <>
      <h2>Play next</h2>
      <div className="nextGrid">
        {games
          .filter((g) => g.id !== current.id)
          .sort(
            (a, b) =>
              Number(b.genre === current.genre) -
                Number(a.genre === current.genre) || b.plays - a.plays,
          )
          .filter(
            (_, i) =>
              !split || left === (i % (games.length === 3 ? 2 : 3) === 0),
          )
          .slice(0, 12)
          .map((g) => (
            <button key={g.id} onClick={() => play(g)}>
              <img
                src={thumb(g.cover)}
                alt=""
                loading="lazy"
                decoding="async"
              />
              {g.title}
            </button>
          ))}
      </div>
    </>
  ) : null;
}
function Art({ g, preview }) {
  const [active, set] = state(false);
  const [clip, update] = state("");
  useEffect(() => {
    if (!preview || !active || !["native0", "native2"].includes(g.code)) return;
    let alive = true;
    const timer = setTimeout(async () => {
      if (alive) update("/" + g.code + ".webm");
    }, 180);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [active, preview, g.code]);
  const video = g.assets?.split(",").includes("wideVideo")
    ? "/media/" + g.code + "/wideVideo"
    : clip;
  return (
    <div
      className="art"
      onPointerEnter={() => set(true)}
      onPointerLeave={() => set(false)}
    >
      <img data-cover={thumb(g.cover)} alt="" decoding="async" />
      {preview && active && video && (
        <video muted loop autoPlay playsInline src={video} />
      )}
    </div>
  );
}

function App() {
  const [prefs, Prefs] = state(false),
    [theme, Theme] = state(localStorage.skin || "Lagoon"),
    [motion, Motion] = state(
      localStorage.motion
        ? localStorage.motion === "on"
        : !matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [video, Video] = state(localStorage.previews !== "off");
  useEffect(() => {
    document.body.dataset.skin = theme;
    document.body.classList.toggle("still", !motion);
    localStorage.skin = theme;
    localStorage.motion = motion ? "on" : "off";
    localStorage.previews = video ? "on" : "off";
  }, [theme, motion, video]);

  const [data, D] = state<any>(),
    [route, R] = state(readRoute()),
    [mobile, M] = state(false),
    [q, Q] = state(""),
    [slide, S] = state(0),
    [fav, F] = state<number[]>(read("fav")),
    [recent, H] = state<number[]>(read("history")),
    [preview, V] = state<any>(),
    [round, B] = state(0),
    [msg, T] = state(""),
    [busy, W] = state(false),
    [star, Z] = state(0),
    [embedOpen, setEmbedOpen] = state(false),
    [reportOpen, setReportOpen] = state(false),
    [theater, setTheater] = state(false),
    [sdkMuted, setSdkMuted] = state(false),
    [sdkPaused, setSdkPaused] = state(false),
    [adBreak, setAdBreak] = state<any>(null),
    [gameLoading, setGameLoading] = state(false),
    [hideBar, setHideBar] = state(false),
    [showBanner, setShowBanner] = state(true),
    [dismissSaveTip, setDismissSaveTip] = state(false),
    [inspectorLog, setInspectorLog] = state<
      { name: string; level: string; detail?: string; ts: string }[]
    >([]),
    [viewportPreset, setViewportPreset] = state<
      "responsive" | "desktop" | "compact" | "tablet" | "mobile"
    >("responsive"),
    [qaManual, setQaManual] = state<Record<string, boolean>>({});
  const pushInspector = (ev: {
    name: string;
    level: string;
    detail?: string;
    ts: string;
  }) => setInspectorLog((prev) => [ev, ...prev].slice(0, 60));
  const frameRef = React.useRef<HTMLIFrameElement | null>(null);
  const adResolver = React.useRef<((rewarded: boolean) => void) | null>(null);
  function triggerAdBreak(
    type: string,
    game: any,
    placement = "default",
  ): Promise<boolean | null> {
    if (!preview && !testNetwork) {
      if (
        !data?.worlds?.display ||
        data.worlds.premium ||
        game?.stage !== "Full" ||
        !data.settings.ads
      )
        return Promise.resolve(null);
      const frame = frameRef.current;
      const report = (event) =>
        api("ads/events", {
          event,
          game: game.id,
          slot: type,
          provider: "SDK",
        }).catch(() => {});
      report("request");
      return showAd(
        {
          gameId: game.id,
          format: type,
          placement:
            typeof placement === "string" ? placement.slice(0, 80) : "default",
        },
        () => {
          emitFrameEvent(frame, "pause");
          emitFrameEvent(frame, "mute");
          setSdkPaused(true);
        },
        () => {
          if (frameRef.current === frame) {
            emitFrameEvent(frame, "resume");
            if (!sdkMuted) emitFrameEvent(frame, "unmute");
          }
          setSdkPaused(false);
        },
      ).then((result) => {
        if (result !== null) {
          report("fill");
          report("view");
          if (result === true) report("complete");
        }
        return result;
      });
    }
    emitFrameEvent(frameRef.current, "pause");
    emitFrameEvent(frameRef.current, "mute");
    setSdkPaused(true);
    return new Promise((resolve) => {
      adResolver.current = resolve;
      setAdBreak({ type, game:testNetwork?{...game,sponsor:"",url:""}:game, placement });
    });
  }
  function finishAdBreak(rewarded: boolean) {
    setAdBreak(null);
    setSdkPaused(false);
    emitFrameEvent(frameRef.current, "resume");
    if (!sdkMuted) emitFrameEvent(frameRef.current, "unmute");
    adResolver.current?.(rewarded);
    adResolver.current = null;
  }
  const cleanRoute = route.split("?")[0];
  const cat = useCatalog(cleanRoute);
  const embedMode = cleanRoute.startsWith("embed/");
  const portalSlug = cleanRoute.startsWith("portal/")
    ? cleanRoute.slice("portal/".length)
    : "";
  const page = cleanRoute.startsWith("tag/")
    ? "All tags"
    : pages.find((x) => x.toLowerCase() === cleanRoute) || "Home";
  const [htmlGames,setHtmlGames]=React.useState<any[]>([]);
  useEffect(()=>{fetch("/api/arcade?originals=1").then(r=>r.json()).then(rows=>{if(Array.isArray(rows))setHtmlGames(rows)}).catch(()=>{})},[]);
  const games = (data?.games || [])
      .filter(
        (g) =>
          g.engine !== "Godot" &&
          (g.stage !== "Basic" ||
            parseInt(visitor.slice(0, 4), 16) % 5 === 0 ||
            cleanRoute === "game/" + g.id ||
            cleanRoute === "embed/" + g.id),
      ),
    me = data?.me,
    owner = me?.role === "owner",
    settings = data?.settings;
  const testNetwork = owner && !preview && data.adsManager?.providers.find(p=>p.key===new URLSearchParams(route.split("?")[1]).get("testAd"));
  let current =
    preview ||
    games.find(
      (g) => cleanRoute === "game/" + g.id || cleanRoute === "embed/" + g.id,
    );
  function go(p: string) {
    if (adminPage) {
      location.assign(p === "store" ? "/admin/store" : "/#" + p.toLowerCase());
      return;
    }
    M(false);
    Q("");
    T("");
    V(null);
    location.hash = p.toLowerCase();
    window.scrollTo(0, 0);
  }
  function play(g) {
    if(g.id<0)return go("arcade/"+g.id);
    go("game/" + g.id);
  }
  async function refresh() {
    D(await api("state"));
  }
  async function mutate(path: string, p: any, success = "Saved") {
    W(true);
    T("");
    try {
      await api(path, p);
      await refresh();
      T(success);
      setTimeout(() => T((v) => (v === success ? "" : v)), 3000);
      return true;
    } catch (e) {
      T(e.message);
      return false;
    } finally {
      W(false);
    }
  }
  useEffect(() => {
    const sidParam =
      new URLSearchParams(location.search).get("sid") ||
      new URLSearchParams(location.hash.split("?")[1] || "").get("sid");
    if (sidParam && /^[a-zA-Z0-9_-]{3,32}$/.test(sidParam)) {
      sessionStorage.pvAffSid = sidParam;
    }
    refresh().catch((e) => T(e.message));
    window.onhashchange = () => {
      R(readRoute());
      T("");
    };
    window.onkeydown = (e) => {
      if (e.key === "Escape") {
        Prefs(false);
        M(false);
        V(null);
        if (location.hash.startsWith("#game/") && !document.fullscreenElement)
          location.hash = "home";
      }
      if (
        e.key === "/" &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        )
      ) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("header input")?.focus();
      }
    };
    window.onfocus = () => refresh().catch(() => {});
  }, []);
  useEffect(() => {
    document.body.style.overflow = preview ? "hidden" : "";
    if (current && !preview) {
      H(
        store("history", [
          current.id,
          ...read("history").filter((x) => x !== current.id),
        ]),
      );
      api("play", { id: current.id }).catch(() => {});
      if (sessionStorage.pvAffSid) {
        api("affiliate/track", {
          sid: sessionStorage.pvAffSid,
          event: "play",
          id: current.id,
        }).catch(() => {});
      }
      track(current.id, "start");
      if (current.code.startsWith("native")) track(current.id, "load", 1);
      Z(Number(localStorage.getItem("stars" + current.id)) || 0);
      setTheater(false);
      setSdkMuted(false);
      setSdkPaused(false);
      if (!current.code.startsWith("native")) {
        setGameLoading(true);
        const lt = setTimeout(() => setGameLoading(false), 1800);
        return () => clearTimeout(lt);
      } else {
        setGameLoading(false);
      }
    }
  }, [current?.code, round]);
  function favorite(id) {
    F(
      store(
        "fav",
        fav.includes(id) ? fav.filter((i) => i !== id) : [id, ...fav],
      ),
    );
  }
  useEffect(() => {
    try {
      const r = String(route || "").toLowerCase();
      let bucket = "";
      if (current && !preview) bucket = "Games";
      else if (r.includes("comic")) bucket = "Comics";
      else if (r.includes("novel") || r.includes("fiction")) bucket = "Novels";
      else if (r.includes("audio") || r === "listen") bucket = "Audiobooks";
      else if (r.startsWith("playroom") || r.includes("quiz")) bucket = "Quiz";
      else if (r.includes("storie")) bucket = "Stories";
      else if (r === "watch") bucket = "Watch";
      else if (r === "store" || r.startsWith("pixels") || r === "wallet") bucket = "Rewards";
      if (!bucket) return;
      const key = "pvProfileActivity";
      const cur = JSON.parse(localStorage.getItem(key) || '{"byType":{},"byDay":{}}');
      const today = new Date().toISOString().slice(0, 10);
      cur.byType = cur.byType || {};
      cur.byDay = cur.byDay || {};
      cur.byType[bucket] = (Number(cur.byType[bucket]) || 0) + 1;
      cur.byDay[today] = (Number(cur.byDay[today]) || 0) + 1;
      localStorage.setItem(key, JSON.stringify(cur));
    } catch {}
  }, [route, current?.id, preview]);
  useEffect(() => {
    if (!current || preview) return;
    const timer = setInterval(() => {
      if (!document.hidden) track(current.id, "time");
    }, 10000);
    return () => clearInterval(timer);
  }, [current?.code]);
  useEffect(() => {
    const covers = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            const img = e.target as HTMLImageElement;
            img.src = img.dataset.cover!;
            covers.unobserve(img);
          }
      },
      { rootMargin: "100px" },
    );
    document
      .querySelectorAll("[data-cover]")
      .forEach((el) => covers.observe(el));
    const observer = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.intersectionRatio >= 0.5) {
            track(Number((e.target as HTMLElement).dataset.game), "view");
            observer.unobserve(e.target);
          }
        }),
      { threshold: 0.5 },
    );
    document
      .querySelectorAll("[data-game]")
      .forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      covers.disconnect();
    };
  }, [
    route,
    q,
    data,
    fav,
    cat.f.group,
    cat.f.tag,
    cat.f.sort,
    cat.f.studio,
    cat.f.device,
    cat.short,
  ]);
  useEffect(()=>{ configureAds(!adminPage && !preview && !testNetwork && current?.stage==="Full" ? data?.delivery : null,current?.id); },[data,preview,current?.id,testNetwork]);
  if (!data) return <main>{msg || "Loading PlayVolt…"}</main>;
  const ordered = (ids) =>
    ids.map((i) => games.find((g) => g.id === i)).filter(Boolean);
  const search = q.trim().toLowerCase();
  const baseList = search
    ? games.filter((g) =>
        [g.title, g.genre, g.studio, g.details, ...tags(g)]
          .join(" ")
          .toLowerCase()
          .includes(search),
      )
    : page === "Favorites"
      ? ordered(fav)
      : page === "Recently Played"
        ? ordered(recent)
        : page === "Trending"
          ? [...games].sort((a, b) => b.weekly - a.weekly || b.plays - a.plays)
          : page === "New Games"
            ? [...games].sort((a, b) => b.version - a.version)
            : genres.includes(page)
              ? games.filter((g) => g.genre === page)
              : games;
  const list = selectGames(
    cat,
    games,
    baseList,
    search ? "" : page,
    recent,
    fav,
    search ? "" : cleanRoute,
  );
  const ART_CODES = new Set([
    "native0",
    "native1",
    "native2",
    "native-9",
    "native-11",
    "native-12",
    "native-13",
    "pv100-pv001",
    "pv100-pv002",
    "pv100-pv003",
    "pv100-pv004",
    "pv100-pv005",
    "pv100-pv006",
    "pv100-pv007",
    "pv100-pv008",
    "pv100-pv016",
    "pv100-pv018",
    "pv100-pv019",
    "pv100-pv020",
  ]);
  const artFirst = [
    ...games.filter((g) => ART_CODES.has(g.code)),
    ...games.filter((g) => !ART_CODES.has(g.code)),
  ];
  const nativeGames = games.filter(g => g.code.startsWith("native"));
  const curated = artFirst.filter(g => !nativeGames.includes(g));
  const slides = curated.length ? curated : artFirst;
  const hero = slides[slide % Math.max(1, slides.length)];
  const hub = cleanRoute.startsWith("pixels");
  const rewardProps = {
    api,
    me,
    go,
    route: cleanRoute,
    mutate,
    w: data.wallet,
    setW: (wallet) => D((d) => (d.me?.id === me?.id ? { ...d, wallet } : d)),
  };
  const world = worldsList.find(
    (x) => x.toLowerCase() === cleanRoute.split("/")[0],
  );
  const special = ["watch", "listen", "community", "wallet"].includes(
    cleanRoute,
  );
  const home =
    cleanRoute !== "store" &&
    cleanRoute !== "profile" &&
    !special &&
    !world &&
    !hub &&
    !portalSlug &&
    page === "Home" &&
    !search;
  if (embedMode && current) {
    return (
      <div className="embedOnly">
        <div className="player">
          <React.Suspense fallback={<p>Loading game…</p>}>
            {current.code.startsWith("native") ? (
              current.code.startsWith("native-") ? (
                <Original key={current.code + round} code={current.code} />
              ) : (
                <Game key={current.code + round} code={current.code} />
              )
            ) : (
              <iframe
                ref={frameRef}
                title={current.title}
                key={current.code + round}
                sandbox="allow-scripts"
                onLoad={(e) =>
                  connectFrame(e.currentTarget, current.id, false, {
                    lang: cat.lang,
                    onAd: (type) => triggerAdBreak(type, current),
                    onHappy: () => T("Great move!"),
                  })
                }
                src={"/play/" + current.code + "/index.html"}
              />
            )}
          </React.Suspense>
        </div>
        {adBreak && <AdBreakOverlay ad={adBreak} onDone={finishAdBreak} />}
      </div>
    );
  }
  const originals = search ? htmlGames.filter(g=>g.title.toLowerCase().includes(search.toLowerCase())) : [...htmlGames,...nativeGames.filter(g => !home || g.id !== hero?.id)];
  const picks = curated.filter(g => g.id !== hero?.id).slice(0,18);
  const otherGames = list.filter(g => !originals.includes(g) && g.id !== hero?.id && !picks.some(item => item.id === g.id));
  const sections = home
    ? [

        [
          "Sports & Arcade",
          otherGames.filter((g) => ["Sports", "Arcade"].includes(g.genre)),
          "Arcade",
        ],
        [
          "Action & Shooters",
          otherGames.filter((g) => g.genre === "Action"),
          "Action",
        ],
        [
          "Puzzle & Brain",
          otherGames.filter((g) => g.genre === "Puzzle"),
          "Puzzle",
        ],
        [
          "Strategy & Board",
          otherGames.filter((g) => g.genre === "Strategy"),
          "All Games",
        ],
        [
          "Adventure & Racing",
          otherGames.filter((g) =>
            ["Adventure", "Racing", "Simulation"].includes(g.genre),
          ),
          "Adventure",
        ],
      ].filter((x) => (x[1] as any[]).length)
    : [
        [
          search
            ? "Search results"
            : route.startsWith("tag/")
              ? route.slice(4)
              : label(cat.lang, pages, page),
          page === "All Games" && !search ? list.filter(g => !originals.includes(g)) : list,
          "",
        ],
      ];

  return (
    <>
      {adminPage ? <header className="adminBar">
        <a href="/admin">PlayVolt · Admin</a>
        <a href="/#home">Back to PlayVolt</a>
      </header> : <>
      <header>
        <button className="hamb" aria-label="Menu" onClick={() => M(!mobile)}>
          <Menu />
        </button>
        <button className="brand" onClick={() => go("Home")}>
          <Gamepad2 size={38} strokeWidth={2.8} />
          Play<b>Volt</b>
        </button>
        <label>
          <Search size={20} />
          <input
            value={q}
            placeholder={tr(cat.lang, "searchPlaceholder")}
            onChange={(e) => {
              if (current && !preview) location.hash = "home";
              Q(e.target.value);
            }}
          />
          {q ? (
            <button onClick={() => Q("")}>
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
        <button
          title="Random game"
          className="random"
          disabled={!games.length}
          onClick={() => play(games[Math.floor(Math.random() * games.length)])}
        >
          <Dices size={21} />
          {tr(cat.lang, "randomGame")}
        </button>
        <RewardMenu {...rewardProps} />
        <button
          className="prefButton"
          title="Profile"
          aria-label="Profile"
          onClick={() => go("profile")}
        >
          <UserRound size={20} />
        </button>
        <button
          className="studioLink"
          onClick={() =>
            go(
              me?.role === "player"
                ? "profile"
                : "Developer",
            )
          }
        >
          <Code size={19} />
          {me?.studio || "For developers"}
        </button>
        <button
          className="prefButton"
          title="Appearance"
          aria-expanded={prefs}
          onClick={() => Prefs(!prefs)}
        >
          <Settings2 size={21} />
        </button>
        {prefs && (
          <>
            <button
              aria-label="Dismiss appearance"
              className="prefShade"
              onClick={() => Prefs(false)}
            />
            <aside className="prefs">
              <div>
                Appearance
                <button
                  aria-label="Close settings"
                  onClick={() => Prefs(false)}
                >
                  <X size={19} />
                </button>
              </div>
              {["Lagoon", "Nebula", "Sunset"].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={t === theme}
                  onClick={() => Theme(t)}
                >
                  <i
                    style={{ background: ["#48eed1", "#bb96ff", "#ff927c"][i] }}
                  />
                  {t}
                  {theme === t && <Check size={16} />}
                </button>
              ))}
              <button
                role="switch"
                aria-checked={motion}
                onClick={() => Motion(!motion)}
              >
                Smooth motion
                <i />
              </button>
              <button
                role="switch"
                aria-checked={video}
                onClick={() => Video(!video)}
              >
                Hover previews
                <i />
              </button>
              <select
                aria-label="Navigation language"
                value={cat.lang}
                onChange={(e) => cat.language(e.target.value)}
              >
                {LOCALES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.code.toUpperCase()})
                  </option>
                ))}
              </select>
            </aside>
          </>
        )}
      </header>
      {mobile && <div className="shade" onClick={() => M(false)} />}
      <nav className={mobile ? "show" : "rail"}>
        {[
          0, 11, 12, 13, 1, 2, 3, 4, 5, 14, 6, 7, 8, 15, 16, 17, 18, 20, 19, 9,
        ].map((i) => {
          const name = pages[i];
          let Icon = icons[i];
          return (
            <React.Fragment key={i}>
              {i === 11 &&
                worldsList.map((t, j) => {
                  const W = worldIcons[j];
                  return (
                    <button
                      key={t}
                      title={t}
                      className={world === t ? "active" : ""}
                      onClick={() => go(t)}
                    >
                      <W size={20} />
                      {t}
                    </button>
                  );
                })}
              {[5, 19].includes(i) && (
                <h4>{i === 5 ? "Categories" : "Workspace"}</h4>
              )}
              <button
                title={name}
                aria-label={name}
                className={
                  !world && !current && page === name && !search ? "active" : ""
                }
                onClick={() => go(name)}
              >
                <Icon size={20} />
                {label(cat.lang, pages, name)}
              </button>
            </React.Fragment>
          );
        })}
      </nav></>}
      {(!current || preview) && (
        <main
          className={
            home
              ? "editionHome"
              : !special &&
                  !world &&
                  !hub &&
                  cleanRoute !== "store" &&
                  !portalSlug &&
                  !["Developer", "Admin", "Help", "Publishers"].includes(page)
                ? "editionGames"
                : ""
          }
        >
          {!adminPage && <TopLinks route={cleanRoute} go={go} />}
          {adminPage && owner && location.pathname==="/admin/ads" ? <AdsManager games={games} config={data.adsManager} mutate={mutate} busy={busy} enabled={!!settings.ads} /> : adminPage && (!owner || cleanRoute !== "store") ? (
            <Workspace {...{ data, owner, me, settings, mutate, busy, go, T, V }} page="Admin" />
          ) : cleanRoute.startsWith("arcade/") && !search ? (
            <Arcade suggestions={[...nativeGames,...htmlGames]} play={play} placement={(variant)=>!data.worlds?.premium && data.worlds?.display!==false && <AdPlacement testNetwork={testNetwork} game={{}} variant={variant}/>} key={cleanRoute} id={Number(cleanRoute.split("/")[1])} go={go}/>
          ) : cleanRoute === "profile" && !search ? (
            <Profile
              me={me}
              wallet={data.wallet}
              games={games}
              fav={fav}
              recent={recent}
              income={data.income || []}
              play={play}
              go={go}
              toast={T}
            />
          ) : cleanRoute === "store" && !search ? (
            <React.Suspense fallback={<p>Loading rewards…</p>}>
              <RewardsStore
                key={me?.id || 0}
                {...{ api, me, go, refresh }}
                w={data.wallet}
              />
            </React.Suspense>
          ) : special && !search ? (
            <Destination
              key={cleanRoute}
              route={cleanRoute}
              {...{ api, games, go, me }}
              setW={rewardProps.setW}
              w={data.wallet}
            />
          ) : world && !search ? (
            <React.Suspense fallback={<p>Loading {world}…</p>}>
              <Worlds
                key={cleanRoute + (me?.id || 0)}
                {...{ api, go, me, world, cleanRoute, refresh }}
                enabled={!!data.worlds}
              />
            </React.Suspense>
          ) : portalSlug ? (
            <WhiteLabelPortal slug={portalSlug} api={api} play={play} go={go} />
          ) : cleanRoute === "credits" ? (
            <CreditsPage go={go} />
          ) : !search && page === "Help" ? (
            <Help go={go} />
          ) : !search &&
            (hub ||
              (me?.role === "player" &&
                ["Developer", "Admin"].includes(page))) ? (
            <Hub {...rewardProps} key={route + me?.id} />
          ) : !search && ["Developer", "Admin"].includes(page) ? (
            <Workspace
              key={page + (me?.id || 0)}
              {...{ data, owner, me, settings, page, mutate, busy, go, T, V }}
            />
          ) : (
            <>
              {home && hero && (
                <div className="homeSpotlight">
                  <div
                    className="hero"
                    style={{
                      backgroundImage:
                        "linear-gradient(90deg,#100b29ed,#170c3460 52%,transparent 85%),url(" +
                        hero.cover +
                        ")",
                    }}
                  >
                    <strong>
                      <Zap size={16} fill="currentColor" />
                      {hero.featured ? "FEATURED GAME" : "PLAY NOW"}
                    </strong>
                    <h1 key={hero.id}>{hero.title}</h1>
                    <div className="meta">
                      {hero.genre}
                      <i />
                      {hero.studio}
                    </div>
                    <div className="actions">
                      <button className="primary" onClick={() => play(hero)}>
                        <Play fill="currentColor" size={19} />
                        Play Now
                      </button>
                      <button
                        title="Favorite"
                        onClick={() => favorite(hero.id)}
                      >
                        <Heart
                          size={21}
                          fill={fav.includes(hero.id) ? "white" : "none"}
                        />
                      </button>
                    </div>
                    <div className="dots">
                      {slides.slice(0, 8).map((g, j) => (
                        <button
                          key={j}
                          aria-label={"Slide " + (j + 1)}
                          className={g.id === hero.id ? "on" : ""}
                          onClick={() => S(j)}
                        />
                      ))}
                    </div>
                    <div className="arrows">
                      <button
                        title="Previous"
                        onClick={() =>
                          S((slide + slides.length - 1) % slides.length)
                        }
                      >
                        <ChevronLeft />
                      </button>
                      <button
                        title="Next"
                        onClick={() => S((slide + 1) % slides.length)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  </div>

                </div>
              )}
              {home && (
                <>
                  <div className="orbitFilters">
                    {["All Games","Most played","Racing","Puzzle","Action","Sports","Arcade","Adventure","Strategy"].map((name,i)=>(
                      <button key={name} onClick={()=>go(i<2?name:"tag/"+name)}>
                        <span aria-hidden="true">{["🎮","🔥","🏎️","🧩","⚔️","🏀","🕹️","🧭","🎲"][i]}</span>{name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {(home || search || page === "All Games") && originals.length > 0 && (
                <div className="originalShelf">
                  <h2>PlayVolt Originals</h2>
                  <section className="orbitGrid" aria-label="PlayVolt Originals">
                    {originals.map(g=>(
                      <article key={g.id}>
                        <button className="orbitPlay" data-game={g.id} onClick={()=>{if(g.id>0)track(g.id,"click");play(g)}}>
                          {g.id<0?<div className="art"><img src={g.cover} alt={g.title}/></div>:<Art g={g} preview={motion && video}/>}
                          <span><b title={g.title}>{g.title}</b><em>Play Now</em></span>
                        </button>
                        {g.id>0 && <button className="orbitFav" aria-label={"Favorite "+g.title} aria-pressed={fav.includes(g.id)} onClick={()=>favorite(g.id)}>
                          <Star size={14} fill={fav.includes(g.id)?"currentColor":"none"}/>
                        </button>}
                      </article>
                    ))}
                  </section>
                </div>
              )}
              {home && (
                <>
                  <section className="orbitGrid" aria-label="Game picks">
                    {picks.map(g=>(
                      <article key={g.id}>
                        <button className="orbitPlay" data-game={g.id} onClick={()=>{track(g.id,"click");play(g)}}>
                          <Art g={g} preview={motion && video}/>
                          <span><b title={g.title}>{g.title}</b><em>Play Now</em></span>
                        </button>
                        <button className="orbitFav" aria-label={"Favorite "+g.title} aria-pressed={fav.includes(g.id)} onClick={()=>favorite(g.id)}>
                          <Star size={14} fill={fav.includes(g.id)?"currentColor":"none"}/>
                        </button>
                      </article>
                    ))}
                  </section>
                </>
              )}
              {home ? (
                <>
                  <div className="homeBrowse">
                    <div className="homeBrowseRow">
                      <strong>{tr(cat.lang, "collections")}</strong>
                      {[
                        "Top performer",
                        "Exclusive",
                        "Best new",
                        "Cannot stop playing",
                        "Hidden gems",
                      ].map((c) => (
                        <button
                          key={c}
                          onClick={() => {
                            go("All Games");
                            cat.change("group", c, "all games");
                          }}
                        >
                          {c}
                        </button>
                      ))}
                      <button
                        onClick={() => {
                          go("All Games");
                          cat.change("childFriendly", true, "all games");
                        }}
                      >
                        <ShieldCheck size={13} />{" "}
                        {tr(cat.lang, "childFriendly")}
                      </button>
                    </div>
                    <div className="homeBrowseRow">
                      <strong>{tr(cat.lang, "browseGenres")}</strong>
                      {[
                        "Match 3",
                        "Bubble Shooter",
                        "Puzzle",
                        "Arcade",
                        "Action",
                        "Racing",
                        "Adventure",
                        "Strategy",
                        "Sports",
                        "Cards",
                        "Quiz",
                        "Jump & Run",
                        "Educational",
                        "Casual",
                      ].map((t) => (
                        <button key={t} onClick={() => go("tag/" + t)}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {!search && page === "Publishers" && (
                    <PublisherHub
                      {...{ cat, games, me, data, mutate, go, busy }}
                    />
                  )}
                  {page === "All Games" && (
                    <div className="gameIntro">
                      <small>PLAYVOLT / ARCADE</small>
                      <h1>All games</h1>
                    </div>
                  )}
                  <Toolbar
                    {...{ games, page, go, cat, route: cleanRoute }}
                    rows={list}
                  />
                </>
              )}

              {home && <LibraryHighlights go={go} />}
              {sections.map(([title, items, morePage]: any, idx) => (
                <div className={home ? "shelf cgShelf" : "shelf"} key={title}>
                  <h2>
                    <button
                      className="shelfTitleBtn"
                      onClick={() => (morePage ? go(morePage) : null)}
                    >
                      {title}
                      {morePage && <ChevronRight size={19} />}
                    </button>
                    {idx === 0 && (
                      <button onClick={() => go("Developer")}>
                        Submit a game <ChevronRight size={17} />
                      </button>
                    )}
                  </h2>
                  <div className={home ? "cgRowWrap" : ""}>
                    {home && items.length > 5 && (
                      <button
                        aria-label={"Scroll " + title + " left"}
                        className="cgNav cgPrev"
                        onClick={(e) => {
                          const el =
                            e.currentTarget.parentElement?.querySelector(
                              ".cgRow",
                            );
                          el?.scrollBy({ left: -720, behavior: "smooth" });
                        }}
                      >
                        <ChevronLeft size={22} />
                      </button>
                    )}
                    <div className={home ? "grid cgRow" : "grid"}>
                      {items.map((g) => (
                        <article key={g.id} className={home ? "cgCard" : ""}>
                          <button
                            className="card"
                            data-game={g.id}
                            onClick={() => {
                              track(g.id, "click");
                              play(g);
                            }}
                          >
                            <Art g={g} preview={motion && video} />
                            <div className="cardBadges">
                              {g.exclusive && <i className="excl">Exclusive</i>}
                              {!home && g.collection === "Top performer" && (
                                <i className="top">Top</i>
                              )}
                              {g.avgStars > 0 && <i>★ {g.avgStars}</i>}
                            </div>
                            <span>
                              {g.title}
                              <small>
                                {g.genre} · {g.plays} plays
                              </small>
                            </span>
                            <p>{g.details}</p>
                          </button>
                          <button
                            title="Toggle favorite"
                            className={
                              "like " + (fav.includes(g.id) ? "liked" : "")
                            }
                            onClick={() => favorite(g.id)}
                          >
                            <Heart
                              size={17}
                              fill={
                                fav.includes(g.id) ? "currentColor" : "none"
                              }
                            />
                          </button>
                          {!home && (
                            <div className="release">
                              <button className="catalogPlay" aria-label={"Play "+g.title} onClick={()=>{track(g.id,"click");play(g)}}>Play Now</button>
                              <b>{g.title}</b>
                              {g.genre}
                              {g.plays > 0 ? " · " + g.plays + (g.plays === 1 ? " play" : " plays") : ""}
                              {page === "Updates" && (
                                <p>
                                  {g.created.split(" ")[0]} · {g.details}
                                </p>
                              )}
                              {page === "Publishers" && (
                                <button
                                  className="choice"
                                  aria-pressed={cat.short.includes(g.id)}
                                  onClick={() => cat.toggle(g.id)}
                                >
                                  {cat.short.includes(g.id)
                                    ? "✓ Shortlisted"
                                    : "+ Shortlist"}
                                </button>
                              )}
                            </div>
                          )}
                        </article>
                      ))}
                      {!list.length && (
                        <p>
                          {search
                            ? "No matches. Try a title, studio or genre."
                            : page === "Favorites"
                              ? "Tap the heart on a game to save it here."
                              : page === "Recently Played"
                                ? "Games you play will appear here."
                                : "No games published here yet."}
                        </p>
                      )}
                    </div>
                    {home && items.length > 5 && (
                      <button
                        aria-label={"Scroll " + title + " right"}
                        className="cgNav cgNext"
                        onClick={(e) => {
                          const el =
                            e.currentTarget.parentElement?.querySelector(
                              ".cgRow",
                            );
                          el?.scrollBy({ left: 720, behavior: "smooth" });
                        }}
                      >
                        <ChevronRight size={22} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {(home||page==="All Games"||search) && <Arcade go={go} compact={home} query={search}/>}
              {home && (
                <div className="call">
                  <Code />
                  <div>
                    <strong>Built a browser game?</strong>
                    <p>
                      Publish on PlayVolt and keep {settings.share}% of recorded
                      sponsorship revenue for your game.
                    </p>
                  </div>
                  <button className="primary" onClick={() => go("Developer")}>
                    Developer hub
                  </button>
                </div>
              )}
              <div className="pgFooterCta">
                <button
                  className="pgCtaPurple"
                  disabled={!games.length}
                  onClick={() =>
                    play(games[Math.floor(Math.random() * games.length)])
                  }
                >
                  Random Game
                </button>
                <button
                  className="pgCtaDark"
                  onClick={() =>
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }
                >
                  ↑ Back to Top
                </button>
              </div>
              <footer className="pgFooter">
                <div>
                  <h4>Trending now</h4>
                  <button onClick={() => go("Trending")}>Trending</button>
                  <button onClick={() => go("Most played")}>Most played</button>
                  <button onClick={() => go("Best rated")}>Best rated</button>
                  <button onClick={() => go("Discovery")}>Discovery</button>
                  <button onClick={() => go("Family picks")}>
                    Family picks
                  </button>
                </div>
                <div>
                  <h4>Categories</h4>
                  {["Action", "Arcade", "Puzzle", "Racing", "Adventure"].map(
                    (gName) => (
                      <button key={gName} onClick={() => go(gName)}>
                        {gName}
                      </button>
                    ),
                  )}
                </div>
                <div>
                  <h4>All tags</h4>
                  {["Sports", "Strategy", "Cards", "Quiz", "Educational"].map(
                    (tName) => (
                      <button key={tName} onClick={() => go("tag/" + tName)}>
                        {tName}
                      </button>
                    ),
                  )}
                </div>
                <div>
                  <h4>Business</h4>
                  <button onClick={() => go("Publishers")}>
                    For Publishers
                  </button>
                  <button onClick={() => go("Publishers")}>
                    For Advertisers
                  </button>
                  <button onClick={() => go("Developer")}>
                    For Developers
                  </button>
                  <a
                    href="/api/feed.json"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    JSON Catalog Feed ↗
                  </a>
                  <a
                    href="/api/feed.rss"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    RSS 2.0 Feed ↗
                  </a>
                </div>
                <div>
                  <h4>PlayVolt</h4>
                  <button onClick={() => go("Help")}>About HTML5 Games</button>
                  <button onClick={() => go("credits")}>
                    Credits &amp; Licenses
                  </button>
                  <a href="/playvolt.js" download>
                    Ad SDK v2.2 ↓
                  </a>

                </div>
              </footer>
              <div className="pgLocaleBar">
                {LOCALES.map((l) => (
                  <button
                    key={l.code}
                    aria-pressed={cat.lang === l.code}
                    onClick={() => cat.language(l.code)}
                  >
                    {l.native}
                  </button>
                ))}
                <span className="pgCopy">© PlayVolt, 2026</span>
              </div>
            </>
          )}
        </main>
      )}
      {current && (
        <div
          className={
            preview ? "overlay" : theater ? "gameLayout theater" : "gameLayout"
          }
        >
          {!preview && !theater && (
            <TopLinks compact route={cleanRoute} go={go} />
          )}
          {!preview && (
            <div className="leftSlot">
              {!data.worlds?.premium &&
                data.worlds?.display !== false &&
                current.stage !== "Basic" && (
                  <AdPlacement testNetwork={testNetwork} game={current} variant={1} />
                )}
              <div className="leftNext">
                <PlayNext left games={games} current={current} play={play} />
              </div>
            </div>
          )}
          <div className="playColumn">
            {testNetwork && <div className="pvManager"><a href="/admin/ads">Exit test</a> · {testNetwork.name} simulation
              {testNetwork.formats.filter(f=>f!=="display").map(f=><button key={f} onClick={()=>triggerAdBreak(f,current,"owner-test")}>Test {f}</button>)}
            </div>}
            <div className="player">
              <h2>
                {current.title}
                <button
                  title={tr(cat.lang, "restart")}
                  onClick={() => B(round + 1)}
                >
                  <RotateCcw />
                </button>
                {!current.code.startsWith("native") && (
                  <>
                    <button
                      title={sdkPaused ? "Resume (SDK)" : "Pause (SDK)"}
                      onClick={() => {
                        const next = !sdkPaused;
                        setSdkPaused(next);
                        emitFrameEvent(
                          frameRef.current,
                          next ? "pause" : "resume",
                        );
                      }}
                    >
                      {sdkPaused ? <Play /> : <Pause />}
                    </button>
                    <button
                      title={sdkMuted ? "Unmute (SDK)" : "Mute (SDK)"}
                      onClick={() => {
                        const next = !sdkMuted;
                        setSdkMuted(next);
                        emitFrameEvent(
                          frameRef.current,
                          next ? "mute" : "unmute",
                        );
                      }}
                    >
                      {sdkMuted ? <VolumeX /> : <Volume2 />}
                    </button>
                  </>
                )}
                {!preview && (
                  <>
                    <button
                      title={hideBar ? "Show ad bar" : "Hide ad bar"}
                      onClick={() => setHideBar(!hideBar)}
                    >
                      <Zap />
                    </button>
                    <button
                      title="Preview Vignette Ad (SDK)"
                      onClick={() =>
                        triggerAdBreak("interstitial", current, "preview")
                      }
                    >
                      <Sparkles />
                    </button>
                    <button
                      title="Favorite"
                      onClick={() => favorite(current.id)}
                    >
                      <Heart
                        fill={
                          fav.includes(current.id) ? "currentColor" : "none"
                        }
                      />
                    </button>
                    <button
                      title={tr(cat.lang, "theater")}
                      onClick={() => setTheater(!theater)}
                    >
                      {theater ? <Minimize2 /> : <Maximize2 />}
                    </button>
                    <button
                      title={tr(cat.lang, "embed")}
                      onClick={() => setEmbedOpen(true)}
                    >
                      <Code />
                    </button>
                    <button
                      title={tr(cat.lang, "share")}
                      onClick={() => setEmbedOpen(true)}
                    >
                      <Share2 />
                    </button>
                    <button
                      title={tr(cat.lang, "report")}
                      onClick={() => setReportOpen(true)}
                    >
                      <Flag />
                    </button>
                  </>
                )}
                <button
                  title={tr(cat.lang, "fullscreen")}
                  onClick={() =>
                    document.fullscreenElement
                      ? document.exitFullscreen()
                      : document.querySelector(".player")?.requestFullscreen()
                  }
                >
                  <Maximize />
                </button>
                <button
                  title="Close"
                  onClick={() => (preview ? V(null) : (location.hash = "home"))}
                >
                  <X />
                </button>
              </h2>
              <div
                className="pvPlayerStage"
                style={
                  preview && viewportPreset !== "responsive"
                    ? {
                        width:
                          viewportPreset === "mobile"
                            ? "390px"
                            : viewportPreset === "tablet"
                              ? "768px"
                              : viewportPreset === "compact"
                                ? "836px"
                                : "100%",
                        maxWidth:
                          viewportPreset === "desktop" ? "1280px" : "100%",
                        height:
                          viewportPreset === "mobile"
                            ? "640px"
                            : viewportPreset === "tablet"
                              ? "580px"
                              : viewportPreset === "compact"
                                ? "470px"
                                : undefined,
                        margin: "0 auto",
                        border: "2px solid #48eed166",
                        borderRadius: "12px",
                      }
                    : undefined
                }
              >
                {!preview && !me && !dismissSaveTip && !gameLoading && (
                  <div className="pgSaveToast">
                    <span>Sign in to save your progress</span>
                    <button onClick={() => setDismissSaveTip(true)}>
                      Continue playing
                    </button>
                    <button
                      className="pgLimeBtn"
                      onClick={() => go("pixels/account")}
                    >
                      Sign in
                    </button>
                  </div>
                )}
                {gameLoading && !current.code.startsWith("native") && (
                  <div className="pvSplash">
                    <div
                      className="pvSplashBg"
                      style={{
                        backgroundImage: `url(${thumb(current.cover)})`,
                      }}
                    />
                    <div className="pvSplashCenter">
                      <img src={thumb(current.cover)} alt={current.title} />
                      <strong>{current.title}</strong>
                      <div className="pvProgress">
                        <i />
                      </div>
                      <small>Almost there…</small>
                    </div>
                  </div>
                )}
                <React.Suspense fallback={<p>Loading game…</p>}>
                  {current.code.startsWith("native") ? (
                    current.code.startsWith("native-") ? (
                      <Original
                        key={current.code + round}
                        code={current.code}
                      />
                    ) : (
                      <Game key={current.code + round} code={current.code} />
                    )
                  ) : (
                    <iframe
                      ref={frameRef}
                      title={current.title}
                      key={current.code + round}
                      sandbox="allow-scripts"
                      scrolling="no"
                      onLoad={(e) => {
                        setTimeout(() => setGameLoading(false), 320);
                        connectFrame(e.currentTarget, current.id, !!preview, {
                          lang: cat.lang,
                          onAd: (type, placement) =>
                            triggerAdBreak(type, current, placement),
                          onBanner: (show) => setShowBanner(show),
                          onHappy: () => T("Happy time triggered!"),
                          onInspector: (ev) => pushInspector(ev),
                        });
                      }}
                      src={"/play/" + current.code + "/index.html"}
                    />
                  )}
                </React.Suspense>
              </div>
              {preview && (
                <>
                  <div className="sdkTester">
                    <button
                      onClick={() => {
                        emitFrameEvent(frameRef.current, "pause");
                        pushInspector({
                          name: "host:pause",
                          level: "ok",
                          detail: "Sent pause event to iframe",
                          ts: new Date().toLocaleTimeString(),
                        });
                      }}
                    >
                      SDK Pause
                    </button>
                    <button
                      onClick={() => {
                        emitFrameEvent(frameRef.current, "resume");
                        pushInspector({
                          name: "host:resume",
                          level: "ok",
                          detail: "Sent resume event to iframe",
                          ts: new Date().toLocaleTimeString(),
                        });
                      }}
                    >
                      SDK Resume
                    </button>
                    <button
                      onClick={() => {
                        emitFrameEvent(frameRef.current, "mute");
                        pushInspector({
                          name: "host:mute",
                          level: "ok",
                          detail: "Sent mute event to iframe",
                          ts: new Date().toLocaleTimeString(),
                        });
                      }}
                    >
                      SDK Mute
                    </button>
                    <button
                      onClick={() => {
                        pushInspector({
                          name: "host:commercialBreak",
                          level: "ok",
                          detail: "Triggered vignette ad preview",
                          ts: new Date().toLocaleTimeString(),
                        });
                        triggerAdBreak(
                          "interstitial",
                          current,
                          "vignette_test",
                        );
                      }}
                    >
                      Test Interstitial Vignette
                    </button>
                    <button
                      onClick={() => {
                        pushInspector({
                          name: "host:rewardedBreak",
                          level: "ok",
                          detail: "Triggered rewarded ad preview",
                          ts: new Date().toLocaleTimeString(),
                        });
                        triggerAdBreak("rewarded", current, "reward_test");
                      }}
                    >
                      Test Rewarded Ad
                    </button>
                    <button onClick={() => setShowBanner(true)}>
                      Show 100%×90 Banner
                    </button>
                    <button onClick={() => setShowBanner(false)}>
                      Hide Banner
                    </button>
                  </div>
                  <div className="pvInspector">
                    <div className="pvInspectorHead">
                      <strong>
                        PlayVolt Inspector (QA Tool) · {inspectorLog.length}{" "}
                        events ·{" "}
                        {inspectorLog.filter((x) => x.level === "warn").length}{" "}
                        warnings
                      </strong>
                      <div className="pvViewportBar">
                        {[
                          ["responsive", "Responsive"],
                          ["desktop", "16:9 1280×720"],
                          ["compact", "16:9 836×470"],
                          ["tablet", "Tablet 768"],
                          ["mobile", "Mobile 390"],
                        ].map(([k, label]) => (
                          <button
                            key={k}
                            aria-pressed={viewportPreset === k}
                            onClick={() => setViewportPreset(k as any)}
                          >
                            {label}
                          </button>
                        ))}
                        <button onClick={() => setInspectorLog([])}>
                          Clear log
                        </button>
                      </div>
                    </div>
                    <div className="pvInspectorGrid">
                      <div>
                        <small
                          style={{
                            color: "#9faad0",
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Live SDK Event Log (PokiSDK / PlayVolt / Playgama)
                        </small>
                        <div className="pvLogBox">
                          {!inspectorLog.length ? (
                            <div style={{ color: "#7f8ab5", padding: 6 }}>
                              Waiting for SDK events… Call{" "}
                              <code>PokiSDK.gameLoadingFinished()</code> or{" "}
                              <code>PlayVolt.gameplay.start()</code>, or click
                              the buttons above.
                            </div>
                          ) : (
                            inspectorLog.map((ev, idx) => (
                              <div className={`pvLogRow ${ev.level}`} key={idx}>
                                <span style={{ color: "#7f8ab5" }}>
                                  {ev.ts}
                                </span>
                                <span className="pvLogTag">[{ev.name}]</span>
                                <span>{ev.detail || ""}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                      <div>
                        <small
                          style={{
                            color: "#9faad0",
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          QA Compliance Checklist
                        </small>
                        <div className="pvQaList">
                          {[
                            {
                              k: "loaded",
                              label: "gameLoadingFinished() fired (C2P ready)",
                              auto: inspectorLog.some(
                                (e) => e.name === "gameLoadingFinished",
                              ),
                            },
                            {
                              k: "start",
                              label: "gameplayStart() fired cleanly",
                              auto: inspectorLog.some(
                                (e) =>
                                  e.name === "gameplayStart" &&
                                  e.level === "ok",
                              ),
                            },
                            {
                              k: "nodup",
                              label: "No duplicate gameplayStart() warning",
                              auto: !inspectorLog.some(
                                (e) =>
                                  e.name === "gameplayStart" &&
                                  e.level === "warn",
                              ),
                            },
                            {
                              k: "ads",
                              label: "Interstitial / rewarded hook tested",
                              auto: inspectorLog.some((e) =>
                                /commercialBreak|rewardedBreak/.test(e.name),
                              ),
                            },
                            {
                              k: "offline",
                              label: "Self-contained (no external requests)",
                              auto: false,
                            },
                            {
                              k: "mobile",
                              label: "Mobile 390px & 16:9 scaling verified",
                              auto: false,
                            },
                            {
                              k: "incog",
                              label: "Incognito localStorage safe (try/catch)",
                              auto: false,
                            },
                          ].map((item) => {
                            const pass = item.auto || !!qaManual[item.k];
                            return (
                              <label
                                key={item.k}
                                className={`pvQaItem ${pass ? "pass" : ""}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={pass}
                                  onChange={(e) =>
                                    setQaManual((m) => ({
                                      ...m,
                                      [item.k]: e.target.checked,
                                    }))
                                  }
                                />
                                <span className="pvQaDot" />
                                <span>{item.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {!preview && (
                <Social
                  {...rewardProps}
                  game={current.id}
                  key={current.id + "-" + me?.id}
                />
              )}{" "}
              {preview && <p>{current.details}</p>}
              {!preview && (
                <footer>
                  Your rating{" "}
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      aria-label={`Rate ${n} stars`}
                      onClick={async () => {
                        localStorage.setItem("stars" + current.id, String(n));
                        Z(n);
                        try {
                          await api("rate", {
                            id: current.id,
                            stars: n,
                            visitor,
                          });
                          refresh().catch(() => {});
                          T(`Rated ${n}/5`);
                        } catch {}
                      }}
                    >
                      <Star size={18} fill={star >= n ? "gold" : "none"} />
                    </button>
                  ))}{" "}
                  {current.avgStars > 0 && (
                    <small style={{ marginLeft: 8, color: "#cbd6f0" }}>
                      {current.avgStars}/5 ({current.ratingCount})
                    </small>
                  )}
                </footer>
              )}
            </div>
            {!preview && (
              <>
                {!data.worlds?.premium &&
                  data.worlds?.display !== false &&
                  current.stage !== "Basic" &&
                  showBanner &&
                  !hideBar && (
                    <div className="lowerSlots">
                      <AdPlacement testNetwork={testNetwork} game={current} banner />
                      <AdPlacement testNetwork={testNetwork} game={current} banner variant={2} />
                    </div>
                  )}
                {!testNetwork && <Walkthrough key={current.id} config={data.delivery} game={current}/>}
                <div className="gameInfo">
                  <div className="crumb">
                    <button onClick={() => go("All Games")}>Games</button>
                    <ChevronRight size={16} />
                    {current.genre}
                  </div>
                  <h2>{current.title}</h2>
                  <p>{current.details}</p>
                  <div className="chips">
                    {tags(current).map((t) => (
                      <button key={t} onClick={() => go("tag/" + t)}>
                        {t}
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        go("All Games");
                        cat.change("studio", current.studio, "all games");
                      }}
                    >
                      More by {current.studio}
                    </button>
                  </div>
                  <div className="chips">
                    {current.exclusive && (
                      <span className="pvChipTag excl">Exclusive</span>
                    )}
                    {current.collection && (
                      <span className="pvChipTag">{current.collection}</span>
                    )}
                    {current.childFriendly && (
                      <span className="pvChipTag ok">
                        <ShieldCheck size={13} /> Child friendly
                      </span>
                    )}
                    {current.noBlood && (
                      <span className="pvChipTag ok">No blood</span>
                    )}
                    {current.orientation && (
                      <span className="pvChipTag">
                        <Smartphone size={13} /> {current.orientation} (
                        {current.width || 1280}×{current.height || 720})
                      </span>
                    )}
                    {current.ageRating && (
                      <span className="pvChipTag">Age {current.ageRating}</span>
                    )}
                    {current.multiplayer && (
                      <span className="pvChipTag">Multiplayer</span>
                    )}
                    {!current.hasIap && (
                      <span className="pvChipTag">No IAP</span>
                    )}
                    {current.rkScore > 0 && (
                      <span className="pvChipTag">
                        Rank score {current.rkScore}
                      </span>
                    )}
                  </div>
                  <p>
                    {current.stage} launch · {current.engine || "HTML5"} ·{" "}
                    {current.devices || "Browser"}
                  </p>
                  <dl>
                    <dt>Developer</dt>
                    <dd>{current.studio}</dd>
                    <dt>Build date</dt>
                    <dd>{current.created.split(" ")[0]}</dd>
                    <dt>Languages</dt>
                    <dd>
                      <Globe size={13} style={{ verticalAlign: "middle" }} />{" "}
                      {(current.languages || "en").toUpperCase()}
                    </dd>
                    <dt>Controls</dt>
                    <dd>
                      {current.controls
                        ? current.controls
                        : current.code === "native1"
                          ? "Tap or click a tile to rotate it."
                          : current.code.startsWith("native")
                            ? "Drag, use WASD or the arrow keys. Press P to pause."
                            : current.controls ||
                              "See the developer’s instructions above."}
                    </dd>
                    {current.credit && (
                      <>
                        <dt>License</dt>
                        <dd>
                          {current.credit.license} · {current.credit.author}{" "}
                          {current.credit.repoUrl && (
                            <a
                              href={current.credit.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Source ↗
                            </a>
                          )}{" "}
                          ·{" "}
                          <button
                            className="inlineLink"
                            onClick={() => go("credits")}
                          >
                            View notice
                          </button>
                        </dd>
                      </>
                    )}
                  </dl>
                </div>
              </>
            )}
          </div>
          {!preview && (
            <div className="rightRail cgRightRail">
              <div className="cgLeadCard">
                <div>
                  <strong>LEADERBOARD</strong>
                  <small>
                    {current.plays} plays · {current.rkScore || 50} rank score
                  </small>
                  <p>Play {current.title} and climb the PlayVolt chart!</p>
                </div>
                <button
                  title="View Most Played"
                  onClick={() => go("Most played")}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              {!data.worlds?.premium &&
                data.worlds?.display !== false &&
                current.stage !== "Basic" && <AdPlacement testNetwork={testNetwork} game={current} />}
              {!data.worlds?.premium &&
                data.worlds?.display !== false &&
                current.stage !== "Basic" && (
                  <div className="pgSkyBox">
                    <div className="pgSkyInner">
                      <span className="pvBadge">300×600 SLOT</span>
                      <strong>Skyscraper Placement</strong>
                      <small>
                        Sticky vertical display slot for sponsor campaigns or ad
                        network tags on public HTTPS deployment.
                      </small>
                      <button onClick={() => go("Publishers")}>
                        Advertiser info →
                      </button>
                    </div>
                    <div className="adCaption">
                      PlayVolt promotion · 300×600 skyscraper slot
                    </div>
                  </div>
                )}
              <PlayNext games={games} current={current} play={play} />
            </div>
          )}
        </div>
      )}
      {embedOpen && current && (
        <EmbedModal
          game={current}
          lang={cat.lang}
          close={() => setEmbedOpen(false)}
        />
      )}
      {reportOpen && current && (
        <ReportModal
          game={current}
          api={api}
          notify={T}
          close={() => setReportOpen(false)}
        />
      )}
      {adBreak && <AdBreakOverlay ad={adBreak} onDone={finishAdBreak} />}
      {msg && (
        <button className="toast" onClick={() => T("")}>
          {msg}
          <X size={16} />
        </button>
      )}
    </>
  );
}
function CreditsPage({ go }) {
  const [items, setItems] = state<any[]>([]);
  useEffect(() => {
    api("credits")
      .then((r) => setItems(r.items || []))
      .catch(() => {});
  }, []);
  return (
    <section className="biz">
      <span className="pvBadge">OPEN SOURCE · MIT / PERMISSIVE LICENSES</span>
      <h2>Game Credits &amp; License Attributions</h2>
      <p>
        All third-party browser games imported from PlayVolt&apos;s picker list
        were audited for permissive commercial-friendly licenses (MIT, BSD,
        Apache-2.0) and non-Godot self-contained HTML5 builds. Trademark-held,
        non-commercial (CC-BY-NC), and unverified provenance entries were
        excluded.
      </p>
      <div className="chips">
        <button onClick={() => go("All Games")}>Back to All Games</button>
        <button onClick={() => go("Home")}>Home</button>
      </div>
      <div className="pvCreditList">
        {items.map((c) => (
          <details key={c.id} className="pvStatCard">
            <summary>
              <b>{c.title}</b> · {c.genre} · {c.license} ·{" "}
              <small>{c.author}</small>
            </summary>
            <p>
              Source: {c.source}{" "}
              {c.repo_url && (
                <>
                  ·{" "}
                  <a
                    href={c.repo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Source repository ↗
                  </a>
                </>
              )}
            </p>
            {c.copyright_notice && (
              <pre className="pvJsonPre">{c.copyright_notice}</pre>
            )}
            <button onClick={() => go("game/" + c.id)}>Play {c.title} →</button>
          </details>
        ))}
        {!items.length && <p>Loading open-source credits…</p>}
      </div>
    </section>
  );
}
function Workspace({
  data,
  owner,
  me,
  settings,
  page,
  mutate,
  busy,
  go,
  T,
  V,
}) {
  const admin = page === "Admin",
    allowed = admin ? owner : !!me;
  const [mode, A] = state(
      admin && data.setup ? "owner" : admin ? "login" : "register",
    ),
    [tab, L] = state(admin ? "Review queue" : "My games"),
    [edit, E] = state<any>(),
    [filter, F] = state("All"),
    [query, Q] = state(""),
    [sdkEngine, setSdkEngine] = state("HTML5 / JS"),
    [uploadStage, setUploadStage] = state("Basic"),
    [buildInfo, setBuildInfo] = state<{ name: string; size: number } | null>(
      null,
    ),
    [coverPreview, setCoverPreview] = state(""),
    [titleDraft, setTitleDraft] = state("");
  const engineSnippets: Record<string, string> = {
    "Poki SDK Adapter": `<script src="./playvolt.js"></script>
<script>
// Zero-change drop-in for Poki-ready HTML5 games (window.PokiSDK)
await PokiSDK.init();
PokiSDK.gameLoadingStart();
// Once assets are loaded (used for C2P tracking):
PokiSDK.gameLoadingFinished();
// When active play starts (never call twice without gameplayStop!):
PokiSDK.gameplayStart();
// On pause / level end / death:
PokiSDK.gameplayStop();
await PokiSDK.commercialBreak(() => muteAudio(false));
// Rewarded video (returns true if player earned reward):
const rewarded = await PokiSDK.rewardedBreak();
if (rewarded) grantRevive();
PokiSDK.happyTime(0.8);
</script>`,
    "Playgama Ad SDK": `<script src="./playvolt.js"></script>
<script>
// Drop-in Playgama Standalone Ad SDK compatible API (v2.1)
await PlayVolt.initialize();
PlayVolt.setPartnerId("your_clid"); // optional attribution
PlayVolt.advertisement.setMinimumDelayBetweenInterstitial(60);

PlayVolt.on("interstitialStateChanged", (state) => {
  // "loading" | "opened" | "closed" | "failed"
  console.log("interstitial:", state);
});
PlayVolt.on("rewardedStateChanged", (state) => {
  // "loading" | "opened" | "rewarded" | "closed" | "failed"
  if (state === "rewarded") grantBonus();
});

// Interstitial vignette (respects min delay)
await PlayVolt.advertisement.showInterstitial({ placement: "level_end" });
// Rewarded video
const res = await PlayVolt.advertisement.showRewarded({ placement: "extra_life" });
// 100%x90 Banner show / hide
await PlayVolt.advertisement.showBanner("bottom");
await PlayVolt.advertisement.hideBanner();
</script>`,
    "HTML5 / JS": `<script src="./playvolt.js"></script>
<script type="module">
await PlayVolt.ready();
const lang = await PlayVolt.getLanguage();
await PlayVolt.gameplay.start(); // call when playable
PlayVolt.on("pause", () => pauseGame());
PlayVolt.on("resume", () => resumeGame());
PlayVolt.on("mute", () => setMuted(true));
PlayVolt.on("unmute", () => setMuted(false));
const ad = await PlayVolt.showAd("rewarded"); // { rewarded: true }
if (ad.rewarded) giveBonusLife();
const save = await PlayVolt.storage.load();
await PlayVolt.storage.save({ level: 2 });
await PlayVolt.personalBest(40);
PlayVolt.happyTime();
</script>`,
    "Construct 3": `// Add playvolt.js in Scripts folder & load in index.html
// On start of layout:
await globalThis.PlayVolt.gameplay.start();
// Pause / resume audio & timescale:
globalThis.PlayVolt.on("pause", () => runtime.timeScale = 0);
globalThis.PlayVolt.on("resume", () => runtime.timeScale = 1);
// Show rewarded ad:
const res = await globalThis.PlayVolt.showAd("rewarded");`,
    "Unity WebGL": `// Add PlayVolt.jslib & call from C# via DllImport("__Internal")
mergeInto(LibraryManager.library, {
  PV_GameplayStart: function() { window.PlayVolt?.gameplay.start(); },
  PV_ShowAd: function() { window.PlayVolt?.showAd("midroll"); },
  PV_SaveScore: function(s) { window.PlayVolt?.personalBest(s); }
});`,
    Phaser: `// Inside your Phaser Scene create():
window.PlayVolt?.gameplay.start();
window.PlayVolt?.on("pause", () => this.scene.pause());
window.PlayVolt?.on("resume", () => this.scene.resume());
window.PlayVolt?.on("mute", () => this.sound.mute = true);
window.PlayVolt?.on("unmute", () => this.sound.mute = false);`,
    GDevelop: `// JavaScript code event at scene start:
window.PlayVolt?.gameplay.start();
// On level win:
window.PlayVolt?.happyTime();
// On game over:
window.PlayVolt?.gameplay.stop();
window.PlayVolt?.showAd("midroll");`,
    "Cocos Creator": `// TypeScript component:
(window as any).PlayVolt?.gameplay.start();
(window as any).PlayVolt?.on("pause", () => director.pause());
(window as any).PlayVolt?.on("resume", () => director.resume());`,
    GameMaker: `// In HTML5 extension JS wrapper:
function pv_start() { window.PlayVolt?.gameplay.start(); }
function pv_ad(type) { return window.PlayVolt?.showAd(type); }
function pv_lang() { return window.PlayVolt?.getLanguage(); }`,
  };
  const { builds, income } = data;
  const unique = builds.filter(
    (b, i) => builds.findIndex((x) => x.id === b.id) === i,
  );
  const total = (list, k) => list.reduce((a, b) => a + b[k], 0);
  const pending = builds.filter((b) => b.status === "Pending");
  function tabTo(t) {
    L(t);
    E(null);
    T("");
  }
  function fields(b?: any) {
    return (
      <>
        <label>
          Game title{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
          <input
            name="title"
            required
            maxLength={60}
            placeholder="e.g. Cosmic Runner"
            value={b ? undefined : titleDraft}
            defaultValue={b?.title}
            onChange={b ? undefined : (e) => setTitleDraft(e.target.value)}
          />
        </label>
        <label>
          Category{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
          <select name="genre" required defaultValue={b?.genre || "Arcade"}>
            {genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Short description{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
          <textarea
            name="details"
            required
            maxLength={600}
            placeholder="Explain the goal and what makes your game fun in 1–2 sentences."
            defaultValue={b?.details}
          />
        </label>
      </>
    );
  }
  const values = (e) => {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget));
  };
  const guide = (
    <div className="panel guide">
      <h3>
        <BookOpen />
        How to publish
      </h3>
      <ol>
        <li>
          Export your browser game as a single HTML file or a ZIP with{" "}
          <b>index.html</b> at the root. Use relative paths and bundle all
          scripts, fonts, audio and images.
        </li>
        <li>
          Basic testing reaches 20% of browsers plus anyone with your link,
          without ads. Submit up to 50 MB. After {settings.days} days,{" "}
          {settings.players} browsers and {settings.score}/20, upload a full
          build for owner QA. Full limit 250 MB, up to 1,500 files, initial
          download up to 50 MB (aim for 20 MB on mobile). Limits include
          unpacked size. Use a landscape PNG, JPEG or WebP cover under 1 MB.
        </li>
        <li>
          Choose Upload, add controls and confirm publishing rights. Submit for
          review, then use Test build to verify keyboard and touch input.
        </li>
        <li>
          Follow review notes in My games. Send updates from the existing game
          to keep its link and play count.
        </li>
      </ol>
      <p>
        Games run in a sandbox without external network access, cookies or local
        storage. Use a self-contained build. No ad scripts or tracking pixels.
      </p>
      <details>
        <summary>SDK v2.2 · PokiSDK, Playgama &amp; multi-engine hooks</summary>
        <p>
          Bundle{" "}
          <a download href="/playvolt.js">
            playvolt.js ↓
          </a>{" "}
          beside index.html. Supports lifecycle events (<code>start</code>,{" "}
          <code>stop</code>, <code>pause</code>, <code>resume</code>),{" "}
          <code>mute</code>/<code>unmute</code>, simulated sponsor/rewarded ad
          breaks (<code>showAd</code>), locale detection (
          <code>getLanguage</code>), cloud-style browser saves (32,000 JSON
          chars), and personal best scores.
        </p>
        <div className="engineTabs">
          {Object.keys(engineSnippets).map((eng) => (
            <button
              type="button"
              key={eng}
              aria-pressed={sdkEngine === eng}
              onClick={() => setSdkEngine(eng)}
            >
              {eng}
            </button>
          ))}
        </div>
        <pre>{engineSnippets[sdkEngine]}</pre>
      </details>
      <br />
      <a href="/starter.html" download>
        Download starter HTML ↓
      </a>
    </div>
  );
  const benefits = (
    <div className="panel">
      <h3>
        <Coins />
        Direct vs. Platform Revenue Split
      </h3>
      <p>
        Free hosting for approved builds, a shareable game page, play counts,
        private testing, PlayVolt Inspector QA, and owner feedback.
      </p>
      <div className="pvSplitRow">
        <div className="pvSplitBox">
          <small>Direct Traffic (your links / community)</small>
          <strong>100%</strong>
          <small>Studio keeps all direct traffic ad revenue</small>
        </div>
        <div className="pvSplitBox">
          <small>Platform Traffic (PlayVolt discovery)</small>
          <strong>{settings.share}%</strong>
          <small>
            Poki benchmark is 50/50 · Admin setting: {settings.share}/
            {100 - settings.share}
          </small>
        </div>
        <div className="pvSplitBox">
          <small>Per ₹1,000 platform receipt</small>
          <strong>{money(1000 * settings.share)}</strong>
          <small>Rate at receipt entry is locked in ledger</small>
        </div>
      </div>
      <p style={{ marginTop: 10 }}>
        Earnings depend on verified sponsorships &amp; ads. Payouts are arranged
        manually. Open <b>Publishers → Revenue Split</b> for the interactive
        monthly revenue calculator.
      </p>
    </div>
  );
  const logout = (
    <button onClick={() => mutate("logout", {}, "Signed out")}>
      <LogOut size={16} />
      Sign out
    </button>
  );
  return (
    <div className="workspace">
      <div className="heading">
        <div>
          <strong>
            {admin ? "OWNER WORKSPACE" : "PLAYVOLT FOR DEVELOPERS"}
          </strong>
          <h2>
            {admin ? "Admin console" : me ? me.studio : "Publish your game"}
          </h2>
        </div>
        {me && logout}
      </div>
      {!allowed ? (
        me ? (
          <div className="panel">
            Owner access required. Sign out to use an owner account.
          </div>
        ) : (
          <div className="split">
            <div>
              <form
                className="panel"
                onSubmit={(e) =>
                  mutate("account", { ...values(e), mode }, "Signed in")
                }
              >
                <h3>
                  {mode === "owner"
                    ? "Set up owner account"
                    : mode === "login"
                      ? "Sign in"
                      : "Create developer account"}
                </h3>
                {mode === "owner" && (
                  <label>
                    One-time owner key <span className="req">*</span>
                    <input required name="key" type="password" />
                    <small>
                      Open ~/.playvolt/owner-key.txt on the server. This key is
                      removed after setup.
                    </small>
                  </label>
                )}
                {mode !== "login" && (
                  <label>
                    Studio name <span className="req">*</span>
                    <input name="studio" required maxLength={48} />
                  </label>
                )}
                <label>
                  Email <span className="req">*</span>
                  <input
                    required
                    type="email"
                    name="email"
                    autoComplete="email"
                  />
                </label>
                <label>
                  Password <span className="req">*</span>
                  <input
                    type="password"
                    required
                    minLength={10}
                    placeholder="At least 10 characters"
                    name="password"
                  />
                </label>
                <button disabled={busy} className="primary">
                  {mode === "login"
                    ? "Sign in"
                    : mode === "owner"
                      ? "Create owner account"
                      : "Create account"}
                </button>
                {(!admin || data.setup) && (
                  <button
                    type="button"
                    onClick={() =>
                      A(
                        mode === "login"
                          ? admin
                            ? "owner"
                            : "register"
                          : "login",
                      )
                    }
                  >
                    {mode === "login"
                      ? "Create account"
                      : "Already registered? Sign in"}
                  </button>
                )}
              </form>
            </div>
            <div>
              {admin ? (
                <div className="panel">
                  <h3>
                    <Shield />
                    Owner access
                  </h3>
                  <p>
                    Test submissions, publish or roll back releases, feature
                    games, manage sponsorships and record revenue.
                  </p>
                </div>
              ) : (
                <>
                  {benefits}
                  {guide}
                </>
              )}
            </div>
          </div>
        )
      ) : (
        <>
          {admin && (
            <div style={{display:"flex",gap:14,flexWrap:"wrap"}}>
            <a className="primary" href="/admin/ads">PlayVolt Ads Manager</a>
            <button className="primary" onClick={() => go("store")}>
              Rewards & advertising dashboard
            </button></div>
          )}
          {admin && data.requests?.length > 0 && (
            <section className="biz">
              <h2>Publisher requests</h2>
              <Requests {...{ data, mutate, busy, admin }} />
            </section>
          )}
          <div className="stats">
            {[
              [
                admin ? "Pending review" : "Games",
                admin ? pending.length : unique.length,
              ],
              ["Plays", total(unique, "plays")],
              [
                admin ? "Gross receipts" : "Your share",
                money(total(income, admin ? "gross" : "earned")),
              ],
            ].map(([a, b]) => (
              <div key={a}>
                {a}
                <strong>{b}</strong>
              </div>
            ))}
          </div>
          <div className="tabs">
            {(admin
              ? [
                  "Review queue",
                  "All builds",
                  "Reports & Affiliates",
                  "Monetization",
                  "Settings",
                  "Developers",
                  "Upload",
                ]
              : ["My games", "Upload", "Revenue", "Upload guide"]
            ).map((t) => (
              <button
                key={t}
                className={tab === t ? "chosen" : ""}
                onClick={() => tabTo(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "Upload guide" ? (
            <>
              {guide}
              {benefits}
            </>
          ) : tab === "Upload" ? (
            <div className="split">
              {!settings.uploads && !owner ? (
                <p>Uploads are paused.</p>
              ) : (
                <form
                  className="panel"
                  onSubmit={async (e) => {
                    const v = values(e),
                      file = v.build as File,
                      cover = v.cover as File;
                    const maxBuild = v.stage === "Full" ? 250000000 : 50000000;
                    if (!file || !file.size)
                      return T("Please select a game build (.html or .zip).");
                    if (file.size > maxBuild)
                      return T(
                        `Game build is ${(file.size / 1024 / 1024).toFixed(1)} MB — max is ${v.stage === "Full" ? "250" : "50"} MB.`,
                      );
                    if (cover?.size > 20000000)
                      return T(
                        "Cover image is too large (max 20 MB before compression).",
                      );
                    try {
                      if (file.name.toLowerCase().endsWith(".zip")) {
                        const { unzipSync } = await import("fflate");
                        let godot = false;
                        unzipSync(new Uint8Array(await file.arrayBuffer()), {
                          filter: (f) => {
                            if (/\.(pck|godot)$/i.test(f.name)) godot = true;
                            return false;
                          },
                        });
                        if (godot)
                          return T(
                            "Godot builds are not accepted on PlayVolt.",
                          );
                      }
                      const payload = new FormData();
                      for (const k of [
                        "build",
                        "portrait",
                        "square",
                        "wideVideo",
                        "tallVideo",
                      ])
                        if (v[k] instanceof File && (v[k] as File).size)
                          payload.append(k, v[k] as File);
                      const coverData = cover?.size
                        ? await compressCover(cover)
                        : edit?.cover;
                      payload.append(
                        "meta",
                        JSON.stringify({
                          ...v,
                          childFriendly: !!v.childFriendly,
                          noBlood: !!v.noBlood,
                          multiplayer: !!v.multiplayer,
                          hasIap: !!v.hasIap,
                          id: edit?.id,
                          cover: coverData,
                          zip: file.name.toLowerCase().endsWith(".zip"),
                        }),
                      );
                      const done = await mutate(
                        "upload",
                        payload,
                        "Submitted for review",
                      );
                      if (done) {
                        L(admin ? "Review queue" : "My games");
                        E(null);
                        F("All");
                        Q("");
                      }
                    } catch {
                      T("Cannot read upload");
                    }
                  }}
                >
                  <div className="pvUploadHead">
                    <h3>
                      <Upload />
                      {edit ? "Update " + edit.title : "Submit a new game"}
                    </h3>
                    <span className="reqLegend">
                      <span className="req">*</span> Required fields
                    </span>
                  </div>

                  <div className="pvFormSection">
                    <div className="pvStepTag">1 · Files</div>
                    <div className="metaGrid">
                      <label className={buildInfo ? "pvDrop filled" : "pvDrop"}>
                        <strong>
                          Game build (.html or .zip){" "}
                          <span className="req">*</span>
                        </strong>
                        <small>
                          {buildInfo
                            ? `✓ ${buildInfo.name} (${(buildInfo.size / 1024 / 1024).toFixed(2)} MB)`
                            : uploadStage === "Full"
                              ? "Max 250 MB · index.html at ZIP root"
                              : "Max 50 MB · single HTML or ZIP"}
                        </small>
                        <input
                          name="build"
                          type="file"
                          accept=".html,.zip"
                          required
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setBuildInfo({ name: f.name, size: f.size });
                              if (!edit && !titleDraft) {
                                const nice = f.name
                                  .replace(/\.(html|zip)$/i, "")
                                  .replace(/[-_]+/g, " ")
                                  .replace(/\b\w/g, (c) => c.toUpperCase())
                                  .slice(0, 60);
                                setTitleDraft(nice);
                              }
                            } else {
                              setBuildInfo(null);
                            }
                          }}
                        />
                      </label>
                      <label
                        className={
                          coverPreview || edit?.cover
                            ? "pvDrop filled"
                            : "pvDrop"
                        }
                      >
                        <strong>
                          Landscape cover{" "}
                          {!edit && <span className="req">*</span>}
                        </strong>
                        <small>
                          {edit && !coverPreview
                            ? "Optional for updates (keeps current cover)"
                            : "PNG / JPG / WebP · landscape · auto-compressed up to 20 MB"}
                        </small>
                        {(coverPreview || edit?.cover) && (
                          <img
                            className="pvCoverThumb"
                            src={coverPreview || edit.cover}
                            alt="Cover preview"
                          />
                        )}
                        <input
                          type="file"
                          name="cover"
                          accept="image/jpeg,image/webp,image/png"
                          required={!edit}
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              try {
                                setCoverPreview(await compressCover(f));
                              } catch {
                                setCoverPreview("");
                              }
                            } else setCoverPreview("");
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pvFormSection">
                    <div className="pvStepTag">2 · Game info</div>
                    {fields(edit)}
                    <div className="metaGrid">
                      <label>
                        Supported devices <span className="req">*</span>
                        <select
                          name="devices"
                          required
                          defaultValue={
                            edit?.devices || "Desktop, tablet and phone"
                          }
                        >
                          <option>Desktop, tablet and phone</option>
                          <option>Desktop only</option>
                          <option>Mobile &amp; tablet</option>
                        </select>
                      </label>
                      <label>
                        Engine <span className="req">*</span>
                        <select
                          name="engine"
                          required
                          defaultValue={edit?.engine || "HTML5"}
                        >
                          {["HTML5", "Unity WebGL", "Phaser", "Other"].map(
                            (x) => (
                              <option key={x}>{x}</option>
                            ),
                          )}
                        </select>
                      </label>
                    </div>
                    <label>
                      Controls <span className="req">*</span>
                      <input
                        name="controls"
                        required
                        defaultValue={edit?.controls}
                        placeholder="e.g. Arrow keys / WASD to move, Space to jump, tap on mobile"
                      />
                    </label>
                  </div>

                  <div className="pvFormSection">
                    <div className="pvStepTag">3 · Launch &amp; options</div>
                    <label>
                      Launch stage <span className="req">*</span>
                      <select
                        name="stage"
                        required
                        value={edit?.stage === "Full" ? "Full" : uploadStage}
                        onChange={(e) => setUploadStage(e.target.value)}
                      >
                        <option value="Basic">
                          Basic (Quick upload · no extra videos required)
                        </option>
                        {(edit?.stats?.eligible || edit?.stage === "Full") && (
                          <option value="Full">
                            Full (Includes SDK v2, covers &amp; videos)
                          </option>
                        )}
                      </select>
                    </label>

                    <details className="pvOptBox">
                      <summary>
                        Optional details (orientation, age rating, tags, safety)
                      </summary>
                      <div className="metaGrid">
                        <label>
                          Orientation
                          <select
                            name="orientation"
                            defaultValue={edit?.orientation || "Landscape"}
                          >
                            <option>Landscape</option>
                            <option>Portrait</option>
                            <option>Both</option>
                          </select>
                        </label>
                        <label>
                          Age rating
                          <select
                            name="ageRating"
                            defaultValue={edit?.ageRating || "Everyone"}
                          >
                            <option>Everyone</option>
                            <option>7+</option>
                            <option>12+</option>
                          </select>
                        </label>
                        <label>
                          Languages (comma-separated codes)
                          <input
                            name="languages"
                            defaultValue={edit?.languages || "en"}
                            placeholder="en,es,fr,de,hi,pt,it"
                          />
                        </label>
                        <label>
                          Extra tags (comma-separated)
                          <input
                            name="extraTags"
                            defaultValue={edit?.extraTags || ""}
                            placeholder="Match 3, Arcade, Casual"
                          />
                        </label>
                      </div>
                      <div className="chips">
                        <label className="pvCheck">
                          <input
                            type="checkbox"
                            name="childFriendly"
                            defaultChecked={edit ? !!edit.childFriendly : true}
                          />
                          Child friendly
                        </label>
                        <label className="pvCheck">
                          <input
                            type="checkbox"
                            name="noBlood"
                            defaultChecked={edit ? !!edit.noBlood : true}
                          />
                          No blood
                        </label>
                        <label className="pvCheck">
                          <input
                            type="checkbox"
                            name="multiplayer"
                            defaultChecked={!!edit?.multiplayer}
                          />
                          Multiplayer
                        </label>
                        <label className="pvCheck">
                          <input
                            type="checkbox"
                            name="hasIap"
                            defaultChecked={!!edit?.hasIap}
                          />
                          In-game purchases
                        </label>
                      </div>
                    </details>

                    {(uploadStage === "Full" || edit?.stage === "Full") && (
                      <div className="pvFullBox">
                        <label>
                          Initial download in MB <span className="req">*</span>
                          <input
                            name="initial"
                            type="number"
                            min="0.001"
                            step="any"
                            max="50"
                            required
                            placeholder="e.g. 12.5"
                          />
                        </label>
                        <small>
                          Full launch requires SDK v2.0, all covers, and two
                          silent 15–20s MP4 preview videos under 50 MB each.
                        </small>
                        <div className="metaGrid">
                          {["portrait", "square", "wideVideo", "tallVideo"].map(
                            (n, i) => (
                              <label key={n}>
                                {
                                  [
                                    "Portrait cover",
                                    "Square cover",
                                    "Landscape preview MP4",
                                    "Portrait preview MP4",
                                  ][i]
                                }{" "}
                                <span className="req">*</span>
                                <input
                                  name={n}
                                  type="file"
                                  required
                                  accept={
                                    i < 2
                                      ? "image/png,image/jpeg,image/webp"
                                      : "video/mp4"
                                  }
                                />
                              </label>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="pvCheck pvRights">
                    <input type="checkbox" name="rights" required />
                    <span>
                      I have the rights to publish this game and its assets.{" "}
                      <span className="req">*</span>
                    </span>
                  </label>
                  <button disabled={busy} className="primary pvSubmitBtn">
                    {busy ? "Uploading…" : "Submit for review"}
                  </button>
                </form>
              )}
              {guide}
            </div>
          ) : tab === "Settings" ? (
            <form
              className="panel"
              onSubmit={(e) => {
                let v = values(e);
                mutate("settings", { ...v, share: Number(v.share) });
              }}
            >
              <h3>Platform settings</h3>
              {["days", "players", "score"].map((k, i) => (
                <label key={k}>
                  {
                    [
                      "Minimum testing days",
                      "Minimum unique browsers",
                      "Minimum score / 20",
                    ][i]
                  }
                  <input
                    type="number"
                    required
                    name={k}
                    min="0"
                    defaultValue={settings[k]}
                  />
                </label>
              ))}
              <label>
                Developer share (%) for future receipts
                <input
                  name="share"
                  type="number"
                  min="0"
                  max="100"
                  required
                  defaultValue={settings.share}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  name="ads"
                  defaultChecked={!!settings.ads}
                />
                Show sponsor ads beside and below games in place of PlayVolt
                promotions
              </label>
              <label>
                <input
                  type="checkbox"
                  name="uploads"
                  defaultChecked={!!settings.uploads}
                />
                Accept developer submissions and updates
              </label>
              <button className="primary" disabled={busy}>
                Save settings
              </button>
            </form>
          ) : tab === "Developers" ? (
            <div className="panel">
              <h3>
                <Users />
                {data.developers.length} developer accounts
              </h3>
              {data.developers.map((d) => (
                <p key={d.id}>
                  {d.studio} · {d.email} ·{" "}
                  {unique.filter((g) => g.uid === d.id).length} games
                </p>
              ))}
            </div>
          ) : tab === "Reports & Affiliates" && admin ? (
            <>
              <div className="panel">
                <h3>
                  <Flag /> Player &amp; Safety Reports (
                  {data.reports?.length || 0})
                </h3>
                {!data.reports?.length && <p>No reports submitted yet.</p>}
                {data.reports?.map((r) => (
                  <div className="pvStatCard" key={r.id}>
                    <strong>
                      #{r.id} · {r.title || "Game #" + r.gid} · {r.reason} ·{" "}
                      <span>{r.status}</span>
                    </strong>
                    <small>
                      {r.created} · {r.studio || "Anonymous"}
                    </small>
                    <p>{r.details}</p>
                    {r.status === "Open" && (
                      <div className="chips">
                        <button
                          className="primary"
                          onClick={() =>
                            mutate("report/resolve", {
                              id: r.id,
                              status: "Resolved",
                            })
                          }
                        >
                          Mark resolved
                        </button>
                        <button
                          onClick={() =>
                            mutate("report/resolve", {
                              id: r.id,
                              status: "Dismissed",
                            })
                          }
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="panel">
                <h3>
                  <Globe /> Affiliates ({data.affiliates?.length || 0}) &amp;
                  White-Label Portals ({data.whitelabels?.length || 0})
                </h3>
                {!data.affiliates?.length && <p>No affiliate sites yet.</p>}
                {data.affiliates?.map((a) => (
                  <p key={a.sid}>
                    <b>{a.site_name}</b> (<code>{a.sid}</code>) · {a.domain} ·{" "}
                    {a.traffic} · {a.views} feed views · {a.clicks} clicks ·{" "}
                    {a.plays} embed plays
                  </p>
                ))}
                {data.whitelabels?.map((w) => (
                  <p key={w.slug}>
                    Portal: <b>{w.name}</b> (<code>#portal/{w.slug}</code>) ·{" "}
                    {w.locale?.toUpperCase()}{" "}
                    {w.child_only ? "· Child friendly" : ""}
                  </p>
                ))}
              </div>
            </>
          ) : ["Revenue", "Monetization"].includes(tab) ? (
            <>
              {admin ? (
                <form
                  className="panel"
                  onSubmit={async (e) => {
                    let form = e.currentTarget,
                      v = values(e);
                    if (
                      confirm("Record this received payment permanently?") &&
                      (await mutate(
                        "income",
                        {
                          id: Number(v.game),
                          gross: Math.round(Number(v.amount) * 100),
                          reference: v.reference,
                          traffic: v.traffic,
                        },
                        "Receipt recorded",
                      ))
                    )
                      form.reset();
                  }}
                >
                  <h3>Record sponsor payment</h3>
                  <p>
                    Sponsor links are {settings.ads ? "enabled" : "disabled"}.
                    Set a sponsor in All builds → Manage. Change the{" "}
                    {settings.share}% developer share in Settings. House games
                    retain the full payment.
                  </p>
                  <label>
                    Game
                    <select name="game">
                      {unique.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title} · {g.studio}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Amount received (₹)
                    <input
                      name="amount"
                      type="number"
                      step=".01"
                      min=".01"
                      required
                    />
                  </label>
                  <label>
                    Verified traffic source
                    <select name="traffic" required defaultValue="">
                      <option value="" disabled>Select from settlement report</option>
                      <option value="platform">Platform · {settings.share}% to studio</option>
                      <option value="direct">Direct · 100% to studio</option>
                    </select>
                  </label>
                  <label>
                    Receipt reference · visible to studio
                    <input name="reference" required maxLength={100} />
                  </label>
                  <button className="primary" disabled={busy}>
                    Record payment
                  </button>
                </form>
              ) : (
                benefits
              )}
              <div className="panel">
                <h3>Revenue ledger</h3>
                {!income.length && <p>No receipts recorded yet.</p>}
                {income.map((i) => (
                  <p key={i.id}>
                    {i.created} UTC ·{" "}
                    {unique.find((g) => g.id === i.gid)?.title} · {i.reference}{" "}
                    · {i.traffic} · {i.uid ? i.share : 0}% · Gross {money(i.gross)} · Studio {money(i.earned)}{" "}
                    {i.earned > 0 &&
                      (i.paid ? (
                        " · Paid " + i.paid
                      ) : admin ? (
                        <button
                          onClick={() => {
                            const ref = prompt("Completed transfer reference");
                            if (ref) mutate("paid", { receipt: i.id, ref });
                          }}
                        >
                          Mark paid
                        </button>
                      ) : (
                        " · Awaiting payment"
                      ))}{" "}
                    {admin && " · Platform " + money(i.gross - i.earned)}
                  </p>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="tools">
                <input
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                  placeholder="Find a title or studio"
                />
                {tab !== "Review queue" && (
                  <select value={filter} onChange={(e) => F(e.target.value)}>
                    {[
                      "All",
                      "Pending",
                      "Live",
                      "Changes requested",
                      "Hidden",
                      "Archived",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
              {!(tab === "Review queue" ? pending : builds).length && (
                <div className="panel">
                  {admin
                    ? "Queue clear. Open All builds to manage published games."
                    : "No submissions yet. Open Upload to submit your first game."}
                </div>
              )}
              {(tab === "Review queue" ? pending : builds)
                .filter(
                  (g) =>
                    (tab === "Review queue" ||
                      filter === "All" ||
                      filter === g.status) &&
                    (g.title + " " + g.studio)
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                )
                .map((b) => {
                  const act = (action, note = "") =>
                    mutate(
                      "review",
                      { action, id: b.id, version: b.version, note },
                      "Review saved",
                    );
                  return (
                    <div className="panel" key={b.version}>
                      <div className="build">
                        <img loading="lazy" src={b.cover} />
                        <div>
                          <strong>
                            {b.status} · Build #{b.version}
                          </strong>
                          <h3>{b.title}</h3>
                          <small>
                            {b.studio} · {b.genre} · {b.plays} plays
                          </small>
                        </div>
                      </div>
                      <p>{b.details}</p>
                      <Metrics {...{ b, settings, admin, act }} />
                      {b.status === "Live" && (
                        <a href={"#game/" + b.id}>Open test link ↗</a>
                      )}
                      {b.note && (
                        <p className="note">Review notes · {b.note}</p>
                      )}
                      <div className="row">
                        <button onClick={() => V(b)}>
                          <Play size={16} />
                          Test build
                        </button>
                        <button
                          onClick={() => {
                            E(b);
                            L("Upload");
                          }}
                        >
                          Upload update
                        </button>
                        {admin && (
                          <>
                            <button
                              onClick={() =>
                                E(edit?.version === b.version ? null : b)
                              }
                            >
                              Manage
                            </button>
                            {b.status === "Live" ? (
                              <button onClick={() => act("hide")}>
                                Unpublish
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => {
                                    let note = prompt(
                                      "Explain what the developer should change",
                                    );
                                    if (note) act("return", note);
                                  }}
                                >
                                  Request changes
                                </button>
                                <button
                                  className="primary"
                                  disabled={b.engine === "Godot"}
                                  onClick={() => act("publish")}
                                >
                                  <Check size={16} />
                                  {b.status === "Archived"
                                    ? "Restore"
                                    : "Publish"}
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      {admin && edit?.version === b.version && (
                        <form
                          onSubmit={(e) => {
                            const v = values(e);
                            mutate("edit", {
                              ...v,
                              featured: !!v.featured,
                              childFriendly: !!v.childFriendly,
                              noBlood: !!v.noBlood,
                              exclusive: !!v.exclusive,
                              multiplayer: !!v.multiplayer,
                              hasIap: !!v.hasIap,
                              id: b.id,
                              version: b.version,
                            });
                          }}
                        >
                          {fields(b)}
                          <label>
                            <input
                              type="checkbox"
                              name="featured"
                              defaultChecked={!!b.featured}
                            />
                            Feature on homepage
                          </label>
                          <div className="metaGrid">
                            <label>
                              Collection badge
                              <select
                                name="collection"
                                defaultValue={b.collection || ""}
                              >
                                <option value="">None</option>
                                <option>Top performer</option>
                                <option>Best new</option>
                                <option>Hidden gem</option>
                                <option>Cannot stop playing</option>
                                <option>Exclusive</option>
                                <option>Staff pick</option>
                              </select>
                            </label>
                            <label>
                              Orientation
                              <select
                                name="orientation"
                                defaultValue={b.orientation || "Landscape"}
                              >
                                <option>Landscape</option>
                                <option>Portrait</option>
                                <option>Both</option>
                              </select>
                            </label>
                            <label>
                              Age rating
                              <select
                                name="ageRating"
                                defaultValue={b.ageRating || "Everyone"}
                              >
                                <option>Everyone</option>
                                <option>7+</option>
                                <option>12+</option>
                              </select>
                            </label>
                            <label>
                              Languages
                              <input
                                name="languages"
                                defaultValue={b.languages || "en"}
                              />
                            </label>
                            <label>
                              Extra tags
                              <input
                                name="extraTags"
                                defaultValue={b.extraTags || ""}
                              />
                            </label>
                          </div>
                          <div className="chips">
                            <label className="pvCheck">
                              <input
                                type="checkbox"
                                name="childFriendly"
                                defaultChecked={!!b.childFriendly}
                              />
                              Child friendly
                            </label>
                            <label className="pvCheck">
                              <input
                                type="checkbox"
                                name="noBlood"
                                defaultChecked={!!b.noBlood}
                              />
                              No blood
                            </label>
                            <label className="pvCheck">
                              <input
                                type="checkbox"
                                name="exclusive"
                                defaultChecked={!!b.exclusive}
                              />
                              Exclusive
                            </label>
                            <label className="pvCheck">
                              <input
                                type="checkbox"
                                name="multiplayer"
                                defaultChecked={!!b.multiplayer}
                              />
                              Multiplayer
                            </label>
                            <label className="pvCheck">
                              <input
                                type="checkbox"
                                name="hasIap"
                                defaultChecked={!!b.hasIap}
                              />
                              In-game purchases
                            </label>
                          </div>
                          <label>
                            Sponsor name
                            <input
                              name="sponsor"
                              defaultValue={b.sponsor}
                              maxLength={80}
                            />
                          </label>
                          <label>
                            Sponsor destination
                            <input
                              name="url"
                              type="url"
                              placeholder="https://"
                              defaultValue={b.url}
                            />
                          </label>
                          <button disabled={busy} className="primary">
                            Save changes
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
            </>
          )}
        </>
      )}
    </div>
  );
}
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err?.message || "Unexpected error" };
  }
  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            maxWidth: 560,
            margin: "80px auto",
            textAlign: "center",
            padding: 24,
          }}
        >
          <h1>PlayVolt hit an unexpected hiccup</h1>
          <p style={{ color: "#b6c2dd" }}>{this.state.message}</p>
          <button
            className="primary"
            onClick={() => {
              location.hash = "home";
              location.reload();
            }}
          >
            Reload PlayVolt
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
if (
  import.meta.env.DEV &&
  location.port === "5173" &&
  ["localhost", "127.0.0.1"].includes(location.hostname)
)
  location.replace("http://" + location.hostname + ":5174/" + location.hash);
else
  createRoot(document.getElementById("root")!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );

