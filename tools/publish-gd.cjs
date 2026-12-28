const {DatabaseSync}=require("node:sqlite"),fs=require("node:fs"),sharp=require("sharp"),{chromium}=require("playwright");
const db=new DatabaseSync("data/feed.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS gd_live(id INTEGER PRIMARY KEY,token TEXT UNIQUE,title TEXT,genre TEXT,description TEXT,instructions TEXT,tags TEXT,cover TEXT,width INTEGER,height INTEGER,walkthrough TEXT,cover_status TEXT,provider TEXT,rating REAL);
CREATE TABLE IF NOT EXISTS gd_reviews(token TEXT PRIMARY KEY,evidence TEXT)`);
async function main(){
 const reviews=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
 for(const v of reviews){
  const row=db.prepare("SELECT raw FROM gd_candidates JOIN gd_scan USING(token) WHERE startup='200' AND token=? AND state='unrated'").get(v.token);
  if(!row||!Number.isFinite(v.stars)||v.stars<3.5||v.stars>5||!Number.isInteger(v.votes)||v.votes<1||!/^https:\/\//.test(v.source||"")||v.permitted!==true||!v.rightsEvidence||!v.reviewed)continue;
  const x=JSON.parse(row.raw),t=v.token,url="https://html5.gamedistribution.com/"+t+"/";
  if(!/^[a-f0-9]{32}$/.test(t)||x.Url!==url||x.Type!=="html5"||x.Status!=="2"||!x.Instructions?.trim())continue;
  const cover=x.Asset.find(a=>a==="https://img.gamedistribution.com/"+t+"-512x384.jpg");
  if(!cover)continue;
  const res=await fetch(cover,{redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!res.ok)continue;
  await sharp(Buffer.from(await res.arrayBuffer())).raw().toBuffer();
  const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:true});
  try{
   const page=await browser.newPage();
   let unsafe=false;
   page.on("popup",()=>unsafe=true);
   page.on("console",m=>{if(/unsafe attempt|blocked opening/i.test(m.text()))unsafe=true});
   await page.route("**/*",r=>{
    const req=r.request();
    if(req.isNavigationRequest()&&!req.url().startsWith(url)){unsafe=true;return r.abort()}
    return r.continue();
   });
   await page.setContent('<iframe sandbox="allow-scripts allow-same-origin allow-pointer-lock" src="'+url+'?gd_sdk_referrer_url=http%3A%2F%2Flocalhost%3A5183%2F"></iframe>');
   await page.frameLocator("iframe").locator("canvas").first().waitFor({timeout:20000});
   await page.waitForTimeout(4000);
   if(unsafe)continue;
   db.prepare("INSERT OR REPLACE INTO gd_reviews VALUES(?,?)").run(t,JSON.stringify(v));
   db.prepare("INSERT INTO gd_live VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET rating=excluded.rating").run(1000000+parseInt(t.slice(0,12),16),t,x.Title,x.Category[0],x.Description,x.Instructions,x.Tag.join(" "),cover,+x.Width,+x.Height,null,"decoded","GameDistribution",v.stars);
  }finally{await browser.close()}
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
