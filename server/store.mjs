export function setupStore({
  db,
  one,
  all,
  run,
  check,
  field,
  transaction,
  limit,
  rewards,
}) {
  db.exec(`
CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY,source TEXT,external TEXT,brand TEXT,title TEXT,category TEXT,terms TEXT,cost INTEGER,code TEXT,url TEXT,expiry TEXT,stock INTEGER,status TEXT DEFAULT 'Draft',featured INTEGER DEFAULT 0,UNIQUE(source,external));
CREATE TABLE IF NOT EXISTS claims(uid INTEGER,offer INTEGER,cost INTEGER,unit TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(uid,offer));
CREATE TABLE IF NOT EXISTS coupon_visits(uid INTEGER,offer INTEGER,day TEXT,PRIMARY KEY(uid,offer,day));
CREATE TABLE IF NOT EXISTS commissions(ref TEXT PRIMARY KEY,offer INTEGER,paise INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS delivery(day TEXT,gid INTEGER,slot TEXT,provider TEXT,requests INTEGER DEFAULT 0,filled INTEGER DEFAULT 0,views INTEGER DEFAULT 0,clicks INTEGER DEFAULT 0,completed INTEGER DEFAULT 0,PRIMARY KEY(day,gid,slot,provider));
INSERT OR IGNORE INTO offers VALUES(-1,'PlayVolt','day','PlayVolt','One day of Premium','Membership','Adds 24 hours of membership. One redemption per account. No automatic renewal.',50,'','','2099-12-31',NULL,'Live',1);
INSERT OR IGNORE INTO offers VALUES(-2,'PlayVolt','week','PlayVolt','Seven days of Premium','Membership','Adds seven days of membership, including premium reading and no PlayVolt display ads. One redemption per account.',250,'','','2099-12-31',NULL,'Live',0);
`);
  const today = () => new Date().toISOString().slice(0, 10);
  const active =
    "status='Live' AND expiry>=date('now') AND (stock IS NULL OR stock>0)";
  const cols =
    "id,source,brand,title,category,terms,cost,expiry,stock,featured";
  function add(p, source, external = null) {
    const url = new URL(field(p.url, 2000));
    check(
      url.protocol === "https:" && !url.username && !url.password,
      "Use an HTTPS tracking URL",
      400,
    );
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(p.expiry) &&
        p.expiry >= today() &&
        new Date(p.expiry).toISOString().slice(0, 10) === p.expiry,
      "Check expiry date",
      400,
    );
    check(
      Number.isSafeInteger(p.stock) &&
        p.stock > 0 &&
        p.stock <= 100000 &&
        Number.isSafeInteger(p.cost) &&
        p.cost > 0 &&
        p.cost <= 100000,
      "Check points and inventory",
      400,
    );
    return run(
      "INSERT OR IGNORE INTO offers(id,source,external,brand,title,category,terms,cost,code,url,expiry,stock) VALUES((SELECT max(0,coalesce(max(id),0))+1 FROM offers),?,?,?,?,?,?,?,?,?,?,?)",
      source,
      external,
      field(p.brand),
      field(p.title, 200),
      field(p.category, 60),
      field(p.terms, 3000),
      p.cost,
      field(p.code, 150),
      url.href,
      p.expiry,
      p.stock,
    ).changes;
  }
  async function sync() {
    check(
      process.env.CUELINKS_API_KEY,
      "CUELINKS_API_KEY is not configured",
      503,
    );
    let imported = 0,
      skipped = 0;
    for (let page = 1; page <= 10; page++) {
      const r = await fetch(
        "https://developers.cuelinks.com/pub_api/v3/offers?offer_type=coupon&page=" +
          page,
        {
          headers: { Authorization: "Token " + process.env.CUELINKS_API_KEY },
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        },
      );
      check(r.ok, "Coupon feed unavailable", 502);
      const { data, meta } = await r.json();
      for (const x of data) {
        if (!x.id || x.status !== "live" || x.start_date > today()) {
          skipped++;
          continue;
        }
        try {
          imported += add(
            {
              url: x.tracking_url,
              code: x.coupon_code,
              expiry: x.end_date,
              brand: x.campaign_name,
              title: x.title,
              terms: x.terms || x.description,
              category: x.categories?.[0]?.name || "Shopping",
              stock: 1,
              cost: 10,
            },
            "Cuelinks",
            String(x.id),
          );
        } catch {
          skipped++;
        }
      }
      if (!meta?.next_page) break;
    }
    return { imported, skipped };
  }
  const hours = Number(process.env.PV_COUPON_SYNC_HOURS);
  if (process.env.CUELINKS_API_KEY && hours >= 1 && hours <= 168) {
    setInterval(
      () => sync().catch(() => console.warn("Scheduled coupon import failed")),
      hours * 3600000,
    ).unref();
  }
  function dashboard() {
    return {
      offers: all(
        "SELECT o.*,(select count(*) from claims where offer=o.id) claims,(select count(*) from coupon_visits where offer=o.id) visits,(select coalesce(sum(paise),0) from commissions where offer=o.id) revenue FROM offers o where o.id>0 order by id desc",
      ),
      delivery: all(
        "select d.gid,coalesce(b.title,'Unknown') title,b.genre,d.provider,d.slot,sum(requests) requests,sum(filled) filled,sum(views) views,sum(clicks) clicks,sum(completed) completed from delivery d left join games g on g.id=d.gid left join builds b on b.id=g.live group by d.gid,d.provider,d.slot,b.title,b.genre",
      ),
      income: all("select gid,sum(gross) paise from income group by gid"),
      sync: !!process.env.CUELINKS_API_KEY,
    };
  }
  return async function shop({ path, p, me, admin, ip, req, res, send }) {
    const uid = me?.id || 0;
    const signed = () => check(uid, "Sign in first", 401);
    if (req.method === "GET") {
      if (path === "/api/rewards")
        return send(
          all(
            "SELECT " +
              cols +
              " FROM offers WHERE " +
              active +
              " ORDER BY featured DESC,id DESC",
          ),
        );
      if (path === "/api/rewards/categories")
        return send(
          all("SELECT DISTINCT category FROM offers WHERE " + active),
        );
      if (path === "/api/rewards/featured")
        return send(
          all(
            "SELECT " +
              cols +
              " FROM offers WHERE " +
              active +
              " AND featured=1",
          ),
        );
      const detail = path.match(/^\/api\/rewards\/(-?\d+)$/);
      if (detail) {
        const item = one(
          "SELECT " + cols + " FROM offers WHERE " + active + " AND id=?",
          +detail[1],
        );
        check(item, "Offer unavailable", 404);
        return send(item);
      }
      signed();
      if (path === "/api/rewards/my-coupons")
        return send(
          all(
            "SELECT o.id,o.source,o.brand,o.title,o.code,o.terms,o.expiry,o.status,c.cost,c.unit,c.created FROM claims c JOIN offers o on c.offer=o.id WHERE c.uid=? ORDER BY c.created DESC",
            uid,
          ),
        );
      if (path === "/api/wallet/balance") {
        const w = rewards(me).wallet;
        return send({
          pixels: w.balance,
          loyalty: w.loyalty,
          cash: null,
          tokens: null,
        });
      }
      if (path === "/api/wallet/history")
        return send(
          all("SELECT * FROM claims WHERE uid=? ORDER BY created DESC", uid),
        );
      if (path === "/api/admin/rewards/revenue") {
        check(admin);
        return send(dashboard());
      }
      const go = path.match(/^\/api\/affiliate\/redirect\/(\d+)$/);
      if (go) {
        const row = one(
          "SELECT url FROM offers JOIN claims ON offers.id=claims.offer WHERE claims.uid=? AND offers.id=? AND status='Live' AND expiry>=date('now')",
          uid,
          +go[1],
        );
        check(row, "Coupon unavailable", 404);
        run(
          "INSERT OR IGNORE INTO coupon_visits VALUES(?,?,date('now'))",
          uid,
          +go[1],
        );
        res.writeHead(302, { Location: row.url });
        return res.end();
      }
      check(false, "Unknown store route", 404);
    }
    if (path === "/api/ads/events") {

      const column = {
        request: "requests",
        fill: "filled",
        view: "views",
        click: "clicks",
        complete: "completed",
      }[p.event];
      check(
        typeof column === "string" &&
          [
            "left",
            "right",
            "lower",
            "companion",
            "interstitial",
            "midroll",
            "preroll",
            "rewarded",
          ].includes(p.slot) &&
          ["Sponsor", "PlayVolt", "SDK"].includes(p.provider) &&
          one("select id from games where id=? and live is not null", p.game),
      );
      run(
        "INSERT INTO delivery(day,gid,slot,provider," +
          column +
          ") VALUES(date('now'),?,?,?,1) ON CONFLICT(day,gid,slot,provider) DO UPDATE SET " +
          column +
          "=" +
          column +
          "+1",
        p.game,
        p.slot,
        p.provider,
      );
      return send({ ok: true });
    }
    signed();
    const claim = path.match(/^\/api\/rewards\/(-?\d+)\/claim$/);
    if (claim) {
      limit("claim" + uid, 20);
      const id = +claim[1];
      rewards(me);
      transaction(() => {
        const o = one("SELECT * FROM offers WHERE id=? AND " + active, id);
        check(o, "Offer unavailable", 409);
        check(
          !one("SELECT 1 FROM claims WHERE uid=? AND offer=?", uid, id),
          "Already redeemed",
          409,
        );
        const w = JSON.parse(
          one("SELECT info FROM wallets WHERE uid=?", uid).info,
        );
        const internal = id < 0;
        const funds = internal
          ? w.earned -
            Object.values(w.cells).flat().length -
            (w.storeSpent || 0)
          : w.loyalty || 0;
        check(funds >= o.cost, "Insufficient balance", 409);
        if (internal) {
          w.storeSpent = (w.storeSpent || 0) + o.cost;
          const start = Math.max(
            Date.now(),
            one("select until from members where uid=?", uid)?.until || 0,
          );
          run(
            "insert or replace into members values(?,?)",
            uid,
            start + (id === -1 ? 1 : 7) * 86400000,
          );
        } else {
          w.loyalty -= o.cost;
          run("update offers set stock=stock-1 where id=?", id);
        }
        run("UPDATE wallets SET info=? WHERE uid=?", JSON.stringify(w), uid);
        run(
          "INSERT INTO claims(uid,offer,cost,unit) VALUES(?,?,?,?)",
          uid,
          id,
          o.cost,
          internal ? "Pixels" : "Loyalty",
        );
      });
      return send({ ok: true });
    }
    check(admin);
    if (path === "/api/admin/rewards/sync") {
      limit("sync" + uid, 3);
      return send(await sync());
    }
    if (path === "/api/admin/sponsors/campaigns") {
      if (p.action === "create") {
        check(["Admitad", "Direct", "Cuelinks"].includes(p.source));
        add(p, p.source);
      } else {
        check(p.id > 0 && one("select id from offers where id=?", p.id));
        if (p.action === "commission") {
          check(
            Number.isSafeInteger(p.paise) &&
              p.paise > 0 &&
              p.paise <= 100000000,
          );
          check(
            run(
              "insert or ignore into commissions(ref,offer,paise) values(?,?,?)",
              field(p.ref),
              p.id,
              p.paise,
            ).changes,
            "Duplicate reference",
            409,
          );
        } else if (p.action === "publish") {
          check(
            p.approved === true &&
              Number.isSafeInteger(p.cost) &&
              p.cost > 0 &&
              p.cost <= 100000 &&
              Number.isSafeInteger(p.stock) &&
              p.stock > 0 &&
              p.stock <= 100000,
          );
          run(
            "update offers set status='Live',cost=?,stock=?,featured=? where id=? and expiry>=date('now')",
            p.cost,
            p.stock,
            +!!p.featured,
            p.id,
          );
        } else if (p.action === "pause")
          run("update offers set status='Paused' where id=?", p.id);
        else check(false);
      }
    } else check(false, "Route unavailable", 404);
    return send({ ok: true });
  };
}

