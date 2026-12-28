import React, { useState as use, useEffect } from "react";
import {
  BookOpen,
  Bookmark,
  Heart,
  ArrowRight,
  Maximize,
  Volume2,
} from "lucide-react";
import "./worlds.css";
import "./shelf.css";
import { Cover } from "./Cover";
function Books({ call, go, route }) {
  const [, , section, target] = route.split("/");
  const audio = section === "audio";
  const [items, set] = use<any[]>([]),
    [ready, done] = use(false),
    [error, E] = use(false),
    [q, Q] = use(""),
    [filter, F] = use("All");
  const [saved, save] = use<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("pv-books") || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    let active = true;
    call("shelves")
      .then((rows) => {
        if (active) {
          set(rows.filter((x) => x.format === (audio ? "audio" : "text")));
          done(true);
        }
      })
      .catch(() => E(true));
    return () => {
      active = false;
    };
  }, [audio]);
  const current = items.find((x) => x.id === Number(target));
  if (current)
    return (
      <CatalogReader
        x={current}
        close={() => go("library/catalog/" + section)}
      />
    );
  const visible = items.filter(
    (x) =>
      (x.title + " " + x.author)
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (filter === "All" ||
        (filter === "Saved"
          ? saved.includes(x.id)
          : localStorage.getItem("pv-reader-" + x.id) !== null)),
  );
  return (
    <section className="comicShelf bookShelf">
      <div className="shelfTitle">
        <div>
          <small>PLAYVOLT / {audio ? "LISTEN" : "READ"}</small>
          <h1>{audio ? "Audiobooks" : "Novels & stories"}</h1>
        </div>
        <div className="episodeSearch">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search the library"
            placeholder="Title or author"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
      </div>
      <div className="shelfModes">
        {["All", "In progress", "Saved"].map((f) => (
          <button key={f} aria-pressed={f === filter} onClick={() => F(f)}>
            {f}
          </button>
        ))}
        <span>
          {visible.length} {visible.length === 1 ? "title" : "titles"}
        </span>
      </div>
      {error
        ? "Library unavailable. Please refresh."
        : !ready
          ? "Opening library…"
          : !visible.length
            ? "No titles here yet. Try another filter."
            : null}
      <div className="shelfGrid">
        {visible.map((x) => {
          const mark = saved.includes(x.id),
            pos = localStorage.getItem("pv-reader-" + x.id);
          return (
            <article key={x.id}>
              <button
                className="openEpisode"
                onClick={() => go("library/catalog/" + section + "/" + x.id)}
              >
                <Cover x={x} />
                <strong>{x.title.split(/:| \(|, Complete/)[0]}</strong>
                <small>
                  {pos !== null
                    ? "Resume · " + (audio ? "Chapter " : "Page ") + (+pos + 1)
                    : audio
                      ? "Listen now · " + x.parts + " chapters"
                      : "Read now · " + x.parts + " pages"}
                </small>
              </button>
              <button
                className="saveEpisode"
                aria-label={(mark ? "Unsave " : "Save ") + x.title}
                aria-pressed={mark}
                onClick={() => {
                  const next = mark
                    ? saved.filter((i) => i !== x.id)
                    : [...saved, x.id];
                  save(next);
                  localStorage.setItem("pv-books", JSON.stringify(next));
                }}
              >
                {mark ? (
                  <BookmarkCheck size={18} />
                ) : (
                  <BookmarkPlus size={18} />
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
import { BookmarkPlus, BookmarkCheck, Search } from "lucide-react";
function ComicShelf({ call, go, admin }) {
  const [list, set] = use<any[]>([]),
    [reading, read] = use<any>(),
    [query, search] = use(""),
    [mode, sort] = use("All episodes"),
    [error, fail] = use(false),
    [loaded, ready] = use(false);
  const [saved, save] = use<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("pv-comic-list") || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    let alive = true;
    async function load() {
      const items = [];
      for (let page = 0; ; page++) {
        const result = await call("directory", { kind: "Comic", page });
        if (!alive) return;
        items.push(...result.rows);
        if (items.length >= result.total || !result.rows.length) break;
      }
      set(items);
      ready(true);
    }
    load().catch(() => fail(true));
    return () => {
      alive = false;
    };
  }, []);
  if (reading) return <CatalogReader x={reading} close={() => read(null)} />;
  const rows = list.filter(
    (x) =>
      (mode !== "Saved" || saved.includes(x.id)) &&
      x.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (mode === "Newest first") rows.reverse();
  return (
    <section className="comicShelf">
      <div className="shelfTitle">
        <div>
          <small>COMICS &nbsp; / &nbsp; {list[0]?.author || "PLAYVOLT"}</small>
          <h1>{list[0]?.provider || "Comics"}</h1>
        </div>
        <div className="episodeSearch">
          <Search size={18} />
          <input
            type="search"
            aria-label="Find an episode"
            placeholder="Find an episode"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      <div className="shelfModes">
        {["All episodes", "Newest first", "Saved"].map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => sort(m)}>
            {m}
          </button>
        ))}
        <span>{loaded && rows.length + " episodes"}</span>
        {admin && <button onClick={() => go("library/catalog")}>Manage</button>}
      </div>
      {error ? (
        <p role="alert">Couldn’t load episodes. Refresh to retry.</p>
      ) : !loaded ? (
        <p>Loading comics…</p>
      ) : !rows.length ? (
        <p>
          {query
            ? "No episodes match your search."
            : "Use the bookmark on a cover to save it here."}
        </p>
      ) : null}
      <div className="shelfGrid">
        {rows.map((x, i) => {
          const marked = saved.includes(x.id),
            pos = Number(localStorage.getItem("pv-reader-" + x.id) || 0);
          return (
            <article key={x.id}>
              <button
                className="openEpisode"
                onClick={() => read(x)}
                aria-label={"Read now · " + x.title}
              >
                <div className="episodePoster">
                  <img
                    alt=""
                    loading={i < 5 ? "eager" : "lazy"}
                    src={"/api/poster/" + x.id}
                    onError={(e) => {
                      if (e.currentTarget.src.includes("/api/poster/"))
                        e.currentTarget.src = "/api/media/" + x.id + "/1";
                    }}
                  />
                  <span>EP. {x.title.match(/\d+/)?.[0] || i + 1}</span>
                </div>
                <strong>{x.title.split(" · ").pop()}</strong>
                <small>
                  {pos
                    ? "Continue on page " + (pos + 1)
                    : x.author + " · " + x.parts + " pages"}
                </small>
              </button>
              <button
                className="saveEpisode"
                aria-label={(marked ? "Unsave " : "Save ") + x.title}
                aria-pressed={marked}
                onClick={() => {
                  const next = marked
                    ? saved.filter((id) => id !== x.id)
                    : [...saved, x.id];
                  save(next);
                  localStorage.setItem("pv-comic-list", JSON.stringify(next));
                }}
              >
                {marked ? (
                  <BookmarkCheck size={19} />
                ) : (
                  <BookmarkPlus size={19} />
                )}
              </button>
            </article>
          );
        })}
      </div>
      <p className="shelfCredit">
        Cover previews cropped from the original pages. © David Revoy &
        contributors · CC BY 4.0 · peppercarrot.com
      </p>
    </section>
  );
}
function CatalogReader({ x, close }) {
  const key = "pv-reader-" + x.id;
  const [page, P] = use(() =>
    Math.min(x.parts - 1, Math.max(0, Number(localStorage.getItem(key)) || 0)),
  );
  const [text, T] = use(""),
    [error, E] = use(""),
    [size, Z] = use(20);
  const url = "/api/media/" + x.id + "/" + page;
  const audio = x.format === "audio";
  const [auto, Auto] = use(false);
  useEffect(() => {
    const ctrl = new AbortController();
    localStorage.setItem(key, String(page));
    E("");
    T("");
    window.scrollTo(0, 0);
    if (x.format === "text")
      fetch(url, { signal: ctrl.signal })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.text();
        })
        .then((t) => {
          if (!ctrl.signal.aborted) T(t);
        })
        .catch(() => {
          if (!ctrl.signal.aborted) E("Page unavailable");
        });
    return () => ctrl.abort();
  }, [page]);
  const controls = (
    <div className="tools">
      <button onClick={close}>← Catalog</button>
      <button disabled={!page} onClick={() => P(page - 1)}>
        Previous
      </button>
      <select
        aria-label={audio ? "Chapter" : "Page"}
        value={page}
        onChange={(e) => P(+e.target.value)}
      >
        {Array.from({ length: x.parts }, (_, i) => (
          <option value={i} key={i}>
            {audio ? "Chapter" : "Page"} {i + 1} of {x.parts}
          </option>
        ))}
      </select>
      <button disabled={page + 1 === x.parts} onClick={() => P(page + 1)}>
        Next
      </button>
      {x.format === "text" && (
        <>
          <button
            aria-label="Decrease font size"
            onClick={() => Z(Math.max(16, size - 2))}
          >
            A−
          </button>
          <button
            aria-label="Increase font size"
            onClick={() => Z(Math.min(36, size + 2))}
          >
            A+
          </button>
        </>
      )}
    </div>
  );
  return (
    <div className="world readingRoom" style={{ maxWidth: 960 }}>
      {controls}
      {audio && <Cover x={x} />}
      <h1>{x.title}</h1>
      <p>{x.author}</p>
      {error && <p role="alert">{error}</p>}
      {audio ? (
        <audio
          key={url}
          style={{ width: "100%" }}
          controls
          preload="metadata"
          autoPlay={auto}
          src={url}
          onLoadedMetadata={(e) => {
            const t = Number(localStorage.getItem(key + "-" + page));
            if (t > 0 && t < e.currentTarget.duration)
              e.currentTarget.currentTime = t;
          }}
          onTimeUpdate={(e) =>
            localStorage.setItem(
              key + "-" + page,
              String(Math.floor(e.currentTarget.currentTime)),
            )
          }
          onEnded={() => {
            localStorage.removeItem(key + "-" + page);
            if (page + 1 < x.parts) {
              Auto(true);
              P(page + 1);
            }
          }}
          onError={() => E("Recording unavailable")}
        />
      ) : x.format === "comic" ? (
        <img
          key={url}
          style={{ width: "100%", height: "auto" }}
          src={url}
          onError={() => E("Page unavailable")}
          alt={x.title + " · page " + (page + 1)}
        />
      ) : (
        <article
          style={{
            whiteSpace: "pre-wrap",
            fontFamily: "Georgia, serif",
            lineHeight: 1.8,
            fontSize: size,
            maxWidth: "66ch",
            margin: "auto",
          }}
        >
          {text || (!error && "Loading…")}
        </article>
      )}
      {!audio && controls}
      <p>
        {x.credit} · {x.license}
      </p>
      {x.format === "comic" && (
        <small>
          Source · {x.source}
          <br />
          License · https://creativecommons.org/licenses/by/4.0/
        </small>
      )}
    </div>
  );
}
function Directory({ call, admin, go, initial }) {
  const [reading, Read] = use<any>();
  const [data, set] = use<any>(),
    [kind, K] = use(initial),
    [page, P] = use(0),
    [state, S] = use("Listed"),
    [q, Q] = use(""),
    [error, E] = use(""),
    [version, V] = use(0),
    [answers, A] = use({});
  useEffect(() => {
    let active = true;
    set(undefined);
    E("");
    const timer = setTimeout(
      () =>
        call("directory", { kind, page, state, q })
          .then((x) => {
            if (active) set(x);
          })
          .catch((e) => {
            if (active) E(e.message);
          }),
      180,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [kind, page, state, q, version]);
  async function decide(id, state) {
    try {
      await call("moderateLink", { id, state });
      V((x) => x + 1);
      P(0);
    } catch (e) {
      E(e.message);
    }
  }
  async function pick(id, choice) {
    try {
      const { answer } = await call("answer", { id, choice });
      A((x) => ({ ...x, [id]: { choice, answer } }));
    } catch (e) {
      E(e.message);
    }
  }
  if (reading) return <CatalogReader x={reading} close={() => Read(null)} />;
  return (
    <div className="world">
      <small>PLAYVOLT / DISCOVERY</small>
      <h1>Explore the catalog</h1>
      <p>
        Play, read and listen right here. Your browser remembers your last page
        and listening position.
      </p>
      <div className="tools">
        <input
          aria-label="Search catalog"
          type="search"
          placeholder="Title, author or source"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            P(0);
          }}
        />
        {admin && (
          <select
            aria-label="Visibility"
            value={state}
            onChange={(e) => {
              S(e.target.value);
              K("");
              P(0);
            }}
          >
            <option>Listed</option>
            <option>Review</option>
            <option>Hidden</option>
          </select>
        )}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p>Searching…</p>
      ) : (
        <>
          <div className="tools">
            {[
              { kind: "", n: data.groups.reduce((s, g) => s + g.n, 0) },
              ...data.groups,
            ].map((g) => (
              <button
                key={g.kind}
                aria-pressed={kind === g.kind}
                onClick={() => {
                  K(g.kind);
                  P(0);
                }}
              >
                {g.kind || "All"} · {g.n}
              </button>
            ))}
          </div>
          <div className="tools">
            <b>{data.total} results</b>
            <button disabled={!page} onClick={() => P(page - 1)}>
              Previous
            </button>
            {page + 1} / {Math.max(1, Math.ceil(data.total / 18))}
            <button
              disabled={(page + 1) * 18 >= data.total}
              onClick={() => P(page + 1)}
            >
              Next
            </button>
          </div>
          {admin && (
            <p>
              Only titles with local content can be listed. Review rights before
              publishing.
            </p>
          )}
          <div className="directoryGrid">
            {data.rows.map((x) => (
              <article key={x.id}>
                {["audio", "text"].includes(x.format) && <Cover x={x} />}
                {x.format === "comic" && state === "Listed" && (
                  <img
                    loading="lazy"
                    alt=""
                    style={{
                      width: "100%",
                      borderRadius: 12,
                      marginBottom: 12,
                    }}
                    src={"/api/poster/" + x.id}
                  />
                )}
                <small>
                  {x.kind} · {x.provider}
                </small>
                <h3>{x.title}</h3>
                <p>{x.author}</p>
                {x.options ? (
                  <>
                    <div className="tools">
                      {x.options.map((v, i) => (
                        <button
                          key={i}
                          disabled={!!answers[x.id]}
                          aria-pressed={answers[x.id]?.choice === v}
                          onClick={() => pick(x.id, v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    {answers[x.id] && (
                      <p role="status">
                        {answers[x.id].answer === answers[x.id].choice
                          ? "Correct!"
                          : "Answer · " + answers[x.id].answer}
                      </p>
                    )}
                    <small>
                      Open Trivia DB · opentdb.com · CC BY-SA 4.0 · Answers
                      shuffled
                      <br />
                      https://creativecommons.org/licenses/by-sa/4.0/
                    </small>
                  </>
                ) : !x.format ? (
                  <small>Awaiting licensed media</small>
                ) : (
                  state === "Listed" && (
                    <button
                      className="hot"
                      onClick={() =>
                        x.format === "game" ? go("game/" + -x.id) : Read(x)
                      }
                    >
                      {x.format === "game"
                        ? "Play now"
                        : x.format === "audio"
                          ? "Listen now"
                          : "Read now"}
                    </button>
                  )
                )}
                {admin && x.id > 0 && (
                  <div className="tools">
                    {["Listed", "Hidden", "Review"]
                      .filter(
                        (s) =>
                          s !== state &&
                          (s !== "Listed" || x.format || x.options),
                      )
                      .map((s) => (
                        <button key={s} onClick={() => decide(x.id, s)}>
                          {s === "Listed"
                            ? "List publicly"
                            : s === "Hidden"
                              ? "Hide"
                              : "Send to review"}
                        </button>
                      ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
import { PlayExtras } from "./PlayExtras";
const kinds = ["Comic", "Manga", "Webtoon", "Novel", "Interactive", "Asset"];
const tabs = [
  "Library",
  "Marketplace",
  "Creator",
  "AI Studio",
  "Premium",
  "Playroom",
];
const fields = (form) => Object.fromEntries(new FormData(form));
import { networks as names } from "./ad-router";
function upload(f: File) {
  return new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = no;
    r.readAsDataURL(f);
  });
}
export default function Worlds({
  api,
  go,
  world,
  cleanRoute,
  me,
  refresh,
  enabled,
}) {
  const [d, D] = use<any>(),
    [msg, M] = use(""),
    [busy, B] = use(false),
    [q, Q] = use(""),
    [kind, K] = use(
      (
        { comics: "Comic", novels: "Novel", stories: "Interactive" } as Record<
          string,
          string
        >
      )[cleanRoute.split("/")[1]] || "",
    ),
    [filter, F] = use("Latest"),
    [lang, L] = use(""),
    [page, P] = use<any>(),
    [genre, G] = use("");
  const id = Number(cleanRoute.split("/")[1]),
    admin = me?.role === "owner",
    creator = world === "Creator",
    market = world === "Marketplace",
    uid = me?.id;
  const call = (action, body = {}) => api("worlds", { action, ...body });
  async function load() {
    const data = await call("browse");
    D(data);
    if (id && data.items.some((x) => x.id === id)) {
      P(await call("read", { id }));
      if (me) await refresh();
    }
  }
  async function act(action, body = {}, note = "Saved") {
    if (!me) {
      go("pixels/account");
      return;
    }
    B(true);
    M("");
    try {
      await call(action, body);
      if (["display", "settle"].includes(action)) await refresh();
      if (action === "post" && id) P(await call("read", { id }));
      D(await call("browse"));
      M(note);
      return true;
    } catch (e) {
      M(e.message);
      return false;
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (enabled && !cleanRoute.startsWith("library/catalog"))
      load().catch((e) => M(e.message));
    return () => window.speechSynthesis?.cancel();
  }, []);
  if (!enabled)
    return <p>These features require the updated PlayVolt Node server.</p>;
  if (cleanRoute === "library/catalog/comics")
    return <ComicShelf {...{ call, go, admin }} />;
  if (/^library\/catalog\/(audio|novels)(\/\d+)?$/.test(cleanRoute))
    return <Books call={call} go={go} route={cleanRoute} />;
  if (cleanRoute.startsWith("library/catalog"))
    return (
      <Directory
        call={call}
        admin={admin}
        go={go}
        initial={
          {
            comics: "Comic",
            novels: "Fiction",
            audio: "Audiobook",
            stories: "Short stories",
          }[cleanRoute.split("/")[2]] || ""
        }
      />
    );
  if (!d) return <p>{msg || "Opening PlayVolt…"}</p>;
  const list = d.items.filter((x) =>
    creator
      ? admin || x.uid === uid
      : x.status === "Live" && (x.kind === "Asset") === market,
  );
  const shown = list.filter(
    (x) =>
      (!kind ||
        x.kind === kind ||
        (kind === "Comic" && ["Manga", "Webtoon"].includes(x.kind))) &&
      (!lang || x.lang === lang) &&
      (!genre || x.genre === genre) &&
      [x.title, x.studio, x.summary, x.chapter]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (filter === "Saved"
        ? x.saved
        : filter === "Following"
          ? x.following
          : filter === "History"
            ? x.visited
            : filter === "Owned"
              ? x.purchased
              : filter === "Free"
                ? !x.price
                : filter === "Pending"
                  ? x.status === "Pending"
                  : true),
  );
  if (filter === "Popular")
    shown.sort((a, b) => b.views - a.views || b.likes - a.likes);
  if (filter === "History")
    shown.sort((a, b) => b.visited.localeCompare(a.visited));
  let streak = 0;
  while (
    d.days[streak] ===
    new Date(Date.now() - 86400000 * streak).toISOString().slice(0, 10)
  )
    streak++;
  const current = d.items.find((x) => x.id === id);
  const login = (
    <button className="hot" onClick={() => go("pixels/account")}>
      Sign in to PlayVolt
    </button>
  );
  const open = (x) =>
    go((x.kind === "Asset" ? "marketplace" : "library") + "/" + x.id);
  const toggle = (x, a) =>
    act(a, { id: x.id, on: !x[a === "follow" ? "following" : a] });
  const moderation = (x) =>
    admin ? (
      <div className="tools">
        {["Live", "Rejected", "Hidden"]
          .filter((t) => x.status !== t)
          .map((status) => (
            <button
              key={status}
              onClick={() => {
                const note = prompt("Optional review note", "");
                if (note !== null) act("review", { id: x.id, status, note });
              }}
            >
              {status === "Live"
                ? "Publish"
                : status === "Hidden"
                  ? "Hide"
                  : "Reject"}
            </button>
          ))}
      </div>
    ) : null;
  const orders = (
    <div className="sheet">
      <h2>Orders & earnings</h2>
      <p>
        Confirmed creator share · ₹
        {(
          d.orders
            .filter((o) => o.creator === uid && o.status === "Confirmed")
            .reduce((s, o) => s + o.share, 0) / 100
        ).toFixed(2)}{" "}
        · Settled separately by the owner
      </p>
      {d.orders.map((o) => (
        <div className="order" key={o.id}>
          <b>
            #{o.id} · {o.title} · {o.status}
          </b>{" "}
          {o.amount ? "₹" + o.amount : ""} {admin && " · Account " + o.uid}
          {o.creator === uid && " · Your share ₹" + o.share / 100}
          {admin && o.status === "Requested" && (
            <div className="tools">
              <button
                onClick={() => {
                  const receipt = prompt(
                    "Enter verified external receipt reference. No bank or card details.",
                  );
                  if (receipt) act("settle", { id: o.id, receipt });
                }}
              >
                Confirm receipt
              </button>
              <button onClick={() => act("settle", { id: o.id, reject: true })}>
                Decline
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
  return (
    <div className="world">
      {msg && (
        <div className="notice" role="status">
          {msg}
          <button onClick={() => M("")}>×</button>
        </div>
      )}
      {current ? (
        <>
          <button onClick={() => go(world)}>← {world}</button>
          <h1>{current.title}</h1>
          <p>
            {current.chapter} · {current.lang} · {current.studio} ·{" "}
            {current.genre}
          </p>
          {page && <Reader {...{ page, current, me, act, call, M, admin }} />}
          {moderation(current)}
          <div className="tools">
            <button onClick={() => toggle(current, "follow")}>
              {current.following ? "Unfollow" : "Follow"} {current.studio}
            </button>
            <button
              onClick={() => {
                const body = prompt("Describe a copyright or content issue");
                if (body)
                  act(
                    "post",
                    { id, body, kind: "Report" },
                    "Reported to owner",
                  );
              }}
            >
              Report
            </button>
          </div>
          {list
            .filter(
              (x) =>
                x.id !== id &&
                x.uid === current.uid &&
                x.title === current.title,
            )
            .map((x) => (
              <button key={x.id} onClick={() => open(x)}>
                {x.chapter} · {x.lang} →
              </button>
            ))}
        </>
      ) : world === "Playroom" ? (
        <Playroom {...{ call, M, me, login, go }} />
      ) : world === "AI Studio" ? (
        <Studio {...{ d, me, login, call, M }} />
      ) : world === "Premium" ? (
        <>
          <div className="feature">
            <small>PLAYVOLT PLUS</small>
            <h1>{d.premium ? "Premium active" : "Read the full library"}</h1>
            <p>
              30 days of premium chapters and games without PlayVolt ad
              placements. Marketplace purchases and embedded third-party ads are
              separate.
            </p>
            {d.premium && <p>Through {new Date(d.premium).toLocaleString()}</p>}
            {me ? (
              <button
                className="hot"
                disabled={busy}
                onClick={() =>
                  act("order", { id: 0 }, "Requested. No charge has been made.")
                }
              >
                Request 30 days · ₹{d.price}
              </button>
            ) : (
              login
            )}
          </div>
          <p>
            Payments are arranged offline. Access begins after the owner
            verifies your receipt.
          </p>
          {me && orders}
        </>
      ) : (
        <>
          {creator ? (
            <>
              <div className="feature">
                <small>CREATOR HUB</small>
                <h1>Your publishing desk</h1>
                {me?.role === "player" ? (
                  <p>For game submissions, sign in with a developer account.</p>
                ) : (
                  <button onClick={() => go("developer")}>
                    Game submissions <ArrowRight />
                  </button>
                )}
              </div>
              {me ? (
                <>
                  <Submit act={act} busy={busy} M={M} />
                  {orders}
                </>
              ) : (
                login
              )}
              {admin && (
                <details className="sheet">
                  <summary>
                    Moderation & advertising · {d.reports.length} open reports
                  </summary>
                  {d.reports.map((r) => (
                    <div key={r.id}>
                      <p>{r.body}</p>
                      <div className="tools">
                        <button onClick={() => go("library/" + r.e)}>
                          Inspect edition #{r.e}
                        </button>
                        <button onClick={() => act("resolve", { id: r.id })}>
                          Resolve
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => act("display", { enabled: !d.display })}
                  >
                    {d.display ? "Disable" : "Enable"} PlayVolt placements
                  </button>
                  <p>
                    External networks are disconnected. No provider scripts load
                    here.
                  </p>
                  {names.map((n) => (
                    <small key={n}>{n} · Offline</small>
                  ))}
                </details>
              )}
            </>
          ) : (
            <div className="feature">
              <small>
                {market ? "CREATOR MARKETPLACE" : "PLAYVOLT STORIES"}
              </small>
              <h1>
                {market
                  ? "Art for your next project"
                  : {
                      Comic: "Comics & manga",
                      Novel: "Novels",
                      Interactive: "Interactive stories",
                    }[kind] || "Find your next chapter"}
              </h1>
              <p>
                {market
                  ? "Browse creator packs and check the usage terms in each description."
                  : "Comics, webtoons, novels and stories where you choose the ending."}
              </p>
              {me && !market && (
                <b>
                  {streak} day streak ·{" "}
                  {list.filter((x) => x.following && !x.visited).length} unread
                  from creators you follow · {d.days.length} recent reading days
                  · +5 Pixels on your first read each day ·{" "}
                  {d.days.length >= 7
                    ? "Bookworm"
                    : d.days.length
                      ? "First chapter"
                      : "Start reading"}
                </b>
              )}
            </div>
          )}
          <div className="tools">
            <input
              type="search"
              placeholder="Title, creator or chapter"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            {[
              [kind, K, "All formats", kinds],
              [
                lang,
                L,
                "All languages",
                Array.from(new Set(list.map((x) => x.lang))),
              ],
              [
                genre,
                G,
                "Genres",
                Array.from(new Set(list.map((x) => x.genre))),
              ],
              [
                filter,
                F,
                "",
                [
                  "Latest",
                  "Popular",
                  "Saved",
                  "History",
                  "Following",
                  "Free",
                  "Owned",
                  ...(creator ? ["Pending"] : []),
                ],
              ],
            ].map(([value, set, title, options]: any, i) => (
              <select
                key={i}
                value={value}
                aria-label={title || "Collection"}
                onChange={(e) => set(e.target.value)}
              >
                {title && <option value="">{title}</option>}
                {options.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            ))}
          </div>
          <div className="editionList">
            {shown.map((x) => {
              const locked =
                x.price &&
                !x.purchased &&
                x.uid !== uid &&
                !admin &&
                (market || !d.premium);
              return (
                <div key={x.id} className="edition">
                  <div
                    className={"jacket j" + Math.abs(x.id % 4)}
                    style={
                      x.cover
                        ? {
                            backgroundImage:
                              "linear-gradient(90deg,#100f28ee,#160c2644),url(" +
                              x.cover +
                              ")",
                            backgroundPosition: "center",
                            backgroundSize: "cover",
                          }
                        : {}
                    }
                  >
                    <small>
                      {x.kind} · {x.lang}
                    </small>
                    <strong>{x.title}</strong>
                    <b>
                      {x.chapter} / {x.genre}
                    </b>
                  </div>
                  <p>{x.summary}</p>
                  <small>
                    {x.studio} · {x.views} reads · {x.likes} likes
                  </small>
                  {creator && (
                    <p>
                      {x.status} · {x.note}
                    </p>
                  )}
                  <div className="tools">
                    <button
                      className="hot"
                      disabled={busy}
                      onClick={() =>
                        locked
                          ? act(
                              "order",
                              { id: x.id },
                              "Access requested. See Premium for order status.",
                            )
                          : open(x)
                      }
                    >
                      {locked
                        ? "Request · ₹" + x.price
                        : market || x.kind === "Asset"
                          ? "View pack"
                          : "Read"}{" "}
                      <ArrowRight size={16} />
                    </button>
                    <button
                      title="Bookmark"
                      aria-pressed={!!x.saved}
                      onClick={() => toggle(x, "saved")}
                    >
                      <Bookmark size={17} />
                    </button>
                    <button
                      title="Like edition"
                      aria-pressed={!!x.liked}
                      onClick={() => toggle(x, "liked")}
                    >
                      <Heart size={17} />
                    </button>
                  </div>
                  {creator && moderation(x)}
                  {creator && x.uid === uid && x.status === "Pending" && (
                    <button onClick={() => act("withdraw", { id: x.id })}>
                      Withdraw
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {!shown.length && <p>No editions in this selection yet.</p>}
        </>
      )}
    </div>
  );
}
function Submit({ act, busy, M }) {
  const [kind, K] = use("Comic");
  const text = ["Novel", "Interactive"].includes(kind);
  return (
    <details className="sheet">
      <summary>+ Submit a chapter or asset pack</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget,
            v: any = fields(f);
          try {
            const files = Array.from(
              (f.elements.namedItem("pictures") as HTMLInputElement)?.files ||
                [],
            ) as File[];
            if (files.reduce((a, f) => a + f.size, 0) > 11000000)
              throw Error("Keep the upload under 11 MB");
            const pages = text
              ? v.story.split(/^---\s*$/m).map((x) => x.trim())
              : await Promise.all(files.map(upload));
            if (
              await act(
                "submit",
                { ...v, kind, pages, rights: true, price: Number(v.price) },
                "Submitted for owner review",
              )
            ) {
              f.reset();
              K("Comic");
            }
          } catch (e) {
            M(e.message);
          }
        }}
      >
        <select value={kind} onChange={(e) => K(e.target.value)}>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {["title", "chapter", "lang", "genre"].map((n, i) => (
          <input
            key={n}
            required
            name={n}
            placeholder={
              [
                "Series or asset title",
                "Chapter or version",
                "Language",
                "Genre",
              ][i]
            }
          />
        ))}
        <textarea
          name="summary"
          required
          placeholder="Description and usage rights"
          maxLength={700}
        />
        {text ? (
          <textarea
            name="story"
            required
            placeholder={
              "Separate pages with --- on its own line. For choices use [Open the door](2) to jump to page 2."
            }
          />
        ) : (
          <label>
            Ordered pages · JPEG, PNG or WebP · delivered as WebP
            <input
              name="pictures"
              type="file"
              multiple
              required
              accept="image/png,image/jpeg,image/webp"
            />
          </label>
        )}
        <label>
          Price in ₹ · 0 is free
          <input
            type="number"
            min="0"
            max="10000"
            defaultValue="0"
            name="price"
            required
          />
        </label>
        <label>
          <input type="checkbox" required />I control distribution rights and
          the work is suitable for general audiences.
        </label>
        <button className="hot" disabled={busy}>
          Submit for review
        </button>
      </form>
    </details>
  );
}
function Reader({ page, current, me, act, call, M, admin }) {
  const [pos, set] = use(Math.min(current.page || 0, page.pages.length - 1)),
    [zoom, Z] = use(100),
    [scroll, S] = use(current.kind === "Webtoon");
  function jump(n) {
    if (n < 0 || n >= page.pages.length) return;
    set(n);
    if (me)
      call("page", { id: current.id, page: n }).catch((e) => M(e.message));
    document.querySelector(".leaves")?.scrollTo(0, 0);
  }
  const image = !["Novel", "Interactive"].includes(current.kind);
  return (
    <>
      <div className="reader">
        <div className="tools">
          <button disabled={!pos} onClick={() => jump(pos - 1)}>
            ←
          </button>
          {pos + 1} / {page.pages.length}
          <button
            disabled={pos === page.pages.length - 1}
            onClick={() => jump(pos + 1)}
          >
            →
          </button>
          <button onClick={() => S(!scroll)}>
            {scroll ? "Paged" : "Scroll"}
          </button>
          <button onClick={() => Z(Math.max(60, zoom - 20))}>−</button>
          {zoom}%<button onClick={() => Z(Math.min(220, zoom + 20))}>+</button>
          <button
            title="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.querySelector(".reader").requestFullscreen()
            }
          >
            <Maximize size={16} />
          </button>
          {!image && window.speechSynthesis && (
            <button
              title="Read aloud or stop"
              onClick={() =>
                speechSynthesis.speaking
                  ? speechSynthesis.cancel()
                  : speechSynthesis.speak(
                      new SpeechSynthesisUtterance(page.pages[pos]),
                    )
              }
            >
              <Volume2 size={16} />
            </button>
          )}
        </div>
        <div className="leaves" key={pos + "-" + scroll}>
          {page.pages.map((body, i) =>
            i === pos || (scroll && i > pos) ? (
              <div className="leaf" key={i}>
                {image ? (
                  <img
                    loading="lazy"
                    alt={"Page " + (i + 1)}
                    style={{ width: zoom + "%" }}
                    src={body}
                  />
                ) : (
                  <div style={{ fontSize: zoom / 5 + "px" }}>
                    {body.split(/(\[[^\]]+\]\(\d+\))/g).map((v, j) => {
                      const link = v.match(/^\[(.+)\]\((\d+)\)$/);
                      return link && current.kind === "Interactive" ? (
                        <button
                          key={j}
                          onClick={() => jump(Number(link[2]) - 1)}
                        >
                          {link[1]} →
                        </button>
                      ) : (
                        v
                      );
                    })}
                  </div>
                )}
                {current.kind === "Asset" && (
                  <a download={"playvolt-" + i + ".webp"} href={body}>
                    Download WebP ↓
                  </a>
                )}
                {scroll && me && (
                  <button onClick={() => jump(i)}>Save page {i + 1}</button>
                )}
              </div>
            ) : null,
          )}
        </div>
      </div>
      {me && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await act("post", {
                kind: "Comment",
                id: current.id,
                ...fields(f),
              })
            )
              f.reset();
          }}
        >
          <input
            name="body"
            required
            maxLength={500}
            placeholder="Public comment"
          />
          <button>Post</button>
        </form>
      )}
      {page.comments.map((c) => (
        <p key={c.id}>
          {c.studio} · {c.body}
          {admin && (
            <button
              onClick={async () => {
                await act("resolve", { id: c.id });
                location.reload();
              }}
            >
              Remove
            </button>
          )}
        </p>
      ))}
    </>
  );
}
function Studio({ d, me, login, call, M }) {
  const [text, T] = use(""),
    [output, O] = use(""),
    [busy, B] = use(false);
  return (
    <>
      <div className="feature">
        <small>AI STUDIO</small>
        <h1>From idea to storyboard</h1>
        <p>
          {d.ai
            ? "Prompts go to the configured model provider. Keep private data out of your drafts."
            : "No model connected. You can still outline your work and export a draft locally."}
        </p>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          B(true);
          try {
            O((await call("ai", fields(e.currentTarget))).output);
          } catch (e) {
            M(e.message);
          } finally {
            B(false);
          }
        }}
      >
        <select name="task">
          {[
            "Character study",
            "Panel plan",
            "Dialogue",
            "Game design",
            "Coding help",
            "Translation",
            "Interactive story",
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <textarea
          name="prompt"
          required
          maxLength={3000}
          value={text}
          onChange={(e) => T(e.target.value)}
          placeholder="Describe your idea"
        />
        <button
          type="button"
          onClick={() =>
            O(
              text +
                "\n\nScene 1 · Setting\n\nScene 2 · Conflict\n\nScene 3 · Resolution",
            )
          }
        >
          Create outline template
        </button>
        {me ? (
          <button disabled={!d.ai || busy} className="hot">
            {busy ? "Drafting…" : "Generate with AI"}
          </button>
        ) : null}
      </form>
      {!me && login}
      <textarea
        aria-label="Draft"
        value={output}
        onChange={(e) => O(e.target.value)}
      />
      <a
        download="playvolt-draft.txt"
        href={"data:text/plain;charset=utf-8," + encodeURIComponent(output)}
      >
        Export text ↓
      </a>
    </>
  );
}
function Playroom({ call, M, me, login, go }) {
  const [room, R] = use<any>(),
    [code, C] = use("");
  async function duel(opts = {}) {
    try {
      R(await call("duel", opts));
    } catch (e) {
      M(e.message);
    }
  }
  useEffect(() => {
    if (room?.score == null || room.other != null) return;
    const t = setInterval(() => duel({ code: room.code }), 5000);
    return () => clearInterval(t);
  }, [room]);
  return (
    <>
      <div className="feature">
        <small>PLAYROOM / TWO PLAYERS</small>
        <h1>Tables Rush</h1>
        <p>
          Five multiplication puzzles. Invite a second player with a private
          room code. Rooms last 15 minutes.
        </p>
      </div>
      {!me ? (
        login
      ) : !room ? (
        <div className="tools">
          <button className="hot" onClick={() => duel()}>
            Create room
          </button>
          <input
            placeholder="Room code"
            value={code}
            onChange={(e) => C(e.target.value)}
          />
          <button
            disabled={!code.trim()}
            onClick={() => duel({ code, join: true })}
          >
            Join
          </button>
        </div>
      ) : (
        <div className="sheet">
          <h2>Room {room.code}</h2>
          {room.score == null ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                duel({
                  code: room.code,
                  answers: Object.values(fields(e.currentTarget)).map(Number),
                });
              }}
            >
              {room.pairs.map(([x, y], i) => (
                <label key={i}>
                  {x} × {y}
                  <input type="number" required name={"n" + i} />
                </label>
              ))}
              <button className="hot">Finish round</button>
            </form>
          ) : (
            <p>
              You scored {room.score}/5 ·{" "}
              {room.other == null
                ? "Waiting for your opponent"
                : "Opponent " +
                  room.other +
                  "/5 · " +
                  (room.other === room.score
                    ? "Draw"
                    : room.other < room.score
                      ? "You win"
                      : "Opponent wins")}
            </p>
          )}
          <button onClick={() => R(null)}>Leave room</button>
        </div>
      )}
      <PlayExtras />
      <div className="tools">
        {[
          "Casual",
          "Action",
          "Multiplayer",
          "Simulation",
          "Traditional",
          "Educational",
          "Story",
          "AI-assisted",
        ].map((t) => (
          <button key={t} onClick={() => go("tag/" + t)}>
            {t}
          </button>
        ))}
      </div>
    </>
  );
}
