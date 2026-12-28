import asyncio,aiohttp,sqlite3,re,csv
db=sqlite3.connect('data/feed.sqlite')
rows=iter(db.execute("select g.id,g.token,g.width,g.height from gm_feed g join gm_checks c using(id) where c.reason=''").fetchall())
async def main():
 with open('docs/layout.csv','w',newline='') as f:
  w=csv.writer(f);w.writerow(['id','token','width','height','source'])
  async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=12),headers={'User-Agent':'Mozilla/5.0'}) as s:
   async def worker():
    for i,t,x,y in rows:
     status='retry'
     for _ in range(2):
      try:
       async with s.get('https://html5.gamemonetize.co/'+t+'/',allow_redirects=False) as r:
        if r.status!=200:status=str(r.status);break
        b=b''
        async for chunk in r.content.iter_chunked(16384):
         b+=chunk
         if len(b)>=98000:break
        status='feed'
        m=re.search(rb'canvas\.style\.width\s*=\s*["\x27](\d+)px.{0,100}?canvas\.style\.height\s*=\s*["\x27](\d+)px',b,re.S)
        if m and all(240<=int(n)<=4096 for n in m.groups()):
         x,y=map(int,m.groups());y+=48 if b'unity-footer' in b else 0;status='fixed'
        break
      except Exception:pass
     w.writerow([i,t,x,y,status]);f.flush()
   await asyncio.gather(*(worker() for _ in range(12)))
asyncio.run(main())
