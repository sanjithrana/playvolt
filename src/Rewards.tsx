import React, { useState as use, useEffect, useRef } from "react";
import {
  Bell,
  Backpack,
  Heart,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Cloud,
  Box,
  UserRound,
  X,
} from "lucide-react";
import "./rewards.css";
const names = [
  "Soccer Ball",
  "Moonshot",
  "Wild Bloom",
  "Fire Drake",
  "Polar Peak",
  "Treasure Cove",
  "Storm Rider",
  "Midnight Castle",
  "Solar Crown",
  "Deep Orbit",
  "Prism Heart",
];
const icons = [
  "⚽",
  "🚀",
  "🌸",
  "🐉",
  "🏔️",
  "🏴‍☠️",
  "⚡",
  "🏰",
  "👑",
  "🪐",
  "💎",
];
const tier = (i) => Math.floor(i / 3),
  rarity = (i) => ["Common", "Uncommon", "Rare", "Epic"][tier(i)];
const color = (i) => ["#adc4ea", "#40e7b3", "#53bbff", "#ce8bff"][tier(i)];
const total = (i) => (7 + i) ** 2;
const count = (w, i) => w?.cells[i]?.length || 0;
const done = (w, i) => count(w, i) === total(i);
const tabs = ["Quests", "Canvases", "Hall of Arts"];
const ref = new URLSearchParams(location.search).get("ref");
if (ref && /^[a-f0-9]{16}$/.test(ref)) sessionStorage.pvRef = ref;
function Art({ i }) {
  return (
    <div className="prize" style={{ "--glow": color(i) } as any}>
      <span>{icons[i]}</span>
    </div>
  );
}
function Modal({ close, children }) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    el.current.showModal();
  }, []);
  return (
    <dialog
      ref={el}
      className="vault"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <button className="rx" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
function Gallery({ i, close }) {
  const [spin, set] = use(0);
  return (
    <Modal close={close}>
      <div className="framed" key={spin}>
        <Art i={i} />
      </div>
      <h2>{names[i]}</h2>
      <p>
        {rarity(i)} · {total(i)} cells · Saved in PlayVolt Backpack
      </p>
      <button className="rb" onClick={() => set(spin + 1)}>
        Replay reveal
      </button>
    </Modal>
  );
}
export function RewardMenu({ w, me, go, route, api, setW }) {
  const [open, O] = use(""),
    [q, Q] = use(""),
    [card, C] = use(-1),
    root = useRef(null);
  useEffect(() => {
    O("");
    Q("");
  }, [route, me?.id]);
  useEffect(() => {
    const out = (e) => {
      if (!root.current?.contains(e.target) || e.key === "Escape") O("");
    };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", out);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", out);
    };
  }, []);
  function toggle(s) {
    O(open === s ? "" : s);
    Q("");
  }
  function jump(s) {
    O("");
    go(s);
  }
  return (
    <div className="rw" ref={root}>
      <button
        title="Notifications"
        onClick={() => {
          toggle("Updates");
          if (w?.unread)
            api("rewards", { action: "seen" })
              .then((r) => setW(r.wallet))
              .catch(() => {});
        }}
      >
        <Bell size={18} />
        {!!w?.unread && <i />}
      </button>
      <button title="Favorites" onClick={() => jump("favorites")}>
        <Heart size={18} />
      </button>
      <button
        className="coin"
        title="Pixel Hub"
        onClick={() => toggle("Pixels")}
      >
        <Box size={20} />
        {w?.balance || 0} <span>Pixels ▾</span>
      </button>
      <button
        title={me ? "Backpack" : "Sign in"}
        onClick={() => (me ? toggle("Backpack") : jump("pixels/account"))}
      >
        {me ? (
          <Backpack size={20} />
        ) : (
          <>
            <UserRound size={18} />
            <span>Sign in</span>
          </>
        )}
      </button>
      {open && (
        <div className="rpop">
          <h2>{open === "Pixels" ? (w?.balance || 0) + " Pixels" : open}</h2>
          {open === "Updates" && (
            <p>
              {w
                ? w.earned +
                  " Pixels earned so far. " +
                  names.filter((_, i) => done(w, i)).length +
                  " cards collected."
                : "Sign in to receive quest updates."}
            </p>
          )}
          {open === "Backpack" ? (
            <>
              <input
                placeholder="Search items"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
              {"pixels".includes(q.toLowerCase()) && (
                <button onClick={() => toggle("Wallet")}>
                  <Box />
                  {w.balance} Pixels
                </button>
              )}
              {names.map(
                (n, i) =>
                  done(w, i) &&
                  n.toLowerCase().includes(q.toLowerCase()) && (
                    <button key={i} onClick={() => C(i)}>
                      {icons[i]} {n}
                    </button>
                  ),
              )}
              <button onClick={() => jump("pixels/1")}>
                Collect more cards →
              </button>
            </>
          ) : open === "Wallet" ? (
            <p>
              {w?.balance} available · {w?.earned} earned
              <br />
              PlayVolt issues non-transferable Pixels for quests. Spend one per
              canvas cell.
            </p>
          ) : (
            tabs.map((t, i) => (
              <button key={t} onClick={() => jump("pixels/" + i)}>
                {t}{" "}
                <b>
                  {i === 0
                    ? (w?.quests.filter((x) => x.n === x.max).length || 0) +
                      Number(!!w?.played) +
                      "/12"
                    : names.filter((_, j) => done(w, j) === (i === 2))
                        .length}{" "}
                  →
                </b>
              </button>
            ))
          )}
          <button className="rb" onClick={() => jump("pixels/account")}>
            {me ? me.studio + " · Account" : "Sign in or join"}
          </button>
        </div>
      )}
      {card >= 0 && <Gallery i={card} close={() => C(-1)} />}
    </div>
  );
}
export function Social({ game, api, me, setW, go, discussion = false }) {
  const [s, S] = use<any>({ comments: [] }),
    [open, O] = use(discussion ? "chat" : ""),
    [err, E] = use("");
  async function send(p = {}) {
    try {
      const r = await api("rewards", { game, ...p });
      S(r.social);
      if (r.wallet) setW(r.wallet);
      E("");
      return true;
    } catch (e) {
      E(e.message);
    }
  }
  useEffect(() => {
    send();
    if (!me || discussion) return;
    let active = 0;
    const input = () => {
      if (!active) send({ action: "pulse" });
      active = Date.now();
    };
    const listen = (e) => {
      if (e.target.closest?.(".social,header,nav")) return;
      if (
        e.target.closest?.("canvas,.temple") ||
        document.activeElement?.tagName === "IFRAME" ||
        (e.type === "keydown" && e.target.tagName !== "INPUT")
      )
        input();
    };
    window.addEventListener("keydown", listen);
    window.addEventListener("pointerdown", listen);
    const timer = setInterval(() => {
      if (
        !document.hidden &&
        (Date.now() - active < 30000 ||
          document.activeElement?.tagName === "IFRAME")
      )
        inputPulse();
      else active = 0;
    }, 5000);
    function inputPulse() {
      active = active || Date.now();
      send({ action: "pulse" });
    }
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", listen);
      window.removeEventListener("pointerdown", listen);
    };
  }, [game, me?.id]);
  return (
    <div className="social">
      <div>
        {[ThumbsUp, ThumbsDown].map((Icon, i) => {
          const v = i ? -1 : 1;
          return (
            <button
              key={v}
              title={i ? "Dislike" : "Like"}
              aria-pressed={s.vote === v}
              onClick={() =>
                me
                  ? send({ action: "vote", vote: s.vote === v ? 0 : v })
                  : go("pixels/account")
              }
            >
              <Icon size={19} />
              {(i ? s.down : s.up) || 0}
            </button>
          );
        })}
        <button
          title="Save status"
          onClick={() => O(open === "save" ? "" : "save")}
        >
          <Cloud size={21} />
        </button>
        <button
          title="Comments"
          onClick={() => O(open === "chat" ? "" : "chat")}
        >
          <MessageSquare size={18} />
          {s.comments.length}
        </button>
      </div>
      {open === "save" && (
        <p>
          Supported game saves stay in this browser.{" "}
          {me
            ? "Pixels and cards sync with your PlayVolt account."
            : "Sign in to collect Pixels."}
        </p>
      )}
      {open === "chat" && (
        <section>
          {me ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (await send({ action: "comment", body: f.comment.value }))
                  f.reset();
              }}
            >
              <input
                name="comment"
                required
                maxLength={300}
                placeholder="Add a public comment"
              />
              <button className="rb">Post</button>
            </form>
          ) : (
            <button onClick={() => go("pixels/account")}>
              Sign in to comment
            </button>
          )}
          {s.comments.map((c) => (
            <p key={c.id}>
              <b>{c.studio}</b> · {c.body}
            </p>
          ))}
        </section>
      )}
      {err}
    </div>
  );
}
export function Hub({ w, me, go, route, mutate, api, setW }) {
  const [, tab, id] = route.split("/"),
    i = Number(id);
  const [join, J] = use(false),
    [copied, P] = use(false),
    [card, C] = use(-1);
  const url =
    location.origin + location.pathname + "?ref=" + w?.code + "#pixels/account";
  const achieved =
    (w?.quests.filter((x) => x.n === x.max).length || 0) + Number(!!w?.played);
  return (
    <div className="hub">
      <h1>
        Pixel Hub{" "}
        <small>
          ◇ {w?.balance || 0} available · {w?.earned || 0} earned
        </small>
      </h1>
      <div className="rtabs">
        {tabs.map((t, j) => (
          <button
            key={j}
            aria-pressed={tab === String(j)}
            onClick={() => go("pixels/" + j)}
          >
            {t}{" "}
            <b>
              {j === 0
                ? achieved + "/12"
                : names.filter((_, k) => done(w, k) === (j === 2)).length}
            </b>
          </button>
        ))}
        <button onClick={() => go("store")}>Rewards Store →</button>
      </div>
      {!me ? (
        <form
          className="panel login"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await mutate(
                "account",
                {
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  mode: join ? "player" : "login",
                  ref: sessionStorage.pvRef,
                },
                "Welcome to PlayVolt",
              )
            ) {
              sessionStorage.removeItem("pvRef");
              go("pixels/0");
            }
          }}
        >
          <h2>{join ? "Create a player account" : "Sign in to PlayVolt"}</h2>
          <p>
            Earn 60 Pixels when you join. Reveal art and keep cards in your
            backpack.
          </p>
          {join && (
            <input
              name="studio"
              placeholder="Public player name"
              required
              maxLength={48}
            />
          )}
          <input type="email" name="email" placeholder="Email" required />
          <input
            type="password"
            name="password"
            minLength={10}
            required
            placeholder="Password · 10+ characters"
          />
          <button className="rb">{join ? "Join PlayVolt" : "Sign in"}</button>
          <button type="button" onClick={() => J(!join)}>
            {join ? "Already registered? Sign in" : "Create player account"}
          </button>
        </form>
      ) : !w ? (
        <p>Restart the PlayVolt server to enable rewards.</p>
      ) : tab === "1" && names[i] ? (
        <Reveal {...{ i, w, go, api, setW }} />
      ) : tab === "1" || tab === "2" ? (
        <>
          <p>
            {tab === "1"
              ? "Reveal each square for one Pixel. Finish a canvas to keep its card."
              : "Select a collected card to inspect it."}
          </p>
          <div className="rg artlist">
            {names.map((n, j) =>
              tab === "2" && !done(w, j) ? null : (
                <button
                  className="panel"
                  style={{ borderColor: color(j) }}
                  key={n}
                  onClick={() => (tab === "2" ? C(j) : go("pixels/1/" + j))}
                >
                  <small style={{ color: color(j) }}>
                    {rarity(j)} · {count(w, j)}/{total(j)}
                  </small>
                  <div className="mini">
                    <Art i={j} />
                    {!done(w, j) && (
                      <div
                        className="mask"
                        style={{
                          backgroundSize:
                            100 / (7 + j) + "% " + 100 / (7 + j) + "%",
                        }}
                      />
                    )}
                  </div>
                  {n}
                </button>
              ),
            )}
          </div>
          {tab === "2" && !names.some((_, j) => done(w, j)) && (
            <button className="rb" onClick={() => go("pixels/1")}>
              Start your first canvas
            </button>
          )}
          {card >= 0 && <Gallery i={card} close={() => C(-1)} />}
        </>
      ) : tab === "0" ? (
        <>
          <p>
            Rewards arrive automatically. Daily quests reset at midnight UTC.
            Weeks start Monday.
          </p>
          <div className="rg">
            {w.quests.map((x) => (
              <div key={x.name} className="panel">
                <strong>+{x.value} ◇</strong>
                <h2>{x.name}</h2>
                {x.desc}
                <progress value={x.n} max={x.max} />
                <small>
                  {x.cycle} · {x.n} / {x.max}{" "}
                  {x.n === x.max ? "✓ Achieved" : ""}
                </small>
                <button
                  onClick={() =>
                    go(
                      x.name === "Daily reader"
                        ? "library"
                        : x.name === "Collector"
                          ? "pixels/1"
                          : "all games",
                    )
                  }
                >
                  {x.name === "Daily reader"
                    ? "Library"
                    : x.name === "Collector"
                      ? "Canvases"
                      : "Browse games"}{" "}
                  →
                </button>
              </div>
            ))}
            <div className="panel">
              <strong>+50 ◇</strong>
              <h2>Invite a friend</h2>Earn Pixels when a new player joins via
              your link and plays.{" "}
              <p>
                {w.invited} joined · {w.played} played
              </p>
              <input readOnly value={url} onFocus={(e) => e.target.select()} />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    P(true);
                  } catch {
                    prompt("Copy link", url);
                  }
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="panel">
          <h2>{me.studio}</h2>
          <p>
            {me.email} · {me.role}
          </p>
          <button
            className="rb"
            onClick={() => mutate("logout", {}, "Signed out")}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
function Reveal({ i, w, go, api, setW }) {
  const [error, E] = use(""),
    pending = useRef(new Set<number>()),
    busy = useRef(false),
    drag = useRef(false);
  const cells = w.cells[i] || [],
    left = total(i) - cells.length;
  async function flush() {
    if (busy.current || !pending.current.size) return;
    busy.current = true;
    const indices = Array.from(pending.current);
    pending.current.clear();
    try {
      const r = await api("rewards", { action: "reveal", card: i, indices });
      setW(r.wallet);
      E("");
    } catch (e) {
      E(e.message);
    } finally {
      busy.current = false;
      flush();
    }
  }
  function add(k) {
    if (cells.includes(k)) return;
    if (!w.balance) {
      E("Earn more Pixels first");
      return;
    }
    pending.current.add(k);
    setTimeout(flush, 80);
  }
  return (
    <div className="rg reveal">
      <div
        className={left ? "board" : "board framed"}
        style={{ gridTemplateColumns: "repeat(" + (7 + i) + ",1fr)" }}
        onPointerDown={(e) => {
          drag.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const k = (e.target as HTMLElement).dataset.cell;
          if (k) add(+k);
        }}
        onLostPointerCapture={() => (drag.current = false)}
        onPointerMove={(e) => {
          if (drag.current) {
            const k = document
              .elementFromPoint(e.clientX, e.clientY)
              ?.getAttribute("data-cell");
            if (k) add(+k);
          }
        }}
      >
        <Art i={i} />
        {Array.from({ length: total(i) }, (_, k) => (
          <button
            key={k}
            aria-label={"Cell " + (k + 1)}
            data-cell={k}
            disabled={cells.includes(k)}
            onClick={() => add(k)}
          />
        ))}
      </div>
      <div className="panel">
        <strong>{rarity(i)}</strong>
        <h2>{names[i]}</h2>
        <h1>{Math.floor((100 * cells.length) / total(i))}%</h1>
        <progress value={cells.length} max={total(i)} />
        {cells.length} / {total(i)} cells · {left} Pixels left to reveal
        <p>
          {left
            ? "Tap or drag to spend one Pixel per cell."
            : "Card unlocked ✓ Saved in your backpack."}
        </p>
        <p>{error}</p>
        <button
          className="rb"
          onClick={() => go(left ? "pixels/0" : "pixels/2")}
        >
          {left ? "Earn Pixels" : "View in Hall of Arts"}
        </button>
      </div>
    </div>
  );
}
