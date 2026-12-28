import React,{useState} from "react";

const account="https://gamemonetize.com/account/";
const links={
  Developer:{"Add game":"gameadd","My games":"games","Reports":"reports"},
  Publisher:{"Add website":"websiteadd","My websites":"websites","Reports":"reportspublisher"},
  Walkthroughs:{"Reports":"reportswalkthrough","Get code":"getwalkthrough"},
  Account:{"Dashboard":"","Settings":"account","Payment settings":"paymentsettings","Payments":"payments","FAQ":"faq"},
  Resources:{"Game feed":"gamefeed","CMS Arcade":"arcadecms","Marketplace":"https://sellanycode.com/?utm_source=gamemonetize&partners","SDK status":"https://gamemonetize.com/sdk","SDK source":"https://github.com/MonetizeGame/GameMonetize.com-SDK","Tutorial":"https://gamemonetize.com/blog/beginner-s-guide-to-unity-webgl-how-to-open-test-add-the-gamemonetize-sdk-and-upload-your-game","Support":"mailto:info@gamemonetize.com"}
};
export function GMPanel({games,options:o,change}){
  const [domain,setDomain]=useState(""),[result,setResult]=useState(""),[game,pick]=useState(String(games[0]?.id||""));
  const patch=(values)=>change({...o,...values});
  async function verify(){
    try{
      const res=await fetch("/ads.txt",{cache:"no-store"});
      const lines=(await res.text()).split(/\r?\n/).map(x=>x.trim());
      const valid=res.ok && res.headers.get("content-type")?.startsWith("text/plain") && ["5519830896693885","4764333688337558"].every(id=>lines.includes("google.com, pub-"+id+", DIRECT, f08c47fec0942fa0"));
      setResult(location.host+(valid?" · Both seller records found":" · Missing seller records"));
    }catch{setResult("Could not read ads.txt")}
  }
  return <section className="gmSetup">
    <small>GAME MONETIZE / PUBLISHER</small>
    <h2>Websites &amp; ads.txt</h2>
    <p>Track domains here. Submit and verify each site in My websites. Status is recorded manually. Save changes with Save settings above.</p>
    <a href="/ads.txt" target="_blank" rel="noopener">Open ads.txt ↗</a> <button onClick={verify}>Check this host</button>
    <span role="status">{result}</span>
    <div><input placeholder="example.com" aria-label="Website domain" value={domain} onChange={e=>setDomain(e.target.value.trim().toLowerCase())}/>
    <button onClick={()=>{
      if(!/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/.test(domain)||o.sites.some(x=>x.domain===domain))return setResult("Enter a unique domain without https:// or a path.");
      patch({sites:[...o.sites,{domain,status:"Draft"}]});setDomain("");setResult("Domain added locally. Save settings to keep it.");
    }}>Add domain</button></div>
    {o.sites.map((site,i)=><div key={site.domain}>{site.domain}
      <select aria-label={site.domain+" review status"} value={site.status} onChange={e=>patch({sites:o.sites.map((s,j)=>i===j?{...s,status:e.target.value}:s)})}>
        {["Draft","Submitted","Approved","Rejected"].map(s=><option key={s}>{s}</option>)}
      </select>
      <button onClick={()=>patch({sites:o.sites.filter((_,j)=>i!==j)})}>Remove</button>
    </div>)}
    <h2>Game IDs &amp; walkthroughs</h2>
    <select aria-label="PlayVolt game" value={game} onChange={e=>pick(e.target.value)}>
      {games.map(g=><option key={g.id} value={g.id}>{g.title} {o.games[g.id]?"✓":""}</option>)}
    </select>
    <input aria-label="GameMonetize game ID" placeholder="GameMonetize game ID" value={o.games[game]||""} onChange={e=>patch({games:{...o.games,[game]:e.target.value.trim()}})}/>
    <label><input type="checkbox" checked={o.walkthrough} onChange={e=>patch({walkthrough:e.target.checked})}/> Offer walkthroughs for mapped games</label>
    <label><input type="checkbox" checked={o.mini} onChange={e=>patch({mini:e.target.checked})}/> Mini player inside video frame</label>
    <label>Player height (px)<input type="number" min="240" max="800" value={o.height} onChange={e=>patch({height:Number(e.target.value)})}/></label>
    <label>Player color<input type="color" value={o.color} onChange={e=>patch({color:e.target.value})}/></label>
    <h2>GameMonetize account ↗</h2>
    {Object.entries(links).map(([group,items])=><p key={group}><b>{group}</b> {Object.entries(items).map(([label,path])=><a key={label} style={{display:"inline-block",margin:"4px 10px"}} href={path.includes(":")?path:account+path} target="_blank" rel="noopener noreferrer">{label}</a>)}</p>)}
  </section>
}

export function Walkthrough({config,game,feedId=""}){
  const [open,set]=useState(false);
  const o=feedId?{height:420,mini:false,color:"#176a69",walkthrough:true}:config?.providers.find(p=>p.key==="gamemonetize")?.options;
  const id=feedId||o?.games[game.id];
  if(!id||!o.walkthrough||game.stage!=="Full"||(!feedId&&(location.protocol!=="https:"||(window as any).playVoltConsent?.ads!==true)))return null;
  const options={gameid:id,width:"100%",height:o.height+"px",color:o.color,getAds:"false",miniPlayer:String(o.mini)};
  return <div className="pvManager"><button onClick={()=>set(!open)}>{open?"Close walkthrough":"Watch walkthrough"}</button>
    {open&&<iframe title="GameMonetize walkthrough" sandbox="allow-scripts allow-presentation" allowFullScreen style={{border:0,width:"100%",height:o.height}} srcDoc={'<body style="margin:0;color:white"><div id="gamemonetize-video"></div><script>window.VIDEO_OPTIONS='+JSON.stringify(options).replaceAll("<","\\u003c")+'</script><script src="https://api.gamemonetize.com/video.js" onerror="document.body.textContent=\'Video unavailable\'"></script>'}/>}
  </div>
}

export function gmBreak(id:string,reward:boolean,signal:AbortSignal){
  return new Promise<{shown:boolean,completed:boolean}>(resolve=>{
    if(!/^[a-zA-Z0-9_-]{6,100}$/.test(id)||signal.aborted)return resolve({shown:false,completed:false});
    const frame=document.createElement("iframe");
    frame.title="GameMonetize advertisement";
    frame.sandbox.add("allow-scripts","allow-popups");
    frame.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:none;z-index:99999;background:#10141e";
    let shown=false;
    const finish=(completed=false)=>{
      clearTimeout(timer);frame.remove();window.removeEventListener("message",receive);
      resolve({shown:shown||completed,completed});
    };
    function receive(e:MessageEvent){
      if(e.source!==frame.contentWindow)return;
      if(e.data==="gm-start"){shown=true;clearTimeout(timer)}
      if(e.data==="gm-end")finish();
      if(e.data==="gm-earned")finish(reward);
    }
    const timer=setTimeout(()=>finish(),30000);
    signal.addEventListener("abort",()=>finish(),{once:true});
    window.addEventListener("message",receive);
    frame.srcdoc=`<body style="display:grid;place-content:center;color:white;text-align:center;font:18px sans-serif">
    <button id="watch" hidden style="padding:16px">Watch for reward</button>
    <button id="cancel" style="padding:12px">Cancel</button>
    <script>
    const tell=m=>parent.postMessage(m,"*"), reward=${reward};
    const cancelButton=document.getElementById("cancel"), watchButton=document.getElementById("watch");
    cancelButton.onclick=()=>tell("gm-end");
    window.SDK_OPTIONS={gameId:"${id}",onEvent(e){
      if(e.name==="SDK_GAME_PAUSE"){cancelButton.hidden=true;tell("gm-start")}
      if(e.name==="SDK_GAME_START"&&!reward)tell("gm-end");
      if(e.name!=="SDK_READY")return;
      if(!reward){sdk.showBanner();return}
      if(!sdk.rewardedReady?.()){tell("gm-end");return}
      watchButton.hidden=false;
      watchButton.onclick=async()=>{watchButton.disabled=true;try{const result=await sdk.showRewarded();tell(result.rewarded?"gm-earned":"gm-end")}catch{tell("gm-end")}};
    }};
    </script><script src="https://api.gamemonetize.com/sdk.js" onerror="tell('gm-end')"></script>`;
    document.body.appendChild(frame);
  })
}
