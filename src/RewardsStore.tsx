import React, { useState, useEffect } from "react";
import { Gift, Ticket, Diamond, Crown, ArrowUpRight } from "lucide-react";
import "./store.css";
const money = (n) => "₹" + (n / 100).toFixed(2);
const ratio = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "—");
const today = () => new Date().toISOString().slice(0, 10);
export default function RewardsStore({ api, me, go, refresh, w }) {
  const [items, I] = useState([]),
    [mine, C] = useState([]),
    [stats, S] = useState<any>(),
    [message, M] = useState(""),
    [busy, B] = useState(false),
    [page, P] = useState("Explore"),
    [cat, K] = useState("All"),
    [q, Q] = useState(""),
    [pick, A] = useState(0);
  const admin = location.pathname === "/admin/store" && me?.role === "owner";
  async function load() {
    const [items, mine, stats] = await Promise.all([
      api("rewards"),
      me ? api("rewards/my-coupons") : [],
      admin ? api("admin/rewards/revenue") : null,
    ]);
    I(items);
    C(mine);
    S(stats);
  }
  useEffect(() => {
    load().catch((e) => M(e.message));
  }, []);
  async function save(path, data, msg) {
    B(true);
    M("");
    try {
      const result = await api(path, data);
      await Promise.all([load(), refresh()]);
      M(
        result.imported != null
          ? result.imported + " drafts added · " + result.skipped + " skipped"
          : msg,
      );
      A(0);
      return true;
    } catch (e) {
      M(e.message);
      return false;
    } finally {
      B(false);
    }
  }
  const campaign = (p) =>
    save("admin/sponsors/campaigns", p, "Campaign updated");
  const visible = (page === "My rewards" ? mine : items).filter(
    (x) =>
      (cat === "All" || x.category === cat) &&
      [x.brand, x.title, x.terms]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <div className="shop">
      <div className="shopHero">
        <div>
          <small>PLAYVOLT • REWARDS</small>
          <h1>Rewards Store</h1>
          <p>
            Spend Pixels on PlayVolt or use loyalty points for partner
            discounts.
          </p>
        </div>
        <div className="purse">
          <button onClick={() => go("wallet")}>
            <Diamond />
            {w?.balance || 0} Pixels
          </button>
          <button onClick={() => go("pixels/0")}>
            <Ticket />
            {w?.loyalty || 0} loyalty points
          </button>
        </div>
      </div>
      <div className="shopRow">
        {[
          "Explore",
          "My rewards",
          "How to earn",
          ...(admin ? ["Manage offers", "Ad reports"] : []),
        ].map((t) => (
          <button
            key={t}
            aria-pressed={page === t}
            onClick={() => {
              P(t);
              K("All");
              Q("");
              A(0);
              M("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {message && (
        <div className="shopNotice" role="status">
          {message}
        </div>
      )}
      {!me && (
        <button className="claim" onClick={() => go("pixels/account")}>
          Sign in to redeem
        </button>
      )}
      {page === "How to earn" ? (
        <div className="shopPanel">
          <h2>Earn loyalty points</h2>
          <p>
            Read a chapter or play for five minutes to earn 10 points per task.
            Play three games for a minute each for 20 more. These daily quests
            reset at midnight UTC. Points apply to newly completed quests.
          </p>
          <button onClick={() => go("library")}>Open library</button>
          <button onClick={() => go("pixels/0")}>View quests</button>
          <p>
            Ad views and clicks never earn loyalty points. Neither balance can
            be exchanged for cash or tokens.
          </p>
        </div>
      ) : page === "Ad reports" && stats ? (
        <Reports stats={stats} />
      ) : page === "Manage offers" && stats ? (
        <Management {...{ stats, campaign, busy, save }} />
      ) : (
        <>
          <div className="shopRow">
            <input
              placeholder="Search rewards"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            {page === "Explore" &&
              ["All", ...new Set(items.map((x) => x.category))].map((c) => (
                <button key={c} aria-pressed={cat === c} onClick={() => K(c)}>
                  {c}
                </button>
              ))}
          </div>
          <div className="shopGrid">
            {visible.map((x) => {
              const owned = mine.some((y) => y.id === x.id),
                internal = x.id < 0,
                unit = internal ? "Pixels" : "loyalty points",
                ready = (internal ? w?.balance : w?.loyalty) >= x.cost;
              return (
                <article className="shopPanel" key={x.id}>
                  <small>
                    {internal ? <Crown /> : <Gift />}
                    {x.brand} {x.featured ? " · Featured" : ""}
                  </small>
                  <h2>{x.title}</h2>
                  <p>{x.terms}</p>
                  {!internal && (
                    <p>
                      Valid through {x.expiry} UTC · {x.source}{" "}
                      {x.stock != null ? " · " + x.stock + " left" : ""}
                    </p>
                  )}
                  <b>
                    {x.cost} {unit}
                  </b>
                  {page === "My rewards" ? (
                    <>
                      <p>Claimed {x.created} UTC</p>
                      {internal ? (
                        <button onClick={() => go("premium")}>
                          Membership details
                        </button>
                      ) : x.status === "Live" && x.expiry >= today() ? (
                        <>
                          <code>{x.code}</code>
                          <div className="shopRow">
                            <button
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(x.code);
                                  M("Coupon copied");
                                } catch {
                                  prompt("Copy code", x.code);
                                }
                              }}
                            >
                              Copy code
                            </button>
                            <a
                              target="_blank"
                              rel="noopener noreferrer sponsored"
                              href={"/api/affiliate/redirect/" + x.id}
                            >
                              Visit merchant <ArrowUpRight size={16} />
                            </a>
                          </div>
                        </>
                      ) : (
                        <p>Offer unavailable</p>
                      )}
                    </>
                  ) : owned ? (
                    <button
                      onClick={() => {
                        P("My rewards");
                        K("All");
                        Q("");
                      }}
                    >
                      View claimed reward
                    </button>
                  ) : pick === x.id ? (
                    <div className="shopRow">
                      <button
                        disabled={busy}
                        className="claim"
                        onClick={async () => {
                          if (
                            await save(
                              "rewards/" + x.id + "/claim",
                              {},
                              "Reward claimed",
                            )
                          ) {
                            P("My rewards");
                            K("All");
                            Q("");
                          }
                        }}
                      >
                        Spend {x.cost} {unit}
                      </button>
                      <button onClick={() => A(0)}>Cancel</button>
                    </div>
                  ) : (
                    <button
                      className="claim"
                      onClick={() =>
                        !me
                          ? go("pixels/account")
                          : ready
                            ? A(x.id)
                            : P("How to earn")
                      }
                    >
                      {!me ? "Sign in" : ready ? "Redeem" : "How to earn"}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          {!visible.length && (
            <p>
              {page === "Explore"
                ? "No matching rewards."
                : "No matching claims yet."}
            </p>
          )}
          <p>
            Partner links may earn PlayVolt a commission. Offers are subject to
            merchant terms.
          </p>
        </>
      )}
    </div>
  );
}
function Management({ stats, campaign, busy, save }) {
  return (
    <>
      <div className="shopPanel">
        <h2>New partner offer</h2>
        <p>
          Only publish offers approved for loyalty use. Stock is the number of
          claims allowed for this shared code.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget,
              v: any = Object.fromEntries(new FormData(f));
            if (
              await campaign({
                ...v,
                action: "create",
                stock: +v.stock,
                cost: +v.cost,
              })
            )
              f.reset();
          }}
        >
          <select name="source">
            <option>Direct</option>
            <option>Admitad</option>
            <option>Cuelinks</option>
          </select>
          {["brand", "title", "category", "terms", "code", "url"].map((t) => (
            <input
              key={t}
              type={t === "url" ? "url" : "text"}
              name={t}
              required
              placeholder={t === "url" ? "Approved HTTPS tracking URL" : t}
            />
          ))}
          <label>
            Expiry
            <input type="date" name="expiry" required min={today()} />
          </label>
          <Numbers x={{ stock: 1, cost: 10 }} />
          <button disabled={busy}>Save draft</button>
        </form>
        <button
          disabled={!stats.sync || busy}
          onClick={() => save("admin/rewards/sync", {}, "Synced")}
        >
          {stats.sync
            ? "Import Cuelinks drafts"
            : "Cuelinks API key not configured"}
        </button>
      </div>
      {stats.offers.map((x) => (
        <details key={x.id} className="shopPanel">
          <summary>
            {x.status} · {x.brand} · {x.title}
          </summary>
          <p>
            {x.terms} · {x.source} · {x.expiry}
          </p>
          <p>{x.url}</p>
          <p>
            {x.claims} claims · {x.visits} daily unique visits ·{" "}
            {money(x.revenue)} confirmed commissions
          </p>
          {x.status === "Live" ? (
            <button
              disabled={busy}
              onClick={() => campaign({ action: "pause", id: x.id })}
            >
              Pause offer
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v: any = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                campaign({
                  action: "publish",
                  id: x.id,
                  stock: +v.stock,
                  cost: +v.cost,
                  approved: v.approved === "on",
                  featured: v.featured === "on",
                });
              }}
            >
              <Numbers x={x} />
              <label>
                <input type="checkbox" name="approved" required /> Loyalty
                approval and inventory verified
              </label>
              <label>
                <input type="checkbox" name="featured" /> Featured
              </label>
              <button disabled={busy || x.expiry < today()}>
                Publish offer
              </button>
            </form>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget,
                v: any = Object.fromEntries(new FormData(f));
              if (
                await campaign({
                  id: x.id,
                  action: "commission",
                  ref: v.ref,
                  paise: Math.round(+v.amount * 100),
                })
              )
                f.reset();
            }}
          >
            <input
              name="ref"
              required
              placeholder="Unique statement reference"
            />
            <input
              type="number"
              name="amount"
              step="0.01"
              min="0.01"
              required
              placeholder="Net commission ₹"
            />
            <button disabled={busy}>Record confirmed commission</button>
          </form>
        </details>
      ))}
    </>
  );
}
function Numbers({ x }) {
  return (
    <>
      <label>
        Points
        <input
          type="number"
          required
          name="cost"
          defaultValue={x.cost}
          min="1"
        />
      </label>
      <label>
        Remaining claims
        <input
          type="number"
          required
          name="stock"
          defaultValue={x.stock}
          min="1"
        />
      </label>
    </>
  );
}
function Reports({ stats }) {
  const [inputs, setInputs] = useState([1000, 4, 70, 40, 70, 100, 2, 50]);
  const [visits, slots, fill, cpm, share, clicks, conversion, commission] =
    inputs;
  const ads =
    (((((30 * visits * slots * fill) / 100) * cpm) / 1000) * share) / 100;
  const coupons = ((30 * clicks * conversion) / 100) * commission;
  const sum = (k) => stats.delivery.reduce((a, x) => a + x[k], 0),
    income = stats.income.reduce((a, x) => a + x.paise, 0);
  const partner = stats.offers.reduce((a, x) => a + x.revenue, 0);
  return (
    <div className="shopPanel">
      <h2>Advertising & affiliate activity</h2>
      <details>
        <summary>Estimate monthly revenue</summary>
        <p>
          Example assumptions for 30 days. Replace these with your own figures.
        </p>
        <div className="shopRow">
          {[
            "Daily visits",
            "Ad slots per visit",
            "Fill %",
            "Gross eCPM (₹)",
            "Your share %",
            "Daily coupon clicks",
            "Conversion %",
            "Commission per sale (₹)",
          ].map((label, i) => (
            <label key={label}>
              {label}
              <br />
              <input
                type="number"
                min={0}
                value={inputs[i]}
                onChange={(e) =>
                  setInputs(
                    inputs.map((v, j) =>
                      j === i
                        ? Math.max(
                            0,
                            Math.min(
                              label.includes("%") ? 100 : 1e9,
                              Number(e.target.value),
                            ),
                          )
                        : v,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        <p>
          Projected ads {money(ads * 100)} · Coupons {money(coupons * 100)} ·
          Total {money((ads + coupons) * 100)}
        </p>
      </details>
      <p>
        Recorded sponsorships {money(income)} · Approved commissions{" "}
        {money(partner)}
      </p>
      <p>
        {sum("requests")} requests · {sum("views")} impressions ·{" "}
        {ratio(sum("filled"), sum("requests"))} fill ·{" "}
        {ratio(sum("clicks"), sum("views"))} CTR · {sum("completed")} rewarded
        completions
      </p>
      <p>
        Client events are estimates, including house promotions. Display
        impressions count once when half the placement enters view. Payment
        records are separate.
      </p>
      <div className="shopTable">
        <table>
          <thead>
            <tr>
              {[
                "Game",
                "Category",
                "Source",
                "Placement",
                "Requests",
                "Fill",
                "Impressions",
                "CTR",
                "Completions",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stats.delivery.map((x, i) => (
              <tr key={i}>
                <td>{x.title}</td>
                <td>{x.genre}</td>
                <td>{x.provider}</td>
                <td>{x.slot}</td>
                <td>{x.requests}</td>
                <td>{ratio(x.filled, x.requests)}</td>
                <td>{x.views}</td>
                <td>{ratio(x.clicks, x.views)}</td>
                <td>{x.completed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {stats.income.map((x) => {
        const rows = stats.delivery.filter(
            (y) => y.gid === x.gid && y.provider === "Sponsor",
          ),
          n = rows.reduce((a, r) => a + r.views, 0);
        return (
          <p key={x.gid}>
            {rows[0]?.title || "Game #" + x.gid} · {money(x.paise)} · Estimated
            sponsorship eCPM {n ? money((x.paise * 1000) / n) : "—"}
          </p>
        );
      })}
    </div>
  );
}
