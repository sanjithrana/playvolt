import React, { useState } from "react";
export function PlayExtras() {
  const [tab, set] = useState(0);
  return (
    <>
      <div className="tools">
        <button aria-pressed={!tab} onClick={() => set(0)}>
          Seed Courtyard
        </button>
        <button aria-pressed={tab === 1} onClick={() => set(1)}>
          Chai Stand
        </button>
      </div>
      <div hidden={tab !== 0}>
        <Seeds />
      </div>
      <div hidden={tab !== 1}>
        <Chai />
      </div>
    </>
  );
}
function Seeds() {
  const start = () => ({
    pits: Array(14).fill(4),
    scores: [0, 0],
    player: 0,
    turn: 0,
  });
  const [g, set] = useState(start);
  const end = g.turn >= 30;
  function sow(i) {
    const pits = [...g.pits],
      scores = [...g.scores];
    let seeds = pits[i];
    pits[i] = 0;
    while (seeds--) {
      i = (i + 1) % 14;
      pits[i]++;
    }
    if (pits[i] === 1 && Math.floor(i / 7) === g.player && pits[13 - i]) {
      scores[g.player] += 1 + pits[13 - i];
      pits[13 - i] = pits[i] = 0;
    }
    let player = 1 - g.player,
      turn = g.turn + 1;
    if (!pits.slice(0, 7).some(Boolean) || !pits.slice(7).some(Boolean))
      turn = 30;
    if (turn === 30)
      pits.forEach((n, j) => {
        scores[Math.floor(j / 7)] += n;
        pits[j] = 0;
      });
    set({ pits, scores, player, turn });
  }
  return (
    <div className="sheet">
      <small>TRADITIONAL · PASS AND PLAY</small>
      <h2>Seed Courtyard</h2>
      <p>
        A two-player variation inspired by pallankuzhi. Choose a pit on your row
        to sow seeds counterclockwise. Land in your own empty pit to capture the
        opposite seeds and your last seed. After 30 turns or an empty row, each
        side keeps its remaining seeds.
      </p>
      <h3>
        {end
          ? g.scores[0] === g.scores[1]
            ? "Draw"
            : g.scores[0] > g.scores[1]
              ? "Mint wins"
              : "Gold wins"
          : (g.player ? "Gold" : "Mint") +
            " to move · " +
            (30 - g.turn) +
            " turns left"}
      </h3>
      <div className="seedBoard">
        {[13, 12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5, 6].map((i) => (
          <button
            key={i}
            disabled={end || Math.floor(i / 7) !== g.player || !g.pits[i]}
            onClick={() => sow(i)}
          >
            {g.pits[i]}
          </button>
        ))}
      </div>
      <p>
        Gold ↑ {g.scores[1]} · Mint ↓ {g.scores[0]}
      </p>
      <button onClick={() => set(start())}>Restart</button>
    </div>
  );
}
function Chai() {
  const [day, D] = useState(1),
    [stock, S] = useState(5),
    [price, P] = useState(4),
    [cash, C] = useState(20),
    [note, N] = useState("");
  const demand = [12, 7, 14, 9, 15, 6, 13][day - 1];
  return (
    <div className="sheet">
      <small>SIMULATION · VIRTUAL TOKENS ONLY</small>
      <h2>Chai Stand</h2>
      <p>
        Run a stall for seven days. Each cup costs two tokens to prepare. Every
        token above three on the menu costs you two customers. Leftovers expire.
      </p>
      <h3>
        {day > 7 || cash < 2
          ? "Final balance"
          : "Day " + day + " · " + demand + " potential customers"}{" "}
        · {cash} tokens
      </h3>
      {day <= 7 && cash >= 2 ? (
        <>
          <label>
            Cups · {Math.min(stock, Math.floor(cash / 2))}
            <input
              type="range"
              min="1"
              max={Math.min(15, Math.floor(cash / 2))}
              value={Math.min(stock, Math.floor(cash / 2))}
              onChange={(e) => S(+e.target.value)}
            />
          </label>
          <label>
            Menu price · {price}
            <input
              type="range"
              min="3"
              max="9"
              value={price}
              onChange={(e) => P(+e.target.value)}
            />
          </label>
          <button
            className="hot"
            onClick={() => {
              const made = Math.min(stock, Math.floor(cash / 2)),
                sold = Math.max(0, Math.min(made, demand - 2 * (price - 3)));
              C(cash + sold * price - 2 * made);
              D(day + 1);
              N(
                "Sold " +
                  sold +
                  " of " +
                  made +
                  " cups. Net change " +
                  (sold * price - 2 * made) +
                  " tokens.",
              );
            }}
          >
            Open stall
          </button>
        </>
      ) : (
        <button
          onClick={() => {
            D(1);
            C(20);
            N("");
          }}
        >
          New week
        </button>
      )}
      <p>{note}</p>
    </div>
  );
}
