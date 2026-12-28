import { readFileSync } from "node:fs";
import sharp from "sharp";
export function universe({
  db,
  run,
  one,
  all,
  field,
  check,
  transaction,
  limit,
  key,
}) {
  db.exec(readFileSync(new URL("./directory.sql", import.meta.url), "utf8"));
  db.exec(`
CREATE TABLE IF NOT EXISTS editions(id integer primary key,uid integer,kind text,title text,chapter text,lang text,genre text,summary text,price integer,status text,created text default current_timestamp,note text default '',views integer default 0);
CREATE TABLE IF NOT EXISTS panels(e integer,i integer,body text,primary key(e,i));
CREATE TABLE IF NOT EXISTS shelf(uid integer,e integer,page integer default 0,liked integer default 0,saved integer default 0,visited text,primary key(uid,e));
CREATE TABLE IF NOT EXISTS responses(id integer primary key,uid integer,e integer,kind text,body text,status text default 'Open');
CREATE TABLE IF NOT EXISTS orders(id integer primary key,uid integer,e integer,amount integer,creator integer,share integer,status text,receipt text unique,created text default current_timestamp);
CREATE UNIQUE INDEX IF NOT EXISTS pending_order on orders(uid,e) where status='Requested';
CREATE TABLE IF NOT EXISTS members(uid integer primary key,until integer);
CREATE TABLE IF NOT EXISTS readingdays(uid integer,day text,primary key(uid,day));
CREATE TABLE IF NOT EXISTS follows(uid integer,author integer,primary key(uid,author));
CREATE TABLE IF NOT EXISTS duels(code text primary key,host integer,guest integer,questions text,first integer,second integer,expires integer);
CREATE TABLE IF NOT EXISTS placements(id integer primary key,enabled integer);
insert or ignore into placements values(1,1);
`);
  if (!all("pragma table_info(editions)").some((x) => x.name === "cover"))
    db.exec("alter table editions add column cover text");
  const premium = (uid) =>
    one(
      "select until from members where uid=? and until>?",
      uid || 0,
      Date.now(),
    )?.until || 0;
  const ai = !!(process.env.PV_AI_URL && process.env.PV_AI_MODEL);
  const price = Number(process.env.PV_MONTH_INR || 99);
  check(Number.isSafeInteger(price) && price > 0 && price <= 100000);
  const capabilities = (me) => ({
    premium: premium(me?.id),
    ai,
    price,
    display: !!one("select enabled from placements where id=1").enabled,
  });
  const model = async (uid, p) => {
    check(ai, "AI is not configured", 503);
    limit("ai" + uid, 5);
    const prompt = field(p.prompt, 3000),
      task = field(p.task, 50);
    const url = new URL(process.env.PV_AI_URL);
    check(
      url.protocol === "https:" ||
        ["localhost", "127.0.0.1"].includes(url.hostname),
    );
    const res = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(45000),
      headers: {
        "Content-Type": "application/json",
        ...(process.env.PV_AI_KEY
          ? { Authorization: "Bearer " + process.env.PV_AI_KEY }
          : {}),
      },
      body: JSON.stringify({
        model: process.env.PV_AI_MODEL,
        max_tokens: 1200,
        messages: [
          {
            role: "system",
            content:
              "Draft original, family-friendly " +
              task +
              " for PlayVolt. Return plain text.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    check(res.ok, "AI provider unavailable", 502);
    return {
      output: field((await res.json()).choices?.[0]?.message?.content, 30000),
    };
  };
  return {
    capabilities,
    async handle(me, p, remote) {
      const uid = me?.id || 0,
        admin = me?.role === "owner",
        a = p.action,
        id = Number(p.id) || 0;
      if (a === "shelves") {
        return all(
          "select id,kind,title,author,format,parts,credit,license from playableCatalog where state='Listed' and format in ('text','audio') order by title limit 300",
        );
      }
      if (a === "directory") {
        const state = p.state || "Listed";
        check(
          state === "Listed" || (admin && ["Hidden", "Review"].includes(state)),
        );
        const q = String(p.q || "").slice(0, 100),
          kind = String(p.kind || "").slice(0, 50);
        const page =
          Number.isSafeInteger(p.page) && p.page >= 0 && p.page < 100000
            ? p.page
            : 0;
        const filter =
          " from playableCatalog where state=? and (?='' or kind=?) and (?='' or instr(lower(title||' '||coalesce(author,'')||' '||provider),lower(?))>0)";
        const args = [state, kind, kind, q, q];
        return {
          groups: all(
            "select kind,count(*) n from playableCatalog where state=? group by kind",
            state,
          ),
          total: one("select count(*) n" + filter, ...args).n,
          rows: all(
            "select id,kind,title,author,provider,format,parts,credit,license,source,json_extract(answers,'$[0]') options" +
              filter +
              " order by answers is not null,title,id limit 18 offset ?",
            ...args,
            page * 18,
          ).map((x) => ({ ...x, options: JSON.parse(x.options) })),
        };
      }
      if (a === "answer") {
        const row = one(
          "select answers from directory where id=? and state='Listed' and answers is not null",
          id,
        );
        check(row, "Question unavailable", 404);
        const [options, answer] = JSON.parse(row.answers);
        check(options.includes(p.choice));
        return { answer };
      }
      if (a === "moderateLink") {
        check(admin && ["Hidden", "Listed", "Review"].includes(p.state));
        if (p.state === "Listed")
          check(
            one(
              "select 1 from directory d left join hosted h using(id) where d.id=? and (answers is not null or (h.parts>0 and redistribution=1))",
              id,
            ),
            "Local media and redistribution rights required",
            409,
          );
        transaction(() => {
          check(
            run("update directory set state=? where id=?", p.state, id)
              .changes === 1,
          );
          run(
            "insert into directoryAudit(item,owner,decision) values(?,?,?)",
            id,
            uid,
            p.state,
          );
        });
        return { ok: true };
      }
      const e = one("select * from editions where id=?", id);
      const owns = e && uid === e.uid;
      const valid = e && (owns || admin || e.status === "Live");
      const bought = one(
        "select id from orders where uid=? and e=? and status='Confirmed'",
        uid,
        id,
      );
      const allowed =
        valid &&
        (owns ||
          admin ||
          !e.price ||
          bought ||
          (e.kind !== "Asset" && premium(uid)));
      if (a === "browse") {
        return {
          items: all(
            `select e.*,coalesce(u.studio,'PlayVolt Originals') studio,s.liked,s.saved,s.page,s.visited,
(select count(*) from shelf where e=e.id and liked=1) likes,
exists(select 1 from follows where uid=? and author=e.uid) following,
exists(select 1 from orders where uid=? and e=e.id and status='Confirmed') purchased
from editions e left join users u on u.id=e.uid left join shelf s on s.e=e.id and s.uid=? where e.status='Live' or e.uid=? or ?=1 order by e.id desc`,
            uid,
            uid,
            uid,
            uid,
            +admin,
          ).map((x) => (admin || x.uid === uid ? x : { ...x, note: "" })),
          orders: uid
            ? all(
                "select o.*,coalesce(e.title,'Premium') title from orders o left join editions e on e.id=o.e where o.uid=? or o.creator=? or ?=1 order by o.id desc",
                uid,
                uid,
                +admin,
              ).map((o) =>
                admin
                  ? o
                  : o.uid === uid
                    ? { ...o, receipt: null }
                    : {
                        title: o.title,
                        id: o.id,
                        status: o.status,
                        share: o.share,
                        creator: o.creator,
                      },
              )
            : [],
          reports: admin
            ? all(
                "select * from responses where kind='Report' and status='Open'",
              )
            : [],
          days: all(
            "select day from readingdays where uid=? order by day desc limit 365",
            uid,
          ).map((x) => x.day),
          ...capabilities(me),
        };
      }
      if (a === "read") {
        limit("read" + (uid || remote), 90);
        check(allowed, "This edition needs access", 403);
        const pages = all(
          "select body from panels where e=? order by i",
          id,
        ).map((x) => x.body);
        if (uid && e.status === "Live") {
          run(
            "insert into shelf(uid,e,visited) values(?,?,CURRENT_TIMESTAMP) on conflict(uid,e) do update set visited=CURRENT_TIMESTAMP",
            uid,
            id,
          );
          run("update editions set views=views+1 where id=?", id);
          if (e.kind !== "Asset")
            run("insert or ignore into readingdays values(?,date('now'))", uid);
        }
        return {
          pages,
          comments: all(
            "select r.id,u.studio,r.body from responses r join users u on u.id=r.uid where r.e=? and kind='Comment' and status='Live' order by r.id desc limit 100",
            id,
          ),
        };
      }
      check(me, "Sign in first", 401);
      if (a === "ai") return model(uid, p);
      if (a === "submit") {
        limit("submit" + uid, 12);
        check(
          p.rights === true &&
            [
              "Comic",
              "Manga",
              "Webtoon",
              "Novel",
              "Interactive",
              "Asset",
            ].includes(p.kind) &&
            Number.isInteger(p.price) &&
            p.price >= 0 &&
            p.price <= 10000,
        );
        check(
          Array.isArray(p.pages) && p.pages.length > 0 && p.pages.length <= 30,
          "Supply 1–30 pages",
          400,
        );
        const pages = [];
        for (const raw of p.pages) {
          if (["Novel", "Interactive"].includes(p.kind)) {
            pages.push(field(raw, 20000));
            continue;
          }
          check(
            typeof raw === "string" &&
              /^data:image\/(png|jpeg|webp);base64,/.test(raw),
            "PNG, WebP or JPEG required",
            400,
          );
          const img = sharp(Buffer.from(raw.split(",")[1], "base64"), {
            limitInputPixels: 16000000,
          });
          check(
            ["png", "jpeg", "webp"].includes((await img.metadata()).format),
          );
          const bytes = await img
            .rotate()
            .resize({
              width: 1800,
              height: 5000,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 88 })
            .toBuffer();
          pages.push("data:image/webp;base64," + bytes.toString("base64"));
        }
        check(
          pages.join("").length <= 15000000,
          "Split this into smaller chapters",
          400,
        );
        const cover =
          pages[0].startsWith("data:image/webp;base64,") &&
          !["Novel", "Interactive"].includes(p.kind)
            ? "data:image/webp;base64," +
              (
                await sharp(Buffer.from(pages[0].split(",")[1], "base64"))
                  .resize(270, 200)
                  .webp()
                  .toBuffer()
              ).toString("base64")
            : null;
        transaction(() => {
          const item = run(
            "insert into editions(uid,kind,title,chapter,lang,genre,summary,price,status) values(?,?,?,?,?,?,?,?,'Pending')",
            uid,
            p.kind,
            field(p.title),
            field(p.chapter),
            field(p.lang, 40),
            field(p.genre, 50),
            field(p.summary, 700),
            p.price,
          ).lastInsertRowid;
          if (cover) run("update editions set cover=? where id=?", cover, item);
          pages.forEach((body, i) =>
            run("insert into panels values(?,?,?)", item, i, body),
          );
        });
      } else if (a === "review") {
        check(admin && e && ["Live", "Rejected", "Hidden"].includes(p.status));
        run(
          "update editions set status=?,note=? where id=?",
          p.status,
          p.note ? field(p.note, 300) : "",
          id,
        );
      } else if (a === "withdraw") {
        check(owns && e.status === "Pending");
        run("update editions set status='Withdrawn' where id=?", id);
      } else if (a === "order") {
        check(
          id === 0 || (e?.status === "Live" && e.price && !owns && !bought),
        );
        check(
          !one(
            "select id from orders where uid=? and e=? and status='Requested'",
            uid,
            id,
          ),
          "Already requested",
          409,
        );
        const share = one("select share from settings where id=1").share;
        run(
          "insert into orders(uid,e,amount,creator,share,status) values(?,?,?,?,?,'Requested')",
          uid,
          id,
          e?.price || price,
          e?.uid || 0,
          e ? Math.round(e.price * share) : 0,
        );
      } else if (a === "settle") {
        check(admin);
        transaction(() => {
          const o = one(
            "select * from orders where id=? and status='Requested'",
            id,
          );
          check(o, "Request already handled", 409);
          if (p.reject) {
            run("update orders set status='Declined' where id=?", id);
            return;
          }
          check(
            !o.e ||
              one("select id from editions where id=? and status='Live'", o.e),
          );
          const receipt = field(p.receipt, 100);
          check(
            !one("select id from orders where receipt=?", receipt),
            "Reference used",
            409,
          );
          run(
            "update orders set status='Confirmed',receipt=? where id=?",
            receipt,
            id,
          );
          if (!o.e)
            run(
              "insert or replace into members values(?,?)",
              o.uid,
              Math.max(Date.now(), premium(o.uid)) + 30 * 86400000,
            );
        });
      } else if (a === "post") {
        check(
          valid &&
            ["Comment", "Report"].includes(p.kind) &&
            (allowed || p.kind === "Report"),
        );
        limit("post" + uid, 6);
        run(
          "insert into responses(uid,e,kind,body,status) values(?,?,?,?,?)",
          uid,
          id,
          p.kind,
          field(p.body, 500),
          p.kind === "Report" ? "Open" : "Live",
        );
      } else if (a === "resolve") {
        check(admin);
        run("update responses set status='Closed' where id=?", id);
      } else if (a === "display") {
        check(admin);
        run("update placements set enabled=? where id=1", Number(!!p.enabled));
      } else if (["liked", "saved", "page", "follow"].includes(a)) {
        check(valid);
        if (a === "follow") {
          if (p.on)
            run("insert or ignore into follows values(?,?)", uid, e.uid);
          else run("delete from follows where uid=? and author=?", uid, e.uid);
        } else {
          if (a === "page")
            check(
              allowed && Number.isInteger(p.page) && p.page >= 0 && p.page < 30,
            );
          run("insert or ignore into shelf(uid,e) values(?,?)", uid, id);
          run(
            "update shelf set " + a + "=? where uid=? and e=?",
            a === "page" ? p.page : Number(!!p.on),
            uid,
            id,
          );
        }
      } else if (a === "duel") {
        const code = p.code
          ? field(p.code, 20).toUpperCase()
          : key().slice(0, 10).toUpperCase();
        run("delete from duels where expires<?", Date.now());
        if (!p.code) {
          limit("rooms" + uid, 10);
          const pairs = Array.from({ length: 5 }, () => [
            1 + Math.floor(Math.random() * 15),
            1 + Math.floor(Math.random() * 12),
          ]);
          run(
            "insert into duels(code,host,questions,expires) values(?,?,?,?)",
            code,
            uid,
            JSON.stringify(pairs),
            Date.now() + 900000,
          );
        }
        if (p.join)
          run(
            "update duels set guest=? where code=? and guest is null and host!=?",
            uid,
            code,
            uid,
          );
        const room = one("select * from duels where code=?", code);
        check(
          room && (room.host === uid || room.guest === uid),
          "Invalid, full or expired room",
          404,
        );
        const side = room.host === uid ? "first" : "second",
          pairs = JSON.parse(room.questions);
        if (p.answers && room[side] == null) {
          check(Array.isArray(p.answers) && p.answers.length === 5);
          room[side] = pairs.filter(
            ([x, y], i) => x * y === p.answers[i],
          ).length;
          run("update duels set " + side + "=? where code=?", room[side], code);
        }
        return {
          code,
          pairs,
          joined: !!room.guest,
          score: room[side],
          other:
            room[side] != null
              ? room[side === "first" ? "second" : "first"]
              : null,
        };
      } else check(false, "Unknown action", 400);
      return { ok: true };
    },
  };
}
