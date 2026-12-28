import { Social } from "./Rewards";
import React, { useState, useEffect } from "react";
import {
  House,
  Gamepad2,
  BookOpen,
  Library,
  Clapperboard,
  Headphones,
  Route,
  Brain,
  MessagesSquare,
  Gift,
  Wallet,
  UserRound,
  Store,
  PenTool,
  Crown,
  LayoutGrid,
  ArrowUpRight,
  Compass,
  BookMarked,
  Play,
  Pause,
} from "lucide-react";
import "./destinations.css";
const destinations = [
  ["Home", "home", House],
  ["Games", "all games", Gamepad2],
  ["Catalog", "library/catalog", Compass],
  ["Comics", "library/catalog/comics", BookOpen],
  ["Novels", "library/catalog/novels", Library],
  ["Watch", "watch", Clapperboard],
  ["Listen", "library/catalog/audio", Headphones],
  ["Quiz", "playroom", Brain],
  ["Stories", "library/stories", Route],
  ["Community", "community", MessagesSquare],
  ["Rewards", "pixels/0", Gift],
  ["Wallet", "wallet", Wallet],
  ["Profile", "profile", UserRound],
  ["Market", "marketplace", Store],
  ["Creators", "creator", PenTool],
  ["Premium", "premium", Crown],
  ["More", "more", LayoutGrid],
] as const;
const extras = [
  "Listen",
  "Library",
  "Playroom",
  "AI Studio",
  "Discovery",
  "Most played",
  "Best rated",
  "All tags",
  "Family picks",
  "Updates",
  "Favorites",
  "Recently Played",
  "Publishers",
  "Developer",
  "Help",
];
export function TopLinks({ route, go, compact = false }) {
  const [expanded, E] = useState(false);
  const active = route.startsWith("game/") ? "all games" : route || "home";
  return (
    <div
      className={"destinations" + (compact ? " compact" : "")}
      role="navigation"
      aria-label="Explore PlayVolt"
    >
      <div className="destList">
        {destinations.map(([title, to, Icon], i) => (
          <button
            key={title}
            style={
              {
                "--hue": [
                  166, 181, 32, 271, 345, 200, 46, 294, 220, 42, 161, 14, 194,
                  50, 177,
                ][i],
              } as React.CSSProperties
            }
            aria-current={active === to ? "page" : undefined}
            aria-expanded={to === "more" ? expanded : undefined}
            onClick={() => {
              if (to === "more") E(!expanded);
              else {
                E(false);
                go(to);
              }
            }}
          >
            <Icon size={19} />
            {title}
          </button>
        ))}
      </div>
      {expanded && (
        <div className="destMore">
          {extras.map((t) => (
            <button
              key={t}
              onClick={() => {
                E(false);
                go(t);
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function HomePicks({ go }) {
  return (
    <div className="picks">
      <button className="kitePick" onClick={() => go("library/-1")}>
        <small>FEATURED COMIC</small>
        <b>The Kite Keeper</b>
        <span>
          Read now <ArrowUpRight size={16} />
        </span>
        <i />
      </button>
      <button className="quizPick" onClick={() => go("playroom")}>
        <small>TWO PLAYERS</small>
        <b>Tables Rush</b>
        <span>
          Start a quiz <ArrowUpRight size={16} />
        </span>
        <i>×</i>
      </button>
    </div>
  );
}
export function Destination({ route, api, games, go, me, w, setW }) {
  const [topic, openTopic] = useState<any>(null);
  const [books, B] = useState<any[]>([]),
    [msg, M] = useState(""),
    [speaking, S] = useState(0),
    [query, Q] = useState("");
  useEffect(() => {
    let alive = true;
    if (route === "listen")
      api("worlds", { action: "browse" })
        .then((r) => {
          if (alive)
            B(r.items.filter((x) => x.kind === "Novel" && x.status === "Live"));
        })
        .catch((e) => M(e.message));
    return () => {
      alive = false;
      if (route === "listen") window.speechSynthesis?.cancel();
    };
  }, []);
  async function listen(x) {
    if (!window.speechSynthesis) {
      M("This browser has no speech playback. Open the text to read it.");
      return;
    }
    speechSynthesis.cancel();
    S(0);
    M("");
    if (speaking === x.id) return;
    try {
      const { pages } = await api("worlds", { action: "read", id: x.id });
      if (location.hash !== "#listen") return;
      const speech = new SpeechSynthesisUtterance(pages.join("\n"));
      speech.lang =
        { English: "en-IN", Hindi: "hi-IN", Telugu: "te-IN" }[x.lang] ||
        navigator.language;
      speech.onend = () => S(0);
      speech.onerror = (e) => {
        if (!["canceled", "interrupted"].includes(e.error)) {
          S(0);
          M("Voice unavailable. Try another browser or read the text.");
        }
      };
      S(x.id);
      speechSynthesis.speak(speech);
    } catch (e) {
      M(e.message);
    }
  }
  return (
    <section className="destPage">
      <h1>
        {
          {
            watch: "Watch",
            listen: "Listen",
            community: "Community",
            wallet: "My wallet",
          }[route]
        }
      </h1>
      <p>
        {
          {
            watch: "Short gameplay previews from PlayVolt Originals.",
            listen: "Listen to novels with your device’s reading voice.",
            community:
              "Pick a game to join its discussion. Sign in to post a comment.",
            wallet:
              "Earn Pixels through quests and reading. Use them to reveal collectible art.",
          }[route]
        }
      </p>
      {msg && <p role="status">{msg}</p>}
      {route === "wallet" ? (
        <div className="balanceBox">
          <Wallet />
          <b>{w?.balance || 0} Pixels</b>
          <p>
            {w?.earned || 0} earned · {(w?.earned || 0) - (w?.balance || 0)}{" "}
            spent
          </p>
          <div className="destMore">
            {!me && (
              <button onClick={() => go("pixels/account")}>Sign in</button>
            )}
            <button onClick={() => go("store")}>
              Rewards Store · {w?.loyalty || 0} loyalty points
            </button>
            <button onClick={() => go("pixels/0")}>Earn Pixels</button>
            <button onClick={() => go("pixels/1")}>Reveal art</button>
            <button onClick={() => go("pixels/2")}>My collection</button>
          </div>
          <p>
            Pixels are account rewards. They cannot be transferred or withdrawn
            as cash.
          </p>
        </div>
      ) : route === "watch" ? (
        <div className="destCards">
          {games
            .filter((g) => ["native0", "native2"].includes(g.code))
            .map((g) => (
              <div key={g.id}>
                <video
                  controls
                  playsInline
                  preload="none"
                  poster={g.cover}
                  src={"/" + g.code + ".mp4"}
                />
                <button onClick={() => go("game/" + g.id)}>
                  <Play size={16} />
                  Play {g.title}
                </button>
              </div>
            ))}
        </div>
      ) : route === "listen" ? (
        <div className="destCards">
          {books.map((x) => (
            <div key={x.id}>
              <small>
                {x.lang} · {x.studio}
              </small>
              <h2>{x.title}</h2>
              <p>{x.summary}</p>
              <div className="destMore">
                <button onClick={() => listen(x)}>
                  <Headphones size={17} />
                  {speaking === x.id ? "Stop" : "Listen"}
                </button>
                <button onClick={() => go("library/" + x.id)}>Read</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {topic ? (
            <>
              <h2>{topic.title}</h2>
              <div className="destMore">
                <button onClick={() => openTopic(null)}>
                  ← All discussions
                </button>
                <button onClick={() => go("game/" + topic.id)}>
                  Play game
                </button>
              </div>
              <Social game={topic.id} discussion {...{ api, me, setW, go }} />
            </>
          ) : (
            <>
              <input
                placeholder="Find a game discussion"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <div className="destCards">
                {games
                  .filter((g) =>
                    g.title.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        openTopic(g);
                        window.scrollTo(0, 0);
                      }}
                    >
                      <img loading="lazy" src={g.cover} alt="" />
                      {g.title}
                      <MessagesSquare size={17} />
                    </button>
                  ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
