import sqlite3,asyncio,aiohttp,csv,json,re
db=sqlite3.connect('data/feed.sqlite')
async def main():
 with open('docs/gd-redirects.csv','w',newline='',encoding='utf8') as f:
  w=csv.writer(f);w.writerow(['token','title','startup'])
  async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as s:
   offset=0
   while True:
    rows=db.execute('select token,title,raw from gd_candidates where rowid>? order by rowid limit 500',(offset,)).fetchall()
    if not rows:break
    it=iter(rows)
    async def worker():
     for t,name,raw in it:
      status='invalid'
      if re.fullmatch('[a-f0-9]{32}',t):
       try:
        async with s.get('https://html5.gamedistribution.com/'+t+'/',allow_redirects=False) as r:
         b=await r.content.read(64000)
         status=str(r.status)
         if r.status==200 and re.search(rb'(?:top|parent)\.location(?:\.href)?\s*=|http-equiv=.refresh',b,re.I):status='review'
       except Exception:status='retry'
      w.writerow([t,name,status])
    await asyncio.gather(*(worker() for _ in range(10)))
    f.flush()
    offset=db.execute('select rowid from gd_candidates where token=?',(rows[-1][0],)).fetchone()[0]
asyncio.run(main())
