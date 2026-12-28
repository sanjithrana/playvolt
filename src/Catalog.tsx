import React, { useState } from "react";
import {
  Compass,
  ChartNoAxesColumn,
  Tags,
  Newspaper,
  BriefcaseBusiness,
  Shapes,
  Mountain,
  Users,
  Star,
  BookOpen,
} from "lucide-react";
import "./catalog.css";
import { NAV_LABELS, LOCALES, tr, detectInitialLocale } from "./locales";
export const extra = [
  "Discovery",
  "Most played",
  "Best rated",
  "All tags",
  "Arcade",
  "Adventure",
  "Family picks",
  "Updates",
  "Publishers",
  "Help",
];
export const symbols = [
  Compass,
  ChartNoAxesColumn,
  Star,
  Tags,
  Shapes,
  Mountain,
  Users,
  Newspaper,
  BriefcaseBusiness,
  BookOpen,
];
export function label(lang, pages, name) {
  return NAV_LABELS[lang]?.[pages.indexOf(name)] || name;
}
const topics = {
  Space: /space|starfighter|lunar|stars/i,
  Shooter: /shooter|starfighter/i,
  Strategy: /tower|archer|strategy/i,
  Matching: /match|merge|combine/i,
  Color: /paint|colou?r/i,
  Sorting: /sort|flasks/i,
  Cards: /cards|solitaire/i,
  Timing: /time each|clock|dash/i,
  Creative: /paint|jigsaw|stack/i,
  Escape: /escape/i,
  Driving: /race|racing/i,
  Logic: /puzzle|rotate/i,
  Survival: /survive|waves/i,
};
export function tags(g) {
  const fromMeta = String(g.extraTags || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [
    g.genre,
    ...fromMeta,
    ...Object.keys(topics).filter((t) =>
      topics[t].test([g.title, g.details, g.genre, g.extraTags || ""].join(" ")),
    ),
  ].filter((v, i, a) => a.indexOf(v) === i);
}
const touch = (g) =>
  g.code.startsWith("native") ||
  /mobile|phone|tablet|touch/i.test(g.devices || "");
export function useCatalog(route) {
  const [state, set] = useState<any>({}),
    [short, save] = useState<number[]>(() =>
      JSON.parse(localStorage.pvBrief || "[]"),
    ),
    [lang, L] = useState(() => detectInitialLocale());
  const f = state.route === route ? state : {};
  function change(key, val, target = route) {
    set({ ...(target === route ? f : {}), route: target, [key]: val });
  }
  function toggle(id) {
    const next = short.includes(id)
      ? short.filter((x) => x !== id)
      : [...short, id];
    save(next);
    localStorage.pvBrief = JSON.stringify(next);
  }
  return {
    f,
    change,
    short,
    toggle,
    lang,
    language: (l) => {
      L(l);
      localStorage.pvLanguage = l;
    },
    reset: () => set({}),
  };
}
export function selectGames(
  { f, short },
  games,
  list,
  page,
  recent,
  fav,
  route,
) {
  let rows = [...list];
  const score = (g) => (g.up + 1) / (g.up + g.down + 2) || 0;
  const popular = (a, b) => b.plays - a.plays || b.version - a.version;
  if (page === "Family picks")
    rows = rows.filter(
      (g) => g.childFriendly !== false && g.noBlood !== false,
    );
  if (page === "Best rated")
    rows = rows
      .filter((g) => g.up + g.down || g.ratingCount)
      .sort(
        (a, b) =>
          (b.avgStars || 0) - (a.avgStars || 0) || score(b) - score(a),
      );
  if (page === "Most played") rows.sort(popular);
  if (page === "Discovery") {
    const history = games
      .filter((g) => fav.includes(g.id) || recent.includes(g.id))
      .flatMap(tags);
    const rank = (g) =>
      tags(g).filter((t) => history.includes(t)).length -
      100 * Number(recent.includes(g.id));
    rows.sort((a, b) => rank(b) - rank(a) || (b.rkScore || 0) - (a.rkScore || 0) || popular(a, b));
  }
  if (page === "Updates") rows.sort((a, b) => b.version - a.version);
  const tag = route.startsWith("tag/") ? route.slice(4) : f.tag;
  rows = rows.filter(
    (g) =>
      (!tag || tags(g).some((t) => t.toLowerCase() === tag.toLowerCase())) &&
      (!f.studio || g.studio === f.studio) &&
      (!f.device || (f.device === "Touch" ? touch(g) : !touch(g))) &&
      (!f.orientation ||
        g.orientation === f.orientation ||
        g.orientation === "Both") &&
      (!f.language ||
        (g.languages || "en")
          .split(",")
          .map((s) => s.trim())
          .includes(f.language)) &&
      (!f.age || g.ageRating === f.age) &&
      (!f.childFriendly || g.childFriendly) &&
      (!f.noBlood || g.noBlood) &&
      (!f.multiplayer || g.multiplayer) &&
      (!f.noIap || !g.hasIap),
  );
  switch (f.group) {
    case "Hidden gems":
      rows = rows.filter((g) => g.collection === "Hidden gem").length
        ? rows.filter((g) => g.collection === "Hidden gem")
        : rows.sort((a, b) => a.plays - b.plays).slice(0, Math.ceil(rows.length / 2));
      break;
    case "Top performer":
      rows = rows.filter(
        (g) => g.collection === "Top performer" || (g.rkScore || 0) >= 60,
      );
      break;
    case "Best new":
      rows = rows.filter((g) => g.collection === "Best new");
      break;
    case "Cannot stop playing":
      rows = rows.filter((g) => g.collection === "Cannot stop playing");
      break;
    case "Exclusive":
      rows = rows.filter((g) => g.exclusive);
      break;
    case "Featured":
      rows = rows.filter((g) => g.featured);
      break;
    case "Unplayed":
      rows = rows.filter((g) => !recent.includes(g.id));
      break;
    case "Shortlist":
      rows = rows.filter((g) => short.includes(g.id));
      break;
    case "Full launch":
      rows = rows.filter((g) => g.stage === "Full");
      break;
  }
  if (f.sort === "Rank score")
    rows.sort((a, b) => (b.rkScore || 0) - (a.rkScore || 0) || popular(a, b));
  if (f.sort === "Most played") rows.sort(popular);
  if (f.sort === "Newest") rows.sort((a, b) => b.version - a.version);
  if (f.sort === "Title") rows.sort((a, b) => a.title.localeCompare(b.title));
  if (f.sort === "Best rated")
    rows.sort(
      (a, b) => (b.avgStars || 0) - (a.avgStars || 0) || score(b) - score(a),
    );
  return rows;
}
export function Toolbar({ games, page, go, cat, rows, route }) {
  const { change, reset, f } = cat;
  const topics = [...new Set<string>(games.flatMap(tags))].sort();
  const studio = [...new Set<string>(games.map((g) => g.studio))].sort();
  return (
    <div className="findbar">
      {page === "All tags" && (
        <div className="chips">
          {topics.map((t) => (
            <button key={t} onClick={() => go("tag/" + t)}>
              {t} · {games.filter((g) => tags(g).includes(t)).length}
            </button>
          ))}
        </div>
      )}
      {page === "Family picks" && (
        <p>
          A small selection of PlayVolt puzzles. For parents, this collection
          does not restrict access to the rest of the site. Comments are public
          and game saves stay on this device.
        </p>
      )}
      {page === "Trending" && (
        <p>
          Ranked by plays over the last seven calendar days. Lifetime plays
          break ties.
        </p>
      )}
      {page === "Best rated" && (
        <p>
          Ranked by likes with one starting vote on each side to balance small
          samples. Only games with player votes appear here.
        </p>
      )}
      {page === "Discovery" && (
        <p>
          New-to-you games come first. Your recent plays and favorites help
          choose the genres and tags.
        </p>
      )}
      <div className="chips">
        {[
          "Top performer",
          "Exclusive",
          "Best new",
          "Cannot stop playing",
          "Hidden gems",
          "Featured",
          "Unplayed",
          "Full launch",
          "Shortlist",
        ].map((t) => (
          <button
            key={t}
            aria-pressed={f.group === t}
            onClick={() => change("group", f.group === t ? "" : t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="chips">
        {[
          ["childFriendly", tr(cat.lang, "childFriendly")],
          ["noBlood", tr(cat.lang, "noBlood")],
          ["multiplayer", tr(cat.lang, "multiplayer")],
          ["noIap", tr(cat.lang, "noIap")],
        ].map(([k, lbl]) => (
          <button
            key={k}
            className="safeChip"
            aria-pressed={!!f[k]}
            onClick={() => change(k, !f[k])}
          >
            {f[k] ? "✓ " : ""}
            {lbl}
          </button>
        ))}
        <button
          className="safeChip"
          aria-pressed={f.device === "Touch"}
          onClick={() => change("device", f.device === "Touch" ? "" : "Touch")}
        >
          {f.device === "Touch" ? "✓ " : ""}
          {tr(cat.lang, "mobileReady")}
        </button>
      </div>
      <div className="chips">
        {[
          ["tag", "All tags", topics],
          ["studio", "All studios", studio],
          ["orientation", "All orientations", ["Landscape", "Portrait", "Both"]],
          ["age", "All ages", ["Everyone", "7+", "12+"]],
          ["device", "All devices", ["Touch", "Browser only / unknown"]],
          [
            "sort",
            "Sort by",
            ["Rank score", "Newest", "Title", "Most played", "Best rated"],
          ],
        ].map(([k, title, values]: any) =>
          k === "tag" && route.startsWith("tag/") ? null : (
            <select
              key={k}
              aria-label={title}
              value={f[k] || ""}
              onChange={(e) => change(k, e.target.value)}
            >
              <option value="">{title}</option>
              {values.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          ),
        )}
        <select
          aria-label="Game language"
          value={f.language || ""}
          onChange={(e) => change("language", e.target.value)}
        >
          <option value="">All languages</option>
          {LOCALES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label} ({l.code})
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            reset();
            if (route.startsWith("tag/")) go("All tags");
          }}
        >
          {tr(cat.lang, "reset")}
        </button>
        <b>
          {rows.length} {tr(cat.lang, "games")}
        </b>
      </div>
    </div>
  );
}
export function Requests({ data, mutate, busy, admin = false }) {
  return (
    <div className="requests">
      {data.requests?.map((r) => (
        <details key={r.id}>
          <summary>
            #{r.id} · {r.kind} · {r.status}
          </summary>
          <p>{r.titles}</p>
          <p>{r.brief}</p>
          {admin && <p>{r.email}</p>}
          {r.reply && <p>PlayVolt · {r.reply}</p>}
          {admin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                mutate("license", {
                  id: r.id,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                });
              }}
            >
              <select name="status">
                <option>Reviewing</option>
                <option>Follow up</option>
                <option>Declined</option>
                <option>Closed</option>
              </select>
              <input
                name="reply"
                placeholder="Reply to publisher"
                required
                maxLength={500}
              />
              <button disabled={busy}>Update request</button>
            </form>
          )}
        </details>
      ))}
    </div>
  );
}
export function Publishers({ cat, games, me, data, mutate, go, busy }) {
  const chosen = games.filter((g) => cat.short.includes(g.id));
  return (
    <section className="biz">
      <h2>Publisher desk</h2>
      <p>
        Shortlist games below and request terms from PlayVolt. A request does
        not grant distribution rights.
      </p>
      <div className="chips">
        {chosen.map((g) => (
          <button key={g.id} onClick={() => cat.toggle(g.id)}>
            {g.title} ×
          </button>
        ))}
      </div>
      {chosen.length > 0 && (
        <a
          download="playvolt-shortlist.json"
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(
              JSON.stringify(
                chosen.map(({ id, title, genre, studio, devices }) => ({
                  title,
                  genre,
                  studio,
                  devices,
                  url: location.origin + "/#game/" + id,
                })),
                null,
                2,
              ),
            )
          }
        >
          Download shortlist ↓
        </a>
      )}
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
            </select>
            <input
              required
              name="brief"
              placeholder="Website, audience and intended use"
              maxLength={500}
            />
            <button disabled={busy || !chosen.length}>Request terms</button>
          </form>
          <Requests {...{ data, mutate, busy }} />
        </>
      )}
    </section>
  );
}
export function Help({ go }) {
  return (
    <section className="biz">
      <h2>PlayVolt guide</h2>
      {[
        [
          "How do I find a game?",
          "Search by game, tag or studio. Choose Touch under All devices for titles with touch support. Press / to search.",
        ],
        [
          "What is saved?",
          "History, favorites and supported game saves are stored in this browser. Sign in for Pixels and your card collection.",
        ],
        [
          "For parents",
          "Family picks highlights puzzles. Children can still navigate to other games. Signed-in comments and player names are public. Avoid posting personal details.",
        ],
        [
          "How do I publish?",
          "Use a developer account for HTML5 submissions. The developer hub includes a starter project, build checks and review status.",
        ],
        [
          "How do I license games?",
          "Choose Publishers, shortlist games and submit a brief. Return there to read the owner’s reply.",
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      <div className="chips">
        {["Family picks", "Publishers", "Developer", "All games"].map((t) => (
          <button key={t} onClick={() => go(t)}>
            {t}
          </button>
        ))}
      </div>
    </section>
  );
}
