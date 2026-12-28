import csv, asyncio, aiohttp, sqlite3, re
from pathlib import Path
path=Path('docs/walkthrough-checks.csv')
rows=sqlite3.connect('data/feed.sqlite').execute('SELECT id,token FROM gm_feed ORDER BY id DESC').fetchall()
done=set()
if path.exists():
 with path.open() as f:done={int(x['id']) for x in csv.DictReader(f)}
async def video(s,t):
 for attempt in range(3):
  try:
   async with s.get('https://gamemonetize.video/video.php',params={'page_url':'localhost','gameid':t,'game':''},allow_redirects=False) as r:
    if r.status!=200:await asyncio.sleep(2);continue
    meta=await r.json()
    if not meta.get('isSuccess') or not meta.get('data',{}).get('detail'):return 'missing'
    u=meta['data']['detail'][0]['mediaURL']
    if not re.fullmatch(r'https://gamemonetize\.video/video/'+re.escape(t)+r'(-\d+)?\.mp4',u):return 'unmatched'
   async with s.get(u,headers={'Range':'bytes=0-511'},allow_redirects=False) as r:
    if r.status in (200,206) and b'ftyp' in await r.content.readexactly(32):return 'mp4'
    if r.status==404:return '404'
    await asyncio.sleep(2)
  except Exception:await asyncio.sleep(1)
 return 'retry'
async def main():
 with path.open('a',newline='') as f:
  w=csv.writer(f)
  if not done:w.writerow(['id','video'])
  it=iter(x for x in rows if x[0] not in done)
  async with aiohttp.ClientSession(headers={'User-Agent':'Mozilla/5.0 (compatible; PlayVolt catalog check)'},timeout=aiohttp.ClientTimeout(total=14)) as s:
   async def worker():
    for i,t in it:
     w.writerow([i,await video(s,t)]);f.flush()
   await asyncio.gather(*(worker() for _ in range(9)))
asyncio.run(main())
