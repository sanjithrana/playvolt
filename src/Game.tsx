import React, { useState, useRef, useEffect } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
const clamp = (n: number, l: number, h: number) => Math.max(l, Math.min(h, n));
const read = (s: string) => Number(localStorage.getItem(s)) || 0;
let audio: AudioContext;
function beep(freq: number, d = 0.09) {
  if (read("mute") || !window.AudioContext) return;
  audio ??= new AudioContext();
  let o = audio.createOscillator(),
    a = audio.createGain();
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(freq * 1.4, audio.currentTime + d);
  a.gain.setValueAtTime(0.04, audio.currentTime);
  a.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d);
  o.connect(a);
  a.connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + d);
}
function temple(level: number) {
  const n = 3 + Math.floor(level / 3),
    board = Array(n * n).fill(0);
  let seed = level + 56;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 1; i < board.length; i++) {
    let up = i >= n && (!(i % n) || rand() > 0.5);
    board[i] |= up ? 1 : 8;
    board[i - (up ? n : 1)] |= up ? 4 : 2;
  }
  return board.map((v) => rotate(v, Math.floor(rand() * 4)));
}
function rotate(v: number, k = 1) {
  return ((v << k) | (v >> (4 - k))) & 15;
}
function Sun() {
  const [level, L] = useState(Math.min(11, read("temple"))),
    [tiles, T] = useState(() => temple(level)),
    [moves, M] = useState(0);
  let n = Math.sqrt(tiles.length),
    lit = new Set([0]);
  lit.forEach((i) =>
    [-n, 1, n, -1].forEach((d, k) => {
      let j = i + d;
      if (
        Math.abs((j % n) - (i % n)) <= 1 &&
        tiles[i] & (1 << k) &&
        tiles[j] & (1 << ((k + 2) % 4))
      )
        lit.add(j);
    }),
  );
  let won = lit.size === tiles.length;
  function load(l: number) {
    L(l);
    T(temple(l));
    M(0);
    localStorage.setItem("temple", String(l));
  }
  return (
    <div className="temple">
      <b>
        Temple {level + 1} / 12 · {lit.size} of {tiles.length} lit · {moves}{" "}
        moves
      </b>
      <div
        className="tiles"
        style={{ gridTemplateColumns: "repeat(" + n + ",1fr)" }}
      >
        {tiles.map((v, i) => (
          <button
            key={i}
            aria-label={"Turn tile " + (i + 1)}
            className={lit.has(i) ? "lit" : ""}
            disabled={won}
            onClick={() => {
              T(tiles.map((x, j) => (j === i ? rotate(x) : x)));
              M(moves + 1);
              beep(230 + lit.size * 20);
            }}
          >
            <svg viewBox="0 0 100 100">
              {["50,0", "100,50", "50,100", "0,50"].map((p, k) =>
                v & (1 << k) ? (
                  <polyline
                    key={p}
                    points={"50,50 " + p}
                    stroke="currentColor"
                    strokeWidth="11"
                  />
                ) : null,
              )}
              <circle
                cx="50"
                cy="50"
                r={i ? 13 : 24}
                fill={i ? "currentColor" : "orange"}
              />
              <circle cx="50" cy="50" r="6" fill="#163236" />
            </svg>
          </button>
        ))}
      </div>
      <footer>
        {won ? (
          <button className="primary" onClick={() => load((level + 1) % 12)}>
            {level === 11
              ? "All temples restored · Replay"
              : "Temple restored · Next level"}
          </button>
        ) : (
          <>
            Turn tiles to connect every node to the sun.
            <button onClick={() => load(level)}>Reset</button>
          </>
        )}
      </footer>
    </div>
  );
}
type Object2D = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: string;
  hp: number;
  r: number;
  age: number;
};
function Flight({ race }: { race: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null),
    [paused, P] = useState(false),
    [muted, U] = useState(read("mute")),
    pause = useRef(false);
  function toggle(v: boolean) {
    pause.current = v;
    P(v);
  }
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!,
      keys = new Set<string>(),
      best = race ? "gateBest" : "starBest";
    let x = 400,
      y = 396,
      tx = x,
      ty = y,
      t = 0,
      score = 0,
      life = 5,
      inv = 0,
      level = 1,
      power = 1,
      streak = 0,
      mode = "start",
      clock = 0,
      frame = 0,
      objs: Object2D[] = [],
      drag = false;
    const art = new Image();
    art.src = race ? "/art2.webp" : "/art0.webp";
    const cyan = "#54fff1",
      pink = "#ff537e",
      gold = "#ffe26d";
    const add = (
      kind: string,
      x: number,
      y: number,
      vx: number,
      vy: number,
      r: number,
      hp = 1,
    ) => objs.push({ kind, x, y, vx, vy, r, hp, age: 0 });
    function spark(x: number, y: number) {
      for (let i = 0; i < 15; i++)
        add(
          "spark",
          x,
          y,
          Math.random() * 7 - 3.5,
          Math.random() * 7 - 3.5,
          Math.random() * 4,
        );
    }
    function start() {
      if (mode === "playing" || pause.current) return;
      if (mode !== "stage") {
        life = 5;
        level = 1;
        power = 1;
        streak = score = 0;
      } else {
        level++;
        life = Math.min(5, life + 1);
      }
      mode = "playing";
      objs = [];
      t = inv = 0;
      x = tx = 400;
      y = ty = 396;
      beep(500);
    }
    function point(e: PointerEvent) {
      let r = c.getBoundingClientRect();
      tx = ((e.clientX - r.left) * 800) / r.width;
      ty =
        ((e.clientY - r.top) * 480) / r.height -
        (e.pointerType === "touch" ? 36 : 0);
    }
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId);
      drag = true;
      start();
      point(e);
    };
    c.onpointermove = (e) => {
      if (drag) point(e);
    };
    c.onpointerup = c.onpointercancel = () => (drag = false);
    function down(e: KeyboardEvent) {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      let k = e.key.toLowerCase();
      if (k === "p") toggle(!pause.current);
      if (
        [
          "arrowleft",
          "arrowright",
          "arrowup",
          "arrowdown",
          "a",
          "d",
          "w",
          "s",
          " ",
        ].includes(k)
      ) {
        e.preventDefault();
        keys.add(k);
        start();
      }
    }
    function up(e: KeyboardEvent) {
      keys.delete(e.key.toLowerCase());
    }
    function blur() {
      keys.clear();
      if (mode === "playing") toggle(true);
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    function hit() {
      if (inv) return;
      life--;
      power = Math.max(1, power - 1);
      inv = 85;
      spark(x, y);
      beep(65, 0.25);
    }
    function step() {
      if (mode !== "playing") return;
      t++;
      if (inv) inv--;
      const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
      let dx = held("arrowright", "d") - held("arrowleft", "a"),
        dy = held("arrowdown", "s") - held("arrowup", "w");
      if (dx) tx = x + dx * 7;
      if (dy) ty = y + dy * 7;
      x = clamp(x + clamp(tx - x, -9, 9), 22, 778);
      if (!race) y = clamp(y + clamp(ty - y, -7, 7), 85, 445);
      const speed = 2.8 + level * 0.85,
        period = 81 - level * 11;
      if (race) {
        if ((t - 1) % period === 0 && t <= period * 18) {
          let k = Math.floor(t / period);
          add(
            "gate",
            400 + 260 * Math.sin(k * (0.65 + level * 0.18) + level),
            -22,
            0,
            speed,
            102 - level * 13,
          );
        }
      } else {
        if (t % 10 === 1) {
          for (let i = 0; i < power; i++) {
            let v = i - (power - 1) / 2;
            add("shot", x + v * 12, y - 19, v * 0.8, -9, 4);
          }
        }
        if (t < 820 && t % (68 - level * 6) === 1)
          add(
            "drone",
            90 + Math.random() * 620,
            -15,
            0,
            1 + level * 0.13,
            17,
            level >= 4 ? 3 : 2,
          );
        if (t === 840) add("boss", 400, 60, 0, 0, 42, 12 + level * 6);
      }
      for (let o of objs) {
        if (o.hp <= 0) continue;
        o.age++;
        o.x += o.vx;
        o.y += o.vy;
        if (o.kind === "gate" && o.y >= y && o.y - o.vy < y) {
          if (Math.abs(o.x - x) < o.r - 9) {
            score += 100 + 25 * ++streak;
            beep(340 + streak * 25);
            spark(x, y);
          } else {
            life--;
            streak = 0;
            beep(70);
          }
          o.hp = 0;
        }
        if (o.kind === "spark" && o.age > 24) o.hp = 0;
        if (o.kind === "drone" || o.kind === "boss") {
          const boss = o.kind === "boss";
          if (boss) o.x = 400 + 275 * Math.sin(o.age * 0.023);
          else o.x += 1.5 * Math.cos(o.age * 0.048);
          if (o.age % (boss ? 62 - level * 4 : 135 - level * 7) === 0) {
            let angle = Math.atan2(y - o.y, x - o.x);
            for (let k = boss ? -2 : 0; k <= (boss ? 2 : 0); k++)
              add(
                "enemy",
                o.x,
                o.y,
                Math.cos(angle + k * 0.32) * 3,
                Math.sin(angle + k * 0.32) * 3,
                6,
              );
          }
          for (let b of objs)
            if (
              b.kind === "shot" &&
              b.hp &&
              Math.hypot(o.x - b.x, o.y - b.y) < o.r + 4
            ) {
              b.hp = 0;
              if (--o.hp <= 0) {
                spark(o.x, o.y);
                score += boss ? 1000 : 100;
                beep(150);
                if (!boss && Math.random() < 0.26)
                  add("boost", o.x, o.y, 0, 2, 12);
                break;
              }
            }
        }
        if (
          o.hp &&
          ["enemy", "drone", "boss", "boost"].includes(o.kind) &&
          Math.hypot(x - o.x, y - o.y) < o.r + 10
        ) {
          if (o.kind === "boost") {
            power = Math.min(4, power + 1);
            score += 50;
            beep(820);
          } else hit();
          if (o.kind !== "boss") o.hp = 0;
        }
      }
      objs = objs.filter(
        (o) => o.hp && o.y < 520 && o.y > -50 && o.x > -55 && o.x < 855,
      );
      if (life <= 0) mode = "lost";
      else if (
        race
          ? t > period * 18 + 130
          : t > 840 && !objs.some((o) => o.kind === "boss")
      )
        mode = level === (race ? 3 : 6) ? "won" : "stage";
      if (score > read(best)) localStorage.setItem(best, String(score));
    }
    function text(s: string, x: number, y: number, size = 18, color = "white") {
      g.fillStyle = color;
      g.textAlign = "center";
      g.font = "bold " + size + 'px "Outfit Variable",sans-serif';
      g.fillText(s, x, y);
    }
    function circle(x: number, y: number, r: number, color: string) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    function ship(x: number, y: number, r: number, foe = false) {
      g.save();
      g.translate(x, y);
      g.scale(r / 22, ((foe ? -1 : 1) * r) / 22);
      g.fillStyle = foe ? pink : cyan;
      g.beginPath();
      g.moveTo(-6, 12);
      g.lineTo(0, 32 + Math.sin(t) * 6);
      g.lineTo(6, 12);
      g.fill();
      g.beginPath();
      g.moveTo(0, -25);
      g.lineTo(23, 16);
      g.lineTo(0, 10);
      g.lineTo(-23, 16);
      g.closePath();
      g.fillStyle = foe ? "#c02568" : "#eaf8ff";
      g.fill();
      g.fillStyle = foe ? "#ffcc62" : "#ff6926";
      g.fillRect(-5, -9, 10, 23);
      circle(0, 0, 5, "#202149");
      g.restore();
    }
    function render() {
      g.fillStyle = race ? "#092b46" : "#090723";
      g.fillRect(0, 0, 800, 480);
      if (art.naturalWidth) {
        g.globalAlpha = mode === "playing" ? 0.17 : 0.48;
        g.drawImage(art, -320, 0, 1440, 480);
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 95; i++) {
        g.fillStyle = "#bce9ff80";
        g.fillRect(
          (i * 347) % 800,
          (i * 79 + t * ((i % 3) + 1)) % 480,
          1.6,
          race ? 14 : 2,
        );
      }
      for (let o of objs) {
        let { x: a, y: b, r, kind } = o;
        if (kind === "gate") {
          g.fillStyle = "#ff487eaa";
          g.fillRect(0, b, a - r, 8);
          g.fillRect(a + r, b, 800 - a - r, 8);
          for (let h of [-1, 1]) circle(a + r * h, b, 11, cyan);
        } else if (kind === "drone" || kind === "boss") {
          ship(a, b, r, true);
          if (kind === "boss") {
            g.fillStyle = pink;
            g.fillRect(a - 50, b - 48, (100 * o.hp) / (12 + level * 6), 5);
          }
        } else if (kind === "boost") text("✦", a, b + 9, 30, gold);
        else {
          circle(
            a,
            b,
            r,
            kind === "enemy" ? pink : kind === "shot" ? cyan : gold,
          );
          if (kind === "enemy") circle(a, b, 3, "white");
        }
      }
      if (!inv || inv % 8 < 4) ship(x, y, 20);
      g.fillStyle = "#08091dcc";
      g.fillRect(0, 0, 800, 42);
      text((race ? "COURSE " : "WAVE ") + level, 80, 28);
      text("♥".repeat(Math.max(0, life)), 210, 28, 21, pink);
      text(race ? "STREAK ×" + streak : "LASER ×" + power, 395, 28, 18, cyan);
      text("BEST " + read(best), 580, 28);
      text(String(score), 735, 28, 22, gold);
      if (mode !== "playing" || pause.current) {
        g.fillStyle = "#080821cf";
        g.fillRect(60, 142, 680, 188);
        text(
          pause.current
            ? "Paused"
            : mode === "start"
              ? race
                ? "Flux Rider"
                : "Starfall Vanguard"
              : mode === "lost"
                ? "Run over · " + score
                : mode === "won"
                  ? "Victory · " + score
                  : "Stage clear · " + score,
          400,
          211,
          43,
        );
        text(
          pause.current
            ? "Press Resume to return"
            : mode === "start"
              ? race
                ? "Steer through the glowing openings"
                : "Auto-fire on · Catch gold stars for extra lasers"
              : "Best score · " + read(best),
          400,
          251,
          22,
          cyan,
        );
        if (!pause.current)
          text(
            mode === "stage"
              ? "TAP FOR NEXT STAGE"
              : "TAP OR PRESS SPACE TO PLAY",
            400,
            298,
            19,
            gold,
          );
      }
    }
    function loop(now: number) {
      if (!clock || now - clock > 150) clock = now;
      while (now - clock >= 1000 / 60) {
        if (!pause.current) step();
        clock += 1000 / 60;
      }
      render();
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [race]);
  return (
    <>
      <canvas width="800" height="480" ref={ref} />
      <footer>
        Drag or use WASD / arrows
        <button onClick={() => toggle(!paused)}>
          {paused ? <Play /> : <Pause />}
          {paused ? "Resume" : "Pause"}
        </button>
        <button
          aria-label="Toggle sound"
          onClick={() => {
            localStorage.setItem("mute", String(1 - muted));
            U(1 - muted);
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
      </footer>
    </>
  );
}
export default function Game({ code }: { code: string }) {
  return code === "native1" ? <Sun /> : <Flight race={code === "native2"} />;
}
