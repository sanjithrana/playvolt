const {chromium}=require("playwright"),fs=require("node:fs");
const rows=new (require("node:sqlite").DatabaseSync)("data/feed.sqlite",{readOnly:true}).prepare("select id,token from gm_feed order by id desc").all();
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:true});
 const deep=process.argv.includes("--deep");
 const retry=deep||process.argv.includes("--review");
 const out=deep?"docs/frame-deep.csv":retry?"docs/frame-review.csv":"docs/frame-checks.csv";
 if(!fs.existsSync(out))fs.writeFileSync(out,"id,result\n");
 const done=new Set(fs.readFileSync(out,"utf8").split("\n").map(s=>+s.split(",")[0]));
 const pending=new Set();
 if(retry){
  for(const line of fs.readFileSync(deep?"docs/frame-review.csv":"docs/frame-checks.csv","utf8").split(/\r?\n/)){
   const [id,state]=line.split(",");
   if(state && !["canvas","bootstrap"].includes(state))pending.add(+id);
  }
 }
 const host="html5.gamemonetize.co";
 async function run(){
  while(rows.length){
   const {id,token}=rows.shift();if(done.has(id)||(retry&&!pending.has(id)))continue;
   const page=await browser.newPage({serviceWorkers:"block"});
   let result="timeout",external=false,attempt=false;
   try{
    page.on("console",msg=>{if(/Unsafe attempt to initiate navigation|Blocked opening .*sandboxed/i.test(msg.text()))attempt=true});
    await page.route("**/*",r=>{
     const req=r.request(),url=new URL(req.url());
     if(url.hostname!==host&&req.isNavigationRequest()&&req.frame().parentFrame()===page.mainFrame())external=true;
     return url.hostname===host && (retry || ["document","script"].includes(req.resourceType()))?r.continue():r.abort()
    });
    await page.setContent('<iframe sandbox="allow-scripts allow-same-origin allow-pointer-lock" src="https://'+host+'/'+token+'/"></iframe>',{waitUntil:"domcontentloaded",timeout:6000});
    const frame=page.frames()[1];
    await frame.waitForURL(/^https:/,{waitUntil:"commit",timeout:deep?22000:6500});
    await page.waitForTimeout(deep?12000:retry?4000:500);
    result=await Promise.race([frame.evaluate(()=>document.querySelector("canvas")?"canvas":document.querySelector("script,iframe")?"bootstrap":"inspect"),page.waitForTimeout(deep?16000:retry?6000:1700).then(()=>"slow")]);
   }catch{}
   await page.close({runBeforeUnload:false});
   fs.appendFileSync(out,id+","+(external?"external":attempt?"attempt":result)+"\n");
  }
 }
 await Promise.all(Array.from({length:retry?2:8},run));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
