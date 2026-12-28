const names = ["Google AdSense","Google Ad Manager","Google H5 Games Ads","AdinPlay","Playwire","GameDistribution","GameMonetize","Adsterra","Monetag"];
const keys = ["adsense","gam","h5","adinplay","playwire","gamedistribution","gamemonetize","adsterra","monetag"];
const gmDefaults={games:{},walkthrough:false,mini:false,color:"#3f007e",height:480,sites:[]};
const defaults = {
  analytics:"off", gtm:"GTM-5KZ352PK", ga:"G-QZW32TNV1E",
  providers:names.map((name,i)=>({
    name,key:keys[i],priority:i+1,enabled:false,approved:false,
    id:["ca-pub-2185121091550825","23418602233","ca-pub-2185121091550825"][i]||"",
    units:i===0?{display:"9004108965",feed:"3751782286",article:"9148055527",multiplex:"8607010373"}:
      i===1?{path:""}:{},
    formats:[["display"],["display"],["interstitial","rewarded"],["display","interstitial","rewarded"],["display","interstitial","rewarded"],["interstitial","rewarded"],["interstitial"],["display"],["display"]][i]
  }))
};
export function setupAds(db,check){
  db.exec("CREATE TABLE IF NOT EXISTS ad_config(id INTEGER PRIMARY KEY, config TEXT NOT NULL)");
  db.prepare("INSERT OR IGNORE INTO ad_config VALUES(1,?)").run(JSON.stringify(defaults));
  if(!db.prepare("PRAGMA table_info(income)").all().some(c=>c.name==="traffic"))
    db.exec("ALTER TABLE income ADD COLUMN traffic TEXT DEFAULT 'platform'");
  function read(){
    const config=JSON.parse(db.prepare("SELECT config FROM ad_config WHERE id=1").get().config);
    config.providers.find(p=>p.key==="monetag").id ||= "12587114";
    const gm=config.providers[6];
    gm.options ||= structuredClone(gmDefaults);
    gm.formats=["interstitial","rewarded"];
    for(const p of config.providers){
      const address=process.env["PV_AD_"+p.key.toUpperCase()];
      if(address && /^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9_./-]+$/.test(address)) p.bridge=address;
    }
    return config;
  }
  function save(input){
    const value=structuredClone(defaults);
    check(["off","gtm","ga"].includes(input.analytics),"Invalid analytics mode",400);
    value.analytics=input.analytics;
    for(const [i,p] of value.providers.entries()){
      const row=input.providers?.[i];
      check(row?.key===p.key && Number.isInteger(row.priority) && row.priority>=1 && row.priority<=99,"Invalid network priority",400);
      check(typeof row.id==="string" && /^[a-zA-Z0-9_.-]{0,100}$/.test(row.id),"Enter a public ID only",400);
      Object.assign(p,{priority:row.priority,id:row.id,enabled:row.enabled===true,approved:row.approved===true});
      for(const k of Object.keys(p.units)){
        const v=row.units?.[k];
        check(typeof v==="string" && (k==="path"?/^[a-zA-Z0-9_/-]{0,120}$/:/^\d{1,20}$/).test(v),"Invalid ad unit",400);
        p.units[k]=v;
      }
      if(p.key==="gamemonetize"){
        const o=row.options || gmDefaults;
        check(o && Array.isArray(o.sites) && o.sites.length<=50 && Number.isInteger(o.height) && o.height>=240 && o.height<=800 && /^#[a-f0-9]{6}$/i.test(o.color),"Invalid walkthrough settings",400);
        const games={};
        for(const [id,code] of Object.entries(o.games || {})){
          if(!code)continue;
          check(/^\d+$/.test(id)&&typeof code==="string"&&/^[a-zA-Z0-9_-]{6,100}$/.test(code)&&db.prepare("select 1 from games where id=? and live is not null").get(Number(id)),"Check the GameMonetize game ID",400);
          games[id]=code;
        }
        const sites=o.sites.map(({domain,status})=>{
          check(typeof domain==="string"&&domain.length<254&&/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/.test(domain)&&["Draft","Submitted","Approved","Rejected"].includes(status),"Check domain and status",400);
          return {domain,status};
        });
        check(new Set(sites.map(x=>x.domain)).size===sites.length,"Duplicate domain",400);
        p.options={games,sites,mini:o.mini===true,walkthrough:o.walkthrough===true,color:o.color,height:o.height};
        if(p.enabled)check(p.approved && Object.keys(games).length && sites.some(x=>x.status==="Approved"),"Confirm site approval and map a game first",400);
        continue;
      }
      if(p.enabled){
        check(p.approved && p.id,"Confirm approval and enter the public ID",400);
        if(i===1)check(/^\d+$/.test(p.id)&&p.units.path.startsWith("/"+p.id+"/") && p.units.path.split("/")[2],"Enter the full GAM unit path",400);
        if(i===0||i===2)check(/^ca-pub-\d{16}$/.test(p.id),"Invalid publisher ID",400);
        if(i>2)check(read().providers[i].bridge,"Partner bridge missing",400);
      }
    }
    const [a,,h]=value.providers;
    check(!a.enabled||!h.enabled||a.id===h.id,"Use one Google publisher ID",400);
    db.prepare("UPDATE ad_config SET config=? WHERE id=1").run(JSON.stringify(value));
  }
  function delivery(host){
    const config=read();
    config.providers=config.providers.filter(p=>p.enabled && p.approved && (p.key!=="gamemonetize" || p.options.sites.some(x=>x.domain===host && x.status==="Approved")));
    for(const p of config.providers)if(p.options)delete p.options.sites;
    return config;
  }
  function sellers(){
    const id=read().providers[0].id;
    return (/^ca-pub-\d{16}$/.test(id)?"google.com, "+id.slice(3)+", DIRECT, f08c47fec0942fa0\n":"")+"#GameMonetize.com\ngoogle.com, pub-5519830896693885, DIRECT, f08c47fec0942fa0\ngoogle.com, pub-4764333688337558, DIRECT, f08c47fec0942fa0\n";
  }
  return {read,save,delivery,sellers};
}
