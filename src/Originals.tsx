import React, { useState as use, useEffect, useRef } from "react";
import "./originals.css";
const random = (n) => Math.floor(Math.random() * n);
function padKey(k: string) {
  return ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].indexOf(k);
}
function Pad({ move, children }) {
  const pos = useRef([0, 0]);
  useEffect(() => {
    const handler = (e) => {
      const d = padKey(e.key);
      if (d >= 0 && e.target.tagName !== "INPUT") {
        e.preventDefault();
        move(d);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [move]);
  return (
    <>
      <div
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          pos.current = [e.clientX, e.clientY];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          let x = e.clientX - pos.current[0],
            y = e.clientY - pos.current[1];
          if (Math.max(Math.abs(x), Math.abs(y)) > 16)
            move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 2 : 0) : y > 0 ? 3 : 1);
        }}
      >
        {children}
      </div>
      <div className="choices">
        {["←", "↑", "→", "↓"].map((a, i) => (
          <button key={a} onClick={() => move(i)}>
            {a}
          </button>
        ))}
      </div>
    </>
  );
}
function Orchard() {
  const fruit = Array.from("🍒🍓🍋🍑🍊🍎🥝🍇🍍🍉");
  function plant(a) {
    let free = a.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    a[free[random(free.length)]] = random(9) ? 1 : 2;
    return a;
  }
  const [a, A] = use(() => plant(plant(Array(16).fill(0)))),
    [score, S] = use(0);
  function slide(d) {
    const b = a.slice();
    for (let j = 0; j < 4; j++) {
      const line = [0, 1, 2, 3].map(
          (i) => [j * 4 + i, i * 4 + j, j * 4 + 3 - i, 12 - i * 4 + j][d],
        ),
        v = line.map((i) => a[i]).filter(Boolean);
      for (let i = 0; i < v.length - 1; i++)
        if (v[i] === v[i + 1]) {
          v[i]++;
          v.splice(i + 1, 1);
        }
      line.forEach((k, i) => (b[k] = v[i] || 0));
    }
    return b;
  }
  const won = a.includes(10),
    lost = !a.includes(0) && [0, 1].every((d) => slide(d).join() === a.join());
  function move(d) {
    if (won || lost) return;
    let b = slide(d);
    if (b.join() === a.join()) return;
    let total =
      score + b.reduce((s, v, i) => s + v * 2 ** v - a[i] * 2 ** a[i], 0);
    S(total);
    localStorage.orchardBest = Math.max(+localStorage.orchardBest || 0, total);
    A(plant(b));
  }
  return (
    <>
      <strong>
        {won
          ? "Watermelon grown!"
          : lost
            ? "No moves left"
            : "Score " + score + " · Best " + (localStorage.orchardBest || 0)}
      </strong>
      <Pad move={move}>
        <div className="fruit">
          {a.map((v, i) => (
            <div
              key={i}
              style={{
                background: v ? "hsl(" + v * 36 + " 54% 32%)" : "#ffffff10",
              }}
            >
              {fruit[v - 1]}
              {v > 0 && <small>{2 ** v}</small>}
            </div>
          ))}
        </div>
      </Pad>
      <div>{fruit.join(" ")}</div>
      {(lost || won) && (
        <button
          onClick={() => {
            A(plant(plant(Array(16).fill(0))));
            S(0);
          }}
        >
          Play again
        </button>
      )}
    </>
  );
}
function Mine() {
  const [depth, D] = use(1);
  return <Cave key={depth} level={depth} next={() => D(depth + 1)} />;
}
function Cave({ level, next }) {
  function make() {
    let a = Array(81).fill(""),
      pool = Array.from({ length: 79 }, (_, i) => i + 1);
    for (const [n, t] of [
      [Math.min(7, level + 2), "💎"],
      [3, "🔋"],
      [12, "🪨"],
      [25, "🟫"],
    ] as const)
      for (let j = 0; j < n; j++) a[pool.splice(random(pool.length), 1)[0]] = t;
    a[80] = "🚪";
    const seen = new Set([0]);
    seen.forEach((i) => {
      for (let j of [i - 1, i + 1, i - 9, i + 9])
        if (
          j >= 0 &&
          j < 81 &&
          Math.abs((i % 9) - (j % 9)) <= 1 &&
          a[j] !== "🪨"
        )
          seen.add(j);
    });
    return seen.size === 69 ? a : make();
  }
  const [map, M] = use<string[]>(make),
    [p, P] = use(0),
    [light, L] = use(48),
    left = map.filter((x) => x === "💎").length,
    win = p === 80 && !left;
  function move(d) {
    const j = p + [-1, -9, 1, 9][d];
    if (
      win ||
      light <= 0 ||
      j < 0 ||
      j > 80 ||
      Math.abs((j % 9) - (p % 9)) > 1 ||
      map[j] === "🪨"
    )
      return;
    L(light + (map[j] === "🔋" ? 14 : map[j] === "🟫" ? -3 : -1));
    P(j);
    if (j !== 80) M(map.map((v, i) => (i === j ? "" : v)));
  }
  return (
    <>
      <strong>
        Depth {level} · 💎 {left} left · 🔥 {Math.max(0, light)}
      </strong>
      <Pad move={move}>
        <div className="mine">
          {map.map((t, i) => (
            <div key={i}>{i === p ? "⛏️" : t}</div>
          ))}
        </div>
      </Pad>
      {win ? (
        <button onClick={next}>Descend deeper →</button>
      ) : light <= 0 ? (
        <button
          onClick={() => {
            P(0);
            M(make());
            L(48);
          }}
        >
          Lamp out · Retry
        </button>
      ) : left ? (
        "Collect gems, then reach the lift"
      ) : (
        "Head for the lift!"
      )}
    </>
  );
}
function Prism() {
  const colors = [
    "#ff497e",
    "#47caff",
    "#ffce48",
    "#96e849",
    "#b783ff",
    "#ff813a",
  ];
  const [level, L] = use(1),
    [sel, S] = use(-1),
    [history, H] = use<string[][]>([]);
  const n = 3 + Math.floor((level - 1) / 2);
  const start = Array.from({ length: n }, (_, i) =>
    [0, 1, 2, 3].map((j) => (i + j * (level % 2 ? 1 : n - 1)) % n).join(""),
  ).concat("", "");
  const a = history.at(-1) || start;
  const won = a.every((t) => !t || (t.length === 4 && new Set(t).size === 1));
  function turn(i) {
    if (won) return;
    if (sel < 0) {
      if (a[i]) S(i);
      return;
    }
    const b = a.slice();
    S(-1);
    if (
      sel === i ||
      b[i].length === 4 ||
      (b[i] && b[i].at(-1) !== b[sel].at(-1))
    )
      return;
    do {
      b[i] += b[sel].slice(-1);
      b[sel] = b[sel].slice(0, -1);
    } while (b[sel] && b[i].length < 4 && b[i].at(-1) === b[sel].at(-1));
    H([...history, b]);
  }
  return (
    <>
      <strong>
        Cellar {level}/8 · {history.length} pours
      </strong>
      <div className="flasks">
        {a.map((t, i) => (
          <button
            aria-label={"Flask " + (i + 1)}
            key={i}
            className={sel === i ? "selected" : ""}
            onClick={() => turn(i)}
          >
            {Array.from(t).map((v, j) => (
              <i key={j} style={{ background: colors[+v] }} />
            ))}
          </button>
        ))}
      </div>
      <div className="choices">
        {won ? (
          <button
            onClick={() => {
              H([]);
              L((level % 8) + 1);
            }}
          >
            {level === 8 ? "All clear · Replay" : "Next cellar →"}
          </button>
        ) : (
          <>
            <button
              disabled={!history.length}
              onClick={() => {
                S(-1);
                H(history.slice(0, -1));
              }}
            >
              Undo
            </button>
            <button
              onClick={() => {
                H([]);
                S(-1);
              }}
            >
              Reset
            </button>
          </>
        )}
      </div>
    </>
  );
}
const types = ["🏹", "❄️", "💣"],
  prices = [30, 40, 55];
function Keep() {
  const [type, T] = use(0),
    [running, R] = use(false),
    [paused, P] = use(false);
  const [s, set] = use<any>({
    gold: 100,
    hp: 10,
    wave: 0,
    units: [],
    posts: Array(12).fill(null),
    time: 0,
  });
  const over = s.hp <= 0 || (s.wave === 12 && !running);
  useEffect(() => {
    if (!running || paused || over) return;
    let timer = setInterval(
      () =>
        set((old) => {
          let { gold, hp, wave, time } = old;
          let units = old.units.map((u) => ({ ...u })),
            posts = old.posts.map((t) => t && { ...t, cd: t.cd - 1 });
          if (time % 21 === 0 && time / 21 < 5 + wave)
            units.push({
              lane: (time / 21 + wave) % 3,
              x: 99,
              hp: 4 + wave * 2,
              slow: 0,
            });
          posts.forEach((t, i) => {
            if (!t || t.cd > 0) return;
            const u = units.find(
              (u) =>
                u.hp > 0 &&
                u.lane === Math.floor(i / 4) &&
                Math.abs(u.x - ((i % 4) * 23 + 14)) < 34,
            );
            if (!u) return;
            t.cd = [6, 10, 18][t.type];
            u.hp -= [2, 2, 7][t.type] * t.level;
            if (t.type === 1) u.slow = 22;
            if (t.type === 2)
              units.forEach((v) => {
                if (v !== u && u.lane === v.lane && Math.abs(v.x - u.x) < 21)
                  v.hp -= 4 * t.level;
              });
          });
          units = units.filter((u) => {
            if (u.hp <= 0) {
              gold += 6;
              return false;
            }
            u.x -= (u.slow-- > 0 ? 0.5 : 1) * (1 + wave * 0.04);
            if (u.x < 3) {
              hp--;
              return false;
            }
            return true;
          });
          return { gold, hp, wave, units, posts, time: time + 1 };
        }),
      65,
    );
    return () => clearInterval(timer);
  }, [running, paused, over]);
  useEffect(() => {
    if (running && s.time > 21 * (4 + s.wave) && !s.units.length) {
      R(false);
      set((v) => ({ ...v, gold: v.gold + 24 }));
    }
  }, [s, running]);
  function buy(i) {
    const t = s.posts[i],
      cost = t ? 25 * t.level : prices[type];
    if (over || cost > s.gold || t?.level === 4) return;
    set({
      ...s,
      gold: s.gold - cost,
      posts: s.posts.map((v, j) =>
        i !== j
          ? v
          : t
            ? { ...t, level: t.level + 1 }
            : { type, level: 1, cd: 0 },
      ),
    });
  }
  return (
    <>
      <strong>
        Wave {s.wave}/12 · ❤️ {Math.max(0, s.hp)} · 🪙 {s.gold}
      </strong>
      <div className="choices">
        {types.map((v, i) => (
          <button
            className={type === i ? "selected" : ""}
            key={i}
            onClick={() => T(i)}
          >
            {v} {prices[i]}
          </button>
        ))}
      </div>
      <div className="lanes">
        {[0, 1, 2].map((l) => (
          <div key={l}>
            <div className="plots">
              {s.posts.slice(l * 4, l * 4 + 4).map((v, i) => (
                <button key={i} onClick={() => buy(l * 4 + i)}>
                  {v ? types[v.type] + v.level : "＋"}
                </button>
              ))}
            </div>
            <div className="road">
              🏰
              {s.units
                .filter((u) => u.lane === l)
                .map((u, i) => (
                  <span key={i} style={{ left: u.x + "%" }}>
                    {u.slow > 0 ? "🥶" : "👹"}
                    <small>{u.hp}</small>
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
      {over ? (
        <strong>
          {s.hp <= 0
            ? "Keep fallen · Restart above"
            : "Victory! The keep stands."}
        </strong>
      ) : (
        <button
          onClick={() => {
            if (running) P(!paused);
            else {
              set({ ...s, wave: s.wave + 1, time: 0 });
              R(true);
            }
          }}
        >
          {running
            ? paused
              ? "Resume"
              : "Pause"
            : "Start wave " + (s.wave + 1)}
        </button>
      )}
      <small>Upgrade costs 25 × tower level · Max level 4</small>
    </>
  );
}
export default function Original({ code }) {
  const Component = {
    "native-9": Prism,
    "native-12": Orchard,
    "native-13": Mine,
    "native-11": Keep,
  }[code];
  return (
    <div
      className="original"
      style={{
        backgroundImage:
          "linear-gradient(#0b0b22db,#0b0b22ef),url(/cover" +
          code.split("-")[1] +
          ".webp)",
      }}
    >
      <Component />
    </div>
  );
}
