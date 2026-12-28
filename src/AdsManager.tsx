import {GMPanel,gmBreak} from "./GameMonetize";
import React,{useEffect,useState,useRef} from "react";
import {registerAdAdapter,networks} from "./ad-router";
import "./ads-manager.css";

const w=window as any;
let active:any=null;
let gameId:number;
const listeners=new Set<()=>void>();
const scripts=new Map<string,Promise<void>>();
function load(url:string){
  if(!scripts.has(url)) scripts.set(url,new Promise<void>((resolve,reject)=>{
    const s=document.createElement("script");
    s.async=true;s.crossOrigin="anonymous";s.src=url;
    s.onload=()=>resolve();s.onerror=()=>{scripts.delete(url);reject(Error("Tag unavailable"))};
    document.head.append(s);
  }));
  return scripts.get(url)!;
}
const google=(id:string)=>load("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client="+id);
function allowed(){return location.protocol==="https:" && w.playVoltConsent?.ads===true}
export function configureAds(config:any,id:number){
  gameId=id;
  active=allowed()?config:null;
  listeners.forEach(fn=>fn());
  if(!active)return;
  if(active.analytics!=="off" && w.playVoltConsent?.analytics===true && !w.pvTag){
    w.pvTag=true;
    const layer=w.dataLayer ||= [];
    if(active.analytics==="gtm"){
      layer.push({"gtm.start":Date.now(),event:"gtm.js"});
      load("https://www.googletagmanager.com/gtm.js?id="+active.gtm).catch(()=>{});
    }else{
      function tag(...args:any[]){layer.push(arguments)}
      tag("js",new Date());tag("config",active.ga);
      load("https://www.googletagmanager.com/gtag/js?id="+active.ga).catch(()=>{});
    }
  }
}
const providers=(format:string)=>allowed()? (active?.providers||[]).filter(p=>p.formats.includes(format)&&(p.key!=="gamemonetize"||p.options.games[gameId])).sort((a,b)=>a.priority-b.priority):[];
function partner(p,format,placement,host,signal){
  return new Promise<{shown:boolean,completed:boolean}>((resolve)=>{
    const frame=document.createElement("iframe");
    frame.title=p.name+" advertisement";
    frame.setAttribute("sandbox","allow-scripts allow-popups");
    frame.style.cssText=host?"border:none;width:100%;height:250px":"position:fixed;inset:0;width:100%;height:100%;z-index:99999;border:none;background:#111";
    const finish=(shown=false,completed=false)=>{
      clearTimeout(timer);window.removeEventListener("message",message);
      if(!host||!shown)frame.remove();
      resolve({shown,completed});
    };
    function message(e:MessageEvent){
      if(e.source!==frame.contentWindow||e.data?.type!=="pv-ad-result")return;
      finish(e.data.shown===true,e.data.completed===true);
    }
    const timer=setTimeout(()=>finish(),host?8000:85000);
    signal.addEventListener("abort",()=>{frame.remove();finish()},{once:true});
    window.addEventListener("message",message);
    const u=new URL(p.bridge);
    u.search=new URLSearchParams({network:p.key,id:p.id,game:String(gameId),format,placement}).toString();
    frame.src=u.href;
    (host||document.body).appendChild(frame);
  })
}
async function video(p,ctx,signal){
  if(p.key==="gamemonetize")return gmBreak(p.options.games[gameId],ctx.format==="rewarded",signal);
  if(p.key!=="h5")return partner(p,ctx.format,ctx.placement,null,signal);
  await google(p.id);
  if(signal.aborted||!allowed())return {shown:false,completed:false};
  return new Promise<{shown:boolean,completed:boolean}>(resolve=>{
    let completed=false;
    (w.adsbygoogle ||= []).push({
      type:ctx.format==="rewarded"?"reward":"next",name:ctx.placement,
      beforeAd:()=>{},afterAd:()=>{},
      ...(ctx.format==="rewarded"?{beforeReward:show=>{if(!signal.aborted)show()},adViewed:()=>{completed=true},adDismissed:()=>{completed=false}}:{}),
      adBreakDone:info=>resolve({shown:info.breakStatus==="viewed"||info.breakStatus==="dismissed",completed})
    });
  })
}
for(const network of networks)registerAdAdapter({
  network,priority:1,
  eligible:c=>c.gameId===gameId&&providers(c.format)[0]?.name===network,
  show:(c,signal)=>video(providers(c.format)[0],c,signal)
});

let nextId=0;
export function NetworkUnit({game,banner=false,variant=0,children}:any){
  const [revision,refresh]=useState(0),[failed,fail]=useState(false);
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const notify=()=>{fail(false);refresh(n=>n+1)};
    listeners.add(notify);notify();return ()=>{listeners.delete(notify)}
  },[]);
  const p=game.id===gameId && !game.sponsor && game.stage==="Full" && banner && !variant && providers("display")[0];
  useEffect(()=>{
    const host=ref.current;
    if(!p||!host||failed)return;
    const ctl=new AbortController();
    let slot,obs;
    async function mount(){
      if(p.key==="adsense"){
        await google(p.id);
        if(ctl.signal.aborted||!allowed())return;
        const ad=document.createElement("ins");
        ad.className="adsbygoogle";ad.style.display="block";
        Object.assign(ad.dataset,{adClient:p.id,adSlot:p.units.display,adFormat:"auto",fullWidthResponsive:"true"});
        obs=new MutationObserver(()=>{if(ad.dataset.adStatus==="unfilled")fail(true)});
        obs.observe(ad,{attributes:true});host!.appendChild(ad);
        (w.adsbygoogle ||= []).push({});
      }else if(p.key==="gam"){
        await load("https://securepubads.g.doubleclick.net/tag/js/gpt.js");
        const g=w.googletag;
        g.cmd.push(()=>{
          if(ctl.signal.aborted||!allowed())return;
          host!.id="pv-gpt-"+(++nextId);
          const width=host!.clientWidth;
          if(width<300)return fail(true);
          slot=g.defineSlot(p.units.path,width>=728?[728,90]:[300,250],host!.id);
          if(!slot)return fail(true);
          slot.addService(g.pubads());g.enableServices();g.display(host!.id);
        })
      }else if(!(await partner(p,"display","lower",host,ctl.signal)).shown&&!ctl.signal.aborted)fail(true);
    }
    mount().catch(()=>{if(!ctl.signal.aborted)fail(true)});
    return ()=>{ctl.abort();obs?.disconnect();if(slot)w.googletag.destroySlots([slot]);host.replaceChildren()};
  },[p,revision,failed]);
  return !p||failed?children:<div className="adbox bannerAd"><small>Advertisement</small><div ref={ref}/></div>
}

export function AdsManager({games,config,mutate,busy,enabled}){
  const example=games.find(g=>g.stage==="Full");
  const [draft,set]=useState(config),[test,preview]=useState<any>(null),[status,log]=useState("");
  const update=(row,patch)=>set({...draft,providers:draft.providers.map(p=>p.key===row.key?{...p,...patch}:p)});
  const run=(p,format)=>{preview({p,format});log("Local test opened. No external request or revenue.")};
  return <div className="pvManager">
    <small>OWNER WORKSPACE / MONETIZATION</small>
    <h1>PlayVolt Ads Manager</h1>
    <p>Master ads {enabled?"on":"off"} · {draft.providers.filter(p=>p.enabled).length} of 9 selected · <a href="/admin/store">Ad reports ↗</a></p>
    <p>Previews are local simulations. Live ads require approval, master ads, a public HTTPS origin and a consent signal. Smaller priority numbers win. Use public IDs only.</p>
    <label>Analytics <select value={draft.analytics} onChange={e=>set({...draft,analytics:e.target.value})}><option value="off">Off</option><option value="gtm">{draft.gtm}</option><option value="ga">{draft.ga}</option></select></label>
    <button className="primary" disabled={busy} onClick={()=>mutate("admin/ads",draft,"Ads settings saved")}>Save settings</button>
    <p role="status">{status}</p>
    <GMPanel games={games} options={draft.providers[6].options} change={options=>update(draft.providers[6],{options})}/>
    <div className="pvNetworks">{draft.providers.map((p,i)=><section key={p.key}>
      <small>{p.enabled?"Selected":p.approved?"Approved · off":i>=1&&i<=3?"Review pending":"Off"}</small>
      <h2>{p.name}</h2>
      {i===6?<p>Uses mapped game IDs above.</p>:<label>Public ID<input value={p.id} onChange={e=>update(p,{id:e.target.value.trim()})}/></label>}
      {Object.keys(p.units).map(k=><label key={k}>{k}<input value={p.units[k]} onChange={e=>update(p,{units:{...p.units,[k]:e.target.value.trim()}})}/></label>)}
      {i===0&&<p>Display serves below the player. Other units are reserved for content pages.</p>}
      {i>2&&i!==6&&<p>{p.bridge?"Partner bridge configured":"Needs provider tag and PV_AD_"+p.key.toUpperCase()}</p>}
      <label>Priority<input type="number" min="1" max="99" value={p.priority} onChange={e=>update(p,{priority:Number(e.target.value)})}/></label>
      <label><input type="checkbox" checked={p.approved} onChange={e=>update(p,{approved:e.target.checked,enabled:false})}/> Approval confirmed</label>
      <label><input type="checkbox" checked={p.enabled} disabled={!p.approved||(i>2&&i!==6&&!p.bridge)} onChange={e=>update(p,{enabled:e.target.checked})}/> Enable live</label>
      {example && <p><a href={"/#game/"+example.id+"?testAd="+p.key}>Preview around a game ↗</a></p>}
      {p.formats.map(f=><button key={f} onClick={()=>run(p,f)}>Test {f}</button>)}
    </section>)}</div>
    {test&&<div className="pvTest" role="dialog" aria-modal="true"><section>
      <small>TEST AD · SIMULATION</small><h2>{test.p.name}</h2>
      <p>{test.format} · No charge</p>
      <button onClick={()=>{log(test.p.name+" · "+test.format+" completed"+(test.format==="rewarded"?" · test reward earned":""));preview(null)}}>Complete test</button>
      <button onClick={()=>{log("Dismissed · no reward");preview(null)}}>Dismiss</button>
    </section></div>}
  </div>
}
