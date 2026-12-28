import React, { useMemo, useState } from "react";
import {
  Pencil,
  Lock,
  Globe,
  Share2,
  X,
  ChevronRight,
  BarChart3,
  Gift,
  Coins,
  Copy,
  Check,
  Play,
  Trophy,
  Sparkles,
} from "lucide-react";
import "./profile.css";

const COLLECTIBLES = [
  ["Soccer Ball", "⚽"],
  ["Moonshot", "🚀"],
  ["Wild Bloom", "🌸"],
  ["Fire Drake", "🐉"],
  ["Polar Peak", "🏔️"],
  ["Treasure Cove", "🏴‍☠️"],
  ["Storm Rider", "⚡"],
  ["Midnight Castle", "🏰"],
  ["Solar Crown", "👑"],
  ["Deep Orbit", "🪐"],
  ["Prism Heart", "💎"],
] as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function readJson(k: string, fallback: any) {
  try {
    return JSON.parse(localStorage.getItem(k) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function initialsOf(name: string) {
  const parts = String(name || "PV").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "P") + (parts[1]?.[0] || parts[0]?.[1] || "V")).toUpperCase();
}

function computeStreaks(daysSet: Set<string>) {
  if (!daysSet.size) return { longest: 0, current: 0 };
  const sorted = [...daysSet].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1] + "T00:00:00Z").getTime();
    const cur = new Date(sorted[i] + "T00:00:00Z").getTime();
    if (Math.round((cur - prev) / 86400000) === 1) {
      run++;
      if (run > longest) longest = run;
    } else if (cur !== prev) {
      run = 1;
    }
  }
  let current = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const key = d.toISOString().slice(0, 10);
    if (daysSet.has(key)) {
      current++;
      d.setUTCDate(d.getUTCDate() - 1);
    } else if (i === 0) {
      d.setUTCDate(d.getUTCDate() - 1);
    } else {
      break;
    }
  }
  return { longest, current };
}

export function Profile({
  me,
  wallet,
  games,
  fav,
  recent,
  income,
  play,
  go,
  toast,
}: {
  me: any;
  wallet: any;
  games: any[];
  fav: number[];
  recent: number[];
  income: any[];
  play: (g: any) => void;
  go: (r: string) => void;
  toast: (m: string) => void;
}) {
  const defaultName = me?.studio || "PlayVolt Player";
  const defaultHandle = me?.email
    ? "@" + me.email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "")
    : "@playvolt_guest";

  const [prefs, setPrefs] = useState(() =>
    readJson("pvProfilePrefs", {
      name: "",
      handle: "",
      bio: "",
      isPrivate: true,
      showcaseId: 0,
      hideShareTip: false,
    }),
  );
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [heatMode, setHeatMode] = useState<"daily" | "weekly" | "cumulative">("daily");
  const [copiedRef, setCopiedRef] = useState(false);

  const savePrefs = (next: any) => {
    setPrefs(next);
    try {
      localStorage.setItem("pvProfilePrefs", JSON.stringify(next));
    } catch {}
  };

  const displayName = prefs.name || defaultName;
  const displayHandle = prefs.handle || defaultHandle;
  const activity = readJson("pvProfileActivity", { byType: {}, byDay: {} });

  // Build day counts map (combining local activity log + backend wallet.days)
  const dayCounts = useMemo(() => {
    const map: Record<string, number> = { ...(activity.byDay || {}) };
    const today = new Date().toISOString().slice(0, 10);
    if (Array.isArray(wallet?.days)) {
      for (const d of wallet.days) {
        if (typeof d === "string") map[d] = Math.max(map[d] || 0, 2);
      }
    }
    if ((recent?.length || 0) > 0 && !Object.keys(map).length) {
      map[today] = recent.length;
    }
    return map;
  }, [activity.byDay, wallet?.days, recent]);

  const streaks = useMemo(
    () => computeStreaks(new Set(Object.keys(dayCounts).filter((k) => dayCounts[k] > 0))),
    [dayCounts],
  );

  // 52 weeks x 7 days matrix ending today
  const cells = useMemo(() => {
    const totalDays = 52 * 7;
    const end = new Date();
    const raw: { day: string; val: number }[] = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const dt = new Date(end);
      dt.setUTCDate(end.getUTCDate() - i);
      const key = dt.toISOString().slice(0, 10);
      raw.push({ day: key, val: Number(dayCounts[key] || 0) });
    }
    if (heatMode === "weekly") {
      const wk: Record<number, number> = {};
      raw.forEach((c, idx) => {
        const w = Math.floor(idx / 7);
        wk[w] = (wk[w] || 0) + c.val;
      });
      return raw.map((c, idx) => ({ ...c, val: wk[Math.floor(idx / 7)] || 0 }));
    }
    if (heatMode === "cumulative") {
      let sum = 0;
      return raw.map((c) => {
        sum += c.val;
        return { ...c, val: sum };
      });
    }
    return raw;
  }, [dayCounts, heatMode]);

  const maxVal = Math.max(1, ...cells.map((c) => c.val));
  const levelOf = (v: number) => {
    if (v <= 0) return "";
    const ratio = v / maxVal;
    if (heatMode === "cumulative") {
      return ratio > 0.75 ? "l4" : ratio > 0.45 ? "l3" : ratio > 0.2 ? "l2" : "l1";
    }
    if (v >= 8 || ratio > 0.75) return "l4";
    if (v >= 4 || ratio > 0.5) return "l3";
    if (v >= 2 || ratio > 0.25) return "l2";
    return "l1";
  };

  // Analytics: What type we mostly viewed + top genres
  const typeBreakdown = useMemo(() => {
    const counts: Record<string, number> = { ...(activity.byType || {}) };
    if (!counts.Games && recent.length) counts.Games = recent.length;
    const entries = Object.entries(counts)
      .filter(([, n]) => Number(n) > 0)
      .sort((a, b) => Number(b[1]) - Number(a[1]));
    const sum = entries.reduce((s, [, n]) => s + Number(n), 0) || 1;
    return entries.map(([label, n]) => ({
      label,
      count: Number(n),
      pct: Math.round((Number(n) / sum) * 100),
    }));
  }, [activity.byType, recent.length]);

  const genreBreakdown = useMemo(() => {
    const byId = new Map(games.map((g) => [g.id, g]));
    const counts: Record<string, number> = {};
    for (const id of [...recent, ...fav]) {
      const g = byId.get(id);
      if (g?.genre) counts[g.genre] = (counts[g.genre] || 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const sum = entries.reduce((s, [, n]) => s + n, 0) || 1;
    return entries.map(([label, n]) => ({
      label,
      count: n,
      pct: Math.round((n / sum) * 100),
    }));
  }, [games, recent, fav]);

  const showcaseGame = useMemo(() => {
    if (prefs.showcaseId) return games.find((g) => g.id === prefs.showcaseId) || null;
    return null;
  }, [games, prefs.showcaseId]);

  const sampleThumbs = useMemo(() => {
    const pool = [...recent, ...fav].map((id) => games.find((g) => g.id === id)).filter(Boolean);
    return (pool.length >= 3 ? pool : games).slice(0, 3);
  }, [games, recent, fav]);

  const recentGames = useMemo(
    () => recent.map((id) => games.find((g) => g.id === id)).filter(Boolean).slice(0, 8),
    [recent, games],
  );

  const earnedPixels = Number(wallet?.earned || 0);
  const availPixels = Number(wallet?.balance ?? earnedPixels);
  const spentPixels = Math.max(0, earnedPixels - availPixels);
  const studioEarned = (income || []).reduce((s: number, r: any) => s + Number(r.earned || 0), 0);
  const awardsList = Object.entries(wallet?.awards || {}) as [string, number][];
  const unlockedCanvases = COLLECTIBLES.map(([name, icon], i) => {
    const got = wallet?.cells?.[i]?.length || 0;
    const need = (7 + i) ** 2;
    return { name, icon, got, need, done: got >= need };
  }).filter((c) => c.got > 0);
  const totalViews = typeBreakdown.reduce((s, x) => s + x.count, 0);
  const gamesPlayedCount = Math.max(recent.length, Number(wallet?.played || 0));
  const topViewed = typeBreakdown[0]?.label || genreBreakdown[0]?.label || "Games";

  const copyShare = async () => {
    const url = `${location.origin}/#profile`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    savePrefs({ ...prefs, hideShareTip: true });
    toast("Profile link copied!");
  };

  const refUrl = wallet?.code ? `${location.origin}/?ref=${wallet.code}` : "";

  return (
    <section className="pvProfile">
      {/* Top Action Bar */}
      <div className="pvProfBar">
        <button className="pvProfPill" onClick={() => setEditing((v) => !v)}>
          <Pencil size={14} /> Edit
        </button>
        <button
          className={`pvProfPill ${!prefs.isPrivate ? "active" : ""}`}
          onClick={() => {
            const next = !prefs.isPrivate;
            savePrefs({ ...prefs, isPrivate: next });
            toast(next ? "Profile set to Private" : "Profile set to Public");
          }}
        >
          {prefs.isPrivate ? <Lock size={14} /> : <Globe size={14} />}
          {prefs.isPrivate ? "Private" : "Public"}
        </button>
        <div className="pvProfShareWrap">
          <button className="pvProfPill" onClick={copyShare}>
            <Share2 size={14} /> Share
          </button>
          {!prefs.hideShareTip && (
            <div className="pvProfTip">
              Share your profile to show what you&apos;re playing &amp; earning
              <button
                aria-label="Dismiss tip"
                onClick={() => savePrefs({ ...prefs, hideShareTip: true })}
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Centered Hero */}
      <div className="pvProfHero">
        <div className="pvProfAvatar">{initialsOf(displayName)}</div>
        <h1>{displayName}</h1>
        <div className="pvProfHandle">{displayHandle}</div>
        {prefs.bio && <p className="pvProfBio">{prefs.bio}</p>}
        {!me && (
          <div style={{ marginTop: 12 }}>
            <button className="pvProfPill active" onClick={() => go("pixels/account")}>
              Sign in to sync Pixels &amp; rewards across devices
            </button>
          </div>
        )}
      </div>

      {editing && (
        <form
          className="pvProfEditCard"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            savePrefs({
              ...prefs,
              name: String(fd.get("name") || "").trim().slice(0, 48),
              handle: String(fd.get("handle") || "").trim().slice(0, 32),
              bio: String(fd.get("bio") || "").trim().slice(0, 140),
            });
            setEditing(false);
            toast("Profile updated");
          }}
        >
          <label>
            Display name
            <input name="name" defaultValue={displayName} maxLength={48} />
          </label>
          <label>
            Handle
            <input name="handle" defaultValue={displayHandle} maxLength={32} />
          </label>
          <label>
            Short bio
            <textarea name="bio" rows={2} defaultValue={prefs.bio} maxLength={140} placeholder="Favorite genres, high scores, or studio tag…" />
          </label>
          <div className="pvProfEditActions">
            <button type="button" className="pvProfPill" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="pvWhiteBtn">
              Save profile
            </button>
          </div>
        </form>
      )}

      {/* 5-Stat Horizontal Pill Card */}
      <div className="pvProfStats">
        <div className="pvProfStat">
          <strong>{earnedPixels.toLocaleString()}</strong>
          <small>Lifetime Pixels</small>
        </div>
        <div className="pvProfStat">
          <strong>{gamesPlayedCount}</strong>
          <small>Games played</small>
        </div>
        <div className="pvProfStat">
          <strong>{totalViews}</strong>
          <small>Total views</small>
        </div>
        <div className="pvProfStat">
          <strong>{streaks.longest} {streaks.longest === 1 ? "day" : "days"}</strong>
          <small>Longest streak</small>
        </div>
        <div className="pvProfStat">
          <strong>{streaks.current} {streaks.current === 1 ? "day" : "days"}</strong>
          <small>Current streak</small>
        </div>
      </div>

      {/* Showcase */}
      <div className="pvProfSecHead">
        <h2>Showcase</h2>
        {showcaseGame && (
          <button className="pvProfPill" onClick={() => setPicking((v) => !v)}>
            Change
          </button>
        )}
      </div>
      <div className="pvShowcase">
        {showcaseGame ? (
          <div className="pvShowcaseLive">
            <img src={showcaseGame.cover} alt={showcaseGame.title} />
            <div>
              <small style={{ color: "#48eed1", fontWeight: 700, textTransform: "uppercase" }}>
                Featured · {showcaseGame.genre}
              </small>
              <h3>{showcaseGame.title}</h3>
              <p>{showcaseGame.details}</p>
              <button className="pvWhiteBtn" onClick={() => play(showcaseGame)}>
                <Play size={14} /> Play now
              </button>
            </div>
          </div>
        ) : (
          <div className="pvShowcaseEmpty">
            <div className="pvShowDeck">
              {sampleThumbs[0] && (
                <img className="pvShowThumb left" src={sampleThumbs[0].cover} alt="" />
              )}
              {sampleThumbs[1] && (
                <img className="pvShowThumb mid" src={sampleThumbs[1].cover} alt="" />
              )}
              {sampleThumbs[2] && (
                <img className="pvShowThumb right" src={sampleThumbs[2].cover} alt="" />
              )}
            </div>
            <p>
              You have {games.length} playable {games.length === 1 ? "game" : "games"} to feature
            </p>
            <button className="pvWhiteBtn" onClick={() => setPicking((v) => !v)}>
              Add to profile <ChevronRight size={15} />
            </button>
          </div>
        )}
        {picking && (
          <div className="pvShowPicker">
            {games.slice(0, 12).map((g) => (
              <button
                key={g.id}
                className="pvShowPick"
                onClick={() => {
                  savePrefs({ ...prefs, showcaseId: g.id });
                  setPicking(false);
                  toast(`Featured ${g.title}`);
                }}
              >
                <img src={g.cover} alt={g.title} />
                <small>{g.title}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Activity Heatmap */}
      <div className="pvProfSecHead">
        <h2>PlayVolt activity</h2>
        <div className="pvHeatTabs">
          {(["daily", "weekly", "cumulative"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={heatMode === m}
              onClick={() => setHeatMode(m)}
            >
              {m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="pvHeatCard">
        <div className="pvHeatGrid" role="img" aria-label="Yearly PlayVolt activity heatmap">
          {cells.map((c) => (
            <span
              key={c.day}
              className={`pvDot ${levelOf(c.val)}`}
              title={`${c.day}: ${c.val} ${heatMode === "daily" ? "events" : heatMode}`}
            />
          ))}
        </div>
        <div className="pvHeatMonths">
          {MONTHS.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>

      {/* Analytics + Earned & Rewards */}
      <div className="pvProfGrid2">
        <div className="pvProfCard">
          <h3>
            <BarChart3 size={17} color="#2fa5ff" /> What You Mostly Viewed
          </h3>
          <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "#9ba5bf" }}>
            Top category: <b style={{ color: "#48eed1" }}>{topViewed}</b>
          </p>
          <div className="pvBarList">
            {typeBreakdown.length ? (
              typeBreakdown.slice(0, 5).map((item) => (
                <div className="pvBarRow" key={item.label}>
                  <div className="pvBarMeta">
                    <span>{item.label}</span>
                    <span>
                      {item.count} views · {item.pct}%
                    </span>
                  </div>
                  <div className="pvBarTrack">
                    <i style={{ width: `${Math.max(6, item.pct)}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <small style={{ color: "#7f8ab0" }}>
                Play games, read comics, or listen to audiobooks to populate your personal analytics.
              </small>
            )}
          </div>

          {genreBreakdown.length > 0 && (
            <>
              <div style={{ margin: "16px 0 8px", fontSize: 12.5, color: "#9ba5bf", fontWeight: 600 }}>
                Top Game Genres
              </div>
              <div className="pvBarList">
                {genreBreakdown.map((item) => (
                  <div className="pvBarRow" key={item.label}>
                    <div className="pvBarMeta">
                      <span>{item.label}</span>
                      <span>{item.pct}%</span>
                    </div>
                    <div className="pvBarTrack">
                      <i
                        style={{
                          width: `${Math.max(8, item.pct)}%`,
                          background: "linear-gradient(90deg, #9d6bff, #48eed1)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="pvProfCard">
          <h3>
            <Gift size={17} color="#ffd166" /> Earned &amp; Rewards
          </h3>
          <div className="pvEarnGrid">
            <div className="pvEarnBox">
              <small>Total earned</small>
              <strong>{earnedPixels}</strong>
            </div>
            <div className="pvEarnBox">
              <small>Available</small>
              <strong>{availPixels}</strong>
            </div>
            <div className="pvEarnBox">
              <small>Spent</small>
              <strong>{spentPixels}</strong>
            </div>
          </div>

          {studioEarned > 0 && (
            <div style={{ fontSize: 12.5, color: "#c8d2eb", marginBottom: 8 }}>
              <Coins size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
              Developer revenue earned:{" "}
              <b style={{ color: "#48eed1" }}>
                ₹{(studioEarned / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </b>
            </div>
          )}

          <div style={{ fontSize: 12.5, color: "#9ba5bf", marginBottom: 4 }}>
            <Trophy size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
            Unlocked awards ({awardsList.length}) · Canvases started ({unlockedCanvases.length}) · Invites ({wallet?.invited || 0})
          </div>
          <div className="pvBadges">
            {awardsList.length > 0 ? (
              awardsList.map(([id, pts]) => (
                <span className="pvBadgeChip" key={id}>
                  <Sparkles size={12} color="#ffd166" /> {id} <b>+{pts}</b>
                </span>
              ))
            ) : (
              <span className="pvBadgeChip">Play games &amp; read comics to earn badges</span>
            )}
            {unlockedCanvases.map((c) => (
              <span className="pvBadgeChip" key={c.name}>
                {c.icon} {c.name} <b>{c.got}/{c.need}</b>
              </span>
            ))}
          </div>

          {refUrl && (
            <div className="pvRefRow">
              <code>{refUrl}</code>
              <button
                className="pvProfPill"
                style={{ padding: "4px 10px", fontSize: 11.5 }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(refUrl);
                  } catch {}
                  setCopiedRef(true);
                  setTimeout(() => setCopiedRef(false), 1800);
                }}
              >
                {copiedRef ? <Check size={12} /> : <Copy size={12} />}
                {copiedRef ? "Copied" : "Invite"}
              </button>
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button className="pvProfPill active" onClick={() => go("store")}>
              Open Rewards Store
            </button>
            <button className="pvProfPill" onClick={() => go("wallet")}>
              View Wallet
            </button>
            <button className="pvProfPill" onClick={() => go("pixels/0")}>
              Quests &amp; Canvases
            </button>
          </div>
        </div>
      </div>

      {/* Recently Played */}
      {recentGames.length > 0 && (
        <>
          <div className="pvProfSecHead">
            <h2>Recently played</h2>
            <button className="pvProfPill" onClick={() => go("Favorites")}>
              Favorites ({fav.length})
            </button>
          </div>
          <div className="pvRecentStrip">
            {recentGames.map((g) => (
              <button key={g.id} className="pvRecentCard" onClick={() => play(g)}>
                <img src={g.cover} alt={g.title} />
                <small>{g.title}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
