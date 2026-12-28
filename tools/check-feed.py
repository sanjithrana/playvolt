import asyncio,aiohttp,sqlite3,io,re,csv,os
from PIL import Image
from urllib.parse import urljoin,urlsplit
rows=sqlite3.connect('data/feed.sqlite').execute('select id,title,token,cover from gm_feed order by id desc').fetchall()
path='docs/feed-checks.csv'
done=set()
if os.path.exists(path):
 with open(path,encoding='utf8') as f:done={int(x['id']) for x in csv.DictReader(f)}
out=open(path,'a',encoding='utf8',newline='')
writer=csv.writer(out)
if not done:writer.writerow(['id','title','game','cover','walkthrough'])
async def check(s,u,k):
 for attempt in range(2):
  try:
   async with s.get(u,allow_redirects=False) as r:
    if r.status in (429,500,502,503,504):await asyncio.sleep(2);continue
    if 300<=r.status<400:
     dest=urljoin(u,r.headers.get('Location',''))
     if urlsplit(dest).hostname!=urlsplit(u).hostname:return 'offsite redirect'
     if k=='video' and '/preview/' in dest and '.mp4' in dest:u=dest;continue
     return 'redirect'
    if r.status!=200:return str(r.status)
    if k=='video':return 'preview' if b'ftyp' in await r.content.read(512) else 'unknown'
    if k=='cover':
     im=Image.open(io.BytesIO(await r.read()));im.load()
     return 'decoded' if min(im.size)>100 else 'small'
    if r.headers.get('X-Frame-Options','').lower() in ['deny','sameorigin']:return 'frame blocked'
    b=bytearray()
    async for part in r.content.iter_chunked(65536):
     b.extend(part)
     if len(b)>256000:break
    if re.search(rb'(?:top|parent)\.location(?:\.href)?\s*=\s*["\x27]https?://',b):return 'review navigation'
    return 'html' if re.search(rb'<(script|canvas|iframe|body)\b',b,re.I) else 'unknown'
  except Exception as e:
   if attempt:return type(e).__name__
 return 'retry'
async def main():
 async with aiohttp.ClientSession(headers={'User-Agent':'Mozilla/5.0 (compatible; PlayVolt catalog check)'},timeout=aiohttp.ClientTimeout(total=14),connector=aiohttp.TCPConnector(limit=30,limit_per_host=10)) as s:
  it=iter(x for x in rows if x[0] not in done)
  async def worker():
   for i,title,t,c in it:
    vals=await asyncio.gather(check(s,'https://html5.gamemonetize.co/'+t+'/','game'),check(s,c,'cover'),check(s,'https://gamemonetize.video/preview.php?gameid='+t,'video'))
    writer.writerow([i,title,*vals]);out.flush();done.add(i)
    if len(done)%500==0:print(len(done),vals)
  await asyncio.gather(*(worker() for _ in range(22)))
asyncio.run(main())
