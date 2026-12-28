import { resolve } from "node:path";
export function installFeed(db){
  db.prepare("ATTACH DATABASE ? AS gm_source").run(resolve("data/feed.sqlite"));
  let local=[];
  try{
    local=db.prepare("SELECT * FROM gm_source.local_html ORDER BY id DESC").all();
    db.exec("CREATE TABLE IF NOT EXISTS gm_feed(id INTEGER PRIMARY KEY,token TEXT UNIQUE,title TEXT,genre TEXT,description TEXT,instructions TEXT,tags TEXT,cover TEXT,width INTEGER,height INTEGER)");
    db.exec(`INSERT INTO gm_feed SELECT * FROM gm_source.gm_feed WHERE true
      ON CONFLICT(id) DO UPDATE SET token=excluded.token,title=excluded.title,genre=excluded.genre,description=excluded.description,instructions=excluded.instructions,tags=excluded.tags,cover=excluded.cover,width=excluded.width,height=excluded.height
      WHERE gm_feed.token<>excluded.token OR gm_feed.title<>excluded.title OR gm_feed.description<>excluded.description OR gm_feed.instructions<>excluded.instructions OR gm_feed.genre<>excluded.genre OR gm_feed.tags<>excluded.tags OR gm_feed.cover<>excluded.cover OR gm_feed.width<>excluded.width OR gm_feed.height<>excluded.height`);
    db.exec("CREATE TEMP TABLE gm_checks(id INTEGER PRIMARY KEY,token TEXT,game TEXT,cover_status TEXT,walkthrough TEXT,reason TEXT)");
    if(db.prepare("SELECT 1 FROM gm_source.sqlite_master WHERE name='gm_checks'").get())
      db.exec("INSERT INTO temp.gm_checks SELECT id,token,game,cover_status,walkthrough,reason FROM gm_source.gm_checks");
    db.exec("CREATE TEMP TABLE gd_live(id INTEGER PRIMARY KEY,token TEXT,title TEXT,genre TEXT,description TEXT,instructions TEXT,tags TEXT,cover TEXT,width INTEGER,height INTEGER,walkthrough TEXT,cover_status TEXT,provider TEXT,rating REAL)");
    if(db.prepare("SELECT 1 FROM gm_source.sqlite_master WHERE name='gd_live'").get())
      db.exec("INSERT INTO temp.gd_live SELECT * FROM gm_source.gd_live WHERE rating BETWEEN 3.5 AND 5");
    db.exec(`CREATE TEMP VIEW available_feed AS SELECT g.*,c.walkthrough,c.cover_status,'GameMonetize' provider,NULL rating FROM main.gm_feed g
      LEFT JOIN temp.gm_checks c ON g.id=c.id AND g.token=c.token WHERE coalesce(c.reason,'')='' UNION ALL SELECT * FROM temp.gd_live`);
  }finally{db.exec("DETACH DATABASE gm_source")}
  const genres=db.prepare("SELECT DISTINCT genre FROM available_feed ORDER BY genre").all().map(x=>x.genre);
  db.exec("CREATE TABLE IF NOT EXISTS arcade_opens(id INTEGER,bucket INTEGER,n INTEGER,PRIMARY KEY(id,bucket))");
  return params=>{
    const bucket=Math.floor(Date.now()/1800000);
    if(params.has("shelves")){
      const pool=db.prepare(`SELECT g.id,g.title,g.genre,g.cover,coalesce(o.opens,0) opens FROM available_feed g
        LEFT JOIN (SELECT id,sum(n) opens FROM arcade_opens WHERE bucket>? GROUP BY id) o ON o.id=g.id
        ORDER BY opens DESC,g.id DESC`).all(bucket-48);
      const rotate=(items,size)=>{
        if(!items.length)return [];
        const start=(bucket*size)%items.length;
        return items.slice(start).concat(items.slice(0,start)).slice(0,size);
      };
      const top=rotate(pool.slice(0,30),5);
      const used=new Set(top.map(g=>g.id));
      return [{title:"Top Games",items:top},...genres.map(title=>({title,items:rotate(pool.filter(g=>g.genre===title&&!used.has(g.id)),10)})).filter(r=>r.items.length)];
    }
    const id=Number(params.get("id"));
    if(params.has("originals"))return local;
    if(id<0)return {game:local.find(g=>g.id===id)||null};
    if(id){
      const game=db.prepare("SELECT * FROM available_feed WHERE id=?").get(id)||null;
      if(game && params.get("open")==="1"){
        db.prepare("DELETE FROM arcade_opens WHERE bucket<=?").run(bucket-48);
        db.prepare("INSERT INTO arcade_opens VALUES(?,?,1) ON CONFLICT(id,bucket) DO UPDATE SET n=n+1").run(id,bucket);
      }
      return {game};
    }
    const args=[params.get("genre")||"", (params.get("q")||"").trim().toLowerCase().slice(0,100)];
    const where=" FROM available_feed WHERE (?='' OR genre=?) AND (?='' OR instr(lower(title||' '||tags),?)>0)";
    const values=[args[0],args[0],args[1],args[1]];
    const total=db.prepare("SELECT count(*) n"+where).get(...values).n;
    const offset=Math.max(0,Math.min(100000,parseInt(params.get("offset"))||0));
    return {genres,total,rows:db.prepare("SELECT id,title,genre,cover,provider,rating"+where+" ORDER BY id DESC LIMIT 30 OFFSET ?").all(...values,offset)};
  };
}
