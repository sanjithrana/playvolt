import React,{useState,useEffect,useRef} from "react";
import {Walkthrough} from "./GameMonetize";
import "./arcade.css";

// Fixed desktop canvases need a full layout viewport even in a narrow column.
function GameViewport({game,children}:any){
  const box=useRef<HTMLDivElement>(null);
  const [scale,setScale]=useState(1);
  const fixed=game.id>0;
  const width=Number(game.width)||960;
  const height=Number(game.height)||600;
  useEffect(()=>{
    if(!fixed || !box.current)return;
    const observer=new ResizeObserver(([entry])=>{
      setScale(Math.min(entry.contentRect.width/width,entry.contentRect.height/height));
    });
    observer.observe(box.current);
    return ()=>observer.disconnect();
  },[fixed,width,height]);
  if(!fixed)return children;
  return <div ref={box} className="gmViewport" style={{aspectRatio:width+"/"+height}}>
    <div style={{width,height,transform:"translate(-50%,-50%) scale("+scale+")"}}>{children}</div>
  </div>
}

export function Arcade({go,suggestions=[],play,placement,id=0,query="",compact=false}:any){
  const [genre,filter]=useState(""),[offset,page]=useState(0),[data,set]=useState<any>(),[retry,reload]=useState(0);
  const [shelves,setShelves]=useState<any[]>([]);
  const [ready,setReady]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const port=useRef<MessagePort|null>(null);
  const reply=useRef<MessagePort|null>(null);
  const testing=(id===-1||id===-2) && ["localhost","127.0.0.1"].includes(location.hostname);
  const connect=()=>{
    if(id!==-1&&id!==-2)return;
    port.current?.close();
    const channel=new MessageChannel();
    port.current=channel.port1;
    channel.port1.onmessage=e=>{
      const answer=e.ports[0];
      if(!answer)return;
      if(e.data?.type==="ad" && testing && !reply.current && dialog.current){
        reply.current=answer;
        dialog.current.showModal();
      }else answer.postMessage({result:null});
    };
    player.current?.contentWindow?.postMessage("PlayVolt:connect",location.origin,[channel.port2]);
    setReady(true);
  };
  useEffect(()=>()=>{port.current?.close();reply.current?.close()},[]);
  useEffect(()=>{
    if(id||query||genre||offset)return;
    let timer,active=true;
    const update=async()=>{
      try{
        const r=await fetch("/api/arcade?shelves=1",{cache:"no-store"});
        if(active&&r.ok)setShelves(await r.json());
      }catch{}finally{
        if(active)timer=setTimeout(update,1800000-Date.now()%1800000+100);
      }
    };
    update();
    return ()=>{active=false;clearTimeout(timer)};
  },[id,query,genre,offset]);
  const player=useRef<HTMLIFrameElement>(null);
  const focusGame=()=>player.current?.contentWindow?.focus();
  useEffect(()=>{
    if(!id)return;
    const resume=(e:MessageEvent)=>{
      if(e.source!==player.current?.contentWindow||e.origin!=="https://html5.gamemonetize.co")return;
      if((e.data?.name??e.data)==="SDK_GAME_START")focusGame();
    };
    window.addEventListener("message",resume);
    return ()=>window.removeEventListener("message",resume);
  },[id]);
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{page(0)},[query,genre]);
  useEffect(()=>{
    const abort=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const args=new URLSearchParams({id:String(id),genre,q:query,offset:String(offset)});
        if(id>0&&!retry)args.set("open","1");
        const r=await fetch("/api/arcade?"+args,{signal:abort.signal});
        if(!r.ok)throw Error();
        const result=await r.json();
        if(!abort.signal.aborted)set(result);
      }catch{if(!abort.signal.aborted)set({error:true})}
    },query?220:0);
    return ()=>{clearTimeout(timer);abort.abort()};
  },[id,query,genre,offset,retry]);
  if(!data)return <p>Loading arcade…</p>;
  if(data.error)return <button onClick={()=>reload(retry+1)}>Retry arcade</button>;
  if(id){
    const g=data.game;
    if(!g)return <button onClick={()=>go("all games")}>Unavailable · Browse games</button>;
    return <div className="gmArcade">
      <button onClick={()=>go("all games")}>‹ All games</button>
      <h1>{g.title}</h1>
      <div className="gmLayout">
      <div className="gameRail">{placement?.(1)}<h2>Play next</h2><div className="gmNext">{suggestions.filter(x=>x.id!==id).map(x=><button key={x.id} onClick={()=>play(x)}><img src={x.cover} alt=""/><span>{x.title}</span></button>)}</div></div>
      <div className="gmStage">
      <GameViewport game={g}><iframe onLoad={connect} ref={player} className="gmPlayer" key={retry} title={g.title} sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="fullscreen; gamepad; autoplay" allowFullScreen src={id<0?"/originals/"+g.token+"/index.html?v=ads1":g.provider==="GameDistribution" ? "https://html5.gamedistribution.com/"+g.token+"/?gd_sdk_referrer_url="+encodeURIComponent(location.href) : "https://html5.gamemonetize.co/"+g.token+"/"} /></GameViewport>
      {testing&&<dialog className="localAd" ref={dialog} onClose={()=>{
        focusGame();
        reply.current?.postMessage({result:false});
        reply.current=null;
      }}>
        <button className="dismissAd" onClick={()=>dialog.current?.close()}>Close ×</button>
        <strong>PLAYVOLT · TEST AD</strong><h2>Game paused</h2>
        <p>Close or skip to continue {g.title} from the same spot.</p>
        <button onClick={()=>dialog.current?.close()}>Skip ad</button>
      </dialog>}
      <div className="gmTools">{testing&&<button disabled={!ready} onMouseDown={e=>e.preventDefault()} onClick={()=> (player.current?.contentWindow as any)?.testPlayVoltAd?.()}>Test ad · T</button>}<button onClick={focusGame}>Focus game</button><button onClick={()=>reload(retry+1)}>Restart</button>
      <button onClick={()=>(player.current?.closest(".gmViewport") || player.current)?.requestFullscreen()}>Fullscreen</button>
      <span>{g.genre} · Hosted by {g.provider} {g.rating && (" · "+g.rating+" / 5")}</span></div>
      <h2>How to play</h2><p>{g.instructions||g.description}</p>
      {g.provider==="GameMonetize" && g.walkthrough==="mp4" && <Walkthrough game={{stage:"Full"}} config={null} feedId={g.token}/>}
      <p>{g.description}</p>
      </div><div className="gameRail">{placement?.(0)}</div></div>
      <Arcade compact go={go} query=""/>
    </div>
  }
  const change=(n)=>{page(n);panel.current?.scrollIntoView({block:"start"})};
  const cards=(items)=>(<div className="orbitGrid">{items.map(g=><article key={g.id}><button className="orbitPlay" onClick={()=>go("arcade/"+g.id)}>
      <div className="art"><strong hidden>{g.title}</strong><img loading="lazy" decoding="async" src={g.cover} alt={g.title} onError={e=>{e.currentTarget.style.display="none";e.currentTarget.parentElement!.querySelector("strong")!.hidden=false}}/></div>
      <span><b>{g.title}</b><em>Play Now</em></span></button></article>)}</div>);
  return <div ref={panel} className="gmArcade">
    <div className="gmTools"><h2>Partner Arcade</h2><span>{data.total.toLocaleString()} games</span>
    {compact&&!genre?<button onClick={()=>go("all games")}>Browse all →</button>:<select aria-label="Arcade category" value={genre} onChange={e=>filter(e.target.value)}><option value="">All categories</option>{data.genres.map(x=><option key={x}>{x}</option>)}</select>}</div>
    {!data.total&&<p>No matching partner games.</p>}
    {!query&&!genre&&!offset&&shelves.slice(0,compact?4:undefined).map(row=><section className="genreShelf" key={row.title}>
      <div className="gmTools"><h2>{row.title}</h2>{row.title==="Top Games"?<small>Rotates every 30 minutes</small>:<button onClick={()=>{filter(row.title);change(0)}}>See all →</button>}</div>
      {cards(row.items)}
    </section>)}
    {!compact&&!genre&&!query&&<h2>All partner games</h2>}
    {(!compact||!shelves.length||genre||query)&&cards(data.rows.slice(0,compact?10:30))}
    {(!compact||genre)&&data.total>30&&<div className="gmTools">
      <button disabled={!offset} onClick={()=>change(offset-30)}>Previous</button>
      <span>{offset/30+1} / {Math.ceil(data.total/30)}</span>
      <button disabled={offset+30>=data.total} onClick={()=>change(offset+30)}>Next</button>
    </div>}
  </div>
}

