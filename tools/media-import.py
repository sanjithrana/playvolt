import sqlite3,requests,os,sys,time,re,hashlib,json,html,xml.etree.ElementTree as ET,concurrent.futures
from pathlib import Path
db=sqlite3.connect((Path.home()/'.playvolt/portal.db').as_uri()+'?mode=rw',uri=True,timeout=15)
db.executescript(Path('directory.sql').read_text())
temp=Path(os.environ['TEMP'])
def get(url):
 r=requests.get(url,timeout=25);r.raise_for_status();return r.content
def fetch(urls):
 with concurrent.futures.ThreadPoolExecutor(3) as pool:return list(pool.map(get,urls))
def save(id,fmt,parts,credit,license,evidence):
 if not parts:raise ValueError('empty')
 with db:
  db.execute('insert into hosted(id,format,parts,credit) values(?,?,?,?)',(id,fmt,len(parts),credit))
  db.executemany('insert into hostedParts values(?,?,?,?,?)',[(id,i,label,b,hashlib.sha256(b).hexdigest()) for i,(label,b) in enumerate(parts)])
  db.execute("update directory set state='Review',license=?,evidence=?,redistribution=null,attribution=? where id=?",(license,evidence,int(fmt=='comic'),id))
 print(id,fmt,len(parts),flush=True)
def comic():
 url='https://www.peppercarrot.com/en/webcomic/ep01_Potion-of-Flight.html'
 for i in range(1,60):
  page=get(url).decode()
  nxt=re.findall('nav-next [^>]*href="(https://www.peppercarrot.com/en/webcomic/ep[0-9]+_[^"]+)"',page)
  try:
   pics=list(dict.fromkeys(re.findall('src="(https://www.peppercarrot.com/0_sources/ep[0-9]+_[^/]+/low-res/en_Pepper-and-Carrot_by-David-Revoy_E[0-9]+P[0-9]+.jpg)"',page)))
   if len(pics)<2:raise ValueError('pages')
   title='Pepper & Carrot '+str(i).zfill(2)+' · '+html.unescape(re.search('alt="Episode [0-9]+: (.*?), Page',page)[1])
   imgs=fetch(pics)
   if any(not b.startswith(b'\xff\xd8') or not b.endswith(b'\xff\xd9') for b in imgs):raise ValueError('image')
   id=db.execute("insert into directory(kind,title,author,provider,url,state) values('Comic',?,'David Revoy','Pepper & Carrot',?,'Review')",(title,url)).lastrowid
   save(id,'comic',[(str(j+1),b) for j,b in enumerate(imgs)],'© David Revoy and the Pepper & Carrot team · English pages, unchanged.','CC BY 4.0','https://www.peppercarrot.com/en/about/index.html#license')
  except Exception as e:db.rollback();print(i,str(e)[:95],flush=True)
  if not nxt or nxt[0]==url:break
  url=nxt[0]
def audio():
 for k in ['200','140','332','155','56','253','314']:
  try:
   x=next(x for x in json.loads((temp/'pvdata-audio').read_text(encoding='utf8'))['books'] if x['id']==k)
   id=db.execute('select id from directory where url=?',(x['url_librivox'],)).fetchone()[0]
   if db.execute('select 1 from hosted where id=?',(id,)).fetchone():continue
   items=ET.fromstring(get('https://librivox.org/rss/'+k)).findall('channel/item')
   urls=[z.find('enclosure').get('url').replace('www.archive.org','archive.org') for z in items]
   assert all(v.startswith('https://archive.org/download/') for v in urls)
   tracks=fetch(urls)
   assert all(len(b)>30000 and (b.startswith(b'ID3') or b[0]==255) for b in tracks)
   save(id,'audio',[(z.findtext('title'),b) for z,b in zip(items,tracks)],'LibriVox volunteers · Original recordings with spoken credits.','Public domain dedication · LibriVox','https://wiki.librivox.org/index.php/Copyright_and_Public_Domain')
  except Exception as e:print(k,repr(e)[:150],flush=True)
if sys.argv[1]=='comic':comic()
if sys.argv[1]=='audio':audio()
def books():
 for id,url,author in db.execute("select id,url,author from directory where provider='Project Gutenberg' and id not in (select id from hosted)").fetchall():
  if not re.fullmatch(r'[^;\[]+, \d{4}-(?:1[5-8]\d\d|19[01]\d)',author):continue
  k=url.split('/')[-1]
  try:
   t=get('https://gutenberg.pglaf.org/cache/epub/'+k+'/pg'+k+'.txt').decode('utf-8-sig').replace('\r','')
   a=re.search(r'^\*\*\* START OF .*?\*\*\* *$',t,re.M)
   b=re.search(r'^\*\*\* END OF .*?\*\*\* *$',t,re.M)
   if not a or not b or re.search('copyrighted|permission of|translated by|translator:|editor:|illustrator:',t[:a.start()],re.I):continue
   body=t[a.end():b.start()].strip()
   if re.search('gutenberg|translated by|introduction by|foreword by|preface by|copyright [0-9]{4}',body,re.I) or len(body)<1000:continue
   parts=[]
   while body:
    n=body.rfind('\n\n',1500,3800) if len(body)>3800 else len(body)
    if n<0:n=body.rfind(' ',1500,3800)
    if n<0:n=3800
    parts.append((str(len(parts)+1),body[:n].encode()))
    body=body[n:].lstrip()
   save(id,'text',parts,'Original English text · Archive wrapper removed. Pagination by PlayVolt.','Public domain candidate · pre-1920 author death','https://www.gutenberg.org/policy/license.html')
  except Exception as e:print(k,str(e)[:70],flush=True)
  time.sleep(.35)
if sys.argv[1]=='books':books()

